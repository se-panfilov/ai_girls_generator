# V2-M1 assembly pilot: B3 and B1 on C0.5

**Draft. Measured.** Bounded pilot under the owner authorization that followed [the E1/E2 results](V2_M1_E2_RESULTS.md#8-practical-assembly-feasibility-separate-question).
Question: can existing generated sheets be assembled and animated on the C0.5 candidate skeleton with the existing tools, without major geometric distortion?
No new generation, no artwork repair, no prompt, reference or contract change, no tool change. The sheets, parts, packages and renders are private project files (`research/v2-m1-pilot/`). Nothing generated is in the repository.

## Inputs

| Item       | Value                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sheets     | B3 (main), B1 (comparison). Original owner PNGs, unchanged. File SHA-256 `7d29e8a3…17c9` (B3), `c18d5e01…5442` (B1), equal to `results/sheets/SHA256SUMS`.   |
| Contract   | `packages/control/test/fixtures/c05-candidate/rig.contract.json`, `humanoid_girl_v1_c05_candidate` 0.3.0, unchanged.                                         |
| Tools      | `@aigg/control` 0.17.0 at the current `master`: `sheet-check`, `sheet-extract`, `sheet-assemble`. Package check of `spine-validate` (without the Spine CLI). |
| Descriptor | E1/E2 draft descriptor (boxes unchanged) plus joints, see below.                                                                                             |

### Joints in the descriptor

`sheet-assemble` keeps the C0.5 joints and bone lengths. It places each part so that the descriptor joint of the slot bone is on the contract joint, and reports the other descriptor joints as residuals.
The contract allows a child joint only on the 8 limb parts (overlap child bones), so the residuals cover elbows, wrists, knees and ankles.

| Parts                                               | Joint source                                                                                                                                          | Origin |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Upper arms, forearms, thighs, shins (2 joints each) | E1/E2 rounded-end landmarks, unchanged                                                                                                                | tool   |
| Head, neck, torso, hips, hands                      | Same relative position in the opaque box (alpha ≥ 128) as the contract joint in the C0.5 fixture shape                                                | manual |
| Feet                                                | x as above; ankle `s` × 44 px (contract ankle-to-ground) above the sole, so that the sole is on the contract ground line                              | manual |
| Hair front, hair back                               | Centered on the head box, top at the cranium top, then both moved by the same vertical offset that gives the best cranium cover (B3 −7 px, B1 −20 px) | manual |

The manual rules are a temporary manual step. Script: `research/v2-m1-pilot/scripts/descriptor.mjs`.
A first B1 run with the hair at the cranium top showed the bald cranium above the hair and the bangs over the eyes. A first run with the feet by the box rule put the B3 soles about 45 px below the ground line. Both rules were changed before the recorded run.

## Results

| Step                                                                             | B3                                                      | B1                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------- |
| Hash check                                                                       | PASS                                                    | PASS                                        |
| `sheet-check` with joints                                                        | PASS                                                    | PASS                                        |
| `sheet-extract`                                                                  | PASS, 18 parts, bytes unchanged                         | PASS, 18 parts, bytes unchanged             |
| `sheet-assemble` status                                                          | FAIL (2 of 15 checks)                                   | FAIL (2 of 15 checks)                       |
| — `joint_residuals` (tolerance 38.4 px)                                          | **FAIL**: max 57.6 px (`thigh_near` → knee)             | **FAIL**: max 41.0 px (`thigh_near` → knee) |
| — `scale`                                                                        | **FAIL**: 18 parts not at rectangle size, not resampled | **FAIL**: same                              |
| — other 13 checks (hierarchy, draw order, setup render, wave, near-arm coverage) | PASS                                                    | PASS                                        |
| `spine-validate` package check (no Spine CLI)                                    | PASS (19 files)                                         | PASS (19 files)                             |
| Spine CLI import and export, browser viewer                                      | Not run (owner step, Spine on the owner's Mac)          | Not run                                     |

The tool status FAIL is recorded as is. It is not waived. The current tools have no supported global scale step: the descriptor field `scale.sheetPxPerContractPx` is parsed but not used, and `sheet-assemble` does not resample.
So the pilot ran at native sheet scale only, and the previews are diagnostic.

### Joint residuals after placement (px, child joint minus contract joint)

| Child joint | B3   | B1   |
| ----------- | ---- | ---- |
| Near elbow  | 16.0 | 11.4 |
| Near wrist  | 14.0 | 15.0 |
| Far elbow   | 5.1  | 10.0 |
| Far wrist   | 9.5  | 10.3 |
| Near knee   | 57.6 | 41.0 |
| Far knee    | 21.5 | 14.9 |
| Near ankle  | 30.1 | 17.9 |
| Far ankle   | 33.0 | 12.2 |
| Mean        | 23.4 | 16.6 |

The knee and ankle residuals point down: the legs are longer than C0.5 at native scale (B3 strict thigh 1.07–1.19, shin 1.10–1.11; B1 thigh 1.03–1.14, shin 1.03–1.06).
The arm residuals are within the tolerance on both sheets.

### Poses

Renders with the package's local renderer (not Spine) at setup, `idle` t = 1 s, `wave` t = 0.4 s and t = 1 s: `research/v2-m1-pilot/<sheet>/diag/`, overview `visual/overview-setup-idle-wave.png`.

- Joint coverage: in every pose, all 17 body joints have art within 3 px, and no transparent pixel is within 12 px of a joint (B3 and B1).
- Gaps or breaks: none seen at the neck, shoulders, elbows, wrists, waist, knees or ankles.
- Overlap problems:
  - Knees: the thigh end is wider than the shin top, so a step shows at the knee. Stronger on B1. Overlap is longer than in C0.5 (the near knee residual).
  - B3 lower legs: with the soles on the ground line, the trouser hem goes down to about 38 px below the ground line, past the soles. B1: about 22 px.
- Cut edges: the outline of each part end shows at the elbows and the shoulder line (cutout seams). No open part end is exposed.
- `wave`: the near arm rises without a gap at the shoulder or elbow; the hand stays attached.
- Coherence: setup, `idle` and `wave` look like one character on both sheets.

The demonstration animations move only the near arm, the spine, the chest and the head. Knees, ankles and the far arm do not rotate in this pilot.

### Scale

| Item                                            | B3                                                       | B1                                           |
| ----------------------------------------------- | -------------------------------------------------------- | -------------------------------------------- |
| Effective global scale (`s`, thigh-based)       | 1.128                                                    | 1.087                                        |
| Crown to ground line, assembled                 | 1285 px (contract figure 1240 px, 1.04)                  | 1319 px (1.06)                               |
| Parts scaled or deformed in the pilot           | None (bytes unchanged)                                   | None                                         |
| Per-part length difference after a global 1/`s` | up to −16 % (far forearm, rule value), +5 % (near thigh) | up to −13 % (far forearm), +5 % (near thigh) |

### Artistic defects (not geometric)

B3: sleeves on the torso and on the upper arms (double sleeve when the arm rises), skin-colored hips top, small neck, flat-cut `hand_near` top.
B1: large head (head ratio 1.32), small shoulder caps on the torso, shin-top notch (hidden under the thighs).
These do not cause a gap or a break in the tested poses.

## Comparison

| Item                        | B3                          | B1                     |
| --------------------------- | --------------------------- | ---------------------- |
| Max / mean residual         | 57.6 / 23.4 px              | **41.0 / 16.6 px**     |
| Native scale                | 1.128                       | **1.087**              |
| Head proportion             | **1.11**                    | 1.32                   |
| Construction (top parts)    | 2 defects, sleeve ownership | **0 defects**          |
| Hair placement              | small shift (−7 px)         | larger shift (−20 px)  |
| Knee step, hem below ground | smaller step, 38 px hem     | larger step, 22 px hem |

B1 fits the C0.5 joints better; B3 has the better head proportion.

## Conclusions

- **Assembly feasibility: PASS** for the tested scope (setup, `idle`, `wave`, local renderer), for both sheets. All parts are extracted, placed, attached and animated without visible gaps or breaks.
  Not yet confirmed in Spine: the Spine CLI import and export and the browser playback are owner steps.
- **Strict C0.5 compatibility: PARTIAL** for both sheets. No part needed per-part scaling or deformation, and all arm residuals are inside the tolerance.
  But the `joint_residuals` and `scale` checks fail, and the leg chain does not fit the contract at native scale (knee residual above tolerance, trouser hem below the ground line). A global scale is necessary, and the existing tools do not support one.

An assembly PASS here does not show strict geometric compatibility.

## Smallest next action

1. Owner: run `spine-validate` and the viewer on the two pilot packages (no code change). This confirms the result in Spine and in the browser runtime.
2. Owner decision: whether a minimal global scale step may be added. One option is to use the existing descriptor field `scale.sheetPxPerContractPx` as a uniform scale of the region attachments in `sheet-assemble`, without pixel resampling. That is a tool change and a separate task.

Owner commands (macOS, from the repository root, after `tar -xzf pilot-packages.tar.gz` from `research/v2-m1-pilot/`):

```sh
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --package <abs path>/B3/assemble --out <new dir B3>
node packages/control/dist/src/cli.js spine-validate --spine /Applications/Spine.app/Contents/MacOS/Spine --package <abs path>/B1/assemble --out <new dir B1>
npm start --workspace @aigg/viewer -- <new dir B3>/body/export
```

The pilot stops here.

## Evidence (private project files)

`research/v2-m1-pilot/`:

- `B3/`, `B1/`: `descriptor.sheet.json`, `manual-joints.json`, `check/`, `extract/`, `assemble/` (Spine JSON, unchanged part PNGs, evidence, previews), `diag/` (full-size pose renders, `joints.json`), command reports.
- `pilot-packages.tar.gz` (both `assemble/` folders) and its SHA-256.
- `visual/`: overview, head and hair, torso and elbows, knees, feet, wave shoulder.
- `scripts/`: `descriptor.mjs`, `render.mjs`, `side.mjs`.
