# Honor of Empires — Final art and media work order
**WO-P9-ART-CLOSE | 11 Dec 2026 | Status: READY FOR CEO ASSIGNMENT**
Working branch: `honor-of-empires/phase9`. Source and approved assets in GitHub. Drive is backup only. This package specifies remaining work; it does not claim that replacements have been produced or assign any staff/agent. Integrate only approved replacements. Preserve the layout, 807-territory map, era/culture identities, offline functionality and Beta 8.

## 1. Fastest route to completion
P0 = required before final visual sign-off; P1 = existing art may be kept if it passes actual-render inspection. Do not order a blanket redraw. Replace only a documented defective or missing asset. Use the current Art Bible and actual runtime screenshots as reference. Return one individually named file per new image plus a manifest mapping old path → approved replacement; no collage as a runtime asset.

| ID | Priority | Deliverable / acceptance |
|---|---|---|
| A01 (P9-10) | P0 | Fill the actual `artGap` cases in `web/src/ui/portrait_forge.js`. Audit every culture/period/presentation pool and all roles. Keep the 102 existing fictional paintings that passed inspection, 16 named historical portraits, and approved additional/legacy faces. Replace demonstrably inappropriate art; expand only sparse combinations. Deterministic names/portraits, at least 85% male fictional generation, female names and matching authored presentation for remaining characters, stable face across promotion, role and rename. No inference of ethnicity from a face. |
| A02 (P9-03/11) | P0 | Audit all historical roster/evolution flags at native 36×24 and real HUD size. Correct documented anachronisms, generic placeholder flags and duplicates representing different nations. Use credible references and label reconstructed/fictional ancient banners. Preserve player-created color and motif. Use SVG for new simple heraldry; attach reference and era. |
| A03 (P9-18/19/21) | P0 | Review actual tilt/zoom output in all eight eras and six culture groups. Keep approved semi-3D miniature style, anchor (.50,.90), ground contact, no opaque canvas, no oversized forests or landmarks. Existing 144 town images (8 eras × 6 cultures × 3 levels) are present: do not regenerate. Retouch only failed silhouettes, incorrect scale, edge halos or era mismatch. Check capital, city, town, farm, mine, fort, harbor and wonder. |
| A04 (P9-18/20/21) | P0 | Audit all active army, fleet and air sprites at actual zoom. Retain the approved Romance of the Three Kingdoms-style grouped formations and era distinction. Clean up wrong faction/era silhouettes, missing directional views only where renderer supports them, and duplicated merchant/caravel if they should represent distinct types. Preserve size-tier and friendly/enemy readability; small symbol at middle zoom, political-only far zoom. No new art-driven layout. |
| A05 (P9-12/20/22) | P0 | Keep approved eight era paintings and main-page header treatment. Identify only cards where later-era settlement/building/technology art is visibly anachronistic or generic; replace those specific filenames. Need narrow-phone crops with title/controls unobscured, clear contrast, matching visual direction. Do not introduce large banners that consume content space. |
| A06 (P9-06/20) | P0 | Verify all 14 resource glyphs, turn controls, main navigation, map actions, diplomacy and military icons at 24–36 px. Keep canonical resource identity everywhere. Replace visible raw emoji/placeholder or escaped markup in core controls, consistent vector weights, high contrast and accessible labels. Reuse icon assets rather than drawing each screen separately. |
| A07 (M15/M20) | P1 | Inspect existing 55 event paintings and 24 wonder illustrations, tech/unit/building cards; retain correct art. Identify actual missing context/era or duplicates wrongly representing different subjects. Only order replacements/expansion for active events and constructed wonders; map wonder remains anchored where built, appropriate zoom. |
| A08 (P9-01/21) | P0 | Curate previously approved compact soundtrack: 25 total tracks including title, retain era groups and war/peace, seamless loops/crossfade, credit/license and no paid media requirement. Review the 72 current audio files (menu + music) and identify 25 approved runtime selections; source masters stay intact. Use existing WebM/Opus pipeline and offline playable core. Check SFX era/volume, cinematic audio or suitable accompaniment, reduced-motion option, muted and background behavior. |
| A09 (P9-20/23/24) | P0 | Produce final asset manifest, file hashes, licensing/attribution, before/after runtime screenshots, precise outstanding gaps (if any), actual compressed package estimate. No new APK or production promotion before CEO authorization. |

## 2. Runtime deliverables / technical standards
- Existing paths: `web/src/assets/portraits/`, `flags/`, `emblems/`, `map_sprites/phase8/`, `map_sprites/towns/`, `map_armies/`, `map_ships/`, `eras/`, `events/`, `wonders/`, `cards/`, `tech/`, `units/`, `buildings/`, `cinematics/`; soundtrack `web/src/audio/`.
- For individual PNG/WebP map assets: transparent padding and ground anchor per `phase8_sprite_manifest.js` SPRITE_STANDARDS. Town 128 px / ≤22 KB, scale .50/.55/.60; city 256 px / ≤45–70 KB, scale 1–1.5; capital 256 px / ≤65 KB, scale 1.40; mine 128 px / ≤14 KB, .35; farm 128 px / ≤18 KB, .45; wonder 256 px / ≤75 KB, 1.625. Preserve the approved masters. Use existing 128 px atlas cells where required; do not change atlas topology.
- Portrait framing 3:4, keep face readable in 34×45 and 48×64 UI frames; masters preferably 512×683 if replacing, compressed WebP. Match period/clothing to the authored fictional identity, not stereotypical physical features. No historical portrait reused for generated people.
- Era painting target 16:9 source with mobile-safe central crop; flag SVG viewBox 0 0 36 24 where appropriate. No text baked into gameplay controls.
- Check 320×568 portrait, 360×780 portrait, 430×932 portrait, 780×360 landscape, and 1024×600 or larger. Show map far/mid/tilt, city Build/Garrison/Expand, army row, flag/diplomacy, Council, Great People, Faith and Armory. No shifting existing navigation.
- Each submission: `asset_id | existing_path | new_path | era | culture | use | width | height | bytes | sha256 | license/reference | keep/polish/replace/expand | reason | screenshot`. Include integration notes and actual before/after render, not only source-image contact sheets.

## 3. Inventory evidence and size constraint
Snapshot retrieved from GitHub QA workflow at 2827386bec1ed7c5b4ed4d9d432f7571602f52e9 (run 48810275041). Local binary scan of this snapshot decoded every raster in the asset categories with zero decode errors; inventory counts are files, not counts of currently used art. Six exact-byte duplicate pairs exist: five legacy/card aliases (nuclear_sub/submarine, paratroopers_i/paratroopers, orbital_drop_support/drop_pod, biplane_fighter/biplane, med_pod_dropship/repair_drone) and merchant/caravel map art. Verify semantic use before replacement/deletion.
| Category | Files | MiB (uncompressed file sizes) |
|---|---:|---:|
| Map sprites | 1132 | 28.61 |
| Map army sprites | 61 | 1.45 |
| Map ship sprites | 6 | 0.03 |
| Portraits | 123 | 2.23 |
| Flags and emblems | 60 | 5.88 |
| Era banners | 8 | 0.43 |
| Cards / technology | 762 | 15.56 |
| Events / wonders | 79 | 5.61 |
| Cinematics | 89 | 29.63 |
| Audio (all files) | 72 | ~59 |
| Full web directory | 2745 | ~163 (disk usage, not APK size) |

Target APK <100 MB remains a release constraint, not an achieved result. Prioritize selected soundtrack subset, compressed approved sprites and cinematic encoding; exclude confirmed unused duplicates only in build staging after reference verification. Preserve original approved assets in GitHub and backups per studio policy. No removal of unique files without approval. If fast-follow audio is needed, confirm licensing, delivery and offline fallback; report actual install/download sizes at packaging authorization.

## 4. Sign-off
Art lead (CEO assigns) returns manifest and individual assets, integration custodian validates live references and runs render + asset tests. CEO reviews rendered examples. Asset replacements and all visual/Android checks remain open until evidenced; this handoff does not grant packaging authorization.
