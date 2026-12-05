# Honor of Empires — Finalized Engineering Design & Contract Handoff (v1.1)
## ENG-WO-013 through ENG-WO-018 (Post-Phase 1 Queue)

**Package:** Leadership, Governance, Combat & Military Evolution  
**Revision:** v1.1 (Incorporates independent architecture review patches)  
**Prepared for:** ChatGPT (Integration Lead / Architecture Gate) & Claude (Engineering Execution)  
**Independent QA:** Grok (Read-only verification gate)  
**Status:** DESIGN & CONTRACT COMPLETE — Production implementation held until Phase 1 (`ENG-012`) release gate, Open Balance Parameter sign-off, and explicit CEO authorization.

---

## Governance & Protected Constraints
- **Phase 1 Protection:** Do not alter the approved Phase 1 baseline, `map_data.js`, the 807 canonical territories, territory IDs, geometry, borders, or adjacency.
- **Sequencing Protection:** Preserve deterministic turn sequencing, `compareOrders`, and the existing turn coordinator/order pipeline. **Zero autonomous self-firing turn hooks.**
- **Hard Exclusions:** No friendships, rivalries, bonds, relationship networks, interpersonal bonuses, or relationship-driven defections.
- **No Invented Balance Values:** All unresolved numeric rates, frontage caps, XP curves, and combat modifiers remain explicitly `TBD` pending evidence and CEO sign-off (see Appendix A).
- **Canonical 8 Eras Only:** `ANCIENT`, `BRONZE`, `IRON`, `MEDIEVAL`, `RENAISSANCE`, `INDUSTRIAL_WW2`, `MODERN`, `FUTURE`. ("Early Modern" is not a separate era.)
- **Save Compatibility:** All new state containers must be flat, versioned, stable-ID based, and backward-compatible with v1.1 saves.

---

# ENG-WO-013 — Great People Data Model, Experience, Titles & Minor Loyalty
**Owner:** Claude (post-Phase 1 gate) | **Coordinator:** ChatGPT | **Dependency:** `DESIGN-WO-018`

## 1. Character Schema (`great_people_schema_proposal`)
Flat, deterministic, JSON-serializable schema keyed by stable IDs (never display names).

```json
{
  "schemaVersion": "1.0.0",
  "id": "gp_000142",
  "nationId": "nat_roman_republic",
  "displayName": "Marcus Aurelius",
  "portraitAssetKey": "portrait_iron_mediterranean_m_04",
  "originEra": "IRON",
  "status": "ACTIVE",
  "attributes": {
    "leadership": "TBD",
    "administration": "TBD",
    "intelligence": "TBD",
    "diplomacy": "TBD"
  },
  "loyalty": "TBD",
  "experience": {
    "militaryXp": 0,
    "civicXp": 0,
    "diplomaticXp": 0,
    "scholarlyXp": 0,
    "tier": 1
  },
  "specialAbilityIds": ["abil_logistics_master"],
  "activeAppointment": {
    "roleType": "GENERAL",
    "targetEntityId": "army_0019",
    "assignedTurn": 42
  },
  "honoraryTitleIds": ["title_iron_republic_victor"],
  "serviceHistoryCount": 3
}
```

* **Role Enum (`roleType`):** `NATIONAL_LEADER`, `GENERAL`, `GOVERNOR`, `MINISTER`, `DIPLOMAT`, `SCHOLAR`, `RELIGIOUS_LEADER`, `UNASSIGNED`.
* **Status Enum (`status`):** `ACTIVE`, `WOUNDED`, `CAPTURED`, `RETIRED`, `DECEASED`.
* **Repo Audit Note:** Reconcile against existing `GreatPerson` fields and portrait manifests in `main` before coding (`REQUIRES_REPO_AUDIT`).

## 2. Soft Active Cap, Archival Schema & Legacy Migration
* **Soft Active Cap:** Configured via `BALANCE_PARAMS.GP_ACTIVE_CAP_BY_ERA` (`TBD` per era/government). When a nation is at cap, new spawns require retiring/dismissing an active character or waiting for a vacancy.
* **Archival Schema (`CampaignState.greatPeopleArchive`):** Retired or deceased characters are pruned from active turn loops and compressed into an immutable, read-only history entry:
  ```json
  {
    "id": "gp_000142",
    "nationId": "nat_roman_republic",
    "displayName": "Marcus Aurelius",
    "originEra": "IRON",
    "finalRole": "GENERAL",
    "honoraryTitleIds": ["title_iron_republic_victor"],
    "endReason": "RETIRED",
    "endTurn": 88
  }
  ```
* **Recall Rule:** Archived characters are **never recallable** into active service; they exist strictly for historical UI/chronicles.
* **Legacy Save Migration:** If a migrated legacy save exceeds the soft cap, existing active characters are grandfathered in (never silently deleted), and new spawns are paused until attrition/retirement brings the nation below cap.

## 3. Minor Non-Relationship Loyalty (CEO Addendum)
* **Data Scope:** A single lightweight scalar (`loyalty`, range `TBD`) driven strictly by systemic factors: consistent pay/upkeep, national stability, governance/laws, religious/cultural unity, Wonders, honorary titles, and campaign momentum. **Zero interpersonal relationship or bond logic.**
* **Combat Effect (Primary):** Applies a minor modifier (`TBD`) to army morale and the break threshold. High loyalty helps units hold longer (potentially to the last man); low loyalty causes earlier breaks/retreats.
* **Rebel Risk (Secondary):** Only if loyalty falls below a critical floor (`TBD`), a very rare deterministic rebel-risk check (`TBD`) is enabled. Kept minor so it adds strategic tension without derailing campaigns.

## 4. Title Catalog (`title_catalog`)
* **Strict Separation Rule:** Every `FUNCTIONAL` title must map strictly **1:1** to a `roleType` appointment. `HONORARY` titles carry zero authority fields and can never silently grant an office.

| title_id | canonical_era | government_type | display_title | title_type | unlock_eligibility_rule |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `title_anc_tribal_elder` | `ANCIENT` | `TRIBAL` | Clan Elder | `FUNCTIONAL` | Appointed to `GOVERNOR` |
| `title_anc_tribal_spear` | `ANCIENT` | `TRIBAL` | First Spear | `HONORARY` | `militaryXp >= TBD` |
| `title_brz_monarchy_vizier` | `BRONZE` | `MONARCHY` | Royal Vizier | `FUNCTIONAL` | Appointed to `MINISTER` |
| `title_irn_republic_consul` | `IRON` | `REPUBLIC` | Consul | `FUNCTIONAL` | Appointed to `NATIONAL_LEADER` |
| `title_irn_republic_victor` | `IRON` | `REPUBLIC` | Triumphator | `HONORARY` | Major battle victory (`TBD` threshold) |
| `title_med_feudal_duke` | `MEDIEVAL` | `FEUDAL` | Duke | `FUNCTIONAL` | Appointed to `GOVERNOR` |
| `title_ren_monarchy_chancellor` | `RENAISSANCE` | `MONARCHY` | Grand Chancellor | `FUNCTIONAL` | Appointed to `MINISTER` |
| `title_ind_democracy_marshal` | `INDUSTRIAL_WW2` | `DEMOCRACY` | Field Marshal | `FUNCTIONAL` | Appointed to `GENERAL` (`>= TBD` armies) |
| `title_mod_republic_secretary` | `MODERN` | `REPUBLIC` | Cabinet Secretary | `FUNCTIONAL` | Appointed to `MINISTER` |
| `title_fut_technocracy_archon` | `FUTURE` | `TECHNOCRACY` | Sector Archon | `FUNCTIONAL` | Appointed to `GOVERNOR` |

## 5. Experience & Commander Contract
* **Service-Driven XP:** Earned strictly in the track matching active service (`GENERAL` → `militaryXp`, `GOVERNOR`/`MINISTER` → `civicXp`, `DIPLOMAT` → `diplomaticXp`, `SCHOLAR`/`RELIGIOUS_LEADER` → `scholarlyXp`). Progression rates are `TBD`.
* **Interface to `ENG-WO-015`:**
  * *Inputs:* `id`, `attributes.leadership`, `attributes.intelligence`, `loyalty`, `experience.militaryXp`, `experience.tier`, `specialAbilityIds`, `activeAppointment.roleType`.
  * *Outputs:* `battleId`, `outcome`, `xpDelta` (`TBD`), `casualtyStatus` (`UNHARMED`/`WOUNDED`/`CAPTURED`/`KILLED`).
* **UI View Model:** Displays portrait, name, role, active title, experience tier, 4 core attributes, and a compact Loyalty breakdown tooltip. No relationship panels.

---

# ENG-WO-014 — Councils, Governors & Delegated Administration
**Owner:** Claude (post-Phase 1 gate) | **Coordinator:** ChatGPT | **Dependency:** `ENG-WO-013` / `DESIGN-WO-018`

## 1. Jurisdiction, `regionGroupId` Ownership & Zero-Orphan Cleanup
* **Jurisdiction:** A `GOVERNOR` is assigned to either a single `territoryId` or a named `regionGroupId` (collection of owned canonical `territoryId`s) to eliminate 807-territory micromanagement.
* **`regionGroupId` Ownership & Versioning:** `regionGroupId` records are **runtime, player-owned** groupings stored in `CampaignState.governance.regionGroups` (versioned alongside `governanceSchemaVersion`), referencing canonical `territoryId`s. They never mutate `map_data.js`.
* **Zero-Orphan Cleanup Algorithm:** On any territory ownership transfer (`TERRITORY_CAPTURED`, `TERRITORY_CEDED`, `TERRITORY_ANNEXED`), the turn coordinator executes:
  1. Remove `territoryId` from the previous owner's `regionGroups` and any single-territory governor assignment.
  2. Cancel any pending governor orders targeting that `territoryId`.
  3. If a `regionGroup` becomes empty (`territoryIds.length === 0`), automatically unassign its governor (`roleType: "UNASSIGNED"`) and emit a concise `JURISDICTION_LOST` report.
* **Hard Limits:** Governors cannot exceed assigned jurisdiction, allocated budget ceilings from existing budget sliders, or unlocked tech/era/government permissions.
* **Order Pipeline Rule:** Every governor decision emits a standard validated order into the existing turn coordinator. Manual player orders on a territory immediately override and cancel conflicting governor orders for that turn.

## 2. National Priorities & Ministerial Portfolios
* **Priority Directives:** `ECONOMIC_GROWTH`, `MILITARY_BUILDUP`, `INFRASTRUCTURE`, `RESEARCH_FOCUS`, `CULTURAL_DEVELOPMENT`, `DEFENSIVE_FORTIFICATION`, `BALANCED`. Persist across turns until changed.
* **Ministerial Portfolios:** `TREASURY`, `WAR`, `INTERIOR`, `FOREIGN_AFFAIRS`, `SCIENCE`, `CULTURE`—scaling priority efficiency via `administration`/`intelligence` (`TBD`).

## 3. Deterministic Governor Policy & Fallback
1. Filter candidate actions by jurisdiction, tech unlock, and remaining budget.
2. Score actions against active National Priority + Governor `administration` weight (`TBD`).
3. **Deterministic Tie-Break:** Highest score → lowest canonical `territoryId` → lexicographical `actionId`.
4. **Fallback:** Unassigned territories run a stateless "Local Administration" baseline at reduced efficiency (`TBD`).

## 4. Android Zero-Scroll Delegation UI & Tests
* **UI Layout:** Top Bar (Priority chips + Budget summary) | Left Pane (Regions & Ministries list) | Right Pane (Jurisdiction, budget toggle, and Concise Turn Report: `Completed`, `Blocked + Reason`, `Resources Spent`, `Pending Decisions`) | Bottom Dock (`Assign`, `Bulk Delegate`, `Override`, `Close`).
* **Acceptance Tests:** Deterministic replay, territory-loss zero-orphan cleanup, budget-exhaustion `BLOCKED_INSUFFICIENT_FUNDS` reporting, and save/load persistence.

---

# ENG-WO-015 — Deterministic Phased Combat Domain Model & Resolver
**Owner:** Claude (post-Phase 1 gate) | **Coordinator:** ChatGPT | **Dependency:** `DESIGN-WO-019`, `ENG-WO-013`

## 1. Battle State Schema (`battle_state_schema`)
Attaches directly to a canonical `territoryId` or canonical adjacency edge `(territoryA, territoryB)`. No separate battlefield map or per-soldier simulation.

```json
{
  "battleId": "bat_t42_ter104_ter105",
  "locationType": "BORDER_EDGE",
  "territoryId": "ter_105",
  "originTerritoryId": "ter_104",
  "terrainType": "PLAINS",
  "phase": "ENGAGEMENT",
  "turnStarted": 42,
  "lastResolvedTurn": 42,
  "frontageCap": "TBD",
  "attacker": {
    "leadCommanderId": "gp_000142",
    "supportCommanderIds": ["gp_000188"],
    "selectedCommand": "CMD_ATTACK",
    "frontlineUnitIds": ["u_01", "u_02"],
    "reserveUnitIds": ["u_03"],
    "supportDomains": ["ARTILLERY", "AIR"],
    "casualties": { "killed": 0, "wounded": 0 }
  },
  "defender": {
    "leadCommanderId": "gp_000201",
    "supportCommanderIds": [],
    "selectedCommand": "CMD_HOLD",
    "frontlineUnitIds": ["u_10"],
    "reserveUnitIds": [],
    "supportDomains": ["AIR_DEFENSE"],
    "casualties": { "killed": 0, "wounded": 0 }
  },
  "progressRatio": 0.5,
  "visualStateTags": ["CLASHING", "SUPPORT_ARTILLERY", "SUPPORT_AIR"]
}
```

## 2. Four Combat Phases, Multi-Turn Continuation & Order Timing
1. **`ENGAGEMENT`:** Positioning, reconnaissance, ambushes, and opening ranged/artillery/air/carrier strikes.
2. **`MAIN_CONFLICT`:** Frontline clash applying unit tags, counters, terrain, supply, and commander stats.
3. **`MANEUVER`:** Flanking, reserve rotation, tactical abilities, and morale checks.
4. **`RESOLUTION`:** Retreat, surrender, casualty finalization, XP awards, and territory transfer.

* **Multi-Turn Continuation Rule:** Battles are not forced to end in one campaign turn. Each campaign turn resolves a fixed combat cycle (`TBD` phases per turn). Armies take `killed` and `wounded` casualties each cycle, but **continue fighting as long as unit morale remains above `TBD_BREAK_THRESHOLD`** and eligible frontline/reserve units exist.
* **Single Resolution Per Turn:** A battle is strictly forbidden from resolving more than once per campaign turn (`battle.lastResolvedTurn < currentTurn`).
* **Mid-Battle Order Timing:** All player/AI mid-battle commands (`RETREAT`, `FLANK`, reinforcements, stance changes) submitted during Turn $N$'s planning phase apply to Turn $N$'s combat cycle. Any order submitted *after* Turn $N$'s combat cycle has executed is queued strictly for Turn $N+1$.

## 3. Edge-Case Rules (Reinforcements, Peace & Wounded Recovery)
* **Mid-Battle Reinforcements:** Armies arriving in an active battle territory on Turn $N+1$ enter `reserveUnitIds` (never bypassing `frontageCap`) and become eligible to rotate in on the next phase.
* **Mid-Battle Peace Treaty (`ENG-006`):** Signing peace immediately terminates active battles between those nations in `RESOLUTION` with zero further casualties; surviving armies withdraw to the nearest friendly territory.
* **Killed vs. Wounded Recovery:** `killed` is permanent loss; `wounded` is temporary strength reduction. Post-battle, `wounded` automatically recover back into unit strength over `TBD` turns **only while in supply**; out-of-supply wounded convert to attrition losses.

## 4. Frontage, Reserves, Commanders & Loyalty Boundary
* **Frontage:** Driven by canonical `terrainType` (numeric caps `TBD`). Frontline fills deterministically up to `frontageCap`; overflow sits in `reserveUnitIds` and rotates in when frontline units break or are destroyed.
* **Commander Selection:** Lead Commander = highest `roleType` rank → highest `leadership` → highest `militaryXp` → lowest stable `id`. Supporting officers contribute passive modifiers (`TBD`).
* **Explicit Loyalty & Relationship Boundary:**
  * `loyalty` is **never** used in Lead Commander selection ranking.
  * `loyalty` is the **only** personal attribute that modifies unit morale/break thresholds.
  * Zero interpersonal, friendship, rivalry, or bond bonuses exist anywhere in the combat resolver.

## 5. Command Unlock Matrix

| command_id | display_name | earliest_era | unlock_requirement | effect_summary |
| :--- | :--- | :--- | :--- | :--- |
| `CMD_ATTACK` | Attack | `ANCIENT` | Base | Standard offensive stance (`TBD`) |
| `CMD_HOLD` | Defend / Hold | `ANCIENT` | Base | Standard defensive stance (`TBD`) |
| `CMD_RETREAT` | Ordered Retreat | `ANCIENT` | Base | Disengage to adjacent friendly territory (`TBD`) |
| `CMD_FLANK` | Flank | `BRONZE` | Tech/Doctrine `TBD` | Pressures enemy morale/reserves (`TBD`) |
| `CMD_AMBUSH` | Ambush | `IRON` | Tech/Doctrine `TBD` | Opening-phase bonus in Woodland/Mountain (`TBD`) |
| `CMD_BARRAGE` | Bombard / Barrage | `RENAISSANCE` | Artillery tech `TBD` | Amplifies ranged/artillery support (`TBD`) |
| `CMD_COMBINED_ARMS` | Combined Arms Push | `INDUSTRIAL_WW2` | Combined Arms doctrine | Coordinates Land + Air/Artillery support (`TBD`) |
| `CMD_PRECISION_STRIKE` | Precision Strike | `MODERN` | Guided Weapons tech `TBD` | Targets high-value support/command units (`TBD`) |

---

# ENG-WO-016 — Campaign-Map Battle Presentation & Android Panel
**Owner:** Claude (post-Phase 1 gate) | **Coordinator:** ChatGPT | **Dependency:** `ENG-WO-015`, `ART-WO-019/020/021`

## 1. Zoom LOD & Viewport Culling
* **Single Source of Truth:** Pure read-only view layer consuming `ENG-WO-015` `battle_state_schema`. Visual state can never mutate combat math.
* **World Zoom:** Renders **only** a compact **Battle Bubble** (crossed swords, circular progress ring, advantage color). Zero unit animations.
* **Regional Zoom:** Distinguishes attacker/defender army groups using existing unit sprites + lightweight pooled effect overlays driven by `visualStateTags` (`ADVANCING`, `HOLDING`, `CLASHING`, `RETREATING`, `SUPPORT_ARROWS`, `SUPPORT_SIEGE`, `SUPPORT_ARTILLERY`, `SUPPORT_AIR`, `SUPPORT_AA`, `SUPPORT_NAVAL`, `SUPPORT_ORBITAL`).
* **Performance Guard:** Animate only battles intersecting the active camera viewport; disable detailed sprites immediately when zooming out past Regional Zoom (`TBD` measured threshold).

## 2. Android Landscape Zero-Scroll Battle Panel (3-Zone)
* **Zone 1 (Top Info Strip):** Terrain banner | **Adaptive Support Domain Strip** (Ranged/Siege → Artillery → Air/AA → Orbital) | Lead Commander portraits + Support badges + active Command card | Overall Battle Progress bar.
* **Zone 2 (Middle Split):**
  * *Left Column:* Attacker frontline formations (icon, strength bar, morale bar with tap-to-inspect breakdown: *Base + Supply + General + Loyalty + Doctrine*) + bottom **Reserves** tray.
  * *Right Column:* Defender frontline formations + bottom **Reserves** tray.
  * *Center Divider:* Frontage (`Active / Cap`) and Phase indicator.
* **Zone 3 (Bottom Action Dock):** Unlocked Tactical Command buttons (`Attack`, `Hold`, `Flank`, `Retreat`, `Auto-Command`) + Close.

---

# ENG-WO-017 — Land/Naval/Air Roster, Generations, Upgrades & Doctrines
**Owner:** Claude (post-Phase 1 gate) | **Coordinator:** ChatGPT | **Dependency:** `DESIGN-WO-020`, `ENG-WO-015`, `ART-WO-019`

## 1. Shared Data-Driven Unit Schema
All 3 domains (`LAND`, `NAVAL`, `AIR`) across all 8 canonical eras share one lightweight JSON schema:
* Fields: `unitId`, `domain`, `role`, `generation`, `eraGate`, `techUnlockId`, `combatTags`, `stats` (`attack`, `defense`, `morale`, `strength`, `frontage`, `movement`, `supplyNeed`, `fuelNeed` — all `TBD`), `refitUpgradeIds`, `replacesUnitId`, `assetKey`.
* **Sprite Key Convention:** `unit_<domain>_<role>_gen<N>` with dynamic faction tint/emblem overlays. One-off national sprites require written CEO justification.

## 2. Canonical 8-Era Roster Matrix

| canonical_era | land_roles | naval_roles | air_and_ad_roles |
| :--- | :--- | :--- | :--- |
| `ANCIENT` | Levy Infantry, Spearmen, Skirmishers, Chariots | Transport, Galley | — |
| `BRONZE` | Bronze Infantry, Phalanx, Archers, Light Cavalry | War Galley, Trireme | — |
| `IRON` | Heavy Infantry, Legion/Pike, Crossbow, Heavy Cavalry, Catapult | Quinquereme, Assault Transport | — |
| `MEDIEVAL` | Men-at-Arms, Knights, Longbowmen, Trebuchet | Cog, War Galley, Sailing Transport | — |
| `RENAISSANCE` | Musketeers, Pikemen, Dragoons, Field Cannon | Carrack, Galleon, Frigate | — |
| `INDUSTRIAL_WW2` | Riflemen, Mechanized Infantry, Tanks, Field/Heavy Artillery | Ironclad, Dreadnought, Destroyer, Cruiser, Battleship, Submarine, Fleet Carrier, Amphibious Ship | Recon, Piston Fighter, Interceptor, Ground Attack, Tactical/Strategic Bomber, Naval Aircraft, Transport, AA Guns, Radar |
| `MODERN` | Modern Infantry, MBT, IFV, Rocket Artillery, Guided Missiles | Missile Destroyer, Nuclear Submarine, Supercarriers, Amphibious Assault | Jet/Supersonic/Stealth Fighter, Attack Helicopter, Transport Helicopter, Drone, SAM Batteries, Air Defense Network |
| `FUTURE` | Powered Infantry, Hover/Rail Armor, Autonomous Ground | Stealth Warship, Advanced Carrier, Autonomous Naval | Autonomous Fighter/Drone Swarm, Orbital Strike, Advanced Missile Defense |

## 3. Refit Upgrades vs. New Generations & Doctrines
* **Refit Upgrades:** Modify an existing unit in-place (engine, armor, radar, weapons, targeting, ECM) for a cost (`TBD`). Does not change chassis generation.
* **New Generations:** Unlock a new `unitId` with distinct roles/capabilities (piston → jet → stealth; sail → steam; surface → carrier/submarine).
* **Legacy Retention:** Older models remain valid for reserves, patrols, garrisons, and secondary theaters until retired by the player.
* **Doctrines:** Unlock coordination rules and tactical commands (`DOC_DEFENSIVE`, `DOC_MOBILE_WARFARE`, `DOC_COMBINED_ARMS`, `DOC_CARRIER_WARFARE`, `DOC_AIR_SUPERIORITY`), not arbitrary flat stat bonuses alone.
* **Zero-Scroll Recruitment UI:** `Land | Naval | Air` tabs → Role filter → Shows **latest unlocked generation** by default with a compact `[Show Legacy / Reserve]` toggle.

---

# ENG-WO-018 — Cross-System Integration, Save Compatibility & Acceptance
**Owner:** ChatGPT (Architecture/Integration) | **Implementation:** Claude | **Independent QA:** Grok

## 1. Single-Source-of-Truth Ownership
* `ENG-WO-013` → `CampaignState.greatPeople` & `CampaignState.greatPeopleArchive`
* `ENG-WO-014` → `CampaignState.governance` (including `regionGroups`)
* `ENG-WO-015` → `CampaignState.activeBattles`
* `ENG-WO-017` → Static read-only `UNIT_ROSTER` & `DOCTRINES` (aligned with `tech_unlocks.js` & `era_gates.js`)
* `ENG-WO-016` → Pure read-only UI view layer

## 2. Lightweight AI Hooks (`ENG-004` Compatibility)
To preserve fast turn times across 240 nations, AI nations use **stateless deterministic heuristics** (no deep search trees) for:
* Selecting combat commands in `ENG-WO-015` (based on commander `intelligence` + unit tags).
* Assigning Great People to their highest-stat role (`ENG-WO-013`/`014`).
* Maintaining a basic Land/Naval/Air recruitment ratio (`ENG-WO-017`).

## 3. Save Migration, Verification & Merge Sequence
* **Save Migration:** Bump `CampaignState.schemaVersion`; legacy v1.1 saves initialize empty default containers (`greatPeople: {}`, `greatPeopleArchive: []`, `governance: { priorities: [], regionGroups: {} }`, `activeBattles: []`) with zero mutation to territories, armies, or queued orders.
* **Mandatory Verification Gates (Independent QA — Grok):**
  1. `map_data.js` byte-for-byte hash check (807 territories, geometry, adjacency unchanged).
  2. Fixed-seed deterministic replay across governor delegation, multi-turn battles, reserve rotation, and unit refits.
  3. Asset manifest resolver test (zero path guessing; every `assetKey` and `portraitAssetKey` verified).
  4. Measured Android memory/frame-time benchmark for viewport culling and Regional Zoom LOD.
* **Isolated Branch Merge Sequence (Post-Phase 1 Gate & CEO Approval):**
  1. `ENG-WO-013` → 2. `ENG-WO-014` & `ENG-WO-017` (parallel) → 3. `ENG-WO-015` → 4. `ENG-WO-016` → 5. `ENG-WO-018` regression & release sign-off.

---

# Appendix A — Open Balance Parameters Sign-Off Gate
No work order may transition from Design/Contract to production coding until its `TBD` parameters are signed off by the CEO:

| Parameter Group | Work Order | Owner | Target Gate |
| :--- | :--- | :--- | :--- |
| GP attribute ranges, XP rates, tier thresholds, `GP_ACTIVE_CAP_BY_ERA` | `ENG-WO-013` | CEO / Design | Pre-`ENG-WO-013` coding |
| Governor scoring weights, local-admin fallback efficiency | `ENG-WO-014` | CEO / Design | Pre-`ENG-WO-014` coding |
| Terrain frontage caps, morale break threshold, loyalty scalar, rebel floor, wounded recovery turns, combat modifiers | `ENG-WO-015` | CEO / Design | Pre-`ENG-WO-015` coding |
| Regional zoom LOD threshold, viewport cull margin | `ENG-WO-016` | Engineering (Measured) | Android baseline profile |
| Unit stats, refit costs, doctrine modifiers | `ENG-WO-017` | CEO / Design | Pre-`ENG-WO-017` coding |