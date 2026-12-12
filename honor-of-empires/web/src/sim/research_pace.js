import { ERA_BY_ID, BALANCE } from '../data/rules.js';
import { ERA_BASE_COST } from '../data/tech_tree.js';
import { paceMult } from './util.js';
export function medianResearchEra(state) {
  const eras = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => ERA_BY_ID[c.eraId]?.index ?? 0).sort((a,b) => a-b);
  return eras.length ? eras[Math.floor(eras.length / 2)] : 0;
}
/** Preserve soft catch-up, but never punish a nation for earning a technological lead. */
export function researchPaceMultiplier(state, civId, median = medianResearchEra(state)) {
  const civ = state.civilizations?.[civId];
  if (!civ) return 1;
  const gap = Math.max(0, median - (ERA_BY_ID[civ.eraId]?.index ?? 0));
  return 1 + Math.min(civ.isTribe ? 0.4 : 0.6, gap * 0.2);
}

/** Phase 6: era-scaled RP production; diminishing returns reward science,
 * infrastructure and government investment without letting empire size alone dominate. */
export function researchPointsPerTurn(state, civId, realm, median = medianResearchEra(state)) {
  const era = state.civilizations?.[civId]?.eraId;
  const idx = ERA_BY_ID[era]?.index ?? 0;
  const scale = 1 + idx * 0.25 + (idx >= 5 ? (idx - 4) * 0.35 : 0);
  const base = Math.max(0.01,(BALANCE.researchBasePerYear + BALANCE.researchSqrtPop * Math.sqrt(Math.max(0, realm.pop || 0))) * scale);
  const ratio = Math.max(0, Number(realm.research || 0)) / base;
  // B975-10: logarithmic marginal returns, so additional institutions remain valuable
  // instead of approaching a practically flat 2.3x ceiling. Calibrate in paired campaigns.
  const quality = ratio <= 1 ? Math.max(0.35,ratio) : 1 + 0.85 * Math.log(ratio);
  const population = 1 + Math.min(0.12,Math.log1p(Math.max(0,realm.pop || 0)) * 0.012);
  // Paired campaign measurements showed Bronze, Industrial and Modern advancing in ~80 turns.
  // Combine greater breakthrough breadth with modest RP normalization, preserving education returns
  // and the same world pace multiplier for player and AI.
  const calibration = {bronze:0.82,industrial:0.82,modern:0.82,renaissance:0.95}[era] ?? 1;
  return Math.max(0.1,(ERA_BASE_COST[era] || ERA_BASE_COST.ancient) / 5 * calibration * quality * population * researchPaceMultiplier(state,civId,median) * paceMult(state));
}
