import test from 'node:test';
import assert from 'node:assert/strict';

import { airMissionCombatMultipliers, isArtilleryOrAirUnit } from '../../honor-of-empires/web/src/sim/warfare_24.js';
import { eraWarfareBonus, transferArmyUnitProgression } from '../../honor-of-empires/web/src/sim/military_xp.js';
import { isArmyInSupply } from '../../honor-of-empires/web/src/sim/war_depth.js';

test('air superiority gives reciprocal advantage modifiers to opposing forces', () => {
  const result = airMissionCombatMultipliers(100, 0, 'superiority', 'superiority', 25);
  assert.equal(result.attacker, 1.25);
  assert.equal(result.defender, 0.8);
});

test('close air support boosts the side that selected it, including the defender', () => {
  const attackerCAS = airMissionCombatMultipliers(100, 100, 'cas', 'superiority', 25);
  assert.equal(attackerCAS.attacker, 1.18);
  assert.equal(attackerCAS.defender, 1);

  const defenderCAS = airMissionCombatMultipliers(100, 100, 'superiority', 'cas', 25);
  assert.equal(defenderCAS.attacker, 1);
  assert.equal(defenderCAS.defender, 1.18);
});

test('close air support does not apply without friendly aircraft over the battle', () => {
  const result = airMissionCombatMultipliers(0, 100, 'cas', 'superiority', 25);
  assert.equal(result.attacker, 0.75);
  assert.equal(result.defender, 1 / 0.75);
});

test('invalid mission identifiers safely fall back to air superiority', () => {
  const result = airMissionCombatMultipliers(100, 100, 'unknown', 'unknown', 25);
  assert.deepEqual(result, { attacker: 1, defender: 1 });
});

test('canonical art role is recognized as artillery', () => {
  assert.equal(isArtilleryOrAirUnit({ role: 'art' }), true);
  assert.equal(isArtilleryOrAirUnit({ role: 'arty' }), true);
  assert.equal(isArtilleryOrAirUnit({ role: 'inf' }), false);
});

test('horse cavalry alone does not satisfy the armour requirement for Combined Arms', () => {
  const state = { research: { civ: { known: ['combined_arms'] } } };
  const cavalryArmy = { rifle_division: 2, cavalry: 1, artillery_corps: 1 };
  assert.equal(eraWarfareBonus(state, 'civ', cavalryArmy, { attacking: true }).pct, 0);

  const mechanisedArmy = { mech_infantry: 2, main_battle_tank: 1, artillery_corps: 1 };
  assert.equal(eraWarfareBonus(state, 'civ', mechanisedArmy, { attacking: true }).pct, 15);
});

test('partial army retraining preserves source and target health and veterancy', () => {
  const army = {
    units: { spearmen: 10, swordsmen: 2 },
    hp: { spearmen: 0.5, swordsmen: 0.8 },
    xp: { spearmen: 6, swordsmen: 2 },
    equip: { w: 2, a: 2 },
  };
  assert.equal(transferArmyUnitProgression(army, 'spearmen', 'swordsmen', 4), 4);
  assert.deepEqual(army.units, { spearmen: 6, swordsmen: 6 });
  assert.equal(army.hp.spearmen, 0.5);
  assert.equal(army.xp.spearmen, 6);
  assert.equal(army.hp.swordsmen, 0.6);
  assert.equal(army.xp.swordsmen, 4.67);
  assert.deepEqual(army.equip, { w: 2, a: 2 });
});

test('full army retraining transfers the complete stack and removes stale progression keys', () => {
  const army = {
    units: { archers: 3 },
    hp: { archers: 0.7 },
    xp: { archers: 5 },
  };
  assert.equal(transferArmyUnitProgression(army, 'archers', 'crossbowmen', 3), 3);
  assert.deepEqual(army.units, { crossbowmen: 3 });
  assert.deepEqual(army.hp, { crossbowmen: 0.7 });
  assert.deepEqual(army.xp, { crossbowmen: 5 });
});

test('invalid or empty army retraining requests leave the army unchanged', () => {
  const army = { units: { spearmen: 2 }, hp: { spearmen: 0.6 }, xp: { spearmen: 3 } };
  const before = structuredClone(army);
  assert.equal(transferArmyUnitProgression(army, 'spearmen', 'swordsmen', 0), 0);
  assert.equal(transferArmyUnitProgression(army, 'spearmen', 'spearmen', 1), 0);
  assert.deepEqual(army, before);
});

test('orbital blockade cuts supply even on friendly territory and overrides orbital logistics', () => {
  const state = {
    turn: 20,
    territories: { '101': { owner: 'defender', orbitalBlockadeUntil: 23 } },
    civilizations: {defender:{capitalId:'101'}},
    cities:{'101':{buildings:[]}},
    diplomacy: {},
    armies: {},
  };
  const ordinaryArmy = { owner: 'defender', territoryId: '101', units: { rifle_division: 2 } };
  const tetheredArmy = { owner: 'defender', territoryId: '101', units: { orbital_logistics_u: 1 } };
  assert.equal(isArmyInSupply(state, ordinaryArmy), false);
  assert.equal(isArmyInSupply(state, tetheredArmy), false);

  state.turn = 23;
  assert.equal(isArmyInSupply(state, ordinaryArmy), true);
  assert.equal(isArmyInSupply(state, tetheredArmy), true);
});

test('orbital blockade supply denial applies only while its three-turn window is active', () => {
  const state = { turn: 8, territories: { '202': { owner: 'defender', orbitalBlockadeUntil: 11 } }, civilizations: {defender:{capitalId:'202'}}, cities:{'202':{buildings:[]}}, diplomacy: {} };
  const army = { owner: 'defender', territoryId: '202', units: { rifle_division: 1 } };
  assert.equal(isArmyInSupply(state, army), false);
  state.turn = 11;
  assert.equal(isArmyInSupply(state, army), true);
});
