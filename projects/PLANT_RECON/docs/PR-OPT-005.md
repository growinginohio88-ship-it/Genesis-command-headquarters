# PR-OPT-005 — Recognition accuracy and rejection

**Work order:** PR-PROD-005 / PR-OPT-005  
**Status:** Engineering changes landed; full held-out re-evaluation pending artifact recalibration  
**Release eligibility:** Not eligible. Rights remain uncleared. Release gates were not relaxed.

## Before (held-out test, existing 1.0.1-recovery engine)

Source: GitHub Actions evaluation evidence from run 51019384444.

| Measurement | Without location | With location | Required |
|---|---:|---:|---:|
| Unsupported acceptance | 31.77% (595/1,873) | 26.48% (496/1,873) | ≤10% |
| Non-plant acceptance | 1.76% (30/1,709) | 1.70% (29/1,709) | ≤1% |
| Species precision | 99.46% | 99.57% | ≥95% (target ≥99%) |
| Species coverage | 12.92% | 22.11% | report separately |
| Target abstentions | 19,810 / 60,676 | 16,721 / 60,676 | report separately |

Unsupported accepts were mostly group answers: 581 genus/family without location and 475 with location. Non-plant accepts were also mostly group answers: 29 and 24.

## Cause

1. Calibration constrained species false accepts only. Genus/family answers were ignored when checking the unsupported and non-plant limits.
2. Group fallback accepted any genus/family whose summed score reached `groupMinScore` (0.50), with no unknown-mass cap.
3. The location prior was built from all capped observations, including validation and test observers.

## Changes

- Validation-only calibration now counts species **and** group answers against the same unsupported/non-plant limits as the release gate.
- Group answers require a runner-up margin, a leading in-group species score, and unknown mass below a calibrated cap.
- The organism gate is recalibrated on validation for both organism pass rate and rejection limits.
- Presence maps are rebuilt from train-split target images only. New manifests write train-only `geo_counts.csv`.
- Primary and support models must agree on the top taxon before a confident species or group answer is returned.
- All 5,013 trained classes are preserved. No retraining.

## After

Full held-out precision, coverage, abstention, unsupported acceptance and non-plant acceptance for the new decision engine are **not yet measured**. Recalibration reuses the existing embeddings and trained heads; it does not invent metrics. Run `.github/workflows/plant-recon-recalibrate.yml` and replace this section with the measured `eval_report.json` values.

## Tests executed locally

- `training/test_decision_engine.py`
- `training/test_leakage_audit.py`
- `training/test_inat_manifest.py`
- `training/test_release_gate.py`

Android unit tests require the CI JDK; they were not runnable on this workstation.

## Remaining defects and dependencies

- Held-out re-evaluation of the 5,013-class engine is blocked until the recalibration workflow can download the existing embeddings, heads and research bundle.
- Taxus baccata and Lepiota subincarnata still lack the required dangerous-taxon test evidence; that is PR-OPT-006.
- `license_reviewed` remains false.
