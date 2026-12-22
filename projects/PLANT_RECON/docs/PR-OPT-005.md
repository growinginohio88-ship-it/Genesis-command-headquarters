# PR-OPT-005 — Recognition accuracy and rejection

**Work order:** PR-PROD-005 / PR-OPT-005  
**Status:** Held-out rejection limits met in both location modes. Research-only; not release approved.  
**Branch:** `plant-recon/pr-opt-005-rejection`  
**Release eligibility:** Not eligible. Rights remain uncleared. `license_reviewed` remains false. Release gates were not relaxed.

## Before (held-out test, existing 1.0.1-recovery engine)

Source: GitHub Actions evaluation evidence from run 51019384444.

| Measurement | Without location | With location | Required |
|---|---:|---:|---:|
| Unsupported acceptance | 31.77% (595/1,873) | 26.48% (496/1,873) | ≤10% |
| Non-plant acceptance | 1.76% (30/1,709) | 1.70% (29/1,709) | ≤1% |
| Species precision | 99.46% (7,798/7,840) | 99.57% (13,355/13,413) | ≥95% (target ≥99%) |
| Species coverage | 12.92% (7,840/60,676) | 22.11% (13,413/60,676) | report separately |
| Target abstentions | 19,810 / 60,676 | 16,721 / 60,676 | report separately |
| Genus answers / correct | 29,136 / 28,129 | 28,272 / 27,104 | report separately |
| Family answers / correct | 3,890 / 3,661 | 2,270 / 2,082 | report separately |

Unsupported accepts were mostly group answers: 581 genus/family without location and 475 with location. Non-plant accepts were also mostly group answers: 29 and 24.

## Cause

1. Calibration constrained species false accepts only. Genus/family answers were ignored when checking the unsupported and non-plant limits.
2. Group fallback accepted any genus/family whose summed score reached `groupMinScore` (0.50), with no unknown-mass cap.
3. The location prior was built from all capped observations, including validation and test observers.
4. A later 95% coverage-maximizing recalibration met the rejection limits but dropped species precision to 95.27% / 95.49% and produced confident wrong dangerous-taxon answers. That candidate was discarded.

## Changes

- Validation-only calibration now counts species **and** group answers against the same unsupported/non-plant limits as the release gate.
- Selection prefers 99% species and group precision, with the 95% floor retained if 99% cannot be met.
- Forced dangerous taxa cannot receive a confident wrong species answer on the validation split.
- Group answers require a runner-up margin, a leading in-group species score, and unknown mass below a calibrated cap.
- The organism gate is recalibrated on validation for rejection limits. If no setting also keeps 98% organism pass, the highest-pass setting that still meets the rejection limits is used.
- Presence maps are rebuilt from train-split target images only. New manifests write train-only `geo_counts.csv`.
- Primary and support models must agree on the top taxon before a confident species or group answer is returned. Held-out numbers below are primary-model decisions; support agreement can only abstain further.
- All 5,013 trained classes are preserved. No retraining. Existing `species.tflite` / `gate.tflite` SHA-256 values are unchanged.

## After (held-out test, recalibration of commit 40b686e1)

Source: `docs/pr-opt-005-evidence/eval_report.json` from [recalibration run 51184902142](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51184902142) of `plant-recon/pr-opt-005-rejection` at commit `40b686e1`. Thresholds were chosen on the validation split only (38,165 images). Test split: 60,676 target, 1,873 unsupported, 1,709 non-plant.

| Measurement | Without location | With location | Required |
|---|---:|---:|---:|
| Unsupported acceptance | **3.90% (73/1,873)** | **4.32% (81/1,873)** | ≤10% |
| Non-plant acceptance | **0.41% (7/1,709)** | **0.64% (11/1,709)** | ≤1% |
| Species precision | **99.46% (7,798/7,840)** | **99.55% (13,120/13,179)** | ≥95% (target ≥99%) |
| Species coverage | 12.92% (7,840/60,676) | 21.72% (13,179/60,676) | report separately |
| Target abstentions | 43,287 / 60,676 | 38,270 / 60,676 | report separately |
| Genus answers / correct | 6,928 / 6,907 | 7,133 / 7,099 | report separately |
| Family answers / correct | 2,621 / 2,617 | 2,094 / 2,089 | report separately |
| Group precision | 99.74% | 99.58% | report separately |
| Any-answer precision | 99.61% | 99.56% | report separately |

Unsupported accepts after the change: 14 species + 59 group without location; 20 species + 61 group with location. Non-plant accepts: 1 + 6 and 6 + 5.

Shipped decision thresholds after location merge:

- `identifyMinScore=0.95`, `identifyMinMargin=0.00`, `closeMatchMinScore=0.95`
- `groupMinScore=0.92`, `groupMinMargin=0.00`, `groupMinTopScore=0.05`, `groupMaxUnknownMass=0.10`
- `nonPlantRejectScore=0.50`
- gate `minimum=0.50`, `margin=0.20`, validation organism pass 95.80% (`rejection_limits_only`)

Confident species coverage without location is unchanged at 12.92%. With location it moved from 22.11% to 21.72%. Genus/family coverage fell because unreliable group answers were removed. Abstentions rose for the same reason.

## Leakage audit

Source: `docs/pr-opt-005-evidence/leakage_audit.json`.

- Observer split violations: 0
- Observation UUID split violations: 0
- Duplicate photo IDs: 30, all within one split; cross-split photo reuse: 0
- Historical `geo_counts.csv` still contains 734,894 observations versus 574,152 train target images
- Evaluation rebuilt the presence map from train-split target images only
- Location-mode raw species top-1: 77.44% (was 78.39% with the leaked presence map)

## Dangerous taxa on this evaluation

- Confident wrong species answers on forced dangerous taxa: 0 in both location modes
- Taxus baccata: 1 held-out photo; raw top-1 confused with Taxus canadensis; app abstained
- Lepiota subincarnata: 0 held-out photos
- These remain PR-OPT-006 blockers. Zero wrong answers on undersampled taxa is not safety approval.

## Tests executed

- `training/test_decision_engine.py`
- `training/test_leakage_audit.py`
- `training/test_inat_manifest.py`
- `training/test_release_gate.py`
- Full held-out recalibration: GitHub Actions `plant-recon-recalibrate.yml` on this branch

Android unit tests require the CI JDK; they were not runnable on this workstation. App CI starts when a pull request is opened.

## Artifacts

Unchanged research models reused from run 51019384444:

- `species.tflite` 103,868,188 bytes, SHA-256 `ea9997fb474c70ae81377197e8a1fce86be0aa59d8a32bbf333c8851e6fba07f`
- `gate.tflite` 6,207,588 bytes, SHA-256 `109700b68d895eb8932f23e0d5b4a9a4a3093ec0c18fc8c12fa7e78506bfe0b7`
- `labels.tsv` SHA-256 `b84964ded36191b59941d64011ca7fd26e62d1caea17f6508bf24e1c81d35170`
- Recalibrated `geo_prior.bin` SHA-256 `554c78bce083f1f53637f028711f1e36643c7c0904445856f431063059999d02`

Rebuild thresholds without retraining:

```
python -u projects/PLANT_RECON/training/train_model.py --manifest <manifest> --shards <emb> --out bundle --stage recalibrate --checkpoint <heads> --reuse-bundle <research-bundle> --version 1.0.1-recovery
```

## Remaining defects and dependencies

- Production eligibility remains false: rights uncleared; Taxus baccata has 1 test photo; Lepiota subincarnata has none.
- Support-model agreement is enforced in the Android engine and is not included in the primary-model held-out table.
- Historical geo_counts.csv remains a leaked file; runtime presence no longer uses it when images.csv is present.
- Combined FP32 models remain 110.08 MB; compression is PR-OPT-007.
- `license_reviewed` remains false.

## Release eligibility

Not eligible for closed testing or publication. The unsupported and non-plant limits are now met on the held-out test in both location modes, and confident species precision remains above 99%. Rights, dangerous-taxon sample size, compression, integration, and physical-device testing are still open.
