# Honor of Empires — Master Art Audit
**Audit date:** 2026-12-04  
**Repository:** Genesis-command-headquarters  
**Production baseline reviewed:** `main`  
**Integration branch reviewed:** `chatgpt/art-019-020-021c-integration`  
**Status:** Audit in progress; do not treat all artwork as production-integrated.

## Executive result

The art library is substantial, but the project is **not yet art-complete**. Several deliveries are fully staged on the integration branch or merged to main; other complete packages remain in the Library and are not yet in the runtime tree. A further D14 per-people coverage gap remains. Automated asset validation is not a substitute for in-game visual QA.

## Production baseline inventory

The current `main` branch contains **1,008 files** under `honor-of-empires/web/src/assets`:

| Directory | Files |
|---|---:|
| Buildings | 37 |
| Cards | 54 |
| Cinematics | 7 |
| Era illustrations | 8 |
| Event stills | 44 |
| App icons | 3 |
| Key art | 1 |
| Map armies | 60 (48 RTK13 + 12 existing) |
| Map ships | 6 |
| Map sprites / atlas sheets | 563 |
| Great Person portraits | 101 |
| Ship artwork | 10 |
| Technology icons | 32 |
| Unit artwork | 58 |
| Wonders | 24 |
| **Total** | **1,008** |

Formats: 932 WebP, 69 PNG and 7 MP4. The 32 existing technology images are a legacy subset; they do not replace the 334-ID WO-009 package. Counts above are the current repository inventory, not the number of art subjects required by the game.

## Verified and integrated

| Work | Verified state | Runtime status |
|---|---|---|
| WO-019 foundational improvement art | 276/276 files, six peoples × 46; manifest hashes match; 512×512 RGBA WebP | Staged on integration branch |
| WO-020 unit/ship cards | 310 manifest IDs: 305 new files + 5 exact-byte re-homes; all 54 pre-existing card files byte-identical to main | Staged on integration branch |
| WO-021c glyphs | 29 runtime SVGs: 11 diplomacy + 18 government; five government base references excluded intentionally | Staged on integration branch |
| WO-012 event stills | 44 event-specific images | Merged to main |
| WO-014 army formations | 48 RTK13 PNGs: eight eras × two sides × three sizes | Merged to main |
| WO-018 roads | Dirt, stone, paved/asphalt and railway renderer progression | Merged to main |

The five re-homes are verified exact byte copies: `units/biplane.webp → cards/units/biplane_fighter.webp`, `units/paratroopers.webp → cards/units/paratroopers_i.webp`, `ships/submarine.webp → cards/ships/nuclear_sub.webp`, `units/repair_drone.webp → cards/units/med_pod_dropship.webp`, and `units/drop_pod.webp → cards/units/orbital_drop_support.webp`. A Git-tree comparison confirms all 54 pre-existing card files are unchanged from main; the integration branch contains 364 card files total.

The integration branch's staging workflow, web build/package QA and resolver regression passed before the city-route follow-up. On the latest city-route commit, the staging workflow and web build/package QA passed; the fresh full reliability run was still running at the time of this audit.

## Complete packages found but not yet staged in runtime

### WO-018 — six-people city art

The complete package `Cities WO-018 final package — runtime, docs, manifest, 6 contact sheets.zip` was inspected directly.

- ZIP integrity: pass.
- Runtime images: 144/144 present.
- Coverage: six foundational peoples × eight eras × three city tiers.
- Format: 512×512 RGBA WebP.
- All 144 manifest rows are marked done.
- All six contact sheets were visually inspected. The size progression and era progression are legible and consistent; the culture/terrain identities remain distinct.
- The 144 runtime files are **not yet committed to the game repository**.

The separate 144-master archive is also present in the project Library. The full-resolution runtime delivery supersedes the small preliminary D14 city pilot for production city use.

### WO-009/010 — technology icons and Ancient heraldry

The prepared package contains:
- 334 technology icons.
- 30 Ancient flags.
- 30 Ancient shield emblems.

The 394-image staging archive is valid. The exact runtime paths and resolver mappings are prepared in the Phase 1 integration branch, but these images are not yet in the production runtime tree.

### Rebuilt Phase 1 staging archive

A complete combined archive was rebuilt from the approved WO-009/010 staging package and the WO-018 city runtime package.

- 538 runtime assets total.
- Counts: 334 WO-009 + 60 WO-010 + 144 WO-018.
- ZIP entries: 538 assets + manifest + README.
- Archive size: 18,215,960 bytes.
- SHA-256: `ba0fac7a96628a3dfd7ad4cd0593f15a29d7fb9c9d275b27d7f3d7b04cd44725`.

It matches the repository staging workflow's expected archive structure and exact work-order counts. It still needs to be uploaded to the Phase 1 staging branch so the repository workflow can validate and commit the binary files.

## D14 — completed per-people coverage and retained legacy atlas policy

D14 is closed with the atlas route retained only for legacy art-culture groups that lack complete per-people master sets. The six foundational and eight expansion people groups use direct per-people files for their D14 targets. The WO-024 rule remains binding: one canonical master per subject per people; any future legacy atlas re-slices must derive from those same masters. Existing legacy atlas sheets are frozen compatibility material, not a parallel repainted production library.

The resolver audit records **40 direct-file target slots**, not 40 individual image files:
- Six foundational peoples × city tier 1, city tier 2, city tier 3 and army stack = 24 subject/culture slots.
- Eight expansion peoples × battle clash and airfield/starport = 16 subject/culture slots.

The full WO-018 package supplies the 144 era-specific city files (six peoples × eight eras × three tiers), now staged in the integration branch. The D14 package adds six foundational army stacks and 16 expansion-culture assets. The D14 direct-file coverage is now:
- Six foundational army-stack subjects.
- Eight expansion battle-clash subjects.
- Eight expansion airfield/starport subjects.

The separate `Honor_of_Empires_D14_24_Asset_Pilot.zip` supplied the six army-stack source illustrations; its six city crops were excluded because they were incomplete contact-sheet crops. The army stacks were isolated, normalized to 512×512 RGBA WebP, and their source lineage is recorded. The 16 expansion assets were created as 512×512 RGBA WebP and mapped to the eight canonical `NEW_CULTURES` IDs.

## Visual consistency review

- **WO-019:** all six 46-sprite culture sheets were reviewed at enlarged contact-sheet scale. The isometric miniature style is coherent across peoples; the terrain/culture cues are distinct, and the 40px map-read test in Muse's QA passed. The 24 wonder sprites (four named wonders × six peoples) are present and are now covered by a direct per-people resolver test.
- **WO-020:** all 305 delivered unit/ship cards were reviewed in four era contact sheets. Painterly historical scene composition, lighting and role differentiation are broadly consistent; no obvious missing card, exact duplicate or broken crop was found. Muse's QA flags four weakest near-pairs at 56px but records them as distinguishable at 96px and 280px. The delivered cards are cinematic scene illustrations, which differs from the draft Art Bible v0.1 §3 proposal for isolated full-body transparent unit renders. Treat this as a documented format/style divergence, not a silent defect; the delivered card set should remain intact unless the CEO changes the approved card direction.
- **WO-018:** all six city contact sheets were reviewed. City size and era progression are readable, with clear people/terrain identity and transparent backgrounds.
- **WO-009/010:** sampled Ancient, Medieval and Future technology-icon sheets; inspected all 30 flags and 30 emblems. The medallion system is consistent across sampled eras; the heraldry set is visually coherent and distinct.
- **WO-021c:** all 29 runtime glyphs were rendered and reviewed together. Stroke weight, contrast and family styling are consistent; five base SVGs remain reference-only as intended.
- **WO-012/014:** all 44 current event stills and 48 RTK13 army sprites were reviewed in contact sheets. The stills cover the era/event range with consistent painterly scene art; three superseded source variants in the WO-012 master archive are correctly not counted as runtime assets. The army sprites cover eight eras × friendly/enemy × three sizes, with the existing 12 legacy map-army images retained. No missing runtime member was found in these deliveries; full in-game visual/performance review remains part of the gameplay QA gate.
- **Portraits, legacy unit/building art, ship artwork, era illustrations and cinematic videos:** inventoried in the production baseline, but not all 101 portraits, 58 legacy unit images, 37 building images, 10 ship images, eight era illustrations and seven videos were individually opened in this pass. Do not confuse a verified file count with a completed visual-quality review of those older categories.

## Core catalog reachability audit

The core resolver/catalog comparison found:
- **24/24 World Wonders** have matching image files and are selected by `wonderArt()`.
- **8/8 era banners** resolve to existing files.
- **32/32 legacy technology plates** are referenced by `techSquareArt()`; the 334 WO-009 icons are a separate prepared replacement/expansion package.
- **96/96 active Great Person portrait-forge faces** exist (six peoples × 16 faces). Five additional files — `desert_queen.webp`, `jarl.webp`, `khan.webp`, `pharaoh.webp`, `samurai.webp` — are not selected by the current portrait-forge resolver and are retained as legacy/unassigned art.
- **58/58 legacy unit images** and **10/10 legacy ship images** are referenced by `art.js`; all six map-ship images are referenced by `mapShipSrc()`.
- These checks are now covered by `tests/art_core_catalog_coverage.test.mjs`.

## Existing library coverage and possible orphan assets

- Current building catalog: 54 definitions.
- Current building art folder: 37 image files.
- The current `buildingCardArt` resolver uses 35 distinct shared category illustrations across the 54 definitions.
- Two files are not selected by the resolver: `airfield.webp` and `rail_depot.webp`.
- These are currently unassigned/orphan candidates, not proof of missing building gameplay. Do not add new building definitions merely to consume artwork without a gameplay decision.
- Multiple building definitions intentionally share category artwork; do not assume one unique painting per building.

## Archive-only material and exclusions

WO-023 reconciles 344 inventory rows: 288 per-culture improvement entries (232 active, 56 ARCHIVE), 19 atlas sheets and 37 building cards. The 56 ARCHIVE entries are the retired legacy atlas-source variants across the eight regional cultures and are retained outside the web runtime. The excluded legacy subjects are drone, city_damaged_light, wonder_2, wonder_3, wonder_4, civic_center and support_camp. This does **not** archive the new WO-019 named per-people wonder artwork: all 24 new wonder files (four named wonders × six foundational peoples) remain active and have direct ID-based resolver coverage. Their absence from the old regional-culture runtime is intentional and guarded by regression tests.

## Presentation and animation inventory

The production tree includes 44 event stills, 48 era/side/size army formation images, seven cinematic MP4s, map VFX/landmark atlases and procedural renderer effects. The repository inventory does not establish a complete standalone animated asset set for every proposed battle, city-development, capture, air/naval and future-warfare presentation. Do not mark the entire animation suite complete based only on a promotional overview; verify the live renderer at gameplay zoom and device sizes.

## Latest automated validation

On 2026-12-04, the WO-019/020/021c staging workflow completed successfully and ran **31 focused art/resolver tests: 31 passed, 0 failed**. This included the 276-sprite path/reachability check, 24 Wonder routes, city-tier path routing, building-card coverage, core catalog coverage, army sprite coverage, event/army manifest checks and atlas integrity. The workflow confirmed that the 610 art files were already staged on the integration branch; no additional binary changes were required.

The Art Web Build QA also completed successfully on the latest audit commit. The broader repository Reliability Tests workflow was still running at the time of this report, at the ENG-015 seeded Legacy score calibration step; it had reported no failures before that step. Focused art QA is complete, but the full repository reliability result is not yet final.

## Required closure gates

1. Stage the complete 538-file Phase 1 archive and pass its repository validation workflow.
2. Stage the 144 WO-018 city runtime files at their manifest paths; retain safe fallback until image-load verification succeeds.
3. Complete D14's remaining 22 subject/culture targets with canonical masters and runtime derivatives. Do not fabricate masters from the 256px pilot.
4. Add exact resolver coverage for the remaining D14 targets and prove required live requests no longer load atlas sheets.
5. Review every delivered contact sheet at map scale; then perform in-game visual QA across all six foundational peoples, expansion peoples, eight eras, city tiers, map zoom levels and Android screen sizes.
6. Inspect actual battle, air/naval, capture, city development and future effects in gameplay; distinguish procedural effects from dedicated animated assets.
7. Only after the above gates pass, remove the legacy atlas runtime route in a separate cleanup commit.

**Merge status:** keep the combined art integration draft until the binary staging, D14, full reliability and actual gameplay visual-QA gates are complete.
