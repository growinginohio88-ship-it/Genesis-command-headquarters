import { stormOutlook } from './systems.js';
import { movementOrder, detachFrontOrder, releaseFrontMember, isMovementOrder, assignsFront, committedContact } from './army_orders.js';
import { recruitmentPopulationReason } from './recruitment.js';
import { formationJoinReason, joinFormations } from './formation_merge.js';
import { headcount } from '../data/numbers.js';
import { governmentChanged, registerSeat } from './succession.js';
import { armsIn, sameArm, isDroneGroup, ARM_RULE } from './air_command.js';
import { MODERNIZATION_BY_ID } from '../data/modernization.js';
import { modernizationLockReason, applyModernization } from './modernization.js';
import { productionFacility, militaryProductionWork, canRefitPlatform } from './military_industry.js';
import { cancelTerritoryAutomationRequests, cancelArmyAutomationRequests, cancelSeatAutomationRequests } from './automation_approval.js';
/**
 * Orders: one schema for the player and the AI (architecture baseline §5).
 * Every order: { orderId, expectedTurn, civId, type, ...payload }.
 * validateOrder() is pure (reads state + pending orders, accounts for resources already
 * committed by pending orders). applyOrder() runs at End Turn after revalidation.
 *
 * Order of resolution (CEO-SEQ-001, decided by the CEO on 2026-12-05): orders in the same step of a
 * turn resolve in a fixed, predictable order instead of by chance. Defender first, then the higher
 * initiative; see compareOrders and sequenceOrders.
 */
import { TECH_BY_ID, BUILDING_BY_ID, UNIT_BY_ID, GOVERNMENT_BY_ID, LAW_BY_ID, settleCost, CITY_LEVELS, INFLUENCE_COSTS as IC, DECISION_BY_ID, BALANCE, ROAD, ASSIMILATION, FEUDAL, ERA_BY_ID, COLONY, RAIL, FRONT, SIEGE, IDEOLOGY, ORG } from '../data/rules.js';
import { FAITH_BY_ID, FAITH_RULES, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { terr, createCity, cultureOfCiv } from './world.js';
import { checkDecisionSpecial, applyDecisionSpecial, eraScale } from './statecraft.js';
import { withStillWorld } from './still.js';
import { unitManpower, manpowerFactorForCiv, realmYield, nationStability, folkScale } from './effects.js';
import { tacticEligibility } from './tactics.js';
import { tooEarlyFor } from '../data/interwar.js';
import { faithAvailable, knows, availableBuildings, obsoleteRecruitmentTarget, holyOrderLockReason, industrialProductionReady, unitCost, nextCityLevel, unitCount, combatUnitCount, supportUnitCount, isFleet, isAirGroup, canRebaseAirGroup, hasHarbor, tradeCapacity, tradeAgreements } from './effects.js';
import { isZone, ZONES, zonesOf as zonesOfT, canalLinks, canEmbark, canSailDeep, voyageRange, voyageTargets, voyagePath, transportFleetForVoyage, findFleetRoute, fleetNeighbors, navalZoneBlocker, activeNavalFleet, fleetLiftPersonnel, armyLiftPersonnel, isEscortFleet } from './sea.js';
import { pairKey, civPace, releaseGeneral, shortDuration } from './util.js';
import { ageHeld, researchPath, validateResearchPlan, setResearch, techEraAvailable, breakthroughShortfall, knownInEra, breakthroughNeed, infrastructureShortfall, buildingCostFor } from './research.js';
import { canTransform, applyTransformation } from './transform.js';
import { TRANSFORMATION_BY_ID } from '../data/transformations.js';
import { STRATEGIC_IDS, STRATEGIC_BY_ID } from '../data/resources.js';
import { futureCost, validateFuture, applyFuture } from './future.js';
import { FUTURE_ORDERS, TOWN_ORDERS, SPENDING_ORDERS, SIEGE_ORDERS } from '../data/order_phases.js';
import { canSiegeWork, canSiegeAnswer, siegeWorkCost, siegeAnswerCost, applySiegeWork } from './siege_works.js';
import { seriesOffer, canBuildSeries } from './bombardment.js';
import { store } from './real_powers.js';
import { canSetProgramme, setProgramme, overtimePrice, canRushWork, rushWork, wonderOvertimePrice, canRushWonder, rushWonder, companyOffer, canHireCompany, hireCompany, canBuyLand, landPrice } from './spending.js';
import { townOrderCost, validateTownOrder, applyTownOrder } from './towns.js';
import { WONDER_BY_ID, validateWonderOrder, startWonder } from './wonders.js';
import { priced, priceLevel } from './prices.js';
import { validateDrop } from './dropships.js';
import { heritageCost, hasWonder, heritageOf } from './cultural_victory.js';
import { validateEventChoice, applyEventChoice, registerOrderApi } from './events.js';
import { EQUIP_TIERS, cityEquipTier, cityStartRank, transferArmyUnitProgression, addToArmy, addToGarrison, takeFromGarrison, setGarrison } from './military_xp.js';
import { isSeatUnlocked, assignCouncilSeat, promoteVeteranFromArmy, maxGreatPeopleCap } from './council.js';
import { recruitCost, bestCandidate, canGainGreatPerson, clergyPosts, appointGovernors } from './great_people.js';
import { officeCommands, officeRunsCities, formationLed } from './duties.js';
import { seatDef, remapCouncilOnGovernmentChange, councilSeatTitle } from './government_councils.js';
import { canEnactLaw, applyLawToggle, lawsReplacedBy, lawCapacity, lapseInvalidLaws } from './laws.js';
import { armyAvgRank } from './military_xp.js';
import { FRONT_STANCES, frontName } from './front_ops.js';
import { maxArmyUnits, maxSupportUnits, maxJuniorCommanders, assignJuniorCommander, releaseFrontCommander } from './command_structure.js';
import { COVERT_OP_BY_ID, covertOpCost, covertOpReady } from './espionage.js';
import { evaluatePeaceDeal } from './peace.js';
import { addStabilityModifier, adminCapacity } from './administration.js';
import { canSetTax, setTax, canSetExemption, setExemption, canTakeLoan, takeLoan, repayCost, canRepay, applyRepayment, refreshFinancialPressure } from './taxation.js';
import { checkProject, applyProjectSpecial } from './projects.js';
import { canSetPassage, setPassage } from './canals.js';
import { CANAL_RULES } from '../data/canals.js';
import { shiftFaith, setFaithWhole } from './faith_shares.js';
import { missionTargetOk } from './religion.js';
import { opinionOf } from './opinion.js';
import { canForgeClaim, canRenounce, forgeCost } from './claims.js';
import { checkWarGoal, pickWarGoal } from './war_goals.js';
/** Gross gold income per turn (before upkeep), for loan limits. */
export function grossGoldPerTurn(state, civId) { return Math.max(0, realmYield(state, civId).gold * civPace(state, civId)); }

const PHASE = {
  diplomacy: 0, covert_op: 0, peace_deal: 0, accept_offer: 0, decline_offer: 0,
  research: 1, set_faith: 1, set_ideology: 1, found_org: 1, join_org: 1, leave_org: 1, set_tax: 1, set_tax_exemption: 1, take_loan: 1, repay_loan: 1, set_government: 1, toggle_law: 1, assign_gp: 1, assign_council: 1, promote_officer: 1, set_automation: 1, set_army_auto: 1, rename: 1, customize_banner: 1, resolve_event: 0, build_wonder: 2, transform: 1, decision: 1, seek_great_person: 1, set_gp_automation: 1, set_governor_choice: 1, integrate: 2,
  settle: 2, colonize: 2, charter_colony: 2, build: 2, build_road: 2, build_rail: 2, cancel_queue: 2, upgrade_city: 2, recruit: 2, upgrade_units: 2, rearm_army: 2, modernize: 2, rebuild_ruins: 2,
  form_army: 3, reinforce_army: 3, split_army: 3, create_front: 3, set_front: 3, attach_air_group: 3, disband_front: 3, garrison_army: 3, merge_armies: 3, reinforce_engagement: 3, disband: 3, set_tactic: 3, set_bomb_target: 3, army_move: 4, army_stop: 4, assault: 4, siege_plan: 4,
};
Object.assign(PHASE, FUTURE_ORDERS, TOWN_ORDERS, SPENDING_ORDERS, SIEGE_ORDERS);
export const ORDER_TYPES = Object.keys(PHASE);

/**
 * CEO-SEQ-001: how orders given in the same turn are ordered. Steps first (PHASE: diplomacy, then
 * state affairs, then building, then armies). Within a step:
 * 1. Defender first: orders that act against another nation (attacks and raids, declarations of war,
 *    denunciations, demands, claims, covert operations, strikes, colony assaults and Return to Earth
 *    landings) resolve after all other orders.
 * 2. Higher initiative first: a nation's initiative is its stability, as shown on screen at the start
 *    of the turn (sequenceOrders; compareOrders has no state and skips this rule).
 * 3. Then each nation's orders in the order it gave them, and fixed ids for anything still tied.
 * Army movement follows the same rule (systems.js marchOrder).
 */
/** Governments with a throne to marry into. */
const RULING_HOUSE = new Set(['chiefdom', 'tribal_despotism', 'tribal_horde', 'monarchy', 'feudal_monarchy', 'absolute_monarchy', 'constitutional_monarchy', 'despotic_empire']);
const HOSTILE_DIPLOMACY = new Set(['declare_war', 'denounce', 'demand_vassal', 'fabricate_claim']);
const HOSTILE_ORDERS = new Set(['covert_op', 'assault', 'set_bomb_target', 'wmd_strike', 'cyber_strike', 'proxy_arms', 'kinetic_strike', 'assault_colony', 'rte_launch']);
export function orderActsAgainstNation(o) {
  if (o.type === 'army_move') return o.stance === 'attack' || o.stance === 'raid';
  if (o.type === 'diplomacy') return HOSTILE_DIPLOMACY.has(o.action);
  return HOSTILE_ORDERS.has(o.type);
}
const hostileRank = (o) => (orderActsAgainstNation(o) ? 1 : 0);
const fixedOrder = (a, b) => (a.civId < b.civId ? -1 : a.civId > b.civId ? 1 : 0)
  || ((a.submittedSequence ?? 0) - (b.submittedSequence ?? 0))
  || (a.orderId < b.orderId ? -1 : a.orderId > b.orderId ? 1 : 0);
export function compareOrders(a, b) {
  return (PHASE[a.type] - PHASE[b.type]) || (hostileRank(a) - hostileRank(b)) || fixedOrder(a, b);
}
/** A nation's initiative when its orders tie with another nation's (CEO-SEQ-001): its stability. */
export function nationInitiative(state, civId) {
  return state.civilizations?.[civId] ? nationStability(state, civId) : 0;
}
/** The full CEO-SEQ-001 order for a turn's orders, with initiative measured once, before any resolves. */
export function sequenceOrders(state, orders, initiativeOf = nationInitiative) {
  const initiative = new Map();
  withStillWorld(state, () => { for (const o of orders) if (!initiative.has(o.civId)) initiative.set(o.civId, Number(initiativeOf(state, o.civId)) || 0); }); // nothing changes while it is measured
  return orders.slice().sort((a, b) => (PHASE[a.type] - PHASE[b.type]) || (hostileRank(a) - hostileRank(b))
    || (initiative.get(b.civId) - initiative.get(a.civId)) || fixedOrder(a, b));
}

/* ---------- costs ---------- */
export function orderCost(state, o) {
  if (o.__done) return {}; // paid and done earlier this turn
  switch (o.type) {
    case 'modernize': return priced(state, o.civId, MODERNIZATION_BY_ID[o.refitId]?.cost || {});
    case 'settle': return settleCost(Object.values(state.territories).filter(t => t.owner === o.civId).length + (o.__settleIndex || 0), adminCapacity(state, o.civId).capacity);
    case 'build': return buildingCostFor(state, o.civId, o.buildingId, o.territoryId); // Tier III mastery can make it cheaper
    case 'build_wonder': return priced(state, o.civId, WONDER_BY_ID[o.wonderId]?.cost || {});
    case 'siege_work': return siegeWorkCost(state, o.civId, o.territoryId, o.workId) || {};
    case 'siege_answer': return siegeAnswerCost(state, o.civId, o.territoryId, o.answerId) || {};
    case 'rush_work': { const g = overtimePrice(state, o.territoryId); return g ? { gold: g } : {}; }
    case 'rush_wonder': { const g = wonderOvertimePrice(state, o.civId, o.wonderId); return g ? { gold: g } : {}; }
    case 'hire_company': { const c = companyOffer(state, o.civId); return c ? { gold: c.price } : {}; }
    case 'build_missiles': return seriesOffer(state, o.civId, o.kind)?.cost || {};
    case 'canal_passage': return { influence: CANAL_RULES.passageCost };
    case 'promote_officer': return { influence: 15 };
    case 'rearm_army': {
      const a = state.armies[o.armyId];
      const tier = a ? cityEquipTier(state, o.civId, a.territoryId) : 0;
      const cnt = a ? Math.max(1, unitCount(a.units)) : 1;
      return priced(state, o.civId, { gold: (EQUIP_TIERS[tier]?.costGold || 25) * cnt });
    }
    case 'upgrade_city': { const n = CITY_LEVELS.find(c => c.level === (state.cities[o.territoryId]?.level ?? 0) + 1); return priced(state, o.civId, n?.cost || {}); }
    case 'recruit': { const c = unitCost(state, o.civId, o.unitId); const n = o.count || 1; const out = {}; for (const [k, v] of Object.entries(c)) out[k] = v * n; out.manpower = unitManpower(o.unitId) * n; return out; }
    case 'upgrade_units': return upgradeCost(state, o);
    case 'rebuild_ruins': return { wood: 40, stone: 20, gold: 30 };
    case 'build_road': return priced(state, o.civId, ROAD.cost);
    case 'colonize': return { ...COLONY.cost };
    case 'build_rail': return priced(state, o.civId, RAIL.cost);
    case 'toggle_law': return { influence: o.on ? IC.enactLaw : IC.repealLaw };
    case 'repay_loan': return repayCost(state.civilizations[o.civId],o.amount,o.kind);
    case 'set_government': return state.turn===0&&state.civilizations[o.civId]?.isPlayer&&!state.civilizations[o.civId]?.foundingGovernmentChosen?{}:{ influence: Math.round(IC.government * (1 + 0.16 * (ERA_BY_ID[state.civilizations[o.civId]?.eraId]?.index ?? 0))) };
    case 'set_faith': return state.civilizations[o.civId]?.faith ? { influence: FAITH_RULES.changeCost } : {};
    case 'set_ideology': return state.civilizations[o.civId]?.ideology ? { influence: IDEOLOGY.changeCost } : {};
    case 'found_org': return { ...ORG.foundCost };
    case 'integrate': return { influence: Math.round(IC.integrate * eraScale(state, o.civId)) }; // review: scales with the era like decisions
    case 'decision': { const d = DECISION_BY_ID[o.decisionId]; const k = d?.scaleByEra ? eraScale(state, o.civId) : 1; return Object.fromEntries(Object.entries(d?.cost || {}).map(([r, v]) => [r, Math.round(v * k)])); }
    case 'seek_great_person': return { influence: greatPersonCost(state, o.civId, o.candidate ?? null) };
    case 'covert_op': return covertOpCost(state, o.civId, o.opId);
    case 'diplomacy': if (o.action === 'buy_land') return { gold: landPrice(state, o.civId, o.territoryId) || 0 };
      return o.action === 'fabricate_claim' ? forgeCost(state, o.civId) : o.action === 'declare_war' ? { influence: ({conquest:20,subjugate:15,humiliate:10})[o.warGoal || pickWarGoal(state,o.civId,o.targetCivId).id] || 5 } : o.action === 'denounce' ? { influence: 5 } : o.action === 'gift_gold' ? { gold: o.amount || 0 } : o.action === 'propose_heritage' ? heritageCost(state, o.civId) : o.action === 'propose_alliance' ? { influence: 5 } : o.action === 'royal_marriage' ? { influence: 20, gold: 50 } : o.action === 'demand_vassal' ? { influence: 10 } : o.action === 'propose_arms_reduction' ? { influence: 10 } : o.action === 'propose_disarmament' ? { influence: 20 } : {};
    case 'transform': return { influence: o.nodeId === 'ai_empire' ? 30 : (TRANSFORMATION_BY_ID[o.nodeId]?.cost.influence || 0) }; // charged inside applyTransformation
    default: return TOWN_ORDERS[o.type] != null ? priced(state, o.civId, townOrderCost(state, o)) : FUTURE_ORDERS[o.type] != null ? (['launch_colony', 'start_megaproject', 'develop_colony'].includes(o.type) ? priced(state, o.civId, futureCost(state, o)) : futureCost(state, o)) : {};
  }
}
/** The best unit this one can be retrained into: walk its upgrade line as far as the nation's technology allows. */
export function upgradeTarget(state, civId, unitId) {
  let cur = UNIT_BY_ID[unitId]?.upgradesTo, best = null; const seen = new Set();
  while (cur && !seen.has(cur)) { seen.add(cur); const d = UNIT_BY_ID[cur]; if (!d) break; if ((!d.requires || knows(state, civId, d.requires)) && industrialProductionReady(state,civId,d) && canRefitPlatform(UNIT_BY_ID[unitId],d)) best = d; cur = d.upgradesTo; }
  return best;
}
function upgradeCost(state, o) {
  const from = UNIT_BY_ID[o.unitId]; const to = from && upgradeTarget(state, o.civId, o.unitId);
  if (!to) return {};
  const units = o.armyId ? state.armies[o.armyId]?.units : state.cities[o.territoryId]?.garrison;
  const n = Math.min(units?.[o.unitId] || 0, o.count || Infinity);
  const out = {};
  for (const [k, v] of Object.entries(to.cost)) out[k] = Math.max(0, Math.round((v - (from.cost[k] || 0) * 0.5) * 1.2)) * n;
  if (out.gold) out.gold = Math.round(out.gold * priceLevel(state, o.civId));
  const extraMen=Math.max(0,unitManpower(to.id)-unitManpower(from.id))*n;
  if(extraMen>0)out.manpower=Math.round(extraMen*1000)/1000;
  return out;
}
const STOCK_KEYS = ['food', 'wood', 'stone', 'gold', 'influence', 'manpower', ...STRATEGIC_IDS];
export function committed(state, civId, pending, excludeId) {
  const c = {}; let settles = 0;
  for (const p of pending || []) if (p.civId === civId && p.orderId !== excludeId) {
    const cost = p.type === 'settle' ? orderCost(state, { ...p, __settleIndex: settles++ }) : orderCost(state, p);
    for (const [k, v] of Object.entries(cost)) c[k] = (c[k] || 0) + v;
  }
  return c;
}
export function affordable(state, civId, cost, pending = [], excludeId) {
  const stock = state.resources[civId]; if (!stock) return 'Unknown civilization';
  const com = committed(state, civId, pending, excludeId);
  for (const k of STOCK_KEYS) {
    const need = (cost[k] || 0) + (com[k] || 0);
    if (need > 0 && (stock[k] ?? 0) + 1e-9 < need) return `Not enough ${k} (${Math.floor(stock[k] ?? 0)} available${com[k] ? `, ${Math.ceil(com[k])} already committed` : ''})${STRATEGIC_BY_ID[k] && !state.research?.[civId]?.known?.includes(STRATEGIC_BY_ID[k].reveal) ? `. Research ${TECH_BY_ID[STRATEGIC_BY_ID[k].reveal]?.name} to find it` : ''}`;
  }
  return true;
}

/* ---------- validation (pure) ---------- */
/** An army locked in battle keeps its shape until the battle ends or it retreats. */
const inActiveBattle = (state, armyId) => Object.values(state.activeEngagements || {}).some(e => e.territoryId===state.armies[armyId]?.territoryId && atWar(state,e.attackerId,e.defenderId) && ((e.attackerArmyIds || []).includes(armyId) || (e.defenderArmyIds || []).includes(armyId)));
const BATTLE_LOCK = 'This army is in battle: fight on or retreat first';
const ownsT = (state, civId, tid) => state.territories[tid]?.owner === civId;
// Training completes in the city first. Attach only if the intended army remains eligible.
export function attachTrainedRecruits(state, civId, territoryId, armyId, unitId, count) {
  const a=state.armies[armyId];
  if(!a || a.territoryId!==territoryId || validateOrder({type:'reinforce_army',civId,armyId,unitId,count,orderId:'training',expectedTurn:state.turn},state)!==true) return false;
  const from=takeFromGarrison(state.cities[territoryId],unitId,count);
  addToArmy(a,unitId,count,from.hp,from.xp);
  return true;
}
export function validateOrder(o, state, pending = []) {
  if (!o || typeof o !== 'object') return 'Order must be an object';
  if (!PHASE.hasOwnProperty(o.type)) return `Unknown order type ${o.type}`;
  const civ = state.civilizations[o.civId];
  if (!civ || !civ.alive) return 'Civilization is not active';
  // All duplicate checks and resource reservations are nation-local. Filter once,
  // rather than rescanning the entire campaign's order list for every predicate.
  const own = (pending || []).filter(p => p.civId === o.civId && p.orderId !== o.orderId);
  const dup = (pred) => own.some(p => p.type === o.type && pred(p));
  dup.any = (pred) => own.some(pred);
  dup.count = (pred) => own.filter(p => p.type === o.type && pred(p)).length;
  dup.orders = own;
  dup.count = (pred) => own.filter(p => p.type === o.type && pred(p)).length;
  const r = validateBody(o, state, civ, dup);
  if (r !== true) return r;
  const priorSettles = o.type === 'settle' ? own.filter(p => p.type === 'settle').length : 0;
  const cost = orderCost(state, { ...o, __settleIndex: priorSettles });
  return affordable(state, o.civId, cost, own, o.orderId);
}

function juniorVacancies(state,civId,armyId){
 const a=state.armies?.[armyId];if(!a||a.owner!==civId)return 0;
 const attached=new Set((a.juniorIds||[]).filter(id=>{const g=state.greatPeople?.[id];return g?.alive&&g.civId===civId&&g.role==='junior_commander'&&g.assignment===armyId;}));
 return Math.max(0,maxJuniorCommanders(state,civId)-attached.size);
}
function appointmentTarget(state,civId,kind,id,pending=[]){
 if(kind==='junior_commander'){
  const waiting=pending.filter(p=>p.civId===civId&&((p.type==='seek_great_person'&&p.appointment?.kind===kind&&p.appointment.id===id)||(p.type==='assign_gp'&&p.role===kind&&p.targetId===id))).length;
  return juniorVacancies(state,civId,id)>waiting?true:'No available junior command in this formation';
 }
 if(kind==='council'){const seat=seatDef(state,civId,id);return seat&&isSeatUnlocked(state,civId,seat)?true:'Council seat is unavailable';}
 if(kind==='general')return state.armies?.[id]?.owner===civId?true:'Unknown army';
 if(kind==='front_commander')return state.fronts?.[id]?.owner===civId?true:'Unknown army group';
 if(kind==='leader')return id===civId?true:'Unknown nation';
 if(kind==='governor')return ownsT(state,civId,id)&&state.cities?.[id]&&!state.cities[id].ruins?true:'No owned city at this location';
 if(kind==='clergy')return ownsT(state,civId,id)&&clergyPosts(state,civId)>Object.values(state.greatPeople||{}).filter(g=>g.alive&&g.civId===civId&&g.role==='clergy').length?true:'No available clergy post';
 return 'Unknown appointment';
}
function validateBody(o, state, civ, dup) {
  switch (o.type) {
    case 'modernize': return dup(p=>p.refitId===o.refitId) ? 'Refit already queued' : modernizationLockReason(state,o.civId,o.refitId);
    case 'research': {
      const t = TECH_BY_ID[o.techId];
      if (!t) return 'Unknown technology';
      if (t.locked) return `${t.name} arrives in a later build`;
      if (ageHeld(state, o.civId, o.techId)) return 'Premium opens the next age';
      if (!techEraAvailable(state, o.civId, o.techId)) return `${t.name} unlocks in the ${ERA_BY_ID[t.era]?.name || t.era} Era`;
      if (knows(state, o.civId, o.techId)) return 'Already known';
      if (t.repeatable && state.research[o.civId].current === t.id) return 'Already researching';
      if (o.path) {
        const p = researchPath(state, o.civId, o.techId); if (!p.length || p.some(id => TECH_BY_ID[id].locked)) return 'No path to this technology';
        // a path may end in a breakthrough; it is researched last, once enough of the era is known (the queue waits for it)
        const bt = p.map(id => TECH_BY_ID[id]).find(x => x.breakthrough);
        if (bt) { const have = knownInEra(state, o.civId, bt.era) + p.filter(id => TECH_BY_ID[id].era === bt.era && id !== bt.id).length; if (have < breakthroughNeed(bt.era, state)) return `${bt.name} needs ${breakthroughNeed(bt.era, state)} technologies of the ${ERA_BY_ID[bt.era]?.name || bt.era} first (${knownInEra(state, o.civId, bt.era)} known)`; }
        return validateResearchPlan(state, o.civId, o.techId, p) ? true : 'Research path has unavailable or unmet prerequisites';
      }
      if (!t.requires.every(x => knows(state, o.civId, x))) return 'Prerequisites not met';
      { const need = infrastructureShortfall(state, o.civId, o.techId); if (need) return `${t.name} needs a ${BUILDING_BY_ID[need]?.name || need} standing in your realm`; }
      { const short = breakthroughShortfall(state, o.civId, o.techId); if (short > 0) return `${t.name} needs ${short} more technolog${short === 1 ? 'y' : 'ies'} of the ${ERA_BY_ID[t.era]?.name || t.era} first`; }
      return true;
    }
    case 'set_tax': return dup(p => (p.kind || 'land') === (o.kind || 'land')) ? 'Already changing this tax this turn' : canSetTax(state, o.civId, o.kind || 'land', o.rate); // R06b: land tax, tariffs, tithe
    case 'set_tax_exemption': return dup(p => p.exemptionId === o.exemptionId) ? 'Already changing this exemption' : canSetExemption(state, o.civId, o.exemptionId, !!o.on);
    case 'set_programme': return dup(p => p.programmeId === o.programmeId) ? 'Already changing this program this turn' : canSetProgramme(state, o.civId, o.programmeId, o.level);
    case 'rush_work': return dup(p => p.territoryId === o.territoryId) ? 'Already hurried this turn' : canRushWork(state, o.civId, o.territoryId, o.qid);
    case 'rush_wonder': return dup(p => p.wonderId === o.wonderId) ? 'Already hurried this turn' : canRushWonder(state, o.civId, o.wonderId);
    case 'build_missiles': {
      const legal=canBuildSeries(state,o.civId,o.kind);if(legal!==true)return legal;
      const sites=Object.values(state.territories).filter(t=>t.owner===o.civId&&t.fieldWorks?.missile_site);
      if(o.territoryId!=null&&!sites.some(t=>t.id===o.territoryId))return 'Choose an owned missile site';
      if(o.territoryId!=null&&dup(p=>p.kind===o.kind&&p.territoryId===o.territoryId))return 'This site already built this missile series this turn';
      if(dup.count(p=>p.kind===o.kind)>=sites.length)return 'Each launch site takes in one series of a kind a turn';
      return true;
    }
    case 'hire_company': return dup(() => true) ? 'One company a turn' : canHireCompany(state, o.civId);
    case 'take_loan': return dup(() => true) ? 'One loan a turn' : canTakeLoan(state, o.civId, o.amount, grossGoldPerTurn(state, o.civId));
    case 'repay_loan': return dup(p=>(p.kind||'loan')===(o.kind||'loan'))?'Already repaying':canRepay(civ,o.amount,o.kind);
    case 'set_government': { const g = GOVERNMENT_BY_ID[o.govId]; if (!g) return 'Unknown government'; if (g.requires && !knows(state, o.civId, g.requires) && !(civ.unlockedGovs || []).includes(g.id) && !(state.turn===0&&civ.isPlayer&&!civ.foundingGovernmentChosen&&g.eras?.includes(civ.eraId))) return `${g.name} requires ${TECH_BY_ID[g.requires].name}`; if (civ.government === o.govId) return 'Already in place';
      if (dup(() => true)) return 'One government change per turn';
      if (state.turn - (civ.lastGovernmentChangeTurn ?? -999) < 5) return 'Government transition cooling down (5 turns)';
      if (g.eras && !g.eras.includes(civ.eraId)) return `${g.name} belongs to another era`;
      if (g.minTerritories && Object.values(state.territories).filter(t => t.owner === o.civId).length < g.minTerritories) return `${g.name} needs ${g.minTerritories} territories`;
      return true; }
    case 'toggle_law': { // R04: capacity, government, prerequisites, exclusions and exclusive groups
      const l = LAW_BY_ID[o.lawId]; if (!l) return 'Unknown law';
      if (dup(p => p.lawId === o.lawId) || dup(p => l.group && LAW_BY_ID[p.lawId]?.group === l.group && p.on)) return 'Already changing this law this turn';
      if (!o.on) { const last = state.lawsAndDecisions[o.civId]?.changed?.[o.lawId]; if (last != null && state.turn - last < 5) return `Laws can change again on turn ${last + 5}`; return state.lawsAndDecisions[o.civId]?.laws?.includes(o.lawId) ? true : 'Not in force'; }
      const queued = dup.count(p => p.on);
      const ok = canEnactLaw(state, o.civId, o.lawId); if (ok !== true) return ok;
      if (queued && state.lawsAndDecisions[o.civId].laws.length + queued + 1 - lawsReplacedBy(state, o.civId, o.lawId).length > lawCapacity(state, o.civId).total) return 'No room for another law this turn';
      return true;
    }
    case 'transform': return canTransform(state, o.civId, o.nodeId);
    case 'set_faith': {
      const f = FAITH_BY_ID[o.faithId]; if (!f) return 'Unknown faith';
      const foundingFaith=civ.isPlayer&&civ.eraId==='ancient'&&!civ.faith&&f.eraIndex===0&&f.folk;
      if (!foundingFaith && !knows(state, o.civId, 'polytheism') && !(f.requires && knows(state, o.civId, f.requires))) return 'A state faith requires Polytheism or the faith\'s own teaching'; // R07: technology decides
      if (civ.faith === o.faithId) return 'Already your faith';
      if (!foundingFaith) { const ok = faithAvailable(state, o.civId, o.faithId); if (ok !== true) return ok; }
      if (civ.faith && civ.faithChangedTurn != null && state.turn - civ.faithChangedTurn < FAITH_RULES.changeCooldown) return `The faith may change again on turn ${civ.faithChangedTurn + FAITH_RULES.changeCooldown}`;
      return dup(() => true) ? 'Already ordered' : true;
    }
    case 'set_ideology': {
      const d = IDEOLOGY_BY_ID[o.ideologyId]; if (!d) return 'Unknown ideology';
      if (!knows(state, o.civId, 'mass_media')) return 'Ideologies require Mass Media';
      if (d.requires && !knows(state, o.civId, d.requires)) return `Requires ${TECH_BY_ID[d.requires].name}`;
      if (civ.ideology === o.ideologyId) return 'Already your ideology';
      if (civ.ideology && civ.ideologyTurn != null && state.turn - civ.ideologyTurn < IDEOLOGY.changeCooldown) return `The ideology may change again on turn ${civ.ideologyTurn + IDEOLOGY.changeCooldown}`;
      return dup(() => true) ? 'Already ordered' : true;
    }
    case 'set_bomb_target': {
      if (!knows(state, o.civId, 'strategic_bombing')) return 'Bombing requires Strategic Bombing';
      if (o.territoryId == null) return true;
      const t = state.territories[o.territoryId]; if (!t?.owner || !atWar(state, o.civId, t.owner)) return 'Choose an enemy territory';
      return true;
    }
    case 'found_org': {
      if (!knows(state, o.civId, 'international_law')) return 'Organizations require International Law';
      if (!ORG.kinds[o.kind]) return 'Unknown kind';
      const orgs = Object.values(state.organisations || {});
      if (o.kind === 'world' && orgs.some(x => x.kind === 'world')) return 'There is already a World Assembly — join it';
      if (orgs.some(x => x.kind === o.kind && x.members.includes(o.civId))) return `You already belong to a ${ORG.kinds[o.kind].name}`;
      return dup(() => true) ? 'Already ordered' : true;
    }
    case 'join_org': {
      const g = state.organisations?.[o.orgId]; if (!g) return 'Unknown organization';
      if (!knows(state, o.civId, 'international_law')) return 'Organizations require International Law';
      if (g.members.includes(o.civId)) return 'Already a member';
      if (Object.values(state.organisations).some(x => x.kind === g.kind && x.members.includes(o.civId))) return `You already belong to a ${ORG.kinds[g.kind].name}`;
      if (g.members.some(m => atWar(state, o.civId, m))) return 'You are at war with a member';
      if (g.kind !== 'world') { const op = opinionOf(state, g.founder, o.civId); if (op < 20) return `${state.civilizations[g.founder].displayName} must think well of you (their opinion of you 20; now ${Math.round(op)})`; }
      return true;
    }
    case 'leave_org': { const g = state.organisations?.[o.orgId]; return g?.members.includes(o.civId) ? true : 'Not a member'; }
    case 'set_tactic': {
      const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army';
      return tacticEligibility(state, a, o.tactic);
    }
    case 'integrate': { const t = state.territories[o.territoryId]; if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory'; if ((t.integration ?? 100) >= 100) return 'Already fully integrated'; if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered this turn'; return true; }
    case 'seek_great_person': {
      if (dup(p => (p.candidate ?? null) === (o.candidate ?? null) && p.candidate != null)) return 'Already called this turn';
      const pool = state.talent?.[o.civId]?.pool || [];
      if (!pool.length) return 'No candidates in your talent pool yet. Population, schools, temples and learning bring more.';
      if (o.candidate != null && !pool.includes(o.candidate)) return 'That candidate is no longer available';
      if (!canGainGreatPerson(state, o.civId, dup.orders?.filter(p => p.type === 'seek_great_person' && p.civId === o.civId && p.orderId !== o.orderId).length || 0)) return `Every post is filled (${maxGreatPeopleCap(state, o.civId)} people in service). Unlock a council seat, raise an army or found a city first.`;
      if(o.appointment)return appointmentTarget(state,o.civId,o.appointment.kind,o.appointment.id,(dup.orders||[]).filter(p=>p.orderId!==o.orderId));
      return true;
    }
    case 'set_gp_automation': return true;
    case 'set_governor_choice': return !o.enabled || state.greatPeople?.[civ.leaderGpId]?.alive ? true : 'Your nation has no leader yet. Appoint one first.';
    case 'canal_passage': return canSetPassage(state, o.civId, o.canalId, o.policy);
    case 'decision': {
      const d = DECISION_BY_ID[o.decisionId]; if (!d || d.hidden) return 'Unknown decision';
      if (d.requires && !knows(state, o.civId, d.requires)) return `Requires ${TECH_BY_ID[d.requires].name}`;
      if (d.until && ERA_BY_ID[civ.eraId]?.index >= ERA_BY_ID[d.until].index) return 'A custom of older ages';
      const last = state.lawsAndDecisions[o.civId]?.lastUsed?.[d.id];
      if (last != null && state.turn - last < shortDuration(state, d.cooldown)) return `Available again on turn ${last + shortDuration(state, d.cooldown)}`;
      if (d.adoptWays) {
        const A = civ.assimilation;
        if (!civ.people) return 'Only peoples on a Nation Path can adopt new ways';
        if (!A?.people) return 'Hold at least half of your integrated land in another people\'s terrain';
        if ((civ.adoptedPeoples || []).includes(A.people)) return `You already follow the ways of the ${A.people}`;
        if (A.turns < shortDuration(state, ASSIMILATION.turns)) return `${A.people} lands: ${A.turns} of ${shortDuration(state, ASSIMILATION.turns)} turns held`;
      }
      { const why = checkProject(state, o.civId, d); if (why !== true) return why; } // R04b: great works once, drives need a surplus
      if (d.special) { const why = checkDecisionSpecial(state, o.civId, d); if (why !== true) return why; }
      if (dup(p => p.decisionId === o.decisionId)) return 'Already ordered';
      return true;
    }
    case 'settle': {
      const t = state.territories[o.territoryId];
      if (!t) return 'Unknown territory';
      if (t.owner) return 'Territory is already held';
      if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered';
      const mt = terr(o.territoryId);
      const linked = mt.adj.some(n => ownsT(state, o.civId, n)) || (canEmbark(state, o.civId) && voyageTargets(o.territoryId, voyageRange(state, o.civId), canSailDeep(state, o.civId), canalLinks(state, o.civId)).some(n => ownsT(state, o.civId, n)));
      if (!linked) return 'Must border your territory (or lie within a sea voyage once you can sail)';
      if (Object.values(state.armies).some(a => a.territoryId === o.territoryId && a.owner !== o.civId)) return 'Foreign troops are there';
      return true;
    }
    case 'colonize': {
      const t = state.territories[o.territoryId];
      if (!t) return 'Unknown territory';
      if (!knows(state, o.civId, 'cartography')) return 'Colonies require Cartography';
      if (t.owner) return 'Territory is already held';
      if (!zonesOfT(o.territoryId).length) return 'Colonists arrive by sea: choose a coast';
      if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered';
      if (Object.values(state.armies).some(a => a.territoryId === o.territoryId && a.owner !== o.civId)) return 'Foreign troops are there';
      const deep = canSailDeep(state, o.civId);
      const ports = Object.values(state.cities).filter(c => state.territories[c.territoryId]?.owner === o.civId && hasHarbor(state, c.territoryId) && !state.territories[c.territoryId].blockadedBy);
      if (!ports.length) return 'You need a port (a Harbor city) to send colonists from';
      if (!ports.some(c => voyageTargets(c.territoryId, COLONY.range, deep, canalLinks(state, o.civId)).includes(o.territoryId))) return deep ? 'Too far from your ports' : 'Out of reach — the open ocean needs Ocean Navigation';
      return true;
    }
    case 'charter_colony': {
      const t = state.territories[o.territoryId];
      if (t?.owner !== o.civId || !t.colony) return 'Not one of your colonies';
      const cl = colonyCluster(state, o.civId, o.territoryId);
      if (cl.includes(civ.capitalId)) return 'The capital cannot be chartered away';
      if (cl.length < COLONY.charterSize) return `A colonial nation needs ${COLONY.charterSize} connected colony territories (${cl.length} now)`;
      return dup(p => p.type === 'charter_colony') ? 'Already ordered' : true;
    }
    case 'build': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (!state.cities[o.territoryId]) return 'Construction requires a city';
      if (state.cities[o.territoryId]?.ruins) return 'The city lies in ruins';
      if (dup(p => p.territoryId === o.territoryId && p.buildingId === o.buildingId)) return 'Already ordered';
      if (!availableBuildings(state, o.territoryId, dup.orders).some(b => b.id === o.buildingId)) return 'Cannot build that here';
      return true;
    }
    case 'build_road': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (!knows(state, o.civId, 'the_wheel')) return 'Roads require The Wheel';
      if ((state.territories[o.territoryId].roads || 0) > 0) return 'Already has a road';
      if ((state.production[o.territoryId]?.queue ?? []).some(q => q.kind === 'road') || dup(p => p.territoryId === o.territoryId)) return 'Road already under way';
      return true;
    }
    case 'build_rail': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (!knows(state, o.civId, 'railways')) return 'Railways require the Railways technology';
      const r = state.territories[o.territoryId].roads || 0;
      if (r >= 2) return 'Already has a railway'; if (r < 1) return 'Build a road first';
      if ((state.production[o.territoryId]?.queue ?? []).some(q => q.kind === 'rail') || dup(p => p.territoryId === o.territoryId)) return 'Railway already under way';
      return true;
    }
    case 'attach_air_group': {
      const a=state.armies[o.armyId];if(!a||a.owner!==o.civId||!isAirGroup(a))return 'Choose your national air group';
      if(dup(p=>p.armyId===a.id))return 'Air group assignment already queued';
      if(o.frontId==null)return true;
      if(!knows(state,o.civId,'aviation')||!knows(state,o.civId,'total_war'))return 'Requires Aviation and Total War';
      const f=state.fronts?.[o.frontId];return f?.owner===o.civId&&f.armies?.length?true:'Choose your active army group';
    }
    case 'create_front': {
      if (!knows(state, o.civId, FRONT.tech)) {
        // the older system: a trench line only defends
        if (!knows(state, o.civId, FRONT.trenchTech)) return 'Trench lines require Trench Warfare; fronts require Mechanized Warfare';
        if (o.stance !== 'hold') return 'A trench line only defends. Fronts require Mechanized Warfare';
      }
      const e = state.civilizations[o.enemyCivId]; if (!e?.alive || e.id === o.civId) return 'Choose a nation';
      if (Object.values(state.fronts || {}).filter(f => f.owner === o.civId).length >= FRONT.maxFronts) return `At most ${FRONT.maxFronts} fronts`;
      if (Object.values(state.fronts || {}).filter(f=>f.owner===o.civId).length+dup.count(()=>true)>=FRONT.maxFronts) return 'Front limit including queued groups';
      if (!Array.isArray(o.armyIds)||!o.armyIds.length||new Set(o.armyIds).size!==o.armyIds.length) return 'Assign distinct ground formations';
      if (o.delegated && civ.isPlayer && o.armyIds.some(id=>!state.armies[id]?.auto || !formationLed(state,state.armies[id]))) return 'Delegated fronts require authorized armies with living generals';
      for (const id of o.armyIds) { const a = state.armies[id]; if (!a || a.owner !== o.civId || isFleet(a) || isAirGroup(a)) return 'Choose a ground army'; if (frontOf(state, id)) return `${a.name} already serves on a front`; if(dup.any(p=>isMovementOrder(p)&&p.armyId===id))return 'Formation already has a movement order'; }
      if (!FRONT_STANCES.includes(o.stance)) return 'Choose hold, fall back, advance or spearhead';
      if (o.objectiveId) { const v = objectiveCheck(state, o.civId, o.enemyCivId, o.objectiveId); if (v !== true) return v; }
      if (['advance', 'spearhead'].includes(o.stance) && !knows(state,o.civId,'total_war')) return 'Offensive fronts require Total War';
      if (o.stance === 'spearhead' && !knows(state,o.civId,'mechanized_warfare')) return 'Spearheads require Mechanized Warfare';

      return dup.any(p => (p.type==='create_front'?p.armyIds:p.type==='set_front'?p.addArmyIds:[])?.some(id=>o.armyIds.includes(id))) ? 'Formation already assigned in queued orders' : true;
    }
    case 'set_front': {
      const f = state.fronts?.[o.frontId]; if (!f || f.owner !== o.civId) return 'Unknown front';
      if (!knows(state,o.civId,FRONT.tech)&&!knows(state,o.civId,FRONT.trenchTech)) return 'Front orders require Trench Warfare or Mechanized Warfare';
      if (dup(p=>p.frontId===o.frontId)) return 'This front already has a queued edit';
      if (o.stance && !FRONT_STANCES.includes(o.stance)) return 'Choose hold, fall back, advance or spearhead';
      if (o.stance && o.stance !== 'hold' && !knows(state, o.civId, FRONT.tech)) return 'A trench line only defends. Fronts require Mechanized Warfare';
      if (o.objectiveId) { const v = objectiveCheck(state, o.civId, f.enemy, o.objectiveId); if (v !== true) return v; }
      if (['advance', 'spearhead'].includes(o.stance) && !knows(state,o.civId,'total_war')) return 'Offensive fronts require Total War';
      if (o.stance === 'spearhead' && !knows(state,o.civId,'mechanized_warfare')) return 'Spearheads require Mechanized Warfare';

      for (const id of o.addArmyIds || []) { const a = state.armies[id]; if (!a || a.owner !== o.civId || isFleet(a) || isAirGroup(a)) return 'Choose a ground army'; const g = frontOf(state, id); if (g) return g.id === f.id ? `${a.name} already serves on this front` : `${a.name} already serves on a front`; if(dup.any(p=>assignsFront(p,id)))return 'Formation already assigned in queued orders'; if(dup.any(p=>isMovementOrder(p)&&p.armyId===id))return 'Formation already has a movement order'; }
      return true;
    }
    case 'siege_plan': {
      const city = state.cities[o.territoryId];
      if (!city?.siege || city.siege.by !== o.civId) return 'You are not besieging this city';
      if (!(city.walls > 0)) return 'This city has no walls';
      if (!SIEGE.plans[o.plan]) return 'Choose to break the walls or starve them out';
      if (!knows(state, o.civId, SIEGE.planTech)) return `Siege plans require ${TECH_BY_ID[SIEGE.planTech].name}`;
      if (dup(p => p.territoryId === o.territoryId)) return 'A siege plan is already chosen for this turn';
      return city.siege.plan === o.plan ? 'That is already the plan' : true;
    }
    case 'siege_work': return dup(p => p.territoryId === o.territoryId && p.workId === o.workId) ? 'Already ordered this turn' : canSiegeWork(state, o.civId, o.territoryId, o.workId);
    case 'siege_answer': return dup(p => p.territoryId === o.territoryId && p.answerId === o.answerId) ? 'Already ordered this turn' : canSiegeAnswer(state, o.civId, o.territoryId, o.answerId);
    case 'disband_front': { const f = state.fronts?.[o.frontId]; return f && f.owner === o.civId ? true : 'Unknown front'; }
    case 'cancel_queue': return ownsT(state, o.civId, o.territoryId) && (state.production[o.territoryId]?.queue ?? []).some(q => q.qid === o.qid) && !dup(p => p.qid === o.qid) ? true : 'Nothing to cancel';
    case 'upgrade_city': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered';
      if ((state.production[o.territoryId]?.queue ?? []).some(q => q.kind === 'upgrade')) return 'The city is already growing';
      const n = nextCityLevel(state, o.territoryId);
      if (!n) return 'Already at the highest level';
      if (!n.techOk) return `Requires ${n.techName}`;
      if (!n.popOk) return `Requires ${headcount(n.minPop * folkScale(state, state.territories[o.territoryId], o.civId))} population`;
      return true;
    }
    case 'recruit': {
      const u = UNIT_BY_ID[o.unitId];
      if (!u) return 'Unknown unit';
      if (u.levy) return 'Levies are raised only by Call the Banners';
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (!state.cities[o.territoryId]) return 'Recruitment requires a city';
      if (state.cities[o.territoryId]?.ruins) return 'The city lies in ruins';
      if (u.requires && !knows(state, o.civId, u.requires)) return `${u.name} requires ${TECH_BY_ID[u.requires].name}`;
      if (tooEarlyFor(state, u.id)) return `${u.name}: not before ${tooEarlyFor(state, u.id)}`;
      if (!industrialProductionReady(state,o.civId,u)) return 'Requires an operational Factory or Nanoforge in your nation';
      const successor=obsoleteRecruitmentTarget(state,o.civId,u.id);if(successor)return `${u.name} is obsolete; recruit ${successor.name} instead`;
      const holyLock=holyOrderLockReason(state,o.civId,u.id);if(holyLock)return holyLock;
      if (!Number.isSafeInteger(o.count ?? 1) || (o.count ?? 1) < 1) return 'Recruitment count must be a positive whole number';
      if (state.cities[o.territoryId]?.siege) return 'The city is besieged';
      if(o.toArmyId){const a=state.armies[o.toArmyId];if(!a||a.owner!==o.civId||a.territoryId!==o.territoryId||a.levyUntil||!sameArm(a,u))return 'Choose a compatible formation in this city';}
      if (u.needsHarbor && !hasHarbor(state, o.territoryId)) return `${u.name}s need a Harbor in this city`;
      if (u.coastal && !terr(o.territoryId)?.coastal) return `${u.name}s need a coastal city`;
      const facility=productionFacility(state.cities[o.territoryId],u);if(facility)return facility;
      return recruitmentPopulationReason(state,o,dup.orders);
    }
    case 'upgrade_units': {
      const from = UNIT_BY_ID[o.unitId]; if(from?.naval||from?.air)return 'Build a new ship or aircraft; existing platforms cannot transform into new hulls'; if (!from?.upgradesTo) return 'No upgrade available';
      const next = UNIT_BY_ID[from.upgradesTo]; const to = upgradeTarget(state, o.civId, o.unitId);
      if (!to && next && tooEarlyFor(state, next.id)) return `${next.name}: not before ${tooEarlyFor(state, next.id)}`;
      if (!to) return next && !industrialProductionReady(state,o.civId,next) ? 'Requires an operational Factory or Nanoforge in your nation' : `${next?.name||'Upgrade'} requires ${TECH_BY_ID[next?.requires]?.name||'further research'}`;
      const units = o.armyId ? state.armies[o.armyId]?.owner === o.civId && state.armies[o.armyId].units : ownsT(state, o.civId, o.territoryId) && state.cities[o.territoryId]?.garrison;
      if (!units || !units[o.unitId]) return 'No such units';
      if (o.count != null && (!Number.isInteger(o.count) || o.count < 1 || o.count > units[o.unitId])) return 'Bad count';
      return true;
    }
    case 'rebuild_ruins': return ownsT(state, o.civId, o.territoryId) && state.cities[o.territoryId]?.ruins ? true : 'No ruins to rebuild';
    case 'form_army': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      const g = state.cities[o.territoryId]?.garrison || {};
      const req = o.units || {};
      if (!unitCount(req)) return 'Choose units';
      for (const [u, n] of Object.entries(req)) { if (!UNIT_BY_ID[u] || !Number.isInteger(n) || n < 1) return 'Unit counts must be whole numbers'; if ((g[u] || 0) < n + dup.orders.reduce((sum,p)=>sum+(p.type==='reinforce_army'&&state.armies[p.armyId]?.territoryId===o.territoryId&&p.unitId===u?p.count:p.type==='form_army'&&p.territoryId===o.territoryId?p.units?.[u]||0:0),0)) return 'Not enough unreserved units in the garrison'; }
      const nav = Object.keys(req).filter(u => UNIT_BY_ID[u].naval).length;
      if (nav && nav !== Object.keys(req).length) return 'Ships and soldiers form separate fleets and armies';
      const air = Object.keys(req).filter(u=>UNIT_BY_ID[u].air).length;
      if(armsIn(req).length>1)return ARM_RULE;
      if(air&&!knows(state,o.civId,'aviation'))return 'Air groups require Aviation';
      if(air&&(state.cities[o.territoryId]?.ruins||state.cities[o.territoryId]?.siege))return 'Air groups require an operational, unbesieged city';
      if (!nav) {
        const { cap, label, unitWord } = maxArmyUnits(state, o.civId);
        const supCap = maxSupportUnits(state, o.civId);
        const cCnt = combatUnitCount(req), sCnt = supportUnitCount(req);
        if (cCnt > cap) return `A ${label} holds at most ${cap} combat ${unitWord || 'regiments'}`;
        if (sCnt > supCap) return supCap <= 0 ? 'Support attachments require support technology first' : `A ${label} holds at most ${supCap} support unit${supCap === 1 ? '' : 's'} (separate from combat stack)`;
      }
      return true;
    }
    case 'reinforce_army': {
      const a=state.armies[o.armyId],u=UNIT_BY_ID[o.unitId],n=o.count;
      if(!a||a.owner!==o.civId||a.levyUntil) return 'Choose your regular army';
      const c=state.cities[a.territoryId];
      if(!ownsT(state,o.civId,a.territoryId)||!c||c.ruins||c.siege) return 'Move to a friendly, unbesieged city';
      if(!u||u.levy||!sameArm(a,u)) return ARM_RULE;
      if(!Number.isSafeInteger(n)||n<1||(c.garrison[o.unitId]||0)<n) return 'Not enough trained units in the city garrison';
      const units={...a.units};
      let reserved=0;
      for(const p of dup.orders){
        if(p.type==='reinforce_army'){
          if(state.armies[p.armyId]?.territoryId===a.territoryId&&p.unitId===o.unitId)reserved+=p.count;
          if(p.armyId===a.id)units[p.unitId]=(units[p.unitId]||0)+p.count;
        }
        if(p.type==='form_army'&&p.territoryId===a.territoryId)reserved+=p.units?.[o.unitId]||0;
      }
      if(reserved+n>(c.garrison[o.unitId]||0))return 'These trained units are already reserved';
      units[o.unitId]=(units[o.unitId]||0)+n;
      if(!isFleet(a)&&(combatUnitCount(units)>maxArmyUnits(state,o.civId).cap||supportUnitCount(units)>maxSupportUnits(state,o.civId))) return 'Army organization capacity reached';
      if(inActiveBattle(state,a.id)) return 'Cannot reinforce during an active battle';
      return true;
    }
    case 'garrison_army': { const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army'; if (a.levyUntil) return 'Levies go home when their service ends'; if (!ownsT(state, o.civId, a.territoryId) || !state.cities[a.territoryId] || state.cities[a.territoryId].ruins) return 'Army must be in one of your cities'; if (inActiveBattle(state, a.id)) return BATTLE_LOCK; return true; }
    case 'split_army': {
      const a = state.armies[o.armyId];
      if (!a || a.owner !== o.civId) return 'Unknown army';
      if (inActiveBattle(state, a.id)) return BATTLE_LOCK;
      if (dup(p => p.armyId === o.armyId)) return 'Already splitting this army this turn';
      if (isFleet(a)) return 'Fleets are reorganized in port';
      if(isAirGroup(a))return 'Air groups are reorganized at their base';
      if (a.levyUntil) return 'Levies serve together under their banner';
      const req = o.units || {};
      const reqTot = unitCount(req);
      if (reqTot < 1) return 'Choose at least one unit to detach';
      for (const [u, n] of Object.entries(req)) {
        if (!UNIT_BY_ID[u] || !Number.isInteger(n) || n < 1) return 'Unit counts must be whole numbers';
        if ((a.units[u] || 0) < n) return 'Not enough units in this army';
      }
      if (unitCount(a.units) - reqTot < 1) return 'Leave at least one unit in the parent army';
      const { cap, label, unitWord } = maxArmyUnits(state, o.civId);
      const supCap = maxSupportUnits(state, o.civId);
      if (combatUnitCount(req) > cap) return `Detachment exceeds ${label} limit (${cap} combat ${unitWord || 'units'})`;
      if (supportUnitCount(req) > supCap) return `Detachment exceeds support limit (${supCap})`;
      if (o.juniorId && (!(a.juniorIds || []).includes(o.juniorId) || !state.greatPeople?.[o.juniorId]?.alive)) return 'Selected Junior Commander is not attached to this army';
      return true;
    }
    case 'reinforce_engagement':
    case 'merge_armies': return formationJoinReason(state,o,dup.orders);
    case 'assault': {
      const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army';
      if(o.delegatedCommand&&(!delegatedCommandActive(state,a)||dup.any(p=>!p.delegatedCommand&&((p.armyId===a.id&&['army_move','army_stop','set_army_auto','assault','disband','garrison_army','split_army','merge_armies'].includes(p.type))||((p.type==='assign_gp'||p.type==='assign_council')&&p.gpId===a.generalId)))))return 'Delegated command superseded by player direction';
      if(isAirGroup(a))return 'Aircraft cannot storm ground defenses';
      const city = state.cities[a.territoryId];
      if (!city?.siege || city.siege.by !== o.civId) return 'This army is not besieging a city';
      if (a.order?.assault) return 'Already storming';
      if ((stormOutlook(state, a.territoryId)?.chance ?? 0) <= 0) return 'No chance of taking this city. Breach the walls, weaken the defenders or bring more troops.';
      return dup(p => p.armyId === o.armyId) ? 'Already ordered' : true;
    }
    case 'disband': { const a = state.armies[o.armyId]; return !a || a.owner !== o.civId ? 'Unknown army' : inActiveBattle(state, a.id) ? BATTLE_LOCK : true; }
    case 'army_stop': { const a = state.armies[o.armyId]; if(!a||a.owner!==o.civId)return 'Unknown army'; return dup.any(p=>(isMovementOrder(p)&&p.armyId===a.id)||assignsFront(p,a.id))?'Formation already has a queued movement or front assignment':true; }
    case 'army_move': {
      const a = state.armies[o.armyId];
      if (!a || a.owner !== o.civId) return 'Unknown army';
      if(o.delegatedCommand&&(!delegatedCommandActive(state,a)||dup.any(p=>!p.delegatedCommand&&((p.armyId===a.id&&['army_move','army_stop','set_army_auto','assault','disband','garrison_army','split_army','merge_armies'].includes(p.type))||((p.type==='assign_gp'||p.type==='assign_council')&&p.gpId===a.generalId)))))return 'Delegated command superseded by player direction';
      if (!['move', 'attack', 'defend', 'raid', 'retreat'].includes(o.stance)) return 'Unknown command';
      if (!state.territories[o.targetId] && !ZONES.has(o.targetId)) return 'Unknown destination';
      if (dup.any(p => isMovementOrder(p)&&p.armyId === o.armyId)) return 'This army already has a movement order this turn';
      const engaged = inActiveBattle(state,a.id);
      if (frontOf(state, o.armyId) && o.delegatedCommand && o.stance !== 'retreat') return 'This formation follows its front, not a separate delegated order';
      if (engaged && o.stance !== 'retreat') return BATTLE_LOCK;
      if (engaged && o.stance === 'retreat') {
        const routes = isFleet(a) ? fleetNeighbors(state, a.owner, a.territoryId, friendlyPort(state,a.owner)) : (terr(a.territoryId)?.adj || []);
        if (!routes.includes(o.targetId)) return 'Choose an adjacent withdrawal route';
        const owner=state.territories[o.targetId]?.owner;
        if(owner&&owner!==o.civId&&!allied(state,o.civId,owner))return 'Withdrawal must lead to friendly or neutral ground';
        if (Object.values(state.armies).some(enemy => enemy.territoryId === o.targetId && isFleet(enemy) === isFleet(a) && !isAirGroup(enemy) && unitCount(enemy.units)>0 && atWar(state,a.owner,enemy.owner))) return 'Enemy forces block that withdrawal route';
      }
      if (dup.any(p => assignsFront(p,o.armyId))) return `${a.name} is joining a front`;
      if(isAirGroup(a))return o.stance==='move'&&canRebaseAirGroup(state,a,o.targetId)?true:'Air groups rebase only to owned operational cities within wing range';
      if (isFleet(a)) {
        if (!['move', 'attack', 'retreat'].includes(o.stance)) return 'Fleets can sail, blockade, or withdraw';
        if (!isZone(o.targetId) && !friendlyPort(state, o.civId)(o.targetId)) return 'Ships may only enter sea zones or your own ports';
        if (!findFleetPath(state, o.civId, a.territoryId, o.targetId)) return 'Ships cannot reach there';
        if (o.stance === 'attack' && !fleetTargetHostile(state, o.civId, o.targetId)) return 'No enemy ships or enemy coast there';
        return true;
      }
      if (!state.territories[o.targetId]) return 'Unknown destination';
      if (o.drop) {
        if (!['move', 'attack'].includes(o.stance)) return 'A landing either moves or attacks';
        const way = validateDrop(state, a, o.targetId); if (way !== true) return way;
        const host = state.territories[o.targetId].owner;
        return o.stance === 'attack' && !(host && atWar(state, o.civId, host)) && !hostileArmyAt(state, o.civId, o.targetId) ? 'You are not at war with the owner' : true;
      }
      const path = findPath(state, o.civId, a.territoryId, o.targetId, o.stance === 'retreat' ? 'move' : o.stance);
      if (!path) return 'No route to that destination';
      for (let i = 0; i < path.length - 1; i++) {
        const from = path[i], to = path[i + 1];
        if (terr(from)?.adj?.includes(to)) continue;
        const blocked = zoneId => !!navalZoneBlocker(state,o.civId,zoneId);
        const voyage = voyagePath(from, to, voyageRange(state, o.civId), canSailDeep(state, o.civId), blocked, canalLinks(state, o.civId));
        if(voyage&&transportFleetForVoyage(state,o.civId,a,voyage))continue;
        // A manual land objective may wait for support only when a real, delegated
        // navy can stage the necessary lift and, if blocked, a combat escort.
        // The movement phase still refuses to cross until the sea route and capacity exist.
        const potential=voyage||voyagePath(from,to,voyageRange(state,o.civId),canSailDeep(state,o.civId),undefined,canalLinks(state,o.civId));
        if(civ.isPlayer&&!o.delegatedCommand&&o.stance!=='retreat'&&potential){
          const ready=f=>f.owner===o.civId&&activeNavalFleet(f)&&!f.order&&delegatedCommandActive(state,f)&&!f.lowSupply&&(f.morale??70)>=40&&!dup.any(p=>p.armyId===f.id||p.gpId===f.generalId);
          const fleet=Object.values(state.armies||{}).filter(ready);
          const needed=armyLiftPersonnel(a);
          const lift=transportFleetForVoyage(state,o.civId,a,potential)||fleet.find(f=>fleetLiftPersonnel(f)>=needed&&findFleetPath(state,o.civId,f.territoryId,potential[0]));
          const contested=potential.filter(blocked);
          const escort=!contested.length||fleet.some(f=>f!==lift&&isEscortFleet(f)&&contested.every(z=>findFleetPath(state,o.civId,f.territoryId,z)));
          if(needed>0&&lift&&escort)continue;
        }
        if(!voyage)return 'No safe sea route: enemy fleets control the crossing';
        return 'Our ships on this route cannot carry the whole army. Place more ships on the sea between the two coasts';
      }
      const owner = state.territories[o.targetId].owner;
      if (o.stance === 'retreat' && owner && owner !== o.civId && !allied(state, o.civId, owner)) return 'A retreat must end in friendly, allied, or neutral territory';
      if ((o.stance === 'attack' || o.stance === 'raid') && !(owner && atWar(state, o.civId, owner)) && !hostileArmyAt(state, o.civId, o.targetId)) return 'You are not at war with the owner';
      return true;
    }
    case 'assign_gp': {
      const gp = state.greatPeople[o.gpId]; if (!gp || gp.civId !== o.civId || !gp.alive) return 'Unknown Great Person';
      if (o.role === 'governor') return ownsT(state, o.civId, o.targetId) ? true : 'Not your territory';
      if (o.role === 'general') return state.armies[o.targetId]?.owner === o.civId ? true : 'Unknown army';
      if(o.role==='junior_commander'){
        if((gp.role&&gp.role!=='none')||gp.assignment)return 'Return this officer to reserve before reassignment';
        return appointmentTarget(state,o.civId,o.role,o.targetId,(dup.orders||[]).filter(p=>p.orderId!==o.orderId));
      }
      if (o.role === 'front_commander') return state.fronts?.[o.targetId]?.owner===o.civId&&(!gp.role||gp.role==='none'||gp.role==='front_commander')?true:'Choose a reserve officer and your army group';
      if (o.role === 'leader' || o.role === 'none') return true;
      if (o.role === 'clergy' && o.targetId && !ownsT(state, o.civId, o.targetId)) { const ok = missionTargetOk(state, o.civId, o.targetId); if (ok !== true && !/already/.test(ok)) return ok; } // R07: abroad only for missionary faiths
      if (o.role === 'clergy') return clergyPosts(state, o.civId) > Object.values(state.greatPeople).filter(g => g.civId === o.civId && g.alive && g.role === 'clergy' && g.id !== gp.id).length ? true : 'No free clergy post (build temples or adopt a state faith)';
      return 'Unknown role';
    }
    case 'set_automation': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (o.enabled && state.civilizations[o.civId]?.isPlayer && !state.territories[o.territoryId].governorId && !officeRunsCities(state, o.civId) && !dup.any(p => p.type === 'assign_gp' && p.role === 'governor' && p.targetId === o.territoryId)) return 'Choose a governor first: a leader runs an automated territory';
      return true;
    }
    case 'set_army_auto': {
      const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army';
      // A commanderless formation may record automation intent; delegation still requires a living commander.
      return true;
    }
    case 'rename': {
      if (!(typeof o.name === 'string' && o.name.trim().length >= 1 && o.name.length <= 32)) return 'Name must be 1–32 characters';
      const owned = o.kind === 'civ' ? o.id === o.civId : o.kind === 'city' ? ownsT(state, o.civId, o.id) : o.kind === 'army' ? state.armies[o.id]?.owner === o.civId : o.kind === 'gp' ? state.greatPeople[o.id]?.civId === o.civId : o.kind === 'front' ? state.fronts?.[o.id]?.owner === o.civId : o.kind === 'org' ? !!state.organisations?.[o.id]?.members?.includes(o.civId) : false;
      return owned ? true : 'You can only rename your own';
    }
    case 'customize_banner': {
      if (o.colorHex && !/^#[0-9a-fA-F]{6}$/.test(o.colorHex)) return 'Invalid banner color';
      if (o.flagDescription != null && (typeof o.flagDescription !== 'string' || o.flagDescription.length > 64)) return 'Motif must be under 64 characters';
      return true;
    }
    case 'build_wonder': return dup(p => p.wonderId === o.wonderId || p.territoryId === o.territoryId) ? 'Wonder construction already queued' : validateWonderOrder(state, o.civId, o.territoryId, o.wonderId, dup.orders);
    case 'resolve_event': return validateEventChoice(state, o.civId, o.eventId, o.choiceIdx);
    case 'assign_council': {
      const seat = seatDef(state, o.civId, o.seatId);
      if (!seat) return 'Unknown council seat for this government';
      if (!isSeatUnlocked(state, o.civId, seat)) return `Unlocks in ${seat.unlockEra} era`;
      if (o.gpId) {
        const gp = state.greatPeople?.[o.gpId];
        if (!gp || !gp.alive || gp.civId !== o.civId) return 'Unknown Great Person';
      }
      return true;
    }
    case 'promote_officer': {
      const a = state.armies?.[o.armyId];
      if (!a || a.owner !== o.civId) return 'Not your army';
      if (armyAvgRank(a) < 2) return 'The army must reach rank 3 (three silver chevrons) before an officer can be promoted from it';
      const aliveGps = Object.values(state.greatPeople || {}).filter(g => g.civId === o.civId && g.alive).length;
      if (aliveGps >= maxGreatPeopleCap(state, o.civId)) return `Every post is filled (${maxGreatPeopleCap(state, o.civId)} people in service)`;
      if ((state.resources[o.civId]?.influence || 0) < 15) return 'Need 15 influence';
      return true;
    }
    case 'rearm_army': {
      const a = state.armies[o.armyId];
      if (!a || a.owner !== o.civId) return 'Not your army';
      if (state.territories[a.territoryId]?.owner !== o.civId || !state.cities[a.territoryId] || state.cities[a.territoryId].ruins) return 'Army must be in one of your cities';
      const tier = cityEquipTier(state, o.civId, a.territoryId);
      const curW = a.equip?.w || 0, curA = a.equip?.a || 0;
      if (tier <= curW && tier <= curA) return 'Already equipped with this city’s best weapons & armor';
      const cost = orderCost(state, o);
      if ((state.resources[o.civId]?.gold || 0) < (cost.gold || 0)) return `Need ${cost.gold} gold`;
      return true;
    }
    case 'peace_deal': {
      const target = state.civilizations[o.targetCivId];
      if (!target?.alive || target.id === o.civId) return 'Choose a living nation at war with you';
      if (dup(p => p.targetCivId === o.targetCivId)) return 'Already ordered a peace conference with this nation';
      const evaluation = evaluatePeaceDeal(state, o.civId, o.targetCivId, o.deal || {});
      return (target.isPlayer?evaluation.valid:evaluation.willAccept)?true:evaluation.reason;
    }
    case 'covert_op': {
      if (!COVERT_OP_BY_ID[o.opId]) return 'Unknown covert operation';
      const ready = covertOpReady(state, o.civId, o.targetCivId, o.opId); if (ready !== true) return ready; // tech, network depth and target checks
      const cdKey = `${o.civId}>${o.targetCivId}`;
      if ((state.espionageCooldown?.[cdKey] ?? -1) >= state.turn) return 'Already ran a covert operation against this nation this turn';
      if (o.opId === 'steal_tech' && (state.espionageCooldown?.[`${o.civId}>steal_tech`] ?? -1) >= state.turn) return 'Only one technology theft may be attempted per turn';
      if (dup(p => p.targetCivId === o.targetCivId)) return 'Already ordered a covert operation against this nation';
      return true;
    }
    case 'diplomacy': {
      const other = state.civilizations[o.targetCivId];
      if (!other || !other.alive || other.id === o.civId) return 'Unknown nation';
      const rel = state.diplomacy[pairKey(o.civId, o.targetCivId)] || { status: 'peace' };
      if (dup(p => p.targetCivId === o.targetCivId)) return 'One proposal per nation per turn';
      switch (o.action) {
        case 'declare_war': return rel.status === 'war' ? 'Already at war' : rel.status === 'alliance' ? 'Break the alliance first' : rel.truceUntil > state.turn ? `Truce until turn ${rel.truceUntil}` : o.warGoal ? checkWarGoal(state, o.civId, o.targetCivId, o.warGoal, o.goalTarget ?? o.goalTerritoryId ?? null) : true;
        case 'fabricate_claim': return state.territories[o.territoryId]?.owner !== o.targetCivId ? 'Choose one of their provinces' : dup(p => p.action === 'fabricate_claim') ? 'Your chancery forges one claim at a time' : canForgeClaim(state, o.civId, o.territoryId);
        case 'renounce_claims': return canRenounce(state, o.civId, o.targetCivId);
        case 'denounce': return rel.status === 'war' ? 'Already at war' : rel.status === 'alliance' ? 'Break the alliance first' : (rel.denouncedTurn != null && state.turn - rel.denouncedTurn < 10) ? `Already denounced recently (turn ${rel.denouncedTurn})` : true;
        case 'propose_peace': return rel.status === 'war' ? true : 'Not at war';
        case 'propose_arms_reduction':
          if (rel.status === 'war') return 'Arms reduction requires peace';
          if (!knows(state, o.civId, 'fusion_warheads') || !knows(state, o.targetCivId, 'fusion_warheads')) return 'Both nations must possess Fusion Warheads';
          if (civ.nuclearDisarmed || other.nuclearDisarmed) return 'A signatory has already stood down its nuclear arsenal';
          if (rel.armsReduction) return 'An arms-reduction treaty is already active';
          return true;
        case 'propose_disarmament': {
          if (rel.status === 'war') return 'Disarmament requires peace';
          if (!knows(state, o.civId, 'fusion_warheads') || !knows(state, o.targetCivId, 'fusion_warheads')) return 'Both nations must possess Fusion Warheads';
          if (civ.nuclearDisarmed || other.nuclearDisarmed) return 'A signatory has already stood down its nuclear arsenal';
          if (rel.disarmament) return 'A disarmament treaty is already active';
          const alreadyBound = Object.entries(state.diplomacy || {}).some(([key, treaty]) =>
            treaty.disarmament && key.split('|').some(id => id === o.civId || id === o.targetCivId));
          if (alreadyBound) return 'One active bilateral disarmament treaty per nation';
          return true;
        }
        case 'end_arms_reduction': return rel.armsReduction ? true : 'No arms-reduction treaty is active';
        case 'withdraw_disarmament': return rel.status === 'war' ? 'Disarmament withdrawal requires peace' : rel.disarmament ? true : 'No bilateral disarmament treaty is active';
        case 'propose_trade': {
          if (rel.status === 'war') return 'At war'; if (rel.trade) return `Agreement exists with ${other.displayName || other.name || o.targetCivId}. Review or cancel the route in Diplomacy > Trade, or choose another nation.`;
          if (!knows(state, o.civId, 'currency')) return 'Trade agreements require Currency';
          if (!knows(state, o.targetCivId, 'currency')) return `${other.displayName} do not know Currency yet`;
          if (tradeAgreements(state, o.civId).length >= tradeCapacity(state, o.civId)) return `All ${tradeCapacity(state, o.civId)} trade routes in use (Markets, a Harbor and Trade Networks add more)`;
          return true;
        }
        case 'cancel_trade': return rel.trade ? true : 'No agreement';
        case 'propose_map_exchange': return rel.status === 'war' ? 'At war' : rel.mapExchange && rel.mapExchangeTurn === state.turn ? 'Maps already exchanged this turn' : true;
        case 'propose_intelligence_sharing': return rel.status === 'war' ? 'At war' : rel.intelligenceSharing ? 'Intelligence sharing already active' : rel.status === 'alliance' ? 'Allies already share intelligence' : true;
        case 'propose_heritage': return rel.status === 'war' ? 'At war' : rel.overlord ? 'A vassal’s Wonders already count for its overlord' : !hasWonder(state, o.targetCivId) ? 'They hold no World Wonder' : rel.heritage === o.civId ? 'Their Wonders already count for you' : heritageOf(state, o.targetCivId) ? 'Their Wonders are pledged to another nation' : true;
        case 'end_intelligence_sharing': return rel.intelligenceSharing ? true : 'No intelligence-sharing agreement';
        case 'propose_alliance': return rel.status === 'peace' ? true : rel.status === 'alliance' ? 'Already allied' : 'At war';
        case 'break_alliance': return rel.status === 'alliance' ? (rel.overlord === o.civId ? 'Release your vassal instead' : true) : 'Not allied';
        case 'buy_land': return state.territories[o.territoryId]?.owner !== o.targetCivId ? 'Choose one of their provinces' : dup(p => p.action === 'buy_land') ? 'One purchase at a time' : canBuyLand(state, o.civId, o.territoryId);
        case 'gift_gold': return Number.isFinite(o.amount) && o.amount > 0 ? true : 'Choose an amount';
        case 'demand_vassal': {
          if (!knows(state, o.civId, 'feudalism')) return 'Vassals require Feudalism';
          if (rel.status !== 'war') return 'Only a beaten enemy can be made a vassal';
          const mine = rel.warScore?.[o.civId] || 0, theirs = rel.warScore?.[o.targetCivId] || 0;
          return mine - theirs >= FEUDAL.vassalWarscore ? true : `Win more of the war first (war score ${Math.round(mine - theirs)} of ${FEUDAL.vassalWarscore})`;
        }
        case 'royal_marriage': {
          if (!knows(state, o.civId, 'feudalism')) return 'Royal marriages require Feudalism';
          if (rel.status === 'war') return 'At war'; if (rel.marriage) return 'Already joined by marriage';
          if (!RULING_HOUSE.has(civ.government) || !RULING_HOUSE.has(other.government) || other.isTribe) return 'Needs a ruling house on both sides';
          return true;
        }
        case 'release_vassal': return rel.overlord === o.civId ? true : 'Not your vassal';
        case 'invite_org': { const g = state.organisations?.[o.orgId]; if (!g || !g.members.includes(o.civId)) return 'Not your organization'; if (g.members.includes(o.targetCivId)) return 'Already a member'; if (!knows(state, o.targetCivId, 'international_law')) return `${other.displayName} do not know International Law`; return rel.status === 'war' ? 'At war' : true; }
        default: return 'Unknown diplomatic action';
      }
    }
    case 'accept_offer': case 'decline_offer': return civ.offers?.some(x => x.id === o.offerId) ? true : 'Offer has expired';
    default: return TOWN_ORDERS[o.type] != null ? validateTownOrder(state, o, civ, dup) : FUTURE_ORDERS[o.type] != null ? validateFuture(state, o, civ, dup) : 'Unhandled order';
  }
}

/* ---------- movement graph ---------- */
export const atWar = (state, a, b) => state.diplomacy[pairKey(a, b)]?.status === 'war';
export const allied = (state, a, b) => state.diplomacy[pairKey(a, b)]?.status === 'alliance';
export const hostileArmyAt = (state, civId, tid) => Object.values(state.armies).some(x => x.territoryId === tid && x.owner !== civId && atWar(state, civId, x.owner));
/** May an army of civId enter tid? Own, unowned, allied, or enemy (at war) territory. */
export function canEnter(state, civId, tid) {
  const owner = state.territories[tid]?.owner;
  return !owner || owner === civId || atWar(state, civId, owner) || allied(state, civId, owner);
}
export const hostileFleetAt = (state, civId, tid) => Object.values(state.armies).some(x => x.territoryId === tid && x.owner !== civId && isFleet(x) && atWar(state, civId, x.owner));
/** Ports a nation's ships may dock in: Harbor cities of its own or of an ally. */
export const friendlyPort = (state, civId) => (tid) => { const o = state.territories[tid]?.owner; return !!o && (o === civId || allied(state, civId, o)) && hasHarbor(state, tid); };
/** Fleet route over sea zones and friendly ports. Returns [from, ..., to] or null. */
export function findFleetPath(state, civId, from, to) { return findFleetRoute(state, civId, from, to, friendlyPort(state, civId)); }
/** A zone worth attacking: enemy ships in it, or an enemy coast on it (blockade). */
export function fleetTargetHostile(state, civId, zid) {
  if (!isZone(zid)) return false;
  if (hostileFleetAt(state, civId, zid)) return true;
  return ZONES.get(zid).land.some(t => { const o = state.territories[t]?.owner; return o && atWar(state, civId, o); });
}
export function neighbors(state, civId, tid) {
  const mt = terr(tid);
  return canEmbark(state, civId) ? [...mt.adj, ...voyageTargets(tid, voyageRange(state, civId), canSailDeep(state, civId), canalLinks(state, civId))] : mt.adj;
}
/** Shortest path (BFS) for an army; enemy territory may only be the final step for attack/raid,
 *  and passing through enemy land is allowed only when at war. Returns [from, ..., to] or null. */
export function findPath(state, civId, from, to, stance = 'move') {
  if (from === to) return [from];
  // Diplomacy and sailing permissions cannot change during this synchronous search.
  // Cache by owner (not by province), preserving the exact BFS ordering.
  const access=new Map(), attack=stance==='attack'||stance==='raid';
  const entry=tid=>{
    const owner=state.territories[tid]?.owner;
    let e=access.get(owner);
    if(!e){const allowed=canEnter(state,civId,tid);e={allowed,hostile:allowed&&atWar(state,civId,owner)};access.set(owner,e);}
    return e;
  };
  const target=entry(to);
  if(!target.allowed||target.hostile&&!attack)return null;
  // Prefer a valid land route; derive maritime permissions only if it fails.
  const search=(allowSea)=>{
    const sea=allowSea?{range:voyageRange(state,civId),deep:canSailDeep(state,civId),links:canalLinks(state,civId)}:null;
    const prev = new Map([[from, null]]), q = [from];
    for(let i=0;i<q.length;i++){
      const x=q[i], land=terr(x)?.adj||[], adjacent=sea?[...land,...voyageTargets(x,sea.range,sea.deep,sea.links)]:land;
      for(const n of adjacent){
        if(prev.has(n))continue;
        const e=entry(n);
        if(!e.allowed||e.hostile&&!attack)continue;
        if(e.hostile&&stance==='raid'&&n!==to&&state.cities[n]&&!state.cities[n].ruins)continue;
        prev.set(n,x);
        if(n===to){const path=[n];let c=x;while(c){path.unshift(c);c=prev.get(c);}return path;}
        q.push(n);
      }
    }
    return null;
  };
  return search(false)||(canEmbark(state,civId)?search(true):null);
}

/* ---------- application ---------- */
export function pay(state, civId, cost) { const s = state.resources[civId]; for (const [k, v] of Object.entries(cost)) s[k] = (s[k] || 0) - v; }

function copyStrikeClocks(to,from){for(const k of ['lastBarrageTurn','lastDroneTurn','lastStrikeTurn'])if(from?.[k]!=null)to[k]=Math.max(to[k]??-1,from[k]);}
export function applyOrder(state, o, ctx) {
  const civ = state.civilizations[o.civId];
  // Resolve the automatic candidate BEFORE deducting its price. A null-candidate
  // legacy order must not pay for one candidate and then hire a cheaper one.
  if(o.type==='seek_great_person'&&o.candidate==null){
    const pick=bestCandidate(state,o.civId,Math.max(0,state.resources[o.civId]?.influence||0));
    if(!pick)return;o={...o,candidate:pick.serial};
  }
  // World Wonder construction owns its one-time deduction inside startWonder(),
  // which also validates the full pre-payment balance. All other ordinary orders
  // use the shared payment path; transform charges in applyTransformation().
  if(o.type==='modernize' && validateOrder(o,state,[])!==true) return;
  const company = o.type === 'hire_company' ? companyOffer(state, o.civId) : null; // priced before the gold leaves
  const paidCost = o.type !== 'transform' && o.type !== 'build_wonder' ? orderCost(state,o) : null;
  if (paidCost) pay(state,o.civId,paidCost);
  switch (o.type) {
    case 'modernize': {
      if(applyModernization(state,o.civId,o.refitId))ctx.news?.({kind:'military',text:`${civ.displayName} completes ${MODERNIZATION_BY_ID[o.refitId].name}.`,civIds:[o.civId],importance:civ.isPlayer?2:1});
      break;
    }
    case 'research': {
      const R = state.research[o.civId];
      if (o.path) { const p = researchPath(state, o.civId, o.techId); setResearch(R, p[0]); R.queue = p.slice(1); }
      else { setResearch(R, o.techId); R.queue = []; }
      break;
    }
    case 'set_faith': {
      if (civ.faith) { civ.faithChangedTurn = state.turn; const LD = state.lawsAndDecisions[o.civId]; LD.active = (LD.active || []).filter(x => x.id !== 'faith_upheaval'); LD.active.push({ id: 'faith_upheaval', until: state.turn + 10 }); }
      else civ.faithChangedTurn = state.turn;
      civ.faith = o.faithId;
      { const cap = state.territories[civ.capitalId]; if (cap && !(cap.holy && cap.holy === cap.faith)) shiftFaith(cap, o.faithId, 0.55); } // a holy site keeps its faith; R07: the court converts, the city follows over time
      ctx.news({ kind: 'faith', text: `${civ.displayName} embrace${civ.isPlayer ? '' : 's'} ${FAITH_BY_ID[o.faithId].name} as the faith of the realm.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 1 });
      break;
    }
    case 'set_tactic': state.armies[o.armyId].tactic = o.tactic; if (state.civilizations[o.civId]?.isPlayer) delete state.armies[o.armyId].battlePlan; break;
    case 'set_ideology': {
      if (civ.ideology) { const LD = state.lawsAndDecisions[o.civId]; LD.active = (LD.active || []).filter(x => x.id !== 'faith_upheaval'); LD.active.push({ id: 'faith_upheaval', until: state.turn + 6 }); }
      civ.ideology = o.ideologyId; civ.ideologyTurn = state.turn;
      ctx.news({ kind: 'ideology', text: `${civ.displayName} embrace${civ.isPlayer ? '' : 's'} ${IDEOLOGY_BY_ID[o.ideologyId].name}.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 1 });
      break;
    }
    case 'set_bomb_target': civ.bombTarget = o.territoryId ?? null; if(o.territoryId)civ.airMission='bombing'; break;
    case 'found_org': {
      state.organisations ??= {}; state.meta.nextIds.org = (state.meta.nextIds.org || 0) + 1;
      const id = `org-${state.meta.nextIds.org}`;
      state.organisations[id] = { id, kind: o.kind, name: o.name || (o.kind === 'world' ? 'World Assembly' : `${civ.displayName} ${ORG.kinds[o.kind].name}`), founder: o.civId, members: [o.civId], founded: state.turn };
      ctx.news({ kind: 'diplomacy', text: `${civ.displayName} found${civ.isPlayer ? '' : 's'} the ${state.organisations[id].name}.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 2, public: true });
      break;
    }
    case 'join_org': { const g = state.organisations[o.orgId]; g.members.push(o.civId); ctx.news({ kind: 'diplomacy', text: `${civ.displayName} join${civ.isPlayer ? '' : 's'} the ${g.name}.`, civIds: [civ.id, ...g.members], importance: civ.isPlayer || g.members.includes(state.playerCivilizationId) ? 2 : 0, public: true }); break; }
    case 'leave_org': { const g = state.organisations[o.orgId]; g.members = g.members.filter(x => x !== o.civId); if (!g.members.length) delete state.organisations[o.orgId]; else if (g.founder === o.civId) g.founder = g.members[0]; break; }
    case 'build_missiles': { const q = seriesOffer(state, o.civId, o.kind); store(state, o.civId, o.kind, q.count); break; }
    case 'hire_company': {
      if (!company || !hireCompany(state, o.civId, company, ctx.spawnArmy)) break;
      ctx.news({ kind: 'recruited', text: `${civ.displayName} pays for hired troops (${company.name}): ${company.count} × ${UNIT_BY_ID[company.unitId].name} march in, already seasoned.`, civIds: [civ.id], territoryId: civ.capitalId, importance: civ.isPlayer ? 2 : 0 });
      break;
    }
    case 'set_tax': setTax(state, o.civId, o.kind || 'land', o.rate); break;
    case 'set_tax_exemption': setExemption(state, o.civId, o.exemptionId, !!o.on); break;
    case 'set_programme': setProgramme(state, o.civId, o.programmeId, o.level); break;
    case 'rush_work': rushWork(state, o.territoryId); break;
    case 'rush_wonder': rushWonder(state, o.civId, o.wonderId); break;
    case 'take_loan': {const gross=grossGoldPerTurn(state,o.civId);takeLoan(state,o.civId,Math.round(o.amount),gross);refreshFinancialPressure(state,o.civId,gross,ctx.news);break;}
    case 'repay_loan': applyRepayment(civ,paidCost.gold,o.kind);refreshFinancialPressure(state,o.civId,grossGoldPerTurn(state,o.civId),ctx.news);break;
    case 'set_government': { const oldGov = civ.government; const founding=state.turn===0&&civ.isPlayer&&!civ.foundingGovernmentChosen; civ.government = o.govId; civ.governmentEra = civ.eraId; if(founding)civ.foundingGovernmentChosen=true;else{civ.lastGovernmentChangeTurn = state.turn; civ.stability = Math.max(0, civ.stability - 10); addStabilityModifier(state, o.civId, { id: 'government_change', label: 'Change of government', amount: -10, turns: 5, fade: true });} // R06: lasts, fading over 5 turns
      const moved = remapCouncilOnGovernmentChange(state, o.civId, oldGov, o.govId); // R03: unique seats follow the new constitution
      governmentChanged(state, o.civId, oldGov, o.govId, founding); // the seat, and what the old order does about it (succession.js)
      lapseInvalidLaws(state, o.civId, ctx.news); // R04: laws reserved to the old government lapse
      if (civ.isPlayer && moved.length) ctx.news({ kind: 'government', text: `The new government reorganizes the council: ${moved.map(m => `${state.greatPeople[m.gpId]?.name} ${m.to ? `becomes ${councilSeatTitle(state, o.civId, m.to)}` : 'returns to the reserve'}`).join('; ')}.`, civIds: [civ.id], importance: 1 }); }
      if (!civ.isTribe) ctx.news({ kind: 'government', text: `${civ.displayName} adopts ${GOVERNMENT_BY_ID[o.govId].name}.`, civIds: [civ.id], importance: civ.isPlayer ? 2 : 1 }); break;
    case 'toggle_law': applyLawToggle(state, o.civId, o.lawId, !!o.on); break;
    case 'integrate': { const t = state.territories[o.territoryId]; t.integration = Math.min(100, (t.integration ?? 100) + IC.integrateStep); break; }
    case 'seek_great_person': {
      const gp=ctx.spawnGreatPerson(o.civId,o.candidate??null,!!o.appointment);
      if(o.appointment&&gp){
        const {kind,id}=o.appointment;
        if(kind==='council')assignCouncilSeat(state,o.civId,id,gp.id);
        else assignGreatPerson(state,{civId:o.civId,gpId:gp.id,role:kind,targetId:id});
      }
      break;
    }
    case 'canal_passage': setPassage(state, o.civId, o.canalId, o.policy, ctx.news); break;
    case 'set_gp_automation': civ.gpAutomation = !!o.enabled; break;
    case 'set_governor_choice': civ.leaderPicksGovernors = !!o.enabled; if (o.enabled) appointGovernors(state, o.civId); break;
    case 'decision': {
      const d = DECISION_BY_ID[o.decisionId]; const LD = state.lawsAndDecisions[o.civId];
      LD.lastUsed = LD.lastUsed || {}; LD.lastUsed[d.id] = state.turn;
      if (d.turns) { LD.active = (LD.active || []).filter(x => x.until > state.turn && x.id !== d.id); LD.active.push({ id: d.id, until: state.turn + shortDuration(state, d.turns) }); }
      if (d.adoptWays && civ.assimilation?.people) { civ.adoptedPeoples = [...(civ.adoptedPeoples || []), civ.assimilation.people];
        ctx.news({ kind: 'transformation', text: `${civ.displayName} adopt the ways of the ${civ.assimilation.people}. A new Nation Path opens.`, civIds: [civ.id], importance: 3 }); }
      if (d.levies) ctx.raiseLevies(o.civId, shortDuration(state, d.turns));
      if (d.deterrent) { civ.nuclear = true; ctx.news({ kind: 'diplomacy', text: `${civ.displayName} now hold${civ.isPlayer ? '' : 's'} a nuclear deterrent.`, civIds: [civ.id], importance: 3, public: true }); }
      if (d.instant?.manpowerPct) { let pop = 0; for (const t of Object.values(state.territories)) if (t.owner === o.civId) pop += t.pop; state.resources[o.civId].manpower += pop * BALANCE.manpowerCapShare * manpowerFactorForCiv(state, o.civId) * d.instant.manpowerPct / 100; }
      for (const r of ['wood', 'stone', 'food', 'gold']) if (d.instant?.[r]) state.resources[o.civId][r] += Math.round(d.instant[r] * (d.scaleByEra ? eraScale(state, o.civId) : 1));
      if (d.project && !d.special) applyProjectSpecial(state, o.civId, d, ctx.news); // R04b: record the great work
      if (d.special) applyDecisionSpecial(state, o.civId, d, ctx.news);
      if (civ.isPlayer) ctx.news({ kind: 'decision', text: `${civ.displayName} proclaims: ${d.name}.`, civIds: [civ.id], importance: 2 });
      break;
    }
    case 'transform': { const { oldName, newName } = applyTransformation(state, o.civId, o.nodeId);
      ctx.news({ kind: 'transformation', text: `${oldName} becomes ${newName}.`, civIds: [o.civId], importance: 3 }); break; }
    case 'settle': {
      const t = state.territories[o.territoryId];
      t.owner = o.civId; t.cultureId = cultureOfCiv(civ, terr(o.territoryId)); t.integration = 100; t.unsettledYears = 0; t.automation = !civ.isPlayer;
      if (!state.cities[o.territoryId]) createCity(state, o.territoryId, 1);
      else { const c = state.cities[o.territoryId]; if (c.ruins) { c.ruins = false; c.level = 1; c.buildings = []; } }
      setGarrison(state.cities[o.territoryId], { militia: 1 });
      if (terr(o.territoryId).adj.some(n => state.territories[n].owner === o.civId && state.territories[n].colony)) t.colony = o.civId; // settling out from a colony
      ctx.news({ kind: 'settle', text: `${civ.displayName} settles ${terr(o.territoryId).name}.`, civIds: [o.civId], territoryId: o.territoryId, importance: civ.isPlayer ? 2 : 0 });
      break;
    }
    case 'colonize': {
      const t = state.territories[o.territoryId];
      t.owner = o.civId; t.cultureId = cultureOfCiv(civ, terr(o.territoryId)); t.integration = 100; t.unsettledYears = 0; t.automation = !civ.isPlayer; t.colony = o.civId;
      if (civ.faith) setFaithWhole(t, civ.faith); // settlers bring their faith
      if (!state.cities[o.territoryId]) createCity(state, o.territoryId, 1);
      else { const c = state.cities[o.territoryId]; if (c.ruins) { c.ruins = false; c.level = 1; c.buildings = []; } }
      setGarrison(state.cities[o.territoryId], { militia: 1 });
      ctx.news({ kind: 'settle', text: `${civ.displayName} found${civ.isPlayer ? '' : 's'} a colony at ${terr(o.territoryId).name}.`, civIds: [o.civId], territoryId: o.territoryId, importance: civ.isPlayer ? 3 : 1 });
      break;
    }
    case 'charter_colony': ctx.charterColony(o.civId, o.territoryId); break;
    case 'build_rail': state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'rail', id: 'rail', yearsLeft: RAIL.years, totalYears: RAIL.years }); break;
    case 'create_front': {
      state.fronts ??= {}; state.meta.nextIds.front = (state.meta.nextIds.front || 0) + 1;
      const id = `front-${state.meta.nextIds.front}`;
      state.fronts[id] = { id, owner: o.civId, enemy: o.enemyCivId, armies: [...o.armyIds], sectorAnchor: state.armies[o.armyIds[0]]?.territoryId, stance: o.stance, delegated: !!o.delegated, name: o.name || frontName(state, o.civId), ...(o.objectiveId ? { objectiveId: o.objectiveId } : {}) };
      for(const aid of o.armyIds){const a=state.armies[aid];if(a.order&&a.order.stance!=='retreat'&&!committedContact(state,a))a.order=null;}
      break;
    }
    case 'attach_air_group': { const a=state.armies[o.armyId]; if(o.frontId==null)delete a.supportFrontId;else a.supportFrontId=o.frontId;break; }
    case 'set_front': { const f = state.fronts[o.frontId]; if (state.civilizations[o.civId]?.isPlayer && (o.stance || o.addArmyIds?.length)) f.delegated = false; if (o.stance) f.stance = o.stance; if ('objectiveId' in o) { if (o.objectiveId) f.objectiveId = o.objectiveId; else delete f.objectiveId; } for (const id of o.addArmyIds || []) if (!f.armies.includes(id)) {f.armies.push(id);const a=state.armies[id];if(a?.order&&a.order.stance!=='retreat'&&!committedContact(state,a))a.order=null;} for (const id of o.removeArmyIds || []) releaseFrontMember(state,f,id); break; }
    case 'disband_front': { releaseFrontCommander(state,state.fronts[o.frontId]); for (const x of [...state.fronts[o.frontId].armies]) releaseFrontMember(state,state.fronts[o.frontId],x); delete state.fronts[o.frontId]; for(const a of Object.values(state.armies))if(a.supportFrontId===o.frontId)delete a.supportFrontId; break; }
    case 'build_road': state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'road', id: 'road', yearsLeft: ROAD.years, totalYears: ROAD.years }); break;
    case 'siege_plan': state.cities[o.territoryId].siege.plan = o.plan; break;
    case 'siege_work': applySiegeWork(state, o.civId, o.territoryId, o.workId); break;
    case 'siege_answer': ctx.siegeAnswer(o.civId, o.territoryId, o.answerId); break;
    case 'assault': state.armies[o.armyId].order = { ...state.armies[o.armyId].order, assault: true }; break;
    case 'build': state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'building', id: o.buildingId, yearsLeft: BUILDING_BY_ID[o.buildingId].years, totalYears: BUILDING_BY_ID[o.buildingId].years }); break;
    case 'cancel_queue': { const q = state.production[o.territoryId].queue; const i = q.findIndex(x => x.qid === o.qid); if (i < 0) break; const item = q.splice(i, 1)[0];
      const refund = item.kind === 'rail' ? priced(state, o.civId, RAIL.cost) : item.kind === 'road' ? priced(state, o.civId, ROAD.cost) : item.kind === 'building' ? buildingCostFor(state, o.civId, item.id, o.territoryId) : item.kind === 'upgrade' ? priced(state, o.civId, CITY_LEVELS.find(c => c.level === item.level)?.cost || {}) : unitCost(state, o.civId, item.id);
      if(item.kind==='unit'){const paid=item.paidCost||Object.fromEntries(Object.entries(refund).map(([k,v])=>[k,v*(item.count||1)]));for(const [k,v] of Object.entries(paid))if(k!=='manpower')state.resources[o.civId][k]=(state.resources[o.civId][k]||0)+Math.floor(v*.5);state.resources[o.civId].manpower=(state.resources[o.civId].manpower||0)+(paid.manpower??unitManpower(item.id)*(item.count||1));}
      else for (const [k, v] of Object.entries(refund)) state.resources[o.civId][k] += Math.floor(v * (item.count || 1) * 0.5); break; }
    case 'upgrade_city': { const n = CITY_LEVELS.find(c => c.level === state.cities[o.territoryId].level + 1);
      state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'upgrade', id: 'city_level', level: n.level, yearsLeft: 20, totalYears: 20 }); break; }
    case 'recruit': {
      const u = UNIT_BY_ID[o.unitId];
      if (u.years === 0) { addToGarrison(state.cities[o.territoryId], o.unitId, o.count || 1); if(o.toArmyId)attachTrainedRecruits(state,o.civId,o.territoryId,o.toArmyId,o.unitId,o.count||1); }
      else state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'unit', id: o.unitId, count: o.count || 1, yearsLeft: militaryProductionWork(u,o.count||1), totalYears: militaryProductionWork(u,o.count||1), paidCost, recruitOwner:o.civId, ...(o.toArmyId?{toArmyId:o.toArmyId}:{}) });
      break;
    }
    case 'upgrade_units': {
      const units = o.armyId ? state.armies[o.armyId].units : state.cities[o.territoryId].garrison;
      const to = upgradeTarget(state, o.civId, o.unitId).id; const n = Math.min(units[o.unitId], o.count || Infinity);
      if (o.armyId) transferArmyUnitProgression(state.armies[o.armyId], o.unitId, to, n);
      else { const city = state.cities[o.territoryId], was = takeFromGarrison(city, o.unitId, n); addToGarrison(city, to, n, was.hp, was.xp); }
      break;
    }
    case 'rebuild_ruins': { const c = state.cities[o.territoryId]; c.ruins = false; c.level = 1; c.buildings = []; c.damage = 0; c.foodStore = 20; c.garrison = c.garrison || {}; break; }
    case 'form_army': {
      const _hp = {}, _xp = {}, _rk = cityStartRank(state, o.territoryId);
      for (const [u, n] of Object.entries(o.units)) { const was = takeFromGarrison(state.cities[o.territoryId], u, n); _hp[u] = was.hp; if (was.xp || _rk) _xp[u] = Math.max(was.xp, _rk); }
      const id = `army-${String(state.meta.nextIds.army++).padStart(4, '0')}`;
      const fleet = isFleet({units:o.units}),air=isAirGroup({units:o.units}),drones=isDroneGroup({units:o.units});
      const count = Object.values(state.armies).filter(a => a.owner === o.civId && isFleet(a) === fleet && isAirGroup(a)===air && isDroneGroup(a)===drones).length + 1;
      const _eq = cityEquipTier(state, o.civId, o.territoryId); state.armies[id] = { id, owner: o.civId, territoryId: o.territoryId, units: { ...o.units }, hp: _hp, xp: _xp, equip: { w: _eq, a: _eq }, generalId: null, order: null, name: o.name || (fleet ? `Fleet ${count}` : drones ? `Drone Group ${count}` : air ? `Air Group ${count}` : `Army ${count}`) };
      copyStrikeClocks(state.armies[id],state.cities[o.territoryId]);
      break;
    }
    case 'reinforce_army': {
      const a=state.armies[o.armyId],from=takeFromGarrison(state.cities[a.territoryId],o.unitId,o.count);
      addToArmy(a,o.unitId,o.count,from.hp,from.xp);copyStrikeClocks(a,state.cities[a.territoryId]);
      break;
    }
    case 'garrison_army': { const a = state.armies[o.armyId]; copyStrikeClocks(state.cities[a.territoryId],a);for (const [u, n] of Object.entries(a.units)) addToGarrison(state.cities[a.territoryId], u, n, a.hp?.[u] ?? 1, a.xp?.[u] ?? 0); releaseGeneral(state, a); delete state.armies[o.armyId]; break; }
    case 'split_army': {
      const a = state.armies[o.armyId];
      const req = o.units || {};
      for (const [u, n] of Object.entries(req)) { a.units[u] -= n; if (a.units[u] <= 0) delete a.units[u]; }
      const id = `army-${String(state.meta.nextIds.army++).padStart(4, '0')}`;
      const count = Object.values(state.armies).filter(x => x.owner === o.civId && !isFleet(x)).length + 1;
      const _hp = Object.fromEntries(Object.keys(req).map(k => [k, a.hp?.[k] ?? 1]));
      const _xp = {}; for (const k of Object.keys(req)) if (a.xp?.[k]) _xp[k] = a.xp[k];
      const _eq = { w: a.equip?.w || 0, a: a.equip?.a || 0 };
      let genId = null;
      if (o.juniorId && (a.juniorIds || []).includes(o.juniorId) && state.greatPeople?.[o.juniorId]?.alive) {
        a.juniorIds = a.juniorIds.filter(x => x !== o.juniorId);
        genId = o.juniorId;
        state.greatPeople[genId].role = 'general';
        state.greatPeople[genId].assignment = id;
      }
      state.armies[id] = { id, owner: o.civId, territoryId: a.territoryId, units: { ...req }, hp: _hp, xp: _xp, equip: _eq, generalId: genId, juniorIds: [], order: null, name: (typeof o.name === 'string' && o.name.trim()) ? o.name.trim().slice(0, 32) : `${a.name.slice(0, 20)} Det. ${count}` };
      copyStrikeClocks(state.armies[id],a);
      break;
    }
    case 'reinforce_engagement':
    case 'merge_armies': joinFormations(state,o,ctx); break;
    case 'disband': { const a = state.armies[o.armyId]; const mp = Object.entries(a.units || {}).reduce((sum,[u,n]) => sum + n * unitManpower(u) * Math.max(0, Math.min(1, a.hp?.[u] ?? 1)), 0) * 0.5; state.resources[o.civId].manpower += mp; detachFrontOrder(state,a); releaseGeneral(state, a); delete state.armies[o.armyId]; break; }
    case 'army_stop': { const a = state.armies[o.armyId]; if (civ.isPlayer) {a.automationOverride=false;reclaimArmyCommand(state,a);} detachFrontOrder(state,a); a.order = null; break; }
    case 'army_move': { const a=state.armies[o.armyId]; if(civ.isPlayer&&!o.delegatedCommand){a.automationOverride=false;reclaimArmyCommand(state,a);} if(!o.delegatedCommand||o.stance==='retreat')detachFrontOrder(state,a); a.order = movementOrder({...o,fate:o.fate||'occupy'},o.delegatedCommand?{delegatedCommand:true}:{}); break; }
    case 'assign_gp': assignGreatPerson(state, o); break;
    case 'set_army_auto': { const a=state.armies[o.armyId]; if(civ.isPlayer){a.automationOverride=o.inherit?null:!!o.enabled;} if(o.enabled&&formationLed(state,a)){ a.auto=true; a.battleControl='delegate'; } else { reclaimArmyCommand(state,a); } break; }
    case 'set_automation': { const t = state.territories[o.territoryId]; if(civ.isPlayer)t.automationOverride=o.inherit?null:!!o.enabled; t.automation = !!o.enabled; if(!t.automation && civ.isPlayer)cancelTerritoryAutomationRequests(state,o.civId,t.id); if (o.priorities) t.priorities = { ...o.priorities }; break; }
    case 'rename': {
      if (o.kind === 'civ' && o.id === o.civId) civ.displayName = o.name.trim();
      if (o.kind === 'city' && ownsT(state, o.civId, o.id)) state.cities[o.id].name = o.name.trim();
      if (o.kind === 'army' && state.armies[o.id]?.owner === o.civId) state.armies[o.id].name = o.name.trim();
      if (o.kind === 'gp' && state.greatPeople[o.id]?.civId === o.civId) {const g=state.greatPeople[o.id];g.portraitName??=g.name;g.name=o.name.trim();}
      if (o.kind === 'front' && state.fronts?.[o.id]?.owner === o.civId) state.fronts[o.id].name = o.name.trim();
      if (o.kind === 'org' && state.organisations?.[o.id]?.members?.includes(o.civId)) state.organisations[o.id].name = o.name.trim();
      break;
    }
    case 'customize_banner': {
      if (o.colorHex && /^#[0-9a-fA-F]{6}$/.test(o.colorHex)) {
        const r = parseInt(o.colorHex.slice(1, 3), 16) / 255;
        const g = parseInt(o.colorHex.slice(3, 5), 16) / 255;
        const b = parseInt(o.colorHex.slice(5, 7), 16) / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
        const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
        const h = !d ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
        civ.color = { h: Math.round((h + 360) % 360), s: Math.round(sat * 100), l: Math.round(l * 100) };
      }
      if (typeof o.flagDescription === 'string') civ.flagDescription = o.flagDescription.trim();
      civ.customBanner = true;
      break;
    }
    case 'build_wonder': startWonder(state, o.civId, o.territoryId, o.wonderId, ctx.news); break;
    case 'resolve_event': applyEventChoice(state, o.civId, o.eventId, o.choiceIdx, ctx.news); break;
    case 'assign_council': assignCouncilSeat(state, o.civId, o.seatId, o.gpId || null); break;
    case 'promote_officer': {
      promoteVeteranFromArmy(state, o.civId, o.armyId, ctx.news);
      break;
    }
    case 'rearm_army': {
      const a = state.armies[o.armyId];
      if (a && a.owner === o.civId) {
        const tier = cityEquipTier(state, o.civId, a.territoryId);
        a.equip = { w: Math.max(a.equip?.w || 0, tier), a: Math.max(a.equip?.a || 0, tier) };
      }
      break;
    }
    case 'peace_deal': ctx.peaceDeal(o); break;
    case 'covert_op': ctx.covertOp(o); break;
    case 'diplomacy': ctx.diplomacy(o); break;
    case 'accept_offer': case 'decline_offer': ctx.offer(o); break;
    default: if (TOWN_ORDERS[o.type] != null) applyTownOrder(state, o, ctx); else if (FUTURE_ORDERS[o.type] != null) applyFuture(state, o, ctx);
  }
}

export { releaseGeneral };
/** Only a living, assigned commander may continue delegated operations. */
export function delegatedCommandActive(state, army) {
  const gp=state.greatPeople?.[army?.generalId];
  if(!army?.auto)return false;
  return !!(gp?.alive&&gp.civId===army.owner&&gp.role==='general'&&gp.assignment===army.id)||(!gp?.alive&&officeCommands(state,army));
}
/** Manual commands take precedence over delegated front orders. */
export function reclaimArmyCommand(state, army) {
  army.auto = false;
  cancelArmyAutomationRequests(state,army.owner,army.id);
  army.battleControl = 'command';
  if(army.order?.delegatedCommand&&army.order.stance!=='retreat')army.order=null;
  for (const f of Object.values(state.fronts || {})) if(f.delegated && f.owner===army.owner && f.armies.includes(army.id)) releaseFrontMember(state,f,army.id);
}
export function assignGreatPerson(state, o) {
  const gp = state.greatPeople[o.gpId];
  if(o.role==='junior_commander')return assignJuniorCommander(state,o.civId,o.targetId,o.gpId);
  // clear previous role
  if(gp.role==='front_commander'&&state.fronts?.[gp.assignment]?.commanderId===gp.id)delete state.fronts[gp.assignment].commanderId;
  if(gp.role==='junior_commander'){const old=state.armies?.[gp.assignment];if(old)old.juniorIds=(old.juniorIds||[]).filter(id=>id!==gp.id);}
  if (gp.role === 'governor' && state.territories[gp.assignment]?.governorId === gp.id) { const old = state.territories[gp.assignment]; old.governorId = null; if (state.civilizations[old.owner]?.isPlayer) {old.automation = false;cancelTerritoryAutomationRequests(state,old.owner,old.id);} }
  if (gp.role === 'general' && state.armies[gp.assignment]?.generalId === gp.id) { const old=state.armies[gp.assignment]; old.generalId=null; if(state.civilizations[old.owner]?.isPlayer) reclaimArmyCommand(state,old); }
  if (gp.role === 'leader' && state.civilizations[gp.civId].leaderGpId === gp.id) state.civilizations[gp.civId].leaderGpId = null;
  if (gp.role === 'council') { const c = state.councils?.[gp.civId]; if (c && c[gp.assignment] === gp.id) {delete c[gp.assignment];cancelSeatAutomationRequests(state,gp.civId,gp.assignment);} } // R02: a seat no longer points at someone who left it
  gp.role = o.role; gp.assignment = null;
  if(o.role==='front_commander'){const front=state.fronts[o.targetId];releaseFrontCommander(state,front);front.commanderId=gp.id;gp.role='front_commander';gp.assignment=front.id;}
  if (o.role === 'clergy') gp.assignment = o.targetId || state.civilizations[gp.civId]?.capitalId || null;
  if (o.role === 'governor') { const t = state.territories[o.targetId]; if(t.governorId!==gp.id)cancelTerritoryAutomationRequests(state,gp.civId,t.id); if (t.governorId && state.greatPeople[t.governorId]) { state.greatPeople[t.governorId].role = 'none'; state.greatPeople[t.governorId].assignment = null; } t.governorId = gp.id; t.automation = true; gp.assignment = o.targetId; }
  if (o.role === 'general') { const a = state.armies[o.targetId]; if(a.generalId!==gp.id)cancelArmyAutomationRequests(state,gp.civId,a.id); if (a.generalId && state.greatPeople[a.generalId]) { state.greatPeople[a.generalId].role = 'none'; state.greatPeople[a.generalId].assignment = null; } a.generalId = gp.id; a.auto=state.civilizations[a.owner]?.isPlayer ? !!(a.automationOverride ?? state.civilizations[a.owner]?.automationPolicy?.military ?? a.auto) : true; a.battleControl=a.auto?'delegate':'command'; gp.assignment = o.targetId; }
  if (o.role === 'leader') { const civ = state.civilizations[gp.civId]; if (civ.leaderGpId && state.greatPeople[civ.leaderGpId]) { state.greatPeople[civ.leaderGpId].role = 'none'; state.greatPeople[civ.leaderGpId].assignment = null; } civ.leaderGpId = gp.id; gp.assignment = gp.civId; }
}

/** An offensive objective: any territory of the front's enemy. */
function objectiveCheck(state, civId, enemyId, tid) {
  if (!knows(state, civId, FRONT.tech) || !knows(state, civId, FRONT.offensiveTech)) return 'An objective requires Total War';
  return state.territories[tid]?.owner === enemyId ? true : 'Choose a territory of the nation this front faces';
}
/** Owned colony territories land-connected to tid (one overseas cluster). */
export const frontOf = (state, armyId) => Object.values(state.fronts || {}).find(f => f.armies.includes(armyId)) || null;
export function colonyCluster(state, civId, tid) {
  const seen = new Set([tid]); const q = [tid];
  while (q.length) { const x = q.shift(); for (const n of terr(x).adj) { const t = state.territories[n]; if (!seen.has(n) && t.owner === civId && t.colony) { seen.add(n); q.push(n); } } }
  return [...seen];
}
export function nextQid(state) { state.meta.nextIds.q = (state.meta.nextIds.q || 0) + 1; return `q${state.meta.nextIds.q}`; }

/** R02: recruiting from the talent pool. The price rises gently with people in service and with the candidate's tier. */
export function greatPersonCost(state, civId, serial = null) {
  return recruitCost(state, civId, serial);
}

registerOrderApi({ validateOrder, applyOrder, orderCost, pay });

registerSeat(assignGreatPerson);
