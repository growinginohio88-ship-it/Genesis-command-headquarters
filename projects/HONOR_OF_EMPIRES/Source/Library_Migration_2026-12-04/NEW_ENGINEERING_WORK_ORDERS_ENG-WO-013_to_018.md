# Honor of Empires — New Engineering Work Orders
## ENG-WO-013 through ENG-WO-018

**Package:** Leadership, Governance, Combat & Military Systems  
**Source package:** `Honor_of_Empires_Leadership_Combat_Military_WO_Package.zip`  
**Status:** Provisional work orders for CEO review only. IDs are provisional pending reconciliation with the live GitHub register. These documents do not authorize implementation, coding, integration, art production, or assignment.

### Governance and approval boundary
- The CEO alone decides whether these work orders are approved, assigned, prioritized, or started.
- The current package is design/specification and audit first. Production implementation remains held until the stated Phase 1 release gate and separate CEO approval.
- Do not alter the approved Phase 1 baseline, the 807-territory map, territory IDs, geometry, borders, or adjacency.
- No friendship, rivalry, bond, relationship-network, relationship bonus, or relationship-driven defection system.
- No invented balance values. Unresolved numerical values remain `TBD` pending evidence and approval.
- Preserve deterministic simulation, stable IDs, save compatibility, Android-first UI constraints, and the existing turn coordinator/order lifecycle.

---

# ENG-WO-013 — GREAT PEOPLE DATA MODEL, EXPERIENCE & TITLES
**Owner:** Claude (engineering, after Phase 1 release gate)  
**Coordinator:** ChatGPT  
**Dependency:** DESIGN-WO-018  
**Status:** READY FOR CONTRACT/DESIGN ONLY; production code held.

## Objective
Define a stable Great Person model supporting military and civilian careers without interpersonal relationship simulation.

## Task breakdown
- T01 Inventory existing Great Person data, portraits, assignments, UI and save serialization. No edits.
- T02 Propose stable-ID character schema and migration/versioning strategy.
- T03 Define attributes: Leadership, Administration, Intelligence, Diplomacy, Experience, Special Abilities. Identify any existing attributes to reuse rather than duplicate.
- T04 Define role/appointment model: national leader, general, governor, minister, diplomat, scholar, religious leader and other already-approved roles.
- T05 Define experience sources by actual service/responsibility; do not invent progression rates.
- T06 Define title catalog keyed by canonical era + government type + achievement/office conditions. Separate honorary titles from functional appointments.
- T07 Define commander selection inputs and outputs for ENG-WO-015.
- T08 Define UI view model for portrait, name, role, title, experience and relevant attributes; avoid relationship panels.
- T09 Define save/load compatibility, stable IDs and deterministic state updates.
- T10 Produce examples across all eight eras and several government types.

## Hard exclusions
No friendships, rivalries, bonds, relationship networks, interpersonal bonuses or relationship-driven defections. Loyalty is unresolved and must not be implemented until its scope is explicitly decided.

## Inputs
- Approved 0.1 Architecture Baseline.
- Existing Great Person data/code and portrait manifests from the exact active source branch.
- Existing government and canonical era definitions.
- Current approved Art Bible/portrait assets.

## Outputs
- `great_people_schema_proposal.md`
- `title_catalog.csv` (era, government, title, type, unlock/eligibility rule, source/status)
- `experience_rules_proposal.md`
- `commander_contract.md`
- `save_migration_notes.md`
- Read-only inventory and exact input/output manifests.

## Acceptance
- Stable IDs; no display-name identifiers.
- No duplicate character attributes or role systems without documented reason.
- Era and government are both represented in title eligibility.
- Honorary title cannot silently grant an office.
- Relationship fields/bonuses absent.
- Schema is deterministic and serializable.
- All unresolved numeric values marked TBD, not guessed.

---

# ENG-WO-014 — COUNCILS, GOVERNORS & DELEGATED ADMINISTRATION
**Owner:** Claude (engineering, after Phase 1 release gate)  
**Coordinator:** ChatGPT  
**Dependency:** ENG-WO-013 / DESIGN-WO-018  
**Status:** READY FOR CONTRACT/DESIGN ONLY; production code held.

## Objective
Specify delegation suitable for an 807-territory mobile grand-strategy campaign. Player sets priorities and budgets; assigned governors/ministers execute within explicit limits.

## Task breakdown
- T01 Inventory existing realm, territory, city, government, assignment, slider and AI systems.
- T02 Define council cadence and national-priority order model; do not alter campaign turn ordering.
- T03 Define governor jurisdiction and assignment scope using existing territory/city ownership structures.
- T04 Define priority and budget inputs, authority limits and player override behavior.
- T05 Define governor decision policy, deterministic tie-breaking requirements and fallback when no qualified person exists.
- T06 Define ministerial portfolios and national-level assignments.
- T07 Define concise reports: completed, blocked, resources consumed, changes and pending decisions.
- T08 Define UI flow and Android-friendly bulk delegation; no 807-territory manual assignment requirement.
- T09 Define AI workload/performance bounds and deterministic replay requirements.
- T10 Specify tests for delegation, invalid assignments, conquered/lost territories and save/load.

## Inputs
- ENG-WO-013 character/appointment contract.
- Existing government, realm, territory and city data.
- Approved 0.1 turn lifecycle and order model.
- Existing budget sliders and AI behavior, if present.

## Outputs
- `governance_assignment_contract.md`
- `governor_policy_spec.md`
- `council_priority_model.md`
- `delegation_ui_wireframe.md`
- `determinism_and_test_plan.md`

## Acceptance
- Player can delegate broad territorial work without micromanaging every territory.
- Governors cannot exceed assigned jurisdiction, available resources or government authority.
- Decisions are deterministic under the same state/input.
- Player overrides and reports are clear.
- No autonomous self-firing turn hooks; all actions enter the approved coordinator/order pipeline.
- No relationship/bond logic.

---

# ENG-WO-015 — DETERMINISTIC PHASED COMBAT DOMAIN MODEL & RESOLVER
**Owner:** Claude (engineering, after Phase 1 release gate)  
**Coordinator:** ChatGPT  
**Dependencies:** DESIGN-WO-019; ENG-WO-013 commander contract. ENG-WO-017 must later conform to the common combat tags defined here; final balance binding waits for the roster.  
**Status:** SPECIFICATION FIRST; no production implementation.

## Objective
Define one lightweight deterministic combat resolver attached to existing territory/border geography. No separate tactical map or soldier simulation.

## Task breakdown
- T01 Inventory current armies, units, territory adjacency, terrain, supplies, orders, combat and turn pipeline.
- T02 Define battle identity/location: territory battle or border-edge battle; stable IDs and lifecycle.
- T03 Define battle state and serialization, including phase, participants, frontline, reserves, commanders, support, orders and results.
- T04 Define four phases: Engagement, Main Conflict, Maneuver, Resolution; permit early conclusion for small battles only through explicit deterministic rules.
- T05 Define command selection between phases: Attack, Defend/Hold initially; later formations, Flank, Ambush, Barrage, Retreat, air/naval coordination and advanced tactics gated by technology/doctrine.
- T06 Define terrain-dependent frontage using existing terrain taxonomy. Do not invent numeric frontage values; expose balance parameters.
- T07 Define active formations and reserve rotation rules, including broken/retreated units.
- T08 Define lead/support commander selection using authority, leadership and approved stats; exclude relationship bonuses.
- T09 Define common unit stats/tags and domain support interface with ENG-WO-017.
- T10 Define deterministic casualty, morale, supply, retreat, surrender and territory consequence calculations. All numeric formulas require evidence/balance sign-off.
- T11 Define battle continuation across campaign turns as an unresolved design decision, including save/load and no double-resolution.
- T12 Define simulation-only test fixtures, replay determinism and invariants.

## Outputs
- `battle_state_schema.md`
- `combat_phase_contract.md`
- `command_unlock_matrix.csv`
- `frontage_and_reserve_rules.md`
- `commander_selection_contract.md`
- `combat_resolution_proposal.md`
- `combat_test_vectors.json`
- `save_lifecycle_notes.md`

## Acceptance
- Same canonical state + same inputs = same results.
- Visual animations never affect outcomes.
- No per-soldier strategic simulation.
- 807 territory map/IDs/geometry remain untouched.
- Battle state attaches to territory or canonical adjacency edge.
- Frontage and reserve behavior are deterministic and comprehensible.
- Tech unlocks commands progressively from basic attack/defend to advanced tactics.
- No relationship/bond calculations.
- All unknown formula values remain explicit TBD parameters pending approval.

---

# ENG-WO-016 — CAMPAIGN-MAP BATTLE PRESENTATION & ANDROID PANEL
**Owner:** Claude (engineering, after Phase 1 release gate)  
**Coordinator:** ChatGPT  
**Dependencies:** ENG-WO-015 battle state contract; ART-WO-019 inventory; ART-WO-020/021 pilot assets.  
**Status:** UI/data contract and isolated prototype only until Phase 1 gate.

## Objective
Represent battles on the existing 807-territory map with zoom-dependent detail and a compact Hearts of Iron-inspired battle panel.

## Task breakdown
- T01 Audit map renderer, zoom thresholds, hit testing, viewport culling and current army/ship sprites.
- T02 Specify world zoom: compact battle bubble only, no detailed animation.
- T03 Specify regional zoom: distinguish attacker/defender army groups and render lightweight skirmish state.
- T04 Specify battle bubble selection and panel open/close behavior without changing map geometry or camera contracts.
- T05 Define Android landscape zero-scroll three-zone panel: top info/support/commander/progress; middle attacker/defender formations + reserves; bottom command dock.
- T06 Define responsive minimum device viewport and fallback when space is constrained.
- T07 Define visual state tags consumed from combat state (e.g. advancing, holding, clashing, retreating; support effects such as arrows, artillery, aircraft, naval fire, lasers).
- T08 Define LOD and performance: animate only visible/near-viewport battles; disable detailed sprites outside regional zoom; pause/simplify background battles.
- T09 Define accessibility/readability, faction tint/emblem overlay and selection states.
- T10 Produce isolated clickable prototype only after design approval; no production map integration in this WO.

## Outputs
- `battle_map_view_model.md`
- `battle_bubble_spec.md`
- `android_landscape_battle_panel_wireframe.md`
- `zoom_lod_and_culling_contract.md`
- `visual_state_tag_contract.md`
- isolated UI prototype and screenshots (if separately authorized).

## Acceptance
- No separate battlefield map.
- World view remains legible and inexpensive.
- Regional view differentiates army groups without per-soldier simulation.
- Battle panel has no vertical scrolling at target Android landscape viewport.
- Same battle state powers map animation and battle panel.
- Visual-only state cannot mutate combat results.
- Exact viewport and performance thresholds measured, not invented.

---

# ENG-WO-017 — LAND/NAVAL/AIR ROSTER, GENERATIONS, UPGRADES & DOCTRINES
**Owner:** Claude (engineering, after Phase 1 release gate)  
**Coordinator:** ChatGPT  
**Dependencies:** DESIGN-WO-020; ENG-WO-015 common combat tags; ART-WO-019 inventory.  
**Status:** Data contract and roster audit first; no mass content coding before roster approval.

## Objective
Create a broad, differentiated, data-driven military roster across exactly eight canonical eras and three domains.

## Canonical eras
Ancient; Bronze; Iron; Medieval; Renaissance; Industrial/WW2; Modern; Future. "Early Modern" is not a separate era.

## Task breakdown
- T01 Inventory current unit definitions, tech IDs, era gates, unit art and recruitment UI.
- T02 Define common schema: stable ID, domain, role, generation, era gate, combat tags, attack, defense, morale/organization, strength, frontage, movement, supply/fuel needs, support relationships, upgrade path, replacement model and asset key. Confirm existing naming/data conventions before finalizing.
- T03 Define Land role taxonomy and identify current roster gaps.
- T04 Define Naval roster and distinct roles: transport, galley/warship, sailing combatants, steam/ironclad, battleship/cruiser/destroyer, submarine, carrier, amphibious ship, modern missile/escort and Future variants as era appropriate.
- T05 Define Air roster and distinct roles: reconnaissance, fighter, interceptor, ground attack, tactical/strategic bomber, naval aircraft, transport, helicopter and drone/autonomous variants where era appropriate.
- T06 Define artillery and air-defense progression: field/heavy/rocket artillery, AA guns, radar, SAM, missile defense and Future systems.
- T07 Separate refit upgrades (engine, armor, radar, weapons, targeting, range, countermeasures) from new generations/models (piston-to-jet, conventional-to-stealth, sail-to-steam, surface fleet-to-carrier/submarine).
- T08 Define replacement and legacy-equipment retention: old models may remain for reserve, patrol, secondary theater or low-threat duties.
- T09 Define doctrine framework and its effect on unit coordination/available tactics; avoid arbitrary flat bonuses as the sole effect.
- T10 Define recruitment UI: Land/Naval/Air tabs → role → latest unlocked generation by default → compact older/reserve toggle. Zero-scroll landscape requirement.
- T11 Define data-driven content files and compatibility with `tech_unlocks.js` and `era_gates.js`; no new era IDs.
- T12 Define sprite key convention class+generation with faction tint/emblem overlays; one-off national sprite requires written justification.
- T13 Produce roster CSV with every proposed unit mapped to era, role, generation, tech unlock and art status.

## Outputs
- `unit_schema_contract.md`
- `unit_roster_eight_eras.csv`
- `upgrade_vs_generation_rules.md`
- `naval_air_roster_spec.md`
- `doctrine_matrix.csv`
- `recruitment_ui_spec.md`
- `asset_key_contract.md`

## Acceptance
- Three domains are distinct and strategically useful.
- Ship and aircraft roles are differentiated, not generic stat upgrades.
- Canonical eight eras only.
- Refit and new-generation semantics are separate.
- Tech IDs and era gates remain aligned.
- No duplicate unit IDs or asset keys.
- Recruitment UI can present a large roster without scrolling through one flat list.
- Data schema remains lightweight and shared by all eras/domains.

---

# ENG-WO-018 — CROSS-SYSTEM CONTRACT, SAVE COMPATIBILITY & ACCEPTANCE
**Owner:** ChatGPT (architecture/integration plan); Claude (implementation after release gate); Grok (independent review).  
**Dependencies:** ENG-WO-013 through ENG-WO-017; CEO approval; Phase 1 release gate.  
**Status:** PLANNING ONLY.

## Objective
Ensure leadership, governance, combat, unit progression, UI and art assets connect without destabilizing the existing game.

## Task breakdown
- T01 Build a cross-system dependency graph and single-source-of-truth contract.
- T02 Audit CampaignState schema and define versioned additions/migration; preserve existing saves.
- T03 Confirm all simulation updates enter the approved coordinator/turn lifecycle; no self-firing hooks.
- T04 Confirm deterministic replay across commanders, AI choices, battle phases, reserve rotation and unit upgrades.
- T05 Define map integration tests proving 807 territory IDs, geometry and adjacency unchanged.
- T06 Define art manifest validation and asset resolver contract; no path guessing.
- T07 Define Android memory/atlas budget using measured baseline; viewport culling and LOD tests.
- T08 Define regression tests, performance tests and battle UI usability checks.
- T09 Define migration/rollback plan and isolated branch merge sequence.
- T10 Produce integration checklist and release recommendation.

## Acceptance
- Phase 1 baseline untouched until separate approval.
- All schemas versioned and stable-ID based.
- Existing saves remain readable or have an approved migration.
- Deterministic results reproduced from fixed test fixtures.
- 807-territory map invariants pass.
- No missing asset references; every asset path resolves via manifest.
- Measured Android memory/performance evidence exists.
- No prototype promoted without CEO approval.