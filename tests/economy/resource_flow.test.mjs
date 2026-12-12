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
  // CEO-approved bounded catch-up: tribes remain excluded from the median, but may research faster when behind.
  assert.equal(researchPaceMultiplier(state, 't'), 1.4);
  assert.equal(researchPaceMultiplier(state, 't', 1), 1.2);
  assert.equal(researchPaceMultiplier(state, 't', 0), 1);
  state.civilizations.t.eraId = 'future';
  assert.equal(researchPaceMultiplier(state, 't'), 1);
});

test('reciprocal oil orders leave a buyer’s budget free for a third partner', async () => {
  const { Session, previewWorld } = await import('../../honor-of-empires/web/src/sim/session.js');
  const { resolveStrategicEconomy } = await import('../../honor-of-empires/web/src/sim/resource_flow.js');
  const { STRATEGIC_BY_ID } = await import('../../honor-of-empires/web/src/data/resources.js');
  const settings = { startEra:'ancient', people:'Woodland People', aiDensity:'Low', seed:4242 };
  const pv = previewWorld(settings);
  const st = structuredClone(Session.newGame({settings, people:settings.people, playerName:'Trade', homelandId:pv.eligible[0], seed:pv.seed, world:pv.world}).state);
  const [a,b,c] = Object.values(st.civilizations).filter(n => n.alive && !n.isTribe).map(n => n.id);
  st.diplomacy = {}; st.trade = {routes:{}};
  for (const partner of [b,c]) {
    const route = [a,partner].sort().join('|');
    st.diplomacy[route] = { trade:true, status:'peace' };
    st.trade.routes[route] = { cut:false };
  }
  for (const id of [a,b,c]) {
    st.research[id].known = [STRATEGIC_BY_ID.oil.reveal, STRATEGIC_BY_ID.coal.reveal];
    st.resources[id].oil = id === c ? 0 : 10;
    st.resources[id].coal = id === c ? 30 : 0;
    st.resources[id].gold = id === a ? 4 : 0;
  }
  const trades = resolveStrategicEconomy(st);
  assert.ok(!trades.some(t => t.resource === 'oil' && [a,b].includes(t.seller) && [a,b].includes(t.buyer)));
  assert.ok(trades.some(t => t.resource === 'coal' && t.seller === c && t.buyer === a && t.qty === 1));
});
