import test from 'node:test';
import assert from 'node:assert/strict';

import { UNIT_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { fleetTransportCapacity, fleetLiftPersonnel, armyLiftPersonnel, usedLiftPersonnel, transportFleetForVoyage, liftForVoyage } from '../../honor-of-empires/web/src/sim/sea.js';
import { BATTLE_PLANS, setArmyBattlePlan } from '../../honor-of-empires/web/src/sim/war_depth.js';

test('legacy capacity remains readable; actual lift is measured in people', () => {
  assert.equal(UNIT_BY_ID.raft_transports?.transportCapacity, 2);
  assert.equal(UNIT_BY_ID.cog?.transportCapacity, 4);
  assert.equal(UNIT_BY_ID.amphib_assault_ship?.transportCapacity, 12);
  assert.equal(fleetTransportCapacity({ raft_transports: 2, bireme: 3 }), 7);
  for (const u of Object.values(UNIT_BY_ID)) if (u.naval) assert.ok(u.transportCapacity >= 1, u.id + ' must lift troops');
  assert.ok(UNIT_BY_ID.galleon.transportCapacity > UNIT_BY_ID.ship_of_the_line.transportCapacity);
  assert.equal(fleetTransportCapacity({ units: { cog: 2, amphib_assault_ship: 1 } }), 20);
  assert.equal(fleetLiftPersonnel({submarine:1}),50);assert.ok(fleetLiftPersonnel({troopship_convoy:1})>=armyLiftPersonnel({rifle_division:1}));
  assert.ok(fleetLiftPersonnel({troopship_convoy:1})>fleetLiftPersonnel({battleship:1}));
  for(const u of Object.values(UNIT_BY_ID))if(u.naval)assert.ok(u.transportPersonnel>0,u.id+' requires actual lift metadata');
});

test('a friendly transport fleet on the voyage route can lift a matching army', () => {
  const fleet = {
    id: 'fleet-1', owner: 'player', territoryId: 'Z-route',
    units: { raft_transports: 1 }, order: null,
  };
  const state = { turn: 7, armies: { 'fleet-1': fleet } };
  const army = { id: 'army-1', units: { spearmen: 2 } };
  assert.equal(transportFleetForVoyage(state, 'player', army, ['Z-route']), fleet);
});

test('transport selection rejects insufficient lift, used lift, enemy fleets, and mixed land fleets', () => {
  const army = { id: 'army-1', units: { spearmen: 3 } };
  const base = {
    id: 'fleet-1', owner: 'player', territoryId: 'Z-route',
    units: { raft_transports: 1 }, order: null,
  };
  const state = { turn: 7, armies: { 'fleet-1': base } };
  assert.equal(transportFleetForVoyage(state, 'player', army, ['Z-route']), null);

  army.units = { spearmen: 2 };
  base.transportUsedTurn = 7;
  base.transportUsed = 2; // old saves must not be allowed to double-use capacity
  assert.equal(usedLiftPersonnel(base,7),fleetLiftPersonnel(base));
  assert.equal(transportFleetForVoyage(state, 'player', army, ['Z-route']), null);
  base.transportUsedPersonnel=fleetLiftPersonnel(base);assert.equal(transportFleetForVoyage(state,'player',army,['Z-route']),null);

  base.transportUsedTurn = 6;
  base.transportUsed = 2;
  base.owner = 'enemy';
  assert.equal(transportFleetForVoyage(state, 'player', army, ['Z-route']), null);

  base.owner = 'player';
  base.units.spearmen = 1;
  assert.equal(transportFleetForVoyage(state, 'player', army, ['Z-route']), null);
});

test('every ship carries soldiers, and fleets waiting on one route share the load', () => {
  const fleet = (id, units, territoryId = 'Z-route') => ({ id, owner: 'player', territoryId, units, order: null });
  const army = { id: 'army-1', units: { longbowmen: 1 } }, need = armyLiftPersonnel(army), one = fleetLiftPersonnel({ longship: 1 });
  const n = Math.ceil(need / one), half = Math.ceil(n / 2);
  const state = { turn: 3, armies: { a: fleet('a', { longship: half }), b: fleet('b', { longship: n - half + 1 }) } };
  if (n > 1) assert.equal(liftForVoyage({ ...state, armies: { a: fleet('a', { longship: n - 1 }) } }, 'player', army, ['Z-route']), null, 'too few ships');
  const lift = liftForVoyage(state, 'player', army, ['Z-route']);
  assert.equal(lift.reduce((sum, x) => sum + x.men, 0), need, 'warships alone carry the whole army');
  assert.equal(liftForVoyage({ ...state, armies: { a: fleet('a', { longship: n }, 'Z-elsewhere') } }, 'player', army, ['Z-route']), null);
});

test('transport fleets with queued orders are not treated as stationary lift capacity', () => {
  const fleet = {
    id: 'fleet-1', owner: 'player', territoryId: 'Z-route',
    units: { raft_transports: 2 }, order: { type: 'army_move' },
  };
  const state = { turn: 2, armies: { 'fleet-1': fleet } };
  assert.equal(transportFleetForVoyage(state, 'player', { units: { spearmen: 2 } }, ['Z-route']), null);
});

test('battle plans enforce research gates and preserve a safe Standard fallback', () => {
  const state = {
    armies: { army: { id: 'army', owner: 'player', name: 'First Army' } },
    research: { player: { known: [] } },
  };
  assert.equal(BATTLE_PLANS.standard.atkPct, 0);
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'standard').ok, true);
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'flank_encircle').ok, false);
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'hold_line').ok, false);
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'shock_assault').ok, false);
  assert.equal(state.armies.army.battlePlan, 'standard');

  state.research.player.known.push('chivalry');
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'flank_encircle').ok, true);
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'hold_line').ok, true);
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'shock_assault').ok, false);

  state.research.player.known.push('total_war');
  assert.equal(setArmyBattlePlan(state, 'player', 'army', 'shock_assault').ok, true);
  assert.equal(state.armies.army.battlePlan, 'shock_assault');
});

test('battle-plan effects expose distinct attack, defence, siege, and casualty tradeoffs', () => {
  assert.ok(BATTLE_PLANS.flank_encircle.atkPct > 0);
  assert.ok(BATTLE_PLANS.flank_encircle.casMult > 1);
  assert.ok(BATTLE_PLANS.hold_line.defPct > 0);
  assert.ok(BATTLE_PLANS.hold_line.casMult < 1);
  assert.ok(BATTLE_PLANS.shock_assault.siegePct > 0);
  assert.ok(BATTLE_PLANS.shock_assault.atkPct > 0);
  assert.ok(BATTLE_PLANS.shock_assault.casMult > 1);
});

test('a submarine cannot carry a division; a paid convoy can',()=>{const f={id:'f',owner:'player',territoryId:'Z-route',units:{submarine:1}},state={turn:7,armies:{f}};const army={units:{rifle_division:1}};assert.equal(transportFleetForVoyage(state,'player',army,['Z-route']),null);f.units={troopship_convoy:1};assert.equal(transportFleetForVoyage(state,'player',army,['Z-route']),f);});
