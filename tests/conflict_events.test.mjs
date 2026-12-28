import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
const W = '../honor-of-empires/web/src/';
const { CONFLICTS, CONFLICT_EVENTS } = await import(W + 'data/conflict_events.js');
const { EVENT_BY_ID } = await import(W + 'data/events.js');
const { historicalRealms } = await import(W + 'sim/world.js');
const { Session, previewWorld } = await import(W + 'sim/session.js');
const { castConflict, conflictDueTurn, conflictCardFits } = await import(W + 'sim/conflicts.js');
const { pairKey, withArticle, fillNation } = await import(W + 'sim/util.js');
const start = (era, name) => {
  const n = historicalRealms(era).find(x => x.name === name), settings = { difficulty: 'Classic', aiDensity: 'Medium', eventsMode: 'Standard', startingResources: 'Standard', customTraits: [], startEra: era, seed: 7, placement: 'Realistic', nationSize: 'Historical', selectedNationId: n.id, people: n.people };
  const p = previewWorld(settings); return Session.newGame({ settings, people: n.people, playerName: name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
};
test('both sides of every named conflict are on the map of that start, and every card leads somewhere', () => {
  for (const x of CONFLICTS) {
    const names = new Set([...historicalRealms(x.era), ...historicalRealms(x.era, 1930)].filter(r => !r.otherCentury).map(r => r.name));
    for (const side of [x.a, x.b]) for (const n of side.split('|')) if (!n.startsWith('*')) assert.ok(names.has(n), `${x.id}: ${n}`);
    for (const role of ['a', 'w', 'p', 'b']) { const ev = EVENT_BY_ID[`cf_${x.id}_${role}`]; assert.equal(ev.choices.length, 3); assert.ok(ev.text.split(/\s+/).length <= 50, `${ev.id} is too long`); for (const c of ev.choices) if (c.next) assert.ok(EVENT_BY_ID[c.next], c.next); }
  }
  for (const ev of CONFLICT_EVENTS) assert.ok(existsSync(new URL(`${W}assets/events/${ev.art}.webp`, import.meta.url)), `${ev.id}: ${ev.art}`);
});
test('the player can stand on either side, and the war choice makes a war', () => {
  const s = start('modern', 'Ukraine'), st = structuredClone(s.state), pid = s.playerId, x = CONFLICTS.find(c => c.id === 'ukraine'), cast = castConflict(st, x);
  assert.equal(cast.b, pid); assert.equal(st.civilizations[cast.a].homeName, 'Russian Federation');
  const due = conflictDueTurn(st, x); assert.ok(due >= x.from && due <= x.to);
  assert.ok(conflictCardFits(st, cast.a, EVENT_BY_ID.cf_ukraine_p, pid)); assert.ok(!conflictCardFits(st, cast.a, EVENT_BY_ID.cf_ukraine_w, pid), 'no war card in peace');
  st.diplomacy[pairKey(cast.a, pid)].status = 'war'; assert.ok(conflictCardFits(st, cast.a, EVENT_BY_ID.cf_ukraine_w, pid)); assert.equal(castConflict(st, x), null, 'they already fight');
});
test('conflicts without fixed names are cast from the world as it stands; the Iraq file needs Iraq or somebody weaker', () => {
  const s = start('modern', 'United States'), c = castConflict(s.state, CONFLICTS.find(x => x.id === 'weapons')); assert.ok(c); assert.equal(s.state.civilizations[c.b].homeName, 'Iraq');
  assert.equal(castConflict(s.state, CONFLICTS.find(x => x.id === 'normandy')), null, 'a medieval quarrel stays in its own start');
});
test('names take their article inside a sentence', () => {
  assert.equal(withArticle('Kingdom of England'), 'the Kingdom of England'); assert.equal(withArticle('Ukraine'), 'Ukraine');
  assert.equal(fillNation('{partner} waits. {partner} knows {partner}.', 'partner', 'Ming Dynasty'), 'The Ming Dynasty waits. The Ming Dynasty knows the Ming Dynasty.');
});
