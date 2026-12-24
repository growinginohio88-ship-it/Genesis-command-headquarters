import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleLab } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { armsOpen, fireAll, firePlan, forcesFacing, landOrders, seaOrders, setWarMode, warFoes, warMode } from '../honor-of-empires/web/src/sim/war_table.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { TECHS, ERA_BY_ID, UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { MISSILE_BY_ID } from '../honor-of-empires/web/src/sim/bombardment.js';
import { missilePrice } from '../honor-of-empires/web/src/sim/real_powers.js';

const lab = (era = 'modern') => {
  const l = createBattleLab({ era, domain: 'land', seed: 3 }), s = l.state, me = l.playerId, foe = l.enemyId, k = [me, foe].sort().join('|');
  s.diplomacy[k] = { ...(s.diplomacy[k] || {}), status: 'war' }; Object.assign(s.resources[me], { gold: 1e5, influence: 1e4 });
  s.fronts = {}; s.activeEngagements = {}; const mine = s.armies['lab-blue']; mine.territoryId = l.home; mine.order = null;
  return { s, me, foe, k, home: l.home, target: l.target, mine, theirs: s.armies['lab-red'] };
};
const know = (s, me, era) => { const n = ERA_BY_ID[era].index; s.research[me].known = TECHS.filter(t => ERA_BY_ID[t.era].index <= n).map(t => t.id); };
const valid = (s, me, o) => validateOrder({ ...o, civId: me, orderId: 'x', expectedTurn: s.turn }, s, []);

test('each arm comes to the table with its technology, and each age adds to the one before', () => {
  const { s, me } = lab('ancient'); s.armies = {}; let last = 0;
  s.research[me].known = []; assert.deepEqual(Object.entries(armsOpen(s, me)).filter(([, v]) => v).map(([k]) => k), ['land']);
  for (const era of ['ancient', 'medieval', 'renaissance', 'industrial', 'modern', 'future']) { know(s, me, era); const n = Object.values(armsOpen(s, me)).filter(Boolean).length; assert.ok(n >= last, era); last = n; }
  assert.ok(last >= 9); know(s, me, 'medieval'); const m = armsOpen(s, me); assert.ok(!m.guns && !m.air && !m.missiles && !m.drones && !m.orbit && !m.fronts);
});

test('MARCH attacks only where the army is strong enough, and boldness moves that line', () => {
  const { s, me, foe, mine, theirs, target } = lab('iron'); for (const id of Object.keys(s.armies)) if (!['lab-blue', 'lab-red'].includes(id)) delete s.armies[id];
  const unit = Object.keys(mine.units)[0]; mine.units = { [unit]: 200 }; mine.hp = {}; mine.morale = 80; mine.fatigue = 0;
  const p = landOrders(s, me, { foe, plan: 'march' }); assert.ok(p.orders.length === 1 && p.attacks === 1, p.reason); assert.equal(p.orders[0].stance, 'attack'); assert.equal(valid(s, me, p.orders[0]), true);
  theirs.units = { [unit]: 5000 }; theirs.territoryId = target; mine.units = { [unit]: 1 };
  for (const t of Object.values(s.territories)) if (t.owner === foe && t.id !== target) t.owner = null;
  const weak = landOrders(s, me, { foe, plan: 'march' }); assert.equal(weak.attacks, 0); assert.ok(weak.orders.every(o => o.stance !== 'attack'));
  let least; for (const bold of [0, 1, 2, 3, 4]) { let n = 1; theirs.units = { [unit]: 40 }; for (; n < 2000; n = Math.ceil(n * 1.1)) { mine.units = { [unit]: n }; if (landOrders(s, me, { foe, plan: 'march', bold }).attacks) break; } if (least) assert.ok(n <= least, `bold ${bold}`); least = n; }
});

test('plans that attack need a war; guarding and coming home do not', () => {
  const { s, me, foe, k } = lab('iron'); s.diplomacy[k].status = 'peace';
  assert.equal(landOrders(s, me, { foe, plan: 'march' }).orders.length, 0); assert.match(landOrders(s, me, { foe, plan: 'raid' }).reason, /peace/);
  assert.match(firePlan(lab('iron').s, me, 'guns', { foe }).reason, /No army has guns/); assert.doesNotMatch(landOrders(s, me, { foe, plan: 'guard' }).reason, /peace/);
  assert.equal(seaOrders(s, me, { foe }).orders.length, 0);
});

test('OPEN FIRE uses every battery once and hurts what it was aimed at', () => {
  const { s, me, foe, home, mine, theirs } = lab('modern'); mine.units = { artillery_corps: 8 }; mine.hp = {}; s.armies.second = { ...structuredClone(mine), id: 'second', name: 'Second' }; theirs.territoryId = terr(home).adj.find(t => s.territories[t]?.owner === foe);
  const before = JSON.stringify([theirs.hp, theirs.units]), p = firePlan(s, me, 'guns', { foe, aim: 'armies' }); assert.equal(p.sources, 2); assert.ok(p.shots.length >= 1); assert.equal(p.shots[0].tid, theirs.territoryId);
  const r = fireAll(s, me, 'guns', { foe, aim: 'armies' }); assert.ok(r.ok && r.fired >= 1, r.reason); assert.notEqual(JSON.stringify([theirs.hp, theirs.units]), before);
  assert.equal(fireAll(s, me, 'guns', { foe, aim: 'armies' }).ok && r.fired === 2, false, 'a battery that has fired is done for the turn');
});

test('drones and missiles stop at the number that was asked for and at the purse', () => {
  const { s, me, foe, mine } = lab('modern'); know(s, me, 'modern'); mine.units = { [Object.keys(mine.units).find(u => !UNIT_BY_ID[u].air)]: 5 }; for (const n of [2, 3, 4]) s.armies['x' + n] = { ...structuredClone(mine), id: 'x' + n, name: 'X' + n };
  const gold = s.resources[me].gold, r = fireAll(s, me, 'drones', { foe, aim: 'armies', weapon: 'armed', limit: 2 }); assert.ok(r.ok, r.reason); assert.equal(r.fired, 2); assert.equal(gold - s.resources[me].gold, 520);
  s.resources[me].gold = 10; assert.equal(fireAll(s, me, 'drones', { foe, weapon: 'armed', limit: 2 }).ok, false); assert.match(firePlan(s, me, 'missiles', { foe, weapon: 'tactical' }).reason, /missile site/);
});

test('opponents at war come first, and only armies in sight are counted', () => {
  const { s, me, foe, theirs } = lab('iron'); assert.equal(warFoes(s, me)[0].id, foe); const f = forcesFacing(s, me, foe); assert.ok(f.us.men > 0 && f.us.armies >= 1);
  const away = Object.keys(s.territories).find(t => Math.hypot(terr(t).lx - terr(theirs.territoryId).lx, terr(t).ly - terr(theirs.territoryId).ly) > 400); for (const a of Object.values(s.armies)) if (a.owner === foe) a.territoryId = away; s.visibility = undefined; s.turn++;
  assert.equal(forcesFacing(structuredClone(s), me, foe).them.armies, 0);
});

test('WHO FIGHTS sets every war office at once, and says so when there is nobody', () => {
  const { s, me } = lab('modern'); s.councils = { ...(s.councils || {}), [me]: {} }; const c = s.civilizations[me], had = c.leaderGpId; c.leaderGpId = null;
  assert.equal(warMode(s, me), null); assert.equal(setWarMode(s, me, 'alone').ok, false); c.leaderGpId = had;
});

test('the price of several launches counts the store once and is what the launches really cost', () => {
  const { s, me, foe, home, target } = lab('modern'); know(s, me, 'modern'); const m = MISSILE_BY_ID.tactical;
  // the lab gives each side one land on a small island: the four nearest lands join them, two to each side
  const far = t => Math.hypot(terr(t).lx - terr(home).lx, terr(t).ly - terr(home).ly), near = Object.keys(s.territories).filter(t => t !== home && t !== target && !s.territories[t].owner).sort((a, b) => far(a) - far(b)).slice(0, 4);
  near.forEach((t, i) => { s.territories[t].owner = i < 2 ? me : foe; if (i > 1) s.armies['y' + i] = { ...structuredClone(s.armies['lab-red']), id: 'y' + i, territoryId: t }; });
  const lands = [home, near[0], near[1]];
  for (const t of lands) (s.territories[t].fieldWorks ??= {}).missile_site = 1;
  s.visibility = undefined; s.resources[me].gold = 1e6; s.arsenals = { [me]: { tactical: 30 } };
  const p = firePlan(s, me, 'missiles', { foe, weapon: 'tactical', limit: 3 }); assert.ok(p.shots.length >= 2, `${p.shots.length} ${p.reason}`);
  assert.equal(p.cost, (p.shots.length - 1) * Math.round(m.cost.gold * missilePrice(s, me)));
  const r = fireAll(s, me, 'missiles', { foe, weapon: 'tactical', limit: p.shots.length }); assert.equal(r.fired, p.shots.length); assert.equal(1e6 - s.resources[me].gold, p.cost);
});
