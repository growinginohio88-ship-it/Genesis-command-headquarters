import test from 'node:test';
import assert from 'node:assert/strict';
const B = '../honor-of-empires/web/src/';
const { Session, previewWorld } = await import(B + 'sim/session.js');
const { courtView, resolveCourt, pollOf } = await import(B + 'sim/succession.js');
const { thrusts, planLabel } = await import(B + 'ui/battle_plans.js');
const start = (startEra, seed) => { const set = { startEra, seed }, p = previewWorld(set); const s = Session.newGame({ settings: set, people: 'mediterranean', playerName: 'Test', homelandId: p.eligible[0], seed: p.seed, world: p.world }); s.instant = true; return s; };
const rich = (s, govs = []) => s.commitImmediate(d => { const p = s.playerId; d.resources[p].influence = 999; d.resources[p].gold = 9000; d.civilizations[p].unlockedGovs = govs; return { ok: true }; });

test('an order is carried out when it is given, and leaves nothing waiting', () => {
  const s = start('industrial', 'now'), pid = s.playerId; rich(s); const before = s.state.civilizations[pid].taxRate, turn = s.state.turn, to = before === 40 ? 55 : 40;
  const r = s.order({ type: 'set_tax', rate: to }); assert.ok(r.accepted, r.reason);
  assert.equal(s.state.civilizations[pid].taxRate, to); assert.equal(s.state.turn, turn); assert.equal((s.pending || []).length, 0);
});

test('an army marches once in a turn, however often it is told to', async () => {
  const s = start('industrial', 'march'), pid = s.playerId, { terr } = await import(B + 'sim/world.js'); rich(s);
  const own = t => s.state.territories[t]?.owner === pid; const a = Object.values(s.state.armies).find(x => x.owner === pid && terr(x.territoryId).adj.some(own)); assert.ok(a);
  const next = terr(a.territoryId).adj.find(own); assert.ok(s.order({ type: 'army_move', stance: 'move', armyId: a.id, targetId: next }).accepted); const at = s.state.armies[a.id].territoryId; assert.equal(at, next);
  s.order({ type: 'army_move', stance: 'move', armyId: a.id, targetId: a.territoryId }); assert.equal(s.state.armies[a.id].territoryId, at);
});

test('a new government asks at once who shall lead it', () => {
  const s = start('industrial', 'el'), pid = s.playerId; rich(s, ['democratic_republic']);
  const r = s.order({ type: 'set_government', govId: 'democratic_republic' }); assert.ok(r.accepted, r.reason);
  const v = courtView(s.state, pid); assert.ok(v && (v.people?.length || v.choices?.length));
});

test('the people elect by record and mood: the poll adds up, and the player does not always win', async () => {
  let held = 0, won = 0;
  for (const seed of ['a', 'b', 'c']) {
    const s = start('industrial', seed), pid = s.playerId; rich(s, ['democratic_republic']); s.order({ type: 'set_government', govId: 'democratic_republic' });
    for (let t = 0; t < 45; t++) {
      for (let i = 0; i < 9; i++) { const v = courtView(s.state, pid); if (!v) break; if (v.people && v.polls) { const sum = Object.values(v.polls).reduce((n, x) => n + x, 0); assert.ok(Math.abs(sum - 100) <= 2, `poll ${sum}`); } if (v.votes) { held++; if (v.title === 'Victory') won++; } const id = v.people ? v.people.at(-1).id : (v.choices.find(c => !c.locked) || v.choices[0]).id; s.commitImmediate(d => resolveCourt(d, pid, id)); }
      await s.endTurn();
    }
  }
  assert.ok(held >= 3, `${held} elections`); assert.ok(won < held, 'the player\'s favourite can lose'); assert.equal(typeof pollOf, 'function');
});

test('arrows: the strongest blow is the main attack, the others come round a flank', () => {
  const spots = { t: { x: 0, y: 0 }, a: { x: 0, y: 10 }, b: { x: 10, y: 2 }, c: { x: -10, y: 2 } }, power = { x: 9, y: 3, z: 3 };
  const list = thrusts([{ id: 'x', from: 'a', to: 't' }, { id: 'y', from: 'b', to: 't' }, { id: 'z', from: 'c', to: 't' }], id => spots[id], m => power[m.id ?? m]);
  const words = list.map(a => planLabel(a, true)); assert.ok(words.includes('MAIN ATTACK')); assert.ok(words.includes('LEFT FLANK') && words.includes('RIGHT FLANK'), words.join());
});
