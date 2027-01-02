/** Names and the newspaper change with the nation: its culture, its government and its age (CEO, 2 January 2027). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { forceTitle, nameForces, unitTitle, armedForces } from '../honor-of-empires/web/src/sim/force_names.js';
import { mastheadOf, renderNewspaperHtml } from '../honor-of-empires/web/src/ui/newspaper.js';
import { GOVERNMENTS, ERAS } from '../honor-of-empires/web/src/data/rules.js';

const world = (government, eraId, cultureId = 'italic') => ({ turn: 3, calendar: { eraId, year: 1, month: 1 }, civilizations: { a: { id: 'a', displayName: 'Rome', cultureId, government, eraId, alive: true, capitalId: 'c' } }, cities: { c: { name: 'Roma, Latium' } }, territories: {}, research: { a: { known: [] } }, armies: {}, diplomacy: {}, newsLog: [], battleReports: [] });

test('an army is called what its people, its government and its age would call it', () => {
  assert.equal(forceTitle(world('republic', 'iron'), 'a', 'land', 2), '2nd Legion');
  assert.equal(forceTitle(world('absolute_monarchy', 'industrial'), 'a', 'land', 11), '11th Royal Army');
  assert.equal(forceTitle(world('vanguard_state', 'modern'), 'a', 'sea', 3), '3rd People’s Fleet');
  assert.match(armedForces(world('republic', 'iron'), 'a'), /Legion/);
  const names = new Set(ERAS.map(e => forceTitle(world('monarchy', e.id), 'a', 'land', 1))); assert.ok(names.size >= 4, [...names].join());
  assert.equal(unitTitle({ government: 'monarchy' }, { name: 'Cavalry' }), 'Royal Cavalry'); assert.equal(unitTitle({ government: 'monarchy' }, { name: 'Hussars' }), 'Hussars');
});
test('a revolution renames the army, and a name the player typed stays', () => {
  const s = world('absolute_monarchy', 'industrial'); s.armies = { x: { id: 'x', owner: 'a', name: '1st Army', units: { warrior: 1 } }, y: { id: 'y', owner: 'a', name: 'Old Guard', units: { warrior: 1 } }, z: { id: 'z', owner: 'a', name: '1st Army', units: { warrior: 1 } } };
  nameForces(s); assert.equal(s.armies.x.name, '1st Royal Army'); assert.equal(s.armies.z.name, '2nd Royal Army');
  s.civilizations.a.government = 'vanguard_state'; nameForces(s); assert.equal(s.armies.x.name, '1st People’s Army'); assert.equal(s.armies.y.name, 'Old Guard');
  s.armies.x.name = 'Iron Brigade'; nameForces(s); assert.equal(s.armies.x.name, 'Iron Brigade');
});
test('every government and age prints a paper of its own, named for the capital', () => {
  for (const g of GOVERNMENTS) for (const e of ERAS) { const m = mastheadOf(world(g.id, e.id), 'a'); assert.ok(m.title && m.motto && m.price); assert.doesNotMatch(m.title, /,|undefined/); }
  assert.notEqual(mastheadOf(world('absolute_monarchy', 'industrial'), 'a').title, mastheadOf(world('vanguard_state', 'industrial'), 'a').title);
});
test('the front page: one lead story, towns gathered, rules kept out of headlines', () => {
  const s = world('republic', 'modern'), n = (text, kind, importance = 1) => ({ turn: 3, text, kind, importance, civIds: ['a'] });
  s.newsLog = [n('Carlo wins the election (85% odds) and leads Rome (+5 stability for 5 turns).', 'politics', 3), n('Ostia converts to Mithraism.', 'religion'), n('Capua converts to Mithraism.', 'religion')];
  const html = renderNewspaperHtml(s, 'a', 'front', null, null, [['Treasury', '10', '+2'], ['Food', '5', ''], ['Stability', '60%', ''], ['Standing', '1st', '']]);
  assert.match(html, /<h2>Carlo wins the election and leads Rome<\/h2>/); assert.match(html, /\+5 stability for 5 turns\./); assert.equal(html.split('Carlo').length, 2);
  assert.match(html, /2 towns convert to Mithraism/); assert.match(html, /Capua, Ostia/); assert.match(html, /np-up">\+2</);
});
test('a headline says what happened, not what kind of notice it is', () => {
  const s = world('republic', 'future'); s.newsLog = [{ turn: 3, text: 'Historical Event: Dispute of the Holy Houses — Competing Faiths', kind: 'event', importance: 3, civIds: ['a'] }];
  const html = renderNewspaperHtml(s, 'a'); assert.match(html, /<h2>Dispute of the Holy Houses<\/h2>/); assert.match(html, /Competing Faiths/); assert.doesNotMatch(html, /Historical Event/);
});
