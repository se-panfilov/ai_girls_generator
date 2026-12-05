# V2-M1 uniform character scale

**Draft. Measured.** Owner task after [the assembly pilot](V2_M1_ASSEMBLY_PILOT.md) and [the Spine validation and scale assessment](V2_M1_SPINE_VALIDATION.md).
`sheet-assemble` now uses the existing descriptor field `scale.sheetPxPerContractPx` as one uniform source-to-contract scale for a character.
The rebuilt B3 and B1 packages, renders and measurements are private project files (`research/v2-m1-scale/`). Nothing generated is in the repository.

## Rule

- `k = 1 / scale.sheetPxPerContractPx`. One value for the whole character.
- Each region attachment gets `scaleX` = `scaleY` = `k`. The region `width` and `height` stay the PNG size.
- The anchor joint (the descriptor joint of the slot bone) goes on its contract joint. All local offsets (the part box, the other descriptor joints) are multiplied by `k`: `box corner = contract joint − k × local joint`, `box size = k × PNG size`. With `k ≠ 1` the corner is not rounded.
- The bones keep the C0.5 joints and lengths. The animations do not change.
- The PNG bytes are not changed or resampled. The local preview renderer samples the nearest source pixel.
- No per-part scale. A region scale that is not equal to `k` fails the check.
- Backward compatibility: without the field, `k = 1`, no region scale is written, and the output is the same as before (tested byte for byte for the skeleton and the previews).

`sheet-extract` copies the descriptor field into `extraction.json`. `sheet-assemble` refuses a value outside 0.05 to 20 (the descriptor range).

## Checks

| Check                                 | What it checks                                                                                                    | Change            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------- |
| `scale`                               | Source PNG size against the attachment rectangle (original asset dimensions)                                      | None              |
| `uniform_scale`                       | One `k` for all parts, box = `k` × source size, `scaleX` = `scaleY` = `k` on each region (transformed dimensions) | New               |
| `joint_residuals`                     | Child joints at `box corner + k × local joint` against the contract joints, tolerance 38.4 px                     | Uses `k`          |
| `region_attachments` (skeleton check) | Region size = PNG size, region scale = spec scale exactly, corners = canvas box                                   | Exact scale check |

The `scale` check keeps its semantics, so a real sheet at another scale still reports FAIL there. That is intentional: it reports the source dimensions and is not waived.
The M0-F0a arm package check refuses any region scale.

## Tests

`packages/control/test/sheetscale.test.ts` (13 tests, synthetic data only):

- Unit: `k = 1 / sheetPxPerContractPx`; placement with `k` keeps the anchor joint on the contract joint and multiplies the offsets; `k = 1` is the earlier placement; invalid `k` and invalid manifest scales are refused; whole-pixel image size; a wrong, missing or `NaN` region scale fails; the arm check refuses a region scale.
- Integration: the synthetic sheet at 2× (each pixel repeated 2×2, boxes and joints ×2, `sheetPxPerContractPx` 2). Result: `k = 0.5` on all 18 regions, boxes equal to the contract rectangles, 0 px joint residuals, bones and animations equal to the 1× package, only `scale` fails, setup, `idle` and `wave` previews pixel-identical to the 1× package, and the official spine-core 4.3 runtime reads the region scale with attachment corners on the contract rectangles (within 0.001 px).
- Backward compatibility: no scale field gives no region scale and the same skeleton and previews as scale 1.

All 299 `@aigg/control` tests pass.

## B3 and B1 rebuild

Inputs: the pilot descriptors (boxes, joints, manual rules unchanged) with `scale.sheetPxPerContractPx` = the thigh-based value from the pilot (B3 1.1288, B1 1.0868). Original sheets, C0.5 0.3.0, `@aigg/control` 0.18.0.

| Step                                                   | B3                                                            | B1                                  |
| ------------------------------------------------------ | ------------------------------------------------------------- | ----------------------------------- |
| `k`                                                    | 0.8859                                                        | 0.9201                              |
| `sheet-check`, `sheet-extract`                         | PASS, 18 parts, bytes unchanged                               | PASS, 18 parts, bytes unchanged     |
| `sheet-assemble` status                                | FAIL (1 of 16 checks: `scale`)                                | FAIL (1 of 16 checks: `scale`)      |
| `joint_residuals`                                      | **PASS**, max 30.5 px (before 57.6)                           | **PASS**, max 24.8 px (before 41.0) |
| `uniform_scale`, `setup_pose_render`, all other checks | PASS                                                          | PASS                                |
| `spine-validate` package check (no Spine CLI)          | PASS (19 files)                                               | PASS (19 files)                     |
| spine-core 4.3 pre-check (stand-in atlas)              | Reads, bone difference 0.0002 px, corner difference 0.0001 px | Same                                |
| Spine CLI import and export, browser viewer            | Not run (owner step)                                          | Not run                             |

### Joint residuals (px), before (native, pilot) and after (`k`)

| Child joint | B3 before   | B3 after    | B1 before   | B1 after    |
| ----------- | ----------- | ----------- | ----------- | ----------- |
| Near elbow  | 16.0        | 12.4        | 11.4        | 10.0        |
| Near wrist  | 14.0        | 23.0        | 15.0        | 10.2        |
| Far elbow   | 5.1         | 20.9        | 10.0        | 13.6        |
| Far wrist   | 9.5         | **30.5**    | 10.3        | 24.8        |
| Near knee   | **57.6**    | 22.0        | **41.0**    | 14.4        |
| Far knee    | 21.5        | 17.4        | 14.9        | 17.7        |
| Near ankle  | 30.1        | 7.8         | 17.9        | 10.9        |
| Far ankle   | 33.0        | 8.5         | 12.2        | 19.2        |
| Max / mean  | 57.6 / 23.4 | 30.5 / 17.8 | 41.0 / 16.6 | 24.8 / 15.1 |

The values agree with the prediction in the scale assessment. The legs now fit. The arms were already at contract length at native scale, so one global `k` makes them short, and the wrist residuals go up (they point up). The B3 far wrist is at 79 % of the tolerance.

### Silhouette (local renderer)

| Item                                   | B3 before | B3 after                  | B1 before | B1 after |
| -------------------------------------- | --------- | ------------------------- | --------- | -------- |
| Lowest opaque px below the ground line | 36 px     | 1 px                      | 19 px     | 1 px     |
| Crown to lowest px (contract 1240 px)  | 1328      | 1267                      | 1358      | 1318     |
| Waist gap (torso to hips, setup)       | none      | **9 px rows (y 735–743)** | none      | none     |

### Poses

Renders of setup, `idle` t = 1 s, `wave` t = 0.4 s and t = 1 s: `research/v2-m1-scale/<sheet>/diag/`, overviews in `visual/`.

- B1: all 17 joints have art within 3 px, and no transparent pixel within 12 px of a joint, in every pose. No gap seen.
- B3: all joints have art within 3 px. At the `spine` joint 42 % of the 12 px disc is transparent: **a horizontal gap between the torso and the hips** in every pose. With `k < 1` the torso bottom moves up (anchor at the chest joint) and the hips top moves down (anchor at the hips joint). At native scale the parts touched. This is an artwork overlap problem that a uniform scale exposes; it is not fixed here (no per-part correction, no artwork repair).
- Knees: the step from the wider thigh end to the shin top stays on both sheets, now with less overlap.
- `wave`: the near arm rises without a gap at the shoulder or the elbow on both sheets.
- Cutout seams at the elbows and the shoulders stay as before.

## Conclusions

- The uniform scale works as specified: one `k`, no resampling, no per-part value, the C0.5 skeleton unchanged, both dimension checks kept.
- B1: `joint_residuals` PASS, feet on the ground line, no gap. Best candidate for owner validation.
- B3: `joint_residuals` PASS and feet on the ground line, but a new 9 px waist gap. B3 needs either more torso or hips overlap in the artwork or an owner decision.
- `scale` stays FAIL on both by design (source size). The owner decides whether the `uniform_scale` check is enough for the MVP acceptance.

## Owner validation

Archive `research/v2-m1-scale/scale-packages.tar.gz` (both `assemble/` folders), SHA-256 in `scale-packages.tar.gz.sha256`. Commands as in [the Spine validation procedure](V2_M1_SPINE_VALIDATION.md), with the new package paths:

```sh
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --package <abs path>/B1/assemble --out <new dir B1>
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --package <abs path>/B3/assemble --out <new dir B3>
npm start --workspace @aigg/viewer -- <new dir B1>/body/export
```

Check in Spine: each region attachment shows Scale 0.8859 (B3) or 0.9201 (B1), the feet are on the ground line, and `idle` and `wave` play. In B3 look at the waist.

## Evidence (private project files)

`research/v2-m1-scale/`: `B3/`, `B1/` (descriptor with the scale, command reports, `check/`, `extract/`, `assemble/`, `diag/`, `spine-core-precheck.json`, `measure.json`), `scale-packages.tar.gz` and its SHA-256, `visual/` (setup before and after, `idle` and `wave` after, B3 waist, knees), `scripts/`.
