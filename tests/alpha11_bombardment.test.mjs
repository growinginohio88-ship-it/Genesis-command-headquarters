import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS } from '../honor-of-empires/web/src/data/rules.js';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { GUN_GENERATIONS, isGun, gunGeneration, gunReach, barrageTargets, barrageForecast, armyArtilleryPower, fireArtilleryBarrage } from '../honor-of-empires/web/src/sim/field_works.js';

const GUNS = { renaissance: 'cannon', industrial: 'artillery_corps', modern: 'sp_artillery', future: 'plasma_artillery' };
const saved = {};
/** A real campaign with one gun army next to an enemy army of eight and no city in the way. */
function range(units, era = 'industrial', target = { rifle_division: 8 }) {
  const q = saved[era] ??= (() => {
    const n = historicalRealms(era)[0], settings = { seed: 7, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
    const p = previewWorld(settings, n.people); return Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
  })();
  const st = structuredClone(q.state), me = q.playerId, home = Object.values(st.territories).find(t => t.owner === me && terr(t.id).adj.some(k => st.territories[k])).id;
  const near = terr(home).adj.find(k => st.territories[k]), enemy = Object.keys(st.civilizations).find(c => c !== me);
  st.territories[near].owner = enemy; delete st.cities[near]; delete st.territories[near].fieldWorks;
  st.diplomacy[[me, enemy].sort().join('|')] = { status: 'war', opinion: -100 };
  st.resources[me].gold = 5000; if (!st.research[me].known.includes('gunpowder')) st.research[me].known.push('gunpowder');
  st.nationModernizations = {};
  st.armies = { g: { id: 'g', owner: me, name: 'Guns', territoryId: home, units, hp: {}, xp: {}, morale: 80 }, d: { id: 'd', owner: enemy, name: 'Line', territoryId: near, units: { ...target }, hp: {}, xp: {}, morale: 80 } };
  return { st, me, enemy, home, near, guns: st.armies.g, line: st.armies.d };
}

test('every gun belongs to a generation, and each generation bombards in its own way', () => {
  for (const u of UNITS.filter(u => isGun(u.id))) assert.ok(gunGeneration({ units: { [u.id]: 1 } }), u.id);
  assert.deepEqual(Object.values(GUNS).map(u => gunGeneration({ units: { [u]: 4 } }).id), ['cannon', 'heavy', 'guided', 'kinetic']);
  const keys = ['range', 'power', 'dug'];
  for (let i = 1; i < GUN_GENERATIONS.length; i++) { const a = GUN_GENERATIONS[i - 1], b = GUN_GENERATIONS[i]; assert.ok(b.range >= a.range && b.power > a.power && b.dug < a.dug, `${b.id} improves on ${a.id} in ${keys}`); }
  assert.equal(gunGeneration({ units: { cannon: 9, plasma_artillery: 1 } }).id, 'kinetic', 'a battery of far heavier guns decides');
  assert.equal(gunGeneration({ units: { rifle_division: 4 } }), null);
});

test('the same target loses more men to each newer generation, and old guns are no answer to it', () => {
  const loss = Object.values(GUNS).map(u => { const r = range({ [u]: 4 }); return barrageForecast(r.st, r.guns, r.near).damage; });
  for (let i = 1; i < loss.length; i++) assert.ok(loss[i] > loss[i - 1] * 1.1, loss.join(' '));
});

test('trenches shelter men from round shot far better than from kinetic fire', () => {
  const kept = u => { const r = range({ [u]: 4 }), open = barrageForecast(r.st, r.guns, r.near).damage; r.st.territories[r.near].fieldWorks = { trenches: 3 }; return barrageForecast(r.st, r.guns, r.near).damage / open; };
  assert.ok(kept('cannon') < 0.75); assert.ok(kept('plasma_artillery') > 0.85);
});

test('range follows the generation: guided guns reach the second territory, field guns do not', () => {
  const r = range({ cannon: 6 }), steps = gunReach(r.home, 2, terr), second = [...steps].find(([k, d]) => d === 2 && r.st.territories[k])[0];
  r.st.territories[second].owner = r.enemy;
  assert.equal(barrageTargets(r.st, r.guns, terr).tids.includes(second), false);
  assert.match(fireArtilleryBarrage(r.st, r.me, 'g', second, terr).reason, /next territory/);
  r.guns.units = { sp_artillery: 6 }; r.line.territoryId = second; delete r.st.cities[second];
  assert.ok(barrageTargets(r.st, r.guns, terr).tids.includes(second));
  assert.equal(fireArtilleryBarrage(r.st, r.me, 'g', second, terr).ok, true);
});

test('weapon grade, crews and artillery upgrades count in a bombardment', () => {
  const r = range({ artillery_corps: 4 }), plain = armyArtilleryPower(r.guns, r.st);
  r.guns.equip = { w: 3 }; const graded = armyArtilleryPower(r.guns, r.st); assert.ok(graded > plain);
  r.guns.xp = { artillery_corps: 6 }; assert.ok(armyArtilleryPower(r.guns, r.st) > graded);
});

test('the forecast is exactly what happens: men, nerve, shells and the budget of one turn', () => {
  const r = range({ heavy_howitzer: 6 }), f = barrageForecast(r.st, r.guns, r.near), gold = r.st.resources[r.me].gold, morale = r.line.morale;
  const res = fireArtilleryBarrage(r.st, r.me, 'g', r.near, terr);
  assert.equal(res.ok, true); assert.equal(res.gun, 'heavy');
  assert.equal(r.st.resources[r.me].gold, gold - f.cost); assert.equal(r.line.morale, morale - f.shock);
  assert.ok(Math.abs(r.st.territories[r.near].barrageShare - f.damage) < 1e-9);
  assert.ok(Object.values(r.line.hp).some(h => h < 1));
  assert.ok(barrageForecast(r.st, r.guns, r.near).remaining < 0.26);
});

test('a few obsolete guns against a strong modern army are refused, not wasted', () => {
  const r = range({ cannon: 1 }, 'industrial', { main_battle_tank: 30 }), gold = r.st.resources[r.me].gold, res = fireArtilleryBarrage(r.st, r.me, 'g', r.near, terr);
  assert.equal(res.ok, false); assert.match(res.reason, /too few or too old/); assert.equal(r.st.resources[r.me].gold, gold);
});
