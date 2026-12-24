import test from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, FRONT, UNIT_BY_ID, TECH_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { eraStartConfig, historicalRealms, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../../honor-of-empires/web/src/sim/session.js';
import { validateOrder } from '../../honor-of-empires/web/src/sim/orders.js';
import { frontPowers, sharedBorder, plannedFronts, frontEditOrder, planFronts, frontOutlook, secondLine } from '../../honor-of-empires/web/src/sim/front_ops.js';
import { quoteFieldWork, quoteFrontWorks, buildFrontWorks, fieldWorkDefensePct, barrageTargets, armyArtilleryPower, fireArtilleryBarrage } from '../../honor-of-empires/web/src/sim/field_works.js';
import { siegeOutlook } from '../../honor-of-empires/web/src/sim/systems.js';

const WAR_TECHS = ['trench_warfare', 'mechanized_warfare', 'total_war'];
function campaign(era, nationName, enemyName, known = []) {
  const n = historicalRealms(era).find(x => x.name.includes(nationName));
  const settings = { seed: 7, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
  const p = previewWorld(settings, n.people);
  const s = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
  const st = structuredClone(s.state), me = s.playerId, enemy = Object.values(st.civilizations).find(c => c.id !== me && c.displayName.includes(enemyName)).id;
  st.research[me].known = [...st.research[me].known.filter(t => !WAR_TECHS.includes(t)), ...known];
  st.fronts ??= {};
  Object.assign(st.resources[me], { gold: 5000, stone: 5000, wood: 5000 });
  const k = [me, enemy].sort().join('|'); st.diplomacy[k] = { ...st.diplomacy[k], status: 'war', opinion: -100 };
  const border = sharedBorder(st, me, enemy);
  for (const id of Object.keys(st.armies)) if ([me, enemy].includes(st.armies[id].owner)) delete st.armies[id];
  for (const id of border.enemyLine) if (st.cities[id]) st.cities[id].garrison = { militia: 1 };
  const add = (id, owner, territoryId, units) => { st.armies[id] = { id, owner, name: id, territoryId, units, hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])), xp: {}, generalId: null, juniorIds: [], order: null, morale: 80, fatigue: 0 }; return st.armies[id]; };
  return { s, st, me, enemy, border, add };
}
const order = (st, me, o) => validateOrder({ orderId: 'x', civId: me, expectedTurn: st.turn, ...o }, st, []);

test('each age brings its own way of war, and an age never starts with the systems it is meant to discover', () => {
  const systemTech = (era, name) => ERAS.find(e => e.id === era).systems.find(s => s.name === name)?.tech;
  assert.equal(systemTech('iron', 'Earthworks'), 'engineering');
  assert.equal(systemTech('medieval', 'Siege Warfare'), 'siege_engines');
  assert.equal(systemTech('renaissance', 'Artillery Bombardment'), 'gunpowder');
  assert.equal(systemTech('industrial', 'Trench Warfare'), 'trench_warfare');
  assert.equal(systemTech('industrial', 'Fronts & Army Groups'), 'mechanized_warfare');
  assert.equal(systemTech('industrial', 'Total War'), 'total_war');
  assert.equal(systemTech('future', 'Space Programme'), 'orbital_mechanics');
  assert.ok(TECH_BY_ID.mechanized_warfare.requires.includes('trench_warfare'), 'fronts can only follow trenches');
  assert.ok(TECH_BY_ID.total_war.requires.includes('mechanized_warfare'), 'offensives can only follow fronts');
  const industrial = eraStartConfig('industrial');
  for (const t of [...WAR_TECHS, 'combustion']) assert.ok(!industrial.known.includes(t), `an 1871 start must still research ${t}`);
  for (const u of Object.values(UNIT_BY_ID)) if (u.role === 'armor') assert.ok(!industrial.known.includes(u.requires), `${u.id} is not available in 1871`);
  for (const id of Object.keys(industrial.units)) assert.ok(industrial.known.includes(UNIT_BY_ID[id].requires), `${id} is backed by its own technology`);
  const modern = eraStartConfig('modern').known;
  for (const t of WAR_TECHS) assert.ok(modern.includes(t));
  assert.ok(!modern.includes('orbital_mechanics'), 'orbital warfare waits for the Future Era');
  assert.ok(eraStartConfig('future').known.includes('orbital_mechanics'));
});

test('trench lines only defend; fronts hold and fall back; only Total War attacks', () => {
  const { st, me, enemy, border, add } = campaign('industrial', 'German Empire', 'French');
  add('a1', me, border.line[0], { rifle_division: 6 });
  const create = (stance, extra = {}) => order(st, me, { type: 'create_front', enemyCivId: enemy, armyIds: ['a1'], stance, ...extra });
  assert.deepEqual([frontPowers(st, me).any, create('hold') === true], [false, false], 'nothing before Trench Warfare');
  st.research[me].known.push('trench_warfare');
  assert.equal(create('hold'), true);
  for (const x of ['fallback', 'advance', 'spearhead']) assert.notEqual(create(x), true, `a trench line cannot ${x}`);
  st.research[me].known.push('mechanized_warfare');
  assert.equal(create('fallback'), true);
  assert.notEqual(create('advance'), true);
  assert.notEqual(create('hold', { objectiveId: st.civilizations[enemy].capitalId }), true, 'objectives wait for Total War');
  st.research[me].known.push('total_war');
  for (const x of ['hold', 'fallback', 'advance', 'spearhead']) assert.equal(create(x, { objectiveId: st.civilizations[enemy].capitalId }), true, x);
});

test('a front has no trenches until they are built, and building them is paid for', () => {
  const { st, me, enemy, border, add } = campaign('industrial', 'German Empire', 'French', ['trench_warfare']);
  add('a1', me, border.line[0], { rifle_division: 6 });
  st.fronts.f = { id: 'f', owner: me, enemy, armies: ['a1'], stance: 'hold', name: 'Trench Line One' };
  planFronts(st);
  for (const id of border.line) { assert.ok(!st.territories[id].fieldWorks?.trenches); assert.equal(fieldWorkDefensePct(st, id), 0); }
  const q = quoteFrontWorks(st, me, border.line, 'trenches'), gold = st.resources[me].gold;
  assert.equal(q.ok, true);
  assert.equal(buildFrontWorks(st, me, border.line, 'trenches').ok, true);
  assert.equal(st.resources[me].gold, gold - q.cost.gold);
  for (const id of border.line) { assert.equal(st.territories[id].fieldWorks.trenches, 1); assert.equal(fieldWorkDefensePct(st, id), 15); }
  st.research[me].known = st.research[me].known.filter(t => t !== 'trench_warfare');
  assert.equal(quoteFrontWorks(st, me, border.line, 'trenches').ok, false);
});

test('ADVANCE attacks when the odds are good, and holds when they are not', () => {
  const { st, me, enemy, border, add } = campaign('industrial', 'German Empire', 'French', WAR_TECHS);
  for (let i = 0; i < 4; i++) add('a' + i, me, border.line[0], { rifle_division: 12, artillery_corps: 3 });
  st.fronts.f = { id: 'f', owner: me, enemy, armies: ['a0', 'a1', 'a2', 'a3'], stance: 'advance', name: 'Army Group North' };
  const strong = structuredClone(st); planFronts(strong);
  const hits = Object.values(strong.armies).filter(a => a.owner === me && a.order?.stance === 'attack');
  assert.ok(hits.length > 0, 'a strong group attacks');
  assert.equal(frontOutlook(st, st.fronts.f).odds, 'strong');
  for (const id of border.enemyLine) st.armies['e' + id] = { ...structuredClone(st.armies.a0), id: 'e' + id, owner: enemy, territoryId: id, units: { rifle_division: 90 }, hp: { rifle_division: 1 } };
  assert.notEqual(frontOutlook(st, st.fronts.f).odds, 'strong');
  planFronts(st);
  assert.equal(Object.values(st.armies).filter(a => a.owner === me && a.order?.stance === 'attack').length, 0, 'no hopeless attacks');
});

test('FALL BACK gives up the border for the line behind it; reaching the objective ends the offensive', () => {
  const { st, me, enemy, border, add } = campaign('modern', 'United States', 'Mexic', WAR_TECHS);
  add('a0', me, border.line[0], { motorised_infantry: 8 });
  const f = st.fronts.f = { id: 'f', owner: me, enemy, armies: ['a0'], stance: 'fallback', name: 'Army Group North' };
  const back = secondLine(st, f, border.line); assert.ok(back.length);
  planFronts(st);
  assert.ok(back.includes(st.armies.a0.order.targetId));
  const goal = border.enemyLine[0]; Object.assign(f, { stance: 'advance', objectiveId: goal });
  st.territories[goal].owner = me;
  planFronts(st);
  assert.equal(f.stance, 'hold'); assert.equal(f.objectiveId, undefined);
});

test('the player sees queued front orders at once, and changing them never piles orders up', () => {
  const { st, me, enemy, border, add } = campaign('industrial', 'German Empire', 'French', WAR_TECHS);
  add('a0', me, border.line[0], { rifle_division: 6 }); add('a1', me, border.line[0], { rifle_division: 6 });
  const make = { type: 'create_front', orderId: 'o1', civId: me, enemyCivId: enemy, armyIds: ['a0'], stance: 'hold' };
  const [v] = plannedFronts(st, me, [make]);
  assert.equal(v.isNew, true);
  const e = frontEditOrder(st, v, { armies: ['a0', 'a1', 'a1'], stance: 'advance' });
  assert.deepEqual(e.cancel, ['o1']);
  assert.deepEqual([e.order.type, e.order.armyIds, e.order.stance], ['create_front', ['a0', 'a1'], 'advance']);
  st.fronts.f = { id: 'f', owner: me, enemy, armies: ['a0'], stance: 'hold', name: 'Army Group North' };
  const [w] = plannedFronts(st, me, [{ type: 'set_front', orderId: 'o2', civId: me, frontId: 'f', stance: 'advance' }]);
  assert.equal(w.stance, 'advance');
  assert.equal(frontEditOrder(st, w, { stance: 'hold' }).order, null, 'back to what it was: no order needed');
});

test('the older defences: earthworks need Engineering, bombardment needs Gunpowder and guns', () => {
  const { st, me, enemy, border, add } = campaign('industrial', 'German Empire', 'French');
  const home = border.line[0], target = terr(home).adj.find(id => st.territories[id].owner === enemy);
  const known = st.research[me].known;
  st.research[me].known = known.filter(t => t !== 'engineering');
  assert.equal(quoteFieldWork(st, me, home, 'earthworks').ok, false);
  st.research[me].known = known;
  assert.equal(quoteFieldWork(st, me, home, 'earthworks').ok, true);
  const foot = add('foot', me, home, { rifle_division: 6 }), guns = add('guns', me, home, { rifle_division: 6, artillery_corps: 6 }), old = add('old', me, home, { trebuchet: 6, catapult: 6 });
  assert.equal(barrageTargets(st, foot, terr(home).adj).ok, false);
  assert.equal(armyArtilleryPower(old), 0, 'trebuchets fight at the walls, not from the next territory');
  assert.ok(barrageTargets(st, guns, terr(home).adj).tids.includes(target));
  st.research[me].known = known.filter(t => t !== 'gunpowder');
  assert.equal(barrageTargets(st, guns, terr(home).adj).ok, false);
  assert.equal(fireArtilleryBarrage(st, me, 'guns', target, terr).ok, false);
  st.research[me].known = known;
  const gold = st.resources[me].gold;
  assert.equal(fireArtilleryBarrage(st, me, 'guns', target, terr).ok, true);
  assert.ok(st.resources[me].gold < gold);
  assert.equal(barrageTargets(st, guns, terr(home).adj).ok, false, 'one bombardment a turn');
});

test('Medieval siege plans need Siege Engines and trade walls against food', () => {
  const { st, me, enemy, border, add } = campaign('medieval', 'England', 'Scot');
  const tid = border.enemyLine[0] ?? Object.values(st.territories).find(t => t.owner === enemy && st.cities[t.id]).id;
  Object.assign(st.cities[tid], { walls: 2, wallHp: 100, foodStore: 40, siege: { by: me, turns: 1 } });
  add('a0', me, tid, { trebuchet: 4, men_at_arms: 8 });
  const plan = p => order(st, me, { type: 'siege_plan', territoryId: tid, plan: p });
  assert.equal(plan('walls'), true); assert.equal(plan('starve'), true); assert.notEqual(plan('nonsense'), true);
  const base = siegeOutlook(st, tid, null), walls = siegeOutlook(st, tid, 'walls'), starve = siegeOutlook(st, tid, 'starve');
  assert.ok(walls.wallTurns < starve.wallTurns && walls.wallTurns <= base.wallTurns);
  assert.ok(starve.foodTurns < walls.foodTurns && starve.foodTurns <= base.foodTurns);
  st.research[me].known = st.research[me].known.filter(t => t !== 'siege_engines');
  assert.notEqual(plan('walls'), true);
});

test('front thresholds follow the measured odds of battle', () => {
  assert.ok(FRONT.advanceRatio >= 1.5 && FRONT.spearheadRatio >= 1.25 && FRONT.spearheadRatio < FRONT.advanceRatio);
});
