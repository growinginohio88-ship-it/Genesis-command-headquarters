# The California Trail: 1849 — Living Frontier | Beta production register
**Version 1.0 · 2026-12-19 · CEO-authorized planning and design direction · PRE-BETA, not Beta**

## Mandate
The CEO accepted v0.8.0 as Pre-Beta and approved the clean, non-pixelated Living Frontier concept, with era-specific, easy-to-read, professional typography as the final design refinement. The goal is our own premium frontier journey, inspired by the emotional rhythm of the 1985 Oregon Trail rather than copied assets, pixel art or rules. The visual reference is `CT1849_Living_Frontier_Approved_Reference.png` (1671 × 941, SHA-256 e4a93e9ee29a61e2ee6a2d6cf47b7406ace705cbc18e0659e477bbb352eb13ad), supplied separately with this register. It is concept art, not a literal location map, font specimen, production sprite sheet or working screenshot. Snowy mountains shown behind Big Blue River are not a geographically accurate depiction; use prairie/river geography at the current route and reserve mountains for appropriate future terrain.

## Baseline and scope
- P05 merged source: b1e20e125a89b7a00ae4e161b4e786148f490ee7. Internal debug APK artifact 17290189772, run 50442908324: APK 11,067,397 bytes, ZIP 11,059,699 bytes. No commercial release. Preserve downloadable Pre-Beta; do not replace it.
- Current UI: `prototype/v0.4/index.html`, `adapter.js`, `engine.js`, `ui-smoke.cjs`, `browser-smoke.cjs`; Android wrapper in `prototype/v0.2/android/`. Scene-first landscape, map bottom left, party dock bottom center, satchel bottom right, directional sign, wagon fan and vertical gauges. Keep positions/functions unless CEO explicitly approves a change. Build on existing engine rather than start over.
- Current game: Independence–Fort Kearny slice, nine route nodes, 52 events, 11 discoveries, seven party modes, character skills/ambitions, offline three slots, archive and native save import/export. Maintain all of these. Scope expansion beyond Fort Kearny, new mechanics with balance consequences and commercial launch are separate approvals. No false full-route claims.
- Technical: offline Android/WebView; no engine migration, paid dependency or internet permission. New source art may live in project archive outside APK; pack only optimized runtime files. Existing 81 WebPs ≈10.96 MB; 71 frontier art entries are marked commercial rights verification pending. Retire old art only after dependency audit and replacement validation; do not ship both complete sets.

## Work orders (CEO concept approval recorded; production packages coordinated sequentially)
| ID | Work | Dependency | Lead deliverable |
|---|---|---|---|
| [CT-B01](CT-B01_STYLE.md) | Art direction — concept approved | Complete at concept level | Technical specs carried into B02–B05 |
| [CT-B02](CT-B02_RENDERER.md) | Graphics engine upgrade — source technical candidate verified | B01 concept | Persistent graphics, depth/rig contract; G1 visual proof awaits real art |
| [CT-B03](CT-B03_ACTORS.md) | Wagon, team, travelers and portraits | B01 + B02 contract | Rigged reusable actors and identity assets |
| [CT-B04](CT-B04_WORLD.md) | World, landmarks, cinematic art | B01 + B02 contract | Layered nine-node environments and reusable effects |
| [CT-B05](CT-B05_UI.md) | Western UI and typography | B01 | Real mobile UI kit, readable text and all screens |
| [CT-B06](CT-B06_AUDIO.md) | Music, sound and audio integration | B01; B02 hooks | Original acoustic score, natural SFX and offline mixer |
| [CT-B07](CT-B07_TRAIL_FEEL.md) | Classic journey experience | B01; B02/B05 contracts | Journey rhythm and faithful event/landmark presentation |
| [CT-B08](CT-B08_OPTIMIZATION.md) | Integration, smoothness and size | B02–07 | Stable integrated candidate, measured performance/size |
| [CT-B09](CT-B09_QA.md) | Beta acceptance and handoff | B08 | Evidence, internal test APK, approval checklist |

CEO authorized GPT to begin work sequentially with B02, without assigning other agents. Code/asset work can be split into the subpackages in the individual orders. CEO retains assignment authority. Implementation authorization does not mean every design proposal is approved: any new mechanic, relocation, scope/size exception or distribution requires explicit decision.

## Production sequence and gates
G0: style concept approved with typography correction; B01 concept complete. B02 technical implementation and B03–06 production specifications/proof samples carry forward the contract; no additional concept approval. Do not manufacture the full library until G1. G1: working vertical slice of a single Big Blue River approach with actual layered wagon/team, two or more moving people appropriate to selected party, actual controls, fonts, lighting, weather, camp/travel states, short audio sample, and real runtime recording; compare at phone size with reference. CEO confirms visual direction in motion (not another mockup). G2: full nine-node asset/UI/audio delivery, then B07 presentation and B08 integration; review optional gameplay designs separately. G3: exact-head CI source and browser, device performance/functional playtest, size and rights evidence; internal Beta candidate only. G4: CEO approves Beta designation and any further distribution. Commercial rights/specialist review remain separate release gates even if an internal candidate is accepted.
Parallelism: B01 first; renderer lead publishes anchors and asset schema before actor/world exports; UI and audio can prototype concurrently; integration owns merging shared files. No competing edits to index.html/adapter.js: renderer/UI/audio create separate modules where practical, integration coordinates a single PR for shared wiring.

## Combined presentation runtime budget (decimal bytes, maximum 25,000,000)
| Class | Cap |
|---|---:|
| Terrain, layered sky/midground/foreground, environment FX | 7,000,000 |
| Wagon, team rigs, harness, motion frames | 5,000,000 |
| Travelers, portraits, identity assets | 3,000,000 |
| UI sprites/icons, typography/font files | 2,000,000 |
| Landmark/encounter and cinematic-specific art | 3,000,000 |
| Music, ambience and SFX | 3,000,000 |
| Integration reserve (not preallocated) | 2,000,000 |
| Total | 25,000,000 |

Count every packaged presentation asset once, including surviving legacy art, fonts and audio, by actual file byte length before APK ZIP compression. Shared layers counted once in owning category. Source masters, PSD/Krita projects, proof videos and reference PNG remain outside runtime. B08 reports assets vs final APK bytes separately; existing whole-app target below 100 MB is not a license to exceed 25 MB for presentation. Aim for <30 MB APK if feasible; not a guarantee. Any cap increase requires CEO approval.

## Design/research notes
Read original 1985 lead designer R. Philip Bouchard:
- https://www.philipbouchard.com/oregon-trail/imagining-design.html — landmark-driven cycles and context-specific actions.
- https://www.philipbouchard.com/oregon-trail/travel-screen.html — movement and visible progress; avoid a lonely static tableau.
- https://www.philipbouchard.com/oregon-trail/crossing-rivers.html — visible outcome from player decisions.
- https://www.philipbouchard.com/oregon-trail/hunting.html — optional activity that interrupts travel.
- https://www.philipbouchard.com/oregon-trail/real-geography.html — real geography and memorable landmarks.
- https://news.uga.edu/creating-80s-oregon-trail/ — context on the 1985 redesign, named companions, risk, shopping and hunting.
- https://www.unrealengine.com/spotlights/gameloft-talks-successfully-modernizing-the-oregon-trail-for-a-new-era?lang=en — modern art-direction lesson: stylized actors and grounded environments can coexist. Do NOT copy its pixel-art treatment; CEO explicitly wants clean non-pixelated art.
These sources support design principles, not proof that our implementation lacks or has every feature. B07 audits actual current functions before changes.

## Nonnegotiable quality
Semi-realistic painted backgrounds, expressive smooth illustrated characters, cohesive directional lighting, meaningful movement, authentic 1849 materials, professional readable typography. No pseudo-3D flat cutouts floating above road, no baked controls, no moving entire background as sole motion, no pixelation as an aesthetic. No UI relocation without approval. No hidden mandatory chores. Avoid gratuitous flashing and respect motion/audio settings. All text teen-readable. Tests are evidence, not a substitute for CEO hands-on play.

## Execution log
CT-B02 technical source gate: exact code head b688d8f0da237776aad71e446db58a5806e7a175, CI run 50459149972, all four source steps passed including actual Chromium with 100 stable-node updates and layer/rig motion fixtures. [Implementation and handoff](CT-B02_IMPLEMENTATION.md). G1 remains open until actual B03/B04 art, B05 type and B06 sample play together. Next dependency: B03 wagon/team and traveler rig proof assets. No Android build or commercial approval.
