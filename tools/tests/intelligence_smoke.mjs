import assert from 'node:assert/strict';
import { TERRITORIES } from '../../src/data/map_data.js';
import { visibleSetForCiv, computeIntelligence } from '../../src/sim/intelligence.js';

const byId = new Map(TERRITORIES.map(t => [t.id, t]));
const origin = TERRITORIES[0];
const one = byId.get(origin.adj[0]);
const two = byId.get(one.adj.find(id => id !== origin.id));
const three = byId.get(two.adj.find(id => id !== one.id && id !== origin.id));
assert.ok(origin && one && two && three, 'need a 3-edge land chain in the map');

function makeState({ share = false } = {}) {
  const territories = Object.fromEntries(TERRITORIES.map(t => [t.id, {
    id: t.id, owner: null, roads: 0, pop: t.pop, cultureId: null, faith: null
  }]));
  territories[origin.id].owner = 'A';
  territories[three.id].owner = 'B';
  const diplomacy = share ? { 'A|B': { status: 'alliance', intelligenceSharing: true } } : {};
  return {
    turn: 1, playerCivilizationId: 'A', territories, cities: {}, diplomacy,
    research: {}, armies: {
      hostile: { id: 'hostile', owner: 'B', territoryId: three.id, units: { spearmen: 2 } }
    }
  };
}

const closed = makeState();
const closedSight = visibleSetForCiv(closed, 'A');
assert.ok(closedSight.has(origin.id), 'owned territory must be visible');
assert.ok(closedSight.has(one.id), 'adjacent territory must be visible');
assert.ok(!closedSight.has(three.id), 'distant territory must remain hidden without intelligence');
const closedIntel = computeIntelligence(closed, null, 'A');
assert.ok(!closedIntel.lastKnownArmies.hostile, 'hidden enemy army must not leak into reports');

const shared = makeState({ share: true });
const sharedSight = visibleSetForCiv(shared, 'A');
assert.ok(sharedSight.has(three.id), 'ally intelligence sharing should extend sight from allied territory');
const sharedIntel = computeIntelligence(shared, null, 'A');
assert.ok(sharedIntel.lastKnownArmies.hostile, 'army inside shared sight should be reported');

const prior = { explored: [], knownTerritories: {}, lastKnownArmies: {
  old: { id: 'old', owner: 'B', territoryId: three.id, strength: 'large', turn: 1 }
} };
const mid = { ...closed, turn: 8 };
const retained = computeIntelligence(mid, prior, 'A');
assert.ok(retained.lastKnownArmies.old, 'last-known report should remain within its 12-turn lifetime');
const expired = { ...closed, turn: 14 };
const removed = computeIntelligence(expired, prior, 'A');
assert.ok(!removed.lastKnownArmies.old, 'last-known report should expire after 12 turns');

console.log('Intelligence smoke tests: visibility, concealment, alliance sharing, and report expiry OK');
