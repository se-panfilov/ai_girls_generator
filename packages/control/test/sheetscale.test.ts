import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { type BodyRigSpec, type BodySlotSpec, buildBodySkeleton, checkBodySkeleton, slotImageSize } from '@control/bodyrig';
import { parseControlContract } from '@control/contract';
import { syntheticSheetCommand } from '@control/modularsheet';
import { decodePng, encodePng, pixelHash, sha256 } from '@control/png';
import { ControlError } from '@control/problems';
import { Raster } from '@control/raster';
import { parseExtraction, placePart, sheetAssembleCommand, uniformScale } from '@control/sheetassembly';
import { sheetExtractCommand } from '@control/sheetextract';
import { type ArmRigInput, buildArmSkeleton, checkArmSkeleton, skeletonBytes, type SpineSkeleton } from '@control/spineskeleton';
import * as spine from '@esotericsoftware/spine-core';
import { describe, expect, it } from 'vitest';

// Uniform character scale (G1): k = 1 / scale.sheetPxPerContractPx for every region attachment. Synthetic test data only.

const contractBytes = readFileSync(fileURLToPath(new URL('fixtures/c05-candidate/rig.contract.json', import.meta.url)));
const contract = parseControlContract(JSON.parse(contractBytes.toString('utf8')));
const toolVersion = (JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as { version: string }).version;
const fixture = syntheticSheetCommand({ contractBytes, toolVersion });
const fixtureFile = (name: string): Buffer => fixture.files.find((file) => file.name === name)?.bytes as Buffer;

type Point = { x: number; y: number };
type Descriptor = {
  sheet: { sha256: string; width: number; height: number };
  scale: { sheetPxPerContractPx: number };
  regions: { box: { x: number; y: number; w: number; h: number }; joints?: Record<string, Point> }[];
};

/** Runs sheet-extract and sheet-assemble on a sheet and a descriptor. */
function pipeline(descriptor: Descriptor, sheetBytes: Buffer): { manifest: Buffer; parts: Map<string, Buffer>; assembled: ReturnType<typeof sheetAssembleCommand> } {
  const extraction = sheetExtractCommand({ contractBytes, descriptorBytes: Buffer.from(JSON.stringify(descriptor)), sheetBytes, toolVersion });
  const extracted = (name: string): Buffer => extraction.files.find((file) => file.name === name)?.bytes as Buffer;
  const manifest = extracted('extraction.json');
  const parts = new Map(parseExtraction(manifest).parts.map((part) => [part.slot, extracted(part.file)]));
  return { manifest, parts, assembled: sheetAssembleCommand({ contractBytes, manifestBytes: manifest, partFiles: parts, toolVersion }) };
}

/** The synthetic sheet with each pixel repeated `factor` x `factor` times, and the descriptor boxes and joints multiplied by `factor`. */
function upscaledSheet(factor: number): { descriptor: Descriptor; sheet: Buffer } {
  const source = decodePng(fixtureFile('synthetic-sheet.png')).raster;
  const raster = new Raster(source.width * factor, source.height * factor);
  for (let y = 0; y < raster.height; y += 1) for (let x = 0; x < raster.width; x += 1) raster.blend(x, y, source.pixel(Math.floor(x / factor), Math.floor(y / factor)));
  const sheet = encodePng(raster);
  const descriptor = JSON.parse(fixtureFile('synthetic-sheet.json').toString('utf8')) as Descriptor;
  descriptor.sheet = { ...descriptor.sheet, sha256: sha256(sheet), width: raster.width, height: raster.height };
  descriptor.scale = { sheetPxPerContractPx: factor };
  for (const region of descriptor.regions) {
    region.box = { x: region.box.x * factor, y: region.box.y * factor, w: region.box.w * factor, h: region.box.h * factor };
    if (region.joints) for (const [bone, point] of Object.entries(region.joints)) region.joints[bone] = { x: point.x * factor, y: point.y * factor };
  }
  return { descriptor, sheet };
}

const statusOf = (result: ReturnType<typeof sheetAssembleCommand>, id: string): string | undefined =>
  (result.report.checks as { id: string; status: string }[]).find((check) => check.id === id)?.status;
const fileOf = (result: ReturnType<typeof sheetAssembleCommand>, name: string): Buffer => result.files.find((item) => item.name === name)?.bytes as Buffer;
const skeletonOf = (result: ReturnType<typeof sheetAssembleCommand>): ReturnType<typeof buildBodySkeleton> =>
  JSON.parse(fileOf(result, 'spine/skeleton.json').toString('utf8')) as ReturnType<typeof buildBodySkeleton>;
const codeOf = (action: () => unknown): string | null => {
  try {
    action();
  } catch (error) {
    if (error instanceof ControlError) return error.code;
    throw error;
  }
  return null;
};

const native = pipeline(JSON.parse(fixtureFile('synthetic-sheet.json').toString('utf8')) as Descriptor, fixtureFile('synthetic-sheet.png'));
const double = upscaledSheet(2);
const scaled = pipeline(double.descriptor, double.sheet);

describe('uniform character scale: unit rules', () => {
  const torso = parseExtraction(native.manifest).parts.find((part) => part.slot === 'torso') as NonNullable<ReturnType<typeof parseExtraction>['parts'][number]>;

  it('uses k = 1 / sheetPxPerContractPx, and k = 1 without a scale field', () => {
    expect(uniformScale({ scale: null })).toBe(1);
    expect(uniformScale({ scale: { sheetPxPerContractPx: 2 } })).toBe(0.5);
    expect(uniformScale({ scale: { sheetPxPerContractPx: 1.25 } })).toBe(0.8);
  });

  it('multiplies the local joint offsets and the box size by k, and keeps the anchor joint on the contract joint', () => {
    const k = 0.8;
    const bigger = {
      ...torso,
      size: { width: torso.size.width / k, height: torso.size.height / k },
      joints: (torso.joints ?? []).map((point) => ({ ...point, local: { x: point.local.x / k, y: point.local.y / k } }))
    };
    const placement = placePart(bigger, contract, k);
    const bone = contract.slots.get('torso')?.bone as string;
    const target = contract.bones.get(bone)?.joint as Point;
    const anchor = (bigger.joints.find((point) => point.bone === bone) as { local: Point }).local;
    expect(placement.box.left + k * anchor.x).toBeCloseTo(target.x, 9);
    expect(placement.box.top + k * anchor.y).toBeCloseTo(target.y, 9);
    expect(placement.box.width).toBeCloseTo(torso.size.width, 9);
    expect(placement.uniformScale).toBe(k);
    // The source size check stays: the PNG is bigger than the rectangle.
    expect(placement.scale.x).toBeCloseTo(1 / k, 9);
    expect(placement.transformedScale.x).toBeCloseTo(1, 9);
    for (const residual of placement.jointResiduals) expect(residual.distance).toBeLessThan(1e-9);
    // k = 1 keeps the earlier rounded placement.
    expect(placePart(torso, contract, 1)).toEqual(placePart(torso, contract));
    expect(codeOf(() => placePart(torso, contract, 0))).toBe('E_ASSEMBLY_SCALE');
    expect(codeOf(() => placePart(torso, contract, Number.NaN))).toBe('E_ASSEMBLY_SCALE');
  });

  it('refuses a malformed or out-of-range scale in extraction.json', () => {
    const withScale = (scale: unknown): Buffer => Buffer.from(JSON.stringify({ ...(JSON.parse(native.manifest.toString('utf8')) as object), scale }));
    expect(parseExtraction(native.manifest).scale).toEqual({ sheetPxPerContractPx: 1 });
    expect(parseExtraction(withScale({ sheetPxPerContractPx: 1.5 })).scale).toEqual({ sheetPxPerContractPx: 1.5 });
    for (const bad of [{ sheetPxPerContractPx: 0 }, { sheetPxPerContractPx: 0.01 }, { sheetPxPerContractPx: 21 }, { sheetPxPerContractPx: '2' }, { sheetPxPerContractPx: 2, x: 1 }, 2, null])
      expect(codeOf(() => parseExtraction(withScale(bad)))).toBe('E_EXTRACTION_FORMAT');
  });

  it('gives the image size of a scaled slot only when it is a whole number of pixels', () => {
    expect(slotImageSize({ name: 'a', bone: 'b', box: { left: 0, top: 0, width: 10, height: 20 } })).toEqual({ width: 10, height: 20 });
    expect(slotImageSize({ name: 'a', bone: 'b', box: { left: 0.3, top: 0, width: 8, height: 16 }, scale: 0.8 })).toEqual({ width: 10, height: 20 });
    expect(slotImageSize({ name: 'a', bone: 'b', box: { left: 0, top: 0, width: 8.3, height: 16 }, scale: 0.8 })).toBeNull();
  });

  it('refuses a region scale that differs from the uniform scale, a missing one, and any region scale in the arm package', () => {
    const k = 0.75;
    const spec: BodyRigSpec = {
      frame: { origin: { x: 50, y: 200 } },
      bones: [
        { name: 'root', parent: null, joint: { x: 50, y: 200 }, end: null },
        { name: 'chest', parent: 'root', joint: { x: 51, y: 80 }, end: { x: 52, y: 40 } }
      ],
      slots: [{ name: 'torso', bone: 'chest', box: { left: 35.25, top: 40.5, width: 30, height: 63 }, scale: k }],
      animations: [
        {
          name: 'wave',
          duration: 1,
          tracks: [
            {
              bone: 'chest',
              keys: [
                { time: 0, degrees: 0 },
                { time: 1, degrees: 10 }
              ]
            }
          ]
        }
      ]
    };
    const parsed = JSON.parse(skeletonBytes(buildBodySkeleton(spec)).toString('utf8')) as SpineSkeleton;
    const regionOf = (skeleton: SpineSkeleton): Record<string, unknown> => skeleton.skins[0]?.attachments.torso?.torso as Record<string, unknown>;
    expect(regionOf(parsed)).toMatchObject({ width: 40, height: 84, scaleX: k, scaleY: k });
    const regionStatus = (skeleton: SpineSkeleton): string | undefined => checkBodySkeleton(skeleton, spec).find((check) => check.id === 'region_attachments')?.status;
    expect(regionStatus(parsed)).toBe('PASS');
    for (const change of [{ scaleX: 0.8 }, { scaleY: Number.NaN }, { scaleX: undefined, scaleY: undefined }]) {
      const changed = structuredClone(parsed);
      Object.assign(regionOf(changed), change);
      expect(regionStatus(JSON.parse(JSON.stringify(changed)) as SpineSkeleton)).toBe('FAIL');
    }
    // A box that is not k x a whole image size is refused before the skeleton is written.
    expect(() => buildBodySkeleton({ ...spec, slots: [{ ...(spec.slots[0] as BodySlotSpec), box: { left: 35, top: 40, width: 30.1, height: 63 } }] })).toThrow(RangeError);
    // The arm package (M0-F0a) has no region scale.
    const arm: ArmRigInput = {
      frame: { origin: { x: 100, y: 200 } },
      joints: { shoulder: { x: 120.5, y: 30.25 }, elbow: { x: 101.75, y: 90.5 }, wrist: { x: 80.2, y: 140.9 }, handEnd: { x: 70, y: 160 } },
      parts: [
        { left: 90, top: 20, width: 41, height: 80 },
        { left: 70, top: 80, width: 41, height: 70 },
        { left: 55, top: 130, width: 35, height: 40 }
      ]
    };
    const armSkeleton = JSON.parse(skeletonBytes(buildArmSkeleton(arm)).toString('utf8')) as SpineSkeleton;
    const armStatus = (skeleton: unknown): string[] =>
      checkArmSkeleton(skeleton, arm)
        .filter((check) => check.status !== 'PASS')
        .map((check) => check.id);
    expect(armStatus(armSkeleton)).toEqual([]);
    const firstRegion = Object.values(armSkeleton.skins[0]?.attachments ?? {})[0] as Record<string, Record<string, unknown>>;
    (Object.values(firstRegion)[0] as Record<string, unknown>).scaleX = 1;
    expect(armStatus(armSkeleton).length).toBeGreaterThan(0);
  });
});

describe('uniform character scale: synthetic sheet at 2x (sheetPxPerContractPx 2)', () => {
  const skeleton = skeletonOf(scaled.assembled);
  const evidence = JSON.parse(fileOf(scaled.assembled, 'evidence/assembly.json').toString('utf8')) as {
    scale: { k: number; sheetPxPerContractPx: number | null };
    placements: { slot: string; box: { left: number; top: number; width: number; height: number }; scale: Point; transformedScale: Point; jointResiduals: { distance: number }[] }[];
  };

  it('copies the descriptor scale into extraction.json, and the parts keep the original sheet bytes (no resampling)', () => {
    expect(parseExtraction(scaled.manifest).scale).toEqual({ sheetPxPerContractPx: 2 });
    for (const [slot, bytes] of scaled.parts) {
      expect(sha256(fileOf(scaled.assembled, `spine/images/${slot}.png`))).toBe(sha256(bytes));
      expect(decodePng(bytes).raster.width).toBe(2 * decodePng(native.parts.get(slot) as Buffer).raster.width);
    }
  });

  it('writes the same region scale k = 0.5 on every attachment, with the image size as region size', () => {
    expect(evidence.scale).toMatchObject({ k: 0.5, sheetPxPerContractPx: 2 });
    const regions = skeleton.skins.flatMap((skin) => Object.entries(skin.attachments).map(([slot, entries]) => [slot, entries[slot]] as const));
    expect(regions).toHaveLength(18);
    for (const [slot, region] of regions) {
      expect(region?.scaleX).toBe(0.5);
      expect(region?.scaleY).toBe(0.5);
      expect(region?.width).toBe(decodePng(scaled.parts.get(slot) as Buffer).raster.width);
    }
  });

  it('places the parts on the contract rectangles with zero joint residuals, and keeps the bones', () => {
    for (const item of evidence.placements) {
      const rect = contract.slots.get(item.slot)?.attachmentRect as { x: number; y: number; w: number; h: number };
      expect(item.box).toEqual({ left: rect.x, top: rect.y, width: rect.w, height: rect.h });
      expect(item.scale).toEqual({ x: 2, y: 2 });
      expect(item.transformedScale).toEqual({ x: 1, y: 1 });
      for (const residual of item.jointResiduals) expect(residual.distance).toBe(0);
    }
    expect(skeleton.bones).toEqual(skeletonOf(native.assembled).bones);
    expect(skeleton.animations).toEqual(skeletonOf(native.assembled).animations);
  });

  it('keeps the source size check (FAIL, the PNGs are 2x the rectangles) and passes the transformed size check and all other checks', () => {
    const failed = (scaled.assembled.report.checks as { id: string; status: string }[]).filter((check) => check.status !== 'PASS').map((check) => check.id);
    expect(failed).toEqual(['scale']);
    expect(statusOf(scaled.assembled, 'uniform_scale')).toBe('PASS');
    expect(statusOf(scaled.assembled, 'joint_residuals')).toBe('PASS');
    expect(statusOf(scaled.assembled, 'setup_pose_render')).toBe('PASS');
    expect(statusOf(native.assembled, 'uniform_scale')).toBe('PASS');
  });

  it('renders setup, idle and wave with the same pixels as the 1x sheet', () => {
    for (const name of ['previews/setup.png', 'previews/idle.png', 'previews/wave.png'])
      expect(pixelHash(decodePng(fileOf(scaled.assembled, name)).raster)).toBe(pixelHash(decodePng(fileOf(native.assembled, name)).raster));
  });

  it('reads with the official spine-core 4.3 runtime with the region scale, and the attachment corners match the contract rectangles', () => {
    const names = skeleton.slots.filter((slot) => slot.attachment).map((slot) => slot.name);
    const atlas = new spine.TextureAtlas(`page.png\nsize:4096,4096\nfilter:Linear,Linear\n${names.map((name, i) => `${name}\nbounds:${i * 64},0,32,32`).join('\n')}\n`);
    const data = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(skeletonBytes(skeleton).toString('utf8'));
    const runtime = new spine.Skeleton(data);
    runtime.setupPose();
    runtime.updateWorldTransform(spine.Physics.none);
    for (const slot of runtime.slots) {
      const attachment = slot.appliedPose.attachment;
      if (!(attachment instanceof spine.RegionAttachment)) continue;
      expect(attachment.scaleX).toBe(0.5);
      const corners = new Array<number>(8);
      attachment.computeWorldVertices(slot, attachment.getOffsets(slot.appliedPose), corners, 0, 2);
      const rect = contract.slots.get(slot.data.name)?.attachmentRect as { x: number; y: number; w: number; h: number };
      const xs = [corners[0], corners[2], corners[4], corners[6]] as number[];
      const ys = [corners[1], corners[3], corners[5], corners[7]] as number[];
      expect(Math.min(...xs)).toBeCloseTo(rect.x - contract.rigOrigin.x, 3);
      expect(Math.max(...xs)).toBeCloseTo(rect.x + rect.w - contract.rigOrigin.x, 3);
      expect(Math.max(...ys)).toBeCloseTo(contract.rigOrigin.y - rect.y, 3);
      expect(Math.min(...ys)).toBeCloseTo(contract.rigOrigin.y - rect.y - rect.h, 3);
    }
  });
});

describe('uniform character scale: backward compatibility', () => {
  it('writes no region scale and no scale in extraction.json when the descriptor has no scale field', () => {
    const descriptor = JSON.parse(fixtureFile('synthetic-sheet.json').toString('utf8')) as Partial<Descriptor>;
    delete descriptor.scale;
    const withoutField = pipeline(descriptor as Descriptor, fixtureFile('synthetic-sheet.png'));
    expect(parseExtraction(withoutField.manifest).scale).toBeNull();
    expect(withoutField.assembled.report.status).toBe('PASS');
    const regions = skeletonOf(withoutField.assembled).skins.flatMap((skin) => Object.entries(skin.attachments).map(([slot, entries]) => entries[slot]));
    for (const region of regions) expect(region && ('scaleX' in region || 'scaleY' in region)).toBe(false);
  });

  it('gives the same Spine skeleton and previews for scale 1 as without a scale field', () => {
    const descriptor = JSON.parse(fixtureFile('synthetic-sheet.json').toString('utf8')) as Partial<Descriptor>;
    delete descriptor.scale;
    const withoutField = pipeline(descriptor as Descriptor, fixtureFile('synthetic-sheet.png'));
    for (const name of ['spine/skeleton.json', 'previews/setup.png', 'previews/wave.png', 'previews/idle.png'])
      expect(sha256(fileOf(native.assembled, name))).toBe(sha256(fileOf(withoutField.assembled, name)));
  });
});
