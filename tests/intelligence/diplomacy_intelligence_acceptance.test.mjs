import test from 'node:test';
import assert from 'node:assert/strict';

import { COVERT_OPS, executeCovertOp } from '../../honor-of-empires/web/src/sim/espionage.js';
import { activeSpyTargets, computeIntelligence, visibleSetForCiv, REPORT_TTL } from '../../honor-of-empires/web/src/sim/intelligence.js';
import { evaluatePeaceDeal, executePeaceDeal, territoryPeaceCost } from '../../honor-of-empires/web/src/sim/peace.js';
import { advancePiracy, enactAntiPiracyCharter, sponsorPrivateersOn } from '../../honor-of-empires/web/src/sim/piracy.js';
import { MAP, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { UNIT_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { isVisibleToCiv } from '../../honor-of-empires/web/src/sim/intelligence.js';

function covertState(rngState = 'eng006-seed') {
  return {
    turn: 10,
    rngState,
    calendar: { eraId: 'renaissance', worldEra: 'renaissance' },
    civilizations: {
      a: { id: 'a', alive: true, displayName: 'Aster', stability: 70, isPlayer: true },
      b: { id: 'b', alive: true, displayName: 'Boreal', stability: 70, isPlayer: true },
      dead: { id: 'dead', alive: false, displayName: 'Fallen', stability: 70 },
    },
    research: { a: { known: ['statecraft', 'sailing'] }, b: { known: ['sailing'] }, dead: { known: ['statecraft'] } },
    resources: { a: { gold: 1000, influence: 100 }, b: { gold: 100, influence: 20 }, dead: { gold: 1000, influence: 100 } },
    greatPeople: {},
    council: {},
    diplomacy: { 'a|b': { status: 'peace', opinion: 0, since: 1 } },
    territories: {},
    cities: {},
    armies: {},
    piracy: { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} },
  };
}

test('covert operations reject dead actors and self-targets without spending resources', () => {
  const state = covertState();
  const before = structuredClone(state.resources.a);
  const self = executeCovertOp(state, 'a', 'a', 'sponsor_privateers');
  assert.equal(self.ok, false);
  assert.deepEqual(state.resources.a, before);

  const dead = executeCovertOp(state, 'dead', 'b', 'sponsor_privateers');
  assert.equal(dead.ok, false);
  assert.equal(state.resources.dead.gold, 1000);
});

test('Sponsor Privateers is a working covert operation with a target-only effect', () => {
  assert.ok(COVERT_OPS.find(op => op.id === 'sponsor_privateers')?.text,
    'the operation needs a description consumed by the UI');
  let result = null;
  let state = null;
  for (let i = 0; i < 100; i++) {
    state = covertState(`eng006-privateers-${i}`);
    result = executeCovertOp(state, 'a', 'b', 'sponsor_privateers', () => {});
    if (result.ok && result.success) break;
  }
  assert.ok(result?.ok && result.success, 'fixed deterministic seed search should find a successful covert roll');
  assert.equal(state.piracy.byCiv.b, 38);
  assert.equal(state.piracy.byCiv.a || 0, 0, 'the sponsoring civilization must not receive the piracy penalty');
  assert.ok(result.summary.includes('trade routes'));
});

test('peace conferences require a live war and duplicate annex demands are charged once', () => {
  const state = {
    turn: 10,
    civilizations: {
      a: { id: 'a', alive: true, displayName: 'Aster', isPlayer: true },
      b: { id: 'b', alive: true, displayName: 'Boreal', capitalId: 'b-cap' },
    },
    diplomacy: { 'a|b': { status: 'peace', since: 1, warScore: { a: 100, b: 0 } } },
    territories: {
      'b-land': { id: 'b-land', owner: 'b', pop: 12 },
      'b-cap': { id: 'b-cap', owner: 'b', pop: 20 },
    },
    cities: {},
    resources: { a: { influence: 0 } },
    armies: {},
    production: {},
  };
  const notAtWar = evaluatePeaceDeal(state, 'a', 'b', {});
  assert.equal(notAtWar.willAccept, false);
  assert.match(notAtWar.reason, /currently at war/i);

  state.diplomacy['a|b'].status = 'war';
  const oneCost = territoryPeaceCost(state, 'b-land', 'b');
  const duplicate = evaluatePeaceDeal(state, 'a', 'b', { annex: ['b-land', 'b-land'] });
  assert.equal(duplicate.totalCost, oneCost);
  assert.equal(duplicate.willAccept, true);

  let peaceCalls = 0;
  const executed = executePeaceDeal(
    state, 'a', 'b', { annex: ['b-land', 'b-land'] },
    () => { peaceCalls++; state.diplomacy['a|b'].status = 'peace'; },
    () => {},
  );
  assert.equal(executed.ok, true);
  assert.equal(state.territories['b-land'].owner, 'a');
  assert.equal(peaceCalls, 1);
  assert.equal(state.civilizations.b.alive, true);
});

test('invalid peace demands cannot be converted into a free white peace', () => {
  const state = {
    turn: 20,
    civilizations: { a: { alive: true }, b: { alive: true } },
    diplomacy: { 'a|b': { status: 'war', since: 1, warScore: { a: 200, b: 0 } } },
    territories: {}, cities: {},
  };
  const result = evaluatePeaceDeal(state, 'a', 'b', { annex: ['not-a-territory'] });
  assert.equal(result.willAccept, false);
  assert.ok(result.totalCost > result.budget);
});

test('spy reveals expose target territory for six turns and then expire', () => {
  const targetId = MAP.ids[0];
  const makeState = turn => ({
    turn,
    civilizations: { player: { id: 'player', alive: true }, enemy: { id: 'enemy', alive: true } },
    territories: Object.fromEntries(MAP.ids.map(id => [id, { id, owner: id === targetId ? 'enemy' : null, pop: 1 }])),
    cities: {}, armies: {}, diplomacy: {}, research: {},
    spyReveals: { player: { enemy: 16 } },
  });
  const active = makeState(10);
  assert.deepEqual(activeSpyTargets(active, 'player'), ['enemy']);
  assert.ok(visibleSetForCiv(active, 'player').has(targetId));
  const expired = makeState(16);
  assert.deepEqual(activeSpyTargets(expired, 'player'), []);
  assert.equal(visibleSetForCiv(expired, 'player').has(targetId), false);
});


test('hidden enemy armies stay out of reports until current sight reveals them', () => {
  const home = MAP.ids[0];
  const base = {
    turn: 5,
    civilizations: { player: { id: 'player', alive: true }, enemy: { id: 'enemy', alive: true } },
    territories: Object.fromEntries(MAP.ids.map(id => [id, { id, owner: id === home ? 'player' : null, pop: 1 }])),
    cities: {}, armies: {}, diplomacy: {}, research: {},
  };
  const hiddenId = MAP.ids.find(id => id !== home && !isVisibleToCiv(base, 'player', id));
  assert.ok(hiddenId, 'test needs a territory outside current player sight');
  base.territories[hiddenId].owner = 'enemy';
  base.armies.enemyArmy = { id: 'enemyArmy', owner: 'enemy', territoryId: hiddenId, units: { spearmen: 8 } };
  const hiddenIntel = computeIntelligence(base, null, 'player');
  assert.equal(hiddenIntel.lastKnownArmies.enemyArmy, undefined,
    'unseen enemy army must not enter current intelligence');

  const revealed = structuredClone(base);
  const scoutUnit = Object.keys(UNIT_BY_ID).find(id => UNIT_BY_ID[id]?.mounted || UNIT_BY_ID[id]?.role === 'cav');
  assert.ok(scoutUnit, 'unit registry needs a reconnaissance-capable unit');
  revealed.armies.playerScout = { id: 'playerScout', owner: 'player', territoryId: hiddenId, units: { [scoutUnit]: 1 } };
  const visibleIntel = computeIntelligence(revealed, null, 'player');
  assert.ok(visibleIntel.lastKnownArmies.enemyArmy,
    'enemy army should be reported once current sight reveals its territory');
});

test('last-known enemy army reports expire after the established 12-turn retention', () => {
  const hiddenId = MAP.ids[0];
  const previous = {
    explored: [],
    knownTerritories: {},
    lastKnownArmies: {
      'enemy-army': { id: 'enemy-army', owner: 'enemy', territoryId: hiddenId, strength: 'large', turn: 1 },
    },
  };
  const stateAt = turn => ({
    turn,
    civilizations: { player: { id: 'player', alive: true } },
    territories: Object.fromEntries(MAP.ids.map(id => [id, { id, owner: null, pop: 1 }])),
    cities: {}, armies: {}, diplomacy: {}, research: {},
  });
  assert.equal(REPORT_TTL, 12);
  const atTwelve = computeIntelligence(stateAt(13), previous, 'player');
  assert.ok(atTwelve.lastKnownArmies['enemy-army']);
  const afterTwelve = computeIntelligence(stateAt(14), previous, 'player');
  assert.equal(afterTwelve.lastKnownArmies['enemy-army'], undefined);
});

test('piracy pressure counts active naval fleets, not land units or zero stacks in sea zones', () => {
  const state = covertState();
  state.piracy = { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  state.armies = {
    fakeFleet: { id: 'fakeFleet', owner: 'a', territoryId: 'z-test-sea', units: { spearmen: 20 } },
    emptyFleet: { id: 'emptyFleet', owner: 'b', territoryId: 'z-test-sea-2', units: { trireme: 0 } },
  };
  advancePiracy(state, () => {});
  assert.equal(state.piracy.byCiv.a, 3);
  assert.equal(state.piracy.byCiv.b, 3);
});

test('dead civilizations cannot enact charters or sponsor privateers', () => {
  const state = covertState();
  const charter = enactAntiPiracyCharter(state, 'dead', () => {});
  assert.equal(charter.ok, false);
  const privateers = sponsorPrivateersOn(state, 'dead', () => {});
  assert.equal(privateers.ok, false);
});
