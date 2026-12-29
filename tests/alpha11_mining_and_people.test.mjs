import test from 'node:test';
import assert from 'node:assert/strict';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { depositsOf, EXTRACTION_COST, RES, STRATEGIC } from '../honor-of-empires/web/src/data/resources.js';
import { buildingCostFor } from '../honor-of-empires/web/src/sim/research.js';
import { orderCost } from '../honor-of-empires/web/src/sim/orders.js';
import { realmYield, strategicIncome, peopleOf } from '../honor-of-empires/web/src/sim/effects.js';
import { civPace } from '../honor-of-empires/web/src/sim/util.js';

const game = era => {
  const n = historicalRealms(era)[0], settings = { seed: 7, aiDensity: 'High', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
  const p = previewWorld(settings, n.people), s = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
  return { st: structuredClone(s.state), me: s.playerId };
};
const G = game('modern');
const worth = c => Object.entries(c).reduce((n, [k, v]) => n + v * (k === 'gold' ? 1 : k === 'iron' ? 4 : 0.6), 0);

test('opening a deposit costs more the rarer and later its resource', () => {
  const { st, me } = structuredClone(G);
  st.research[me].known = [...new Set([...st.research[me].known, ...STRATEGIC.map(r => r.reveal)])];
  const only = id => Object.values(st.territories).find(t => { const d = depositsOf(terr(t.id)).filter(x => STRATEGIC.find(r => r.id === x).extract === 'mine'); return d.length === 1 && d[0] === id; })?.id;
  const price = ['bronze', 'iron', 'saltpetre', 'coal', 'uranium'].map(id => { const tid = only(id); assert.ok(tid, id); assert.deepEqual(orderCost(st, { type: 'build', civId: me, buildingId: 'mine', territoryId: tid }), buildingCostFor(st, me, 'mine', tid)); return worth(buildingCostFor(st, me, 'mine', tid)); });
  for (let i = 1; i < price.length; i++) assert.ok(price[i] > price[i - 1], price.join(' '));
});
test('a deposit nobody has discovered does not change the price', () => {
  const { st, me } = structuredClone(G); st.research[me].known = st.research[me].known.filter(t => t !== 'nuclear_fission');
  const tid = Object.keys(st.territories).find(id => depositsOf(terr(id)).join() === 'uranium');
  st.research[me].known = st.research[me].known.filter(t => t !== 'nuclear_fission');
  assert.equal(buildingCostFor(st, me, 'mine', tid).iron, undefined);
});
test('works are paid every turn in common resources, and the accounts show the same sum', () => {
  const { st, me } = structuredClone(G);
  if (!st.research[me].known.includes('combustion')) st.research[me].known.push('combustion');
  const tid = Object.keys(st.territories).find(id => depositsOf(terr(id)).join() === 'oil' && st.cities[id]);
  st.territories[tid].owner = me; Object.assign(st.cities[tid], { ruins: false, buildings: st.cities[tid].buildings.filter(b => b !== 'refinery') });
  delete st.civilizations[me].programmes;
  const before = realmYield(st, me), w0 = strategicIncome(st, me).works.gold || 0; st.cities[tid].buildings.push('refinery');
  const after = realmYield(st, me), si = strategicIncome(st, me), run = EXTRACTION_COST.oil.run;
  assert.ok(Math.abs((after.upkeepGold - (after.servicesGold || 0) - before.upkeepGold + (before.servicesGold || 0)) * civPace(st, me) - run.gold) < 0.01);
  assert.equal((si.works.gold || 0) - w0, run.gold);
});
test('own wells and mines always beat buying the same resource abroad', () => {
  for (const [id, c] of Object.entries(EXTRACTION_COST)) assert.ok(worth(c.run) < RES.perDeposit * RES.extractMult * RES.importPrice, id);
});
test('the world of 2026 and the future world hold believable numbers of people', () => {
  const world = ({ st }) => Object.values(st.civilizations).filter(c => c.alive).reduce((n, c) => n + peopleOf(st, c.id), 0) / 1e6;
  const now = world(G), later = world(game('future'));
  assert.ok(now > 7.7 && now < 8.6, `${now}`); assert.ok(later > now * 1.1 && later < 12, `${later}`);
});
test('the Ancient world does not open with its largest peoples in the Arctic', () => {
  const r = ROSTER.find(n => n.era === 'ancient'), settings = { seed: 5, aiDensity: 'High', nationSize: 'Single', placement: 'Historical', startEra: 'ancient', selectedNationId: r.id, people: 'mediterranean', difficulty: 'Classic' };
  const p = previewWorld(settings), st = Session.newGame({ settings, people: 'mediterranean', playerName: 'Test', homelandId: p.eligible[0], seed: p.seed, world: p.world }).state;
  const top = Object.values(st.territories).sort((a, b) => b.pop - a.pop).slice(0, 10).map(t => terr(t.id).terrain);
  assert.ok(top.filter(x => x === 'arctic').length <= 1, top.join(' '));
});
