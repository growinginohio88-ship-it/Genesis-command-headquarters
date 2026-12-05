import test from 'node:test';
import assert from 'node:assert/strict';

import { UNITS, UNIT_BY_ID, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { ROLES, COUNTER, UPGRADES } from '../honor-of-empires/web/src/data/combat.js';

const ERA = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const power = (u) => u.attack + u.defense;

test('R10: every unit has a known combat role and is labelled with the era that unlocks it', () => {
  const roles = new Set([...Object.keys(ROLES), 'naval', 'air']);
  for (const [mine, against] of Object.entries(COUNTER)) {
    assert.ok(ROLES[mine], `COUNTER uses unknown role ${mine}`);
    for (const r of Object.keys(against)) assert.ok(ROLES[r], `COUNTER.${mine} uses unknown role ${r}`);
  }
  for (const u of UNITS) {
    assert.ok(roles.has(u.role), `${u.id} has unknown role ${u.role}`);
    const tech = u.requires && !u.requires.startsWith('__') ? TECH_BY_ID[u.requires] : null;
    if (tech) assert.ok(ERA.indexOf(tech.era) <= ERA.indexOf(u.era), `${u.id} is listed as ${u.era} but needs ${tech.id} (${tech.era})`);
  }
});

test('R10: retraining never makes a unit weaker and only marked units end before the future era', () => {
  for (const u of UNITS) {
    if (u.upgradesTo) {
      const t = UNIT_BY_ID[u.upgradesTo];
      assert.ok(power(t) >= power(u), `${u.id} (${power(u)}) would retrain into weaker ${t.id} (${power(t)})`);
    } else if (u.era !== 'future' && !u.levy && u.id !== 'militia') {
      assert.equal(UPGRADES[u.id], null, `${u.id} has no successor and is not marked as a deliberate terminal unit`);
    }
  }
});
