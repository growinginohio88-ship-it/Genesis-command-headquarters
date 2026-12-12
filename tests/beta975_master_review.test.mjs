// Beta 9.75 master review: ship lift for every hull, faith as a size counter, occupation pacing,
// AI field fortification and map coast fixes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNIT_BY_ID, UNITS } from '../honor-of-empires/web/src/data/rules.js';
import { isEscortFleet, isLiftFleet, fleetTransportCapacity } from '../honor-of-empires/web/src/sim/sea.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { SEA_ZONES, TERRITORY_ZONES } from '../honor-of-empires/web/src/data/sea_zones.js';
import { occupationIntegration } from '../honor-of-empires/web/src/sim/administration.js';
import { orderCost } from '../honor-of-empires/web/src/sim/orders.js';

test('every ship carries troops and purpose-built transports carry the most', () => {
  const ships = UNITS.filter(u => u.naval);
  assert.ok(ships.length > 40);
  for (const u of ships) assert.ok(u.transportCapacity >= 1, u.id);
  for (const id of ['raft_transports', 'cog', 'galleon', 'amphib_assault_ship']) assert.equal(UNIT_BY_ID[id].primaryTransport, true, id);
  assert.ok(UNIT_BY_ID.amphib_assault_ship.transportCapacity > UNIT_BY_ID.supercarrier.transportCapacity);
  assert.equal(UNIT_BY_ID.submarine.transportCapacity, 1);
});

test('lift and escort roles follow the hulls in the fleet', () => {
  const war = { units: { trireme: 2 } }, rafts = { units: { raft_transports: 2 } }, mixed = { units: { cog: 1, trireme: 1 } };
  assert.equal(isEscortFleet(war), true); assert.equal(isLiftFleet(war), false);
  assert.equal(isEscortFleet(rafts), false); assert.equal(isLiftFleet(rafts), true);
  assert.equal(isEscortFleet(mixed), true); assert.equal(isLiftFleet(mixed), true);
  assert.equal(fleetTransportCapacity(war), 2);
});

test('foreign conquests start restless; kindred land settles quickly', () => {
  const state = { territories: { cap: { cultureId: 'a' }, x: { owner: 'old', cultureId: 'b', integration: 100 }, y: { owner: 'old', cultureId: 'a', integration: 100 } },
    civilizations: { old: { stability: 60 }, new: { capitalId: 'cap', faith: 'F1' } } };
  assert.ok(occupationIntegration(state, state.territories.x, 'new') < 70);
  assert.ok(occupationIntegration(state, state.territories.y, 'new') >= 85);
});

test('paid integration scales with the era', () => {
  const state = { civilizations: { a: { eraId: 'ancient' }, b: { eraId: 'industrial' } } };
  assert.ok(orderCost(state, { type: 'integrate', civId: 'b' }).influence > orderCost(state, { type: 'integrate', civId: 'a' }).influence);
});

test('map coasts: Gulf states touch the Gulf, inland states are not coastal, no sealed salt-water pockets', () => {
  assert.ok(TERRITORY_ZONES['1074'].includes('Z100')); assert.ok(TERRITORY_ZONES['1076'].includes('Z100'));
  for (const id of ['1104', '1106', '1107']) assert.equal(terr(id).coastal, false, terr(id).name);
  for (const [id, zs] of Object.entries(TERRITORY_ZONES)) assert.ok(zs.length > 0, id);
  const byId = new Map(SEA_ZONES.map(z => [z.id, z]));
  for (const z of SEA_ZONES) for (const n of z.nb) assert.ok(byId.get(n).nb.includes(z.id), z.id + '-' + n);
  const sealed = SEA_ZONES.filter(z => !z.inland && !z.nb.length).map(z => z.id);
  assert.deepEqual(sealed, []);
});

test('faith institutions and clergy raise governing capacity (a faith counter to realm size)', async () => {
  const { Session, previewWorld } = await import('../honor-of-empires/web/src/sim/session.js');
  const { adminCapacity } = await import('../honor-of-empires/web/src/sim/administration.js');
  const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', startEra: 'medieval', people: 'Plains People', pace: 'Standard' };
  const pv = previewWorld({ ...settings, seed: 7 });
  const s = Session.newGame({ settings, people: settings.people, playerName: 'T', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  const st = structuredClone(s.state), pid = s.playerId;
  const before = adminCapacity(st, pid).capacity;
  st.territories[st.civilizations[pid].capitalId].faithInstitution = { kind: 'christian' };
  const after = adminCapacity(st, pid);
  assert.ok(after.capacity > before);
  assert.ok(after.rows.some(r => /Faith/.test(r.label)));
});

test('dedicated lift is economical relative to combat ships', () => {
  const perStack = (id, key) => (UNIT_BY_ID[id].cost[key] || 0) / UNIT_BY_ID[id].transportCapacity;
  assert.ok(perStack('galleon','gold') < perStack('caravel','gold'));
  assert.ok(perStack('amphib_assault_ship','gold') < perStack('supercarrier','gold'));
  assert.ok(perStack('amphib_assault_ship','stone') < perStack('supercarrier','stone'));
});
