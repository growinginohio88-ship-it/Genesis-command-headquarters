// December 2026 map corrections (tools/map_border_redraw.py): real borders, fifty states, and old saves that still open.
import test from 'node:test';
import assert from 'node:assert/strict';

import { TERRITORIES } from '../../honor-of-empires/web/src/data/map_data.js';
import { TOWN_SITES, TOWN_SITE_COUNT } from '../../honor-of-empires/web/src/data/town_sites.js';
import { LANDMARKS } from '../../honor-of-empires/web/src/data/landmarks.js';
import { TERRITORY_SPLITS, TERRITORY_RENAMES } from '../../honor-of-empires/web/src/data/territory_splits.js';
import { historicalRealms, MAP } from '../../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld, migrateTerritories } from '../../honor-of-empires/web/src/sim/session.js';

const BY = new Map(TERRITORIES.map(t => [t.id, t]));
const rings = d => d.split('M').filter(Boolean).map(r => r.replace(/Z/g, '').split('L').map(p => p.split(',').map(Number)));
const inside = (id, x, y) => { let c = false; for (const r of rings(BY.get(id).d)) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const at = (lat, lon) => TERRITORIES.find(t => inside(t.id, (lon + 180) * 5, (90 - lat) * 5));
const NEW_STATES = ['1554', '1555', '1556', '1557', '1558', '1559', '1560'];
const STATES = ('Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland ' +
  'Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada New_Hampshire New_Jersey New_Mexico New_York North_Carolina North_Dakota Ohio Oklahoma Oregon Pennsylvania ' +
  'Rhode_Island South_Carolina South_Dakota Tennessee Texas Utah Vermont Virginia Washington West_Virginia Wisconsin Wyoming').split(' ').map(s => s.replace('_', ' '));

test('all fifty states are on the map, and the United States of 2000 holds every one', () => {
  assert.equal(STATES.length, 50);
  const names = new Map(TERRITORIES.filter(t => t.country === 'United States of America').map(t => [t.name, t.id]));
  const capitals = { Alaska: [61.2, -149.5], Hawaii: [19.6, -155.5] };
  const us = historicalRealms('modern').find(n => n.id === 'nat_modern_191');
  for (const s of STATES) {
    const id = names.get(s) ?? at(...(capitals[s] ?? [0, 0]))?.id;
    assert.ok(id, `${s} has no territory`); assert.equal(BY.get(id).country, 'United States of America');
    assert.ok(us.territories.includes(id), `${s} is not in the United States of 2000`);
  }
});

test('cities on the redrawn borders are in their own country', () => {
  const cases = [['Genoa', 44.5, 8.95, 'Italy'], ['Nice', 43.95, 7.1, 'France'], ['Strasbourg', 48.45, 7.4, 'France'], ['Yerevan', 40.2, 44.5, 'Armenia'], ['Split', 43.6, 16.5, 'Croatia'], ['Osijek', 45.5, 18.5, 'Croatia'],
    ['Karachi', 25.0, 67.2, 'Pakistan'], ['Dubai', 25.0, 55.3, 'United Arab Emirates'], ['Hue', 16.4, 107.4, 'Vietnam'], ['Vientiane', 18.2, 102.7, 'Laos'], ['Hat Yai', 7.0, 100.4, 'Thailand'], ['Sihanoukville', 10.8, 103.7, 'Cambodia'],
    ['Kuching', 1.5, 110.3, 'Malaysia'], ['Salalah', 17.2, 54.1, 'Oman'], ['Asuncion', -25.2, -57.3, 'Paraguay'], ['Santa Cruz border', -21.5, -63.7, 'Bolivia'], ['Maracaibo', 10.4, -71.8, 'Venezuela'], ['Santiago', -33.55, -70.75, 'Chile'],
    ['Mombasa', -3.9, 39.5, 'Kenya'], ['Hargeisa', 9.6, 44.1, 'Somaliland'], ['Luanda', -8.85, 13.5, 'Angola'], ['Blantyre', -15.8, 35.0, 'Malawi'], ['Durban', -29.8, 30.7, 'South Africa'], ['Cotonou', 6.6, 2.3, 'Benin'], ['Accra', 5.8, -0.2, 'Ghana'], ['Ostrava', 49.7, 18.2, 'Czech Republic']];
  for (const [name, lat, lon, country] of cases) assert.equal(at(lat, lon)?.country, country, `${name} should be in ${country}`);
});

test('small leftover lands belong to the neighbour that makes sense', () => {
  // CEO, 22 December 2026: "the new spots should be merged and re-established into their closest territory that makes sense"
  const home = (lat, lon) => at(lat, lon)?.id, same = (name, a, b) => { assert.ok(home(...a) && home(...b), name); assert.equal(home(...a), home(...b), name); };
  same('Rwanda and Burundi', [-1.95, 30.05], [-3.4, 29.9]); same('Bissau and Dakar', [11.9, -15.4], [14.75, -17.1]); same('Gambia and Dakar', [13.4, -15.6], [14.75, -17.1]);
  same('El Salvador and Honduras', [13.75, -89.1], [14.3, -87.4]); same('Belize and Guatemala', [17.1, -88.7], [15.3, -90.4]); same('Kosovo and Serbia', [42.55, 21.0], [43.3, 21.8]);
  same('Slovenia and Croatia', [46.1, 14.7], [45.75, 15.9]); same('Panama and San Jose', [8.6, -80.2], [9.95, -84.0]);
});

test('frontier towns are in the country they belong to', () => {
  const where = [['Rio Grande', -53.8, -67.9, 'Argentina'], ['Rio Gallegos', -51.6, -69.6, 'Argentina'], ['Punta Arenas', -53.1, -71.1, 'Chile'], ['Leticia', -4.0, -70.0, 'Colombia'], ['Pasto', 1.2, -77.3, 'Colombia'], ['Loja', -3.9, -79.2, 'Ecuador'], ['Cuenca', -2.9, -79.0, 'Ecuador'],
    ['Zinder', 13.9, 9.0, 'Niger'], ['Kano', 12.0, 8.5, 'Nigeria'], ['Pokhara', 28.2, 84.0, 'Nepal'], ['Najran', 17.6, 44.3, 'Saudi Arabia'], ['Franceville', -1.6, 13.5, 'Gabon'], ['Kigoma', -4.9, 29.9, 'Tanzania'], ['Laredo', 27.7, -99.3, 'United States of America'], ['Monterrey', 25.6, -100.3, 'Mexico'], ['Mandera', 3.8, 41.5, 'Kenya'], ['Abu Simbel', 22.4, 31.5, 'Egypt']];
  const wrong = where.filter(([, lat, lon, c]) => !at(lat, lon)?.country.includes(c)).map(([n, lat, lon]) => `${n}: ${at(lat, lon)?.country}`);
  assert.deepEqual(wrong, []); assert.deepEqual(TERRITORY_RENAMES['20'], ['Rio Gallegos', 'Comodoro Rivadavia']);
});

test('every city and landmark stands on its own land, and every town on or beside it', () => {
  for (const t of TERRITORIES) assert.ok(NEW_STATES.includes(t.id) || !Object.keys(TERRITORY_RENAMES).includes(t.id) || inside(t.id, t.lx, t.ly), `${t.name}: city outside its land`);
  for (const id of NEW_STATES) assert.ok(inside(id, BY.get(id).lx, BY.get(id).ly) && MAP.byId.get(id).adj.length > 0 && TOWN_SITES[id].length >= 3);
  for (const name of ['Iguazu Falls', 'Victoria Falls']) { const l = LANDMARKS.find(m => m.name === name); assert.ok(l && inside(l.tid, l.x, l.y), name); }
  assert.equal(Object.values(TOWN_SITES).flat().length, TOWN_SITE_COUNT);
  for (const [id, L] of Object.entries(TOWN_SITES)) for (const s of L) assert.ok(BY.get(id).adj.includes(s.r) || !BY.get(id).adj.length || s.r === null, `${s.n} in ${id} leads to ${s.r}, which is not a neighbour`);
});

test('a save from the 807-territory map opens with the seven states, the same people and the corrected names', async () => {
  const settings = { startEra: 'modern', difficulty: 'normal', aiDensity: 'normal', placement: 'Realistic', selectedNationId: 'nat_modern_191' };
  const { seed, world, eligible } = previewWorld({ ...settings, seed: 7 });
  const envelope = JSON.parse(JSON.stringify(Session.newGame({ settings, people: world.selectedPeople, playerName: 'Test', homelandId: eligible[0], seed, world }).envelope()));
  const st = envelope.committedState, us = st.playerCivilizationId;
  for (const id of NEW_STATES) { delete st.territories[id]; delete st.cities[id]; delete st.production[id]; }   // as the old map had it
  st.cities['1089'].name = 'New England'; st.cities['1222'].name = 'Malanje'; st.cities['592'] && (st.cities['592'].name = 'My own name');
  st.armies['army-dock'] = { ...Object.values(st.armies)[0], id: 'army-dock', territoryId: '823', units: { galley: 2 }, hp: { galley: 1 }, generalId: null, juniorIds: [], order: null };   // in port at Split
  const people = s => Object.values(s.territories).reduce((a, t) => a + t.pop, 0), before = people(st), parents = ['1060', '1083', '1089'].map(i => st.territories[i].pop);
  const out = migrateTerritories(envelope).committedState;
  assert.equal(Object.keys(out.territories).length, 814);
  for (const id of NEW_STATES) { assert.equal(out.territories[id].owner, us); assert.equal(out.cities[id].name, BY.get(id).name); assert.ok(out.production[id]); }
  assert.ok(Math.abs(people(out) - before) < 1.5, 'nobody is added or lost');
  ['1060', '1083', '1089'].forEach((i, k) => assert.ok(out.territories[i].pop < parents[k] && out.territories[i].pop > parents[k] * 0.25));
  assert.equal(out.cities['1089'].name, 'Massachusetts'); assert.equal(out.cities['1222'].name, 'Luanda');
  if (out.cities['592']) assert.equal(out.cities['592'].name, 'My own name', 'a name the player chose stays');
  assert.equal(out.armies['army-dock'].territoryId, 'Z226', 'a fleet in a port that is now inland puts to sea');
  const again = migrateTerritories({ ...envelope, committedState: out }); assert.equal(again.committedState, out, 'a second pass changes nothing');
  const { session, error } = Session.fromEnvelope(envelope); assert.ok(session, error);
  await session.endTurn(); assert.equal(Object.keys(session.state.territories).length, 814); assert.equal(session.state.turn, 1);
});

test('a land cut out of a cut-out land gets its owner in one pass', () => {
  const T = id => ({ id, owner: 'a', pop: 40 });
  const st = { territories: { 1060: T('1060') }, cities: {}, production: {} };
  const out = migrateTerritories({ committedState: st }).committedState;
  for (const id of ['1089', '1554', '1555', '1556', '1557', '1558', '1559']) assert.equal(out.territories[id].owner, 'a', id);
  assert.ok(Math.abs(Object.values(out.territories).reduce((a, t) => a + t.pop, 0) - 40) < 0.01);
  for (const [p, kids] of Object.entries(TERRITORY_SPLITS)) for (const k of kids) assert.ok(!TERRITORY_SPLITS[k] || Number(k) > Number(p), 'a parent must come before its own children');
});
