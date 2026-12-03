import test from 'node:test';
import assert from 'node:assert/strict';

import { UNITS, UNIT_BY_ID, TECH_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';

const ERA_ORDER = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const eraIndex = (unit) => ERA_ORDER.indexOf(unit.era);

test('canonical military roster has complete, valid unit upgrade references', () => {
  assert.ok(UNITS.length >= 300, 'expanded military roster should remain intact');
  for (const unit of UNITS) {
    if (!unit.upgradesTo) continue;
    const target = UNIT_BY_ID[unit.upgradesTo];
    assert.ok(target, `${unit.id} points to missing upgrade ${unit.upgradesTo}`);
    assert.notEqual(unit.id, target.id, `${unit.id} cannot upgrade to itself`);
    if (unit.requires) assert.ok(TECH_BY_ID[unit.requires], `${unit.id} has unknown prerequisite ${unit.requires}`);
    if (target.requires) assert.ok(TECH_BY_ID[target.requires], `${target.id} has unknown prerequisite ${target.requires}`);
    assert.ok(eraIndex(unit) >= 0 && eraIndex(target) >= 0, `${unit.id} or ${target.id} has an invalid era`);
    assert.ok(eraIndex(target) >= eraIndex(unit), `${unit.id} upgrades backwards in era to ${target.id}`);
    assert.equal(!!unit.naval, !!target.naval, `${unit.id} crosses the land/naval boundary when upgrading`);
    assert.equal(!!unit.air, !!target.air, `${unit.id} crosses the air/ground boundary when upgrading`);
  }
});

test('every unit upgrade chain is acyclic and terminates at a valid unit', () => {
  for (const unit of UNITS) {
    const visited = new Set();
    let current = unit;
    while (current?.upgradesTo) {
      assert.ok(!visited.has(current.id), `upgrade cycle detected at ${current.id}`);
      visited.add(current.id);
      current = UNIT_BY_ID[current.upgradesTo];
      assert.ok(current, `upgrade chain from ${unit.id} has a missing link`);
    }
  }
});
