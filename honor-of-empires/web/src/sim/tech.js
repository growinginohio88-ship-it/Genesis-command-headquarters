/** One way for a nation to gain a technology — research, theft or any future grant — so every path applies
 *  the same consequences: the era breakthrough, Future-era hooks, and a clean research queue. */
import { TECH_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { onTechLearned } from './future.js';
import { nextFromQueue, techEraAvailable, breakthroughShortfall, knownInEra } from './research.js';
import { isShortGame } from './util.js';
import { invalidateMods, beginDemographicTransition } from './effects.js';

const eraIndex = (id) => ERA_BY_ID[id]?.index ?? 0;

/** Can this nation learn this technology now (it exists, is not locked, is unknown, and its prerequisites are known)? */
export function canLearn(state, civId, techId) {
  const t = TECH_BY_ID[techId]; const R = state.research?.[civId]; const civ = state.civilizations?.[civId];
  if (!t || !R || !civ?.alive || t.locked || !Array.isArray(R.known)) return false;
  if (!techEraAvailable(state, civId, techId)) return false;
  if (!t.repeatable && R.known.includes(techId)) return false;
  if (breakthroughShortfall(state, civId, techId) > 0) return false;
  return t.requires.every(x => R.known.includes(x));
}

/** Grant a technology. Returns the era the nation entered, if the tech was a breakthrough, else null. */
export function learnTech(state, civId, techId, newsFn = null) {
  const tech = TECH_BY_ID[techId]; const R = state.research?.[civId]; const civ = state.civilizations?.[civId];
  if (!tech || !R || !civ || !canLearn(state, civId, techId)) return null;
  if (tech.repeatable) R.futureLevel = (R.futureLevel || 0) + 1;
  else {
    if (R.known.includes(techId)) return null;
    R.known.push(techId);
  }
  // a tech gained some other way stops being researched or queued; its progress carries into the next
  if (R.partial) delete R.partial[techId];
  let queueNext = false;
  if (!tech.repeatable) {
    if (Array.isArray(R.queue)) R.queue = R.queue.filter(id => id !== techId);
    if (R.current === techId) { R.current = null; queueNext = true; }
  }
  invalidateMods(civId);
  onTechLearned(state, civId, tech);
  let advancedTo = null;
  if (tech.breakthrough && tech.advancesTo && ERA_BY_ID[tech.advancesTo] && !ERA_BY_ID[tech.advancesTo].locked && eraIndex(tech.advancesTo) > eraIndex(civ.eraId)) {
    beginDemographicTransition(state, civId, tech.advancesTo);
    civ.eraId = tech.advancesTo;
    if(isShortGame(state)) civ.shortResearchEntry = {era:civ.eraId,known:knownInEra(state,civId,civ.eraId),earnedEntry:true};
    advancedTo = tech.advancesTo;
    newsFn?.({ kind: 'era', text: `${civ.displayName} enters the ${ERA_BY_ID[tech.advancesTo].name}.`, civIds: [civId], importance: civ.isPlayer ? 3 : (civ.isTribe ? 0 : 1) });
  }
  if (queueNext && !nextFromQueue(R, state, civId)) R.progress = Math.min(R.progress || 0, 50);
  return advancedTo;
}
