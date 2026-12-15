# GF-001 Closeout — PARTIAL DELIVERY / acceptance gates outstanding

**Status:** Partial. Android debug APK and unsigned release AAB/APK successfully compiled and passed unit tests, lint, size and permission audit on commit `80f2e5fb`. Emulator smoke now passes on commit `1d90743a` (see latest verified evidence). Production recognition remains unapproved. A real offline research-model path is implemented in the debug-only preview; final device acceptance is outstanding. Not merged. Original handoff on 2026-12-14; GPT continuation documented below.

Branch: `plant-recon/gf-001-foundation` · Project path: `projects/PLANT_RECON/` ·
CI: `.github/workflows/plant-recon.yml`

## Verified (actually run)
| Check | Result | How |
|---|---|---|
| Engine unit tests (34) | PASS locally | `tools/local_engine_check.sh` (Kotlin 2.0.21 + JUnit 4.13.2 bundled in Gradle 8.14.3, offline) |
| Sample DB tests (8), incl. golden name lookup + compound queries on the real DB | PASS locally and in CI | `python3 -I data/tests/test_sample_db.py` |
| Bundled DB matches source JSON | PASS in CI | logical dump hash |
| Scope check (only Plant Recon paths changed) | PASS in CI | first CI run |
| Icon derivation + mask previews | Done | `tools/derive_icons.py`; `design/branding/verification/` |

## Historical handoff (superseded by December 15 evidence below)
1. **CI run 49460313539 failed at "Engine unit tests"** because Maven Central returned HTTP 429 to the
   GitHub runner during plugin resolution. This was infrastructure, not code. A later push re-runs it.
   If 429s persist, re-run the job.
2. **Android app compile (GF1-T01).** The `app` module was written without an Android SDK in the
   authoring environment and has **never been compiled**. Expect to fix minor compile/lint errors in
   CI (`:app:testDebugUnitTest :app:lintDebug :app:assembleDebug`, then `bundleRelease`).
3. Once green: emulator smoke job (`tools/smoke_test.sh`, API 34, airplane mode, camera denied),
   which covers T02/T04–T07. Then the size report (T09, bundletool device estimates) and the
   permission audit.
4. Record artifact SHA-256s, sizes, latency and memory from the CI outputs in this file.
5. Open a **draft** PR (do not merge without CEO approval). Optionally add a row to the root README
   project table, `PROJECT_STATUS/PLANT_RECON.md` and a CHANGELOG entry (the CI scope check already
   allows these paths).
6. `docs/BUILD_AND_TEST.md` is now present; includes reproducible build, smoke and competitive benchmark protocol.

## Implemented vs staged
- **Implemented:**
  - engine modules (recognition, evidence, taxonomy, safety, encyclopedia, storage);
  - model and label-map integrity checks with no fallback;
  - abstention rules, genus/family fallback and non-plant rejection;
  - Deep Scan multi-image averaging;
  - photo quality checks;
  - SafetyAdvisor;
  - deterministic NL query parser and SQL compiler;
  - schema v1 and the sample DB;
  - app screens (Home + Identify/Doctor/Encyclopedia/Journal, Settings, Premium) and full-screen CameraX;
  - Photo Picker, EXIF-stripping photo store and journal persistence;
  - debug-only entitlement toggle;
  - no INTERNET permission (enforced by manifest removal and a CI audit);
  - launcher, adaptive, splash and Play icons.
- **Staged / unavailable (labelled in UI):**
  - real recognition (BLOCKED, no model);
  - Plant Doctor analysis;
  - Play Billing and ads (interfaces only);
  - manual traits/habitat in scoring (recorded, reported as unused);
  - GPS location (not requested; region is a manual context field);
  - themed monochrome icon;
  - licensed reference images.

## Supported taxa (production)
- Validated production recognition: **none** (all taxa `encyclopedia_only`). Research output labels are comparisons, not approved species support.
- Encyclopedia sample: 13 species. Six are source-cited (Conium, Cicuta, Daucus, Toxicodendron,
  Amanita phalloides, tomato) and seven are labelled drafts.

## Accuracy evaluation
Not possible: there is no model and no licensed labelled holdout set. The recognition decision
logic is covered only by synthetic-fixture unit tests, which are explicitly not evidence of
accuracy. No accuracy claims are made.

## Risks and decisions for the CEO
- **Model source.** The AIY plants_V1 candidate needs a licence review covering training-data terms
  and commercial use. The alternative is training on licensed data. See `LICENSE_MANIFEST.md`.
- **Icon.**
  - The master is flat RGB with black corners outside the rounded frame. Launcher layers treat
    those corners as transparent; the artwork itself is unchanged.
  - Lettering is about 3.8dp cap height inside adaptive masks at 48dp, which is small but readable.
  - The full design was kept as instructed. A launcher-specific crop or variant would need CEO approval.
- **Sample content** is not expert-reviewed. Several sources are copyrighted pages used for
  paraphrased facts with attribution only; this needs legal review.
- **Image-quality thresholds** are heuristic and need calibration on real photos.

## Recommendations GF-002 … GF-014 (inputs and contracts only)
- **Recognition model and dataset.** Needs licensed images and labels, a held-out evaluation and
  manifest thresholds with evidence. It plugs into `assets/models/` plus the `coverage` flags.
- **Encyclopedia content importer.** Needs licensed sources. Reuse the schema v1 tables, and the
  builder's validation rules (every claim sourced).
- **Safety review.** Needs a qualified reviewer. It moves `review_status` to `expert_reviewed`.
- **Plant Doctor.** Implement the `PlantDoctor` contract using `disease_association.symptom_codes`.
- **Play Billing.** Implement `EntitlementProvider`: verify, restore and cache offline.
- **Ads.** Implement `AdsGateway` with no botanical data passed, failing closed offline.
- **Physical-device testing**, then trademark clearance before publication.

## GPT continuation — source changes committed
- `ae5dd719`: only recognized species/group outcomes can enter the journal; saved journal photo receives a separate metadata-free copy so clearing the scan or removing another entry cannot delete it; save failures are visible.
- `894bdb7b`: size report fails on missing/empty artifacts, malformed or absent device estimates; 75,000,000/100,000,000 byte gates.
- `58b26f1b`: full-history CI scope check fails closed; Gradle cache setup, explicit API 36 check, retry/fail on bundletool download.
- `9a34d0d`: executable paired competitor benchmark scorer (coverage and correct-answer denominator controls).
- `0665fd0`: build/test and independent competitive benchmark instructions.
- Original follow-up CI run 49460873932 passed scope, sample DB tests and bundled DB consistency before being cancelled by subsequent branch pushes (concurrency policy); engine/build/smoke/size remain unverified on the new head.
- This environment has Java and Kotlin but no Android SDK, Gradle or adb, and cannot resolve github.com directly. Android build evidence must come from GitHub Actions. At that point no APK or accuracy claim was available.
- T12 scoring harness and protocol delivered; no real competitor baseline or validation dataset. New code and changes require CI and manual tests.

### Additional model candidate (evaluation only; not integrated)
[Iris 9/10 model card](https://huggingface.co/brunopaiva15/iris/blob/main/README.md): author states CC BY 4.0 model licence with commercial use and attribution. Iris 9 is a roughly 9 MB float16-weight TFLite species classifier (1,569 outputs, float32 input, 320x320 RGB values 0–255); Iris 10 combines an encoder with the classifier and reference vectors (~37 MB, 1,567 species). The card reports loss of original per-image attribution records for Iris 9, acknowledges an untested legal position about CC BY-SA training images, and rules out foraging/medical decisions. Evaluate provenance, independent NA accuracy, open-set rejection, label mapping, preprocessing, distribution rights and actual package size before approving any deployment. Do not add downloaded binary or set coverage flags until validated; no fake model or invented non-plant class.
- Candidate is a potential prototype path, not evidence of our target performance. Complete training/provenance under GF-002/GF-003 and revisit GF1-T03. The approved work order explicitly prevents closing GF-001 when actual local recognition is absent.
- Preserve approved name/icon. Draft PR only; no merge or publication until CEO approval and gates.

## December 15 verified CI evidence
Tested commit: `80f2e5fb0b483fa0fdc3340f666d0916766b08bc`.
[Run 49461281678](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49461281678): build-and-test SUCCESS; emulator-smoke FAILURE (one failed assertion/tap).
- Engine and Android unit tests, sample DB, DB consistency, lint, scope, debug APK, unsigned release APK/AAB and permission audit: PASS.
- Device download estimates: arm64 API 33 3,216,521 bytes; armv7 API 28 3,004,355 bytes. 96.78 MB headroom to decimal 100 MB ceiling **before model/content expansion**.
- Debug APK 22,296,659 bytes, SHA-256 `79217fc856612910465060110811c69d1825365e79e433c462883380b52c2239` ([artifact](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49461281678/artifacts/16843157501)).
- Unsigned release APK 12,932,207 bytes, SHA-256 `4940e426cddce5d51b27f288c3a10816c9367210c25fe0d2ca0d9e39ce9428d3`.
- Unsigned release AAB 9,179,273 bytes, SHA-256 `c58696d2cb3b1587d28c26de11d1fc0e3774458bdffc9ad87685b9bea80a12a5`.
- Emulator: airplane mode on; navigation, hemlock lookup, prominent hazard warnings, compound query, camera denial, rotation, dark mode and no INTERNET permission passed. No crashes. Cold starts 1375/1121/1181 ms; PSS 69,763 KiB. Sugar maple profile test failed to find result after previous query; missing-safety assertions did not run. These are emulator measurements, not physical-device or inference speed.
- `3d39961e`: explicit Clear search and Search controls. `60eb24c4`: reset retained query before second smoke search; assert new query and result; prevent stale UI dumps. Both require new CI evidence.
- `0c23455d`: standalone Iris 9 evaluator downloads only to temporary host folder, pins revision and published SHA-256, validates tensor signature and repeated inference; optional independently sourced labelled holdout path, exact publisher preprocessing. `e5dc496b`: separate CI candidate evaluation job. No model in APK, no accuracy claim, no redistribution. Candidate author permits commercial use with attribution but review of training provenance and out-of-catalog rejection remains open. Iris 9 publisher reports 68.76% top-1 on its own held-out dataset; not comparable to Plant Detective or our North American benchmark. No independent holdout yet.
- [Draft PR #181](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/pull/181) remains unmerged; latest source requires retest. GF-001 cannot be marked complete until real on-device recognition and remaining acceptance checks pass.

## Latest verified evidence — 2026-12-15
[Run 49528327337](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49528327337), tested commit `1d90743a01325c08356473166fd2bcf41b765bee`: **all three jobs successful**.
- Android build, engine/database/app tests, lint, permission audit and size report passed. Device-specific download 3,217,478 bytes; unsigned AAB 9,181,711 bytes; debug APK 22,296,659 bytes (SHA-256 `df629dd0293898ed6c7375b42bacd8638ad4a007a2a26155640edf94790aad1b`). [Installable debug APK archive](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49528327337/artifacts/16873830135). This is the offline UI foundation, not a photo identifier.
- All emulator checks passed, including replacement query, Sugar maple result, missing safety information and draft labels. No crash; cold starts 1397/1047/1239 ms; PSS 70,402 KiB.
- Pinned Iris 9 host evaluation passed: 9,005,584 bytes, 1,569 distinct species labels, finite normalized and repeatable real TFLite output, ~6.10 ms host synthetic-pattern inference. **Accuracy not measured.** This does not satisfy on-device photo recognition or licensing gates.
- Parallel PR run 49528345332 failed dependency resolution with Maven Central HTTP 429; its candidate test passed. The successful push run provides verified build evidence for the same head; duplicate workflow contention addressed by grouping branch and PR runs using their source branch.
- Additional source changes (not yet tested in CI): `418e018c` frozen North American post-publication pilot collector (12 taxa, up to 3 independent observations each, individual photo license/attribution, dates, SHA-256, shortages; community research-grade labels not expert determinations); `f4383e6` pilot CI; `f0362a0` LiteRT input/output checks and synchronized inference; `ceaa374`, `0a70509`, `56c1805`, `a9ece06` Android instrumentation and temporary private-file model injection, no model packaged; `33696dd` holdout hash checking and catalog coverage, top-k and exploratory false acceptance reporting.
- Candidate model card states no non-plant class and substantial out-of-catalog false acceptance; its author does not accept outdoor local answers without remote confirmation. Do not ship this as an unrestricted offline species classifier. A separately validated out-of-distribution gate and broader North American coverage are required. Plant/mushroom toxicity and edibility must remain explicitly non-diagnostic. Source: https://huggingface.co/brunopaiva15/iris/blob/0d5bd2131f62c7ccbb2af2dbf772e391397ab8b7/README.md
- Pilot photos are evaluation only and are never included in APK/AAB. New observations reduce but do not eliminate train/test leakage; seasonal sampling and limited panel preclude general accuracy claims. No comparator run yet.
- GF-001 remains partial until actual local identification, independent accuracy validation and remaining gates are satisfied. PR #181 remains draft and unmerged.

## December 15 — verified open-set baseline and stronger model architecture
[CI run 49539431084](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49539431084), head `28968ee2`: all three jobs passed, including actual Android LiteRT inference using the temporarily staged model in airplane mode, offline UI smoke and regression checks. Device download 3,218,564 bytes; debug APK 22,296,659 bytes, SHA-256 `509ae5383e675dc119e8da145bbe30fb940cc86e38d48543d32c9f4e1058d7db`. [Verified foundation APK archive](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49539431084/artifacts/16879717427). No production recognition model bundled.
- Iris 9 pilot: 101 images; 45 in catalog, 56 outside; 27/45 known top-1 (60%), 37/45 known top-5 (82.2%); 27/101 all-input top-1 (26.7%). Exploratory rule accepted 39, of which 23 wrong, including 20 unknown. Split 51 calibration/50 test: no useful zero-error calibration rule found. Do not adopt Iris 9 as standalone model. Everyday-object collector yielded no eligible photos; animal/unknown results do not establish object rejection. No independent expert labels or comparator benchmark yet.
- New source work: `f40aba9`, `073406b`, `e1b3c4c` independent four-class organism gate required for real model manifests, checksummed separately, with cross-kingdom rejection, declared crop and raw-RGB scaling. Existing explicit nonplant class requirement retained for the species model. `588f8fa` eight gate/preprocessing regression tests. New runtime path needs CI.
- `1c9012e`: train independent compact MobileNetV3Small gate and species heads, including non-target/unsupported classes; approved rights manifest, observation/hash/observer split checks, class balancing, float16 TFLite export and per-split confusion matrices. No pretrained weights implicitly imported. This is executable training code, NOT trained weights; training requires adequately sized reviewed image corpus and TensorFlow runner. Combined weights allocation <=60 decimal MB; full package <=100 MB.
- `d571850`: coverage discovery via iNaturalist species counts, up to 200 candidates per group (flowering plants, conifers, ferns, mosses, fungi/lichens); candidate counts are not installed profiles or recognition-supported flags. Reconcile against ITIS/COL, verify labels and photo rights individually. API source https://www.inaturalist.org/pages/developers and taxonomy https://www.itis.gov/.
- `c122706` and `3ee5787`: optional offline manual type/habitat/flower-color comparison inside existing Identify, routes into encyclopedia; no confirmed identification implied. Current bundled database remains the 13-species sample.
- `f587f53`: six manifest regression tests; `5ee6405`: CI tests and coverage discovery.
- `316a303`, `a9667f1`: separate Kindwise router.tiny evaluation on same pilot. Pinned TFLite SHA-256, six independent sigmoid classes, 14.3 MB publisher size, Apache-2.0 model card; not a generic unknown detector and no cloud API. Source https://huggingface.co/kindwise/router.tiny. Evaluation only, not bundled; underlying training provenance and independent accuracy need review.
- Latest code and catalog results not verified yet. No changes to approved artwork or unrelated projects. Continue with reviewed large-scale training corpus and broader candidate comparison; no public accuracy claims, no merge.

## December 15 — catalog and independent model comparison
[Run 49553230799](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49553230799), commit `c3e23b64`: candidate evaluation and build-and-test passed. Catalog discovery returned 801 candidates. Verified independent router pilot: test split 31/31 plants and 7/7 fungi correctly categorized; 2/12 animals explicitly rejected and 10/12 abstained, zero wrong categories in that 50-image split. No everyday object examples were obtained; this is not a general rejection guarantee. Iris remains inadequate for standalone recognition.
- `c7b1628` corrected fern taxon ID to 121943, added separate grasses (47434), liverworts (64615), lichens (54743), and specific-group-first sampling. Source: iNaturalist taxon records. Earlier catalog had only one fern query result due to wrong ID. Revised catalog not yet measured.
- `3f07429` second species candidate: PlantNet-300K MobileNetV3-Small v1 INT8 ONNX (2.8 MB, 1,081 output classes), pinned revision and SHA-256. Evaluates top-k, coverage union, and fixed cross-model agreement with Iris and router. Published OpenRAIL; exact class order, terms, training provenance, mobile runtime compatibility and accuracy still require verification. No model bundled. https://huggingface.co/cpoisson/plantnet300k-mobilenetv3-small
- `1be66a1` debug-only catalog importer: real prior CI artifact CSV locally tested against the original database extracted from compiled APK. Added 793 candidates, skipped 8 duplicates/nonmatching names, total 806 species; database 1,040,384 bytes; integrity/foreign keys passed; 0 recognition-supported or safety-reviewed additions. Source CSV SHA-256 `24da19becfc51b4295e86a5e90fe1c288e22939baa422095ad2f3e1720637bdc`. These are minimal name/source records, not complete profiles. Main/release sample DB unchanged.
- `4589fac` bounded training review candidate collection: per-photo license and attribution, distinct observations, observer-group deterministic split, pre-pilot dates; rows pending with no approval, no image files or hashes until reviewed. Not trained.
- `66fd420` CI adds alternative evaluation, training review artifact, and separate debug catalog-preview APK. Verifies bundled DB hashes and APK size/no internet permission. New run still requires verification; no production recognition yet. No merge requested.

## December 15 — expanded catalog APK delivered; research job corrections
[Run 49555165554](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49555165554), commit `561c93c1`: build-and-test, emulator smoke (ALL PASS), real offline model instrumentation (OK 1 test), catalog-preview APK build and embedded DB checks all passed. Candidate and training-review jobs failed for specific technical reasons below.
- Corrected catalog discovery: 1,562 unique candidates across eight groups. Preview importer added 1,553, skipped nine; 1,566 total species, database 1,830,912 bytes. Locally inspected the actual APK's embedded database: integrity_check OK, full-text queries for sugar maple, poison hemlock, Polystichum, Cladonia and Sphagnum returned records, all 1,553 imported entries are safety-not-assessed and none recognition-supported. This is a debug-only browse preview; main release DB still the sample.
- [Catalog APK artifact](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49555165554/artifacts/16886602047): debug APK 22,765,551 bytes, SHA-256 `6bf967f28f2042a874a0ccbe0700a09087c45a03a00620e6bc90835b6d07e9e0`. Catalog APK assembled and asset contents checked, but no separate emulator UI run of that exact catalog variant yet. No production species classifier installed.
- PlantNet INT8 ONNX failed on unsupported ConvInteger operator. `5ada8e4` switches to the publisher's 10.5 MB FP32 v1 export, SHA-256 `6ffc56d953daec0c75c4cd0beefee0448ba28a2074d00933246a266b5a7df1c4` at pinned revision b7505ed. This is a research compatibility change, not shipping weights. https://huggingface.co/cpoisson/plantnet300k-mobilenetv3-small/blob/main/plantnet_mobilenetv3.onnx
- Training review candidate job exceeded 8 MB response cap at 100 observations per request. `d364cf4` paginates in batches of 20, with at most ten pages per taxon and delay between pages; keeps original rights checks, observer splits and pending-review status.
- `631014ab`, `07533f6d`, `4726f345`: compact int8 cosine reference index, approved same-encoder reference pack exporter, regression tests. Prior local synthetic checks passed, combined CI not yet verified. Requires real encoder and validated reference corpus.
- `4aa7cc3`: encyclopedia now reports actual offline species count and clearly distinguishes the catalog preview. Not included in the previously compiled catalog APK.
- Latest combined CI required; do not merge/publish. No independent competitive claim; real user-facing offline photo recognition still blocked on adequate model and reviewed data.

## GF-001 final acceptance implementation — December 15
The approved Rev 3 work order requires a working real local proof of concept, not completed GF-002/003 production training or the final competitive accuracy target. Do not confuse production approval with foundation acceptance; neither is asserted before real-photo evidence passes.
- Run 49559137343: standard build/test, candidate evaluation, training-review collection, expanded catalog and emulator smoke passed. Real-photo path failed at RealPhotoPathTest.kt:93: gallery decode returned null. `d9d7d98c` fixes the actual Android inJustDecodeBounds defect (the bounds-only decoder intentionally returns null), validates JPEG writes and recycles rotated originals. This fixes an app defect, not a relaxation of acceptance.
- Debug-only ResearchModelProvider integrates pinned Iris and Kindwise weights, checks model hashes and exact label-to-database mapping, uses the same EngineRecognizer and image quality/organism checks as the app, and renders all positive results as explicitly unconfirmed comparisons. Production build cannot use this provider. No release coverage or safety flags changed. Gallery and scan errors handled; model initialization off main UI. Research assets generated only in CI, with model cards and attribution. The separate research build has not yet passed.
- Actual installed-app instrumentation uses a locked independent photo manifest, verifies the real gallery path, outputs, rejection and low-quality behavior. Additional Android test verifies premium boundary, SQLite reopen and independent photo copies. Standard release permission and experimental-asset audit retained. T12 standalone COMPETITIVE_BENCHMARK.md delivered; competitor baseline explicitly unmeasured.
- Acceptance source commit `73629d7aab9b754f262845db81a556fcbaaa197c`; [final CI run 49561818185](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49561818185) pending at the last check. The earlier run 49560484862 was active, so final acceptance queued without cancelling it. Longer candidate research is now manual; final proof uses digest-locked inputs from run 49555165554, artifact 16886376750. Documentation-only follow-up commits use skip-ci to avoid cancelling verification.
- T03, actual T08 Android persistence, research APK size/hash and final source verification are outstanding. Do not mark GF-001 complete or merge until these have actual passing evidence; no prototype APK containing research models is yet verified. Production accuracy/coverage and clearance remain separate later work-order gates.
