import test from 'node:test';
import assert from 'node:assert/strict';
import { REAL_POWERS, ARMS_SCALE, ECONOMY } from '../honor-of-empires/web/src/data/real_powers.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { realmYield, unitCost, strategicIncome, invalidateMods } from '../honor-of-empires/web/src/sim/effects.js';
import { toSigned, pairKey } from '../honor-of-empires/web/src/sim/util.js';
import { forcesOf, scaleDiscount, updateArmsScale, advanceProsperity, arsenalOf } from '../honor-of-empires/web/src/sim/real_powers.js';
import { launchCost, seriesOffer, strikeReach, strikeTarget, MISSILE_BY_ID } from '../honor-of-empires/web/src/sim/bombardment.js';
import { resolveStrategicEconomy } from '../honor-of-empires/web/src/sim/resource_flow.js';
import { materialsCost, buyMaterials } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { priceLevel } from '../honor-of-empires/web/src/sim/prices.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

const start = (era, year, name) => {
  const n = historicalRealms(era).find(x => x.name === name), settings = { seed: 5, aiDensity: 'Medium', nationSize: 'Single', placement: 'Realistic', startEra: era, startYear: year, selectedNationId: n.id, people: n.people, difficulty: 'Classic', aiMix: 'Balanced Mix' }, p = previewWorld(settings);
  return Session.newGame({ settings, people: n.people, playerName: 'My Nation', homelandId: p.eligible[0], seed: p.seed, world: p.world });
};
const today = start('modern', 2026, 'United States'), st = today.state, me = st.playerCivilizationId;
const idOf = (s, name) => Object.values(s.civilizations).find(c => c.displayName === name).id;
const copy = s => structuredClone(s);
const near = (a, b, share, what) => assert.ok(Math.abs(a - b) <= b * share, `${what}: ${a}, real ${b}`);

test('every listed nation exists in its opening', () => {
  for (const [year, era] of [[1871, 'industrial'], [2026, 'modern']]) { const names = new Set(historicalRealms(era).map(r => r.name)); for (const n of Object.keys(REAL_POWERS[year])) assert.ok(names.has(n), `${year}: ${n}`); }
});
test('the Modern Age can open in 2026, and the United States has about its real forces, whatever the player calls it', () => {
  assert.equal(toSigned(st.calendar), 2026);
  const f = forcesOf(st, me), a = arsenalOf(st, me);
  assert.equal(f.carriers, 11); near(f.aircraft, 2740, 0.1, 'aircraft'); near(f.tanks, 2640, 0.1, 'tanks'); near(f.submarines, 64, 0.1, 'submarines'); near(f.warships, 114, 0.1, 'warships');
  assert.deepEqual([a.icbm, a.cruise + a.tactical, a.warheads], [680, 6000, 3700]); assert.equal(st.civilizations[me].nuclear, true);
});
test('its budget is in proportion: income in the trillions of dollars, defense a tenth to a quarter of it', () => {
  const y = realmYield(st, me), share = (y.upkeepGold - (y.servicesGold || 0)) / y.gold; assert.ok(share > 0.1 && share < 0.25, String(share));
});
test('great powers are rivals in 2026 and small states are far behind, but no opening nation is broke', () => {
  const inc = n => realmYield(st, idOf(st, n)).gold, us = realmYield(st, me).gold; assert.ok(inc("People's Republic of China") > us * 0.75); assert.ok(inc('Belgium') < us * 0.15);
  for (const c of Object.values(st.civilizations)) if (!c.isTribe) { const y = realmYield(st, c.id); /* RC-06 charges war logistics: and public services take half of a modern budget (CEO, 2 Jan 2027): Russia opens 2026 at war and keeps a fifth */ assert.ok(y.gold > y.upkeepGold * 1.2, `${c.displayName} ${y.gold} ${y.upkeepGold}`); }
});
test('scale: large economies pay less for arms, small ones only through allies, and never more than the limit', () => {
  assert.equal(scaleDiscount('modern', 100), 0); assert.ok(scaleDiscount('modern', 600) > 0.12); assert.equal(scaleDiscount('modern', 1e6), ARMS_SCALE.most); assert.equal(scaleDiscount('medieval', 1e6), 0);
  const s = copy(st), pl = idOf(s, 'Republic of Kazakhstan'); updateArmsScale(s); const alone = s.civilizations[pl].arms, price = unitCost(s, pl, 'main_battle_tank').gold;
  s.diplomacy[pairKey(pl, me)] = { ...(s.diplomacy[pairKey(pl, me)] || {}), status: 'alliance' }; updateArmsScale(s);
  assert.ok(s.civilizations[pl].arms.scale > alone.scale); assert.ok(unitCost(s, pl, 'main_battle_tank').gold < price); assert.equal(s.civilizations[pl].arms.own, alone.own);
  assert.ok(unitCost(s, me, 'main_battle_tank').gold < UNIT_BY_ID.main_battle_tank.cost.gold * priceLevel(s, me) * 0.7, 'the discount holds at the prices of a rich nation'); assert.ok(s.civilizations[pl].arms.scale < s.civilizations[me].arms.scale, 'an ally does not make a small state a superpower');
});
test('any large nation can grow into a superpower: poorer land catches up, faster in peace', () => {
  const grow = war => { const s = copy(st), id = idOf(s, 'Republic of India'); if (war) s.diplomacy[pairKey(id, idOf(s, 'Mongolia'))] = { status: 'war' }; const a = realmYield(s, id).gold; for (let i = 0; i < 60; i++) advanceProsperity(s); return realmYield(s, id).gold / a; };
  const peace = grow(false); assert.ok(peace > 1.8, String(peace)); assert.ok(grow(true) < peace);
  const s = copy(st), rich = Object.values(s.territories).find(t => t.owner === me), p = rich.prosperity; advanceProsperity(s); assert.equal(rich.prosperity, p, 'the rich do not fall back');
});
test('the Modern Age opens in 2026 whether or not a year is asked for, and 1871 keeps its own opening', () => {
  for (const y of [null, 2000, 2026]) assert.equal(toSigned(start('modern', y, 'United States').state.calendar), 2026);
  const old = start('industrial', null, 'British Empire').state; assert.equal(forcesOf(old, old.playerCivilizationId).warships, 50); assert.equal(old.arsenals, undefined); near(realmYield(old, old.playerCivilizationId).gold, ECONOMY[1871].leader, 0.1, 'British income');
});
test('computer nations buy the raw materials they lack, and nobody raises horse archers in 2026', async () => {
  const S = start('modern', 2026, 'Canada'), jp = idOf(S.state, 'Japan'); S.commitImmediate(d => { Object.assign(d.resources[jp], { gold: 40000, oil: 0 }); return { ok: true }; });
  await S.endTurn(); assert.ok(S.state.resources[jp].oil > 0); await S.endTurn(); await S.endTurn();
  for (const t of Object.values(S.state.territories)) if (t.owner && t.owner !== S.state.playerCivilizationId && S.state.civilizations[t.owner]?.eraId === 'modern' && S.state.realEconomy && S.state.civilizations[t.owner].arms?.own > 0.1) for (const q of S.state.production[t.id]?.queue || []) assert.ok(q.kind !== 'unit' || !['horse_archers', 'steppe_outriders', 'chariot_archers'].includes(q.id), q.id);
});
test('no great power opens short of fuel, and a nation without oil can run any army on enough synthetic refineries', () => {
  for (const n of ['United States', "People's Republic of China", 'Japan', 'Russian Federation']) { const s = copy(st), id = n === 'United States' ? me : idOf(s, n); for (let i = 0; i < 8; i++) { s.turn++; resolveStrategicEconomy(s, () => {}); } assert.equal(s.civilizations[id].shortages, undefined, n); }
  const s = copy(st), jp = idOf(s, 'Japan'), army = Object.values(s.armies).find(a => a.owner === jp); army.units = { main_battle_tank: 150 }; s.civilizations[jp].fuelContracts = false; s.research[jp].known.push('automation');
  const lands = Object.values(s.territories).filter(t => t.owner === jp), gold = realmYield(s, jp).upkeepGold, before = strategicIncome(s, jp); assert.ok(before.income.oil < before.burn.oil);
  const n = Math.ceil((before.burn.oil - before.income.oil) / 8); assert.ok(n > 3 && n <= lands.length, String(n));
  for (const t of lands.slice(0, n)) s.cities[t.id].buildings.push('synthetic_oil_refinery');
  invalidateMods?.(jp); const after = strategicIncome(s, jp); assert.ok(after.income.oil >= after.burn.oil, 'fueled without any oil of its own'); assert.ok(after.burn.coal > (before.burn.coal || 0) + 2 * n, 'in exchange for coal'); assert.ok(realmYield(s, jp).upkeepGold >= gold + 5 * n, 'and gold');
  s.civilizations[jp].shortages = { coal: true }; assert.ok(strategicIncome(s, jp).income.oil < after.income.oil, 'no coal, no fuel');
});
test('building materials can be bought by the shipload from the Industrial Age, dearer the more is bought', () => {
  const s = copy(st); s.resources[me].gold = 50000; const first = materialsCost(s, me, 'stone', 25), stone = s.resources[me].stone; const r = buyMaterials(s, me, 'stone', 25, 1000);
  assert.ok(r.ok); assert.equal(s.resources[me].stone, stone + 500); assert.equal(s.resources[me].gold, 50000 - first); assert.ok(materialsCost(s, me, 'stone', 25) > first); assert.equal(buyMaterials(s, me, 'stone', 25, 100).ok, false, 'no room');
  s.research[me].known = s.research[me].known.filter(x => !['mining', 'currency'].includes(x)); assert.equal(buyMaterials(s, me, 'stone', 1, 1000).ok, false, 'needs its technology');
});
test('fuel contracts buy what is missing, only when switched on', () => {
  for (const on of [true, false]) { const s = copy(st), id = me; s.civilizations[id].fuelContracts = on; s.resources[id].gold = 5000; s.resources[id].oil = 0; const army = Object.values(s.armies).find(a => a.owner === id); army.units = { main_battle_tank: 120 }; resolveStrategicEconomy(s, () => {}); assert.equal(!s.civilizations[id].shortages?.oil, on); assert.equal(s.resources[id].gold < 4900, on); }
});
test('missiles: a launch empties the store first and is free; without a store it is rushed at the full price', () => {
  const s = copy(st), foe = idOf(s, 'Canada'), site = Object.values(s.territories).find(t => t.owner === me && t.fieldWorks?.missile_site).id; s.diplomacy[pairKey(me, foe)] = { status: 'war' };
  const src = { kind: 'missile', id: site, missile: 'icbm' }, tid = strikeReach(s, me, src).tids[0], gold = s.resources[me].gold;
  assert.deepEqual(launchCost(s, me, MISSILE_BY_ID.icbm), {}); assert.ok(strikeTarget(s, me, src, tid).ok); assert.equal(s.resources[me].gold, gold); assert.equal(arsenalOf(s, me).icbm, 675);
  s.arsenals[me] = {}; assert.ok(launchCost(s, me, MISSILE_BY_ID.icbm).gold > 4000); assert.ok(launchCost(s, me, MISSILE_BY_ID.icbm, true).gold > 8000);
});
test('a series for the store can be ordered, is paid for, and arrives', async () => {
  const S = start('modern', 2026, 'French Republic'), id = S.state.playerCivilizationId; S.commitImmediate(d => { d.resources[id].gold = 200000; return { ok: true }; });
  const had = arsenalOf(S.state, id).icbm, q = seriesOffer(S.state, id, 'icbm'); const r = S.order({ type: 'build_missiles', kind: 'icbm' }); assert.ok(r.accepted, JSON.stringify(r)); assert.equal(S.order({ type: 'build_missiles', kind: 'nonsense' }).accepted, false);
  await S.endTurn(); assert.equal(arsenalOf(S.state, id).icbm, had + q.count); assert.ok(S.state.resources[id].gold < 200000 - q.cost.gold + 3000);
});
