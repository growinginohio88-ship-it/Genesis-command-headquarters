import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { historicalRealms, historicalStartYear } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { TERRITORIES } from '../honor-of-empires/web/src/data/active_map.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { WAR_ROAD, WAR_CRIES } from '../honor-of-empires/web/src/data/war_road.js';
import { CONFLICTS } from '../honor-of-empires/web/src/data/conflict_events.js';
import { EVENT_BY_ID } from '../honor-of-empires/web/src/data/events.js';
import { INTERWAR_YEAR, INTERWAR_FEATURED, FIRST_SERVED, tooEarlyFor, openingOf } from '../honor-of-empires/web/src/data/interwar.js';
import { applyRoad, nationOf, restless, dateOf, spreadWar } from '../honor-of-empires/web/src/sim/war_road.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { availableUnits } from '../honor-of-empires/web/src/sim/effects.js';
import { stateFlag, namedFlag } from '../honor-of-empires/web/src/ui/state_flags.js';
import { eraBannerArt } from '../honor-of-empires/web/src/ui/art.js';
import { setEarlyModern } from '../honor-of-empires/web/src/ui/era_look.js';
import { pairKey } from '../honor-of-empires/web/src/sim/util.js';

const realms = historicalRealms('modern', INTERWAR_YEAR);
const start = (name, seed = 7, startYear = INTERWAR_YEAR) => {
  const n = historicalRealms('modern', startYear).find(x => x.name === name);
  const settings = { difficulty: 'Classic', aiDensity: 'Full', eventsMode: 'Standard', startingResources: 'Standard', customTraits: [], startEra: 'modern', startYear, seed, placement: 'Realistic', nationSize: 'Historical', selectedNationId: n.id, people: n.people, aiMix: 'Balanced Mix' };
  const p = previewWorld(settings);
  return Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
};
const loose = s => structuredClone(s.state);

test('the world of 1930 covers the whole map once, with its own flags', () => {
  const seen = new Map();
  for (const n of realms) for (const t of n.territories) { assert.ok(!seen.has(t), `${t} belongs to ${seen.get(t)} and ${n.name}`); seen.set(t, n.name); }
  assert.equal(seen.size, TERRITORIES.length);
  for (const n of realms.filter(n => n.id.startsWith('realm_'))) assert.ok(stateFlag(n.id), n.name + ' has no flag');
  for (const name of ['German Reich', 'Soviet Union', 'Republic of China', 'British Raj']) assert.ok(namedFlag({ name }), name);
  for (const id of INTERWAR_FEATURED) assert.ok(realms.some(n => n.id === id), id);
  assert.equal(historicalStartYear('modern', 1930), 1930); assert.equal(historicalStartYear('modern', 2026), 2026);
});

test('a campaign opens in 1930 with the forces of the time, and 2026 is still there', () => {
  const st = start('United States').state;
  assert.equal(st.calendar.year, 1930); assert.equal(openingOf(st), 'interwar');
  for (const a of Object.values(st.armies)) for (const u of Object.keys(a.units)) assert.ok(!FIRST_SERVED[u] || FIRST_SERVED[u] <= 1930, `${u} in 1930`);
  const today = start('United States', 7, 2026).state;
  assert.equal(today.calendar.year, 2026); assert.equal(openingOf(today), 'modern');
});

test('no tank of 1980 fights in 1940, and no templar either', () => {
  const st = loose(start('German Reich')), id = st.playerCivilizationId, cap = st.civilizations[id].capitalId;
  st.research[id].known.push('combined_arms', 'composite_armour');
  assert.equal(tooEarlyFor(st, 'stealth_tank'), 1980);
  assert.match(String(validateOrder({ type: 'recruit', civId: id, territoryId: cap, unitId: 'main_battle_tank', count: 1, expectedTurn: st.turn, orderId: 'x' }, st, [])), /1946/);
  assert.ok(!availableUnits(st, id).some(u => ['main_battle_tank', 'stealth_tank', 'templar_knights'].includes(u.id)));
  st.calendar.year = 1990; assert.equal(tooEarlyFor(st, 'stealth_tank'), 0);
  assert.equal(tooEarlyFor(start('United States', 7, 2026).state, 'stealth_tank'), 0);
});

test('every step of the road is written out, painted and leads somewhere', () => {
  const names = new Set(realms.map(n => n.name)), known = n => n.startsWith('*') || names.has(n) || n === 'Spanish Republic';
  for (const x of WAR_ROAD) {
    assert.ok(EVENT_BY_ID[x.id], x.id); assert.ok(x.history?.length > 20, x.id + ' history');
    assert.ok(existsSync(new URL(`../honor-of-empires/web/src/assets/events/${x.art}.webp`, import.meta.url)), x.id + ' art ' + x.art);
    for (const n of [...x.by.split('|'), ...(x.with ? [x.with] : [])]) assert.ok(known(n), `${x.id}: ${n}`);
    assert.equal(x.fate.length, x.choices.length, x.id + ' fate'); assert.ok(Math.abs(x.fate.reduce((a, b) => a + b, 0) - 1) < 1e-6, x.id);
    for (const c of x.choices) for (const u of Object.keys(c.road?.raise || {})) assert.ok(UNIT_BY_ID[u], u);
  }
  const wars = CONFLICTS.filter(x => x.opening === 'interwar'); assert.ok(wars.length >= 14);
  for (const x of wars) { assert.ok(WAR_CRIES['cf_' + x.id], x.id); for (const n of [x.a, x.b, ...(x.also || '').split('|'), ...(x.call || '').split('|'), ...(x.camp || '').split('|')].filter(Boolean)) assert.ok(known(n), `${x.id}: ${n}`); }
});

test('Austria can be swallowed, a player never is', () => {
  const st = loose(start('United States')), G = nationOf(st, 'German Reich'), A = nationOf(st, 'Republic of Austria'), lands = Object.values(st.territories).filter(t => t.owner === A.id).map(t => t.id);
  applyRoad(st, G.id, A.id, { annex: true }, () => {});
  assert.ok(lands.every(t => st.territories[t].owner === G.id)); assert.equal(st.civilizations[A.id].alive, false);
  const me = st.playerCivilizationId, mine = Object.values(st.territories).filter(t => t.owner === me).length;
  applyRoad(st, G.id, me, { annex: true }, () => {});
  assert.equal(Object.values(st.territories).filter(t => t.owner === me).length, mine); assert.equal(st.diplomacy[pairKey(G.id, me)].status, 'war');
});

test('neutrals and elected governments do not start wars of their own in these years', () => {
  const st = loose(start('Empire of Japan')), id = n => nationOf(st, n).id;
  for (let t = 0; t < 60; t++) { st.turn = t; assert.equal(restless(st, id('United States'), id('Dominion of Canada')), false); assert.equal(restless(st, id('Kingdom of Italy'), id('Swiss Confederation')), false); }
  st.calendar.year = 1950; assert.equal(restless(st, id('United States'), id('Dominion of Canada')), true);
});

test('Denmark falls into the war together with Norway', () => {
  const st = loose(start('United States')), G = nationOf(st, 'German Reich').id, N = nationOf(st, 'Kingdom of Norway').id, D = nationOf(st, 'Kingdom of Denmark').id;
  spreadWar(st, CONFLICTS.find(q => q.id === 'weser'), G, N, () => {});
  assert.equal(st.diplomacy[pairKey(G, D)]?.status, 'war');
});

test('the calendar walks to September 1939, then two months a turn, and the war comes', async () => {
  const s = start('Republic of Brazil', 7); let first = null;
  for (let i = 0; i < 33; i++) { const p = s.state.histEvents?.pending?.[s.playerId]; if (p) s.order({ type: 'resolve_event', eventId: p.id, choiceIdx: p.choices.length - 1 }); assert.ok((await s.endTurn()).advanced); if (!first && dateOf(s.state) >= 1939.6) first = s.state.turn; }
  assert.equal(first, 29); assert.ok(dateOf(s.state) > 1940 && dateOf(s.state) < 1941);
  assert.ok(s.state.warRoad.done.wr_crash != null); assert.ok(s.state.warRoad.done.wr_weimar != null);
  const at = Object.values(s.state.diplomacy).filter(r => r.status === 'war').length; assert.ok(at > 0 && at < 45, `${at} wars`);
}, { timeout: 200000 });

test('the Modern Era wears brick and propellers until about 1950', () => {
  setEarlyModern(true); assert.match(eraBannerArt('modern'), /world_wars/); setEarlyModern(false); assert.match(eraBannerArt('modern'), /modern_era/);
});

test('the cities carry the names of 1930, and today’s names in 2026', () => {
  const names = s => new Set(Object.values(s.state.cities).map(c => c.name)), then = names(start('German Reich')), now = names(start('United States', 7, 2026));
  for (const n of ['Königsberg', 'Breslau', 'Łódź', 'Danzig', 'Leningrad', 'Nanking', 'Bombay']) assert.ok(then.has(n), n);
  assert.ok(!then.has('Kaliningrad')); assert.ok(now.has('Kaliningrad') && !now.has('Leningrad'));
});

test('in late ages only a burning faith or a theocracy raises soldiers, with the weapons of the day; banners are over', async () => {
  const { runReligiousAction } = await import('../honor-of-empires/web/src/sim/religion.js');
  const st = loose(start('Republic of Poland')), id = st.playerCivilizationId, civ = st.civilizations[id], cap = civ.capitalId; st.resources[id].influence = 900; st.resources[id].gold = 9000;
  civ.government = 'democratic_republic'; st.religion ??= {}; st.religion[id] = { fervor: 60, stance: 'balanced' };
  for (const a of ['raise_holy_order', 'call_holy_war']) assert.match(runReligiousAction(st, id, a, {}).reason, /theocracy/);
  civ.government = 'theocracy'; const before = st.cities[cap].garrison?.rifle_division || 0;
  assert.ok(runReligiousAction(st, id, 'raise_holy_order', {}).ok); assert.equal(st.cities[cap].garrison.rifle_division, before + 2); assert.ok(!st.cities[cap].garrison.templar_knights);
  st.research[id].known.push('feudalism');
  assert.match(String(validateOrder({ type: 'decision', civId: id, decisionId: 'call_banners', expectedTurn: st.turn, orderId: 'b' }, st, [])), /older ages/);
});

test('a rich state pays much for public services, a small one little, and early ages nothing', async () => {
  const { publicServices } = await import('../honor-of-empires/web/src/sim/effects.js');
  assert.equal(publicServices('renaissance', 5000), 0);
  for (const [e, small, big] of [['industrial', 40, 1000], ['modern', 42, 3900], ['future', 600, 6300]]) { const a = publicServices(e, small) / small, b = publicServices(e, big) / big; assert.ok(a < .12 && b > .3 && b < .5, `${e} ${a} ${b}`); }
});
