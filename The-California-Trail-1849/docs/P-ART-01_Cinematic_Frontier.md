# P-ART-01 — Cinematic Frontier
## Visual direction & asset audit | v1.0 | 2026-12-16
**CEO direction:** A modern Oregon Trail-style adventure, with the feeling of stepping into a Western. Appeal to teens and adults. Our own original visual identity. Travel-screen navigation changes follow the CEO's explicit scene-first direction below; other screens remain unchanged. Style proposal based on CEO direction; contact-sheet acceptance is required before asset commissioning.

### The experience
A living, painted Western rather than a spreadsheet, cartoon, or imitation of another game. The player is a person traveling west, not just an icon moving along a map. Create warmth, hardship, wonder, danger, and attachment to companions. Realistic but accessible, expressive rather than grim. Frame moments like an illustrated adventure film: broad skies, a lonely wagon, a weary face, firelight, uncertain crossings. No graphic gore. The 1849 setting comes first; avoid the later gunslinger-era stereotype, modern equipment, and generic desert imagery for the eastern plains.

### Style rules
| Element | Direction |
|---|---|
| Landscape | Semi-realistic hand-painted/digital oil look; natural colors, atmospheric depth, strong foreground/midground/background layers, film-like compositions. Eastern plains have rolling grass, wooded streams, muddy tracks, wide horizons; no Rockies in the current slice. |
| Characters | Painted, anatomically believable, expressive and distinct, not cartoons or glossy plastic. Period clothing with wear, fabric texture, age and personality. Eye-level portrait, chest-up, common light direction, neutral uncluttered backdrop. No identical faces for distinct companions. |
| Travel | Landscape is the main attraction. Independent wagon/team, wheels, grass movement, dust, weather, changing light. Subtle and physically believable, never frantic; stable camera and reduced-motion setting. |
| Events | Illustrated scenes that show the actual dilemma, not generic paintings every time. Reusable empty-scene backgrounds plus optional character silhouettes/props as appropriate. No fixed cast that contradicts solo or family states. |
| Camp | Intimate, warm firelight, bedrolls, cooking, equipment, quiet companions, stars. Make the traveler feel at home for a moment. |
| Map | Illustrated 1849 field atlas, restrained terrain and river art, clean route markers; current SVG route data stays interactive. No baked labels, buttons or invented geographic accuracy. |
| Interface | Premium frontier field journal: warm ivory paper, dark walnut, aged brass accents, clean sturdy controls, period-inspired serif headings, legible humanist/system sans body. Use the scene-first travel layout specified below; preserve other approved screens. No fake wood everywhere, heavy embossing, gratuitous scrollwork or tiny script fonts. |
| Emotion | Hope and curiosity at departure; tension at crossings and storms; relief at camp; earned satisfaction at arrival. Not a grim survival horror game or a childish educational app. |

### Color and lighting system
- Walnut #30251D — outer frame, muted rather than almost black.
- Parchment #F1E4C9 — light reading surfaces.
- Ink #30281F — text on paper.
- Aged brass #B68B50 — trim and restrained highlights.
- Prairie sage #78865A — natural vegetation and neutral accents.
- River slate #648794 — water and cool atmospheric depth.
- Campfire amber #D7984B — dusk warmth.
- Oxide red #A74336 — warnings only.
- Active green #486A43 — selected controls and good status; use labels/icons as well as color.
Daylight uses clean natural colors; golden-hour warmth is reserved for suitable time of day. Storm and night must remain readable. Keep normal body text contrast at least 4.5:1; touch targets aim 44dp or larger where feasible without moving approved elements. Actual Android visual, touch and contrast testing remains QA.

### Cinematic composition / mobile layout
Use layered 2D, not a 3D world. Maintain landscape orientation; art fills the travel view using the CEO-approved scene-first controls below. Source landscape 1280×720 minimum, 1920×1080 source preferred; event scene centered safe zone for the existing 42% artwork split, verify both portrait-ish and wide crops. Keep faces, wagon/team and key event objects inside safe 10–15% margins. No baked text, frames, UI, gradients that hide important details or logos. Portrait source 512×512, runtime 256 or 384 square as needed, validate 48px and 35px views. Separate borders in CSS. Wagon/team source at least 1024px wide with transparent edges and consistent ground/axle anchors; runtime scale after visual check. Keep separate oxen and mule variants, standard/reinforced covers and reusable condition overlays. Do not increase complexity beyond approved prototype.

### Existing assets — actual visual inspection
All ten WebP images fetched from main at 65c50c830622ac15d27a3276d7721928172dcdec and visually inspected; dimensions and alpha measured from WebP headers. Total 1,111,984 bytes (~1.06 MiB). No production art replaced or removed by this order. Rights: project repository presence alone does not establish origin or commercial rights; asset-level source/provenance not confirmed. ALL rows are pending provenance confirmation. Existing images are internal references until cleared. Preserve original files and stable runtime IDs until P-INTEG-01.

| File | Pixels | Bytes | Current use | Decision | Findings |
|---|---:|---:|---|---|---|
| clean.webp | 700×382 | 53,054 | Travel background | Replace for prototype; archive for later western region | Snowy mountains and rock mesas are wrong for this route; 700 px is soft at landscape scale. No cutout needed. |
| map.webp | 1672×941 | 566,264 | Unused concept map (declared in ART; current map is SVG) | Reference only; exclude from future runtime after integration verifies it | Baked-in UI, fictitious full-route labels and inaccurate map; valuable for material and icon direction only. |
| p0.webp | 104×107 | 3,854 | Eli / player choice | Retain provisionally as portrait style reference | Strong mature expression; baked gold frame; 104px insufficient for larger character views. Obtain original or rebuild. |
| p1.webp | 104×103 | 3,532 | Rose / player choice; also Clara and Anna placeholder | Retain provisionally for Rose only | Clear face and warm palette; not distinct for Clara/Anna. Baked border; obtain 512px original. |
| p2.webp | 104×104 | 3,508 | Jack / player choice | Retain provisionally as style reference; age-match revision | Reads younger than the adult character; portrait is tiny and framed. Reconcile apparent age with character data. |
| p3.webp | 104×103 | 3,340 | Hank / player choice; Thomas placeholder | Retain provisionally as style reference; age-match revision | Reads older than the current 33-year-old guide; unique Thomas required. Baked border. |
| river.webp | 794×662 | 168,914 | Big Blue encounter illustration | Replace | Alpine rapids, snowy peaks, fixed four-person cast and horse team conflict with actual region/party. Use muddy broad river and low banks, no fixed cast. |
| title.webp | 638×670 | 133,980 | Title screen illustration | Retain provisionally for campaign atmosphere; crop test | Strong emotional scene; distant mountains are later-route aspiration, not an 1849 Kansas location. Tall crop fits current title split. Check period objects and rights. |
| travel.webp | 1416×394 | 152,500 | Generic encounter illustration | Replace for prototype; archive as campaign concept | Very wide 3.59:1 image crops severely into event panel; mountain landscape and fixed horse team. Retain brush/light reference. |
| wagon.webp | 345×195 | 23,038 | Independent animated wagon layer | Replace cutout | Alpha channel exists but visible blocky background remnants and low resolution; horse team cannot represent oxen or mules. Require clean RGBA edges, separate variants and anchors. |

### Approved-scope production brief (pending CEO visual sign-off)
**P-ART-02:** Five core scenes: Independence outfitter, Kansas/central plains travel panorama, Big Blue crossing, dusk campsite, Fort Kearny/Platte approach. Aim for a reusable morning/daylight base with light/weather overlays. Do not make future regions now. Fort Kearny in 1849 was an unfenced collection of modest sod/adobe buildings, not the later stockade; use NPS reference. Big Blue near Alcove Spring is a Kansas river/camp setting, not an alpine canyon. 
**P-ART-03:** Seven distinct named adult portraits and optional child if needed; preserve acceptable likenesses, match canon ages (Eli/profile variable, Rose 27, Jack 30, Hank 33, Clara 36, Anna 31, Thomas 34); reconcile generated age range rather than claim each preset matches all ages. No shared portraits between Clara/Anna and Rose or Thomas and Hank. New clean cutout wagon + oxen and mules. Limited accessories/condition layers, common anchor coordinates. 
**P-ART-04:** Refresh existing interface appearance only. Seven distinct readable icons: wagon, campfire, people, wheel, folded map, journal, provisions. CSS/SVG for tabs and meters; avoid baked UI. Weather/dust/light overlays, accessible active/disabled/warning states, reduced motion. Follow the scene-first travel redesign below; preserve other screens; verify on 780×360 and 1280×720 landscape. 
**P-AUDIO-01 style:** restrained original acoustic Western texture, fiddle/guitar/harmonica used sparingly; natural ambient sound, soft wagon creaks, wind, river and camp. No famous Western theme imitation. Audio remains its own order, unassigned.
Proposed art runtime budget: 6 MB or less for prototype art, optimize only after visual acceptance. Existing 1.06 MiB is a baseline, not a requirement to lower quality. All delivered art needs creator/source, original filename, permission/license or original-generation provenance, permitted commercial use and edits, attribution if required, date and stable ID. No copied Oregon Trail/Rockstar art or trademarked designs. Avoid unsupported cultural-specific artwork until review; see P-CONTENT-01.

### Historical references
- [NPS: Fort Kearny State Historical Park](https://home.nps.gov/places/000/fort-kearny-state-historical-park.htm) — 1849 post appearance.
- [NPS: Alcove Spring](https://www.nps.gov/places/000/alcove-spring.htm) — Big Blue crossing and campsite.
- [NPS: Fort Kearny State Recreation Area](https://www.nps.gov/places/fort-kearny-state-recreation-area.htm) — Platte corridor.
- [P-CONTENT-01 historical review ledger](P-CONTENT-01_Historical_Review.md) — context and remaining specialist review.
No claim of independent cultural/historical approval.

## Motion and cinematic direction — CEO refinement
Motion is a core art standard, not optional decoration. The presentation should feel like a modern Western adventure the player has stepped into, with frequent gentle environmental movement and occasional short illustrated cinematics. No 3D engine or long pre-rendered video library. Preserve the explicitly approved layout changes, offline operation, and compact package.

### Living scene layers
| Screen / moment | Mild animation to implement | Trigger / constraint |
|---|---|---|
| Title | Drifting smoke, flickering campfire, shifting lantern light, leaves moving, subtle foreground parallax | Slow ambient loops; no animated text or menu shifting |
| Travel | Grass and foliage sway, drifting clouds, slow terrain parallax, turning wheels, team gait, wagon suspension, dust, changing sunlight, flowing streams and distant wildlife | Tie wagon/terrain motion to travel; halt movement on pause while ambient life may continue |
| Camp | Firelight and embers, kettle steam, canvas movement, quiet animal idle, distant insects/stars | Low amplitude; no distracting constant camera motion |
| Encounters | Slow push-in or pan on important illustration, rain/water/wind as reusable overlays, character expressions or restrained blink/breathing where layered art supports it | Show the actual event and party state; no mandatory camera motion during choices |
| Wagon / party | Condition-dependent dirt, wear and equipment layers; subtle portrait idle where feasible; visible reaction to condition/skill changes | No facial warping, no fabricated character action; avoid looping every portrait at once |
| Map / journal | Route tracing on movement, soft arrival highlight, restrained page-transition and stamp feedback | Data remains live; no baked geography or forced animation before interaction |
| UI | 120–220 ms button press and state transitions, gentle selection glow, resource changes animated briefly, period-style brass/ink marks and readable meters | Never block input; no excessive shimmer, bounce, flashing, floating text or UI relocation |

### Short cinematic sequences
Create reusable, skippable layered illustrated sequences for departure from Independence, a major river crossing, severe weather, a meaningful camp/companion moment and arrival at Fort Kearny. Use approximately 3–8 seconds, with 2–3 compositions or subtle camera movement, optional original audio cues and concise captions where helpful. Cinematics play once per relevant milestone or on demand; no repeated interruption for routine events. A scene must reflect the actual outcome, team, location and available companions, and must not invent a historical event or player choice. Do not show a fixed family in a solo run. No autoplay during input, no mandatory dialogue waits; skip or reduced-motion mode gives equivalent information and state. These are proposed prototype scene targets, not a promise that all are already implemented.

### Technical handoff
- P-ART-02: deliver source scenes in separable foreground, middle and background layers plus selective weather/light and event props; use shared assets for cinematic compositions.
- P-ART-03: deliver consistent team, wheel, cover and animal idle/gait layers; optional restrained character-expression/idle demonstration, no piecewise face distortion.
- P-ART-04: deliver the motion system, cinematic triggers/storyboards, responsive period UI styling, interaction transitions and reduced-motion behavior. Integrate with existing events rather than create a separate engine.
- P-INTEG-01: wire actual state, pause/resume, cinematic skip, life-cycle suspension, reusable animation layers and offline asset references. Review frame pacing and remove only proven-unused assets.
- P-QA-01: actual phone review at normal and reduced motion; aim for smooth 30 fps or better on target Android hardware, no input delays or battery-heavy effects. Respect pause/background, system reduced-motion where available, and an in-game motion setting. Limit concurrent effects and particles; scale down quality before sacrificing responsiveness. Record performance and package size, not merely visual promises.
- No new cinematic production or runtime implementation in P-ART-01; separate work-order approval required. Preserve original files and verified rights. No build until CEO explicitly authorizes.

## CEO travel-screen redesign — scene-first, selective 3D and route-specific art
The CEO explicitly requested this travel-screen redesign. It supersedes the earlier travel HUD/portrait rail/seven-tab placement rule only for the named travel controls; other screens retain their approved organization. Final visual mockup acceptance remains required before production.
### Scene is the interface
- Image-first landscape fills the view. Wagon and visible road are interactive. Remove generic Road Ahead button and large persistent menu panels from travel.
- Ornate raised arrows lie on visible traversable paths: forward in front of wagon, turning arrows only where the actual route graph allows. Highlight the planned route. No decorative false branches, no new routes invented for this prototype.
- Bottom-left floating illustrated folded map opens live map. Bottom-right floating illustrated satchel or chest opens inventory. Centered between them is a clickable portrait strip (actual present party), with vertical health bars alongside faces. A labeled Party header above opens full group management. A separate vertical wagon condition gauge sits near the wagon. Color plus readable numbers/accessible labels; no duplicate faces for absent party.
- Tap wagon itself to show three labeled pictorial actions: Set Up Camp, Journal, Travel Plans. Compact fan or radial arrangement, close on outside tap/back. Retain wagon management via contextual details; do not accidentally trigger movement. Travel Plans allows selecting an actual reachable destination and highlights guiding arrows in the main scene. Keep speed/pause and all gameplay functions through compact contextual controls.
- Camp setup stops travel and creates a checkpoint without spending a day simply to open camp. Camp presents Save/Saved, manual save and save-and-exit; rest remains a separate time-consuming action. Preserve existing automatic recovery saves, slots and backup protections. Show successful save only after persistence succeeds.
- Support actual 1–8 active members, child and aggregate group management via Party, readable portrait sizes and accessible controls. Keep landscape and device performance.
### Selective 3D/2.5D
Use dimensional detail where it improves touch and atmosphere, not a full 3D world. Brass edges, carved wood and embossed leather, subtle bevels, directional lighting, occlusion and soft shadows, tactile button press depth, map folds, satchel/chest thickness, wagon wheels and optional small reusable low-poly or pre-rendered props. Favor pre-rendered transparent sprites, CSS transforms and lightweight parallax over real-time meshes; only use actual 3D where a demonstrated benefit justifies cost and phone performance. No expensive camera, physics or model pipeline. No plastic/glossy modern UI. Keep text live and readable; trim should support the scene, never obscure it.
### Route-specific landscape progression
Each stop has a distinct art identity and visible onward travel direction. Do not simply reuse one generic background. Approved current slice has nine route nodes; prepare nine scene compositions (shared painted layers permitted, not identical recolors). The route data and order stay unchanged. Existing 315 game-mile scale is not a historical survey. Show local terrain, rivers, trail orientation, correct onward exits and appropriate season/time/weather. Between nodes, use transitional landscape layers and progress-based blending/parallax so changes feel continuous rather than teleporting between unrelated pictures. At each stop, update visible scene and actual arrows together; arrows follow real traversable exits and planned route. No unsupported side paths, forced cinematics or fixed party depiction. If art is still missing, do not mark scene accepted.
| Stop | Distinct scene and visual path |
|---|---|
| Independence | 1849 outfitter and modest street, road west leading out of town |
| Blue River | Wooded creek/river ford, worn wagon approach and far-bank onward track |
| Gardner junction | Rolling prairie and visible trail divergence; only enabled arrows for implemented choices |
| Wakarusa River | Low wooded banks and rough wagon approach, period-correct crossing |
| Kansas River | Wide muddy river, low floodplain, historically plausible crossing setting |
| Big Blue / Alcove Spring | Spring-side camp, broad river crossing, visible path and low hills |
| Little Blue River | Grassy river valley, track along banks and open prairie |
| Platte River | Wide open river corridor, flat grassy horizon, established trail west |
| Fort Kearny | Modest 1849 sod/adobe post and arrival approach; no later stockade or Pony Express imagery |
Use title/camp/encounter cinematics from this shared scene library where appropriate. Separate path overlay/hotspot definitions from image files; use stable node IDs, normalized anchors, actual route adjacency and state-dependent arrow visibility; never bake UI text or arrows into landscape. Deliver scene-to-node manifest, travel direction preview for every scene, crop checks and reduced-motion transition. Art sources and rights per asset. Existing approved art reused only where appropriate. This supersedes earlier five-scene minimum for route art (camp and outfitter remain separate useful variants if needed).
### Work-order changes
P-ART-02: nine stop-specific scenes, shared transitional layers and direction-aware path framing; camp variant. P-ART-03: independent wagon/team and portrait layers, tactile illustrated map and inventory objects as coordinated with ART-04. P-ART-04: scene-first travel mockups, vertical meters, dimensional world-object controls, path arrows and wagon action fan, camp save visual states; preserve other screen arrangements. P-INTEG-01: connect node-based scene selection, movement/route plans and accessible hotspots, camp checkpoints and existing recovery saves to actual engine state. P-QA-01: all nine nodes, arrows/hotspots in every party mode, plan selection, pause/resume, camp no-day-cost save, backup recovery, readability, reduced motion, performance and package size. All are design requirements, not implemented features.

### Gate
Asset inventory and proposed art direction complete. CEO's Western/modern Oregon Trail brief incorporated. Await approval of this style/reference sheet before commissioning. No generated replacement art, assignments, runtime changes or build. After approval, mark P-ART-01 accepted and authorize P-ART-02/03/04 individually. 
