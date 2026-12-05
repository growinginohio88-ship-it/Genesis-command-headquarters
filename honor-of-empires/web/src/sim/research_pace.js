import { ERA_BY_ID } from '../data/rules.js';
export function medianResearchEra(state) {
  const eras = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => ERA_BY_ID[c.eraId]?.index ?? 0).sort((a,b) => a-b);
  return eras.length ? eras[Math.floor(eras.length / 2)] : 0;
}
/** Preserve soft catch-up, but never punish a nation for earning a technological lead. */
export function researchPaceMultiplier(state, civId, median = medianResearchEra(state)) {
  const civ = state.civilizations?.[civId];
  if (!civ || civ.isTribe) return 1;
  const gap = Math.max(0, median - (ERA_BY_ID[civ.eraId]?.index ?? 0));
  return 1 + Math.min(0.6, gap * 0.2);
}
