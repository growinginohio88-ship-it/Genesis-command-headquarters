import test from 'node:test';
import assert from 'node:assert/strict';
import { nationalFoodCap, allocateStrategicTrades } from '../../honor-of-empires/web/src/sim/resource_flow.js';
import { SIEGE } from '../../honor-of-empires/web/src/data/rules.js';

test('national food reserves increase with intact owned granaries only', () => {
  const s = { territories: { a: { id: 'a', owner: 'c', pop: 10 }, b: { id: 'b', owner: 'c', pop: 20 }, d: { id: 'd', owner: 'r', pop: 100 } }, cities: { a: { buildings: ['granary'] }, b: { buildings: ['granary'], ruins: true }, d: { buildings: ['granary'] } } };
  assert.equal(nationalFoodCap(s, 'c'), 96 + SIEGE.granaryStore);
  s.cities.b.ruins = false;
  assert.equal(nationalFoodCap(s, 'c'), 96 + 2 * SIEGE.granaryStore);
});

test('strategic trade rations shared supply without processing order advantage', () => {
  const requests = [{ buyer: 'a', seller: 's', resource: 'oil', qty: 1 }, { buyer: 'b', seller: 's', resource: 'oil', qty: 1 }];
  const supply = { 's|oil': 1 }, demand = { 'a|oil': 2, 'b|oil': 2 }, budgets = { a: 10, b: 10 };
  const first = allocateStrategicTrades(requests, supply, demand, budgets);
  assert.deepEqual(first, allocateStrategicTrades(requests.slice().reverse(), supply, demand, budgets));
  assert.deepEqual(first.map(r => r.qty), [0.5, 0.5]);
});

test('strategic allocation never exceeds a buyer budget, resource demand or seller supply', () => {
  const requests = [{ buyer: 'a', seller: 's', resource: 'oil', qty: 1 }, { buyer: 'a', seller: 't', resource: 'coal', qty: 1 }];
  const result = allocateStrategicTrades(requests, { 's|oil': 5, 't|coal': 5 }, { 'a|oil': 5, 'a|coal': 5 }, { a: 2 }, 4);
  assert.ok(result.reduce((n, r) => n + r.qty * 4, 0) <= 2);
  const limited = allocateStrategicTrades(requests, { 's|oil': 0.2, 't|coal': 5 }, { 'a|oil': 5, 'a|coal': 0.3 }, { a: 100 }, 4);
  assert.equal(limited.find(r => r.resource === 'oil').qty, 0.2);
  assert.equal(limited.find(r => r.resource === 'coal').qty, 0.3);
});

test('technologically advanced nations retain earned research output, while laggards receive capped diffusion', async () => {
  const { researchPaceMultiplier, medianResearchEra } = await import('../../honor-of-empires/web/src/sim/research_pace.js');
  const state = { civilizations: { a: { alive: true, eraId: 'ancient' }, b: { alive: true, eraId: 'industrial' }, c: { alive: true, eraId: 'future' }, t: { alive: true, isTribe: true, eraId: 'ancient' } } };
  assert.equal(medianResearchEra(state), 5);
  assert.equal(researchPaceMultiplier(state, 'a'), 1.6);
  assert.equal(researchPaceMultiplier(state, 'b'), 1);
  assert.equal(researchPaceMultiplier(state, 'c'), 1);
  assert.equal(researchPaceMultiplier(state, 't'), 1);
});
