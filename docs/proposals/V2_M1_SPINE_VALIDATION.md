# V2-M1 Spine and viewer validation of the B3 and B1 pilot packages

**Draft. Owner procedure plus assessment.** Follows [the assembly pilot](V2_M1_ASSEMBLY_PILOT.md).
Part 1 is the macOS procedure that validates the two pilot packages in the real Spine CLI and the browser viewer. The owner runs it, because Spine is installed only on the owner's Mac.
Part 2 is a bounded feasibility assessment of one uniform scale through the existing descriptor field `scale.sheetPxPerContractPx`. Nothing is implemented.
No character, prompt, C0.5, or pipeline code changes. The packages and all results stay private (project files, not Git).

## Status

| Level                                           | B3                                                  | B1         |
| ----------------------------------------------- | --------------------------------------------------- | ---------- |
| `sheet-assemble` (pilot)                        | FAIL: `joint_residuals`, `scale` (kept, not waived) | FAIL: same |
| Package manifests (`spine-validate` file check) | PASS                                                | PASS       |
| Agent pre-check, official `spine-core` 4.3.13   | PASS (see below)                                    | PASS       |
| `CLI_VALIDATED` (Spine CLI import and export)   | NOT RUN, owner step                                 | NOT RUN    |
| Browser viewer playback                         | NOT RUN, owner step                                 | NOT RUN    |
| `VISUALLY_VALIDATED`                            | NOT RUN, owner step                                 | NOT RUN    |

Agent pre-check: the official `spine-core` runtime from the repository dependencies reads each `spine/skeleton.json` with a stand-in atlas
(the real part sizes, no pixels): Spine data version 4.3.26, 28 bones, 27 slots, 18 region attachments, `idle` 2 s and `wave` 2.4 s.
At 10 animation times the runtime bone positions agree with the local model within 0.0002 px. This is not a Spine editor check and not a visual check.
Script: `research/v2-m1-pilot/scripts/spinecore-check.mjs`.

## Part 1. macOS procedure (owner)

`spine-validate` checks only the Spine import and export. It does not repeat the `sheet-assemble` checks, so the pilot FAIL results stay as they are. Record them next to the Spine result. Do not replace them.

### 1. Prepare

Prerequisites: the repository at the current `master`, Node.js from `.nvmrc`, and Spine 4.3 at `/Applications/Spine.app` (the earlier owner runs used 4.3.26).

```sh
cd <repository>
git checkout master && git pull
npm ci --ignore-scripts
npm run build --workspace @aigg/control
npm run build --workspace @aigg/viewer
```

Download `research/v2-m1-pilot/pilot-packages.tar.gz` from the project files to `~/aigg/v2-m1-pilot/`, then:

```sh
cd ~/aigg/v2-m1-pilot
shasum -a 256 pilot-packages.tar.gz
tar -xzf pilot-packages.tar.gz
(cd B3/assemble && shasum -a 256 -c SHA256SUMS)
(cd B1/assemble && shasum -a 256 -c SHA256SUMS)
```

Expected: the archive SHA-256 is `a71ff424a5b6bcde40b2ed5ea3c120fb98352187422f34f26402c7c400761602`, and both checks print `OK` for 24 files.
If a value differs, stop and report it.

### 2. Dry run (no Spine run)

From the repository root:

```sh
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --package ~/aigg/v2-m1-pilot/B3/assemble --out ~/aigg/v2-m1-pilot/B3-cli --dry-run
```

Expected: exit 0, JSON with `"status": "INCOMPLETE"`, `"layout": "mvp-a-body"`, `"checkedFiles": 19`, `"manifests": "PASS"`, and two planned commands (`import`, `export`).
Do the same for B1. `E_SPINE_NOT_FOUND` means the Spine path is wrong. Give the executable inside `Spine.app`, not `Spine.app`.

### 3. Spine CLI validation

Use a new output folder for each run. Add `--spine-version 4.3.26` to pin the editor version, as in the earlier runs.

```sh
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --spine-version 4.3.26 --package ~/aigg/v2-m1-pilot/B3/assemble --out ~/aigg/v2-m1-pilot/B3-cli
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --spine-version 4.3.26 --package ~/aigg/v2-m1-pilot/B1/assemble --out ~/aigg/v2-m1-pilot/B1-cli
```

Exit 0 = `CLI_VALIDATED`, 1 = a check failed, 2 = an input error. Expected PASS output for each package:

- stdout: `"status": "PASS"`, `"levels": { "CLI_VALIDATED": "PASS" }`, variant `body` with `"problems": []` and `exportedEditorVersion` `4.3.26`.
- Files in `<out>/`:
  - `cli-validation.json`;
  - `body/mvp-a-body.spine`;
  - `body/logs/import.*.log`, `body/logs/export.*.log`;
  - `body/export/`: exactly one `.json`, one `.atlas`, and the atlas page PNG files.
- In `cli-validation.json`: `differences` is empty, and `atlasRegions` has all 18 part names.

A FAIL is a result, not a reason to change the package. Keep the whole output folder.

### 4. Viewer

```sh
node packages/viewer/dist/src/cli.js ~/aigg/v2-m1-pilot/B3-cli/body/export --check
npm start --workspace @aigg/viewer -- ~/aigg/v2-m1-pilot/B3-cli/body/export
```

Expected: `--check` prints `"status": "PASS"` (format `aigg.mvp-c.viewer/0.1`). `npm start` prints `"status": "SERVING"` and a URL (default `http://127.0.0.1:5180/`).
Open the URL. The status line shows `Ready: …`, and `idle` plays in a loop. Stop the server with Ctrl+C, then do the same for `B1-cli`.

### 5. Visual check

| Pose   | Where                                                                                   |
| ------ | --------------------------------------------------------------------------------------- |
| Setup  | Spine editor: open `body/mvp-a-body.spine`, Setup mode. The viewer has no setup button. |
| `idle` | Viewer: `Idle`, watch two loops; `Pause` near the middle of the loop.                   |
| `wave` | Viewer: `Wave`, `Pause` at the raised arm, `Restart`.                                   |

Take one screenshot of each pose for each character. Check and record:

- the import and export result, and any warning in the logs;
- gaps or breaks at the neck, shoulders, elbows, wrists, waist, knees, ankles;
- clipping: parts cut at the canvas or the view edge, and the hem below the ground line (pilot value: B3 about 35 px, B1 about 20 px; the viewer shows no ground line);
- overlap problems: the knee step (expected), a wrong draw order, the hair on the face or a bald cranium edge;
- animation problems: jumps, a detached hand or forearm in `wave`, a jitter in `idle`;
- differences between the Spine editor, the viewer, and the pilot previews (`research/v2-m1-pilot/<sheet>/diag/`).

### 6. Results template

| Item                                      | B3                         | B1                         |
| ----------------------------------------- | -------------------------- | -------------------------- |
| Archive and manifest hashes               |                            |                            |
| Spine version (`exportedEditorVersion`)   |                            |                            |
| `spine-validate` status, exit code        |                            |                            |
| `differences` count, atlas regions        |                            |                            |
| Viewer `--check` status, page status line |                            |                            |
| Setup: gaps, clipping, overlap            |                            |                            |
| `idle`: problems                          |                            |                            |
| `wave`: problems                          |                            |                            |
| `sheet-assemble` FAIL checks (unchanged)  | `joint_residuals`, `scale` | `joint_residuals`, `scale` |

Upload the two output folders (`B3-cli`, `B1-cli`) as archives and the screenshots to the project files. Do not commit them.

## Part 2. Uniform scale through `scale.sheetPxPerContractPx`: feasibility

Constraints from the owner: one scale for the whole character, no per-part scale, no resampling, the C0.5 bones unchanged. Assessment only.

### Current code (static review of `master`)

| Item                                                  | Finding                                                                                                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Descriptor field                                      | `scale.sheetPxPerContractPx` is parsed and range-checked (0.05–20) in `modularsheet.ts`.                                                         |
| `sheet-extract`                                       | Does not copy the field to `extraction.json`. `sheet-assemble` reads only the manifest, so the value does not reach the assembly.                |
| `sheet-assemble` placement (`placePart`)              | Translation only: box corner = contract joint − local joint, rounded to whole px. `scale` = part size / rectangle size, an exact-equality check. |
| Skeleton writer (`regionFor`, `SpineRegion`)          | Region attachment has `x`, `y`, `rotation`, `width`, `height`; no `scaleX`/`scaleY`.                                                             |
| Local renderer (`regionImageAffine`) and corner check | Assume scale 1 and integer image boxes.                                                                                                          |
| `spine-validate` comparison (`compareExport`)         | Already compares attachment `scaleX`/`scaleY` (default 1, tolerance 1e-4). No change needed there.                                               |

### How a uniform scale would map (k = 1 / `sheetPxPerContractPx`)

- Bones: unchanged. All C0.5 joints and bone lengths stay the contract values.
- Each part keeps its anchor: the descriptor joint of the slot bone stays on the contract joint.
- Attachment offset from the bone = k × (part center − anchor joint), in contract units. The other descriptor joints map the same way for the residual check.
- Region attachment: `width`/`height` stay the image size, and `scaleX` = `scaleY` = k. The PNG bytes do not change. The Spine runtime scales the texture at draw time, so there is no source resampling.
- One k for all parts: the head, the hair, and the torso scale with the limbs, so the proportions of the art do not change.

Region attachment scale alone is sufficient for Spine: it is a standard Essential attachment property, and the export comparison already covers it.
The minimum change set is:

1. `sheet-extract` copies the value to the manifest.
2. `placePart` uses k for the placement and the residuals (no rounding).
3. The skeleton writer adds `scaleX`/`scaleY`.
4. The local renderer and the corner check support the scale.
5. The `scale` check reports the scaled size against the rectangle instead of exact equality.

That is a change in four or five source files, a manifest format revision, and tests. It needs a separate authorization.

### Predicted effect (calculation on the pilot data, no tool change)

Script `research/v2-m1-pilot/scripts/scalepred.mjs`: the pilot manifests and joints, each part scaled by k about its anchor joint, setup pose. Tolerance 38.4 px.
Values for `s` from the thighs (the E1 protocol) and, as a sensitivity, a least-squares k over the 8 limb bones.

| Sheet | k                     | Max residual    | Mean | Near knee | Far wrist | Lowest leg pixel below ground |
| ----- | --------------------- | --------------- | ---- | --------- | --------- | ----------------------------- |
| B3    | 1 (pilot)             | 57.6 (FAIL)     | 23.3 | 57.6      | 9.5       | 35.5 px                       |
| B3    | 0.886 (1/`s`, thighs) | **30.5** (PASS) | 17.8 | 22.0      | 30.5      | **1.6 px**                    |
| B3    | 0.918 (least squares) | 31.2 (PASS)     | 14.7 | 31.2      | 24.5      | 5.1 px                        |
| B1    | 1 (pilot)             | 41.0 (FAIL)     | 16.6 | 41.0      | 10.3      | 19.5 px                       |
| B1    | 0.920 (1/`s`, thighs) | **24.8** (PASS) | 15.1 | 14.4      | 24.8      | **1.5 px**                    |
| B1    | 0.950 (least squares) | 24.3 (PASS)     | 12.4 | 24.3      | 19.4      | 3.0 px                        |

- The knee residual and the ground-line overrun improve strongly. `joint_residuals` would pass on both sheets (prediction).
- The error moves to the arms: the far wrist residual grows from about 10 px to 25–31 px, because the arms are relatively short (E1/E2 ratios 0.84–0.98). It stays inside the tolerance.
- The feet then stand on the ground line with the pilot ankle rule (`s` × 44 px above the sole, which is 44 px after scaling).

### Risks and possible incompatibilities

- Texture quality: a runtime downscale to 0.89–0.92 with linear filtering. Small softening, no source change. An atlas pack scale setting must stay 1.
- Spine export: the export compares the scale values; no known problem. Not verified until Part 1 runs on a scaled package.
- Viewer: the runtime applies the attachment scale; `animation-bounds` covers it. Not verified.
- Choice of k: k from the thighs is defined before the fit (E1 protocol). A fitted k is better on average but is a tuning step. Recommend k = 1 / `s` from the thighs.
- k does not fix the shape differences: the knee width step, the short far forearm (rule value), the large B1 head. They stay as recorded.

### Assessment

Uniform region scale through the existing descriptor field is **feasible** with a small change, no resampling, and no rig change.
The calculation predicts that it removes the two pilot failures on the legs (knee residual, ground overrun) for B3 and B1. It does not make the arms better.
Recommend: decide after Part 1. If Spine and the viewer pass at native scale, authorize the scale change as one small task, then repeat Part 1 on the scaled packages.

## Evidence (private project files)

`research/v2-m1-pilot/`: `pilot-packages.tar.gz` (+ `.sha256`), `B3/spine-core-precheck.json`, `B1/spine-core-precheck.json`,
`scale-assessment/B3-prediction.jsonl`, `scale-assessment/B1-prediction.jsonl`, `scripts/spinecore-check.mjs`, `scripts/scalepred.mjs`.
