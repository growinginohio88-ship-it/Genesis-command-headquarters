import test from 'node:test';
import assert from 'node:assert/strict';

import { UNIT_BY_ID, TECH_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { applyCarrierAirLoss, carrierAirPower, recoverCarrierAirWing } from '../../honor-of-empires/web/src/sim/carrier_air_warfare.js';

test('carrier air wings project fighter and bomber power only after their technology gates', () => {
  const fleet = { fleet_carrier_i: 1 };
  const locked = carrierAirPower(fleet, UNIT_BY_ID, 0, () => false);
  assert.equal(locked.aircraft, 0);

  const carrier = carrierAirPower(fleet, UNIT_BY_ID, 0, (tech) => tech === 'aviation');
  assert.equal(carrier.carrierShips, 1);
  assert.equal(carrier.fighters, 32);
  assert.equal(carrier.bombers, 12);
  assert.ok(carrier.fight > 0);
  assert.ok(carrier.bomb > 0);
  assert.ok(carrier.radius > 0);
  assert.ok(carrier.bradius > 0);
});

test('carrier air-wing losses persist and are replenished in port', () => {
  const fleet = { id: 'fleet-test', units: { fleet_carrier_i: 1 }, carrierAirLoss: 0 };
  const before = carrierAirPower(fleet.units, UNIT_BY_ID, fleet.carrierAirLoss, () => true);
  const losses = applyCarrierAirLoss(fleet, 0.5, UNIT_BY_ID);
  const damaged = carrierAirPower(fleet.units, UNIT_BY_ID, fleet.carrierAirLoss, () => true);
  assert.ok(losses > 0);
  assert.ok(damaged.aircraft < before.aircraft);
  assert.ok(fleet.carrierAirLoss > 0);

  const gatedFleet = { id: 'fleet-gated', units: { fleet_carrier_i: 1, carrier_dreadnought: 1 }, carrierAirLoss: 0 };
  const aviationOnly = (tech) => tech === 'aviation';
  const eligibleBefore = carrierAirPower(gatedFleet.units, UNIT_BY_ID, 0, aviationOnly).aircraft;
  applyCarrierAirLoss(gatedFleet, 0.5, UNIT_BY_ID, aviationOnly);
  const eligibleAfter = carrierAirPower(gatedFleet.units, UNIT_BY_ID, gatedFleet.carrierAirLoss, aviationOnly).aircraft;
  assert.ok(eligibleAfter < eligibleBefore, 'attrition should affect researched wings without unlocking future wings');

  const previousLoss = fleet.carrierAirLoss;
  assert.ok(recoverCarrierAirWing(fleet, 0.12) > 0);
  assert.ok(fleet.carrierAirLoss < previousLoss);
});

test('carrier classes provide increasing technology-gated embarked air capacity', () => {
  const ids = ['fleet_carrier_i', 'supercarrier', 'carrier_dreadnought'];
  const aircraft = ids.map((id) => {
    const wing = UNIT_BY_ID[id]?.carrierAir;
    assert.ok(wing, `${id} must define an embarked air wing`);
    for (const tech of wing.requiresTech) assert.ok(TECH_BY_ID[tech], `${id} requires known technology ${tech}`);
    return wing.fighters + wing.bombers;
  });
  assert.ok(aircraft[1] > aircraft[0]);
  assert.ok(aircraft[2] > aircraft[1]);
  assert.ok(UNIT_BY_ID.amphib_assault_ship.carrierAir);
});

test('six reviewed similar-unit pairs remain distinct and have intentional forward upgrade paths', () => {
  const pairs = [
    ['bireme', 'bireme_galley'],
    ['quinquereme', 'heavy_quinquereme'],
    ['dromon', 'fireship_dromon'],
    ['bomb_ketch', 'siege_bomb_ketch'],
    ['railway_gun', 'railway_siege_gun'],
    ['manpads_team', 'manpads_ad_team'],
  ];
  const eraOrder = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
  for (const [aId, bId] of pairs) {
    const a = UNIT_BY_ID[aId], b = UNIT_BY_ID[bId];
    assert.ok(a && b, `pair ${aId}/${bId} must remain in the roster`);
    assert.notEqual(a.id, b.id);
    assert.notEqual(a.name, b.name, `${aId}/${bId} need distinct player-facing identities`);
    assert.notEqual(a.attack + a.defense, b.attack + b.defense, `${aId}/${bId} need distinct combat profiles`);
    assert.ok(a.upgradesTo && UNIT_BY_ID[a.upgradesTo], `${aId} needs an explicit valid upgrade target`);
    assert.ok(b.upgradesTo && UNIT_BY_ID[b.upgradesTo], `${bId} needs an explicit valid upgrade target`);
    assert.ok(eraOrder.indexOf(UNIT_BY_ID[a.upgradesTo].era) >= eraOrder.indexOf(a.era));
    assert.ok(eraOrder.indexOf(UNIT_BY_ID[b.upgradesTo].era) >= eraOrder.indexOf(b.era));
    assert.equal(!!a.naval, !!UNIT_BY_ID[a.upgradesTo].naval);
    assert.equal(!!b.naval, !!UNIT_BY_ID[b.upgradesTo].naval);
  }
});
