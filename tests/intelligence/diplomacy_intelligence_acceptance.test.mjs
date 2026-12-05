import test from 'node:test';
import assert from 'node:assert/strict';

import { COVERT_OPS, activeSpyTargets, executeCovertOp } from '../../honor-of-empires/web/src/sim/espionage.js';
import { computeIntelligence, visibleSetForCiv, REPORT_TTL, isVisibleToCiv, mapSnapshot } from '../../honor-of-empires/web/src/sim/intelligence.js';
import { evaluatePeaceDeal, executePeaceDeal, territoryPeaceCost, PEACE_CLAUSES, tickReparations } from '../../honor-of-empires/web/src/sim/peace.js';
import { advancePiracy, enactAntiPiracyCharter, sponsorPrivateersOn } from '../../honor-of-empires/web/src/sim/piracy.js';
import { MAP, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { UNIT_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';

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
    research: { a: { known: ['statecraft', 'sailing', 'ocean_navigation'] }, b: { known: ['sailing'] }, dead: { known: ['statecraft'] } },
    resources: { a: { gold: 1000, influence: 100 }, b: { gold: 100, influence: 20 }, dead: { gold: 1000, influence: 100 } },
    greatPeople: {},
    council: {},
    diplomacy: { 'a|b': { status: 'peace', opinion: 0, since: 1 } },
    territories: {},
    cities: {},
    armies: {},
    piracy: { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} },
    spyNetworks: { a: { b: { strength: 100 } } },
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

test('vassalage and humiliation clauses apply their treaty effects together', () => {
  const state = {
    turn: 12,
    civilizations: {
      a: { id: 'a', alive: true, displayName: 'Aster', isPlayer: true },
      b: { id: 'b', alive: true, displayName: 'Boreal' },
    },
    diplomacy: { 'a|b': { status: 'war', since: 1, warScore: { a: 100, b: 0 } } },
    territories: {},
    cities: {},
    resources: { a: { influence: 5 } },
    armies: {
      'b-army': { id: 'b-army', owner: 'b', units: { spearmen: 9, archers: 5 } },
    },
  };
  let peaceCalls = 0;
  const treaty = executePeaceDeal(
    state, 'a', 'b', { vassalize: true, humiliate: true },
    () => { peaceCalls++; state.diplomacy['a|b'].status = 'peace'; },
    () => {},
  );
  assert.equal(treaty.ok, true);
  assert.equal(peaceCalls, 1);
  assert.equal(state.diplomacy['a|b'].status, 'alliance');
  assert.equal(state.diplomacy['a|b'].overlord, 'a');
  assert.equal(state.diplomacy['a|b'].truceUntil, 27);
  assert.equal(state.resources.a.influence, 25);
  assert.deepEqual(state.armies['b-army'].units, { spearmen: 6, archers: 4 });
  assert.match(treaty.summary, /became a vassal/i);
  assert.match(treaty.summary, /Humiliated \(\+20 Influence, 4 regiments disbanded\)/i);
});

test('treaty annexation transfers a capital and eliminates a nation with no land left', () => {
  const makeState = includeRemainingLand => ({
    turn: 10,
    civilizations: {
      a: { id: 'a', alive: true, displayName: 'Aster', isPlayer: true },
      b: { id: 'b', alive: true, displayName: 'Boreal', capitalId: 'b-cap' },
    },
    diplomacy: { 'a|b': { status: 'war', since: 1, warScore: { a: 100, b: 0 } } },
    territories: {
      'a-land': { id: 'a-land', owner: 'a', pop: 12 },
      'b-cap': { id: 'b-cap', owner: 'b', pop: 20, governorId: 'governor-b' },
      ...(includeRemainingLand ? { 'b-land': { id: 'b-land', owner: 'b', pop: 12 } } : {}),
    },
    cities: {
      'b-cap': { id: 'b-cap', level: 2, siege: { attacker: 'a' }, garrison: { spearmen: 2 } },
      ...(includeRemainingLand ? { 'b-land': { id: 'b-land', level: 1 } } : {}),
    },
    resources: { a: { influence: 0 } },
    armies: {},
    production: { 'b-cap': { queue: ['granary'] } },
  });

  const surviving = makeState(true);
  let survivingPeaceCalls = 0;
  const transfer = executePeaceDeal(
    surviving, 'a', 'b', { annex: ['b-cap'] },
    () => { survivingPeaceCalls++; surviving.diplomacy['a|b'].status = 'peace'; },
    () => {},
  );
  assert.equal(transfer.ok, true);
  assert.equal(surviving.territories['b-cap'].owner, 'a');
  assert.equal(surviving.territories['b-cap'].integration, 60);
  assert.equal(surviving.civilizations.b.capitalId, 'b-land');
  assert.equal(surviving.civilizations.b.alive, true);
  assert.equal(surviving.cities['b-cap'].siege, null);
  assert.deepEqual(surviving.cities['b-cap'].garrison, {});
  assert.deepEqual(surviving.production['b-cap'].queue, []);
  assert.equal(surviving.territories['b-cap'].governorId, null);
  assert.equal(survivingPeaceCalls, 1);

  const eliminated = makeState(false);
  let eliminatedPeaceCalls = 0;
  const finalTransfer = executePeaceDeal(
    eliminated, 'a', 'b', { annex: ['b-cap'] },
    () => { eliminatedPeaceCalls++; },
    () => {},
  );
  assert.equal(finalTransfer.ok, true);
  assert.equal(eliminated.territories['b-cap'].owner, 'a');
  assert.equal(eliminated.civilizations.b.alive, false);
  assert.equal(eliminatedPeaceCalls, 0,
    'a civilization annexed out of existence has no peace left to sign');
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
  // Build 1.1: pirates only trouble nations with a coast
  const [ca, cb] = MAP.ids.filter(id => terr(id)?.coastal);
  state.territories = { ...state.territories, [ca]: { id: ca, owner: 'a', pop: 5 }, [cb]: { id: cb, owner: 'b', pop: 5 } };
  state.armies = {
    fakeFleet: { id: 'fakeFleet', owner: 'a', territoryId: 'z-test-sea', units: { spearmen: 20 } },
    emptyFleet: { id: 'emptyFleet', owner: 'b', territoryId: 'z-test-sea-2', units: { trireme: 0 } },
  };
  advancePiracy(state, () => {});
  // land units and empty stacks in sea zones do not patrol: both nations face the same pressure
  assert.ok(state.piracy.byCiv.a > 0);
  assert.equal(state.piracy.byCiv.a, state.piracy.byCiv.b);
});

test('dead civilizations cannot enact charters or sponsor privateers', () => {
  const state = covertState();
  const charter = enactAntiPiracyCharter(state, 'dead', () => {});
  assert.equal(charter.ok, false);
  const privateers = sponsorPrivateersOn(state, 'dead', () => {});
  assert.equal(privateers.ok, false);
});


test('map exchange grants a dated snapshot without sharing current sight or overwriting newer memory', () => {
  const partnerLand = MAP.ids.find(id => (terr(id)?.adj || []).length > 0);
  assert.ok(partnerLand, 'test needs a land territory with a neighbor');
  const neighbor = terr(partnerLand).adj.find(id => MAP.ids.includes(id));
  assert.ok(neighbor, 'test needs an adjacent land territory');

  const territories = Object.fromEntries(MAP.ids.map(id => [id, {
    id, owner: null, pop: 3, cultureId: 'test-culture', roads: 0,
  }]));
  territories[partnerLand].owner = 'partner';
  const source = {
    turn: 4,
    territories,
    cities: {},
  };
  const exchanged = mapSnapshot(source, 'partner');
  assert.ok(exchanged.explored.includes(partnerLand));
  assert.ok(exchanged.explored.includes(neighbor));
  assert.equal(exchanged.snapshot[partnerLand].owner, 'partner');

  // The live world changes after the exchange; the received map must remain historical.
  source.territories[partnerLand].owner = 'rival';
  source.turn = 10;
  source.civilizations = {
    player: { id: 'player', alive: true },
    partner: { id: 'partner', alive: true },
    rival: { id: 'rival', alive: true },
  };
  source.diplomacy = {
    'partner|player': {
      status: 'peace',
      mapExchange: true,
      mapExchangeTurn: 4,
      mapExchangeExplored: exchanged.explored,
      mapExchangeSnapshot: exchanged.snapshot,
    },
  };

  const previous = {
    explored: [],
    knownTerritories: {
      [neighbor]: { owner: 'newer-memory', turn: 8 },
    },
    lastKnownArmies: {},
  };
  const intel = computeIntelligence(source, previous, 'player');
  assert.equal(intel.knownTerritories[partnerLand].owner, 'partner',
    'map exchange must preserve the partner ownership as it was on exchange day');
  assert.equal(intel.knownTerritories[partnerLand].turn, 4);
  assert.equal(intel.knownTerritories[neighbor].owner, 'newer-memory',
    'an older exchange must not overwrite a more recent local observation');
  assert.ok(intel.explored.includes(partnerLand));
  assert.ok(intel.explored.includes(neighbor));
  assert.equal(intel.visible.includes(partnerLand), false,
    'a map exchange must not grant current shared vision');
});

test('War Reparations UI terms match the implemented 5% per-turn payment', () => {
  assert.match(PEACE_CLAUSES.reparations.text, /5%.*each turn.*10 turns/i);
  const state = {
    turn: 10,
    civilizations: {
      a: { id: 'a', alive: true, displayName: 'Aster', isPlayer: true },
      b: { id: 'b', alive: true, displayName: 'Boreal' },
    },
    diplomacy: {
      'a|b': { status: 'war', since: 1, warScore: { a: 100, b: 0 } },
    },
    territories: {},
    cities: {},
    resources: {
      a: { gold: 100 },
      b: { gold: 1000 },
    },
    armies: {},
  };
  const treaty = executePeaceDeal(
    state, 'a', 'b', { reparations: true },
    () => { state.diplomacy['a|b'].status = 'peace'; },
  );
  assert.equal(treaty.ok, true);
  assert.match(treaty.summary, /5% of current gold per turn/i);
  assert.equal(state.reparations[0].until, 20);

  let payments = 0;
  for (let turn = 10; turn < 20; turn++) {
    state.turn = turn;
    const debtorBefore = state.resources.b.gold;
    const creditorBefore = state.resources.a.gold;
    const expectedPayment = Math.max(2, Math.min(debtorBefore * 0.15, Math.round(debtorBefore * 0.05)));
    tickReparations(state);
    assert.equal(state.resources.b.gold, debtorBefore - expectedPayment,
      `debtor payment must be 5% of current gold on turn ${turn}`);
    assert.equal(state.resources.a.gold, creditorBefore + expectedPayment,
      `creditor receipt must match the debtor payment on turn ${turn}`);
    payments++;
  }
  assert.equal(payments, 10);
  assert.equal(state.reparations.length, 1);
  const debtorAfterTerm = state.resources.b.gold;
  const creditorAfterTerm = state.resources.a.gold;
  state.turn = 20;
  tickReparations(state);
  assert.equal(state.resources.b.gold, debtorAfterTerm, 'no eleventh payment is due');
  assert.equal(state.resources.a.gold, creditorAfterTerm, 'creditor receives exactly ten payments');
  assert.equal(state.reparations.length, 0, 'expired reparations schedule is removed');
});
