# Phase 9 — CEO requirements and acceptance ledger
Status: implementation begun; not accepted, not packaged. Phase 9.5 precedes Beta 9 packaging.
Baseline: honor-of-empires/phase8. Keep main and existing beta build intact. Main's unrelated project additions must be retained when reconciling later.
Governance: no substantial relocation, navigation, or organization changes outside explicit CEO approval. Minor visual alignment/polish allowed. Propose other improvements separately; obtain approval before implementing. Preserve phases 1–8.

| ID | Approved direction / acceptance check | State |
|---|---|---|
| P9-01 | Title music starts as early as platform permits; graceful user-gesture fallback, respects music settings. | Open |
| P9-02 | New game options: National Traits then Starting Era and Difficulty discrete sliders; remaining standard options under Advanced Options (sliders where appropriate), Custom Options separate; preserve values and behavior. | Open |
| P9-03 | Replace poor nation flags with coherent, historically/era-appropriate or custom art; readable at phone sizes. | Open |
| P9-04 | Top HUD horizontally aligned, symmetrical; reorganize resources; preserve approved flag/name/date alignment; polished house/recenter emblem. | Open |
| P9-05 | Exactly four matching turn controls: pause, gold play, double-arrow fast, triple-arrow ultra-fast; no single-forward button; active indication, equal dimensions. | Source edited; runtime/visual verification open |
| P9-06 | One recognizable icon per resource everywhere; replace poor tab, action, military and navigation emblems consistently; diplomacy actions match main diplomacy icon family. | Open |
| P9-07 | Council, Great People, Faith pages: condense text and move instructional content to header question marks, preserve functionality. | Open |
| P9-08 | Army rows horizontally aligned, symmetrical; pencil beside name; no redundant commander button; portrait is commander selector. | Open |
| P9-09 | Governor indicator uses actual assigned portrait, not checkmark; no governor automation toggle at bottom; assigned governor automatically manages; portrait at top opens appointment/replacement/removal; manual actions retained. | Open |
| P9-10 | Great People: audit all roles, cultures, eras, face/name/gender matches, duplicates and variety; target at least 85% male as requested; nationality/culture evolves coherently, without equating appearance with nationality; preserve historical characters and save integrity. | Open |
| P9-11 | Diplomacy nation rows: flag immediately beside name on same horizontal row; aligned controls and consistent sizing. | Open |
| P9-12 | Main-page headers custom premium era-specific art across all eight eras; compact, consistent and symmetrical. | Open |
| P9-13 | Individual nation diplomacy page simplified and polished; retain actual diplomacy features; hide unimplemented/locked/era-inappropriate actions (research tree may show future research); meaningful unavailable actions explain requirements. | Open |
| P9-14 | House icon opens City Information directly, no management popup; exactly Build, Garrison, Expand tabs; territory info top; default Build; construction/buildings middle, wonders bottom. | Open |
| P9-15 | Garrison: defenses and garrison management, upgrade/recruit/reinforce where valid; concise and professionally aligned. | Open |
| P9-16 | Expand: town development, condensed dropdown choices, available slots, cost/requirements; no large selection panels. | Open |
| P9-17 | Army logistics: single Armory button; centralize equipment, individual troop/full-army upgrades and reinforcement, army rows expand; preserve costs and rules; no duplicate upgrade paths. | Open |
| P9-18 | All map sprites stop shrinking at tilt onset and grow with terrain thereafter; strategic city dots sooner, compact army symbols at same threshold, far political view only; preserve city ownership colors and map geography. | Open |
| P9-19 | Ground cities/sprites naturally with correct anchors/shadows; tap city highlights it, magnifier above opens Build/Expand city page; selection dismisses on outside tap. | Open |
| P9-20 | Comprehensive art audit: all portraits, units, settlements, improvements, flags, emblems, headers, event art and other assets; classify keep/polish/replace/expand, inspect actual rendered assets, not just file presence; resolve inconsistent style and insufficient variety. | Open |
| P9-21 | Refine all VFX/GFX/SFX; add suitable living-map detail (animated ownership flags at close zoom are an example); era-appropriate effects, audio variety and balance; respect reduced motion, visibility, device performance, offline play. | Open |
| P9-22 | Global visual standard: symmetry, coherent artwork, premium mobile readability, fewer clicks and less clutter; no major unapproved layout changes. | Open |
| P9-23 | End-to-end review: requirement-by-requirement proof, compare approved previous phases, inspect eight-era screenshots, mobile landscape/portrait, save/load and gameplay regression; record failed/blocked checks honestly. | Open |
| P9-24 | Do not package APK yet. Continue into Phase 9.5 after Phase 9 implementation and review. No build supersession or release until authorized. | Observed so far |

## Evidence rules
Mark a row implemented only after identifying exact commits/files. Mark verified only with appropriate test or visual evidence. A static source check is not visual acceptance. Device/audio verification may remain separately blocked. No automatic declaration of AAA quality; inspect and replace failed assets. Report gaps and proposed major changes to CEO. 
