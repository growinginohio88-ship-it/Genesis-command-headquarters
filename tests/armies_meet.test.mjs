// Armies and fleets at war that move into each other must fight: nobody walks past the enemy or trades places with it.
import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import * as SY from '../honor-of-empires/web/src/sim/systems.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { ZONES } from '../honor-of-empires/web/src/sim/sea.js';

const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', startEra: 'medieval', people: 'woodland', seed: 5 };
const preview = previewWorld(settings);
const session = Session.newGame({ settings, people: settings.people, playerName: 'Meeting', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
const pid = session.playerId;
const force = (id, owner, territoryId, order, units = { spearmen: 5 }) => ({ id, owner, name: id, territoryId, units: { ...units }, hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])), xp: Object.fromEntries(Object.keys(units).map(u => [u, 0])), morale: 100, fatigue: 0, organization: 100, generalId: null, order });

/** Two empty lands side by side, one ours and one the enemy's, with a third beyond the enemy's. */
function border(status = 'war') {
  const s = structuredClone(session.state); s.turn = Math.max(1, s.turn); s.armies = {}; s.activeEngagements = {};
  const foe = Object.keys(s.civilizations).find(id => id !== pid && s.civilizations[id].alive && !s.civilizations[id].isTribe);
  const free = id => !s.cities[id] && !s.territories[id].owner;
  let ours, theirs, beyond;
  for (const id of MAP.ids) {
    if (!free(id)) continue;
    for (const n of (terr(id).adj || []).filter(free)) {
      const far = (terr(n).adj || []).find(x => x !== id && free(x) && !(terr(id).adj || []).includes(x));
      if (far) { ours = id; theirs = n; beyond = far; break; }
    }
    if (beyond) break;
  }
  s.territories[ours].owner = pid; s.territories[theirs].owner = foe; s.territories[beyond].owner = foe;
  (s.diplomacy[[pid, foe].sort().join('|')] ??= {}).status = status;
  return { s, foe, ours, theirs, beyond };
}
const turn = s => SY.createSystems().militaryUpdates(s);
const battles = s => Object.values(s.activeEngagements || {});
const attack = targetId => ({ stance: 'attack', targetId, fate: 'occupy' });

for (const [name, instant] of [['both armies march at the end of the turn', false], ['ours marches the moment it is ordered', true]]) {
  test(`armies ordered into each other's land fight instead of trading places: ${name}`, () => {
    const { s, foe, ours, theirs } = border();
    s.armies.A = force('A', pid, ours, attack(theirs));
    s.armies.B = force('B', foe, theirs, attack(ours));
    if (instant) assert.equal(SY.marchNow(s, 'A'), true);
    turn(s);
    assert.equal(battles(s).length, 1, 'one battle');
    assert.deepEqual([...battles(s)[0].attackerArmyIds, ...battles(s)[0].defenderArmyIds].sort(), ['A', 'B']);
    assert.ok(battles(s)[0].rounds >= 1, 'the battle was fought, not only announced');
  });
}

test('an army cannot march on while an enemy stands on the same ground, and goes on once the way is clear', () => {
  const { s, foe, ours, theirs, beyond } = border();
  s.armies.A = force('A', pid, theirs, { stance: 'move', targetId: ours });
  s.armies.B = force('B', foe, theirs, null);
  assert.equal(SY.marchNow(s, 'A'), false, 'held by the enemy beside it');
  assert.equal(s.armies.A.territoryId, theirs);
  assert.equal(s.armies.A.order.targetId, ours, 'the order is kept for after the battle');
  delete s.armies.B;
  assert.equal(SY.marchNow(s, 'A'), true);
  assert.equal(s.armies.A.territoryId, ours);
  assert.ok(beyond);
});

test('an army on a long march is stopped by an enemy in its path', () => {
  const { s, foe, ours, theirs, beyond } = border();
  s.armies.A = force('A', pid, ours, attack(beyond), { horsemen: 4 });
  s.armies.B = force('B', foe, theirs, attack(ours));
  for (let i = 0; i < 2 && !battles(s).length; i++) { turn(s); s.turn++; }
  assert.equal(battles(s).length, 1);
});

test('a retreat still leaves, and nations at peace pass each other freely', () => {
  const a = border();
  a.s.armies.A = force('A', pid, a.theirs, { stance: 'retreat', targetId: a.ours });
  a.s.armies.B = force('B', a.foe, a.theirs, null);
  turn(a.s);
  assert.equal(a.s.armies.A.territoryId, a.ours);
  assert.equal(battles(a.s).length, 0);
  const b = border('alliance');
  b.s.armies.A = force('A', pid, b.theirs, { stance: 'move', targetId: b.ours });
  b.s.armies.B = force('B', b.foe, b.theirs, null);
  assert.equal(SY.marchNow(b.s, 'A'), true);
});

test('a force with no soldiers left holds nobody', () => {
  const { s, foe, ours, theirs } = border();
  s.armies.A = force('A', pid, theirs, { stance: 'move', targetId: ours });
  s.armies.B = force('B', foe, theirs, null, { spearmen: 0 });
  assert.equal(SY.marchNow(s, 'A'), true);
});

test('fleets that sail into each other fight instead of trading places', () => {
  const { s, foe } = border();
  const coastal = z => z && z.kind === 'coastal';
  const start = [...ZONES.values()].find(z => coastal(z) && z.nb.some(n => coastal(ZONES.get(n)))), from = start.id, to = start.nb.find(n => coastal(ZONES.get(n)));
  s.armies.A = force('A', pid, from, { stance: 'attack', targetId: to }, { galley: 3 });
  s.armies.B = force('B', foe, to, { stance: 'attack', targetId: from }, { galley: 3 });
  turn(s);
  assert.equal(battles(s).filter(e => e.naval).length, 1);
});
