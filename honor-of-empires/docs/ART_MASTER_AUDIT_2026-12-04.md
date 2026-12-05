# Honor of Empires — Master Art Audit
**Audit date:** 2026-12-04 (superseded by reconciliation dated 2026-12-05)  
**Repository:** Genesis-command-headquarters  
**Production baseline reviewed:** `main`  
**Integration branch reviewed:** `chatgpt/art-019-020-021c-integration`  
**PR:** #54 — merged; historical branch wording below is retained for audit history  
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

## Expanded visual audit and runtime reachability review

### Delivered art visually inspected

Contact sheets and package contents were reviewed for the current art deliveries and the older 1.1 catalog. The delivered sets are coherent with the bronze/navy, painterly historical direction, and no obvious missing member or broken crop was found in the completed packages.

| Category | Visual / integrity result |
|---|---|
| 276 WO-019 improvement sprites | Six groups × 46; all 512×512 RGBA with transparency; no exact duplicate file hashes; coherent scale and rendering |
| 305 new WO-020 cards | 280×280 RGB; no exact duplicate file hashes; cinematic unit/ship scenes are visually coherent |
| 334 WO-009 technology icons | 256×256; direct ID mapping exists for all 334; coherent gold medallion treatment |
| 30 Ancient flags + 30 emblems | 256×256; consistent heraldic field and shield treatment; no exact duplicates |
| 144 WO-018 cities | Six peoples × eight eras × three tiers; 512×512 RGBA with transparency; no exact duplicates; city scale progression is visually clear |
| 29 WO-021c SVG glyphs | 11 diplomacy + 18 government; consistent gold/navy treatment |
| 44 WO-012 event stills | Event-specific cinematic scenes; consistent painterly lighting and period treatment |
| 48 WO-014 RTK13 army formations | Eight eras × friendly/enemy × three sizes; clear scale and side distinction |
| 24 Wonder sprites | Four per foundational people; direct per-wonder routing is live (see reachability below) |

SHA-256 comparison found no exact duplicates inside the 276 improvement, 305 new card, 334 technology, 60 heraldry or 144 city runtime sets. The five WO-020 re-homes are deliberate copies of five existing standalone archetype assets into unique card paths; the 54 pre-existing card assets remain unchanged.

### Art previously believed hidden — runtime reachability verified

- **Resource, unit and building UI glyphs:** `icons.js` draws these inline as SVG. `RES_GLYPH` covers every current base and strategic resource ID (food, wood, stone, gold, bronze, iron, horses, saltpetre, coal, oil, uranium and helium-3); the same file provides era-coded unit shields and building tablets. There is no current resource-icon coverage gap. The old ART-001 clay/fish icon concepts are not resources in the current rules catalog and should not be produced as active game resources.
- **World Wonders:** not limited to space-program completion. `map_view.js` calls `wonderAtTerritory(state, territoryId)`; `improvementSprites()` passes the actual wonder ID to `great_wonder`; the six foundational people resolve to their four direct wonder files. The older audit caveat is superseded.
- **Battle-clash art:** `map_view.js` calls `battleSprite()` for visible current-turn land battles. The D14 per-people/expansion files are reachable through that resolver.
- **Airfield/starport art:** `improvementSprites()` calls the resolver for a launch complex or an airbase; the six foundational people and eight expansion cultures have direct files.
- **City tiers:** the live resolver selects the correct 512px city tier by era and city level. The regression suite checks 240 foundational people/era/level combinations.
- **Army stacks:** the six D14 per-people stack files are present as a culture-specific fallback. The 48 RTK13 formations intentionally take priority when available because they provide era, side and size variation. This is a fallback hierarchy, not a missing-file condition.
- **Late quarry:** fixed in this integration. The six foundational peoples now preserve the `quarry_late` key and resolve to their industrial quarry image. The eight expansion cultures do not have a dedicated late-quarry file yet, so they deliberately fall back to the legacy atlas rather than incorrectly reusing their early direct file.

### Remaining visual and production gaps

1. **Great Person portraits:** the 1.1 baseline pool has 101 portrait files, 96 active 160×160 square thumbnails. The presentation layer is now upgraded to the Art Bible's 3:4 portrait composition, with bronze/gold framing, face-focused crop and a smaller matching 3:4 variant for compact rows. This improves display treatment but does not falsely label the underlying 160×160 files as high-resolution masters. The separate WO-002 package contains six approved 768×1024 source masters and 512×683 WebP derivatives; they remain available in the source package but are not yet staged into the runtime or selected by the portrait forge. ART-WO-003 remains in progress. Its known direction is a batch of at least 16 scholar/religious-leader faces, approximately 80% male, with distinct appearances, mostly forward-facing varied angles, and historically grounded people/reconstructions for selected cultures and eras. The exact remaining checklist is not available in the supplied package. An older reconstructed note conflicts by mentioning Ancient military assets; do not use that note to change scope. Do not create a competing WO-003 version or duplicate artwork.
2. **Building art:** all 54 building definitions resolve. The seven flat-symbol placeholders are now retired from runtime routing and replaced by seven dedicated 1024×768 (4:3) SVG illustrations: `armory_illustration.svg`, `media_network_illustration.svg`, `power_grid_illustration.svg`, `proving_grounds_illustration.svg`, `stock_exchange_illustration.svg`, `war_college_illustration.svg` and `war_foundry_illustration.svg`. Each has a distinct subject composition, palette and architectural silhouette; the old WebP glyph files remain in the repository for provenance but no active building-card resolver selects them. The separate WO-006 package still contains eight Ancient building masters at 512×384 RGB (4:3); five correspond to active definitions (barracks, marketplace/market, shrine, temple and workshop), while council hall, farmstead and storehouse have no current building definition. WO-006's individual raster files are still not staged into the runtime; the existing baseline art remains in use for those five categories.
3. **Separate unit and naval masters:** WO-004's 24 full-body era-unit assets and WO-005's eight naval assets were visually reviewed, but neither package is in the runtime. They are separate art, not missing recruitment-card art: all 364 current unit/ship card IDs have direct card paths. WO-004's 24 runtime derivatives are 512×512 RGB with no alpha; the Art Bible requires transparent game-ready unit versions, so composition passes do not make them ready for transparent unit rendering. WO-005's eight 512×512 RGB ship derivatives are also opaque; confirm their intended background treatment before integrating into a transparent unit slot. Muse's QA notes mark the compositions as pass/ready for art review, with minor accepted notes (including the corrected Bronze Galley), but final QA/sign-off was pending in the handoff. Do not replace the approved 364-card set without a defined UI slot.
4. **Cinematics and combat animation:** the baseline contains seven short MP4s (approximately 3.5–4 seconds each, 480×270 or 640×360). Three — `era_advance`, `victory_exodus` and `wonder_built` — are mostly still-image loops with limited motion; the others have more visible movement. These are event treatments, not a complete animated battle/city/air/naval system. Battle clashes currently use a still image plus procedural map VFX. The planned animated skirmish presentation, city construction/capture animations and dedicated air/naval combat animation remain separate production gaps.
5. **Legacy fallback art:** the 58 old unit images and 37 building images have mixed dimensions and style. They remain fallback/reference material; the complete WO-020 card set prevents a missing recruitment card. Seven building placeholders require rework as listed above.
6. **WO-004/005/006 approval state:** the archives were received and visually inspected, but the latest Muse handoff still marked WO-004 final QA pending, WO-005 Muse sign-off pending, and WO-006 final approval pending. They remain outside runtime. The CEO's separate hold on the 12 ART-WO-022 category illustrations remains in force; those 12 are not integrated.

### Art routing fixes added to this branch

- New Ancient AI civilizations now receive a six-people identity from their capital's land via `peopleOfLand()`.
- Older saves with no stored people identity infer their map-art culture from the capital territory, while unowned coastal resource nodes preserve their coastal-first treatment.
- Late-quarry direct routing now reaches the industrial quarry art for all six foundational peoples; expansion cultures retain their legacy fallback where no late-quarry file exists.
- Regression coverage was added for Low, Medium and Full AI densities, legacy civilizations, all six foundational art routes, coastal resource nodes and all six late-quarry paths.

### December 4 focused validation after the building and portrait UI changes

Latest code/test branch head: `e3d5f29149389fcb29c7e32a9b8c654e3098f5a1`.

| Workflow | Run | Result |
|---|---:|---|
| Focused art staging + resolver regressions (includes the new seven-building SVG route and 3:4 portrait tests) | 92 | Success |
| Offline web build and packaged-art integrity | 87 | Success |
| Full repository reliability suite | 699 | Still running at the seeded Legacy score calibration step; no final result claimed |

### Latest automated validation

Latest tested runtime-code commit: `14c8a82983ed20964e3a7819792510b0968af76d`. Subsequent commits `a5d5507`, `e7fc163`, `bd72be6`, `d27eeff` and `0c9f614` only update comments/audit documentation.

| Workflow | Run | Result |
|---|---:|---|
| Stage WO-019 / WO-020 / WO-021c Runtime Art | 75 | Success |
| Honor of Empires Art Web Build QA | 71 | Success |
| Honor of Empires Reliability Tests | 683 | Success |

The reliability workflow includes the new foundational-people routing test, the existing WO-019/020/021c resolver suite, atlas integrity, frozen-map integrity, save/load and the other campaign acceptance steps.

### December 4 integration additions

- Seven dedicated 1024×768 building illustrations are committed and selected by `buildingCardArt()`. Their source files are SVG, which keeps them crisp at the building-card display scale and avoids the seven former flat glyph placeholders.
- The building-card regression now checks all seven resolver destinations, file existence, SVG format and 4:3 viewBox. The broader 54-building catalog test records the seven retired WebP glyphs as unassigned legacy files and still requires 35 distinct active illustrations.
- Great Person portrait frames now use a 3:4 ratio at full and compact sizes, retaining the navy/bronze/gold frame language and face-focused crop. This is a presentation improvement only; the source library's 96 square thumbnails are not treated as upgraded masters.
- The six WO-002 portrait masters/derivatives and the exact WO-003 work-order checklist remain the outstanding portrait production/integration dependency. Do not fabricate missing WO-003 scope or claim these binaries are already in the runtime.

## Closure status

**Closed:** Phase 1 binary staging; WO-018 city staging; D14's 22 direct-file targets; WO-019/020/021c runtime staging; IMP-08 archive reconciliation; ENG-027 name protection; 240 city-routing assertions; six-people AI and legacy-save art routing; late-quarry direct routing for all six foundational peoples; Wonder/battle-clash/airfield route reachability; contact-sheet review of the delivered packages; web build/package QA; full repository reliability CI.

**Still open:** staging the six approved WO-002 portrait derivatives into runtime and wiring them into the portrait forge; completing the exact WO-003 brief without changing scope; individual full-size review of older unit/ship files; final runtime integration of WO-006's five applicable Ancient building masters; final approval/integration decisions for WO-004/005; dedicated animated skirmish, city construction/capture and air/naval combat art; gameplay-zoom and Android device-size QA. The seven former building placeholders are replaced in runtime routing and covered by new regression tests. Expansion cultures still use their legacy quarry fallback because no dedicated late-quarry art exists for those eight groups. Keep PR #54 in draft until the remaining visual/runtime acceptance gates are completed. Do not remove legacy atlas compatibility for groups that still lack canonical per-people masters.


## Superseding runtime status correction — 2026-12-04, after PR #54 merge

The earlier WO-002/004/005/006 paragraphs and the older closure-status bullets above predate the final runtime integration and are superseded by the merged implementation in PR #54 (`d296d3c98fdb2ef6090f744f690f5940e533ad67`). Do not use the earlier statements that these assets are not in runtime.

| Work order | Current verified state | Remaining boundary |
|---|---|---|
| WO-002 | 6/6 portrait derivatives are integrated into the runtime portrait resolver as a 17th deterministic option per cultural group; each original 16-face pool remains intact. | These are cultural sample portraits, not named historical identities. |
| WO-003 | Remains in progress. Use the existing Great Person roster, roles, trait data and portrait-routing code as the source of truth for the requested 16 scholar/religious-leader assignments; do not restart the roster design or claim the six WO-002 samples satisfy it. | Complete the exact assignment matrix and produce the distinct, historically grounded faces (approximately 80% male, mostly forward-facing with varied angles) under the approved brief. |
| WO-004 | 24/24 era-unit illustrations are connected through `unitCardArt()` archetype aliases. | The supplied 512×512 RGB derivatives are opaque. Confirm the intended card/background treatment and final art sign-off; do not describe them as transparent unit cutouts. |
| WO-005 | 8/8 naval illustrations are connected to naval unit-card routing. | The supplied 512×512 RGB derivatives are opaque. Confirm intended background treatment and final art sign-off. |
| WO-006 | 8/8 Ancient building illustrations are connected. Farmstead and Storehouse are canonical buildable definitions; Council Hall art routes through the existing Guild Hall definition; Granary remains separate. | Retain the recorded costs, prerequisites, construction time and effects. Farmstead: +10% local food production. Storehouse: +50 realm storage capacity per built instance. |
| WO-019/020/021c | 276 improvement sprites, 305 new unit/ship cards, and 29 runtime glyphs are staged and resolver-connected; all 364 recruitment-card IDs resolve. | Expansion cultures without dedicated late-quarry art retain the documented legacy fallback. |
| IMP-08 / ENG-027 | 56 manifest-confirmed dead files are preserved byte-for-byte outside the runtime tree; near-duplicate unit identities remain distinct and regression-covered. | No source blobs were destroyed. |
| D14 | The 22 direct-file targets, six foundational city/army coverage and eight expansion battle-clash/airfield targets are connected and tested. | CEO approved replacing atlas-backed improvement imagery with individual per-people files of equivalent quality/functionality. Atlas is a temporary fallback until replacement coverage is verified; retain compatibility for legacy groups that still lack canonical masters. Do not remove fallback prematurely. |

The seven former building placeholders have dedicated 1024×768 SVG illustrations and the active building catalog routes through real illustrations. The Great Person display frame is 3:4 with face-focused crop and bronze/gold framing; this does not change the source portrait masters.

**Not complete:** WO-003 named-face production/assignment; final WO-004/005 background treatment and sign-off; any remaining WO-006 source-art approval not covered by the connected eight assets; ART-WO-022 (explicit CEO hold); Android/in-game visual acceptance; and the full animated skirmish, city construction/capture, air-combat and naval-combat presentation. Battle Theater's merged implementation and its later gameplay/device QA are separate from these asset checkboxes.

PR #54 is merged; remove the stale instruction above to keep it in draft. The full reliability suite, offline web build/package QA, and focused runtime-art staging passed on the final integration branch before merge (runs 700, 88 and 93).


---

## Superseding reconciliation — 2026-12-05

This section is the current record for the art/runtime boundary after today’s merges.

- PR #54 and the related art integration are merged. Earlier statements in this document saying PR #54 was draft or that integrated WO-002/004/005/006 assets were outside runtime are historical and superseded.
- WO-002 portrait derivatives are runtime-connected. WO-003 named scholar/religious-leader portrait production and assignment remains open.
- WO-004 era-unit and WO-005 naval illustrations are runtime-connected through card routing. Their opaque background treatment and final art sign-off remain open.
- WO-006 Ancient building illustrations are runtime-connected. Preserve the recorded gameplay definitions and costs; do not reopen them as missing assets.
- WO-019/020/021c, D14 covered direct-file targets, roads, towns, events, formations, building illustrations, and current VFX integrations are present on the current baseline.
- Expansion cultures without dedicated late-quarry masters retain the documented legacy fallback. The atlas fallback remains compatibility material and must not be removed before direct coverage and acceptance.
- The current remaining art gates are: WO-003 portraits; final WO-004/005 treatment/sign-off; any unapproved source-art package; dedicated battle, city construction/capture, air and naval animation coverage; and in-game Android visual acceptance.
- Today’s Claude statecraft merges changed gameplay scope and should be reviewed against art reachability after Claude’s remaining work is complete. Do not treat this audit as a final whole-game gap scan.


## Superseding runtime reconciliation — 2026-12-05 (engineering/art closure)

Verified directly from the main tree and runtime source (baseline d6a136d2d2364304a0d2a962072a357eef87096b). Counts refer to physical files and distinct Git blob IDs, not a visual certification.

| Asset group | Verified runtime coverage | Disposition |
|---|---|---|
| WO-027 satellite towns | 144/144 era × people × tier sprites, 144 distinct blobs; seven focus badges and eight status overlays | Integrated through town_art.js and map_sprites.js. Do not reorder. |
| Expansion-culture quarries | 8/8 early and 8/8 late cutouts, all 16 distinct; direct expansionSpritePath routing | Closed as a missing asset claim; retain legacy fallback for load failure only. |
| WO-025 historical portraits | 16/16 distinct named portrait files, direct historical-only resolver in portrait_forge.js | Closed for those 16 identities. The six 17-face generic pools (102 active files) and five legacy files remain. Do not reorder the existing 16. |
| WO-025 approved cinematics | 10/10 MP4 and 10/10 matching WebP posters under cinematics/wo025; routed by wo025_cinematics.js | Integrated; do not duplicate media paths from stale tactical branch. |
| Future visuals | future_visuals.js has ten offline schematic scene IDs including land, air, naval, orbital, city development/capture and four orbital operations | Functional vector coverage; not bespoke painted cinematic footage. |
| WO-004/005 unit/ship art and WO-006 ancient buildings | Prior runtime routes retained; existing art catalog and resolver tests remain | No blanket re-commission. Opaque backgrounds and visual quality sign-off remain. |

### Narrow remaining gates
- WO-003: compare *additional* historical scholars/clergy in the final roster against the 16 existing named portraits, then commission only genuinely uncovered approved identities. No claim that all historical faces are done.
- WO-026: CEO previously reported 30 completed clips, but the main runtime contains the 10 WO-025 clips, not a verified 30-clip WO-026 manifest. Search of currently accessible Library/Drive did not return the original WO-026 archives. Recover and reconcile the exact prior delivery before requesting any replacement artwork. Dedicated era/domain animation coverage remains unverified.
- WO-004/005: final background treatment and art approval; ART-WO-022 remains held by CEO. Preserve existing direct-file art and fallback compatibility.
- Retain real-device verification and art reachability after Claude's final game changes; no new asset order for already verified groups.

Engineering #121 merged; tactical conflict is reconciled on #122 against main and awaits successful integration checks. The older #76 contains overlapping historical media changes and must not be merged wholesale. No artwork or approved masters deleted.
