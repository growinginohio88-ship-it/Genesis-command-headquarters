# GF-003 — limited research prototype delivered; full recognition acceptance OPEN
Date: 2026-12-16. Based on GF-002 Rev 2 CEO-approved research scope. Branch plant-recon/gf-003-research. No merge or publication.

## Executed
- Verified GF-002 archive and internal hashes; 82 train and 18 calibration originals, five ordinary species, no cross-split observer overlap. No unapproved pending records.
- Trained from scratch an 88-feature color/texture balanced ridge classifier. No pretrained model weights, runtime network calls or raw training-photo assets. Fixed training hyperparameters, no calibration used to fit coefficients.
- Serialized model.tsv 9,363 bytes; SHA-256 85a60997444fd3ec23ef020a7de43837c26222ef914b85dab46ffeb66763ce9e. Repeat local fit yielded identical hash. NumPy 2.3.5 / Pillow 12.3.0.
- Calibration: 8/18 top-1 (44.4%), 16/18 top-3 (88.9%). Per-label top-1: Abies balsamea 3/4, Carnegiea gigantea 2/3, Chasmanthium latifolium 1/3, Pinus strobus 0/4, Tsuga canadensis 2/4. Not an independent accuracy claim. Too weak for identification.
- Kotlin/JVM inference score parity on 18/18 sampled calibration images within 1e-9; bad checksum and tiny input rejected. Local test used the equivalent platform-neutral RgbImage fields, not the Android app.
- Added separate debug-only GF-003 lab with document-picker model loading, pinned SHA-256, photo quality guard, local ranking and explicit unconfirmed comparison warning. Ordinary app UI unchanged. No journal or safety integration.
- Android build CI run [49870477350](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49870477350) was running at handoff; Android APK, Android inference parity, emulator/device tests and package-size result NOT yet verified. No claim of a finished APK.
- Private delivered artifact GF003_Private_Research_Model.zip SHA-256 8a54ae9368f41564d5b94d030cd80e1f1e8879e476053b1635df4c5b6c8d6147 includes model, trainer, Kotlin runtime, local parity fixtures, provenance, calibration predictions, test report and checksums. No original training photos in package. Sampled calibration pixels remain private and retain source attribution. Weights are intentionally not in the public repository or release assets.

## Acceptance blockers
Full GF-003 remains incomplete: inadequate coverage and calibration, no negative/unknown examples or independent specialist-reviewed evaluation, no validated organism gate, no open-set rejection, no verified device speed/size or competitive accuracy. The limited model ranks known classes even for unrelated photos; never use as an identifier. Preserve all GF-002 full dataset gates and release validation. Continue licensed/rights-reviewed data expansion, model development and independent evaluation before replacing the existing offline recognition path. No safety claim. No authorization to relax production thresholds.
