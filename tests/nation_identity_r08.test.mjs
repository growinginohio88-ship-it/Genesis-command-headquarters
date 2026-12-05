/**
 * R08 — Nation and culture differentiation. Each nation's unique unit belongs to its own era, the nations a player
 * chooses between (same people, same era) never share an ability, every ability bonus has units or yields to work on,
 * starting faiths are real faiths, and a tribe that rises late starts one era behind the world.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSFORMATIONS } from '../honor-of-empires/web/src/data/transformations.js';
import { ABILITIES } from '../honor-of-empires/web/src/data/nation_bonuses.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { UNITS, UNIT_BY_ID, TECH_BY_ID, ERA_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { FAITH_BY_ID, IDEOLOGY_BY_ID } from '../honor-of-empires/web/src/data/faiths.js';
import { lateTribeEra } from '../honor-of-empires/web/src/sim/systems.js';

const live = TRANSFORMATIONS.filter(n => !n.retired && !n.locked);
const unitEra = (id) => ERA_BY_ID[TECH_BY_ID[UNIT_BY_ID[id]?.requires]?.era]?.index ?? 0;

test("every unique unit replaces a real unit of its nation's own era or earlier", () => {
  const wrong = live.filter(n => n.uniqueUnit && (!UNIT_BY_ID[n.uniqueUnit.replaces] || unitEra(n.uniqueUnit.replaces) > n.tier));
  assert.deepEqual(wrong.map(n => `${n.name} (tier ${n.tier}) -> ${n.uniqueUnit.replaces}`), []);
  // the six modern units that used to point at the future Drone Swarm
  for (const [name, unit] of [['Republic of Finland', 'mech_infantry'], ['Islamic Republic of Iran', 'loitering_drones'], ["People's Republic of China", 'main_battle_tank'],
    ['United Arab Emirates / Gulf Bloc', 'combat_ucav'], ['Woodland / Cascadia Bio-Bloc', 'recon_battalion'], ['Ukraine', 'mech_infantry']])
    assert.equal(live.find(n => n.name === name).uniqueUnit.replaces, unit, name);
});

test('nations of the same people and era never share an ability, and every bonus can be used', () => {
  const seen = new Map();
  for (const n of live) {
    const key = `${n.people} tier ${n.tier} ${n.abilityKey}`;
    assert.ok(!seen.has(key), `${seen.get(key)} and ${n.name} share ${key}`);
    seen.set(key, n.name);
  }
  for (const k of Object.keys(ABILITIES)) assert.ok(live.some(n => n.abilityKey === k), `${k} is held by no nation`);
  const roleEras = {};
  for (const u of UNITS) (roleEras[u.role] ??= new Set()).add(unitEra(u.id));
  for (const n of live) for (const k of Object.keys(n.effects)) {
    if (k.startsWith('role_')) assert.ok(roleEras[k.slice(5)]?.has(n.tier) || roleEras[k.slice(5)]?.has(n.tier + 1), `${n.name}: ${k} has no units in its era`);
  }
});

test('starting faiths are real faiths of the game', () => {
  for (const r of ROSTER) assert.ok(FAITH_BY_ID[r.faith] || IDEOLOGY_BY_ID[r.faith], `${r.name}: ${r.faith}`);
  const faith = (name) => ROSTER.find(r => r.name === name).faith;
  assert.equal(faith('Kingdom of Israel & Judah'), 'REL_JUDAISM');
  assert.equal(faith('Sikh Empire'), 'REL_SIKHISM');
  assert.equal(faith('Aztec Empire (Mexica)'), 'REL_MESOAMERICAN');
});

test('a late tribe rises one era behind the median nation, never before the Ancient era', () => {
  const world = (...eras) => ({ civilizations: Object.fromEntries([...eras.map((e, i) => [`c${i}`, { alive: true, eraId: e }]), ['t', { alive: true, isTribe: true, eraId: 'future' }]]) });
  assert.equal(lateTribeEra(world('ancient', 'bronze', 'ancient')).id, 'ancient');
  assert.equal(lateTribeEra(world('renaissance', 'industrial', 'industrial', 'modern')).id, 'renaissance');
  assert.equal(lateTribeEra(world('modern', 'future', 'future')).id, 'modern');
});
