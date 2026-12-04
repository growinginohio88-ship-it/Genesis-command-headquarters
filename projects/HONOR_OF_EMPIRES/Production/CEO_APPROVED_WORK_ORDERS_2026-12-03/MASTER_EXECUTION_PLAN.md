# Master execution plan — Honor of Empires 1.1

**Baseline:** main `bf89e07e0c089b8591ff32c91bb3ca486fa25235` (2026-12-03 Phase 1 audit baseline)  
**Release posture:** HOLD — new approved scope is being converted into work orders.  
**Integration lead:** ChatGPT  
**Engineering lead:** Claude  
**Creative lead:** Muse  
**Research/support:** Gemini  
**Independent QA:** Grok

## 1. Operating model

The 26 CEO decisions are the source of truth for the new work. The consolidated December 3 systems registry supplies technical findings F-001 through F-032. The work orders below are residual fixes and newly approved scope only; they do not recreate ENG-001 through ENG-011.

Use one active writer per exact file path. Claude owns assigned implementation modules; ChatGPT owns central integration and reserved orchestration paths. Gemini provides research, data validation, and test design. Muse owns art direction and production. Grok reviews independently and read-only.

No direct commits to main. Every implementation batch uses a dedicated branch, a file manifest, automated tests, manual verification steps, known limitations, and a PR.

## 2. Current baseline and already-integrated work

- Current main: `bf89e07e0c089b8591ff32c91bb3ca486fa25235` (2026-12-03; includes PR #47).
- ENG-001 through ENG-011 are recorded integrated on main. Do not recreate them.
- ENG-012 remains the independent final QA gate and is still held from extended execution pending explicit CEO authorization.
- 807 territories; canonical geometry, IDs, borders, and adjacency remain frozen.
- Offline, single-player, Android-first 1.1 remains the release target.
- compareOrders remains unchanged.
- Android compile/target SDK 36 is already configured; do not create another API-level upgrade order.
- Existing saves and compatibility contracts must be preserved.

## 3. Current open PR reconciliation

| PR | Scope | Current state | Required next action |
|---|---|---|---|
| #20 | ART-WO-009/010: 334 technology icons + 30 flags + 30 emblems (394 runtime images) | Open draft; binary payload prepared/verified; branch based on older main | Stage the verified archive through the documented repository upload workflow; sync branch to current main; validate exact ID/path/SHA coverage and Android rendering. |
| #21 | ART-WO-012/014: 44 event stills + 48 RTK13 army sprites | Closed unmerged; superseded by merged #28/#29 | No action; use #28/#29 as the integrated source of truth. |
| #23 | ART-WO-018: six-parent city routing, 144 city WebPs, roads | Closed unmerged/stale; roads superseded by merged #29; 144 city WebPs verified in Library but not committed | Create a fresh city-only branch from current main, stage the 144 binaries, implement six-parent city routing, and run all 6 × 8 × 3 routing and Android visual checks. |
| #24 | 12 category/event illustration production handoff | Open; docs-only brief | HOLD under CEO Decision 22. The 44 event stills are now integrated by #28/#29; no 12-image production or integration is authorized until direct visual comparison and CEO follow-up. |
| #18 | Older ENG documentation reconciliation | Open, based on stale baseline; same reconciliation later merged through PR #22 | Treat as superseded; do not merge over main. |

PR #21 is superseded by #28/#29. PR #23 is closed and stale; its city payload and routing must be rebuilt as a fresh city-only integration on current main. Preserve the 48 RTK13 sprites, 44 event stills and road progression already integrated by #28/#29.

## 4. Execution sequence

### Phase 0 — Reconcile current deliveries (ChatGPT + Claude + Muse + Grok)

1. Upload the combined 538-file runtime archive to PR #48 and let its staging workflow validate/commit the technology, heraldry and city payload.
2. Treat PR #20 and #23 as stale; do not revive or merge them.
3. Treat PR #21 as superseded by merged #28/#29.
4. Keep PR #24 on hold under CEO Decision 22.
6. Update canonical asset manifests and current status after actual merge evidence only.

### Phase 1 — P0 correctness and integration integrity

- ENG-013: order payment, piracy zone matching, spy/intelligence fields, newspaper casualty fields, artillery role classification, and saltpetre pricing.
- ENG-026: asset manifest/build integrity and coordinated open-PR integration.
- Do not change compareOrders.

### Phase 2 — Core gameplay consistency

- ENG-014: technology era gates, wonder era+tech gates, faith/ideology technology-only availability.
- ENG-015: unified Legacy score, wonder score preservation, victory/retirement behavior and Galactic Operations UI; PR #34–#36 merged ENG-015A/B/C. Residual nuclear diplomacy and evidence-based score-threshold calibration remain.
- ENG-016: AI strategic parity, fog-of-war, balanced adaptive archetypes, government transformation, map exchange, nation-government mapping, Ancient culture assignment.
- ENG-017: six foundational people gameplay traits.
- ENG-021: Great Person titles by profession, era, government.
- ENG-022: continuous calendar.
- ENG-023: 12-turn diplomatic offers.
- ENG-024: contextual Android Back behavior.
- ENG-025: internal hidden milestone-save policy.

### Phase 3 — World and battle systems

- ENG-018: camera/render/hit-test east-west wrap and explicit strait crossing metadata.
- ENG-019: dedicated transport ships/fleets for all ordinary army sea crossings; straits are the only designated no-transport exception.
- ENG-020: campaign overview plus era-appropriate animated skirmish in 1.1.
- TACTICAL-WO-001: separate four-phase tactical-combat system plan and architecture contract. Preserve as the full planned system; it is not complete merely because ENG-020 ships.

### Phase 4 — Content and art production

- ART-WO-019: six-culture improvement art with era/terrain variants, natural ground contact, distinct mines/quarries.
- ART-WO-020: unique art for all 364 unit IDs.
- ART-WO-021: side-by-side comparison of complete diplomacy/government icon sets.
- ART-WO-022: 12 category illustrations remain held pending comparison with 44 event stills.
- ART-WO-023: reconcile 288 source/master improvement files against 64 active runtime sprites; no deletion until proven.
- ART-WO-024: establish the authoritative six-people visual style standard (new version based on approved evidence; do not reconstruct missing Art Bible v0.2).
- Continue existing ART-WO-001 through ART-WO-018 where they already have active scope; do not duplicate city, technology, heraldry, event, army, portrait, wonder, or naval packages.

### Phase 5 — Independent QA and release candidate

- Close P0 and P1 findings with reproducible tests.
- Validate all eight era starts, all AI density levels, and representative low/mid/high-end Android devices.
- Verify all 364 units resolve to unique approved art; all improvement assets follow the six-people cultural system.
- Verify transport capacity, loading/unloading, straits, blockades, AI amphibious planning, map seam selection, battle overview and skirmish.
- Verify score agreement across overview, Chronicle, victory, retirement, and wonder rewards.
- Run ENG-012 only after explicit CEO authorization; Grok remains read-only.
- Produce a release-candidate evidence report. Do not call the game release-ready while any P0 remains or any P1 is neither closed nor explicitly deferred.

## 5. Dependencies and integration cautions

- Transport fleets depend on a stable naval movement/sea-zone contract and the special strait registry. Map geometry stays frozen.
- East-west wrapping must preserve world coordinates, hit testing, selection, and all existing territory IDs.
- AI strategic parity depends on the same legality/availability rules used by player orders. AI cannot bypass era gates or fog-of-war.
- Six-people bonuses require a data-driven design and balance review before implementation; do not invent arbitrary numerical bonuses in code.
- Unique unit artwork requires a 364-row unit-ID-to-asset manifest before mass production. Audit existing images, but no final asset may be shared across two unit IDs.
- Improvement art needs a subject × people × era × terrain coverage matrix. Produce only meaningful variants; do not multiply every possible combination blindly.
- PR #21 is superseded; the next city-only PR must coordinate with the already-integrated map-sprite/road changes from #28/#29.
- PR #20 is an old-base draft and is superseded for Phase 1 staging by the combined one-upload archive/workflow in PR #48.
- The 12 proposed category images remain on hold until direct visual comparison.
- The 288/64 improvement count discrepancy must be resolved before archiving assets.
- The existing 8 regional improvement families are no longer the cultural identity system. Cultural identity is the six foundational peoples; terrain and era are overlays/variants.

## 6. Scope decisions not to reopen

- No changes to compareOrders.
- No map geometry, territory IDs, borders, or adjacency changes.
- No milestone-save UI.
- No extra AI personality selector.
- No independent placeable improvement objects in 1.1.
- No extra category-image production before comparison.
- No automatic consolidation of similar unit pairs.
- No generic reuse of unit art across the 364 unit definitions.
- No new 80–120 event target without measured campaign-frequency evidence.
- No server dependency for offline core gameplay.



## Execution status refresh — 2026-12-03

### Completed and merged
- ENG-013: PR #26, #27, #32 — P0 order transaction, Saltpetre, espionage/council, recon expiry, battle casualty reporting, artillery role, and uppercase piracy zone corrections. All reliability checks passed.
- ENG-014: PR #30, #31 — strict technology era availability, legacy queue cleanup, AI gating, technology grant guard, wonder era+tech gate, faith/ideology tech-only gating, and locked future-tech UI previews. All reliability checks passed.
- ART-WO-012/014: PR #28, #29 — 44 event stills, 48 RTK13 army sprites, event artwork viewer, and army renderer. All manifest/render tests passed.
- Road progression: PR #29 — dirt, stone, asphalt, railway surfaces integrated; map geometry unchanged.

### Current asset staging blockers
- PR #20 remains open but stale; its 394 binaries are included in the combined PR #48 runtime payload.
- PR #21 closed as superseded by #28/#29.
- PR #23 closed as stale/superseded: road code is in #29; 144 verified ART-WO-018 binaries and the new six-parent resolver are now staged through PR #48.
- PR #24 remains held for comparison of 12 category illustrations against the 44 event stills.
- Exact archive hashes, counts, paths, and staging instructions are in `ASSET_STAGING_HANDOFF.md`.

### Next execution priorities
1. Stage the 394 technology/heraldry runtime images and 144 city runtime images in dedicated current-main branches.
2. Integrate technology/flag/emblem resolver updates and six-people city routing only after the corresponding files are present.
3. Complete residual ENG-015 nuclear diplomacy and score-threshold evidence, then proceed with ENG-016 AI parity/fog-of-war/government evolution.
4. Keep ENG-012 on hold until explicit CEO authorization.


## Phase 1 reconciliation — 2026-12-03

The detailed evidence is recorded in [PHASE1_COMPLETION_AUDIT_2026-12-03.md](../PHASE1_COMPLETION_AUDIT_2026-12-03.md). Current Phase 1 status:

- **ENG-013: Complete.** PR #26, #27 and #32 are merged; order-cost, officer-influence, Saltpetre, espionage/intelligence, casualty-reporting, artillery-role and piracy-zone defects are fixed with focused regression coverage.
- **ENG-026: Partially complete.** PR #28/#29 integrated 44 event stills, 48 RTK13 army sprites and road progression. The 394 technology/heraldry binaries and 144 six-people city binaries are verified in Library archives but are not in current main. Six-people city routing and its 6 × 8 × 3 path tests are now implemented on PR #48 with a shared atlas fallback. A targeted dynamic runtime asset manifest test covers atlas/culture sprites, event stills, music, cinematics, fonts and RTK13 armies. PR #48 also now contains 334 active technology-ID mappings, 30 Ancient flag/emblem mappings, safe UI fallbacks, and resolver regressions. The single combined 538-file archive, safe staging script and upload-triggered workflow are prepared; the 394 tech/heraldry and 144 city binaries are not yet in main and require one upload to PR #48 before the staging workflow can run.
- **Current main:** `bf89e07e0c089b8591ff32c91bb3ca486fa25235`, after PR #47.
- **Comparator:** CEO Decision 1 retains the current `compareOrders` policy. No vote is pending and no redesign is authorized.
- **Historical starts:** the integrated acceptance test covers all 335 roster anchors and one representative playable start in each of the eight eras; every nation has not yet been individually exercised as the selected player start.
- **ENG-012:** extended long-campaign and physical-device QA remains held pending explicit CEO authorization.

Phase 1 is **not closed** until the 538-file payload is staged, PR #48 and the upload-triggered tests pass, and the post-staging Android visual check is complete.
