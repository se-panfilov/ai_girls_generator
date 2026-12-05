# Character-first generation: research direction for Stage 3

**Status.** The research priority in section 2 is accepted by the owner (D38 in [the decision log](../DECISIONS.md#d38-character-first-research-direction)).
All other sections are **proposed**. The workflow in section 3 is a research workflow. It is not an accepted pipeline architecture, and no code exists for it.
The hypotheses in section 4 are not verified. The experiment in section 5 is not authorized for execution.

Related documents:

- [Roadmap: Stage 3 and the Quality Gate (D37)](../ROADMAP.md#stage-3-character-generation-quality-research)
- [Pipeline v2 ADR](PIPELINE_V2_ADR.md) (D35)
- [Pipeline v1 and its deprecation policy](../PIPELINE_V1.md)
- [AIGG Studio ADR](AIGG_STUDIO_ADR.md) (D36)
- [T0 ADR: template-first architecture](T0_TEMPLATE_FIRST_ARCHITECTURE.md) (D27, open)
- [Pipeline v2 construction and calibration](V2_CONSTRUCTION_AND_CALIBRATION.md)

## Contents

1. [Context](#1-context)
2. [Decision](#2-decision)
3. [Proposed character-first workflow](#3-proposed-character-first-workflow)
4. [Research hypotheses](#4-research-hypotheses)
5. [Proposed first experiment: CF-1](#5-proposed-first-experiment-cf-1)
6. [Architecture principles](#6-architecture-principles)
7. [Relation to existing decisions and workflows](#7-relation-to-existing-decisions-and-workflows)
8. [Risks](#8-risks)
9. [Open questions](#9-open-questions)

## 1. Context

The primary product goal of AIGG is beautiful, consistent, rig-compatible 2D game characters with minimal manual finishing (D37).
Stage 3 of the roadmap, Character Generation Quality Research, must find an approach that can reach the [Quality Gate](../ROADMAP.md#quality-gate). The roadmap lists four candidate approaches and selects none.

Image generation models can possibly make a coherent, attractive whole character more easily than many separate body parts that must agree in anatomy, perspective, and style.
This is a research hypothesis. It is not a verified fact.

Current evidence and its limits:

| Evidence                                                                                                    | What it shows                                                                                                        | What it does not show                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Pipeline v2 E1/E2 and the V2-M1 pilot ([E2 results](V2_M1_E2_RESULTS.md), [pilot](V2_M1_ASSEMBLY_PILOT.md)) | Generated modular sheets can be extracted, assembled, and animated for the tested scope. No sheet hit the target.    | It does not show that whole-character generation gives better art. The sheets and a whole-character image were not compared.          |
| Pipeline v1 studies L0-1b to L0-1g, MVP-A, MVP-E ([Pipeline v1](../PIPELINE_V1.md#experiments-and-results)) | Decomposition of a purchased concept image needs reconstruction of hidden content (thighs, shoulders, hair, joints). | They used single-view art that was not drawn for the rig, and no geometry check before decomposition. They do not test this workflow. |

Do not use these results as proof for or against the character-first direction. They are context for the hypotheses in section 4.

## 2. Decision

**Accepted by the owner (D38).**

- The preferred research direction for Stage 3 is **whole-character generation followed by modular decomposition** (the character-first direction).
- Pipeline v2 (direct modular generation) stays implemented, available, and the primary workflow (D35). It is the experimental baseline for comparisons.
- The character-first direction is a research priority. It is not an accepted replacement pipeline architecture.

Not changed by D38:

- D35 stays accepted. Pipeline v2 is the primary workflow. Pipeline v1 stays deprecated and retained. D38 does not reopen D35.
- D37 stays authoritative. The stage order, the Quality Gate, and its open rubric items do not change. D38 only gives a preferred direction inside Stage 3.
- D33 stays accepted, including the research budget rule and the safeguards. D36 stays accepted. No Studio implementation is authorized.
- D38 closes no other entry. D27, D28, D29, D31, and all other open decisions stay open.
- No model, tool, GPU rental, paid API call, generation run, or experiment is authorized. The owner authorizes each task separately.
- No change to the rig contract, C0.5, the shared skeleton, the animation set, the existing prompts, or the existing experimental evidence.

## 3. Proposed character-first workflow

**Proposed.** The stage letters A to G name the stages of this research workflow only. They are not the D37 stage numbers, and they are not Pipeline v2 steps.

```text
A character design      (canonical view + optional auxiliary views)  -> human approval
B geometry analysis     (landmarks, proportions, rig comparison)      -> compatibility result
C beta decomposition    (parts from the canonical view, temporary material-aware fill)
D rig preview           (neutral and diagnostic poses)               -> human decision
E AI repair             (optional, local, protected pixels kept)     -> back to D
F calibration           (optional, AIGG Studio direction)            -> back to D
G production export     (validation, export, preserved artifacts)    -> production acceptance gate
```

### Stage A: character design

- Generate one visually coherent character.
- Possible views:
  - A **canonical view**: the three-quarter view that agrees with the intended rig.
  - A front reference.
  - A back reference.
  - Optional: a side view or another pose.
- The necessary set of views is a research question (H2).
- The canonical view is the primary geometric and artistic source of the initial character package.
- **Auxiliary views** give supporting information: appearance, materials, anatomy, clothing, and occluded areas.
- Do not assume that views generated independently have the same proportions.
- A human approves the character design. An agent never records this approval.

### Stage B: geometry analysis

Before decomposition:

1. Estimate the anatomical landmarks.
2. Measure the proportions.
3. Compare them with the shared rig.
4. Find out if one global (uniform) scale and bounded calibration are sufficient.
5. Identify poses or anatomical relations that are possibly incompatible with the rig.

- A visually attractive character does not automatically pass the geometry compatibility check.
- The canonical view sets the initial geometry. An auxiliary view must not silently override it.
- If necessary, research pose normalization or geometry-guided editing as a separate capability. This document does not authorize that research.

### Stage C: beta decomposition

Make the initial modular parts from the approved canonical view.

Goals:

- Keep the original visible artwork where possible.
- Extract independent parts.
- Make plausible complete silhouettes.
- Supply sufficient geometry around the joints.
- Fill occluded areas with temporary artwork that agrees with the material.

The temporary material agrees with the visible surface:

| Hidden area        | Temporary material |
| ------------------ | ------------------ |
| Exposed skin       | Skin               |
| Clothing           | Fabric             |
| Hidden hair region | Hair               |

- Do not use a skin-colored fill for all areas.
- The temporary artwork does not need production-quality texture detail.
- Record the origin of the content: extracted, synthesized, or manually adjusted. The record format is not decided (see section 9).

### Stage D: rig preview and human decision

- Assemble the beta parts on the shared rig.
- Show the neutral pose and the diagnostic poses.
- Use a bounded rig stress test. It covers the shoulders, elbows, wrists, torso and waist, hips, knees, and ankles. The rotation ranges are not decided (see section 9).
- Look for visible gaps, clipping, silhouette breaks, overlaps, wrong exposed material, and proportion problems.

The human selects one result:

| Human decision            | Next stage |
| ------------------------- | ---------- |
| Accept                    | G          |
| Request a targeted repair | E          |
| Request calibration       | F          |
| Reject and regenerate     | A          |

An automatic geometry PASS is not artistic approval.

### Stage E: optional AI repair

Repair local defects. Do not regenerate complete parts that are already satisfactory.

The repair uses three **artwork zones**:

| Zone       | Content                                           | Rule                                                      |
| ---------- | ------------------------------------------------- | --------------------------------------------------------- |
| Protected  | Original approved pixels                          | Keep them, unless a human explicitly authorizes a change. |
| Repairable | Local regions with artifacts or wrong transitions | A repair can change them.                                 |
| Generated  | Occluded or missing content                       | A repair can reconstruct them.                            |

- A repair can use approved reference views.
- Keep the intended silhouette and the landmarks where possible.
- If a repair changes the geometry, the affected measurements become invalid. Do the validation again.
- Never silently replace satisfactory artwork.

### Stage F: optional interactive calibration

- Use the AIGG Studio direction (D36) for the final attachment positions and visual corrections.
- Calibration must not silently change the shared skeleton.
- Keep artwork geometry, rig joints, and attachment transforms separate.
- Record manual corrections. They must be reproducible.
- After calibration, update the preview and do the related validation again.

### Stage G: production export

Validate and export the accepted character. Keep:

- The approved character references.
- The original generated images.
- The extracted parts.
- The repair masks and the derived artwork.
- The calibration data.
- The validation evidence.
- The provenance and the version information of each artifact.

Production acceptance stays a separate gate. Export is not acceptance.

## 4. Research hypotheses

**Not verified.** Each hypothesis needs comparative evidence. This document gives no confidence values.

| Id  | Hypothesis                   | Statement                                                                                                                                  | Comparison that can test it                                                           |
| --- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| H1  | Whole-character quality      | A coherent whole-character image gives better initial art quality and anatomy than direct modular-sheet generation.                        | Character-first results against the Pipeline v2 baseline, with the same rubric.       |
| H2  | Auxiliary views              | More than one view improves the reconstruction of occluded parts and the clothing consistency enough to justify the cost.                  | Single-view against multi-view-assisted decomposition (CF-1).                         |
| H3  | Simplified occluded geometry | Temporary material-aware fill gives usable beta assemblies without complete AI reconstruction.                                             | Stage D results of CF-1, with the rig stress test.                                    |
| H4  | Local repair                 | Editing with protected original pixels and local inpainting keeps identity and art consistency better than regeneration of complete parts. | A later experiment. It needs a separate approval.                                     |
| H5  | Geometry-first validation    | Geometry analysis before decomposition decreases wasted decomposition and repair work.                                                     | Records of the characters that Stage B stops, and of the work that the stop prevents. |

The owner-approved part is only the research priority (section 2). The hypotheses are not approved facts.

## 5. Proposed first experiment: CF-1

**Proposed. Not authorized for execution.** The owner authorizes the experiment, the reference, the tools, and any models or GPU separately.

### 5.1 Research budget (D33)

| Item                                    | Content                                                                                                                                                            |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Blocker                                 | Stage 3 needs evidence for the preferred direction. No data shows if auxiliary views are necessary for decomposition of one approved character.                    |
| Smallest experiment                     | One approved character reference, one target rig, two decomposition variants. No AI repair.                                                                        |
| Acceptance criterion of the study       | Both variants are assembled on the same rig, the same rubric scores them, and the report compares each dimension. The study does not decide the Quality Gate.      |
| Why existing evidence is not sufficient | The Pipeline v1 studies used single-view purchased art that was not drawn for the rig. The Pipeline v2 studies used modular sheets. No study used auxiliary views. |

### 5.2 Variants

| Variant | Name                              | Input to Stage C                                          |
| ------- | --------------------------------- | --------------------------------------------------------- |
| CF-1a   | Single-view decomposition         | The canonical view only.                                  |
| CF-1b   | Multi-view-assisted decomposition | The same canonical view and the approved auxiliary views. |

Keep these items the same in both variants:

- The canonical input image.
- The target rig and its geometry (the C0.5 candidate skeleton with uniform scale, unless the owner selects another).
- The evaluation method and the rubric.
- The repair policy: no AI repair in CF-1, unless the owner approves it separately.
- The decomposition technique, apart from the use of the auxiliary views.

### 5.3 Evaluation

Score each variant for:

1. Preservation of the appearance.
2. Anatomical and geometric consistency.
3. Completeness of hidden regions.
4. Joint coverage under rotation (the Stage D stress test).
5. Artistic defects.
6. Human finishing effort.
7. Cost and repeatability.

Keep the evaluation dimensions of [the roadmap](../ROADMAP.md#evaluation-dimensions) separate in the report.
The rubric, the scorer, and the effort limits are the open Stage 3 items of D37. CF-1 does not set them.

### 5.4 Baseline

The existing direct modular workflow (Pipeline v2) is the baseline for later end-to-end comparisons (H1).
CF-1 compares two decomposition variants only. It does not compare the character-first direction with Pipeline v2.

### 5.5 Restrictions

- Synthetic data in tests. Generated and licensed images stay outside Git until the storage decision.
- A licensed test asset keeps its restrictions. A test character is not an approved product character.
- The content rules (D34) apply to every prompt and image.
- Record the provenance of each generated result (model SHA-256, seed, workflow, tool versions, prompt).

## 6. Architecture principles

**Proposed.** These principles are for later design work. This document implements none of them. It adds no storage system, database, service, or file-format schema.

1. The approved character design is the primary visual source of truth.
2. Modular sheets and individual PNG parts are derived representations.
3. The shared rig stays the geometric target.
4. The canonical view and the auxiliary views have different responsibilities.
5. AI repair respects protected content.
6. Human decisions are explicit and auditable.
7. Each stage makes versioned, reproducible artifacts.
8. Technical validation and artistic acceptance are independent.
9. An optional stage does not become mandatory without evidence.

Principle 2 applies to the character-first direction. It does not change the input of Pipeline v2, where the modular sheet is the input (D35). The canonical package format (PNG parts plus `character.json`) does not change.

## 7. Relation to existing decisions and workflows

### 7.1 Pipeline v2 (D35)

| Topic                     | Pipeline v2 (primary, implemented for the tested scope)            | Character-first direction (research)                                              |
| ------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Generated artifact        | A modular character sheet with separate parts.                     | A whole character in the canonical view, with optional auxiliary views.           |
| Source of truth           | The sheet and its parts.                                           | The approved character design. Parts are derived.                                 |
| Hidden content and joints | The sheet must supply them.                                        | Beta decomposition fills them with temporary material-aware artwork, then repair. |
| Geometry check            | After extraction, at mapping and assembly (`sheet-assemble`).      | Before decomposition (Stage B), and again after decomposition.                    |
| Human steps               | Sheet review, calibration, approval.                               | Design approval, rig preview decision, optional repair and calibration, approval. |
| Status                    | Primary workflow (D35). Stage 1 demonstrated for the tested scope. | Preferred Stage 3 research direction (D38). Not an accepted architecture.         |

Pipeline v2 is not deprecated, replaced, or deleted. Its tools (`sheet-extract`, `sheet-assemble`, uniform scale) stay available.
Assembly, Spine export, and web playback of the character-first parts can possibly reuse the Pipeline v2 back-end steps. This is an assumption. Verify it in the first experiment.

### 7.2 Pipeline v1 (D35)

The character-first direction also decomposes a whole image. It is not a return to Pipeline v1:

| Topic          | Pipeline v1 (deprecated)                              | Character-first direction                                      |
| -------------- | ----------------------------------------------------- | -------------------------------------------------------------- |
| Input image    | A purchased concept, not drawn for the rig.           | A generated design in a canonical view for the rig.            |
| Views          | One.                                                  | One canonical view, optional auxiliary views.                  |
| Geometry check | After decomposition, with manual landmarks.           | Before decomposition (Stage B).                                |
| Hidden content | Decomposition completion and deterministic underlays. | Material-aware temporary fill, then optional protected repair. |

Pipeline v1 stays deprecated and retained. The use of Pipeline v1 tools (for example See-through or `assemble-body`) in a character-first experiment needs an owner decision under [the Pipeline v1 policy](../PIPELINE_V1.md#deprecation-and-compatibility-policy). A new feature for a Pipeline v1 tool also needs an owner request.

### 7.3 Other decisions

| Decision                            | Relation                                                                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D37 (quality-first)                 | Authoritative. D38 is a preferred direction inside Stage 3. The Quality Gate decides the product question.                                                        |
| D33 (MVP-first)                     | The research budget rule applies to CF-1 and to each later experiment.                                                                                            |
| D36 (AIGG Studio)                   | Stage F uses the Studio direction. It is Stage 5 of D37 and waits for the Quality Gate. No implementation is authorized.                                          |
| D27 (production-art strategy, open) | The character-first direction is near the W → L → M route of [the T0 ADR](T0_TEMPLATE_FIRST_ARCHITECTURE.md). D27 stays open. Stage 3 results can be input to it. |
| D31 (L technique, open)             | The decomposition technique for Stage C is not selected. D31 stays open.                                                                                          |
| D34 (content rules)                 | Apply to all views, repairs, and prompts.                                                                                                                         |
| Rig contract                        | Not changed. A character must fit the contract. Stage B does not change the contract to make one character pass.                                                  |

## 8. Risks

| Risk                                                                       | Effect                                                         | Mitigation (proposed)                                                                  |
| -------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| The generated pose or proportions do not fit the rig.                      | Decomposition work is wasted.                                  | Stage B before Stage C (H5).                                                           |
| Auxiliary views have other proportions or details than the canonical view. | The parts disagree, or an auxiliary view changes the geometry. | The canonical view sets the geometry. Auxiliary views are supporting information only. |
| Hidden-content reconstruction has the same difficulty as in Pipeline v1.   | Joint gaps and visible temporary fill in motion.               | Stage D stress test. Record defects. Do not hide them.                                 |
| Repair changes approved pixels or identity.                                | Loss of the approved design.                                   | Protected zones. Revalidation after a geometry change.                                 |
| A good result on one character is reported as reliability.                 | Wrong product decision.                                        | One character shows feasibility only (D37 evaluation dimensions).                      |
| The direction becomes the de facto pipeline without a decision.            | D35 is bypassed silently.                                      | A change of the primary workflow needs a separate owner decision.                      |

## 9. Open questions

These questions are for the owner. None is decided in this document.

1. **Character reference for CF-1.** Which approved character reference does CF-1 use, and how is it made? A licensed test asset has only the views that its source has, and it keeps its restrictions.
2. **Views.** Which auxiliary views does CF-1b use (front, back, side)?
3. **Decomposition technique.** Which technique does Stage C use in CF-1: manual cutout, a segmentation tool, or another tool? A Pipeline v1 tool needs an owner decision.
4. **Models and GPU.** Which models and resources does CF-1 use? Each model needs an approved status in [the model license registry](../MODEL_LICENSES.md).
5. **Stress test ranges.** Which rotation ranges does the Stage D rig stress test use for each joint?
6. **Content-origin record.** How is the extracted, synthesized, or manually adjusted origin recorded (per region or per pixel), and where?
7. **Rubric.** The Stage 3 rubric, the test set, and the effort limits are open items of D37. Does CF-1 wait for them, or use a preliminary rubric?
8. **Primary workflow.** If the hypotheses are confirmed, does the owner change the primary workflow? This needs a separate decision. D38 does not make it.
