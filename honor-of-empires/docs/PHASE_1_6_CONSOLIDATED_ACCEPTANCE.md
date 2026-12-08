# Honor of Empires — Phase 1–6 consolidated acceptance
Base: d12bdf8414a18ac5c94b3b34b64d0d3f4719f04a (includes Claude HOE-MAP-BETA-01).
This is a reconstructed checklist from the CEO's beta feedback; phase boundaries are approximate where the complete original list was unavailable. "Present" means source inspection, not device acceptance. The browser gate must pass before declaring ready.

| Phase | Requirements and evidence to verify |
|---|---|
| 1 | Landscape lock and orientation settings; visible Home/Back; centered responsive opening screens; smaller buttons; existing army composition/reinforcements; functioning View map; Notification HQ. Check actual phone viewport and navigation. |
| 2 | Compact recruitment cards with human-readable unit names; no replacement-general prompt; 8–10 initially unassigned Great People, 20 candidates; culturally appropriate names/portraits; three land army detail tabs; Automate next to commander; readable resource bar; visible Menu; city circles; village founding without roads; reduced landmark size. |
| 3 | Confirm disband/removal; immediate appointments and reserve return; pencil names; separate hamburger/news; world history timelapse; Realm Ledger; known nations only in Diplomacy; folder tabs; city list with Buildings/Expansion/Decisions, wonders in city. |
| 4 | City miniatures near, white/blue/red dots at mid zoom, political map at far zoom; Army/Fleet/Air technology gating; compact ? help and pencil actions; era research sections; victory paths in menu; Save/Load, Tutorial, How to Play, Options, history/timelapse, Credits, Exit; notification urgency; historical starts; immediate administrative actions. |
| 5 | Quantity-based recruitment per type, no unit selection dropdown, separate compact support section; existing-army/garrison selection; obsolete predecessors no longer recruitable, upgrade existing units; fleet logistics separate; clickable commander portrait; combined unlocked laws/decrees; turn-one government/council; dedicated government/stability/resource details; no Browse Great People in laws. |
| 6 | Bell under map controls: red emergency, orange attention, green ready; x2 autoplay; Realm State sub-tabs Council, Great People, Faith, Laws & Decrees; no obsolete top Projects controls; diplomacy tabs; connected zoomable tech tree with eight eras; Research Points reward development, target 2–3 turns for developed first row, 5 for neglected, 8–10 for advanced; roster flags and dossier sizing; achievement-based victory. |
| Map | Preserve Claude's 807 territory IDs, 263 sea zones, topology, ownership-derived borders, paths, repaired straits and capitals. Landmark sizing is presentation-only. |
| Packaging | Approved icon, compact 25-track media profile, cinematics, source revision displayed, APK-only artifact; target under 100 MB. Verify packaged bytes, on-device install/upgrade and actual gameplay. |

## Release gates
- Existing simulation and map test suite, plus new UI browser checks against the prepared Android web assets.
- Test fresh Ancient and dated later-era start; check real controls, not only source text.
- Verify the generated APK contents match the staged assets; verify title-screen revision on the phone.
- Manual: portrait/landscape switching, map visuals at each zoom, all city/military/resource routes, every menu item, save/restore, campaign pacing, stability/rebellion frequency, art quality and performance.
- Do not reset main or revert Claude's topology. No claims of full acceptance until these gates have actually passed.
