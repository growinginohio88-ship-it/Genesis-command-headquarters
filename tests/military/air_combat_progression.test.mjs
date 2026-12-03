import test from 'node:test';
import assert from 'node:assert/strict';

import { airMissionCombatMultipliers, isArtilleryOrAirUnit } from '../../honor-of-empires/web/src/sim/warfare_24.js';
import { eraWarfareBonus } from '../../honor-of-empires/web/src/sim/military_xp.js';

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
  const cavalryArmy = { mech_infantry: 2, cavalry: 1, artillery_corps: 1 };
  assert.equal(eraWarfareBonus(state, 'civ', cavalryArmy, { attacking: true }).pct, 0);

  const mechanisedArmy = { mech_infantry: 2, main_battle_tank: 1, artillery_corps: 1 };
  assert.equal(eraWarfareBonus(state, 'civ', mechanisedArmy, { attacking: true }).pct, 15);
});
