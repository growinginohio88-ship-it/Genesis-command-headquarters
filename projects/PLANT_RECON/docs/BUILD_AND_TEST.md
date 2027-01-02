# Build and test — Plant Recon GF-001

## Local prerequisites
JDK 17, Android SDK platform 36 and corresponding build tools, Python 3.12+, and access to the pinned Maven/Google dependencies on the first build. Runtime network permission is limited to optional ads and Google Play Billing; plant identification, catalog search and safety information remain offline. On Linux/macOS use the checked-in Gradle wrapper; on Windows use gradlew.bat. Run from a clean checkout of this branch.

```sh
cd projects/PLANT_RECON
python3 -I data/tests/test_sample_db.py
python3 -I data/build_sample_db.py --out /tmp/plant-recon-db --print-logical-hash
cd android
./gradlew --no-daemon :engine:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
./gradlew --no-daemon :app:bundleRelease :app:assembleRelease
```

If Maven returns HTTP 429, rerun after the rate limit clears; never substitute untrusted mirrors or skip tests. CI uses the pinned Gradle wrapper and caches dependencies. Release APK/AAB are unsigned; use a separately configured keystore for distribution, never commit signing secrets.

Outputs: android/app/build/outputs/apk/debug/app-debug.apk, android/app/build/outputs/apk/release/app-release-unsigned.apk, android/app/build/outputs/bundle/release/app-release.aab. Debug only is directly installable.

## Emulator
Start an API 34 x86_64 emulator, then from the project root:
```sh
bash tools/smoke_test.sh android/app/build/outputs/apk/debug/app-debug.apk /tmp/plant-recon-smoke
```
Smoke covers the first-launch Lite/Premium choice, navigation, the Premium Journal gate, search, toxicity warnings, denied camera permission, rotation, dark mode, crash log and cold launch/memory observations. It checks that no banner or interstitial appears in airplane mode and that offline identifications do not queue an ad. It does not validate real image recognition, camera hardware or physical-device performance. Inspect the screenshots and logs. CI audits merged APK permissions and computes device download size with bundletool; any absent or invalid size estimate fails the gate. Use decimal MB (75,000,000 target; 100,000,000 ceiling). The full ads, consent and billing SDKs are included in that size gate.

**Private asset size limitation:** the standard PR CI build does not pass `-PplayTestAssets`, so its AAB and bundletool device estimate exclude the private photo-identification model and full plant-photo assets. That CI report is not the complete app's release-size acceptance. Claude's signed Plant Recon 0.3.0 baseline in the official Drive records a 103,329,882-byte AAB and a 111,698,147-byte test-phone APK. The 0.3.1 SDK size delta against the same full private assets remains unmeasured. Do not claim the 100 MB target passes from the catalog-only CI report.

## Monetization validation

- Debug builds, and release builds made with `-PplantReconProductionAds=false`, use Google's official demo AdMob IDs. CI's test-phone APK is one of these.
- Other release builds, including the AAB for Google Play, use the owner's IDs from `android/gradle.properties`. Never click live production ads.
- `tools/ads_test.sh TEST-PHONE.apk OUTDIR PHOTOS` loads Google's demo ads on an online emulator and checks each eligible page, the live camera, the every-second-identification interstitial, a dangerous plant and going offline.
- Production AdMob App ID: `ca-app-pub-7877504044311288~7843603362`.
- Production banner unit (ReconBanner): `ca-app-pub-7877504044311288/8586315720`.
- Production interstitial unit (ReconInterstitial): `ca-app-pub-7877504044311288/9308728275`.
- `plantReconPlayLicenseKey` in `android/gradle.properties` is the Play Console RSA public license key. The purchase button stays disabled until the one-time product is active in Play Console.
- Create `plant_recon_premium` at US $1.99 and add license testers before testing purchase, acknowledgement, restore, pending purchase and refund/revocation.
- Verify that Lite banners appear only on eligible pages, never during live camera use, processing or danger warnings. Verify the interstitial is offered only after every second successful online identification when the user leaves the result.
- Verify that offline identifications never request or display ads and do not queue ads for later. Verify Premium removes both ad formats and unlocks the Journal.
- GMA Next-Gen 1.7.0 enables coarse-location collection by default when the app has location permission. Plant Recon explicitly disables that SDK behavior with `setCoarseLocationCollectionEnabled(false)`; confirm the request configuration remains in place if the SDK is upgraded.

## Competitive benchmark (GF1-T12)
Freeze both installed app versions and device models. Use an independently identified, rights-cleared, observation-disjoint holdout with common/rare North American taxa, other priority regions, different organs, poor photos, dangerous lookalikes, mushrooms and non-plant inputs. Do not use training or calibration examples. Use the same photographs, offline state and start screen for both apps; blind reviewers to app identity where feasible. Record failed, abstained and crashed attempts as well as successes. Count taps and time from equivalent starting conditions through the first result; keep no-answer outcomes in the denominator. Use canonical taxon IDs or a frozen synonym mapping; use reserved truth IDs for non-plant/unsupported examples. Score only actual species answers as such. Record per-case metadata, top-k rankings, hazard warning behavior and raw evidence separately. Repeat usability with representative independent participants; report confidence intervals clustered by observation and participant.

CSV columns: case_id,stratum,truth,app,outcome,prediction,taps,seconds. App values plant_recon and plant_detective; outcome species, abstain, group, unsupported, not_plant or crash. Provide one row per app per case with matching truth and stratum. Run:
```sh
python3 -I tools/competitive_benchmark.py results.csv
```
The harness rejects incomplete pairs, reports coverage, correct answers per case, wrong species answers per issued answer, crashes and median taps/time by stratum and overall. Half-error target requires no reduced species-answer coverage or correct answers per case and zero crashes. Half taps/time are descriptive targets; validate successful-task completion and safety separately. No superiority claim until independent testing establishes representative performance with uncertainty. Baseline pending, no real model installed.

## Acceptance
GF1-T01–T12 remain governed by the approved work order. Unit/fixture results are not real model accuracy. No recognition model means T03 fails and GF-001 remains partial even if Android builds. Never present unreviewed safety information as a confirmed identification or food safety verdict. CI logs, artifact hashes and size reports must be linked to the exact tested commit before closing the build gates.

## Final GF-001 acceptance workflow
PR builds compile the standard debug and unsigned release, audit permissions and release asset isolation, and run the real-photo path and installed private research variant in parallel using the frozen evaluation artifact above. The private variant is constructed only in the CI runner's debug assets with `tools/prepare_research_preview.py`; it has real candidate model weights, actual gallery decoding, independent organism screening, exact label-to-local-record mapping and Quick/Deep Scan comparisons. Results remain unconfirmed; no production coverage flag is changed. The research instrumentation also reopens an actual SQLite journal, verifies premium entitlement gating and tests independent photo retention. Research APK artifacts upload only after its required instrumentation succeeds.
Manual workflow dispatch runs the longer candidate/catalog/training-review experiments; those are not repeatedly required for a code-only foundation acceptance run. The fixed evidence artifact can expire; archive the original ZIP, and restore the same digest-verified CSVs or deliberately version a new locked manifest. Do not silently substitute cases.
See [COMPETITIVE_BENCHMARK.md](COMPETITIVE_BENCHMARK.md) for T12. Full commercial accuracy and coverage remain GF-002/003/013 responsibilities; GF-001 requires the demonstrable real local path, not a production superiority claim.


## Training the North American model (GF-002)
- **Start a run.** Edit `training/RUN` (VERSION, CLASSES, MAX_TRAIN, SHARDS, EPOCHS, COMMIT, optional POOL_RUN_ID) and push. This starts `.github/workflows/plant-recon-model.yml`, which runs these jobs:
  1. **manifest.** Streams the iNaturalist Open Data metadata, or reuses a saved pool, and builds `classes.csv`, `images.csv` and `attribution.csv`.
  2. **embed.** Parallel shards compute frozen backbone features.
  3. **train.** Trains the heads (with a second augmented crop per photo plus feature dropout/noise), builds the location prior, evaluates on held-out observers, calibrates thresholds on the validation split only, and exports dynamic-int8 LiteRT files. It verifies TFLite-vs-PyTorch parity on re-downloaded held-out photos.
  4. **Commit.** `training/commit_results.sh` commits `training/results/<v>/` and, when `COMMIT=all`, installs the model into `assets/models/`.
- **Model/database pairing and safety release gate.** When `COMMIT=all`, `training/commit_results.sh` requires `production.eligible=true`, then builds the matching content database from the exact model `classes.csv` and stages the database, model, and label map together. The release gate requires the validation precision target, matching held-out test precision/false-accept limits, at least three held-out test photos for every forced dangerous taxon, and zero confidently wrong species answers for those dangerous taxa (with and without location). Failed candidates can still be retained with `COMMIT=results` for research, but cannot be installed into the shipping app. CI rebuilds the matched database and verifies its logical contents and `db.properties` checksum. For manual recovery, run `python3 -I data/build_content_db.py --classes training/results/<v>/classes.csv --out /tmp/plant-recon-db`, then copy both generated database files into `android/app/src/main/assets/db/`. The app's `ModelLoader` refuses a label map whose taxa aren't in the database.
- **Device check.** The `production-recognition` CI job runs `ProductionRecognitionTest` on locked held-out photos in airplane mode with the shipping recognizer.
- **Offline test.** `python3 -I training/test_inat_manifest.py` tests the manifest rules: licences, location, per-observer cap, observer-level splits, forced dangerous taxa and pool reuse.
