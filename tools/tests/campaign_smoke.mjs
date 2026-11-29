import assert from 'node:assert/strict';
import { previewWorld, Session, saveToSlot, readSlot } from '../../src/sim/session.js';

const settings = { difficulty: 'Classic', aiDensity: 'Low', naturalDisasters: false, people: 'Woodland People', seed: 20261126 };
const preview = previewWorld(settings);
assert.ok(preview.eligible.length > 0, 'world generation should offer settlement locations');
const homelandId = preview.eligible[0];
const session = Session.newGame({
  settings, people: settings.people, playerName: 'Smoke Test Realm',
  homelandId, seed: preview.seed, world: preview.world
});
assert.equal(session.state.turn, 0);
assert.ok(session.state.playerCivilizationId);
const intel = session.updateIntelligence();
assert.ok(intel.visible.includes(homelandId), 'capital homeland should be visible');
const storage = new Map();
const adapter = {
  setItem(k, v) { storage.set(k, v); },
  getItem(k) { return storage.get(k) ?? null; },
  removeItem(k) { storage.delete(k); }
};
saveToSlot(adapter, '1', session);
assert.ok(readSlot(adapter, '1'), 'save slot should round-trip JSON');
const { session: loaded, error } = Session.fromEnvelope(readSlot(adapter, '1'));
assert.ok(loaded, `saved campaign should reload: ${error ?? ''}`);
assert.equal(loaded.state.turn, 0);
const result = await loaded.endTurn();
assert.equal(result.advanced, true, `turn should advance: ${result.reason ?? ''}`);
assert.equal(loaded.state.turn, 1);
assert.ok(loaded.intelligence[loaded.playerId], 'intelligence should update after turn advancement');
const exploredAtSave = loaded.intelligence[loaded.playerId].explored.length;
saveToSlot(adapter, '1', loaded);
const afterTurnSave = Session.fromEnvelope(readSlot(adapter, '1'));
assert.ok(afterTurnSave.session, 'turn-one save should reload');
assert.ok(afterTurnSave.session.intelligence[afterTurnSave.session.playerId].explored.length >= exploredAtSave,
  'explored map memory should persist through save/load');
for (let i = 0; i < 2; i++) {
  const next = await afterTurnSave.session.endTurn();
  assert.equal(next.advanced, true, `subsequent turn ${i + 2} should advance`);
}
assert.equal(afterTurnSave.session.state.turn, 3);
console.log('Campaign smoke tests: world generation, initialization, save/load, 3 turn advances, and intelligence persistence OK');
