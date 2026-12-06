import { ERA_BY_ID, BALANCE } from '../data/rules.js';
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

/** A maintained research network targets four turns per discovery. Later ages
 * demand progressively stronger institutions per city. Population alone is not enough.
 * All yield modifiers and diffusion remain meaningful. No turn-number unlock gates. */
export function researchEfficiency(state,civId,rawAnnualYield) {
  const era=ERA_BY_ID[state.civilizations[civId]?.eraId]?.index??0;
  let cities=0,pop=0;
  for(const t of Object.values(state.territories||{}))if(t.owner===civId){
    pop+=t.pop||0;if(state.cities?.[t.id]&&!state.cities[t.id].ruins)cities++;
  }
  const institution=[0,.18,.25,.5,.75,1.1,2,3.5][era]??3.5;
  const scale=1+era*.25+(era>=5?(era-4)*.35:0);
  const baseline=(BALANCE.researchBasePerYear+BALANCE.researchSqrtPop*Math.sqrt(pop)+Math.max(1,cities)*institution)*scale;
  return Math.max(.12,Math.min(1.5,rawAnnualYield/Math.max(.1,baseline)));
}
export const researchPointsPerTurn=(cost,efficiency)=>Math.max(.1,cost*efficiency/4);
