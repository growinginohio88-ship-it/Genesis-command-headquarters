import { unitsStrength } from './effects.js';
import { garrisonForce } from './military_xp.js';
import { WONDER_BY_ID } from '../data/wonders.js';

/** Canonical military power used by the Legacy score and strategic evaluation. */
export function armyPower(state, civId) {
  let power = 0;
  const hasUnits = units => Object.values(units || {}).some(count => Number(count) > 0);
  for (const army of Object.values(state.armies || {})) {
    if (army.owner === civId && hasUnits(army.units)) power += unitsStrength(state, civId, army.units, { attacking: true });
  }
  for (const city of Object.values(state.cities || {})) {
    if (state.territories?.[city.territoryId]?.owner === civId && hasUnits(city.garrison)) {
      power += unitsStrength(state, civId, city.garrison, { attacking: false, health: garrisonForce(city) }) * 0.5;
    }
  }
  return power;
}

/**
 * The one authoritative Legacy calculation.
 * Legacy is what a nation leaves behind (27 Dec 2026):
 * Military = legendary battles, and the strength of its forces counted by its square root, so that nobody arms his way to fame.
 * Economy = population + owned territory + city development.
 * Influence = knowledge, future progress, space achievements, Great People, transformations, Wonders, and Renown:
 * the deeds of its rulers, generals, governors and councillors (sim/deeds.js), which outlive the people who did them.
 *
 * Every nation's score comes from one pass over the world (legacyScores). Inside a withLegacyCache scope (the turn
 * pipeline's score and victory checks) and for frozen states (UI snapshots, the AI's planning view) that pass is made
 * once and shared; elsewhere each call makes its own. Results are identical either way.
 */
export function legacyScoreForCiv(state, civId) {
  const all = sharedScores(state);
  const r = all ? all.get(civId) : legacyScores(state, civId).get(civId);
  return r ? { ...r, scoreParts: { ...r.scoreParts } } : legacyScores(state, civId).get(civId);
}

/** Every nation's scores at once, for the victory race. */
export const victoryScores = state => sharedScores(state) || legacyScores(state);

const _frozen = new WeakMap();
let _scope = null;
/** Run fn with every nation's Legacy computed at most once (the world must not change inside). */
export function withLegacyCache(state, fn) { const prev = _scope; _scope = { state, all: null }; try { return fn(); } finally { _scope = prev; } }
function sharedScores(state) {
  if (_scope && _scope.state === state) return (_scope.all ??= legacyScores(state));
  if (Object.isFrozen(state)) { let all = _frozen.get(state); if (!all) { all = legacyScores(state); _frozen.set(state, all); } return all; }
  return null;
}

/** Legacy for every nation (or only `onlyId`) in one pass: Map civId → result. */
export function legacyScores(state, onlyId = null) {
  const acc = new Map();
  const row = (id) => { if (onlyId != null && id !== onlyId) return null; let r = acc.get(id); if (!r) { r = { territories: 0, pop: 0, cities: 0, dev: 0, gp: 0, wins: 0, wonders: 0, wonderLegacy: 0, power: 0 }; acc.set(id, r); } return r; };
  if (onlyId != null) row(onlyId); else for (const id of Object.keys(state.civilizations || {})) row(id);
  for (const t of Object.values(state.territories || {})) {
    if (t.owner == null) continue; const r = row(t.owner); if (!r) continue;
    r.territories++; r.pop += t.pop || 0;
    if (state.cities?.[t.id] && !state.cities[t.id].ruins) r.cities++;
  }
  const hasUnits = units => Object.values(units || {}).some(count => Number(count) > 0);
  for (const army of Object.values(state.armies || {})) {
    const r = army.owner != null && row(army.owner);
    if (r && hasUnits(army.units)) r.power += unitsStrength(state, army.owner, army.units, { attacking: true });
  }
  const garrisons = [];
  for (const city of Object.values(state.cities || {})) {
    const owner = state.territories?.[city.territoryId]?.owner; const r = owner != null && row(owner); if (!r) continue;
    r.dev += (city.buildings?.length || 0) * 3 + (city.level || 1) * 5;
    if (hasUnits(city.garrison)) garrisons.push([r, owner, garrisonForce(city)]);
  }
  for (const [r, owner, g] of garrisons) r.power += unitsStrength(state, owner, g.units, { attacking: false, health: g }) * 0.5; // after every field army, as armyPower adds them
  for (const g of Object.values(state.greatPeople || {})) { const r = g?.civId != null && row(g.civId); if (r) r.gp++; }
  for (const b of state.historicBattles || []) { const r = b?.winnerId != null && row(b.winnerId); if (r) r.wins++; }
  for (const [wonderId, record] of Object.entries(state.wonders?.built || {})) {
    const r = record?.owner != null && row(record.owner); if (!r) continue;
    r.wonders++;
    // Preserve both the legacy victory's 80-point Wonder weight and the Wonder's configured legacy bonus.
    r.wonderLegacy += 80 + (WONDER_BY_ID[wonderId]?.legacy ?? 20);
  }
  const out = new Map();
  for (const [civId, r] of acc) {
    const techs = state.research?.[civId]?.known?.length || 0;
    const futureLevel = state.research?.[civId]?.futureLevel || 0;
    const colonies = state.space?.[civId]?.colonies?.length || 0;
    const megaprojects = state.space?.[civId]?.done?.length || 0;
    const transformations = state.nationTransformations?.[civId]?.history?.length || 0;
    const renown = Math.round(state.civilizations?.[civId]?.renown || 0);
    const military = 25 * Math.sqrt(Math.max(0, r.power)) + r.wins * 40;
    const economy = r.pop * 1.5 + r.territories * 4 + r.dev;
    const influence = techs * 6 + futureLevel * 40 + colonies * 30 + megaprojects * 60
      + r.gp * 10 + transformations * 25 + r.wonderLegacy + renown;
    const scoreParts = { military: Math.round(military), economy: Math.round(economy), influence: Math.round(influence) };
    const score = scoreParts.military + scoreParts.economy + scoreParts.influence;
    out.set(civId, { score, scoreParts, renown, power: Math.round(r.power), territories: r.territories, cities: r.cities, techs, pop: Math.round(r.pop), historicWins: r.wins, builtWonders: r.wonders, wonderLegacy: r.wonderLegacy });
  }
  return out;
}

/** Rank every non-tribal civilization by the canonical Legacy score. */
export function rankLegacyScores(state) {
  const rows = Object.entries(state.civilizations || {})
    .filter(([, civ]) => civ.alive && !civ.isTribe)
    .map(([civId, civ]) => {
      const result = legacyScoreForCiv(state, civId);
      return { civId, name: civ.displayName || civ.name || civId, alive: !!civ.alive, ...result };
    })
    .sort((a, b) => b.score - a.score || String(a.civId).localeCompare(String(b.civId)));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}
