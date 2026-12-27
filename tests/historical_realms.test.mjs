// Later eras open with real borders: every nation at the size and strength it had on the opening date.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HISTORICAL_ERAS } from '../honor-of-empires/web/src/data/historical_realms.js';
import { TERRITORIES } from '../honor-of-empires/web/src/data/map_data.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { historicalRealms, historicalStartYear } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { isFleet } from '../honor-of-empires/web/src/sim/effects.js';
import { toSigned } from '../honor-of-empires/web/src/sim/util.js';
import { relation } from '../honor-of-empires/web/src/sim/systems.js';

const LATER = ['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const IDS = new Set(TERRITORIES.map(t => t.id)), COUNTRIES = new Set(TERRITORIES.map(t => t.country));
const start = (era, id, seed = 11) => {
  const nation = historicalRealms(era).find(n => n.id === id);
  const settings = { seed, aiDensity: 'Medium', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: id, people: nation.people, difficulty: 'Classic' };
  const preview = previewWorld(settings);
  assert.deepEqual(preview.eligible, [nation.capitalId], 'the capital is known, nothing to choose');
  return { nation, session: Session.newGame({ settings, people: nation.people, playerName: nation.name, homelandId: preview.eligible[0], seed: preview.seed, world: preview.world }) };
};
const landOf = (st, id) => Object.values(st.territories).filter(t => t.owner === id).map(t => t.id);

test('border data names only real territories and countries, once each', () => {
  for (const era of LATER) {
    const owner = new Map();
    for (const realm of HISTORICAL_ERAS[era].realms) {
      for (const token of realm.land.split('|')) { const key = token.replace(/^-/, ''); assert.ok(IDS.has(key) || COUNTRIES.has(key), `${era} ${realm.roster || realm.name}: ${token}`); }
      assert.ok(realm.power >= 1 && realm.power <= 5);
    }
    for (const n of historicalRealms(era)) {
      assert.ok(n.territories.includes(n.capitalId), `${era} ${n.name} owns its capital`);
      assert.match(n.color, /^#[0-9a-f]{6}$/i);
      if (n.otherCentury) continue;
      for (const id of n.territories) { assert.equal(owner.get(id), undefined, `${era}: ${id} claimed by ${owner.get(id)} and ${n.name}`); owner.set(id, n.name); }
    }
    if (HISTORICAL_ERAS[era].everyCountry) assert.equal(owner.size, TERRITORIES.length, `${era} leaves no land without a country`);
  }
});

test('every approved nation of a later era can be played', () => {
  for (const era of LATER) {
    const listed = new Set(historicalRealms(era).map(n => n.id));
    for (const n of ROSTER.filter(n => n.era === era)) assert.ok(listed.has(n.id), `${era} ${n.name}`);
  }
});

test('the modern United States starts with the whole country and leads the world', () => {
  const { session } = start('modern', 'nat_modern_191'), st = session.state, me = 'civ-player';
  const mine = new Set(landOf(st, me));
  for (const t of TERRITORIES.filter(t => t.country === 'United States of America')) assert.ok(mine.has(t.id), t.name);
  assert.equal(st.cities[st.civilizations[me].capitalId].name, 'Washington, D.C.');
  assert.equal(toSigned(st.calendar), 2026);
  const armies = id => Object.values(st.armies).filter(a => a.owner === id);
  assert.ok(armies(me).filter(isFleet).length >= 3, 'a great naval power has fleets');
  const strength = id => st.resources[id].gold + armies(id).length * 500;
  for (const c of Object.values(st.civilizations)) if (c.id !== me) assert.ok(strength(c.id) <= strength(me), c.displayName);
  const canada = Object.values(st.civilizations).find(c => c.displayName === 'Canada');
  assert.equal(landOf(st, canada.id).length, TERRITORIES.filter(t => t.country === 'Canada').length);
  assert.ok(Object.values(st.civilizations).length > 140, 'every country is on the map');
});

test('all seven eras open on their date and the calendar does not leap on the first turn', async () => {
  const picks = { bronze: 'nat_bronze_046', iron: 'nat_iron_081', medieval: 'nat_medieval_117', renaissance: 'nat_renaissance_141', industrial: 'nat_industrial_161', future: 'nat_future_221' };
  for (const [era, id] of Object.entries(picks)) {
    const { nation, session } = start(era, id), st = session.state;
    assert.deepEqual(new Set(landOf(st, 'civ-player')), new Set(nation.territories), `${era} land`);
    assert.equal(toSigned(st.calendar), historicalStartYear(era));
    for (const c of Object.values(st.civilizations)) assert.equal(st.territories[c.capitalId].owner, c.id, `${c.displayName} holds its capital`);
    const before = toSigned(st.calendar);
    assert.equal((await session.endTurn()).advanced, true);
    assert.ok(toSigned(session.state.calendar) - before <= 5, `${era} moved ${toSigned(session.state.calendar) - before} years in one turn`);
  }
});

test('fleets of a historical start sail the main warship of their day', () => {
  const ships = (era, id) => new Set(Object.values(start(era, id).session.state.armies).filter(isFleet).flatMap(a => Object.keys(a.units)));
  assert.deepEqual([...ships('industrial', 'nat_industrial_152')], ['ironclad']);   // HMS Warrior, 1860
  const sixteen = ships('renaissance', 'nat_renaissance_141'); assert.ok(sixteen.has('galleon'));
  for (const u of sixteen) assert.ok(['galleon', 'frigate', 'carrack'].includes(u), u); // no bomb ketches or fire ships as a navy
});

test('dominions begin bound to their empire', () => {
  const st = start('industrial', 'nat_industrial_152').session.state;
  const canada = Object.values(st.civilizations).find(c => /Canada/.test(c.displayName));
  assert.equal(relation(st, 'civ-player', canada.id).overlord, 'civ-player');
});

test('a nation of another century is laid over the map of the age', () => {
  const { nation, session } = start('medieval', 'nat_medieval_119'); // the Aztec Empire, in the world of 1200
  assert.equal(nation.otherCentury, true);
  assert.deepEqual(new Set(landOf(session.state, 'civ-player')), new Set(nation.territories));
  assert.ok(!historicalRealms('medieval').some(n => n.otherCentury && n.id !== nation.id && Object.values(session.state.civilizations).some(c => c.historicalRealmId === n.id)));
});

test('an established nation knows the borders of its world but not the armies', () => {
  const intel = s => s.intelligence['civ-player'];
  const modern = start('modern', 'nat_modern_191').session, bronze = start('bronze', 'nat_bronze_046').session;
  assert.equal(intel(modern).explored.length, TERRITORIES.length);
  assert.ok(intel(modern).visible.length < 330, `${intel(modern).visible.length}: its own land, the seas around it and what its allies see`);
  assert.ok(intel(bronze).explored.length > 60 && intel(bronze).explored.length < 500, 'Egypt knew its neighbours, not the Americas');
});

test('every nation of a historical start shows its real number of people, without gaining or losing strength', async () => {
  // CEO, 22 December 2026: "Adjust historical starts to be realistic."
  const { peopleOf, realmYield, folkScale } = await import('../honor-of-empires/web/src/sim/effects.js');
  const { realPopulation } = await import('../honor-of-empires/web/src/sim/historical_opening.js');
  const world = { bronze: [20, 45], iron: [130, 230], medieval: [300, 450], renaissance: [420, 600], industrial: [1000, 1500], modern: [7700, 8600] };
  for (const [era, [low, high]] of Object.entries(world)) {
    for (const r of historicalRealms(era)) assert.ok(realPopulation(era, r.name) > 0, `${era}: no figure for ${r.name}`);
    const n = historicalRealms(era)[0], settings = { seed: 5, aiDensity: 'Medium', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
    const p = previewWorld(settings), st = JSON.parse(JSON.stringify(Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world }).state));
    let sum = 0;
    for (const c of Object.values(st.civilizations)) {
      if (!c.alive || c.isTribe) continue;
      const people = peopleOf(st, c.id) / 1000, real = realPopulation(era, c.displayName); sum += people;
      assert.ok(Math.abs(people / real - 1) < 0.02, `${era}: ${c.displayName} shows ${people.toFixed(2)} million, really ${real}`);
    }
    assert.ok(sum > low && sum < high, `${era}: ${Math.round(sum)} million people in all`);
    // the figure is only what is shown: yields and soldiers do not know it, and it stays with the land
    const id = st.playerCivilizationId, before = JSON.stringify(realmYield(st, id)), land = Object.values(st.territories).find(t => t.owner && t.owner !== id && t.folk), folk = land.folk;
    for (const t of Object.values(st.territories)) if (t.owner === id) t.folk = 1;
    assert.equal(JSON.stringify(realmYield(st, id)), before);
    land.owner = id; assert.equal(land.folk, folk); assert.ok(folkScale(st, land) > 0);
  }
});
