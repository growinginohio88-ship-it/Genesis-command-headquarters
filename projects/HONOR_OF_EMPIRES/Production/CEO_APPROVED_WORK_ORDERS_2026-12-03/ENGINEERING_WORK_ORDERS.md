# Engineering work orders — new scope after ENG-011

**Implementation lead:** Claude (CTO)  
**Architecture/integration:** ChatGPT (ENG-011 authority)  
**Research and test support:** Gemini  
**Independent QA:** Grok, read-only  
**Baseline:** main 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0

## Shared engineering contract

- Do not recreate ENG-001 through ENG-011. These are already integrated on main.
- ENG-012 is the final independent QA gate; its extended run remains held pending explicit CEO authorization.
- Work from current main on dedicated branches. Never commit directly to main.
- Declare exact writable paths before implementation. One active writer per exact path.
- ChatGPT retains ownership of central orchestration files: orders.js, systems.js, and core/game_core_shell.js. Claude may implement supporting modules and tests; central changes are submitted as scoped patches for ChatGPT integration.
- Frozen map data: no changes to map_data.js geometry, IDs, borders, adjacency, or canonical coordinates.
- compareOrders remains unchanged.
- No save schema break without explicit versioned migration.
- Every PR includes tests, changed-file manifest, exact commands/results, manual test instructions, known limitations, and rollback notes.

---

## ENG-013 — Order transaction and economy correctness

**Priority:** P0  
**Owner:** Claude  
**Support:** Gemini tests; ChatGPT central integration  
**Findings:** F-001, F-002, F-004, F-005, F-006, F-007, F-008.

### Scope
1. Remove duplicate resource deductions in build_wonder and rearm_army; common order payment must be charged exactly once.
2. Include promote_officer's 15 influence in the common reservation/cost path; remove duplicate manual deduction. Multiple queued promotions must not overspend reserved influence.
3. Correct the saltpetre market-price key; ensure the market uses the actual resource registry ID rather than silently falling back to a default.
4. Normalize sea-zone checks through the canonical isZone helper; uppercase/lowercase zone IDs must not bypass piracy checks.
5. Correct spy bonus/council lookup to use the live councils[civId].diplomacy structure; align recon writes and intelligence-tier reads to one canonical spy-network state.
6. Correct newspaper casualty extraction to read battle report att.killed and def.killed fields.
7. Normalize artillery role IDs so flying_horse_artillery and sp_howitzer are classified as artillery by counters, barrage logic, and combat targeting.

### Acceptance
- Exact-cost tests prove wonder and rearm orders deduct once.
- With 15 influence, first officer promotion succeeds and a second queued promotion is rejected or waits without overspend.
- Saltpetre price is explicitly mapped and no longer uses the generic fallback.
- Piracy tests cover uppercase and lowercase sea-zone IDs.
- Spy/recon/information-tier tests prove one consistent state path and correct council bonus.
- Newspaper battle reports show actual attacker and defender killed values.
- Both artillery units are classified as artillery and participate in the correct counter/barrage behavior.
- Full existing reliability suite passes; no comparator or map changes.

---

## ENG-014 — Research, wonder, faith, and ideology availability

**Priority:** P1  
**Owner:** Claude  
**Research/data audit:** Gemini  
**Findings:** F-003, F-017, F-026; CEO decisions 12, 13, 19.

### Scope
- Enforce one shared technology eligibility rule across direct player orders, AI candidate generation, research queues, and research UI.
- Future-era technologies remain visible as locked previews but cannot be researched or queued before the civilization reaches their era and satisfies prerequisites.
- Apply the same rule to AI and player actions; no bypass through queue advancement or automation.
- Wonder construction requires both its designated era and its technology prerequisite at display, order validation, construction start, and completion.
- Faith and ideology availability is determined by technology prerequisites alone. Era labels and historical dates are descriptive, not additional gates.
- Reconcile the duplicated faith/ideology era metadata so there is one gameplay source of truth: technology prerequisite graph.

### Acceptance
- Tests for direct order, queue, AI, and UI all reject future-era technology.
- A future technology appears as a locked preview but cannot be enqueued.
- Era transition unlocks only eligible technologies and preserves queue behavior.
- Every wonder is unavailable before its designated era even if its technology is already known.
- Every wonder remains unavailable without its required technology even after the era is reached.
- Faith and ideology availability follows prerequisites only, with regression coverage for all definitions.
- No technology, wonder, faith, or ideology can be unlocked by direct state manipulation through an unsupported UI/order path.

---

## ENG-015 — Unified Legacy score, victory continuation, and nuclear diplomacy

**Priority:** P1  
**Owner:** Claude  
**Architecture:** ChatGPT  
**Findings:** F-009, F-010, F-018, F-029; CEO decisions 6–8.

### Scope
1. Create one authoritative Legacy score service combining Military, Economy, and Influence. Overview, Chronicle, victory checks, retirement, and ranking must read the same calculation.
2. Preserve wonder contributions in the authoritative score; score refresh must not overwrite or erase them.
3. Recalibrate victory thresholds using reproducible seeded campaigns and score distributions. Do not hard-code a new threshold based on one sample.
4. Record victory as an achievement/state transition but allow the player to continue the campaign. Add voluntary retirement, final scoring, and ranked Legacy result.
5. Permit conventional war declarations against nuclear powers. Nuclear capability remains a deterrent, not immunity.
6. Add arms-reduction and disarmament diplomacy actions/treaty states. Preserve counter-technology and existing WMD/space catastrophe mechanics.
7. Add the four missing Galactic Operations actions to the territory UI: Orbital Drop, Plasma Barrage, Ion Cannon, Sector Blockade. Gate them by Future era, required technology, valid target, and war state; show resource/eligibility feedback.

### Acceptance
- One score helper is used by every score consumer; same civ/turn gives same values across all screens.
- Wonder reward persists after normal score recomputation and save/load.
- Seeded campaigns show score distributions and threshold calibration rationale.
- Victory screen offers continued play; voluntary retirement produces final Military/Economy/Influence breakdown and rank.
- Conventional declarations are possible regardless of the target's nuclear status, subject to normal diplomacy/war rules.
- Arms-reduction and disarmament actions validate both parties, treaties, war status, and consequences; no free duplicate treaty rewards.
- All four Galactic Operations buttons appear only when eligible and submit valid orders; invalid cases spend no resources.
- WMD and space counter-tech/catastrophe regression suite passes.

---

## ENG-016 — AI strategic parity, identity, and government evolution

**Priority:** P1  
**Owner:** Claude  
**Research and campaign fixtures:** Gemini  
**Independent review:** Grok  
**Findings:** F-012, F-013, F-014, F-015, F-016, F-020; CEO decisions 3–5 and 21.

### Scope
- Broad strategic parity: AI can use legal diplomacy, covert operations, gifts, peace clauses/reparations/territory transfers, faith/ideology changes, government transformations, and all five current victory paths where rational.
- AI uses the same legality, cost, era, and prerequisite rules as players.
- Respect fog of war in planning, threat estimates, targeting, army visibility, map exchange, and strategic evaluation. Map exchange must have a real information effect; do not grant AI omniscient map data.
- Assign a balanced AI personality mix automatically. Keep archetypes recognizable but adapt priorities to context. Do not add a player-facing personality-mix option.
- Difficulty changes decision quality/competence only; no hidden resource or unrestricted intelligence advantages unless separately approved.
- AI actively evaluates government transformations based on personality, stability, technology, resources, threats, and available governments.
- Map every live roster government ID to the intended game government; audit the nine missing/incorrect mappings across the 335-nation roster.
- Ancient-start AI civilizations must receive a foundational people. Prefer historical culture assignments; use capital geography as fallback. Every result must map to one of the six approved groups.
- AI should understand designated narrow strait crossings and the transport-fleet system once ENG-018/019 are integrated.

### Acceptance
- Seeded campaign suite tests low, medium, and full AI nation density across all eight eras.
- AI legal-action parity tests cover covert ops, gifts, peace clauses, faith/ideology, government transformation, and all five victory paths.
- Hidden army and unexplored territory changes do not influence AI decisions before intelligence is obtained.
- Map exchange updates only the information the recipient is entitled to receive.
- Archetypes show distinct priorities while adapting to state; no personality-mix UI is added.
- Government mapping report covers all 335 roster records with no generic fallback caused by a missing ID.
- Every Ancient AI nation receives one of the six foundational groups; historical assignments take precedence over geography fallback.
- No stuck turn, repeated invalid-order loop, or unbounded strategic oscillation in campaign runs.

---

## ENG-017 — Six foundational people gameplay traits

**Priority:** P1  
**Design research:** Gemini  
**Implementation:** Claude  
**Balance/architecture:** ChatGPT  
**CEO authority:** final trait design approval if material balance changes are proposed  
**CEO decision:** 20.

### Scope
Create six distinct, balanced, data-driven gameplay identities:
- Woodland
- Mountain
- Plains
- Coastal
- Desert
- Arctic People

Each group receives a meaningful gameplay bonus set that fits its identity and remains useful across the eight eras. Named cultures/subcultures inherit their foundational group's identity; they do not become a seventh or eighth group.

### Design-first requirements
- Gemini prepares a comparative trait proposal with historical/geographic rationale, gameplay effects, trade-offs, and era scaling.
- Avoid a single universally superior group. Avoid bonuses that become irrelevant after the Ancient Era.
- Separate cultural bonuses from terrain ownership and ordinary civilization traits to prevent double-counting.
- Muse aligns visual identity with the same six groups; art does not define or change gameplay rules.
- No arbitrary numeric balancing in implementation before the proposal and test plan are reviewed.

### Acceptance
- Six groups have unique, documented gameplay effects and no missing group.
- Every roster civilization resolves to exactly one foundational group.
- Subcultures inherit parent-group bonuses without duplicate stacking.
- Tests cover all six groups across early, middle, and late eras and relevant terrain/economic/military contexts.
- Balance report includes sample outcomes and exploit checks.

---

## ENG-018 — Continuous east-west map wrap and designated strait crossings

**Priority:** P1  
**Owner:** Claude  
**Integration:** ChatGPT  
**CEO decisions:** 10 amendment and 16.

### Scope
- Restore seamless east-west camera and rendering wrap.
- Selection, hit-testing, panning, route overlays, ownership borders, map labels, and visible effects must work across the seam.
- Do not change canonical map geometry, territory IDs, political borders, adjacency, or map_data.js.
- Implement a separate, explicit strait-crossing registry keyed to existing territory IDs. Istanbul/Bosporus is a required example. Additional crossings must be geographically justified and individually listed.
- Strait passage is a land-movement exception to transport ships, not a general distance-based rule. Enemy control, war, access rights, and blockades continue to apply as specified by movement rules.
- Keep north-south map limits unchanged unless a separate approved requirement exists.

### Acceptance
- Seam-crossing camera and hit tests are correct at all zoom levels and on Android.
- Selecting territories on either side of the seam resolves the canonical ID.
- No duplicate or missing political borders at the seam.
- Strait registry contains explicit named crossings with valid existing territory IDs; no new territory or adjacency records are introduced.
- AI and player pathfinding agree on legal strait movement.
- Frozen map integrity test remains unchanged and passes.

---

## ENG-019 — Dedicated naval transport fleet system

**Priority:** P1  
**Owner:** Claude  
**Design/research support:** Gemini  
**Integration:** ChatGPT  
**CEO decision:** 10.

### Scope
Implement transport ships/fleets as a real requirement for ordinary army sea crossings:
- Transport capacity and unit/army loading rules.
- Embarkation and disembarkation at valid coastal locations.
- Transport fleet ownership, movement, fuel/supply/upkeep if already supported by the economy model, and loss/destruction.
- Naval escort and enemy interception/blockade rules.
- Prevent armies from crossing ordinary sea zones without available transport capacity.
- Handle interrupted routes, destroyed transports, stranded armies, retreat, and invalid landing targets.
- AI plans transports, escorts, embarkation, amphibious landing, and retreat.
- The only no-transport exception is a CEO-approved, explicitly registered narrow strait crossing under ENG-018.

### Acceptance
- Capacity tests for mixed army compositions and multiple transports.
- Invalid loading, unloading, route, and target orders spend no resources and do not mutate state.
- Enemy fleets/blockades can contest crossings according to the rules.
- Transport loss has deterministic, documented consequences; no army silently teleports to land.
- Save/load preserves embarked state and transport assignment.
- AI can plan and complete legal amphibious operations in seeded campaigns.
- All tests preserve frozen territory geometry and IDs.

---

## ENG-020 — 1.1 battle overview and animated skirmish presentation

**Priority:** P1 / 1.1 requirement  
**Owner:** Claude  
**Art/animation direction:** Muse  
**Research/support:** Gemini  
**Visual QA:** Grok  
**CEO decision:** 2.

### Scope
- Provide a campaign battle overview showing opposing forces, terrain/context, battle stakes, and result summary.
- Provide a separate animated visual skirmish with era-appropriate formations, weapons, armor, effects, and silhouettes.
- Use the actual deterministic battle result as the source of truth. Animation is presentation, not a second combat simulation.
- Cover the eight eras with coherent shared animation rules; no individual-soldier simulation and no separate bespoke engine per era.
- Ensure the animation can be skipped, reduced, or disabled for performance/accessibility without changing battle outcomes.
- Preserve the planned four-phase tactical combat system as a separate epic; do not describe this presentation work as completion of tactical combat.

### Acceptance
- Every battle displays a clear overview and an animated skirmish for supported battles.
- Era-to-art mapping covers all eight eras and both sides.
- Results, casualties, territory ownership, and battle reports match the simulation state exactly.
- Skip/reduced-motion paths preserve identical simulation results.
- Performance tested on representative Android devices; no unbounded animation loop or memory leak.
- Missing art uses a documented era/class fallback rather than broken assets.

---

## ENG-021 — Great Person title and identity resolver

**Priority:** P1  
**Owner:** Claude  
**Research/content support:** Gemini  
**CEO decision:** 14.

### Scope
Titles must resolve from profession/role + historical era + current government type. Preserve each Great Person's experience, attributes, titles, and special abilities. Government changes may affect future title presentation without erasing the person's history or earned abilities. Do not add interpersonal relationships.

### Acceptance
- Title matrix covers every supported profession, era, and government archetype.
- No undefined title or generic fallback for a valid combination unless explicitly designated.
- Save/load preserves identity, experience, attributes, title history, and special abilities.
- Government transformation tests verify correct title updates and historical continuity.
- No relationship, friendship, rivalry, romance, or family mechanic is introduced.

---

## ENG-022 — Continuous authoritative campaign calendar

**Priority:** P1  
**Owner:** Claude  
**CEO decision:** 15.

### Scope
Use one authoritative simulation date. Each completed turn advances by the configured yearsPerTurn. Era transitions are triggered by game progression but never reset, snap, or artificially jump the date. Era start years remain reference data for campaign setup and historical presentation.

### Acceptance
- Turn N date equals campaign start date plus N × yearsPerTurn, subject only to a documented calendar convention.
- Save/load and imported campaigns preserve exact date progression.
- Era transitions do not mutate the calendar independently.
- UI, Chronicle, event timing, and score/history consumers read the same date source.
- No divergence between calendarYears and yearsPerTurn-derived simulation time.

---

## ENG-023 — Diplomatic offer lifetime: 12 turns

**Priority:** P1  
**Owner:** Claude  
**CEO decision:** 9.

### Scope
Set diplomatic offers to remain valid for 12 turns, matching notification retention. Update offer creation, pending state, expiration, AI response, UI countdown/status, and save/load. Expired offers must be clearly marked and cannot be accepted.

### Acceptance
- Offer valid on turns 1–12 according to a documented inclusive counting convention; expires after the 12-turn window.
- Player and AI offers use identical lifetime rules.
- Offers survive save/load with correct remaining lifetime.
- Accepting or rejecting an offer resolves it once; expired offers cannot be accepted.
- Notifications remain visible for 12 turns and clearly distinguish pending, accepted, rejected, and expired.

---

## ENG-024 — Contextual Android Back navigation

**Priority:** P1  
**Owner:** Claude  
**UI support:** Gemini  
**CEO decision:** 17.

### Scope
- During gameplay: open pause/menu overlay.
- In submenus: navigate to the previous screen.
- At the main menu: request exit confirmation.
- Never abandon unsaved campaign progress without warning; flush or verify durable save before exit.
- Prevent double Back events and respect Android lifecycle/background transitions.

### Acceptance
- Device/emulator tests for every screen depth and gameplay state.
- Back during turn resolution cannot interrupt or corrupt the turn.
- Exit confirmation offers safe cancellation.
- No unsaved campaign loss; save failure blocks silent exit and displays a recoverable message.
- Android system Back and visible in-game Back affordances behave consistently.

---

## ENG-025 — Protected milestone saves remain hidden and automatic

**Priority:** P1 policy correction / P2 implementation verification  
**Owner:** Claude  
**UI contract:** Gemini  
**CEO decision:** 18.

### Scope
- Keep milestone saves internally protected and automatically managed.
- Do not add a player-facing milestone list, browse, rename, delete, overwrite, or export section.
- Keep ordinary autosave and manual-save behavior as currently approved.
- Correct any ENG-010/UI requirement that says milestones must be visible.
- Preserve internal milestone records through normal rotation, failed writes, save migration, and recovery.

### Acceptance
- Milestones are created at their defined triggers and remain internal.
- No milestone list or controls appear in the Load UI.
- User actions cannot delete or overwrite protected milestones.
- Autosave/manual slots remain separate and functional.
- Tests cover failed writes, quota, migration, recovery, and save/load.

---

## ENG-026 — Art integration, runtime manifest, and asset-build integrity

**Priority:** P0/P1  
**Owner:** ChatGPT (ENG-011 integration authority)  
**Execution support:** Claude  
**Art approval:** Muse  
**Independent QA:** Grok.

### Scope
- Reconcile PR #20, #21, #23, and #24 exactly as described in MASTER_EXECUTION_PLAN.md.
- Sync PR #20 and #21 from their older base to current main before review/merge.
- Stage 394 verified WO-009/010 images through the existing archive workflow; validate all 334 tech IDs, 30 flags, and 30 emblems.
- Commit the 144 verified city images to PR #23 at manifest paths.
- Coordinate PR #21 and #23 shared map_sprites.js changes; preserve 48 RTK13 sprites, 44 event stills, six-parent city routing, and road progression.
- Keep PR #24 held pending comparison of the 12 proposed illustrations with the 44 delivered event stills.
- Add/strengthen CI asset-manifest scanning for dynamically resolved image, audio, video, and font paths. Validate existence, duplicate IDs, orphan assets, and unresolved runtime references.
- Preserve fallback resolvers until all intended files are staged and verified.
- Never merge stale art branches without reviewing current main differences.

### Acceptance
- Every active runtime asset path resolves in production build.
- Every approved manifest row matches actual file path, dimensions, format, and checksum.
- CI catches a missing dynamically referenced asset.
- No duplicate IDs or conflicting resolver mappings.
- PR #20/#21/#23 validations pass on synchronized branches.
- No unapproved 12-image production is started from PR #24.

---

## ENG-027 — Unit catalog and upgrade relationship audit

**Priority:** P2  
**Owner:** Claude  
**Research/data support:** Gemini  
**Independent review:** Grok  
**CEO decision:** 26.

### Scope
Audit the six pairs:
- Bireme / Bireme Galley
- Quinquereme / Heavy Quinquereme
- Dromon / Fireship Dromon
- Bomb Ketch / Siege Bomb Ketch
- Railway Gun / Railway Siege Gun
- MANPADS Team / MANPADS Air-Defense Team

For each, compare historical identity, role, stats, cost, prerequisites, upgrade path, special abilities, AI usage, and UI presentation. Retain distinct units; consolidate only confirmed functional duplicates after a documented recommendation.

Also classify the 47 units without an explicit upgradesTo link. The other 317 already have explicit links. Mark each remaining unit as terminal, special/no-upgrade, missing link, or data defect; do not add links automatically.

### Acceptance
- Six-pair comparison matrix with evidence and recommendation.
- No unit is removed or merged without a confirmed duplicate case and migration plan.
- 47-unit upgrade classification is complete.
- Upgrade graph has no cycles, dangling IDs, or impossible era jumps.
- Tests cover each changed unit definition and AI/UI references.

---

## ENG-028 — Historical event cadence and long-campaign measurement

**Priority:** P2  
**Owner:** Claude  
**Research/analytics:** Gemini  
**Independent QA:** Grok  
**Finding:** F-024.

### Scope
The current catalog contains 44 historical events with choices and configurable cadence. Measure event frequency, repetition, cooldown, player choice density, and impact over representative seeded campaigns. Do not expand to an 80–120 event target solely because a reviewer suggested it. AI event choice behavior should be assessed and scoped only where it creates a material parity gap.

### Acceptance
- Report event count per 100 turns, event category distribution, repeat interval, and choice completion rate across multiple seeds/eras.
- Identify empty or over-dense campaign periods.
- Confirm stable event IDs, pending choice validation, cooldowns, and Chronicle history.
- Recommend additions/changes only with evidence and explicit content work orders.
- No event catalog expansion before measurement and approval.

---

## TACTICAL-WO-001 — Four-phase tactical combat system (future full-system epic)

**Status:** Planned; design contract now, implementation after the 1.1 overview/skirmish milestone unless the CEO reprioritizes.  
**Architecture:** ChatGPT + Claude  
**Research:** Gemini  
**Combat QA:** Grok  
**Art/animation:** Muse.

### Design contract
- Use a shared deterministic combat framework across all eight eras.
- Tactical battle proceeds through four defined phases; player commands are issued between phases.
- Player can issue commands, delegate to the commander, or observe.
- Preserve the same underlying battle rules and state transitions regardless of presentation mode.
- Do not simulate every individual soldier.
- Do not create separate combat engines for each era.
- Do not add interpersonal relationship mechanics.
- Preserve the campaign overview and animated skirmish as the 1.1 presentation layer.

### Deliverables
- Full phase definitions and allowed commands per phase.
- Command resolution order and deterministic state transitions.
- AI commander/delegation behavior.
- Retreat, morale, terrain, weather, supply, casualties, and post-battle resolution contracts.
- Eight-era content/animation requirements.
- Performance and accessibility design.
- Migration/compatibility plan with the existing campaign battle state.

### Acceptance for design phase
- Complete design specification and data-flow diagram.
- Reconciled with existing military/supply/battle modules.
- No duplicate battle-resolution engine.
- Explicit implementation estimate, dependencies, risks, and staged release plan.
- CEO review before full tactical implementation begins.



## Implementation status — 2026-12-03

| Order | Status | Evidence |
|---|---|---|
| ENG-013 | **Complete** | PR #26, #27, #32 merged; reliability tests passed |
| ENG-014 | **Complete** | PR #30 and #31 merged; reliability tests passed |
| ENG-015 | Ready — next priority | Unified score, victory continuation/retirement, nuclear diplomacy, Galactic Operations |
| ENG-016 | Planned after ENG-015 foundations | AI parity, fog-of-war, transformations, nation mappings |
| ENG-017–028 | Queued by dependency | See work-order scope and master execution sequence |
| TACTICAL-WO-001 | Future design epic | Four-phase tactical combat remains distinct from 1.1 battle presentation |

ENG-012 remains held pending explicit CEO authorization. Existing ENG-001–011 remain integrated and are not reopened.
