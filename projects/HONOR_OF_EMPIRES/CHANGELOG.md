# Honor of Empires — Changelog

All meaningful project-control and source changes are recorded here. Newest entries first.

## 2026-12-24 — Interface revamp, phase 2 (branch `hoe/alpha-1.1-ui-revamp`, not released)

- Bigger map: slim top bar and low bottom tabs.
- Orders take effect at once, with scenes on the map and a short slip of what changed (green for gains, red for losses).
- Attack plans drawn as arrows, with flanks.
- Command post for each age; armies as cards; new rank badges; one health bar with head count and rank.
- Government hall: leaders chosen at coronations, elections, councils and coups; elections can be lost; risings with sides to choose.
- British Isles: four guided stories with branches, gentler rules while learning, and a finale through the eight ages.
- Engraved emblems per age in place of emoji and the old crossed swords.

## 2026-12-01 — ENG-011 central integration hardening
- Added CampaignState validation to immediate core commits so invalid mutations cannot replace the last committed snapshot.
- Corrected the core architecture header and clarified that the existing production order comparator remains unchanged pending CEO-SEQ-001.
- Added focused core integration regression coverage for immediate commit invariants, in-flight turn behavior, save-queue continuity, and rejection of non-player orders at the player queue boundary.
- Verified reliability CI and an API 36 Gradle/AAB + debug APK build with Android emulator launch and IndexedDB persistence on candidate source commit 4727ebc2. The PR publishing job was skipped; build and emulator artifacts remain attached to the Actions run.
- Completed a file-ownership audit. ENG-011 retained changes only in its reserved core/order and project-control paths; cross-work-order findings in Session and GameUI are handed back to ENG-010 rather than silently changing its file lock.
- The 807-territory map and map_data.js remain unchanged; compareOrders implementation and main remain untouched. PR #9 remains draft and unmerged.

## 2026-11-30 — 1.1 source intake review

## 2026-11-30 — 1.1 source intake review
- Recorded the SHA-256 and inventory of `HonorOfEmpires-1.1-source.zip`.
- Compared it with the earlier 1.1 test-source archive; no JavaScript source files differed.
- Verified 807 unique map territories, adjacency consistency and JavaScript syntax across 84 files.
- Documented native build workflow path assumptions and missing package-script helper files.
- Full source import and Android build remain pending; no game code or map data was modified.

## 2026-11-30 — Project control setup
- Established a dedicated project-control structure on branch `ops/honor-of-empires-project-control`.
- Added durable project status, delivery, archive, approved, source and work-in-progress guidance.
- Added one-file lock and exact file-manifest rules.
- Recorded current CEO guardrails: 807-territory map freeze, deterministic order decision pending, and Play upload-key isolation.
- No game source files were modified.


## 2026-12-01 — ENG-003 historical starts and ENG-010 recovery hardening

- Added selected-nation/start-era validation in both world generation and campaign initialization; unknown or cross-era roster selections are rejected.
- Added eight-era historical-start acceptance coverage for roster identity, capitals, starting units, resources, research, and era-system unlocks while preserving the Ancient founding-culture model and frozen 807-territory map.
- Recovery saves now remain eligible while the UI is busy resolving a turn because GameCore retains the previous committed snapshot and player queue until atomic commit; duplicate lifecycle writes are coalesced.
- Inaccessible or trimmed battle reports are removed from the pending notification queue instead of being retried indefinitely.
- Save restoration now accepts only Session's canonical `p-<turn>-<sequence>` queued-order IDs.
- Ordinary peace and diplomacy news now defaults to public; explicit private flags and covert/secret/cyber/espionage classifications remain private.
- Reliability workflow now includes ENG-003 historical starts and ENG-011 core integration tests. The latest run's newspaper regression is corrected in the candidate; follow-up workflow evidence is pending.
- Candidate branch synchronized with the latest `main`; no production main changes, map edits, or comparator policy changes were made.


## 2026-12-02 — Engineering execution reconciliation

- Confirmed ENG-001 through ENG-011 implementation is merged to main (PR #9 and PR #12–17).
- Confirmed ENG-012 full multi-seed/long-campaign/physical-device QA is intentionally held until the CEO's final validation approval.
- Recorded ART-WO-009/010 PR #20 and ART-WO-012/014 PR #21 as separate open art integration work; neither is described as merged.
- No game source, balance, canonical map, save format, or order-sequencing behavior changed in this documentation update.


## 2026-12-03 — CEO-approved 1.1 work-order package

- Recorded all 26 CEO decisions and converted them into engineering work orders ENG-013–ENG-028, art work orders ART-WO-019–024, a separate four-phase tactical-combat epic, four role-specific agent handoffs, and release gates.
- Opened PR #25 from `planning/ceo-approved-work-orders-2026-12-03`; documentation only. No game code, binary art, map geometry, or save data changed.
- Recorded CEO decision 22 as an explicit hold on PR #24's 12 illustrations pending comparison against the 44 event stills in PR #21.
- Preserved ENG-012 authorization hold, frozen 807-territory map, deterministic compareOrders, and offline single-player release constraints.


## 2026-12-03 — Execution update

- Merged ENG-013 P0 fixes in PRs #26, #27, and #32; reliability checks passed.
- Merged ENG-014 strict research/wonder era gating in PR #30 and future-tech locked-preview UI in PR #31; reliability checks passed.
- Merged ART-WO-012/014 event and RTK13 army assets in PR #28 and renderer integration in PR #29; road progression also integrated in PR #29.
- Independently verified the 394 ART-WO-009/010 and 144 ART-WO-018 runtime assets from their delivery archives. Binary staging remains pending; see `ASSET_STAGING_HANDOFF.md`.
- Closed stale PRs #21 and #23 as superseded. PR #20 remains open for tech/heraldry binary staging. PR #24 remains on hold.


## 2026-12-04 — Art, AI parity and culture/map integration

- **PR #54 — art integration:** merged the approved runtime art batch, including 276 improvements, 305 new unit/ship cards, 334 technology icons, 30 flags, 30 shield emblems, 144 city images, 29 UI glyphs, WO-002/004/005/006 routes, dedicated building illustrations, IMP-08 archival cleanup and ENG-027 identity protection. Focused art staging, offline web-build/package QA and full reliability CI passed on the final integration candidate.
- **PR #56 — Battle Theater:** merged the battle-presentation upgrade; gameplay/device and broader animation acceptance remain open.
- **PR #57 — ENG-016 first slice:** merged all 335 roster government mappings and shared AI/player covert-operation and diplomatic-gift order parity. Full AI work order remains open.
- **PR #59 — ENG-017/018/021/023/024:** merged six-people gameplay layers, east-west map wrap, Great Person titles, twelve-turn diplomacy offers and Android Back behavior. Map geometry and territory IDs remain unchanged.
- Phase reconciliation updated. ENG-012 extended campaign/physical-device QA and ART-WO-022 production remain on CEO hold.
