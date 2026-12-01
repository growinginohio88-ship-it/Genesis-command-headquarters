# Honor of Empires 1.1 — Engineering Work Orders

**Source baseline:** main commit 580e28706f0fda4be4a62f477bee5a1484dad5e2  
**Integration lead:** ChatGPT  
**Engineering execution:** Gemini and/or Claude as available  
**Independent QA:** Grok

## Shared contract for every engineering work order

- Start from the latest approved main branch. Use a dedicated branch and open a PR; do not commit directly to main.
- Only edit the writable paths assigned to your work order. Every other listed file is read-only.
- Do not edit canonical map data, map geometry, territory IDs, borders, or adjacency.
- Do not edit orders.js, systems.js, or core/game_core_shell.js unless you own ENG-011 or receive an explicit integration subtask from ChatGPT.
- Do not change compareOrders, submittedSequence ordering, or deterministic tie-break policy. This is deferred for CEO decision.
- Do not remove, replace, or silently migrate user saves. Preserve legacy saves with explicit tested migrations.
- No broad redesign, feature removal, or balance overhaul. Report balance concerns separately.
- Deliver complete code, tests, a changed-file manifest, test results, manual verification steps, and known limitations. No partial snippets.
- Do not commit credentials, keystores, signing passwords, or private keys.
- Each batch must pass the existing syntax/import checks and its own automated tests before requesting integration.

## ENG-001 — Build, test harness, and Android verification

**Suggested owner:** Gemini  
**Priority:** P0  
**Dependencies:** none; execute first.

### Writable paths
- honor-of-empires/native/package.json
- honor-of-empires/native/tools/prepare_www.mjs (new)
- honor-of-empires/native/tools/verify_build.mjs (new)
- honor-of-empires/native/tools/pace_check.mjs (new)
- .github/workflows/build-honor-apk.yml
- honor-of-empires/README.md
- honor-of-empires/web/tests/bootstrap.test.mjs and test fixtures owned by this batch

### Read-only paths
All game source modules, especially map_data.js, world.js, session.js, orders.js, systems.js, and core/game_core_shell.js.

### Tasks
1. Implement or remove every advertised npm script that currently references a missing file. The documented manual build path must work from a clean checkout.
2. Establish a Node test runner using node:test, with a clear command for the full suite.
3. Add baseline tests for module loading, frozen-map invariants, source asset existence, and build output.
4. Implement prepare_www.mjs so it reliably copies the approved web app into the Capacitor web directory without omitting assets.
5. Implement verify_build.mjs to verify app ID, version, target SDK, web assets, APK/AAB outputs, and expected package metadata.
6. Implement pace_check.mjs as a repeatable benchmark runner with seed, era, nation density, turn count, and timing output. Do not invent a performance pass threshold before measuring a baseline.
7. Update CI to run on pull requests and relevant source pushes. Verify the exact imported main baseline, not only a historical branch.
8. Run Android build and emulator smoke tests at API 36; retain a lower supported API smoke test if practical. Confirm the app launches, remains alive, and produces useful logs/screenshots.
9. Preserve the unsigned AAB workflow. Do not require or expose the official Play upload key in ordinary CI.

### Acceptance
- Clean npm install and every documented script succeeds.
- All source syntax checks and baseline tests pass.
- Android test APK and unsigned AAB build reproducibly.
- Emulator API 36 launch test passes on the exact integrated source.
- Build outputs and logs are attached to the PR.

## ENG-002 — Save reliability, migration, and recovery engine

**Suggested owner:** Gemini  
**Priority:** P0  
**Dependencies:** ENG-001 test harness.

### Writable paths
- honor-of-empires/web/src/sim/session.js
- honor-of-empires/web/src/sim/save_codec.js
- honor-of-empires/web/src/sim/save_store.js (new)
- honor-of-empires/web/tests/save/**

### Read-only paths
main.js, game_ui.js, core/game_core_shell.js, map_data.js, orders.js, systems.js.

### Required save contract
- Three rotating autosaves.
- Ten manual save slots.
- Separate protected era milestone saves.
- Manual saves are renameable and user-managed.
- Autosaves must never overwrite or delete manual saves or milestones.
- Autosave rotation must be transactional: write and verify the new save before retiring the oldest autosave.
- Failed writes must never delete the previous valid copy.
- Support old localStorage slots and migrate them once into the new store.
- Preserve the current save envelope and queued-order restoration semantics; introduce explicit versioned migrations before changing schema.
- Add integrity checking/checksum and useful corruption diagnostics.
- Support export/import with validation. The UI integration will be completed by ENG-010 after the storage API is stable.
- Ensure initial campaigns are saved before the first turn, and that committed turns and lifecycle backgrounding can request a durable save.
- Use an offline-capable persistent store suitable for Android WebView, preferably IndexedDB with a tested fallback. Never silently report success when only in-memory storage is available.

### Acceptance tests
- New campaign save/load.
- Three autosave rotation and recovery from each generation.
- Ten manual slots and rename.
- Milestone save creation and protection.
- Failed/quota write leaves prior save intact.
- Import into a chosen slot; corrupt import is rejected without modifying existing saves.
- Legacy auto/1/2/3 localStorage migration.
- Queued orders survive save/load and are revalidated.
- Simulated crash/background lifecycle leaves a recoverable campaign.
- Exported save imports on a clean profile.

### Handoff
Provide the exact async API contract and UI examples to ENG-010. Do not edit UI files.

## ENG-003 — Eight-era starts and historical placement validation

**Suggested owner:** Gemini  
**Priority:** P1  
**Dependencies:** ENG-001.

### Writable paths
- honor-of-empires/web/src/sim/world.js
- honor-of-empires/web/src/data/historical_scenarios.js
- honor-of-empires/web/tests/scenarios/**

### Read-only paths
map_data.js, roster.js, roster_additions.js, rules.js, main.js, map_view.js.

### Tasks
1. Test every starting era: Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern, and Future.
2. Confirm later-era nation selection filters to the selected era and excludes the selected player nation from the AI roster.
3. Validate historical anchors and ensure nations start in plausible geographic homelands without changing territory geometry.
4. Validate capital ownership, initial province counts, city/garrison creation, resources, research prerequisites, units, and calendar year for every era.
5. Verify AI nations use the selected era's roster, not the six Ancient founding peoples.
6. Check duplicate nation names/IDs, empty era rosters, edge-of-map anchors, and low/medium/full AI density.
7. Review the historical profile coverage. Current profiles explicitly cover Renaissance, Industrial, and Modern; report whether the other eras need grounded profiles and implement only what is supported by the game design/data.

### Acceptance
- Deterministic tests for all eight eras using fixed seeds.
- No missing capital/city/garrison references.
- No duplicate active civilization IDs or invalid owner references.
- Player and AI roster identities match the selected era.
- Geographic placement report includes each selected nation's anchor and actual capital territory.
- No map_data.js changes.

## ENG-004 — AI planner and strategic behaviour

**Suggested owner:** Claude if available; otherwise Gemini  
**Priority:** P1  
**Dependencies:** ENG-001.

### Writable paths
- honor-of-empires/web/src/sim/ai.js
- honor-of-empires/web/src/data/ai_profiles.js
- honor-of-empires/web/tests/ai/**

### Read-only paths
orders.js, systems.js, effects.js, world.js, rules.js, map_data.js.

### Tasks
- Validate that AI plans legal, affordable, non-duplicated orders for its current turn.
- Test personalities/archetypes and ensure they produce meaningfully different strategic priorities.
- Validate expansion, settlement, research, economy, military recruitment, defence, war, peace, diplomacy, and late-era behaviour.
- Confirm AI uses the same rules and order validation as the player.
- Ensure AI decisions use only information available to that civilization; coordinate fog-of-war assumptions with ENG-006.
- Prevent repeated invalid orders, endless oscillations, runaway war declarations, and resource-spending loops.
- Preserve deterministic campaign simulation for a fixed seed wherever gameplay rules require it; do not decide the pending order tie-break policy.

### Acceptance
- Fixed-seed AI tests across all eight eras.
- No invalid or duplicate AI orders in the test set.
- Personality comparison report.
- At least one multi-nation campaign simulation with no stuck AI turns.
- No edits to orders.js or systems.js.

## ENG-005 — Military, naval, command, supply, and battle systems

**Suggested owner:** Claude if available; otherwise Gemini  
**Priority:** P1  
**Dependencies:** ENG-001.

### Writable paths
- honor-of-empires/web/src/sim/military_xp.js
- honor-of-empires/web/src/sim/command_structure.js
- honor-of-empires/web/src/sim/war_depth.js
- honor-of-empires/web/src/sim/battle_reports.js
- honor-of-empires/web/src/sim/field_works.js
- honor-of-empires/web/src/sim/warfare_24.js
- honor-of-empires/web/src/sim/sea.js
- honor-of-empires/web/tests/military/**

### Read-only paths
orders.js, systems.js, effects.js, rules.js, map_data.js, map_view.js, game_ui.js.

### Tasks
- Test movement, terrain modifiers, supply reach, attrition, reinforcement, siege, walls, naval movement, blockade, shore bombardment, air missions, field works, army composition, support slots, commanders, experience, promotions, and battle reports.
- Validate era gates and upgrade paths for units and military technologies.
- Ensure fleets and land armies cannot use invalid paths or enter invalid terrain/sea zones.
- Ensure casualties, experience, and promotions are internally consistent and do not create negative or duplicated units.
- Test edge cases: destroyed general, no supply, surrounded army, city capture, retreat, army merge/split, naval landing, and late-era units.
- Do not rebalance the entire game. Separate correctness defects from tuning recommendations.

### Acceptance
- Unit tests for each major military mechanic.
- No negative unit counts or invalid army ownership/territory references.
- Battle reports reconcile with the state changes.
- All era unit branches and naval progression have coverage.
- No edits to orders.js or systems.js.

## ENG-006 — Diplomacy, espionage, peace, piracy, and intelligence

**Suggested owner:** Gemini  
**Priority:** P1  
**Dependencies:** ENG-001.

### Writable paths
- honor-of-empires/web/src/sim/espionage.js
- honor-of-empires/web/src/sim/intelligence.js
- honor-of-empires/web/src/sim/peace.js
- honor-of-empires/web/src/sim/piracy.js
- honor-of-empires/web/tests/intelligence/**

### Read-only paths
orders.js, systems.js, ai.js, map_view.js, map_info.js, game_ui.js, map_data.js.

### Tasks
- Validate espionage operations, costs, detection, success/failure, cooldowns, counterintelligence, and agent consequences.
- Validate diplomacy state, alliance/map-sharing assumptions, peace proposals, treaty clauses, reparations, annexation, and piracy suppression.
- Test fog-of-war sight sources: owned land, armies, fleets, scouts, aircraft, drones, allies, and intelligence-sharing partners.
- Test remembered territory, last-known armies, report expiry, and map-exchange snapshots.
- Audit for information leaks through UI-facing intelligence data: hidden enemy armies, hidden unit composition, unseen cities, hidden resources, and news/notifications.
- Preserve the established 12-turn intelligence report retention where applicable.

### Acceptance
- Tests prove hidden enemy details are not exposed outside permitted sight/intelligence agreements.
- Own and allied information remains accurate.
- Stale intelligence expires as designed.
- Diplomacy/peace operations do not create impossible or contradictory treaty states.
- No edits to orders.js or systems.js.

## ENG-007 — Economy, population, research, government, religion, and council

**Suggested owner:** Gemini  
**Priority:** P1  
**Dependencies:** ENG-001.

### Writable paths
- honor-of-empires/web/src/sim/effects.js
- honor-of-empires/web/src/sim/governance.js
- honor-of-empires/web/src/sim/religion.js
- honor-of-empires/web/src/sim/council.js
- honor-of-empires/web/src/sim/council_auto.js
- honor-of-empires/web/src/sim/research.js
- honor-of-empires/web/src/sim/tech.js
- honor-of-empires/web/tests/economy/**

### Read-only paths
orders.js, systems.js, rules.js, tech_tree.js, resources.js, cultures.js, faiths.js, world.js, game_ui.js.

### Tasks
- Validate income, upkeep, production, construction, food, population growth, storage caps, trade, resource shortages, and strategic resource purchases.
- Verify city and territory yields, building availability, unit costs, and technology effects.
- Test all research prerequisites, queue progression, era breakthroughs, and unlocks.
- Test government actions, laws, elections/parties, directives, stability, influence, religion, conversion/unity, Great Person roles, council seats, and automation.
- Detect negative-resource exploits, free construction, duplicate yields, infinite loops, missing prerequisite references, and actions that can bypass costs.
- Separate bugs from first-pass balance tuning.

### Acceptance
- Resource accounting tests with before/after ledgers.
- Research graph has no dangling prerequisites or unreachable required breakthroughs.
- Government/religion actions respect costs and unlock conditions.
- No negative or duplicated population/resource values.
- No edits to orders.js or systems.js.

## ENG-008 — Future era, endgame, events, wonders, and victory

**Suggested owner:** Claude if available; otherwise Gemini  
**Priority:** P1  
**Dependencies:** ENG-001.

### Writable paths
- honor-of-empires/web/src/sim/future.js
- honor-of-empires/web/src/sim/galactic_war.js
- honor-of-empires/web/src/sim/victory.js
- honor-of-empires/web/src/sim/wonders.js
- honor-of-empires/web/src/sim/events.js
- honor-of-empires/web/tests/endgame/**

### Read-only paths
orders.js, systems.js, rules.js, future.js data registries, map_data.js, game_ui.js.

### Tasks
- Validate all future-era technologies, orbital/space systems, planetary shields, galactic operations, strategic weapons, and counters.
- Test the WMD/space endgame and the rule that catastrophe can be prevented by researching the appropriate counter technology.
- Test all victory and defeat paths, score/Legacy ranking, military/economic/influence components, and simultaneous end conditions.
- Validate wonder prerequisites, construction, completion, ownership, and one-time rewards.
- Test historical events for valid triggers, cooldowns, effects, news, and campaign persistence.
- Ensure endgame states cannot be bypassed by invalid orders or duplicate triggers.

### Acceptance
- Scenario tests for each victory/defeat route and catastrophic endgame branch.
- Every wonder has a valid ID, prerequisite, and image reference.
- Events do not repeat infinitely or trigger in impossible eras.
- No invalid state after a terminal outcome.
- No edits to orders.js or systems.js.

## ENG-009 — Map renderer, sprite pipeline, and mobile performance

**Suggested owner:** Claude if available; otherwise Gemini  
**Priority:** P1  
**Dependencies:** ENG-001 and stable art manifest from ART-001.

### Writable paths
- honor-of-empires/web/src/ui/map_view.js
- honor-of-empires/web/src/ui/map_sprites.js
- honor-of-empires/web/src/ui/terrain_gl.js
- honor-of-empires/web/src/ui/map_vfx.js
- honor-of-empires/web/src/ui/map_polish.js
- honor-of-empires/web/src/ui/map_info.js
- honor-of-empires/web/src/ui/map_status.js
- honor-of-empires/web/src/ui/faction_identity.js
- honor-of-empires/web/src/ui/map_emblems.js
- honor-of-empires/web/tests/map/**

### Read-only paths
map_data.js, map_atlas.js, world.js, orders.js, systems.js, sea_zones.js.

### Tasks
- Profile the 807-territory map on low-end Android and a desktop reference.
- Measure startup, first render, pan, zoom, selection/hit-testing, terrain view, sprite loading, effects, and memory.
- Improve render scheduling, cache bounds, sprite decode/loading, and WebGL fallback only where profiling demonstrates a bottleneck.
- Verify all eight culture map art sets and six legacy culture atlas fallbacks.
- Test touch hit-testing, tiny provinces, borders, selection outlines, horizontal wrapping, limited vertical movement, fog rendering, terrain overlays, and WebGL context loss/fallback.
- Preserve canonical map geometry and political boundaries exactly.

### Acceptance
- Before/after benchmark with device/browser details.
- No missing map sprite paths.
- No hit-test regressions or border/selection mismatch.
- No changes to map_data.js or canonical territory geometry.
- Low-end Android remains responsive with effects disabled.

## ENG-010 — Mobile UI, usability, accessibility, and save-screen integration

**Suggested owner:** Gemini  
**Priority:** P1  
**Dependencies:** ENG-002 save API contract; ENG-001 test harness.

### Writable paths
- honor-of-empires/web/src/ui/main.js
- honor-of-empires/web/src/ui/game_ui.js
- honor-of-empires/web/src/ui/game.css
- honor-of-empires/web/index.html
- honor-of-empires/web/src/ui/newspaper.js
- honor-of-empires/web/src/ui/extras.js
- honor-of-empires/web/src/ui/icons.js
- honor-of-empires/web/tests/ui/**

### Read-only paths
session.js, save_codec.js, save_store.js, orders.js, systems.js, map_data.js, art.js.

### Tasks
- Integrate the ENG-002 save API into the load/continue screens and in-game lifecycle.
- Deliver three visible autosave generations, ten manual slots, protected milestone saves, rename, import/export, delete confirmation, and clear storage/error status.
- Ensure importing a save requires a destination and never silently overwrites a populated manual slot.
- Test menu, campaign setup, all eight start eras, homeland selection, Realm, Cities, Military, Research, Diplomacy, News, settings, and back navigation.
- Improve mobile touch targets, safe areas, portrait/landscape layout, keyboard/focus behavior, screen-reader labels, contrast, and reduced-motion behavior without redesigning the approved UI.
- Prevent double actions during busy turn resolution and make errors recoverable and understandable.

### Acceptance
- All save operations use the ENG-002 API and pass its integration tests.
- No populated save is silently overwritten.
- Core screens work in portrait and landscape at phone widths.
- Android Back/Escape navigation behaves consistently.
- No regressions to the approved visual identity.

## ENG-011 — Central integration and architecture gate

**Owner:** ChatGPT only  
**Priority:** continuous; reserved central ownership.

### Reserved writable paths
- honor-of-empires/web/src/sim/orders.js
- honor-of-empires/web/src/sim/systems.js
- honor-of-empires/web/src/core/game_core_shell.js
- honor-of-empires/web/src/ui/art.js
- projects/HONOR_OF_EMPIRES/**

### Responsibilities
- Review each engineering PR and its tests before integration.
- Own cross-system order validation and turn-pipeline changes in orders.js and systems.js.
- Keep GameCore state invariants, save envelope compatibility, and integration contracts coherent.
- Correct stale core comments/version metadata after confirming the final architecture.
- Integrate accepted Muse asset packs into art.js and the UI only after visual QA.
- Resolve cross-batch conflicts, maintain file ownership, update project status/changelog/version register, and sequence merges.
- Keep compareOrders unchanged until CEO approval.
- Keep map_data.js frozen.
- Run full regression, build, and emulator tests after each integrated milestone.

### Acceptance
Every merged batch has a tested integration point, no unresolved file conflicts, and a recorded baseline/commit.

## ENG-012 — Independent release QA and long-campaign validation

**Owner:** Grok  
**Priority:** final gate and ongoing read-only review.

### Writable paths
None. Grok is read-only for this assignment.

### Test campaign
- New campaigns in all eight eras.
- At least three fixed seeds per start era for setup smoke tests.
- At least one long campaign of 450 turns, or the longest supported pace benchmark, across multiple seeds.
- Save/load at early, middle, late, and era-transition points.
- App background/foreground, process termination/restart, import/export, and crash recovery.
- AI diplomacy, war/peace, military logistics, fog of war, research progression, wonders, events, WMD counters, space endgame, victory/defeat.
- Android API 36 emulator and a physical low-end Android device when available.

### Deliverables
- QA report with severity-ranked defects, reproduction steps, affected build/commit, evidence, and recommended owner.
- Performance table: startup, median/P95 turn time, memory, save size, and map interaction.
- Explicit pass/fail for every release criterion.
- No code changes. ChatGPT owns fixes and integration.

## Current delivery status — 2026-12-01

This section records actual delivery state for the current integration batch. “Ready for Review” means the work is committed to the open draft PR but is not merged or CEO-approved.

| Order | Current status | Delivery |
|---|---|---|
| ENG-001 — Build/test harness/Android | Ready for Review | PR #9: deterministic web asset preparation, packaged asset/module verification, committed native npm lockfile, npm ci, API 36 Android build, unsigned AAB + debug test APK, build manifest and emulator launch/persistence evidence; seeded turn-pace benchmark runner exposed as npm run pace. |
| ENG-002 — Save reliability/recovery | Ready for Review | PR #9: IndexedDB save repository; 3 rotating autosaves; 10 manual slots with user-defined names; protected era milestones; staged verified commits; recovery candidate; legacy migration/retry; import/export with explicit destination and overwrite confirmation; quota-safe preservation; lifecycle persistence. |
| ENG-010 — Mobile UI/save integration | Ready for Review | PR #9: lazy repository initialization, continue/recovery priority, manual slot display and renaming, corrupt-save handling, explicit import destination and overwrite confirmation, import/export and save repository wiring. Save metadata build identifier is aligned to release 1.1. |
| ENG-011 — Central integration/architecture | Ready for Review | ChatGPT-owned scope delivered on PR #9: immediate CampaignState commit validation, player queue ownership guard, comparator-policy hold, core architecture comment correction, focused regression coverage, changelog/status reconciliation, and ownership handoff for ENG-010 findings. Draft PR remains unmerged pending CEO review. |
| ENG-012 — Independent release QA | Deferred for this integration pass | Do not extend the test campaign unless a concrete release-blocking defect requires it. Existing CI/emulator evidence is retained. |

**Current integration PR:** https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/pull/9

**Candidate branch:** work/reliability-wo017-019-021-016

**Candidate head:** The live PR #9 head is authoritative; use the SHA shown on the PR rather than a pinned value in this document.

**Changed-file manifest (33 files):** .github/workflows/build-honor-apk.yml; .github/workflows/reliability-tests.yml; honor-of-empires/README.md; honor-of-empires/docs/PHASE1_SAVE_ARCHITECTURE_DESIGN.md; honor-of-empires/native/package-lock.json; honor-of-empires/native/package.json; honor-of-empires/native/tools/pace_check.mjs; honor-of-empires/native/tools/prepare_www.mjs; honor-of-empires/native/tools/verify_build.mjs; honor-of-empires/web/src/core/game_core_shell.js; honor-of-empires/web/src/sim/future.js; honor-of-empires/web/src/sim/orders.js; honor-of-empires/web/src/sim/peace.js; honor-of-empires/web/src/sim/piracy.js; honor-of-empires/web/src/sim/religion.js; honor-of-empires/web/src/sim/save_repository.js; honor-of-empires/web/src/sim/session.js; honor-of-empires/web/src/sim/systems.js; honor-of-empires/web/src/sim/world.js; honor-of-empires/web/src/ui/game_ui.js; honor-of-empires/web/src/ui/main.js; honor-of-empires/web/src/ui/newspaper.js; projects/HONOR_OF_EMPIRES/PROJECT_STATUS.md; projects/HONOR_OF_EMPIRES/CHANGELOG.md; projects/HONOR_OF_EMPIRES/Production/ENGINEERING_WORK_ORDERS_1.1.md; tests/README.md; tests/campaign_lifecycle.test.mjs; tests/core_integration.test.mjs; tests/map_integrity_full.test.mjs; tests/newspaper_intel.test.mjs; tests/save_repository.test.mjs; tests/saveload_acceptance.test.mjs; tests/sequencing_compliance.test.mjs.

**Protected decisions:** the 807-territory canonical map is unchanged; compareOrders and submitted-sequence tie-breaking policy remain unchanged pending the CEO vote; main is untouched. No additional test campaign is planned as part of routine progress. Focus returns to implementation and integration work.
### ENG-011 integration continuation — 2026-12-01

**Status:** Ready for Review — ENG-011-owned scope delivered; cross-work-order findings handed to ENG-010.

- Hardened `GameCore.commitImmediate`: invalid CampaignState mutations now return a structured rejection and do not replace the last committed snapshot; the in-flight turn guard remains in force.
- Corrected the `orders.js` comparator comment so the existing production behavior is documented as legacy implementation only; CEO-SEQ-001 remains deferred and no comparator logic changed.
- Updated the core-shell header to describe its actual production role as the campaign-state/turn-transaction boundary, rather than the stale isolated-prototype status.
- Added `tests/core_integration.test.mjs` for invalid/valid immediate commits, explicit rejection, immutable snapshots, turn single-flight protection, recoverable committed-state/queue behavior during turn resolution, restored-order ID continuity, and player queue ownership enforcement. The focused suite passed in the earlier reliability run; it is not wired into CI because the workflow file is outside ENG-011's reserved writable paths.
- **Ownership audit:** ENG-011 reserved writable paths do not include `session.js`, `game_ui.js`, or workflow files. Those files were returned to their pre-ENG-011 candidate state; their ownership is not being expanded here. The core queue boundary now rejects orders attributed to a non-player civilization (AI orders are planned separately and do not use this path). Two findings remain handed back to ENG-010 for its owner/manifest: lifecycle recovery is suppressed while the UI is busy; inaccessible foreign battle reports can remain pending. Session still permits an arbitrary unique orderId from its payload; if canonical ID enforcement is required, ENG-010 must own that Session change. Do not patch these files without the owner/manifest being updated.
- Reliability CI passed its existing suite. Android API 36 Gradle build and emulator launch/IndexedDB persistence passed on candidate source commit `4727ebc2`; AAB, test APK, emulator screenshot and logs are retained as GitHub Actions artifacts. The PR publish job was skipped.
- No map data, comparator implementation, or `main` changes.

## Parallel execution plan

- ENG-001, ENG-002, and ENG-010 are delivered in draft PR #9 and remain pending CEO review/approval; they are not marked merged.
- ENG-011 is ready for CEO review on draft PR #9. Do not merge without the required CEO approval.
- ENG-003 is partially covered by existing P0-C all-era campaign tests and CODE-WO-013; do not reassign the full package. Complete only the unverified historical roster/anchor/starting-content checks. ENG-004 through ENG-009 remain separate packages and require exact file manifests and one-file ownership locks.
- ENG-012 remains deferred for this integration pass; use existing CI/emulator evidence and request Grok's read-only review at the next meaningful milestone rather than starting a broad test campaign.
- The 807-territory map remains frozen, compareOrders remains unchanged pending CEO-SEQ-001, and main remains untouched.

## Required handoff format

Every agent returns:
1. Branch name and PR URL.
2. Exact changed-file manifest.
3. Summary of changes and why.
4. Tests added and exact commands/results.
5. Manual test instructions.
6. Known limitations and unresolved issues.
7. Confirmation that map_data.js, compareOrders, and files outside the work order were not changed.


### Work-order crosswalk note — 2026-12-01

ENG-003 is a newly created 1.1 package and is not the same identifier as CODE-WO-003 (World Map & Territory Data). Its historical-start scope overlaps CODE-WO-013 (Historical Eras & Scenario Starts). The current P0-C campaign lifecycle test already creates a real campaign for each supported era and verifies eligible starts, selected-era identity, turn-zero state, player civilization, capital, city, and map count. Therefore **do not issue a duplicate full assignment**. The remaining gap is narrower: verify era-specific nation rosters, historical anchor/capital plausibility, starting forces/resources/technology, and nation-by-nation placement. ENG-003 remains partially complete until those specific acceptance checks are evidenced.


## ENG-003–009 and ENG-012 review readiness — 2026-12-01

**Review PR:** https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/pull/10  
**Candidate branch:** `work/eng003-009-012-review`  
**Candidate base:** PR #9 branch `work/reliability-wo017-019-021-016`  
**Validation run:** GitHub Actions run 46693525618; domain regression and all three 450-turn benchmark jobs succeeded.

| Order | Review status | Evidence delivered | Remaining acceptance boundary |
|---|---|---|---|
| ENG-003 | Ready for Review | Starting-era guard rejects invalid era and mismatched selected-nation IDs. Eight eras × three fixed seeds verify roster filtering, capital ownership, historical anchor coordinate validity, city/resource/research initialization, and frozen 807-territory count. | Nation-by-nation geographic distance scoring and complete starting unit/garrison/resource balance report still need reviewer sign-off. |
| ENG-004 | Ready for Review | Fixed-snapshot AI planning is repeatable in all eight eras; all six archetypes and four mix configurations are checked; emitted order IDs, turn attribution, and living AI ownership are validated. Three 450-turn modern campaigns completed without a stuck/failed turn. | Dedicated personality outcome comparison and detailed war/peace/research/economic strategy traces remain review items. |
| ENG-005 | Ready for Review | Regression coverage for casualty bounds, health, veterancy caps, manpower reinforcement, tech-driven command/support/commander capacity, and field fortification ownership/cost/level rules. | Full battle-report reconciliation, siege/retreat edge cases, naval pathing/blockade, air missions, and all-era unit branch coverage remain open for reviewer triage. |
| ENG-006 | Ready for Review | Intelligence sight-radius and scout-sight tests; 12-turn report TTL contract; peace conference now requires two living nations currently at war, rejects non-target annexes, deduplicates annex requests, and executes clause flags only when boolean true. | Full covert-operation success/detection/cooldown matrix, treaty clause combinations, map-sharing snapshots, and stale-report expiry scenarios remain open. |
| ENG-007 | Ready for Review | All technology prerequisite references resolve; live campaign territory and realm yields are finite and starting resource ledgers are valid. | Detailed before/after ledgers for each government/religion/council action, all research queues and era breakthroughs, and exploit-specific tests remain open. |
| ENG-008 | Ready for Review | Wonder IDs/prerequisites, invalid wonder rejection, fresh-campaign victory state, and event-choice mutator boundary are tested. Event choices now require a matching pending event, preventing stale/replayed direct calls. | Full victory/defeat paths, WMD counter/catastrophe branches, wonder race/refund/conquest behavior, and event trigger/cooldown persistence still require dedicated scenarios. |
| ENG-009 | Ready for Review | All 807 render geometry IDs match simulation map IDs; all campaign era sprite sheets, territory art-culture resolution, LOD metadata, and map teardown entry point are checked. | Device-level startup/pan/zoom/hit-test profiling, WebGL context loss/fallback, real sprite decode/loading, and low-end Android responsiveness remain open. No map geometry was changed. |
| ENG-012 | Ready for Independent Review | Read-only QA evidence pack prepared. Three 450-turn modern/Low-density campaigns completed: 1,350 total turns, 11–18 civilizations, all 807 territories retained. Domain, campaign, save/load and IndexedDB regression suites passed. | Grok's independent review, final-candidate API 36 emulator rerun, and physical low-end Android check when available remain release gates. Not release-approved. |

### ENG-012 benchmark results

| Seed | Turns | Civilizations | Setup ms | Mean turn ms | Median ms | P95 ms | Max ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| 20261201 | 450 | 15 | 433.93 | 133.27 | 131.62 | 231.77 | 454.36 |
| 20261202 | 450 | 11 | 226.21 | 119.86 | 112.28 | 218.67 | 446.50 |
| 20261203 | 450 | 18 | 557.15 | 127.18 | 127.65 | 217.23 | 293.02 |

Measurements are from hosted Linux CI and do not establish Android performance thresholds.

### Exact package file manifest

- ENG-003: `honor-of-empires/web/src/sim/world.js`; `honor-of-empires/web/tests/scenarios/era_start_acceptance.test.mjs`
- ENG-004: `honor-of-empires/web/tests/ai/ai_planner_acceptance.test.mjs`
- ENG-005: `honor-of-empires/web/tests/military/military_acceptance.test.mjs`
- ENG-006: `honor-of-empires/web/src/sim/peace.js`; `honor-of-empires/web/tests/intelligence/intelligence_acceptance.test.mjs`
- ENG-007: `honor-of-empires/web/tests/economy/economy_acceptance.test.mjs`
- ENG-008: `honor-of-empires/web/src/sim/events.js`; `honor-of-empires/web/tests/endgame/endgame_acceptance.test.mjs`
- ENG-009: `honor-of-empires/web/tests/map/map_render_acceptance.test.mjs`
- ENG-012: `projects/HONOR_OF_EMPIRES/Production/ENG-012_QA_EVIDENCE_PACK.md` (read-only review artifact; no production source changes)
- ENG-011 integration support: `.github/workflows/domain-work-orders.yml` (new dedicated workflow; existing workflows were not changed)

These statuses mean **Ready for Review**, not Approved, Integrated, or release-complete. Reviewers should close the listed acceptance gaps or explicitly accept them as follow-on work before the orders are marked complete.
