import test from 'node:test';
import assert from 'node:assert/strict';

import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { GOVERNMENT_CATALOG, ROSTER_GOVERNMENT_OVERRIDES } from '../honor-of-empires/web/src/data/registry.js';
import { GOVERNMENT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { nationGovernment } from '../honor-of-empires/web/src/sim/world.js';

test('ENG-016: all 335 historical roster governments resolve to an era-valid game government', () => {
  assert.equal(ROSTER.length, 335);
  const catalogById = new Map(GOVERNMENT_CATALOG.map(g => [g.id, g]));
  const missingMappings = [];
  const mismatchedEra = [];
  for (const nation of ROSTER) {
    const rosterId = nation.rosterId || nation.id;
    const governmentId = ROSTER_GOVERNMENT_OVERRIDES[rosterId] || nation.gov;
    const entry = catalogById.get(governmentId);
    if (!entry?.game || !GOVERNMENT_BY_ID[entry.game]) {
      missingMappings.push({ nation: nation.name, rosterId: nation.rosterId, government: governmentId });
      continue;
    }
    if (!entry.eras.includes(nation.era.toUpperCase()) || !GOVERNMENT_BY_ID[entry.game].eras.includes(nation.era)) {
      mismatchedEra.push({ nation: nation.name, rosterId: nation.rosterId, era: nation.era, government: governmentId, game: entry.game });
      continue;
    }
    assert.equal(nationGovernment(nation, nation.era), entry.game,
      `${nation.name} must keep its mapped ${entry.game} government instead of receiving a generic era fallback`);
  }
  assert.deepEqual(missingMappings, [], 'every roster government ID or explicit historical override must map to a live game government');
  assert.deepEqual(mismatchedEra, [], 'each resolved roster government must be valid for its historical start era');
  assert.equal(Object.keys(ROSTER_GOVERNMENT_OVERRIDES).length, 10, 'historical overrides must stay explicit and reviewable');
});

test('ENG-016: every bundled government catalog entry has a live game mapping', () => {
  const missing = GOVERNMENT_CATALOG.filter(g => !g.game || !GOVERNMENT_BY_ID[g.game]).map(g => g.id);
  assert.deepEqual(missing, []);
});
