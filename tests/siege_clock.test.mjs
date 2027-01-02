/** Sieges on their own clock (Mark, 30 December 2026): a phase does the work of a turn while the date stands still. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { advanceSiege, siegeOutlook } from '../honor-of-empires/web/src/sim/systems.js';
import { canSiegeAnswer } from '../honor-of-empires/web/src/sim/siege_works.js';
import { siegeModel, siegeDiary, raceHtml } from '../honor-of-empires/web/src/ui/siege_mode.js';

console.warn = () => {};
function siege({ attack = true, wall = 100, food = 60, foeRich = false, garrison = { militia: 12 } } = {}) {
  const nat = historicalRealms('medieval').find(n => /England/.test(n.name)), settings = { startEra: 'medieval', difficulty: 'normal', aiDensity: 'Low', placement: 'Realistic', selectedNationId: nat.id, eventsMode: 'Standard' }, { world, eligible, seed } = previewWorld({ ...settings, seed: 11 });
  const S = Session.newGame({ settings, people: world.selectedPeople, playerName: nat.name, homelandId: eligible[0], seed, world }), st = S.state, me = st.playerCivilizationId; S.instant = true;
  const foe = Object.values(st.civilizations).find(c => c.alive && c.id !== me && !c.isTribe && c.capitalId && st.cities[c.capitalId]).id, by = attack ? me : foe, tid = st.civilizations[attack ? foe : me].capitalId;
  S.commitImmediate(d => {
    d.diplomacy[[me, foe].sort().join('|')] = { status: 'war', opinion: -100, since: 0 }; Object.assign(d.resources[me], { gold: 5000, wood: 5000, stone: 5000 }); Object.assign(d.resources[foe], foeRich ? { gold: 9000, wood: 9000, stone: 9000, manpower: 900 } : { gold: 0, wood: 0, stone: 0 });
    for (const id of [me, foe]) d.research[id].known.push(...['siege_craft', 'siege_engines', 'masonry', 'engineering'].filter(t => !d.research[id].known.includes(t)));
    const src = Object.values(d.armies)[0]; for (const k of Object.keys(d.armies)) if (d.armies[k].territoryId === tid) delete d.armies[k];
    d.armies['army-s'] = { ...structuredClone(src), id: 'army-s', owner: by, name: 'First Army', territoryId: tid, units: { trebuchet: 4, men_at_arms: 14 }, hp: {}, xp: {}, generalId: null, juniorIds: [], order: { stance: 'attack', targetId: tid, fate: 'occupy' }, morale: 85 };
    Object.assign(d.cities[tid], { walls: 2, wallHp: wall, foodStore: food, garrison, siege: { by, turns: 3, walled: true, works: {} } }); return { ok: true };
  });
  return { S, me, foe, tid, phase: () => S.commitImmediate(d => advanceSiege(d, me, tid)), city: () => S.state.cities[tid] };
}
test('a phase wears down walls, food and camp as a turn does, and nothing else in the world moves', () => {
  const g = siege(), before = structuredClone(g.S.state), out = siegeOutlook(g.S.state, g.tid); assert.equal(g.phase().ok, true);
  const s = g.S.state, c = g.city(); assert.equal(c.siege.turns, 4); assert.ok(Math.abs(100 - c.wallHp - out.wallHit) < 1e-9); assert.ok(c.foodStore < 60);
  assert.equal(s.turn, before.turn); assert.deepEqual(s.calendar, before.calendar); for(const [id,res] of Object.entries(s.resources))for(const [k,v] of Object.entries(res))assert.ok(Math.abs(v-before.resources[id][k]+(c.siege.lastPhaseCosts[id]?.paid[k]||0))<1e-8,`${id} ${k}: local expenditure only`); assert.deepEqual(s.production, before.production); assert.deepEqual(s.research, before.research);
  for (const id of Object.keys(before.cities)) if (id !== g.tid) assert.deepEqual(s.cities[id], before.cities[id]); for (const id of Object.keys(before.armies)) if (id !== 'army-s') assert.deepEqual(s.armies[id], before.armies[id]);
});
test('a siege can be fought to its end on one turn: by hunger, or through the breach', () => {
  for (const o of [{ food: 30 }, { wall: 20, garrison: { militia: 2 } }]) {
    const g = siege(o), turn = g.S.state.turn; let n = 0, r; do { r = g.phase(); n++; } while (r.ok && !r.over && n < 80);
    assert.ok(r.over && r.taken, JSON.stringify(r)); assert.equal(g.S.state.territories[g.tid].owner, g.me); assert.equal(g.S.state.turn, turn);
    const rep = g.S.state.battleReports.find(x => x.siege && x.territoryId === g.tid); assert.ok(rep); assert.equal(g.phase().ok, false);
  }
});
test('a turn on which phases were fought adds none; a siege left alone goes on as before', async () => {
  const quiet = g => g.S.commitImmediate(d => { for (const t of Object.values(d.territories)) if (t.owner === g.foe && t.id !== g.tid && d.cities[t.id]) d.cities[t.id].garrison = {}; for (const a of Object.values(d.armies)) if (a.owner === g.foe) delete d.armies[a.id]; d.resources[g.foe].manpower = 0; d.cities[g.tid].garrison = {}; for (const id of Object.keys(d.production)) if (d.territories[id]?.owner === g.foe) d.production[id] = { queue: [] }; return { ok: true }; }); // nobody comes to relieve the city
  const g = siege({ food: 90, garrison: {} }); quiet(g); g.phase(); g.phase(); assert.equal(g.city().siege.turns, 5); await g.S.endTurn(); assert.equal(g.city().siege.turns, 5); quiet(g); await g.S.endTurn(); assert.equal(g.city().siege.turns, 6);
});
test('the defender answers between phases, and an answer is ready again after three of them', () => {
  const g = siege({ wall: 65, food: 90, foeRich: true }); g.phase(); const c = g.city(); assert.equal(c.siege.answeredAt?.repair, 3, 'the walls are repaired before the phase');
  assert.match(canSiegeAnswer(g.S.state, g.foe, g.tid, 'repair'), /Ready again in 2 phases/); assert.ok(g.S.state.resources[g.foe].stone < 9000);
});
test('a relief army stops the phases, and a stranger cannot lead them', () => {
  const g = siege(); assert.equal(advanceSiege(structuredClone(g.S.state), 'nobody', g.tid).ok, false);
  g.S.commitImmediate(d => { d.armies.help = { ...structuredClone(d.armies['army-s']), id: 'help', owner: g.foe, order: null }; return { ok: true }; }); assert.match(g.phase().reason, /relief army/i); assert.equal(g.city().siege.turns, 3);
});
test('the besieged player may fight on today too, and the screen speaks of phases', () => {
  const g = siege({ attack: false, food: 90, garrison: { men_at_arms: 40 } }), r = g.phase(); assert.equal(r.ok, true); const m = siegeModel(g.S.state, g.tid, g.me); assert.equal(m.siege.turns, 4); assert.match(raceHtml(m), /phases/); assert.doesNotMatch(raceHtml(m), /\bturns?\b/);
  for (const d of siegeDiary(g.S.state, m)) assert.ok(d.turn <= 4);
});
