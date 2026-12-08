# Honor of Empires — CEO beta master requirements
Reconstructed from December 5–8, 2026 CEO feedback, earlier implementation confirmations, historical Beta 01 commits, Phase 6 PRs #132/#134, and recovery PR #136. The original conversation retrieval is incomplete; this is the most detailed recovered register, not proof of exhaustive recovery. Later explicit requirements override earlier ones. Preserve the original design, no feature expansion.

## Baselines and acceptance rules
- Master review records: 5750b18, 661e6f8, 56b7cda; original completed Beta 01: f4c4813f5a5fae2fe3013f50b48cc0aa46edc75d (preserved branch beta-01-restored).
- Original Phase 6 integration: fd6d48d76e8a11515197cd6676b9324a53716650; preserve both original Phase 6 branches. Current comparison candidate: fd58d5afeb8710ce2e19c18912a2cf2f4e4f4bb4.
- Preserve Claude HOE-MAP-BETA-01; never reset main or replace map data with older geometry.
- Each numbered requirement requires separate source evidence, runtime interaction evidence where applicable, and phone acceptance for visual/layout/device behavior. A smoke test is NOT exhaustive acceptance. All items remain open for requirement-specific acceptance unless evidence is recorded.
- Phase boundaries approximate where original messages are missing; grouping below is functional and chronological, not a claim of exact historical phase labels.

## Master review and packaging
M01 Preserve approved title/new-game identity, icon, art, VFX/SFX, cinematic integration and 25-track war/peace music profile.
M02 Keep entire game offline-capable; target installable APK <100 MB, not merely ZIP size; record actual bytes, version and exact source SHA.
M03 Keep original simple, professional, map-first phone UX; expose meaningful options without clutter. Help via small ? buttons/popups; avoid redundant explanatory text.
M04 Preserve tactical phases, era gates, economy counters and rewards, AI, religion, historical starts and master-review refinements. No new systems during recovery.
M05 Validate fresh install and upgrade, launch, saves and actual game interaction on Android; no release claims solely from CI.

## Beta 01–02: opening, map, management and people
B01 Hide Android system bars in immersive play; orientation options permit portrait/landscape and landscape default/lock; accessible Home/Back within app.
B02 Center and size dialogs/opening screens for phone orientation; compact controls, readable scrolling, no clipping; preserve original visual design.
B03 Start ancient nations with one territory by default; override only through selected setup options.
B04 Select era/options/nation then show culturally eligible homelands; player chooses before AI assignments; include Arctic.
B05 Preserve historical territory starts for dated eras; support sparse/half/full AI and single/multiple territory options.
B06 Army Details opens correct army; View locates it and zooms slightly on map.
B07 Show illustrated army composition, officers, strength, morale, supplies and equipment; clear names, never internal unit IDs.
B08 Manage/reinforce existing armies: recruitment, transfer, merge/split, disband, commanders, equipment; preserve quantities and unit types.
B09 Notification HQ replaces isolated order notification; five entries Realm/Military/Cities/Tech/Diplomacy with individual status indicators and navigation.
B10 Notify available laws/decisions, upgrades, low morale, nearby enemies, research and diplomatic envoys; no false warnings for unavailable actions.
B11 Compact recruitment cards and images, readable top bar and resource values, permanent five bottom navigation categories; menu remains visible.
B12 New-game Great People: 8–10 initially unassigned, 20 candidate pool, culturally appropriate names and portraits; player appoints deliberately, no unsolicited replacement-general popup.
B13 Military detail organization: roster, orders, combined organization/gear; automation beside commander, not hidden or global-only.
B14 Unified national borders; no bleed/doubling; smaller special landmarks/forest sprites; city dots when zoomed out; roadless village founding.
B15 Preserve approved illustrated army/city art and clear ownership markers.

## Beta 03–04: controls, city hierarchy and zoom
B16 Disband and removal confirmation; small far-right disband action; appointments/removals immediate and return people to available pool.
B17 Pencil-only rename beside army/city/nation names; preserve clickable commander portrait/box.
B18 Separate compact hamburger and newspaper shortcuts, not oversized bars.
B19 Menu: gold Victory Paths first; Save/Load, Tutorial, How to Play, Options; World History and World History Timelapse separate per later Phase 6; Credits, Exit/Main Menu with confirmation. Era Map accessible (earlier menu request, later Realm tab retained). Clarify exact menu placement via recovered chronology; no extra features.
B20 Ten manual save slots collapsible; protected autosaves separate; load/overwrite confirmation; preserve save policies.
B21 Realm uses manilla-folder tabs; rename Resources to Ledger; no redundant top/bottom actions.
B22 Diplomacy shows known nations only and meaningful details; tabs rather than top action buttons.
B23 Cities list expands to Buildings, Expansion, Decisions; city name pencil in header; wonders accessible in territory building page.
B24 Army/Fleet/Air separate; Fleet and Air hidden until enabling technology; no premature fleet/air logistics.
B25 Tiny ? help popups replace redundant explanations; options concise and functional.
B26 Tech era sections; gold era breakthrough nodes; earlier 3–5-turn targets superseded by RP targets in B45.
B27 Victory Paths in menu, achievement-based, no arbitrary turn requirements; later-era victory pacing must not terminate campaigns prematurely.
B28 Zoom near: city miniature sprites, towns distinguishable; mid: city dots white player/blue allies/red enemies; far: only political map, no town/army emblems or landmarks blocking view.
B29 Later eras use correct historical borders, readable flags/emblems and era-appropriate options; no future information.
B30 Rename Ages to Era Map. HQ status semantics superseded by B37.

## Beta 05: recruitment and governance
B31 No individual-unit dropdown in recruitment; per-unit cards with slider for quantities, display actual soldiers/ships/air quantities and total price/manpower.
B32 Separate compact support roster/section; realistic manpower by era and formation; simple upgrade/equip/recruit controls.
B33 Standard unit branches evolve through tech; obsolete predecessors unavailable for new recruitment, existing troops retained and eligible to retrain; specialty exceptions; upgrades must not weaken units.
B34 Army and fleet logistics separate, fleet upgrade actions cannot affect land armies; air options only after aviation.
B35 Laws and decrees combined in one page; show only discovered/era-valid choices; no Browse Great People there.
B36 Government and council assignable on first turn; government own page via button next to government type; stability own page via stability value; every top resource opens ledger detail with income/outgoings.

## Beta 06: final non-map feedback
B37 Replace Ready box with bell under map controls: red emergency, orange attention, green ready; same five-category dropdown and routing.
B38 Top bar resource emblems clearer, controls symmetrical; x2 auto-turn speed; preserve user control.
B39 Realm overview: smaller rename pencil next to name, Adopt beside government; remove bottom buttons and World History tab; history and timelapse remain distinct menu entries.
B40 Recruitment quantities destination city garrison or chosen army; queued training joins eligible selected army, otherwise garrison; costs and manpower update live; no zero quantity or invalid city.
B41 Orders identify actual army name, not generic formation; army list symmetrical compact rows with soldiers, morale, location; no No General label; commander clickable, automation adjacent.
B42 Goals renamed Missions, accessible from overview; remove Projects button and redundant top buttons; wonders accessible from territory building page.
B43 State tabs ordered Council, Great People, Faith, Laws & Decrees (last). Court renamed Council.
B44 Diplomacy uses folder tabs; era/nation selection roster flags recognizable, dossier text wraps and proportions fit mobile screens.
B45 Research page Civilization VII-inspired connected prerequisites tree for eight eras; swipe, pinch/button zoom, center active research and tap tech details. Preserve priorities, automatic research, breakthroughs and diffusion.
B46 RP economy: population/literacy, buildings, technology, laws/government, personnel, investment and trade/diffusion contribute as appropriate. Developed first-row technologies ~2–3 turns, neglected ~5, advanced ~8–10; measure all eras, preserve historical year pacing, do not merely change display labels.
B47 Retain original policies, era gating, unit paths, AI decisions, all mechanics while reducing visual clutter.

## Claude map work (separate integration)
C01 Retain 807 territory IDs, 263 sea zones, repaired shared-edge borders, corrected geography/country labels and capitals.
C02 Preserve repaired straits, Suez, pathfinding, sea routes, ownership-change refresh, topology; validate fresh starts and saves.
C03 Phone map: pan/zoom, selections, markers, readable borders and performance; test near/mid/far, different owners and historical starts.
C04 Do not overwrite Claude geometry or approved art to restore interface.

## Known gaps found during this recovery
- Previous acceptance browser script verifies presence of selected controls, not every requirement above or every visual interaction. All 8 workflows passed on fd58d5a but that did not establish CEO acceptance.
- Original PR #132 explicitly left research calibration, army visuals and other acceptance unfinished; #134 retained runtime balance and Android testing as outstanding.
- Current UI inspection finds sliders, state tabs, menu routes, army rows, commander control and tech pinch gestures present. Their presence is not proof of correctness.
- Manual save menu rendered all ten slots expanded; restore collapsible controls.
- Recruit branch strip rendered naval/air choices even when locked; hide until enabling technology or eligible units.
- Era Map is already a Realm tab. Earlier menu placement differs across recovered instructions; preserve both history entries, do not silently delete one.
- Verify actual art, exact UI geometry, RP contributions and timing, all eight-era starts, garrison/army delivery, notification priorities and map appearance. No claim of complete acceptance until individually demonstrated.
