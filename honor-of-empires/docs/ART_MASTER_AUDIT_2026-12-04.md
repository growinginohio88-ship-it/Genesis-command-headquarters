# Honor of Empires — Master Art Audit
**Audit date:** 2026-12-04  
**Repository:** Genesis-command-headquarters  
**Production baseline reviewed:** `main`  
**Integration branch reviewed:** `chatgpt/art-019-020-021c-integration`  
**PR:** #54 — draft; not merged  
**Status:** Asset staging and automated gates passed; full in-game visual QA remains open.

## Executive result

The integration branch now contains the complete prepared Phase 1 package, the D14 per-people gap package, the WO-018 city package, and the WO-019/020/021c runtime deliveries. The earlier report's statements that Phase 1 and WO-018 were still awaiting upload, and that 22 D14 assets remained unstaged, are superseded by the staging reports and current branch tree.

Automated art staging, offline web build/package QA, and the full repository reliability workflow all completed successfully on PR head `0e79e67954154a4658e58b004bb31d3786c69d6d`. This does not replace actual visual QA in the running game, particularly on Android devices and at gameplay zoom.

## Verified runtime deliveries

| Work | Verified scope | Current branch state |
|---|---|---|
| WO-009 technology icons | 334 icons | Staged |
| WO-010 Ancient heraldry | 30 flags + 30 emblems | Staged |
| WO-018 foundational city art | 144 images; six peoples × eight eras × three tiers | Staged |
| D14 per-people gap package | 22 images; six army stacks + eight battle-clash + eight airfield/starport | Staged |
| WO-019 foundational improvement art | 276 files; six peoples × 46 | Staged |
| WO-020 unit/ship cards | 310 manifest IDs; 305 new files + five exact-byte re-homes | Staged |
| WO-021c interface glyphs | 29 runtime SVGs; 11 diplomacy + 18 government | Staged |
| WO-012 event stills | 44 event-specific images | Merged to main |
| WO-014 army formations | 48 RTK13 PNGs; eight eras × two sides × three sizes | Merged to main |
| WO-018 roads | Dirt, stone, paved/asphalt and railway renderer progression | Merged to main |

### Phase 1 package

The staged Phase 1 package contains 538 runtime assets:
- 334 WO-009 technology icons (256×256 WebP).
- 30 WO-010 Ancient flags and 30 Ancient emblems (256×256 PNG).
- 144 WO-018 city images (512×512 WebP).

The repository staging report records all 538 files written and validates ZIP members, runtime paths, IDs, formats, dimensions, byte counts and SHA-256 hashes. The package archive SHA-256 is `ba0fac7a96628a3dfd7ad4cd0593f15a29d7fb9c9d275b27d7f3d7b04cd44725`. Source masters and contact sheets are not part of the runtime staging package.

### D14 per-people coverage

The D14 runtime staging report confirms 22 verified 512×512 RGBA WebP assets:
- Six foundational people army stacks.
- Eight expansion people battle-clash scenes.
- Eight expansion people airfield/starport facilities.

The D14 regression checks that these paths exist, have WebP signatures and are returned by the direct-file resolver. It also checks the six foundational peoples across eight eras and all five city-level inputs (240 routing assertions), with the five inputs correctly collapsing to the three city tiers.

The approved architecture is a hybrid transition: the six foundational peoples and eight expansion cultures use direct per-people files for their covered subjects. The legacy atlas route remains available for older art-culture groups that do not yet have complete canonical per-people master sets. Atlas sheets remain frozen compatibility material; they are not a parallel repaint source. Do not remove the remaining legacy atlas route until those other culture groups have canonical masters, direct-file coverage and visual acceptance.

### WO-019/020/021c details

- WO-019: 276/276 files, six peoples × 46; manifest hashes and WebP containers validated. All 24 named Wonder images have direct ID-based routing.
- WO-020: 310 manifest IDs; 305 new cards plus five exact-byte re-homes. All 54 pre-existing card files remain byte-identical to `main`; 364 card files are present on the integration branch.
- WO-021c: 29 runtime SVGs; five government base SVGs remain reference-only by design.
- IMP-08: 344-row WO-023 inventory reconciled. The 56 ARCHIVE entries (seven across each of eight legacy cultures) are preserved outside the web runtime under `honor-of-empires/docs/art-archive/WO-023/cultures/`. Regression coverage verifies archive presence and runtime absence.
- ENG-027: four near-duplicate unit identities retain distinct names and regression protection.

## Production baseline inventory

The current `main` branch contains 1,008 files under `honor-of-empires/web/src/assets`:

| Directory | Files |
|---|---:|
| Buildings | 37 |
| Cards | 54 |
| Cinematics | 7 |
| Era illustrations | 8 |
| Event stills | 44 |
| App icons | 3 |
| Key art | 1 |
| Map armies | 60 |
| Map ships | 6 |
| Map sprites / atlas sheets | 563 |
| Great Person portraits | 101 |
| Ship artwork | 10 |
| Technology icons | 32 |
| Unit artwork | 58 |
| Wonders | 24 |
| **Total** | **1,008** |

Formats: 932 WebP, 69 PNG and 7 MP4. The 32 existing technology images are a legacy subset; the 334 WO-009 icons are a separate staged package.

## Resolver and catalog coverage

- 24/24 World Wonders have matching files and direct `wonderArt()` routing.
- 8/8 era banners resolve to existing files.
- 32/32 legacy technology plates are referenced by `techSquareArt()`; the 334 WO-009 icons are the separate expanded icon package.
- 96/96 active Great Person portrait-forge faces exist (six peoples × 16 faces). Five additional legacy files — `desert_queen.webp`, `jarl.webp`, `khan.webp`, `pharaoh.webp`, `samurai.webp` — are retained but not selected by the current forge.
- 58/58 legacy unit images and 10/10 legacy ship images are referenced by `art.js`; all six map-ship images are referenced by `mapShipSrc()`.
- All 54 building definitions resolve to existing art. The resolver selects 35 distinct shared category illustrations. `airfield.webp` and `rail_depot.webp` remain unassigned candidates, not proof of missing building gameplay.
- 48 RTK13 army files and legacy fallbacks are covered by regression checks.
- Existing WO-012 tests validate all 44 event stills.

## Visual consistency review completed

Contact-sheet review is recorded for WO-019, WO-020, WO-018, WO-009/010, WO-012, WO-014 and WO-021c. The reviewed categories show coherent style families and no obvious missing member or broken crop in the delivered sets.

WO-020 cards are cinematic scene illustrations rather than isolated transparent full-body unit renders as proposed in the draft Art Bible v0.1 §3. This is a documented format/style divergence, not a defect to silently replace; preserve the delivered cards unless the CEO changes that direction.

## Items requiring further visual/runtime QA

The following are inventoried but were not all individually opened and inspected in this audit:
- 101 Great Person portrait files (including the five unassigned legacy portraits).
- 37 building images and the two unassigned candidates.
- 58 legacy unit images and 10 ship images.
- Eight era illustrations and seven cinematic videos.

The runtime inventory also does not prove that every proposed battle, city-development, capture, air/naval and future-warfare presentation has a dedicated animated asset. Some effects are procedural. Inspect the actual renderer and distinguish a working procedural effect from a dedicated animation asset.

Required in-game QA:
1. Review the above older portrait/building/era/cinematic categories at full size and at their actual UI display scale; classify each as KEEP, OPTIMIZE, REWORK or MISSING.
2. Launch the game and verify the delivered art is actually visible, not hidden behind stale paths, CSS, fallback layers, or incorrect resolver selection.
3. Check all six foundational peoples and eight expansion cultures across representative eras, city tiers, map zoom levels and Android screen sizes.
4. Inspect battle, air/naval, capture, city development and future-effects presentation at gameplay zoom.
5. Verify image-load failures and graceful fallback behavior on the packaged offline runtime and Android build/emulator.

## Automated validation — latest PR head

Commit: `0e79e67954154a4658e58b004bb31d3786c69d6d`

| Workflow | Run | Result |
|---|---:|---|
| Stage WO-019 / WO-020 / WO-021c Runtime Art | 69 | Success |
| Honor of Empires Art Web Build QA | 65 | Success |
| Honor of Empires Reliability Tests | 677 | Success |

The reliability workflow completed its full sequence, including art resolver and atlas/ENG-027 integrity, military, diplomacy, economy, victory, map, campaign, sequencing, frozen-map and save/load acceptance steps. The web build workflow completed offline runtime build, package verification and staged-art checks.

## Closure status

**Closed:** Phase 1 binary staging; WO-018 city staging; D14's 22 direct-file targets; WO-019/020/021c runtime staging; IMP-08 archive reconciliation; ENG-027 name protection; focused art staging; web build/package QA; full repository reliability CI.

**Still open:** full individual visual review of older catalog categories; live in-game visibility and presentation checks; gameplay-zoom and Android device-size QA; dedicated animation/presentation coverage assessment. Keep PR #54 in draft until these visual/runtime acceptance gates are completed. Do not remove legacy atlas compatibility for groups that still lack canonical per-people masters.
