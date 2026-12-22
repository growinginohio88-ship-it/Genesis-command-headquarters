# PR-OPT-006 — Recon Guard and dangerous-plant safety

**Work order:** PR-PROD-005 / PR-OPT-006  
**Status:** Research integration in progress. Specialist is not production-activated. Not safety approved.  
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

## Measured catalog overlay (local copy of the 61,506-species encyclopedia)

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

## Dangerous-taxon holdout already measured on PR-OPT-005

From the held-out recalibration of commit `40b686e1`:

- Confident wrong species answers on forced dangerous taxa: 0 in both location modes
- Taxus baccata: 1 held-out photo; app abstained; raw top-1 was Taxus canadensis
- Lepiota subincarnata: 0 held-out photos

These counts remain below the required three valid held-out photographs. Zero wrong answers on undersampled taxa is not safety approval.

## Prior specialist research (not this branch's joint measurement)

The earlier specialist evaluation detected 847 of 911 catalog hazard examples (92.97% alert recall) and missed 64. That remains research evidence only.

## Joint evaluation and shared-graph parity

GitHub Actions workflow `plant-recon-opt-006.yml` recomputes held-out species/gate scores from cached embeddings and the existing trained heads, then scores the hazard head on the same photographs. Shared-graph export reuses the trained species head and measures parity on re-downloaded held-out photos. Those measured joint and parity numbers will be recorded under `docs/pr-opt-006-evidence/` when the workflow finishes. They are not estimated here.

Support-model agreement is enforced in the Android engine. The 1.0.1-recovery research bundle does not include a support head, so the joint table cannot claim a three-model measurement until a support artifact is present.

## Tests executed locally

- `data/tests/test_apply_catalog_hazards.py`
- `training/test_evaluate_guard_joint.py`
- `tools/test_build_na_encyclopedia.py`
- `training/test_decision_engine.py`
- `training/test_release_gate.py`

Android unit tests require the CI JDK and were not runnable on this workstation.

## Remaining defects and dependencies

- Taxus baccata and Lepiota subincarnata still lack three valid held-out photographs.
- Six hazard registry entries remain absent from the encyclopedia.
- Shared specialist compatibility with the 1.0.1-recovery species file is not yet verified on this branch.
- Qualified botanical and toxicological review has not been obtained.
- Rights remain uncleared. `license_reviewed` remains false.
- Research specialist weights must stay out of the release package.

## Release eligibility

Not eligible for closed testing or publication. Catalog-only warnings can be integrated without shipping the specialist. Production activation of the hazard head requires verified shared-graph parity, complete dangerous-taxon evidence, and qualified specialist approval.
