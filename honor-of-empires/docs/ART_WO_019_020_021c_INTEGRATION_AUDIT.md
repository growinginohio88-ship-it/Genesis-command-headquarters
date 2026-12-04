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

- The older IMP-08 finding cites 64 dead files in a 288-file inventory. The current source registry itself says that inventory has not been reconciled to the 64 active sprites. WO-019 is a new 276-file package, not that older inventory. No legacy art was deleted or silently re-homed.
- The handoff refers to a D14 atlas call under ENG-011 §6, but the accessible ENG-011 source does not contain that §6 detail or a D14 specification. No speculative atlas call was added.
- ENG-027 duplicate display-name corrections remain unmodified pending the exact approved rename matrix. All 310 WO-020 IDs resolve; no unit names were changed speculatively.

## Merge status

PR #54 remains a **draft**. Do not merge until the full reliability workflow passes and Android/in-game visual QA is complete.
