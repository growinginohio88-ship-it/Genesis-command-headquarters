# GF-001 Closeout / Handoff — PARTIAL DELIVERY (in progress)

**Status:** Partial. Real recognition is **BLOCKED** (no licensed model). The Android app has not yet
compiled in CI (see below). Not merged; no PR opened yet. Handed off mid-work order on 2026-12-14.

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

## Not yet verified (next steps, in order)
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
6. Still to write: `docs/BUILD_AND_TEST.md` (commands are in the workflow and in `tools/`).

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

## Supported taxa
- Recognition: **none** (all taxa `encyclopedia_only`).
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
