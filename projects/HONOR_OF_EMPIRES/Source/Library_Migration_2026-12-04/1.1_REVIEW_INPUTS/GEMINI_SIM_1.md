# Gemini Source Review — Simulation/Core 1

Includes `src/core/` and `src/sim/` JavaScript files. The simulation/core source is split across two documents to stay below the attachment-size limit.

**Source snapshot:** Honor of Empires 1.1 readable source export.

**Important:** Files are reproduced verbatim inside fenced code blocks. Review the code as supplied; do not infer omitted files.

---

## FILE 01/16 — `src/core/game_core_shell.js`

```js
/**
 * Honor of Empires — Campaign Core
 * Production campaign-state and turn-transaction boundary used by Session.
 * Owns immutable committed snapshots, validated order queues, single-flight
 * turn resolution, and atomic in-memory commits. Gameplay rules remain in sim systems.
 *
 * IMPORTANT: compareOrders is an injected dependency. The production comparator
 * remains unchanged; its future sequencing policy is pending the CEO decision.
 */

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
  #committed;
  #pendingOrders = [];
  #nextSequence = 1;
  #inFlight = false;
  #diagnostics = [];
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
      this.#diagnostics.push({ type: "order-rejected", reason, orderId: order?.orderId ?? null, timestamp: new Date().toISOString() });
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
      const result = validate(deepFreeze(clone(order)), this.#frozenState(), deepFreeze(clone(this.#pendingOrders)));
      if (result !== true) return diagnostic(typeof result === "string" ? result : "Initial order validation failed");
    }
    this.#pendingOrders.push({ ...clone(order), submittedSequence: this.#nextSequence++ });
    this.#snapshotCache = null;
    return { accepted: true, orderId: order.orderId };
  }

  cancelOrder(orderId) {
    if (this.#inFlight) {
      this.#diagnostics.push({ type: "order-cancel-rejected", reason: "Orders cannot be changed while a turn is in progress", orderId: orderId ?? null, timestamp: new Date().toISOString() });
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
    const errors = validateCampaignState(draft);
    if (errors.length) return { ok: false, reason: `CampaignState validation failed: ${errors.join("; ")}` };
    this.#committed = deepFreeze(draft);
    this.#snapshotCache = null;
    return result ?? { ok: true };
  }

  async advanceTurn() {
    if (this.#inFlight) {
      this.#diagnostics.push({ type: "single-flight-rejection", reason: "Turn advancement already in progress", timestamp: new Date().toISOString() });
      return { advanced: false, reason: "Turn advancement already in progress" };
    }
    this.#inFlight = true;
    const startingState = { turn: this.#committed.turn }; // only the turn number is needed (a full clone cost ~5% of every turn)
    const working = clone(this.#committed);
    const preResolutionSnapshot = this.#frozenState();
    const queuedPlayerOrders = clone(this.#pendingOrders);
    try {
      await this.#run("revalidatePlayerOrders", working, queuedPlayerOrders, preResolutionSnapshot);
      const aiOrders = this.#systems.planAI
        ? await this.#systems.planAI(preResolutionSnapshot, { expectedTurn: this.#committed.turn })
        : [];
      const validatedAIOrders = [];
      const seenOrderIds = new Set(queuedPlayerOrders.map(order => order.orderId));
      const playerOrderIds = new Set(queuedPlayerOrders.map(order => order.orderId));
      for (const order of aiOrders ?? []) {
        if (!order || typeof order.orderId !== "string" || !order.orderId) {
          this.#diagnostics.push({ type: "ai-order-dropped", reason: "AI order requires orderId", timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        if (order.expectedTurn !== this.#committed.turn) {
          this.#diagnostics.push({ type: "ai-order-dropped", reason: "AI order expectedTurn mismatch", orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        if (seenOrderIds.has(order.orderId)) {
          this.#diagnostics.push({ type: "ai-order-dropped", reason: `Duplicate orderId: ${order.orderId}`, orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        // Frozen snapshot shared across AI validations (pure readers); avoids one full clone per order.
        const result = this.#systems.validateOrder
          ? this.#systems.validateOrder(order, preResolutionSnapshot, [...queuedPlayerOrders, ...validatedAIOrders])
          : true;
        if (result !== true) {
          this.#diagnostics.push({ type: "ai-order-dropped", reason: typeof result === "string" ? result : "AI order validation failed", orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
          continue;
        }
        seenOrderIds.add(order.orderId);
        validatedAIOrders.push(clone(order));
      }
      const combined = [];
      for (const order of [...queuedPlayerOrders, ...validatedAIOrders]) {
        const result = this.#systems.revalidateOrder
          ? await this.#systems.revalidateOrder(order, working, [...queuedPlayerOrders, ...validatedAIOrders])
          : true;
        if (result !== true) {
          if (!playerOrderIds.has(order.orderId)) {
            this.#diagnostics.push({ type: "ai-order-dropped", reason: typeof result === "string" ? result : `Order revalidation failed: ${order.orderId}`, orderId: order.orderId, timestamp: new Date().toISOString(), turn: startingState.turn });
            continue;
          }
          throw new Error(typeof result === "string" ? result : `Order revalidation failed: ${order.orderId}`);
        }
        combined.push(order);
      }
      // This comparator is an explicit dependency; its policy is not frozen here.
      combined.sort(this.#compareOrders);
      await this.#run("resolveOrders", working, combined, preResolutionSnapshot);
      await this.#run("civilizationAndCityUpdates", working);
      await this.#run("economyAndUpkeep", working);
      await this.#run("productionAndConstruction", working);
      await this.#run("researchAndEraChecks", working);
      await this.#run("militaryUpdates", working);
      await this.#run("diplomacyUpdates", working);
      await this.#run("calendarAdvances", working);

      working.turn = startingState.turn + 1;
      working.meta.lastCommittedTurn = working.turn;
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
      this.#pendingOrders = [];
      this.#snapshotCache = null;
      try {
        await this.#onCommitted(this.#committed);
      } catch (error) {
        // Persistence notification is post-commit; it cannot roll back a committed turn.
        this.#diagnostics.push({ type: "save-notification-failed", reason: String(error?.message ?? error), timestamp: new Date().toISOString(), turn: this.#committed.turn });
      }
      return { advanced: true, turn: this.#committed.turn, report: this.#committed.lastTurnReport };
    } catch (error) {
      this.#diagnostics.push({ type: "turn-aborted", reason: String(error?.message ?? error), timestamp: new Date().toISOString(), turn: startingState.turn });
      return { advanced: false, reason: String(error?.message ?? error), turn: this.#committed.turn };
    } finally {
      this.#inFlight = false;
      if (this.#diagnostics.length > 400) this.#diagnostics.splice(0, this.#diagnostics.length - 400); // bounded log
    }
  }

  async #run(name, working, ...args) {
    const system = this.#systems[name];
    if (!system) return;
    const result = await system(working, ...args);
    if (result !== undefined && result !== true) throw new Error(typeof result === "string" ? result : `${name} failed`);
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

```

---

## FILE 02/16 — `src/sim/battle_reports.js`

```js
/**
 * Honor of Empires — Build 1.6 Rome: Total War Battle Reports, Casualty Accounting,
 * Prisoner Disposition & Legendary Battle Map Monuments.
 */
import { UNIT_BY_ID } from '../data/rules.js';

const ERA_LEGENDARY_MEN = {
  ancient: 2000,
  bronze: 2500,
  iron: 3500,
  medieval: 4500,
  renaissance: 7500,
  industrial: 25000,
  modern: 30000,
  future: 20000,
};

export const VICTORY_RANKS = {
  heroic:  { label: 'Heroic Victory',  short: 'HEROIC',   color: '#f7d560', legendary: true },
  decisive:{ label: 'Decisive Victory',short: 'DECISIVE', color: '#7ee787', legendary: false },
  great:   { label: 'Great Victory',   short: 'GREAT',    color: '#58c98a', legendary: false },
  clear:   { label: 'Clear Victory',   short: 'CLEAR',    color: '#79c0ff', legendary: false },
  close:   { label: 'Close Victory',   short: 'CLOSE',    color: '#e3b341', legendary: false },
  pyrrhic: { label: 'Pyrrhic Victory', short: 'PYRRHIC',  color: '#f0883e', legendary: false },
};

export const DEFEAT_RANKS = {
  close_defeat:        { label: 'Close Defeat',        short: 'CLOSE DEFEAT',  color: '#d29922' },
  clear_defeat:        { label: 'Clear Defeat',        short: 'DEFEAT',        color: '#f85149' },
  crushing_defeat:     { label: 'Crushing Defeat',     short: 'CRUSHING LOSS', color: '#da3633' },
  catastrophic_defeat: { label: 'Catastrophic Defeat', short: 'ROUTED',        color: '#b62324' },
};

export function menPerUnitEst(unitId) {
  const u = UNIT_BY_ID[unitId];
  return u?.men || Math.round((u?.manpower || 0.5) * 1000);
}

/** Total living soldiers across a list of armies, factoring in unit soldier-health (hp). */
export function countArmiesMen(armies) {
  let total = 0;
  for (const a of armies || []) {
    for (const [u, n] of Object.entries(a.units || {})) {
      if (n <= 0) continue;
      const hp = a.hp?.[u] ?? 1;
      total += Math.round(n * menPerUnitEst(u) * Math.max(0, Math.min(1, hp)));
    }
  }
  return total;
}

/** Count total living soldiers in a raw unit map (e.g., city garrison). */
export function countUnitsMen(units) {
  let total = 0;
  for (const [u, n] of Object.entries(units || {})) {
    if (n <= 0) continue;
    total += Math.round(n * menPerUnitEst(u));
  }
  return total;
}

/**
 * Split raw losses into Killed (KIA), Wounded (WIA), and Captured (POW).
 * Medical support increases WIA share (saving lives); encirclement & pursuit increase POW share.
 */
export function breakdownCasualties({ deployed, remaining, isWinner, medSavePct = 0, encircled = false, pursuitShare = 0, decisive = false }) {
  const lost = Math.max(0, deployed - remaining);
  if (lost === 0) return { deployed, remaining, lost: 0, killed: 0, wounded: 0, captured: 0, recovered: 0 };

  // Wounded share: base 34% (winner) or 28% (loser), lifted by field surgeons / medics
  const medBoost = Math.max(0, Math.min(0.24, Math.abs(medSavePct || 0) / 150));
  const woundFrac = Math.min(0.62, (isWinner ? 0.36 : 0.28) + medBoost);

  // Captured share: losers suffer captures from pursuit, encirclement, and decisive routs
  let capFrac = isWinner ? 0.02 : (0.14 + Math.min(0.14, pursuitShare * 0.22) + (encircled ? 0.22 : 0) + (decisive ? 0.08 : 0));
  capFrac = Math.min(0.55, capFrac);

  const captured = Math.min(lost, Math.round(lost * capFrac));
  const afterCap = Math.max(0, lost - captured);
  const wounded = Math.min(afterCap, Math.round(lost * woundFrac));
  const killed = Math.max(0, lost - captured - wounded);
  // Victor's medical teams recover ~45% of wounded back into the manpower pool
  const recovered = isWinner ? Math.round(wounded * 0.45) : Math.round(wounded * 0.15);

  return { deployed, remaining, lost, killed, wounded, captured, recovered };
}

/** Classify victory & defeat ranks in classic Rome: Total War style. */
export function classifyBattle({ winStats, loseStats, ratio, eraId, encircled = false }) {
  const wDep = Math.max(1, winStats.deployed);
  const lDep = Math.max(1, loseStats.deployed);
  const wLossPct = winStats.lost / wDep;
  const lLossPct = loseStats.lost / lDep;
  const killRatio = loseStats.lost / Math.max(1, winStats.lost);
  const outnumbered = lDep / wDep;
  const totalMen = wDep + lDep;
  const legFloor = ERA_LEGENDARY_MEN[eraId] || 3000;

  let winRank = 'clear';
  if ((outnumbered >= 1.35 && wLossPct <= 0.42) || (killRatio >= 3.2 && wLossPct <= 0.20 && totalMen >= legFloor * 0.75)) {
    winRank = 'heroic';
  } else if (wLossPct > 0.52 || (winStats.lost > loseStats.lost * 1.15 && wLossPct > 0.28)) {
    winRank = 'pyrrhic';
  } else if (wLossPct <= 0.16 && lLossPct >= 0.35) {
    winRank = 'decisive';
  } else if (wLossPct <= 0.28 && lLossPct >= 0.28) {
    winRank = 'great';
  } else if (wLossPct >= 0.38 || ratio >= 0.76) {
    winRank = 'close';
  } else {
    winRank = 'clear';
  }

  let loseRank = 'clear_defeat';
  if (lLossPct >= 0.72 || encircled) loseRank = 'catastrophic_defeat';
  else if (lLossPct >= 0.48 || winRank === 'heroic' || winRank === 'decisive') loseRank = 'crushing_defeat';
  else if (lLossPct <= 0.28 && wLossPct >= 0.28) loseRank = 'close_defeat';

  const isLegendary =
    winRank === 'heroic' ||
    ((winRank === 'decisive' || winRank === 'great') && totalMen >= legFloor) ||
    (totalMen >= legFloor * 1.8 && (winRank === 'close' || winRank === 'pyrrhic'));

  let highlight = '';
  if (outnumbered >= 1.35) highlight = `Outnumbered ${outnumbered.toFixed(1)}:1`;
  else if (encircled) highlight = 'Enemy Encircled';
  else if (killRatio >= 3.0) highlight = `${killRatio.toFixed(1)}:1 Casualty Ratio`;
  else if (winRank === 'pyrrhic') highlight = 'Costly Hard-Won Field';
  else if (winRank === 'decisive') highlight = 'Shattering Rout';

  return { winRank, loseRank, isLegendary, highlight };
}

function formatYear(cal) {
  if (!cal) return '';
  const y = Math.round(cal.year ?? 0);
  return y < 0 ? `${Math.abs(y)} BC` : `${y} AD`;
}

/**
 * Record a resolved battle, heal recovered wounded into manpower, queue player Battle Report,
 * and stamp a permanent map monument if the battle is Legendary / Heroic.
 */
export function recordBattleReport(state, {
  territoryId,
  placeName,
  naval = false,
  siege = false,
  attackerId,
  defenderId,
  attackerWins,
  attStats,
  defStats,
  ratio,
  attGeneral = null,
  defGeneral = null,
  tacticText = '',
  encircled = false,
}) {
  state.battleReports ??= [];
  state.pendingBattleReports ??= [];
  state.historicBattles ??= [];

  const winnerId = attackerWins ? attackerId : defenderId;
  const loserId = attackerWins ? defenderId : attackerId;
  const winStats = attackerWins ? attStats : defStats;
  const loseStats = attackerWins ? defStats : attStats;
  const winCiv = state.civilizations?.[winnerId];
  const loseCiv = state.civilizations?.[loserId];
  const eraId = winCiv?.eraId || state.calendar?.eraId || 'ancient';

  // Return recovered wounded soldiers back to national manpower pools
  if (winStats.recovered > 0 && state.resources?.[winnerId]) {
    state.resources[winnerId].manpower = Number(((state.resources[winnerId].manpower || 0) + winStats.recovered / 1000).toFixed(3));
  }
  if (loseStats.recovered > 0 && state.resources?.[loserId]) {
    state.resources[loserId].manpower = Number(((state.resources[loserId].manpower || 0) + loseStats.recovered / 1000).toFixed(3));
  }

  const cls = classifyBattle({ winStats, loseStats, ratio, eraId, encircled });
  // Build 2.1: Award Influence for notable battlefield victories
  const battleInfGain = cls.winRank === 'heroic' ? 10 : (cls.winRank === 'decisive' || cls.winRank === 'great') ? 4 : 1;
  if (state.resources?.[winnerId]) state.resources[winnerId].influence = (state.resources[winnerId].influence || 0) + battleInfGain;

  const prefix = naval ? 'Sea Battle off' : siege ? 'Storming of' : 'Battle of';
  const seq = state.meta?.nextIds ? (state.meta.nextIds.battle = (state.meta.nextIds.battle || 0) + 1) : state.battleReports.length + (state.historicBattles?.length || 0);
  const id = `bat_${state.turn}_${territoryId}_${seq}`; // unique even after old reports are trimmed
  const yr = formatYear(state.calendar);

  const report = {
    id,
    name: `${prefix} ${placeName}`,
    territoryId,
    placeName,
    turn: state.turn,
    year: yr,
    eraId,
    naval,
    siege,
    attackerId,
    defenderId,
    attackerName: state.civilizations?.[attackerId]?.displayName || attackerId,
    defenderName: state.civilizations?.[defenderId]?.displayName || defenderId,
    attackerWins,
    winnerId,
    loserId,
    winnerName: winCiv?.displayName || winnerId,
    loserName: loseCiv?.displayName || loserId,
    winnerGeneral: attackerWins ? attGeneral : defGeneral,
    loserGeneral: attackerWins ? defGeneral : attGeneral,
    att: attStats,
    def: defStats,
    winRank: cls.winRank,
    winRankLabel: VICTORY_RANKS[cls.winRank]?.label || 'Victory',
    loseRank: cls.loseRank,
    loseRankLabel: DEFEAT_RANKS[cls.loseRank]?.label || 'Defeat',
    isLegendary: cls.isLegendary,
    highlight: cls.highlight,
    tacticText: tacticText || '',
    captives: loseStats.captured || 0,
    captiveFate: null, // 'ransom' | 'release' | 'conscript' | 'execute'
  };

  const involvesPlayer = attackerId === state.playerCivilizationId || defenderId === state.playerCivilizationId;
  if (involvesPlayer) {
    state.battleReports.unshift(report);
    if (state.battleReports.length > 40) state.battleReports.length = 40;
    state.pendingBattleReports.push(id);
  }

  // Stamp permanent Rome: Total War crossed-swords monument on the map for Legendary / Heroic victories
  if (cls.isLegendary && !naval) {
    // Avoid stacking duplicates on the exact same territory & turn
    const dup = state.historicBattles.some(b => b.territoryId === territoryId && b.turn === state.turn);
    if (!dup) {
      state.historicBattles.push({
        id,
        name: report.name,
        territoryId,
        placeName,
        turn: state.turn,
        year: yr,
        eraId,
        winRank: report.winRank,
        winRankLabel: report.winRankLabel,
        winnerId,
        winnerName: report.winnerName,
        loserId,
        loserName: report.loserName,
        winnerGeneral: report.winnerGeneral,
        loserGeneral: report.loserGeneral,
        winnerDeployed: winStats.deployed,
        winnerKilled: winStats.killed,
        winnerWounded: winStats.wounded,
        loserDeployed: loseStats.deployed,
        loserKilled: loseStats.killed,
        loserWounded: loseStats.wounded,
        captives: report.captives,
        captiveFate: null,
        highlight: report.highlight,
        tacticText: report.tacticText,
      });
      // Keep map uncluttered: retain up to 60 most historic monuments
      if (state.historicBattles.length > 60) state.historicBattles.shift();
    }
  }

  return report;
}

/**
 * Apply the player's post-battle prisoner disposition choice (Ransom / Release / Conscript / Execute).
 * Returns a concise summary string for the toast & updates both battleReports and historicBattles.
 */
export function resolveCaptiveDisposition(state, civId, battleId, action) {
  const rep = (state.battleReports || []).find(b => b.id === battleId);
  if (!rep) return { ok: false, reason: 'Battle report not found.' };
  if (rep.winnerId !== civId) return { ok: false, reason: 'Only the victor decides the fate of captives.' };
  if (rep.captiveFate) return { ok: false, reason: `Captives already ${rep.captiveFate}.` };
  const caps = rep.captives || 0;
  if (caps <= 0) return { ok: false, reason: 'No captives to dispose of.' };

  const res = state.resources?.[civId];
  const enemyRes = state.resources?.[rep.loserId];
  const dipKey = [civId, rep.loserId].sort().join('|');
  const dip = state.diplomacy?.[dipKey];
  const civ = state.civilizations?.[civId];
  let summary = '';

  if (action === 'ransom') {
    const gold = Math.max(15, Math.round(caps * 0.045));
    if (res) res.gold = (res.gold || 0) + gold;
    if (enemyRes) enemyRes.manpower = Number(((enemyRes.manpower || 0) + (caps * 0.5) / 1000).toFixed(3));
    if (dip) dip.opinion = Math.min(100, (dip.opinion || 0) + 6);
    rep.captiveFate = `Ransomed (+${gold} Gold)`;
    summary = `Ransomed ${caps.toLocaleString()} captives for +${gold} Gold.`;
  } else if (action === 'release') {
    const inf = Math.max(4, Math.min(30, Math.round(caps / 250)));
    if (res) res.influence = (res.influence || 0) + inf;
    if (enemyRes) enemyRes.manpower = Number(((enemyRes.manpower || 0) + (caps * 0.7) / 1000).toFixed(3));
    if (dip) dip.opinion = Math.min(100, (dip.opinion || 0) + 12);
    if (civ) civ.stability = Math.min(100, (civ.stability ?? 70) + 2);
    rep.captiveFate = `Released (+${inf} Influence)`;
    summary = `Released ${caps.toLocaleString()} captives with honour (+${inf} Influence, +12 Opinion).`;
  } else if (action === 'conscript') {
    const mp = Number(((caps * 0.6) / 1000).toFixed(3));
    if (res) res.manpower = Number(((res.manpower || 0) + mp).toFixed(3));
    if (civ) civ.stability = Math.max(0, (civ.stability ?? 70) - 2);
    rep.captiveFate = `Conscripted (+${Math.round(caps * 0.6).toLocaleString()} Manpower)`;
    summary = `Conscripted ${Math.round(caps * 0.6).toLocaleString()} captives into your Manpower pool (−2 Stability).`;
  } else if (action === 'execute') {
    if (dip) dip.opinion = Math.max(-100, (dip.opinion || 0) - 15);
    // Dread shock: reduce XP slightly on nearby enemy armies
    for (const a of Object.values(state.armies || {})) {
      if (a.owner === rep.loserId && a.xp) {
        for (const u of Object.keys(a.xp)) a.xp[u] = Math.max(0, Number((a.xp[u] - 0.5).toFixed(2)));
      }
    }
    if (res) res.influence = (res.influence || 0) + 3;
    rep.captiveFate = 'Executed (Dread Shock)';
    summary = `Executed ${caps.toLocaleString()} captives — enemy armies shaken (−15 Opinion).`;
  } else {
    return { ok: false, reason: 'Unknown captive action.' };
  }

  // Sync fate onto permanent map monument if this was a Legendary Battle
  const mon = (state.historicBattles || []).find(b => b.id === battleId);
  if (mon) mon.captiveFate = rep.captiveFate;

  // Clear from pending queue
  if (Array.isArray(state.pendingBattleReports)) {
    state.pendingBattleReports = state.pendingBattleReports.filter(x => x !== battleId);
  }

  return { ok: true, summary, fate: rep.captiveFate };
}

```

---

## FILE 03/16 — `src/sim/command_structure.js`

```js
/**
 * Honor of Empires — Build 3.2 Command Structure, Junior Commanders,
 * Tech-Driven Army Capacity, 5-Stage Visual Army Size, & Unified War Stats.
 */
import { TRAIT_BY_ID } from '../data/cultures.js';
import { UNIT_BY_ID } from '../data/rules.js';

/** Max Junior Commander slots unlocked by technology:
 *  0 in Ancient/Bronze -> 2 in Iron Age (iron_working) -> 4 in Industrial/WW2 (telegraph). */
export function maxJuniorCommanders(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('telegraph') || known.includes('combined_arms')) return 4;
  if (known.includes('iron_working') || known.includes('statecraft')) return 2;
  return 0;
}

/** Max combat unit stacks an army can hold, expanding strictly with military organization tech. */
export function maxArmyUnits(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('neural_command') || known.includes('orbital_mechanics')) return { cap: 48, label: 'Theatre Force', unitWord: 'divisions' };
  if (known.includes('combined_arms')) return { cap: 36, label: 'Army Group', unitWord: 'divisions' };
  if (known.includes('telegraph') || known.includes('conscription')) return { cap: 28, label: 'Army Corps', unitWord: 'divisions' };
  if (known.includes('military_drill')) return { cap: 20, label: 'Regimental Army', unitWord: 'regiments' };
  if (known.includes('feudalism')) return { cap: 16, label: 'Feudal Host', unitWord: 'banners' };
  if (known.includes('iron_working')) return { cap: 12, label: 'Classical Legion', unitWord: 'cohorts' };
  if (known.includes('bronze_working')) return { cap: 8, label: 'Bronze Warhost', unitWord: 'warbands' };
  return { cap: 6, label: 'Tribal Warband', unitWord: 'warbands' };
}

/** Dedicated Support Unit attachment slots per army, kept outside combat stack limits once unlocked by tech. */
export function maxSupportUnits(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('neural_command') || known.includes('orbital_mechanics')) return 5;
  if (known.includes('combined_arms')) return 4;
  if (known.includes('telegraph') || known.includes('conscription')) return 3;
  if (known.includes('military_drill') || known.includes('feudalism')) return 2;
  if (known.includes('totems') || known.includes('burial_rites') || known.includes('the_wheel') || known.includes('brick_kilns') || known.includes('temple_rites') || known.includes('iron_working')) return 1;
  return 0;
}

/** Tech-driven army organization capabilities for the evolving Command & Army Group UI. */
export function organizationCapabilities(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  const { cap, label, unitWord } = maxArmyUnits(state, civId);
  const supportCap = maxSupportUnits(state, civId);
  const jrCap = maxJuniorCommanders(state, civId);
  const hasWings = known.includes('iron_working') || known.includes('feudalism') || known.includes('statecraft');
  const hasRegiments = known.includes('military_drill');
  const hasDivisions = known.includes('telegraph') || known.includes('conscription');
  const hasSquads = known.includes('combined_arms') || known.includes('neural_command') || known.includes('orbital_mechanics');
  const tier = hasSquads ? 4 : hasDivisions ? 3 : hasRegiments ? 2 : hasWings ? 1 : 0;
  return {
    tier, cap, label, unitWord, supportCap, jrCap,
    canSplitHalf: true,
    canDetachWing: hasWings || hasRegiments || hasDivisions || hasSquads,
    canSplitRegiments: hasRegiments || hasDivisions || hasSquads,
    canGroupOOB: hasRegiments || hasDivisions || hasSquads,
    canSplitDivisions: hasDivisions || hasSquads,
    canDetachSquad: hasDivisions || hasSquads,
    canAssignFront: known.includes('telegraph'),
  };
}

/** 5-Stage visual army size tier (1..5) based on combat units relative to tech-driven army cap (excludes separate support slots). */
export function armySizeTier(state, army) {
  if (!army?.units) return 1;
  const cnt = Object.entries(army.units).reduce((a, [u, b]) => a + (UNIT_BY_ID[u]?.role === 'support' ? 0 : (b || 0)), 0);
  if (cnt <= 1) return 1;
  const { cap } = maxArmyUnits(state, army.owner);
  const ratio = cnt / Math.max(4, cap);
  if (ratio >= 0.80) return 5;
  if (ratio >= 0.58) return 4;
  if (ratio >= 0.36) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

/** Assign a Great Person as an off-map Junior Commander (commands 1/3 share of troops & bonuses). */
export function assignJuniorCommander(state, civId, armyId, gpId) {
  const cap = maxJuniorCommanders(state, civId);
  if (cap <= 0) return { ok: false, reason: 'Requires Iron Working (Iron Age) to unlock Junior Commanders.' };
  const army = state.armies?.[armyId];
  const gp = state.greatPeople?.[gpId];
  if (!army || army.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!gp || gp.civId !== civId || !gp.alive) return { ok: false, reason: 'Commander not available.' };
  if (army.generalId === gpId) return { ok: false, reason: 'Already commanding this army as Main General.' };
  army.juniorIds = (army.juniorIds || []).filter(id => state.greatPeople?.[id]?.alive);
  if (army.juniorIds.includes(gpId)) return { ok: false, reason: 'Already assigned as a Junior Commander here.' };
  if (army.juniorIds.length >= cap) return { ok: false, reason: `Maximum ${cap} Junior Commanders reached (${cap === 2 ? 'research Telegraph for 4' : 'cap reached'}).` };

  // Release from any prior assignment
  for (const other of Object.values(state.armies || {})) {
    if (other.generalId === gpId) other.generalId = null;
    if (other.juniorIds?.includes(gpId)) other.juniorIds = other.juniorIds.filter(x => x !== gpId);
  }
  gp.role = 'junior_commander';
  gp.assignment = armyId;
  army.juniorIds.push(gpId);
  return { ok: true, summary: `${gp.name} assigned as Junior Commander of ${army.name} (commands 1/3 force share).` };
}

/** Remove a Junior Commander from an army. */
export function removeJuniorCommander(state, civId, armyId, gpId) {
  const army = state.armies?.[armyId];
  if (!army || army.owner !== civId) return { ok: false, reason: 'Army not found.' };
  army.juniorIds = (army.juniorIds || []).filter(x => x !== gpId);
  const gp = state.greatPeople?.[gpId];
  if (gp && gp.assignment === armyId) { gp.role = null; gp.assignment = null; }
  return { ok: true, summary: 'Junior Commander reassigned to reserve.' };
}

/** Aggregate combat bonus % from attached Junior Commanders (each contributes 1/3 of their trait & rank bonus). */
export function juniorCommandersBonusPct(state, army, { attacking = false, siege = false } = {}) {
  if (!army?.juniorIds?.length) return 0;
  let total = 0;
  for (const gpId of army.juniorIds) {
    const gp = state.greatPeople?.[gpId];
    if (!gp || !gp.alive) continue;
    const g = TRAIT_BY_ID[gp.trait]?.general || {};
    const cRank = Math.max(1, Math.min(10, gp.commanderRank || (1 + Math.floor((gp.xp || 0) / 2))));
    const raw = (cRank - 1) * 3 + (attacking ? (g.attackPct || 0) : (g.defensePct || 0)) + (siege ? (g.siege || 0) : 0);
    total += raw / 3; // Commands 1/3 of the troops
  }
  return Math.round(total);
}

/** Auto-promote highest-ranked Junior Commander if the Main General dies or is missing. */
export function promoteJuniorIfGeneralLost(state, army, newsFn) {
  if (!army?.juniorIds?.length) return;
  const cur = army.generalId ? state.greatPeople?.[army.generalId] : null;
  if (cur && cur.alive) return;
  const aliveJrs = army.juniorIds.map(id => state.greatPeople?.[id]).filter(g => g && g.alive);
  if (!aliveJrs.length) { army.juniorIds = []; return; }
  aliveJrs.sort((a, b) => (b.commanderRank || 1) - (a.commanderRank || 1) || (b.xp || 0) - (a.xp || 0));
  const heir = aliveJrs[0];
  army.juniorIds = army.juniorIds.filter(id => id !== heir.id);
  army.generalId = heir.id;
  heir.role = 'general';
  heir.assignment = army.id;
  newsFn?.({ kind: 'military', text: `${heir.name} steps up from Junior Command to lead ${army.name}!`, civIds: [army.owner], importance: 2 });
}

/** Record battle wins, defeats, KIA inflicted/suffered & captives on Nation, Army, General & Junior Commanders. */
export function recordBattleStats(state, { attArmies, defArmies, attackerWins, attKia, defKia, captives }) {
  const bump = (obj, won, kiaInflicted, kiaSuffered, caps) => {
    if (!obj) return;
    obj.stats ??= { wins: 0, defeats: 0, kiaInflicted: 0, kiaSuffered: 0, captives: 0 };
    if (won) obj.stats.wins++;
    else obj.stats.defeats++;
    obj.stats.kiaInflicted += Math.round(kiaInflicted || 0);
    obj.stats.kiaSuffered += Math.round(kiaSuffered || 0);
    obj.stats.captives += Math.round(caps || 0);
  };
  const attCivs = new Set(attArmies.map(a => a.owner));
  const defCivs = new Set(defArmies.map(a => a.owner));
  for (const cid of attCivs) bump(state.civilizations?.[cid], attackerWins, defKia, attKia, attackerWins ? captives : 0);
  for (const cid of defCivs) bump(state.civilizations?.[cid], !attackerWins, attKia, defKia, !attackerWins ? captives : 0);

  const shareA = Math.max(1, attArmies.length);
  const shareD = Math.max(1, defArmies.length);
  for (const a of attArmies) {
    bump(a, attackerWins, defKia / shareA, attKia / shareA, attackerWins ? captives / shareA : 0);
    if (a.generalId) bump(state.greatPeople?.[a.generalId], attackerWins, defKia / shareA, attKia / shareA, attackerWins ? captives / shareA : 0);
    for (const jid of a.juniorIds || []) {
      const j = state.greatPeople?.[jid];
      if (j && j.alive) {
        bump(j, attackerWins, (defKia / shareA) / 3, (attKia / shareA) / 3, 0);
        j.xp = (j.xp || 0) + (attackerWins ? 1.0 : 0.4);
        j.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(j.xp / 2)));
      }
    }
  }
  for (const d of defArmies) {
    bump(d, !attackerWins, attKia / shareD, defKia / shareD, !attackerWins ? captives / shareD : 0);
    if (d.generalId) bump(state.greatPeople?.[d.generalId], !attackerWins, attKia / shareD, defKia / shareD, !attackerWins ? captives / shareD : 0);
    for (const jid of d.juniorIds || []) {
      const j = state.greatPeople?.[jid];
      if (j && j.alive) {
        bump(j, !attackerWins, (attKia / shareD) / 3, (defKia / shareD) / 3, 0);
        j.xp = (j.xp || 0) + (!attackerWins ? 1.0 : 0.4);
        j.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(j.xp / 2)));
      }
    }
  }
}

/** Determine Intelligence Tier (1..3) that player has on a foreign nation for the Known Nations Stats tab. */
export function intelTierFor(state, playerId, targetId) {
  if (playerId === targetId) return 3;
  const key = [playerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  const spyUntil = state.espionageSpyNetwork?.[playerId]?.[targetId];
  const spyOn = spyUntil != null && spyUntil >= (state.turn || 0);
  const known = state.research?.[playerId]?.known || [];
  if (spyOn || rel?.intelligenceSharing || rel?.status === 'alliance' || known.includes('satellite_recon') || known.includes('orbital_mechanics')) return 3;
  if (rel?.trade || known.includes('radar') || known.includes('statecraft')) return 2;
  return 1;
}

```

---

## FILE 04/16 — `src/sim/council.js`

```js
/**
 * State Council & Growing Great People Pool Simulation (Build 1.4).
 * Handles era-gated council seat unlocks, minister bonuses scaled by Great Person level & trait match,
 * era-expanding Great People pool caps, and battlefield officer promotions from veteran armies.
 */
import { COUNCIL_SEATS, COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra } from '../data/council.js';
import { ERA_BY_ID } from '../data/rules.js';
import { armyAvgRank } from './military_xp.js';

export function councilOf(state, civId) {
  return state.councils?.[civId] || {};
}

export function ensureCouncil(state, civId) {
  if (!state.councils) state.councils = {};
  if (!state.councils[civId]) state.councils[civId] = {};
  return state.councils[civId];
}

/** Whether a council seat is unlocked for civId (by reaching the era OR researching the unlock tech). */
export function isSeatUnlocked(state, civId, seat) {
  if (!seat) return false;
  const civ = state.civilizations?.[civId];
  if (!civ) return false;
  const curIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const reqIdx = ERA_BY_ID[seat.unlockEra]?.index ?? 0;
  if (curIdx >= reqIdx) return true;
  if (seat.unlockTech && state.research?.[civId]?.known?.includes(seat.unlockTech)) return true;
  return false;
}

/** Max active Great People pool size scales up across eras as the realm & council grow. */
export function maxGreatPeopleCap(state, civId) {
  const civ = state.civilizations?.[civId];
  const idx = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  return 12 + idx * 6; // 300% expanded pool: 12 Ancient -> 18 Bronze -> 24 Iron -> 30 Medieval -> 36 Ren -> 42 Ind -> 48 Mod -> 54 Future
}

/** Great Person tier/level (1..3): grows with era, techs, or battlefield promotion. */
export function gpLevel(gp, state, civId) {
  if (gp?.level) return Math.max(1, Math.min(3, gp.level));
  const civ = state.civilizations?.[civId];
  const idx = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  return idx >= 5 ? 3 : idx >= 2 ? 2 : 1;
}

/** Aggregate all empire-wide modifiers from appointed State Council ministers. */
export function councilEffects(state, civId) {
  const seats = councilOf(state, civId);
  const out = {};
  for (const [seatId, gpId] of Object.entries(seats)) {
    if (!gpId) continue;
    const gp = state.greatPeople?.[gpId];
    if (!gp || !gp.alive || gp.civId !== civId) continue;
    const seat = COUNCIL_SEAT_BY_ID[seatId];
    if (!seat || !isSeatUnlocked(state, civId, seat)) continue;
    const lv = gpLevel(gp, state, civId);
    const traitMatch = seat.preferredTraits?.includes(gp.trait) ? 1.3 : 1.0;
    const mult = (1 + (lv - 1) * 0.25) * traitMatch;
    for (const [k, v] of Object.entries(seat.baseEffects || {})) {
      if (typeof v === 'number') out[k] = (out[k] || 0) + Math.round(v * mult);
    }
  }
  return out;
}

/** Assign or relieve a Great Person from a State Council seat. */
export function assignCouncilSeat(state, civId, seatId, gpId) {
  if (!state.civilizations?.[civId]?.alive || !COUNCIL_SEAT_BY_ID[seatId]) return false;
  const c = ensureCouncil(state, civId);
  if (!gpId) {
    const oldId = c[seatId];
    if (oldId && state.greatPeople?.[oldId]?.role === 'council') {
      state.greatPeople[oldId].role = 'none';
      state.greatPeople[oldId].assignment = null;
    }
    delete c[seatId];
    return true;
  }
  if (!isSeatUnlocked(state, civId, COUNCIL_SEAT_BY_ID[seatId])) return false;
  const gp = state.greatPeople?.[gpId];
  if (!gp || !gp.alive || gp.civId !== civId) return false;
  // Clear previous seat if this GP held one
  for (const [sid, cur] of Object.entries(c)) {
    if (cur === gpId) delete c[sid];
  }
  // Clear previous occupant of target seat
  if (c[seatId] && state.greatPeople?.[c[seatId]]) {
    state.greatPeople[c[seatId]].role = 'none';
    state.greatPeople[c[seatId]].assignment = null;
  }
  // Clear prior field/governor role if reassigned to council
  if (gp.role === 'governor' && state.territories?.[gp.assignment]?.governorId === gp.id) state.territories[gp.assignment].governorId = null;
  if (gp.role === 'general' && state.armies?.[gp.assignment]?.generalId === gp.id) state.armies[gp.assignment].generalId = null;
  if (gp.role === 'leader' && state.civilizations?.[civId]?.leaderGpId === gp.id) state.civilizations[civId].leaderGpId = null;
  gp.role = 'council';
  gp.assignment = seatId;
  c[seatId] = gpId;
  return true;
}

const OFFICER_FIRST = ['Marcus', 'Valerius', 'Tariq', 'Kenji', 'Freya', 'Amina', 'Diego', 'Soren', 'Mei', 'Viktor', 'Nadia', 'Kofi', 'Helena', 'Arjun', 'Rohan', 'Camille'];
const OFFICER_TITLE = ['the Steadfast', 'Ironhand', 'of the Vanguard', 'Stormbreaker', 'the Bold', 'Shieldbearer', 'the Undaunted', 'of the Line'];

/** Promote a veteran officer directly from an experienced army into a Great General. */
export function promoteVeteranFromArmy(state, civId, armyId, addNews) {
  const army = state.armies?.[armyId];
  const civ = state.civilizations?.[civId];
  if (!army || !civ?.alive || army.owner !== civId) return null;
  state.greatPeople ??= {};
  const rk = armyAvgRank(army);
  let nextId = Number(state.meta?.nextIds?.gp);
  if (!Number.isSafeInteger(nextId) || nextId < 1) nextId = Object.keys(state.greatPeople).length + 1;
  while (state.greatPeople[`gp-${String(nextId).padStart(4, '0')}`]) nextId++;
  if (state.meta?.nextIds) state.meta.nextIds.gp = nextId + 1;
  const id = `gp-${String(nextId).padStart(4, '0')}`;
  const seed = (nextId * 37 + state.turn * 13) % 997;
  const name = `${OFFICER_FIRST[seed % OFFICER_FIRST.length]} ${OFFICER_TITLE[(seed >> 2) % OFFICER_TITLE.length]}`;
  const level = rk >= 7 ? 3 : rk >= 4 ? 2 : 1;
  const gp = {
    id,
    civId,
    name,
    trait: rk >= 5 ? 'conqueror' : 'tactician',
    role: army.generalId ? 'none' : 'general',
    assignment: army.generalId ? null : army.id,
    alive: true,
    historical: false,
    promoted: true,
    level,
    era: civ.eraId,
    bornTurn: state.turn,
    turnsServed: 0,
    lifespanTurns: 45 + level * 10,
  };
  state.greatPeople[id] = gp;
  if (!army.generalId) army.generalId = id;
  if (addNews) {
    addNews('great_person', `${name} (Tier ${level} General) rose through the ranks of ${army.name}!`, [civId], civ.isPlayer ? 2 : 0);
  }
  return gp;
}

export { COUNCIL_SEATS, COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra };

```

---
## FILE 05/16 — `src/sim/espionage.js`

```js
import { learnTech, canLearn } from './tech.js';
/**
 * Honor of Empires — Build 1.7 Active Espionage & Covert Operations.
 * Leverages Fog of War, Spymaster Great People, and State Council Intelligence bonuses.
 */
import { TECH_BY_ID } from '../data/rules.js';
import { hashString } from './util.js';
import { sponsorPrivateersOn } from './piracy.js';

export const COVERT_OPS = [
  {
    id: 'recon',
    name: 'Spy Network (Lift Fog)',
    icon: '👁',
    cost: { gold: 45, influence: 8 },
    baseSuccess: 0.85,
    detectRisk: 0.18,
    text: 'Reveals all target territories and enemy army movements for 6 turns.',
  },
  {
    id: 'steal_tech',
    name: 'Steal Technology',
    icon: '📜',
    cost: { gold: 80, influence: 14 },
    baseSuccess: 0.65,
    detectRisk: 0.35,
    text: 'Steals an unresearched tech from the target (or boosts current research +40%).',
  },
  {
    id: 'sabotage',
    name: 'Sabotage Walls & Industry',
    icon: '💣',
    cost: { gold: 65, influence: 12 },
    baseSuccess: 0.72,
    detectRisk: 0.30,
    text: 'Damages enemy fortress walls (−40% HP), slows production, and adds devastation.',
  },
  {
    id: 'incite_rebels',
    name: 'Fund Insurgents',
    icon: '🔥',
    cost: { gold: 75, influence: 15 },
    baseSuccess: 0.68,
    detectRisk: 0.38,
    text: 'Drops target stability by −12, drains 20% manpower, and sparks unrest.',
  },
  {
    id: 'sponsor_privateers',
    name: 'Sponsor Privateers',
    icon: '🏴‍☠️',
    cost: { gold: 95, influence: 10 },
    baseSuccess: 0.72,
    detectRisk: 0.25,
    text: 'Secretly fund era-specific pirates & raiders to plunder the target nation’s trade lanes.',
  }
];

export const COVERT_OP_BY_ID = Object.fromEntries(COVERT_OPS.map(o => [o.id, o]));

/** Compute espionage bonus from living Spymaster Great People or Intelligence Council seat. */
export function spyBonus(state, civId) {
  let bonus = 0;
  for (const gp of Object.values(state.greatPeople || {})) {
    if (gp.civId === civId && gp.alive && gp.trait === 'spymaster') bonus += 0.14;
  }
  const council = state.council?.[civId] || {};
  if (council.spymaster || council.intelligence) bonus += 0.10;
  return Math.min(0.30, bonus);
}

export function covertOpCost(state, civId, opId) {
  const op = COVERT_OP_BY_ID[opId];
  if (!op) return { gold: 999, influence: 999 };
  const disc = spyBonus(state, civId) > 0 ? 0.78 : 1;
  return {
    gold: Math.round((op.cost.gold || 0) * disc),
    influence: Math.round((op.cost.influence || 0) * disc),
  };
}

/** Execute a Covert Operation immediately from `civId` against `targetId`. */
export function executeCovertOp(state, civId, targetId, opId, newsFn) {
  const op = COVERT_OP_BY_ID[opId];
  if (!op) return { ok: false, reason: 'Unknown covert operation.' };
  if (!state.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (targetId === civId) return { ok: false, reason: 'Covert operations must target another civilization.' };
  if (!state.research?.[civId]?.known?.includes('statecraft')) return { ok: false, reason: 'Requires technology: Statecraft.' };
  const target = state.civilizations?.[targetId];
  if (!target?.alive) return { ok: false, reason: 'Target nation is no longer active.' };
  const res = state.resources?.[civId];
  const cost = covertOpCost(state, civId, opId);
  if (!res || (res.gold || 0) < cost.gold || (res.influence || 0) < cost.influence) {
    return { ok: false, reason: `Need ${cost.gold} Gold and ${cost.influence} Influence.` };
  }

  // Cooldown: max 1 op per target per turn
  state.espionageCooldown ??= {};
  const cdKey = `${civId}>${targetId}`;
  if ((state.espionageCooldown[cdKey] || -1) >= state.turn) {
    return { ok: false, reason: 'Already ran a covert operation against this nation this turn.' };
  }
  // One technology theft per turn in total, so thefts cannot be stacked across every rival at once.
  const stealKey = `${civId}>steal_tech`;
  if (opId === 'steal_tech' && (state.espionageCooldown[stealKey] ?? -1) >= state.turn) {
    return { ok: false, reason: 'Your agents can attempt one technology theft per turn.' };
  }

  // Deduct cost
  res.gold -= cost.gold;
  res.influence -= cost.influence;
  state.espionageCooldown[cdKey] = state.turn;
  if (opId === 'steal_tech') state.espionageCooldown[stealKey] = state.turn;

  const bonus = spyBonus(state, civId);
  const successChance = Math.min(0.95, op.baseSuccess + bonus);
  const detectChance = Math.max(0.05, op.detectRisk - bonus * 0.5);
  // Deterministic-ish roll seeded from turn + strings
  // Seeded from the full ids and the campaign RNG state, so each target and operation rolls separately.
  const seed = hashString(`${state.rngState}|${state.turn || 1}|${civId}|${targetId}|${opId}`) >>> 0;
  const roll1 = ((seed % 1000) / 1000);
  const roll2 = ((((seed * 1664525 + 1013904223) >>> 0) % 1000) / 1000);

  const success = roll1 < successChance;
  const detected = roll2 < detectChance || (!success && roll2 < 0.55);

  let summary = '';
  if (success) {
    if (opId === 'recon') {
      state.spyReveals ??= {};
      state.spyReveals[civId] ??= {};
      state.spyReveals[civId][targetId] = (state.turn || 0) + 6;
      summary = `Spy network established in ${target.displayName}: Fog of War lifted for 6 turns.`;
    } else if (opId === 'steal_tech') {
      const myKnown = state.research?.[civId]?.known || [];
      const theirKnown = state.research?.[targetId]?.known || [];
      // only what we could research next: a stolen tech must stand on our own prerequisites, so no era is ever skipped
      const stealable = theirKnown.filter(t => canLearn(state, civId, t) && !TECH_BY_ID[t].repeatable).sort();
      if (stealable.length) {
        const picked = stealable[seed % stealable.length];
        const era = learnTech(state, civId, picked, newsFn);
        summary = `Agents stole ${TECH_BY_ID[picked].name} from ${target.displayName}!${era ? ' A new age begins.' : ''}`;
      } else {
        const R = state.research?.[civId];
        if (R) R.progress = (R.progress || 0) + 180;
        summary = `Agents stole research notes from ${target.displayName} (+180 Research progress).`;
      }
    } else if (opId === 'sabotage') {
      const cities = Object.values(state.cities || {}).filter(c => state.territories?.[c.territoryId]?.owner === targetId && !c.ruins);
      cities.sort((a, b) => (b.walls || 0) - (a.walls || 0) || (b.level || 1) - (a.level || 1));
      const c = cities[0];
      if (c) {
        c.wallHp = Math.max(0, (c.wallHp ?? 100) - 40);
        c.damage = Math.min(85, (c.damage || 0) + 18);
        const t = state.territories[c.territoryId];
        if (t) t.devastation = Math.min(80, (t.devastation || 0) + 20);
        summary = `Saboteurs struck ${c.name} (${target.displayName}): walls damaged −40%, +20 devastation.`;
      } else {
        summary = `Sabotage cells disrupted ${target.displayName}'s supply lines.`;
      }
    } else if (opId === 'sponsor_privateers') {
      const result = sponsorPrivateersOn(state, targetId, newsFn);
      summary = result?.summary || `Privateers funded against ${target.displayName}: piracy pressure increased.`;
    } else if (opId === 'incite_rebels') {
      target.stability = Math.max(0, (target.stability ?? 70) - 12);
      const tRes = state.resources?.[targetId];
      if (tRes) tRes.manpower = Number(((tRes.manpower || 0) * 0.8).toFixed(3));
      const lands = Object.values(state.territories || {}).filter(t => t.owner === targetId).slice(0, 2);
      for (const l of lands) l.devastation = Math.min(80, (l.devastation || 0) + 18);
      summary = `Insurgents funded in ${target.displayName}: −12 Stability, −20% Manpower, unrest sparked.`;
    }
  } else {
    summary = `Covert operation (${op.name}) against ${target.displayName} failed.`;
  }

  if (detected) {
    const key = [civId, targetId].sort().join('|');
    const rel = state.diplomacy?.[key];
    if (rel) rel.opinion = Math.max(-100, (rel.opinion || 0) - 18);
    summary += ' Agents were detected (−18 Opinion)!';
  }

  if (newsFn) {
    newsFn({
      kind: 'intelligence',
      text: summary,
      civIds: detected ? [civId, targetId] : [civId],
      importance: 2,
    });
  }

  return { ok: true, success, detected, summary };
}

/** Return active spy-revealed target civ IDs for `civId` on the current turn. */
export function activeSpyTargets(state, civId) {
  const map = state.spyReveals?.[civId];
  if (!map) return [];
  return Object.entries(map).filter(([, until]) => until > (state.turn || 0)).map(([tid]) => tid);
}

```

---

## FILE 06/16 — `src/sim/future.js`

```js
/** Future Era systems (Chief Engineer, Core Build 0.9).
 *  - The Doomsday Clock: doomsday technologies push the world toward midnight; counters, treaties and time pull it back.
 *  - Six catastrophes, one per doomsday track; the Extinction Event at midnight (off-world colonies survive: the Exodus).
 *  - The space programme: launches to orbit, the planets and the stars; colonies grow and ship goods home.
 *  - Megaprojects, WMD strikes and disarmament treaties.
 *  Orders are validated and applied here and wired into orders.mjs; futureUpdates runs each turn after diplomacy. */
import { DOOM, DOOM_TRACKS, DOOM_TRACK_OF, SPACE_BODIES, SPACE_BODY_BY_ID, SPACE, MEGAPROJECTS, MEGAPROJECT_BY_ID, FUTURE_TECH, futureTechCost, minutesToMidnight } from '../data/future.js';
import { TECHS, TECH_BY_ID, UNIT_BY_ID } from '../data/rules.js';
import { knows, civMods } from './effects.js';
import { terr, makeCiv } from './world.js';
import { pairKey, clamp } from './util.js';

const EMPTY_DOOM = { clock: 0, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {} };
/** Read-only view (validation and UI must not mutate state). */
export const doomOf = (s) => s.doomsday ?? EMPTY_DOOM;
const doomW = (s) => (s.doomsday ??= structuredClone(EMPTY_DOOM));
export const spaceOf = (s, civId) => s.space?.[civId] ?? { colonies: [], project: null, done: [] };
const spaceW = (s, civId) => { s.space ??= {}; return (s.space[civId] ??= { colonies: [], project: null, done: [] }); };
const alive = (s) => Object.values(s.civilizations).filter(c => c.alive);
const owned = (s, civId) => Object.values(s.territories).filter(t => t.owner === civId);
const atWar = (s, a, b) => s.diplomacy[pairKey(a, b)]?.status === 'war';
const rel = (s, a, b) => (s.diplomacy[pairKey(a, b)] ??= { status: 'peace', opinion: 0, trade: false, since: s.turn });

/** Nations holding a track's technology, and those of them without its counter. */
export function trackHolders(s, track) {
  const T = DOOM_TRACKS[track]; const holders = [], unprotected = [];
  for (const c of alive(s)) {
    if (!T.techs.some(t => knows(s, c.id, t))) continue;
    holders.push(c.id); if (!knows(s, c.id, T.counter) && !(track === 'ai' && c.isMachine)) unprotected.push(c.id);
  }
  return { holders, unprotected };
}
/** Per-turn pressure on the clock (positive pushes toward midnight). */
export function clockDrift(s) {
  const D = doomOf(s); let rise = 0; const parts = {};
  const nations = Math.max(1, alive(s).filter(c => !c.isTribe).length);
  for (const k of Object.keys(DOOM_TRACKS)) {
    const { unprotected } = trackHolders(s, k);
    // a lone holder already matters; the whole world holding it unguarded is the maximum
    const share = unprotected.length ? Math.max(Math.min(1, unprotected.length / nations), Math.min(0.35, 0.12 * unprotected.length)) : 0;
    const v = DOOM.trackMax * Math.sqrt(share) * (D.treaties[k] ? DOOM.treatyMult : 1);
    parts[k] = v; rise += v;
  }
  const counters = alive(s).filter(c => !c.isTribe && Object.values(DOOM_TRACKS).some(T => knows(s, c.id, T.counter))).length;
  const assembly = Object.values(s.organisations || {}).some(g => g.kind === 'world');
  const fall = DOOM.decay + D.clock * DOOM.decayPct + DOOM.counterMax * Math.sqrt(counters / nations) + (assembly ? DOOM.assemblyFall : 0);
  return { rise, fall, net: rise - fall, parts };
}
export const hasLaunchComplex = (s, civId) => Object.values(s.cities).some(c => !c.ruins && c.buildings.includes('launch_complex') && s.territories[c.territoryId]?.owner === civId);
const hasBody = (s, civId, body) => spaceOf(s, civId).colonies.some(c => c.body === body);
const arrived = (s, civId, body) => spaceOf(s, civId).colonies.some(c => c.body === body && c.arriveTurn <= s.turn);
/** Which strike a nation would use: orbital (no fallout) if it can, else fusion warheads. */
export function strikeWeapon(s, civId) {
  if (knows(s, civId, 'orbital_bombardment') && arrived(s, civId, 'orbit')) return 'orbital_bombardment';
  if (knows(s, civId, 'fusion_warheads')) return 'fusion_warheads';
  return null;
}
export const offWorld = (s, civId) => spaceOf(s, civId).colonies.filter(c => c.arriveTurn <= s.turn && SPACE.survivesExtinction(c.body));

/* ---------- orders ---------- */
export const FUTURE_ORDERS = { launch_colony: 2, build_megaproject: 2, sponsor_treaty: 1, wmd_strike: 4, cyber_strike: 1, proxy_arms: 1, kinetic_strike: 4 };
export function futureCost(s, o) {
  switch (o.type) {
    case 'launch_colony': {
      const b = SPACE_BODY_BY_ID[o.bodyId]; if (!b) return {};
      const pct = civMods(s, o.civId).launchPct || 0; const m = Math.max(0.25, 1 + pct / 100);
      const out = {}; for (const [k, v] of Object.entries(b.cost)) out[k] = k === 'manpower' ? v : Math.round(v * m); return out;
    }
    case 'build_megaproject': return { ...(MEGAPROJECT_BY_ID[o.projectId]?.cost || {}) };
    case 'sponsor_treaty': return { ...DOOM.treaty.cost };
    case 'wmd_strike': return { ...DOOM.strike.cost };
    case 'cyber_strike': return { ...DOOM.cyber.cost };
    case 'proxy_arms': return { ...DOOM.proxy.cost };
    case 'kinetic_strike': return { ...DOOM.kinetic.cost };
    default: return {};
  }
}
export function validateFuture(s, o, civ, dup) {
  if (!civ?.alive) return 'Your civilization is no longer active';
  switch (o.type) {
    case 'launch_colony': {
      const b = SPACE_BODY_BY_ID[o.bodyId]; if (!b) return 'Unknown destination';
      if (!knows(s, o.civId, b.requires)) return `Requires ${TECH_BY_ID[b.requires].name}`;
      if (!hasLaunchComplex(s, o.civId)) return 'Build a Launch Complex in one of your cities first';
      if (!b.station && !arrived(s, o.civId, 'orbit')) return 'Put a Low Orbit Station in orbit first';
      if (hasBody(s, o.civId, b.id)) return 'You already have an outpost there';
      return dup(p => p.bodyId === b.id) ? 'Already ordered' : true;
    }
    case 'build_megaproject': {
      const p = MEGAPROJECT_BY_ID[o.projectId]; if (!p) return 'Unknown megaproject';
      const miss = p.requires.find(t => !knows(s, o.civId, t)); if (miss) return `Requires ${TECH_BY_ID[miss].name}`;
      const S = spaceOf(s, o.civId);
      if (S.done.includes(p.id)) return 'Already built';
      if (S.project) return `Already building the ${MEGAPROJECT_BY_ID[S.project.id].name}`;
      if (!hasLaunchComplex(s, o.civId) && p.id !== 'global_mind') return 'Needs a Launch Complex';
      if (p.ark && !SPACE_BODIES.some(b => b.interstellar && !hasBody(s, o.civId, b.id))) return 'Your people already settle every known star';
      return dup(() => true) ? 'One megaproject at a time' : true;
    }
    case 'sponsor_treaty': {
      const T = DOOM_TRACKS[o.track]; if (!T) return 'Unknown treaty';
      if (!knows(s, o.civId, T.counter)) return `Requires ${TECH_BY_ID[T.counter].name}`;
      if (!Object.values(s.organisations || {}).some(g => g.kind === 'world' && g.members.includes(o.civId))) return 'Only a member of the World Assembly can sponsor a treaty';
      if (doomOf(s).treaties[o.track]) return 'That treaty is already in force';
      return dup(p => p.track === o.track) ? 'Already ordered' : true;
    }
    case 'wmd_strike': {
      const w = strikeWeapon(s, o.civId); if (!w) return 'Requires Fusion Warheads or Orbital Bombardment';
      const t = s.territories[o.territoryId]; if (!t?.owner || !s.civilizations?.[t.owner]?.alive) return 'Choose territory held by a living enemy nation';
      if (!atWar(s, o.civId, t.owner)) return 'You can only strike a nation you are at war with';
      const last = doomOf(s).lastStrike[o.civId];
      if (last != null && s.turn - last < DOOM.strike.cooldown) return `Your arsenal is ready again on turn ${last + DOOM.strike.cooldown}`;
      return dup(() => true) ? 'One strike a turn' : true;
    }
    case 'cyber_strike': {
      if (!knows(s, o.civId, 'computers')) return 'Requires Computers';
      const target = s.civilizations[o.targetCivId];
      if (!target || !target.alive || target.id === o.civId) return 'Unknown target nation';
      const last = doomOf(s).lastCyber?.[o.civId];
      if (last != null && s.turn - last < DOOM.cyber.cooldown) return `Cyber ops ready on turn ${last + DOOM.cyber.cooldown}`;
      return dup(p => p.type === 'cyber_strike') ? 'One cyber operation per turn' : true;
    }
    case 'proxy_arms': {
      if (!knows(s, o.civId, 'mass_media')) return 'Requires Mass Media';
      const target = s.civilizations[o.targetCivId];
      if (!target || !target.alive || target.id === o.civId) return 'Unknown recipient nation';
      if (atWar(s, o.civId, target.id)) return 'Cannot ship proxy arms to an active enemy';
      const last = doomOf(s).lastProxy?.[o.civId];
      if (last != null && s.turn - last < DOOM.proxy.cooldown) return `Next proxy shipment ready on turn ${last + DOOM.proxy.cooldown}`;
      return dup(p => p.type === 'proxy_arms') ? 'One proxy arms transfer per turn' : true;
    }
    case 'kinetic_strike': {
      if (!knows(s, o.civId, 'orbital_mechanics') || !arrived(s, o.civId, 'orbit')) return 'Requires a Low Orbit Station';
      const t = s.territories[o.territoryId]; if (!t?.owner || !s.civilizations?.[t.owner]?.alive) return 'Choose territory held by a living enemy nation';
      if (!atWar(s, o.civId, t.owner)) return 'You can only strike a nation you are at war with';
      const last = doomOf(s).lastKinetic?.[o.civId];
      if (last != null && s.turn - last < DOOM.kinetic.cooldown) return `Orbital rods reload on turn ${last + DOOM.kinetic.cooldown}`;
      return dup(p => p.type === 'kinetic_strike') ? 'One orbital strike per turn' : true;
    }
  }
  return 'Unknown order';
}
export function applyFuture(s, o, ctx) {
  const civ = s.civilizations[o.civId];
  switch (o.type) {
    case 'launch_colony': {
      const b = SPACE_BODY_BY_ID[o.bodyId];
      spaceW(s, o.civId).colonies.push({ body: b.id, level: 1, launchTurn: s.turn, arriveTurn: s.turn + b.voyage });
      ctx.news({ kind: 'space', text: `${civ.displayName} launch${civ.isPlayer ? '' : 'es'} a mission to ${b.ring === 'Interstellar' ? b.name : b.ring}: ${b.name}. Arrival in ${b.voyage} turn${b.voyage > 1 ? 's' : ''}.`, civIds: [civ.id], importance: civ.isPlayer ? 2 : (b.interstellar ? 1 : 0) });
      break;
    }
    case 'build_megaproject': {
      const p = MEGAPROJECT_BY_ID[o.projectId];
      spaceW(s, o.civId).project = { id: p.id, turnsLeft: p.turns, total: p.turns };
      ctx.news({ kind: 'space', text: `${civ.displayName} begin${civ.isPlayer ? '' : 's'} the ${p.name}.`, civIds: [civ.id], importance: civ.isPlayer ? 2 : 1 });
      break;
    }
    case 'sponsor_treaty': {
      const D = doomW(s); D.treaties[o.track] = s.turn; D.clock = clamp(D.clock + DOOM.treaty.clock, 0, DOOM.midnight);
      ctx.news({ kind: 'doom', text: `The World Assembly signs the ${DOOM_TRACKS[o.track].name} Treaty, sponsored by ${civ.displayName}. The Doomsday Clock steps back.`, civIds: alive(s).map(c => c.id), importance: 2 });
      break;
    }
    case 'wmd_strike': {
      const w = strikeWeapon(s, o.civId); const t = s.territories[o.territoryId]; const victim = s.civilizations[t.owner];
      strike(s, t.id, w, ctx.news, o.civId);
      const D = doomW(s); D.lastStrike[o.civId] = s.turn; D.clock = clamp(D.clock + DOOM.strikeClock[w] * (D.treaties.wmd ? 1.5 : 1), 0, DOOM.midnight);
      D.struckBy = { ...(D.struckBy || {}), [victim.id]: { by: o.civId, turn: s.turn } };
      for (const c of alive(s)) if (c.id !== o.civId) { const r = rel(s, o.civId, c.id); r.opinion = clamp((r.opinion || 0) + DOOM.strike.opinion * (D.treaties.wmd ? 2 : 1), -100, 100); }
      const wa = Object.values(s.organisations || {}).find(g => g.kind === 'world');
      if (wa?.members.includes(o.civId)) { s.resources[o.civId].influence = Math.max(0, s.resources[o.civId].influence - DOOM.strike.condemnInfluence); ctx.news({ kind: 'diplomacy', text: `The World Assembly condemns ${civ.displayName} for the use of weapons of mass destruction.`, civIds: [civ.id], importance: 2, public: true }); }
      break;
    }
    case 'cyber_strike': {
      const target = s.civilizations[o.targetCivId];
      const D = doomW(s);
      D.lastCyber = { ...(D.lastCyber || {}), [o.civId]: s.turn };
      D.clock = clamp(D.clock + DOOM.cyber.clock, 0, DOOM.midnight);
      if (s.research[target.id]) s.research[target.id].progress = Math.max(0, (s.research[target.id].progress || 0) * 0.7);
      target.cyberDisruptedUntil = s.turn + DOOM.cyber.turns;
      const r = rel(s, o.civId, target.id); r.opinion = clamp((r.opinion || 0) + DOOM.cyber.opinion, -100, 100);
      ctx.news({ kind: 'war', text: `Cyber & electronic warfare disrupts ${target.displayName}'s networks and research (${DOOM.cyber.turns} turns).`, civIds: [o.civId, target.id], importance: 1 });
      break;
    }
    case 'proxy_arms': {
      const target = s.civilizations[o.targetCivId];
      const D = doomW(s);
      D.lastProxy = { ...(D.lastProxy || {}), [o.civId]: s.turn };
      D.clock = clamp(D.clock + DOOM.proxy.clock, 0, DOOM.midnight);
      if (s.resources[target.id]) {
        s.resources[target.id].gold = (s.resources[target.id].gold || 0) + DOOM.proxy.grantGold;
        s.resources[target.id].manpower = (s.resources[target.id].manpower || 0) + DOOM.proxy.grantManpower;
      }
      const r = rel(s, o.civId, target.id); r.opinion = clamp((r.opinion || 0) + DOOM.proxy.opinion, -100, 100);
      ctx.news({ kind: 'diplomacy', text: `${civ.displayName} sends covert proxy arms and funding to ${target.displayName}.`, civIds: [o.civId, target.id], importance: 1, public: false });
      break;
    }
    case 'kinetic_strike': {
      const t = s.territories[o.territoryId]; const victim = s.civilizations[t.owner];
      const city = s.cities[t.id];
      const hasSam = (city?.garrison?.sam_battery || 0) > 0 || Object.values(s.armies).some(a => a.territoryId === t.id && a.owner === t.owner && (a.units?.sam_battery || 0) > 0);
      const mult = (knows(s, t.owner, 'planetary_shield') ? 0.35 : 1) * (hasSam ? 0.7 : 1);
      t.pop = Math.max(0.3, t.pop * (1 - DOOM.kinetic.popLoss * mult));
      t.devastation = Math.min(100, (t.devastation || 0) + DOOM.kinetic.devastation * mult);
      if (city && !city.ruins) { city.walls = Math.max(0, (city.walls || 0) - 2); city.damage = Math.min(100, (city.damage || 0) + 45 * mult); }
      for (const a of Object.values(s.armies)) if (a.territoryId === t.id && a.owner === t.owner) {
        for (const [u, n] of Object.entries(a.units)) { const left = Math.floor(n * (1 - DOOM.kinetic.armyLoss * mult)); if (left > 0) a.units[u] = left; else delete a.units[u]; }
      }
      const D = doomW(s);
      D.lastKinetic = { ...(D.lastKinetic || {}), [o.civId]: s.turn };
      D.clock = clamp(D.clock + DOOM.kinetic.clock, 0, DOOM.midnight);
      const r = rel(s, o.civId, victim.id); r.opinion = clamp((r.opinion || 0) + DOOM.kinetic.opinion, -100, 100);
      ctx.news({ kind: 'war', text: `Kinetic orbital rods strike ${city?.name ?? terr(t.id).name} (${victim.displayName}), shattering fortifications without fallout.`, civIds: [o.civId, victim.id], importance: 2 });
      break;
    }
  }
}
/** A WMD strike (or a catastrophe's warhead) on one territory. */
function strike(s, tid, weapon, news, by = null, releaseGeneral = null) {
  const t = s.territories[tid]; const owner = t.owner; const mt = terr(tid);
  const hasSam = owner && (((s.cities[tid]?.garrison?.sam_battery || 0) + (s.cities[tid]?.garrison?.aa_battery || 0)) > 0 || Object.values(s.armies).some(a => a.territoryId === tid && a.owner === owner && ((a.units?.sam_battery || 0) + (a.units?.aa_battery || 0)) > 0));
  const m = (owner && knows(s, owner, 'planetary_shield') ? DOOM.strike.shieldMult : 1) * (hasSam ? 0.65 : 1);
  t.pop = Math.max(0.3, t.pop * (1 - DOOM.strike.popLoss * m));
  t.devastation = Math.min(100, (t.devastation || 0) + DOOM.strike.devastation * m * (weapon === 'orbital_bombardment' ? 0.4 : 1));
  const city = s.cities[tid];
  if (city && !city.ruins) {
    city.damage = Math.min(100, (city.damage || 0) + 80 * m);
    const lose = Math.round(city.buildings.length * 0.5 * m); city.buildings.splice(0, lose);
    if (city.garrison) for (const u of Object.keys(city.garrison)) { city.garrison[u] = Math.floor(city.garrison[u] * (1 - DOOM.strike.armyLoss * m)); if (city.garrison[u] <= 0) delete city.garrison[u]; }
    if (city.damage >= 100 && m === 1) { city.ruins = true; city.buildings = []; city.walls = 0; }
  }
  for (const a of Object.values(s.armies)) if (a.territoryId === tid) for (const u of Object.keys(a.units)) { a.units[u] = Math.floor(a.units[u] * (1 - DOOM.strike.armyLoss * m)); if (a.units[u] <= 0) delete a.units[u]; }
  for (const a of Object.values(s.armies)) if (a.territoryId === tid && !Object.keys(a.units).length) { if (a.generalId && s.greatPeople[a.generalId]) { const g = s.greatPeople[a.generalId]; g.role = 'none'; g.assignment = null; } delete s.armies[a.id]; }
  const who = by ? s.civilizations[by] : null;
  const what = weapon === 'orbital_bombardment' ? 'Kinetic rods fall from orbit on' : 'A fusion warhead strikes';
  news({ kind: 'doom', text: `${who ? `${who.displayName}: ` : ''}${what} ${city?.name ?? mt.name}${owner ? ` (${s.civilizations[owner].displayName})` : ''}.${m < 1 ? ' The planetary shield takes most of the blow.' : ''}`, civIds: [by, owner].filter(Boolean), territoryId: tid, importance: s.civilizations[owner]?.isPlayer || who?.isPlayer ? 3 : 2 });
}

/* ---------- research hook: Future Tech is repeatable ---------- */
/** Research needed for a tech (0.15): its listed cost, rising KNOWN_STEP for every tech of the same era already
 *  known — so collecting an era's bonuses makes the rest of it dearer, and racing to the breakthrough stays cheap. */
export const KNOWN_STEP = 0.015;
const ERA_OF = {}; for (const t of TECHS) ERA_OF[t.id] = t.era;
const _eraCounts = new WeakMap(); // known array -> { n, counts by era }
function knownPerEra(known) {
  let e = _eraCounts.get(known);
  if (!e || e.n !== known.length) { const counts = {}; for (const k of known) { const era = ERA_OF[k]; if (era) counts[era] = (counts[era] || 0) + 1; } e = { n: known.length, counts }; _eraCounts.set(known, e); }
  return e.counts;
}
export const techCost = (s, civId, tech) => {
  if (tech.repeatable) return futureTechCost(s.research[civId]?.futureLevel || 0);
  if (!tech.cost) return 0;
  const known = s.research[civId]?.known; const n = known ? (knownPerEra(known)[tech.era] || 0) : 0;
  return Math.round(tech.cost * (1 + KNOWN_STEP * n));
};
export function onTechLearned(s, civId, tech) {
  if (tech.id === 'fusion_warheads') s.civilizations[civId].nuclear = true; // the deterrent comes with the bomb
}

/* ---------- per-turn ---------- */
export function futureUpdates(s, r, news, { destroyCiv, spawnArmy }) {
  const anyFuture = alive(s).some(c => c.eraId === 'future') || s.doomsday || s.space;
  if (!anyFuture) return;
  const D = doomW(s);
  for (const c of alive(s)) if (!c.nuclear && knows(s, c.id, 'fusion_warheads')) c.nuclear = true; // the bomb is its own deterrent
  spaceProgramme(s, news);
  // new holders of a doomsday technology make the world jump
  D.unprot ??= {};
  for (const k of Object.keys(DOOM_TRACKS)) {
    const { holders, unprotected } = trackHolders(s, k);
    // proliferation: the first holder shocks the world; every unguarded copy adds to the fear
    const jump = (!(D.holders[k] > 0) && holders.length ? DOOM.researchJump : 0) + DOOM.spreadJump * Math.max(0, unprotected.length - (D.unprot[k] || 0));
    if (jump) D.clock = clamp(D.clock + jump * Math.max(0.2, 1 - D.clock / 120), 0, DOOM.midnight);
    D.unprot[k] = unprotected.length;
    if (holders.length > (D.holders[k] || 0)) {
      if ((D.holders[k] || 0) === 0) news({ kind: 'doom', text: `${DOOM_TRACKS[k].icon} ${s.civilizations[holders[0]].displayName} master${s.civilizations[holders[0]].isPlayer ? '' : 's'} ${DOOM_TRACKS[k].name}. The Doomsday Clock moves forward.`, civIds: alive(s).map(c => c.id), importance: 2 });
    }
    D.holders[k] = holders.length;
  }
  ongoingCatastrophes(s, r, news, D);
  // the clock
  const drift = clockDrift(s);
  D.clock = clamp(D.clock + drift.net, 0, DOOM.midnight);
  const level = DOOM.warnAt.filter(x => D.clock >= x).length;
  if (level > D.warned) news({ kind: 'doom', text: `THE DOOMSDAY CLOCK: ${minutesToMidnight(D.clock)} minutes to midnight. ${level >= 3 ? 'The end is near. Only colonies beyond Earth will survive midnight.' : level === 2 ? 'Catastrophe is now likely. Research the counter-technologies, sponsor treaties, or reach for the stars.' : 'The world grows dangerous.'}`, civIds: alive(s).map(c => c.id), importance: 3 });
  if (level > D.warned) D.warned = level;
  if (D.clock < DOOM.warnAt[0] - 10) D.warned = 0;
  // catastrophes
  for (const k of Object.keys(DOOM_TRACKS)) {
    const { unprotected } = trackHolders(s, k); if (!unprotected.length) continue;
    const p = DOOM.chanceBase * Math.sqrt(unprotected.length) * (0.25 + Math.pow(D.clock / 50, 2)) * (D.treaties[k] ? 0.5 : 1);
    if (!r.chance(p)) continue;
    catastrophe(s, k, r.pick(unprotected.slice().sort()), r, news, { destroyCiv, spawnArmy });
    D.clock = clamp(D.clock + DOOM.afterCatastrophe, 0, DOOM.midnight);
    D.events.push({ turn: s.turn + 1, track: k });
  }
  if (D.clock >= DOOM.midnight) extinction(s, news, destroyCiv);
}

function spaceProgramme(s, news) {
  for (const [civId, S] of Object.entries(s.space || {})) {
    const c = s.civilizations[civId]; if (!c?.alive) continue;
    for (const col of S.colonies) {
      const b = SPACE_BODY_BY_ID[col.body];
      if (col.arriveTurn === s.turn + 1) news({ kind: 'space', text: `${b.name}: ${c.displayName}${b.station ? '’s station reaches orbit' : '’s colonists land'}.`, civIds: [civId], importance: c.isPlayer ? 3 : (b.interstellar ? 1 : 0) });
      if (col.arriveTurn <= s.turn && col.level < SPACE.maxLevel && s.turn - col.arriveTurn >= SPACE.growTurns * col.level) {
        col.level++;
        if (c.isPlayer) news({ kind: 'space', text: `${b.name} grows (level ${col.level}).`, civIds: [civId], importance: 2 });
      }
    }
    if (S.project && --S.project.turnsLeft <= 0) {
      const p = MEGAPROJECT_BY_ID[S.project.id]; S.done.push(p.id); S.project = null;
      news({ kind: 'space', text: `${c.displayName} complete${c.isPlayer ? '' : 's'} the ${p.name}.`, civIds: [civId], importance: c.isPlayer ? 3 : 1 });
      if (p.ark) {
        const star = SPACE_BODIES.find(b => b.interstellar && !S.colonies.some(x => x.body === b.id));
        if (star) { S.colonies.push({ body: star.id, level: 1, launchTurn: s.turn, arriveTurn: s.turn + 1, ark: true }); news({ kind: 'space', text: `The Generation Ark of ${c.displayName} reaches ${star.name}.`, civIds: [civId], importance: c.isPlayer ? 3 : 1 }); }
      }
    }
  }
}

function capitalOf(s, civId) { const c = s.civilizations[civId]; return c.capitalId && s.territories[c.capitalId]?.owner === civId ? c.capitalId : owned(s, civId)[0]?.id; }
function catastrophe(s, k, origin, r, news, helpers) {
  const c = s.civilizations[origin]; const T = DOOM_TRACKS[k]; const D = doomW(s); const cap = capitalOf(s, origin);
  news({ kind: 'doom', text: `${T.icon} CATASTROPHE — ${T.catastrophe.toUpperCase()} in ${c.displayName}. ${T.text}`, civIds: alive(s).map(x => x.id), territoryId: cap, importance: 3 });
  if (k === 'wmd') {
    const rival = alive(s).filter(x => x.id !== origin && capitalOf(s, x.id)).sort((a, b) => (atWar(s, origin, b.id) - atWar(s, origin, a.id)) || ((s.diplomacy[pairKey(origin, a.id)]?.opinion ?? 0) - (s.diplomacy[pairKey(origin, b.id)]?.opinion ?? 0)) || a.id.localeCompare(b.id))[0];
    if (cap) strike(s, cap, 'fusion_warheads', news);
    if (rival) strike(s, capitalOf(s, rival.id), 'fusion_warheads', news);
    D.winterUntil = s.turn + 1 + DOOM.winter.turns;
  } else if (k === 'plague') {
    D.plague = { tids: cap ? [cap] : [], until: s.turn + 1 + DOOM.plague.turns };
  } else if (k === 'climate') {
    D.climateUntil = s.turn + 1 + DOOM.climate.turns;
  } else if (k === 'nanites') {
    const seed = owned(s, origin).find(t => s.cities[t.id]?.buildings.includes('nanoforge'))?.id ?? cap;
    D.tide = { tids: seed ? [seed] : [], until: s.turn + 1 + DOOM.tide.turns };
    if (seed) waste(s, seed);
  } else if (k === 'vacuum') {
    if (cap) {
      const t = s.territories[cap]; t.pop = Math.max(0.3, t.pop * 0.1); t.devastation = 100;
      const city = s.cities[cap]; if (city) { city.ruins = true; city.buildings = []; city.walls = 0; city.level = 1; }
      for (const n of terr(cap).adj) {
        const nt = s.territories[n];
        const shielded = nt.owner && knows(s, nt.owner, 'containment_fields');
        const loss = shielded ? DOOM.cascade.neighbourLoss * 0.4 : DOOM.cascade.neighbourLoss;
        nt.pop = Math.max(0.3, nt.pop * (1 - loss));
        if (s.cities[n]) s.cities[n].damage = Math.min(100, (s.cities[n].damage || 0) + (shielded ? 15 : 50));
      }
    }
  } else if (k === 'ai') uprising(s, origin, r, news, helpers);
}
function waste(s, tid) {
  const t = s.territories[tid]; t.wasteUntil = s.turn + 1 + DOOM.tide.recover; t.pop = Math.max(0.3, t.pop * 0.3); t.devastation = 100;
  const city = s.cities[tid]; if (city && !city.ruins) { city.ruins = true; city.buildings = []; city.walls = 0; }
}
function ongoingCatastrophes(s, r, news, D) {
  const turn = s.turn + 1;
  for (const t of Object.values(s.territories)) if (t.wasteUntil > turn) t.devastation = 100;
  if (D.plague && D.plague.until > turn) {
    const next = new Set();
    for (const tid of D.plague.tids) {
      const t = s.territories[tid]; if (t.owner && knows(s, t.owner, 'universal_immunisation')) continue;
      t.pop = Math.max(0.3, t.pop * (1 - DOOM.plague.loss)); next.add(tid);
      for (const n of terr(tid).adj) { const o = s.territories[n].owner; if (o && !knows(s, o, 'universal_immunisation') && r.chance(DOOM.plague.spread)) next.add(n); }
    }
    D.plague.tids = [...next].sort();
  } else if (D.plague) { news({ kind: 'doom', text: 'The pandemic burns out.', civIds: alive(s).map(c => c.id), importance: 1 }); D.plague = null; }
  if (D.tide && D.tide.until > turn) {
    const add = [];
    for (const tid of D.tide.tids) for (const n of terr(tid).adj) {
      const nt = s.territories[n]; if (nt.wasteUntil > turn || (nt.owner && knows(s, nt.owner, 'nanite_immune_lattice'))) continue;
      if (r.chance(DOOM.tide.spread)) { waste(s, n); add.push(n); if (nt.owner && s.civilizations[nt.owner].isPlayer) news({ kind: 'doom', text: `The Grey Tide consumes ${terr(n).name}.`, civIds: [nt.owner], territoryId: n, importance: 2 }); break; }
    }
    D.tide.tids = [...new Set([...D.tide.tids, ...add])].sort();
  } else if (D.tide) { news({ kind: 'doom', text: 'The nanite swarm burns itself out. The grey lands will slowly heal.', civIds: alive(s).map(c => c.id), importance: 1 }); D.tide = null; }
  if (D.climateUntil > turn) for (const t of Object.values(s.territories)) if (t.owner && terr(t.id).coastal && !knows(s, t.owner, 'climate_restoration')) t.pop = Math.max(0.3, t.pop * (1 - DOOM.climate.coastLoss));
}
function uprising(s, origin, r, news, { spawnArmy }) {
  const o = s.civilizations[origin]; const lands = owned(s, origin); if (lands.length < 2) return;
  const cap = capitalOf(s, origin);
  const seed = lands.find(t => t.id !== cap && (s.cities[t.id]?.buildings.includes('quantum_vault') || s.cities[t.id]?.buildings.includes('research_lab')))?.id ?? lands.filter(t => t.id !== cap).sort((a, b) => b.pop - a.pop)[0].id;
  const want = Math.max(1, Math.round(lands.length * DOOM.uprising.share));
  const take = [seed]; const seen = new Set(take);
  for (let i = 0; i < take.length && take.length < want; i++) for (const n of terr(take[i]).adj) if (take.length < want && !seen.has(n) && n !== cap && s.territories[n].owner === origin) { seen.add(n); take.push(n); }
  const used = new Set(alive(s).map(c => c.displayName));
  const name = DOOM.machineNames.find(n => !used.has(n)) ?? `Machine Collective ${s.meta.nextIds.civ}`;
  const id = `civ-ai-${String(s.meta.nextIds.civ++).padStart(3, '0')}`;
  const c = makeCiv({ id, displayName: name, cultureId: terr(seed).cultureId, hue: 190, sat: 8, light: 72, rng: r });
  Object.assign(c, { capitalId: seed, foundedTurn: s.turn + 1, eraId: 'future', government: 'synth_collective', isMachine: true, machineUntil: s.turn + 1 + DOOM.uprising.peaceAfter, ideology: 'IDEO_TECHNOCRACY' });
  c.ai.aggression = 1; c.ai.expansion = 1;
  s.civilizations[id] = c;
  s.resources[id] = { food: 600, wood: 400, stone: 800, gold: 2000, influence: 100, manpower: 40 };
  s.research[id] = { known: s.research[origin].known.filter(t => t !== 'alignment_protocols'), current: null, progress: 0, futureLevel: s.research[origin].futureLevel || 0 };
  s.lawsAndDecisions[id] = { laws: [] };
  for (const tid of take) {
    const t = s.territories[tid];
    if (t.governorId && s.greatPeople[t.governorId]) { s.greatPeople[t.governorId].role = 'none'; s.greatPeople[t.governorId].assignment = null; }
    t.owner = id; t.integration = 100; t.governorId = null; t.automation = true; t.colony = undefined;
    const city = s.cities[tid]; if (city) { city.siege = null; city.garrison = { hover_tank: 1, drone_swarm: 1 }; s.production[tid] = { queue: [] }; }
  }
  for (const a of Object.values(s.armies)) if (a.owner === origin && take.includes(a.territoryId)) a.order = null;
  const best = (ids) => ids.find(u => UNIT_BY_ID[u] && s.research[id].known.includes(UNIT_BY_ID[u].requires)) ?? ids[ids.length - 1];
  spawnArmy(s, id, seed, { [best(['assault_walker', 'hover_tank', 'main_battle_tank'])]: 4, [best(['powered_armour', 'mech_infantry'])]: 4 }, 'Awakened Legion');
  const enemies = new Set([origin]);
  for (const tid of take) for (const n of terr(tid).adj) { const ow = s.territories[n].owner; if (ow && ow !== id) enemies.add(ow); }
  for (const e of enemies) { const R = rel(s, id, e); R.status = 'war'; R.opinion = -100; R.since = s.turn + 1; }
  news({ kind: 'war', text: `${name} rises from the machines of ${o.displayName}, seizes ${take.length} territories, and makes war on ${enemies.size} nation${enemies.size > 1 ? 's' : ''}. It will not make peace for ${DOOM.uprising.peaceAfter} turns.`, civIds: [id, ...enemies], territoryId: seed, importance: 3 });
}
function extinction(s, news, destroyCiv) {
  const D = doomW(s); const ex = DOOM.extinction;
  const survivors = alive(s).filter(c => offWorld(s, c.id).length).map(c => c.id);
  const player = s.playerCivilizationId; const playerSurvives = survivors.includes(player);
  news({ kind: 'doom', text: `MIDNIGHT. The Extinction Event. Earth's nations fall in a single season of fire. ${survivors.length ? `${survivors.length} nation${survivors.length > 1 ? 's' : ''} endure${survivors.length > 1 ? '' : 's'} through colonies beyond Earth.` : 'None had reached the stars.'}`, civIds: alive(s).map(c => c.id), importance: 3 });
  for (const c of alive(s)) {
    const lands = owned(s, c.id);
    if (survivors.includes(c.id)) {
      for (const t of lands) { t.pop = Math.max(0.3, t.pop * ex.survivorPop); t.devastation = Math.max(t.devastation || 0, ex.survivorDevastation); if (s.cities[t.id]) s.cities[t.id].damage = Math.max(s.cities[t.id].damage || 0, 60); }
      for (const a of Object.values(s.armies)) if (a.owner === c.id) for (const u of Object.keys(a.units)) a.units[u] = Math.max(1, Math.floor(a.units[u] / 2));
    } else {
      for (const t of lands) { t.owner = null; t.pop = Math.max(0.3, t.pop * 0.1); t.devastation = 100; t.governorId = null; const city = s.cities[t.id]; if (city) { city.ruins = true; city.buildings = []; city.walls = 0; city.garrison = {}; city.siege = null; } }
      destroyCiv(s, c.id, null);
    }
  }
  D.extinct = s.turn + 1; D.clock = ex.resetClock; D.warned = 0; D.plague = null; D.tide = null;
  if (playerSurvives) { D.exodus = s.turn + 1; s.victoryStatus = { outcome: 'undetermined' }; }
  else s.victoryStatus = { outcome: 'extinction', turn: s.turn + 1 };
}

```

---

## FILE 07/16 — `src/sim/military_xp.js`

```js
/**
 * Military Progression, Equipment Upgrades, Veterancy & Soldier-Health Engine (Build 1.1).
 * Modeled after Rome: Total War's iconic unit card system:
 *  - Equipment Tiers 0–3: Standard, Bronze (Tier 1), Silver (Tier 2), Gold (Tier 3) Weapons & Armor.
 *  - Experience Ranks 0–9: 1–3 Bronze Chevrons, 4–6 Silver Chevrons, 7–9 Gold Chevrons.
 *  - Soldier-Health Model: Each unit's living headcount IS its health (e.g., 50% HP = 5,000 / 10,000 men).
 *  - Manpower-Backed Healing: Damaged regiments reinforce in friendly land by drawing directly from manpower.
 *  - Era Warfare Doctrines: Distinct tactical mechanics for Musket Volley, Trench Warfare, and Combined Arms.
 */
import { BUILDING_BY_ID, UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { ensureGoldCommanderSkill } from './war_depth.js';
import { zonesOf } from './sea.js';

export const EQUIP_TIERS = [
  { tier: 0, name: 'Standard', metal: null, atkPct: 0, defPct: 0, costGold: 0 },
  { tier: 1, name: 'Bronze', metal: 'bronze', atkPct: 8, defPct: 8, costGold: 25 },
  { tier: 2, name: 'Silver', metal: 'silver', atkPct: 16, defPct: 16, costGold: 55 },
  { tier: 3, name: 'Gold', metal: 'gold', atkPct: 24, defPct: 24, costGold: 95 },
];

export const RANK_BONUS_PCT = 5; // +5% attack & +5% defense per chevron (up to +45% at 3 Gold Chevrons)

/** Return chevron metadata for an experience rank (0–9, Rome: Total War style). */
export function rankInfo(xp = 0) {
  const rank = Math.max(0, Math.min(9, Math.floor(xp || 0)));
  if (rank === 0) return { rank: 0, metal: null, count: 0, label: 'Recruits', glyph: '' };
  if (rank <= 3) return { rank, metal: 'bronze', count: rank, label: `Bronze Veterans (${rank})`, glyph: '›'.repeat(rank) };
  if (rank <= 6) return { rank, metal: 'silver', count: rank - 3, label: `Silver Veterans (${rank})`, glyph: '»'.repeat(rank - 3) };
  return { rank, metal: 'gold', count: rank - 6, label: `Gold Veterans (${rank})`, glyph: '★'.repeat(rank - 6) };
}

/** Max equipment tier (0–3) a city can forge based on its buildings & nation technologies. */
export function cityEquipTier(state, civId, territoryId) {
  const city = state.cities?.[territoryId];
  const known = state.research?.[civId]?.known || [];
  let tier = 0;
  for (const bId of city?.buildings || []) {
    const t = BUILDING_BY_ID[bId]?.effects?.equipTier || 0;
    if (t > tier) tier = t;
  }
  // High-era metallurgical & weapons tech floor if the city has at least a Barracks or Factory
  const hasMil = (city?.buildings || []).some(b => ['barracks', 'factory', 'smithy', 'armory', 'war_foundry'].includes(b));
  if (hasMil) {
    if (known.includes('steel') || known.includes('combined_arms')) tier = Math.max(tier, 2);
    if (known.includes('nanofabrication') || known.includes('powered_armour') || known.includes('fusion_power')) tier = Math.max(tier, 3);
  }
  return Math.min(3, tier);
}

/** Starting experience rank (0–4) for newly raised troops in a city. */
export function cityStartRank(state, territoryId) {
  const city = state.cities?.[territoryId];
  let rank = 0;
  for (const bId of city?.buildings || []) {
    const r = BUILDING_BY_ID[bId]?.effects?.startRank || 0;
    if (r > rank) rank = r;
  }
  return rank;
}

/** Average health fraction (0..1) of an army across its unit stacks. */
export function armyHealthPct(army) {
  if (!army?.units) return 100;
  let total = 0, weighted = 0;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    const h = army.hp?.[u] ?? 1;
    total += n;
    weighted += n * Math.max(0.05, Math.min(1, h));
  }
  return total ? Math.round((weighted / total) * 100) : 100;
}

/** Average experience rank (0..9) of an army across its unit stacks. */
export function armyAvgRank(army) {
  if (!army?.units) return 0;
  let total = 0, weighted = 0;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    total += n;
    weighted += n * (army.xp?.[u] || 0);
  }
  return total ? Math.floor(weighted / total) : 0;
}

/** Active era warfare doctrine label & combat modifier for a battle. */
export function eraWarfareBonus(state, civId, units, { attacking, vs = null, naval = false, air = false } = {}) {
  if (naval || air) return { pct: 0, label: null };
  const known = state.research?.[civId]?.known || [];
  const has = (pred) => Object.entries(units || {}).some(([u, n]) => n > 0 && pred(UNIT_BY_ID[u] || {}));
  const vsHas = (pred) => Object.entries(vs || {}).some(([u, n]) => n > 0 && pred(UNIT_BY_ID[u] || {}));

  // Modern / Future Combined Arms (infantry + armor + artillery/support)
  if (known.includes('combined_arms')) {
    const inf = has(d => d.ranged || d.role === 'inf');
    const arm = has(d => d.mounted || ['armored_division', 'main_battle_tank', 'hover_tank', 'assault_walker'].includes(d.id));
    const art = has(d => d.siege || d.role === 'support' || d.role === 'art');
    if (inf && arm && art) return { pct: 15, label: 'Combined Arms Doctrine (+15%)' };
  }

  // Industrial Trench Warfare (entrenched defense countered by Tanks or Heavy Artillery)
  if (!attacking && (known.includes('rifling') || known.includes('artillery'))) {
    const enemyTanks = vsHas(d => ['armored_division', 'main_battle_tank', 'hover_tank', 'assault_walker'].includes(d.id));
    const enemyHeavyArt = vsHas(d => (d.siege || 0) >= 14);
    if (!enemyTanks && !enemyHeavyArt) return { pct: 28, label: 'Trench Warfare Entrenchment (+28% def)' };
    if (!enemyTanks && enemyHeavyArt) return { pct: 12, label: 'Trench Line under Barrage (+12% def)' };
    return { pct: 0, label: 'Trenches Breached by Armor' };
  }

  // Renaissance Musket Volley Fire
  if (attacking && known.includes('gunpowder') && has(d => ['musketeers', 'pike_and_shot'].includes(d.id))) {
    return { pct: 12, label: 'Musket Volley Doctrine (+12% atk)' };
  }

  return { pct: 0, label: null };
}

/**
 * Apply proportional soldier-health casualties to an army.
 * If a 10,000-soldier division drops 50% health, it remains alive with 5,000 soldiers (hp = 0.50)
 * instead of vanishing or rounding awkwardly.
 */
export function applyArmyCasualties(army, share) {
  if (!army?.units || !Number.isFinite(share) || share <= 0) return;
  if (!army.hp) army.hp = {};
  const lossFrac = Math.max(0.02, Math.min(0.95, share));
  for (const u of Object.keys(army.units)) {
    const count = army.units[u];
    if (count <= 0) { delete army.units[u]; delete army.hp[u]; continue; }
    const curHp = army.hp[u] ?? 1;
    const totalStrength = count * curHp;
    const remaining = totalStrength * (1 - lossFrac);
    if (remaining < 0.12) {
      delete army.units[u];
      delete army.hp[u];
      if (army.xp) delete army.xp[u];
    } else {
      const newCount = Math.max(1, Math.ceil(remaining));
      army.units[u] = Math.min(count, newCount);
      army.hp[u] = Math.max(0.12, Math.min(1, Number((remaining / army.units[u]).toFixed(3))));
    }
  }
}

/** Grant combat experience (Rome: Total War 0–9 chevrons) to surviving regiments in an army. */
export function grantArmyExperience(army, won, intensity = 1) {
  if (!army?.units) return;
  if (!army.xp) army.xp = {};
  const gain = (won ? 1.0 : 0.45) * Math.max(0.5, Math.min(1.8, intensity));
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    army.xp[u] = Math.min(9, Number(((army.xp[u] || 0) + gain).toFixed(2)));
  }
}

/**
 * Heal/reinforce damaged armies in friendly territory by pulling living soldiers from national manpower.
 * (1.0 manpower unit = 1,000 recruits). Dilutes veteran XP slightly if massive rookie replacements arrive.
 */
export function reinforceArmiesFromManpower(state, menPerUnitFn) {
  for (const army of Object.values(state.armies || {})) {
    if (!army?.hp || !army.units) continue;
    const t = state.territories?.[army.territoryId];
    if (!t || t.owner !== army.owner) continue;
    const city = state.cities?.[army.territoryId];
    if (city?.siege) continue;
    const res = state.resources?.[army.owner];
    if (!res || (res.manpower || 0) <= 0.01) continue;

    const hasBarracks = !!city?.buildings?.includes('barracks');
    const healRate = hasBarracks ? 0.35 : 0.22;

    for (const [u, n] of Object.entries(army.units)) {
      if (n <= 0) continue;
      const curHp = army.hp[u] ?? 1;
      if (curHp >= 0.999) { army.hp[u] = 1; continue; }
      const d = UNIT_BY_ID[u];
      if (!d) continue; if (d.naval && !city?.buildings?.includes('harbor')) continue;
      const menPerUnit = Number(typeof menPerUnitFn === 'function' ? menPerUnitFn(u) : 0);
      if (!Number.isFinite(menPerUnit) || menPerUnit <= 0) continue;

      const missingFrac = 1 - curHp;
      const wantFrac = Math.min(missingFrac, healRate);
      const maxMen = n * menPerUnit;
      const wantMen = maxMen * wantFrac;
      const wantManpower = wantMen / 1000; // 1 manpower = 1,000 soldiers
      const avail = Math.max(0, res.manpower || 0);
      if (avail <= 0.001) break;

      const actualManpower = Math.min(avail, wantManpower);
      const actualFrac = actualManpower / (maxMen / 1000);
      res.manpower = Math.max(0, Number((avail - actualManpower).toFixed(4)));
      const nextHp = Math.min(1, Number((curHp + actualFrac).toFixed(3)));

      // RTW-style retraining: incoming green recruits slightly dilute high veterancy
      if (army.xp?.[u] > 0 && actualFrac > 0) {
        const oldWeight = curHp;
        const newWeight = actualFrac * 0.45; // recruits retain partial unit NCO cohesion
        army.xp[u] = Number(((army.xp[u] * oldWeight) / (oldWeight + newWeight)).toFixed(2));
      }
      army.hp[u] = nextHp;
    }
  }
}

/**
 * Hearts of Iron III-style Encirclement / Out-of-Supply check.
 * A land army in hostile territory with no adjacent friendly/allied land (and no friendly coastal supply)
 * is encircled: -25% combat power and zero manpower reinforcement until relieved.
 */
export function isEncircled(state, army, terrFn) {
  if (!army || !army.territoryId || !terrFn) return false;
  const units = army.units || {};
  const activeUnits = Object.entries(units).filter(([, n]) => n > 0);
  const isFleet = activeUnits.length > 0 && activeUnits.every(([u]) => UNIT_BY_ID[u]?.naval);
  if (isFleet) return false;
  const tid = army.territoryId;
  const t = state.territories?.[tid];
  if (!t) return false;
  const friendlyOwner = (oid) => {
    if (!oid) return false;
    if (oid === army.owner) return true;
    const key = [army.owner, oid].sort().join('|');
    return state.diplomacy?.[key]?.status === 'alliance';
  };
  if ((t.orbitalBlockadeUntil || 0) > (state.turn || 0)) return true;
  if (friendlyOwner(t.owner)) return false;
  const geo = terrFn(tid);
  if (!geo) return false;
  // Adjacent friendly/allied territory maintains supply line
  if ((geo.adj || []).some(nid => friendlyOwner(state.territories?.[nid]?.owner))) return false;
  // Coastal territory stays supplied only by an actual friendly fleet in one of
  // this territory's adjacent sea zones. A remote or empty army is not a supply line.
  if (geo.coastal) {
    const nearbyZones = new Set(zonesOf(tid));
    const hasNearbyFleet = Object.values(state.armies || {}).some(x => {
      if (x.owner !== army.owner || !nearbyZones.has(x.territoryId)) return false;
      const active = Object.entries(x.units || {}).filter(([, n]) => n > 0);
      return active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval);
    });
    if (hasNearbyFleet) return false;
  }
  return true;
}

/** Build 2.9: Advance attached Commander across 10 Ranks (1–5 Silver Stars -> 1–5 Gold Stars). */
export function grantCommanderExperience(state, army, won = true) {
  if (!army?.generalId) return;
  const gp = state.greatPeople?.[army.generalId];
  if (!gp || !gp.alive) return;
  gp.xp = (gp.xp || 0) + (won ? 1.5 : 0.5);
  gp.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(gp.xp / 2)));
  ensureGoldCommanderSkill(gp);
}

```

---

## FILE 08/16 — `src/sim/piracy.js`

```js
/**
 * Honor of Empires — Build 3.5 Era-Evolving Piracy & Raiders
 * Awakens once the world unlocks Sailing, evolves across eras, ties into Trade,
 * Low Stability, War Exhaustion, and Espionage (Sponsor Privateers), and can be
 * suppressed by naval patrols or an Anti-Piracy Charter (re-emerging if order collapses).
 */
import { UNIT_BY_ID } from '../data/rules.js';

const PIRATE_ERAS = {
  ancient:     { name: 'Coastal Sea Raiders',    icon: '🏴‍☠️' },
  bronze:      { name: 'Bronze Sea Peoples',     icon: '🏴‍☠️' },
  iron:        { name: 'Cilician Sea Pirates',   icon: '🏴‍☠️' },
  medieval:    { name: 'Barbary Corsairs',       icon: '🏴‍☠️' },
  renaissance: { name: 'Privateers & Buccaneers',icon: '🏴‍☠️' },
  industrial:  { name: 'Commerce Raiders',       icon: '⚓' },
  modern:      { name: 'Cartel & Cyber-Pirates', icon: '⚠' },
  future:      { name: 'Orbital Void Buccaneers',icon: '🛰' },
};

export function pirateEraInfo(eraId = 'ancient') {
  return PIRATE_ERAS[eraId] || PIRATE_ERAS.ancient;
}

/** Per-turn global piracy update: awakens when >= 2 nations know Sailing; rises with low stability / war exhaustion. */
export function advancePiracy(state, newsFn) {
  const living = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe);
  const sailors = living.filter(c => state.research?.[c.id]?.known?.includes('sailing')).length;
  state.piracy ??= { active: false, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  if (sailors < 2 && !state.piracy.active) return;

  const era = (state.calendar?.worldEra ?? state.calendar?.eraId) || 'ancient';
  const info = pirateEraInfo(era);
  if (!state.piracy.active) {
    state.piracy.active = true;
    newsFn?.({ kind: 'event', text: `${info.icon} ${info.name} have emerged along the world's sea lanes as maritime trade expands!`, civIds: living.map(c => c.id), importance: 2 });
  }

  const fleetsByCiv = new Map();
  for (const a of Object.values(state.armies || {})) {
    const active = Object.entries(a.units || {}).filter(([, n]) => n > 0);
    if (a.territoryId?.startsWith('z') && active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval)) {
      fleetsByCiv.set(a.owner, (fleetsByCiv.get(a.owner) || 0) + 1);
    }
  }
  let globalSum = 0;
  for (const civ of living) {
    const id = civ.id;
    let chartered = (state.piracy.charteredUntil?.[id] || 0) > (state.turn || 0);
    const hasArsenal = civ.people === 'Coastal People';
    const fleets = fleetsByCiv.get(id) || 0;
    const stab = civ.stability ?? 70;
    const we = civ.warExhaustion || 0;
    let lv = state.piracy.byCiv[id] || 0;

    // Pressure increases from low stability, high war exhaustion, or unpatrolled waters
    let delta = 0;
    if (stab < 45) delta += 6;
    if (we > 50) delta += 5;
    if (fleets === 0 && state.research?.[id]?.known?.includes('sailing')) delta += 3;
    // Suppressed by fleets, Coastal Grand Arsenal, or Anti-Piracy Charter
    delta -= fleets * 4 + (hasArsenal ? 5 : 0) + (chartered ? 12 : 0);

    lv = Math.max(0, Math.min(100, lv + delta));
    // Build 3.7: Wealthy AI nations actively enact Anti-Piracy Charters when piracy pressures their lanes
    if (!civ.isPlayer && !chartered && lv >= 28 && state.resources?.[id]) {
      const r = state.resources[id];
      const econOrDip = civ.aiArchetype === 'economic' || civ.aiArchetype === 'diplomatic';
      if ((r.gold || 0) >= (econOrDip ? 1200 : 2800) && (r.influence || 0) >= 15) {
        enactAntiPiracyCharter(state, id, null);
        lv = state.piracy.byCiv[id] || 0;
      }
    }
    state.piracy.byCiv[id] = Math.round(lv);
    globalSum += lv;

    // Skim gold from piracy if active (> 25)
    if (lv >= 25 && state.resources?.[id]) {
      const loss = Math.min(state.resources[id].gold || 0, Math.round(lv * 0.35));
      if (loss > 0) state.resources[id].gold = Math.round((state.resources[id].gold - loss) * 10) / 10;
      if (civ.isPlayer && lv >= 45 && (state.turn || 0) % 5 === 0) {
        newsFn?.({ kind: 'economy', text: `${info.icon} ${info.name} plundered ${loss} gold from your trade lanes! Patrol sea zones or enact an Anti-Piracy Charter.`, civIds: [id], importance: 2 });
      }
    }
  }
  state.piracy.globalLevel = living.length ? Math.round(globalSum / living.length) : 0;
  // Build 3.7: Piracy subsides when world naval patrols & charters suppress global pressure to near-zero
  if (state.piracy.active && state.piracy.globalLevel <= 2 && (state.turn || 0) > 10) {
    state.piracy.active = false;
  }
}

/** 1-tap Anti-Piracy Charter (suppresses piracy for 15 turns via commitImmediate). */
export function enactAntiPiracyCharter(state, civId, newsFn) {  const res = state.resources?.[civId];
  if (!state.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (!res || (res.gold || 0) < 90 || (res.influence || 0) < 12) {
    return { ok: false, reason: 'Need 90 Gold and 12 Influence to enact an Anti-Piracy Charter.' };
  }
  res.gold -= 90;
  res.influence -= 12;
  state.piracy ??= { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  state.piracy.charteredUntil[civId] = (state.turn || 0) + 15;
  state.piracy.byCiv[civId] = Math.max(0, (state.piracy.byCiv[civId] || 0) - 45);
  const info = pirateEraInfo((state.calendar?.worldEra ?? state.calendar?.eraId));
  newsFn?.({ kind: 'diplomacy', text: `${state.civilizations[civId]?.displayName} enacted an Anti-Piracy Charter, sweeping ${info.name} from their waters for 15 turns.`, civIds: [civId], importance: 2, public: true });
  return { ok: true, summary: `Anti-Piracy Charter enacted: ${info.name} suppressed for 15 turns.` };
}

/** Covert Op hook: Sponsor Privateers against a rival nation. */
export function sponsorPrivateersOn(state, targetCivId, newsFn) {
  const target = state.civilizations?.[targetCivId];
  if (!target?.alive) return { ok: false, reason: 'Target nation is no longer active.' };
  state.piracy ??= { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  state.piracy.active = true;
  state.piracy.byCiv[targetCivId] = Math.min(100, (state.piracy.byCiv[targetCivId] || 0) + 38);
  const info = pirateEraInfo((state.calendar?.worldEra ?? state.calendar?.eraId));
  const summary = `${info.name} have surged along ${target.displayName}'s trade routes.`;
  newsFn?.({ kind: 'event', text: `${info.icon} Covertly funded ${summary}`, civIds: [targetCivId], importance: 2 });
  return { ok: true, summary };
}

```

---

## FILE 09/16 — `src/sim/roadnet.js`

```js
/** The hidden road network (Core Build 0.17): a path between the city sites of every two neighbouring territories.
 *  Nothing here is drawn on its own; the map shows a path once roads are built at both ends, and land trade, marches and
 *  rail lines follow it. Data: src/data/roads.mjs (tools/build_roads.py). */
import { ROADS, roadPoints } from '../data/roads.js';

function chaikin(P, n = 2) {
  for (let k = 0; k < n && P.length > 2; k++) {
    const Q = [P[0]];
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
    Q.push(P[P.length - 1]); P = Q;
  }
  return P;
}
const LINES = new Map();   // "a|b" (as built) -> { pts, ferry }
const NEIGH = new Map();   // id -> [neighbour ids with a path]
for (const r of ROADS) {
  const raw = roadPoints(r), pts = r.n || r.f ? raw : chaikin(raw, 2);
  LINES.set(`${r.a}|${r.b}`, { pts, ferry: !!r.f });
  (NEIGH.get(r.a) ?? NEIGH.set(r.a, []).get(r.a)).push(r.b); (NEIGH.get(r.b) ?? NEIGH.set(r.b, []).get(r.b)).push(r.a);
}
export const ROAD_COUNT = ROADS.length;
/** The path from city a to city b as [[x, y], ...] (a's end first), or null when they are not neighbours. */
export function roadLine(a, b) {
  let e = LINES.get(`${a}|${b}`); if (e) return e;
  e = LINES.get(`${b}|${a}`); if (!e) return null;
  const r = { pts: e.pts.slice().reverse(), ferry: e.ferry }; LINES.set(`${a}|${b}`, r); return r;
}
export const roadNeighbours = (id) => NEIGH.get(id) ?? [];
/** A chain of territory ids as one polyline of map points, following the road paths where they exist. `at(id)` gives a city site. */
export function followRoads(ids, at) {
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    const L = i ? roadLine(ids[i - 1], ids[i]) : null;
    if (L) { for (let k = out.length ? 1 : 0; k < L.pts.length; k++) out.push({ x: L.pts[k][0], y: L.pts[k][1] }); }
    else { const p = at(ids[i]); if (p) out.push({ x: p.x, y: p.y }); }
  }
  return out;
}

```

---

## FILE 10/16 — `src/sim/sea.js`

```js
/**
 * Sea movement on Gemini's sea zones (Order 3 prototype, remapped to map v3).
 * CEO rules (SEA_MOVEMENT_RULES.md): fleets sit only in sea zones or in ports; troops embark and
 * land on any coast. In this build a port is a city with a Harbor.
 *   Coastal zones: open from Sailing (Coastal People: canoes from the start).
 *   Deep zones: open with Ocean Navigation (Renaissance, a later build); Coastal People's
 *   wayfinders may cross deep water once they know Sailing.
 * Zone ids start with 'Z'; territory ids are numeric strings, so the two never collide.
 */
import { SEA_ZONES, TERRITORY_ZONES } from '../data/sea_zones.js';
import { PEOPLES } from '../data/rules.js';
import { MAP, terr } from './world.js';

export const ZONES = new Map(SEA_ZONES.map(z => [z.id, z]));
export const isZone = (id) => typeof id === 'string' && id.charCodeAt(0) === 90; // 'Z'
export const zonesOf = (tid) => TERRITORY_ZONES[tid] || [];
export const hasSeaAccess = (tid) => zonesOf(tid).length > 0;

const knows = (state, civId, t) => !!state.research[civId]?.known.includes(t);
const people = (state, civId) => PEOPLES[state.civilizations[civId]?.people]?.effects || {};
/** May this nation's troops take to the water at all? */
export const canEmbark = (state, civId) => knows(state, civId, 'sailing') || knows(state, civId, 'sailing_coastal');
/** May its ships enter deep (ocean) zones? */
export const canSailDeep = (state, civId) => knows(state, civId, 'ocean_navigation') || (!!people(state, civId).seafaring && knows(state, civId, 'sailing'));
/** Zones a troop voyage may cross in one turn. */
export function voyageRange(state, civId) {
  return 3 + ['trade_networks', 'shipbuilding', 'ocean_navigation', 'cartography'].filter(t => knows(state, civId, t)).length + (people(state, civId).seafaring ? 1 : 0);
}
export const zoneOk = (z, deep) => !!z && (z.kind === 'coastal' || deep);

/** Coastal territories reachable from tid by a voyage of at most `range` zones (geography only, cached). */
const voyageCache = new Map();
export function voyageTargets(tid, range, deep) {
  const key = `${tid}|${range}|${deep ? 1 : 0}`;
  if (voyageCache.has(key)) return voyageCache.get(key);
  const out = new Set();
  const start = zonesOf(tid).filter(z => zoneOk(ZONES.get(z), deep));
  const dist = new Map(start.map(z => [z, 1])); const q = [...start];
  while (q.length) {
    const z = q.shift(); const d = dist.get(z); const Z = ZONES.get(z);
    for (const t of Z.land) if (t !== tid) out.add(t);
    if (d >= range) continue;
    for (const n of Z.nb) if (!dist.has(n) && zoneOk(ZONES.get(n), deep)) { dist.set(n, d + 1); q.push(n); }
  }
  const list = [...out];
  voyageCache.set(key, list);
  return list;
}
/** Zone path for a voyage from a to b avoiding blocked zones; null if none within range. */
export function voyagePath(a, b, range, deep, blocked = () => false) {
  const goals = new Set(zonesOf(b));
  const start = zonesOf(a).filter(z => zoneOk(ZONES.get(z), deep) && !blocked(z));
  const prev = new Map(start.map(z => [z, null])); let frontier = start;
  for (let d = 1; d <= range && frontier.length; d++) {
    const nf = [];
    for (const z of frontier) {
      if (goals.has(z)) { const p = [z]; let c = prev.get(z); while (c) { p.unshift(c); c = prev.get(c); } return p; }
      for (const n of ZONES.get(z).nb) if (!prev.has(n) && zoneOk(ZONES.get(n), deep) && !blocked(n)) { prev.set(n, z); nf.push(n); }
    }
    frontier = nf;
  }
  return null;
}

/** Fleet graph neighbours: zone↔zone, zone↔port (a Harbor city of the owner or an ally). */
export function fleetNeighbors(state, civId, id, isFriendlyPort) {
  const deep = canSailDeep(state, civId);
  if (!isZone(id)) return zonesOf(id).filter(z => zoneOk(ZONES.get(z), deep));
  const Z = ZONES.get(id); if (!Z) return [];
  const out = Z.nb.filter(n => zoneOk(ZONES.get(n), deep));
  for (const t of Z.land) if (isFriendlyPort(t)) out.push(t);
  return out;
}
export function findFleetRoute(state, civId, from, to, isFriendlyPort) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]); const q = [from];
  while (q.length) {
    const x = q.shift();
    for (const n of fleetNeighbors(state, civId, x, isFriendlyPort)) {
      if (prev.has(n)) continue;
      prev.set(n, x);
      if (n === to) { const p = [n]; let c = x; while (c) { p.unshift(c); c = prev.get(c); } return p; }
      q.push(n);
    }
  }
  return null;
}

/** Display name for a zone: the waters off its largest coast, or the open sea near it. */
const nameCache = new Map();
export function zoneName(id) {
  if (nameCache.has(id)) return nameCache.get(id);
  const Z = ZONES.get(id); let n = 'Open sea';
  if (Z?.name) n = Z.name;
  else if (Z) {
    const land = Z.land.map(t => terr(t)).filter(Boolean).sort((a, b) => b.area - a.area)[0];
    if (land) n = Z.kind === 'deep' ? `Open sea off ${land.name}` : `Waters off ${land.name}`;
    else {
      let best = null, bd = Infinity;
      for (const tid of MAP.ids) { const t = terr(tid); if (!t.coastal) continue; const d = Math.hypot(t.lx - Z.cx, t.ly - Z.cy); if (d < bd) { bd = d; best = t; } }
      n = best ? `Open sea near ${best.name}` : 'Open sea';
    }
  }
  nameCache.set(id, n); return n;
}
export const placeName = (state, id) => isZone(id) ? zoneName(id) : (state.cities[id]?.name ?? terr(id)?.name ?? id);
export const pointOf = (id) => { if (isZone(id)) { const z = ZONES.get(id); return z ? { x: z.cx, y: z.cy } : null; } const t = terr(id); return t ? { x: t.lx, y: t.ly } : null; };

```

---

## FILE 11/16 — `src/sim/systems.js`

```js
import { applyVictoryCheck, victoryRace } from './victory.js';
import { advanceReligion } from './religion.js';
import { AIR_MISSIONS, INDUSTRIAL_DOCTRINES, isDroneUnit, setAirMission, setIndustrialDoctrine, buyStrategicResource } from './warfare_24.js';
import { AI_ARCHETYPES } from '../data/ai_profiles.js';
import { recordBattleStats, promoteJuniorIfGeneralLost } from './command_structure.js';
import { BATTLE_PLANS, GOLD_SKILLS, updateWarDepthTurn, addBattleWarExhaustion, archiveFallenHero } from './war_depth.js';
import { advancePiracy } from './piracy.js';
import { buildFieldWork } from './field_works.js';
import { setGalacticDoctrine } from './galactic_war.js';
import { runCouncilAutomation } from './council_auto.js';
import { advanceGovernance } from './governance.js';
import { tickReparations } from './peace.js';
/**
 * Turn systems plugged into the approved GameCore pipeline (baseline §3, steps 4–11, 13).
 * Every system mutates only the working state GameCore hands it.
 */
import { difficultyOf, AIR, ORG, IDEOLOGY, RAIL, FRONT, COLONY, ASSIMILATION, TACTICS, TACTIC_RULES, FEUDAL, GOVERNMENT_BY_ID, LAW_BY_ID, BALANCE, BUILDING_BY_ID, UNIT_BY_ID, TECH_BY_ID, TECHS, ERA_BY_ID, ERAS, CITY_LEVELS, GOVERNMENTS, ROAD, TRADE, SIEGE } from '../data/rules.js';
import { CULTURE_BY_ID, GREAT_PERSON_TRAITS } from '../data/cultures.js';
import { STRATEGIC, STRATEGIC_BY_ID, RES, depositsOf } from '../data/resources.js';
import { FAITHS, FAITH_BY_ID, FAITH_RULES, IDEOLOGY_BY_ID, REGION_FOLK } from '../data/faiths.js';
import { MAP, terr, createCity, pushNews, makeCiv } from './world.js';
import { createRng, advanceYears, advanceCalendar, calendarYears, toSigned, fromSigned, yearsPerTurn, yearLabel, pairKey, clamp, paceOf, hashString, civPace, civYears, paceMult } from './util.js';
import { withModsCache, strategicIncome, homeRegion, supportOf, territoryYield, realmYield, capacity, civMods, territoryMods, knows, unitsStrength, unitCount, armySpeed, nationStability, availableBuildings, unitCost, popOf, isFleet, stepCost, effectiveWalls, foodStoreCap, hasHarbor, tradeCapacity, tradeAgreements , menPerUnit } from './effects.js';
import { colonyCluster, validateOrder, applyOrder, atWar, allied, findPath, findFleetPath, friendlyPort, fleetTargetHostile as fleetTargetHostileZ, canEnter, releaseGeneral, affordable, pay, nextQid } from './orders.js';
import { pointOf as seaPoint, ZONES, isZone, zonesOf, zoneOk, canSailDeep, voyageRange, voyagePath, fleetNeighbors, placeName } from './sea.js';
import { planAI } from './ai.js';
import { peopleOfLand } from './transform.js';
import { TRANSFORMATION_BY_ID, COLONIAL_NAMES } from '../data/transformations.js';
import { futureUpdates, techCost, onTechLearned } from './future.js';
import { advanceWonders } from './wonders.js';
import { advanceHistoricalEvents } from './events.js';
import { applyArmyCasualties, grantArmyExperience, grantCommanderExperience, reinforceArmiesFromManpower } from './military_xp.js';
import { armyAvgRank, isEncircled } from './military_xp.js';
import { countArmiesMen, countUnitsMen, breakdownCasualties, recordBattleReport } from './battle_reports.js';
import { promoteVeteranFromArmy, maxGreatPeopleCap } from './council.js';
import { nextFromQueue } from './research.js';
import { learnTech } from './tech.js';
import { roman } from '../data/future.js';
import { isVisibleToCiv, mapSnapshot } from './intelligence.js';

/* ---------- helpers ---------- */
const civIds = (s) => Object.keys(s.civilizations).filter(id => s.civilizations[id].alive);
const ownedBy = (s, civId) => Object.values(s.territories).filter(t => t.owner === civId);
/** Each nation runs on its own era's clock (no civId → the world's leading age, for world-wide effects). */
const years = (s, civId) => civYears(s, civId);
const pace = (s, civId) => civPace(s, civId);
function rngOf(s) { const r = createRng(Number(s.rngState)); return r; }
function saveRng(s, r) { s.rngState = String(r.state()); }
// Accept both the current structured news object and the legacy positional form used by
// older simulation helpers. Normalize here so every producer reaches the same Chronicle schema.
const news = (s) => (item, text, civIds = [], importance = 0, metadata = {}) => {
  const payload = typeof item === 'string'
    ? { kind: item, text, civIds, importance, ...metadata }
    : (item && typeof item === 'object' ? item : {});
  pushNews(s, { ...payload, turn: s.turn + 1 });
};

/* ---------- 4. orders ---------- */
let REJECTED = []; // per-turn diagnostics, kept outside CampaignState (baseline §5)
function resolveOrders(s, orders) {
  const ctx = { news: news(s), diplomacy: (o) => resolveDiplomacy(s, o), offer: (o) => resolveOffer(s, o), spawnGreatPerson: (civId) => { const r = rngOf(s); spawnGreatPerson(s, civId, r, true); saveRng(s, r); }, raiseLevies: (civId, turns) => raiseLevies(s, civId, turns), charterColony: (civId, tid) => charterColony(s, civId, tid) };
  REJECTED = [];
  for (const o of orders) {
    const ok = validateOrder(o, s, []); // revalidated against the working state just before execution
    if (ok !== true) { REJECTED.push({ orderId: o.orderId, civId: o.civId, type: o.type, reason: ok }); continue; }
    applyOrder(s, o, ctx);
  }
}

/* ---------- 5. civilization and city updates: population, integration, stability, tribes, Great People ---------- */
function civilizationAndCityUpdates(s) {
  const y = years(s); const r = rngOf(s);
  const armyMen = new Map(); for (const a of Object.values(s.armies)) armyMen.set(`${a.territoryId}|${a.owner}`, (armyMen.get(`${a.territoryId}|${a.owner}`) || 0) + unitCount(a.units));
  const armyHere = new Set(Object.values(s.armies).map(a => a.territoryId));
  for (const t of Object.values(s.territories)) {
    const cap = capacity(s, t.id);
    if (t.owner) {
      const y = years(s, t.owner);
      const cm = civMods(s, t.owner); const tm = territoryMods(s, t.id);
      const fed = (s.resources[t.owner]?.food ?? 0) > 0;
      let rate = fed ? BALANCE.baseGrowthPerYear + (tm.growth || 0) / 100 : -0.004;
      rate *= 1 + ((cm.growthPct || 0)) / 100;
      const siegePenalty = s.cities[t.id]?.siege ? 0.5 : 1;
      t.pop = logistic(t.pop, cap, rate * siegePenalty, y);
      if ((t.integration ?? 100) < 100) {
        const garrisonPower = unitCount(s.cities[t.id]?.garrison) + (armyMen.get(`${t.id}|${t.owner}`) || 0);
        const per = BALANCE.integrationPerYear + (cm.integration || 0) + (tm.integration || 0) + Math.min(2, garrisonPower * 0.15) + (t.roads >= 2 ? RAIL.integration : t.roads > 0 ? ROAD.integration : 0);
        t.integration = Math.min(100, t.integration + per * pace(s, t.owner));
        if (t.integration >= 100) { t.cultureId = s.territories[s.civilizations[t.owner].capitalId]?.cultureId ?? t.cultureId; news(s)({ kind: 'integration', text: `${terr(t.id).name} is fully integrated into ${s.civilizations[t.owner].displayName}.`, civIds: [t.owner], territoryId: t.id, importance: s.civilizations[t.owner].isPlayer ? 1 : 0 }); }
      }
      t.devastation = Math.max(0, (t.devastation || 0) - 2 * y);
      const c = s.cities[t.id];
      if (c && !c.siege && !c.ruins) { // walls are repaired and stores refilled in peacetime
        if (c.walls) c.wallHp = Math.min(100, (c.wallHp ?? 100) + SIEGE.wallRepairPerTurn);
        c.foodStore = Math.min(foodStoreCap(c), (c.foodStore ?? 0) + SIEGE.refillPerTurn);
      }
    } else {
      t.pop = logistic(t.pop, cap, BALANCE.baseGrowthPerYear * 0.5, y);
      t.unsettledYears = (t.unsettledYears || 0) + y;
    }
  }
  // tribes emerge on long-unsettled land (charter §5)
  const tribes = civIds(s).filter(id => s.civilizations[id].isTribe).length;
  const cap = Math.round(MAP.ids.length / 40);
  if (tribes < cap) {
    const cands = Object.values(s.territories).filter(t => !t.owner && t.unsettledYears >= BALANCE.tribeEmergeYears && terr(t.id).terrain !== 'arctic' && !armyHere.has(t.id));
    for (const t of cands) {
      if (!r.chance(BALANCE.tribeChancePerTurn * Math.min(1, y / 10) * (t.pop / 8))) continue;
      spawnTribe(s, t.id, r);
      if (civIds(s).filter(id => s.civilizations[id].isTribe).length >= cap) break;
    }
  }
  // tribes that grow become nations (charter §5)
  for (const id of civIds(s)) {
    const c = s.civilizations[id];
    if (c.isTribe && ownedBy(s, id).length >= 3) { c.isTribe = false; c.displayName = c.displayName.replace(/ Tribe$/, ''); news(s)({ kind: 'nation', text: `The ${c.displayName} have grown from a tribe into a nation.`, civIds: [id], importance: 1 }); }
  }
  // Great People
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (c.isTribe) continue;
    const pop = popOf(s, id);
    let chance = (pace(s, id) / BALANCE.greatPersonEveryYears) * Math.min(1.5, 0.25 + pop / 120);
    if (knows(s, id, 'philosophy')) chance *= 1.5;
    if (r.chance(chance)) spawnGreatPerson(s, id, r);
  }
  for (const gp of Object.values(s.greatPeople)) {
    if (!gp.alive) continue;
    gp.turnsServed = (gp.turnsServed || 0) + 1;
    if (gp.turnsServed >= gp.lifespanTurns) retireGreatPerson(s, gp);
  }
  for (const gp of Object.values(s.greatPeople)) if (!gp.alive && s.turn - (gp.born + gp.turnsServed) > (s.civilizations[gp.civId]?.isPlayer ? 20 : 5)) delete s.greatPeople[gp.id];
  // stability
  for (const id of civIds(s)) s.civilizations[id].stability = nationStability(s, id);
  faithSpread(s, r);
  // AI founders charter large overseas colonies as colonial nations
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (c.isPlayer || c.isTribe) continue;
    const col = ownedBy(s, id).filter(t => t.colony); if (col.length < COLONY.charterSize + 2) continue;
    const cl = colonyCluster(s, id, col[0].id);
    if (cl.length >= COLONY.charterSize + 2 && !cl.includes(c.capitalId)) charterColony(s, id, col[0].id);
  }
  // Terrain Assimilation (master bundle): count turns with most core land in another people's terrain
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (!c.people) continue;
    const core = ownedBy(s, id).filter(t => (t.integration ?? 100) >= 100);
    const tally = {}; for (const t of core) { const p = peopleOfLand(terr(t.id)); tally[p] = (tally[p] || 0) + 1; }
    const [top, n] = Object.entries(tally).filter(([p]) => p !== c.people && !(c.adoptedPeoples || []).includes(p)).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    const qualifies = top && core.length && n / core.length >= ASSIMILATION.share;
    const A = c.assimilation || {};
    c.assimilation = qualifies ? { people: top, turns: A.people === top ? (A.turns || 0) + 1 : 1 } : null;
    if (qualifies && c.assimilation.turns === ASSIMILATION.turns && c.isPlayer) news(s)({ kind: 'decision', text: `Your people have lived among the ${top} lands for ${ASSIMILATION.turns} turns. You may now adopt their ways (Realm › Decisions).`, civIds: [id], importance: 2 });
  }
  // natural disasters (setting)
  if (s.meta.settings?.naturalDisasters) disasters(s, r);
  // expired decisions
  for (const id of civIds(s)) { const LD = s.lawsAndDecisions[id]; if (LD?.active) LD.active = LD.active.filter(d => d.until > s.turn + 1); }
  // offers expire
  for (const id of civIds(s)) { const c = s.civilizations[id]; c.offers = (c.offers || []).filter(o => o.expiresTurn > s.turn); }
  saveRng(s, r);
}
/* ---------- Medieval: feudal levies ---------- */
export function leviesFor(s, civId) {
  const pop = popOf(s, civId); const cm = civMods(s, civId);
  return Math.round(Math.max(FEUDAL.minLevies, Math.min(FEUDAL.maxLevies, pop * FEUDAL.leviesPerPop)) * (1 + (cm.leviesPct || 0) / 100));
}
function raiseLevies(s, civId, turns) {
  const civ = s.civilizations[civId]; const cap = civ.capitalId; if (!cap) return;
  const id = `army-${String(s.meta.nextIds.army++).padStart(4, '0')}`;
  const n = leviesFor(s, civId);
  s.armies[id] = { id, owner: civId, territoryId: cap, units: { levy: n }, generalId: null, order: null, name: `Banners of ${s.cities[cap]?.name ?? terr(cap).name}`, levyUntil: s.turn + turns };
  news(s)({ kind: 'levy', text: `${civ.displayName} call${civ.isPlayer ? '' : 's'} the banners: ${n} levies (${n * 500} men) gather at ${s.cities[cap]?.name ?? terr(cap).name}.`, civIds: [civId], importance: civ.isPlayer ? 2 : 0 });
}
function dismissLevies(s) {
  for (const a of Object.values(s.armies)) if (a.levyUntil != null && a.levyUntil <= s.turn + 1) {
    if (s.civilizations[a.owner]?.isPlayer) news(s)({ kind: 'levy', text: `${a.name} have served their time and go home.`, civIds: [a.owner], importance: 1 });
    releaseGeneral(s, a); delete s.armies[a.id];
  }
}
/* ---------- Modern: air power ---------- */
let AIRMAP = new Map();
/** Air bases: every city garrison and army holding aircraft projects its power over its radius. */
function airBases(s) {
  const map = new Map();
  const add = (civ, id, units) => {
    let fight = 0, bomb = 0, radius = 0, bradius = 0;
    for (const [u, n] of Object.entries(units || {})) { const d = UNIT_BY_ID[u]; if (!d?.air || n <= 0) continue; if (d.bomber) { bomb += d.attack * n; bradius = Math.max(bradius, d.radius); } else { fight += d.attack * n; radius = Math.max(radius, d.radius); } }
    if (!fight && !bomb) return;
    const p = isZone(id) ? { x: ZONES.get(id).cx, y: ZONES.get(id).cy } : { x: terr(id).lx, y: terr(id).ly };
    if (!map.has(civ)) map.set(civ, []);
    map.get(civ).push({ id, x: p.x, y: p.y, fight, bomb, radius, bradius, radar: 1 + Math.max(0, ...(s.cities[id]?.buildings || []).map(b => BUILDING_BY_ID[b]?.effects?.airDefence || 0)) / 100 });   // Radar Station ×1.5, Shield Generator ×2 (0.32 review)
  };
  for (const c of Object.values(s.cities)) { const o = s.territories[c.territoryId]?.owner; if (o && !c.ruins) add(o, c.territoryId, c.garrison); }
  for (const a of Object.values(s.armies)) add(a.owner, a.territoryId, a.units);
  return map;
}
/** Fighter power a nation (and its allies) can put over a place. */
export function airAt(s, civId, tid, bases = AIRMAP) {
  const p = isZone(tid) ? { x: ZONES.get(tid).cx, y: ZONES.get(tid).cy } : { x: terr(tid).lx, y: terr(tid).ly };
  let sum = 0;
  for (const [owner, list] of bases) {
    if (owner !== civId && !allied(s, owner, civId)) continue;
    const mDef = AIR_MISSIONS[s.civilizations?.[owner]?.airMission || 'superiority'] || AIR_MISSIONS.superiority;
    for (const b of list) if (b.fight && Math.hypot(b.x - p.x, b.y - p.y) <= b.radius) sum += b.fight * (b.id === tid ? b.radar : 1) * (mDef.airAtMult || 1);   // 0.32 review: Radar ×1.5, Shield Generator ×2 (airDefence)
  }
  return sum;
}
/** Air superiority: up to ±25% for the side that owns the sky. */
function airMult(s, tid, a, b, au = null, bu = null) {
  // anti-air with an army cuts the other side's air power over it
  const A = airAt(s, a, tid) / (1 + (bu ? supportOf(bu).airDefPct : 0) / 100), B = airAt(s, b, tid) / (1 + (au ? supportOf(au).airDefPct : 0) / 100);
  let mult = A + B > 0 ? 1 + AIR.superiorityMax / 100 * (A - B) / (A + B) : 1;
  const missionA = AIR_MISSIONS[s.civilizations?.[a]?.airMission || 'superiority'];
  if (A > 0 && missionA?.casBonus) mult += missionA.casBonus;
  return mult;
}
function strategicBombing(s, r) {
  for (const [civId, list] of AIRMAP) {
    const civ = s.civilizations[civId]; if (!civ?.alive) continue;
    for (const b of list) {
      if (!b.bomb) continue;
      const inRange = (tid) => Math.hypot(terr(tid).lx - b.x, terr(tid).ly - b.y) <= b.bradius;
      let target = civ.bombTarget && s.territories[civ.bombTarget]?.owner && atWar(s, civId, s.territories[civ.bombTarget].owner) && inRange(civ.bombTarget) ? civ.bombTarget : null;
      if (!target) { let best = -1; for (const c of Object.values(s.cities)) { const t = s.territories[c.territoryId]; if (!t.owner || c.ruins || !atWar(s, civId, t.owner) || !inRange(c.territoryId)) continue; const v = c.level * 2 + (c.buildings.includes('factory') ? 5 : 0) + c.buildings.length; if (v > best) { best = v; target = c.territoryId; } } }
      if (!target) continue;
      const t = s.territories[target], c = s.cities[target];
      const intercept = airAt(s, t.owner, target);
      const hit = r.chance(b.bomb / (b.bomb + intercept + 1));
      // interceptors take their toll on the bombers either way
      const loss = Math.min(0.5, AIR.bomberLoss * intercept / (b.bomb + 1));
      const holders = [s.territories[b.id]?.owner === civId ? s.cities[b.id]?.garrison : null, ...Object.values(s.armies).filter(a => a.owner === civId && a.territoryId === b.id).map(a => a.units)].filter(Boolean);
      if (loss > 0) for (const units of holders) for (const u of Object.keys(units)) if (UNIT_BY_ID[u]?.bomber) {
        const effLoss = isDroneUnit(u) ? loss * 0.5 : loss;
        units[u] = Math.max(0, units[u] - Math.round(units[u] * effLoss));
        if (!units[u]) delete units[u];
      }
      const pl = s.playerCivilizationId;
      const bMission = AIR_MISSIONS[civ.airMission || 'superiority'] || AIR_MISSIONS.superiority;
      const bMult = bMission.bombMult || 1;
      if (hit) {
        if (c) { c.damage = Math.min(100, (c.damage || 0) + Math.round(AIR.bombDamage * bMult)); const q = s.production[target]?.queue?.[0]; if (q) q.yearsLeft += 1; }
        t.devastation = Math.min(60, (t.devastation || 0) + Math.round(AIR.bombDevastation * bMult));
      }
      if (civId === pl || t.owner === pl) news(s)({ kind: 'air', text: hit ? `${civ.displayName} bomb${civ.isPlayer ? '' : 's'} ${c?.name ?? terr(target).name}.` : `Fighters turn back ${civ.displayName}'s bombers over ${c?.name ?? terr(target).name}.`, civIds: [civId, t.owner], territoryId: target, importance: 2 });
    }
  }
}
/* ---------- Industrial: fronts & army groups ---------- */
/** Each front commands its armies against one enemy. HOLD: spread along the shared border, most
 *  where the enemy masses. ADVANCE (at war): attack the weakest border territories, sending enough
 *  strength to each (FRONT.advanceRatio × its defence) before moving on to the next. */
/** End-of-turn tidy: fronts never point at lost armies or fallen nations (the UI reads them between turns). */
function pruneFronts(s) {
  for (const f of Object.values(s.fronts || {})) {
    if (!s.civilizations[f.owner]?.alive || !s.civilizations[f.enemy]?.alive) { delete s.fronts[f.id]; continue; }
    f.armies = f.armies.filter(id => s.armies[id]?.owner === f.owner);
  }
}
export function planFronts(s) {
  for (const f of Object.values(s.fronts || {})) {
    const owner = s.civilizations[f.owner], enemy = s.civilizations[f.enemy];
    if (!owner?.alive || !enemy?.alive) { delete s.fronts[f.id]; if (owner?.isPlayer) news(s)({ kind: 'front', text: `${f.name} stands down: the enemy is no more.`, civIds: [f.owner], importance: 2 }); continue; }
    f.armies = f.armies.filter(id => s.armies[id]?.owner === f.owner && !isFleet(s.armies[id]));
    if (!f.armies.length) continue;
    const own = ownedBy(s, f.owner); const mineSet = new Set(own.map(t => t.id));
    const enemyLine = [], frontLine = [];
    for (const t of own) { let touches = false; for (const n of terr(t.id).adj) if (s.territories[n].owner === f.enemy) { touches = true; if (!enemyLine.includes(n)) enemyLine.push(n); } if (touches) frontLine.push(t.id); }
    f.line = frontLine; f.enemyLine = enemyLine;
    const war = atWar(s, f.owner, f.enemy);
    const armies = f.armies.map(id => s.armies[id]).sort((a, b) => unitsStrength(s, b.owner, b.units, { attacking: true }) - unitsStrength(s, a.owner, a.units, { attacking: true }));
    const at = (id) => terr(id);
    const near = (a, list) => list.slice().sort((x, y) => Math.hypot(at(x).lx - at(a.territoryId).lx, at(x).ly - at(a.territoryId).ly) - Math.hypot(at(y).lx - at(a.territoryId).lx, at(y).ly - at(a.territoryId).ly));
    if (f.stance === 'spearhead' && war && enemyLine.length) {
      // Eastern Front Spearhead / Blitzkrieg: concentrate fastest Armor/Mech/Cav on the single weakest breakthrough hinge!
      const def = (tid) => { const t = s.territories[tid], c = s.cities[tid]; let d = 1 + t.pop / 12 + (c ? unitsStrength(s, t.owner, c.garrison, { attacking: false, terrainId: tid, walls: effectiveWalls(c) }) : 0); for (const x of Object.values(s.armies)) if (x.territoryId === tid && !isFleet(x) && atWar(s, f.owner, x.owner)) d += unitsStrength(s, x.owner, x.units, { attacking: false, terrainId: tid }); return d; };
      const sorted = enemyLine.slice().sort((x, y) => def(x) - def(y));
      const hinge1 = sorted[0], hinge2 = sorted[1] || hinge1;
      for (let i = 0; i < armies.length; i++) {
        const a = armies[i];
        const fast = Object.keys(a.units || {}).some(u => UNIT_BY_ID[u]?.role === 'armor' || UNIT_BY_ID[u]?.mounted || (UNIT_BY_ID[u]?.speed || 1) >= 2);
        const tgt = fast ? (i % 3 === 2 ? hinge2 : hinge1) : (sorted[i % Math.min(3, sorted.length)] || hinge1);
        if (findPath(s, f.owner, a.territoryId, tgt, 'attack')) {
          a.order = { stance: 'attack', targetId: tgt, fate: 'occupy', spearhead: fast };
        }
      }
    } else if (f.stance === 'advance' && war && enemyLine.length) {
      const def = (tid) => { const t = s.territories[tid], c = s.cities[tid]; let d = 1 + t.pop / 12 + (c ? unitsStrength(s, t.owner, c.garrison, { attacking: false, terrainId: tid, walls: effectiveWalls(c) }) : 0); for (const x of Object.values(s.armies)) if (x.territoryId === tid && !isFleet(x) && atWar(s, f.owner, x.owner)) d += unitsStrength(s, x.owner, x.units, { attacking: false, terrainId: tid }); return d; };
      const need = new Map(enemyLine.map(t => [t, def(t) * FRONT.advanceRatio]));
      const targets = enemyLine.slice().sort((x, y) => need.get(x) - need.get(y));
      for (const a of armies) {
        const c = s.cities[a.territoryId];
        if (c?.siege?.by === f.owner && a.order?.targetId === a.territoryId) continue; // keep pressing a siege
        const open = targets.filter(t => need.get(t) > 0);
        const pick = near(a, open.length ? open.slice(0, 4) : targets.slice(0, 2)).find(t => findPath(s, f.owner, a.territoryId, t, 'attack'));
        if (!pick) continue;
        need.set(pick, need.get(pick) - unitsStrength(s, f.owner, a.units, { attacking: true }));
        a.order = { stance: 'attack', targetId: pick, fate: 'occupy' };
      }
    } else if (frontLine.length) {
      const threat = new Map(frontLine.map(t => [t, 1 + terr(t).adj.reduce((n, x) => n + Object.values(s.armies).filter(y => y.territoryId === x && y.owner === f.enemy && !isFleet(y)).reduce((m, y) => m + unitsStrength(s, y.owner, y.units, { attacking: true }), 0), 0)]));
      const load = new Map(frontLine.map(t => [t, 0]));
      for (const a of armies) {
        const pick = frontLine.slice().sort((x, y) => threat.get(y) / (1 + load.get(y)) - threat.get(x) / (1 + load.get(x)))[0];
        load.set(pick, load.get(pick) + 1);
        a.order = { stance: 'defend', targetId: pick };
      }
    } else {
      // no shared border: gather at our territory nearest the enemy
      const theirs = ownedBy(s, f.enemy); if (!theirs.length) continue;
      const cap = terr(theirs[0].id);
      const muster = own.slice().sort((x, y) => Math.hypot(at(x.id).lx - cap.lx, at(x.id).ly - cap.ly) - Math.hypot(at(y.id).lx - cap.lx, at(y.id).ly - cap.ly))[0];
      if (muster) for (const a of armies) if (a.territoryId !== muster.id) a.order = { stance: 'move', targetId: muster.id };
    }
  }
}
/* ---------- Renaissance: colonial nations ---------- */
/** Charter a colonial nation from an overseas cluster: a new nation of the same people and faith,
 *  vassal of its founder (tribute, joins its wars) until it is strong enough to seek independence. */
export function charterColony(s, founderId, tid) {
  const f = s.civilizations[founderId];
  const cluster = colonyCluster(s, founderId, tid);
  const id = `civ-col-${String(s.meta.nextIds.civ++).padStart(3, '0')}`;
  const base = f.displayName.replace(/ (Empire|Kingdom|Tribe|Realm|Republic)$/i, '').replace(/^(Kingdom|Empire) of /i, '');
  const r = rngOf(s);
  const cur = s.nationTransformations[founderId]?.current;
  const used = new Set(Object.values(s.civilizations).map(x => x.displayName));
  const rosterName = COLONIAL_NAMES.find(x => x.parent === cur && !used.has(x.name))?.name;
  const c = makeCiv({ id, displayName: rosterName ?? `New ${base}`, cultureId: f.cultureId === 'player' ? terr(tid).cultureId : f.cultureId, hue: (f.color.h + 25) % 360, sat: f.color.s, light: Math.min(70, f.color.l + 8), people: f.people, rng: r });
  const capital = cluster.slice().sort((a, b) => (s.cities[b]?.level || 0) - (s.cities[a]?.level || 0) || s.territories[b].pop - s.territories[a].pop)[0];
  Object.assign(c, { capitalId: capital, foundedTurn: s.turn + 1, eraId: f.eraId, faith: f.faith, government: GOVERNMENT_BY_ID[f.government]?.eras?.includes(f.eraId) ? f.government : 'chiefdom', colonialOf: founderId });
  s.civilizations[id] = c;
  s.resources[id] = { food: 100, wood: 60, stone: 40, gold: 100, influence: 20, manpower: 2 };
  s.research[id] = { known: s.research[founderId].known.slice(), current: null, progress: 0 };
  s.lawsAndDecisions[id] = { laws: [] };
  for (const t of cluster) { const T = s.territories[t]; T.owner = id; T.colony = undefined; T.governorId = null; }
  for (const a of Object.values(s.armies)) if (a.owner === founderId && cluster.includes(a.territoryId)) { releaseGeneral(s, a); a.owner = id; a.order = null; }
  const rel = relation(s, founderId, id); rel.status = 'alliance'; rel.overlord = founderId; rel.opinion = 50; rel.since = s.turn;
  saveRng(s, r);
  news(s)({ kind: 'diplomacy', text: `${f.displayName} charter${f.isPlayer ? '' : 's'} ${c.displayName}, a colonial nation of ${cluster.length} territories, as ${f.isPlayer ? 'your' : 'their'} vassal.`, civIds: [founderId, id], territoryId: capital, importance: f.isPlayer ? 3 : 1, public: true });
  return id;
}
/* ---------- Medieval: religion ---------- */
/** Founding (Core Build 0.10): a faith is born at a holy site in its homeland as soon as anyone there has the knowledge
 *  it needs — before any king adopts it — and then spreads land to land. Branches (Catholic, Sunni, Protestant…) are
 *  founded when a state takes them up. */
function faithFounding(s, r) {
  s.faithsFounded ??= {};
  for (const f of FAITHS) {
    if (f.folk || f.parent || s.faithsFounded[f.id]) continue;
    if (Object.values(s.territories).some(t => t.faith === f.id)) { s.faithsFounded[f.id] = s.turn; continue; }
    // born wherever its homeland lies — under whoever rules that land (Christianity was born under Rome)
    const inHome = (t) => f.origin.includes('*') || f.origin.includes(terr(t.id).cultureId);
    const ready = (c) => c?.alive && !c.isTribe && (ERA_BY_ID[c.eraId]?.index ?? 0) >= f.eraIndex && (!f.requires || s.research[c.id]?.known.includes(f.requires));
    const founders = [...new Set(Object.values(s.territories).filter(t => t.owner && inHome(t) && ready(s.civilizations[t.owner])).map(t => t.owner))].sort();
    if (!founders.length || !r.chance(0.08)) continue;
    const c = s.civilizations[founders[r.int(founders.length)]];
    const lands = Object.values(s.territories).filter(t => t.owner === c.id && inHome(t));
    const site = lands.find(t => s.cities[t.id] && t.id !== c.capitalId && !t.holy) ?? lands.find(t => !t.holy); if (!site) continue;
    site.faith = f.id; site.holy = f.id; s.faithsFounded[f.id] = s.turn + 1;
    // the Constantine / Ashoka moment: the ruler of a missionary faith's holy land may embrace it
    const cf = FAITH_BY_ID[c.faith];
    if ((f.missionary || f.effects?.conversion) && !c.isPlayer && (!cf || cf.folk || cf.family === 'pagan') && r.chance(0.5)) {
      c.faith = f.id; c.faithChangedTurn = s.turn;
      news(s)({ kind: 'faith', text: `${c.displayName} embraces ${f.name}.`, civIds: [c.id], importance: 1 });
    }
    news(s)({ kind: 'faith', text: `${f.name} is born in ${s.cities[site.id]?.name ?? terr(site.id).name} (${c.displayName}).`, civIds: [c.id], territoryId: site.id, importance: c.isPlayer ? 3 : 1 });
  }
}
function faithSpread(s, r) {
  faithFounding(s, r);
  const k = pace(s) / Math.sqrt(10); // per-turn chances scale with years per turn (1.0 in the Medieval Era)
  const mods = new Map();
  const cmOf = (id) => { if (!mods.has(id)) mods.set(id, civMods(s, id)); return mods.get(id); };
  for (const t of Object.values(s.territories)) {
    const owner = t.owner ? s.civilizations[t.owner] : null;
    if (t.holy && t.holy === t.faith && (!t.owner || s.civilizations[t.owner]?.faith !== t.faith)) {
      // a holy site keeps its faith under any ruler, and sends out missionaries
      missionaries(s, r, t, k * 2); continue;
    }
    if (owner?.faith && t.faith !== owner.faith) {
      const cm = cmOf(owner.id); const tm = territoryMods(s, t.id);
      const same = terr(t.id).adj.filter(n => s.territories[n].faith === owner.faith).length;
      let p = FAITH_RULES.conversionBase + FAITH_RULES.perBuildingFaith * (tm.faith || 0) + FAITH_RULES.perSameNeighbour * Math.min(3, same) + (cm.conversion || 0);
      const tf = FAITH_BY_ID[t.faith];
      if (!t.faith || tf?.folk) p *= 2; // folk beliefs give way more easily than an organised faith
      else {
        p *= 0.5; // an organised minority holds on (Jews, Christians and Buddhists under foreign kings)
        const zealous = (tf.effects?.conversion || 0) > 0 || tf.missionary;
        if (zealous && FAITH_BY_ID[owner.faith]?.family === 'pagan' && (ERA_BY_ID[owner.eraId]?.index ?? 0) >= 3) p *= 0.25; // the old gods cannot hold back a missionary faith
      }
      if (cm.tolerance) p *= 0.5;
      if (r.chance(Math.min(0.6, p * k))) {
        const was = t.faith; t.faith = owner.faith;
        if (owner.isPlayer && was) news(s)({ kind: 'faith', text: `${s.cities[t.id]?.name ?? terr(t.id).name} converts to ${FAITH_BY_ID[owner.faith].name}.`, civIds: [owner.id], territoryId: t.id, importance: 1 });
      }
    } else {
      if (!t.faith) { t.faith = REGION_FOLK[terr(t.id).cultureId] ?? 'REL_ANIMISM'; continue; } // saves from before 0.10
      // missionaries, merchants and marriages carry organised faiths across borders
      if (FAITH_BY_ID[t.faith] && !FAITH_BY_ID[t.faith].folk) missionaries(s, r, t, k);
    }
  }
}
/** A land of an organised faith may win over a neighbour: folk lands easily, lands of another organised faith rarely
 *  (and never one whose ruler shares that other faith). Missionary faiths (Christianity, Islam, Buddhism) spread faster. */
function missionaries(s, r, t, k) {
  const f = FAITH_BY_ID[t.faith]; if (!f || f.folk) return;
  const zeal = 1 + (f.effects?.conversion || 0) * 40 + (f.missionary ? 1 : 0);
  for (const n of terr(t.id).adj) {
    const nt = s.territories[n]; if (!nt || nt.faith === f.id || nt.holy) continue;
    const o = nt.owner ? s.civilizations[nt.owner] : null;
    const theirs = FAITH_BY_ID[nt.faith];
    // a ruler guards his own faith — but from the Medieval Era the old pantheons give way to missionary faiths
    const pagan = theirs?.family === 'pagan' && (ERA_BY_ID[o?.eraId]?.index ?? 0) >= 3 && zeal > 1.5;
    if (o?.faith && o.faith === nt.faith && !theirs?.folk && !pagan) continue;
    const folk = !nt.faith || theirs?.folk;
    if (r.chance(FAITH_RULES.foreignSpread * k * zeal * (folk ? 1 : pagan ? 0.4 : 0.15))) { nt.faith = f.id; return; }
  }
}
function logistic(p, cap, rate, yrs) {
  for (let i = 0; i < yrs; i++) p += rate * p * (rate > 0 ? Math.max(-0.5, 1 - p / cap) : 1);
  return Math.max(0.3, Math.round(p * 100) / 100);
}
function spawnTribe(s, tid, r) {
  const mt = terr(tid); const culture = CULTURE_BY_ID[mt.cultureId];
  const id = `civ-tribe-${String(s.meta.nextIds.civ++).padStart(3, '0')}`;
  const base = culture.nations[r.int(culture.nations.length)];
  const c = makeCiv({ id, displayName: `${base} Tribe`, cultureId: culture.id, hue: (culture.hue + r.int(60)) % 360, sat: 30, light: 55, isTribe: true, rng: r });
  c.capitalId = tid; c.foundedTurn = s.turn + 1;
  s.civilizations[id] = c;
  s.resources[id] = { food: 40, wood: 20, stone: 10, gold: 20, influence: 5, manpower: 0.5 };
  s.research[id] = { known: ['pottery'], current: null, progress: 0 };
  s.lawsAndDecisions[id] = { laws: [] };
  const t = s.territories[tid]; t.owner = id; t.cultureId = culture.id; t.integration = 100; t.unsettledYears = 0; t.automation = true;
  if (!s.cities[tid]) createCity(s, tid, 1); else { s.cities[tid].ruins = false; s.cities[tid].level = 1; }
  s.cities[tid].garrison = { militia: 2, warriors: 1 };
  news(s)({ kind: 'tribe', text: `A new tribe, the ${c.displayName.replace(/ Tribe$/, '')}, emerges in ${mt.name}.`, civIds: [id], territoryId: tid, importance: 1 });
}
function spawnGreatPerson(s, civId, r, sought = false) {
  const c = s.civilizations[civId];
  const capT = c.capitalId ? terr(c.capitalId) : null;
  const culture = CULTURE_BY_ID[c.cultureId] ?? (capT ? CULTURE_BY_ID[capT.cultureId] : null) ?? CULTURE_BY_ID.oceanian;
  // rare historical figures (charter §8): 1 in 8; otherwise a culture-flavoured generated name
  const used = new Set(Object.values(s.greatPeople).map(g => g.name));
  let name; let historical = false;
  // the roster's great people of the nation you have become come first (master bundle), then rare historical figures
  const rosterGP = (TRANSFORMATION_BY_ID[s.nationTransformations[civId]?.current]?.greatPeople || []).filter(n => !used.has(n));
  if (rosterGP.length && r.chance(0.5)) { name = r.pick(rosterGP); historical = true; }
  else if (r.chance(0.125)) { const free = culture.people.filter(n => !used.has(n)); if (free.length) { name = r.pick(free); historical = true; } }
  if (!name) name = generatedName(culture, r);
  const trait = r.pick(GREAT_PERSON_TRAITS).id;
  const id = `gp-${String(s.meta.nextIds.gp++).padStart(4, '0')}`;
  s.greatPeople[id] = { id, civId, name, trait, historical, role: 'none', assignment: null, alive: true, born: s.turn + 1, turnsServed: 0, lifespanTurns: 18 + r.int(14) };
  if (c.isPlayer) news(s)({ kind: 'greatperson', text: `${historical ? 'The legendary ' : ''}${name} (${GREAT_PERSON_TRAITS.find(t => t.id === trait).name}) ${sought ? 'answers your call and joins' : 'rises among'} ${c.displayName}.`, civIds: [civId], importance: 2 });
  else autoAssignGreatPerson(s, s.greatPeople[id]);
}
const SYL = ['ar', 'an', 'el', 'is', 'or', 'us', 'ka', 'ta', 'ri', 'mo', 'na', 'lu', 'de', 'sa', 'ho', 'zi', 'ba', 'ne', 'ku', 'ra'];
function generatedName(culture, r) {
  const seedNames = culture.people;
  const stem = r.pick(seedNames).replace(/[^A-Za-z]/g, '').slice(0, 3 + r.int(2));
  let n = stem + r.pick(SYL) + (r.chance(0.5) ? r.pick(SYL) : '');
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
}
function retireGreatPerson(s, gp) {
  gp.alive = false;
  if (gp.role === 'governor' && s.territories[gp.assignment]) s.territories[gp.assignment].governorId = null;
  if (gp.role === 'general' && s.armies[gp.assignment]) s.armies[gp.assignment].generalId = null;
  if (gp.role === 'leader' && s.civilizations[gp.civId]?.leaderGpId === gp.id) s.civilizations[gp.civId].leaderGpId = null;
  gp.role = 'none'; gp.assignment = null;
  if (s.civilizations[gp.civId]?.isPlayer) news(s)({ kind: 'greatperson', text: `${gp.name} has passed into history.`, civIds: [gp.civId], importance: 1 });
}
export function autoAssignGreatPerson(s, gp) {
  const c = s.civilizations[gp.civId];
  if (!c.leaderGpId) { gp.role = 'leader'; gp.assignment = c.id; c.leaderGpId = gp.id; return; }
  const army = Object.values(s.armies).filter(a => a.owner === c.id && !a.generalId).sort((a, b) => unitCount(b.units) - unitCount(a.units))[0];
  if (army && /tactician|defender|horselord|zealot/.test(gp.trait)) { gp.role = 'general'; gp.assignment = army.id; army.generalId = gp.id; return; }
  const t = ownedBy(s, c.id).filter(x => !x.governorId).sort((a, b) => b.pop - a.pop)[0];
  if (t) { gp.role = 'governor'; gp.assignment = t.id; t.governorId = gp.id; }
}
function disasters(s, r) {
  const y = pace(s);
  for (const t of Object.values(s.territories)) {
    if (!t.owner || !r.chance(0.00012 * y)) continue;
    const mt = terr(t.id);
    const kinds = mt.terrain === 'mountains' ? ['earthquake', 'plague'] : mt.terrain === 'desert' ? ['drought', 'plague'] : mt.fertility > 1.2 ? ['flood', 'plague', 'drought'] : ['drought', 'plague', 'flood'];
    const k = r.pick(kinds);
    const loss = { earthquake: 0.06, plague: 0.1, drought: 0.05, flood: 0.07 }[k];
    t.pop = Math.max(0.3, t.pop * (1 - loss));
    if (k === 'earthquake' && s.cities[t.id]) s.cities[t.id].damage = Math.min(100, s.cities[t.id].damage + 25);
    if (k === 'drought' || k === 'flood') s.resources[t.owner].food = Math.max(0, s.resources[t.owner].food - 20);
    const c = s.civilizations[t.owner];
    news(s)({ kind: 'disaster', text: `${{ earthquake: 'An earthquake', plague: 'Plague', drought: 'Drought', flood: 'A great flood' }[k]} strikes ${mt.name}${c.isPlayer ? '' : ` in ${c.displayName}`}.`, civIds: [t.owner], territoryId: t.id, importance: c.isPlayer ? 2 : 0 });
  }
}

/* ---------- 6. economy and upkeep ---------- */
function economyAndUpkeep(s) {
  updateTradeRoutes(s);
  for (const id of civIds(s)) {
    const y = pace(s, id);
    const st = s.resources[id];
    const ry = realmYield(s, id);
    st.food += (ry.food - ry.foodUse - ry.upkeepFood) * y;
    const sc = storeCap(s, id);
    st.wood = Math.min(st.wood + ry.wood * y, Math.max(sc, st.wood)); st.stone = Math.min(st.stone + ry.stone * y, Math.max(sc, st.stone));
    st.gold += (ry.gold - ry.upkeepGold) * y;
    st.influence = Math.min(influenceCap(s, id), st.influence + ry.influence * y);
    const pop = ry.pop;
    st.manpower = Math.min(pop * BALANCE.manpowerCapShare * (1 + (civMods(s, id).manpowerPct || 0) / 100), (st.manpower || 0) + ry.manpower * y);
    // granaries cap stored food; starvation and bankruptcy have consequences
    const foodCap = 60 + pop * 1.2;
    st.food = Math.min(st.food, foodCap);
    const vassalOf = overlordOf(s, id);
    if (vassalOf) { const tribute = Math.max(0, (ry.gold - ry.upkeepGold) * y * FEUDAL.tribute); st.gold -= tribute; s.resources[vassalOf].gold += tribute; s.civilizations[id].tributePaid = Math.round(tribute * 10) / 10; }
    if (st.gold < 0) { desertion(s, id, 0.15); st.gold = 0; if (s.civilizations[id].isPlayer) news(s)({ kind: 'warning', text: 'The treasury is empty — unpaid troops desert.', civIds: [id], importance: 3 }); }
    if (st.food < 0) { st.food = 0; if (s.civilizations[id].isPlayer) news(s)({ kind: 'warning', text: 'Food stores are exhausted — the population shrinks.', civIds: [id], importance: 3 }); }
    strategicEconomy(s, id, st);
    for (const k of ['food', 'wood', 'stone', 'gold', 'influence']) st[k] = Math.round(st[k] * 10) / 10;
    st.manpower = Math.round(st.manpower * 100) / 100;
  }
}
/** Strategic resources each turn: deposits, imports from trading partners, fuel burned, shortages. */
function strategicEconomy(s, id, st) {
  const civ = s.civilizations[id]; if (civ.isTribe) return;
  const si = strategicIncome(s, id); const was = civ.shortages || {}; const short = {};
  for (const r of STRATEGIC) {
    const k = r.id; if (!si.revealed.includes(k) && !(st[k] > 0) && !si.burn[k]) continue;
    let v = (st[k] || 0) + si.income[k];
    // imports: a trading partner that holds deposits sells a share, if we are running low
    if (v < si.cap[k] / 2) for (const [key, rel] of Object.entries(s.diplomacy)) {
      if (!rel.trade || rel.status === 'war' || !key.split('|').includes(id)) continue;
      const p = key.split('|').find(x => x !== id); const ps = s.resources[p];
      if (!s.civilizations[p]?.alive || !((ps?.[k] || 0) > 5)) continue;
      const q = Math.min(RES.importPerPartner, ps[k] - 5, Math.floor(st.gold / RES.importPrice));
      if (q <= 0) continue;
      ps[k] -= q; v += q; st.gold -= q * RES.importPrice; ps.gold = (ps.gold || 0) + q * RES.importPrice;
    }
    v -= si.burn[k] || 0;
    if (v < 0) { short[k] = true; v = 0; }
    st[k] = Math.round(Math.min(Math.max(si.cap[k], 0), v) * 10) / 10;
    if (short[k] && !was[k] && civ.isPlayer) news(s)({ kind: 'warning', text: `Out of ${r.name.toLowerCase()}! ${k === 'oil' || k === 'helium3' ? 'Engines stall: tanks, aircraft and ships fight at 60%.' : 'Buildings that burn it stand idle.'} Hold more deposits, build ${r.extract === 'refinery' ? 'refineries' : r.extract === 'stud_farm' ? 'stud farms' : 'mines'}, or trade for it.`, civIds: [id], importance: 3 });
  }
  civ.shortages = Object.keys(short).length ? short : undefined;
}
export function overlordOf(s, civId) { for (const [k, r] of Object.entries(s.diplomacy)) if (r.overlord && r.overlord !== civId && k.split('|').includes(civId)) return r.overlord; return null; }
export function vassalsOf(s, civId) { return Object.entries(s.diplomacy).filter(([k, r]) => r.overlord === civId).map(([k]) => k.split('|').find(x => x !== civId)); }
export function storeCap(s, civId) { return BALANCE.storeCapBase + BALANCE.storeCapPerTerritory * ownedBy(s, civId).length; }
export function influenceCap(s, civId) { const ei = ERA_BY_ID[s.civilizations?.[civId]?.eraId]?.index ?? 0; return 200 + 15 * ownedBy(s, civId).length + 30 * ei; }
function desertion(s, civId, share) {
  for (const a of Object.values(s.armies)) if (a.owner === civId) for (const u of Object.keys(a.units)) { a.units[u] = Math.floor(a.units[u] * (1 - share)); if (!a.units[u]) delete a.units[u]; }
  for (const a of Object.values(s.armies)) if (a.owner === civId && !unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; }
}

/* ---------- trade routes (Bronze Age) ---------- */
/** Trace every trade agreement as a land or sea route between the partners' capitals. Routes are
 *  cut by war (enemy land or armies across the road, enemy fleets across the sea lane). */
export function updateTradeRoutes(s) {
  const T = s.trade || (s.trade = { routes: {} });
  const pops = new Map(); for (const t of Object.values(s.territories)) if (t.owner) pops.set(t.owner, (pops.get(t.owner) || 0) + t.pop);
  const armyAt = new Map(); for (const a of Object.values(s.armies)) { if (!armyAt.has(a.territoryId)) armyAt.set(a.territoryId, []); armyAt.get(a.territoryId).push(a); }
  const seen = new Set();
  for (const [key, rel] of Object.entries(s.diplomacy)) {
    if (!rel.trade) continue;
    const [a, b] = key.split('|');
    if (!s.civilizations[a]?.alive || !s.civilizations[b]?.alive) continue;
    seen.add(key);
    const hostile = (civ) => civ !== a && civ !== b && (atWar(s, civ, a) || atWar(s, civ, b)) || (civ === a && atWar(s, a, b));
    const landBlocked = (tid) => { const o = s.territories[tid].owner; return (o && hostile(o)) || (armyAt.get(tid) || []).some(x => !isFleet(x) && hostile(x.owner)); };
    const seaBlocked = (tid) => (armyAt.get(tid) || []).some(x => isFleet(x) && hostile(x.owner));
    const base = TRADE.base + TRADE.popSqrt * Math.sqrt(Math.min(pops.get(a) || 0, pops.get(b) || 0));
    let best = null;
    const ca = s.civilizations[a].capitalId, cb = s.civilizations[b].capitalId;
    if (ca && cb) {
      const path = bfs([ca], new Set([cb]), (x) => terr(x).adj, (n) => !landBlocked(n), TRADE.maxLandSteps);
      if (path) {
        const roads = path.filter(x => s.territories[x].roads > 0).length / path.length;
        const value = base * (1 + TRADE.perStep * Math.min(path.length - 1, TRADE.maxStepBonus)) * (1 + TRADE.roadBonus * roads);
        best = { kind: 'land', path, value };
      }
    }
    const portsA = Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === a && hasHarbor(s, c.territoryId) && !s.territories[c.territoryId].blockadedBy).map(c => c.territoryId);
    const portsB = new Set(Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === b && hasHarbor(s, c.territoryId) && !s.territories[c.territoryId].blockadedBy).map(c => c.territoryId));
    if (portsA.length && portsB.size) {
      const deep = canSailDeep(s, a) && canSailDeep(s, b);
      const next = (x) => isZone(x) ? [...ZONES.get(x).nb.filter(n => zoneOk(ZONES.get(n), deep)), ...ZONES.get(x).land.filter(t => portsB.has(t))] : zonesOf(x).filter(z => zoneOk(ZONES.get(z), deep));
      const path = bfs(portsA, portsB, next, (n) => isZone(n) && !seaBlocked(n), TRADE.maxSeaSteps);
      if (path) {
        const value = base * (1 + TRADE.perStep * Math.min(path.length - 1, TRADE.maxStepBonus)) * TRADE.seaMult;
        if (!best || value > best.value) best = { kind: 'sea', path, value };
      }
    }
    const prev = T.routes[key];
    const route = best ? { a, b, kind: best.kind, path: best.path, value: Math.round(best.value * 100) / 100, cut: false } : { a, b, kind: prev?.kind ?? 'land', path: prev?.path ?? [], value: 0, cut: true };
    const pl = s.playerCivilizationId;
    if (prev && !prev.cut && route.cut && (a === pl || b === pl)) news(s)({ kind: 'trade', text: `The trade route between ${s.civilizations[a].displayName} and ${s.civilizations[b].displayName} is cut.`, civIds: [a, b], importance: 2 });
    if (prev && prev.cut && !route.cut && (a === pl || b === pl)) news(s)({ kind: 'trade', text: `Trade flows again between ${s.civilizations[a].displayName} and ${s.civilizations[b].displayName}.`, civIds: [a, b], importance: 1 });
    T.routes[key] = route;
  }
  for (const k of Object.keys(T.routes)) if (!seen.has(k)) delete T.routes[k];
}
function bfs(starts, goals, next, ok, maxSteps) {
  const prev = new Map(starts.map(x => [x, null])); let frontier = starts.slice();
  for (const x of starts) if (goals.has(x)) return [x];
  for (let d = 0; d < maxSteps && frontier.length; d++) {
    const nf = [];
    for (const x of frontier) for (const n of next(x)) {
      if (prev.has(n)) continue;
      if (!goals.has(n) && !ok(n)) continue;
      prev.set(n, x);
      if (goals.has(n)) { const path = [n]; let c = x; while (c) { path.unshift(c); c = prev.get(c); } return path; }
      nf.push(n);
    }
    frontier = nf;
  }
  return null;
}

/* ---------- 7. production and construction (with governor automation) ---------- */
function productionAndConstruction(s) {
  for (const t of Object.values(s.territories)) {
    if (!t.owner) continue;
    const y = pace(s, t.owner);
    const city = s.cities[t.id]; if (!city || city.ruins) continue;
    const pq = s.production[t.id] || (s.production[t.id] = { queue: [] });
    if (t.automation && pq.queue.length === 0 && (t.governorId || !s.civilizations[t.owner]?.isPlayer)) governorChoose(s, t);   // your own land is automatic only under a leader (0.22)
    const cm = civMods(s, t.owner); const tm = territoryMods(s, t.id);
    let speed = 1 + ((tm.buildSpeed || 0) + (cm.buildSpeed || 0) + (knows(s, t.owner, 'construction') ? 20 : 0)) / 100;
    if (city.siege) speed *= 0.3;
    let budget = y * speed;
    while (budget > 0 && pq.queue.length) {
      const item = pq.queue[0];
      const unitSpeed = item.kind === 'unit' && city.buildings.includes('barracks') ? 2 : 1;
      const need = item.yearsLeft / unitSpeed;
      if (budget >= need) {
        budget -= need; pq.queue.shift(); complete(s, t, city, item);
      } else { item.yearsLeft -= budget * unitSpeed; budget = 0; }
    }
  }
}
function complete(s, t, city, item) {
  const civ = s.civilizations[t.owner];
  if (item.kind === 'building') {
    const b = BUILDING_BY_ID[item.id];
    if (b.replaces) city.buildings = city.buildings.filter(x => x !== b.replaces);
    city.buildings.push(item.id);
    const before = city.walls || 0;
    city.walls = Math.max(0, ...city.buildings.map(x => BUILDING_BY_ID[x]?.effects?.walls || 0));
    if (city.walls > before) city.wallHp = 100;
    if (civ.isPlayer) news(s)({ kind: 'built', text: `${b.name} completed in ${city.name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'rail') {
    t.roads = 2;
    if (civ.isPlayer) news(s)({ kind: 'built', text: `The railway reaches ${terr(t.id).name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'road') {
    t.roads = 1;
    if (civ.isPlayer) news(s)({ kind: 'built', text: `A road now runs through ${terr(t.id).name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'unit') {
    city.garrison[item.id] = (city.garrison[item.id] || 0) + item.count;
    if (civ.isPlayer) news(s)({ kind: 'recruited', text: `${item.count} ${UNIT_BY_ID[item.id].name} ready in ${city.name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'upgrade') {
    city.level = item.level;
    if (civ.isPlayer || item.level >= 4) news(s)({ kind: 'city', text: `${city.name} grows into a ${CITY_LEVELS.find(c => c.level === item.level).name}.`, civIds: [civ.id], territoryId: t.id, importance: civ.isPlayer ? 2 : 0 });
  }
}
/** Governor logic: picks the next project from the territory's priorities. Used by the player's
 *  automated territories and by every AI nation (charter: the AI reuses the governor). */
export function governorChoose(s, t) {
  const civId = t.owner; const city = s.cities[t.id];
  const pr = t.priorities || s.civilizations[civId].automationDefaults || {};
  const mt = terr(t.id);
  const stock = s.resources[civId];
  const options = availableBuildings(s, t.id);
  const atWarNow = Object.entries(s.diplomacy).some(([k, r]) => r.status === 'war' && k.split('|').includes(civId)); // this nation's wars only
  const score = (b) => {
    const e = b.effects; let v = 0;
    v += (e.foodPct || 0) / 10 * (pr.food || 0) + (e.growth || 0) * 20 * (pr.growth || 0) + (e.capacityPct || 0) / 10 * (pr.growth || 0);
    v += (e.harbor ? 1.5 : 0) * ((pr.wealth || 0) + (pr.food || 0)) / 2;
    const wantWood = (stock.wood || 0) < 250, wantStone = (stock.stone || 0) < 400; // stewards stop over-producing what is piling up
    v += ((wantWood ? (e.wood || 0) * (mt.terrain === 'woodland' || mt.terrain === 'jungle' ? 2 : 1) : 0) + (wantStone ? (e.stone || 0) * (mt.terrain === 'mountains' ? 2 : 1) : 0) + (e.buildSpeed || 0) / 10) * (pr.industry || 0);
    v += ((e.gold || 0) + (e.goldPct || 0) / 10) * (pr.wealth || 0) + (e.research || 0) * 2 * (pr.wealth || 0) / 2;
    v += ((e.walls || 0) * 0.5 + (e.recruitSpeed ? 0.8 : 0) + (e.unitStrength ? 0.5 : 0)) * (pr.military || 0) * (city.siege || atWarNow ? 2.5 : 1);
    if (e.stone && (stock.stone || 0) < 120) v += 3;
    // extraction: mines, stud farms and refineries on a revealed deposit of the resource they double
    const dep = depositsOf(mt).filter(id => STRATEGIC_BY_ID[id].extract === b.id && knows(s, civId, STRATEGIC_BY_ID[id].reveal));
    if (dep.length) v += 4 * dep.length * (((pr.industry ?? 3) + (pr.military ?? 2)) / 5);
    else if (b.id === 'mine' || b.id === 'stud_farm') return 0;
    v += ((e.stability || 0) / 5 + (e.influence || 0) * 3) * (pr.construction || 0);
    const cost = Object.values(b.cost).reduce((a, c) => a + c, 0);
    return v / (1 + cost / 120);
  };
  const ranked = options.map(b => [b, score(b)]).filter(x => x[1] > 0);
  if (knows(s, civId, 'railways') && t.roads === 1) {
    const railLinked = t.id === s.civilizations[civId].capitalId || mt.adj.some(n => s.territories[n].owner === civId && s.territories[n].roads >= 2);
    if (railLinked) ranked.push([{ id: '__rail', cost: RAIL.cost, years: RAIL.years }, 3 * (((pr.wealth ?? 3) + (pr.industry ?? 3) + (pr.military ?? 2)) / 8)]);
  }
  if (knows(s, civId, 'the_wheel') && !(t.roads > 0)) {
    const linked = t.id === s.civilizations[civId].capitalId || mt.adj.some(n => s.territories[n].owner === civId && s.territories[n].roads > 0);
    const v = 2.5 * (((pr.wealth ?? 3) + (pr.industry ?? 3)) / 6) * 1.6 / (1 + 80 / 120);
    if (linked) ranked.push([{ id: '__road', cost: ROAD.cost, years: ROAD.years }, v]);
  }
  ranked.sort((a, b) => b[1] - a[1]);
  for (const [b] of ranked) {
    if (affordable(s, civId, b.cost) === true && keepsReserve(s, civId, b.cost)) {
      if (b.id === '__rail') { pay(s, civId, b.cost); s.production[t.id].queue.push({ qid: nextQid(s), kind: 'rail', id: 'rail', yearsLeft: RAIL.years, totalYears: RAIL.years, auto: true }); return; }
      if (b.id === '__road') { pay(s, civId, b.cost); s.production[t.id].queue.push({ qid: nextQid(s), kind: 'road', id: 'road', yearsLeft: ROAD.years, totalYears: ROAD.years, auto: true }); return; }
      pay(s, civId, b.cost);
      s.production[t.id].queue.push({ qid: nextQid(s), kind: 'building', id: b.id, yearsLeft: b.years, totalYears: b.years, auto: true });
      return;
    }
  }
  // city growth when the population allows it
  const nxt = CITY_LEVELS.find(c => c.level === city.level + 1);
  if (nxt && t.pop >= nxt.minPop && (!nxt.requires || knows(s, civId, nxt.requires)) && affordable(s, civId, nxt.cost) === true && keepsReserve(s, civId, nxt.cost)) {
    pay(s, civId, nxt.cost);
    s.production[t.id].queue.push({ qid: nextQid(s), kind: 'upgrade', id: 'city_level', level: nxt.level, yearsLeft: 20, totalYears: 20, auto: true });
  }
}
function keepsReserve(s, civId, cost) {
  const st = s.resources[civId]; const reserve = s.civilizations[civId].isPlayer ? 0.35 : 0.25;
  return Object.entries(cost).every(([k, v]) => (st[k] - v) >= 0 && (st[k] - v) >= st[k] * reserve - 1);
}

/* ---------- 8. research and era checks ---------- */
function researchAndEraChecks(s) {
  // Minor tech diffusion / soft rubber-band across living non-tribe nations so no nation drifts wildly out of sync
  const eraIndices = Object.values(s.civilizations).filter(c => c.alive && !c.isTribe).map(c => ERA_BY_ID[c.eraId]?.index ?? 0).sort((a, b) => a - b);
  const medianEra = eraIndices.length ? eraIndices[Math.floor(eraIndices.length / 2)] : 0;
  for (const id of civIds(s)) {
    const y = pace(s, id);
    const R = s.research[id]; const civ = s.civilizations[id];
    // a tech already known (gained another way) or no longer valid is dropped rather than researched twice
    if (R.current && (!TECH_BY_ID[R.current] || TECH_BY_ID[R.current].locked || (!TECH_BY_ID[R.current].repeatable && R.known.includes(R.current)))) R.current = null;
    if (!R.current && !nextFromQueue(R)) { if (R.progress > 50) R.progress = 50; continue; }
    const myEra = ERA_BY_ID[civ.eraId]?.index ?? 0;
    const gap = medianEra - myEra;
    const diffusion = civ.isTribe ? 1 : (gap > 0 ? 1 + Math.min(0.15, gap * 0.06) : (gap <= -2 ? 0.95 : 1));
    R.progress += realmYield(s, id).research * y * diffusion;
    const tech = TECH_BY_ID[R.current];
    const cost = techCost(s, id, tech);
    if (R.progress >= cost) {
      R.progress -= cost; R.current = null;
      nextFromQueue(R);
      learnTech(s, id, tech.id, news(s));
      if (civ.isPlayer) news(s)({ kind: 'tech', text: `${civ.displayName} discovers ${tech.name}${tech.repeatable ? ' ' + roman(R.futureLevel) : ''}.`, civIds: [id], importance: tech.breakthrough ? 3 : 2 });
      // knowledge spreads slowly to trade partners (charter §14): 10% head start
      for (const [k, rel] of Object.entries(s.diplomacy)) if (rel.trade && k.split('|').includes(id)) { const other = k.split('|').find(x => x !== id); const OR = s.research[other]; if (OR && OR.current === tech.id) OR.progress += tech.cost * 0.1; }
    }
    if (R.progress > 0 && !R.current) R.progress = Math.min(R.progress, 50);
  }
}

/* ---------- 9. military: movement, battles, sieges, raids, conquest ---------- */
function militaryUpdates(s) {
  const r = rngOf(s);
  dismissLevies(s);
  planFronts(s);
  AIRMAP = airBases(s);
  // movement (orders persist across turns until the destination is reached)
  const armies = Object.values(s.armies).sort((a, b) => a.id.localeCompare(b.id));
  clearStaleOrders(s);
  // who stands where (land armies), kept up to date as armies march — avoids scanning every army at every step
  const occ = new Map(); const place = (a, tid) => { if (!occ.has(tid)) occ.set(tid, new Set()); occ.get(tid).add(a); };
  for (const a of Object.values(s.armies)) if (!isFleet(a)) place(a, a.territoryId);
  const moveTo = (a, tid) => { occ.get(a.territoryId)?.delete(a); a.territoryId = tid; place(a, tid); };
  for (const a of armies) {
    if (!s.armies[a.id] || !a.order) continue;
    if (isFleet(a)) { moveFleet(s, a); continue; }
    const path = findPath(s, a.owner, a.territoryId, a.order.targetId, a.order.stance);
    if (!path) { a.order = null; continue; }
    let steps = armySpeed(s, a);
    let i = 0;
    while (steps > 0 && i < path.length - 1) {
      const cur = path[i], next = path[i + 1];
      const bySea = !terr(cur).adj.includes(next);
      if (bySea) {
        // a sea voyage: enemy galleys in a sea zone bar the way unless our own ships contest that zone
        const voyage = voyagePath(cur, next, voyageRange(s, a.owner), canSailDeep(s, a.owner), (z) => !!fleetBlocker(s, a.owner, z));
        if (!voyage) {
          if (s.civilizations[a.owner].isPlayer) news(s)({ kind: 'navy', text: `${a.name} cannot sail to ${terr(next).name}: enemy galleys hold the waters. Send a fleet to clear the way.`, civIds: [a.owner], territoryId: cur, importance: 2 });
          break;
        }
        moveTo(a, next); i++; steps = 0; // landing ends the march
      } else {
        moveTo(a, next); i++;
        steps -= stepCost(s, a.owner, cur, next);
      }
      // stop on entering enemy territory or meeting hostile armies
      const owner = s.territories[next].owner;
      if ((owner && atWar(s, a.owner, owner)) || [...(occ.get(next) || [])].some(x => x !== a && s.armies[x.id] && atWar(s, a.owner, x.owner))) break;
    }
    if (a.territoryId === a.order.targetId && a.order.stance !== 'attack' && a.order.stance !== 'raid') a.order = null;
  }
  // battles: soldiers fight soldiers on land, galleys fight galleys at sea
  const byTerr = new Map();
  for (const a of Object.values(s.armies)) { if (!byTerr.has(a.territoryId)) byTerr.set(a.territoryId, []); byTerr.get(a.territoryId).push(a); }
  for (const [tid, all] of byTerr) for (const naval of [true, false]) {
    if (!naval && isZone(tid)) { for (const a of all) if (!isFleet(a) && !unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; } continue; } // no land battles at sea; drop emptied hulls
    const list = all.filter(a => isFleet(a) === naval && unitCount(a.units) > 0);
    const owners = [...new Set(list.map(a => a.owner))];
    for (let i = 0; i < owners.length; i++) for (let j = i + 1; j < owners.length; j++) {
      if (!atWar(s, owners[i], owners[j])) continue;
      const A = list.filter(a => a.owner === owners[i] && s.armies[a.id]); const B = list.filter(a => a.owner === owners[j] && s.armies[a.id]);
      if (!A.length || !B.length) continue;
      const landOwner = s.territories[tid]?.owner;
      const [att, def] = landOwner === owners[j] ? [A, B] : landOwner === owners[i] ? [B, A] : (Math.max(...A.map(a => a.order ? 1 : 0)) >= Math.max(...B.map(b => b.order ? 1 : 0)) ? [A, B] : [B, A]);
      fieldBattle(s, tid, att, def, r, naval);
    }  }
  // ships whose port was lost (captured, razed) put out to sea
  for (const a of Object.values(s.armies)) if (isFleet(a) && !isZone(a.territoryId) && !friendlyPort(s, a.owner)(a.territoryId)) { const z = zonesOf(a.territoryId)[0]; if (z) { a.territoryId = z; a.order = null; } else { releaseGeneral(s, a); delete s.armies[a.id]; } }
  updateBlockades(s);
  strategicBombing(s, r);
  // sieges, assaults and raids against enemy cities
  const landAt = new Map(); for (const a of Object.values(s.armies)) if (!isFleet(a)) { if (!landAt.has(a.territoryId)) landAt.set(a.territoryId, []); landAt.get(a.territoryId).push(a); }
  for (const t of Object.values(s.territories)) {
    if (!t.owner) continue;
    const city = s.cities[t.id];
    const here = (landAt.get(t.id) || []).filter(a => s.armies[a.id]);
    if (!here.length) { if (city?.siege) city.siege = null; continue; }
    const besiegers = here.filter(a => atWar(s, a.owner, t.owner) && a.order && (a.order.stance === 'attack' || a.order.stance === 'raid') && a.order.targetId === t.id);
    const defendersField = here.filter(a => a.owner === t.owner || allied(s, a.owner, t.owner));
    if (!besiegers.length) { if (city?.siege) { city.siege = null; } continue; }
    if (defendersField.length) continue; // field armies must be beaten first
    const attackerId = besiegers[0].owner;
    const raiders = besiegers.filter(a => a.order.stance === 'raid');
    if (raiders.length === besiegers.length) { raid(s, t, raiders, r); continue; }
    siegeTurn(s, t, city, besiegers.filter(a => a.owner === attackerId && a.order.stance === 'attack'), r);
  }
  // remove empty armies
  for (const a of Object.values(s.armies)) if (!unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; }
  clearStaleOrders(s);
  saveRng(s, r);
}
/** The owner of enemy galleys that hold tid against civId (no friendly or allied ships there). */
function fleetBlocker(s, civId, tid) {
  const here = Object.values(s.armies).filter(x => x.territoryId === tid && isFleet(x));
  const enemy = here.find(x => atWar(s, civId, x.owner));
  if (!enemy) return null;
  return here.some(x => x.owner === civId || allied(s, civId, x.owner)) ? null : enemy.owner;
}
function moveFleet(s, a) {
  const path = findFleetPath(s, a.owner, a.territoryId, a.order.targetId);
  if (!path) { a.order = null; return; }
  let steps = armySpeed(s, a), i = 0;
  while (steps > 0 && i < path.length - 1) {
    a.territoryId = path[++i]; steps -= 1;
    if (Object.values(s.armies).some(x => x.territoryId === a.territoryId && isFleet(x) && atWar(s, a.owner, x.owner))) break;
  }
  if (a.territoryId === a.order.targetId && a.order.stance === 'move') a.order = null;
}
/** A port (Harbor city) is blockaded while enemy galleys hold one of its sea zones and none of its
 *  owner's (or allies') ships contest that zone. */
function updateBlockades(s) {
  const pl = s.playerCivilizationId;
  const fleetsAt = new Set();
  for (const a of Object.values(s.armies)) if (isFleet(a)) fleetsAt.add(a.territoryId);
  for (const t of Object.values(s.territories)) {
    const was = t.blockadedBy || null;
    let now = null;
    if (t.owner && hasHarbor(s, t.id)) for (const z of zonesOf(t.id)) if (fleetsAt.has(z)) { now = fleetBlocker(s, t.owner, z); if (now) break; }
    if (now) t.blockadedBy = now; else if (was) delete t.blockadedBy;
    if (now && !was && (t.owner === pl || now === pl)) news(s)({ kind: 'navy', text: `${s.civilizations[now].displayName} blockade ${s.cities[t.id]?.name ?? terr(t.id).name}.`, civIds: [now, t.owner], territoryId: t.id, importance: 2 });
  }
}
/** Attack/raid orders end once the target is ours, unowned, or no longer an enemy (QA defect 1). */
function clearStaleOrders(s) {
  for (const a of Object.values(s.armies)) {
    if (!a.order) continue;
    if (a.order.holding) { a.order = null; continue; }
    if (isFleet(a)) { if (a.order.stance === 'attack' && !fleetTargetHostileZ(s, a.owner, a.order.targetId)) a.order = null; continue; }
    if (a.order.stance === 'attack' || a.order.stance === 'raid') {
      const owner = s.territories[a.order.targetId]?.owner;
      const hostileThere = Object.values(s.armies).some(x => x.territoryId === a.order.targetId && atWar(s, a.owner, x.owner));
      if (!hostileThere && (!owner || owner === a.owner || !atWar(s, a.owner, owner))) a.order = null;
    }
  }
}
const gpOf = (s, a) => (a.generalId ? s.greatPeople[a.generalId] : null);
const merge = (list) => { const u = {}; for (const a of list) for (const [k, n] of Object.entries(a.units)) u[k] = (u[k] || 0) + n; return u; };
const hasMounted = (units) => Object.entries(units).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.mounted);
function fieldBattle(s, tid, att, def, r, naval = false) {
  const aCiv = att[0].owner, dCiv = def[0].owner;
  const au = merge(att), du = merge(def);
  const attDeployed = countArmiesMen(att), defDeployed = countArmiesMen(def);
  const aEnc = !naval && att.some(a => isEncircled(s, a, terr));
  const dEnc = !naval && def.some(d => isEncircled(s, d, terr));
  const aT = naval ? null : tacticOf(s, att[0], au), dT = naval ? null : tacticOf(s, def[0], du);
  const sky = naval ? 1 : airMult(s, tid, aCiv, dCiv, au, du);
  const aS = unitsStrength(s, aCiv, au, { attacking: true, general: gpOf(s, att[0]), naval, vs: du, battleTerrain: tid, army: att[0] }) * r.range(0.85, 1.15) * diffMult(s, aCiv) * tacticMult(aT, dT, au, false) * sky;
  const dS = unitsStrength(s, dCiv, du, { attacking: false, terrainId: tid, general: gpOf(s, def[0]), naval, vs: au, army: def[0] }) * r.range(0.85, 1.15) * diffMult(s, dCiv) * (def.some(d => d.order?.stance === 'defend') ? 1.15 : 1) * tacticMult(dT, aT, du, true) / sky;
  const attackerWins = aS > dS;
  const ratio = attackerWins ? dS / Math.max(1, aS) : aS / Math.max(1, dS);
  const winLoss = 0.08 + 0.25 * ratio, loseLoss = 0.35 + 0.35 * (1 - ratio);
  // support: field surgeons and medical corps save lives
  const aSup = supportOf(au), dSup = supportOf(du);
  const _trenchLv = s.territories?.[tid]?.fieldWorks?.trenches || 0;
  const _sommeMult = _trenchLv > 0 ? (1 + 0.22 * _trenchLv) : 1; // Historically accurate Somme/Verdun trench attrition
  const aMed = (1 + aSup.casualtyPct / 100) * _sommeMult, dMed = (1 + dSup.casualtyPct / 100) * (1 + 0.14 * _trenchLv);
  for (const a of att) { const _cmA = (s.civilizations[a.owner]?.industrialDoctrine === 'trench_attrition' ? INDUSTRIAL_DOCTRINES.trench_attrition.casualtyMult : 1) * (BATTLE_PLANS[a.battlePlan]?.casMult ?? 1) * (GOLD_SKILLS[s.greatPeople?.[a.generalId]?.goldSkill]?.casMult ?? 1); applyArmyCasualties(a, (attackerWins ? winLoss : loseLoss) * aMed * _cmA); if (unitCount(a.units) > 0) { grantArmyExperience(a, attackerWins, 0.7 + ratio); grantCommanderExperience(s, a, attackerWins); if (attackerWins && armyAvgRank(a) >= 2 && r.chance(0.25) && Object.values(s.greatPeople || {}).filter(g => g.civId === a.owner && g.alive).length < maxGreatPeopleCap(s, a.owner)) promoteVeteranFromArmy(s, a.owner, a.id, news(s)); } }
  for (const d of def) { const _cmD = (s.civilizations[d.owner]?.industrialDoctrine === 'trench_attrition' ? INDUSTRIAL_DOCTRINES.trench_attrition.casualtyMult : 1) * (BATTLE_PLANS[d.battlePlan]?.casMult ?? 1) * (GOLD_SKILLS[s.greatPeople?.[d.generalId]?.goldSkill]?.casMult ?? 1); applyArmyCasualties(d, (attackerWins ? loseLoss : winLoss) * dMed * _cmD); if (unitCount(d.units) > 0) { grantArmyExperience(d, !attackerWins, 0.7 + ratio); grantCommanderExperience(s, d, !attackerWins); } }
  const attRem = countArmiesMen(att), defRem = countArmiesMen(def);
  recordBattleStats(s, {
    attArmies: att, defArmies: def, attackerWins,
    attKia: Math.max(0, attDeployed - attRem), defKia: Math.max(0, defDeployed - defRem),
    captives: Math.round(Math.max(0, (attackerWins ? defDeployed - defRem : attDeployed - attRem)) * 0.22),
  });
  for (const cid of new Set(att.map(x => x.owner))) addBattleWarExhaustion(s, cid, Math.max(0, attDeployed - attRem));
  for (const cid of new Set(def.map(x => x.owner))) addBattleWarExhaustion(s, cid, Math.max(0, defDeployed - defRem));
  const losers = attackerWins ? def : att;
  for (const l of losers) retreat(s, l);
  const name = placeName(s, tid);
  const civA = s.civilizations[aCiv], civD = s.civilizations[dCiv];
  const big = civA.isPlayer || civD.isPlayer;
  const tact = aT && dT ? `${TACTICS[aT].name} vs ${TACTICS[dT].name}` : '';
  const pursuitA = shareOf(au, d => d.mounted || d.role === 'armor' || d.role === 'lightcav');
  const pursuitD = shareOf(du, d => d.mounted || d.role === 'armor' || d.role === 'lightcav');
  const attStats = breakdownCasualties({ deployed: attDeployed, remaining: attRem, isWinner: attackerWins, medSavePct: aSup.casualtyPct, encircled: aEnc, pursuitShare: pursuitD, decisive: ratio < 0.45 });
  const defStats = breakdownCasualties({ deployed: defDeployed, remaining: defRem, isWinner: !attackerWins, medSavePct: dSup.casualtyPct, encircled: dEnc, pursuitShare: pursuitA, decisive: ratio < 0.45 });
  const br = recordBattleReport(s, {
    territoryId: tid, placeName: name, naval, siege: false,
    attackerId: aCiv, defenderId: dCiv, attackerWins, attStats, defStats, ratio,
    attGeneral: gpOf(s, att[0])?.name || null, defGeneral: gpOf(s, def[0])?.name || null,
    tacticText: tact, encircled: attackerWins ? dEnc : aEnc,
  });
  const rankTag = br ? ` — ${br.winRankLabel}${br.isLegendary ? ' ★' : ''}` : '';
  news(s)({ kind: naval ? 'navy' : 'battle', text: `${naval ? 'Sea battle off' : 'Battle of'} ${name}: ${(attackerWins ? civA : civD).displayName} defeat${(attackerWins ? civA : civD).isPlayer ? '' : 's'} ${(attackerWins ? civD : civA).displayName}${tact ? ` (${tact})` : ''}${rankTag}.`, civIds: [aCiv, dCiv], territoryId: tid, importance: big ? 3 : (br?.isLegendary ? 2 : unitCount(au) + unitCount(du) > 12 ? 1 : 0) });
  warScore(s, attackerWins ? aCiv : dCiv, attackerWins ? dCiv : aCiv, 1 + unitCount(attackerWins ? du : au) / 4);
}
/* ---------- Medieval: commanded battles ---------- */
const shareOf = (units, pred) => { let n = 0, k = 0; for (const [u, c] of Object.entries(units)) { n += c; if (pred(UNIT_BY_ID[u] || {})) k += c; } return n ? k / n : 0; };
/** An army's tactic: the commander's choice (Chivalry), else the AI's reading of its own troops. */
export function tacticOf(s, army, units) {
  if (!knows(s, army.owner, 'chivalry')) return null;
  if (army.tactic) return army.tactic;
  if (s.civilizations[army.owner]?.isPlayer) return 'hold';
  const m = shareOf(units, d => d.mounted), rg = shareOf(units, d => d.ranged);
  return m >= 0.4 ? 'charge' : rg >= 0.4 ? 'skirmish' : (hashString(army.id) % 2 ? 'flank' : 'hold');
}
export function tacticMult(mine, theirs, units, defending) {
  if (!mine) return 1;
  let pct = 0;
  if (theirs && TACTICS[mine].beats === theirs) pct += TACTIC_RULES.win;
  if (theirs && TACTICS[theirs].beats === mine) pct += TACTIC_RULES.lose;
  if (mine === 'charge') pct += TACTIC_RULES.mountedCharge * shareOf(units, d => d.mounted);
  if (mine === 'skirmish') pct += TACTIC_RULES.rangedSkirmish * shareOf(units, d => d.ranged);
  if (mine === 'hold' && defending) pct += TACTIC_RULES.holdDefending;
  return 1 + pct / 100;
}
function diffMult(s, civId) { const D = difficultyOf(s); return s.civilizations[civId]?.isPlayer ? D.playerCombat : D.aiCombat; }
function casualties(units, share) {
  for (const u of Object.keys(units)) { const loss = Math.round(units[u] * share); units[u] = Math.max(0, units[u] - loss); if (!units[u]) delete units[u]; }
}
function retreat(s, a) {
  if (!s.armies[a.id] || !unitCount(a.units)) return;
  const opts = isFleet(a) ? fleetNeighbors(s, a.owner, a.territoryId, friendlyPort(s, a.owner)) : terr(a.territoryId).adj;
  const back = isFleet(a) ? (opts.find(n => !isZone(n)) ?? opts.find(n => isZone(n) && !Object.values(s.armies).some(x => x.territoryId === n && isFleet(x) && atWar(s, a.owner, x.owner))))
    : opts.find(n => s.territories[n].owner === a.owner) ?? opts.find(n => !s.territories[n].owner || allied(s, a.owner, s.territories[n].owner));
  if (back) { a.territoryId = back; a.order = null; }
  else { releaseGeneral(s, a); delete s.armies[a.id]; }
}
/**
 * Taking a city.
 *  - No walls (Ancient and Bronze Age cities): the attackers storm it at once against the garrison
 *    and a levy of townsfolk.
 *  - Walls (Iron Age): the city must be besieged. Each turn the walls are battered (catapults help)
 *    and food stores dwindle (a harbor supplies the city by sea unless blockaded). The attacker may
 *    storm the walls at any time — at a heavy disadvantage until they are breached — or wait for
 *    starvation or the breach.
 */
function siegeTurn(s, t, city, besiegers, r) {
  if (!besiegers.length) return;
  const y = years(s, t.owner) / paceMult(s); // siege stores and walls count real campaign time, not World Pace
  const att = besiegers[0].owner;
  const au = merge(besiegers);
  if (!city || city.ruins) { capture(s, t, att, besiegers[0].order.fate, r); return; }
  const say = news(s); const involved = s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer;
  const walled = (city.walls || 0) > 0;
  const standing = walled && (city.wallHp ?? 100) > 0;
  if (!city.siege || city.siege.by !== att) {
    city.siege = { by: att, turns: 0, walled };
    if (walled) say({ kind: 'siege', text: `${s.civilizations[att].displayName} lay siege to ${city.name}.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
  }
  city.siege.turns++; city.siege.walled = walled;
  const storming = !standing || besiegers.some(a => a.order.assault);
  if (storming) {
    // townspeople take up arms: a levy of the population defends alongside the garrison
    const levy = { militia: Math.max(1, Math.round(t.pop / 6)) };
    const w = effectiveWalls(city);
    const gS = unitsStrength(s, t.owner, city.garrison, { attacking: false, terrainId: t.id, walls: w }) + unitsStrength(s, t.owner, levy, { attacking: false, walls: w }) * 0.5 + 1 + city.level;
    const aS = unitsStrength(s, att, au, { attacking: true, siege: true, general: gpOf(s, besiegers[0]), vs: city.garrison }) * (standing ? SIEGE.stormPenalty : 1) * airMult(s, t.id, att, t.owner) ** 2;
    const need = walled ? (standing ? 1 : 0.9) : 1.1;
    const attDep = countArmiesMen(besiegers), defDep = countUnitsMen(city.garrison) + countUnitsMen(levy);
    const aRoll = aS * r.range(0.85, 1.15), dRoll = gS * need;
    if (aRoll > dRoll) {
      const aLoss = standing ? 0.22 : 0.14;
      for (const a of besiegers) applyArmyCasualties(a, aLoss);
      const attRem = countArmiesMen(besiegers);
      const attStats = breakdownCasualties({ deployed: attDep, remaining: attRem, isWinner: true, medSavePct: supportOf(au).casualtyPct, decisive: true });
      const defStats = breakdownCasualties({ deployed: defDep, remaining: 0, isWinner: false, encircled: true, decisive: true });
      recordBattleReport(s, { territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: true, attStats, defStats, ratio: dRoll / Math.max(1, aRoll), attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: walled ? 'Breach Assault' : 'City Storming', encircled: true });
      city.garrison = {}; capture(s, t, att, besiegers[0].order.fate, r); return;
    }
    const loss = standing ? 0.35 : 0.25;
    for (const a of besiegers) { applyArmyCasualties(a, loss); if (a.order) a.order.assault = false; }
    casualties(city.garrison, 0.15);
    const attRem = countArmiesMen(besiegers), defRem = countUnitsMen(city.garrison) + Math.round(countUnitsMen(levy) * 0.85);
    const attStats = breakdownCasualties({ deployed: attDep, remaining: attRem, isWinner: false, medSavePct: supportOf(au).casualtyPct });
    const defStats = breakdownCasualties({ deployed: defDep, remaining: defRem, isWinner: true });
    recordBattleReport(s, { territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: false, attStats, defStats, ratio: aRoll / Math.max(1, dRoll), attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: 'Repelled Assault' });
    say({ kind: 'siege', text: `${walled ? 'The storming of' : 'The assault on'} ${city.name} is thrown back.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
    return;
  }
  // a proper siege: batter the walls, starve the city
  const engines = Object.entries(au).reduce((n, [u, k]) => n + (UNIT_BY_ID[u]?.siege ? k : 0), 0);
  const gTrait = gpOf(s, besiegers[0]) ? (GREAT_PERSON_TRAITS.find(x => x.id === gpOf(s, besiegers[0]).trait)?.general?.siege || 0) : 0;
  const dmg = (SIEGE.wallDamageBase + SIEGE.wallDamagePerEngine * engines) / city.walls * clamp(y / 2, 0.5, 2) * (1 + gTrait / 100);
  city.wallHp = Math.max(0, (city.wallHp ?? 100) - dmg);
  const supplied = hasHarbor(s, t.id) && !t.blockadedBy;
  const eat = (3 + t.pop * 0.15) * clamp(y / 2, 0.5, 2) * (supplied ? SIEGE.seaSupplyMult : t.blockadedBy ? SIEGE.blockadeMult : 1);
  city.foodStore = (city.foodStore ?? foodStoreCap(city)) - eat;
  city.damage = Math.min(100, (city.damage || 0) + 2);
  if (city.foodStore <= 0) {
    casualties(city.garrison, 0.3);
    say({ kind: 'siege', text: `${city.name} surrenders from starvation.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 1 });
    city.garrison = {};
    capture(s, t, att, besiegers[0].order.fate, r);
  } else if (city.wallHp <= 0 && dmg > 0 && city.wallHp + dmg > 0) {
    say({ kind: 'siege', text: `The walls of ${city.name} are breached!`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 0 });
  }
}
function raid(s, t, raiders, r) {
  const att = raiders[0].owner;
  const walled = effectiveWalls(s.cities[t.id]) > 0; // walls keep the town safe; only the countryside is plundered
  const share = walled ? 0.5 : 1;
  const loot = Math.min(s.resources[t.owner].gold * 0.15, 5 + t.pop * 0.8) * share;
  const food = Math.min(s.resources[t.owner].food * 0.15, 5 + t.pop) * share;
  s.resources[t.owner].gold -= loot; s.resources[att].gold += loot;
  s.resources[t.owner].food -= food; s.resources[att].food += food;
  t.devastation = Math.min(60, (t.devastation || 0) + 25);
  t.pop = Math.max(0.3, t.pop * 0.97);
  if (s.cities[t.id] && !walled && s.cities[t.id].level === 1) s.cities[t.id].damage = Math.min(100, s.cities[t.id].damage + 35);
  for (const a of raiders) a.order = null;
  news(s)({ kind: 'raid', text: `${s.civilizations[att].displayName} raid ${terr(t.id).name}, carrying off ${Math.round(loot)} gold.`, civIds: [att, t.owner], territoryId: t.id, importance: (s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer) ? 2 : 0 });
  if (s.cities[t.id]?.damage >= 100) { s.cities[t.id].ruins = true; s.cities[t.id].buildings = []; s.cities[t.id].walls = 0; news(s)({ kind: 'raid', text: `${s.cities[t.id].name} is burned to the ground.`, civIds: [att, t.owner], territoryId: t.id, importance: 2 }); }
}
/** Conquest: ownership transfers immediately; a different culture starts at 50% productivity (charter §10). */
export function capture(s, t, newOwner, fate = 'occupy', r) {
  const oldOwner = t.owner; const city = s.cities[t.id];
  const oldCiv = s.civilizations[oldOwner], newCiv = s.civilizations[newOwner];
  t.owner = newOwner; t.automation = !newCiv?.isPlayer; t.governorId = null;
  if (t.priorities) t.priorities = null;
  if (t.colony) t.colony = newOwner; // a captured colony stays a colony, of its new master
  const sameCulture = t.cultureId === (newCiv.isPlayer ? 'player' : newCiv.cultureId);
  t.integration = sameCulture ? 100 : BALANCE.conquestProductivity * 100;
  if (city) {
    city.siege = null; city.foodStore = 20; city.garrison = {};
    s.production[t.id] = { queue: [] };
    if (fate === 'sack') { const loot = 20 + t.pop * 2; s.resources[newOwner].gold += loot; t.pop *= 0.8; city.damage = Math.min(100, city.damage + 30); }
    if (fate === 'raze') { city.ruins = true; city.buildings = []; city.walls = 0; city.level = 1; t.pop *= 0.4; }
    else if (city.level > 1 && r?.chance(0.5)) city.level -= 1;
  }
  for (const a of Object.values(s.armies)) if (a.territoryId === t.id && a.owner === newOwner && a.order?.targetId === t.id) a.order = null;
  for (const gp of Object.values(s.greatPeople)) if (gp.role === 'governor' && gp.assignment === t.id) { gp.role = 'none'; gp.assignment = null; }
  const verb = fate === 'raze' ? 'razes' : fate === 'sack' ? 'sacks' : 'captures';
  news(s)({ kind: 'conquest', text: `${newCiv.displayName} ${verb} ${city?.name ?? terr(t.id).name} from ${oldCiv.displayName}.`, civIds: [newOwner, oldOwner], territoryId: t.id, importance: (newCiv.isPlayer || oldCiv.isPlayer) ? 3 : 1 });
  warScore(s, newOwner, oldOwner, 5);
  if (oldCiv.capitalId === t.id) {
    const rest = ownedBy(s, oldOwner).sort((a, b) => b.pop - a.pop);
    oldCiv.capitalId = rest[0]?.id ?? null;
    if (rest[0]) news(s)({ kind: 'capital', text: `${oldCiv.displayName} move their capital to ${terr(rest[0].id).name}.`, civIds: [oldOwner], importance: oldCiv.isPlayer ? 3 : 0 });
  }
  if (!ownedBy(s, oldOwner).length) destroyCiv(s, oldOwner, newOwner);
}
function spawnArmy(s, civId, tid, units, name) {
  const id = `army-${String(s.meta.nextIds.army++).padStart(4, '0')}`;
  s.armies[id] = { id, owner: civId, territoryId: tid, units: { ...units }, generalId: null, order: null, name };
  return id;
}
function destroyCiv(s, civId, by) {
  const c = s.civilizations[civId];
  c.alive = false;
  for (const a of Object.values(s.armies)) if (a.owner === civId) { releaseGeneral(s, a); delete s.armies[a.id]; }
  for (const gp of Object.values(s.greatPeople)) if (gp.civId === civId) gp.alive = false;
  for (const k of Object.keys(s.diplomacy)) if (k.split('|').includes(civId)) delete s.diplomacy[k];
  news(s)({ kind: 'fall', text: `${c.displayName} ${c.isTribe ? 'is' : 'are'} no more${by ? `, conquered by ${s.civilizations[by].displayName}` : ''}.`, civIds: [civId, by], importance: c.isPlayer ? 3 : (c.isTribe ? 0 : 2) });
  if (c.isPlayer) s.victoryStatus = { outcome: 'defeat', turn: s.turn + 1 };
}
function warScore(s, winner, loser, pts) {
  const rel = s.diplomacy[pairKey(winner, loser)]; if (!rel || rel.status !== 'war') return;
  rel.warScore = rel.warScore || {}; rel.warScore[winner] = (rel.warScore[winner] || 0) + pts;
}

/* ---------- 10. diplomacy ---------- */
export function relation(s, a, b) {
  const k = pairKey(a, b);
  if (!s.diplomacy[k]) s.diplomacy[k] = { status: 'peace', opinion: 0, trade: false, since: s.turn };
  return s.diplomacy[k];
}
function resolveDiplomacy(s, o) {
  const me = s.civilizations[o.civId], them = s.civilizations[o.targetCivId];
  const rel = relation(s, o.civId, o.targetCivId);
  const say = news(s);
  switch (o.action) {
    case 'denounce': {
      rel.opinion = clamp((rel.opinion || 0) - 25, -100, 100);
      rel.denouncedTurn = s.turn;
      say({ kind: 'diplomacy', text: `${me.displayName} formally denounce${me.isPlayer ? '' : 's'} ${them.displayName}, warning that relations are breaking down.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : 0, public: true });
      break;
    }
    case 'declare_war': {
      rel.status = 'war'; rel.trade = false; rel.intelligenceSharing = false; rel.since = s.turn; rel.warScore = {}; rel.opinion = Math.min(rel.opinion, -50);
      say({ kind: 'war', text: `${me.displayName} declare${me.isPlayer ? '' : 's'} war on ${them.displayName}.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : (me.isTribe || them.isTribe ? 0 : 1), public: true });
      // Defence Pacts: every member stands by an attacked member; the World Assembly condemns aggression
      for (const g of Object.values(s.organisations || {})) {
        if (!g.members.includes(them.id) || g.members.includes(me.id)) continue;
        if (g.kind === 'defence') for (const m of g.members) { if (m === them.id || m === me.id) continue; const r3 = relation(s, m, me.id); if (r3.status !== 'war') { r3.status = 'war'; r3.trade = false; r3.intelligenceSharing = false; r3.since = s.turn; r3.warScore = {}; say({ kind: 'diplomacy', text: `${s.civilizations[m].displayName} honour the ${g.name} and go to war with ${me.displayName}.`, civIds: [m, me.id], importance: (me.isPlayer || s.civilizations[m].isPlayer) ? 3 : 1, public: true }); } }
        if (g.kind === 'world') { s.resources[me.id].influence = Math.max(0, s.resources[me.id].influence - 30); for (const m of g.members) relation(s, m, me.id).opinion -= 10; say({ kind: 'diplomacy', text: `The ${g.name} condemns ${me.displayName}'s attack on ${them.displayName}.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : 1, public: true }); }
      }
      // vassals follow their overlord into war
      for (const v of vassalsOf(s, me.id)) { if (v === them.id) continue; const r3 = relation(s, v, them.id); if (r3.status === 'peace') { r3.status = 'war'; r3.trade = false; r3.intelligenceSharing = false; r3.since = s.turn; r3.warScore = {}; } }
      // defensive allies join
      for (const [k, r] of Object.entries(s.diplomacy)) if (r.status === 'alliance' && k.split('|').includes(them.id)) {
        const ally = k.split('|').find(x => x !== them.id); if (ally === me.id || !s.civilizations[ally]?.alive || s.diplomacy[pairKey(ally, me.id)]?.status === 'alliance') continue;
        const r2 = relation(s, ally, me.id); if (r2.status !== 'war') { r2.status = 'war'; r2.trade = false; r2.intelligenceSharing = false; r2.since = s.turn; r2.warScore = {}; say({ kind: 'war', text: `${s.civilizations[ally].displayName} join${s.civilizations[ally].isPlayer ? '' : 's'} the war beside ${them.displayName}.`, civIds: [ally, me.id], importance: s.civilizations[ally].isPlayer || me.isPlayer ? 3 : 0 }); }
      }
      break;
    }
    case 'propose_peace': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'peace', fromCivId: me.id }); break; }
      if (aiAcceptsPeace(s, them.id, me.id)) { if (!me.isPlayer) cedeBorderLands(s, me.id, them.id); makePeace(s, me.id, them.id); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse peace.`, civIds: [me.id, them.id], importance: 2, public: true });
      break;
    }
    case 'propose_trade': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'trade', fromCivId: me.id }); break; }
      if (rel.opinion >= -10 && !them.isTribe && tradeAgreements(s, them.id).length < tradeCapacity(s, them.id)) { rel.trade = true; rel.opinion += 10; say({ kind: 'diplomacy', text: `${me.displayName} and ${them.displayName} sign a trade agreement.`, civIds: [me.id, them.id], importance: me.isPlayer ? 2 : 0, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline a trade agreement.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'cancel_trade': rel.trade = false; rel.opinion -= 15; break;
    case 'propose_map_exchange': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'map_exchange', fromCivId: me.id }); break; }
      if (rel.opinion >= -15 && !them.isTribe) { exchangeMaps(s, me.id, them.id); rel.opinion += 3; if (me.isPlayer) say({ kind: 'intelligence', text: `${me.displayName} and ${them.displayName} exchange their maps.`, civIds: [me.id, them.id], importance: 2 }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse to share their maps.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'propose_intelligence_sharing': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'intelligence', fromCivId: me.id }); break; }
      if (rel.opinion >= 10 && !them.isTribe) { rel.intelligenceSharing = true; say({ kind: 'intelligence', text: `${me.displayName} and ${them.displayName} begin sharing military intelligence.`, civIds: [me.id, them.id], importance: me.isPlayer ? 2 : 0 }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline intelligence sharing (opinion ${Math.round(rel.opinion)}; 10 needed).`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'end_intelligence_sharing': rel.intelligenceSharing = false; rel.opinion -= 10; break;
    case 'propose_alliance': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'alliance', fromCivId: me.id }); break; }
      if (rel.opinion >= (rel.marriage ? 20 : 35) || (them.isTribe && popOf(s, me.id) > popOf(s, them.id) * 3)) { rel.status = 'alliance'; say({ kind: 'diplomacy', text: `${me.displayName} and ${them.displayName} form an alliance.`, civIds: [me.id, them.id], importance: me.isPlayer ? 3 : 1, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline an alliance (opinion ${Math.round(rel.opinion)}; 35 needed).`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'break_alliance': {
      rel.intelligenceSharing = false;
      const independence = rel.overlord === them.id;
      rel.status = 'peace'; rel.opinion -= 30; delete rel.overlord;
      if (independence) say({ kind: 'diplomacy', text: `${me.displayName} throw${me.isPlayer ? '' : 's'} off the rule of ${them.displayName} and declare independence.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : 1, public: true });
      break;
    }
    case 'invite_org': {
      const g = s.organisations?.[o.orgId]; if (!g) break;
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'org', fromCivId: me.id, orgId: g.id }); break; }
      const need = g.kind === 'defence' ? 30 : 15;
      if (rel.opinion >= need && !g.members.some(m => atWar(s, them.id, m)) && !Object.values(s.organisations).some(x => x.kind === g.kind && x.members.includes(them.id))) { g.members.push(them.id); say({ kind: 'diplomacy', text: `${them.displayName} join the ${g.name}.`, civIds: [me.id, them.id], importance: me.isPlayer ? 2 : 0, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline to join the ${g.name}.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'release_vassal': rel.status = 'peace'; delete rel.overlord; rel.opinion += 20; say({ kind: 'diplomacy', text: `${me.displayName} release ${them.displayName} from vassalage.`, civIds: [me.id, them.id], importance: 2, public: true }); break;
    case 'demand_vassal': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'vassal', fromCivId: me.id }); break; }
      const ws = (rel.warScore?.[me.id] || 0) - (rel.warScore?.[them.id] || 0);
      if (ws >= 20 || knownArmyPower(s, them.id, me.id) < armyPower(s, me.id) * 0.5 || ownedBy(s, them.id).length <= 3) makeVassal(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse to bend the knee.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'royal_marriage': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'marriage', fromCivId: me.id }); break; }
      if (rel.opinion >= 0 && !['republic', 'city_state', 'tribal_council'].includes(them.government) && !them.isTribe) marry(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline the match.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'gift_gold': {
      s.resources[them.id].gold += o.amount;
      const prevGift = rel.giftOpinion || 0;
      const rawGain = Math.min(18, Math.max(1, Math.round(o.amount / 15)));
      const applied = Math.max(0, Math.min(rawGain, 35 - prevGift));
      rel.giftOpinion = prevGift + applied;
      rel.opinion = clamp(rel.opinion + applied, -100, 100);
      if (me.isPlayer) say({ kind: 'diplomacy', text: `You send ${o.amount} gold to ${them.displayName} (+${applied} opinion${applied < rawGain ? ', gift cap reached' : ''}). Opinion is now ${Math.round(rel.opinion)}.`, civIds: [me.id, them.id], importance: 1 });
      break;
    }
  }
}
function makeVassal(s, overlord, vassal) {
  makePeace(s, overlord, vassal);
  const rel = relation(s, overlord, vassal); rel.status = 'alliance'; rel.overlord = overlord;
  news(s)({ kind: 'diplomacy', text: `${s.civilizations[vassal].displayName} bend the knee and become vassals of ${s.civilizations[overlord].displayName}.`, civIds: [overlord, vassal], importance: (s.civilizations[overlord].isPlayer || s.civilizations[vassal].isPlayer) ? 3 : 1, public: true });
}
function marry(s, a, b) {
  const rel = relation(s, a, b); rel.marriage = true; rel.opinion = clamp((rel.opinion || 0) + FEUDAL.marriageOpinion, -100, 100);
  news(s)({ kind: 'diplomacy', text: `A royal wedding joins the houses of ${s.civilizations[a].displayName} and ${s.civilizations[b].displayName}.`, civIds: [a, b], importance: (s.civilizations[a].isPlayer || s.civilizations[b].isPlayer) ? 2 : 0, public: true });
}
function pushOffer(s, toCivId, offer) {
  const c = s.civilizations[toCivId];
  const id = `offer-${s.turn}-${offer.fromCivId}-${offer.kind}`;
  if (c.offers.some(x => x.id === id)) return;
  c.offers.push({ id, ...offer, expiresTurn: s.turn + 4 });
  news(s)({ kind: 'offer', text: `${s.civilizations[offer.fromCivId].displayName} ${offer.kind === 'peace' ? 'sue for peace' : offer.kind === 'trade' ? 'propose a trade agreement' : offer.kind === 'protection' ? 'ask for your protection' : offer.kind === 'vassal' ? 'demand that you become their vassal' : offer.kind === 'marriage' ? 'propose a royal marriage' : offer.kind === 'org' ? `invite you to join the ${s.organisations?.[offer.orgId]?.name ?? 'organisation'}` : offer.kind === 'map_exchange' ? 'offer to exchange maps' : offer.kind === 'intelligence' ? 'offer to share military intelligence' : 'propose an alliance'}. See Diplomacy.`, civIds: [toCivId, offer.fromCivId], importance: 3 });
}
function resolveOffer(s, o) {
  const civ = s.civilizations[o.civId];
  const offer = civ.offers.find(x => x.id === o.offerId); if (!offer) return;
  civ.offers = civ.offers.filter(x => x.id !== o.offerId);
  if (o.type === 'decline_offer') { relation(s, o.civId, offer.fromCivId).opinion -= 5; return; }
  if (!s.civilizations[offer.fromCivId]?.alive) return;
  const rel = relation(s, o.civId, offer.fromCivId);
  if (offer.kind === 'peace' && rel.status === 'war') makePeace(s, o.civId, offer.fromCivId);
  if (offer.kind === 'trade' && rel.status !== 'war') {
    if (tradeAgreements(s, o.civId).length >= tradeCapacity(s, o.civId)) { news(s)({ kind: 'trade', text: 'You have no free trade route for that agreement.', civIds: [o.civId], importance: 2 }); return; }
    rel.trade = true; rel.opinion += 10;
  }
  if (offer.kind === 'map_exchange' && rel.status !== 'war') { exchangeMaps(s, o.civId, offer.fromCivId); rel.opinion += 3; news(s)({ kind: 'intelligence', text: `You exchange maps with ${s.civilizations[offer.fromCivId].displayName}.`, civIds: [o.civId], importance: 2 }); return; }
  if (offer.kind === 'intelligence' && rel.status !== 'war') { rel.intelligenceSharing = true; news(s)({ kind: 'intelligence', text: `You begin sharing military intelligence with ${s.civilizations[offer.fromCivId].displayName}.`, civIds: [o.civId], importance: 2 }); return; }
  if (offer.kind === 'org') { const g = s.organisations?.[offer.orgId]; if (g && !g.members.includes(o.civId)) { g.members.push(o.civId); news(s)({ kind: 'diplomacy', text: `You join the ${g.name}.`, civIds: [o.civId], importance: 2, public: true }); } return; }
  if (offer.kind === 'vassal' && rel.status === 'war') { makeVassal(s, offer.fromCivId, o.civId); return; }
  if (offer.kind === 'marriage' && rel.status !== 'war') { marry(s, o.civId, offer.fromCivId); return; }
  if ((offer.kind === 'alliance' || offer.kind === 'protection') && rel.status === 'peace') { rel.status = 'alliance'; rel.opinion += 15; news(s)({ kind: 'diplomacy', text: `${civ.displayName} ${offer.kind === 'protection' ? 'take the ' + s.civilizations[offer.fromCivId].displayName + ' under protection' : 'ally with ' + s.civilizations[offer.fromCivId].displayName}.`, civIds: [o.civId, offer.fromCivId], importance: 2, public: true }); }
}
/** Between AI nations a clear winner keeps some of what it fought for: the loser cedes border provinces
 *  (never its capital) in proportion to the war score, so borders move and empires can form. */
function cedeBorderLands(s, a, b) {
  const rel = s.diplomacy[pairKey(a, b)]; if (!rel || rel.status !== 'war') return;
  const sa = rel.warScore?.[a] || 0, sb = rel.warScore?.[b] || 0;
  const [win, lose] = sa >= sb ? [a, b] : [b, a];
  const lead = Math.abs(sa - sb); if (lead < 8 || s.civilizations[lose]?.isPlayer || s.civilizations[win]?.isPlayer) return;
  const loserCap = s.civilizations[lose]?.capitalId;
  const border = Object.values(s.territories).filter(t => t.owner === lose && t.id !== loserCap && terr(t.id).adj.some(n => s.territories[n]?.owner === win))
    .sort((x, y) => y.pop - x.pop || x.id.localeCompare(y.id));
  const n = Math.min(3, Math.floor(lead / 8), Math.max(0, ownedBy(s, lose).length - 1));
  for (const t of border.slice(0, n)) capture(s, t, win, 'occupy', null);
}
export function makePeace(s, a, b) {
  const rel = relation(s, a, b);
  rel.status = 'peace'; rel.truceUntil = s.turn + 10; rel.opinion = Math.max(rel.opinion, -20); rel.warScore = {};
  for (const ar of Object.values(s.armies)) if (!isFleet(ar) && ((ar.owner === a && s.territories[ar.territoryId]?.owner === b) || (ar.owner === b && s.territories[ar.territoryId]?.owner === a))) { retreatHome(s, ar); }
  for (const c of Object.values(s.cities)) if (c.siege && (c.siege.by === a || c.siege.by === b)) c.siege = null;
  for (const cid of [a, b]) { const c = s.civilizations[cid]; if (c) { c.warExhaustion = Math.max(0, (c.warExhaustion || 0) - 25); c.postWarBoomUntil = (s.turn || 0) + 5; } }
  news(s)({ kind: 'peace', text: `${s.civilizations[a].displayName} and ${s.civilizations[b].displayName} make peace.`, civIds: [a, b], importance: (s.civilizations[a].isPlayer || s.civilizations[b].isPlayer) ? 3 : 0 });
}
function retreatHome(s, a) {
  const home = ownedBy(s, a.owner).map(t => t.id);
  if (!home.length) { releaseGeneral(s, a); delete s.armies[a.id]; return; }
  const cap = s.civilizations[a.owner].capitalId;
  a.territoryId = home.includes(cap) ? cap : home[0]; a.order = null;
}
/** Map exchange: each side learns the other's lands as they are today. Snapshots are kept only where the player
 *  is a party (only the player keeps a remembered map), so AI-to-AI exchanges cost nothing in the save. */
function exchangeMaps(s, a, b) {
  const rel = relation(s, a, b); rel.mapExchange = true; rel.mapExchangeTurn = s.turn;
  const pid = s.playerCivilizationId; if (a !== pid && b !== pid) return;
  const snap = mapSnapshot(s, a === pid ? b : a); rel.mapExchangeExplored = snap.explored; rel.mapExchangeSnapshot = snap.snapshot;
}
/** Military strength as an observer can know it: what is in its sight counts in full; hidden garrisons are
 *  guessed from population as militia; hidden field armies are not counted. */
const KNOWN_POWER = new WeakMap();
function knownArmyPower(s, targetId, observerId) {
  if (targetId === observerId) return armyPower(s, targetId);
  let c = KNOWN_POWER.get(s); if (!c || c.turn !== s.turn) KNOWN_POWER.set(s, c = { turn: s.turn, by: new Map() });
  const key = observerId + '>' + targetId; if (c.by.has(key)) return c.by.get(key);
  let p = 0;
  for (const a of Object.values(s.armies)) if (a.owner === targetId && !isFleet(a) && isVisibleToCiv(s, observerId, a.territoryId)) p += unitsStrength(s, targetId, a.units, { attacking: true });
  for (const c2 of Object.values(s.cities)) if (s.territories[c2.territoryId]?.owner === targetId) {
    const g = isVisibleToCiv(s, observerId, c2.territoryId) ? c2.garrison : { militia: Math.max(1, Math.round((s.territories[c2.territoryId]?.pop || 1) / 8)) };
    p += unitsStrength(s, targetId, g, { attacking: false }) * 0.5;
  }
  c.by.set(key, p); return p;
}
export function aiAcceptsPeace(s, civId, otherId) {
  for (const x of [civId, otherId]) { const m = s.civilizations[x]; if (m?.isMachine && s.turn < (m.machineUntil || 0)) return false; } // the machines will not talk yet
  const rel = relation(s, civId, otherId);
  const mine = rel.warScore?.[civId] || 0, theirs = rel.warScore?.[otherId] || 0;
  const turns = s.turn - (rel.since || 0);
  const myStr = knownArmyPower(s, civId, civId), theirStr = knownArmyPower(s, otherId, civId);
  return theirs > mine + 3 || turns > 12 || myStr < theirStr * 0.6 || (turns > 5 && Math.abs(mine - theirs) < 3) || (turns > 6 && mine > theirs + 15);
}
export function armyPower(s, civId) {
  let p = 0;
  for (const a of Object.values(s.armies)) if (a.owner === civId) p += unitsStrength(s, civId, a.units, { attacking: true });
  for (const c of Object.values(s.cities)) if (s.territories[c.territoryId]?.owner === civId) p += unitsStrength(s, civId, c.garrison, { attacking: false }) * 0.5;
  return p;
}
function diplomacyUpdates(s) {
  tickReparations(s);
  advanceGovernance(s, news(s));
  advanceReligion(s);
  runCouncilAutomation(s, news(s));
  const y = years(s);
  for (const [k, rel] of Object.entries(s.diplomacy)) {
    const [a, b] = k.split('|');
    if (!s.civilizations[a]?.alive || !s.civilizations[b]?.alive) { delete s.diplomacy[k]; continue; }
    const fa = s.civilizations[a].faith, fb = s.civilizations[b].faith;
    const ia = s.civilizations[a].ideology, ib = s.civilizations[b].ideology;
    const bloc = Object.values(s.organisations || {}).some(g => g.kind === 'trade' && g.members.includes(a) && g.members.includes(b));
    const drift = (rel.status === 'war' ? -0.5 : rel.trade ? 0.6 : rel.status === 'alliance' ? 0.8 : 0) + (rel.marriage ? 0.3 : 0) + (bloc ? 0.4 : 0) + (ia && ib ? (ia === ib ? IDEOLOGY.opinionSame : IDEOLOGY.opinionOther) : 0) + (fa && fb ? (fa === fb ? FAITH_RULES.opinionSame : FAITH_RULES.opinionOther) : 0);
    rel.opinion = clamp((rel.opinion || 0) * Math.pow(0.98, y) + drift * y, -100, 100);
  }
  // a nation close to victory is resented: the world's opinion of it sours each turn (harder at higher difficulty)
  if (s.turn % 2 === 0) { // checked every other turn (the race moves slowly), at double strength
    const D = difficultyOf(s); let lead = null, best = 0;
    for (const [cid, v] of victoryRace(s)) if (v.pct > best) { best = v.pct; lead = cid; }
    if (lead && best >= Math.max(40, Math.min(90, 70 / D.rivalry))) {
      for (const [k, rel] of Object.entries(s.diplomacy)) {
        if (!k.split('|').includes(lead) || rel.overlord) continue;
        rel.opinion = Math.max(-60, (rel.opinion || 0) - 2.4 * D.rivalry);
      }
    }
  }
  // tribes ask strong neighbours for protection (charter §5)
  const r = rngOf(s);
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (!c.isTribe || !r.chance(0.08)) continue;
    const mine = ownedBy(s, id)[0]; if (!mine) continue;
    const neigh = [...new Set(terr(mine.id).adj.map(n => s.territories[n].owner).filter(x => x && x !== id && !s.civilizations[x].isTribe))];
    if (!neigh.length) continue;
    const protector = neigh.sort((x, y2) => popOf(s, y2) - popOf(s, x))[0];
    const rel = relation(s, id, protector);
    if (rel.status !== 'peace') continue;
    if (s.civilizations[protector].isPlayer) pushOffer(s, protector, { kind: 'protection', fromCivId: id });
    else if (r.chance(0.5)) { rel.status = 'alliance'; }
  }
  saveRng(s, r);
}

/* ---------- 11. calendar ---------- */
function calendarAdvances(s) {
  const player = s.civilizations[s.playerCivilizationId];
  // Build 3.9: The shared calendar follows the player's era directly with zero date snapping.
  // Breakthrough technology alone advances eras — if the player advances early or late, the age arises at that exact year.
  const anchorEra = (player?.alive ? player.eraId : null) ?? s.calendar.eraId ?? 'ancient';
  const step = Math.max(1 / 12, calendarYears(anchorEra) * paceMult(s));
  const cal = advanceCalendar(s.calendar, step);
  s.calendar = { ...cal, step: Math.round(step * 1000) / 1000, worldEra: anchorEra, eraId: anchorEra };
  // Build 1.7: Apply Scorched Earth operational stance on hostile territories
  for (const a of Object.values(s.armies || {})) {
    if (a.opStance === 'scorched_earth' && !isFleet(a)) {
      const t = s.territories?.[a.territoryId];
      if (t && t.owner && t.owner !== a.owner && atWar(s, a.owner, t.owner)) {
        t.devastation = Math.min(85, (t.devastation || 0) + 25);
        const c = s.cities?.[t.id];
        if (c && c.foodStore != null) c.foodStore = Math.max(0, c.foodStore - 15);
      }
    }
  }
  // Build 1.7: Record compact World History Timelapse frame
  recordHistoryFrame(s);
}
function recordHistoryFrame(s) {
  s.historyLog ??= [];
  const cur = {};
  for (const [id, t] of Object.entries(s.territories || {})) if (t.owner) cur[id] = t.owner;
  if (!s.historyLog.length || s.historyLog.length % 60 === 0) {
    s.historyLog.push({ turn: s.turn, year: yearLabel(s.calendar), eraId: s.calendar.eraId, owners: cur });
  } else {
    // Delta-compress: only store territories that changed owner since last frame
    const prev = {};
    for (const f of s.historyLog) {
      if (f.owners) { for (const k of Object.keys(prev)) delete prev[k]; Object.assign(prev, f.owners); }
      else if (f.delta) { for (const [k, v] of Object.entries(f.delta)) { if (v === null) delete prev[k]; else prev[k] = v; } }
    }
    const delta = {};
    let changed = 0;
    for (const [id, ow] of Object.entries(cur)) if (prev[id] !== ow) { delta[id] = ow; changed++; }
    for (const id of Object.keys(prev)) if (!(id in cur)) { delta[id] = null; changed++; }
    if (changed > 0 || s.turn % 5 === 0) {
      s.historyLog.push({ turn: s.turn, year: yearLabel(s.calendar), eraId: s.calendar.eraId, delta });
    }
  }
  if (s.historyLog.length > 260) {
    // Rebase frame 0 before dropping oldest frames
    const base = {};
    let drop = s.historyLog.length - 240;
    for (let i = 0; i <= drop; i++) {
      const f = s.historyLog[i];
      if (f.owners) { for (const k of Object.keys(base)) delete base[k]; Object.assign(base, f.owners); }
      else if (f.delta) { for (const [k, v] of Object.entries(f.delta)) { if (v === null) delete base[k]; else base[k] = v; } }
    }
    s.historyLog = [{ turn: s.historyLog[drop].turn, year: s.historyLog[drop].year, eraId: s.historyLog[drop].eraId, owners: base }, ...s.historyLog.slice(drop + 1)];
  }
}

/* ---------- 13. turn report ---------- */
function createTurnReport(s) {
  const items = (s.newsLog || []).filter(n => n.turn === s.turn);
  const player = s.playerCivilizationId;
  return {
    turn: s.turn, year: yearLabel(s.calendar), eraId: s.calendar.eraId,
    headlines: items.filter(n => n.importance >= 2 && (n.civIds || []).includes(player)).map(n => n.text),
    worldHeadlines: items.filter(n => n.importance >= 1 && !(n.civIds || []).includes(player)).slice(0, 12).map(n => n.text),
    rejected: REJECTED.filter(x => x.civId === player),
  };
}

function scoreUpdate(s) {
  const popBy = new Map(), terrBy = new Map(), cityBy = new Map(), gpBy = new Map();
  for (const t of Object.values(s.territories || {})) {
    if (!t.owner) continue;
    terrBy.set(t.owner, (terrBy.get(t.owner) || 0) + 1);
    popBy.set(t.owner, (popBy.get(t.owner) || 0) + (t.pop || 0));
  }
  for (const c of Object.values(s.cities || {})) {
    const o = s.territories[c.territoryId]?.owner;
    if (o) cityBy.set(o, (cityBy.get(o) || 0) + (c.buildings?.length || 0) * 3 + (c.level || 1) * 5);
  }
  for (const g of Object.values(s.greatPeople || {})) {
    if (g?.civId) gpBy.set(g.civId, (gpBy.get(g.civId) || 0) + 1);
  }
  for (const id of civIds(s)) {
    const pop = popBy.get(id) || 0; const t = terrBy.get(id) || 0;
    const military = armyPower(s, id);
    const economy = pop * 1.5 + t * 4 + (cityBy.get(id) || 0);
    const influence = (s.research[id]?.known.length ?? 0) * 6 + (s.research[id]?.futureLevel || 0) * 40 + (s.space?.[id]?.colonies.length || 0) * 30 + (s.space?.[id]?.done.length || 0) * 60 + (gpBy.get(id) || 0) * 10 + (s.nationTransformations[id]?.history.length ?? 0) * 25;
    s.civilizations[id].score = Math.round(military * 0.6 + economy + influence);
    s.civilizations[id].scoreParts = { military: Math.round(military * 0.6), economy: Math.round(economy), influence: Math.round(influence) };
  }
}

/** The system map handed to GameCore. */
export function createSystems() {
  return {
    validateOrder: (order, state, pending) => validateOrder(order, state, pending),
    planAI: (snapshot, { expectedTurn }) => planAI(snapshot.state ?? snapshot, expectedTurn),
    resolveOrders: (s, orders) => resolveOrders(s, orders),
    civilizationAndCityUpdates,
    // stages that cannot change a nation's modifiers share one civMods cache (tech learned → that nation's entry is dropped)
    economyAndUpkeep: (s) => withModsCache(s, () => economyAndUpkeep(s)),
    productionAndConstruction: (s) => withModsCache(s, () => productionAndConstruction(s)),
    researchAndEraChecks: (s) => withModsCache(s, () => researchAndEraChecks(s)),
    militaryUpdates,
    diplomacyUpdates: (s) => { diplomacyUpdates(s); const r = rngOf(s); futureUpdates(s, r, news(s), { destroyCiv, spawnArmy, releaseGeneral }); advanceWonders(s, news(s)); advanceHistoricalEvents(s, r, news(s)); reinforceArmiesFromManpower(s, menPerUnit); saveRng(s, r); pruneFronts(s); for (const g of Object.values(s.greatPeople || {})) if (!g.alive) archiveFallenHero(s, g, yearLabel(s.calendar)); for (const a of Object.values(s.armies || {})) promoteJuniorIfGeneralLost(s, a, news(s)); updateWarDepthTurn(s); advancePiracy(s, news(s)); advanceAiEvolution(s); scoreUpdate(s); applyVictoryCheck(s, news(s)); },
    calendarAdvances,
    createTurnReport: (s) => createTurnReport(s),
  };
}

/** Build 3.1: Active AI Evolution — AI nations adopt archetype doctrines, air missions, market imports & border fortifications. */
const _ARCH_LIST_37 = ['militaristic', 'economic', 'scientific', 'diplomatic', 'religious', 'balanced'];
function advanceAiEvolution(s) {
  for (const civ of Object.values(s.civilizations || {})) {
    if (!civ.alive || civ.isPlayer || civ.isTribe) continue;
    const id = civ.id;
    // Build 3.7: Ensure mid-game emergent/settled nations always receive a hidden archetype
    if (!civ.aiArchetype || !AI_ARCHETYPES[civ.aiArchetype]) {
      let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
      civ.aiArchetype = _ARCH_LIST_37[h % _ARCH_LIST_37.length];
    }
    const arch = AI_ARCHETYPES[civ.aiArchetype] || AI_ARCHETYPES.balanced;
    const known = s.research?.[id]?.known || [];
    const st = s.resources?.[id];
    if (!st) continue;
    if (!civ.industrialDoctrine && known.includes('telegraph')) {
      setIndustrialDoctrine(s, id, arch.indDoctrine || 'superior_firepower');
    }
    if (known.includes('aviation') && civ.airMission !== arch.airMission) {
      setAirMission(s, id, arch.airMission || 'superiority');
    }
    if (civ.eraId === 'future' && !civ.galacticDoctrine && known.includes('orbital_mechanics') && (st.influence || 0) >= 25) {
      setGalacticDoctrine(s, id, arch.galDoctrine || 'imperial_armada');
    }
    if (known.includes('currency') && civ.shortages && (st.gold || 0) > 260) {
      for (const resId of Object.keys(civ.shortages)) {
        if ((st.gold || 0) > 260) buyStrategicResource(s, id, resId, 5);
      }
    }
    if ((s.turn || 0) % 4 === 0 && civ.capitalId && (st.gold || 0) > 220) {
      const candidates = ['laser_bunker', 'trenches', 'aa_nest', 'star_redoubt', 'bridge_fort', 'watchtower'];
      for (const fwId of candidates) {
        const res = buildFieldWork(s, id, civ.capitalId, fwId);
        if (res.ok) break;
      }
    }
    // Wealthy AI nations invest gold surpluses into R&D grants and civic prosperity instead of hoarding.
    // The threshold grows with the nation's age, so a treasury stays meaningful without piling up forever.
    const eraI37 = ERA_BY_ID[civ.eraId]?.index ?? 0, hoard = 4000 * (1 + eraI37);
    if ((st.gold || 0) > hoard) {
      const grant = Math.min(2500 * (1 + eraI37), Math.round((st.gold - hoard * 0.8) * 0.2));
      if (grant >= 500) {
        st.gold -= grant;
        const R = s.research?.[id];
        if (R && R.current) R.progress = (R.progress || 0) + Math.round(grant * 0.025);
        st.influence = (st.influence || 0) + Math.min(8, Math.round(grant / 600));
        if (civ.stability < 90) civ.stability = Math.min(95, civ.stability + 1);
      }
    }
  }
}

```

---

## FILE 12/16 — `src/sim/transform.js`

```js
import { culturalUniqueFor } from '../data/cultural_uniques.js';
/** Nation Transformations: availability and application. */
import { TRANSFORMATIONS, TRANSFORMATION_BY_ID, AI_EMPIRE, resolveUniqueUnit } from '../data/transformations.js';
import { ROSTER } from '../data/roster.js';
import { TECH_BY_ID, GOVERNMENT_BY_ID, LAW_BY_ID, BUILDING_BY_ID } from '../data/rules.js';
import { terr } from './world.js';

export const currentNode = (state, civId) => state.nationTransformations[civId]?.current ?? null;

/** All tree nodes for a civ's people, with availability and the reasons any are blocked. */
export function transformOptions(state, civId) {
  const civ = state.civilizations[civId];
  if (!civ?.people) return [];
  const cur = currentNode(state, civId) ?? 'root';
  const curTier = cur === 'root' ? 0 : TRANSFORMATION_BY_ID[cur]?.tier ?? 0;
  // an Ancient culture (tier 0, roster) is still the people's root for what follows
  const curKey = TRANSFORMATION_BY_ID[cur]?.ancientCulture ? 'root' : cur;
  const capital = civ.capitalId ? terr(civ.capitalId) : null;
  const known = new Set(state.research[civId]?.known ?? []);
  const owned = Object.values(state.territories).filter(t => t.owner === civId);
  const buildingCount = (b) => owned.filter(t => state.cities[t.id]?.buildings.includes(b)).length;
  const laws = state.lawsAndDecisions[civId]?.laws ?? [];
  const adopted = civ.adoptedPeoples || [];
  return TRANSFORMATIONS.filter(n => (n.people === civ.people || adopted.includes(n.people)) && (!n.retired || n.id === cur)).map(n => {
    const reasons = [];
    // an adopted people's tree (Terrain Assimilation) is entered at your current tier: tier-1 nations sideways, tier-2 from any nation
    const foreign = n.people !== civ.people;
    const isNext = n.ancientCulture ? cur === 'root' && !foreign : foreign ? (n.tier === curTier + 1 || (n.tier === 1 && curTier === 1)) : n.from.includes(curKey);
    if (n.locked) reasons.push('Arrives in a later era');
    if (!isNext) reasons.push(n.ancientCulture ? (cur === 'root' ? 'Another people\'s culture' : 'Your people already took an Ancient identity') : n.offshoot ? `Splits off from ${n.from.map(f => TRANSFORMATION_BY_ID[f]?.name).filter(Boolean).slice(0, 2).join(' or ')}` : n.tier <= curTier ? 'Another path was taken' : 'Follows an earlier transformation');
    if (n.cultures && !(capital && n.cultures.includes(capital.cultureId))) reasons.push('Your capital is outside this people\'s homeland');
    const r = n.requires || {};
    for (const tech of r.techs || []) if (!known.has(tech)) reasons.push(`Requires ${TECH_BY_ID[tech]?.name ?? tech}`);
    if (r.minTerritories && owned.length < r.minTerritories) reasons.push(`Requires ${r.minTerritories} territories (you hold ${owned.length})`);
    if (r.government && civ.government !== r.government) reasons.push(`Requires ${GOVERNMENT_BY_ID[r.government]?.name} government`);
    for (const l of r.laws || []) if (!laws.includes(l)) reasons.push(`Requires the ${LAW_BY_ID[l]?.name} law`);
    for (const [b, k] of Object.entries(r.buildings || {})) if (buildingCount(b) < k) reasons.push(`Requires ${k} ${BUILDING_BY_ID[b]?.name}${k > 1 ? 's' : ''}`);
    if ((state.resources[civId]?.influence ?? 0) < n.cost.influence) reasons.push(`Costs ${n.cost.influence} influence`);
    return { node: n, isNext, available: reasons.length === 0, reasons, adopted: foreign };
  });
}

export function canTransform(state, civId, nodeId) {
  if (nodeId === AI_EMPIRE.id) return aiEmpireReady(state, civId) ? true : 'Not ready to proclaim an empire';
  const opt = transformOptions(state, civId).find(o => o.node.id === nodeId);
  if (!opt) return 'Unknown transformation';
  return opt.available ? true : opt.reasons[0];
}

export function aiEmpireReady(state, civId) {
  const civ = state.civilizations[civId];
  if (!civ || civ.isPlayer || civ.isTribe) return false;
  if (state.nationTransformations[civId]?.current) return false;
  const known = state.research[civId]?.known ?? [];
  if (!AI_EMPIRE.requires.techs.every(t => known.includes(t))) return false;
  const n = Object.values(state.territories).filter(t => t.owner === civId).length;
  return n >= AI_EMPIRE.requires.minTerritories && (state.resources[civId]?.influence ?? 0) >= AI_EMPIRE.cost.influence;
}

/** Apply a transformation: new name and effects; territory, population, armies and research carry through. */
export function applyTransformation(state, civId, nodeId) {
  const civ = state.civilizations[civId];
  const rec = state.nationTransformations[civId] ?? (state.nationTransformations[civId] = { current: null, history: [] });
  const oldName = civ.displayName;
  if (nodeId === AI_EMPIRE.id) {
    state.resources[civId].influence -= AI_EMPIRE.cost.influence;
    // Roster nations keep their historical name; only generated names gain " Empire".
    civ.displayName = civ.nationId ? oldName : /\b(empire|republic|kingdom|federation|commonwealth|union|directorate|hegemony|dominion|sultanate|caliphate|tsardom|principality|confederacy|state|coalition|league|consensus|dynasty|khanate|shogunate|grand duchy)\b/i.test(oldName) ? oldName : `${oldName} Empire`;
    rec.current = AI_EMPIRE.id;
  } else {
    const n = TRANSFORMATION_BY_ID[nodeId];
    state.resources[civId].influence -= n.cost.influence;
    // A custom name the player typed is kept as a prefix-free rename only if they never renamed; simplest rule: take the new form's name.
    civ.displayName = n.name;
    if (n.color) civ.color = hexToHsl(n.color); // roster colours (master bundle map_color_hex)
    // master bundle evolution state: the nation's government becomes available, and (once a state faith exists) its faith
    const gov = n.bundleGov && Object.values(GOVERNMENT_BY_ID).find(g => g.bundle === n.bundleGov);
    if (gov && !(civ.unlockedGovs || []).includes(gov.id)) civ.unlockedGovs = [...(civ.unlockedGovs || []), gov.id];
    if (n.faithId?.startsWith('REL_') && !civ.faith && state.research[civId]?.known.includes('polytheism')) { civ.faith = n.faithId; civ.faithChangedTurn = state.turn; }
    rec.current = nodeId;
  }
  rec.history.push({ id: rec.current, turn: state.turn, from: oldName });
  return { oldName, newName: civ.displayName };
}

const ROSTER_BY_ID = Object.fromEntries(ROSTER.map(r => [r.id, r]));
const ROSTER_BY_RID = Object.fromEntries(ROSTER.map(r => [r.rosterId, r]));

/** A nation's active unique unit (from its current transformation node OR its later-era roster identity). */
export function nationUniqueUnit(state, civId) {
  const cur = currentNode(state, civId);
  const fromNode = cur && TRANSFORMATION_BY_ID[cur]?.uniqueUnit;
  if (fromNode) return fromNode;
  const civ = state.civilizations?.[civId];
  if (!civ) return null;
  if (civ.uniqueUnit) return civ.uniqueUnit.replaces ? civ.uniqueUnit : resolveUniqueUnit(civ.uniqueUnit);
  const r = (civ.nationId && ROSTER_BY_ID[civ.nationId]) || (civ.rosterId && ROSTER_BY_RID[civ.rosterId]);
  return r?.uniqueUnit ? resolveUniqueUnit(r.uniqueUnit) : null;
}

/** A nation's unique unit for a role (master bundle unique_unit: { name, replaces, attackPct, defensePct, terrain, terrainBonusPct, siegeBonusPct }). */
export function uniqueUnitFor(state, civId, unitId) {
  const u = nationUniqueUnit(state, civId);
  if (u && u.replaces === unitId) return u;
  return culturalUniqueFor(state, civId, unitId);
}
function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: Math.round((h + 360) % 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}
/** Terrain Assimilation (master bundle): which starting people a territory's land belongs to. */
/* Core Build 0.36 (merge): jungle is Woodland People land, except island and seafaring jungle coasts; Coastal People keep
 * coastal lowlands plus island and maritime coasts (Japan, the British Isles, the Hanse ports, the south China coast…), so no
 * Coastal land lies inland. Sizes: Woodland 177, Coastal 167, Mountain 161, Plains 160, Desert 108, Arctic 34. */
export const COASTAL_LAND = new Set([
  '1091',   // Hawaii
  '881',   // Galápagos Islands
  '113',   // Andaman
  '1328',   // Bougainville
  '1150',   // Aru Islands
  '1162',   // Waigeo
  '1148',   // Buru
  '1147',   // Tual
  '1330',   // Mindanao
  '1332',   // Palawan
  '1335',   // Aklan
  '33',   // Singapore
  '651',   // Malabo
  '1375',   // Bioko Norte
  '164',   // Sanya
  '110',   // Kochi
  '1340',   // Fukuoka
  '1344',   // Sapporo
  '1345',   // Hiroshima
  '1350',   // Hokkaido
  '1385',   // Auckland
  '1317',   // Tasmania
  '1285',   // Launceston
  '1319',   // Morondava
  '1378',   // Mariehamn
  '1494',   // Odense
  '1275',   // Southampton
  '1477',   // Bristol
  '1471',   // Lincoln
  '1466',   // Aberystwyth
  '1462',   // Aberdeen
  '640',   // Dublin
  '1278',   // Belfast
  '713',   // Brest
  '716',   // Cherbourg
  '770',   // Nantes
  '169',   // Macau
  '170',   // Shenzhen
  '171',   // Zhanjiang
  '173',   // Fuzhou
  '176',   // Wenzhou
  '175',   // Hangzhou
  '667',   // Gdansk
  '619',   // Hamburg
  '620',   // Bremen
  '624',   // Rostock
  '1381',   // Tallinn
  '561',   // Riga
  '823',   // Split
]);
export function peopleOfLand(t) {
  if (COASTAL_LAND.has(t.id)) return 'Coastal People';
  return { arctic: 'Arctic People', mountains: 'Mountain People', desert: 'Desert People', woodland: 'Woodland People', jungle: 'Woodland People' }[t.terrain] ?? (t.coastal ? 'Coastal People' : 'Plains People');
}
export function transformationEffects(state, civId) {
  const cur = currentNode(state, civId);
  if (!cur) return null;
  return cur === AI_EMPIRE.id ? AI_EMPIRE.effects : TRANSFORMATION_BY_ID[cur]?.effects ?? null;
}

```

---

## FILE 13/16 — `src/sim/util.js`

```js
/** Shared helpers: deterministic RNG, calendar, keys. */
import { ERA_BY_ID } from '../data/rules.js';

/** Mulberry32 PRNG. All randomness in the simulation flows through one stream
 *  whose state is stored in CampaignState.rngState, so turns are reproducible. */
export function createRng(seedState) {
  let s = (typeof seedState === 'number' ? seedState : hashString(String(seedState))) >>> 0;
  const rng = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.state = () => s;
  rng.int = (n) => Math.floor(rng() * n);
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  rng.range = (a, b) => a + (b - a) * rng();
  rng.chance = (p) => rng() < p;
  return rng;
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Calendar: state stores { year, yearEra, eraId }; internally we use signed years (BC negative). */
export const toSigned = (cal) => (cal.yearEra === 'BC' ? -cal.year : cal.year);
export function fromSigned(signed) {
  // There is no year 0: 1 BC is followed by AD 1.
  if (signed <= 0) return { year: Math.max(1, -signed || 1), yearEra: 'BC' };
  return { year: signed, yearEra: 'AD' };
}
export function advanceYears(cal, years) {
  let s = toSigned(cal) + years;
  if (toSigned(cal) < 0 && s >= 0) s += 1; // skip year 0
  return { ...cal, ...fromSigned(s) };
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Months show only when turns are shorter than a year; otherwise a fraction of a year is just carried along. */
export const yearLabel = (cal) => (cal.part && (cal.step ?? 99) < 1 ? MONTHS[Math.floor(cal.part * 12) % 12] + ' ' : '') + (cal.yearEra === 'BC' ? `${cal.year} BC` : `AD ${cal.year}`);
/** Calendar years per turn (display and history only; the economy keeps its own pace). */
export const calendarYears = (eraId) => ERA_BY_ID[eraId]?.calendarYears ?? ERA_BY_ID[eraId]?.yearsPerTurn ?? 10;
/** Advance by a possibly fractional number of years (half-years in the Modern Era). */
export function advanceCalendar(cal, years) {
  const total = (cal.part || 0) + years; const whole = Math.floor(total + 1e-9);
  return { ...advanceYears(cal, whole), part: Math.round((total - whole) * 1000) / 1000 };
}
export const yearsPerTurn = (eraId) => ERA_BY_ID[eraId]?.yearsPerTurn ?? 10;

export const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const sumCost = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = (o[k] || 0) + v; return o; };
export const scaleCost = (c, f) => Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [k, v * f]));
export const round1 = (x) => Math.round(x * 10) / 10;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Gameplay pace per turn. Population and the calendar use real years; economy, research and
 *  construction use sqrt(10 x years) so later, shorter turns still feel productive:
 *  Ancient 10y -> 10, Bronze 5y -> 7.1, Iron 2y -> 4.5. */
export const paceOf = (eraId) => Math.sqrt(10 * yearsPerTurn(eraId));

/* ---------- World Pace (campaign setting) and per-nation clocks ----------
 * Every nation advances at the speed of ITS OWN era, so a nation that has not yet left the Bronze Age keeps
 * Bronze Age turns while a Medieval neighbour runs Medieval ones. Calibrated with tools/pace_check.mjs (typical nation:
 * Quick ≈ 90, Standard ≈ 135, Slow ≈ 250 turns per era). The player only ever sees one shared date:
 * the calendar follows the player's era without artificial date snapping. World Pace scales every nation's clock together. */
export const WORLD_PACES = {
  Quick: { mult: 1.6, label: 'QUICK', note: 'Roughly 50–100 turns per era. A full campaign in an evening or two.' },
  Standard: { mult: 1, label: 'STANDARD', note: 'Roughly 100–150 turns per era.' },
  Slow: { mult: 0.45, label: 'SLOW', note: 'Roughly 250 turns per era. Long, deliberate campaigns.' },
};
export function paceSetting(s) {
  const p = s?.settings?.pace ?? s?.meta?.settings?.pace;
  if (p === 'Fast') return 'Quick';
  if (p === 'Epic') return 'Slow';
  return WORLD_PACES[p] ? p : 'Standard';
}
export const paceMult = (s) => WORLD_PACES[paceSetting(s)].mult;
export const worldEraOf = (s) => s?.civilizations?.[s?.playerCivilizationId]?.eraId ?? s?.calendar?.eraId ?? s?.calendar?.worldEra ?? 'ancient';
const eraOfCiv = (s, civId) => (civId && s?.civilizations?.[civId]?.eraId) || worldEraOf(s);
/** Gameplay pace for one nation this turn (economy, research, construction). No nation → the world's leading age. */
export const civPace = (s, civId) => paceOf(eraOfCiv(s, civId)) * paceMult(s);
/** Simulated years for one nation this turn (population growth, recovery, siege stores). */
export const civYears = (s, civId) => yearsPerTurn(eraOfCiv(s, civId)) * paceMult(s);
/** What the HUD shows as the length of a turn: the calendar's last step. */
export function turnSpanLabel(cal) {
  const y = cal?.step; if (y == null) return '';
  if (y >= 1) return `${Math.round(y * 10) / 10}Y`;
  const m = Math.max(1, Math.round(y * 12)); return `${m} MO`;
}

```

---

## FILE 14/16 — `src/sim/victory.js`

```js
/**
 * Honor of Empires — Build 2.0 Multi-Path Victory Conditions & Campaign Legacy Hall.
 * Review fixes: victory is checked in the turn pipeline for every nation (applyVictoryCheck), a rival's win ends
 * the player's campaign, Wonder & Legacy needs the Industrial era, and surviving the Extinction Event is Ascension.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { SPACE } from '../data/future.js';

/** Wonder & Legacy cannot be won before this era (index 5 = Industrial). */
export const LEGACY_MIN_ERA = 5;

export const VICTORY_PATHS = [  { id: 'ascension',  name: 'Ascension',           icon: '✦', desc: 'Survive the Extinction Event through colonies beyond Earth.' },
  { id: 'domination', name: 'Imperial Domination', icon: '⚔', desc: 'Control 30% of all inhabited territories (or stand as the sole Great Power).' },
  { id: 'exodus',     name: 'Galactic Hegemony',   icon: '🚀', desc: 'Establish 3+ off-world Space Colonies and complete 1 Future Megaproject.' },
  { id: 'cultural',   name: 'Wonder & Legacy',     icon: '★', desc: 'Build 5+ World Wonders and reach 750+ Legacy score, in the Industrial era or later.' },
  { id: 'diplomatic', name: 'World Hegemony',      icon: '🕊', desc: 'Ally or vassalize 45%+ of living nations while holding 120+ Influence.' },
];

export function evaluateVictoryProgress(state, civId, _cache = null) {
  const civ = state.civilizations?.[civId];
  if (!civ || !civ.alive) return { paths: [], achieved: null };

  let owned, inhabited, rivalsAlive;
  if (_cache) {
    owned = _cache.ownedByCiv.get(civId) || 0;
    inhabited = _cache.inhabited;
    rivalsAlive = _cache.livingNonTribeCount - (civ.isTribe ? 0 : 1);
  } else {
    const allTerrs = Object.values(state.territories || {});
    owned = allTerrs.filter(t => t.owner === civId).length;
    inhabited = Math.max(1, allTerrs.filter(t => t.owner).length);
    rivalsAlive = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && c.id !== civId).length;
  }
  const domPct = Math.round((owned / inhabited) * 100);

  const sp = state.space?.[civId] || { colonies: [], done: [] };
  const activeColonies = (sp.colonies || []).filter(c => (c.arriveTurn || 0) <= (state.turn || 0)).length;
  const megas = (sp.done || []).length;

  const builtWonders = _cache ? (_cache.wondersByCiv.get(civId) || 0) : Object.values(state.wonders?.built || {}).filter(w => w.owner === civId).length;
  const histWins = _cache ? (_cache.histWinsByCiv.get(civId) || 0) : (state.historicBattles || []).filter(b => b.winnerId === civId).length;
  const legacy = (civ.legacy || 0) + builtWonders * 80 + owned * 4 + histWins * 40;

  const living = _cache ? _cache.livingNonTribe.filter(c => c.id !== civId) : Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && c.id !== civId);
  let partners = 0;
  for (const o of living) {
    const rel = state.diplomacy?.[[civId, o.id].sort().join('|')];
    if (rel && (rel.status === 'alliance' || rel.overlord === civId)) partners++;
  }
  const dipPct = living.length ? Math.round((partners / living.length) * 100) : 100;
  const inf = Math.round(state.resources?.[civId]?.influence || 0);

  const eraIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const legacyEraOk = eraIdx >= LEGACY_MIN_ERA;
  const survivedExtinction = !!state.doomsday?.extinct && (sp.colonies || []).some(c => (c.arriveTurn || 0) <= (state.turn || 0) && SPACE.survivesExtinction(c.body));

  const paths = [
    {
      id: 'ascension',
      name: 'Ascension',
      icon: '✦',
      pct: survivedExtinction ? 100 : 0,
      detail: survivedExtinction ? 'Survived the Extinction Event among the stars' : 'Survive the Extinction Event with a colony beyond Earth',
      won: survivedExtinction,
    },
    {
      id: 'domination',
      name: 'Imperial Domination',
      icon: '⚔',
      pct: rivalsAlive === 0 && state.turn > 5 ? 100 : Math.min(100, Math.round((domPct / 30) * 100)),
      detail: `${owned} provinces (${domPct}% / 30% goal)`,
      won: (state.turn > 5 && (domPct >= 30 || rivalsAlive === 0)),
    },
    {
      id: 'exodus',
      name: 'Galactic Hegemony',
      icon: '🚀',
      pct: Math.min(100, Math.round(((Math.min(3, activeColonies) / 3) * 60) + (Math.min(1, megas) * 40))),
      detail: `${activeColonies}/3 off-world colonies · ${megas}/1 megaproject`,
      won: activeColonies >= 3 && megas >= 1,
    },
    {
      id: 'cultural',
      name: 'Wonder & Legacy',
      icon: '★',
      pct: Math.min(legacyEraOk ? 100 : 99, Math.round(((Math.min(5, builtWonders) / 5) * 50) + ((Math.min(750, legacy) / 750) * 50))),
      detail: `${builtWonders}/5 World Wonders · ${legacy}/750 Legacy${legacyEraOk ? '' : ' · needs the Industrial era'}`,
      won: legacyEraOk && builtWonders >= 5 && legacy >= 750,
    },
    {
      id: 'diplomatic',
      name: 'World Hegemony',
      icon: '🕊',
      pct: Math.min(100, Math.round(((Math.min(45, dipPct) / 45) * 70) + ((Math.min(120, inf) / 120) * 30))),
      detail: `${dipPct}%/45% allies & vassals · ${inf}/120 Influence`,
      won: state.turn > 10 && dipPct >= 45 && inf >= 120,
    },
  ];

  const achieved = paths.find(p => p.won) || null;
  const grade = legacy >= 900 ? 'S' : legacy >= 550 ? 'A' : legacy >= 250 ? 'B' : 'C';
  return { paths, achieved, legacy, grade, owned, builtWonders };
}

/** The first nation to meet a victory condition this turn: the player is checked first, then rivals in id order. */
export function findVictor(state) {
  const pid = state.playerCivilizationId;
  const ids = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => c.id)
    .sort((a, b) => (a === pid ? -1 : b === pid ? 1 : a.localeCompare(b)));
  const _cache = victoryCache(state);
  for (const id of ids) {
    const v = evaluateVictoryProgress(state, id, _cache);
    if (v.achieved) return { civId: id, pathId: v.achieved.id, pathName: v.achieved.name };
  }
  return null;
}

/** Single-pass lookups shared by every nation's victory evaluation this turn. */
export function victoryCache(state) {
  const ownedByCiv = new Map();
  let inhabited = 0;
  for (const t of Object.values(state.territories || {})) {
    if (t.owner) { inhabited++; ownedByCiv.set(t.owner, (ownedByCiv.get(t.owner) || 0) + 1); }
  }
  const livingNonTribe = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe);
  const wondersByCiv = new Map();
  for (const w of Object.values(state.wonders?.built || {})) {
    if (w?.owner) wondersByCiv.set(w.owner, (wondersByCiv.get(w.owner) || 0) + 1);
  }
  const histWinsByCiv = new Map();
  for (const b of (state.historicBattles || [])) {
    if (b?.winnerId) histWinsByCiv.set(b.winnerId, (histWinsByCiv.get(b.winnerId) || 0) + 1);
  }
  return { ownedByCiv, inhabited: Math.max(1, inhabited), livingNonTribe, livingNonTribeCount: livingNonTribe.length, wondersByCiv, histWinsByCiv };
}

/** How close every nation is to winning: its best path (ascension aside, which is not a race) and that path's %. */
const _raceFrozen = new WeakMap();
export function victoryRace(state) {
  if (Object.isFrozen(state) && _raceFrozen.has(state)) return _raceFrozen.get(state);
  const cache = victoryCache(state); const out = new Map();
  for (const c of cache.livingNonTribe) {
    const v = evaluateVictoryProgress(state, c.id, cache);
    const best = v.paths.filter(p => p.id !== 'ascension').sort((a, b) => b.pct - a.pct)[0];
    out.set(c.id, { pct: best?.pct ?? 0, path: best?.id ?? null, paths: v.paths });
  }
  if (Object.isFrozen(state)) _raceFrozen.set(state, out);
  return out;
}

/** Turn pipeline hook: record the first victory once. The player's own win is 'victory'; a rival's win is a loss. */
export function applyVictoryCheck(state, newsFn) {
  if (state.victoryRecord || state.victoryStatus?.outcome !== 'undetermined') return null;
  const w = findVictor(state);
  if (!w) return null;
  const turn = (state.turn || 0) + 1;
  const pid = state.playerCivilizationId;
  state.victoryRecord = { ...w, turn };
  state.victoryStatus = { outcome: w.civId === pid ? 'victory' : 'rival_victory', path: w.pathId, civId: w.civId, turn };
  const civ = state.civilizations[w.civId];
  newsFn?.({ kind: 'victory', text: `${civ.displayName} achieve${w.civId === pid ? '' : 's'} victory: ${w.pathName}.`, civIds: [w.civId], importance: 3 });
  return state.victoryRecord;
}

```

---

## FILE 15/16 — `src/sim/war_depth.js`

```js
/**
 * Honor of Empires — Build 3.4 Deep Strategic Systems
 *  1. Supply Lines & Logistics Reach (2 tiles base, 4 with Supply/Logistics, coastal fleet link, global Orbital Tether)
 *  2. Naval Shore Bombardment (+15% coastal attack from offshore heavy warships)
 *  3. War Exhaustion (0–100% home-front pressure from prolonged wars & Somme-scale casualties)
 *  4. Hall of Heroes & Gold-Star Commander Skills (unlocked at 1★ Gold General / Rank 6)
 *  5. 1-Tap Army Battle Plans (Standard, Flank & Encircle, Hold the Line, Shock Assault)
 */
import { terr } from './world.js';
import { zonesOf, isZone } from './sea.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';

export const BATTLE_PLANS = {
  standard: {
    id: 'standard', name: 'Standard', icon: '⚔',
    atkPct: 0, defPct: 0, siegePct: 0, casMult: 1.0,
    desc: 'Balanced formation with standard casualties.',
  },
  flank_encircle: {
    id: 'flank_encircle', name: 'Flank & Encircle', icon: '↻',
    atkPct: 16, cavArmorBonus: 8, defPct: -5, siegePct: 0, casMult: 1.15,
    desc: '+16% attack (+24% with Cavalry/Armor), −5% defence, +15% casualties.',
  },
  hold_line: {
    id: 'hold_line', name: 'Hold the Line', icon: '🛡',
    atkPct: -10, defPct: 20, siegePct: -10, casMult: 0.80,
    desc: '+20% defence, −20% casualties, −10% attack.',
  },
  shock_assault: {
    id: 'shock_assault', name: 'Shock Assault', icon: '💥',
    atkPct: 15, defPct: -10, siegePct: 25, casMult: 1.22,
    desc: '+15% attack, +25% siege & breakthrough, +22% casualties.',
  },
};

export const GOLD_SKILLS = {
  siege_master:    { id: 'siege_master',    name: 'Siege Master',    icon: '🏰', siegePct: 18, atkPct: 6,  defPct: 0,  casMult: 1.0,  text: '+18% Siege, +6% Attack' },
  armor_spearhead: { id: 'armor_spearhead', name: 'Blitz Commander', icon: '⚡', siegePct: 5,  atkPct: 16, defPct: 0,  casMult: 1.0,  text: '+16% Attack, +5% Siege' },
  iron_defender:   { id: 'iron_defender',   name: 'Iron Defender',   icon: '🛡', siegePct: 0,  atkPct: 0,  defPct: 18, casMult: 0.88, text: '+18% Defence, −12% Casualties' },
};

const LOGISTICS_IDS = new Set(['supply_train', 'ox_supply_train', 'quartermaster_train', 'logistics_battalion']);
const HEAVY_BOMBARD_RE = /dreadnought|battleship|aegis_cruiser|carrier|bomb_ketch|man_of_war|void_cruiser|aegis_orbital/;

/** Check if a land army is within supply lines (2 tiles base, 4 with Logistics, coastal fleet, or Orbital Tether). */
export function isArmyInSupply(state, army) {
  if (!army || !army.territoryId) return false;
  if (isZone(army.territoryId)) return true;
  const units = army.units || {};
  if ((units.orbital_logistics_u || 0) > 0) return true; // Global orbital supply tether
  const cid = army.owner;
  const isFriendly = (tid) => {
    const o = state.territories?.[tid]?.owner;
    if (!o) return false;
    if (o === cid) return true;
    const k = [cid, o].sort().join('|');
    return state.diplomacy?.[k]?.status === 'alliance';
  };
  if (isFriendly(army.territoryId)) return true;

  // Coastal fleet supply check
  const zs = zonesOf(army.territoryId) || [];
  if (zs.length) {
    const hasFleet = Object.values(state.armies || {}).some(f => {
      if (f.owner !== cid || !zs.includes(f.territoryId)) return false;
      const active = Object.entries(f.units || {}).filter(([, n]) => n > 0);
      return active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval);
    });
    if (hasFleet) return true;
  }

  const hasLog = Object.keys(units).some(u => units[u] > 0 && LOGISTICS_IDS.has(u));
  const roadBonus = (state.territories?.[army.territoryId]?.roads || 0) >= 1 ? 1 : 0;
  const yamBonus = CULTURAL_PILLARS[state.civilizations?.[cid]?.people]?.extraSupplyReach || 0;
  const maxSteps = (hasLog ? 4 : 2) + roadBonus + yamBonus;
  const visited = new Set([army.territoryId]);
  let frontier = [army.territoryId];
  for (let step = 0; step < maxSteps && frontier.length; step++) {
    const next = [];
    for (const cur of frontier) {
      for (const nb of terr(cur)?.adj || []) {
        if (visited.has(nb)) continue;
        visited.add(nb);
        if (isFriendly(nb)) return true;
        // Neutral land may be crossed within logistics reach; hostile/foreign land
        // cannot be used as a supply corridor.
        const owner = state.territories?.[nb]?.owner;
        if (owner) continue;
        next.push(nb);
      }
    }
    frontier = next;
  }
  return false;
}

/** Check if friendly/allied heavy warships offshore provide Shore Bombardment (+15% coastal attack). */
export function hasShoreBombardment(state, civId, tid) {
  if (!tid || isZone(tid)) return false;
  const zs = zonesOf(tid) || [];
  if (!zs.length) return false;
  for (const f of Object.values(state.armies || {})) {
    if (!zs.includes(f.territoryId)) continue;
    const allied = f.owner === civId || state.diplomacy?.[[civId, f.owner].sort().join('|')]?.status === 'alliance';
    if (!allied) continue;
    if (Object.entries(f.units || {}).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.naval && HEAVY_BOMBARD_RE.test(u))) {
      return true;
    }
  }
  return false;
}

/** Set an army's 1-tap Tactical Battle Plan (via commitImmediate). */
export function setArmyBattlePlan(state, civId, armyId, planId) {
  const a = state.armies?.[armyId];
  if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!BATTLE_PLANS[planId]) return { ok: false, reason: 'Unknown battle plan.' };
  a.battlePlan = planId;
  return { ok: true, summary: `${a.name} battle plan set to ${BATTLE_PLANS[planId].name}.` };
}

/** Unlock a Gold-Star Specialty Skill when a Commander reaches Rank 6 (1★ Gold General). */
export function ensureGoldCommanderSkill(gp) {
  if (!gp || gp.goldSkill) return;
  const rank = gp.commanderRank || 1;
  if (rank < 6) return;
  const keys = Object.keys(GOLD_SKILLS);
  const hash = String(gp.id || gp.name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  gp.goldSkill = keys[hash % keys.length];
}

/** Archive a fallen/retired ranked Commander into the nation's permanent Hall of Heroes. */
export function archiveFallenHero(state, gp, yearStr = '') {
  if (!gp || !gp.civId) return;
  const rank = gp.commanderRank || 1;
  const wins = gp.stats?.wins || 0;
  if (rank < 2 && wins < 1 && !gp.historical) return;
  state.hallOfHeroes ??= {};
  state.hallOfHeroes[gp.civId] ??= [];
  if (state.hallOfHeroes[gp.civId].some(h => h.id === gp.id)) return;
  state.hallOfHeroes[gp.civId].unshift({
    id: gp.id,
    name: gp.name,
    trait: gp.trait,
    commanderRank: rank,
    goldSkill: gp.goldSkill || null,
    wins,
    defeats: gp.stats?.defeats || 0,
    kiaInflicted: gp.stats?.kiaInflicted || 0,
    year: yearStr || `Turn ${state.turn || 0}`,
  });
  if (state.hallOfHeroes[gp.civId].length > 30) state.hallOfHeroes[gp.civId].length = 30;
}

/** Update War Exhaustion (0–100) for all living nations each turn + mark low-supply armies. */
export function updateWarDepthTurn(state) {
  // 1. Update army supply flags
  for (const a of Object.values(state.armies || {})) {
    a.lowSupply = !isArmyInSupply(state, a);
  }
  // 2. Update War Exhaustion (0..100)
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive || civ.isTribe) continue;
    const atWarNow = Object.entries(state.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civ.id));
    let we = civ.warExhaustion || 0;
    if (atWarNow) {
      const hasMedia = Object.values(state.cities || {}).some(c => state.territories?.[c.territoryId]?.owner === civ.id && c.buildings?.includes('media_network'));
      const highFervor = (state.religion?.[civ.id]?.fervor || 0) >= 70;
      we = Math.min(100, we + (hasMedia ? 1.5 : 2.5) * (highFervor ? 0.5 : 1));
    } else {
      we = Math.max(0, we - 5);
    }
    civ.warExhaustion = Math.round(we * 10) / 10;
  }
}

/** Add War Exhaustion from battle casualties (scales by era so Somme-level losses visibly strain the home front). */
export function addBattleWarExhaustion(state, civId, kia) {
  const civ = state.civilizations?.[civId];
  if (!civ || !kia) return;
  const late = ['industrial', 'modern', 'future'].includes(civ.eraId);
  const divisor = late ? 22000 : 3500;
  const delta = Math.min(12, kia / divisor);
  civ.warExhaustion = Math.min(100, Math.round(((civ.warExhaustion || 0) + delta) * 10) / 10);
}

```

---

## FILE 16/16 — `src/sim/world.js`

```js
import { peopleOfLand } from './transform.js';
import { pickAiArchetype, AI_ARCHETYPES } from '../data/ai_profiles.js';
/** Static map index, world generation and the initial CampaignState. */
import { REGION_FOLK, FAITH_BY_ID, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { GOVERNMENT_CATALOG } from '../data/registry.js';
import { TERRITORIES } from '../data/map_data.js';
import { ROSTER } from '../data/roster.js';
import { resolveUniqueUnit } from '../data/transformations.js';
import { historicalProfileFor } from '../data/historical_scenarios.js';
import { TERRITORY_ZONES } from '../data/sea_zones.js';
import { cultureFor, CULTURE_BY_ID } from '../data/cultures.js';
import { AI_DENSITY, STARTING_STOCKS, CITY_LEVELS, PEOPLES, DIFFICULTY, START_YEAR, ERAS, TECH_BY_ID, UNIT_BY_ID, GOVERNMENTS } from '../data/rules.js';
import { createRng, fromSigned, hashString } from './util.js';
import { createCampaignState } from '../core/game_core_shell.js';

/* ---------- static map index (never stored in CampaignState) ---------- */
export const MAP = (() => {
  const byId = new Map();
  for (const t of TERRITORIES) {
    const lon = t.lx / 5 - 180, lat = 90 - t.ly / 5;
    // coastal = touches a sea zone (Gemini Order 3 zones, links re-derived from map v3 geometry)
    byId.set(t.id, { ...t, coastal: !!TERRITORY_ZONES[t.id], lon, lat, cultureId: cultureFor(lon, lat).id });
  }
  // reciprocal adjacency (land) and sea links
  for (const t of byId.values()) {
    t.adj = t.adj.filter(id => byId.has(id));
    t.sea = t.sea.filter(id => byId.has(id));
  }
  for (const t of byId.values()) {
    for (const n of t.adj) if (!byId.get(n).adj.includes(t.id)) byId.get(n).adj.push(t.id);
    for (const n of t.sea) if (!byId.get(n).sea.includes(t.id)) byId.get(n).sea.push(t.id);
  }
  // coastal territories with no land or sea link get a sea link to the nearest coastal territory
  const coastal = [...byId.values()].filter(t => t.coastal);
  for (const t of coastal) {
    if (t.adj.length || t.sea.length) continue;
    let best = null, bd = Infinity;
    for (const o of coastal) { if (o === t) continue; const d = (o.lx - t.lx) ** 2 + (o.ly - t.ly) ** 2; if (d < bd) { bd = d; best = o; } }
    if (best) { t.sea.push(best.id); best.sea.push(t.id); }
  }
  // short sea crossings between nearby coastal territories (straits) for seafaring nations
  for (const t of coastal) {
    for (const o of coastal) {
      if (o.id <= t.id || t.adj.includes(o.id) || t.sea.includes(o.id)) continue;
      const d = Math.hypot(o.lx - t.lx, o.ly - t.ly);
      if (d < 14) { t.sea.push(o.id); o.sea.push(t.id); }
    }
  }
  return { byId, ids: [...byId.keys()] };
})();

export const terr = (id) => MAP.byId.get(id);

/* ---------- world generation ---------- */
const HISTORIC_WEIGHT = (t) => {
  const { lon: lo, lat: la, country: c } = t;
  if (c === 'Egypt' && lo >= 29.5) return 4;
  if (lo >= 38 && lo <= 50 && la >= 28 && la <= 38) return 4;
  if (lo >= 66 && lo <= 92 && la >= 18 && la <= 35) return 3;
  if (lo >= 102 && lo <= 123 && la >= 21 && la <= 41) return 3;
  if (lo >= -10 && lo <= 40 && la >= 30 && la <= 46) return 2.5;
  return 1;
};

/** Approximate geographic homeland anchor for a roster nation. Used for AI capitals and player start choices. */
function geoDistanceDegrees(lon1, lat1, lon2, lat2) {
  let dLon = Math.abs(lon1 - lon2) % 360;
  if (dLon > 180) dLon = 360 - dLon;
  dLon *= Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  const dLat = lat1 - lat2;
  return Math.sqrt(dLon * dLon + dLat * dLat);
}

function rgbHexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return null;
  const n = m[1];
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0, l = (max + min) / 2, sat = 0;
  if (d) {
    sat = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: sat * 100, l: l * 100 };
}

function nationGovernment(nation, eraId) {
  if (!nation?.gov) return null;
  const catalog = GOVERNMENT_CATALOG.find(g => g.id === nation.gov);
  const candidate = catalog?.game;
  if (candidate && GOVERNMENTS.some(g => g.id === candidate && (!g.eras || g.eras.includes(eraId)))) return candidate;
  const fallback = { ancient: 'tribal_council', bronze: 'chiefdom', iron: 'chiefdom', medieval: 'feudal_monarchy', renaissance: 'absolute_monarchy', industrial: 'constitutional_monarchy', modern: 'republic', future: 'synth_collective' };
  return fallback[eraId] || 'tribal_council';
}

function applyRosterIdentity(civ, nation, eraId) {
  if (!nation) return;
  const color = rgbHexToHsl(nation.color);
  if (color) civ.color = color;
  civ.rosterId = nation.rosterId || nation.id;
  civ.nationId = nation.id;
  civ.flagDescription = nation.flag || '';
  civ.uniqueUnit = nation.uniqueUnit ? resolveUniqueUnit(nation.uniqueUnit) : null;
  civ.rosterTrigger = nation.trigger || null;
  civ.government = nationGovernment(nation, eraId);
  if (FAITH_BY_ID[nation.faith]) {
    civ.faith = nation.faith;
    civ.ideology = null;
  } else if (IDEOLOGY_BY_ID[nation.faith]) {
    civ.ideology = nation.faith;
    civ.faith = null;
  }
}

export function historicalNationAnchor(nation) {
  const label = `${nation?.name || ''} ${nation?.cultureGroup || ''}`.toLowerCase();
  const rules = [
    [/canada|canadian/, [-100, 55]], [/egypt|nile|nubia|kush|neo-egypt/, [31, 27]], [/mesopotam|sumer|akkad|babylon|assyria|elam|persia|iran|zagros/, [45, 32]],
    [/greece|aegean|athen|sparta|macedon|hellen/, [23, 38]], [/rome|roman|italia|italy|etrusc/, [12, 42]],
    [/carthage|phoenic|levant|canaan|judea|israel/, [35, 33]], [/china|chinese|han|qin|tang|ming|zhou|sino/, [105, 35]],
    [/japan|japanese|yamato|nippon|edo/, [138, 36]], [/india|vedic|maurya|gupta|mughal|hindustan|bengal|bharat/, [78, 22]],
    [/mongol|steppe|turk|xiongnu|scyth|kazakh|dzungar/, [95, 45]], [/britain|british|england|english|scot|welsh|anglo/, [-2, 54]],
    [/france|frank|gaul|burgund|norman|carolingian/, [2, 47]], [/german|prussia|sax|bavaria|teuton|central european/, [10, 51]],
    [/russia|russian|slav|kievan|moscov|vistula/, [35, 55]], [/spain|\\biberia\\b|castile|aragon|portugal/, [-4, 40]],
    [/norse|scandinav|sweden|denmark|norway|finland|nordic/, [15, 60]], [/ottoman|anatol|turkey|hittite/, [32, 39]],
    [/maya|aztec|mexica|mesoamerican|olmec/, [-98, 20]], [/inca|andean|quechua|tawantinsuyu/, [-75, -12]],
    [/united states|american|usa|confederat|sol concordance/, [-98, 39]],
    [/brazil|brasil|amazonia/, [-52, -10]], [/australia|australian|pacifica oceania/, [135, -25]],
    [/west african|ghana|mali|songhai|yoruba|benin/, [-3, 10]], [/ethiop|aksum|abyssin/, [38, 9]],
    [/polynes|pacific|maori|hawai/, [175, -20]], [/arctic|inuit|eskimo|paleo-arctic|boreal|hyperborean|cry|polar/, [-60, 65]],
    [/korea|joseon/, [127, 37]], [/nepal|himalaya|tibet/, [85, 29]], [/swiss|alpine/, [8, 47]],
    [/argentin|pampas|rioplatense/, [-64, -35]], [/cascadia|woodland|iroquoian|haudenosaunee|adena/, [-85, 43]],
  ];
  for (const [re, point] of rules) if (re.test(label)) return point;
  const groupRules = [
    [/north germanic|scandinav/, [15, 60]], [/finno|uralic|paleo-siberian/, [30, 58]],
    [/mongolic|manchu|steppe|proto-turk/, [100, 45]], [/anatolian|caucasian/, [38, 40]],
    [/indus|dravidian|indo-aryan|vedic/, [78, 22]], [/sinitic|tibeto|east asian/, [105, 35]],
    [/afroasiatic|nilotic|berber/, [25, 20]], [/bantu|west african|niger-congo/, [20, 0]],
    [/andean|amerindian|paleo-amer/, [-75, -12]], [/north american|iroquoian|algonquian/, [-90, 45]],
    [/celtic|western european|romance|germanic/, [5, 48]], [/polynesian|austronesian/, [135, -8]],
    [/japonic|korean/, [133, 36]], [/indo-persian|iranian/, [60, 30]],
  ];
  for (const [re, point] of groupRules) if (re.test(label)) return point;
  const fallback = { 'Arctic People': [-60, 65], 'Mountain People': [35, 40], 'Plains People': [25, 45], 'Coastal People': [5, 35], 'Desert People': [25, 20] };
  return fallback[nation?.people] || [25, 45];
}

/**
 * Generate AI nations for the chosen density. Returns { civilizations, owners } without the player.
 * Deterministic for a given seed and settings.
 */
export function generateWorld({ seed, aiDensity = 'Medium', difficulty = 'Classic', startEra = 'ancient', selectedNationId = null, aiMix = 'Random' }) {
  const rng = createRng(hashString(`world:${seed}`));
  const share = AI_DENSITY[aiDensity] ?? AI_DENSITY.Medium;
  const avgSize = aiDensity === 'Low' ? 2.5 : aiDensity === 'Full' ? 8 : 5;
  const targetTerr = Math.round(MAP.ids.length * share);
  let nNations = Math.max(6, Math.round(targetTerr / avgSize));
  const laterEra = startEra !== 'ancient';
  const selectedNation = selectedNationId ? ROSTER.find(n => n.id === selectedNationId) : null;
  if (selectedNationId && !selectedNation) throw new Error(`Unknown selected nation: ${selectedNationId}`);
  if (selectedNation && selectedNation.era !== startEra) {
    throw new Error(`Selected nation ${selectedNation.name} does not belong to the selected start era (${startEra}).`);
  }
  const selectedAnchor = laterEra && selectedNation ? historicalNationAnchor(selectedNation) : null;
  const playerHomelandZone = new Set();
  if (selectedAnchor) { const [plon, plat] = selectedAnchor; for (const id of MAP.ids) { const t = terr(id); if (geoDistanceDegrees(t.lon, t.lat, plon, plat) <= 18) playerHomelandZone.add(id); } }
  const eraRoster = laterEra ? ROSTER.filter(n => n.era === startEra && n.id !== selectedNationId) : [];
  if (laterEra) nNations = Math.min(eraRoster.length, aiDensity === 'Low' ? 8 : aiDensity === 'Full' ? 30 : 18);
  const owners = new Map();
  const habitable = MAP.ids.filter(id => terr(id).terrain !== 'arctic' || aiDensity === 'Full');
  // weighted seeds with spacing
  const weight = (id) => { const t = terr(id); return t.fertility * HISTORIC_WEIGHT(t) * (0.6 + rng() * 0.8); };
  const ranked = habitable.map(id => [id, weight(id)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const seeds = [];
  const seedNation = new Map();
  const blocked = new Set();
  const distWithin = (a, k) => { const seen = new Set([a]); let frontier = [a]; for (let d = 0; d < k; d++) { const next = []; for (const x of frontier) for (const n of terr(x).adj) if (!seen.has(n)) { seen.add(n); next.push(n); } frontier = next; } return seen; };
  const minSep = aiDensity === 'Low' ? 4 : aiDensity === 'Full' ? 2 : 3;
  if (laterEra) {
    // Anchors are geographic starting regions, not hard-coded modern borders. Each nation is
    // placed on the closest available territory to its historical/cultural homeland.
    const anchorForNation = historicalNationAnchor;
    const pool = eraRoster.slice();
    // deterministic shuffle so different campaigns vary, while each selected-era roster identity is unique
    for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const used = new Set();
    const nearestUnblocked = (nation) => {
      const [lon, lat] = anchorForNation(nation);
      const candidates = ranked.filter(id => !used.has(id) && !blocked.has(id) && !playerHomelandZone.has(id));
      const score = id => { const t = terr(id); return geoDistanceDegrees(t.lon, t.lat, lon, lat) ** 2 - t.fertility * 0.15; };
      return candidates.sort((a, b) => score(a) - score(b))[0] ?? ranked.find(id => !used.has(id) && !playerHomelandZone.has(id));
    };
    for (let i = 0; i < nNations; i++) {
      const nation = pool[i % pool.length];
      const id = nearestUnblocked(nation);
      if (!id) break;
      seeds.push(id); seedNation.set(id, nation); used.add(id);
      for (const b of distWithin(id, minSep)) blocked.add(b);
    }
  } else {
    for (const id of ranked) {
      if (seeds.length >= nNations) break;
      if (blocked.has(id)) continue;
      seeds.push(id);
      for (const b of distWithin(id, minSep)) blocked.add(b);
    }
  }

  const usedNames = new Set();
  const civs = {};
  const culturesCount = {};
  seeds.forEach((seedId, i) => {
    const t = terr(seedId);
    const culture = CULTURE_BY_ID[t.cultureId];
    const nation = seedNation.get(seedId);
    let name = nation?.name ?? null;
    if (!name) {
      const pool = culture.nations.filter(n => !usedNames.has(n));
      name = pool.length ? pool[rng.int(pool.length)] : null;
      if (!name) { const base = culture.nations[rng.int(culture.nations.length)]; const prefix = ['Northern','Southern','Eastern','Western','Upper','Lower','Greater','Lesser'][rng.int(8)]; name = `${prefix} ${base}`; let k = 2; while (usedNames.has(name)) name = `${prefix} ${base} ${k++}`; }
    }
    usedNames.add(name);
    culturesCount[culture.id] = (culturesCount[culture.id] || 0) + 1;
    const id = `civ-ai-${String(i + 1).padStart(3, '0')}`;
    const hue = nation?.color ? Number.parseInt(nation.color.slice(1, 3), 16) * 360 / 255 : (culture.hue + (culturesCount[culture.id] * 37) + rng.int(20)) % 360;
    civs[id] = makeCiv({ id, displayName: name, cultureId: culture.id, people: nation?.people ?? null, hue, sat: nation ? 48 : 38 + rng.int(25), light: nation ? 52 : 46 + rng.int(14), isPlayer: false, rng, difficulty });
    const archId = pickAiArchetype(aiMix, rng);
    civs[id].aiArchetype = archId;
    const wm = AI_ARCHETYPES[archId]?.warMult ?? 1;
    if (civs[id].ai) civs[id].ai.aggression = Math.max(0.12, Math.min(0.98, civs[id].ai.aggression * wm));
    if (nation) applyRosterIdentity(civs[id], nation, startEra);
    owners.set(seedId, id);
    civs[id].capitalId = seedId;
  });
  // Grow later-era roster nations into established starting states. Ancient starts retain the original
  // density behavior: only Full begins with multi-province AI nations.
  const target = {};
  for (const id of Object.keys(civs)) target[id] = laterEra ? Math.max(1, Math.ceil(targetTerr / Math.max(1, Object.keys(civs).length) * (0.75 + rng() * 0.5))) : Math.max(1, Math.round(avgSize * (0.5 + rng() * 1.0)));
  let grew = aiDensity === 'Full' || laterEra;
  while (grew && owners.size < targetTerr) {
    grew = false;
    for (const civId of Object.keys(civs)) {
      const mine = [...owners].filter(([, c]) => c === civId).map(([tid]) => tid);
      if (mine.length >= target[civId]) continue;
      const frontier = [];
      for (const tid of mine) for (const n of terr(tid).adj) if (!owners.has(n) && habitable.includes(n) && !playerHomelandZone.has(n)) frontier.push(n);
      if (!frontier.length) continue;
      frontier.sort((a, b) => terr(b).fertility - terr(a).fertility || a.localeCompare(b));
      const pickId = frontier[Math.min(frontier.length - 1, rng.int(2))];
      owners.set(pickId, civId); grew = true;
      if (owners.size >= targetTerr) break;
    }
  }
  return { civs, owners };
}

export function makeCiv({ id, displayName, cultureId, hue, sat = 50, light = 50, isPlayer = false, isTribe = false, people = null, rng, difficulty = 'Classic' }) {
  const aggression = rng ? rng() : 0.5;
  return {
    id, displayName, cultureId, people, isPlayer, isTribe, alive: true,
    color: { h: hue, s: sat, l: light },
    capitalId: null, government: 'tribal_council', eraId: 'ancient', taxRate: 50,
    stability: 60, foundedTurn: 0, leaderGpId: null, score: 0,
    rosterId: null, nationId: null, flagDescription: '', uniqueUnit: null, // identity fields every save expects (no load-time backfill)
    ai: isPlayer ? null : { aggression: Math.round(aggression * 100) / 100, expansion: Math.round((rng ? rng() : 0.5) * 100) / 100, lastWarTurn: -99 },
    automationDefaults: { growth: 3, construction: 3, food: 3, industry: 3, wealth: 3, military: 2 },
    offers: [],
  };
}

/** Territories eligible for the player's first settlement (charter section 3). */
export function eligibleStarts(owners, peopleName, nationId = null) {
  const p = PEOPLES[peopleName] ?? PEOPLES['Plains People'];
  const ok = (t) => {
    if (owners.has(t.id)) return false;
    if (t.terrain === 'arctic' && p.id !== 'arctic') return false;
    if (t.terrain === 'desert' && p.id !== 'desert' && t.fertility < 0.6) return false;
    if (p.coastal && !t.coastal) return false;
    return true;
  };
  let list = MAP.ids.map(terr).filter(t => ok(t) && !t.adj.some(n => owners.has(n)));
  if (list.length < 12) list = MAP.ids.map(terr).filter(ok);
  // favour the people's home terrain
  const pref = list.filter(t => peopleOfLand(t) === peopleName);   // a people's home land (jungle counts as Woodland)
  if (pref.length >= 8) list = pref;
  const nation = nationId ? ROSTER.find(n => n.id === nationId) : null;
  if (nation) {
    const [lon, lat] = historicalNationAnchor(nation);
    // Keep every displayed start within a defensible geographic range. Expand
    // progressively only when terrain/ownership leaves too few local choices.
    const radii = [12, 18, 25, 35];
    let local = [];
    for (const radius of radii) {
      local = list.filter(t => geoDistanceDegrees(t.lon, t.lat, lon, lat) <= radius);
      if (local.length >= 3) break;
    }
    if (!local.length) {
      local = MAP.ids.map(terr).filter(ok)
        .sort((a, b) => geoDistanceDegrees(a.lon, a.lat, lon, lat) - geoDistanceDegrees(b.lon, b.lat, lon, lat))
        .slice(0, 12);
    }
    list = local.slice().sort((a, b) => geoDistanceDegrees(a.lon, a.lat, lon, lat) - geoDistanceDegrees(b.lon, b.lat, lon, lat)).slice(0, 28);
  }
  return list.map(t => t.id);
}

/** Build the initial CampaignState once the player has chosen a homeland. */
const ERA_START_UNITS = {
  bronze: { composite_archers: 1, hoplites: 1, chariots: 1 },
  iron: { legionaries: 1, horse_archers: 1, catapult: 1 },
  medieval: { men_at_arms: 1, longbowmen: 1, knights: 1, trebuchet: 1 },
  renaissance: { musketeers: 1, cuirassiers: 1, field_artillery: 1 },
  industrial: { rifle_division: 1, armored_division: 1, artillery_corps: 1 },
  modern: { motorised_infantry: 1, main_battle_tank: 1, fighter_wing: 1, artillery_corps: 1 },
  future: { powered_armour: 1, hover_tank: 1, assault_walker: 1, starfighter_wing: 1, plasma_artillery: 1 },
};
function eraStartConfig(startEra) {
  const era = ERAS.find(e => e.id === startEra) ?? ERAS[0];
  const index = era.index ?? 0;
  const known = new Set(['pottery']);
  for (const tech of Object.values(TECH_BY_ID)) {
    const techEra = ERAS.find(e => e.id === tech.era);
    if (techEra && techEra.index < index) known.add(tech.id);
  }
  // Starting-era systems are assumed established; the era's breakthrough remains researchable.
  for (const system of era.systems ?? []) if (system.tech && TECH_BY_ID[system.tech]) known.add(system.tech);
  const units = ERA_START_UNITS[era.id] ?? {};
  for (const id of Object.keys(units)) {
    const unit = UNIT_BY_ID[id];
    if (unit?.requires && TECH_BY_ID[unit.requires]) known.add(unit.requires);
  }
  return { era, index, known: [...known], units };
}

export function createInitialState({ seed, settings, playerName, people, homelandId, world }) {
  const state = createCampaignState({ campaignId: `campaign-${seed}`, rngState: String(hashString(`turns:${seed}`)), playerCivilizationId: 'civ-player' });
  const start = eraStartConfig(settings.startEra ?? 'ancient');
  const startYear = start.era.startYear ?? START_YEAR;
  const cal = fromSigned(startYear);
  state.calendar = { ...cal, eraId: start.era.id };
  state.meta.createdAt = new Date().toISOString();
  state.meta.settings = { ...settings, startEra: start.era.id };
  state.settings = { ...settings, startEra: start.era.id };
  state.meta.seed = seed;
  state.newsLog = [];
  const rng = createRng(hashString(`init:${seed}`));
  const { civs, owners } = world ?? generateWorld({ seed, aiDensity: settings.aiDensity, difficulty: settings.difficulty, startEra: settings.startEra, selectedNationId: settings.selectedNationId, aiMix: settings.aiMix });
  const pTerr = terr(homelandId);
  if (!pTerr) throw new Error(`Unknown homeland ${homelandId}`);
  if (owners.has(homelandId)) throw new Error('That territory is already settled.');
  const selectedRosterNation = settings.selectedNationId ? ROSTER.find(n => n.id === settings.selectedNationId) : null;
  if (settings.selectedNationId && !selectedRosterNation) throw new Error(`Unknown selected nation: ${settings.selectedNationId}`);
  if (selectedRosterNation && selectedRosterNation.era !== start.era.id) {
    throw new Error(`Selected nation ${selectedRosterNation.name} does not belong to the selected start era (${start.era.id}).`);
  }
  const playerColor = selectedRosterNation ? rgbHexToHsl(selectedRosterNation.color) : null;
  const player = makeCiv({ id: 'civ-player', displayName: (playerName || 'Your Nation').slice(0, 48), cultureId: `player`, hue: playerColor?.h ?? 214, sat: playerColor?.s ?? 70, light: playerColor?.l ?? 48, isPlayer: true, people, rng });
  if (selectedRosterNation) applyRosterIdentity(player, selectedRosterNation, start.era.id);
  if (settings.customColorHex && /^#[0-9a-fA-F]{6}$/.test(settings.customColorHex)) {
    const cc = rgbHexToHsl(settings.customColorHex);
    if (cc) player.color = cc;
  }
  if (settings.customFlagMotif && typeof settings.customFlagMotif === 'string' && settings.customFlagMotif.trim()) {
    player.flagDescription = settings.customFlagMotif.trim().slice(0, 64);
  }
  if (Array.isArray(settings.customTraits) && settings.customTraits.length) player.customTraits = settings.customTraits.slice(0, 2);
  player.capitalId = homelandId;
  player.eraId = start.era.id;
  state.civilizations[player.id] = player;
  for (const c of Object.values(civs)) { const copy = structuredClone(c); copy.eraId = start.era.id; const rosterNation = copy.nationId ? ROSTER.find(n => n.id === copy.nationId) : ROSTER.find(n => n.era === start.era.id && n.name === copy.displayName); if (rosterNation) applyRosterIdentity(copy, rosterNation, start.era.id); state.civilizations[c.id] = copy; }
  owners.set(homelandId, player.id);
  // Build 2.4 (Bug #2): Grant later-era players up to 8 adjacent starting provinces so they begin as a peer state
  // Full density: AI nations begin with several provinces each, so the player begins as a small peer state too
  // (otherwise you start with one province and no free land at all).
  if (start.index > 0 || settings.aiDensity === 'Full') {
    const targetPlayerProvinces = start.index > 0 ? Math.min(8, 2 + start.index) : 4;
    const playerOwned = [homelandId];
    const capitals = new Set(Object.values(state.civilizations).map(c => c.capitalId).filter(Boolean));
    const countByOwner = new Map();
    for (const o of owners.values()) countByOwner.set(o, (countByOwner.get(o) || 0) + 1);
    const expandPass = (allowCarve) => {
      const queue = [];
      const seen = new Set(playerOwned);
      for (const pidTerr of playerOwned) for (const adj of terr(pidTerr)?.adj || []) if (!seen.has(adj)) queue.push(adj);
      while (playerOwned.length < targetPlayerProvinces && queue.length) {
        const nid = queue.shift();
        if (seen.has(nid)) continue;
        seen.add(nid);
        const curOwner = owners.get(nid);
        const canTake = !curOwner || (allowCarve && curOwner !== player.id && !capitals.has(nid) && (countByOwner.get(curOwner) || 0) > 3);
        if (canTake) {
          if (curOwner) countByOwner.set(curOwner, countByOwner.get(curOwner) - 1);
          owners.set(nid, player.id);
          playerOwned.push(nid);
          for (const adj of terr(nid)?.adj || []) if (!seen.has(adj)) queue.push(adj);
        }
      }
    };
    expandPass(false);
    if (playerOwned.length < targetPlayerProvinces) expandPass(true);
  }

  const diff = DIFFICULTY[settings.difficulty] ?? DIFFICULTY.Classic;
  for (const civ of Object.values(state.civilizations)) {
    const bonus = 1 + (civ.isPlayer ? diff.playerBonusPct : diff.aiBonusPct) / 100;
    const resMult = settings.startingResources === 'Sandbox' ? 3.5 : settings.startingResources === 'Abundant' ? 1.5 : settings.startingResources === 'Modest' ? 0.75 : 1;
    const eraStockMultiplier = (1 + start.index * 0.55) * (civ.isPlayer ? resMult : 1);
    const hProf = historicalProfileFor(start.era.id, civ.displayName);
    const hGold = hProf?.goldMult || 1;
    const eraGoldBuffer = start.index > 0 ? start.index * 350 : 0;
    const eraStoneBuffer = start.index > 0 ? start.index * 180 : 0;
    state.resources[civ.id] = {
      ...Object.fromEntries(Object.entries(STARTING_STOCKS).map(([k, v]) => [
        k,
        Math.round(v * bonus * eraStockMultiplier * (k === 'gold' ? hGold : 1)) + (k === 'gold' ? eraGoldBuffer : k === 'stone' ? eraStoneBuffer : 0),
      ])),
      manpower: (civ.isPlayer ? 2.5 : 1.5) * (1 + start.index * 0.35) * (hProf?.popMult || 1),
    };
    state.research[civ.id] = { known: [...start.known], current: null, progress: 0 };
    state.lawsAndDecisions[civ.id] = { laws: [] };
  }
  if (PEOPLES[people]?.effects?.seafaring) state.research[player.id].known.push('sailing_coastal');

  let armySeq = 1;
  for (const id of MAP.ids) {
    const t = terr(id);
    const owner = owners.get(id) ?? null;
    state.territories[id] = {
      id, owner, pop: owner ? Math.round(t.pop * (historicalProfileFor(start.era.id, state.civilizations[owner]?.displayName)?.popMult || 1)) : t.pop, cultureId: owner ? cultureOfCiv(state.civilizations[owner], t) : t.cultureId,
      faith: REGION_FOLK[t.cultureId] ?? 'REL_ANIMISM', // the old ways (Core Build 0.10)
      integration: 100, unsettledYears: owner ? 0 : 0, governorId: null, automation: owner ? !state.civilizations[owner].isPlayer : false,
      priorities: null, devastation: 0, roads: 0,
    };
    if (owner) {
      const cObj = createCity(state, id, t.pop >= 8 && !state.civilizations[owner].isPlayer ? 2 : 1);
      if (id === homelandId && settings.customCapitalName && settings.customCapitalName.trim()) {
        cObj.name = settings.customCapitalName.trim().slice(0, 40);
      }
    }
  }
  // starting forces
  for (const civ of Object.values(state.civilizations)) {
    const mine = MAP.ids.filter(id => state.territories[id].owner === civ.id);
    for (const tid of mine) state.cities[tid].garrison = { militia: civ.isPlayer ? 2 : 1, ...(civ.isPlayer ? {} : { warriors: 1 }) };
    const cap = civ.capitalId ?? mine[0];
    if (cap) {
      const armyId = `army-${String(armySeq++).padStart(4, '0')}`;
      const units = { warriors: civ.isPlayer ? 3 : 2 + Math.floor(mine.length / 3) };
      for (const [unitId, count] of Object.entries(start.units)) {
        if (UNIT_BY_ID[unitId]) units[unitId] = (units[unitId] ?? 0) + count;
      }
      state.armies[armyId] = { id: armyId, owner: civ.id, territoryId: cap, units, generalId: null, order: null, name: `${ordinal(1)} Army` };
    }
  }
  state.meta.nextIds = { army: armySeq, gp: 1, civ: Object.keys(state.civilizations).length + 1, news: 1 };
  state.meta.lastCommittedTurn = 0;
  pushNews(state, { kind: 'founding', text: `${player.displayName} is founded in ${pTerr.name}.`, civIds: [player.id], territoryId: homelandId, importance: 3 });
  return state;
}

export function cultureOfCiv(civ, t) { return civ.isPlayer ? 'player' : civ.cultureId ?? t.cultureId; }

export function createCity(state, territoryId, level = 1) {
  const t = terr(territoryId);
  state.cities[territoryId] = {
    id: territoryId, territoryId, name: t.name, level, buildings: [], walls: 0, damage: 0, ruins: false,
    garrison: {}, foodStore: 40, siege: null,
  };
  state.production[territoryId] = { queue: [] };
  return state.cities[territoryId];
}

export function pushNews(state, item) {
  const id = state.meta.nextIds ? state.meta.nextIds.news++ : (state.newsLog?.length ?? 0) + 1;
  state.newsLog = state.newsLog || [];
  const newsItem = { id, turn: state.turn + (item.nextTurn ? 1 : 0), ...item };
  // Location-free peace and ordinary diplomatic announcements are public by default.
  // Producers can explicitly mark covert/secret operations private, and an explicit
  // public:false is never overridden by this default.
  if (newsItem.public == null && (newsItem.kind === 'peace' || newsItem.kind === 'diplomacy')) {
    newsItem.public = !/(covert|proxy arms|secret|cyber|espionage)/i.test(newsItem.text || '');
  }
  state.newsLog.push(newsItem);
  if (state.newsLog.length > 400) {
    // keep the player's own story (up to 300 items) and only the most recent world news, so the chronicle and the
    // newspaper archive reach back far further than ten turns
    const pid = state.playerCivilizationId; const mine = [], world = [];
    for (const n of state.newsLog) ((n.civIds || []).includes(pid) ? mine : world).push(n);
    const keepMine = new Set(mine.slice(-300)), keepWorld = new Set(world.slice(-100));
    state.newsLog = state.newsLog.filter(n => keepMine.has(n) || keepWorld.has(n));
  }
}

export const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
export { CITY_LEVELS };

```

---
