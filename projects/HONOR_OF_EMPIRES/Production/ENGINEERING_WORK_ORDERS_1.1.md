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

## Parallel execution plan

Start immediately:
- ENG-001 build/test harness.
- ENG-002 save engine.
- ENG-003 era-start tests.
- ART-001 art inventory/visual audit.

After ENG-001 is merged:
- ENG-004 AI.
- ENG-005 military.
- ENG-006 diplomacy/intelligence.
- ENG-007 economy/research/governance.
- ENG-008 future/endgame.
- ENG-009 map performance.
- ENG-010 UI and save-screen integration after ENG-002's API contract is stable.

ChatGPT integrates ENG-011 throughout. Grok performs ENG-012 read-only QA at each milestone and again before release.

## Required handoff format

Every agent returns:
1. Branch name and PR URL.
2. Exact changed-file manifest.
3. Summary of changes and why.
4. Tests added and exact commands/results.
5. Manual test instructions.
6. Known limitations and unresolved issues.
7. Confirmation that map_data.js, compareOrders, and files outside the work order were not changed.

## Current delivery status — 2026-12-01

This section records actual delivery state for the current integration batch. “Ready for Review” means the work is committed to the open draft PR but is not merged or CEO-approved.

| Order | Current status | Delivery |
|---|---|---|
| ENG-001 — Build/test harness/Android | Ready for Review | PR #9: deterministic web asset preparation, packaged asset/module verification, committed native npm lockfile, npm ci, API 36 Android build, unsigned AAB + debug test APK, build manifest and emulator launch/persistence evidence; seeded turn-pace benchmark runner exposed as npm run pace. |
| ENG-002 — Save reliability/recovery | Ready for Review | PR #9: IndexedDB save repository; 3 rotating autosaves; 10 manual slots with user-defined names; protected era milestones; staged verified commits; recovery candidate; legacy migration/retry; import/export with explicit destination and overwrite confirmation; quota-safe preservation; lifecycle persistence. |
| ENG-003 — Eight-era starts and historical placement | Implementation Delivered / Review Pending | PR #9: validates selected roster identity against the chosen era in both world generation and campaign initialization; adds 255-nation anchor integrity and eight-era campaign acceptance coverage for AI roster, capital ownership, starting units, resources, research, and system unlocks. Existing Ancient founding-culture AI behavior and frozen map are preserved. |
| ENG-010 — Mobile UI/save integration | Implementation Delivered / Review Pending | PR #9: lazy repository initialization, continue/recovery priority, manual slot display and renaming, corrupt-save handling, explicit import destination and overwrite confirmation, import/export and save repository wiring. Follow-up fixes now preserve committed recovery snapshots during turn resolution, coalesce lifecycle writes, prune inaccessible battle notifications, and reject noncanonical restored order IDs. Save metadata build identifier is aligned to release 1.1. |
| ENG-011 — Central integration/architecture | Implementation Delivered / Review Pending | ChatGPT-owned scope delivered on PR #9: immediate CampaignState commit validation, player queue ownership guard, comparator-policy hold, core architecture comment correction, focused regression coverage, main-branch synchronization, and integration of the ENG-003/ENG-010 follow-up fixes. |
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

- ENG-001, ENG-002, ENG-003, ENG-010, and ENG-011 are consolidated in PR #9. The branch has been synchronized with the latest `main`; merge only after the current reliability run completes successfully.
- ENG-003's remaining historical roster/anchor/starting-content checks now have a focused acceptance suite; do not duplicate CODE-WO-013 campaign lifecycle coverage.
- After the foundation batch merges, proceed directly through ENG-004 to ENG-009 using the exact file ownership locks and one focused acceptance batch per domain.
- ENG-012 remains deferred until the domain-hardening batch is integrated; then request Grok's read-only release review.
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

ENG-003 is a newly created 1.1 package and is not the same identifier as CODE-WO-003 (World Map & Territory Data). Its historical-start scope overlaps CODE-WO-013 (Historical Eras & Scenario Starts). The current P0-C campaign lifecycle test already creates a real campaign for each supported era and verifies eligible starts, selected-era identity, turn-zero state, player civilization, capital, city, and map count. Therefore **do not issue a duplicate full assignment**. The remaining gap was narrowed to era-specific nation rosters, historical anchor/capital plausibility, starting forces/resources/technology, and nation-by-nation anchor integrity. PR #9 now contains the production guard and eight-era acceptance coverage for those checks; final status remains review/merge pending.


## Execution status reconciliation — 2026-12-02

The live GitHub history confirms the following implementation state:

- ENG-001/002/003/010/011 — merged through PR #9.
- ENG-004 — merged through PR #12.
- ENG-005 — merged through PR #13.
- ENG-006 — merged through PR #14.
- ENG-007 — merged through PR #15.
- ENG-008 — merged through PR #16.
- ENG-009 — merged through PR #17.

**Therefore ENG-001 through ENG-011 implementation is complete in main.** Do not create duplicate ENG-004–009 assignments or repeat their already-passed focused acceptance workflows as routine work.

**ENG-012 is held for the final approval stage.** Do not start its multi-seed eight-era matrix, 450-turn multi-seed campaigns, or full physical-device QA until the CEO approves the consolidated final validation package. Until then, continue code review, source reconciliation, artifact preparation, and documentation only; do not represent unrun release tests as passed.

Separate art integrations PR #20 and PR #21 remain open as of 2026-12-02 and are not counted as merged engineering work. ENG-011 owns their integration coordination and final source/status reconciliation.


## CEO-approved engineering work-order addendum — 2026-12-03

The following new engineering orders are defined in the approved package at `CEO_APPROVED_WORK_ORDERS_2026-12-03/ENGINEERING_WORK_ORDERS.md`. This addendum extends the ENG series after ENG-012; it does not reopen ENG-001 through ENG-011.

| Order | Scope | Priority | Owner / support |
|---|---|---|---|
| ENG-013 | Order payment/economy correctness, piracy, spy/intelligence, newspaper casualty reporting, artillery roles | P0 | Claude; Gemini tests; ChatGPT integration |
| ENG-014 | Technology era gates, wonder era+tech gates, faith/ideology technology-only availability | P1 | Claude; Gemini data audit |
| ENG-015 | Unified Legacy score, victory continuation/retirement, nuclear diplomacy, Galactic Operations UI | P1 | Claude; ChatGPT architecture |
| ENG-016 | AI strategic parity, fog-of-war, archetypes, government evolution, map exchange, roster mappings, Ancient people assignment | P1 | Claude; Gemini research; Grok QA |
| ENG-017 | Six foundational people gameplay bonuses | P1 | Gemini design; Claude implementation; ChatGPT balance review |
| ENG-018 | East-west world wrap and explicit narrow-strait movement metadata | P1 | Claude; ChatGPT integration |
| ENG-019 | Dedicated transport fleets, capacity, embarkation/disembarkation, escort, blockade, AI amphibious behavior | P1 | Claude; Gemini support |
| ENG-020 | 1.1 battle overview and animated skirmish presentation | P1 | Claude; Muse art; Grok QA |
| ENG-021 | Great Person titles by profession, era, and government | P1 | Claude; Gemini content support |
| ENG-022 | Continuous authoritative campaign calendar | P1 | Claude |
| ENG-023 | 12-turn diplomatic offer lifetime | P1 | Claude |
| ENG-024 | Contextual Android Back behavior | P1 | Claude; Gemini UI support |
| ENG-025 | Hidden, automatically managed protected milestone saves | P1/P2 | Claude; Gemini UI contract |
| ENG-026 | Coordinated art integration and dynamic runtime asset-manifest CI | P0/P1 | ChatGPT integration; Claude support; Muse/Grok review |
| ENG-027 | Six similar unit-pair audit and 47 upgrade-link classification | P2 | Claude; Gemini data; Grok review |
| ENG-028 | 44-event cadence measurement and long-campaign event analysis | P2 | Claude; Gemini analysis; Grok review |
| TACTICAL-WO-001 | Full four-phase tactical-combat system design and future implementation epic | Planned future epic | ChatGPT/Claude; Gemini; Muse; Grok |

ENG-012 remains the independent final QA gate and is not authorized to begin its extended multi-seed/long-campaign/physical-device run by this addendum.


## Delivery-state reconciliation — 2026-12-04 (current main)

This table records implementation evidence after the December 4 merges. “Slice integrated” does not mean the parent order is fully accepted or release-certified.

| Work order | Current state | Evidence / remaining boundary |
|---|---|---|
| ENG-013–015 | Prior implementation slices integrated | PRs #26–#36 and subsequent mainline tests; residual ENG-015 nuclear diplomacy/threshold calibration scope remains separately tracked. Do not change the 750 threshold without CEO approval. |
| ENG-016 | First slice integrated | PR #57: 335 roster government mappings, shared legal covert orders, AI gifts/covert operations; reliability and web-build CI passed. Fog-of-war/map exchange, government adaptation, personality balance, peace clauses and five-path campaign acceptance remain open. |
| ENG-017 | Integrated | PR #59: six foundational people core and signature infrastructure layers; retain balance review and representative gameplay acceptance. |
| ENG-018 | Integrated | PR #59: shortest-path east-west camera/render wrap; canonical 807-territory topology untouched. Visual seam/device QA remains. |
| ENG-019 | Partial integration / acceptance still separate | Transport-fleet and tactical-plan foundations have prior integration evidence; complete embarkation, escort, blockade, AI amphibious and campaign acceptance must be checked against the full order before closure. |
| ENG-020 | Battle Theater slice integrated | PR #56; full animated skirmish and city/air/naval animation coverage plus device QA remain separate. |
| ENG-021 | Integrated | PR #59: era/role/government-aware Great Person titles; named Great Person face production remains ART-WO-003, not ENG-021. |
| ENG-022 | Open | Continuous authoritative campaign calendar requires its own implementation and acceptance record. |
| ENG-023 | Integrated | PR #59: shared twelve-turn diplomatic offer lifetime and boundary test. |
| ENG-024 | Integrated | PR #59: Android Back closes actual open panels before menu exit confirmation; physical Android Back QA remains. |
| ENG-025 | Open / acceptance required | Protected milestone-save behavior must be verified against the approved hidden/automatic save contract; do not infer completion from ordinary save/load coverage. |
| ENG-026 | Major art integration slice merged | PR #54: asset routes, manifest integrity and runtime staging; residual art work orders and visual/device acceptance remain. |
| ENG-027 | Integrated audit slice | PR #54 preserves distinct unit identities and adds regression coverage; do not collapse near-duplicate unit pairs without approved classification. |
| ENG-028 | Open | Event cadence measurement and long-campaign event analysis remain; ENG-012 hold prevents starting a new extended campaign without explicit CEO authorization. |
| TACTICAL-WO-001 | Separate future epic | Battle Theater presentation is not proof that the complete four-phase tactical combat epic is finished. |

**Protected CEO holds:** ENG-012 extended multi-seed/long-campaign/physical-device QA; ART-WO-022 12 category illustrations pending direct comparison and separate authorization. D14 improvement-atlas replacement remains conditional on equivalent individual per-people coverage being verified; preserve fallback and legacy compatibility until then.


## December 4 master-review integration reconciliation

**Current source:** `main` (game-code integration baseline `64c8852153f43c876a8f130e782cbfffffd96288`; later commits add review documentation only) (the game-code tree is unchanged from integration commit `64c8852153f43c876a8f130e782cbfffffd96288`; the later commit adds review documentation only). This addendum supersedes the earlier delivery-state rows where they conflict. A merged implementation slice is not automatic closure of its parent order.

| Work order | Current integrated state | Remaining acceptance boundary |
|---|---|---|
| ENG-016 | PR #57 legal AI parity/government mappings; PR #65 fog-safe target selection; PR #66 adaptive government preferences using archetype, warfare, live stability, wealth, influence and faith. Full reliability and offline web-build workflows passed on each candidate. | Map-exchange memory/visibility, AI personality balance, five-path victory behavior, peace/reparations/territory-transfer acceptance and Low/Medium/Full-density campaign coverage. Parent order remains partial. |
| ENG-019 | PR #67 adds AI amphibious planning: route-aware transport requirements, capacity reservation, transport recruitment, fleet formation/staging and protection from diversion into generic blockade patrol. Reliability suite includes AI strategy and transport-fleet/tactical-plan regression; offline web build passed. | Master review should verify real campaign route staging, lift limits, escort/blockade interaction and AI behavior at representative densities. Do not mark parent ENG-019 closed solely from the integrated slice. |
| ENG-022 | Integrated by PR #63: continuous authoritative campaign calendar uses the approved years-per-turn progression across era boundaries. Calendar boundary tests passed. | No code task remains; retain representative UI/date display QA. |
| ENG-025 | Integrated by PR #63: protected era milestone saves are hidden from ordinary manual-save controls and automatically managed through the save repository contract. Save repository and visibility tests passed. | No code task remains; preserve milestone protection through future save migrations and final Android QA. |
| ENG-028 | Open. | Event cadence measurement and long-campaign event analysis remain subject to the explicit ENG-012 authorization hold. |
| TACTICAL-WO-001 | Separate future epic; Battle Theater presentation is integrated through PR #56. | Full four-phase tactical-combat implementation is not implied by Battle Theater integration. |

### Master-review boundaries

- The current `main` branch is the sole integration source of truth. No active integration PRs remain open.
- PRs #63, #65, #66 and #67 are merged. Their reliability and offline web-build workflows passed on the corresponding PR source trees.
- The 807-territory map, territory IDs, borders, geometry, coordinates and adjacency remain frozen.
- `compareOrders`, deterministic order tie-breaking, offline single-player architecture and save compatibility remain protected.
- ENG-012 extended multi-seed/long-campaign/physical-device QA remains on CEO hold. Do not start it without explicit authorization.
- Art production and visual sign-off are a separate CEO-managed workstream. This engineering reconciliation does not assign or perform art production.
