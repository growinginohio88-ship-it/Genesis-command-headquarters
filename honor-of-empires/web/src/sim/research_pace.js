import { ERA_BY_ID, BALANCE, TECH_BY_ID, TECHS } from '../data/rules.js';
import { ERA_BASE_COST } from '../data/tech_tree.js';
import { paceMult, isShortGame, SHORT_ERA_TURNS } from './util.js';
import { ERA_REQUIRED_NODES, FUTURE_ENDGAME_NODES } from '../data/tech_tiers.js';
import { knownInEra } from './research.js';
import { ERA_RP_CALIBRATION, ERA_TYPICAL_QUALITY } from '../data/tech_tiers.js';
/** Neglect floor (Tech pacing plan): a nation that invests nothing still researches at half its era's typical speed,
 *  so a node never takes more than ~5 turns (typical ~2.5). */
export const NEGLECT_FLOOR_SHARE = 0.5;
export const neglectQualityFloor = (eraId) => (ERA_TYPICAL_QUALITY[eraId] ?? 1) * NEGLECT_FLOOR_SHARE;
export const REPEATABLE_BONUS_SHARE = 0.5;
// Reference breadth uses the same nodes as the actual breakthrough rule. Cost
// is based on legal base/Tier II research, not the current turn or forced unlocks.
const SHORT_RP = Object.fromEntries(Object.keys(ERA_TYPICAL_QUALITY).map(era => {
  const available = TECHS.filter(t=>t.era===era && !t.locked && !t.repeatable && !t.breakthrough && !t.endgame && !t.needsBuilding);
  const average = available.reduce((n,t)=>n+t.cost,0)/Math.max(1,available.length);
  const goal = TECHS.find(t=>t.era===era && (t.breakthrough || t.endgame));
  return [era,(average*(ERA_REQUIRED_NODES[era] ?? FUTURE_ENDGAME_NODES)+(goal?.cost||0))/SHORT_ERA_TURNS];
}));
// Calibration leaves education, shortages, contacts, choices and optional research meaningful.
export const SHORT_RESEARCH_TUNING = Object.freeze({ancient:0.94,bronze:0.86,iron:0.86,medieval:0.86,renaissance:0.73,industrial:0.86,modern:0.66,future:0.62});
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
  let quality = Math.max(neglectQualityFloor(era), ratio <= 1 ? ratio : 1 + 0.85 * Math.log(ratio));
  // Endless Future Tech: research investment counts at half strength, so stacked bonuses cannot trivialise it.
  if (quality > 1 && TECH_BY_ID[state.research?.[civId]?.current]?.repeatable) quality = 1 + (quality - 1) * REPEATABLE_BONUS_SHARE;
  const population = 1 + Math.min(0.12,Math.log1p(Math.max(0,realm.pop || 0)) * 0.012);
  // Paired campaign measurements showed Bronze, Industrial and Modern advancing in ~80 turns.
  // Combine greater breakthrough breadth with modest RP normalization, preserving education returns
  // and the same world pace multiplier for player and AI.
  if (isShortGame(state) && !TECH_BY_ID[state.research?.[civId]?.current]?.repeatable) {
    const investment = Math.sqrt(quality / (ERA_TYPICAL_QUALITY[era] ?? 1));
    const breadth = (ERA_REQUIRED_NODES[era] ?? FUTURE_ENDGAME_NODES) + 1;
    const entry = state.civilizations?.[civId]?.shortResearchEntry;
    const inherited = entry?.era === era ? entry.known : knownInEra(state,civId,era);
    const reference = era==='ancient'?1:era==='future'?17:7;
    // Calibrate the initial workload, not progress made during the era. Persisted entry
    // knowledge keeps mid-era save/load and research investments from changing the clock.
    const opening = Math.max(.10, Math.min(1.25,Math.max(8,breadth-inherited)/Math.max(1,breadth-reference)));
    const modernOpening=era==='modern' && state.settings?.startEra==='modern' ? (Number(state.settings?.startYear)===1930 ? 1.13 : inherited>=45 ? .8 : 1) : 1;
    const developedOpening=state.settings?.placement==='Realistic' && state.settings?.startEra===era && inherited>=35 ? ({iron:.84,renaissance:.88,industrial:.72}[era]??1) : 1;
    // An established realm arrives with more infrastructure and knowledge than a fresh sandbox opening.
    // Calibrate this workload separately; investment can still earn an early breakthrough.
    const established = entry?.earnedEntry ? ({iron:.92,medieval:.92,industrial:.92}[era] ?? 1) : 1;
    return Math.max(.1, established * developedOpening * modernOpening * (SHORT_RP[era] || SHORT_RP.ancient) * (SHORT_RESEARCH_TUNING[era] ?? 1) * opening * investment * population * researchPaceMultiplier(state,civId,median));
  }
  const calibration = ERA_RP_CALIBRATION[era] ?? 1;
  return Math.max(0.1,(ERA_BASE_COST[era] || ERA_BASE_COST.ancient) / 5 * calibration * quality * population * researchPaceMultiplier(state,civId,median) * paceMult(state) * (state.openingEra?.era === era ? state.openingEra.pace : 1));
}
