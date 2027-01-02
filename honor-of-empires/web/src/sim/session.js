import { ensureTalentSupply, withGreatPeopleIndex } from './great_people.js';
import { migrateDemographicTransition } from './effects.js';
import { normalizeWarScores } from './war_score.js';
import { applyNow } from './instant_orders.js';
import { migratePortraits } from '../data/portrait_library.js';
/** Game session facade used by the UI: new game, load/save slots, orders, end turn. */
import { GameCore, createSaveEnvelope, validateSaveEnvelope } from '../core/game_core_shell.js';
import { ZONE_ALIASES } from '../data/active_map.js';
import { TERRITORIES } from '../data/active_map.js';
import { TERRITORY_SPLITS, TERRITORY_RENAMES, COASTS_LOST } from '../data/territory_splits.js';
import { resolveUniqueUnit } from '../data/transformations.js';
import { createSystems, updateTradeRoutes } from './systems.js';
import { isFleet } from './effects.js';
import { compareOrders, affordable } from './orders.js';
import { generateWorld, eligibleStarts, createInitialState } from './world.js';

export const SAVE_PREFIX = 'hoe_core_save_';
export const GAME_BUILD = '1.1';
export const SLOTS = ['auto', '1', '2', '3'];

export function previewWorld(settings) {
  const seed = settings.seed ?? Math.floor(Math.random() * 1e9);
  const world = generateWorld({ seed, aiDensity: settings.aiDensity, difficulty: settings.difficulty, startEra: settings.startEra, startYear: settings.startYear ?? null, selectedNationId: settings.selectedNationId, aiMix: settings.aiMix ?? 'Balanced Mix', nationSize: settings.nationSize, placement: settings.placement, people: settings.people, deferHomeland: settings.deferHomeland === true });
  return { seed, world, eligible: world.eligible ?? eligibleStarts(world.owners, settings.people, settings.selectedNationId) };
}

/** Saves from before the 0.16 sea-zone cleanup name zones that were merged away: point them at the zone they joined. */
export function migrateZones(envelope) {
  if (!envelope || typeof envelope !== 'object') return envelope;
  const raw = JSON.stringify(envelope); if (!Object.keys(ZONE_ALIASES).some(id => raw.includes(`"${id}"`))) return envelope;
  return JSON.parse(raw.replace(/"(Z\d{3})"/g, (m, id) => ZONE_ALIASES[id] ? `"${ZONE_ALIASES[id]}"` : m));
}

/** Older saves hold one land where there are now several (Core Build 0.17, and the seven US states of December 2026). Each
 *  new land starts with the owner, people and faith of the land it was cut from, and the old land's population is shared
 *  out between it and the lands that are new to the save. Cities still under a corrected land's old name take the new one. */
export function migrateTerritories(envelope) {
  const st = envelope?.committedState; if (!st || typeof st !== 'object' || !st.territories) return envelope;
  const pops = new Map(TERRITORIES.map(t => [t.id, t.pop]));
  let touched = false; const out = JSON.parse(JSON.stringify(st));
  for (const [parent, kids] of Object.entries(TERRITORY_SPLITS)) {
    const p = out.territories[parent]; if (!p) continue;
    const missing = kids.filter(k => !out.territories[k]); if (!missing.length) continue;
    const all = [parent, ...missing], sum = all.reduce((a, k) => a + (pops.get(k) || 1), 0);
    const total = p.pop;
    for (const k of missing) {
      out.territories[k] = { ...JSON.parse(JSON.stringify(p)), id: k, pop: Math.max(0.3, total * (pops.get(k) || 1) / sum), roads: 0, governorId: null, priorities: null, devastation: 0 };
      if (p.owner) {
        const tn = TERRITORIES.find(t => t.id === k)?.name ?? k;
        out.cities ??= {}; out.production ??= {};
        out.cities[k] = { id: k, territoryId: k, name: tn, level: 1, buildings: [], walls: 0, damage: 0, ruins: false, garrison: { militia: 1 }, foodStore: 40, siege: null };
        out.production[k] = { queue: [] };
      }
    }
    p.pop = Math.max(0.3, total * (pops.get(parent) || 1) / sum);
    touched = true;
  }
  if (touched) for (const [id, [was, now]] of Object.entries(TERRITORY_RENAMES)) if (out.cities?.[id]?.name === was) out.cities[id].name = now;
  if (touched) for (const a of Object.values(out.armies ?? {})) if (COASTS_LOST[a.territoryId] && isFleet(a)) a.territoryId = COASTS_LOST[a.territoryId];
  return touched ? { ...envelope, committedState: out } : envelope;
}

/** Saves made before Core Build 0.22 may hold player territories on automatic with no leader. Your own land is now automatic
 *  only under a governor, so those return to your hand. */
export function migrateAutomation(envelope) {
  const st = envelope?.committedState; if (!st?.territories) return envelope;
  const pid = st.playerCivilizationId;
  if (!Object.values(st.territories).some(t => t.owner === pid && t.automation && !t.governorId)) return envelope;
  const out = JSON.parse(JSON.stringify(st));
  for (const t of Object.values(out.territories)) if (t.owner === pid && t.automation && !t.governorId) t.automation = false;
  return { ...envelope, committedState: out };
}

import { computeIntelligence } from './intelligence.js';
import { eraCalendarStep } from './calendar.js';
import { paceMult } from './util.js';
import { withTierNodes, TECH_TIERS_VERSION } from '../data/tech_tiers.js';
import { TECH_BY_ID as TIER_TECH_BY_ID } from '../data/rules.js';
import { compressSave, decodeStoredSave } from './save_codec.js';

/** Saves made before Core Build 0.35 may lack later-era nation identity fields on civilizations. Backfill safe defaults. */
export function migrateNationIdentity(envelope) {
  const st = envelope?.committedState; if (!st?.civilizations) return envelope;
  let touched = false;
  for (const c of Object.values(st.civilizations)) {
    if (!c || typeof c !== 'object') continue;
    if (!('rosterId' in c) || !('nationId' in c) || !('flagDescription' in c) || !('uniqueUnit' in c) || (c.uniqueUnit && !c.uniqueUnit.replaces) || (!c.nodeId && st.nationTransformations?.[c.id]?.current && st.nationTransformations[c.id].current!=='ai_empire' && st.nationTransformations[c.id].history?.some(h=>h.from && h.from!==c.displayName))) { touched = true; break; }
  }
  if (!touched) return envelope;
  const out = JSON.parse(JSON.stringify(st));
  for (const c of Object.values(out.civilizations)) {
    if (!c || typeof c !== 'object') continue;
    if (!('rosterId' in c)) c.rosterId = null;
    if (!('nationId' in c)) c.nationId = null;
    if (!('flagDescription' in c)) c.flagDescription = '';
    const rec=out.nationTransformations?.[c.id];
    if(!c.nodeId&&rec?.current&&rec.current!=='ai_empire'&&rec.history?.some(h=>h.from&&h.from!==c.displayName))c.nodeId=rec.current;
    if (!('uniqueUnit' in c)) c.uniqueUnit = null;
    else if (c.uniqueUnit && !c.uniqueUnit.replaces) c.uniqueUnit = resolveUniqueUnit(c.uniqueUnit);
  }
  return { ...envelope, committedState: out };
}

/** Saves made before tech tiers (Dec 2026): a known tech that is now split also counts its new tiers as known,
 *  so an old save keeps every bonus it had. New games are stamped with techTiers and are left alone. */
export function migrateTechTiers(envelope) {
  const st = envelope?.committedState; if (!st?.research || st.techTiers) return envelope;
  const out = JSON.parse(JSON.stringify(st));
  for (const R of Object.values(out.research)) if (R && Array.isArray(R.known)) R.known = withTierNodes(R.known, TIER_TECH_BY_ID);
  out.techTiers = TECH_TIERS_VERSION;
  return { ...envelope, committedState: out };
}

export class Session {
  constructor(core, intelligence = null, { legacy = false, atlas = false, playtimeMs = 0 } = {}) {
    this.core = core; this.seq = 1; this.listeners = new Set();
    this.playtimeMs = Math.max(0, Number(playtimeMs) || 0); this._playStartedAt = Date.now();
    this.intelligence = intelligence && typeof intelligence === 'object' ? intelligence : {};
    this._intelTurn = null; this.updateIntelligence({ legacy, atlas });
  }
  /** The player's fog-of-war picture. Recomputed once per turn (orders do not change the committed world). */
  updateIntelligence({ legacy = false, atlas = false, force = false } = {}) {
    const st = this.state, pid = st.playerCivilizationId;
    if (!force && !legacy && this._intelTurn === st.turn && this.intelligence[pid]) return this.intelligence[pid];
    this.intelligence[pid] = computeIntelligence(st, this.intelligence[pid], pid, { legacy, atlas });
    this._intelTurn = st.turn;
    return this.intelligence[pid];
  }
  static newGame({ settings, people, playerName, homelandId, seed, world }) {
    const state = createInitialState({ seed, settings: { ...settings, gameLength: settings.gameLength === 'short' ? 'short' : 'long', people }, playerName, people, homelandId, world });
    migratePortraits(state);
    updateTradeRoutes(state); // agreements that exist on day one already have their routes
    if (settings.gameLength === 'short') for (const civ of Object.values(state.civilizations)) civ.shortResearchEntry = {era:civ.eraId, known:(state.research[civ.id]?.known||[]).filter(k=>TIER_TECH_BY_ID[k]?.era===civ.eraId && !TIER_TECH_BY_ID[k]?.repeatable).length};
    const player = state.civilizations[state.playerCivilizationId];
    player.fuelContracts = true; // missing fuel is bought from the start (MARKET page); a rich nation should not stand idle for want of a little coal
    if (state.calendarOrigin) state.calendar.step = Math.round(eraCalendarStep(state, player.id, player.eraId, paceMult(state)) * 1000) / 1000; // the HUD shows how far one turn moves the date
    return new Session(new GameCore({ initialState: state, systems: createSystems(), compareOrders }), null, { atlas: !!player.historicalRealmId });
  }
  static fromEnvelope(envelope) {
    envelope = migrateTechTiers(migrateNationIdentity(migrateAutomation(migrateTerritories(migrateZones(envelope)))));
    const r = validateSaveEnvelope(envelope);
    if (!r.valid) return { session: null, error: r.reason, kind: r.kind };
    // U02 will use the persisted game length; legacy campaigns keep the original pace.
    const gameLength = r.state.settings?.gameLength === 'short' ? 'short' : 'long';
    r.state.settings = { ...r.state.settings, gameLength };
    r.state.meta.settings = { ...r.state.meta.settings, gameLength };
    // Saves from before fog of war (0.29 and earlier) carry no intelligence: their world counts as already explored.
    const intel = envelope.intelligence && typeof envelope.intelligence === 'object' ? envelope.intelligence : null;
    migratePortraits(r.state);
    // Existing talent pools are topped up without changing any saved candidate IDs.
    // Very old pre-pool saves still seed their court through the existing turn migration.
    if(r.state.talent)withGreatPeopleIndex(r.state,()=>{for(const id of Object.keys(r.state.talent))ensureTalentSupply(r.state,id);});
    for(const rel of Object.values(r.state.diplomacy||{}))normalizeWarScores(rel);
    for(const id of Object.keys(r.state.civilizations||{}))migrateDemographicTransition(r.state,id);
    const session = new Session(new GameCore({ initialState: r.state, systems: createSystems(), compareOrders }), intel, { legacy: !intel && r.state.turn > 0, playtimeMs: envelope.playtimeMs || 0 });
    session.advisorProgress = envelope.advisorProgress && typeof envelope.advisorProgress === 'object' ? envelope.advisorProgress : { finished: r.state.turn > 0 };
    // Orders queued before saving come back too (each is validated again; any that no longer fit are dropped).
    const queued = Array.isArray(envelope.queuedOrders) ? envelope.queuedOrders : [];
    let restored = 0;
    for (const q of queued) {
      if (!q || q.expectedTurn !== r.state.turn || q.civId !== r.state.playerCivilizationId) continue;
      // Persisted player orders must use the same canonical ID shape Session.order creates.
      // This prevents imported/tampered envelopes from injecting arbitrary identifiers or
      // moving the restored sequence cursor to an unrelated value.
      const idMatch = /^p-(\d+)-(\d+)$/.exec(q.orderId || '');
      if (!idMatch || Number(idMatch[1]) !== r.state.turn || Number(idMatch[2]) < 1) continue;
      const { submittedSequence, ...order } = q;
      const res = session.core.dispatchOrder(order);
      if (res && res.accepted === true) restored++;
      const n = Number(String(order.orderId).split('-').pop()); if (n >= session.seq) session.seq = n + 1;
    }
    return { session, restoredOrders: restored };
  }
  get snapshot() { return this.core.getSnapshot(); }
  get state() { return this._draft || this.core.getSnapshot().state; }
  get pending() { return this.core.getSnapshot().pendingOrders; }
  get playerId() { return this.state.playerCivilizationId; }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  /** A listener that throws (a UI panel failing to draw) must never break the session or the turn that just committed. */
  emit(kind, data) { for (const fn of this.listeners) { try { fn(kind, data); } catch (err) { console.error(`Session listener failed on '${kind}'`, err); } } }
  order(o) {
    const st = this.state;
    if (st.campaignRetired) return { accepted: false, reason: 'Campaign has been retired.' };
    const order = { orderId: `p-${st.turn}-${String(this.seq++).padStart(6, '0')}`, expectedTurn: st.turn, civId: this.playerId, ...o };
    if (this.instant) return this.orderNow(order);
    const r = this.core.dispatchOrder(order);
    if (this._batch) { if (r.accepted) this._batchAccepted = true; } else this.emit('orders', r);
    return r;
  }
  /** Carry an order out at once (sim/instant_orders.js). The game screen turns this on; tools and tests may still queue. */
  orderNow(order) {
    let out;
    if (this._draft) { out = applyNow(this._draft, order, this.pending); if (out.ok) this._batchAccepted = true; return { accepted: out.ok, ...out }; }
    const r = this.core.commitImmediate(draft => (out = applyNow(draft, order, this.pending)));
    if (out?.ok && r?.ok === false) out = r;
    out ||= r; const res = { accepted: !!out?.ok, instant: true, ...out, order };
    if (res.accepted) this.updateIntelligence({ force: !!res.marched });
    this.emit('orders', res); return res;
  }
  /** Give many orders with one refresh at the end (templates, roads to the capital, upgrade-all). */
  batch(fn) {
    if (this.instant && !this._draft) { // one commit for the whole batch
      let out; this._batchAccepted = false;
      this.core.commitImmediate(draft => { this._draft = draft; try { out = fn(); } finally { this._draft = null; } return this._batchAccepted ? { ok: true } : { ok: false, reason: '' }; });
      if (this._batchAccepted) { this.updateIntelligence({ force: true }); this._batchAccepted = false; this.emit('orders', { accepted: true, instant: true }); }
      return out;
    }
    this._batch = (this._batch || 0) + 1;
    try { return fn(); } finally {
      if (--this._batch === 0 && this._batchAccepted) { this._batchAccepted = false; this.emit('orders', { accepted: true, batched: true }); }
    }
  }
  cancel(orderId) { if (this.state.campaignRetired) return { accepted: false, reason: 'Campaign has been retired.' }; const r = this.core.cancelOrder(orderId); this.emit('orders', r); return r; }
  /** An instant action (covert op, market purchase, peace treaty…) applied now. It may not spend what the player's
   *  queued orders have already committed for End Turn — those orders would otherwise fail when the turn resolves. */
  commitImmediate(mutator) {
    if (this.state.campaignRetired) return { ok: false, reason: 'Campaign has been retired.' };
    if (this._draft) { const r = mutator(this._draft); if (!r || r.ok !== false) this._batchAccepted = true; return r ?? { ok: true }; }
    const pid = this.playerId, pending = this.pending;
    const coveredBefore = affordable(this.state, pid, {}, pending) === true;
    const r = this.core.commitImmediate(draft => {
      const res = mutator(draft);
      if (res && res.ok === false) return res;
      if (coveredBefore && pending.length && affordable(draft, pid, {}, pending) !== true) return { ok: false, reason: 'That would spend resources already set aside for your queued orders. Cancel an order first.' };
      return res;
    });
    if (!r || r.ok !== false) { this.updateIntelligence(); this.emit('immediate', r); }
    return r;
  }
  /** Let the other nations think while the player plays (sim/thinking.js), and let the page draw between the stages. */
  thinkAhead({ thinking = null, pause = null } = {}) {
    this.thinking?.stop?.(); this.thinking = thinking;
    this.core.setTurnHelpers({ pause, plan: thinking ? state => thinking.orders(state) : null });
    if (thinking && !this.state.campaignRetired) thinking.begin(this.state);
  }
  async endTurn() {
    if (this.state.campaignRetired) { const r = { advanced: false, reason: 'Campaign has been retired.' }; this.emit('error', r); return r; }
    const r = await this.core.advanceTurn();
    if (r.advanced) { this.thinking?.begin(this.state); this.updateIntelligence(); this.emit('turn', r); }
    else this.emit('error', r);
    return r;
  }
  envelope() { const e = createSaveEnvelope(this.state, { savedAt: new Date().toISOString() }); e.intelligence = this.saveIntelligence(); if(this.advisorProgress)e.advisorProgress=JSON.parse(JSON.stringify(this.advisorProgress)); e.queuedOrders = JSON.parse(JSON.stringify(this.pending)); e.playtimeMs = this.playtimeMs + Math.max(0, Date.now() - this._playStartedAt); return e; }
  /** Saved memory only: current sight is rebuilt on load. */
  saveIntelligence() { const out = {}; for (const [k, v] of Object.entries(this.intelligence || {})) { const { visible, ...rest } = v || {}; out[k] = rest; } return out; }
}

/* ---------- save slots (localStorage; native storage when wrapped for the app stores) ---------- */
export function saveLabel(session) {
  const st = session.state; const p = st.civilizations[st.playerCivilizationId];
  return { nation: p.displayName, turn: st.turn, year: st.calendar, territories: Object.values(st.territories).filter(t => t.owner === p.id).length, build: GAME_BUILD };
}
/** Serialise a campaign to the stored (compressed) text. */
/** What a save holds, not yet packed. */
export function envelopeOf(session) { const env = session.envelope(); env.label = saveLabel(session); env.build = GAME_BUILD; return env; }
export function encodeSession(session) {
  const env = envelopeOf(session);
  return { env, text: compressSave(JSON.stringify(env)) };
}
/** Save a campaign without ever deleting the previous valid copy to make room. */
export function saveToSlot(storage, slot, session) {
  const { env, text } = encodeSession(session);
  const key = SAVE_PREFIX + slot;
  let previous = null;
  try {
    previous = storage.getItem(key);
    storage.setItem(key, text);
    if (storage.getItem(key) !== text) throw new Error('Save verification failed');
  } catch (err) {
    // Web Storage writes are atomic: quota errors leave the old value intact. If a
    // backend did write a different value but failed verification, make a best-effort
    // rollback. Never remove the old save as a quota-recovery strategy.
    try {
      if (storage.getItem(key) !== previous) {
        if (previous == null) storage.removeItem(key);
        else storage.setItem(key, previous);
      }
    } catch { /* keep the original write/verification error */ }
    throw err;
  }
  return env;
}
export function readSlot(storage, slot) {
  const raw = storage?.getItem(SAVE_PREFIX + slot);
  if (raw == null) return null;
  try { return decodeStoredSave(raw); } catch { return { corrupt: true }; }
}
export function deleteSlot(storage, slot) { storage?.removeItem(SAVE_PREFIX + slot); }
/** A save file for the player to keep outside the browser (Export / Import on the Load screen). */
export function exportSlot(storage, slot) { return storage?.getItem(SAVE_PREFIX + slot) ?? null; }
export function importToSlot(storage, slot, text) {
  const env = decodeStoredSave(String(text).trim());
  const r = Session.fromEnvelope(env);
  if (!r.session) throw new Error(r.error || 'This file is not a readable campaign save.');
  saveToSlot(storage, slot, r.session);
  return r.session;
}
