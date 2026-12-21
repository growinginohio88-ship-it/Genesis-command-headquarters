import { loseAirframes, loseGarrisonWings } from './air_attrition.js';
import { domainSideHeld, domainConflict, latestDomainReport, sameDomainReport, holdDomainOperation, pruneDomainOperations } from './domain_battle_control.js';
import { battleFormationSnapshot } from './battle_formation_snapshot.js';
import { militaryProductionSpeed, airRoleProfile, navalCompositionModifier, airBaseReadiness, aircraftPerWing, navalRole } from './military_industry.js';
import { advanceCorruption,corruptionEffects,corruptionScandal } from './corruption.js';
import { stabilityBreakdown } from './administration.js';
import { applyVictoryCheck, victoryRace } from './victory.js';
import { townsOnCapture, townsOnRaid, governTowns } from './towns.js';
import { advanceReligion, runReligiousAction, religiousUnity, ensureReligionState, religionPressure, updateFaithHeads, aiReligionR07 } from './religion.js';
import { AIR_MISSIONS, INDUSTRIAL_DOCTRINES, isDroneUnit, airMissionCombatMultipliers, setAirMission, setIndustrialDoctrine, preferredLandDoctrine, landDoctrineScore } from './warfare_24.js';
import { AI_ARCHETYPES } from '../data/ai_profiles.js';
import { recordBattleStats, promoteJuniorIfGeneralLost, staffAiCommands, staffFrontCommands, releaseFrontCommander, frontSectorAssignment, frontCommandMultiplier } from './command_structure.js';
import { GOLD_SKILLS, updateWarDepthTurn, addBattleWarExhaustion, archiveFallenHero, isArmyInSupply, refreshArmySupply } from './war_depth.js';
import { applyCombatOutcome, advanceCombatReadiness, advanceFrontOperations, combatReadinessMultiplier, withdrawalCapabilityForArmy, engagementShouldCollapse, airCombatLossShare, engagementPhaseIntensity, sharedCombatProfile, combatPhases, domainForceProfile, domainPhaseModifier, battleTempo, battleDurationLabel, battleRound, phaseStage, assessEngagement, commanderSkill } from './combat_operations.js';
import { prepareBattleRound, clearBattleRound, phaseArmyMultiplier, generalsWithdraw, engagementControlOf, withdrawalTerms, recordWithdrawal, averageMorale, logBattleRound } from './battle_command.js';
import { ROUGH, OVERMATCH } from '../data/combat.js';
import { platformClassOf, modernizationEffects, airSuperiorityCap, airDefenseAdjustedPower, orbitalSupremacyCap, orbitalSupremacyMultipliers, modernizationOrbitalPower, modernizationOrbitalPowerPct } from './modernization.js';
import { carrierAirPower, applyCarrierAirLoss, recoverCarrierAirWing } from './carrier_air_warfare.js';
import { advancePiracy } from './piracy.js';
import { buildFieldWork, quoteFieldWork, FIELD_WORK_BY_ID } from './field_works.js';
import { setGalacticDoctrine, resolveOrbitalEngagements, orbitalPower, orbitalFleetPower } from './galactic_war.js';
import { runCouncilAutomation, councilAutomationSkill } from './council_auto.js';
import { authorizeAutomationOrder, automationCategory } from './automation_approval.js';
import { purchaseStrategic } from './resource_market.js';
import { advanceGovernance } from './governance.js';
import { tickReparations, executePeaceDeal } from './peace.js';
import { offerExpiresTurn, isOfferExpired } from './diplomacy_offers.js';
/**
 * Turn systems plugged into the approved GameCore pipeline (baseline §3, steps 4–11, 13).
 * Every system mutates only the working state GameCore hands it.
 */
import { difficultyOf, AIR, ORG, IDEOLOGY, RAIL, FRONT, COLONY, ASSIMILATION, TACTICS, TACTIC_RULES, FEUDAL, GOVERNMENT_BY_ID, LAW_BY_ID, BALANCE, BUILDING_BY_ID, completedBuildingList, UNIT_BY_ID, TECH_BY_ID, TECHS, ERA_BY_ID, ERAS, CITY_LEVELS, GOVERNMENTS, ROAD, TRADE, SIEGE } from '../data/rules.js';
import { CULTURE_BY_ID, GREAT_PERSON_TRAITS, TRAIT_BY_ID } from '../data/cultures.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { nationalFoodCap, resolveStrategicEconomy } from './resource_flow.js';
import { medianResearchEra, researchPointsPerTurn } from './research_pace.js';
import { FAITHS, FAITH_BY_ID, FAITH_RULES, IDEOLOGY_BY_ID, REGION_FOLK } from '../data/faiths.js';
import { MAP, terr, createCity, pushNews, makeCiv, eraStartConfig } from './world.js';
import { createRng, advanceYears, advanceCalendar, toSigned, fromSigned, yearsPerTurn, yearLabel, pairKey, clamp, paceOf, hashString, civPace, civYears, paceMult } from './util.js';
import { battlePlanOf, withModsCache, homeRegion, supportOf, territoryYield, realmYield, capacity, civMods, territoryMods, knows, unitsStrength, unitCount, armySpeed, nationStability, availableBuildings, buildingReplaces, unitCost, popOf, isFleet, isAirGroup, canRebaseAirGroup, stepCost, effectiveWalls, foodStoreCap, hasHarbor, tradeCapacity, tradeAgreements , menPerUnit } from './effects.js';
import { colonyCluster, validateOrder, applyOrder, sequenceOrders, delegatedCommandActive, reclaimArmyCommand, atWar, allied, findPath, findFleetPath, friendlyPort, fleetTargetHostile as fleetTargetHostileZ, canEnter, releaseGeneral, affordable, pay, nextQid, attachTrainedRecruits } from './orders.js';
import { pointOf as seaPoint, ZONES, isZone, zonesOf, zoneOk, canSailDeep, voyageRange, voyagePath, transportFleetForVoyage, fleetNeighbors, placeName, navalZoneBlocker, activeNavalFleet, armyLiftPersonnel, usedLiftPersonnel } from './sea.js';
import { planAI, knownPower, strategicPriorities } from './ai.js';
import { willingToSettle } from './peace_policy.js';
import { executeCovertOp, espionageTurn, aiSpyChoice } from './espionage.js';
import { peopleOfLand, uniqueUnitFor } from './transform.js';
import { TRANSFORMATION_BY_ID, COLONIAL_NAMES } from '../data/transformations.js';
import { futureUpdates, techCost, onTechLearned } from './future.js';
import { enterExile, restoreFromExile } from './exile.js';
import { advanceWonders } from './wonders.js';
import { advanceHistoricalEvents } from './events.js';
import { applyArmyCasualties, grantArmyExperience, grantCommanderExperience, engagementTrainingAward, pruneEngagementTraining, reinforceArmiesFromManpower } from './military_xp.js';
import { armyAvgRank, isEncircled } from './military_xp.js';
import { countArmiesMen, countUnitsMen, breakdownCasualties, recordBattleReport } from './battle_reports.js';
import { promoteVeteranFromArmy, maxGreatPeopleCap } from './council.js';
import { aiLawChoice, aiDecisionChoice, lapseInvalidLaws } from './laws.js';
import { unrestTurn, taxGrowthPct, addStabilityModifier, REBEL_UNIT, occupationIntegration, occupationRecoveryMultiplier } from './administration.js';
import { treasuryTurn, aiTreasuryOrders } from './taxation.js';
import { withGreatPeopleIndex, seedStartingPeople, growTalent, candidateOf, careerTick, recruitCandidate, autoAppoint, aiRecruit, recordLegacy, releaseFromPost } from './great_people.js';
import { nextFromQueue, techEraAvailable, breakthroughShortfall, buildingCostFor } from './research.js';
import { learnTech } from './tech.js';
import { eraCalendarStep } from './calendar.js';
import { advanceConfiguredDisasters, casualtiesToPopulation } from './statecraft.js';
import { manpowerFactorForCiv } from './effects.js';
import { roman } from '../data/future.js';
import { isVisibleToCiv, mapSnapshot } from './intelligence.js';
import { armyPower, legacyScoreForCiv, withLegacyCache } from './legacy_score.js';
import { syncShares, shiftFaith, shareOf as faithShareOf, setFaithWhole } from './faith_shares.js';
import { SHARES } from '../data/religion_r07.js';
export { armyPower } from './legacy_score.js';

import { tacticEligibility, tacticsFor, builtTrenchLevel } from './tactics.js';
import { trenchProtectionFactor } from './field_works.js';
import { allianceEligibility, opinionOf, addOpinion, mutualOpinion, boundOpinion, opinionYear, opinionContext, resentLeader, opinionWhy } from './opinion.js';
import { noteCapture, claimsTurn, aiForgeChoice, startForge, renounceClaims } from './claims.js';
import { applyWarGoal, joinWarGoal, warGoalTurn, noteGoalCapture, settleWarGoal, goalName, goalHeld, warGoalOf } from './war_goals.js';
import { WAR_GOALS, OPINION as OPINION_RULES, CLAIMS as CLAIM_RULES } from '../data/diplomacy.js';
/* ---------- helpers ---------- */
const civIds = (s) => Object.keys(s.civilizations).filter(id => s.civilizations[id].alive);
const ownedBy = (s, civId) => Object.values(s.territories).filter(t => t.owner === civId);
/** Legacy scores and nation modifiers computed once for everything fn reads (the world must not change inside):
 *  the score update and the victory checks evaluate every nation several times a turn. */
const scoredOnce = (s, fn) => withModsCache(s, () => withLegacyCache(s, fn));
/** Each nation runs on its own era's clock (no civId → the world's leading age, for world-wide effects). */
const years = (s, civId) => civYears(s, civId);
const pace = (s, civId) => civPace(s, civId);
function rngOf(s) { const r = createRng(Number(s.rngState)); return r; }
function saveRng(s, r) { s.rngState = String(r.state()); }
// Accept both the current structured news object and the legacy positional form used by
// older simulation helpers. Normalize here so every producer reaches the same Chronicle schema.
// Immediate battle actions take place on the currently committed world turn.
const immediateBattleStates = new WeakSet();
const news = (s) => (item, text, civIds = [], importance = 0, metadata = {}) => {
  const payload = typeof item === 'string'
    ? { kind: item, text, civIds, importance, ...metadata }
    : (item && typeof item === 'object' ? item : {});
  pushNews(s, { ...payload, turn: s.turn + (immediateBattleStates.has(s) ? 0 : 1) });
};

/* ---------- 4. orders ---------- */
let REJECTED = []; // per-turn diagnostics, kept outside CampaignState (baseline §5)
function resolveOrders(s, orders) {
  const ctx = { news: news(s), diplomacy: (o) => resolveDiplomacy(s, o), covertOp: (o) => executeCovertOp(s, o.civId, o.targetCivId, o.opId, news(s), true), peaceDeal: (o) => { const target = s.civilizations[o.targetCivId]; if (target?.isPlayer) pushOffer(s, target.id, { kind: 'peace_deal', fromCivId: o.civId, deal: o.deal || {} }); else executePeaceDeal(s, o.civId, o.targetCivId, o.deal || {}, makePeace, news(s), capture); }, offer: (o) => resolveOffer(s, o), spawnGreatPerson: (civId, serial = null) => { const r = rngOf(s); spawnGreatPerson(s, civId, r, true, serial); saveRng(s, r); }, raiseLevies: (civId, turns) => raiseLevies(s, civId, turns), charterColony: (civId, tid) => charterColony(s, civId, tid) };
  REJECTED = [];
  for (const o of sequenceOrders(s, orders)) { // CEO-SEQ-001: defender first, then the higher initiative
    const ok = validateOrder(o, s, []); // revalidated against the working state just before execution
    if (ok !== true) { REJECTED.push({ orderId: o.orderId, civId: o.civId, type: o.type, reason: ok }); continue; }
    applyOrder(s, o, ctx);
  }
}

/** Cultural identity lags political/economic integration. Only occupied land is eligible;
 * settled diverse core land and old fully integrated saves are not silently converted.
 * Optional progress is keyed to the current owner and capital culture, resetting after transfer. */
export function advanceCulturalIntegration(state,t,integrationRate) {
  const civ=state.civilizations?.[t.owner], culture=state.territories?.[civ?.capitalId]?.cultureId;
  if(!culture||!t.cultureId||t.cultureId===culture||t.id===civ.capitalId){delete t.culturalIntegration;return false;}
  let record=t.culturalIntegration;
  if(record?.owner!==t.owner||record?.culture!==culture){delete t.culturalIntegration;return false;}
  if((t.integration??100)<100||t.revolt||state.cities?.[t.id]?.siege)return false;
  const step=Math.max(0,Math.min(12,4*Math.max(0,integrationRate)/BALANCE.integrationPerYear*paceMult(state)*occupationRecoveryMultiplier(state,t)));
  record.progress=Math.min(100,(Number(record.progress)||0)+step);
  if(record.progress<100)return false;
  t.cultureId=culture;delete t.culturalIntegration;return true;
}
/* ---------- 5. civilization and city updates: population, integration, stability, tribes, Great People ---------- */
function civilizationAndCityUpdates(s) {
  const y = years(s); const r = rngOf(s);
  const armyMen = new Map(); for (const a of Object.values(s.armies)) armyMen.set(`${a.territoryId}|${a.owner}`, (armyMen.get(`${a.territoryId}|${a.owner}`) || 0) + unitCount(a.units));
  const armyHere = new Set(Object.values(s.armies).map(a => a.territoryId));
  const taxGrowth = new Map();
  for (const t of Object.values(s.territories)) {
    const cap = capacity(s, t.id);
    if (t.owner) {
      const y = years(s, t.owner);
      const cm = civMods(s, t.owner); const tm = territoryMods(s, t.id);
      const city = s.cities[t.id];
      const fed = city?.siege ? (city.foodStore ?? foodStoreCap(city)) > 0 : (s.resources[t.owner]?.food ?? 0) > 0;
      let rate = fed ? BALANCE.baseGrowthPerYear + (tm.growth || 0) / 100 : -0.004;
      if (!taxGrowth.has(t.owner)) taxGrowth.set(t.owner, taxGrowthPct(s, t.owner)); // R06: high taxes slow growth
      if (rate > 0) rate *= Math.max(0, 1 + ((cm.growthPct || 0) + taxGrowth.get(t.owner)) / 100);
      const siegePenalty = city?.siege && rate > 0 ? 0.5 : 1;
      t.pop = logistic(t.pop, cap, rate * siegePenalty, y);
      if ((t.integration ?? 100) < 100 || t.culturalIntegration) {
        const garrisonPower = unitCount(s.cities[t.id]?.garrison) + (armyMen.get(`${t.id}|${t.owner}`) || 0);
        const per = BALANCE.integrationPerYear + (cm.integration || 0) + (tm.integration || 0) + Math.min(2, garrisonPower * 0.15) + (t.roads >= 2 ? RAIL.integration : t.roads > 0 ? ROAD.integration : 0);
        // Review: integration is a rate per simulated year (BALANCE.integrationPerYear), so it uses years, not the economy pace;
        // otherwise a later-era conquest settled in two or three monthly turns and occupation never mattered.
        // Ancient and Bronze turns span 5-10 years; capping the occupation clock keeps a conquest restless for about a dozen turns.
        const occupationYears = Math.min(y, BALANCE.integrationYearsCap * paceMult(s));
        const culture=s.territories[s.civilizations[t.owner].capitalId]?.cultureId;
        if((t.integration??100)<100){
          if(culture&&t.cultureId&&culture!==t.cultureId&&!t.culturalIntegration)t.culturalIntegration={owner:t.owner,culture,progress:0};
          t.integration = Math.min(100, t.integration + Math.max(0,per) * occupationYears * occupationRecoveryMultiplier(s,t));
          if (t.integration >= 100) news(s)({ kind: 'integration', text: `${terr(t.id).name} is fully integrated into ${s.civilizations[t.owner].displayName}.`, civIds: [t.owner], territoryId: t.id, importance: s.civilizations[t.owner].isPlayer ? 1 : 0 });
        }else if(advanceCulturalIntegration(s,t,per)){
          news(s)({kind:'integration',text:`${terr(t.id).name} gradually adopts the culture of ${s.civilizations[t.owner].displayName}.`,civIds:[t.owner],territoryId:t.id,importance:s.civilizations[t.owner].isPlayer?1:0});
        }
      }
      t.devastation = Math.max(0, (t.devastation || 0) - 2 * y);
      const c = s.cities[t.id];
      if (c && !c.siege && !c.ruins && !t.blockadedBy && !((t.orbitalBlockadeUntil || 0) > s.turn) && fed) { // supplied, peaceful cities may recover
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
  // Great People (R02): every nation keeps a talent pool to choose from; people in service are tied to real posts
  withGreatPeopleIndex(s, () => greatPeopleTurn(s));
  // stability
  const integrityCapacity=new Map();
  for (const id of civIds(s)) {const b=stabilityBreakdown(s,id);s.civilizations[id].stability=b.total;integrityCapacity.set(id,b.admin);}
  // Integrity is updated once per nation/turn, following the current stability calculation.
  const integrityLands=new Map();
  for(const t of Object.values(s.territories))if(t.owner){if(!integrityLands.has(t.owner))integrityLands.set(t.owner,[]);integrityLands.get(t.owner).push(t);}
  // Apply only public trade-contract scandals to established trading partners;
  // private corruption never grants foreign nations omniscient intelligence.
  for(const id of civIds(s))if(!s.civilizations[id].isTribe){
    const previous=s.civilizations[id].corruption?.lastScandal;
    advanceCorruption(s,id,integrityCapacity.get(id),civMods(s,id),integrityLands.get(id)||[],news(s));
    const sc=corruptionScandal(s,id);
    if(sc?.id==='trade'&&s.civilizations[id].corruption.lastScandal!==previous){
      for(const [key,rel] of Object.entries(s.diplomacy||{})){
        const [a,b]=key.split('|');if(!rel.trade||(a!==id&&b!==id))continue;
        const partner=a===id?b:a;
        if(s.civilizations[partner]?.alive)addOpinion(s,partner,id,'contract_scandal',-3,{cap:-12,create:false});
      }
    }
  }
  // R06: unrest, rebels and separatists, each with several counters (sim/administration.js)
  unrestTurn(s, { say: news(s), relation, declareWar, spawnArmy });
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
  advanceConfiguredDisasters(s, r, (st, id) => pace(st, id), news(s));
  // expired decisions
  for (const id of civIds(s)) { const LD = s.lawsAndDecisions[id]; if (LD?.active) LD.active = LD.active.filter(d => d.until > s.turn + 1); }
  // offers expire
  for (const id of civIds(s)) { const c = s.civilizations[id]; c.offers = (c.offers || []).filter(o => !isOfferExpired(o, s.turn)); }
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
/** Air-to-air weight of an airframe's age: industrial 1, modern 1/0.85, future 1/0.65 (OVERMATCH steps). */
export function airAgeFactor(d) {
  const gap = Math.max(0, (ERA_BY_ID[d?.era]?.index ?? 5) - 5);
  return 1 / OVERMATCH.byGap[Math.min(gap, OVERMATCH.byGap.length - 1)];
}
export function airBases(s) {
  const map = new Map(),atBase=new Map();
  const refitCache=new Map(),airRefit=civ=>{if(!refitCache.has(civ))refitCache.set(civ,modernizationEffects(s,civ).air||null);return refitCache.get(civ);};
  // Only operational, technology-legal aircraft stationed at their own base consume its sortie capacity.
  const operationalBase=(civ,id)=>{const c=s.cities?.[id];return !!(c&&!c.ruins&&!c.siege&&s.territories?.[id]?.owner===civ);};
  const countWings=(civ,units)=>Object.entries(units||{}).reduce((n,[id,c])=>{const d=UNIT_BY_ID[id];return n+(d?.air&&(!d.requires||knows(s,civ,d.requires))?Math.max(0,c):0);},0);
  for(const c of Object.values(s.cities||{})){const civ=s.territories?.[c.territoryId]?.owner;if(civ&&operationalBase(civ,c.territoryId))atBase.set(c.territoryId,countWings(civ,c.garrison));}
  for(const a of Object.values(s.armies||{}))if(operationalBase(a.owner,a.territoryId)&&(!isAirGroup(a)||canRebaseAirGroup(s,a,a.territoryId)))atBase.set(a.territoryId,(atBase.get(a.territoryId)||0)+countWings(a.owner,a.units));
  const add = (civ, id, units, carrierFleet = null, sourceArmyId = null) => {
    let fight = 0, bomb = 0, radius = 0, bradius = 0;
    const fighterBands=[],strikeBands=[],bomberBands=[];
    for (const [u,n] of Object.entries(units||{})){
      const d=UNIT_BY_ID[u];if(!d?.air||n<=0||(d.requires&&!knows(s,civ,d.requires)))continue;
      const role=airRoleProfile(d),hp=sourceArmyId?(s.armies[sourceArmyId]?.hp?.[u]??1):1;
      const fuel=Object.keys(d.fuel||{}).some(k=>s.civilizations[civ]?.shortages?.[k]) ? .65 : 1;
      const variant=uniqueUnitFor(s,civ,u),baseFactor=operationalBase(civ,id)?airBaseReadiness(s.cities?.[id],atBase.get(id)||0):0;
      const power=d.attack*n*Math.max(0,Math.min(1,hp))*fuel*baseFactor*(1+((variant?.attackPct||0)+(platformClassOf(d)==='air'?(airRefit(civ)?.atkPct||0):0))/100);
      // Air-to-air, newer airframes outclass older ones (the same age steps as technology overmatch on land).
      const age=airAgeFactor(d);
      if(role.fighter){fight+=power*role.fighter*age;radius=Math.max(radius,d.radius);fighterBands.push({power:power*role.fighter*age,radius:d.radius,unmanned:isDroneUnit(u)});}
      if(role.bomb){bomb+=power*role.bomb;bradius=Math.max(bradius,d.radius);bomberBands.push({power:power*role.bomb,radius:d.radius});}
      if(role.land||role.sea)strikeBands.push({land:power*role.land,sea:power*role.sea,radius:d.radius});
    }
    let carrierWing = null;
    if (carrierFleet) {
      carrierWing = carrierAirPower(carrierFleet.units, UNIT_BY_ID, carrierFleet.carrierAirLoss || 0, techId => knows(s, civ, techId));
      const hulls=Object.entries(carrierFleet.units||{}).filter(([id,n])=>n>0&&UNIT_BY_ID[id]?.carrierAir),sum=hulls.reduce((n,[,c])=>n+c,0);
      const readiness=sum?hulls.reduce((n,[id,c])=>n+c*Math.max(0,Math.min(1,carrierFleet.hp?.[id]??1))*(Object.keys(UNIT_BY_ID[id].fuel||{}).some(k=>s.civilizations[civ]?.shortages?.[k])?.65:1),0)/sum:0;
      // Embarked fighter bands use each legal carrier's generation. Bomber power never receives
      // the age factor; air-wing refits benefit both operational types of aircraft.
      const airFit=1+(airRefit(civ)?.atkPct||0)/100;
      for(const [uid,count] of hulls){
        const hull=UNIT_BY_ID[uid],wing=carrierAirPower({[uid]:count},UNIT_BY_ID,carrierFleet.carrierAirLoss||0,techId=>knows(s,civ,techId));
        const fighterPower=wing.fight*readiness*airFit*airAgeFactor(hull);
        const bomberPower=wing.bomb*readiness*airFit;
        fight+=fighterPower;
        if(fighterPower>0)fighterBands.push({power:fighterPower,radius:wing.radius,unmanned:false});
        if(bomberPower>0)strikeBands.push({land:bomberPower*.7,sea:bomberPower,radius:wing.bradius});
      }
      radius = Math.max(radius, carrierWing.radius);
      bradius = Math.max(bradius, carrierWing.bradius);
    }
    if (!fight && !bomb && !strikeBands.length) return;
    const p = isZone(id) ? { x: ZONES.get(id).cx, y: ZONES.get(id).cy } : { x: terr(id).lx, y: terr(id).ly };
    if (!map.has(civ)) map.set(civ, []);
    const base = { id, sourceArmyId, citySource:!sourceArmyId&&!carrierFleet, x: p.x, y: p.y, fight, bomb, radius, bradius, fighterBands, strikeBands, bomberBands, radar: 1 + Math.max(0, ...(s.cities[id]?.buildings || []).map(b => BUILDING_BY_ID[b]?.effects?.airDefence || 0)) / 100 };
    if (carrierFleet && carrierWing?.aircraft) {
      base.carrierFleetIds = [carrierFleet.id];
      base.carrierAircraft = carrierWing.aircraft;
    }
    map.get(civ).push(base);   // Radar Station ×1.5, Shield Generator ×2 (0.32 review)
  };
  for (const c of Object.values(s.cities)) { const o = s.territories[c.territoryId]?.owner; if (o && !c.ruins && !c.siege) add(o, c.territoryId, c.garrison); }
  for (const a of Object.values(s.armies)) {
    if(isAirGroup(a)&&!canRebaseAirGroup(s,a,a.territoryId))continue;
    add(a.owner, a.territoryId, a.units, null, a.id);
    if (isFleet(a)) add(a.owner, a.territoryId, {}, a);
  }
  return map;
}
/** On losing a base, evacuate to the nearest reachable operational home city.
 * If none exists, the group remains grounded (cannot project power) rather than teleporting. */
export function recoverDisplacedAirGroups(s) {
  for(const a of Object.values(s.armies||{})){
    if(!isAirGroup(a)||canRebaseAirGroup(s,a,a.territoryId))continue;
    const from=terr(a.territoryId);if(!from)continue;
    const bases=Object.values(s.cities||{}).filter(c=>canRebaseAirGroup(s,a,c.territoryId)).map(c=>({id:c.territoryId,d:Math.hypot(terr(c.territoryId).lx-from.lx,terr(c.territoryId).ly-from.ly)})).sort((x,y)=>x.d-y.d||x.id.localeCompare(y.id));
    a.order=null;
    if(bases.length)a.territoryId=bases[0].id;
  }
}
function recoverCarrierAirWings(s) {
  for (const fleet of Object.values(s.armies || {})) {
    if (!isFleet(fleet) || !(fleet.carrierAirLoss > 0)) continue;
    if (friendlyPort(s, fleet.owner)(fleet.territoryId)) recoverCarrierAirWing(fleet, 0.12);
  }
}
function effectiveAirMission(s, civId) {
  const requested = s.civilizations?.[civId]?.airMission || 'superiority';
  return requested === 'bombing' && !knows(s, civId, 'strategic_bombing') && !knows(s,civId,'total_war') ? 'superiority' : requested;
}
/** Fighter power a nation (and its allies) can put over a place. */
export function airAt(s, civId, tid, bases = AIRMAP, detail = false) {
  const p = isZone(tid) ? { x: ZONES.get(tid).cx, y: ZONES.get(tid).cy } : { x: terr(tid).lx, y: terr(tid).ly };
  let sum = 0, unmanned=0;
  for (const [owner, list] of bases) {
    if (owner !== civId && !allied(s, owner, civId)) continue;
    const mDef = AIR_MISSIONS[effectiveAirMission(s, owner)] || AIR_MISSIONS.superiority;
    for(const b of list){const distance=Math.hypot(b.x-p.x,b.y-p.y);if(!b.fight||distance>b.radius)continue;const factor=(b.id===tid?b.radar:1)*(mDef.airAtMult||1);for(const band of b.fighterBands||[{power:b.fight,radius:b.radius}])if(distance<=band.radius){sum+=band.power*factor;if(band.unmanned)unmanned+=band.power*factor;}}
  }
  return detail?{power:sum,unmanned}:sum;
}
/** Symmetric air modifiers respect each nation's currently technology-legal mission. */
/** Orbital presence in a battle: orbital craft (strengthened by shielded hulls) plus satellites and
 *  command networks from refits. */
export function orbitalPresence(s, civId) {
  const craft=knows(s,civId,'orbital_mechanics')?orbitalPower(s,civId):0;
  return craft*(1+modernizationOrbitalPowerPct(s,civId)/100)+modernizationOrbitalPower(s,civId);
}
/** The second sky: orbital supremacy between two nations, a bounded bonus like air superiority. */
export function orbitalSkyMults(s, a, b) {
  const pa = orbitalPresence(s, a), pb = orbitalPresence(s, b);
  return { ...orbitalSupremacyMultipliers(pa, pb, orbitalSupremacyCap(s, a), orbitalSupremacyCap(s, b)), attackerPower: Math.round(pa), defenderPower: Math.round(pb) };
}
function airCombatMults(s, tid, a, b, au = null, bu = null, naval = false) {
  const fw=s.territories?.[tid]?.fieldWorks||{};
  const aa=Math.max(fw.aa_nest?FIELD_WORK_BY_ID.aa_nest.airDefPct:0,fw.laser_bunker?FIELD_WORK_BY_ID.laser_bunker.airDefPct:0);
  const owner=s.territories?.[tid]?.owner;
  const aAir=airAt(s,a,tid,AIRMAP,true), bAir=airAt(s,b,tid,AIRMAP,true);
  // Enemy air defence (support troops, AA nests and, at sea, refitted fleet flak), less what stealth slips past.
  const ra=modernizationEffects(s,a), rb=modernizationEffects(s,b);
  const airDef=(units,ownerOf)=>(units?supportOf(units).airDefPct:0)+(owner===ownerOf?aa:0);
  const A=airDefenseAdjustedPower(aAir.power,airDef(bu,b),rb.naval?.fleetAirDefPct,ra.air?.airDefIgnorePct,naval);
  const B=airDefenseAdjustedPower(bAir.power,airDef(au,a),ra.naval?.fleetAirDefPct,rb.air?.airDefIgnorePct,naval);
  const mission = id => naval && effectiveAirMission(s,id)==='cas' ? 'superiority' : effectiveAirMission(s,id);
  const p=isZone(tid)?{x:ZONES.get(tid).cx,y:ZONES.get(tid).cy}:{x:terr(tid).lx,y:terr(tid).ly};
  const strike=id=>{
    let total=0,carrier=false;
    for(const [owner,bases] of AIRMAP)if(owner===id||allied(s,owner,id))for(const base of bases)for(const band of base.strikeBands||[])if(Math.hypot(base.x-p.x,base.y-p.y)<=band.radius){
      const power=naval?band.sea:band.land;total+=power;
      if(owner===id&&base.carrierFleetIds?.length&&power>0)carrier=true;
    }
    return {total,carrier};
  };
  const ast=strike(a),bst=strike(b),sa=ast.total,sb=bst.total;
  const cas=(refits,st)=>(refits.air?.casPct||0)+(st.carrier?(refits.naval?.casPct||0):0);
  const result=airMissionCombatMultipliers(A,B,mission(a),mission(b),AIR.superiorityMax,{attackerCap:A?airSuperiorityCap(s,a):AIR.superiorityMax,defenderCap:B?airSuperiorityCap(s,b):AIR.superiorityMax,attackerCasPct:cas(ra,ast),defenderCasPct:cas(rb,bst),attackerStrike:sa,defenderStrike:sb});
  result.attacker*=1+Math.min(.15,sa/(sa+B+40)*.15);result.defender*=1+Math.min(.15,sb/(sb+A+40)*.15);
  result.attacker=Math.min(1.55,result.attacker);result.defender=Math.min(1.55,result.defender);
  return {...result, attackerPower: A, defenderPower: B, attackerUnmanned:aAir.unmanned, defenderUnmanned:bAir.unmanned, attackerMission:mission(a), defenderMission:mission(b)};
}
function applyFighterLossAtBase(s, civId, base, lossShare, r) {
  if (lossShare <= 0) return {lost:0,unmanned:0,wings:0};
  let lost=0,unmanned=0,wings=0;
  const city=s.cities?.[base.id];
  const eligible=(id)=>{const u=UNIT_BY_ID[id];return u?.air&&airRoleProfile(u).fighter&&(!u.requires||knows(s,civId,u.requires));};
  const add=(id,result)=>{lost+=result.lost;wings+=result.wings;if(isDroneUnit(id))unmanned+=result.lost;};
  if(city&&!city.ruins&&!city.siege&&s.territories[base.id]?.owner===civId)
    for(const id of Object.keys(city.garrison||{}))if(eligible(id))add(id,loseGarrisonWings(city,id,lossShare));
  for(const a of Object.values(s.armies||{}))
    if(a.owner===civId&&a.territoryId===base.id&&(!isAirGroup(a)||canRebaseAirGroup(s,a,a.territoryId)))
      for(const id of Object.keys(a.units||{}))if(eligible(id))add(id,loseAirframes(a,id,lossShare));
  for (const fleetId of base.carrierFleetIds || []) lost += applyCarrierAirLoss(s.armies?.[fleetId], lossShare, UNIT_BY_ID, techId => knows(s, s.armies?.[fleetId]?.owner, techId));
  return {lost,unmanned,wings};
}
/** A held air operation is live only while both bases can still contest the same airspace. */
function airPairEligible(s,report,map=AIRMAP){
  const a=report.attackerId,b=report.defenderId;
  if(!atWar(s,a,b)||!knows(s,a,'aviation')||!knows(s,b,'aviation'))return false;
  const left=(map.get(a)||[]).filter(x=>x.id===report.territoryId&&x.fight>0);
  const right=(map.get(b)||[]).filter(x=>x.id===report.opposingBaseId&&x.fight>0);
  return left.some(x=>right.some(y=>Math.hypot(x.x-y.x,x.y-y.y)<=Math.max(x.radius||0,y.radius||0)));
}
/** Resolve fighter interception and dogfights between researched air wings each campaign turn. */
function airCombatUpdates(s, r, selection = null) {
  s.airBattleReports ??= [];
  if(!selection)pruneDomainOperations(s,'air',report=>airPairEligible(s,report));
  const civs = [...AIRMAP.keys()].sort();
  for (let i = 0; i < civs.length; i++) for (let j = i + 1; j < civs.length; j++) {
    const aCiv = civs[i], bCiv = civs[j];
    if(selection&&(selection.attackerId!==aCiv||selection.defenderId!==bCiv))continue;
    if (!atWar(s, aCiv, bCiv) || !knows(s, aCiv, 'aviation') || !knows(s, bCiv, 'aviation')) continue;
    const groupBases = (list) => {
      const grouped = new Map();
      for (const base of list || []) {
        const prior = grouped.get(base.id);
        if (prior) {
          prior.fight += base.fight || 0;
          prior.fighterBands = [...(prior.fighterBands||[]),...(base.fighterBands||[])];
          prior.bomb += base.bomb || 0;
          prior.radius = Math.max(prior.radius || 0, base.radius || 0);
          prior.radar = Math.max(prior.radar || 1, base.radar || 1);
          prior.carrierFleetIds = [...new Set([...(prior.carrierFleetIds || []), ...(base.carrierFleetIds || [])])];
          prior.carrierAircraft = (prior.carrierAircraft || 0) + (base.carrierAircraft || 0);
        } else grouped.set(base.id, { ...base });
      }
      return [...grouped.values()].filter(base => base.fight > 0);
    };
    const aBases = groupBases(AIRMAP.get(aCiv));
    const bBases = groupBases(AIRMAP.get(bCiv));
    const usedB = new Set();
    for (const aBase of aBases) {
      if(selection&&selection.territoryId!==aBase.id)continue;
      if(!selection&&domainSideHeld(s,'air',aCiv,aBase.id))continue;
      const candidates = bBases.filter(base => (!selection||selection.opposingBaseId===base.id) && (selection||!domainSideHeld(s,'air',bCiv,base.id)) && !usedB.has(base.id) &&
        Math.hypot(base.x - aBase.x, base.y - aBase.y) <= Math.max(aBase.radius || 0, base.radius || 0));
      if (!candidates.length) continue;
      candidates.sort((x, y) => Math.hypot(x.x - aBase.x, x.y - aBase.y) - Math.hypot(y.x - aBase.x, y.y - aBase.y));
      const bBase = candidates[0];
      usedB.add(bBase.id);
      const prior=selection||s.airBattleReports.findLast(x=>x.attackerId===aCiv&&x.defenderId===bCiv&&x.territoryId===aBase.id&&x.opposingBaseId===bBase.id);
      // Suppress the matching automatic sortie for a pair already advanced manually this world turn.
      if(!selection&&prior?.manualRound&&prior.turn===s.turn)continue;
      const round=selection?((prior?.round||1)+1):(prior&&prior.turn===s.turn-1?(prior.round||1)+1:1);
      const aMission = AIR_MISSIONS[effectiveAirMission(s, aCiv)] || AIR_MISSIONS.superiority;
      const bMission = AIR_MISSIONS[effectiveAirMission(s, bCiv)] || AIR_MISSIONS.superiority;
      const aPower = aBase.fight * (aMission.airAtMult || 1) * (aBase.radar || 1);
      const bPower = bBase.fight * (bMission.airAtMult || 1) * (bBase.radar || 1);
      const aLossShare = airCombatLossShare(aPower, bPower, AIR.fighterLoss);
      const bLossShare = airCombatLossShare(bPower, aPower, AIR.fighterLoss);
      const lostA = applyFighterLossAtBase(s, aCiv, aBase, aLossShare, r);
      const lostB = applyFighterLossAtBase(s, bCiv, bBase, bLossShare, r);
      if (s.civilizations[aCiv]?.isPlayer || s.civilizations[bCiv]?.isPlayer) {
        s.airBattleReports.push({turn:s.turn,round,manualRound:!!selection,attackerId:aCiv,defenderId:bCiv,attackerEra:s.civilizations[aCiv]?.eraId,defenderEra:s.civilizations[bCiv]?.eraId,territoryId:aBase.id,opposingBaseId:bBase.id,attackerPower:Math.round(aPower),defenderPower:Math.round(bPower),attackerMission:aMission.id,defenderMission:bMission.id,attackerLost:lostA.lost,defenderLost:lostB.lost,attackerLostWings:lostA.wings,defenderLostWings:lostB.wings,attackerUnmannedLost:lostA.unmanned,defenderUnmannedLost:lostB.unmanned,attackerUnmannedPower:(aBase.fighterBands||[]).filter(b=>b.unmanned).reduce((n,b)=>n+b.power,0),defenderUnmannedPower:(bBase.fighterBands||[]).filter(b=>b.unmanned).reduce((n,b)=>n+b.power,0),phases:['air_detection','air_interception','air_engagement','air_recovery']});
        if(s.airBattleReports.length>50) s.airBattleReports.shift();
      }
      if (lostA.lost + lostB.lost > 0 && (s.civilizations[aCiv]?.isPlayer || s.civilizations[bCiv]?.isPlayer)) {
        news(s)({
          kind: 'air',
          text: 'Fighter engagement near ' + placeName(s, aBase.id) + ': ' +
            (s.civilizations[aCiv]?.displayName || aCiv) + ' lost ' + lostA.lost +
            ' aircraft; ' + (s.civilizations[bCiv]?.displayName || bCiv) + ' lost ' + lostB.lost + '.',
          civIds: [aCiv, bCiv], territoryId: aBase.id, importance: 2,
        });
      }
    }
  }
}
/** Read-only availability check shared by the report controls and the resolver. */
export function selectedDomainRoundEligibility(s,civId,domain,expectedReport) {
  if(civId!==s.playerCivilizationId||!['air','orbital'].includes(domain)||!expectedReport||
     ![expectedReport.attackerId,expectedReport.defenderId].includes(civId))
    return 'That operation is not under your command.';
  const prior=latestDomainReport(s,domain,expectedReport);
  if(!sameDomainReport(prior,expectedReport))return 'A newer operation report exists. Reopen it before advancing.';
  if(!atWar(s,prior.attackerId,prior.defenderId))return 'The nations are no longer at war.';
  if(domainConflict(s,domain,prior))return 'These forces are already under manual command in another operation.';
  const available=domain==='air'?airPairEligible(s,prior,airBases(s)):
    orbitalFleetPower(s,prior.attackerId)>0&&orbitalFleetPower(s,prior.defenderId)>0;
  return available?true:'No eligible opposing forces remain in this operation.';
}
/** Advance an exact reported pair using current eligible forces, not historic report power. */
export function advanceSelectedDomainRound(s,civId,domain,expectedReport) {
  const eligibility=selectedDomainRoundEligibility(s,civId,domain,expectedReport);
  if(eligibility!==true)return {ok:false,reason:eligibility};
  const prior=latestDomainReport(s,domain,expectedReport);
  const same=x=>x.attackerId===prior.attackerId&&x.defenderId===prior.defenderId&&
    (domain!=='air'||x.territoryId===prior.territoryId&&x.opposingBaseId===prior.opposingBaseId);
  const oldAirMap=AIRMAP,r=rngOf(s);
  immediateBattleStates.add(s);
  try {
    if(domain==='air'){AIRMAP=airBases(s);airCombatUpdates(s,r,prior);}
    else resolveOrbitalEngagements(s,news(s),prior);
    const next=(domain==='air'?s.airBattleReports:s.orbitalBattleReports).findLast(same);
    if(!next||!next.manualRound||next.round!==(prior.round||1)+1)return {ok:false,reason:'No eligible opposing forces remain in this operation.'};
    holdDomainOperation(s,domain,next);
    saveRng(s,r);
    return {ok:true,round:next.round,report:structuredClone(next),summary:(domain==='air'?'Air sortie ':'Orbital round ')+next.round+' resolved.'};
  } finally {AIRMAP=oldAirMap;immediateBattleStates.delete(s);}
}

function strategicBombing(s, r) {
  for (const [civId, list] of AIRMAP) {
    const civ = s.civilizations[civId]; if (!civ?.alive || effectiveAirMission(s,civId)!=='bombing') continue;
    for (const b of list) {
      if (!b.bomb||domainSideHeld(s,'air',civId,b.id)) continue;
      const inRange = (tid) => (b.bomberBands||[]).some(x=>Math.hypot(terr(tid).lx-b.x,terr(tid).ly-b.y)<=x.radius);
      let target = civ.bombTarget && s.territories[civ.bombTarget]?.owner && atWar(s, civId, s.territories[civ.bombTarget].owner) && inRange(civ.bombTarget) ? civ.bombTarget : null;
      if (!target) { let best = -1; for (const c of Object.values(s.cities)) { const t = s.territories[c.territoryId]; if (!t.owner || c.ruins || !atWar(s, civId, t.owner) || !inRange(c.territoryId)) continue; const v = c.level * 2 + (c.buildings.includes('factory') ? 5 : 0) + c.buildings.length; if (v > best) { best = v; target = c.territoryId; } } }
      if (!target) continue;
      const t = s.territories[target], c = s.cities[target];
      const defenses=t.fieldWorks||{},aa=Math.max(defenses.aa_nest?60:0,defenses.laser_bunker?80:0);
      const intercept = airAt(s, t.owner, target)+aa;
      const bombPower=(b.bomberBands||[]).filter(x=>Math.hypot(terr(target).lx-b.x,terr(target).ly-b.y)<=x.radius).reduce((n,x)=>n+x.power,0);
      const hit = r.chance(bombPower / (bombPower + intercept + 1));
      // interceptors take their toll on the bombers either way
      const loss = Math.min(0.5, AIR.bomberLoss * intercept / (bombPower + 1));
      const sourceArmy=b.sourceArmyId?s.armies[b.sourceArmyId]:null;
      const sourceCity=b.citySource&&s.territories[b.id]?.owner===civId?s.cities[b.id]:null;
      const bomberInRange=u=>airRoleProfile(UNIT_BY_ID[u]).bomb&&Math.hypot(terr(target).lx-b.x,terr(target).ly-b.y)<=UNIT_BY_ID[u].radius;
      if (loss > 0) {
        if(sourceCity)for(const u of Object.keys(sourceCity.garrison||{}))if(bomberInRange(u))loseGarrisonWings(sourceCity,u,isDroneUnit(u)?loss*.5:loss);
        if(sourceArmy?.owner===civId&&sourceArmy.territoryId===b.id)for(const u of Object.keys(sourceArmy.units||{}))if(bomberInRange(u))loseAirframes(sourceArmy,u,isDroneUnit(u)?loss*.5:loss);
        for (const fleetId of b.carrierFleetIds || []) applyCarrierAirLoss(s.armies?.[fleetId], loss, UNIT_BY_ID, techId => knows(s, s.armies?.[fleetId]?.owner, techId));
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
    if (!s.civilizations[f.owner]?.alive || !s.civilizations[f.enemy]?.alive) { releaseFrontCommander(s,f); delete s.fronts[f.id]; continue; }
    f.armies = f.armies.filter(id => s.armies[id]?.owner === f.owner);
  }
}
// Provisional readiness thresholds: prevent commanders from automatically throwing isolated or exhausted armies into offensives.
export function frontArmyReady(army){
  return !army.lowSupply&&(army.morale??70)>=25&&(army.fatigue??0)<75;
}
export function planFronts(s) {
  const pinned = new Set(Object.values(s.activeEngagements || {}).filter(e => atWar(s,e.attackerId,e.defenderId)).flatMap(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].filter(id => s.armies[id]?.territoryId === e.territoryId)));
  const sectors=Object.values(s.fronts||{});for(const f of sectors)if(!f.sectorAnchor)f.sectorAnchor=s.armies[f.armies?.[0]]?.territoryId;
  for (const f of sectors) {
    const owner = s.civilizations[f.owner], enemy = s.civilizations[f.enemy];
    if (!owner?.alive || !enemy?.alive) { releaseFrontCommander(s,f); delete s.fronts[f.id]; if (owner?.isPlayer) news(s)({ kind: 'front', text: `${f.name} stands down: the enemy is no more.`, civIds: [f.owner], importance: 2 }); continue; }
    f.armies = f.armies.filter(id => s.armies[id]?.owner === f.owner && !isFleet(s.armies[id]) && !isAirGroup(s.armies[id]));
    if (f.delegated && owner.isPlayer) {
      const released=f.armies.filter(id=>!s.armies[id]?.auto || !s.greatPeople?.[s.armies[id]?.generalId]?.alive);
      for(const id of released) if(s.armies[id]?.order?.stance!=='retreat') s.armies[id].order=null;
      f.armies=f.armies.filter(id=>!released.includes(id));
      if(!f.armies.length){releaseFrontCommander(s,f); delete s.fronts[f.id];continue;}
    }
    if (!f.armies.length) continue;
    const own = ownedBy(s, f.owner); const mineSet = new Set(own.map(t => t.id));
    const enemyLine = [], frontLine = [];
    for (const t of own) { let touches = false; for (const n of terr(t.id).adj) if (s.territories[n].owner === f.enemy) { touches = true; if (!enemyLine.includes(n)) enemyLine.push(n); } if (touches) frontLine.push(t.id); }
    const peers=sectors.filter(x=>x.owner===f.owner&&x.enemy===f.enemy&&x.armies?.some(id=>s.armies[id]?.owner===x.owner));
    if(peers.length>1){const ownSector=frontSectorAssignment(peers,frontLine,terr)[f.id]||[],enemySector=frontSectorAssignment(peers,enemyLine,terr)[f.id]||[];frontLine.splice(0,frontLine.length,...ownSector);enemyLine.splice(0,enemyLine.length,...enemySector);}
    f.line = frontLine; f.enemyLine = enemyLine;
    if(peers.length>1&&!frontLine.length&&!enemyLine.length&&own.some(t=>terr(t.id).adj.some(n=>s.territories[n]?.owner===f.enemy))){for(const id of f.armies)if(!pinned.has(id)&&s.armies[id]?.order?.stance!=='retreat')s.armies[id].order=null;continue;}
    const war = atWar(s, f.owner, f.enemy);
    const armies = f.armies.map(id => s.armies[id]).filter(a => !pinned.has(a.id) && a.order?.stance !== 'retreat').sort((a, b) => unitsStrength(s, b.owner, b.units, { attacking: true }) - unitsStrength(s, a.owner, a.units, { attacking: true }));
    const at = (id) => terr(id);
    const near = (a, list) => list.slice().sort((x, y) => Math.hypot(at(x).lx - at(a.territoryId).lx, at(x).ly - at(a.territoryId).ly) - Math.hypot(at(y).lx - at(a.territoryId).lx, at(y).ly - at(a.territoryId).ly));
    // Observe real units only where this commander has intelligence; use a public terrain/population baseline otherwise.
    const visibleArmiesByTile = new Map();
    for(const x of Object.values(s.armies)) {
      if(isFleet(x)||isAirGroup(x)||!atWar(s,f.owner,x.owner)||!isVisibleToCiv(s,f.owner,x.territoryId))continue;
      if(!visibleArmiesByTile.has(x.territoryId))visibleArmiesByTile.set(x.territoryId,[]);
      visibleArmiesByTile.get(x.territoryId).push(x);
    }
    const estimate=new Map(enemyLine.map(tid=>{
      const t=s.territories[tid], seen=isVisibleToCiv(s,f.owner,tid), city=seen?s.cities[tid]:null;
      let d=1+(seen?(t.pop||0):(at(tid)?.pop||0))/12;
      if(city)d+=unitsStrength(s,t.owner,city.garrison||{},{attacking:false,terrainId:tid,walls:effectiveWalls(city)});
      for(const x of visibleArmiesByTile.get(tid)||[])d+=unitsStrength(s,x.owner,x.units,{attacking:false,terrainId:tid});
      return [tid,d];
    }));
    const threat=new Map(frontLine.map(tid=>[tid,1+at(tid).adj.reduce((n,adj)=>n+(visibleArmiesByTile.get(adj)||[]).filter(x=>x.owner===f.enemy).reduce((v,x)=>v+unitsStrength(s,x.owner,x.units,{attacking:true}),0),0)]));
    const load=new Map(frontLine.map(tid=>[tid,0]));
    const defend=(a)=>{
      const candidates=frontLine.slice().sort((x,y)=>threat.get(y)/(1+load.get(y))-threat.get(x)/(1+load.get(x))||String(x).localeCompare(String(y)));
      const pick=candidates.find(tid=>a.territoryId===tid||findPath(s,f.owner,a.territoryId,tid,'defend'));
      if(pick){load.set(pick,load.get(pick)+Math.max(1,unitsStrength(s,a.owner,a.units,{attacking:false,terrainId:pick})));a.order={stance:'defend',targetId:pick};}
      else if(a.order?.stance==='attack')a.order=null; // no unreachable or stale offensive order
    };
    const offensive=war&&enemyLine.length&&knows(s,f.owner,'total_war')&&(f.stance==='advance'||(f.stance==='spearhead'&&knows(s,f.owner,'mechanized_warfare')));
    const ready=offensive?armies.filter(frontArmyReady):armies;
    if(offensive)for(const a of armies)if(!frontArmyReady(a))defend(a);
    if (f.stance === 'spearhead' && knows(s,f.owner,'total_war') && knows(s,f.owner,'mechanized_warfare') && war && enemyLine.length) {
      // Eastern Front Spearhead / Blitzkrieg: concentrate fastest Armor/Mech/Cav on the single weakest breakthrough hinge!
      const def = tid => estimate.get(tid) ?? 1;
      const sorted = enemyLine.slice().sort((x, y) => def(x) - def(y));
      const hinge1 = sorted[0], hinge2 = sorted[1] || hinge1;
      for (let i = 0; i < ready.length; i++) {
        const a = ready[i];
        const fast = Object.keys(a.units || {}).some(u => UNIT_BY_ID[u]?.role === 'armor' || UNIT_BY_ID[u]?.mounted || (UNIT_BY_ID[u]?.speed || 1) >= 2);
        const tgt = fast ? (i % 3 === 2 ? hinge2 : hinge1) : (sorted[i % Math.min(3, sorted.length)] || hinge1);
        if (findPath(s, f.owner, a.territoryId, tgt, 'attack')) {
          a.order = { stance: 'attack', targetId: tgt, fate: 'occupy', spearhead: fast };
        } else defend(a);
      }
    } else if (f.stance === 'advance' && knows(s,f.owner,'total_war') && war && enemyLine.length) {
      const def = tid => estimate.get(tid) ?? 1;
      const need = new Map(enemyLine.map(t => [t, def(t) * FRONT.advanceRatio]));
      const targets = enemyLine.slice().sort((x, y) => need.get(x) - need.get(y));
      for (const a of ready) {
        const c = s.cities[a.territoryId];
        if (c?.siege?.by === f.owner && a.order?.targetId === a.territoryId) continue; // keep pressing a siege
        const open = targets.filter(t => need.get(t) > 0);
        const pick = near(a, open.length ? open.slice(0, 4) : targets.slice(0, 2)).find(t => findPath(s, f.owner, a.territoryId, t, 'attack'));
        if (!pick) { defend(a); continue; }
        need.set(pick, need.get(pick) - unitsStrength(s, f.owner, a.units, { attacking: true }));
        a.order = { stance: 'attack', targetId: pick, fate: 'occupy' };
      }
    } else if (frontLine.length) {
      for (const a of armies) defend(a);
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
  const rel = relation(s, founderId, id); rel.status = 'alliance'; rel.overlord = founderId; rel.since = s.turn; mutualOpinion(s, founderId, id, 'charter', 50);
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
    setFaithWhole(site, f.id); site.holy = f.id; s.faithsFounded[f.id] = s.turn + 1;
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
    syncShares(t); // R07: older code may have set the majority directly
    const owner = t.owner ? s.civilizations[t.owner] : null;
    if (t.holy && t.holy === t.faith && (!t.owner || s.civilizations[t.owner]?.faith !== t.faith)) {
      // a holy site keeps its faith under any ruler, and sends out missionaries
      missionaries(s, r, t, k * 2); continue;
    }
    if (owner?.faith && faithShareOf(t, owner.faith) < 1 && !(t.holy && t.holy === t.faith && t.faith !== owner.faith)) { // R07: also absorbs minorities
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
      p *= 1-corruptionEffects(s,owner.id).faith;
      if (cm.tolerance) p *= 0.5;
      if (t.faith === owner.faith) p *= 0.5; // minorities under a ruler of the majority faith hold on longer
      if (r.chance(Math.min(0.6, p * k * SHARES.chanceMult))) {
        const was = t.faith; const flipped = shiftFaith(t, owner.faith, SHARES.step); // R07: gradual, a majority flips after two
        if (flipped && owner.isPlayer && was) news(s)({ kind: 'faith', text: `${s.cities[t.id]?.name ?? terr(t.id).name} converts to ${FAITH_BY_ID[owner.faith].name}.`, civIds: [owner.id], territoryId: t.id, importance: 1 });
      }
      if (t.faith === owner.faith && FAITH_BY_ID[t.faith] && !FAITH_BY_ID[t.faith].folk) missionaries(s, r, t, k); // a majority still sends missionaries
    } else {
      if (!t.faith) { t.faith = REGION_FOLK[terr(t.id).cultureId] ?? 'REL_ANIMISM'; continue; } // saves from before 0.10
      // missionaries, merchants and marriages carry organised faiths across borders
      if (FAITH_BY_ID[t.faith] && !FAITH_BY_ID[t.faith].folk) missionaries(s, r, t, k);
    }
  }
  religionPressure(s, news(s)); // R07: missions, clergy and institutions pull steadily
  updateFaithHeads(s, news(s)); // R07: Pope, Caliph, Patriarch… follow the seats and the faithful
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
    if (r.chance(FAITH_RULES.foreignSpread * k * zeal * (folk ? 1 : pagan ? 0.4 : 0.15) * SHARES.chanceMult)) { shiftFaith(nt, f.id, SHARES.step); return; }
  }
}
export function logistic(p, cap, rate, yrs) {
  // Fractional calendar years must not be simulated as an entire year.
  // Keep existing precision for saves and the population floor.
  for (let remaining = Math.max(0, yrs); remaining > 1e-9; remaining -= 1) {
    const step = Math.min(1, remaining);
    p += step * rate * p * (rate > 0 ? Math.max(-0.5, 1 - p / cap) : 1);
  }
  return Math.max(0.3, Math.round(p * 100) / 100);
}
/** R08: a tribe that rises late starts one era behind the world's median nation (Ancient while the world is young),
 *  with that era's knowledge and arms, so a new people is a real neighbour rather than a Stone Age camp. */
export function lateTribeEra(s) {
  const idx = civIds(s).filter(id => !s.civilizations[id].isTribe).map(id => ERA_BY_ID[s.civilizations[id].eraId]?.index ?? 0).sort((a, b) => a - b);
  const median = idx.length ? idx[Math.floor((idx.length - 1) / 2)] : 0;
  return ERAS.find(e => e.index === Math.max(0, median - 1)) ?? ERAS[0];
}
function spawnTribe(s, tid, r) {
  const mt = terr(tid); const culture = CULTURE_BY_ID[mt.cultureId];
  const id = `civ-tribe-${String(s.meta.nextIds.civ++).padStart(3, '0')}`;
  const base = culture.nations[r.int(culture.nations.length)];
  const c = makeCiv({ id, displayName: `${base} Tribe`, cultureId: culture.id, hue: (culture.hue + r.int(60)) % 360, sat: 30, light: 55, isTribe: true, rng: r });
  c.capitalId = tid; c.foundedTurn = s.turn + 1;
  const era = lateTribeEra(s);
  const known = era.index > 0 ? eraStartConfig(era.id).known : ['pottery'];
  if (era.index > 0) {
    c.eraId = era.id;
    const gov = GOVERNMENT_BY_ID[c.government];
    if (gov?.eras && !gov.eras.includes(era.id)) c.government = GOVERNMENTS.find(g => (!g.eras || g.eras.includes(era.id)) && (!g.requires || known.includes(g.requires)))?.id ?? c.government;
  }
  s.civilizations[id] = c;
  s.resources[id] = { food: 40, wood: 20, stone: 10, gold: 20, influence: 5, manpower: 0.5 };
  s.research[id] = { known, current: null, progress: 0 };
  s.lawsAndDecisions[id] = { laws: [] };
  const t = s.territories[tid]; t.owner = id; t.cultureId = culture.id; t.integration = 100; t.unsettledYears = 0; t.automation = true;
  if (!s.cities[tid]) createCity(s, tid, 1); else { s.cities[tid].ruins = false; s.cities[tid].level = 1; }
  s.cities[tid].garrison = era.index > 0 ? { [REBEL_UNIT[era.index] || 'warriors']: 3 } : { militia: 2, warriors: 1 };
  news(s)({ kind: 'tribe', text: `A new tribe, the ${c.displayName.replace(/ Tribe$/, '')}, emerges in ${mt.name} (${era.name}).`, civIds: [id], territoryId: tid, importance: 1 });
}
/** Seek Great Person (R02): recruit a chosen candidate, or the best fit for the nation's empty posts, from the talent pool. */
function spawnGreatPerson(s, civId, r, sought = false, serial = null) {
  const c = s.civilizations[civId];
  const gp = recruitCandidate(s, civId, serial);
  if (!gp) return null;
  if (c.isPlayer) news(s)({ kind: 'greatperson', text: `${gp.historical ? 'The legendary ' : ''}${gp.name} (${TRAIT_BY_ID[gp.trait]?.name || gp.trait}) ${sought ? 'answers your call and joins' : 'rises among'} ${c.displayName}.`, civIds: [civId], importance: 2 });
  if (!c.isPlayer || c.gpAutomation) autoAssignGreatPerson(s, gp);
  return gp;
}
function retireGreatPerson(s, gp) {
  gp.alive = false;
  recordLegacy(s, gp);
  releaseFromPost(s, gp); // clears governor, general, ruler's adviser and council seat alike
  if (s.civilizations[gp.civId]?.isPlayer) news(s)({ kind: 'greatperson', text: `${gp.name} has passed into history.`, civIds: [gp.civId], importance: 1 });
}
/** Place one person in the best open post (kept for existing callers; R02 autoAppoint fills every vacancy). */
export function autoAssignGreatPerson(s, gp) {
  if (!gp || (gp.role && gp.role !== 'none')) return;
  autoAppoint(s, gp.civId);
}
function greatPeopleTurn(s) {
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (c.isTribe) continue;
    seedStartingPeople(s, id, { assign: !c.isPlayer || !!c.gpAutomation });
    const added = growTalent(s, id, pace(s, id));
    if (c.isPlayer) for (const serial of added) {
      const cand = candidateOf(s, id, serial);
      if (cand.historical) news(s)({ kind: 'greatperson', text: `The legendary ${cand.name} (${TRAIT_BY_ID[cand.trait]?.name || cand.trait}) is among your candidates. Recruit them from the Great People pool.`, civIds: [id], importance: 2 });
    }
  }
  careerTick(s, news(s));
  for (const gp of Object.values(s.greatPeople)) {
    if (!gp.alive) continue;
    gp.turnsServed = (gp.turnsServed || 0) + 1;
    if (gp.turnsServed >= gp.lifespanTurns) retireGreatPerson(s, gp);
  }
  for (const gp of Object.values(s.greatPeople)) if (!gp.alive && s.turn - ((gp.born ?? gp.bornTurn ?? 0) + (gp.turnsServed || 0)) > (s.civilizations[gp.civId]?.isPlayer ? 20 : 5)) delete s.greatPeople[gp.id];
  // the AI (and a player who hands appointments to the court) recruits for empty posts and fills them
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (c.isTribe) continue;
    if (!c.isPlayer) { aiRecruit(s, id); autoAppoint(s, id); }
    else if (c.gpAutomation) autoAppoint(s, id);
  }
  applyPlayerAutomationPolicy(s);
}
/**
 * R04 AI parity: after the strategic AI has planned, each AI nation may change one law and proclaim one decision a
 * turn, through the same validated, paid orders the player uses (sim/laws.js aiLawChoice / aiDecisionChoice).
 */
function planStatecraftAI(s, expectedTurn, orders) {
  const out = orders.slice();
  const warNations=new Set();
  for(const [k,r] of Object.entries(s.diplomacy||{}))if(r?.status==='war')for(const id of k.split('|'))warNations.add(id);
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (c.isPlayer || c.isTribe) continue;
    if ((hashString(`law:${id}:${expectedTurn}`) % 3) === 0) { // laws are reconsidered every few turns, not every turn
      const law = aiLawChoice(s, id,warNations.has(id));
      if (law) { const o = { orderId: `ai-${expectedTurn}-${id}-law`, expectedTurn, civId: id, type: 'toggle_law', ...law }; if (validateOrder(o, s, out) === true) out.push(o); }
    }
    let k = 0; // R06b: loans, repayment and the tithe, through the same orders as the player
    for (const t of aiTreasuryOrders(s, id, Math.max(0, realmYield(s, id).gold * pace(s, id)))) { const o = { orderId: `ai-${expectedTurn}-${id}-tre${k++}`, expectedTurn, civId: id, ...t }; if (validateOrder(o, s, out) === true) out.push(o); }
    // Espionage: networks are planted and deepened where the nation trusts least; caught spies are rooted out
    if ((hashString(`spy:${id}:${expectedTurn}`) % 5) === 0 && (s.resources[id]?.influence || 0) >= 40 && (s.resources[id]?.gold || 0) >= 80) {
      const sp = aiSpyChoice(s, id);
      if (sp) { const o = { orderId: `ai-${expectedTurn}-${id}-spy`, expectedTurn, civId: id, type: 'covert_op', targetCivId: sp.targetId, opId: sp.opId }; if (validateOrder(o, s, out) === true) out.push(o); }
    }
    // Diplomacy: nations forge claims on neighbours they dislike, so that their wars can have a just cause
    if ((hashString(`claim:${id}:${expectedTurn}`) % 4) === 0 && (s.resources[id]?.influence || 0) >= 60) {
      const fc = aiForgeChoice(s, id, (a, b) => opinionOf(s, a, b));
      if (fc) { const o = { orderId: `ai-${expectedTurn}-${id}-claim`, expectedTurn, civId: id, type: 'diplomacy', action: 'fabricate_claim', ...fc }; if (validateOrder(o, s, out) === true) out.push(o); }
    }
    // The strategic planner's generic decree is a fallback, not a veto on a
    // better statecraft decision. Evaluate alternatives against the same reserved
    // budget without that fallback, then replace it only with a valid choice.
    const fallback = out.find(p => p.civId === id && p.type === 'decision');
    const alternatives = fallback ? out.filter(p => p !== fallback) : out;
    const dec = aiDecisionChoice(s, id, (d) => validateOrder({ orderId: `ai-${expectedTurn}-${id}-probe`, expectedTurn, civId: id, type: 'decision', decisionId: d.id }, s, alternatives),warNations.has(id));
    if (dec) {
      const o = { orderId: `ai-${expectedTurn}-${id}-dec`, expectedTurn, civId: id, type: 'decision', ...dec };
      if (validateOrder(o, s, alternatives) === true) {
        if (fallback) out.splice(out.indexOf(fallback), 1);
        out.push(o);
      }
    }
  }
  return out;
}
/* ---------- 6. economy and upkeep ---------- */
function economyAndUpkeep(s) {
  const pid=s.playerCivilizationId;
  const opening={...(s.resources?.[pid]||{})};
  updateTradeRoutes(s);
  const ids = civIds(s);
  const treasuryIncome = new Map();
  const tributeTransfers = [];
  for (const id of ids) {
    const y = pace(s, id);
    const st = s.resources[id];
    const ry = realmYield(s, id);
    st.food += (ry.food - ry.foodUse - ry.upkeepFood) * y;
    const sc = storeCap(s, id);
    st.wood = Math.max(0, Math.min(st.wood + ry.wood * y, Math.max(sc, st.wood))); st.stone = Math.max(0, Math.min(st.stone + ry.stone * y, Math.max(sc, st.stone)));
    st.gold += (ry.gold - ry.upkeepGold) * y;
    st.influence = Math.min(influenceCap(s, id), st.influence + ry.influence * y);
    const pop = ry.pop;
    // manpower pool: the share of the nation's real people that can be called up (see expansion_11.js)
    st.manpower = Math.max(0, Math.min(ry.manpowerPop * BALANCE.manpowerCapShare * manpowerFactorForCiv(s, id) * Math.max(0, 1 + (civMods(s, id).manpowerPct || 0) / 100), (st.manpower || 0) + ry.manpower * y));
    // granaries cap stored food; starvation and bankruptcy have consequences
    const foodCap = nationalFoodCap(s, id, pop);
    st.food = Math.min(st.food, foodCap);
    const vassalOf = overlordOf(s, id);
    if (vassalOf && s.civilizations[vassalOf]?.alive && s.resources[vassalOf]) {
      const tribute = Math.max(0, Math.min(st.gold, (ry.gold - ry.upkeepGold) * y * FEUDAL.tribute));
      tributeTransfers.push({ from: id, to: vassalOf, amount: tribute });
      s.civilizations[id].tributePaid = Math.round(tribute * 10) / 10;
    } else s.civilizations[id].tributePaid = 0;
    treasuryIncome.set(id, Math.max(0, ry.gold * y));
  }
  // Settle every vassal transfer before any treasury/default decision. Iteration order
  // must not determine whether a sovereign can pay troops or service debt.
  for (const { from, to, amount } of tributeTransfers) {
    s.resources[from].gold -= amount;
    s.resources[to].gold += amount;
  }
  for (const id of ids) {
    const st = s.resources[id];
    treasuryTurn(s, id, treasuryIncome.get(id), { say: news(s), addStabilityModifier }); // R06b: loan instalments and inflation
    if (st.gold < 0) { desertion(s, id, 0.15); st.gold = 0; if (s.civilizations[id].isPlayer) news(s)({ kind: 'warning', text: 'The treasury is empty — unpaid troops desert.', civIds: [id], importance: 3 }); }
    if (st.food < 0) { st.food = 0; if (s.civilizations[id].isPlayer) news(s)({ kind: 'warning', text: 'Food stores are exhausted — the population shrinks.', civIds: [id], importance: 3 }); }
    for (const k of ['food', 'wood', 'stone', 'gold', 'influence']) st[k] = Math.max(0, Math.round(st[k] * 10) / 10);
    st.manpower = Math.round(st.manpower * 100) / 100;
  }
  // Resolve treaty imports after every nation has produced and paid domestic costs.
  resolveStrategicEconomy(s, news(s));
  if(s.resources?.[pid]){
    s.automationIncome??={};
    s.automationIncome[pid]=Object.fromEntries(Object.entries(s.resources[pid]).filter(([k,v])=>Number.isFinite(v)).map(([k,v])=>[k,Math.max(0,v-(opening[k]||0))]));
  }
}
export function overlordOf(s, civId) { for (const [k, r] of Object.entries(s.diplomacy)) if (r.overlord && r.overlord !== civId && k.split('|').includes(civId)) return r.overlord; return null; }
export function vassalsOf(s, civId) { return Object.entries(s.diplomacy).filter(([k, r]) => r.overlord === civId).map(([k]) => k.split('|').find(x => x !== civId)); }
export function storeCap(s, civId) {
  const territories = ownedBy(s, civId);
  const storehouseBonus = territories.reduce((sum, t) => {
    const city = s.cities[t.id];
    if (!city || city.ruins) return sum;
    return sum + (city.buildings || []).reduce((a, b) => a + (BUILDING_BY_ID[b]?.effects?.storeCap || 0), 0);
  }, 0);
  // larger stores in later ages, as costs grow
  const ei = ERA_BY_ID[s.civilizations?.[civId]?.eraId]?.index ?? 0;
  return (BALANCE.storeCapBase + BALANCE.storeCapPerTerritory * territories.length) * (1 + 0.3 * ei) + storehouseBonus;
}
export function influenceCap(s, civId) { const ei = ERA_BY_ID[s.civilizations?.[civId]?.eraId]?.index ?? 0; return 200 + 15 * ownedBy(s, civId).length + 30 * ei; }
function desertion(s, civId, share) {
  const thin=(units,hp,xp)=>{for(const u of Object.keys(units||{})){units[u]=Math.floor(units[u]*(1-share));if(!units[u]){delete units[u];if(hp)delete hp[u];if(xp)delete xp[u];}}};
  for(const col of s.space?.[civId]?.colonies||[])if(col.arriveTurn<=s.turn)thin(col.returnGround,col.returnHp,col.returnXp);
  const ex=s.civilizations[civId]?.exile;if(ex?.units)thin(ex.units,ex.hp,ex.xp);
  for(const col of s.space?.[civId]?.colonies||[])if(col.arriveTurn<=s.turn)for(const u of Object.keys(col.units||{})){col.units[u]=Math.floor(col.units[u]*(1-share));if(!col.units[u]){delete col.units[u];if(col.hp)delete col.hp[u];if(col.xp)delete col.xp[u];}}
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
    if (t.automation && t.governorId && s.civilizations[t.owner]?.isPlayer) governTowns(s, t, news(s)); // a governor also founds and grows the road towns
    const cm = civMods(s, t.owner); const tm = territoryMods(s, t.id);
    let speed = 1 + ((tm.buildSpeed || 0) + (cm.buildSpeed || 0) + (knows(s, t.owner, 'construction') ? 20 : 0)) / 100;
    speed *= 1-corruptionEffects(s,t.owner).construction;
    if (city.siege) speed *= 0.3;
    let budget = y * speed;
    while (budget > 0 && pq.queue.length) {
      const item = pq.queue[0];
      const unitSpeed = item.kind === 'unit' ? militaryProductionSpeed(city,UNIT_BY_ID[item.id]) : 1;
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
    city.buildings = completedBuildingList(city.buildings,item.id);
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
    if(item.toArmyId && item.recruitOwner===t.owner)attachTrainedRecruits(s,t.owner,t.id,item.toArmyId,item.id,item.count);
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
  let pr = t.priorities || s.civilizations[civId].automationDefaults || {};
  const mt = terr(t.id);
  const stock = s.resources[civId];
  const options = availableBuildings(s, t.id);
  // One approval request per province per turn: once the governor has asked, it only goes on with routine work.
  let asked = false;
  const permit = (type, cost, extra={}) => {
    if (!s.civilizations[civId]?.isPlayer) return true;
    const order = {type,territoryId:t.id,civId,...extra};
    if (asked && automationCategory(order,cost,s.resources?.[civId],s.automationIncome?.[civId]||{})) return false;
    const ok = authorizeAutomationOrder(s,civId,order,cost,null,t.id);
    if (!ok) asked = true;
    return ok;
  };
  const atWarNow = Object.entries(s.diplomacy).some(([k, r]) => r.status === 'war' && k.split('|').includes(civId)); // this nation's wars only
  const civ=s.civilizations[civId];
  if (!civ.isPlayer && !t.priorities) {
    const leader=s.greatPeople?.[civ.leaderGpId];
    const foodStress=(stock.food||0)<25, financialStress=(stock.gold||0)<80;
    const w=strategicPriorities(civ,{seed:s.meta?.seed,leaderTrait:leader?.alive && leader.civId===civId?leader.trait:null,
      atWar:atWarNow,foodStress,financialStress,eraIndex:ERA_BY_ID[civ.eraId]?.index,
      faithPriority:s.religion?.[civId]?.stance==='orthodoxy'});
    pr={...pr,food:(pr.food??3)*(foodStress?1.6:1),growth:(pr.growth??3)*w.expansionist,
      wealth:(pr.wealth??3)*w.commercial,industry:(pr.industry??3)*(w.commercial+w.militarist)/2,
      military:(pr.military??3)*w.militarist,research:(pr.wealth??3)*w.scientific,
      construction:(pr.construction??3)*(w.diplomatic+w.religious)/2};
  }
  const score = (b) => {
    // B975-12: a modernization displaces existing effects; evaluate the net gain only.
    const e = {...b.effects};
    for(const id of city.buildings||[])if(buildingReplaces(b.id,id))for(const [key,value] of Object.entries(BUILDING_BY_ID[id]?.effects||{}))if(typeof value==='number')e[key]=(e[key]||0)-value;
    let v = 0;
    v += (e.foodPct || 0) / 10 * (pr.food || 0) + (e.growth || 0) * 20 * (pr.growth || 0) + (e.capacityPct || 0) / 10 * (pr.growth || 0);
    v += (e.harbor ? 1.5 : 0) * ((pr.wealth || 0) + (pr.food || 0)) / 2;
    const wantWood = (stock.wood || 0) < 250, wantStone = (stock.stone || 0) < 400; // stewards stop over-producing what is piling up
    v += ((wantWood ? (e.wood || 0) * (mt.terrain === 'woodland' || mt.terrain === 'jungle' ? 2 : 1) : 0) + (wantStone ? (e.stone || 0) * (mt.terrain === 'mountains' ? 2 : 1) : 0) + (e.buildSpeed || 0) / 10) * (pr.industry || 0);
    v += ((e.gold || 0) + (e.goldPct || 0) / 10 + (e.tradeRoutes || 0) * 2) * (pr.wealth || 0) + (e.research || 0) * (pr.research ?? pr.wealth ?? 0) + (e.researchPct || 0) / 8 * (pr.research ?? pr.wealth ?? 0);
    v += ((e.walls || 0) * 0.5 + (e.recruitSpeed ? 0.8 : 0) + (e.unitStrength ? 0.5 : 0)) * (pr.military || 0) * (city.siege || atWarNow ? 2.5 : 1);
    if (e.stone && (stock.stone || 0) < 120) v += 3;
    // Build 1.1: manpower, fuel plants and storage
    v += (e.manpowerPct || 0) / 10 * (pr.military || 0);
    if (e.produce) v += 3 * (((pr.industry ?? 3) + (pr.military ?? 2)) / 5);
    if (e.fuelCap || e.storeCap) v += (pr.industry ?? 3) / 3;
    // extraction: mines, stud farms and refineries on a revealed deposit of the resource they double
    const dep = depositsOf(mt).filter(id => STRATEGIC_BY_ID[id].extract === b.id && knows(s, civId, STRATEGIC_BY_ID[id].reveal));
    if (dep.length) v += 4 * dep.length * (((pr.industry ?? 3) + (pr.military ?? 2)) / 5);
    else if (b.id === 'mine' || b.id === 'stud_farm') return 0;
    v += ((e.stability || 0) / 5 + (e.influence || 0) * 3) * (pr.construction || 0);
    const cost = Object.values(b.cost).reduce((a, c) => a + c, 0);
    return v / (1 + cost / 120 + Math.max(0,b.years||0) / 40);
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
    const bcost = BUILDING_BY_ID[b.id] ? buildingCostFor(s, civId, b.id) : b.cost; // Tier III mastery discount
    if (affordable(s, civId, bcost) === true && keepsReserve(s, civId, bcost)) {
      const type=b.id==='__rail'?'build_rail':b.id==='__road'?'build_road':'build';
      const payload={type,civId,territoryId:t.id,...(type==='build'?{buildingId:b.id}:{})};
      if(validateOrder({...payload,orderId:'governor-'+t.id,expectedTurn:s.turn},s,[])!==true)continue;
      if(!permit(type,bcost,type==='build'?{buildingId:b.id}:{}))continue;
      if (b.id === '__rail') { pay(s, civId, bcost); s.production[t.id].queue.push({ qid: nextQid(s), kind: 'rail', id: 'rail', yearsLeft: RAIL.years, totalYears: RAIL.years, auto: true }); return; }
      if (b.id === '__road') { pay(s, civId, bcost); s.production[t.id].queue.push({ qid: nextQid(s), kind: 'road', id: 'road', yearsLeft: ROAD.years, totalYears: ROAD.years, auto: true }); return; }
      pay(s, civId, bcost);
      s.production[t.id].queue.push({ qid: nextQid(s), kind: 'building', id: b.id, yearsLeft: b.years, totalYears: b.years, auto: true });
      return;
    }
  }
  // city growth when the population allows it
  const nxt = CITY_LEVELS.find(c => c.level === city.level + 1);
  if (nxt && t.pop >= nxt.minPop && (!nxt.requires || knows(s, civId, nxt.requires)) && affordable(s, civId, nxt.cost) === true && keepsReserve(s, civId, nxt.cost)) {
    if(validateOrder({type:'upgrade_city',civId,territoryId:t.id,orderId:'governor-'+t.id,expectedTurn:s.turn},s,[])!==true||!permit('upgrade_city',nxt.cost))return;
    pay(s, civId, nxt.cost);
    s.production[t.id].queue.push({ qid: nextQid(s), kind: 'upgrade', id: 'city_level', level: nxt.level, yearsLeft: 20, totalYears: 20, auto: true });
  }
}
function keepsReserve(s, civId, cost) {
  const civ = s.civilizations[civId]; const st = s.resources[civId]; const reserve = civ.isPlayer ? ([.75,.60,.45,.35,.2,.1][civ.automationPolicy?.spending??3]??.35) : .25;
  // Build 1.1: an AI nation at war keeps materials and gold back for its armies before it builds
  const war = !civ.isPlayer && Object.entries(s.diplomacy).some(([k, r]) => r.status === 'war' && k.split('|').includes(civId));
  const floor = war ? { stone: 150, gold: 200 } : {};
  return Object.entries(cost).every(([k, v]) => (st[k] - v) >= 0 && (st[k] - v) >= st[k] * reserve - 1 && (st[k] - v) >= (floor[k] || 0));
}

/* ---------- 8. research and era checks ---------- */
function researchAndEraChecks(s) {
  // Help lagging civilizations catch up without taxing the leader's research investment.
  const medianEra = medianResearchEra(s);
  for (const id of civIds(s)) {
    const y = pace(s, id);
    const R = s.research[id]; const civ = s.civilizations[id];
    // a tech already known (gained another way) or no longer valid is dropped rather than researched twice
    if (R.current && (!TECH_BY_ID[R.current] || TECH_BY_ID[R.current].locked || !techEraAvailable(s, id, R.current) || breakthroughShortfall(s, id, R.current) > 0 || !TECH_BY_ID[R.current].requires.every(req => R.known.includes(req)) || (!TECH_BY_ID[R.current].repeatable && R.known.includes(R.current)))) {
      if (TECH_BY_ID[R.current] && (!techEraAvailable(s, id, R.current) || breakthroughShortfall(s, id, R.current) > 0 || !TECH_BY_ID[R.current].requires.every(req => R.known.includes(req))) && R.progress > 0) {
        R.partial ??= {}; R.partial[R.current] = Math.max(R.partial[R.current] || 0, R.progress); R.progress = 0;
      }
      R.current = null;
    }
    if (!R.current && !nextFromQueue(R, s, id)) { if (R.progress > 50) R.progress = 50; continue; }
    R.progress += researchPointsPerTurn(s,id,realmYield(s,id),medianEra);
    const tech = TECH_BY_ID[R.current];
    const cost = techCost(s, id, tech);
    if (R.progress >= cost) {
      R.progress -= cost;
      learnTech(s, id, tech.id, news(s));
      if (civ.isPlayer) news(s)({ kind: 'tech', text: `${civ.displayName} discovers ${tech.name}${tech.repeatable ? ' ' + roman(R.futureLevel) : ''}.`, civIds: [id], importance: tech.breakthrough ? 3 : 2 });
      // knowledge spreads slowly to trade partners (charter §14): 10% head start
      for (const [k, rel] of Object.entries(s.diplomacy)) if (rel.trade && k.split('|').includes(id)) { const other = k.split('|').find(x => x !== id); const OR = s.research[other]; if (OR && OR.current === tech.id) OR.progress += tech.cost * 0.1; }
    }
    if (R.progress > 0 && !R.current) R.progress = Math.min(R.progress, 50);
  }
}

/* ---------- 9. military: movement, battles, sieges, raids, conquest ---------- */
/** Player fortification automation is opt-in per commanded army, never a research side effect. */
export function buildDelegatedTrenches(s) {
  const built=new Set();
  for(const army of Object.values(s.armies||{}).sort((a,b)=>a.id.localeCompare(b.id))){
    const civ=s.civilizations?.[army.owner], tid=army.territoryId, tile=s.territories?.[tid];
    if(!civ?.isPlayer || !civ.alive || !army.auto || !army.generalId || !s.greatPeople?.[army.generalId]?.alive || isFleet(army) || isAirGroup(army) || tile?.owner!==army.owner || built.has(army.owner) || !knows(s,army.owner,'trench_warfare')) continue;
    if(army.order && !['defend','hold'].includes(army.order.stance)) continue;
    if(!terr(tid)?.adj?.some(n=>s.territories?.[n]?.owner && atWar(s,army.owner,s.territories[n].owner))) continue;
    const res=s.resources?.[army.owner], q=quoteFieldWork(s,army.owner,tid,'trenches');
    if(!q.ok || Object.entries(q.cost).some(([k,n])=>(res?.[k]||0)<2*n)) continue;
    const payload={type:'build_field_work',armyId:army.id,territoryId:tid,workId:'trenches',level:q.level};
    if(!authorizeAutomationOrder(s,army.owner,payload,q.cost))continue;
    const result=buildFieldWork(s,army.owner,tid,'trenches');
    if(result.ok){built.add(army.owner);news(s)({kind:'front',text:army.name+' constructs a defensive trench line.',civIds:[army.owner],territoryId:tid,importance:1});}
  }
  return built.size;
}
/**
 * CEO-SEQ-001 for movement: armies march in a fixed, predictable order. Defender first: armies that are
 * not attacking or raiding move before those that are. Then the higher initiative: the general's command
 * skill (0-16) plus the army's speed. Then army id.
 */
export function marchOrder(s) {
  const key = new Map(Object.values(s.armies).map(a => [a.id, {
    hostile: a.order?.stance === 'attack' || a.order?.stance === 'raid' ? 1 : 0,
    initiative: commanderSkill(s, a) + armySpeed(s, a),
  }]));
  return Object.values(s.armies).sort((a, b) => key.get(a.id).hostile - key.get(b.id).hostile
    || key.get(b.id).initiative - key.get(a.id).initiative || a.id.localeCompare(b.id));
}
/** Review: AI nations also dig in on threatened borders with whatever fortification their technology allows
 *  (watchtowers to orbital bunkers), one work per nation per turn, only from a healthy stockpile. */
const AI_FIELD_WORK_ORDER=['laser_bunker','trenches','star_redoubt','bridge_fort','watchtower'];
export function buildAiFieldWorks(s) {
  const built=new Set();
  for(const army of Object.values(s.armies||{}).sort((a,b)=>a.id.localeCompare(b.id))){
    const civ=s.civilizations?.[army.owner], tid=army.territoryId, tile=s.territories?.[tid];
    if(!civ||civ.isPlayer||!civ.alive||civ.isTribe||civ.isRebel||built.has(army.owner)||isFleet(army)||isAirGroup(army)||tile?.owner!==army.owner)continue;
    if(army.order&&!['defend','hold'].includes(army.order.stance))continue;
    if(!terr(tid)?.adj?.some(n=>s.territories?.[n]?.owner&&atWar(s,army.owner,s.territories[n].owner)))continue;
    const res=s.resources?.[army.owner];
    for(const workId of AI_FIELD_WORK_ORDER){
      const q=quoteFieldWork(s,army.owner,tid,workId);
      if(!q.ok||Object.entries(q.cost).some(([k,n])=>(res?.[k]||0)<3*n))continue;
      if(buildFieldWork(s,army.owner,tid,workId).ok){built.add(army.owner);break;}
    }
  }
  return built.size;
}
function militaryUpdates(s) {
  pruneEngagementTraining(s);
  const r = rngOf(s);
  dismissLevies(s);
  staffAiCommands(s);
  staffFrontCommands(s);
  // Refresh supply before front planning and combat.
  for (const army of Object.values(s.armies || {})) refreshArmySupply(s,army);
  planFronts(s);
  buildDelegatedTrenches(s);
  buildAiFieldWorks(s);
  advanceFrontOperations(s);
  recoverCarrierAirWings(s);
  recoverDisplacedAirGroups(s);
  AIRMAP = airBases(s);
  // movement (orders persist across turns until the destination is reached)
  const armies = marchOrder(s);
  // Latest resolved march only; consumed by the map, never by pathfinding.
  for(const a of Object.values(s.armies)) delete a.lastMarchPath;
  clearStaleOrders(s);
  const engagedIds = new Set(Object.values(s.activeEngagements || {}).filter(e => atWar(s, e.attackerId, e.defenderId)).flatMap(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].filter(id => s.armies[id]?.territoryId === e.territoryId)));
  // who stands where (land armies), kept up to date as armies march — avoids scanning every army at every step
  const occ = new Map(); const place = (a, tid) => { if (!occ.has(tid)) occ.set(tid, new Set()); occ.get(tid).add(a); };
  for (const a of Object.values(s.armies)) if (!isFleet(a)&&!isAirGroup(a)) place(a, a.territoryId);
  const moveTo = (a, tid, via=[]) => { if(a.owner===s.playerCivilizationId)(a.lastMarchPath??=[a.territoryId]).push(...via,tid); occ.get(a.territoryId)?.delete(a); a.territoryId = tid; place(a, tid); };
  for (const a of armies) {
    if (!s.armies[a.id] || !a.order) continue;
    if(a.order.delegatedCommand&&!delegatedCommandActive(s,a)&&a.order.stance!=='retreat'){reclaimArmyCommand(s,a);continue;}
    if(isAirGroup(a)){if(a.order.stance==='move'&&canRebaseAirGroup(s,a,a.order.targetId))a.territoryId=a.order.targetId;a.order=null;continue;}
    // An unresolved battle pins participants; explicit withdrawal remains legal.
    if (engagedIds.has(a.id) && a.order.stance !== 'retreat') continue;
    if (engagedIds.has(a.id) && a.order.stance === 'retreat') {
      const target = a.order.targetId;
      const before = a.territoryId;
      if (!safeWithdrawalRoute(s,a,target)) { a.order = null; continue; }
      // R10: breaking off costs more or less by the phase just fought, and more if the enemy can pursue.
      const terms = withdrawalTerms(s, a);
      const outcome = retreat(s, a, target, terms);
      if (terms.engagement && outcome) recordWithdrawal(terms.engagement, { round: terms.engagement.rounds || 0, turn: s.turn, fromPhase: terms.engagement.phase, side: terms.side, armyId: a.id, army: a.name, to: outcome.to, lossPct: Math.round(outcome.loss * 1000) / 10, pursued: outcome.pursued });
      if (!isFleet(a)) { occ.get(before)?.delete(a); if (s.armies[a.id]) place(a, a.territoryId); }
      continue;
    }
    if (isFleet(a)) { moveFleet(s, a); continue; }
    const path = findPath(s, a.owner, a.territoryId, a.order.targetId, a.order.stance === 'retreat' ? 'move' : a.order.stance);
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
        const transport = transportFleetForVoyage(s, a.owner, a, voyage);
        if (!transport) {
          if (s.civilizations[a.owner].isPlayer) news(s)({ kind: 'navy', text: `${a.name} cannot cross to ${terr(next).name}: no available transport fleet with enough lift capacity is stationed along the route.`, civIds: [a.owner], territoryId: cur, importance: 2 });
          break;
        }
        const liftUsed = armyLiftPersonnel(a);
        const priorLiftUsed = usedLiftPersonnel(transport,s.turn);
        const legacyUsed=transport.transportUsedTurn===s.turn?Math.max(0,Number(transport.transportUsed)||0):0;
        transport.transportUsedTurn = s.turn;
        transport.transportUsedPersonnel = priorLiftUsed + liftUsed;
        transport.transportUsed = legacyUsed+unitCount(a.units); // legacy telemetry only
        a.lastTransportFleetId = transport.id;
        a.lastTransportTurn = s.turn;
        moveTo(a, next, voyage); i++; steps = 0; // embark, cross, and land; the transport fleet remains on station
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
  // Movement can break or restore supply; use actual post-march logistics in combat.
  for (const army of Object.values(s.armies || {})) army.lowSupply = !isArmyInSupply(s, army);
  // Resolve air interceptions after movement so aircraft fight from their current campaign positions.
  AIRMAP = airBases(s);
  airCombatUpdates(s, r);
  AIRMAP = airBases(s);
  // battles: soldiers fight soldiers on land, galleys fight galleys at sea
  const byTerr = new Map();
  for (const a of Object.values(s.armies)) { if (!byTerr.has(a.territoryId)) byTerr.set(a.territoryId, []); byTerr.get(a.territoryId).push(a); }
  for (const [tid, all] of byTerr) for (const naval of [true, false]) {
    if (!naval && isZone(tid)) { for (const a of all) if (!isFleet(a) && !unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; } continue; } // no land battles at sea; drop emptied hulls
    const list = all.filter(a => s.armies[a.id] && a.territoryId === tid && isFleet(a) === naval && !isAirGroup(a) && unitCount(a.units) > 0);
    const owners = [...new Set(list.map(a => a.owner))];
    for (let i = 0; i < owners.length; i++) for (let j = i + 1; j < owners.length; j++) {
      if (!atWar(s, owners[i], owners[j])) continue;
      const A = list.filter(a => a.owner === owners[i] && s.armies[a.id] && a.territoryId === tid && unitCount(a.units)); const B = list.filter(a => a.owner === owners[j] && s.armies[a.id] && a.territoryId === tid && unitCount(a.units));
      if (!A.length || !B.length) continue;
      const landOwner = s.territories[tid]?.owner;
      const [att, def] = landOwner === owners[j] ? [A, B] : landOwner === owners[i] ? [B, A] : (Math.max(...A.map(a => a.order ? 1 : 0)) >= Math.max(...B.map(b => b.order ? 1 : 0)) ? [A, B] : [B, A]);
      fieldBattle(s, tid, att, def, r, naval);
    }
  }
  // ships whose port was lost (captured, razed) put out to sea
  for (const a of Object.values(s.armies)) if (isFleet(a) && !isZone(a.territoryId) && !friendlyPort(s, a.owner)(a.territoryId)) { const z = zonesOf(a.territoryId)[0]; if (z) { a.territoryId = z; a.order = null; } else { releaseGeneral(s, a); delete s.armies[a.id]; } }
  updateBlockades(s);
  AIRMAP=airBases(s);
  strategicBombing(s, r);
  // sieges, assaults and raids against enemy cities
  const landAt = new Map(); for (const a of Object.values(s.armies)) if (!isFleet(a)&&!isAirGroup(a)) { if (!landAt.has(a.territoryId)) landAt.set(a.territoryId, []); landAt.get(a.territoryId).push(a); }
  for (const t of Object.values(s.territories)) {
    if (!t.owner) continue;
    const city = s.cities[t.id];
    const here = (landAt.get(t.id) || []).filter(a => s.armies[a.id] && unitCount(a.units) > 0);
    if (!here.length) { if (city?.siege) city.siege = null; continue; }
    const besiegers = here.filter(a => atWar(s, a.owner, t.owner) && a.order && (a.order.stance === 'attack' || a.order.stance === 'raid') && a.order.targetId === t.id);
    const defendersField = here.filter(a => a.owner === t.owner || allied(s, a.owner, t.owner));
    if (!besiegers.length) { if (city?.siege) { city.siege = null; } continue; }
    if (defendersField.length || besiegers.some(a => here.some(b => b.owner !== a.owner && atWar(s, a.owner, b.owner)))) continue; // contested ground cannot be captured
    const raiders = besiegers.filter(a => a.order.stance === 'raid');
    if (raiders.length === besiegers.length) { if(city?.siege)city.siege=null; raid(s, t, raiders, r); continue; }
    // A raid must not take ownership of a separate army's siege.
    const attackerId = besiegers.find(a=>a.owner===city?.siege?.by&&a.order.stance==='attack')?.owner
      ?? besiegers.find(a=>a.order.stance==='attack').owner;
    const attacking=besiegers.filter(a => a.owner === attackerId && a.order.stance === 'attack');
    // A manually commanded siege advances only from its own battle controls.
    if(city?.siege?.by===attackerId && city.siege.manualRounds && [attackerId,t.owner].includes(s.playerCivilizationId)) continue;
    siegeTurn(s, t, city, attacking, r);
  }
  // remove empty armies, then close engagements interrupted by withdrawal or peace
  for (const a of Object.values(s.armies)) if (!unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; }
  pruneActiveEngagements(s);
  for(const a of Object.values(s.armies||{}))if(a.supportFrontId&&(!isAirGroup(a)||s.fronts?.[a.supportFrontId]?.owner!==a.owner||!s.fronts[a.supportFrontId].armies?.length))delete a.supportFrontId;
  recoverDisplacedAirGroups(s);
  AIRMAP=airBases(s);
  for(const f of Object.values(s.fronts||{})) {
    if(!s.civilizations[f.owner]?.isPlayer) continue;
    f.airCoverage = atWar(s,f.owner,f.enemy) && knows(s,f.owner,'aviation') ? (f.line||[]).map(tid=>{const own=airAt(s,f.owner,tid,AIRMAP,true), enemy=airAt(s,f.enemy,tid);return {tid,power:Math.round(own.power),unmanned:Math.round(own.unmanned),mission:effectiveAirMission(s,f.owner),superiority:own.power>enemy};}).filter(x=>x.power>0) : [];
  }
  clearStaleOrders(s);
  saveRng(s, r);
}
/** The owner of enemy galleys that hold tid against civId (no friendly or allied ships there). */
function fleetBlocker(s, civId, tid) {
  return navalZoneBlocker(s,civId,tid);
}
function moveFleet(s, a) {
  const path = findFleetPath(s, a.owner, a.territoryId, a.order.targetId);
  if (!path) { a.order = null; return; }
  let steps = armySpeed(s, a), i = 0;
  while (steps > 0 && i < path.length - 1) {
    if(a.owner===s.playerCivilizationId)(a.lastMarchPath??=[a.territoryId]).push(path[i+1]);
    a.territoryId = path[++i]; steps -= 1;
    if (Object.values(s.armies).some(x => x.territoryId === a.territoryId && isFleet(x) && atWar(s, a.owner, x.owner))) break;
  }
  if (a.territoryId === a.order.targetId && (a.order.stance === 'move' || a.order.stance === 'retreat')) a.order = null;
}
/** A port (Harbor city) is blockaded while enemy galleys hold one of its sea zones and none of its
 *  owner's (or allies') ships contest that zone. */
function updateBlockades(s) {
  const pl = s.playerCivilizationId;
  const fleetsAt = new Set();
  for (const a of Object.values(s.armies)) if (activeNavalFleet(a)) fleetsAt.add(a.territoryId);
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

/**
 * Calculate a force as the sum of its actual armies, not as one synthetic army.
 * Each contingent retains its own health, veterancy, equipment, commander, battle
 * plan, supply, encirclement and temporary combat effects.
 */
// Evaluate once after generals issue their orders and before casualties. An attack
// out of a friendly trench is an offensive action for this army only.
export function trenchDeployment(s,tid,owner,armies) {
  const level=builtTrenchLevel(s,tid,owner);
  const holding=[],outside=[];
  for(const army of armies){
    if(!level||army.owner!==owner||army.territoryId!==tid||isFleet(army)||isAirGroup(army))continue;
    const tactic=tacticOf(s,army,army.units), plan=battlePlanOf(s,army).id;
    const leaves=['charge','flank','armored_breakthrough','feigned_retreat'].includes(tactic) ||
      ['shock_assault','flank_encircle'].includes(plan) || ['attack','raid','retreat'].includes(army.order?.stance);
    (leaves?outside:holding).push(army);
  }
  const protectedMen=countArmiesMen(holding), exposedMen=countArmiesMen(outside);
  return {level,holding,outside,sorties:new Set(outside),
    share:protectedMen/Math.max(1,protectedMen+exposedMen)};
}

function roundTactic(s,army,sorties) {
  const tactic=tacticOf(s,army,army.units);
  // A standing defensive tactic cannot supply a bonus during an assault plan.
  if(sorties?.has(army)&&(tactic==='hold'||tactic==='trench_defense'||(TACTICS[tactic]?.defPct>0&&!TACTICS[tactic]?.atkPct)))
    return battlePlanOf(s,army).id==='flank_encircle'?'flank':null;
  return tactic;
}

export function armyGroupStrength(s, civId, armies, options = {}) {
  const { opposingArmies = [], defending = false, phase = null, trench = null, ...strengthOptions } = options;
  const line=trench??(defending&&!strengthOptions.naval&&strengthOptions.terrainId?
    trenchDeployment(s,strengthOptions.terrainId,civId,armies||[]):null);
  let total = 0;
  for (const army of armies || []) {
    if (!army || !unitCount(army.units)) continue;
    const outside=line?.sorties.has(army);
    const strength = unitsStrength(s, civId, army.units, {
      ...strengthOptions,
      ...(outside?{attacking:true,battleTerrain:strengthOptions.terrainId,terrainId:null,walls:0}:{}),
      general: gpOf(s, army),
      army,
    });
    const plan = battlePlanOf(s, army);
    // R10: each battle phase weighs troop roles, suited plans and tactics, command skill and supply.
    const phaseMultiplier = phase ? phaseArmyMultiplier(s, army, phase, { plan: outside&&plan.id==='hold_line'?'standard':plan.id, tactic: roundTactic(s,army,line?.sorties), rough: strengthOptions.naval ? 0 : (ROUGH[terr(strengthOptions.battleTerrain || strengthOptions.terrainId)?.terrain] || 0) }) : 1;
    const stance=defending&&line?.level&&!outside&&army.order?.stance==='defend'?1.15:1;
    total += strength * stance * phaseMultiplier * (strengthOptions.air||strengthOptions.naval?1:frontCommandMultiplier(s,army)) * (strengthOptions.air
      ? 1
      : armyTacticMultiplier(s, army, opposingArmies, defending&&!outside,line?.sorties));
  }
  return total;
}
const hasMounted = (units) => Object.entries(units).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.mounted);
function engagementKey(tid, naval, a, d) {
  return String(tid) + "|" + (naval ? "naval" : "land") + "|" + [a, d].sort().join("|");
}
function engagementArmies(s, ids) {
  return (ids || []).map(id => s.armies?.[id]).filter(Boolean);
}
function averageCombatResolve(s, armies) {
  let sum = 0, men = 0;
  for (const army of armies) {
    const n = countArmiesMen([army]);
    if (n <= 0) continue;
    men += n;
    sum += n * (army.combatResolve ?? 70);
  }
  return men ? Math.round(sum / men) : 0;
}
function finalizeEngagement(s, engagement, attackerWins, options = {}) {
  if (!engagement || engagement.resolved) return;
  const att = engagementArmies(s, engagement.attackerArmyIds);
  const def = engagementArmies(s, engagement.defenderArmyIds);
  if (options.retreatLosers) {
    const losers = attackerWins ? def : att;
    for (const army of losers) {
      if (!s.armies?.[army.id] || army.territoryId !== engagement.territoryId || !unitCount(army.units)) continue;
      // R10: a general's withdrawal pays the same phase-based terms as a player's retreat order.
      const terms = engagement.decidedBy === "withdrawal" ? withdrawalTerms(s, army) : undefined;
      const outcome = retreat(s, army, null, terms);
      if (terms?.engagement && outcome) recordWithdrawal(engagement, { round: engagement.rounds || 0, turn: s.turn, fromPhase: engagement.phase, side: terms.side, armyId: army.id, army: army.name, to: outcome.to, lossPct: Math.round(outcome.loss * 1000) / 10, pursued: outcome.pursued, general: true });
    }
  }
  const attRem = countArmiesMen(att), defRem = countArmiesMen(def);
  const attLost = Math.max(0, engagement.deployedAttacker - attRem);
  const defLost = Math.max(0, engagement.deployedDefender - defRem);
  const attUnits = merge(att), defUnits = merge(def);
  const aSup = supportOf(attUnits), dSup = supportOf(defUnits);
  const pursuitA = shareOf(attUnits, d => d.mounted || d.role === "armor" || d.role === "lightcav");
  const pursuitD = shareOf(defUnits, d => d.mounted || d.role === "armor" || d.role === "lightcav");
  const attEnc = !!engagement.attackerEncircled, defEnc = !!engagement.defenderEncircled;
  const ratio = clamp(Number(engagement.lastRatio ?? 0.5), 0, 1);
  const attStats = breakdownCasualties({
    deployed: engagement.deployedAttacker, remaining: attRem, isWinner: attackerWins,
    medSavePct: aSup.casualtyPct, encircled: !attackerWins && attEnc,
    pursuitShare: pursuitD, decisive: ratio < 0.45,
  });
  const defStats = breakdownCasualties({
    deployed: engagement.deployedDefender, remaining: defRem, isWinner: !attackerWins,
    medSavePct: dSup.casualtyPct, encircled: attackerWins && defEnc,
    pursuitShare: pursuitA, decisive: ratio < 0.45,
  });
  recordBattleStats(s, {
    attArmies: att, defArmies: def, attackerWins,
    attKia: attStats.killed, defKia: defStats.killed,
    captives: attackerWins ? defStats.captured : attStats.captured,
  });
  addBattleWarExhaustion(s, engagement.attackerId, attLost);
  casualtiesToPopulation(s, engagement.attackerId, attStats.killed);
  addBattleWarExhaustion(s, engagement.defenderId, defLost);
  casualtiesToPopulation(s, engagement.defenderId, defStats.killed);
  const aCiv = engagement.attackerId, dCiv = engagement.defenderId;
  const name = placeName(s, engagement.territoryId);
  const attGeneral = att[0] ? gpOf(s, att[0])?.name || null : null;
  const defGeneral = def[0] ? gpOf(s, def[0])?.name || null : null;
  const report = recordBattleReport(s, {
    territoryId: engagement.territoryId, placeName: name, naval: engagement.naval, siege: false,
    attackerId: aCiv, defenderId: dCiv, attackerWins, attStats, defStats, ratio,
    attGeneral, defGeneral, tacticText: engagement.tacticText || "",
    encircled: attackerWins ? defEnc : attEnc,
    durationTurns: Math.max(1, engagement.rounds || 1),
    durationYears: Math.max(0, Number(engagement.elapsedYears || 0)),
  });
  const winner = attackerWins ? s.civilizations[aCiv] : s.civilizations[dCiv];
  const loser = attackerWins ? s.civilizations[dCiv] : s.civilizations[aCiv];
  const big = winner?.isPlayer || loser?.isPlayer;
  const rankTag = report ? " — " + report.winRankLabel + (report.isLegendary ? " ★" : "") : "";
  // R10: era-specific battle length and the per-phase log travel with the report.
  const battleDays = Number(engagement.battleDays) ||
    Math.max(1, engagement.rounds || 1) * battleTempo(s.civilizations[aCiv]?.eraId, s.civilizations[dCiv]?.eraId).roundDays;
  const decidedBy = engagement.decidedBy || "collapse";
  if (report) Object.assign(report, { battleDays, durationLabel: battleDurationLabel(battleDays), decidedBy, combatProfile: engagement.combatProfile || null, soundUnitIds: engagement.soundUnitIds || [], phases: (engagement.log || []).map(entry => ({ ...entry })) });
  const how = decidedBy === "withdrawal" ? ", forcing a withdrawal," : decidedBy === "morale" ? ", breaking enemy morale," : decidedBy === "resolution" ? ", holding the field," : "";
  news(s)({
    kind: engagement.naval ? "navy" : "battle",
    text: (engagement.naval ? "Sea battle off " : "Battle of ") + name + ": " +
      (winner?.displayName || "The victor") + " defeat" + (winner?.isPlayer ? "" : "s") + " " +
      (loser?.displayName || "the opposing force") + (engagement.tacticText ? " (" + engagement.tacticText + ")" : "") +
      how + " after " + battleDurationLabel(battleDays) + " of fighting" + rankTag + ".",
    civIds: [aCiv, dCiv], territoryId: engagement.territoryId,
    importance: big ? 3 : (report?.isLegendary ? 2 : ((engagement.unitStacksAttacker || 0) + (engagement.unitStacksDefender || 0) > 12 ? 1 : 0)),
  });
  warScore(s, attackerWins ? aCiv : dCiv, attackerWins ? dCiv : aCiv, 1 + (attackerWins ? engagement.unitStacksDefender : engagement.unitStacksAttacker) / 4);
  if (attackerWins && options.rng) for (const army of att) {
    if (s.armies?.[army.id] && unitCount(army.units) > 0 && armyAvgRank(army) >= 2 &&
      options.rng.chance(0.25) &&
      Object.values(s.greatPeople || {}).filter(g => g.civId === army.owner && g.alive).length < maxGreatPeopleCap(s, army.owner)) {
      promoteVeteranFromArmy(s, army.owner, army.id, news(s));
    }
  }
  engagement.status = "resolved";
  engagement.phase = "resolution";
  engagement.resolved = true;
  if (s.activeEngagements) delete s.activeEngagements[engagement.key];
}
/** A persistent battle advances one tactical round; manual advancement never advances the world. */
function fieldBattle(s, tid, attInput, defInput, r, naval = false, { manual = false } = {}) {
  let att = attInput.slice(), def = defInput.slice();
  let aCiv = att[0].owner, dCiv = def[0].owner;
  const key = engagementKey(tid, naval, aCiv, dCiv);
  s.activeEngagements ??= {};
  let engagement = s.activeEngagements[key];
  if (engagement && engagement.attackerId === dCiv && engagement.defenderId === aCiv) {
    const swap = att; att = def; def = swap;
    const cid = aCiv; aCiv = dCiv; dCiv = cid;
  }
  if (!engagement) {
    engagement = {
      key, territoryId: tid, naval, attackerId: aCiv, defenderId: dCiv,
      attackerArmyIds: [], defenderArmyIds: [],
      deployedAttacker: 0, deployedDefender: 0, unitStacksAttacker: 0, unitStacksDefender: 0,
      startedTurn: s.turn, rounds: 0, elapsedYears: 0, phase: "opening", phaseDepth: 1,
      status: "active", attackerEncircled: false, defenderEncircled: false,
    };
    s.activeEngagements[key] = engagement;
  }
  const addParticipants = (armies, ids, side) => {
    for (const army of armies) {
      if (!army || ids.includes(army.id)) continue;
      ids.push(army.id);
      const men = countArmiesMen([army]);
      if (side === "attacker") { engagement.deployedAttacker += men; engagement.unitStacksAttacker += unitCount(army.units); }
      else { engagement.deployedDefender += men; engagement.unitStacksDefender += unitCount(army.units); }
    }
  };
  addParticipants(att, engagement.attackerArmyIds, "attacker");
  addParticipants(def, engagement.defenderArmyIds, "defender");
  const activeAtt = engagementArmies(s, engagement.attackerArmyIds).filter(a => a.territoryId === tid && unitCount(a.units) > 0);
  const activeDef = engagementArmies(s, engagement.defenderArmyIds).filter(a => a.territoryId === tid && unitCount(a.units) > 0);
  if (!activeAtt.length || !activeDef.length) return;
  att = activeAtt; def = activeDef;
  if (!manual && engagement.lastAdvancedTurn === s.turn) return;
  // A player-controlled battle that has switched to manual rounds waits for its own Advance button.
  // Explicit delegation/observation can still use the established campaign scheduling pending review.
  if (!manual && engagement.manualRounds && [...att, ...def].some(a => a.owner === s.playerCivilizationId && engagementControlOf(s,a) === 'command')) return;
  // Retain participating equipment before losses for truthful audiovisual reports.
  engagement.soundUnitIds = [...new Set([...(engagement.soundUnitIds || []), ...[...att, ...def].flatMap(a => Object.keys(a.units || {}).filter(id => a.units[id] > 0))])];
  // R10: research sets the battle's phase profile (the more advanced side's applies), the era sets its
  // tempo, and the phases run in cycles. Generals of delegated armies choose this phase's plan and
  // tactic now; the player's orders were given between rounds.
  const domain = naval ? 'naval' : 'land';
  const profile = sharedCombatProfile(s, aCiv, dCiv, domain);
  const tempo = battleTempo(s.civilizations[aCiv]?.eraId, s.civilizations[dCiv]?.eraId);
  const round = (engagement.rounds || 0) + 1;
  const place = battleRound(profile, round, tempo, domain);
  const phase = place.phase;
  const intensity = engagementPhaseIntensity(phase);
  const commanded = prepareBattleRound(s, engagement, att, def, phase, tacticMult);
  const attBefore = countArmiesMen(att), defBefore = countArmiesMen(def);
  const showRound=aCiv===s.playerCivilizationId||dCiv===s.playerCivilizationId;
  const beforeFormation=showRound?{blue:battleFormationSnapshot(att),red:battleFormationSnapshot(def)}:null;
  const au = merge(att), du = merge(def);
  const aEnc = !naval && att.some(a => isEncircled(s, a, terr));
  const dEnc = !naval && def.some(d => isEncircled(s, d, terr));
  const sky = airCombatMults(s, tid, aCiv, dCiv, au, du, naval);
  const orbit = orbitalSkyMults(s, aCiv, dCiv);
  const aProfile = domainForceProfile(s,aCiv,au), dProfile = domainForceProfile(s,dCiv,du);
  const aDomain = domainPhaseModifier(s,aCiv,aProfile,dProfile,phase,domain,{lowSupply:att.every(a=>a.lowSupply)});
  const dDomain = domainPhaseModifier(s,dCiv,dProfile,aProfile,phase,domain,{lowSupply:def.every(a=>a.lowSupply)});
  const trench=naval?null:trenchDeployment(s,tid,dCiv,def);
  const trenchLv=trench?.level||0;
  const lineSnapshot=()=>({
    holding:battleFormationSnapshot(trench.holding),outside:battleFormationSnapshot(trench.outside)
  });
  const beforeLine=showRound&&trenchLv?lineSnapshot():null;
  const aS = armyGroupStrength(s, aCiv, att, { trench, attacking: true, naval, vs: du, vsCivId: dCiv, battleTerrain: tid, opposingArmies: def, phase }) * r.range(0.85, 1.15) * diffMult(s, aCiv) * sky.attacker * orbit.attacker * (naval ? navalCompositionModifier(au, du, UNIT_BY_ID) : 1) * aDomain * combatReadinessMultiplier(s, att);
  const dS = armyGroupStrength(s, dCiv, def, { trench, attacking: false, terrainId: tid, naval, vs: au, vsCivId: aCiv, opposingArmies: att, defending: true, phase }) * r.range(0.85, 1.15) * diffMult(s, dCiv) * (!trenchLv && def.some(d => d.order?.stance === "defend") ? 1.15 : 1) * sky.defender * orbit.defender * (naval ? navalCompositionModifier(du, au, UNIT_BY_ID) : 1) * dDomain * combatReadinessMultiplier(s, def);
  const attackerAhead = aS >= dS;
  const ratio = attackerAhead ? dS / Math.max(1, aS) : aS / Math.max(1, dS);
  // Per-turn losses are intentionally smaller than the old one-turn battle resolver; each phase scales them.
  const winLoss = (0.025 + 0.05 * ratio) * intensity, loseLoss = (0.08 + 0.09 * (1 - ratio)) * intensity;
  const aSup = supportOf(au), dSup = supportOf(du);
  const trenchProtection=trenchLv*trenchProtectionFactor(au);
  const aMed = (1 + aSup.casualtyPct / 100) * (1+.10*trenchProtection*(trench?.share||0));
  const aTraining=engagementTrainingAward(s,engagement,aCiv,attackerAhead,0.7+ratio),dTraining=engagementTrainingAward(s,engagement,dCiv,!attackerAhead,0.7+ratio);
  const trainedCommanders=new Set();
  for (const army of att) {
    const mult = 1 * (battlePlanOf(s, army).casMult ?? 1) * (GOLD_SKILLS[s.greatPeople?.[army.generalId]?.goldSkill]?.casMult ?? 1);
    // Morale answers the losses the army actually took (the planned share is bounded first).
    const before = countArmiesMen([army]);
    applyArmyCasualties(army, clamp((attackerAhead ? winLoss : loseLoss) * aMed * mult, 0.02, 0.95));
    const loss = before > 0 ? Math.max(0, (before - countArmiesMen([army])) / before) : 0;
    applyCombatOutcome(s, army, { casualtyShare: loss, won: attackerAhead, encircled: aEnc });
    if (unitCount(army.units) > 0) {
      grantArmyExperience(army, attackerAhead, 0.7 + ratio,aTraining);
      if(army.generalId&&!trainedCommanders.has(army.generalId)){grantCommanderExperience(s,army,attackerAhead,aTraining);trainedCommanders.add(army.generalId);}
    }
  }
  for (const army of def) {
    const outside=trench?.sorties.has(army), protectedHere=trenchLv>0&&!outside;
    const dMed=(1+dSup.casualtyPct/100)/(1+(protectedHere ? .08*trenchProtection : 0));
    const plan=battlePlanOf(s,army);
    const mult = (protectedHere && s.civilizations[army.owner]?.industrialDoctrine === 'trench_attrition' && knows(s,army.owner,'telegraph') && knows(s,army.owner,'trench_warfare') ? INDUSTRIAL_DOCTRINES.trench_attrition.casualtyMult : 1) * (outside&&plan.id==='hold_line'?1:(plan.casMult ?? 1)) * (GOLD_SKILLS[s.greatPeople?.[army.generalId]?.goldSkill]?.casMult ?? 1);
    const before = countArmiesMen([army]);
    applyArmyCasualties(army, clamp((attackerAhead ? loseLoss : winLoss) * dMed * mult, 0.02, 0.95));
    const loss = before > 0 ? Math.max(0, (before - countArmiesMen([army])) / before) : 0;
    applyCombatOutcome(s, army, { casualtyShare: loss, won: !attackerAhead, encircled: dEnc });
    if (unitCount(army.units) > 0) {
      grantArmyExperience(army, !attackerAhead, 0.7 + ratio,dTraining);
      if(army.generalId&&!trainedCommanders.has(army.generalId)){grantCommanderExperience(s,army,!attackerAhead,dTraining);trainedCommanders.add(army.generalId);}
    }
  }
  engagement.rounds++;
  engagement.elapsedYears = Number(engagement.elapsedYears || 0) + (manual ? tempo.roundDays / 365.25 : yearsPerTurn(s.calendar?.eraId || s.civilizations[aCiv]?.eraId || 'ancient'));
  engagement.lastAdvancedTurn = s.turn;
  engagement.lastRatio = ratio;
  engagement.lastAttackerAhead = attackerAhead;
  engagement.attackerEncircled = aEnc;
  engagement.defenderEncircled = dEnc;
  engagement.phaseDepth = combatPhases(profile).length;
  engagement.domain = domain;
  engagement.combatProfile = profile;
  engagement.phase = phase;
  engagement.stage = phaseStage(phase);
  engagement.cycleLength = place.cycleLength;
  engagement.cycle = place.cycle;
  engagement.nextPhase = place.nextPhase; // UI: the phase the next orders are for
  engagement.nextAssessmentRound = place.nextAssessmentRound;
  engagement.battleDays = Number(engagement.battleDays || 0) + tempo.roundDays;
  const tacticIds = armies => [...new Set(armies.map(army => roundTactic(s,army,trench?.sorties)).filter(Boolean))];
  const tacticLabel = armies => tacticIds(armies).map(id => TACTICS[id]?.name).filter(Boolean).join(" / ");
  const attackerTactics = tacticLabel(att), defenderTactics = tacticLabel(def);
  engagement.tacticText = attackerTactics && defenderTactics ? attackerTactics + " vs " + defenderTactics : "";
  engagement.attackerResolve = averageCombatResolve(s, att);
  engagement.defenderResolve = averageCombatResolve(s, def);
  engagement.attackerRemaining = countArmiesMen(att);
  engagement.defenderRemaining = countArmiesMen(def);
  engagement.attackerPressure = Math.round((aS / Math.max(1, dS)) * 100);
  engagement.lastRound = { phase, attackerStrength: Math.round(aS), defenderStrength: Math.round(dS), attackerAir: sky.attacker, defenderAir: sky.defender, attackerAirPower:sky.attackerPower, defenderAirPower:sky.defenderPower, attackerUnmanned:sky.attackerUnmanned, defenderUnmanned:sky.defenderUnmanned, attackerAirMission:sky.attackerMission, defenderAirMission:sky.defenderMission, attackerOrbit:orbit.attacker, defenderOrbit:orbit.defender, attackerOrbitalPower:orbit.attackerPower, defenderOrbitalPower:orbit.defenderPower, attackerDomain: aDomain, defenderDomain: dDomain, attackerSupply: att.filter(a => !a.lowSupply).length, defenderSupply: def.filter(a => !a.lowSupply).length };
  engagement.visualCues = {naval, trenches:trenchLv, artillery:aProfile.artillery>0||dProfile.artillery>0, armor:aProfile.armor>0||dProfile.armor>0, unmanned:aProfile.unmanned>0||dProfile.unmanned>0, electronic:aProfile.network>0||dProfile.network>0, ranged:Object.keys({...au,...du}).some(id=>UNIT_BY_ID[id]?.ranged), energy:[...Object.entries(au).map(([id,n])=>[aCiv,id,n]),...Object.entries(du).map(([id,n])=>[dCiv,id,n])].some(([c,id,n])=>n>0 && /laser|plasma|railgun|ion_|antimatter/.test(id) && UNIT_BY_ID[id] && (!UNIT_BY_ID[id].requires||knows(s,c,UNIT_BY_ID[id].requires)))};
  engagement.updatedTurn = s.turn;
  const plans = armies => [...new Set(armies.map(army => battlePlanOf(s, army).id))];
  const roundEntry = {
    round: engagement.rounds, turn: s.turn, phase, stage: engagement.stage, cycle: engagement.cycle,
    pressure: engagement.attackerPressure,
    attackerLost: Math.max(0, attBefore - engagement.attackerRemaining), defenderLost: Math.max(0, defBefore - engagement.defenderRemaining),
    attackerRemaining: engagement.attackerRemaining, defenderRemaining: engagement.defenderRemaining,
    attackerResolve: engagement.attackerResolve, defenderResolve: engagement.defenderResolve,
    attackerOrbit:orbit.attacker, defenderOrbit:orbit.defender, attackerOrbitalPower:orbit.attackerPower, defenderOrbitalPower:orbit.defenderPower,
    attackerAir:sky.attacker, defenderAir:sky.defender, attackerAirPower:sky.attackerPower, defenderAirPower:sky.defenderPower,
    attackerPlans: plans(att), defenderPlans: plans(def), attackerTactics: tacticIds(att), defenderTactics: tacticIds(def),
    attackerDelegated: commanded.some(a => att.includes(a)), defenderDelegated: commanded.some(a => def.includes(a)),
  };
  if(trenchLv)roundEntry.trench={level:trenchLv,holding:trench.holding.length,outside:trench.outside.length};
  if(beforeFormation)engagement.lastFormationRound={round:engagement.rounds,before:beforeFormation,after:{blue:battleFormationSnapshot(att),red:battleFormationSnapshot(def)},
    ...(beforeLine?{trench:{level:trenchLv,before:beforeLine,after:lineSnapshot()}}:{})};
  logBattleRound(engagement, roundEntry);
  if(s.battleLabTrace){s.battleLabTrace.trench=engagement.lastFormationRound?.trench;s.battleLabTrace.round={...structuredClone(roundEntry),attackerStrength:Math.round(aS),defenderStrength:Math.round(dS)};}
  // The assessment weighs the whole cycle, so its pressure is tallied here rather than read back from the bounded log.
  if (engagement.cycleTally?.cycle !== engagement.cycle) engagement.cycleTally = { cycle: engagement.cycle, pressure: 0, rounds: 0 };
  engagement.cycleTally.pressure += engagement.attackerPressure;
  engagement.cycleTally.rounds += 1;
  clearBattleRound(commanded);
  // Dead or withdrawn contingents cannot inflate the morale of troops still on the field.
  const moraleBroken = armies => {
    const living = armies.filter(a => unitCount(a.units) > 0);
    return living.length > 0 && living.every(a => (a.morale ?? 70) <= 12);
  };
  const attMoraleBroken = moraleBroken(att), defMoraleBroken = moraleBroken(def);
  const attCollapsed = attMoraleBroken || !att.some(a => unitCount(a.units) > 0) || engagementShouldCollapse({ remaining: engagement.attackerRemaining, deployed: engagement.deployedAttacker, resolve: engagement.attackerResolve });
  const defCollapsed = defMoraleBroken || !def.some(a => unitCount(a.units) > 0) || engagementShouldCollapse({ remaining: engagement.defenderRemaining, deployed: engagement.deployedDefender, resolve: engagement.defenderResolve });
  const defenderPressure = 10000 / Math.max(1, engagement.attackerPressure);
  if (attCollapsed || defCollapsed) {
    const attackerWins = defCollapsed && !attCollapsed ? true : attCollapsed && !defCollapsed ? false : attackerAhead;
    engagement.decidedBy = (attackerWins ? defMoraleBroken : attMoraleBroken) ? "morale" : "collapse";
    finalizeEngagement(s, engagement, attackerWins, { retreatLosers: true, rng: r });
  } else if (generalsWithdraw(s, att, engagement.attackerResolve, engagement.attackerPressure) || generalsWithdraw(s, def, engagement.defenderResolve, defenderPressure)) {
    // R10: a delegated general breaks off a lost battle; the army falls back with retreat losses.
    engagement.decidedBy = "withdrawal";
    finalizeEngagement(s, engagement, !generalsWithdraw(s, att, engagement.attackerResolve, engagement.attackerPressure), { retreatLosers: true, rng: r });
  } else if (place.endsCycle) {
    // R10: at the end of each phase cycle the commanders assess the field. Forces that still hold fight
    // on into another cycle; a side whose morale has given way falls back, and if both have given way a
    // clear edge over the cycle decides who holds the field, or else the attack stalls.
    const pressure = engagement.cycleTally.pressure / Math.max(1, engagement.cycleTally.rounds);
    let verdict = assessEngagement({ pressure, attackerResolve: engagement.attackerResolve, defenderResolve: engagement.defenderResolve, attackerMorale: averageMorale(att), defenderMorale: averageMorale(def) });
    if (verdict === "stalemate" && !att.every(army => retreatTarget(s, army))) verdict = null; // no way back: the fight goes on
    roundEntry.assessment = verdict ? (verdict === "stalemate" ? "stalemate" : verdict + "_holds") : "continue";
    if (verdict === "attacker" || verdict === "defender") {
      engagement.decidedBy = "morale";
      finalizeEngagement(s, engagement, verdict === "attacker", { retreatLosers: true, rng: r });
    } else if (verdict === "stalemate") {
      // Both sides are spent: the attack is called off, the attackers fall back, and no one wins.
      engagement.decidedBy = "exhaustion";
      for (const army of att) {
        const terms = withdrawalTerms(s, army);
        const outcome = retreat(s, army, null, terms);
        if (outcome) recordWithdrawal(engagement, { round: engagement.rounds, turn: s.turn, fromPhase: phase, side: "attacker", armyId: army.id, army: army.name, to: outcome.to, lossPct: Math.round(outcome.loss * 1000) / 10, pursued: outcome.pursued, general: true });
      }
      recordEngagementStalemate(s, engagement, "exhaustion");
      delete s.activeEngagements[engagement.key];
    } else if (s.civilizations[aCiv]?.isPlayer || s.civilizations[dCiv]?.isPlayer) news(s)({
      kind: naval ? "navy" : "battle",
      text: (naval ? "The fleets off " : "The armies at ") + placeName(s, tid) + " take stock. Both sides still hold, so the battle goes on.",
      civIds: [aCiv, dCiv], territoryId: tid, importance: 1,
    });
  } else if (engagement.rounds === 1) {
    const playerInvolved = s.civilizations[aCiv]?.isPlayer || s.civilizations[dCiv]?.isPlayer;
    if (playerInvolved) news(s)({
      kind: naval ? "navy" : "battle",
      text: (naval ? "Fleet engagement begins off " : "Engagement begins at ") + placeName(s, tid) + ". The battle remains unresolved.",
      civIds: [aCiv, dCiv], territoryId: tid, importance: 2,
    });
  }
}

/**
 * Resolve exactly one selected land/naval/trench engagement on a transactional
 * campaign draft. No turn pipeline, world movement or AI planning is invoked.
 * expectedRound rejects stale/repeated requests from an obsolete battle panel.
 */
export function advanceSelectedEngagement(s, civId, key, expectedRound) {
  const e = s.activeEngagements?.[key];
  if (civId !== s.playerCivilizationId || !e || e.resolved || ![e.attackerId,e.defenderId].includes(civId))
    return {ok:false,reason:'That battle is not under your command.'};
  if (!Number.isInteger(expectedRound) || expectedRound !== (e.rounds || 0))
    return {ok:false,reason:'The battle has changed. Reopen it before advancing.'};
  if (!atWar(s,e.attackerId,e.defenderId)) return {ok:false,reason:'The nations are no longer at war.'};
  const here=(ids,owner)=>engagementArmies(s,ids).filter(a=>a.owner===owner && a.territoryId===e.territoryId && unitCount(a.units)>0 && !isAirGroup(a) && isFleet(a)===!!e.naval);
  const att=here(e.attackerArmyIds,e.attackerId),def=here(e.defenderArmyIds,e.defenderId);
  if (!att.length || !def.length) return {ok:false,reason:'Both forces must still be present to advance.'};
  const ids=new Set([...att,...def].map(a=>a.id));
  // Shared forces cannot be independently damaged in two active sessions.
  if (Object.values(s.activeEngagements||{}).some(other=>other.key!==key && other.territoryId===e.territoryId && atWar(s,other.attackerId,other.defenderId) && [...(other.attackerArmyIds||[]),...(other.defenderArmyIds||[])].some(id=>ids.has(id))))
    return {ok:false,reason:'A participating force is in another battle. Resolve the overlapping engagement first.'};
  if ([...att,...def].some(a=>a.order?.stance==='retreat'))
    return {ok:false,reason:'A committed withdrawal is pending. Use Withdraw in battle for your force, or resolve the standing order.'};
  const reports=new Set((s.battleReports||[]).map(r=>r.id));
  const previousAirMap=AIRMAP;
  const r=rngOf(s);
  immediateBattleStates.add(s);
  try {
    AIRMAP=airBases(s);
    e.manualRounds=true;
    fieldBattle(s,e.territoryId,att,def,r,!!e.naval,{manual:true});
    if (e.rounds!==expectedRound+1) return {ok:false,reason:'The selected battle could not advance.'};
    for(const id of ids){const a=s.armies[id];if(a&&!unitCount(a.units)){releaseGeneral(s,a);delete s.armies[id];}}
    saveRng(s,r);
    const report=(s.battleReports||[]).findLast(x=>!reports.has(x.id)&&x.territoryId===e.territoryId);
    return {ok:true,round:e.rounds,resolved:!s.activeEngagements?.[key],reportId:report?.id||null,summary:'Battle round '+e.rounds+' resolved.'};
  } finally {
    AIRMAP=previousAirMap;
    immediateBattleStates.delete(s);
  }
}

/**
 * Explicit player-requested burst of up to four independent rounds.
 * Uses the existing generals' decisions or standing orders, never the world pipeline.
 * The Session commits the entire burst atomically; any failure rolls it back.
 */
export function advanceDelegatedEngagement(s,civId,key,expectedRound) {
  const e=s.activeEngagements?.[key];
  if(civId!==s.playerCivilizationId||!e||e.resolved||![e.attackerId,e.defenderId].includes(civId)||
     !Number.isInteger(expectedRound)||expectedRound!==(e.rounds||0))
    return {ok:false,reason:'The battle has changed. Reopen it before advancing.'};
  const participants=()=>engagementArmies(s,[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])])
    .filter(a=>a.owner===civId&&a.territoryId===e.territoryId&&unitCount(a.units)>0);
  const canRun=()=>{const own=participants();return own.length>0&&own.every(a=>['delegate','observe'].includes(engagementControlOf(s,a)));};
  if(!canRun())return {ok:false,reason:'Delegate all your participating forces or select Observe first.'};
  let last=null,advanced=0;
  while(advanced<4&&s.activeEngagements?.[key]&&canRun()){
    last=advanceSelectedEngagement(s,civId,key,expectedRound+advanced);
    if(!last.ok)return last; // Session discards the transactional draft on failure.
    advanced++;
    if(last.resolved)break;
  }
  if(!advanced)return {ok:false,reason:'No battle rounds could advance.'};
  return {...last,advanced,summary:advanced+' battle round'+(advanced===1?'':'s')+' resolved. Campaign turn unchanged.'};
}

/** Read-only quote for a specific player army still in this engagement. */
export function engagementWithdrawalOptions(s,civId,key,armyId) {
  const e=s.activeEngagements?.[key],a=s.armies?.[armyId];
  if(civId!==s.playerCivilizationId||!e||e.resolved||!a||a.owner!==civId||a.territoryId!==e.territoryId||!unitCount(a.units)||
    !atWar(s,e.attackerId,e.defenderId)||![...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(armyId))return [];
  if(Object.values(s.activeEngagements||{}).some(other=>other.key!==key&&other.territoryId===a.territoryId&&
    atWar(s,other.attackerId,other.defenderId)&&[...(other.attackerArmyIds||[]),...(other.defenderArmyIds||[])].includes(armyId)))return [];
  const routes=isFleet(a)?fleetNeighbors(s,a.owner,a.territoryId,friendlyPort(s,a.owner)):(terr(a.territoryId)?.adj||[]);
  return routes.filter(targetId=>safeWithdrawalRoute(s,a,targetId)&&validateOrder({type:'army_move',civId,armyId,targetId,stance:'retreat'},s,[])===true);
}

/** Immediate, independently timed withdrawal; does not consume a combat phase or world turn. */
export function withdrawSelectedArmy(s,civId,key,armyId,targetId,expectedRound) {
  const e=s.activeEngagements?.[key];
  if(!e||!Number.isInteger(expectedRound)||expectedRound!==(e.rounds||0))
    return {ok:false,reason:'The battle has changed. Reopen it before withdrawing.'};
  if(!engagementWithdrawalOptions(s,civId,key,armyId).includes(targetId))
    return {ok:false,reason:'That army cannot withdraw by this route.'};
  const a=s.armies[armyId],terms=withdrawalTerms(s,a);
  if(terms.engagement!==e)return {ok:false,reason:'Resolve the other engagement before withdrawing.'};
  const before=countArmiesMen([a]),knownReports=new Set((s.battleReports||[]).map(r=>r.id));
  immediateBattleStates.add(s);
  try {
    reclaimArmyCommand(s,a);
    e.manualRounds=true;
    const outcome=retreat(s,a,targetId,terms);
    if(!outcome)return {ok:false,reason:'Withdrawal could not be resolved.'};
    recordWithdrawal(e,{round:e.rounds||0,turn:s.turn,fromPhase:e.phase,side:terms.side,armyId:a.id,army:a.name,
      to:outcome.to,lossPct:Math.round(outcome.loss*1000)/10,pursued:outcome.pursued});
    const remaining=countArmiesMen([a]),lost=Math.max(0,before-remaining);
    if(!unitCount(a.units)){releaseGeneral(s,a);delete s.armies[a.id];}
    const active=ids=>engagementArmies(s,ids).filter(x=>x.territoryId===e.territoryId&&unitCount(x.units)>0);
    const att=active(e.attackerArmyIds),def=active(e.defenderArmyIds);
    e.attackerRemaining=countArmiesMen(att);e.defenderRemaining=countArmiesMen(def);
    e.attackerResolve=averageCombatResolve(s,att);e.defenderResolve=averageCombatResolve(s,def);
    if(!att.length||!def.length){
      e.decidedBy='withdrawal';
      if(att.length||def.length)finalizeEngagement(s,e,att.length>0,{retreatLosers:false});
      else{recordEngagementStalemate(s,e,'mutual_withdrawal');delete s.activeEngagements[key];}
    }
    const report=(s.battleReports||[]).findLast(x=>!knownReports.has(x.id)&&x.territoryId===e.territoryId);
    return {ok:true,resolved:!s.activeEngagements?.[key],round:e.rounds||0,reportId:report?.id||null,losses:lost,
      summary:a.name+' withdrew to '+placeName(s,outcome.to)+'.'};
  } finally {immediateBattleStates.delete(s);}
}

function recordEngagementStalemate(s, engagement, status = 'mutual_withdrawal') {
  const att = engagementArmies(s, engagement.attackerArmyIds);
  const def = engagementArmies(s, engagement.defenderArmyIds);
  const attRemaining = countArmiesMen(att), defRemaining = countArmiesMen(def);
  const attLost = Math.max(0, engagement.deployedAttacker - attRemaining);
  const defLost = Math.max(0, engagement.deployedDefender - defRemaining);
  addBattleWarExhaustion(s, engagement.attackerId, attLost);
  casualtiesToPopulation(s, engagement.attackerId, attLost);
  addBattleWarExhaustion(s, engagement.defenderId, defLost);
  casualtiesToPopulation(s, engagement.defenderId, defLost);
  s.engagementHistory ??= [];
  s.engagementHistory.push({
    key: engagement.key, territoryId: engagement.territoryId,
    attackerId: engagement.attackerId, defenderId: engagement.defenderId,
    status, rounds: engagement.rounds || 0,
    durationYears: Math.max(0, Number(engagement.elapsedYears || 0)),
    attackerRemaining: attRemaining, defenderRemaining: defRemaining,
    turn: s.turn,
  });
  if (s.engagementHistory.length > 100) s.engagementHistory.splice(0, s.engagementHistory.length - 100);
  news(s)({
    kind: engagement.naval ? 'navy' : 'battle',
    text: (status === 'ceasefire' ? 'A ceasefire ends fighting at ' : engagement.naval ? 'Both fleets disengage near ' : 'Both armies disengage at ') +
      placeName(s, engagement.territoryId) + ' after ' + (engagement.rounds || 0) +
      ' battle rounds. No decisive victory was achieved.',
    civIds: [engagement.attackerId, engagement.defenderId],
    territoryId: engagement.territoryId, importance: 1,
  });
}
/** Close engagements when a side voluntarily withdraws, is destroyed, or peace ends the fighting. */
function pruneActiveEngagements(s) {
  for (const engagement of Object.values(s.activeEngagements || {})) {
    if (!atWar(s, engagement.attackerId, engagement.defenderId)) {
      recordEngagementStalemate(s, engagement, 'ceasefire');
      delete s.activeEngagements[engagement.key];
      continue;
    }
    if (engagement.lastAdvancedTurn === s.turn && engagement.status === "active") continue;
    const att = engagementArmies(s, engagement.attackerArmyIds);
    const def = engagementArmies(s, engagement.defenderArmyIds);
    const attHere = att.filter(a => a.territoryId === engagement.territoryId && unitCount(a.units) > 0);
    const defHere = def.filter(a => a.territoryId === engagement.territoryId && unitCount(a.units) > 0);
    if (attHere.length && defHere.length) continue;
    // R10: a side whose armies still exist elsewhere withdrew; a side with no armies left was destroyed.
    if (attHere.length && !defHere.length) {
      engagement.decidedBy ||= def.some(a => unitCount(a.units) > 0) ? 'withdrawal' : 'collapse';
      finalizeEngagement(s, engagement, true, { retreatLosers: false });
    }
    else if (defHere.length && !attHere.length) {
      engagement.decidedBy ||= att.some(a => unitCount(a.units) > 0) ? 'withdrawal' : 'collapse';
      finalizeEngagement(s, engagement, false, { retreatLosers: false });
    }
    else { recordEngagementStalemate(s, engagement, 'mutual_withdrawal'); delete s.activeEngagements[engagement.key]; }
  }
}
/* ---------- Medieval: commanded battles ---------- */
const shareOf = (units, pred) => { let n = 0, k = 0; for (const [u, c] of Object.entries(units)) { n += c; if (pred(UNIT_BY_ID[u] || {})) k += c; } return n ? k / n : 0; };
/** An army's tactic: the commander's choice (Chivalry), else the AI's reading of its own troops. */
export function tacticOf(s, army, units) {
  const commanded = army.battleCommand?.tactic; // R10: a delegated general's choice for this round
  if (commanded && tacticEligibility(s, army, commanded) === true) return commanded;
  if (army.tactic && !army.auto && tacticEligibility(s, army, army.tactic) === true) return army.tactic;
  if (isFleet(army)) return tacticsFor(s,army).filter(([id])=>tacticEligibility(s,army,id)===true).sort(([a],[b])=>Math.max(tacticMult(b,null,units,false),tacticMult(b,null,units,true))-Math.max(tacticMult(a,null,units,false),tacticMult(a,null,units,true))||a.localeCompare(b))[0]?.[0]||null;
  const m = shareOf(units, d => d.mounted), rg = shareOf(units, d => d.ranged);
  const preferred=s.civilizations[army.owner]?.isPlayer&&!army.auto?'hold':m>=0.4?'charge':rg>=0.4?'skirmish':(hashString(army.id)%2?'flank':'hold');
  return tacticEligibility(s,army,preferred)===true?preferred:tacticsFor(s,army).find(([id])=>tacticEligibility(s,army,id)===true)?.[0]||null;
}
export function tacticMult(mine, theirs, units, defending) {
  const tactic = TACTICS[mine];
  if (!tactic) return 1;
  let pct = (defending ? tactic.defPct : tactic.atkPct) || 0;
  pct += (tactic.rangedPct || 0) * shareOf(units, d => d.ranged);
  pct += (tactic.armorPct || 0) * shareOf(units, d => d.role === 'armor');
  // Naval tactics of the steam, missile and carrier ages scale with the fleet's make-up.
  if (tactic.subPct) pct += tactic.subPct * shareOf(units, d => navalRole(d) === 'submarine');
  if (tactic.screenPct) pct += tactic.screenPct * shareOf(units, d => navalRole(d) === 'screen');
  if (tactic.carrierPct) pct += tactic.carrierPct * shareOf(units, d => navalRole(d) === 'carrier');
  if (tactic.standoffPct) pct += tactic.standoffPct * shareOf(units, d => d.naval&&/missile|railgun|laser|antimatter|plasma/.test(d.id));
  if (theirs && tactic.beats === theirs) pct += TACTIC_RULES.win;
  if (theirs && TACTICS[theirs]?.beats === mine) pct += TACTIC_RULES.lose;
  if (mine === 'charge') pct += TACTIC_RULES.mountedCharge * shareOf(units, d => d.mounted);
  if (mine === 'skirmish') pct += TACTIC_RULES.rangedSkirmish * shareOf(units, d => d.ranged);
  if (mine === 'hold' && defending) pct += TACTIC_RULES.holdDefending;
  return Math.max(.75,Math.min(1.40,1+pct/100));
}

/** Resolve one army's tactic against the weighted mix of opposing army tactics. */
export function armyTacticMultiplier(s, army, opposingArmies, defending = false, sorties=null) {
  const enemy = (opposingArmies || []).filter(a => unitCount(a?.units) > 0);
  const enemyTotal = enemy.reduce((n, a) => n + unitCount(a.units), 0);
  if (!army) return 1;
  const mine = roundTactic(s,army,sorties);
  if (!enemyTotal) return tacticMult(mine, null, army.units, defending);
  let weighted = 0;
  for (const opponent of enemy) {
    const enemyWeight = unitCount(opponent.units) / enemyTotal;
    const theirs = roundTactic(s,opponent,sorties);
    weighted += enemyWeight * tacticMult(mine, theirs, army.units, defending);
  }
  return weighted;
}
function diffMult(s, civId) { const D = difficultyOf(s); return s.civilizations[civId]?.isPlayer ? D.playerCombat : D.aiCombat; }
function casualties(units, share) {
  for (const u of Object.keys(units)) { const loss = Math.round(units[u] * share); units[u] = Math.max(0, units[u] - loss); if (!units[u]) delete units[u]; }
}
/** Where an army can fall back to: the preferred neighbour if reachable, else an own, neutral or allied
 *  neighbour (a port or a clear sea zone for fleets). Undefined when there is no way back. */
function safeWithdrawalRoute(s,a,target) {
  if(!a||!target||(!isZone(target)&&!s.territories?.[target]))return false;
  const routes=isFleet(a)?fleetNeighbors(s,a.owner,a.territoryId,friendlyPort(s,a.owner)):(terr(a.territoryId)?.adj||[]);
  const owner=s.territories?.[target]?.owner;
  return routes.includes(target)&&(isZone(target)?isFleet(a):(!owner||owner===a.owner||allied(s,a.owner,owner)))&&
    !Object.values(s.armies||{}).some(enemy=>enemy.territoryId===target&&isFleet(enemy)===isFleet(a)&&atWar(s,a.owner,enemy.owner));
}
function retreatTarget(s, a, preferredTarget = null) {
  const opts = isFleet(a) ? fleetNeighbors(s, a.owner, a.territoryId, friendlyPort(s, a.owner)) : terr(a.territoryId).adj;
  return preferredTarget && opts.includes(preferredTarget) ? preferredTarget : isFleet(a) ? (opts.find(n => !isZone(n)) ?? opts.find(n => isZone(n) && !Object.values(s.armies).some(x => x.territoryId === n && isFleet(x) && atWar(s, a.owner, x.owner))))
    : opts.find(n => s.territories[n].owner === a.owner) ?? opts.find(n => !s.territories[n].owner || allied(s, a.owner, s.territories[n].owner));
}
/** Fall back to a safe neighbouring territory, losing men to the withdrawal (at most 20%). A voluntary
 *  withdrawal from a battle passes its terms (R10 withdrawalTerms): a scale for the phase just fought,
 *  and whether the enemy on the field can pursue. Returns { to, loss, pursued }, or null if the army
 *  had nowhere to go and was lost. */
function retreat(s, a, preferredTarget = null, { lossScale = 1, pursued: pursuedOnField = false } = {}) {
  if (!s.armies[a.id] || !unitCount(a.units)) return null;
  const back = retreatTarget(s, a, preferredTarget);
  if (back) {
    const withdrawal = withdrawalCapabilityForArmy(s, a, { encircled: !isFleet(a) && isEncircled(s, a, terr), mobility: clamp(armySpeed(s, a) * 20, 0, 100) });
    const pursued = pursuedOnField || Object.values(s.armies || {}).some(enemy => enemy.id !== a.id && enemy.territoryId === back && atWar(s, a.owner, enemy.owner) && (isFleet(a) ? isFleet(enemy) : hasMounted(enemy.units || {})));
    const retreatLoss = clamp(((62 - withdrawal) / 360 + (pursued ? 0.06 : 0)) * (Number(lossScale) || 1), 0, 0.20);
    a.territoryId = back;
    a.order = null;
    a.lastWithdrawalTurn = s.turn;
    a.withdrawalCapability = withdrawal;
    if (retreatLoss > 0) applyArmyCasualties(a, retreatLoss);
    return { to: back, loss: retreatLoss, pursued };
  }
  a.units = {}; releaseGeneral(s, a); delete s.armies[a.id];
  return null;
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
/** Find the actual besieging armies, excluding fleets, raids and contested ground. */
// The siege deck and the simulation must count the same troops, even when
// reinforcements, raiders or neutral armies share this territory.
export function siegeParticipants(s,tid,by) {
  return Object.values(s.armies||{}).filter(a=>a.owner===by && a.territoryId===tid &&
    !isFleet(a) && !isAirGroup(a) && unitCount(a.units)>0 &&
    a.order?.stance==='attack' && a.order.targetId===tid);
}

export function releaseSelectedSiege(s,civId,tid,by,round) {
  const siege=s.cities?.[tid]?.siege, owner=s.territories?.[tid]?.owner;
  if(!siege?.manualRounds || !owner || !civId || s.playerCivilizationId!==civId ||
      ![owner,siege.by].includes(civId) || siege.by!==by ||
      !Number.isInteger(round) || (siege.turns||0)!==round)
    return {ok:false,reason:'This siege has changed. Reopen it to check command.'};
  delete siege.manualRounds;
  return {ok:true,summary:'The siege will continue with the campaign.'};
}

function selectedSiege(s,civId,tid,expectedBy,expectedRound) {
  const t=s.territories?.[tid],city=s.cities?.[tid],siege=city?.siege;
  if(civId!==s.playerCivilizationId||!t?.owner||!siege||city.ruins||![t.owner,siege.by].includes(civId))
    return {ok:false,reason:'No active siege under your command.'};
  if(siege.by!==expectedBy||!Number.isInteger(expectedRound)||expectedRound!==(siege.turns||0))
    return {ok:false,reason:'The siege has changed. Reopen it before advancing.'};
  if(!atWar(s,siege.by,t.owner))return {ok:false,reason:'The nations are no longer at war.'};
  const here=Object.values(s.armies||{}).filter(a=>a.territoryId===tid&&!isFleet(a)&&!isAirGroup(a)&&unitCount(a.units)>0);
  const attackers=siegeParticipants(s,tid,siege.by);
  if(!attackers.length||here.some(a=>a.owner===t.owner||allied(s,a.owner,t.owner)||a.owner!==siege.by&&atWar(s,a.owner,siege.by)))
    return {ok:false,reason:'There is no uncontested siege to advance.'};
  const ids=new Set(attackers.map(a=>a.id));
  if(Object.values(s.activeEngagements||{}).some(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].some(id=>ids.has(id))))
    return {ok:false,reason:'A field battle must be resolved first.'};
  return {ok:true,t,city,siege,attackers};
}
/** A besieger may break off to an adjacent safe destination without ending the world turn. */
export function siegeWithdrawalOptions(s,civId,tid,armyId,by,round){
  const f=selectedSiege(s,civId,tid,by,round);
  if(!f.ok)return [];
  const a=f.attackers.find(x=>x.id===armyId&&x.owner===civId);
  if(!a)return [];
  return (terr(tid)?.adj||[]).filter(targetId=>safeWithdrawalRoute(s,a,targetId)&&
    validateOrder({type:'army_move',civId,armyId,targetId,stance:'retreat'},s,[])===true);
}
export function withdrawSelectedSiegeArmy(s,civId,tid,armyId,targetId,by,round){
  if(!siegeWithdrawalOptions(s,civId,tid,armyId,by,round).includes(targetId))
    return {ok:false,reason:'That besieger cannot withdraw by this route.'};
  const f=selectedSiege(s,civId,tid,by,round),a=s.armies[armyId],before=countArmiesMen([a]);
  immediateBattleStates.add(s);
  try{
    reclaimArmyCommand(s,a);
    const outcome=retreat(s,a,targetId);
    if(!outcome)return {ok:false,reason:'Withdrawal could not be resolved.'};
    const losses=Math.max(0,before-countArmiesMen([a]));
    if(!unitCount(a.units)){releaseGeneral(s,a);delete s.armies[armyId];}
    const resolved=!f.attackers.some(x=>s.armies[x.id]&&x.territoryId===tid&&unitCount(x.units)>0&&x.order?.stance==='attack');
    if(resolved)f.city.siege=null;else f.siege.manualRounds=true;
    news(s)({kind:'siege',text:a.name+' withdrew from '+f.city.name+'.',civIds:[civId,f.t.owner],territoryId:tid,importance:2});
    return {ok:true,resolved,round,losses,summary:a.name+' withdrew. Campaign turn unchanged.'};
  }finally{immediateBattleStates.delete(s);}
}
export function setSelectedSiegeAssault(s,civId,tid,armyId,expectedBy,expectedRound,pending=[]) {
  const found=selectedSiege(s,civId,tid,expectedBy,expectedRound);
  if(!found.ok)return found;
  const army=found.attackers.find(a=>a.id===armyId&&a.owner===civId);
  if(!army)return {ok:false,reason:'That army is not yours to command.'};
  const valid=validateOrder({type:'assault',armyId,civId},s,pending);
  if(valid!==true)return {ok:false,reason:valid};
  army.order={...army.order,assault:true};
  found.siege.manualRounds=true;
  return {ok:true,summary:'Assault ordered for the next siege round.'};
}
export function cancelSelectedAssault(s,civId,tid,expectedBy,expectedRound) {
  const f=selectedSiege(s,civId,tid,expectedBy,expectedRound);
  if(!f.ok)return f;
  if(civId!==expectedBy || !f.attackers.some(a=>a.order.assault))
    return {ok:false,reason:'No assault under your command.'};
  if(!f.city.walls || (f.city.wallHp??100)<=0)
    return {ok:false,reason:'The way is open. The next round is an assault.'};
  for(const army of f.attackers) army.order.assault=false;
  return {ok:true,summary:'Assault canceled. The siege continues.'};
}

export function advanceSelectedSiege(s,civId,tid,expectedBy,expectedRound) {
  const found=selectedSiege(s,civId,tid,expectedBy,expectedRound);
  if(!found.ok)return found;
  const {t,city,siege,attackers}=found;
  const priorOwner=t.owner, reports=new Set((s.battleReports||[]).map(r=>r.id));
  const oldAirMap=AIRMAP,r=rngOf(s);
  immediateBattleStates.add(s);
  try {
    AIRMAP=airBases(s);
    siege.manualRounds=true;
    siegeTurn(s,t,city,attackers,r);
    if(siege.turns!==expectedRound+1)return {ok:false,reason:'The siege could not advance.'};
    for(const a of attackers)if(s.armies[a.id]&&!unitCount(a.units)){releaseGeneral(s,a);delete s.armies[a.id];}
    if(t.owner===priorOwner&&!attackers.some(a=>s.armies[a.id]&&unitCount(a.units)))city.siege=null;
    saveRng(s,r);
    const report=(s.battleReports||[]).findLast(x=>!reports.has(x.id)&&x.territoryId===tid&&x.siege);
    return {ok:true,round:siege.turns,resolved:!city.siege||t.owner!==priorOwner,reportId:report?.id||null,summary:'Siege round '+siege.turns+' resolved.'};
  } finally {AIRMAP=oldAirMap;immediateBattleStates.delete(s);}
}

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
    // R10: a starving garrison fights weaker, and the stormers' morale, fatigue and supply count.
    const stores = clamp((city.foodStore ?? foodStoreCap(city)) / Math.max(1, foodStoreCap(city)), 0, 1);
    const hunger = stores < SIEGE.hungryStores ? 0.85 + 0.15 * stores / SIEGE.hungryStores : 1;
    const orbit=orbitalSkyMults(s,att,t.owner), sky=airCombatMults(s,t.id,att,t.owner,merge(besiegers),city.garrison);
    const gS = (unitsStrength(s, t.owner, city.garrison, { attacking: false, terrainId: t.id, walls: w, vs: merge(besiegers), vsCivId: att }) + unitsStrength(s, t.owner, levy, { attacking: false, walls: w }) * 0.5 + 1 + city.level) * hunger * orbit.defender * sky.defender;
    const aS = armyGroupStrength(s, att, besiegers, { attacking: true, siege: true, vs: city.garrison, vsCivId: t.owner }) * (standing ? SIEGE.stormPenalty : 1) * sky.attacker * orbit.attacker * combatReadinessMultiplier(s, besiegers);
    const need = walled ? (standing ? 1 : 0.9) : 1.1;
    const attDep = countArmiesMen(besiegers), defDep = countUnitsMen(city.garrison) + countUnitsMen(levy);
    const aRoll = aS * r.range(0.85, 1.15), dRoll = gS * need;
    const siegeDuration = { durationTurns: city.siege.turns, durationYears: Math.max(0, (city.siege.turns - 1) * yearsPerTurn(s.calendar?.eraId || 'ancient')) };
    if (aRoll > dRoll) {
      const aLoss = standing ? 0.22 : 0.14;
      for (const a of besiegers) { applyArmyCasualties(a, aLoss); applyCombatOutcome(s, a, { casualtyShare: aLoss, won: true }); }
      const attRem = countArmiesMen(besiegers);
      const attStats = breakdownCasualties({ deployed: attDep, remaining: attRem, isWinner: true, medSavePct: supportOf(au).casualtyPct, decisive: true });
      const defStats = breakdownCasualties({ deployed: defDep, remaining: 0, isWinner: false, encircled: true, decisive: true });
      recordBattleReport(s, { territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: true, attStats, defStats, ratio: dRoll / Math.max(1, aRoll), attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: standing ? 'Stormed Defended Walls' : walled ? 'Breach Assault' : 'City Storming', encircled: true, ...siegeDuration });
      casualtiesToPopulation(s, att, attStats.killed);
      casualtiesToPopulation(s, t.owner, defStats.killed);
      city.garrison = {}; capture(s, t, att, besiegers[0].order.fate, r); return;
    }
    const loss = standing ? 0.35 : 0.25;
    for (const a of besiegers) { applyArmyCasualties(a, loss); applyCombatOutcome(s, a, { casualtyShare: loss, won: false }); if (a.order) a.order.assault = false; }
    casualties(city.garrison, 0.15);
    const attRem = countArmiesMen(besiegers), defRem = countUnitsMen(city.garrison) + Math.round(countUnitsMen(levy) * 0.85);
    const attStats = breakdownCasualties({ deployed: attDep, remaining: attRem, isWinner: false, medSavePct: supportOf(au).casualtyPct });
    const defStats = breakdownCasualties({ deployed: defDep, remaining: defRem, isWinner: true });
    recordBattleReport(s, { territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: false, attStats, defStats, ratio: aRoll / Math.max(1, dRoll), attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: 'Repelled Assault', ...siegeDuration });
    casualtiesToPopulation(s, att, attStats.killed);
    casualtiesToPopulation(s, t.owner, defStats.killed);
    say({ kind: 'siege', text: `${walled ? 'The storming of' : 'The assault on'} ${city.name} is thrown back.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
    return;
  }
  // a proper siege: batter the walls, starve the city
  const engines = Object.entries(au).reduce((n, [u, k]) => n + (UNIT_BY_ID[u]?.siege ? k : 0), 0);
  const gTrait = gpOf(s, besiegers[0]) ? (GREAT_PERSON_TRAITS.find(x => x.id === gpOf(s, besiegers[0]).trait)?.general?.siege || 0) : 0;
  const dmg = (SIEGE.wallDamageBase + SIEGE.wallDamagePerEngine * engines) / city.walls * clamp(y / 2, 0.5, 2) * (1 + gTrait / 100);
  city.wallHp = Math.max(0, (city.wallHp ?? 100) - dmg);
  const orbitalBlockaded = (t.orbitalBlockadeUntil || 0) > (s.turn || 0);
  const supplied = hasHarbor(s, t.id) && !t.blockadedBy && !orbitalBlockaded;
  const eat = (3 + t.pop * 0.15) * clamp(y / 2, 0.5, 2) * (supplied ? SIEGE.seaSupplyMult : (t.blockadedBy || orbitalBlockaded) ? SIEGE.blockadeMult : 1);
  city.foodStore = (city.foodStore ?? foodStoreCap(city)) - eat;
  city.damage = Math.min(100, (city.damage || 0) + 2);
  // R10: disease and short rations thin the besieging camp. Staying in supply, medical support and a
  // quicker end (engines, a blockade, a storm) all reduce it. Small shares accumulate until they bite.
  const medical = clamp(1 + supportOf(au).casualtyPct / 100, 0.4, 1);
  for (const a of besiegers) {
    a.siegeAttrition = (Number(a.siegeAttrition) || 0) + SIEGE.besiegerAttrition * clamp(y / 2, 0.5, 2) * (a.lowSupply ? SIEGE.outOfSupplyAttrition : 1) * medical;
    if (a.siegeAttrition < 0.02) continue;
    const before = countArmiesMen([a]);
    applyArmyCasualties(a, a.siegeAttrition);
    a.siegeAttrition = 0;
    city.siege.attritionLost = (city.siege.attritionLost || 0) + Math.max(0, before - countArmiesMen([a]));
  }
  if (city.foodStore <= 0) {
    const garrisonMen = countUnitsMen(city.garrison);
    casualties(city.garrison, 0.3);
    say({ kind: 'siege', text: `${city.name} surrenders from starvation.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 1 });
    // R10: a siege that ends in surrender is reported like a storm, with the camp's losses to disease.
    const attNow = countArmiesMen(besiegers), lostToCamp = city.siege.attritionLost || 0;
    const attStats = breakdownCasualties({ deployed: attNow + lostToCamp, remaining: attNow, isWinner: true, medSavePct: supportOf(au).casualtyPct });
    const defStats = breakdownCasualties({ deployed: garrisonMen, remaining: 0, isWinner: false, encircled: true });
    casualtiesToPopulation(s, att, attStats.killed);
    casualtiesToPopulation(s, t.owner, defStats.killed);
    recordBattleReport(s, {
      territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: true,
      attStats, defStats,
      ratio: 0.3, attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: 'Starved Into Surrender', encircled: true,
      durationTurns: city.siege.turns, durationYears: Math.max(0, (city.siege.turns - 1) * yearsPerTurn(s.calendar?.eraId || 'ancient')),
    });
    city.garrison = {};
    capture(s, t, att, besiegers[0].order.fate, r);
  } else if (city.wallHp <= 0 && dmg > 0 && city.wallHp + dmg > 0) {
    say({ kind: 'siege', text: `The walls of ${city.name} are breached!`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 0 });
  }
}
function raid(s, t, raiders, r) {
  const att = raiders[0].owner;
  const city = s.cities[t.id];
  const walled = effectiveWalls(city) > 0; // walls keep the town safe; only the countryside is plundered
  const involved = s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer;
  // R10: the garrison rides out against the raiders. Mounted garrisons run raiders down, while mounted
  // raiders strike and get away; the raiders' morale and supply count. A garrison stronger than the
  // raiding party drives it off; a weaker one still cuts the plunder. Land already stripped by earlier
  // raids yields less.
  const garrison = city?.garrison || {};
  const mounted = units => shareOf(units, d => d.mounted || d.role === 'lightcav');
  // A raid is a pursuit outside the walls, not a pitched battle against a stationary pike line.
  // Foot guards still inflict losses and protect loot; mounted guards can actually catch raiders.
  const guard = unitCount(garrison) ? Math.max(0, unitsStrength(s, t.owner, garrison, { attacking: false })) * (0.35 + 1.35 * mounted(garrison)) : 0;
  const raidPower = armyGroupStrength(s, att, raiders, { attacking: true }) * (0.8 + 0.4 * mounted(merge(raiders))) * combatReadinessMultiplier(s, raiders);
  const resistance = guard > 0 ? guard / Math.max(1, raidPower) * r.range(0.85, 1.15) : 0;
  if (resistance >= 1) {
    for (const a of raiders) { applyArmyCasualties(a, 0.08); applyCombatOutcome(s, a, { casualtyShare: 0.08, won: false }); a.order = null; }
    casualties(garrison, 0.04);
    news(s)({ kind: 'raid', text: `The garrison of ${city?.name || terr(t.id).name} drives off ${s.civilizations[att].displayName} raiders.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
    return;
  }
  if (guard > 0) {
    const cost = 0.02 + 0.04 * resistance;
    for (const a of raiders) { applyArmyCasualties(a, cost); applyCombatOutcome(s, a, { casualtyShare: cost, won: true }); }
  }
  const share = (walled ? 0.5 : 1) * (1 - 0.5 * resistance) * (1 - clamp(t.devastation || 0, 0, 60) / 100);
  const loot = Math.min(s.resources[t.owner].gold * 0.15, 5 + t.pop * 0.8) * share;
  const food = Math.min(s.resources[t.owner].food * 0.15, 5 + t.pop) * share;
  s.resources[t.owner].gold -= loot; s.resources[att].gold += loot;
  s.resources[t.owner].food -= food; s.resources[att].food += food;
  t.devastation = Math.min(60, (t.devastation || 0) + 25);
  t.pop = Math.max(0.3, t.pop * 0.97);
  if (s.cities[t.id] && !walled && s.cities[t.id].level === 1) s.cities[t.id].damage = Math.min(100, s.cities[t.id].damage + 35);
  for (const a of raiders) a.order = null;
  const burned = townsOnRaid(s, t.id);
  if (burned) news(s)({ kind: 'raid', text: `Raiders burn ${burned}.`, civIds: [att, t.owner], territoryId: t.id, importance: (s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer) ? 2 : 0 });
  news(s)({ kind: 'raid', text: `${s.civilizations[att].displayName} raid ${terr(t.id).name}, carrying off ${Math.round(loot)} gold${guard > 0 ? ' despite the garrison' : ''}.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
  if (s.cities[t.id]?.damage >= 100) { s.cities[t.id].ruins = true; s.cities[t.id].buildings = []; s.cities[t.id].walls = 0; news(s)({ kind: 'raid', text: `${s.cities[t.id].name} is burned to the ground.`, civIds: [att, t.owner], territoryId: t.id, importance: 2 }); }
}
/** Ownership transfers immediately, with bounded integration based on pre-transfer loyalty and affinity. */
export function capture(s, t, newOwner, fate = 'occupy', r) {
  const oldOwner = t.owner; const city = s.cities[t.id];
  const oldCiv = s.civilizations[oldOwner], newCiv = s.civilizations[newOwner];
  const startingIntegration=occupationIntegration(s,t,newOwner,fate);
  const claimed = noteCapture(s, t.id, oldOwner, newOwner); noteGoalCapture(s, oldOwner, newOwner); // the loser keeps a claim; a claim the winner held is fulfilled
  t.owner = newOwner; t.automation = !newCiv?.isPlayer; t.governorId = null;
  if (t.priorities) t.priorities = null;
  if (t.colony) t.colony = newOwner; // a captured colony stays a colony, of its new master
  t.integration = startingIntegration;
  delete t.culturalIntegration;
  const targetCulture=s.territories[newCiv?.capitalId]?.cultureId;
  if(targetCulture&&t.cultureId&&targetCulture!==t.cultureId)t.culturalIntegration={owner:newOwner,culture:targetCulture,progress:0};
  delete t.revoltRisk;
  delete t.autonomyUntil;
  if (claimed) t.integration = Math.min(100, t.integration + CLAIM_RULES.integrationBonus); // land we had a claim on settles faster
  if (city) {
    city.siege = null; city.foodStore = 20; city.garrison = {};
    s.production[t.id] = { queue: [] };
    if (fate === 'sack') { const loot = 20 + t.pop * 2; s.resources[newOwner].gold += loot; t.pop *= 0.8; city.damage = Math.min(100, city.damage + 30); }
    if (fate === 'raze') { city.ruins = true; city.buildings = []; city.walls = 0; city.level = 1; t.pop *= 0.4; }
    else if (city.level > 1 && r?.chance(0.5)) city.level -= 1;
  }
  townsOnCapture(s, t.id, fate, r);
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
  if(newCiv.exile)restoreFromExile(s,newOwner,t.id,news(s));
  if (!ownedBy(s, oldOwner).length && !enterExile(s,oldOwner,t.id,news(s))) destroyCiv(s, oldOwner, newOwner);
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
function armsControlReady(s, a, b) {
  return !!s.civilizations?.[a]?.alive && !!s.civilizations?.[b]?.alive
    && knows(s, a, 'fusion_warheads') && knows(s, b, 'fusion_warheads')
    && !s.civilizations[a].nuclearDisarmed && !s.civilizations[b].nuclearDisarmed
    && relation(s, a, b).status !== 'war';
}
export function ratifyArmsReduction(s, a, b) {
  if (!armsControlReady(s, a, b)) return false;
  const r = relation(s, a, b);
  if (r.armsReduction) return false;
  r.armsReduction = true;
  s.doomsday ??= { clock: 0, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {} };
  s.doomsday.clock = Math.max(0, (s.doomsday.clock || 0) - 8);
  news(s)({ kind: 'diplomacy', text: `${s.civilizations[a].displayName} and ${s.civilizations[b].displayName} sign a bilateral Nuclear Arms-Reduction Treaty. The Doomsday Clock moves back.`, civIds: [a, b], importance: 2, public: true });
  return true;
}
export function ratifyDisarmament(s, a, b) {
  if (!armsControlReady(s, a, b)) return false;
  const r = relation(s, a, b);
  if (r.disarmament) return false;
  const alreadyBound = Object.entries(s.diplomacy || {}).some(([key, treaty]) =>
    treaty.disarmament && key.split('|').some(id => id === a || id === b));
  if (alreadyBound) return false;
  r.disarmament = true;
  for (const id of [a, b]) { const c = s.civilizations[id]; c.nuclearDisarmed = true; c.nuclear = false; }
  s.doomsday ??= { clock: 0, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {} };
  s.doomsday.clock = Math.max(0, (s.doomsday.clock || 0) - 20);
  news(s)({ kind: 'diplomacy', text: `${s.civilizations[a].displayName} and ${s.civilizations[b].displayName} ratify a bilateral Nuclear Disarmament Treaty. Both arsenals are stood down.`, civIds: [a, b], importance: 3, public: true });
  return true;
}
export function endArmsReduction(s, a, b) {
  const r = relation(s, a, b);
  if (!r.armsReduction) return false;
  r.armsReduction = false;
  news(s)({ kind: 'diplomacy', text: `${s.civilizations[a].displayName} and ${s.civilizations[b].displayName} end their Nuclear Arms-Reduction Treaty.`, civIds: [a, b], importance: 2, public: true });
  return true;
}
export function withdrawDisarmament(s, a, b) {
  const r = relation(s, a, b);
  if (!r.disarmament) return false;
  r.disarmament = false;
  for (const id of [a, b]) {
    const c = s.civilizations[id];
    c.nuclearDisarmed = false;
    c.nuclear = knows(s, id, 'fusion_warheads');
  }
  news(s)({ kind: 'diplomacy', text: `${s.civilizations[a].displayName} and ${s.civilizations[b].displayName} withdraw from their Nuclear Disarmament Treaty. Their arsenals are reactivated.`, civIds: [a, b], importance: 3, public: true });
  return true;
}

export function releaseDisarmamentOnElimination(s, a, b, treaty) {
  if (!treaty?.disarmament) return false;
  const survivors = [a, b].filter(id => s.civilizations?.[id]?.alive);
  if (survivors.length !== 1) return false;
  const id = survivors[0], civ = s.civilizations[id];
  treaty.disarmament = false;
  civ.nuclearDisarmed = false;
  civ.nuclear = knows(s, id, 'fusion_warheads');
  news(s)({ kind: 'diplomacy', text: `${civ.displayName} are released from nuclear disarmament after their treaty partner is eliminated. Their arsenal is reactivated.`, civIds: [id], importance: 2, public: true });
  return true;
}
/** The one way a war begins (orders, Holy Wars, breakaways and any future casus belli): records the war goal
 *  (sim/war_goals.js; the best just cause when none is given), cuts trade and shared intelligence, calls in defence
 *  pacts, vassals and defensive allies, and lets the World Assembly condemn the aggressor. Callers check alliances
 *  and truces first. */
export function declareWar(s, aggressorId, targetId, say = news(s), goal = null) {
  const me = s.civilizations[aggressorId], them = s.civilizations[targetId];
  if (!me || !them) return;
  const rel = relation(s, aggressorId, targetId);
  rel.status = 'war'; rel.trade = false; rel.intelligenceSharing = false; rel.since = s.turn; rel.warScore = {};
  boundOpinion(s, targetId, aggressorId, 'war_declared', { atMost: -50 });
  boundOpinion(s, aggressorId, targetId, 'war_fought', { atMost: -50 });
  const g = applyWarGoal(s, rel, aggressorId, targetId, goal, say);
  say({ kind: 'war', text: `${me.displayName} declare${me.isPlayer ? '' : 's'} war on ${them.displayName}. War goal: ${goalName(s, g)}.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : (me.isTribe || them.isTribe ? 0 : 1), public: true });
  if (WAR_GOALS[g.id]?.noAllies) return; // a war of independence or an uprising draws in no one
  // Defence Pacts: every member stands by an attacked member; the World Assembly condemns aggression
  for (const g of Object.values(s.organisations || {})) {
    if (!g.members.includes(them.id) || g.members.includes(me.id)) continue;
    if (g.kind === 'defence') for (const m of g.members) { if (m === them.id || m === me.id) continue; const r3 = relation(s, m, me.id); if (r3.status !== 'war') { r3.status = 'war'; r3.trade = false; r3.intelligenceSharing = false; r3.since = s.turn; r3.warScore = {}; joinWarGoal(s, r3, me.id); say({ kind: 'diplomacy', text: `${s.civilizations[m].displayName} honour the ${g.name} and go to war with ${me.displayName}.`, civIds: [m, me.id], importance: (me.isPlayer || s.civilizations[m].isPlayer) ? 3 : 1, public: true }); } }
    if (g.kind === 'world') { s.resources[me.id].influence = Math.max(0, s.resources[me.id].influence - 30); for (const m of g.members) addOpinion(s, m, me.id, 'condemned', -10); say({ kind: 'diplomacy', text: `The ${g.name} condemns ${me.displayName}'s attack on ${them.displayName}.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : 1, public: true }); }
  }
  // vassals follow their overlord into war
  for (const v of vassalsOf(s, me.id)) { if (v === them.id) continue; const r3 = relation(s, v, them.id); if (r3.status === 'peace') { r3.status = 'war'; r3.trade = false; r3.intelligenceSharing = false; r3.since = s.turn; r3.warScore = {}; joinWarGoal(s, r3, me.id); } }
  // defensive allies join
  for (const [k, r] of Object.entries(s.diplomacy)) if (r.status === 'alliance' && k.split('|').includes(them.id)) {
    const ally = k.split('|').find(x => x !== them.id); if (ally === me.id || !s.civilizations[ally]?.alive || s.diplomacy[pairKey(ally, me.id)]?.status === 'alliance') continue;
    const r2 = relation(s, ally, me.id); if (r2.status !== 'war') { r2.status = 'war'; r2.trade = false; r2.intelligenceSharing = false; r2.since = s.turn; r2.warScore = {}; joinWarGoal(s, r2, me.id); say({ kind: 'war', text: `${s.civilizations[ally].displayName} join${s.civilizations[ally].isPlayer ? '' : 's'} the war beside ${them.displayName}.`, civIds: [ally, me.id], importance: s.civilizations[ally].isPlayer || me.isPlayer ? 3 : 0 }); }
  }
}
function resolveDiplomacy(s, o) {
  const me = s.civilizations[o.civId], them = s.civilizations[o.targetCivId];
  const rel = relation(s, o.civId, o.targetCivId);
  const say = news(s);
  const theirs = () => opinionOf(s, them.id, me.id); // what the other side thinks of the proposer decides its answer
  const why = () => { const w = opinionWhy(s, them.id, me.id); return w ? ` Their view of you: ${w}.` : ''; };
  switch (o.action) {
    case 'denounce': {
      addOpinion(s, them.id, me.id, 'denounced', -25);
      addOpinion(s, me.id, them.id, 'denounced_them', -25);
      rel.denouncedTurn = s.turn;
      say({ kind: 'diplomacy', text: `${me.displayName} formally denounce${me.isPlayer ? '' : 's'} ${them.displayName}, warning that relations are breaking down.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : 0, public: true });
      break;
    }
    case 'declare_war': declareWar(s, me.id, them.id, say, o.warGoal ? { id: o.warGoal, target: o.goalTarget ?? o.goalTerritoryId ?? null } : null); break;
    case 'fabricate_claim': startForge(s, me.id, o.territoryId, say); break;
    case 'renounce_claims': renounceClaims(s, me.id, them.id, say); break;
    case 'propose_peace': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'peace', fromCivId: me.id }); break; }
      if (aiAcceptsPeace(s, them.id, me.id)) { if (!me.isPlayer) cedeBorderLands(s, me.id, them.id); makePeace(s, me.id, them.id); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse peace.`, civIds: [me.id, them.id], importance: 2, public: true });
      break;
    }
    case 'propose_arms_reduction': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'arms_reduction', fromCivId: me.id }); break; }
      if (theirs() >= -10) ratifyArmsReduction(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline an arms-reduction treaty (their opinion of you ${Math.round(theirs())}; −10 needed).${why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'propose_disarmament': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'disarmament', fromCivId: me.id }); break; }
      if (theirs() >= 50) ratifyDisarmament(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse disarmament (their opinion of you ${Math.round(theirs())}; 50 needed).${why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'end_arms_reduction': endArmsReduction(s, me.id, them.id); break;
    case 'withdraw_disarmament': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'withdraw_disarmament', fromCivId: me.id }); break; }
      if (theirs() >= -10) withdrawDisarmament(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse to reopen their nuclear arsenals (their opinion of you ${Math.round(theirs())}; −10 needed).${why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'propose_trade': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'trade', fromCivId: me.id }); break; }
      if (theirs() >= -10 && !them.isTribe && tradeAgreements(s, them.id).length < tradeCapacity(s, them.id)) { rel.trade = true; mutualOpinion(s, me.id, them.id, 'agreement', 10); say({ kind: 'diplomacy', text: `${me.displayName} and ${them.displayName} sign a trade agreement.`, civIds: [me.id, them.id], importance: me.isPlayer ? 2 : 0, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline a trade agreement${them.isTribe ? '' : tradeAgreements(s, them.id).length >= tradeCapacity(s, them.id) ? ' (they have no free trade route)' : ` (their opinion of you ${Math.round(theirs())}; −10 needed)`}.${them.isTribe ? '' : why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'cancel_trade': rel.trade = false; addOpinion(s, them.id, me.id, 'trade_cancelled', -15); addOpinion(s, me.id, them.id, 'trade_ended', -5); break;
    case 'propose_map_exchange': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'map_exchange', fromCivId: me.id }); break; }
      if (theirs() >= -15 && !them.isTribe) { exchangeMaps(s, me.id, them.id); mutualOpinion(s, me.id, them.id, 'maps', 3); if (me.isPlayer) say({ kind: 'intelligence', text: `${me.displayName} and ${them.displayName} exchange their maps.`, civIds: [me.id, them.id], importance: 2 }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse to share their maps${them.isTribe ? '' : ` (their opinion of you ${Math.round(theirs())}; −15 needed)`}.${them.isTribe ? '' : why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'propose_intelligence_sharing': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'intelligence', fromCivId: me.id }); break; }
      if (theirs() >= 10 && !them.isTribe) { rel.intelligenceSharing = true; say({ kind: 'intelligence', text: `${me.displayName} and ${them.displayName} begin sharing military intelligence.`, civIds: [me.id, them.id], importance: me.isPlayer ? 2 : 0 }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline intelligence sharing (their opinion of you ${Math.round(theirs())}; 10 needed).${why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'end_intelligence_sharing': rel.intelligenceSharing = false; addOpinion(s, them.id, me.id, 'intel_ended', -10); break;
    case 'propose_alliance': {
      if (them.isPlayer) {
        if (allianceEligibility(s,me.id,them.id) === true) pushOffer(s, them.id, { kind: 'alliance', fromCivId: me.id });
        break;
      }
      const eligibility = allianceEligibility(s,them.id,me.id);
      if (eligibility === true) { rel.status = 'alliance'; say({ kind: 'diplomacy', text: `${me.displayName} and ${them.displayName} form an alliance.`, civIds: [me.id, them.id], importance: me.isPlayer ? 3 : 1, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline an alliance: ${eligibility}.${why()}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'break_alliance': {
      rel.intelligenceSharing = false;
      const independence = rel.overlord === them.id;
      rel.status = 'peace'; delete rel.overlord;
      addOpinion(s, them.id, me.id, independence ? 'independence' : 'alliance_broken', -30); addOpinion(s, me.id, them.id, 'alliance_left', -10);
      if (independence) say({ kind: 'diplomacy', text: `${me.displayName} throw${me.isPlayer ? '' : 's'} off the rule of ${them.displayName} and declare independence.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : 1, public: true });
      break;
    }
    case 'invite_org': {
      const g = s.organisations?.[o.orgId]; if (!g) break;
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'org', fromCivId: me.id, orgId: g.id }); break; }
      const need = g.kind === 'defence' ? 30 : 15;
      if (theirs() >= need && !g.members.some(m => atWar(s, them.id, m)) && !Object.values(s.organisations).some(x => x.kind === g.kind && x.members.includes(them.id))) { g.members.push(them.id); say({ kind: 'diplomacy', text: `${them.displayName} join the ${g.name}.`, civIds: [me.id, them.id], importance: me.isPlayer ? 2 : 0, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline to join the ${g.name}.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'release_vassal': rel.status = 'peace'; delete rel.overlord; addOpinion(s, them.id, me.id, 'released', 20); say({ kind: 'diplomacy', text: `${me.displayName} release ${them.displayName} from vassalage.`, civIds: [me.id, them.id], importance: 2, public: true }); break;
    case 'demand_vassal': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'vassal', fromCivId: me.id }); break; }
      const ws = (rel.warScore?.[me.id] || 0) - (rel.warScore?.[them.id] || 0);
      if (ws >= 20 || knownArmyPower(s, them.id, me.id) < armyPower(s, me.id) * 0.5 || ownedBy(s, them.id).length <= 3) makeVassal(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse to bend the knee.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'royal_marriage': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'marriage', fromCivId: me.id }); break; }
      if (theirs() >= 0 && !['republic', 'city_state', 'tribal_council'].includes(them.government) && !them.isTribe) marry(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline the match${theirs() < 0 ? ` (their opinion of you ${Math.round(theirs())}; 0 needed)` : ''}.${theirs() < 0 ? why() : ''}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'gift_gold': {
      s.resources[them.id].gold += o.amount;
      // gifts raise the receiver's opinion of the giver; the goodwill is capped at +15 at a time and fades, so gifts work again later
      const rawGain = Math.min(18, Math.max(1, Math.round(o.amount / 15)));
      const applied = Math.round(addOpinion(s, them.id, me.id, 'gifts', rawGain, { cap: OPINION_RULES.giftCap }));
      if (me.isPlayer) say({ kind: 'diplomacy', text: `You send ${o.amount} gold to ${them.displayName} (+${applied} opinion${applied < rawGain ? ', gift goodwill at its +15 limit' : ''}). Their opinion of you is now ${Math.round(theirs())}.`, civIds: [me.id, them.id], importance: 1 });
      break;
    }
  }
}
function makeVassal(s, overlord, vassal) {
  const r0 = s.diplomacy[pairKey(overlord, vassal)]; if (r0) r0.treaty = { ...(r0.treaty || {}), by: overlord, vassalize: true };
  makePeace(s, overlord, vassal);
  const rel = relation(s, overlord, vassal); rel.status = 'alliance'; rel.overlord = overlord;
  news(s)({ kind: 'diplomacy', text: `${s.civilizations[vassal].displayName} bend the knee and become vassals of ${s.civilizations[overlord].displayName}.`, civIds: [overlord, vassal], importance: (s.civilizations[overlord].isPlayer || s.civilizations[vassal].isPlayer) ? 3 : 1, public: true });
}
function marry(s, a, b) {
  const rel = relation(s, a, b); rel.marriage = true; mutualOpinion(s, a, b, 'wedding', FEUDAL.marriageOpinion);
  news(s)({ kind: 'diplomacy', text: `A royal wedding joins the houses of ${s.civilizations[a].displayName} and ${s.civilizations[b].displayName}.`, civIds: [a, b], importance: (s.civilizations[a].isPlayer || s.civilizations[b].isPlayer) ? 2 : 0, public: true });
}
function pushOffer(s, toCivId, offer) {
  const c = s.civilizations[toCivId];
  const id = `offer-${s.turn}-${offer.fromCivId}-${offer.kind}`;
  if (c.offers.some(x => x.id === id)) return;
  c.offers.push({ id, ...offer, expiresTurn: offerExpiresTurn(s.turn) });
  news(s)({ kind: 'offer', text: `${s.civilizations[offer.fromCivId].displayName} ${offer.kind === 'peace' ? 'sue for peace' : offer.kind === 'peace_deal' ? 'offer a negotiated peace settlement' : offer.kind === 'trade' ? 'propose a trade agreement' : offer.kind === 'protection' ? 'ask for your protection' : offer.kind === 'vassal' ? 'demand that you become their vassal' : offer.kind === 'marriage' ? 'propose a royal marriage' : offer.kind === 'org' ? `invite you to join the ${s.organisations?.[offer.orgId]?.name ?? 'organisation'}` : offer.kind === 'map_exchange' ? 'offer to exchange maps' : offer.kind === 'intelligence' ? 'offer to share military intelligence' : offer.kind === 'arms_reduction' ? 'propose a nuclear arms-reduction treaty' : offer.kind === 'disarmament' ? 'propose bilateral nuclear disarmament' : offer.kind === 'withdraw_disarmament' ? 'propose withdrawal from nuclear disarmament' : 'propose an alliance'}. See Diplomacy.`, civIds: [toCivId, offer.fromCivId], importance: 3 });
}
function resolveOffer(s, o) {
  const civ = s.civilizations[o.civId];
  const offer = civ.offers.find(x => x.id === o.offerId); if (!offer) return;
  civ.offers = civ.offers.filter(x => x.id !== o.offerId);
  if (o.type === 'decline_offer') { addOpinion(s, offer.fromCivId, o.civId, 'declined', -5); return; }
  if (!s.civilizations[offer.fromCivId]?.alive) return;
  const rel = relation(s, o.civId, offer.fromCivId);
  if (offer.kind === 'peace' && rel.status === 'war') makePeace(s, o.civId, offer.fromCivId);
  if (offer.kind === 'peace_deal' && rel.status === 'war') { const result = executePeaceDeal(s, offer.fromCivId, o.civId, offer.deal || {}, makePeace, news(s), capture); if (!result.ok) news(s)({ kind: 'diplomacy', text: result.reason || 'The peace settlement is no longer valid.', civIds: [o.civId, offer.fromCivId], importance: 2 }); return; }
  if (offer.kind === 'trade' && rel.status !== 'war') {
    if (tradeAgreements(s, o.civId).length >= tradeCapacity(s, o.civId)) { news(s)({ kind: 'trade', text: 'You have no free trade route for that agreement.', civIds: [o.civId], importance: 2 }); return; }
    rel.trade = true; mutualOpinion(s, o.civId, offer.fromCivId, 'agreement', 10);
  }
  if (offer.kind === 'map_exchange' && rel.status !== 'war') { exchangeMaps(s, o.civId, offer.fromCivId); mutualOpinion(s, o.civId, offer.fromCivId, 'maps', 3); news(s)({ kind: 'intelligence', text: `You exchange maps with ${s.civilizations[offer.fromCivId].displayName}.`, civIds: [o.civId], importance: 2 }); return; }
  if (offer.kind === 'intelligence' && rel.status !== 'war') { rel.intelligenceSharing = true; news(s)({ kind: 'intelligence', text: `You begin sharing military intelligence with ${s.civilizations[offer.fromCivId].displayName}.`, civIds: [o.civId], importance: 2 }); return; }
  if (offer.kind === 'arms_reduction' && rel.status !== 'war') { ratifyArmsReduction(s, o.civId, offer.fromCivId); return; }
  if (offer.kind === 'disarmament' && rel.status !== 'war') { ratifyDisarmament(s, o.civId, offer.fromCivId); return; }
  if (offer.kind === 'withdraw_disarmament' && rel.status !== 'war') { withdrawDisarmament(s, o.civId, offer.fromCivId); return; }
  if (offer.kind === 'org') { const g = s.organisations?.[offer.orgId]; if (g && !g.members.includes(o.civId)) { g.members.push(o.civId); news(s)({ kind: 'diplomacy', text: `You join the ${g.name}.`, civIds: [o.civId], importance: 2, public: true }); } return; }
  if (offer.kind === 'vassal' && rel.status === 'war') { makeVassal(s, offer.fromCivId, o.civId); return; }
  if (offer.kind === 'marriage' && rel.status !== 'war') { marry(s, o.civId, offer.fromCivId); return; }
  if (offer.kind === 'alliance' && (allianceEligibility(s,offer.fromCivId,o.civId) !== true || allianceEligibility(s,o.civId,offer.fromCivId,{manual:!!civ.isPlayer}) !== true)) {
    news(s)({kind:'diplomacy',text:'Alliance offer is no longer eligible; shared interests and goodwill are required.',civIds:[o.civId,offer.fromCivId],importance:2}); return;
  }
  if ((offer.kind === 'alliance' || offer.kind === 'protection') && rel.status === 'peace') { rel.status = 'alliance'; mutualOpinion(s, o.civId, offer.fromCivId, 'agreement', 15); news(s)({ kind: 'diplomacy', text: `${civ.displayName} ${offer.kind === 'protection' ? 'take the ' + s.civilizations[offer.fromCivId].displayName + ' under protection' : 'ally with ' + s.civilizations[offer.fromCivId].displayName}.`, civIds: [o.civId, offer.fromCivId], importance: 2, public: true }); }
}
/** Between AI nations a clear winner keeps some of what it fought for: the loser cedes border provinces
 *  (never its capital) in proportion to the war score, so borders move and empires can form. */
function cedeBorderLands(s, a, b) {
  const rel = s.diplomacy[pairKey(a, b)]; if (!rel || rel.status !== 'war') return;
  const sa = rel.warScore?.[a] || 0, sb = rel.warScore?.[b] || 0;
  const [win, lose] = sa >= sb ? [a, b] : [b, a];
  const lead = Math.abs(sa - sb); if (lead < 8 || s.civilizations[lose]?.isPlayer || s.civilizations[win]?.isPlayer) return;
  const loserCap = s.civilizations[lose]?.capitalId;
  const wg = warGoalOf(rel); const goalT = wg?.by === win ? wg.target : null;
  const border = Object.values(s.territories).filter(t => t.owner === lose && t.id !== loserCap && (t.id === goalT || terr(t.id).adj.some(n => s.territories[n]?.owner === win)))
    .sort((x, y) => (y.id === goalT) - (x.id === goalT) || (s.claims?.[win]?.[y.id] ? 1 : 0) - (s.claims?.[win]?.[x.id] ? 1 : 0) || y.pop - x.pop || x.id.localeCompare(y.id));
  const n = Math.min(3, Math.floor(lead / 8), Math.max(0, ownedBy(s, lose).length - 1));
  for (const t of border.slice(0, n)) capture(s, t, win, 'occupy', null);
}
export function makePeace(s, a, b) {
  const rel = relation(s, a, b);
  settleWarGoal(s, a, b, rel, news(s)); // reads the war score, so before it is cleared
  rel.status = 'peace'; rel.truceUntil = s.turn + 10; rel.warScore = {};
  boundOpinion(s, a, b, 'peace', { atLeast: -20 }); boundOpinion(s, b, a, 'peace', { atLeast: -20 });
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
export function aiAcceptsPeace(s,civId,otherId){
 return willingToSettle(s,civId,otherId,knownPower(s,civId,civId),knownPower(s,otherId,civId));
}

function diplomacyUpdates(s) {
  tickReparations(s);
  advanceGovernance(s, news(s));
  advanceReligion(s);
  runCouncilAutomation(s, news(s), { diplomacy: o => resolveDiplomacy(s,o), covertOp: o => executeCovertOp(s,o.civId,o.targetCivId,o.opId,news(s),true) });
  const y = years(s);
  claimsTurn(s, news(s));
  warGoalTurn(s);
  espionageTurn(s, news(s)); // spy networks grow, and some are uncovered
  for (const [k, rel] of Object.entries(s.diplomacy)) {
    const [a, b] = k.split('|');
    if (!s.civilizations[a]?.alive || !s.civilizations[b]?.alive) { releaseDisarmamentOnElimination(s, a, b, rel); delete s.diplomacy[k]; continue; }
  }
  // each side's opinion: every reason fades 2% a year and standing reasons (war, treaties, faith, ideology, common
  // enemies, claims) build, exactly as the old single number drifted (sim/opinion.js)
  const octx = opinionContext(s);
  for (const [k, rel] of Object.entries(s.diplomacy)) { const [a, b] = k.split('|'); opinionYear(s, rel, a, b, y, octx); }
  // a nation close to victory is resented: the world's opinion of it sours each turn (harder at higher difficulty)
  if (s.turn % 2 === 0) { // checked every other turn (the race moves slowly), at double strength
    const D = difficultyOf(s); let lead = null, best = 0;
    for (const [cid, v] of scoredOnce(s, () => victoryRace(s))) if (v.pct > best) { best = v.pct; lead = cid; }
    if (lead && best >= Math.max(40, Math.min(90, 70 / D.rivalry))) {
      resentLeader(s, lead, 2.4 * D.rivalry);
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
  // Decision 15 (amended) / ENG-022: the shared calendar follows the player's research toward
  // the core tech of their era (see calendar.js). It never goes backward.
  const anchorEra = (player?.alive ? player.eraId : null) ?? s.calendar.eraId ?? 'ancient';
  const step = eraCalendarStep(s, s.playerCivilizationId, anchorEra, paceMult(s));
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

export function scoreUpdate(s) {
  for (const id of civIds(s)) {
    const result = legacyScoreForCiv(s, id);
    s.civilizations[id].score = result.score;
    s.civilizations[id].legacy = result.score;
    s.civilizations[id].scoreParts = result.scoreParts;
  }
}

/** The system map handed to GameCore. */
/** Player department defaults. An explicit item override always wins; new staffed items inherit. */
export function applyPlayerAutomationPolicy(s) {
  const pid=s.playerCivilizationId,civ=s.civilizations?.[pid],policy=civ?.automationPolicy;
  if(!policy||!civ.alive)return;
  if(typeof policy.military==='boolean')for(const a of Object.values(s.armies||{})){
    if(a.owner!==pid)continue;
    const enabled=(a.automationOverride??policy.military)&&!!s.greatPeople?.[a.generalId]?.alive;
    if(enabled&&!a.auto){a.auto=true;a.battleControl='delegate';}
    if(!enabled&&a.auto)reclaimArmyCommand(s,a);
  }
  if(typeof policy.cities==='boolean')for(const t of Object.values(s.territories||{})){
    if(t.owner===pid)t.automation=!!((t.automationOverride??policy.cities)&&s.greatPeople?.[t.governorId]?.alive);
  }
}
export function createSystems() {
  return {
    validateOrder: (order, state, pending) => validateOrder(order, state, pending),
    planAI: (snapshot, { expectedTurn }) => { const st = snapshot.state ?? snapshot; return planStatecraftAI(st, expectedTurn, planAI(st, expectedTurn)); },
    resolveOrders: (s, orders) => {const result=resolveOrders(s,orders);applyPlayerAutomationPolicy(s);return result;},
    civilizationAndCityUpdates,
    // stages that cannot change a nation's modifiers share one civMods cache (tech learned → that nation's entry is dropped)
    economyAndUpkeep: (s) => withModsCache(s, () => economyAndUpkeep(s)),
    productionAndConstruction: (s) => withModsCache(s, () => productionAndConstruction(s)),
    researchAndEraChecks: (s) => withModsCache(s, () => researchAndEraChecks(s)),
    militaryUpdates,
    diplomacyUpdates: (s) => { diplomacyUpdates(s); const r = rngOf(s); futureUpdates(s, r, news(s), { destroyCiv, spawnArmy, releaseGeneral }); resolveOrbitalEngagements(s, news(s)); advanceWonders(s, news(s)); advanceHistoricalEvents(s, r, news(s)); reinforceArmiesFromManpower(s, menPerUnit, army => army.owner === s.playerCivilizationId ? Math.min(0.12, councilAutomationSkill(s,army.owner,'logistics')*0.02) : 0); saveRng(s, r); pruneFronts(s); for (const g of Object.values(s.greatPeople || {})) if (!g.alive) archiveFallenHero(s, g, yearLabel(s.calendar)); for (const a of Object.values(s.armies || {})) promoteJuniorIfGeneralLost(s, a, news(s)); updateWarDepthTurn(s); advanceCombatReadiness(s); advancePiracy(s, news(s)); advanceAiEvolution(s); scoredOnce(s, () => { scoreUpdate(s); applyVictoryCheck(s, news(s)); }); },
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
    const preferredDoctrine=preferredLandDoctrine(s,id,arch.indDoctrine);
    const currentDoctrine=INDUSTRIAL_DOCTRINES[civ.industrialDoctrine];
    if(preferredDoctrine&&preferredDoctrine.id!==currentDoctrine?.id&&(!currentDoctrine||!currentDoctrine.requires.every(t=>known.includes(t))||((s.turn||0)-(civ.lastDoctrineReviewTurn??-5)>=5&&landDoctrineScore(s,id,preferredDoctrine,arch.indDoctrine)>landDoctrineScore(s,id,currentDoctrine,arch.indDoctrine)+1.5))){const result=setIndustrialDoctrine(s,id,preferredDoctrine.id);if(result.ok)civ.lastDoctrineReviewTurn=s.turn||0;}
    if (known.includes('aviation') && civ.airMission !== arch.airMission) {
      setAirMission(s, id, arch.airMission || 'superiority');
    }
    if (!civ.galacticDoctrine && known.includes('orbital_mechanics') && (st.influence || 0) >= 25) {
      setGalacticDoctrine(s, id, arch.galDoctrine || 'imperial_armada');
    }
    if (known.includes('currency') && civ.shortages && (st.gold || 0) > 260) {
      for (const resId of Object.keys(civ.shortages)) {
        if ((st.gold || 0) > 260) purchaseStrategic(s, id, resId, 5);
      }
    }
    if ((s.turn || 0) % 4 === 0 && civ.capitalId && (st.gold || 0) > 220) {
      const candidates = ['laser_bunker', 'trenches', 'aa_nest', 'star_redoubt', 'bridge_fort', 'watchtower'];
      for (const fwId of candidates) {
        const res = buildFieldWork(s, id, civ.capitalId, fwId);
        if (res.ok) break;
      }
    }
    aiStatecraft(s, civ, st);
    // R06: the hidden gold-to-research grant is gone. AI nations now spend surpluses on the same visible
    // Research Grant decision as the player (planStatecraftAI, sim/laws.js aiDecisionChoice).
  }
}

/** P1-6 (5 Dec 2026): AI nations use the same religion actions as the player, paying the same costs and
 *  observing the same cooldowns (sim/action_limits.js). Holy Wars stay with the AI's war planner. */
const AI_STANCE = { religious: 'orthodoxy', militaristic: 'orthodoxy', scientific: 'tolerance', economic: 'tolerance', diplomatic: 'balanced', balanced: 'balanced' };
function aiStatecraft(s, civ, st) {
  const id = civ.id, say = news(s);
  const inf = () => st.influence || 0, gold = () => st.gold || 0, stone = () => st.stone || 0;
  if (civ.faith) {
    const r = ensureReligionState(s, id);
    const want = civ.government === 'theocracy' ? 'orthodoxy' : (AI_STANCE[civ.aiArchetype] || 'balanced');
    if (r.stance !== want && inf() >= 40) runReligiousAction(s, id, 'set_rel_stance', { stance: want }, say);
    if (!r.sanctuaryTid && inf() >= 60 && gold() >= 300 && stone() >= 120) runReligiousAction(s, id, 'grand_sanctuary', {}, say);
    if (inf() >= 50 && religiousUnity(s, id) < 70) runReligiousAction(s, id, 'send_inquisitors', {}, say);
    const atWarNow = Object.entries(s.diplomacy).some(([k, rel]) => rel.status === 'war' && k.split('|').includes(id));
    if (atWarNow && r.fervor >= 55 && inf() >= 50 && gold() >= 200) runReligiousAction(s, id, 'raise_holy_order', {}, say);
    aiReligionR07(s, civ, say); // R07: missions, institutions, pilgrimages, blessings
  }
  // governance actions are taken by the AI in advanceGovernance (1.1 governance pass)
}

/** Standalone battle-lab adapter. Campaign entry points and stage order are unchanged. */
export function initializeBattleLabEngagement(s, attacker, defender, naval=false) {
  const tid=attacker.territoryId, key=engagementKey(tid,naval,attacker.owner,defender.owner);
  const profile=sharedCombatProfile(s,attacker.owner,defender.owner,naval?'naval':'land');
  const first=combatPhases(profile)[0];
  s.activeEngagements??={};
  s.activeEngagements[key]={key,territoryId:tid,naval,attackerId:attacker.owner,defenderId:defender.owner,
    attackerArmyIds:[attacker.id],defenderArmyIds:[defender.id],
    deployedAttacker:countArmiesMen([attacker]),deployedDefender:countArmiesMen([defender]),
    unitStacksAttacker:unitCount(attacker.units),unitStacksDefender:unitCount(defender.units),
    startedTurn:s.turn,rounds:0,elapsedYears:0,phase:first,nextPhase:first,phaseDepth:combatPhases(profile).length,
    combatProfile:profile,status:'active',attackerEncircled:false,defenderEncircled:false};
  return key;
}
export function advanceBattleLab(s, domain) {
  s.turn++;
  if(domain==='orbital') { resolveOrbitalEngagements(s,news(s)); return; }
  // The exact campaign military stage: movement/withdrawal, air, land, sea, siege,
  // frontline and defensive works. No AI economic orders, research or calendar stage.
  militaryUpdates(s);
}
