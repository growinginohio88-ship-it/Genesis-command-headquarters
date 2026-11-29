import assert from 'node:assert/strict';
import { previewWorld, Session, saveToSlot, readSlot, deleteSlot, exportSlot, importToSlot, SAVE_PREFIX } from '../../src/sim/session.js';
import { compressSave, decompressSave, SAVE_MAGIC } from '../../src/sim/save_codec.js';

const memStorage = (limit = Infinity) => {
  const m = new Map();
  const used = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    m,
    getItem: k => m.get(k) ?? null,
    setItem: (k, v) => { const before = m.get(k); m.set(k, String(v)); if (used() > limit) { if (before == null) m.delete(k); else m.set(k, before); const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } },
    removeItem: k => m.delete(k),
  };
};

// 1. codec round trip, including non-Latin names and the dictionary reset path
for (const s of ['', 'x', 'Māori · 東京 · Gähres '.repeat(300), 'abc'.repeat(200000)]) assert.equal(decompressSave(compressSave(s)), s);

// 2. a played campaign survives save → load with orders, intelligence and settings intact
const settings = { difficulty: 'Legendary', aiDensity: 'Low', naturalDisasters: true, people: 'Coastal People', seed: 99, pace: 'Slow', startEra: 'ancient' };
const pv = previewWorld(settings);
const session = Session.newGame({ settings, people: settings.people, playerName: 'Save Test', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
for (let i = 0; i < 12; i++) { const r = await session.endTurn(); assert.equal(r.advanced, true, r.reason); }
const tech = Object.values(session.state.research[session.playerId].known).length;
const order = session.order({ type: 'rename', target: 'nation', name: 'Renamed Realm' });
const storage = memStorage();
saveToSlot(storage, '1', session);
const raw = storage.getItem(SAVE_PREFIX + '1');
assert.ok(raw.startsWith(SAVE_MAGIC), 'saves are stored compressed');
assert.ok(raw.length < JSON.stringify(session.envelope()).length / 3, 'compressed save is much smaller than JSON');
const env = readSlot(storage, '1');
assert.equal(env.label.turn, 12);
const { session: loaded, error } = Session.fromEnvelope(env);
assert.ok(loaded, error);
assert.deepEqual(JSON.parse(JSON.stringify(loaded.state)), JSON.parse(JSON.stringify(session.state)), 'state round-trips exactly');
assert.equal(loaded.state.settings.pace, 'Slow');
assert.equal(loaded.state.research[loaded.playerId].known.length, tech);
if (order.accepted) assert.equal(loaded.pending.length, session.pending.length, 'queued orders come back');
const r = await loaded.endTurn(); assert.equal(r.advanced, true, r.reason);

// 3. older plain-JSON saves still load
const legacy = memStorage(); legacy.setItem(SAVE_PREFIX + 'auto', JSON.stringify({ ...session.envelope(), label: { nation: 'Old', turn: 12 } }));
assert.ok(Session.fromEnvelope(readSlot(legacy, 'auto')).session, 'plain JSON save loads');
// …including the 3.7 World Pace names
const old = JSON.parse(JSON.stringify(session.envelope())); old.committedState.settings.pace = 'Epic';
assert.ok(Session.fromEnvelope(old).session);

// 4. export / import / delete
const file = exportSlot(storage, '1');
const other = memStorage();
const imported = importToSlot(other, '2', file);
assert.equal(imported.state.turn, 12);
assert.throws(() => importToSlot(other, '3', 'not a save'));
deleteSlot(storage, '1'); assert.equal(readSlot(storage, '1'), null);

// 5. a full storage: replacing a slot frees its old copy first; a corrupt slot reads as corrupt, not a crash
const tight = memStorage(raw.length * 1.5);
saveToSlot(tight, 'auto', session);
saveToSlot(tight, 'auto', loaded);
assert.equal(readSlot(tight, 'auto').label.turn, 13);
tight.m.set(SAVE_PREFIX + '2', SAVE_MAGIC + '\u0001\u0002garbage');
assert.equal(readSlot(tight, '2').corrupt, true);

console.log('Save smoke tests: compressed round trip, queued orders, legacy JSON saves, export/import/delete, full storage, corrupt slot OK');
