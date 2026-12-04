# ART-WO-019 / WO-020 / WO-021c Integration Audit

Audit updated: 2026-12-04  
Target: Honor of Empires production tree, draft PR #54

## Package integrity and runtime placement

| Package | Manifest rows | Runtime files committed | Hash mismatches | Duplicate target paths | Format |
|---|---:|---:|---:|---:|---|
| WO-019 foundational people sprites | 276 | 276 | 0 | 0 | 512×512 RGBA WebP |
| WO-020 unit and ship cards | 310 | 305 new + 5 exact-byte re-homes | 0 | 0 | 280×280 RGB WebP |
| WO-021c diplomacy/government glyphs | 34 | 29 | 0 | 0 | Valid SVG/XML |

**All 610 newly delivered runtime files are committed to this PR branch.** The five WO-020 RE-HOME targets reuse existing production Git blobs. The 54 WO-020 KEEP cards were not replaced.

The source manifests are retained under `honor-of-empires/docs/art-manifests/`. The five `gov_*_base.svg` archetype references remain reference-only and were deliberately excluded from the runtime tree.

### Manifest validation performed during staging

- WO-019: all 276 runtime SHA-256 values matched the manifest; six foundational peoples × 46 sprites; no duplicate target paths.
- WO-020: all 305 delivered runtime SHA-256 values matched; 310 manifest IDs comprise 305 delivered files and five RE-HOME entries; no duplicate target paths.
- WO-021c: all 29 runtime SVG MD5 values matched; all 34 supplied SVGs parsed as XML; all 18 government accent colours matched the manifest.
- Archive safety checks rejected absolute/traversal paths and confirmed exact package counts before any files were copied.
- Runtime placement workflow passed: [GitHub Actions run 47253903461](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47253903461).

## Production code integration

- **WO-019:** maps Woodland, Mountain, Plains, Coastal, Desert and Arctic peoples to six dedicated art cultures; routes era- and terrain-aware sprites; distinguishes mountain and lowland mines; includes the late-quarry key; routes the four supplied wonder designs by actual World Wonder ID; retains legacy fallback for map objects without a delivered WO-019 subject.
- **WO-019:** the city renderer queries `wonderAtTerritory` for the actual built or in-progress World Wonder. Future space megaprojects remain a separate visual treatment.
- **WO-020:** adds the exact 310-ID manifest and routes each definition to its approved unit-card or ship-card path. All 310 IDs were checked against the combined base UNITS, NEW_UNITS and EXPANDED_UNITS catalog definitions.
- **WO-020:** five RE-HOME targets reuse exact existing production blobs: `biplane_fighter`, `paratroopers_i`, `nuclear_sub`, `med_pod_dropship`, and `orbital_drop_support`.
- **WO-021c:** routes 11 diplomacy SVGs and 18 government-specific SVGs. Covert-op and end/break actions use their named glyphs; existing peace, war, denounce, maps, intel and gift glyphs remain.
- **WO-021c:** live `COVERT_OPS` keys and all 18 government IDs are covered by resolver tests. Both live government-icon call sites show the government name beside the glyph.

## Regression tests

- Six foundational people resolve to their six exact art-culture IDs.
- All 310 WO-020 IDs exist in the game unit catalog and route to their exact card paths.
- All 11 diplomacy glyph keys and all 18 government IDs resolve to approved filenames.
- Five re-homed card files are byte-identical to their existing archetype sources.
- The full reliability workflow passed on the staged-asset branch: [run 47254229628](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47254229628). This includes the art resolver and re-home regressions plus the broader campaign, military, diplomacy, economy, map, save/load and sequencing suites.

## Build and packaging QA

**Passed:** the offline web runtime build and packaged-asset verification in [GitHub Actions run 47254229621](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47254229621).

That run completed `npm ci`, `npm run build:web`, and `npm run verify` (88 reachable JavaScript modules), then confirmed the map sprites, unit/ship cards and runtime glyphs were copied into the offline `native/www` package.

**Passed:** native Android API 36 build, installable test APK, Play AAB generation, emulator launch, force-stop/relaunch and IndexedDB persistence checks in [run 47254214159](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47254214159). The emulator screenshot confirms the main menu renders; logcat shows IndexedDB persistence was retained after relaunch, with no fatal exception or ANR detected. The test APK and unsigned Play AAB were published to the [Honor of Empires test release](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/releases/tag/honor-of-empires-test).

**Still required:** inspect the new map sprites, unit cards, diplomacy glyphs and government glyphs in actual gameplay at representative zoom levels and Android device sizes. The automated emulator smoke test opens the app and verifies persistence; it does not exercise those in-game art contexts.

## Inventory items intentionally not changed

### IMP-08 / WO-023 reconciliation

- The authoritative WO-023 matrix contains 344 rows: 288 per-culture improvement entries (232 active, 56 ARCHIVE), 19 atlas sheets and 37 building cards.
- The 288 per-culture entries cover eight cultures × 36 files. Each culture has 29 active files and seven ARCHIVE files.
- The 56 ARCHIVE entries are seven exact subjects per culture: `drone`, `city_damaged_light`, `wonder_2`, `wonder_3`, `wonder_4`, `civic_center`, and `support_camp`. The archive is preserved under `honor-of-empires/docs/art-archive/WO-023/cultures/<culture>/`; the dead runtime paths are absent. `tests/art_atlas_eng027_integrity.test.mjs` asserts all 56 archive paths exist and all 56 runtime paths do not.
- Runtime references explain the classifications: drone resolves through `air_modern_jet`; city damage uses `city_damaged`; the wonder resolver uses `wonder_1`; civic-center and support-camp have no active resolver branch. These files are retained as evidence, not shipped as runtime assets.

### D14 — CEO decision: RETIRE atlas runtime route

- **Decision:** retire the atlas route as the permanent runtime architecture. Per-people files are the canonical runtime source for every nation. The approved WO-024 rule remains one canonical master per subject per people; atlas rectangles, if temporarily retained, must be generated from those same masters. No parallel painting or independent atlas art production.
- **Transition safety:** existing atlas sheets and `map_atlas.js` remain in the repository as compatibility/rollback material until direct per-people file coverage is complete and verified. They are not approved as a permanent second production route.
- **Why the route is not removed in this commit:** the current resolver still relies on atlas fallback for uncovered subjects. The source itself states that foundational city and army art remains on the legacy atlas; the six foundational per-people sets do not yet replace that full coverage. The eight expansion cultures also fall back to old-look atlas sprites for types without a `NEW_TYPE` file mapping (including battle-clash/airfield coverage). Removing the atlas now would produce missing sprites.
- **Master-source constraint:** the canonical source masters referenced by WO-024 are not present in the production repository. Therefore no atlas rectangles are re-sliced and no new master artwork is fabricated in this transition. Asset production must first deliver the missing per-people masters/files.
- **Exit gate:** (1) complete a per-people subject/era/terrain coverage matrix for all live `sprite()` call types; (2) deliver and hash-verify missing per-people masters/files for all cultures; (3) switch every call path to direct files with explicit fallback only for documented optional art; (4) add a regression test proving no production resolver loads atlas sheets; (5) pass web build, reliability, Android packaging and in-game visual QA; then remove `ATLAS`, `map_atlas.js`, and atlas sheet assets in a separate cleanup commit.

### ENG-027

- The four audited near-duplicate display names are distinct and now guarded by regression assertions: `Greek-Fire Dromon`, `Greek-Fire Fireship Dromon`, `Super-Heavy Railway Gun`, and `Super-Heavy Railway Siege Gun`. All four IDs must remain present and uniquely named.

## Merge status

PR #54 remains a **draft**. Do not merge until the full reliability workflow passes and Android/in-game visual QA is complete.
