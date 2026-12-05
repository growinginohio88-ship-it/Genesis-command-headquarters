# Grok Engineering Work Orders — Honor of Empires 1.1

# Grok assignment register — scoped engineering handoff
**Status:** Assigned to Grok by CEO request, 3 December 2026  
**Baseline:** `568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0`

| Work order | Scope | Mode |
|---|---|---|
| ENG-016 | Non-military AI parity, fog-of-war, government evolution | Implement |
| ENG-017 | Six foundational people traits | Proposal first; CEO approval before material effects |
| ENG-018 | East-west wrapping and strait metadata | Implement map/presentation layer only |
| ENG-021 | Civilian Great Person titles | Implement civilian resolver only |
| ENG-022 | Continuous calendar | Implement |
| ENG-023 | Diplomatic offer lifetime | Implement |
| ENG-024 | Contextual Android Back | Implement |
| ENG-025 | Internal milestone save policy | Implement |
| ENG-026 | Runtime asset manifest/build integrity | Implement |
| ENG-028 | Event cadence | Read-only audit/report |

## Held by ChatGPT
ENG-015D, ENG-019, ENG-020, ENG-027 and all military system work. ENG-012 remains held pending explicit CEO authorization.

## Notes
This register is a routing/ownership record for this handoff only. It does not change the master work-order registry or authorize work outside the listed scopes.


# Shared engineering contract
- Start from current `main`, record exact SHA, and branch; no direct commits to `main`.
- Declare exact writable files before coding and avoid shared-file collisions.
- Frozen: `map_data.js`, canonical 807-territory IDs/geometry/borders/adjacency, `compareOrders`, and turn-order/tie-break policy.
- Protected without separate approval: `orders.js`, `systems.js`, `core/game_core_shell.js`.
- Preserve deterministic behavior and existing saves; schema changes require versioned migration tests.
- No broad redesign, balance overhaul, or unsupported numeric tuning.
- No military-system edits or military work-order execution.
- Every PR must include code/tests where applicable, exact commands/results, changed-file manifest, manual verification, save compatibility, limitations, and rollback.



---

# ENG-016 — NON-MILITARY AI STRATEGIC PARITY, FOG-OF-WAR & GOVERNMENT EVOLUTION
**Priority:** P1  
**Execution:** Grok — scoped implementation  
**Baseline:** Current `main`; documented baseline `568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0`

## Objective
Make the existing AI behave consistently with player-facing rules and information limits in diplomacy, governance, research, covert operations, and strategic decision-making, without taking over military AI or inventing a new AI architecture.

## Scope
- Audit existing AI decision paths and legality checks before changing them.
- Ensure AI decisions use the same public legality/availability rules as the player.
- Prevent fog-of-war leakage for territories, armies, resources, and diplomatic intelligence.
- Keep personality archetypes recognizable while allowing context-sensitive adaptation.
- Evaluate government transformations using personality, stability, technology, available options, and strategic conditions.
- Improve use of diplomacy, covert operations, gifts, peace clauses, map exchange, faith/ideology, and non-military victory paths where legal.
- Ensure roster nations resolve to valid governments and one of the six foundational people groups.
- Add deterministic explanations/diagnostics to tests or debug output where useful; do not expose developer diagnostics as intrusive player UI.

## Military exclusion
Do not implement or rebalance military recruitment, army composition, war planning, tactical combat, military logistics, naval transport, air operations, unit upgrades, doctrines, or military victory behavior. Do not edit military AI paths while ChatGPT is completing those systems. If a non-military AI task depends on one of these paths, document the dependency and stop at a clean interface.

## Acceptance
- Paired player/AI legality tests for assigned non-military actions.
- Fog-of-war leakage tests for assigned information channels.
- Seeded tests across Low/Medium/Full AI density and all eight eras, scoped to non-military behavior.
- Government-change decisions prove eligibility, trigger, and outcome.
- No player-facing personality-mix selector.
- Same seed/state/input produces reproducible decisions.
- No changes to protected central orchestration files without separate authorization.

## Deliverables
Implementation PR, tests, decision-path notes, fog-of-war test matrix, and known gaps.


---

# ENG-017 — SIX FOUNDATIONAL PEOPLE GAMEPLAY TRAITS
**Priority:** P1  
**Execution:** Grok — proposal and evidence first; implementation of material effects requires CEO approval.

## Objective
Define six distinct, balanced, data-driven gameplay identities for the six foundational people groups: Woodland, Mountain, Plains, Coastal, Desert, and Arctic People. Named cultures remain subcultures and must map to one of these six groups.

## Scope
- Audit current civilization-to-people assignments and existing trait systems.
- Propose one coherent trait package for each foundational group.
- Prefer historical/cultural grounding; use geography as fallback where historical evidence is insufficient.
- Define intended benefits, tradeoffs, interactions, and possible exploits.
- Keep traits data-driven and compatible with existing civilization metadata.
- Validate every civilization mapping; do not create additional foundational groups.

## Military exclusion
Do not define or implement combat bonuses, unit-stat modifiers, military recruitment effects, naval/air bonuses, or combat doctrines. Those are reserved for ChatGPT's military-system work. Flag any trait concept that would materially affect military balance for CEO review instead.

## Approval gate
First deliver a written proposal and comparative balance methodology. Do not code material trait effects until the CEO approves the design and the relevant numerical values.

## Acceptance
- Exactly six foundational groups.
- Every roster civilization maps to one valid group.
- Named cultures remain subcultures.
- Each proposed trait has rationale, benefit, tradeoff, interaction notes, and exploit review.
- No arbitrary numeric effects are implemented before approval.
- Comparative evidence is reproducible and clearly distinguishes measured results from hypotheses.

## Deliverables
Trait proposal, civilization mapping audit, interaction/exploit matrix, seeded comparison plan, and CEO decision list.


---

# ENG-018 — EAST-WEST WRAPPING & EXPLICIT STRAIT METADATA
**Priority:** P1  
**Execution:** Grok — map/camera/path presentation scope only  
**Dependency:** Current map renderer and movement/path interfaces

## Objective
Restore continuous east-west wrapping for the existing world presentation and define explicit strait metadata without changing canonical geography.

## Scope
- Audit camera, renderer, labels, hit-testing, selection, and route presentation for seam behavior.
- Implement continuous east-west camera/rendering wrap where currently missing or inconsistent.
- Ensure selection and hit-testing resolve the correct canonical territory across the seam.
- Define explicit strait-link metadata as a separate, additive data layer (for example, the Bosporus) with stable IDs and validation.
- Keep route display consistent across the horizontal seam.
- Add invariants proving the canonical map remains unchanged.

## Military/transport exclusion
Do not implement transport fleets, embark/disembark, amphibious planning, naval blockades, army sea-crossing rules, or military movement behavior. Do not decide which military units may cross a strait. Provide metadata/interface only; ChatGPT owns transport and military movement rules under ENG-019 and the military workstream.

## Hard constraints
- Do not modify `map_data.js`, canonical territory IDs, geometry, borders, coordinates, or adjacency.
- No replacement map, regenerated polygons, or topology rewrite.
- Preserve vertical movement limits and current map coordinate conventions.

## Acceptance
- Camera can cross the east-west seam continuously.
- Labels, selection, and hit-testing remain correct at the seam.
- Route visualization does not break at the seam.
- Strait metadata is explicit, validated, and separate from canonical adjacency.
- Canonical map checksums, IDs, geometry, borders, and adjacency remain unchanged.
- No transport or military movement rules are changed.

## Deliverables
Map-wrap implementation PR, strait metadata schema/example, seam test fixtures, invariant report, and manual QA steps.


---

# ENG-021 — CIVILIAN GREAT PERSON TITLE RESOLVER
**Priority:** P2  
**Execution:** Grok — civilian title resolution only

## Objective
Ensure Great Person display titles reflect profession, historical era, and government type while preserving existing character identity and progression.

## Scope
- Audit current Great Person definitions, title strings, government metadata, era metadata, and save serialization.
- Implement or specify a data-driven title resolver keyed by profession, canonical era, and government type.
- Preserve stable identity, XP, attributes, existing special abilities, and appointments.
- Separate honorary titles from functional offices.
- Cover civilian professions such as governor, minister, diplomat, scholar, administrator, religious leader, and other existing non-military roles.
- Ensure title changes do not reset or mutate character progression.

## Military exclusion
Do not change general/commander titles, command eligibility, military attributes, battle bonuses, commander selection, or any ENG-013/015 military-facing contracts. Preserve existing military title behavior and report any mismatch for ChatGPT.

## Hard exclusions
No friendship, rivalry, bond, relationship-network, interpersonal bonus, or relationship-driven defection mechanics.

## Acceptance
- Title resolution matrix covers supported civilian professions across canonical eras and government types.
- Stable IDs are used; display names are never identifiers.
- Honorary title does not silently grant an office.
- Existing Great Person state survives title changes and save/load.
- Deterministic tests cover fallback behavior for missing metadata.

## Deliverables
Civilian title catalog, resolver implementation PR, matrix tests, save/load compatibility report, and unresolved-title list.


---

# ENG-022 — CONTINUOUS AUTHORITATIVE CALENDAR
**Priority:** P1  
**Execution:** Grok — implementation

## Objective
Maintain one authoritative simulation calendar in which every campaign turn advances according to the configured `yearsPerTurn`, with no date reset or discontinuity at era transitions.

## Scope
- Identify all current date sources, year labels, era-transition code, event timestamps, UI displays, and save fields.
- Establish one canonical simulation date source.
- Ensure each completed turn advances exactly once by the configured `yearsPerTurn`.
- Remove or reconcile era-transition date resets/jumps where confirmed.
- Ensure events, UI, saves, and simulation read from the same date source.
- Preserve the intended historical calendar behavior; do not change the campaign pace or era lengths without evidence and CEO approval.

## Acceptance
- Long-run tests cross every era boundary without date discontinuity.
- Each turn advances exactly once.
- UI, event records, save/load, and simulation agree on the same date.
- Legacy saves load with a documented migration or unchanged schema where possible.
- Deterministic replay yields identical dates.

## Deliverables
Calendar source-of-truth note, implementation PR, era-boundary tests, migration note, and before/after examples.


---

# ENG-023 — DIPLOMATIC OFFER LIFETIME
**Priority:** P2  
**Execution:** Grok — implementation

## Objective
Align diplomatic offer validity with the established 12-turn notification retention period.

## Scope
- Audit offer creation, expiry, AI response, status/countdown UI, and save/load.
- Ensure offers remain actionable for the intended 12-turn window.
- Ensure expiry is applied consistently and deterministically.
- Ensure AI responses cannot accept or reject already-expired offers.
- Preserve existing diplomatic terms and negotiation logic; do not redesign diplomacy.

## Acceptance
- Boundary tests cover turns 11, 12, and 13.
- No offer expires early or remains actionable after expiry.
- UI status/countdown agrees with simulation state.
- Save/load preserves remaining offer lifetime.
- Existing diplomatic offer types remain compatible.

## Deliverables
Implementation PR, lifecycle tests, UI verification notes, and save compatibility statement.


---

# ENG-024 — CONTEXTUAL ANDROID BACK BEHAVIOR
**Priority:** P1  
**Execution:** Grok — implementation

## Objective
Make Android system Back behavior context-aware and consistent with the game's navigation hierarchy without losing campaign progress.

## Required behavior
- During active gameplay: open the pause/menu layer.
- Inside a submenu: return to the previous screen.
- At the main menu: request exit confirmation.
- Never silently discard unsaved campaign progress.

## Scope
- Audit current Android/Capacitor Back handling and in-game navigation stack.
- Implement one predictable Back policy shared by system Back and the visible UI Back control where appropriate.
- Prevent double navigation, duplicate dialogs, and accidental turn advancement.
- Add unsaved-progress protection using the existing save-state model.
- Ensure nested menus and overlays resolve in the correct order.

## Acceptance
- Device Back and UI Back behave consistently.
- Gameplay opens pause/menu.
- Submenus return exactly one level.
- Main-menu exit requires confirmation.
- Unsaved campaign progress is protected.
- Android emulator/device tests show no double navigation or lost state.

## Deliverables
Implementation PR, navigation test matrix, Android manual test steps, and evidence.


---

# ENG-025 — INTERNAL MILESTONE-SAVE POLICY & RECOVERY
**Priority:** P1  
**Execution:** Grok — implementation within the approved hidden/internal policy

## Objective
Keep milestone saves as internal recovery checkpoints managed automatically by the game, separate from player-facing manual save slots.

## Required policy
- Milestone saves are hidden/internal and automatically managed.
- Do not add player-facing milestone browse, load, export, or delete controls.
- Preserve three rotating autosaves and ten manual save slots.
- Maintain reliable recovery behavior without exposing internal checkpoint complexity to players.

## Scope
- Audit milestone creation, rotation, retention, save quota, corruption detection, recovery, and existing Load UI.
- Ensure milestone checkpoints are written and rotated predictably.
- Ensure recovery chooses a valid checkpoint safely and never silently overwrites a valid manual save.
- Document precedence between manual saves, autosaves, and internal milestones.
- Preserve existing save compatibility; version any required migration.

## Acceptance
- Internal milestone creation/rotation/recovery tests pass.
- UI audit confirms no player-facing milestone controls.
- Three autosaves and ten manual slots remain intact.
- Corrupt/incomplete checkpoint recovery is deterministic and safe.
- Save quota and fallback behavior are documented.
- Existing saves remain readable or have an approved migration.

## Deliverables
Implementation PR, save lifecycle diagram, recovery test matrix, quota policy, and migration/rollback note.


---

# ENG-026 — RUNTIME ASSET MANIFEST & BUILD INTEGRITY
**Priority:** P0/P1  
**Execution:** Grok — implementation; coordinate with current art staging

## Objective
Create an authoritative build-time/CI check for every runtime asset referenced by the game, including dynamically resolved assets that ordinary static scans can miss.

## Scope
- Inventory current image, sprite, audio, video, font, and other runtime asset resolvers.
- Create or maintain a machine-readable runtime asset manifest.
- Validate exact path, stable asset ID/key, expected dimensions, format, and hash where available.
- Include dynamically constructed paths and resolver fallbacks in validation.
- Detect missing, duplicate, malformed, and unreferenced runtime assets.
- Ensure source masters, contact sheets, and review exports are not accidentally included in the Android runtime bundle.
- Coordinate with the active art integration/staging work; do not overwrite or rebase another agent's unmerged asset work.

## Acceptance
- CI/build reports missing, duplicate, malformed, and unreferenced runtime assets.
- Dynamic resolver paths are represented and tested.
- Runtime paths resolve exactly on case-sensitive environments.
- Source/master/review-only files are excluded from runtime output.
- Manifest changes are deterministic and reviewable.
- Existing fallback behavior remains until replacement assets pass build and smoke tests.

## Deliverables
Manifest schema/file, scanner/check command, CI integration PR, report format, test fixtures, and runtime size delta.


---

# ENG-028 — EVENT CADENCE & CAMPAIGN EVIDENCE AUDIT
**Priority:** P2  
**Execution:** Grok — read-only audit/report; no content changes

## Objective
Measure event frequency and distribution across seeded campaigns and eras to identify repetition, dead-end chains, event spam, long droughts, and relevance problems.

## Scope
- Inventory event definitions, triggers, prerequisites, cooldowns, chains, and era eligibility.
- Run reproducible seeded campaigns using existing supported test tools.
- Record event frequency by era, event category, campaign length, and seed.
- Identify duplicate/redundant events, unreachable events, dead-end chains, excessive repeats, and droughts.
- Distinguish code defects from design preferences.
- Recommend changes only where supported by measured evidence.
- Do not impose an unsupported target such as 80–120 events.

## Exclusions
- No event content edits.
- No frequency/cooldown/trigger changes.
- No military-event redesign or new military event content.
- No changes to event artwork or newspaper presentation.

## Acceptance
- Report lists exact build/commit, seeds, campaign lengths, test commands, and sample size.
- Frequency distributions and repeat/drought evidence are reproducible.
- Every recommendation cites the relevant data.
- No unsupported event-count target is asserted.
- No code/data changes are made.

## Deliverables
Event inventory, reproducible cadence report, severity-ranked findings, and concise CEO decision list.
