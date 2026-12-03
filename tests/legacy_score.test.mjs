import test from 'node:test';
import assert from 'node:assert/strict';

import { TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { WONDERS } from '../honor-of-empires/web/src/data/wonders.js';
import { legacyScoreForCiv, rankLegacyScores } from '../honor-of-empires/web/src/sim/legacy_score.js';
import { applyVictoryCheck } from '../honor-of-empires/web/src/sim/victory.js';
import { Session } from '../honor-of-empires/web/src/sim/session.js';
import { scoreUpdate } from '../honor-of-empires/web/src/sim/systems.js';
import { advanceWonders } from '../honor-of-empires/web/src/sim/wonders.js';
import { legacyOf } from '../honor-of-empires/web/src/ui/extras.js';

function scoreFixture() {
  const wonder = WONDERS[0];
  const known = TECHS.slice(0, 2).map(t => t.id);
  const state = {
    turn: 10,
    civilizations: { c: { id: 'c', alive: true, isTribe: false, eraId: 'industrial', score: 0 } },
    territories: {
      t1: { id: 't1', owner: 'c', pop: 100 },
      t2: { id: 't2', owner: 'c', pop: 200 },
    },
    cities: {
      t1: { territoryId: 't1', level: 2, buildings: ['farm', 'market'], garrison: {}, ruins: false },
    },
    armies: {},
    research: { c: { known, futureLevel: 1 } },
    space: { c: { colonies: [{ body: 'moon', arriveTurn: 1 }], done: ['orbital_ring'] } },
    greatPeople: { gp1: { id: 'gp1', civId: 'c', alive: true } },
    nationTransformations: { c: { history: [{ id: 'republic' }] } },
    historicBattles: [{ id: 'hb1', winnerId: 'c' }],
    wonders: { built: { [wonder.id]: { id: wonder.id, owner: 'c', territoryId: 't1' } }, inProgress: {} },
    resources: { c: { gold: 1000, stone: 1000, influence: 100 } },
    diplomacy: {},
  };
  return { state, wonder };
}

test('one Legacy score combines Military, Economy and Influence with wonder and historic contributions', () => {
  const { state, wonder } = scoreFixture();
  const result = legacyScoreForCiv(state, 'c');
  const expectedMilitary = 40; // one historic battle victory; no standing army power
  const expectedEconomy = 300 * 1.5 + 2 * 4 + (2 * 3 + 2 * 5);
  const expectedInfluence = 2 * 6 + 40 + 30 + 60 + 10 + 25 + 80 + wonder.legacy;
  assert.equal(result.scoreParts.military, expectedMilitary);
  assert.equal(result.scoreParts.economy, expectedEconomy);
  assert.equal(result.scoreParts.influence, expectedInfluence);
  assert.equal(result.score, expectedMilitary + expectedEconomy + expectedInfluence);
  assert.equal(result.score, result.scoreParts.military + result.scoreParts.economy + result.scoreParts.influence);
});

test('Chronicle and live civilization score use the same authoritative calculation', () => {
  const { state } = scoreFixture();
  const expected = legacyScoreForCiv(state, 'c');
  assert.equal(legacyOf(state, 'c').score, expected.score);
  assert.deepEqual(legacyOf(state, 'c').scoreParts, expected.scoreParts);
  scoreUpdate(state);
  assert.equal(state.civilizations.c.score, expected.score);
  assert.equal(state.civilizations.c.legacy, expected.score);
  assert.deepEqual(state.civilizations.c.scoreParts, expected.scoreParts);
});

test('completed Wonder legacy is retained by score recomputation, not a transient score mutation', () => {
  const { state, wonder } = scoreFixture();
  state.wonders.built = {};
  state.wonders.inProgress = {
    [wonder.id]: [{ civId: 'c', territoryId: 't1', turnsLeft: 1, investedGold: 0, investedStone: 0 }],
  };
  const before = legacyScoreForCiv(state, 'c').score;
  state.civilizations.c.score = 0;
  advanceWonders(state, () => {});
  assert.equal(state.civilizations.c.score, 0, 'wonder completion should not write a transient score value');
  scoreUpdate(state);
  assert.equal(state.civilizations.c.score, before + 80 + wonder.legacy, 'recomputed score must preserve the Wonder victory weight and configured legacy bonus exactly once');
  assert.equal(state.civilizations.c.scoreParts.influence >= wonder.legacy, true);
});

test('final Legacy ranking sorts civilizations by the same canonical score', () => {
  const state = {
    civilizations: {
      alpha: { id: 'alpha', displayName: 'Alpha', alive: true, isTribe: false },
      beta: { id: 'beta', displayName: 'Beta', alive: true, isTribe: false },
    },
    territories: {
      a1: { id: 'a1', owner: 'alpha', pop: 10 },
      b1: { id: 'b1', owner: 'beta', pop: 100 },
      b2: { id: 'b2', owner: 'beta', pop: 100 },
    },
    cities: {}, armies: {}, research: {}, space: {}, greatPeople: {},
    nationTransformations: {}, historicBattles: [], wonders: { built: {} },
  };
  const ranking = rankLegacyScores(state);
  assert.equal(ranking[0].civId, 'beta');
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[1].civId, 'alpha');
  assert.equal(ranking[1].rank, 2);
});

test('a retired campaign cannot record a later victory', () => {
  assert.equal(applyVictoryCheck({ campaignRetired: true }, () => {}), null);
});

test('retired Session blocks new orders, cancellations, immediate mutations and turns', async () => {
  const snapshot = { state: { playerCivilizationId: 'c', campaignRetired: true, turn: null }, pendingOrders: [] };
  let calls = 0;
  const core = {
    getSnapshot: () => snapshot,
    dispatchOrder: () => { calls++; return { accepted: true }; },
    cancelOrder: () => { calls++; return { accepted: true }; },
    commitImmediate: () => { calls++; return { ok: true }; },
    advanceTurn: async () => { calls++; return { advanced: true }; },
  };
  const session = new Session(core, { c: {} });
  assert.equal(session.order({ type: 'research' }).accepted, false);
  assert.equal(session.cancel('order-1').accepted, false);
  assert.equal(session.commitImmediate(() => ({ ok: true })).ok, false);
  assert.equal((await session.endTurn()).advanced, false);
  assert.equal(calls, 0, 'retired campaign must not reach the core mutation methods');
});
