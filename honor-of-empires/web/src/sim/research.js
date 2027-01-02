/** Research helpers (Core Build 0.15): paths through the tree, the queue, and per-tech progress. */
import { priceLevel } from './prices.js';
import { TECH_BY_ID, ERA_BY_ID, BUILDING_BY_ID, buildingSupersedes } from '../data/rules.js';
import { depositsOf, STRATEGIC_BY_ID, EXTRACTION_COST } from '../data/resources.js';
import { terr } from './world.js';
import { ERA_REQUIRED_NODES, FUTURE_ENDGAME_NODES, MASTERY_BUILD_DISCOUNT } from '../data/tech_tiers.js';

/** Buildings standing in a nation's non-ruined cities. Cache immutable snapshots only. */
let ownedCache = { cities: null, turn: null, map: new Map() };
export function ownedBuildings(state, civId) {
  const cacheable = Object.isFrozen(state) && Object.isFrozen(state.cities) && Object.isFrozen(state.territories);
  if (cacheable && (ownedCache.cities !== state.cities || ownedCache.turn !== state.turn)) ownedCache = { cities: state.cities, turn: state.turn, map: new Map() };
  let set = cacheable ? ownedCache.map.get(civId) : null;
  if (!set) {
    set = new Set();
    for (const c of Object.values(state?.cities || {})) if (!c.ruins && state.territories?.[c.territoryId]?.owner === civId) for (const b of c.buildings || []) set.add(b);
    if (cacheable) ownedCache.map.set(civId, set);
  }
  return set;
}
/** Tier III requirement webs: the building this node needs standing in the realm, or null when met / none. */
export function hasResearchInfrastructure(state, civId, buildingId) {
  return !!buildingId && [...ownedBuildings(state, civId)].some(id => id === buildingId || buildingSupersedes(id, buildingId));
}
export function infrastructureShortfall(state, civId, techId) {
  const b = TECH_BY_ID[techId]?.needsBuilding;
  return b && !hasResearchInfrastructure(state, civId, b) ? b : null;
}
const _mastered = new WeakMap();
function masteredBuildings(known) {
  let e = _mastered.get(known);
  if (e?.n !== known.length) { e = { n: known.length, set: new Set(known.map(id => TECH_BY_ID[id]?.masteryBuilding).filter(Boolean)) }; _mastered.set(known, e); }
  return e.set;
}
/** Mastery perk: knowing a Tier III node makes its building cheaper to build. */
export function buildingCostFor(state, civId, buildingId, territoryId = null) {
  const cost = { ...(BUILDING_BY_ID[buildingId]?.cost || {}) };
  const known = state?.research?.[civId]?.known;
  // works cost more where the ground holds a deeper or rarer resource (EXTRACTION_COST)
  if (territoryId && known) for (const id of depositsOf(terr(territoryId))) {
    const r = STRATEGIC_BY_ID[id]; if (r.extract !== buildingId || !known.includes(r.reveal)) continue;
    for (const [k, v] of Object.entries(EXTRACTION_COST[id]?.open || {})) cost[k] = (cost[k] || 0) + v;
  }
  if (cost.gold) cost.gold = Math.round(cost.gold * priceLevel(state, civId));
  if (!known?.length) return cost;
  const mastered = masteredBuildings(known).has(buildingId);
  if (mastered) for (const k of Object.keys(cost)) cost[k] = cost[k] > 0 ? Math.min(cost[k], Math.max(1, Math.round(cost[k] * (1 - MASTERY_BUILD_DISCOUNT)))) : cost[k];
  return cost;
}

/** Era pacing (CEO directive 5 Dec 2026): an era's breakthrough also needs this share of the era's other
 *  technologies. Racing straight for the next era stays a little quicker, but it still means learning most of the age. */
export const BREAKTHROUGH_SHARE = 0.6;
const ERA_TECH_COUNT = {};
for (const t of Object.values(TECH_BY_ID)) if (!t.repeatable) ERA_TECH_COUNT[t.era] = (ERA_TECH_COUNT[t.era] || 0) + 1;
/** Number of (non-repeatable) technologies in an era. */
export const eraTechCount = (eraId) => ERA_TECH_COUNT[eraId] || 0;
/** How many of an era's technologies a nation knows. */
const eraCounts = new WeakMap();
export function knownInEra(state, civId, eraId) {
  const known = state?.research?.[civId]?.known;
  if (!known) return 0;
  const kept = eraCounts.get(known); let counts = kept?.n === known.length ? kept.counts : null;
  if (!counts) {
    counts = {};
    for (const id of new Set(known)) {
      const tech = TECH_BY_ID[id];
      if (tech && !tech.repeatable) counts[tech.era] = (counts[tech.era] || 0) + 1;
    }
    eraCounts.set(known, { n: known.length, counts }); // technologies are only ever added
  }
  return counts[eraId] || 0;
}
/** Technologies of its era a breakthrough needs known first (excluding the breakthrough itself). */
// Standard campaign calibration: require broader development in the eras
// that were ending well before the CEO's 150–200 turn target. The calendar
// continues to follow actual research; no arbitrary turn-count unlock.
export const BREAKTHROUGH_SHARE_BY_ERA = Object.freeze({ancient:0.75,bronze:0.85,renaissance:0.8,industrial:0.9,modern:0.9});
// Tech pacing plan (Dec 2026): each era names how many of its research nodes (tiers included) the breakthrough needs.
export const breakthroughNeed = (eraId, state = null) => state?.openingEra?.era === eraId ? state.openingEra.need : Math.min(Math.max(0, eraTechCount(eraId) - 1), ERA_REQUIRED_NODES[eraId] ?? Math.ceil((BREAKTHROUGH_SHARE_BY_ERA[eraId] ?? BREAKTHROUGH_SHARE) * Math.max(0, eraTechCount(eraId) - 1)));
/** A Normal campaign that opens part-way through an age (1871, or today) still has most of an age ahead of it: the road to
 *  the next one asks for what the leading nations already know and three quarters of a whole age more (CEO, 2 January 2027).
 *  Where an age has too few technologies left for that, each one takes proportionally longer. */
export const OPENING_ERA_SHARE = 0.75;
export function openingEraOf(state) {
  const era = state.settings?.startEra, base = breakthroughNeed(era); if (!ERA_REQUIRED_NODES[era]) return null;
  const leader = Math.max(0, ...Object.values(state.civilizations).filter(c => !c.isTribe).map(c => knownInEra(state, c.id, era)));
  if (leader < base * (1 - OPENING_ERA_SHARE)) return null;
  const room = Object.values(TECH_BY_ID).filter(t => t.era === era && !t.repeatable && !t.locked && !t.breakthrough && !t.endgame).length - 6;
  const wanted = Math.round(base * OPENING_ERA_SHARE), need = Math.max(base, Math.min(room, leader + wanted));
  return { era, need, pace: Math.round(Math.min(1, Math.max(0.25, (need - leader + 2) / (wanted + 2))) * 100) / 100 };
}
/** 0 when the tech may be researched as far as the era-share rule goes; otherwise how many more techs of its era are needed. */
export function breakthroughShortfall(state, civId, techId) {
  const t = TECH_BY_ID[techId];
  // a Tier III node whose building is missing is blocked like an unmet breadth requirement (orders and UI say why)
  if (t?.needsBuilding && infrastructureShortfall(state, civId, techId)) return 1;
  if (t?.endgame) return Math.max(0, FUTURE_ENDGAME_NODES - knownInEra(state, civId, t.era));
  if (!t?.breakthrough) return 0;
  return Math.max(0, breakthroughNeed(t.era, state) - knownInEra(state, civId, t.era));
}

/** The Lite game ends with its last free age (ui/age_gate.js sets state.ageLimit; without a store there is none): the
 *  player's own road to the next one is closed until Premium opens it. Rivals are never held back. */
export function ageHeld(state, civId, techId) {
  const limit = ERA_BY_ID[state?.ageLimit], next = ERA_BY_ID[TECH_BY_ID[techId]?.advancesTo];
  return !!limit && !!next && civId === state.playerCivilizationId && next.index > limit.index;
}
/** A technology is researchable only once its civilization has entered the technology's era. */
export function techEraAvailable(state, civId, techId) {
  if (ageHeld(state, civId, techId)) return false;
  const tech = TECH_BY_ID[techId];
  const civEra = ERA_BY_ID[state?.civilizations?.[civId]?.eraId];
  const techEra = ERA_BY_ID[tech?.era];
  return !!tech && !!civEra && !!techEra && techEra.index <= civEra.index;
}

/** Every unknown tech needed to reach `techId`, in an order that can be researched (prerequisites first). */
export function researchPath(state, civId, techId) {
  const projected = new Set(state.research[civId]?.known ?? []), out = [], visiting = new Set();
  const add = id => { projected.add(id); out.push(id); };
  const count = era => [...projected].filter(id => TECH_BY_ID[id]?.era === era && !TECH_BY_ID[id]?.repeatable).length;
  const fill = (era, needed) => {
    while (count(era) < needed) {
      const next = Object.values(TECH_BY_ID).filter(t => t.era === era && !t.locked && !t.repeatable && !t.breakthrough && !t.endgame && !projected.has(t.id) && !visiting.has(t.id) && !infrastructureShortfall(state,civId,t.id) && t.requires.every(id => projected.has(id)))
        .sort((a,b) => a.cost-b.cost || a.id.localeCompare(b.id))[0];
      if (!next) break;
      add(next.id);
    }
  };
  const visit = id => {
    if (projected.has(id) || visiting.has(id)) return;
    const t = TECH_BY_ID[id]; if (!t) return;
    visiting.add(id);
    for (const r of t.requires) visit(r);
    if (techEraAvailable(state,civId,id)) {
      if (t.breakthrough) fill(t.era, breakthroughNeed(t.era, state));
      if (t.endgame) fill(t.era, FUTURE_ENDGAME_NODES);
    }
    visiting.delete(id);
    add(id);
  };
  visit(techId);
  return out;
}
/** Validate a research plan against the same unlock rules as individual research. */
export function validateResearchPlan(state, civId, techId, plan = researchPath(state, civId, techId)) {
  const known = new Set(state.research?.[civId]?.known || []);
  if (!plan.length || plan[plan.length - 1] !== techId) return false;
  for (const id of plan) {
    const t = TECH_BY_ID[id];
    if (!t || t.locked || !techEraAvailable(state, civId, id) || (known.has(id) && !t.repeatable)) return false;
    if (!t.requires.every(x => known.has(x))) return false;
    if (t.breakthrough && [...known].filter(x => TECH_BY_ID[x]?.era === t.era && !TECH_BY_ID[x]?.repeatable && x !== id).length < breakthroughNeed(t.era, state)) return false;
    if (t.needsBuilding && infrastructureShortfall(state, civId, id)) return false;
    if (t.endgame && [...known].filter(x => TECH_BY_ID[x]?.era === t.era && !TECH_BY_ID[x]?.repeatable).length < FUTURE_ENDGAME_NODES) return false;
    if (!t.repeatable) known.add(id);
  }
  return true;
}
/** Switch what a nation is researching; progress on the old tech is kept for later (as in Civilization). */
export function setResearch(R, techId) {
  if (R.current === techId) return;
  R.partial ??= {};
  if (R.current && R.progress > 0) { R.partial[R.current] = R.progress; R.progress = 0; }
  // with nothing under way, leftover research (overflow from the last tech) carries into the next
  R.progress = (R.progress || 0) + ((techId && R.partial[techId]) || 0);
  if (techId) delete R.partial[techId];
  R.current = techId;
}
/** After a tech is learned, start the next one in the queue (skipping anything already known). */
export function nextFromQueue(R, state = null, civId = null) {
  while (R.queue?.length) {
    const id = R.queue[0];
    if (R.known.includes(id)) { R.queue.shift(); continue; }
    const t = TECH_BY_ID[id];
    if (!t || t.locked) { R.queue = []; return null; }
    // Legacy saves may contain a future-era queue item. Drop it; the player can queue it
    // again after the civilization reaches that era. Future tech is preview-only meanwhile.
    if (state && civId && !techEraAvailable(state, civId, id)) { R.queue.shift(); continue; }
    if (!t.requires.every(x => R.known.includes(x))) { R.queue = []; return null; }
    // a breakthrough waits until enough of its era is known: research the rest of the queue first
    if (state && civId && breakthroughShortfall(state, civId, id) > 0) {
      const rest = R.queue.slice(1).find(q => !R.known.includes(q) && TECH_BY_ID[q] && !TECH_BY_ID[q].locked && TECH_BY_ID[q].requires.every(x => R.known.includes(x)) && techEraAvailable(state, civId, q) && !breakthroughShortfall(state, civId, q));
      if (!rest) return null;
      R.queue = [rest, ...R.queue.filter(q => q !== rest)];
      continue;
    }
    R.queue.shift();
    setResearch(R, id);
    return id;
  }
  return null;
}

/** RC-06: common state for the card, its legend and its details. Eligibility is the
 * actual research plan validator, not a visual approximation of requirements. */
export function researchCardStatus(state,civId,id,queue=[]){
 const t=TECH_BY_ID[id],known=state.research?.[civId]?.known||[];
 if(!t)return 'locked';
 if(known.includes(id)&&!t.repeatable)return 'known';
 if(t.locked||!techEraAvailable(state,civId,id))return 'locked';
 if(queue[0]===id)return 'current';
 if(queue.includes(id))return 'queued';
 return validateResearchPlan(state,civId,id,[id])?'open':'needed';
}
