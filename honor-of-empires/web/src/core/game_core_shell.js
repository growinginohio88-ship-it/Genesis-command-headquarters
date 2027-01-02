/**
 * Honor of Empires — Campaign Core
 * Production campaign-state and turn-transaction boundary used by Session.
 * Owns immutable committed snapshots, validated order queues, single-flight
 * turn resolution, and atomic in-memory commits. Gameplay rules remain in sim systems.
 *
 * IMPORTANT: compareOrders is an injected dependency. The production comparator
 * remains unchanged; its future sequencing policy is pending the CEO decision.
 */

import { preserveCampaignHistory } from '../sim/campaign_history.js';
import { beginTurnLedger,recordTurnStage,finishTurnLedger } from '../sim/economy_ledger.js';

export const CORE_SCHEMA_VERSION = 1;

export function createCampaignState({ campaignId, rngState = "seed-pending", playerCivilizationId = null } = {}) {
  if (!campaignId || typeof campaignId !== "string") throw new TypeError("campaignId is required");
  return {
    meta: { schemaVersion: CORE_SCHEMA_VERSION, lastCommittedTurn: 0, createdAt: null, lastSavedAt: null },
    campaignId,
    turn: 0,
    calendar: { year: 4500, yearEra: "BC", eraId: "ancient_era" },
    rngState,
    playerCivilizationId,
    civilizations: {}, territories: {}, cities: {}, armies: {}, resources: {},
    research: {}, production: {}, diplomacy: {}, lawsAndDecisions: {},
    nationTransformations: {}, greatPeople: {},
    victoryStatus: { outcome: "undetermined" },
    lastTurnReport: null
  };
}

const clone = value => structuredClone(value);
const monotonicNow=()=>globalThis.performance?.now?.()??Date.now();

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export function validateCampaignState(state) {
  const errors = [];
  if (!state || typeof state !== "object") return ["CampaignState must be an object"];
  if (state.meta?.schemaVersion !== CORE_SCHEMA_VERSION) errors.push("Unsupported CampaignState schemaVersion");
  if (!Number.isInteger(state.turn) || state.turn < 0) errors.push("turn must be a non-negative integer");
  if (state.meta?.lastCommittedTurn !== state.turn) errors.push("meta.lastCommittedTurn must equal turn");
  if (!state.campaignId || typeof state.campaignId !== "string") errors.push("campaignId is required");
  if (!state.calendar || typeof state.calendar.year !== "number" || !["BC", "AD"].includes(state.calendar.yearEra) || !state.calendar.eraId) errors.push("calendar is invalid");
  if (!state.victoryStatus || typeof state.victoryStatus !== "object" || Array.isArray(state.victoryStatus) || typeof state.victoryStatus.outcome !== "string") errors.push("victoryStatus is invalid");
  if (state.rngState === undefined || state.rngState === null) errors.push("rngState is required");
  if (!Object.prototype.hasOwnProperty.call(state, "lastTurnReport")) errors.push("lastTurnReport is required");
  for (const key of ["civilizations", "territories", "cities", "armies", "resources", "research", "production", "diplomacy", "lawsAndDecisions", "nationTransformations", "greatPeople"]) {
    if (!state[key] || typeof state[key] !== "object" || Array.isArray(state[key])) errors.push(`${key} must be an entity map`);
  }
  return errors;
}

export class GameCore {
  #plan = null;
  #pause = null;
  #committed;
  #pendingOrders = [];
  #nextSequence = 1;
  #inFlight = false;
  #diagnostics = [];
  #activeTiming=null;
  #lastTurnTiming=null;
  #diagnostic(entry){this.#diagnostics.push(entry);if(this.#diagnostics.length>400)this.#diagnostics.splice(0,this.#diagnostics.length-400);}
  getTurnPerformance(){return this.#lastTurnTiming?clone(this.#lastTurnTiming):null;}
  #systems;
  #compareOrders;
  #onCommitted;

  constructor({ initialState, systems = {}, compareOrders, onCommitted = () => {} }) {
    if (typeof compareOrders !== "function") {
      throw new TypeError("compareOrders is required; order tie-breaker awaits CEO approval");
    }
    const errors = validateCampaignState(initialState);
    if (errors.length) throw new Error(`Invalid initial CampaignState: ${errors.join("; ")}`);
    // The committed state is never mutated in place (turns and immediate changes work on a clone and swap it in),
    // so it is kept deep-frozen and handed out directly: snapshots cost nothing instead of a full copy per click.
    this.#committed = deepFreeze(clone(initialState));
    this.#systems = systems;
    this.#compareOrders = compareOrders;
    this.#onCommitted = onCommitted;
  }

  #snapshotCache = null;
  /** Read-only snapshot. The state is the frozen committed state itself; only the (small) order queue is copied. */
  getSnapshot() {
    if (!this.#snapshotCache) this.#snapshotCache = Object.freeze({ state: this.#committed, pendingOrders: deepFreeze(clone(this.#pendingOrders)) });
    return this.#snapshotCache;
  }
  #frozenState() { return this.#committed; }

  getDiagnostics() { return deepFreeze(clone(this.#diagnostics)); }

  dispatchOrder(order) {
    const diagnostic = (reason) => {
      this.#diagnostic({ type: "order-rejected", reason, orderId: order?.orderId ?? null, timestamp: new Date().toISOString() });
      return { accepted: false, reason };
    };
    if (this.#inFlight) return diagnostic("Orders cannot be changed while a turn is in progress");
    if (!order || typeof order !== "object") return diagnostic("Order must be an object");
    if (!order.orderId || typeof order.orderId !== "string") return diagnostic("orderId is required");
    if (!Number.isInteger(order.expectedTurn) || order.expectedTurn !== this.#committed.turn) return diagnostic("expectedTurn does not match current turn");
    // dispatchOrder is the player-facing queue boundary; AI orders are planned separately at turn resolution.
    const playerId = this.#committed.playerCivilizationId;
    if (playerId && order.civId !== playerId) return diagnostic("Only the player civilization may submit queued orders");
    if (this.#pendingOrders.some(item => item.orderId === order.orderId)) return diagnostic("Duplicate orderId");
    const validate = this.#systems.validateOrder;
    if (validate) {
      // Validators are pure readers, so they receive frozen views instead of fresh clones.
      const result = validate(deepFreeze(clone(order)), this.#frozenState(), this.getSnapshot().pendingOrders);
      if (result !== true) return diagnostic(typeof result === "string" ? result : "Initial order validation failed");
    }
    this.#pendingOrders.push({ ...clone(order), submittedSequence: this.#nextSequence++ });
    this.#snapshotCache = null;
    return { accepted: true, orderId: order.orderId };
  }

  cancelOrder(orderId) {
    if (this.#inFlight) {
      this.#diagnostic({ type: "order-cancel-rejected", reason: "Orders cannot be changed while a turn is in progress", orderId: orderId ?? null, timestamp: new Date().toISOString() });
      return { cancelled: false, reason: "Orders cannot be changed while a turn is in progress" };
    }
    const index = this.#pendingOrders.findIndex(order => order.orderId === orderId);
    if (index < 0) return { cancelled: false, reason: "Order not found or no longer cancellable" };
    this.#pendingOrders.splice(index, 1);
    this.#snapshotCache = null;
    return { cancelled: true, orderId };
  }


  commitImmediate(mutator) {
    if (this.#inFlight) return { ok: false, reason: "Turn advancement in progress" };
    if (typeof mutator !== "function") return { ok: false, reason: "Immediate action requires a mutator" };
    const draft = clone(this.#committed);
    const result = mutator(draft);
    if (result && result.ok === false) return result;
    preserveCampaignHistory(this.#committed, draft);
    const errors = validateCampaignState(draft);
    if (errors.length) return { ok: false, reason: `CampaignState validation failed: ${errors.join("; ")}` };
    this.#committed = deepFreeze(draft);
    this.#snapshotCache = null;
    return result ?? { ok: true };
  }

  /** Optional helpers of the screen: `plan(state)` returns the computer nations' orders worked out beforehand (or null),
   *  and `pause(stage)` is awaited between the stages so that the page can draw. Neither may change the world. */
  setTurnHelpers({ plan = null, pause = null } = {}) { this.#plan = plan; this.#pause = pause; }

  async advanceTurn() {
    if (this.#inFlight) {
      this.#diagnostic({ type: "single-flight-rejection", reason: "Turn advancement already in progress", timestamp: new Date().toISOString() });
      return { advanced: false, reason: "Turn advancement already in progress" };
    }
    this.#inFlight = true;
    const startingState = { turn: this.#committed.turn }; // only the turn number is needed (a full clone cost ~5% of every turn)
    const start=monotonicNow(),timing={turn:startingState.turn+1,stages:{},committed:false};this.#activeTiming=timing;
    try {
      const working = clone(this.#committed);
      const preResolutionSnapshot = this.#frozenState();
      const queuedPlayerOrders = clone(this.#pendingOrders);
      timing.stages.clone=monotonicNow()-start;
      await this.#run("revalidatePlayerOrders", working, queuedPlayerOrders, preResolutionSnapshot);
      const planStart=monotonicNow();
      const early = this.#plan ? await this.#plan(this.#committed) : null;
      const aiOrders = Array.isArray(early) ? early : this.#systems.planAI
        ? await this.#systems.planAI(preResolutionSnapshot, { expectedTurn: this.#committed.turn })
        : [];
      timing.stages.planOrWait=monotonicNow()-planStart;const validateStart=monotonicNow();
      const validatedAIOrders = [];
      // Production validators explicitly declare nation-local pending-order semantics.
      // Generic GameCore clients keep the full queue contract unless they opt in.
      const localValidation = this.#systems.validationScope === 'civilization';
      const allPending = queuedPlayerOrders.slice();
      const byCivilization = new Map();
      const localOrders = id => { if (!byCivilization.has(id)) byCivilization.set(id, []); return byCivilization.get(id); };
      if (localValidation) for (const order of queuedPlayerOrders) localOrders(order.civId).push(order);
      const seenOrderIds = new Set(queuedPlayerOrders.map(order => order.orderId));
      const playerOrderIds = new Set(queuedPlayerOrders.map(order => order.orderId));
      for (const order of aiOrders ?? []) {
        if (!order || typeof order.orderId !== "string" || !order.orderId) {
          this.#diagnostic({ type: "ai-order-dropped", reason: "AI order requires orderId", timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        if (order.expectedTurn !== this.#committed.turn) {
          this.#diagnostic({ type: "ai-order-dropped", reason: "AI order expectedTurn mismatch", orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        if (seenOrderIds.has(order.orderId)) {
          this.#diagnostic({ type: "ai-order-dropped", reason: `Duplicate orderId: ${order.orderId}`, orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        // Frozen snapshot shared across AI validations (pure readers); avoids one full clone per order.
        const result = this.#systems.validateOrder
          ? this.#systems.validateOrder(order, preResolutionSnapshot, localValidation ? localOrders(order.civId) : [...allPending])
          : true;
        if (result !== true) {
          this.#diagnostic({ type: "ai-order-dropped", reason: typeof result === "string" ? result : "AI order validation failed", orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        seenOrderIds.add(order.orderId);
        const accepted = clone(order);
        validatedAIOrders.push(accepted);
        allPending.push(accepted);
        if (localValidation) localOrders(accepted.civId).push(accepted);
      }
      const combined = [];
      for (const order of allPending) {
        const result = this.#systems.revalidateOrder
          ? await this.#systems.revalidateOrder(order, working, localValidation ? localOrders(order.civId) : [...allPending])
          : true;
        if (result !== true) {
          if (!playerOrderIds.has(order.orderId)) {
            this.#diagnostic({ type: "ai-order-dropped", reason: typeof result === "string" ? result : `Order revalidation failed: ${order.orderId}`, orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
            continue;
          }
          throw new Error(typeof result === "string" ? result : `Order revalidation failed: ${order.orderId}`);
        }
        combined.push(order);
      }
      // This comparator is an explicit dependency; its policy is not frozen here.
      combined.sort(this.#compareOrders);
      timing.orders=combined.length;timing.stages.validateAndSort=monotonicNow()-validateStart;
      const ledger = this.#systems.economyAndUpkeep ? beginTurnLedger(working) : null;
      await this.#run("resolveOrders", working, combined, preResolutionSnapshot);
      recordTurnStage(ledger,working,'orders');
      for(const stage of ['civilizationAndCityUpdates','economyAndUpkeep','productionAndConstruction','researchAndEraChecks','militaryUpdates','diplomacyUpdates','calendarAdvances']){
        await this.#run(stage,working);recordTurnStage(ledger,working,stage);
      }
      if(ledger)working.lastResourceLedger=finishTurnLedger(ledger,working,startingState.turn+1);

      const finalizeStart=monotonicNow();
      working.turn = startingState.turn + 1;
      working.meta.lastCommittedTurn = working.turn;
      preserveCampaignHistory(this.#committed, working);
      const errors = validateCampaignState(working);
      if (errors.length) throw new Error(`CampaignState validation failed: ${errors.join("; ")}`);
      // the report builder is a pure reader of the working state: no copy needed
      working.lastTurnReport = this.#systems.createTurnReport
        ? await this.#systems.createTurnReport(working)
        : { turn: working.turn, status: "placeholder-report" };
      if (!working.lastTurnReport || typeof working.lastTurnReport !== "object" || Array.isArray(working.lastTurnReport)) {
        throw new Error("lastTurnReport must be a non-array object before commit");
      }
      const finalErrors = validateCampaignState(working);
      if (finalErrors.length) throw new Error(`Final CampaignState validation failed: ${finalErrors.join("; ")}`);

      // Atomic in-memory commit: replace the committed reference only here.
      this.#committed = deepFreeze(working);
      timing.committed=true;timing.stages.finalize=monotonicNow()-finalizeStart;
      this.#pendingOrders = [];
      this.#snapshotCache = null;
      const notifyStart=monotonicNow();
      try {
        await this.#onCommitted(this.#committed);
      } catch (error) {
        // Persistence notification is post-commit; it cannot roll back a committed turn.
        this.#diagnostic({ type: "save-notification-failed", reason: String(error?.message ?? error), timestamp: new Date().toISOString(), turn: this.#committed.turn });
      }
      timing.stages.commitNotification=monotonicNow()-notifyStart;
      return { advanced: true, turn: this.#committed.turn, report: this.#committed.lastTurnReport };
    } catch (error) {
      this.#diagnostic({ type: "turn-aborted", reason: String(error?.message ?? error), timestamp: new Date().toISOString(), turn: startingState.turn });
      return { advanced: false, reason: String(error?.message ?? error), turn: this.#committed.turn };
    } finally {
      this.#inFlight = false;
      timing.totalMs=monotonicNow()-start;this.#lastTurnTiming=timing;this.#activeTiming=null;
    }
  }

  async #run(name, working, ...args) {
    const system = this.#systems[name];
    if (!system) return;
    if (this.#pause) await this.#pause(name);
    const start=monotonicNow();
    try {const result=await system(working,...args);if(result!==undefined&&result!==true)throw new Error(typeof result==='string'?result:`${name} failed`);}
    finally{if(this.#activeTiming)this.#activeTiming.stages[name]=(this.#activeTiming.stages[name]||0)+monotonicNow()-start;}
  }
}

/** Minimal save envelope helper: committed state only; pending queue remains separate. */
export function createSaveEnvelope(committedState, { savedAt = new Date().toISOString(), checksum = null } = {}) {
  const errors = validateCampaignState(committedState);
  if (errors.length) throw new Error(`Cannot save invalid committed state: ${errors.join("; ")}`);
  return {
    envelopeVersion: 1,
    schemaVersion: committedState.meta.schemaVersion,
    savedAt,
    campaignId: committedState.campaignId,
    committedState: Object.isFrozen(committedState) ? committedState : clone(committedState), // frozen states are safe to share
    pendingOrders: null,
    checksum
  };
}

export function validateSaveEnvelope(envelope) {
  if (envelope === null || envelope === undefined) {
    return { valid: false, kind: "no-save", reason: "No campaign save exists" };
  }
  if (typeof envelope !== "object") {
    return { valid: false, kind: "invalid-save", reason: "Save envelope is unreadable" };
  }
  if (envelope.envelopeVersion !== 1 || envelope.schemaVersion !== CORE_SCHEMA_VERSION) {
    return { valid: false, kind: "unsupported-schema", reason: "Unsupported save envelope or CampaignState schema" };
  }
  const errors = validateCampaignState(envelope.committedState);
  if (errors.length) return { valid: false, kind: "invalid-save", reason: errors.join("; ") };
  if (envelope.campaignId !== envelope.committedState.campaignId || envelope.schemaVersion !== envelope.committedState.meta.schemaVersion) {
    return { valid: false, kind: "invalid-save", reason: "Save envelope and committed state do not match" };
  }
  return { valid: true, state: clone(envelope.committedState), pendingOrders: envelope.pendingOrders ?? null };
}
