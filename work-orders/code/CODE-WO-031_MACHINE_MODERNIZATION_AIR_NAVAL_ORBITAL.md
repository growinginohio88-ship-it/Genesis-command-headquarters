# CODE-WO-031 — Machine Modernization, Air, Naval and Orbital Combat Depth

| Field | Value |
|---|---|
| WO ID | CODE-WO-031 (child of CODE-WO-009 Military Simulation) |
| Status | Ready to Assign |
| Requested by | Mark (CEO), 2026-12-13 |
| Prepared by | Claude, tactical battle review |
| Depends on | PR #168 (technology overmatch, `OVERMATCH` table, `vsCivId` plumbing). Merged 2026-12-13. |
| Reference prototype | `work-orders/code/CODE-WO-031_reference_prototype.patch`. A partial, untested draft that applies on top of #168. It is a starting point, not a finished delivery. See section 9. |
| Out of scope | Tactical battle presentation (`ui/tactical_visual.js`), Great People portraits, unit art. |

## 1. CEO direction (verbatim intent)

1. "Machines like tanks, planes, ships and artillery should have their own upgrades as well. Flesh this out."
2. "Close [air] combat can aid as a support if air superiority is in their favor. Increasing to 40? With the right tech and improvements."
3. "Navies have their own abilities and capabilities, especially in later eras."
4. "Orbital phase works. Could include an orbital supremacy mini system for space supremacy, acting like a secondary 'air' bonus."
5. "Review all strategy games and consider solutions that suit our game."
6. Standing design rule: penalties never just punish, and every disadvantage has several counters (government, laws, decisions, tech, faith, Great People, infrastructure).
7. Earlier in the same review, Mark said yes to applying technology overmatch to air (biplanes must not tie stealth fighters).

## 2. What exists today (verified in code, 2026-12-13)

| Area | Current behaviour | Where |
|---|---|---|
| Equipment | One generic Bronze/Silver/Gold weapons-and-armour tier per army, the same for swordsmen and tanks. | `sim/military_xp.js` `EQUIP_TIERS`, `rearm_army` order |
| Air vs ground | Air superiority gives ±25% (fixed `AIR.superiorityMax`). The CAS mission adds +18%, scaled by contested skies. | `data/rules.js` `AIR`, `sim/warfare_24.js` `airMissionCombatMultipliers`, `sim/systems.js` `airCombatMults` |
| Air-to-air | Wing power is attack × count. No age factor, so at equal gold, biplanes about tie stealth fighters. | `sim/systems.js` `airBases` |
| Naval tactics | Boarding (to Renaissance), Escort Screen, and Stand-off Fire (Industrial+). From the Industrial era only two remain, and Escort Screen always counters Stand-off Fire. | `data/rules.js` `TACTICS` |
| Naval roles | `navalRole()` (screen / submarine / carrier / capital / cruiser / transport) drives a ±18% composition modifier. After #168 it also drives the phase profile. | `sim/military_industry.js` |
| Orbital on land | Before #168, a flat +15% if you hold "orbital supremacy". #168 made it relative to the enemy in the battle. Orbital fleets fight their own orbital engagements. | `sim/effects.js`, `sim/galactic_war.js` |

## 3. Lessons from other strategy games (design reference, not copies)

| Game | Mechanic | What we take |
|---|---|---|
| Hearts of Iron IV | Tank, ship and plane designers with module slots. Air superiority penalises the side that loses the sky. CAS is effective only when you hold the air. | Class-specific refits that apply to every machine of a class. CAS bonus gated by holding the sky. A raised air ceiling. |
| Total War (Rome/Medieval) | Weapon and armour upgrades bought through buildings and applied to troops. | Our `EQUIP_TIERS` already copies this for soldiers. Machines get their own track. |
| Civilization V/VI | Promotion trees per unit class (naval raider vs naval melee, air fighter vs bomber). Carriers and submarines have distinct roles. | Naval tactics that scale with fleet make-up (subs, carriers, missile cruisers, escorts). |
| Stellaris | Ship components researched in tiers, with refits applied to the existing fleet. | A refit applies to old and new machines. It costs gold plus the strategic resource the class runs on. |
| Civ: Call to Power / Beyond Earth | An orbital layer above the map: satellites give area bonuses. | Orbital supremacy as a second sky above the air war. Satellites let a modern nation contest it before it has warships in orbit. |

None of their content, names or art is to be reproduced. Only the mechanic patterns are borrowed.

## 4. Feature A — Platform Modernization (machine refits)

### 4.1 Rules
- There are five classes: **Armour, Artillery, Air Power, Warships, Orbital**. The classification is `platformClassOf(unit)`:
  - `orbitalPlatform(unit)` → Orbital.
  - `air` or `role:'gunship'` → Air.
  - `naval` → Warships.
  - `role:'armor'` → Armour.
  - `role:'art'`, or industrial+ `siege`, → Artillery.
  - Soldiers, horses and support troops are not machines.
- Each class has a short ordered ladder of refits. Each refit:
  - is bought once per nation (order type `modernize`, phase 2);
  - needs its research and the previous step;
  - costs gold plus the strategic resource the class runs on;
  - applies immediately to every machine of the class, existing and new.
- Refits stack additively within a class.
- Counters (design rule): an outmatched nation can answer with its own refits, anti-tank, AA or ASW units, research, allies, or terrain.

### 4.2 Refit table (balance values are proposals; tune in playtest)

| Class | Step | Refit | Research | Cost | Effect |
|---|---|---|---|---|---|
| Armour | 1 | Radio-Equipped Tanks | electronics | 220g, 4 iron | +8% attack; +8% in maneuver/exploitation |
| Armour | 2 | Sloped Welded Armour | mechanized_warfare | 320g, 6 iron | +12% defence; +10% vs anti-tank share |
| Armour | 3 | Composite Armour | composite_armour | 460g, 6 iron, 3 oil | +15% defence; +20% vs anti-tank share |
| Armour | 4 | Active Protection Systems | smart_munitions | 560g, 4 oil | +10% attack; +25% vs gunship, +10% vs AT |
| Armour | 5 | Hover Drive Retrofit | hover_vehicles | 720g, 2 He-3 | +12% attack; no broken-ground penalty |
| Artillery | 1 | Rifled Barrels | rifled_artillery | 180g, 3 iron | +10% attack |
| Artillery | 2 | Fire Direction Centres | telegraph | 240g, 2 coal | +15% in the opening barrage |
| Artillery | 3 | Self-Propelled Chassis | mobile_warfare | 380g, 3 oil | +12% defence; no broken-ground penalty |
| Artillery | 4 | Counter-Battery Radar | radar | 420g, 2 oil | +25% vs enemy artillery, +15% vs siege |
| Artillery | 5 | Guided Shells | precision_munitions | 520g, 3 oil | +15% attack |
| Air | 1 | Drop Tanks & Radios | aviation | 200g, 2 oil | +10% to every wing |
| Air | 2 | Ground-Controlled Interception | radar | 360g, 3 oil | Air superiority ceiling +5 |
| Air | 3 | Forward Air Controllers | precision_munitions | 420g, 3 oil | +8% CAS while holding the sky |
| Air | 4 | AWACS & Datalinks | computers | 520g, 4 oil | Air superiority ceiling +5 |
| Air | 5 | Stealth Coatings | stealth | 640g, 4 oil | Enemy air defence −35% vs your wings; +8% to every wing |
| Warships | 1 | Director Fire Control | dreadnoughts | 260g, 3 coal | +10% attack; +8% battleships/cruisers |
| Warships | 2 | Sonar & Depth Charges | submarines | 300g, 4 iron | Escorts +25% × enemy submarine share |
| Warships | 3 | Radar Gunnery & Flak | radar | 380g, 3 oil | +10% defence; enemy air superiority over the fleet −30% |
| Warships | 4 | Carrier Air Wings | carrier_groups | 460g, 4 oil | Carriers +20%; +5% CAS from the sea |
| Warships | 5 | Vertical-Launch Missiles | guided_missiles | 520g, 4 oil | Cruisers/battleships +15%; shore bombardment +10 |
| Warships | 6 | Nuclear Propulsion | nuclear_navy | 600g, 2 uranium | Submarines +20%, carriers +10% |
| Warships | 7 | Aegis Combat System | smart_munitions | 640g, 4 oil | +12% defence; enemy air superiority over the fleet −40% |
| Orbital | 1 | Reconnaissance Satellites | satellite_recon | 420g, 2 oil | +40 orbital presence (modern nations contest orbit) |
| Orbital | 2 | Navigation & Targeting Constellation | precision_munitions | 480g, 2 oil | +40 presence; orbital ceiling +3 |
| Orbital | 3 | Kinetic Strike Targeting | orbital_bombardment | 640g, 2 He-3 | Orbital ceiling +4 |
| Orbital | 4 | Shielded Orbital Hulls | energy_shields | 700g, 2 He-3 | Orbital presence of craft +20% |
| Orbital | 5 | Orbital Command Network | orbital_logistics | 760g, 3 He-3 | +60 presence; orbital ceiling +3 |

All research ids and resource ids above were checked against `data/rules.js` and `data/resources.js`.

**Open design question for the CEO:** there are no pre-industrial machine refits. Should siege engines (catapult, trebuchet, cannon) and sailing ships get a short pre-industrial ladder too, for example *Counterweight Arms* or *Copper Sheathing*?

### 4.3 Where the effects plug in
- `sim/effects.js` `unitsStrength`, per unit:
  - `atkPct`/`defPct`;
  - `vsPct[role] × vsShares[role]`;
  - naval role refits (`subPct`, `carrierPct`, `standoffPct`, `screenVsSubPct × enemy submarine share`);
  - `roughIgnore` skips `ROUGH_PENALTY`.
- `sim/combat_operations.js` `domainPhaseModifier`: `phasePct[stage]` × the class share of the force (armour, artillery). This stays inside the existing +25% clamp.
- `sim/systems.js` `airBases`: air `atkPct` on wing power.
- `hasShoreBombardment`: `+shoreBombardPct`.

## 5. Feature B — Air superiority to 40%, and CAS that needs the sky

- **Ceiling per nation:** `airSuperiorityCap(state, civId)` = 25 base, plus:
  - +5 Ground-Controlled Interception;
  - +5 AWACS;
  - +5 for an airfield network (an improvement: 3 or more Airfields or Launch Complexes).
  - Hard cap **40** (`AIR_SUPERIORITY` in `data/modernization.js`).
- **Which ceiling applies:** the side that is ahead in the sky uses its own ceiling. Extend `airMissionCombatMultipliers(..., superiorityMax, options)` with `{ attackerCap, defenderCap, attackerCasPct, defenderCasPct }`. The defaults must reproduce today's numbers exactly, because `tests/military/air_combat_progression.test.mjs` pins 1.25 / 0.8 / 1.18.
- **CAS from refits** (Forward Air Controllers, Carrier Air Wings) only adds while that side holds the sky, scaled by its lead: `min(1, 2·(own−enemy)/(own+enemy))`, and 0 when behind. This is Mark's "CAS aids if air superiority is in their favour".
- **Stealth:** enemy air defence against your wings × (1 − `airDefIgnorePct`/100).
- **Fleet flak and Aegis:** in naval battles, add the fleet's `fleetAirDefPct` to the air defence that divides the enemy's air power.
- **Air-to-air age (Mark: yes):** fighter power × age factor = 1 / `OVERMATCH.byGap[eraIndex − industrialIndex]`. That is industrial 1, modern 1.18, future 1.54. Apply it to fighter bands only, not to bombing damage.
- **UI:** the Air Force tab shows "Air superiority ceiling: 35% (25 base +5 GCI +5 airfields)".

## 6. Feature C — Naval abilities for later eras

1. **Four new naval tactics** in `data/rules.js` `TACTICS`. With these, the Industrial era has four naval tactics and the Modern era six:

| Tactic | From era | Bonus | Counters |
|---|---|---|---|
| Wolfpack | industrial (5) | +30% × submarine share | Carrier Strike |
| Hunter-Killer Screen | industrial | +8% defence, +20% × escort share | Wolfpack |
| Carrier Strike | modern (6) | +30% × carrier share | Escort Screen |
| Missile Salvo | modern | +24% × cruiser/battleship share | Hunter-Killer Screen |

   `tacticMult` must read `subPct`, `screenPct`, `carrierPct` and `standoffPct` through `navalRole()`.
2. **Warship refits** from section 4.2: sonar, radar flak, carrier wings, VLS, nuclear propulsion, Aegis.
3. **AI admirals:** the delegated `chooseBattleCommand` already iterates `tacticsFor()`, so new tactics are picked up automatically. Verify that it chooses Wolfpack for a sub-heavy fleet.
4. **Possible follow-ups** (need a CEO decision; keep separate from this WO):
   - submarine commerce raiding against enemy trade routes;
   - a carrier strike that reaches a land battle in an adjacent coastal territory;
   - missile shore strike as a fleet order.

## 7. Feature D — Orbital supremacy as a second sky

- Replace the flat +15% in `unitsStrength` with a battle-level multiplier: `orbitalSkyMults(state, attacker, defender)`.
- **Presence** = `orbitalPower(civ)` × (1 + shielded-hull %) + refit presence (satellites, constellation, command network).
- **Multiplier**, same shape as air superiority:
  - leader: 1 + cap·(a−b)/(a+b);
  - other side: the reciprocal.
  - Ceiling: base **10**, refits raise it to at most **20** (`ORBITAL_SUPREMACY`).
- **Applies to:** land battles, naval battles and city storms. It does not apply to orbital engagements, which have their own system.
- **Leave unchanged:** `hasOrbitalSupremacy()` for galactic operations and exile access. Satellites must not unlock kinetic bombardment or other galactic ops.
- **Record:** `attackerOrbit`/`defenderOrbit` and both presences on `engagement.lastRound`, so the battle UI can show an "Orbit: +8% / −7%" line next to "Air".
- **UI:** in Galactic Command, replace "ORBITAL SUPREMACY (+15%)" with "Orbital presence N · ceiling X%".

## 8. AI

- Add a step in the AI turn (`sim/ai.js`, near recruitment). When at war or "rich", the AI buys the cheapest available refit for a class it actually fields (`aiModernizationPick(state, civId, fielded)`).
  - It buys at most one refit per turn.
  - Only when the gold left after the purchase is at least 2 × the refit's cost.
- Delegated admirals and generals need no change beyond the new tactics.

## 9. Reference prototype — what it contains and what is missing

`CODE-WO-031_reference_prototype.patch`, applied on top of #168:

**Done in the draft:**
- `data/modernization.js`: full table, `AIR_SUPERIORITY`, `ORBITAL_SUPREMACY`.
- `sim/modernization.js`:
  - `platformClassOf`;
  - `modernizationEffects`, cached per list;
  - `modernizationLockReason`, `modernizationTracks`, `applyModernization`;
  - `airSuperiorityCap`, `orbitalSupremacyCap`, `orbitalSupremacyMultipliers`;
  - naval role helpers;
  - `aiModernizationPick`.
- Hooks in `unitsStrength`, `domainPhaseModifier`, `airBases` (refit and age factor), `airCombatMults` (caps, CAS, stealth, fleet AA), `fieldBattle` and the city storm (orbital multipliers).
- The four naval tactics and their `tacticMult` shares.

**Not done:**
- Order type `modernize`:
  - `PHASE`;
  - `orderCost`, which returns the refit's cost;
  - `validateBody`, which calls `modernizationLockReason`;
  - `applyOrder`, which calls `applyModernization`.
- Armory UI: a "MODERNIZATION" section per tab (Army: Armour + Artillery; Navy: Warships; Air Force: Air + Orbital). Each refit row shows the effect text, cost, lock reason and a FIT button. Use the existing `button([...])` / `armory-action` pattern in `ui/game_ui.js` `vArmory`.
- AI purchase step (section 8).
- Air Force ceiling line; Galactic Command presence and ceiling text; battle report "Orbit" line.
- Tests (section 10).
- With the draft applied on top of #168, the existing suite passes 681/681 (`tests/*.test.mjs` + `tests/military/*.test.mjs`, 2026-12-13). No new tests cover the feature yet.
- Save compatibility: `civ.modernization` defaults to `[]`, so old saves need no migration. Confirm with a save/load round trip.

## 10. Acceptance criteria and tests

Each item needs a test in `tests/` (or `tests/military/`):

1. For each class, a refit raises the strength of exactly that class. Soldiers and support troops are unchanged.
2. A refit cannot be bought without its research, or out of order. It cannot be bought twice. It costs what the table says.
3. Air ceiling:
   - 25 with nothing;
   - 30 with GCI;
   - 35 with GCI + AWACS;
   - 40 with GCI + AWACS + 3 airfields;
   - never above 40.
4. `airMissionCombatMultipliers` with default options returns exactly today's values, so the existing tests stay green.
5. Refitted CAS adds nothing when that side is behind in the sky, and the full amount at a 3:1 lead.
6. Stealth lowers the effect of enemy air defence. Fleet flak and Aegis lower enemy air superiority only in naval battles.
7. At equal gold, modern stealth fighters win the sky against industrial biplanes. Bombing damage is unchanged by the age factor.
8. Naval tactics:
   - industrial `tacticsFor` lists Escort Screen, Stand-off Fire, Wolfpack and Hunter-Killer;
   - modern also lists Carrier Strike and Missile Salvo;
   - Wolfpack scales with submarine share;
   - the counter cycle holds.
9. Orbital:
   - equal presence gives 1.0;
   - a dominant side gets at most its ceiling (10 to 20);
   - satellites alone give a modern nation presence;
   - `hasOrbitalSupremacy` and galactic ops behave exactly as before.
10. AI: in a 60-turn modern simulation (`/home/user/audit/simr.mjs`-style harness), AI nations that field tanks or ships buy refits. Median turn time rises by no more than 5%.
11. Full suite green (`node --test tests/*.test.mjs tests/military/*.test.mjs`). Note that the CI browser checks `opening-flow`, `menu-layout` and Cloudflare Workers Builds currently fail on all branches for unrelated reasons.
12. APK stays under 100 MB (no new assets are required).

## 11. Risks

- **Strength inflation:** refits can stack up to about +40% on one class. Keep `domainPhaseModifier`'s +25% clamp, and playtest late-game tank-heavy AIs.
- **Air ceiling 40 + CAS:** a nation with total air control gains up to about 1.40 × (1 + 0.18 + 0.13). Watch for steamrolling. The counters are AA, SAM, stealth and the enemy's own GCI/AWACS.
- **Orbital multipliers:** these touch every land battle in the Modern and Future eras. Validate that two modern nations without satellites stay at exactly 1.0.
- **Performance:** `orbitalPower` scans all armies when the state is not frozen. It is called once per battle side. Measure it, and cache per turn if needed.

## 12. Rollback

The feature is self-contained in `data/modernization.js` and `sim/modernization.js`, plus small hooks. To roll back, revert the PR. Saves that hold `civ.modernization` stay loadable, because the field is ignored once the module is gone.
