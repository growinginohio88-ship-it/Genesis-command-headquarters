/** Fronts and trenches (30 December 2026): one clean line, trenches stormed line by line, orders given on the map. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { fightBattleRound, fightForTrenches } from '../honor-of-empires/web/src/sim/systems.js';
import { joinBorder, smoothLine, trenchRuns, badgePlace } from '../honor-of-empires/web/src/ui/front_lines.js';
import { frontBattles, tapObjective, refreshFronts } from '../honor-of-empires/web/src/ui/front_command.js';

console.warn = () => {};
const world = (phase = 'offensive', trenches = 3, extra = {}) => ({ turn: 5, playerCivilizationId: 'a', newsLog: [], meta: { nextIds: { news: 1 } }, civilizations: { a: { isPlayer: true, displayName: 'France' }, b: { displayName: 'Germany' } }, cities: {}, territories: { 681: { id: '681', owner: 'b', fieldWorks: { trenches } } }, e: { territoryId: '681', attackerId: 'a', defenderId: 'b', phase, ...extra } });

test('one trench line falls in a turn, however many phases are fought, and never to the opening guns', () => {
  const s = world(), depth = () => s.territories[681].fieldWorks.trenches;
  s.e.phase = 'preparation'; assert.equal(fightForTrenches(s, s.e, 3, true), null); assert.equal(depth(), 3);
  s.e.phase = 'offensive'; assert.equal(fightForTrenches(s, s.e, 3, true), 'taken'); assert.equal(depth(), 2);
  assert.equal(fightForTrenches(s, s.e, 2, true), null); assert.equal(depth(), 2);
  s.turn++; assert.equal(fightForTrenches(s, s.e, 2, true), 'taken'); s.turn++; fightForTrenches(s, s.e, 1, true);
  assert.equal(depth(), 0); assert.deepEqual([s.e.trenchLines, s.e.trenchesTaken], [3, 3]);
});
test('a defender with the upper hand takes a line back in the lull, but never more than was lost', () => {
  const s = world('offensive', 2); fightForTrenches(s, s.e, 2, true); s.turn++;
  s.e.phase = 'offensive'; assert.equal(fightForTrenches(s, s.e, 1, false), null);
  s.e.phase = 'consolidation'; assert.equal(fightForTrenches(s, s.e, 1, false), 'retaken'); assert.equal(s.territories[681].fieldWorks.trenches, 2);
  s.turn++; assert.equal(fightForTrenches(s, s.e, 2, false), null); assert.equal(s.e.trenchesTaken, 0);
});
test('a battle without trenches, and land that has changed hands, are left alone', () => {
  const s = world('offensive', 0); assert.equal(fightForTrenches(s, s.e, 0, true), null); assert.equal(s.e.trenchLines, undefined);
  const t = world(); t.territories[681].owner = 'a'; assert.equal(fightForTrenches(t, t.e, 3, true), null); assert.equal(t.territories[681].fieldWorks.trenches, 3);
});

test('border pieces in any order and direction become one line that faces the enemy all along', () => {
  const own = { x: 0, y: 50 }, other = { x: 100, y: 50 }, zig = Array.from({ length: 41 }, (_, i) => ({ x: 50 + (i % 2 ? 6 : -6), y: i * 5 }));
  const segs = zig.slice(1).map((b, i) => { const a = zig[i], flip = i % 3 === 0, [p, q] = flip ? [b, a] : [a, b]; return { ax: p.x, ay: p.y, bx: q.x, by: q.y, tid: i < 20 ? '1' : '2', foe: '9', own, other }; }).sort((a, b) => (a.ay * 7919) % 101 - (b.ay * 7919) % 101);
  const lines = joinBorder(segs); assert.equal(lines.length, 1); assert.equal(lines[0].legs.length, 40);
  const pts = smoothLine(lines[0], p => p); assert.ok(pts.every(q => q.nx > .8), 'every point looks at the enemy');
  assert.ok(pts.slice(6, -6).every(q => Math.abs(q.x - 50) < 4), 'the zigzag of the border is smoothed');
  const mine = trenchRuns(pts, -10, q => q.tid === '1'); assert.equal(mine.length, 1); assert.ok(mine[0].every(q => q.x < 47));
  assert.ok(trenchRuns(pts, -10, () => true, { grow: .5 })[0].length < pts.length * .6);
  assert.equal(joinBorder([]).length, 0);
});
test('a front\'s name stands on our side of the line and clear of a town', () => {
  const pts = Array.from({ length: 60 }, (_, i) => ({ x: 200, y: 60 + i * 4, nx: 1, ny: 0 })), box = { CW: 400, CH: 360 };
  const free = badgePlace(pts, 80, 20, box); assert.ok(free.x < 170);
  const moved = badgePlace(pts, 80, 20, { ...box, taken: [{ x: free.x, y: free.y, r: 18 }] }); assert.ok(Math.hypot(moved.x - free.x, moved.y - free.y) > 15);
});

function campaign() {
  const nat = historicalRealms('industrial').find(n => /France|French/.test(n.name)), settings = { startEra: 'industrial', difficulty: 'normal', aiDensity: 'Low', placement: 'Realistic', selectedNationId: nat.id, eventsMode: 'Standard' }, { world, eligible, seed } = previewWorld({ settings, seed: 'front-trenches' });
  const S = Session.newGame({ settings, people: world.selectedPeople, playerName: nat.name, homelandId: eligible[0], seed, world }), me = S.state.playerCivilizationId; S.instant = true; let foe, line, front;
  S.commitImmediate(d => {
    const n = {}; for (const t of Object.values(d.territories)) if (t.owner === me) for (const x of terr(t.id).adj) { const o = d.territories[x]?.owner; if (o && o !== me) (n[o] ??= []).push([t.id, x]); }
    [foe, line] = Object.entries(n).sort((a, b) => b[1].length - a[1].length)[0]; const [home, there] = line[0];
    d.diplomacy[[me, foe].sort().join('|')] = { status: 'war', opinion: -100, since: 0 };
    for (const id of [me, foe]) for (const t of ['trench_warfare', 'mechanized_warfare', 'total_war']) if (!d.research[id].known.includes(t)) d.research[id].known.push(t);
    const src = Object.values(d.armies)[0]; for (const k of Object.keys(d.armies)) if ([home, there].includes(d.armies[k].territoryId)) delete d.armies[k];
    const army = (id, owner, territoryId, units) => { d.armies[id] = { ...structuredClone(src), id, owner, name: id, territoryId, units, hp: {}, xp: {}, generalId: null, juniorIds: [], order: null, morale: 90 }; };
    army('ours', me, there, { heavy_howitzer: 12, trench_infantry: 60 }); army('guard', me, home, { trench_infantry: 4 }); army('theirs', foe, there, { trench_infantry: 8 });
    d.armies.ours.order = { stance: 'attack', targetId: there, fate: 'occupy' }; d.territories[there].fieldWorks = { trenches: 3 }; front = there; return { ok: true };
  });
  return { S, me, foe, front };
}
test('in a real battle the lines are stormed over several turns, and the front leads to its battle', async () => {
  const g = campaign(), S = g.S, find = () => Object.values(S.state.activeEngagements || {}).find(e => e.territoryId === g.front);
  await S.endTurn(); let e = find(); assert.ok(e, 'the armies meet'); assert.equal(e.trenchLines, 3);
  const taken = []; for (let i = 0; i < 12 && find(); i++) { const before = find().trenchesTaken || 0, turn = S.state.turn; S.commitImmediate(d => fightBattleRound(d, g.me, find().key)); e = find(); if (e) { taken.push([turn, (e.trenchesTaken || 0) - before]); assert.equal(3 - (S.state.territories[g.front].fieldWorks.trenches || 0), e.trenchesTaken || 0); assert.ok(e.lostTotal.attacker > 0 && e.lostTotal.defender > 0); } }
  assert.ok(taken.filter(x => x[1] > 0).length <= 1, 'one line a turn at most'); assert.ok(taken.some(x => x[1] > 0), JSON.stringify(taken));
});
test('with a front\'s orders open, a tap on that enemy\'s land sets the objective; other land does not', () => {
  const g = campaign(), S = g.S, calls = [], ui = { s: S, get st() { return S.state; }, order: o => S.issue ? S.issue(o) : S.order(o), toast: t => calls.push(t), map: { isExplored: () => true, invalidate() {}, playScene() {} }, mapCommand: null, showMapCommand(kind, id) { this.mapCommand = { kind, id }; }, clearMapCommand() { this.mapCommand = null; } };
  S.commitImmediate(d => { d.fronts = { f1: { id: 'f1', owner: g.me, enemy: g.foe, name: 'Army Group North', armies: ['guard'], stance: 'hold' } }; return { ok: true }; });
  refreshFronts(ui); assert.equal(tapObjective(ui, g.front), false, 'no front is open'); ui.mapCommand = { kind: 'front', id: 'f1' };
  assert.equal(tapObjective(ui, S.state.armies.guard.territoryId), false); assert.equal(tapObjective(ui, null), false);
  assert.equal(frontBattles(S.state, ui.frontViews[0]).length, 0);
  assert.equal(tapObjective(ui, g.front), true); assert.equal(ui.frontViews[0].outlook.objectiveId, g.front);
  assert.equal(tapObjective(ui, g.front), false, 'a second tap opens the land itself');
});
