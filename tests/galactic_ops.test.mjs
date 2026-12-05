import test from 'node:test';
import assert from 'node:assert/strict';

import { GALACTIC_OPS, galacticOpCost, galacticOpEligibility, executeGalacticOp } from '../honor-of-empires/web/src/sim/galactic_war.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

function state() {
  assert.ok(UNIT_BY_ID.starfighter_wing, 'orbital supremacy fixture requires starfighter_wing');
  return {
    turn: 10,
    civilizations: {
      c: { id: 'c', displayName: 'Player', alive: true, eraId: 'future', galacticDoctrine: 'imperial_armada' },
      e: { id: 'e', displayName: 'Enemy', alive: true, eraId: 'future' },
    },
    research: { c: { known: ['orbital_mechanics','starfighters','powered_armour','laser_weapons','orbital_logistics'] } },
    territories: { t: { id: 't', owner: 'e', devastation: 0 } },
    cities: { t: { territoryId: 't', name: 'Enemy City', wallHp: 100, damage: 0, buildings: [], garrison: {}, ruins: false } },
    diplomacy: { 'c|e': { status: 'war' } },
    resources: { c: { gold: 1000, influence: 100 } },
    armies: { orbit: { id: 'orbit', owner: 'c', territoryId: 'home', units: { starfighter_wing: 1 } } },
    space: {},
    galacticOpCd: {},
  };
}

test('all four Galactic Operations execute, charge exact cost and publish a news item', () => {
  assert.equal(GALACTIC_OPS.length, 4);
  for (const op of GALACTIC_OPS) {
    const s = state();
    const cost = galacticOpCost(s, 'c', op.id);
    assert.equal(galacticOpEligibility(s, 'c', 't', op.id), true, op.id);
    const news = [];
    const result = executeGalacticOp(s, 'c', 't', op.id, item => news.push(item));
    assert.equal(result.ok, true, op.id);
    assert.equal(s.resources.c.gold, 1000 - cost.gold, op.id);
    assert.equal(s.resources.c.influence, 100 - cost.influence, op.id);
    assert.equal(s.galacticOpCd[`c|${op.id}`], 10, op.id);
    assert.equal(news.length, 1, op.id);
    if (op.id === 'orbital_drop') assert.ok(Object.values(s.armies).some(a => a.owner === 'c' && a.territoryId === 't'));
    if (op.id === 'turbolaser_barrage') assert.equal(s.cities.t.wallHp, 50);
    if (op.id === 'ion_cannon') assert.equal(s.cities.t.shieldDisabledUntil, 13);
    if (op.id === 'orbital_blockade') assert.equal(s.territories.t.orbitalBlockadeUntil, 13);
  }
});

test('Galactic Operations eligibility explains era, technology, target, war, cost, cooldown, orbit and shield restrictions', () => {
  let s = state(); s.civilizations.c.eraId = 'modern';
  assert.equal(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), true, 'technology not era label controls eligibility');
  s = state(); s.research.c.known = ['orbital_mechanics'];
  assert.match(galacticOpEligibility(s,'c','t','ion_cannon'), /laser weapons/);
  s = state(); s.research.c.known = [];
  assert.match(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), /Orbital Mechanics/);
  s = state(); s.territories.t.owner = 'c';
  assert.match(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), /hostile civilization/);
  s = state(); s.diplomacy['c|e'].status = 'peace';
  assert.match(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), /at war/);
  s = state(); s.resources.c.gold = 0;
  assert.match(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), /Need/);
  s = state(); s.galacticOpCd['c|orbital_drop'] = s.turn;
  assert.match(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), /already executed/);
  s = state(); s.armies = {};
  assert.match(galacticOpEligibility(s, 'c', 't', 'turbolaser_barrage'), /Orbital Supremacy/);
  s = state(); s.cities.t.buildings = ['shield_generator'];
  assert.match(galacticOpEligibility(s, 'c', 't', 'orbital_drop'), /Planetary Shield/);
  assert.equal(galacticOpEligibility(s, 'c', 't', 'ion_cannon'), true, 'Ion Cannon is the shield-breaking counter');
});
