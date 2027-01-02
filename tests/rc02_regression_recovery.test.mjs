import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { PRESENT_POPULATION, REAL_POWERS } from '../honor-of-empires/web/src/data/real_powers.js';
import { realPopulation } from '../honor-of-empires/web/src/sim/historical_opening.js';
import { TRANSFORMATIONS } from '../honor-of-empires/web/src/data/transformations.js';
import { createBattleLab, fullTech } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { stormOutlook } from '../honor-of-empires/web/src/sim/systems.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { armsOpen, firePlan } from '../honor-of-empires/web/src/sim/war_table.js';

test('modern Australia keeps its stable identity and both saved names resolve to the 2026 population', () => {
  const nation = ROSTER.find(n => n.rosterId === 'NAT_MODERN_205');
  assert.equal(nation.id, 'nat_modern_205'); assert.equal(nation.name, 'Australia');
  assert.equal(PRESENT_POPULATION.Australia, 27);
  assert.equal(realPopulation('modern', 'Australia', 2026), 27);
  assert.equal(realPopulation('modern', 'Commonwealth of Australia', 2026), 27);
  assert.ok(REAL_POWERS[2026]?.Australia || REAL_POWERS.modern?.Australia);
});

test('national traits survive named-ability assignment without inheriting earlier transformations', () => {
  const picts = TRANSFORMATIONS.find(n => n.id === 'picts');
  assert.deepEqual(picts.baseEffects, { defensePct: 10, manpowerPct: 10 });
  const hatti = TRANSFORMATIONS.find(n => n.id === 'hatti');
  assert.deepEqual(hatti.baseEffects, { stonePct: 20, stability: 5 });
  for (const n of TRANSFORMATIONS) {
    for (const k of new Set([...Object.keys(n.baseEffects), ...Object.keys(n.abilityEffects)])) {
      assert.equal(n.effects[k], (n.baseEffects[k] || 0) + (n.abilityEffects[k] || 0), n.id + ': ' + k);
      assert.ok(Number.isFinite(n.effects[k]), n.id + ': ' + k);
    }
  }
});

test('a genuinely impossible assault is rejected while a viable assault remains available', () => {
  const lab = createBattleLab({ era: 'iron', domain: 'siege', seed: 31 });
  const s = lab.state, army = s.armies['lab-blue'], city = s.cities[lab.target];
  const unit = Object.keys(army.units)[0];
  city.siege = { by: lab.playerId, turns: 1, plan: 'starve' };
  army.units = { [unit]: 1 }; city.garrison = { [unit]: 100000 };
  const order = { type: 'assault', armyId: army.id, civId: lab.playerId, orderId: 'rc02-assault', expectedTurn: s.turn };
  assert.equal(stormOutlook(s, lab.target).chance, 0);
  assert.match(validateOrder(order, s, []), /No chance.*Breach/);
  army.units = { [unit]: 100000 }; city.garrison = { [unit]: 1 }; city.wallHp = 0;
  assert.ok(stormOutlook(s, lab.target).chance > 0);
  assert.equal(validateOrder(order, s, []), true);
});

test('unlocked missile and drone tools are discoverable before construction but cannot fire absent forces', () => {
  const lab = createBattleLab({ era: 'ancient', domain: 'land', seed: 19 }), s = lab.state;
  s.armies = {}; s.research[lab.playerId].known = fullTech('future');
  const open = armsOpen(s, lab.playerId);
  assert.equal(open.missiles, true); assert.equal(open.drones, true);
  const plan = firePlan(s, lab.playerId, 'missiles', { foe: lab.enemyId });
  assert.equal(plan.orders.length, 0); assert.match(plan.reason, /Build a missile site/);
});
