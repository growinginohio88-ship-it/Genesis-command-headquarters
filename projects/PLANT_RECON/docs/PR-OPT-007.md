# PR-OPT-007 — Model compression and processing efficiency

**Work order:** PR-PROD-005 / PR-OPT-007  
**Status:** Research compression measured. Combined models remain above the 35–45 MB target for every variant that passed the agreement screen. Not release approved.  
**Branch:** `plant-recon/pr-opt-007-compression`  
**Evidence commit:** `01d18ce8`  
**Release eligibility:** Not eligible. `license_reviewed` remains false. Compressed binaries are research artifacts only.

## Source models

Unchanged 1.0.1-recovery float32 files from training run 51019384444:

| File | Bytes | SHA-256 |
|---|---:|---|
| species.tflite | 103,868,188 | `ea9997fb474c70ae81377197e8a1fce86be0aa59d8a32bbf333c8851e6fba07f` |
| gate.tflite | 6,207,588 | `109700b68d895eb8932f23e0d5b4a9a4a3093ec0c18fc8c12fa7e78506bfe0b7` |
| Combined | 110,075,776 | — |

All 5,013 trained classes and the independent organism gate were preserved. No retraining was performed.

## Recipe corrections

The previous mixed-precision experiments reported 24 matched MLP operators, but every mixed file was byte-identical to FP16. Two defects caused that:

1. `ai-edge-quantizer` 0.9.0 matches recipes against the operator scope. `get_op_scope` appends a trailing semicolon to the output tensor name. The old regex was built from the bare tensor name and never matched.
2. Later `RecipeManager` entries have higher priority. Selective INT8 must be added after the FP16 default. Adding the FP16 `.*` rule last restores FP16 on every operator.

A mixed variant now fails unless the selected fully-connected weights are stored as INT8 and the file is smaller than FP16. Interpreter tensor details are not used for that check, because weight-only INT8 inserts a dequantize operator and the consuming fully-connected input remains float32.

## Measured sizes

Source: GitHub Actions runs [51202001211](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51202001211) and [51205076558](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51205076558). Evidence: `docs/pr-opt-007-evidence/compression_report.json`.

FP16 reproduced the previous baseline exactly.

| Variant | Species bytes | Gate bytes | Combined bytes | Selected INT8 ops | Validation top-1 agreement | Screen |
|---|---:|---:|---:|---:|---:|---|
| FP32 baseline | 103,868,188 | 6,207,588 | 110,075,776 | 0 | 100% | reference |
| FP16 | 53,252,576 | 3,223,760 | 56,476,336 | 0 | 100% | pass |
| Classifier-head INT8, remainder FP16 | 49,461,280 | 3,223,760 | 52,685,040 | 1 | 99.45% | pass |
| MLP INT8, blocks 4–11 | 44,000,032 | 3,223,760 | 47,223,792 | 16 | 97.97% | fail |
| MLP fc2 INT8 | 46,230,224 | 3,223,760 | 49,453,984 | 12 | 97.88% | fail |
| MLP INT8, blocks 6–11 | 46,313,168 | 3,223,760 | 49,536,928 | 12 | 97.70% | fail |
| All MLP INT8, weight-only | 39,373,760 | 3,223,760 | 42,597,520 | 24 | 96.77% | fail |
| All MLP INT8, dynamic | 39,367,664 | 3,223,760 | 42,591,424 | 24 | 96.50% | fail |
| All MLP + classifier INT8 | 35,582,432 | 3,223,760 | 38,806,192 | 25 | 96.68% | fail |
| All MLP INT8, MSE | 39,373,760 | 3,223,760 | 42,597,520 | 24 | 58.16% | fail |

The 35–45 MB combined-model target was reached only by variants that missed the 99% top-1 agreement screen. Those files were not retained. The agreement screen was not relaxed.

Retained research binaries, GitHub Actions artifact `plant-recon-compression-binaries` from run 51205076558:

| File | Bytes | SHA-256 |
|---|---:|---|
| species_fp16.tflite | 53,252,576 | `c7a083effc56adb1f63950d59c00e2ac3748be2ded0d106a69443d84c34980c5` |
| species_mixed_classifier_weight.tflite | 49,461,280 | `8aaaa64ad63c834e73092f2b28d3d69916ffbf0eb716b6cb2b4e777a6ecf953c` |
| gate_fp16.tflite | 3,223,760 | `79a25d552d7e1944455b05f215221f94b9ff485c4fcd9c53376281b367f647a0` |

## Stored tensor inspection

Float32 species constants: 103,582,380 bytes FLOAT32. Fully-connected weights: 49 operators, 100,340,736 bytes, of which 24 attention, 24 MLP and 1 classifier.

FP16 species constants: 50,621,952 bytes FLOAT16 and 2,338,476 bytes FLOAT32. All 49 fully-connected stored weights are FLOAT16.

Classifier-head INT8 species constants: 42,918,912 bytes FLOAT16 and 3,851,520 bytes INT8. The classifier stored weight is INT8; the other 48 fully-connected stored weights remain FLOAT16.

All-MLP INT8 species constants: 14,155,776 bytes INT8 and 22,310,400 bytes FLOAT16. All 24 MLP stored weights are INT8.

The organism gate was compressed only to FP16. Full INT8 of the gate was not repeated.

## Sampled agreement and decision metrics

Screening used the same validation and held-out samples as the previous compression benchmark: 1,085 validation photographs and 1,108 held-out photographs. This is not the full release-gate evaluation.

FP16 species held-out top-1 agreement: 100%. Gate held-out top-1 agreement: 99.91%. Decision agreement on the gate: 99.91%. New confident wrong answers: 0.

Classifier-head INT8 held-out species top-1 agreement: 99.55%. Decision agreement: 99.73%. New confident wrong answers: 0. Held-out accuracy 67.42% versus float32 baseline 67.33%.

Sampled held-out decision metrics with the PR-OPT-005 thresholds, without location:

| Measurement | Float32 / FP16 | Classifier-head INT8 |
|---|---:|---:|
| Species answers | 96 | 95 |
| Species correct | 96 | 95 |
| Species precision | 100% | 100% |
| Species coverage | 11.88% | 11.76% |
| Unsupported acceptance | 4.67% | 4.67% |
| Non-plant acceptance | 0.00% | 0.00% |
| Any-answer precision | 99.56% | 99.57% |

These sampled rates are not a substitute for the full held-out release gates. Classifier-head INT8 answered one fewer species photograph on this sample. Unsupported and non-plant acceptance did not increase.

Validation decision metrics for the passing FP16 and classifier-head variants matched on species precision 98.95%, species coverage 12.10%, unsupported acceptance 7.33% and non-plant acceptance 0.67%. Family answers were 35/35 for FP16 and 33/33 for classifier-head INT8.

## Efficiency measurements

CPU runner measurements from run 51205076558, 4 threads, not Android device results:

| Model | Load ms | Cold ms | Warm median ms | Warm p95 ms |
|---|---:|---:|---:|---:|
| Species float32 | 41.50 | 37.99 | 35.26 | 37.42 |
| Species FP16 | 29.70 | 44.24 | 35.31 | 37.92 |
| Species classifier-head INT8 | 26.22 | 46.11 | 36.00 | 37.88 |
| Gate float32 | 2.15 | 0.93 | 0.65 | 0.73 |
| Gate FP16 | 2.36 | 0.93 | 0.65 | 0.71 |

A previous run of the same FP16 species file on another GitHub-hosted runner measured a warm median of 79.63 ms. Runner timing is not stable enough to claim a speed change. Peak RSS on the hosted runner stayed between 1.58 GB and 1.84 GB while models were loaded; that figure includes the Python process.

Android runtime notes, without a claimed speedup:

- `LiteRtRuntime` already reuses one interpreter per loaded model.
- The scanner already runs the organism gate first and skips species inference when the gate rejects the photograph.
- Input and output buffers are now reused across inferences. The returned score array is still copied so callers cannot mutate the runtime buffer.
- GPU or NNAPI acceleration was not enabled. No physical Android device was available on this workstation.

## Investigations that were not pursued as replacements

- Shared backbone: not justified without retraining. The species model uses DINOv2 ViT-S/14; the gate uses MobileNetV3-Small.
- Compact student: not justified in this package. Distillation would be new training and would have to preserve all 5,013 classes.
- Full INT8: previously failed accuracy screening and was not treated as a candidate.

## Tests executed

- `training/test_compression_recipe.py` locally and in GitHub Actions run 51205076558
- Compression benchmark on the saved recovery models, no retraining

## Remaining defects and dependencies

- Combined models that passed the agreement screen remain above 45 MB. FP16 is 56.48 MB. Classifier-head INT8 plus FP16 gate is 52.69 MB.
- All-MLP INT8 reached 42.60 MB combined and failed the 99% agreement screen.
- Full held-out release-gate evaluation of compressed files was not repeated.
- Physical Android load time, cold/warm latency, peak memory, thermal behavior and battery were not measured.
- Rights remain uncleared. `license_reviewed` remains false.
- GitHub pull request not opened: this workstation is not authenticated to GitHub.

## Release eligibility

Not eligible for closed testing or publication. The retained FP16 pair is a validated research baseline. The classifier-head INT8 file is a research candidate that saved 3.79 MB versus FP16 and passed the sampled agreement screen, but the combined pair is still 52.69 MB. No compressed model is packaged for release.
