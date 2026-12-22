# PR-OPT-006 — Recon Guard and dangerous-plant safety

**Work order:** PR-PROD-005 / PR-OPT-006  
**Status:** Research integration measured. Specialist is not production-activated. Not safety approved.  
**Branch:** `plant-recon/pr-opt-006-safety`  
**Evidence commit:** `eb0a1221`  
**Release eligibility:** Not eligible. `license_reviewed` remains false. No expert safety approvals were added.

## Review of the existing Recon Guard package

PR #219 already contained:

- Catalog-side `ReconGuard` adjudication that can withhold a species answer when a hazardous alternative is present
- A compact 768-D hazard head (`ResearchHazardHead`) trained on shared DINOv2 embeddings
- `SharedGuardRuntime`, which reads species scores and the embedding from one combined inference
- Debug-only scanner wiring, with the specialist gated behind checksum and parity checks

That package was reviewed before new work. Release assets still exclude research weights.

## Changes on this branch

- Ported the reviewed Recon Guard runtime, tests, hazard-head export and shared-graph exporter onto the PR-OPT-005 decision engine.
- Captured primary/support/shared hazard evidence in the same inference pass. The backbone is not run twice.
- Wrapped the scanner with catalog-only Recon Guard so existing safety notices remain free and a missing or conflicting record is treated as uncertain.
- Kept the shared specialist debug-only. An absent or failed specialist does not imply safety.
- Resolved unmatched hazard names only through verified catalog taxonomy. Common names are not used.
- Added a paired held-out evaluation that scores the current decision thresholds and the hazard head on the same cached embeddings.
- Collected and scored additional licensed holdout photographs for Taxus baccata and Lepiota subincarnata from unseen observers. Train and validation observers were excluded. Photographs were not written into the repository.

## Measured catalog overlay (copy of the 61,506-species encyclopedia)

Source: `docs/pr-opt-006-evidence/hazard-overlay-report.json`. The source database was not mutated. Species count remained 61,506. `shipping_approved`: false. Expert approvals added: 0.

| Measurement | Before | After |
|---|---:|---:|
| Safety rows | 13 | 45 |
| Hazard taxa added | — | 32 |
| Hazard rows added | — | 36 |
| Taxonomy resolutions | — | 1 |
| Unmatched registry entries | 7 | 6 |

Resolved through verified taxonomy:

- `Atropa belladonna` → catalog accepted name `Atropa bella-donna` (`atropa_bella_donna`)

Still unmatched because the accepted taxon is absent from the encyclopedia:

- Toxicodendron rydbergii
- Galerina (genus)
- Lepiota (genus)
- Gyromitra (genus)
- Chlorophyllum molybdites
- Omphalotus (genus)

The encyclopedia currently contains 6 fungal taxa. Recognition includes dangerous fungi such as Lepiota subincarnata and Chlorophyllum molybdites that have no catalog safety row. Missing catalog records are surfaced as uncertain, not as safety.

## Joint held-out evaluation

Source: GitHub Actions run [51197897897](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51197897897). Evidence: `docs/pr-opt-006-evidence/joint_eval.json`, `hazard_eval.json`.

The original specialist artifact from run 51004422973 was not available. The hazard head was refit on the same cached embeddings. Threshold 0.70 was chosen on validation only. The earlier 847/911 result remains prior research evidence.

Held-out photographs: 64,258. Hazard labels are source-cited catalog flags, not expert toxicity determinations.

| Measurement | Count / rate |
|---|---:|
| Catalog hazard examples | 911 |
| Hazard alerts | 850 |
| Hazard recall | 93.30% |
| Missed hazards | 61 |
| False warnings, other catalog taxa | 5,440 / 9.10% |
| False warnings, unsupported | 170 / 9.08% |
| False warnings, non-plant | 11 / 0.64% |

The sampled hazard-eval table reports other-catalog false warnings as 339/4,000 (8.48%). The joint table uses every held-out other-catalog photograph.

### Recognition with the PR-OPT-005 thresholds, without location

| Measurement | Baseline | Guarded |
|---|---:|---:|
| Species answers | 7,840 | 7,375 |
| Species correct | 7,798 | 7,337 |
| Species wrong | 42 | 38 |
| Species precision | 99.46% | 99.48% |
| Species coverage | 12.92% | 12.15% |
| Target abstentions | 43,287 | 43,752 |
| Unsupported acceptance | 3.90% | 3.84% |
| Non-plant acceptance | 0.41% | 0.41% |
| Any-answer precision | 99.61% | 99.63% |

Guarded withholding removed 461 correct species answers and 5 wrong species answers.

Support-model agreement is enforced in the Android engine. The 1.0.1-recovery research bundle does not include a support head, so this joint table is primary recognition plus the hazard head.

### Dangerous-taxon recognition

Confident wrong species answers on the original North American holdout: 0.

| Taxon | Original NA test photos | Supplemental held-out photos | Combined photographs | Confident wrong species answers |
|---|---:|---:|---:|---:|
| Taxus baccata | 1 | 12 | 13 | 0 |
| Lepiota subincarnata | 0 | 4 | 4 | 0 |

The original release-gate counts remain 1 and 0 because those counts come from the North American training split. Supplemental photographs are additional safety evidence. They do not change the training library.

Supplemental scoring, without location, from `supplement_eval.json`:

| Taxon | Decoded | Observers | NA photos | App correct | App wrong | App other | Raw top-1 correct | Hazard alerts |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Taxus baccata | 12 | 12 | 0 | 0 | 0 | 12 | 1 | 10 |
| Lepiota subincarnata | 4 | 1 | 0 | 0 | 0 | 4 | 0 | 2 |

The app abstained on every supplemental photograph. That avoids a confident wrong species answer. It does not demonstrate reliable recognition of these taxa. The hazard head missed 2 of 12 Taxus photographs and 2 of 4 Lepiota photographs. All four Lepiota photographs came from one unseen observer.

Hazard-head held-out alerts on the original NA set, which are not a substitute for species-level recognition:

- genus:Taxus 22/22
- genus:Lepiota 6/6
- species:Chlorophyllum molybdites 9/10

## Shared-graph parity

Source: `docs/pr-opt-006-evidence/shared_eval.json` from the same workflow run. Primary SHA-256 `ea9997fb474c70ae81377197e8a1fce86be0aa59d8a32bbf333c8851e6fba07f`. Backbone SHA-256 `b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9`. Guard head SHA-256 `d7f1f71ad21908f06d18a1de0afad665c7efa2229069208d4bc72eb795aae364`. 120 re-downloaded held-out photographs.

| Variant | Valid | Species top-1 agreement | Hazard-alert agreement | Max primary probability difference | Max embedding difference | Bytes |
|---|---|---:|---:|---:|---:|---:|
| float32 | yes | 100% | 100% | 0.0 | 0.0000447 | 103,895,484 |
| int8 | yes | 97.5% | 97.5% | 0.162 | 0.854 | 28,519,200 |

The debug research activation gates require at least 100 images, species and hazard agreement of at least 99%, and maximum primary probability difference of at most 0.02. The float32 shared graph meets those provisional gates. The int8 shared graph does not. Parity is not botanical accuracy, Android device performance, or safety approval.

The shared float32 graph is 27,296 bytes larger than the original species file because it also returns the 768-D embedding. The specialist remains unpackaged. The debug Genesis preview model uses a different backbone and cannot activate this graph.

## Tests executed locally

- `data/tests/test_apply_catalog_hazards.py`
- `training/test_evaluate_guard_joint.py`
- `training/test_collect_dangerous_holdout.py`
- `tools/test_build_na_encyclopedia.py`
- `training/test_decision_engine.py`
- `training/test_release_gate.py`

Android unit tests require the CI JDK and were not runnable on this workstation.

## Remaining defects and dependencies

- Six hazard registry entries remain absent from the encyclopedia.
- Lepiota subincarnata still has only one unseen observer in the licensed test-split pool.
- The hazard head missed 61 of 911 original catalog-flagged holdout examples, plus 2 of 4 supplemental Lepiota photographs.
- Qualified botanical and toxicological review has not been obtained. See `docs/pr-opt-006-evidence/specialist-review-register.json`.
- Rights remain uncleared. `license_reviewed` remains false.
- Research specialist weights must stay out of the release package.
- GitHub pull request not opened: this workstation is not authenticated to GitHub.

## Release eligibility

Not eligible for closed testing or publication. Catalog-only warnings can be integrated without shipping the specialist. Production activation of the hazard head requires qualified specialist approval, rights clearance, and a packaged graph that has passed the research parity gates. The float32 shared graph met those provisional parity gates; that is not production activation.
