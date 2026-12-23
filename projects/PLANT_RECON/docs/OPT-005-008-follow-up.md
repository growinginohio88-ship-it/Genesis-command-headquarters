# Plant Recon engineering results for PR 223

The base is OPT-009 at 8a691bbf. The release remains blocked. No research weights, specialist rows or reference photographs have been added to the app.

## OPT-005 and OPT-006

[Run 51251002166](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51251002166) rebuilt geography on a separate copy. All 574,152 training target locations matched by taxon and cell. No cross-split leakage was found. The archived source is unchanged. Use audit_leakage.py with --manifest, --clean-copy and --out to reproduce. The existing recognition thresholds are unchanged.

The specialist uses the saved embeddings. Regularization and threshold were selected on validation only. In the original 64,258-photo joint evaluation without location, the new threshold was 0.50.

| Measure | Original | Tuned |
|---|---:|---:|
| Hazard alerts out of 911 | 850 | 864 |
| Missed | 61 | 47 |
| False warnings on other catalog targets | 5,440 | 5,519 |
| Warnings on unsupported images | 170 | 161 |
| False warnings on non-plants | 11 | 12 |
| Correct species answers withheld | 461 | 416 |
| Wrong species answers withheld | 5 | 5 |

Guarded species precision was 99.49% at 12.23% coverage. Unsupported and non-plant false acceptance were 3.84% and 0.41%. No confident wrong species answers occurred on the 45 flagged taxon rows. These are separate from the missed warnings.

[Fixed supplemental set](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51251797197) yielded alerts for 3/4 Lepiota subincarnata and 10/12 Taxus baccata. All 16 had no species answer. The four mushroom images came from a single observer. Additional observers and qualified review remain necessary.

## OPT-007

The 12-bit trial failed at 98.89% validation agreement and was discarded. [13-bit trial](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51252219358) passed the sample screen for both models. The packed species file plus FP16 organism gate totaled 39,976,386 bytes. Restored models still need 56,476,336 bytes. These totals exclude the Guard, support model, catalog and app.

| Top prediction agreement | Validation (1,085) | Held out (1,108) |
|---|---:|---:|
| Species | 99.45% | 99.73% |
| Gate | 100% | 99.91% |

No new confident wrong predictions in either model screen. Agreement measures similarity to the FP32 baseline. The [Java decoder](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51252771573) restored the exact same file as Python and rejected truncation. This was JVM testing, not phone testing. Keep the decoder outside production until device, integrity, size and rights reviews are complete. The packed pair has not been jointly tested with the tuned Guard and support model.

## OPT-008

The debug database passed SQLite quick_check and retains 61,506 species. A Windows URI fix preserves paths containing a hash sign. All 20,373 prior checksum flags have a derivative record by original hash. Across 41 sampled store groups, 40 files matched derivative checksums and one matched its original. This is a metadata spot check. Run tools/audit_reference_photo_coverage.py --store PRIVATE_STORE on the mounted store for complete byte verification. The reviewer verifies the same run, source, photo ID, name and stored digest for derivatives. Changed files and conflicting evidence are held back. No photo was approved. Six registry names remain unresolved.

Production also needs rights clearance, specialist review and integrated offline Android measurements. Do not infer readiness from successful research runs.
