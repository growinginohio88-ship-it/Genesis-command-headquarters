import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../honor-of-empires/web/src/';
const { encyclopediaEntries, searchEncyclopedia } = await import(W + 'ui/encyclopedia.js');
const { nationStanding, standingText, openingBriefing, place } = await import(W + 'ui/standing.js');
const { historicalRealms, generateHistoricalWorld } = await import(W + 'sim/world.js');
const { Session } = await import(W + 'sim/session.js');
const { folkScale, peopleOf } = await import(W + 'sim/effects.js');
const { lessonsFor } = await import(W + 'ui/advisor.js');
const { ofArm, armPageHtml } = await import(W + 'ui/air_pages.js');

const n = historicalRealms('modern').find(x => x.name === 'United States');
const settings = { startEra: 'modern', placement: 'Realistic', selectedNationId: n.id, difficulty: 'Classic', aiDensity: 'Sparse', nationSize: 'Historical', aiMix: 'Historical', startingResources: 'Standard' };
const s = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: n.capitalId, seed: 3, world: generateHistoricalWorld({ seed: 3, ...settings }) });

test('the encyclopedia holds every kind of thing and finds it by a few letters', () => {
  const kinds = new Set(encyclopediaEntries().map(e => e.kind));
  for (const k of ['Land unit', 'Ship', 'Aircraft', 'Drone', 'Building', 'Technology', 'Government', 'Law', 'Decree', 'Wonder', 'Faith', 'How to play']) assert.ok(kinds.has(k), k);
  assert.equal(searchEncyclopedia('longbow')[0].name, 'Longbow');
  assert.ok(searchEncyclopedia('synthetic oil').length); assert.deepEqual(searchEncyclopedia('x'), []); assert.deepEqual(searchEncyclopedia('qqqqzz'), []);
  for (const e of encyclopediaEntries()) assert.doesNotMatch(e.text, /undefined|\[object|NaN/, e.name);
});
test('the marker and the briefing say where the nation stands', () => {
  const at = nationStanding(s.state, s.playerId); assert.ok(at.rank >= 1 && at.rank <= 5 && at.of > 80, JSON.stringify(at));
  assert.match(standingText(s.state, at), /^We are \d+(st|nd|rd|th) of \d+ nations\./); assert.match(openingBriefing(s.state, s.playerId), /United States stands .* in the world\./);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 112].map(place), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '112th']);
  assert.equal(lessonsFor(s.state)[0].id, 'briefing'); assert.equal(lessonsFor({ settings: { startEra: 'ancient' } })[0].id, 'first_day'); // a young nation opens with a story, then founds its state
  assert.ok(lessonsFor({ settings: { startEra: 'ancient' } }).some(l => l.id === 'government'));
});
test('people live where they really live, and the nation keeps its number', () => {
  const by = Object.fromEntries(Object.values(s.state.territories).filter(t => t.owner === s.playerId).map(t => [s.state.cities[t.id]?.name, t.pop * folkScale(s.state, t) / 1000]));
  const total = peopleOf(s.state, s.playerId) / 1000; assert.ok(total > 335 && total < 360, String(total));
  assert.ok(by.California > 35 && by.California < 43, String(by.California)); assert.ok(by.Alaska < 1.3, String(by.Alaska)); assert.ok(by.Texas > by['New York'] && by['New York'] > by.Texas * .5);
});
test('the pages of the air force and of the drones each show only their own arm', () => {
  const mixed = { multirole_jet: 2, combat_ucav: 3, main_battle_tank: 1 };
  assert.deepEqual(ofArm(mixed, 'air'), { multirole_jet: 2 }); assert.deepEqual(ofArm(mixed, 'drones'), { combat_ucav: 3 });
  const air = armPageHtml(s.state, s.playerId, 'air', a => a.name), drones = armPageHtml(s.state, s.playerId, 'drones', a => a.name);
  assert.match(air, /STANDING ORDER FOR THE AIR FORCE/); assert.match(drones, /STANDING ORDER FOR THE DRONE FORCE/); assert.doesNotMatch(drones, /set-air-mission/);
});
