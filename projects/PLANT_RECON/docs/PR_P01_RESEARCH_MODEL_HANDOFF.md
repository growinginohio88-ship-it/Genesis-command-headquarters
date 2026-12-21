# PR-P01: Genesis research model in the app (review and build handoff)

Branch: `plant-recon/gf-003-research`. Status: **research preview, not shippable.** Nothing here is merged into `main`, and no APK has been built from it yet.

This page is for the reviewer and builder (human or AI). It explains what changed, how to build, what to check, and what is still open.

## Non-negotiable rules (from work order PR-DEV-001)

A reviewer must reject any change that breaks one of these:

- Android first. Identification and encyclopedia fully offline (no INTERNET permission).
- Preferred app size 75 MB; hard ceiling 100 MB.
- No iNaturalist material, including copies redistributed through other databases. Free, commercially usable data only: CC0, public domain, CC BY. Nothing NC or SA. Pl@ntNet stays restricted.
- No made-up botanical facts. No mushroom edibility advice.
- Never present an uncertain identification as confirmed.
- Keep the approved screen positions and navigation. Plain language a young teenager can read. No garden planner.
- Do not weaken acceptance checks, licensing checks or safety checks to make something pass.
- An APK build, a merge into `main` or publishing needs explicit CEO approval.

## What this change adds

| Path | What it is | In which builds |
|---|---|---|
| `android/app/src/debug/assets/research-genesis/model.tflite` | Species model, 176 North American plants, EfficientNetV2B0, 288 px input, float16 weights, 12.2 MB | debug only |
| `.../research-genesis/gate.tflite` | Organism gate (plant / fungus or lichen / not a target / unknown). Separate MobileNetV3Large network, 6.0 MB | debug only |
| `.../research-genesis/model.properties` | Manifest: checksums, input settings, abstention thresholds and `gate.*` keys | debug only |
| `.../research-genesis/labels.txt` | Label map pointing each output at an encyclopedia taxon id | debug only |
| `.../research-genesis/photo_credits.tsv` | One row per training, calibration or test photo (27,404): species, photo id, license, credit, source | debug only |
| `.../research-genesis/NOTICE.txt`, `report.json` | License notice; full training and test report | debug only |
| `android/app/src/debug/assets/db/` | Full North America encyclopedia (`2026.12.na-wcvp1`, 60 MB uncompressed, WCVP + USDA PLANTS). Overrides the sample DB in debug builds | debug only |
| `app/src/debug/.../ResearchModelProvider.kt` | Loads the Genesis model first, then falls back to the older Iris research path | debug only |
| `tools/package_research_assets.py` | Rebuilds all the files above from the model folders and the private photo store | tool |
| `.github/workflows/plant-recon.yml` | Release APK must contain no `assets/research*` files. Debug APK must contain the Genesis files with matching checksums | CI |

Release builds are unchanged. They still bundle the sample DB and no model, so they report "no recognition model". This is intentional (see Acceptance below).

### How the debug app uses the model

1. `ResearchModelProvider.genesis()` reads `research-genesis/model.properties`.
2. It runs the same checks as the release `ModelLoader`:
   - manifest parse;
   - SHA-256 of the model, labels and gate;
   - label map version;
   - every label taxon exists in the encyclopedia;
   - independent gate through `OrganismGateLoader` (separate file and checksum, 4 outputs);
   - model output count equals label count.
3. It deliberately skips two release-only checks, because both need human-reviewed data:
   - every label taxon flagged `recognition_supported` in the encyclopedia;
   - a `nonplant:` class in the label map. In this build the organism gate does non-plant rejection instead.
4. The result is wrapped in `ResearchRecognizer`. **Every positive answer becomes an unconfirmed comparison** ("Inconclusive" with candidates) and carries a warning. The Journal never accepts it as an identification.
5. If any check fails, the reason is logged (`PlantRecon` tag) and the app falls back to "no model". It never substitutes a different model.

### Label map notes

The model was trained on GBIF backbone names. The encyclopedia uses WCVP accepted names. Four labels were re-pointed using published synonyms. The list is in `SYNONYMS` in `package_research_assets.py`; please verify it.

| Model label | Encyclopedia taxon |
|---|---|
| Chamaenerion angustifolium | Epilobium angustifolium (fireweed) |
| Ficaria verna | Ranunculus ficaria (lesser celandine) |
| Mahonia aquifolium | Berberis aquifolium (Oregon grape) |
| Mycelis muralis | Lactuca muralis (wall lettuce) |

`Pteridium aquilinum` (bracken fern) is not in the encyclopedia, so it is mapped to `unsupported`. The app answers "not supported yet" for it. This is an encyclopedia gap to fix, and bracken is toxic.

## Measured results (research mode, not release-calibrated)

All numbers come from `report.json`. The test split has 4,146 photos, separated from training by species and photographer.

| Measure | Value |
|---|---|
| Top-1 | 71.8% |
| Top-3 | 84.4% |
| Answers (does not abstain) | 69.0% of photos |
| Precision when answering | 89.0% (target 90% on calibration; slightly under on test) |
| Deep Scan pairs (2 photos, same species and photographer): top-1 | 81.6% |
| Deep Scan precision when answering | 98.3% |
| Gate: plant precision / recall | 95.6% / 96.8% |
| Gate: non-target photos called "plant" | 35 of 417 |
| float16 vs float32 parity | 48/48 top-1 agreement (species and gate) |

Caveats:

- The test photos come from the same public sources as the training photos. This is not an independent field test.
- Training photos are **pending human review**. Known wrong labels exist; for example, some photos filed under *Abies balsamea* are of a fox sparrow. `suspected_mislabels.csv` (14 photos) is in the private store.
- Gate examples for "unknown" are synthetic degradations of real photos.

## How to build

The local prerequisites and commands are in `BUILD_AND_TEST.md` (JDK 17, Android SDK 36). Short version:

```sh
cd projects/PLANT_RECON/android
./gradlew --no-daemon :engine:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
./gradlew --no-daemon :app:bundleRelease :app:assembleRelease
```

CI only builds on a manual run: Actions → "Plant Recon" → Run workflow, on this branch, with approval text `CEO-APPROVED`. **Only start that run once the CEO has authorized the build.**

Expected debug APK: about 35–40 MB (the DB compresses to about 14 MB; tflite files are stored uncompressed). This is under the 75 MB target. CI fails the build above 100 MB.

To rebuild the assets after a new training run, on the machine that holds the private photo store:

```sh
python tools/package_research_assets.py --model <model folder> --gate <gate folder> \
  --db <encyclopedia folder> --store <photo store> --app android/app
```

## Review checklist

- [ ] `ResearchModelProvider.kt` (debug): checks match `ModelLoader` apart from the two documented exceptions; resources close on every failure path; nothing is reachable from release.
- [ ] `src/release/.../ResearchModelProvider.kt` still returns `null`.
- [ ] Release APK contains no `assets/research*` and no full DB (the CI step checks this).
- [ ] `labels.txt`: each synonym in the table above is correct.
- [ ] `photo_credits.tsv`: licenses are only CC BY 4.0 / CC BY 2.0 / CC0 / public domain, and no iNaturalist sources.
- [ ] UI wording for research results is plain and never says "identified" or "confirmed".
- [ ] No INTERNET or location permission added.
- [ ] Gradle builds and unit tests pass. Lint is clean.
- [ ] On a device or emulator in airplane mode: a plant photo gives "compare these" candidates; a non-plant photo is rejected by the gate; the encyclopedia opens offline.

## Known issues and open items

1. **Human photo review** (`tools/pr_na02_review.py`) is required before any model can be release-calibrated and before taxa can be flagged `recognition_supported`.
2. **The abstention threshold** should be raised slightly: test precision is 89.0% against a 90% target.
3. **83 more roster species** have fewer than 8 training photos and are not in this model.
4. **Bracken fern** (and any other missing taxa) need adding to the encyclopedia.
5. **In-app photo credits:** `photo_credits.tsv` is bundled, but there is no screen showing it yet. A credits screen is a UI change and needs approval under the locked UI.
6. **Location prior:** CEO decision pending. Region is currently an annotation only and is not used in scoring.
7. **The older `research-preview` CI job** overwrites `debug/assets/db` with the Iris catalog DB. In that job the Genesis model refuses to load (its taxa are missing) and the Iris path runs instead. That is expected.
8. `data/tests/test_sample_db.py::test_bundled_asset_matches_source_content` fails on a Windows checkout, probably because of line endings. This predates this change; CI on Linux is the authoritative check.

## Acceptance status

PR-P01 is **not complete**:

- No APK has been built or run on a device from this commit.
- The model is research-only and trained on unreviewed photos.
- Release builds intentionally still have no recognition model.

Do not report it complete until the checklist above has been demonstrated.
