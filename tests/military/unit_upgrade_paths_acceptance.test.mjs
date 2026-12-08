import test from 'node:test';
import assert from 'node:assert/strict';

import { UNITS, UNIT_BY_ID, TECH_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { upgradeTarget } from '../../honor-of-empires/web/src/sim/orders.js';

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

test('unit retraining advances only as far as the civilization has researched', () => {
  const state = { research: { civ: { known: [] } } };
  assert.equal(upgradeTarget(state, 'civ', 'spearmen'), null);

  state.research.civ.known = ['phalanx'];
  assert.equal(upgradeTarget(state, 'civ', 'spearmen')?.id, 'hoplites');

  state.research.civ.known.push('pike_drill');
  assert.equal(upgradeTarget(state, 'civ', 'spearmen')?.id, 'pikemen');

  state.research.civ.known.push('pike_and_shot');
  assert.equal(upgradeTarget(state, 'civ', 'spearmen')?.id, 'pike_and_shot');
});

test('ground attack helicopters do not auto-upgrade into true air-superiority units', () => {
  assert.equal(UNIT_BY_ID.attack_helicopter?.air, undefined);
  assert.equal(UNIT_BY_ID.attack_helicopter?.upgradesTo, null);
  const state = { research: { civ: { known: ['starfighters', 'orbital_mechanics', 'all_future_techs'] } } };
  assert.equal(upgradeTarget(state, 'civ', 'attack_helicopter'), null);
});

test('air and naval upgrade families remain inside their own combat domains', () => {
  const state = { research: { civ: { known: Object.keys(TECH_BY_ID) } } };
  for (const id of ['fighter_wing', 'jet_fighter', 'drone_swarm', 'starfighter_wing']) {
    const target = upgradeTarget(state, 'civ', id);
    if (target) assert.equal(!!target.air, true, `${id} should only upgrade into air units`);
  }
  for (const id of ['galley', 'trireme', 'cog', 'galleon', 'battleship', 'missile_cruiser']) {
    const target = upgradeTarget(state, 'civ', id);
    if (target) assert.equal(!!target.naval, true, `${id} should only upgrade into naval units`);
  }
});


test('Imperial Beta 05 support manpower, actual soldier counts, and skipped generations', async () => {
 const {unitManpower,menPerUnit,supportOf}=await import('../../honor-of-empires/web/src/sim/effects.js');
 assert.equal(unitManpower('rifle_division')*1000,menPerUnit('rifle_division'));
 assert.ok(menPerUnit('tribal_healers')<menPerUnit('clubmen'));
 assert.equal(supportOf({tribal_healers:1}).casualtyPct,0);
 assert.ok(supportOf({clubmen:4,tribal_healers:1}).casualtyPct<0);
 const state={research:{civ:{known:['pike_drill']}}};
 assert.equal(upgradeTarget(state,'civ','spearmen')?.id,'pikemen');
});
