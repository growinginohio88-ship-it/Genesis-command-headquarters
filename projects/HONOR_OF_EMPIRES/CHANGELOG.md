# Honor of Empires — Changelog

All meaningful project-control and source changes are recorded here. Newest entries first.

## 2026-12-01 — ENG-004 through ENG-009 domain hardening integrated

- **ENG-004 / PR #12:** AI threat estimates now respect observer-visible intelligence rather than omniscient enemy army strength; existing AI archetype strategic modifiers are active and fixed-seed AI acceptance covers all eight eras and multi-nation turns.
- **ENG-005 / PR #13:** hardened casualty and reinforcement edge cases, neutral-territory land supply, enemy supply denial and coastal supply from actual adjacent friendly fleets.
- **ENG-006 / PR #14:** validated covert-operation actors/targets, implemented Sponsor Privateers, required active wars for peace conferences, deduplicated annex demands, corrected piracy fleet counting and protected hidden-army intelligence.
- **ENG-007 / PR #15:** enforced technology era gates and future-era queue retention; validated government, religious and council actions; protected council seat unlocks and Great Person IDs.
- **ENG-008 / PR #16:** validated pending event choices, living WMD/kinetic targets and galactic operations; hardened wonder construction; verified counter-tech doomsday behavior and all five victory paths.
- **ENG-009 / PR #17:** stopped unconditional idle map animation frames, added viewport spatial-grid rendering with canonical draw order, made sprite listeners disposable and corrected zero-strength fleet/counter classification.
- Final successful reliability runs passed for PRs #12–17. ENG-008's run passed all 17 verification steps; ENG-009's run passed all 18.
- The 807-territory map, map_data.js, sea zones and production comparator were not changed.

## 2026-12-01 — Foundation, save system and central integration merged

- **ENG-001 / ENG-002 / ENG-003 / ENG-010 / ENG-011 — PR #9:** merged the reproducible build/test foundation, IndexedDB save repository, historical-start validation, save/continue/recovery UI and central GameCore hardening.
- Save architecture now provides three rotating autosaves, ten manual slots, protected era milestones, staged verified writes, recovery, legacy migration, import/export and quota-safe preservation.
- Eight-era historical acceptance covers the combined 335-nation roster, selected-era identity, historical anchors, capitals, starting forces, resources, research and era systems.
- Lifecycle recovery preserves the last committed state and valid player queue while a turn is resolving; duplicate background writes are coalesced; inaccessible battle notifications are pruned; restored order IDs are canonical.
- GameCore immediate commits validate CampaignState before replacing the committed snapshot. Player queue ownership is enforced. Existing compareOrders and submitted-sequence behavior remain unchanged pending CEO-SEQ-001.
- PR #9 reliability workflow passed on `ea2d2bafc6f059b32a5deeb0a937531cf601cfce`.
- PR #11 was closed unmerged because its ENG-003 implementation and tests were already integrated through PR #9; do not reopen it.

## 2026-12-01 — ENG-012 independent QA handoff prepared

- Prepared `Production/ENG-012_READ_ONLY_QA_HANDOFF.md` for Grok with the integrated PR baseline, all-era setup matrix, 450-turn multi-seed campaign, save/lifecycle checks, Android/map performance requirements and severity-ranked reporting format.
- ENG-012 has not yet been executed. Physical-device measurements and long-campaign evidence remain release gates.
- A fresh API 36 Android build/emulator validation was triggered against the integrated source in Actions run `46708118179`; record its final outcome and artifacts separately.

## 2026-12-01 — ENG-011 central integration hardening

- Added CampaignState validation to immediate core commits so invalid mutations cannot replace the last committed snapshot.
- Corrected the core architecture header and documented the existing comparator as legacy behavior pending CEO-SEQ-001.
- Added core integration regression coverage for immediate commit invariants, in-flight turn behavior, save-queue continuity and player queue ownership.
- Completed the file-ownership audit and returned Session/GameUI follow-up changes to ENG-010 ownership before merging the consolidated PR #9.
- No map or comparator policy changes.

## 2026-11-30 — 1.1 source intake review

- Recorded the SHA-256 and inventory of `HonorOfEmpires-1.1-source.zip`.
- Compared it with the earlier 1.1 test-source archive; no JavaScript source files differed.
- Verified 807 unique map territories, adjacency consistency and JavaScript syntax across the imported source.
- Documented native build workflow path assumptions and missing package-script helper files.

## 2026-11-30 — Project control setup

- Established a dedicated project-control structure on branch `ops/honor-of-empires-project-control`.
- Added durable project status, delivery, archive, approved, source and work-in-progress guidance.
- Added one-file lock and exact file-manifest rules.
- Recorded CEO guardrails: frozen 807-territory map, sequencing decision pending and Play upload-key isolation.
- No game source files were modified.
