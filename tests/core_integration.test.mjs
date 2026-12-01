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

test('player queue rejects an order attributed to another civilization', () => {
  const initial = createCampaignState({ campaignId: 'eng011-player-queue', playerCivilizationId: 'player' });
  initial.civilizations = {
    player: { id: 'player', alive: true, isPlayer: true },
    rival: { id: 'rival', alive: true, isPlayer: false },
  };
  const game = new GameCore({ initialState: initial, systems: {}, compareOrders: () => 0 });
  const result = game.dispatchOrder({
    orderId: 'spoofed-civ-order', expectedTurn: 0, civId: 'rival', type: 'queued-action',
  });
  assert.equal(result.accepted, false);
  assert.match(result.reason, /Only the player civilization/);
  assert.equal(game.getSnapshot().pendingOrders.length, 0);
});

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

test('the last committed snapshot and queued orders remain recoverable during turn resolution', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const initial = createCampaignState({ campaignId: 'eng011-recovery-window' });
  initial.civilizations = { player: { id: 'player', alive: true } };
  const game = new GameCore({
    initialState: initial,
    systems: { civilizationAndCityUpdates: async () => wait },
    compareOrders: () => 0,
  });
  assert.equal(game.dispatchOrder({
    orderId: 'pending-player-order', expectedTurn: 0, civId: 'player', type: 'queued-action',
  }).accepted, true);
  const advancing = game.advanceTurn();
  const recoverable = game.getSnapshot();
  assert.equal(recoverable.state.turn, 0);
  assert.equal(recoverable.state.meta.lastCommittedTurn, 0);
  assert.equal(recoverable.pendingOrders.length, 1);
  assert.equal(recoverable.pendingOrders[0].orderId, 'pending-player-order');
  release();
  assert.equal((await advancing).advanced, true);
  assert.equal(game.getSnapshot().state.turn, 1);
  assert.equal(game.getSnapshot().pendingOrders.length, 0);
});

test('restored queued orders do not collide with newly submitted Session order IDs', () => {
  const settings = {
    difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true,
    wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard',
    customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [],
    startEra: 'ancient', selectedNationId: null, people: 'Woodland People', seed: 20261202,
  };
  const preview = previewWorld(settings);
  const original = Session.newGame({
    settings, people: settings.people, playerName: 'Save Queue Test',
    homelandId: preview.eligible[0], seed: preview.seed, world: preview.world,
  });
  const first = original.order({
    type: 'rename', kind: 'civ', id: original.playerId, name: 'Before Save',
  });
  assert.equal(first.accepted, true, first.reason);
  const restored = Session.fromEnvelope(original.envelope());
  assert.ok(restored.session, restored.error);
  assert.equal(restored.restoredOrders, 1);
  const second = restored.session.order({
    type: 'rename', kind: 'civ', id: restored.session.playerId, name: 'After Load',
  });
  assert.equal(second.accepted, true, second.reason);
  assert.notEqual(second.orderId, first.orderId);
  assert.equal(restored.session.pending.length, 2);
});
