/**
 * Durable IndexedDB save repository.
 * Existing compressed Session payloads remain byte-for-byte compatible; metadata and
 * rotation policy live in the repository wrapper, not CampaignState or the save envelope.
 */
import { Session, encodeSession, envelopeOf, SAVE_PREFIX } from './session.js';
import { decodeStoredSave } from './save_codec.js';

const DB_NAME = 'hoe-save-store';
const DB_VERSION = 1;
const AUTOSAVE_IDS = ['autosave:1', 'autosave:2', 'autosave:3'];
const MANUAL_IDS = Array.from({ length: 10 }, (_, i) => 'manual:' + (i + 1));
const MILESTONE_CAMPAIGNS = 3; // era records are kept for this many campaigns
const LEGACY_MANUAL = ['1', '2', '3'];

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
  });
}
function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
async function checksum(text) {
  if (globalThis.crypto?.subtle && typeof TextEncoder !== 'undefined') {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return 'sha256:' + bytesToHex(digest);
  }
  // Integrity fallback for older embedded WebViews; payload equality is also checked.
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'fnv1a:' + (h >>> 0).toString(16).padStart(8, '0');
}
function metadataFor(env) {
  const l = env?.label || {};
  return {
    nation: l.nation || env?.committedState?.civilizations?.[env?.committedState?.playerCivilizationId]?.displayName || 'Unknown nation',
    campaignId: env?.campaignId || env?.committedState?.campaignId || null,
    era: env?.committedState?.calendar?.eraId || env?.committedState?.civilizations?.[env?.committedState?.playerCivilizationId]?.eraId || null,
    turn: Number.isFinite(l.turn) ? l.turn : Number(env?.committedState?.turn || 0),
    calendar: l.year ?? env?.committedState?.calendar ?? null,
    playtimeMs: Number.isFinite(env?.playtimeMs) ? env.playtimeMs : null,
    territories: Number.isFinite(l.territories) ? l.territories : null,
    build: env?.build || l.build || null,
    schemaVersion: env?.schemaVersion ?? null,
    savedAt: env?.savedAt || null,
  };
}
function validatePayload(payloadText) {
  const env = decodeStoredSave(payloadText);
  const loaded = Session.fromEnvelope(env);
  if (!loaded.session) throw new Error(loaded.error || 'Save validation failed');
  return env;
}
function snapshotText(env) {
  return JSON.stringify({
    committedState: env?.committedState ?? null,
    intelligence: env?.intelligence ?? null,
    queuedOrders: env?.queuedOrders ?? [],
  });
}
function makeRecord(id, kind, payloadText, env, digest, revision = 1) {
  const now = new Date().toISOString();
  return {
    id, kind, campaignId: metadataFor(env).campaignId, payloadText,
    checksum: digest, metadata: metadataFor(env), createdAt: now, savedAt: now,
    revision, recordFormatVersion: 1,
  };
}
function openDatabase(factory) {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('staging')) db.createObjectStore('staging', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open save database'));
    request.onblocked = () => reject(new Error('Save database upgrade is blocked by another open game window'));
  });
}

export async function openSaveRepository({
  indexedDB: factory = globalThis.indexedDB,
  legacyStorage = globalThis.localStorage,
} = {}) {
  let db;
  try {
    if (!factory?.open) throw new Error('Durable save storage is unavailable in this WebView');
    db = await openDatabase(factory);
  } catch (error) {
    if (!legacyStorage) throw error;
    return new LocalStorageSaveRepository(legacyStorage, error);
  }
  const repo = new SaveRepository(db);
  // Non-critical maintenance runs after opening so the game UI is not held behind
  // storage-estimate/persistence prompts or cleanup transactions during first paint.
  repo.removeAbandonedStaging().catch(error => console.warn('Save staging cleanup failed', error));
  repo.initializeStorageHints().catch(error => console.warn('Save storage diagnostics failed', error));
  if (legacyStorage) {
    try { await repo.importLegacy(legacyStorage); }
    catch (error) {
      // Keep using the already-open durable database. A failed legacy migration must
      // never switch the user to a different storage backend and hide existing IDB saves.
      repo.migrationError = error?.message || 'Legacy save migration failed';
      console.warn('Legacy save migration will retry next launch', error);
    }
  }
  return repo;
}

class LocalStorageSaveRepository {
  constructor(storage, cause) {
    this.storage = storage; this.durable = false; this.persistenceRetained = false; this.storageVerified = false; this.fallbackReason = cause?.message || 'IndexedDB unavailable';
    for (const [legacy, id] of [['auto','autosave:1'],['1','manual:1'],['2','manual:2'],['3','manual:3']]) {
      const old = storage.getItem(SAVE_PREFIX + legacy), key = this.key(id);
      if (old != null && storage.getItem(key) == null && !storage.getItem(key + ':legacyDeleted')) storage.setItem(key, old);
    }
  }
  key(id) { return SAVE_PREFIX + 'repo_' + id.replace(/[^a-z0-9:_-]/gi, '_'); }
  async getRecord(id) {
    const payloadText = this.storage.getItem(this.key(id));
    if (payloadText == null) return null;
    let env;
    try { env = validatePayload(payloadText); } catch { return { id, kind: id.startsWith('manual:') ? 'manual' : id === 'recovery:active' ? 'recovery' : 'autosave', corrupt: true, payloadText, savedAt: '' }; }
    const record = makeRecord(id, id.startsWith('manual:') ? 'manual' : id === 'recovery:active' ? 'recovery' : 'autosave', payloadText, env, await checksum(payloadText));
    record.savedAt = this.storage.getItem(this.key(id) + ':savedAt') || env.savedAt || '';
    record.metadata.displayName = this.storage.getItem(this.key(id) + ':displayName') || null;
    return record;
  }
  async getEnvelope(id) {
    const record = await this.getRecord(id);
    if (!record) return null;
    if (record.corrupt) return { corrupt: true, reason: 'Save validation failed' };
    return validatePayload(record.payloadText);
  }
  async list() {
    const ids = [...AUTOSAVE_IDS, ...MANUAL_IDS];
    return (await Promise.all(ids.map(id => this.getRecord(id)))).filter(Boolean);
  }
  async saveManual(slot, session, { overwrite = false } = {}) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const id = 'manual:' + index, key = this.key(id), old = this.storage.getItem(key);
    if (old != null && !overwrite) throw new Error('That save slot is already occupied');
    const { env, text } = encodeSession(session);
    const previous = old, timeKey = key + ':savedAt', previousTime = this.storage.getItem(timeKey), savedAt = new Date().toISOString();
    const sameCampaign = old != null && (await this.getRecord(id))?.campaignId === env.committedState.campaignId;
    try {
      this.storage.setItem(timeKey, savedAt);
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Save verification failed');
      validatePayload(this.storage.getItem(key));
      if (!sameCampaign) this.storage.removeItem(key + ':displayName'); // the slot's name belonged to another campaign
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      throw error;
    }
    return this.getRecord(id);
  }
  async renameManual(slot, displayName) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const name = String(displayName || '').trim().slice(0, 32);
    if (!name) throw new Error('Save name cannot be empty');
    const id = 'manual:' + index, record = await this.getRecord(id);
    if (!record || record.corrupt) throw new Error('A readable manual save is required to rename this slot');
    this.storage.setItem(this.key(id) + ':displayName', name);
    return this.getRecord(id);
  }
  async saveAutosave(session, { protect = [] } = {}) {
    const { text } = encodeSession(session);
    const cursorKey = this.key('autosave-cursor');
    const index = nextAutosaveIndex(this.storage.getItem(cursorKey), protect);
    const id = AUTOSAVE_IDS[index], key = this.key(id), previous = this.storage.getItem(key);
    const timeKey = key + ':savedAt', previousTime = this.storage.getItem(timeKey), previousCursor = this.storage.getItem(cursorKey);
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(cursorKey, String((index + 1) % AUTOSAVE_IDS.length));
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Autosave verification failed');
      validatePayload(text);
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      try { if (previousCursor == null) this.storage.removeItem(cursorKey); else this.storage.setItem(cursorKey, previousCursor); } catch {}
      throw error;
    }
    return this.getRecord(id);
  }
  async saveMilestone(session, eraId) {
    const { env, text } = encodeSession(session);
    const id = 'milestone:' + encodeURIComponent(env.committedState.campaignId) + ':' + encodeURIComponent(eraId);
    if (this.storage.getItem(this.key(id)) != null) return this.getRecord(id);
    const key = this.key(id), timeKey = this.key(id) + ':savedAt';
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Milestone verification failed');
      validatePayload(text);
    } catch (error) {
      try { this.storage.removeItem(key); this.storage.removeItem(timeKey); } catch {}
      throw error;
    }
    this.pruneMilestones(env.committedState.campaignId, id);
    return this.getRecord(id);
  }
  pruneMilestones(campaignId, id) {
    try {
      const index = this.key('milestone-index'), list = [...JSON.parse(this.storage.getItem(index) || '[]').filter(x => x.id !== id), { campaignId, id }];
      const keep = [...new Set(list.map(x => x.campaignId).reverse())].slice(0, MILESTONE_CAMPAIGNS);
      for (const x of list) if (!keep.includes(x.campaignId)) { this.storage.removeItem(this.key(x.id)); this.storage.removeItem(this.key(x.id) + ':savedAt'); }
      this.storage.setItem(index, JSON.stringify(list.filter(x => keep.includes(x.campaignId))));
    } catch (error) { console.warn('Era record cleanup failed', error); }
  }
  async saveRecovery(session) {
    const { text } = encodeSession(session);
    const key = this.key('recovery:active'), timeKey = this.key('recovery:active') + ':savedAt';
    const previous = this.storage.getItem(key), previousTime = this.storage.getItem(timeKey);
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Recovery save verification failed');
      validatePayload(text);
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      throw error;
    }
  }
  async deleteRecord(id) {
    if (!AUTOSAVE_IDS.includes(id) && !MANUAL_IDS.includes(id)) throw new Error('Only ordinary save slots can be deleted');
    const legacy = id === 'autosave:1' ? 'auto' : LEGACY_MANUAL.find(slot => id === 'manual:' + slot);
    if (legacy && this.storage.getItem(SAVE_PREFIX + legacy) != null) {
      this.storage.setItem(this.key(id) + ':legacyDeleted', '1');
    }
    this.storage.removeItem(this.key(id));
    this.storage.removeItem(this.key(id) + ':savedAt');
    this.storage.removeItem(this.key(id) + ':displayName');
  }
  async exportRecord(id) {
    const record = await this.getRecord(id);
    if (!record || record.corrupt) return null;
    validatePayload(record.payloadText);
    return record.payloadText;
  }
  async importManual(slot, payloadText, { overwrite = false } = {}) {
    const env = validatePayload(String(payloadText).trim());
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const id = 'manual:' + index;
    if (this.storage.getItem(this.key(id)) != null && !overwrite) throw new Error('That save slot is already occupied');
    const key = this.key(id), timeKey = this.key(id) + ':savedAt', previous = this.storage.getItem(key), previousTime = this.storage.getItem(timeKey);
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(key, String(payloadText).trim());
      if (this.storage.getItem(key) !== String(payloadText).trim()) throw new Error('Imported save verification failed');
      validatePayload(this.storage.getItem(key));
      if (this.storage.getItem(key + ':displayName')) {
        let previousCampaign;
        try { previousCampaign = metadataFor(decodeStoredSave(previous)).campaignId; } catch {}
        if (!previousCampaign || previousCampaign !== metadataFor(env).campaignId) this.storage.removeItem(key + ':displayName');
      }
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      throw error;
    }
    return this.getRecord(id);
  }
  async latestAutosave() {
    const records = (await Promise.all(AUTOSAVE_IDS.map(id => this.getRecord(id)))).filter(Boolean);
    records.sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)));
    for (const record of records) {
      const env = await this.getEnvelope(record.id);
      if (env && !env.corrupt) return record;
    }
    return null;
  }
  async getAutosaves() { return Promise.all(AUTOSAVE_IDS.map(id => this.getRecord(id))); }
  async recoveryIfNewer() {
    const recovery = await this.getRecord('recovery:active');
    if (!recovery) return null;
    const env = await this.getEnvelope('recovery:active');
    if (!env || env.corrupt) return null;
    const latest = await this.latestAutosave();
    if (!latest) return recovery;
    if (String(recovery.savedAt) <= String(latest.savedAt)) return null;
    const latestEnv = await this.getEnvelope(latest.id);
    if (latestEnv && await checksum(snapshotText(env)) === await checksum(snapshotText(latestEnv))) return null;
    return recovery;
  }
  async getManualSlots() { return Promise.all(MANUAL_IDS.map(id => this.getRecord(id))); }
}

export class SaveRepository {
  constructor(db) { this.db = db; this.durable = true; this.persistenceRetained = false; this.storageVerified = false; }
  close() { this.db.close(); }
  async verifyStorage() {
    const tx = this.db.transaction('meta', 'readwrite');
    const store = tx.objectStore('meta');
    const key = '__saveRepositoryProbe';
    const previous = await requestResult(store.get(key));
    const retained = previous?.value === 'indexeddb-write-read-ok';
    store.put({ key, value: 'indexeddb-write-read-ok', firstVerifiedAt: previous?.firstVerifiedAt || new Date().toISOString(), lastVerifiedAt: new Date().toISOString() });
    await transactionDone(tx);
    return retained;
  }
  async initializeStorageHints() {
    const storage = globalThis.navigator?.storage;
    let persisted = false, estimate = null;
    try { if (storage?.persist) persisted = await storage.persist(); } catch {}
    try { if (storage?.estimate) estimate = await storage.estimate(); } catch {}
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({
      key: 'storageDiagnostics', persisted,
      usage: Number.isFinite(estimate?.usage) ? estimate.usage : null,
      quota: Number.isFinite(estimate?.quota) ? estimate.quota : null,
      checkedAt: new Date().toISOString(),
    });
    await transactionDone(tx);
  }
  async removeAbandonedStaging() {
    const tx = this.db.transaction('staging', 'readwrite');
    const store = tx.objectStore('staging');
    const staged = await requestResult(store.getAll());
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const record of staged) {
      const created = Date.parse(record.savedAt || '');
      if (!Number.isFinite(created) || created < cutoff) store.delete(record.id);
    }
    await transactionDone(tx);
  }
  async getRecord(id) {
    const tx = this.db.transaction('saves', 'readonly');
    const record = await requestResult(tx.objectStore('saves').get(id));
    await transactionDone(tx);
    return record || null;
  }
  async getEnvelope(id) {
    const record = await this.getRecord(id);
    if (!record) return null;
    try {
      if (await checksum(record.payloadText) !== record.checksum) return { corrupt: true, reason: 'Save integrity check failed' };
      return validatePayload(record.payloadText);
    } catch (error) { return { corrupt: true, reason: error.message }; }
  }
  async list() {
    const tx = this.db.transaction('saves', 'readonly');
    const records = await requestResult(tx.objectStore('saves').getAll());
    await transactionDone(tx);
    return records;
  }
  async stage(id, kind, payloadText, env, { readBack = false } = {}) {
    const digest = await checksum(payloadText);
    const stageId = 'stage:' + Date.now().toString(36) + ':' + Math.random().toString(36).slice(2);
    const candidate = { ...makeRecord(id, kind, payloadText, env, digest), stageId, targetId: id };
    const staged = { ...candidate, id: stageId };
    const tx = this.db.transaction('staging', 'readwrite');
    tx.objectStore('staging').put(staged);
    await transactionDone(tx);
    const verifyTx = this.db.transaction('staging', 'readonly');
    const verified = await requestResult(verifyTx.objectStore('staging').get(stageId));
    await transactionDone(verifyTx);
    if (!verified || verified.payloadText !== payloadText || verified.checksum !== await checksum(verified.payloadText)) {
      throw new Error('Staged save verification failed');
    }
    if (!readBack) validatePayload(verified.payloadText); // otherwise the worker has read it back already, and the checksum matches
    return { ...verified, id, targetId: id, stageId };
  }
  async commitCandidate(candidate, { overwrite = false, preserveCreatedAt = true, preserveExisting = false } = {}) {
    const tx = this.db.transaction(['saves', 'staging'], 'readwrite');
    const saves = tx.objectStore('saves');
    const old = await requestResult(saves.get(candidate.targetId || candidate.id));
    if (old && !overwrite) {
      if (preserveExisting) {
        tx.objectStore('staging').delete(candidate.stageId);
        await transactionDone(tx);
        return old;
      }
      const aborted = transactionDone(tx);
      tx.abort();
      try { await aborted; } catch {}
      try {
        const cleanup = this.db.transaction('staging', 'readwrite');
        cleanup.objectStore('staging').delete(candidate.stageId);
        await transactionDone(cleanup);
      } catch {}
      throw new Error('That save slot is already occupied');
    }
    const { stageId, targetId, ...record } = candidate;
    record.id = targetId || candidate.id;
    record.revision = (old?.revision || 0) + 1;
    if (old && preserveCreatedAt) record.createdAt = old.createdAt;
    // saving the same campaign again into a slot the player named keeps that name
    if (old?.metadata?.displayName && old.campaignId === record.campaignId) record.metadata = { ...record.metadata, displayName: old.metadata.displayName };
    saves.put(record);
    tx.objectStore('staging').delete(candidate.stageId);
    await transactionDone(tx);
    return record;
  }
  async saveManual(slot, session, { overwrite = false } = {}) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const id = 'manual:' + index;
    const { env, text } = encodeSession(session);
    const candidate = await this.stage(id, 'manual', text, env);
    return this.commitCandidate(candidate, { overwrite });
  }
  async renameManual(slot, displayName) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const name = String(displayName || '').trim().slice(0, 32);
    if (!name) throw new Error('Save name cannot be empty');
    const id = 'manual:' + index;
    const current = await this.getRecord(id);
    if (!current) throw new Error('Manual save not found');
    if (await checksum(current.payloadText) !== current.checksum) throw new Error('Save integrity check failed');
    const tx = this.db.transaction('saves', 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore('saves');
    // The checksum was verified outside this transaction. Do not write an obsolete snapshot.
    const latest = await requestResult(store.get(id));
    if (!latest || latest.revision !== current.revision || latest.payloadText !== current.payloadText) {
      await done;
      throw new Error('Save slot changed while renaming. Reopen it and try again.');
    }
    const record = { ...latest, metadata: { ...latest.metadata, displayName: name }, revision: (latest.revision || 0) + 1 };
    store.put(record);
    await done;
    return record;
  }
  async saveAutosave(session, { protect = [] } = {}) {
    // The worker packs the save and reads it back while the player goes on (sim/thinking.js); without one the page does it.
    const quiet = session.thinking && !session.thinking.dead ? envelopeOf(session) : null, packed = quiet ? await session.thinking.pack(quiet) : null;
    const { env, text } = packed ? { env: quiet, text: packed } : encodeSession(session);
    const candidate = await this.stage('autosave:pending', 'autosave-candidate', text, env, { readBack: !!packed });
    const digest = candidate.checksum;
    const tx = this.db.transaction(['saves', 'meta', 'staging'], 'readwrite');
    const meta = tx.objectStore('meta');
    const saves = tx.objectStore('saves');
    const pointer = await requestResult(meta.get('autosaveCursor'));
    const nextIndex = nextAutosaveIndex(pointer?.value, protect);
    const id = AUTOSAVE_IDS[nextIndex];
    const old = await requestResult(saves.get(id));
    const { stageId, targetId, ...candidateRecord } = candidate;
    const record = { ...candidateRecord, id, kind: 'autosave', checksum: digest,
      revision: (old?.revision || 0) + 1, createdAt: old?.createdAt || candidate.createdAt };
    saves.put(record);
    meta.put({ key: 'autosaveCursor', value: (nextIndex + 1) % AUTOSAVE_IDS.length });
    tx.objectStore('staging').delete(stageId);
    await transactionDone(tx);
    return record;
  }
  async saveMilestone(session, eraId) {
    if (!eraId) throw new Error('Era milestone requires an era ID');
    const { env, text } = encodeSession(session);
    const id = 'milestone:' + encodeURIComponent(env.committedState.campaignId) + ':' + encodeURIComponent(eraId);
    if (await this.getRecord(id)) return this.getRecord(id);
    const candidate = await this.stage(id, 'milestone', text, env);
    const record = await this.commitCandidate(candidate, { overwrite: false, preserveExisting: true });
    await this.pruneMilestones(env.committedState.campaignId).catch(error => console.warn('Era record cleanup failed', error));
    return record;
  }
  /** Era records are kept for the last few campaigns only; without this they fill the phone's storage for ever. */
  async pruneMilestones(campaignId) {
    const tx = this.db.transaction(['saves', 'meta'], 'readwrite');
    const saves = tx.objectStore('saves'), meta = tx.objectStore('meta');
    const known = (await requestResult(meta.get('milestoneCampaigns')))?.value || [];
    const keep = [...known.filter(id => id !== campaignId), campaignId].slice(-MILESTONE_CAMPAIGNS);
    const keys = saves.getAllKeys ? await requestResult(saves.getAllKeys()) : (await requestResult(saves.getAll())).map(r => r.id);
    for (const key of keys) if (String(key).startsWith('milestone:') && !keep.includes(decodeURIComponent(String(key).split(':')[1]))) saves.delete(key);
    meta.put({ key: 'milestoneCampaigns', value: keep });
    await transactionDone(tx);
  }
  async saveRecovery(session) {
    const { env, text } = encodeSession(session);
    const candidate = await this.stage('candidate:recovery', 'recovery-candidate', text, env);
    const tx = this.db.transaction(['saves', 'staging'], 'readwrite');
    const saves = tx.objectStore('saves');
    const old = await requestResult(saves.get('recovery:active'));
    const { stageId, targetId, ...record } = candidate;
    saves.put({ ...record, id: 'recovery:active', kind: 'recovery',
      revision: (old?.revision || 0) + 1, createdAt: old?.createdAt || candidate.createdAt });
    tx.objectStore('staging').delete(stageId);
    await transactionDone(tx);
  }
  async deleteRecord(id) {
    if (!AUTOSAVE_IDS.includes(id) && !MANUAL_IDS.includes(id)) throw new Error('Only ordinary save slots can be deleted');
    const tx = this.db.transaction('saves', 'readwrite');
    tx.objectStore('saves').delete(id);
    await transactionDone(tx);
  }
  async deleteManual(slot) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const tx = this.db.transaction('saves', 'readwrite');
    tx.objectStore('saves').delete('manual:' + index);
    await transactionDone(tx);
  }
  async exportRecord(id) {
    const record = await this.getRecord(id);
    if (!record) return null;
    if (await checksum(record.payloadText) !== record.checksum) throw new Error('Save integrity check failed');
    validatePayload(record.payloadText);
    return record.payloadText;
  }
  async importManual(slot, payloadText, { overwrite = false } = {}) {
    const env = validatePayload(String(payloadText).trim());
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const candidate = await this.stage('manual:' + index, 'manual', String(payloadText).trim(), env);
    return this.commitCandidate(candidate, { overwrite });
  }
  async importLegacy(storage) {
    const markerTx = this.db.transaction('meta', 'readonly');
    const marker = await requestResult(markerTx.objectStore('meta').get('legacyLocalStorageImported'));
    await transactionDone(markerTx);
    if (marker?.value === true) return { imported: 0, invalid: [] };
    let imported = 0;
    const invalid = [];
    for (const slot of ['auto', ...LEGACY_MANUAL]) {
      const key = SAVE_PREFIX + slot;
      let raw;
      try { raw = storage.getItem(key); } catch (error) { invalid.push({ slot, error: error.message }); continue; }
      if (raw == null) continue;
      try {
        const env = validatePayload(raw);
        const id = slot === 'auto' ? 'autosave:1' : 'manual:' + (LEGACY_MANUAL.indexOf(String(slot)) + 1);
        if (storage.getItem(SAVE_PREFIX + 'repo_' + id + ':legacyDeleted')) continue;
        const existing = await this.getRecord(id);
        if (!existing) {
          const candidate = await this.stage(id, slot === 'auto' ? 'autosave' : 'manual', raw, env);
          candidate.savedAt = env.savedAt || ''; // preserve the capture date, not the migration date
          await this.commitCandidate(candidate, { overwrite: false });
          imported++;
        }
      } catch (error) { invalid.push({ slot, error: error.message }); }
    }
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key: 'legacyLocalStorageImported', value: invalid.length === 0, importedAt: new Date().toISOString(), imported, invalid });
    await transactionDone(tx);
    // Legacy values are deliberately retained as a recoverable fallback after migration.
    return { imported, invalid };
  }
  async getAutosaves() { return Promise.all(AUTOSAVE_IDS.map(id => this.getRecord(id))); }
  async latestAutosave() {
    const records = (await this.getAutosaves()).filter(Boolean);
    records.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
    for (const record of records) {
      const env = await this.getEnvelope(record.id);
      if (env && !env.corrupt) return record;
    }
    return null;
  }
  async recoveryIfNewer() {
    const recovery = await this.getRecord('recovery:active');
    if (!recovery) return null;
    const env = await this.getEnvelope('recovery:active');
    if (!env || env.corrupt) return null;
    const latest = await this.latestAutosave();
    if (!latest) return recovery;
    if (String(recovery.savedAt) <= String(latest.savedAt)) return null;
    const latestEnv = await this.getEnvelope(latest.id);
    if (latestEnv && await checksum(snapshotText(env)) === await checksum(snapshotText(latestEnv))) return null;
    return recovery;
  }
  async getManualSlots() { return Promise.all(MANUAL_IDS.map(id => this.getRecord(id))); }
}

/** Continue considers ordinary slots and recovery, never protected era milestones.
 * Capture time, not asynchronous write completion or import time, determines recency.
 * A deliberate rewind becomes current only after its loaded session is checkpointed.
 */
export async function latestContinue(repository) {
  const records = await repository.list();
  const recovery = await repository.getRecord('recovery:active');
  const candidates = [...records.filter(r => AUTOSAVE_IDS.includes(r.id) || MANUAL_IDS.includes(r.id)), ...(recovery ? [recovery] : [])].filter(r => !r.corrupt);
  const timestamp = r => Date.parse(r.metadata?.savedAt || r.savedAt || '') || 0;
  candidates.sort((a,b) => timestamp(b) - timestamp(a) || String(a.campaignId).localeCompare(String(b.campaignId)) || (b.metadata?.turn || 0) - (a.metadata?.turn || 0) || a.id.localeCompare(b.id));
  for (const record of candidates) {
    const env = await repository.getEnvelope(record.id);
    if (env && !env.corrupt && env.campaignId === record.campaignId) return record;
  }
  return null;
}
function nextAutosaveIndex(cursor, protect) {
  const start = ((Number(cursor) || 0) % AUTOSAVE_IDS.length + AUTOSAVE_IDS.length) % AUTOSAVE_IDS.length;
  for (let offset = 0; offset < AUTOSAVE_IDS.length; offset++) {
    const index = (start + offset) % AUTOSAVE_IDS.length;
    if (!protect.includes(AUTOSAVE_IDS[index])) return index;
  }
  throw new Error('No autosave slot is available without overwriting the selected save');
}

export const SAVE_RECORD_IDS = Object.freeze({ autosaves: AUTOSAVE_IDS, manuals: MANUAL_IDS });
