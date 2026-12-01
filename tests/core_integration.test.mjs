import test from 'node:test';
import assert from 'node:assert/strict';
import { GameCore, createCampaignState, validateCampaignState } from '../honor-of-empires/web/src/core/game_core_shell.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';

function core(systems = {}) {
  return new GameCore({
    initialState: createCampaignState({ campaignId: 'eng011-integration' }),
    systems,
    compareOrders: () => 0,
  });
}

test('commitImmediate rejects an invalid draft without replacing committed state', () => {
  const game = core();
  const before = game.getSnapshot().state;
  const result = game.commitImmediate(draft => { draft.turn = 1; });
  assert.equal(result.ok, false);
  assert.match(result.reason, /lastCommittedTurn must equal turn/);
  assert.equal(game.getSnapshot().state, before);
  assert.equal(game.getSnapshot().state.turn, 0);
});

test('commitImmediate commits a valid draft and keeps the committed snapshot immutable', () => {
  const game = core();
  const result = game.commitImmediate(draft => { draft.calendar.year = 4499; });
  assert.equal(result.ok, true);
  assert.equal(game.getSnapshot().state.calendar.year, 4499);
  assert.deepEqual(validateCampaignState(game.getSnapshot().state), []);
  assert.equal(Object.isFrozen(game.getSnapshot().state), true);
});

test('commitImmediate respects an explicit rejected action without committing its draft', () => {
  const game = core();
  const before = game.getSnapshot().state;
  const result = game.commitImmediate(draft => {
    draft.calendar.year = 4400;
    return { ok: false, reason: 'insufficient influence' };
  });
  assert.deepEqual(result, { ok: false, reason: 'insufficient influence' });
  assert.equal(game.getSnapshot().state, before);
});

test('commitImmediate cannot interleave with an in-flight turn', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const game = core({ civilizationAndCityUpdates: async () => wait });
  const advancing = game.advanceTurn();
  const result = game.commitImmediate(draft => { draft.calendar.year = 4000; });
  assert.deepEqual(result, { ok: false, reason: 'Turn advancement in progress' });
  release();
  const turn = await advancing;
  assert.equal(turn.advanced, true);
  assert.equal(game.getSnapshot().state.turn, 1);
  assert.equal(game.getSnapshot().state.calendar.year, 4500);
});

test('Session-generated order identity cannot be overridden by payload fields', () => {
  const settings = {
    difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true,
    wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard',
    customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [],
    startEra: 'ancient', selectedNationId: null, people: 'Woodland People', seed: 20261201,
  };
  const preview = previewWorld(settings);
  assert.ok(preview.eligible.length > 0);
  const session = Session.newGame({
    settings, people: settings.people, playerName: 'ENG-011 Test Realm',
    homelandId: preview.eligible[0], seed: preview.seed, world: preview.world,
  });
  const result = session.order({
    type: 'rename', kind: 'civ', id: session.playerId, name: 'Protected Identity',
    orderId: 'spoofed-order-id', expectedTurn: 999, civId: 'spoofed-civilization',
  });
  assert.equal(result.accepted, true, result.reason);
  assert.equal(session.pending.length, 1);
  assert.equal(session.pending[0].orderId, result.orderId);
  assert.match(result.orderId, /^p-0-/);
  assert.equal(session.pending[0].expectedTurn, 0);
  assert.equal(session.pending[0].civId, session.playerId);
});
