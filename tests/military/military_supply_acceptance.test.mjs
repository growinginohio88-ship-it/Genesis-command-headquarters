import test from 'node:test';
import assert from 'node:assert/strict';

import { MAP, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { zonesOf, ZONES } from '../../honor-of-empires/web/src/sim/sea.js';
import { UNIT_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { applyArmyCasualties, isEncircled } from '../../honor-of-empires/web/src/sim/military_xp.js';
import { isArmyInSupply } from '../../honor-of-empires/web/src/sim/war_depth.js';

function emptyState(owner = 'enemy') {
  const territories = Object.fromEntries(MAP.ids.map(id => [id, { id, owner }]));
  return {
    turn: 10,
    territories,
    armies: {},
    cities: {},
    resources: {},
    civilizations: {},
    diplomacy: {},
  };
}

test('zero or invalid casualty shares do not inflict artificial minimum losses', () => {
  const army = {
    units: { spearmen: 12, archers: 5 },
    hp: { spearmen: 0.75, archers: 0.4 },
    xp: { spearmen: 4.5, archers: 2.25 },
  };
  const before = structuredClone(army);
  applyArmyCasualties(army, 0);
  assert.deepEqual(army, before);
  applyArmyCasualties(army, Number.NaN);
  assert.deepEqual(army, before);
  applyArmyCasualties(army, -0.2);
  assert.deepEqual(army, before);

  applyArmyCasualties(army, 0.5);
  for (const count of Object.values(army.units)) assert.ok(Number.isFinite(count) && count >= 0);
  for (const hp of Object.values(army.hp)) assert.ok(Number.isFinite(hp) && hp >= 0.12 && hp <= 1);
});

test('land supply cannot pass through enemy-controlled territory', () => {
  const ids = MAP.ids;
  let path = null;
  for (const id of ids) {
    const a = terr(id);
    for (const mid of a.adj || []) {
      const b = terr(mid);
      const end = (b.adj || []).find(x => x !== id && !(a.adj || []).includes(x));
      if (end) { path = [id, mid, end]; break; }
    }
    if (path) break;
  }
  assert.ok(path, 'frozen map needs a two-edge land path for the supply test');
  const [armyTid, hostileMid, friendlyEnd] = path;
  const state = emptyState('enemy');
  state.territories[friendlyEnd].owner = 'observer';
  const army = { owner: 'observer', territoryId: armyTid, units: { spearmen: 2 } };
  assert.equal(isArmyInSupply(state, army), false,
    'a hostile-controlled intermediate territory must block the supply corridor');
  assert.equal(isArmyInSupply(state, { owner: 'observer', territoryId: null, units: { spearmen: 1 } }), false,
    'an army without a valid location cannot be treated as supplied');

  state.territories[hostileMid].owner = null;
  assert.equal(isArmyInSupply(state, army), true,
    'a neutral corridor within logistics reach may connect the army to friendly land');
  assert.equal(isEncircled(state,army,terr),false,'a supplied army must not be marked encircled');
  state.territories[hostileMid].owner='enemy';
  assert.equal(isEncircled(state,army,terr),true,'cut supply must mark the army encircled');
  state.territories[hostileMid].owner=null;
  state.territories[armyTid].orbitalBlockadeUntil=state.turn+1;
  assert.equal(isArmyInSupply(state,army),false);
  assert.equal(isEncircled(state,army,terr),true);
  delete state.territories[armyTid].orbitalBlockadeUntil;

  state.territories[hostileMid].owner = 'enemy';
  state.territories[hostileMid].owner = 'observer';
  assert.equal(isArmyInSupply(state, army), true, 'adjacent friendly land supplies the army');
});

test('a remote or empty fleet cannot prevent coastal encirclement', () => {
  const coastalId = MAP.ids.find(id => terr(id).coastal && zonesOf(id).length > 0);
  assert.ok(coastalId, 'map must contain a coastal territory with sea-zone links');
  const near = zonesOf(coastalId);
  const remote = [...ZONES.keys()].find(id => !near.includes(id));
  assert.ok(remote, 'test needs a non-adjacent sea zone');
  const navalUnitId = Object.keys(UNIT_BY_ID).find(id => UNIT_BY_ID[id]?.naval);
  assert.ok(navalUnitId, 'unit registry must contain a naval unit');

  const state = emptyState('enemy');
  const army = { owner: 'observer', territoryId: coastalId, units: { spearmen: 3 } };
  state.armies.remoteFleet = { id: 'remoteFleet', owner: 'observer', territoryId: remote, units: { [navalUnitId]: 2 } };
  assert.equal(isEncircled(state, army, terr), true,
    'a fleet in a distant sea zone must not supply this coastal army');

  state.armies.emptyFleet = { id: 'emptyFleet', owner: 'observer', territoryId: near[0], units: {} };
  assert.equal(isEncircled(state, army, terr), true,
    'an empty army must not count as a naval supply fleet');
  state.armies.zeroFleet = { id: 'zeroFleet', owner: 'observer', territoryId: near[0], units: { [navalUnitId]: 0 } };
  assert.equal(isEncircled(state, army, terr), true,
    'a zero-strength naval stack must not count as a supply fleet');

  state.armies.nearbyFleet = { id: 'nearbyFleet', owner: 'observer', territoryId: near[0], units: { [navalUnitId]: 2 } };
  assert.equal(isEncircled(state, army, terr), false,
    'a real friendly fleet in an adjacent sea zone maintains coastal supply');
});
