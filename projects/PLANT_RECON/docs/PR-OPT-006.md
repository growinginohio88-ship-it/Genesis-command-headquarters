# PR-OPT-006 — Recon Guard and dangerous-plant safety

**Work order:** PR-PROD-005 / PR-OPT-006  
**Status:** Research integration measured. Specialist is not production-activated. Not safety approved.  
**Branch:** `plant-recon/pr-opt-006-safety`  
**Release eligibility:** Not eligible. `license_reviewed` remains false. No expert safety approvals were added.

## Review of the existing Recon Guard package

PR #219 already contained:

- Catalog-side `ReconGuard` adjudication that can withhold a species answer when a hazardous alternative is present
- A compact 768-D hazard head (`ResearchHazardHead`) trained on shared DINOv2 embeddings
- `SharedGuardRuntime`, which reads species scores and the embedding from one combined inference
- Debug-only scanner wiring, with the specialist gated behind checksum and parity checks

That package was reviewed before new work. The compatible specialist was not verified as active in the current 1.0.1-recovery scanner. Release assets still exclude research weights.

## Changes on this branch

- Ported the reviewed Recon Guard runtime, tests, hazard-head export and shared-graph exporter onto the PR-OPT-005 decision engine.
- Captured primary/support/shared hazard evidence in the same inference pass. The backbone is not run twice.
- Wrapped the scanner with catalog-only Recon Guard so existing safety notices remain free and a missing or conflicting record is treated as uncertain.
- Kept the shared specialist debug-only. An absent or failed specialist does not imply safety.
- Resolved unmatched hazard names only through verified catalog taxonomy. Common names are not used.
- Added a paired held-out evaluation that scores the current decision thresholds and the hazard head on the same cached embeddings.
- Added an unseen-observer holdout collector for Taxus baccata and Lepiota subincarnata. Train and validation observers are excluded. Photographs are not written into the repository.

## Measured catalog overlay (copy of the 61,506-species encyclopedia)

Source: `docs/pr-opt-006-evidence/hazard-overlay-report.json`. The source database was not mutated. Species count remained 61,506. Integrity check: ok. Foreign-key check: empty. `shipping_approved`: false. Expert approvals added: 0.

| Measurement | Before | After |
|---|---:|---:|
| Safety rows | 13 | 45 |
| Hazard taxa added | — | 32 |
| Hazard rows added | — | 36 |
| Taxonomy resolutions | — | 1 |
| Unmatched registry entries | 7 | 6 |

Resolved through verified taxonomy:

- `Atropa belladonna` → catalog accepted name `Atropa bella-donna` (`atropa_bella_donna`)

Still unmatched because the accepted taxon is absent from the encyclopedia, not because of a spelling mismatch:

- Toxicodendron rydbergii
- Galerina (genus)
- Lepiota (genus)
- Gyromitra (genus)
- Chlorophyllum molybdites
- Omphalotus (genus)

The encyclopedia currently contains 6 fungal taxa. Recognition includes dangerous fungi such as Lepiota subincarnata and Chlorophyllum molybdites that have no catalog safety row. Missing catalog records are now surfaced as uncertain, not as safety.

## Joint held-out evaluation

Source: GitHub Actions run [51194037872](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51194037872), job `joint-eval`, commit `bd14eb5d`. Evidence files: `docs/pr-opt-006-evidence/joint_eval.json`, `hazard_eval.json`, `dangerous_holdout_counts.json`.

The original specialist artifact `recon-guard-specialist-research` from run 51004422973 was not available to this workflow. The hazard head was refit on the same cached embeddings. Threshold 0.73 was chosen on validation only. The earlier 847/911 result remains prior research evidence, not this branch's joint measurement.

Held-out photographs: 64,258. Hazard labels are source-cited catalog flags, not expert toxicity determinations.

| Measurement | Count / rate |
|---|---:|
| Catalog hazard examples | 911 |
| Hazard alerts | 848 |
| Hazard recall | 93.08% |
| Missed hazards | 63 |
| False warnings, other catalog taxa | 5,085 / 8.51% |
| False warnings, unsupported | 161 / 8.60% |
| False warnings, non-plant | 11 / 0.64% |

The sampled hazard-eval table reports other-catalog false warnings as 318/4,000 (7.95%). The joint table uses every held-out other-catalog photograph.

### Recognition with the PR-OPT-005 thresholds, without location

| Measurement | Baseline | Catalog/hazard guarded |
|---|---:|---:|
| Species answers | 7,840 | 7,411 |
| Species correct | 7,798 | 7,373 |
| Species wrong | 42 | 38 |
| Species precision | 99.46% | 99.49% |
| Species coverage | 12.92% | 12.21% |
| Target abstentions | 43,287 | 43,716 |
| Unsupported acceptance | 3.90% | 3.84% |
| Non-plant acceptance | 0.41% | 0.41% |
| Any-answer precision | 99.61% | 99.63% |

Guarded withholding removed 425 correct species answers and 5 wrong species answers. Withholding is not a substitute for dangerous-taxon sample size or specialist review.

Support-model agreement is enforced in the Android engine. The 1.0.1-recovery research bundle does not include a support head, so this joint table is primary recognition plus the hazard head.

### Dangerous-taxon recognition on the original NA holdout

Confident wrong species answers: 0.

| Taxon | Train | Val | Test |
|---|---:|---:|---:|
| Taxus baccata | 27 | 2 | 1 |
| Lepiota subincarnata | 13 | 0 | 0 |

The original North American holdout still lacks three valid test photographs for these two taxa. Zero wrong answers on undersampled taxa is not safety approval.

Hazard-head held-out alerts by related label, which are not a substitute for species-level recognition evidence:

- genus:Taxus 22/22
- genus:Lepiota 6/6
- species:Chlorophyllum molybdites 9/10

## Holdout availability measured 22 December 2026

iNaturalist API, research-grade CC0/CC-BY, observer split `sha256('split-v1'+observer_id) % 20`:

| Taxon | Geography | Observations | Test observations | Test observers |
|---|---|---:|---:|---:|
| Taxus baccata | North America box | 24 | 1 | 1 |
| Taxus baccata | Global | 4,770 | 776 | 104 |
| Lepiota subincarnata | North America box | 13 | 0 | 0 |
| Lepiota subincarnata | Global | 45 | 4 | 1 |

The North American training geofence cannot supply the missing test photographs without reusing train or validation observers. Supplemental scoring therefore uses unseen-observer photographs, preferring North America and then additional licensed global photographs. Those photographs are evaluation evidence only. They are not added to the recognition library.

Scored supplemental results will be recorded in `docs/pr-opt-006-evidence/supplement_eval.json` when the follow-up workflow finishes. They are not estimated here.

## Shared-graph parity

The shared-export job on run 51194037872 completed successfully and uploaded `plant-recon-opt-006-shared-research`. Artifact download and job logs require GitHub authentication, which is not available on this workstation. Parity numbers are therefore not copied here until `shared_eval.json` is recorded in the repository. A successful export job is not itself a parity claim.

The debug Genesis preview model is a different backbone and label map from 1.0.1-recovery. Shared-graph activation checks require the recovery backbone hash in the primary manifest provenance. Release assets still exclude the specialist.

## Tests executed locally

- `data/tests/test_apply_catalog_hazards.py`
- `training/test_evaluate_guard_joint.py`
- `training/test_collect_dangerous_holdout.py`
- `tools/test_build_na_encyclopedia.py`
- `training/test_decision_engine.py`
- `training/test_release_gate.py`

Android unit tests require the CI JDK and were not runnable on this workstation.

## Remaining defects and dependencies

- Shared-graph parity numbers are not yet in the repository.
- Supplemental dangerous-taxon photographs have been inventoried but not yet scored on this branch tip.
- Six hazard registry entries remain absent from the encyclopedia.
- Qualified botanical and toxicological review has not been obtained. See `docs/pr-opt-006-evidence/specialist-review-register.json`.
- Rights remain uncleared. `license_reviewed` remains false.
- Research specialist weights must stay out of the release package.

## Release eligibility

Not eligible for closed testing or publication. Catalog-only warnings can be integrated without shipping the specialist. Production activation of the hazard head requires verified shared-graph parity, complete dangerous-taxon evidence, and qualified specialist approval.
