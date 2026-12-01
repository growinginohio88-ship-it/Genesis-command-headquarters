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

### ART-WO-009 / ART-WO-010 integration subtask — approved art delivery

**Priority:** P1; execute after binary assets are staged from the CEO-approved delivery archives.  
**Owner:** ChatGPT only under ENG-011.  
**Source of truth:** `work-orders/art/ART-WORK-ORDER-REGISTER.md`, `ART_IMPLEMENTATION_READINESS_2026-12-01.md`, `manifests/ART-WO-010_Ancient_Roster_Mapping.json`, and `manifests/ART-WO-009_Active_Tech_ID_Crosswalk.json`. The optimized 394-image staging archive `ART_WO_009_010_RUNTIME_ASSETS_READY.zip` has been prepared in the current handoff and includes the per-file SHA-256 manifest and destination paths; it is not yet committed to the runtime tree.

#### ART-WO-009 — 334 technology icons
- Active registry source: `honor-of-empires/web/src/data/rules.js` (`TECHS` / `TECH_BY_ID`), assembled from base techs plus `combat.js`, `tech_tree.js`, and `era_gates.js`.
- The active registry contains 334 unique IDs; the delivered icon archives contain 334 unique masters. The committed crosswalk maps all active IDs and the per-era counts match the art packages exactly. Run exact file presence/SHA-256 checks after staging.
- Runtime target folder: `honor-of-empires/web/src/assets/tech/icons/<era>/`.
- Use the 256px WebP derivative for runtime. Keep 1024px masters, contact sheets, and review-only 48/64/128px exports out of the Android runtime bundle.
- Update `techSquareArt(tech)` in `honor-of-empires/web/src/ui/art.js` to resolve by exact `tech.id` to the matching `HOE_ICON_TECH_<ID>_01.webp` asset. Keep the existing 32-image heuristic resolver as fallback for missing/unknown IDs.
- Test every active technology ID for a resolvable asset; test missing-ID fallback and actual asset existence.

#### ART-WO-010 — 30 Ancient flags and 30 Ancient emblems
- Runtime mapping: `projects/HONOR_OF_EMPIRES/Production/manifests/ART-WO-010_Ancient_Roster_Mapping.json`.
- Runtime target folders: `honor-of-empires/web/src/assets/flags/ancient/` and `honor-of-empires/web/src/assets/emblems/ancient/`.
- Use 256px derivatives for normal UI display; use the transparent emblem cutouts where the UI needs a free-standing shield rather than the square field export.
- Add an explicit Ancient-roster asset resolver keyed by `rosterId`. Preserve the current procedural `flagSvg()` behavior as fallback for every other nation and era.
- Audit the actual flag/emblem UI call sites before changing their markup. Do not assume an emblem display exists merely because the assets are supplied; wire the shield artwork only into a real, approved UI location.
- Test all 30 roster mappings and verify fallback for non-Ancient nations.

#### Shared acceptance
- Consolidated WO-009 manifest includes all 334 IDs, era, runtime derivative path, dimensions, byte size, and SHA-256.
- No source master or contact sheet enters the runtime build.
- No changes to map data, territory IDs, political boundaries, or adjacency.
- Existing art fallbacks remain available until the new assets pass build and Android smoke tests.
- Record the exact integrated commit, changed-file list, asset-size delta, and rollback instructions in WO-018.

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

## Current execution plan

- ENG-001 through ENG-011 implementation is integrated in `main` through PR #9 and PRs #12–17.
- ENG-003's focused PR #11 was closed unmerged because the same validation and test suite were already included in merged PR #9. Do not reopen it.
- No additional domain implementation batch is required for ENG-004 through ENG-009; the next gate is ENG-012 independent read-only QA.
- Finish the integrated-main API 36 build/emulator run, then hand the integrated build to Grok for the 450-turn/multi-seed QA campaign.
- Physical-device map/lifecycle performance measurements remain required; emulator results are not physical-device evidence.
- Keep the 807-territory map frozen and compareOrders unchanged pending CEO-SEQ-001.

## Required handoff format

Every agent returns:
1. Branch name and PR URL.
2. Exact changed-file manifest.
3. Summary of changes and why.
4. Tests added and exact commands/results.
5. Manual test instructions.
6. Known limitations and unresolved issues.
7. Confirmation that map_data.js, compareOrders, and files outside the work order were not changed.

## Current delivery status — 2026-12-01 (post-integration)

“Integrated” means merged to `main` with the listed focused reliability acceptance evidence. It does not mean release-certified; ENG-012 and physical-device checks remain separate gates.

| Order | Current status | Integrated delivery / evidence |
|---|---|---|
| ENG-001 — Build/test harness/Android | **Integrated** | PR #9: reproducible native scripts, lockfile, API 36 build workflow, unsigned AAB/debug APK, build manifest, emulator launch/persistence checks and seeded pace benchmark. Fresh integrated-main build is running separately. |
| ENG-002 — Save reliability/recovery | **Integrated** | PR #9: IndexedDB repository, 3 rotating autosaves, 10 manual slots, protected milestones, staged verified writes, recovery, legacy migration, import/export and quota-safe preservation. |
| ENG-003 — Eight-era starts and historical placement | **Integrated** | PR #9: selected-nation/era validation, 335-nation roster anchor integrity and eight-era acceptance for AI roster identity, homeland, capitals, starting forces, resources, research and era systems. PR #11 was closed unmerged as a duplicate/superseded implementation. |
| ENG-004 — AI planner and strategic behaviour | **Integrated** | PR #12: observer-visible threat estimates, active archetype modifiers and fixed-seed eight-era / multi-nation AI acceptance. |
| ENG-005 — Military, naval, command, supply and battle | **Integrated** | PR #13: casualty edge cases, reinforcement validation, neutral-territory supply, enemy supply denial and valid adjacent-fleet coastal supply. |
| ENG-006 — Diplomacy, espionage, peace, piracy and intelligence | **Integrated** | PR #14: covert operation validation/effect, active-war peace rules, annex deduplication, active naval fleet pressure, spy reveal expiry and hidden-army secrecy. |
| ENG-007 — Economy, research, government, religion and council | **Integrated** | PR #15: era-gated research and queue progression, political-system action validation, council seat unlocks, stable Great Person IDs and religious action safeguards. |
| ENG-008 — Future era, endgame, events, wonders and victory | **Integrated** | PR #16: pending-event integrity, WMD/kinetic target validation, galactic operation safeguards, wonder construction validation, counter-tech clock behavior and all five victory paths. |
| ENG-009 — Map renderer, sprite pipeline and mobile performance | **Integrated / device profile pending** | PR #17: idle RAF suspension, viewport spatial-grid rendering, disposable sprite listeners and active-unit map classification. Spatial correctness suite passed; physical-device frame-time/memory profile remains open. |
| ENG-010 — Mobile UI, usability, accessibility and save integration | **Integrated** | PR #9: save/continue/recovery/import/export UI; committed-state recovery during turn resolution; coalesced lifecycle writes; inaccessible battle-report cleanup; canonical restored order IDs. Full-screen accessibility/navigation acceptance remains part of ENG-012. |
| ENG-011 — Central integration and architecture gate | **Integrated** | PR #9 and follow-on PRs #12–17: CampaignState validation, player queue ownership, integration contracts, map freeze, sequencing hold and central coordination. |
| ENG-012 — Independent release QA and long campaign | **Handoff prepared / not yet executed** | Grok remains the read-only owner. Use `Production/ENG-012_READ_ONLY_QA_HANDOFF.md`; 450-turn multi-seed campaign, physical Android and severity-ranked release report remain outstanding. |

### Merged PR record

- PR #9 — foundation, ENG-001/002/003/010/011 — merged; reliability workflow passed on `ea2d2bafc6f059b32a5deeb0a937531cf601cfce`.
- PR #12 — ENG-004 — merged; reliability workflow passed on `c7c847023709c758f0d0168ca8a56ae9c0438334`.
- PR #13 — ENG-005 — merged; reliability workflow passed on `6ed57ba10a85500a55e0716955603bde074968d5`.
- PR #14 — ENG-006 — merged; reliability workflow passed on `69c2d394d00066666de5e51680986f9d031d3248`.
- PR #15 — ENG-007 — merged; reliability workflow passed on `76c340371c4d4b1556409321f605a3b6d772e022`.
- PR #16 — ENG-008 — merged; all 17 verification steps passed on `362eb591bcae36db64961860a41e6bda7d17f420`.
- PR #17 — ENG-009 — merged; all 18 verification steps passed on `2ec7fca6df39981f17ff3931bbf41fca03e585d9`.

The final successful candidate run for each PR is the acceptance record. Earlier intermediate failures were corrected before merge and are not current open defects.

**Integrated main baseline before this documentation update:** `afdd767f3bb1d462a7192ed43da57116c2e642b5`.

**Fresh Android validation:** workflow run `46708118179` on branch `honor-of-empires/verify-integrated-main-2026-12-01`; record the final result and artifacts before release certification.

**Protected decisions:** the 807-territory map is unchanged; compareOrders and submitted-sequence behavior remain unchanged pending CEO-SEQ-001; official Play upload signing material remains isolated; no broad balance redesign was performed.

## Required handoff format

Every engineering or QA handoff returns:
1. Branch/build identifier and PR or Actions run URL.
2. Exact changed-file manifest (implementation work only).
3. Summary of changes and rationale.
4. Tests added and exact commands/results.
5. Manual verification steps and device/browser details.
6. Known limitations and unresolved issues.
7. Confirmation that map_data.js, canonical map geometry and compareOrders were not changed unless explicitly authorized.

## Work-order crosswalk clarification

ENG-003 is a newly created 1.1 package and is not CODE-WO-003 (World Map & Territory Data). Its historical-start scope overlaps CODE-WO-013 (Historical Eras & Scenario Starts). The full 335-nation/8-era roster, anchor, starting-content and selected-era validation suite is integrated through PR #9; CODE-WO-013 may now be marked complete for those acceptance criteria. Do not merge PR #11: it was closed unmerged because its implementation was already integrated.

The CODE-WO-001–030 register is a separate series from ENG-001–012. The map-integrity test maps to CODE-WO-003; save/load maps to CODE-WO-019; comparator regression maps to CEO-SEQ-001, not CODE-WO-021 Audio & Music Runtime.
