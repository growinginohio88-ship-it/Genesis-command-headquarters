# P-ART-01 — Cinematic Frontier
## Visual direction & asset audit | v1.0 | 2026-12-16
**CEO direction:** A modern Oregon Trail-style adventure, with the feeling of stepping into a Western. Appeal to teens and adults. Our own original visual identity. Existing approved navigation remains unchanged. Style proposal based on CEO direction; contact-sheet acceptance is required before asset commissioning.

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
| Interface | Premium frontier field journal: warm ivory paper, dark walnut, aged brass accents, clean sturdy controls, period-inspired serif headings, legible humanist/system sans body. Keep existing HUD, portraits, seven tabs and controls where they are. No fake wood everywhere, heavy embossing, gratuitous scrollwork or tiny script fonts. |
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
Use layered 2D, not a 3D world. Maintain existing landscape layout; art fills the travel view while the existing HUD/portrait rail/tabs remain readable. Source landscape 1280×720 minimum, 1920×1080 source preferred; event scene centered safe zone for the existing 42% artwork split, verify both portrait-ish and wide crops. Keep faces, wagon/team and key event objects inside safe 10–15% margins. No baked text, frames, UI, gradients that hide important details or logos. Portrait source 512×512, runtime 256 or 384 square as needed, validate 48px and 35px views. Separate borders in CSS. Wagon/team source at least 1024px wide with transparent edges and consistent ground/axle anchors; runtime scale after visual check. Keep separate oxen and mule variants, standard/reinforced covers and reusable condition overlays. Do not increase complexity beyond approved prototype.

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
**P-ART-04:** Refresh existing interface appearance only. Seven distinct readable icons: wagon, campfire, people, wheel, folded map, journal, provisions. CSS/SVG for tabs and meters; avoid baked UI. Weather/dust/light overlays, accessible active/disabled/warning states, reduced motion. Keep existing positions and controls; verify on 780×360 and 1280×720 landscape. 
**P-AUDIO-01 style:** restrained original acoustic Western texture, fiddle/guitar/harmonica used sparingly; natural ambient sound, soft wagon creaks, wind, river and camp. No famous Western theme imitation. Audio remains its own order, unassigned.
Proposed art runtime budget: 6 MB or less for prototype art, optimize only after visual acceptance. Existing 1.06 MiB is a baseline, not a requirement to lower quality. All delivered art needs creator/source, original filename, permission/license or original-generation provenance, permitted commercial use and edits, attribution if required, date and stable ID. No copied Oregon Trail/Rockstar art or trademarked designs. Avoid unsupported cultural-specific artwork until review; see P-CONTENT-01.

### Historical references
- [NPS: Fort Kearny State Historical Park](https://home.nps.gov/places/000/fort-kearny-state-historical-park.htm) — 1849 post appearance.
- [NPS: Alcove Spring](https://www.nps.gov/places/000/alcove-spring.htm) — Big Blue crossing and campsite.
- [NPS: Fort Kearny State Recreation Area](https://www.nps.gov/places/fort-kearny-state-recreation-area.htm) — Platte corridor.
- [P-CONTENT-01 historical review ledger](P-CONTENT-01_Historical_Review.md) — context and remaining specialist review.
No claim of independent cultural/historical approval.

### Gate
Asset inventory and proposed art direction complete. CEO's Western/modern Oregon Trail brief incorporated. Await approval of this style/reference sheet before commissioning. No generated replacement art, assignments, runtime changes or build. After approval, mark P-ART-01 accepted and authorize P-ART-02/03/04 individually. 
