import { paceSetting, isShortGame } from './util.js';
/**
 * World Wonders simulation engine (Build 1.0).
 * Handles placement validation, construction progress, world-unique completion,
 * Civ 6-style 50% salvage refunds for beaten rivals, conquest transfer, and empire bonuses.
 */
import { WONDERS, WONDER_BY_ID, WONDER_REFUND_RATIO } from '../data/wonders.js';
import { TECH_BY_ID, BUILDING_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { terr } from './world.js';

export function wondersOf(state) {
  return state.wonders || { built: {}, inProgress: {}, completedThisTurn: [] };
}

export function ensureWonders(state) {
  if (!state.wonders) state.wonders = { built: {}, inProgress: {}, completedThisTurn: [] };
  if (!state.wonders.built) state.wonders.built = {};
  if (!state.wonders.inProgress) state.wonders.inProgress = {};
  if (!Array.isArray(state.wonders.completedThisTurn)) state.wonders.completedThisTurn = [];
  return state.wonders;
}

/** Great works a nation can raise at once: one, and two from the Industrial Era. Without a limit a nation that starts
 *  with fifty cities could begin every wonder of the world on its first turn. */
export const wonderCrews = (civ) => ((ERA_BY_ID[civ?.eraId]?.index ?? 0) >= 5 ? 2 : 1);
/** Wonders a nation is building now. */
export const wondersUnderway = (state, civId) => Object.values(wondersOf(state).inProgress || {}).reduce((n, list) => n + list.filter(x => x.civId === civId).length, 0);

export function paceBuildMult(state) {
  if (isShortGame(state)) return 0.5;
  const p = paceSetting(state);
  return p === 'Quick' ? 0.72 : p === 'Slow' ? 1.6 : 1;
}

/** Check if a territory & city satisfies all placement, tech, uniqueness, and resource requirements for a Wonder. */
export function validateWonderOrder(state, civId, territoryId, wonderId, pending = []) {
  if (!state.civilizations?.[civId]?.alive) return 'Your civilization is no longer active';
  if (!state.resources?.[civId]) return 'Empire resources are unavailable';
  if (state.settings?.wondersEnabled === false) return 'World Wonders are disabled in campaign options';
  const w = WONDER_BY_ID[wonderId];
  if (!w) return 'Unknown wonder';
  const t = state.territories[territoryId];
  const c = state.cities[territoryId];
  if (!t || t.owner !== civId || !c || c.ruins) return 'Must be built in a city you own';
  const wonderEra = ERA_BY_ID[w.era]; const civEra = ERA_BY_ID[state.civilizations[civId].eraId];
  if (!wonderEra || !civEra || wonderEra.index > civEra.index) return `${w.name} unlocks in the ${wonderEra?.name || `${w.era} Era`}`;
  const W = wondersOf(state);
  if (W.built[wonderId]) {
    const owner = state.civilizations[W.built[wonderId].owner]?.displayName || 'another nation';
    return `Already completed by ${owner}`;
  }
  if (W.lost?.[wonderId] != null) return `Lost to history in ${W.lost[wonderId] < 0 ? `${-W.lost[wonderId]} BC` : `AD ${W.lost[wonderId]}`}`;
  const activeList = W.inProgress[wonderId] || [];
  if (activeList.some(x => x.civId === civId)) return 'Already under construction in one of your cities';
  if (Object.values(W.inProgress).some(list => list.some(x => x.territoryId === territoryId))) return 'This city is already constructing a World Wonder';
  if (pending.some(o => o.civId === civId && o.type === 'build_wonder' && (o.wonderId === wonderId || o.territoryId === territoryId))) return 'Wonder construction already queued';
  const crews = wonderCrews(state.civilizations[civId]), busy = wondersUnderway(state, civId) + pending.filter(o => o.civId === civId && o.type === 'build_wonder').length;
  if (busy >= crews) return crews === 1 ? 'Your master builders raise one World Wonder at a time' : `Your builders raise ${crews} World Wonders at a time`;
  if (w.requires && !state.research[civId]?.known?.includes(w.requires)) return `Requires ${TECH_BY_ID[w.requires]?.name ?? w.requires}`;
  const geo = terr(territoryId);
  if (w.coastal && !geo?.coastal) return 'Must be built in a coastal city';
  if (w.terrains && (!geo || !w.terrains.includes(geo.terrain))) return `Needs a city on ${w.terrains.join(" or ")} land`;
  if (w.building && !(c.buildings || []).includes(w.building)) return `Requires a ${BUILDING_BY_ID[w.building]?.name ?? w.building} in this city`;
  const r = state.resources[civId] || {};
  if ((r.gold || 0) < (w.cost.gold || 0)) return `Need ${w.cost.gold} gold`;
  if ((r.stone || 0) < (w.cost.stone || 0)) return `Need ${w.cost.stone} stone`;
  return true;
}

/** Begin constructing a World Wonder in a city. */
export function startWonder(state, civId, territoryId, wonderId, addNews) {
  if (validateWonderOrder(state, civId, territoryId, wonderId, []) !== true) return false;
  const w = WONDER_BY_ID[wonderId];
  if (!w) return false;
  const W = ensureWonders(state);
  const r = state.resources?.[civId];
  if (!r) return false;
  r.gold = Math.max(0, (r.gold || 0) - (w.cost.gold || 0));
  r.stone = Math.max(0, (r.stone || 0) - (w.cost.stone || 0));
  const total = Math.max(2, Math.round(w.turns * paceBuildMult(state)));
  if (!W.inProgress[wonderId]) W.inProgress[wonderId] = [];
  W.inProgress[wonderId].push({
    civId,
    territoryId,
    turnsLeft: total,
    total,
    investedGold: w.cost.gold || 0,
    investedStone: w.cost.stone || 0,
  });
  const civ = state.civilizations[civId];
  const city = state.cities[territoryId];
  if (addNews && civ) {
    addNews('wonder', `${civ.displayName} broke ground on ${w.name} in ${city?.name ?? terr(territoryId)?.name ?? territoryId}.`, [civId], civ.isPlayer ? 2 : 1);
  }
  return true;
}

/** Advance all in-progress Wonders at End Turn, resolve races, sync ownership, and grant 50% salvage refunds. */
export function advanceWonders(state, addNews) {
  const W = ensureWonders(state);
  W.completedThisTurn = [];

  // Sync ownership of built wonders (conquest transfers ownership; razing destroys permanently like Civ 6)
  for (const [wid, b] of Object.entries(W.built)) {
    const t = state.territories[b.territoryId];
    const c = state.cities[b.territoryId];
    if (!c || c.ruins) {
      delete W.built[wid];
      if (addNews) addNews('wonder', `${WONDER_BY_ID[wid]?.name ?? wid} was lost in the razing of ${terr(b.territoryId)?.name ?? b.territoryId}.`, [], 2);
      continue;
    }
    if (t && t.owner && t.owner !== b.owner) {
      b.owner = t.owner;
    }
  }

  for (const [wid, list] of Object.entries(W.inProgress)) {
    const w = WONDER_BY_ID[wid];
    if (!w || !Array.isArray(list) || !list.length) { delete W.inProgress[wid]; continue; }
    // Drop invalid entries (city lost, razed, or civ defeated)
    const valid = list.filter(x => {
      const civ = state.civilizations[x.civId];
      const t = state.territories[x.territoryId];
      const c = state.cities[x.territoryId];
      return civ?.alive && t?.owner === x.civId && c && !c.ruins;
    });
    if (!valid.length) { delete W.inProgress[wid]; continue; }

    for (const x of valid) x.turnsLeft = Math.max(0, x.turnsLeft - 1);
    const finished = valid.filter(x => x.turnsLeft <= 0);
    if (finished.length) {
      // Deterministic winner: first in list (player orders resolve cleanly)
      const win = finished[0];
      W.built[wid] = { id: wid, owner: win.civId, territoryId: win.territoryId, turn: state.turn + 1 };
      W.completedThisTurn.push({ id: wid, owner: win.civId, territoryId: win.territoryId, turn: state.turn + 1 });
      const winCiv = state.civilizations[win.civId];
      const winCity = state.cities[win.territoryId];
      if (addNews && winCiv) {
        addNews('wonder', `${winCiv.displayName} completed ${w.name} in ${winCity?.name ?? terr(win.territoryId)?.name ?? win.territoryId}!`, [win.civId], 2);
      }
      // Civ 6 salvage rule: refund 50% of invested gold & stone to rivals beaten in the race
      for (const other of valid) {
        if (other === win) continue;
        const r = state.resources[other.civId];
        if (r) {
          const rg = Math.round((other.investedGold || 0) * WONDER_REFUND_RATIO);
          const rs = Math.round((other.investedStone || 0) * WONDER_REFUND_RATIO);
          r.gold = (r.gold || 0) + rg;
          r.stone = (r.stone || 0) + rs;
          const oc = state.civilizations[other.civId];
          if (addNews && oc) {
            addNews('wonder', `${oc.displayName} was beaten to ${w.name} and salvaged ${rg} gold and ${rs} stone (50% refund).`, [other.civId], oc.isPlayer ? 2 : 0);
          }
        }
      }
      delete W.inProgress[wid];
    } else {
      W.inProgress[wid] = valid;
    }
  }
}

/** Aggregate all empire-wide modifiers from completed World Wonders owned by civId. */
export function wonderEffects(state, civId) {
  const W = wondersOf(state);
  const out = {};
  for (const b of Object.values(W.built || {})) {
    if (b.owner !== civId) continue;
    const w = WONDER_BY_ID[b.id];
    if (!w?.effects) continue;
    for (const [k, v] of Object.entries(w.effects)) {
      if (typeof v === 'number') out[k] = (out[k] || 0) + v;
    }
  }
  return out;
}

/** Return the completed or in-progress Wonder located at a specific territory (for map & city panel). */
export function wonderAtTerritory(state, territoryId) {
  const W = wondersOf(state);
  for (const b of Object.values(W.built || {})) {
    if (b.territoryId === territoryId) return { status: 'built', wonder: WONDER_BY_ID[b.id], record: b };
  }
  for (const [wid, list] of Object.entries(W.inProgress || {})) {
    const m = list.find(x => x.territoryId === territoryId);
    if (m) return { status: 'building', wonder: WONDER_BY_ID[wid], record: m };
  }
  return null;
}

export { WONDERS, WONDER_BY_ID };
