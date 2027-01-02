import { awardWarScore, normalizeWarScores } from './war_score.js';
import { phaseCost, payPhaseCost, phasePower } from './combat_cost.js';
import { damageText } from './strike_damage.js';
import { reconcileAt, reconcileEngagement } from './engagement_roster.js';
import { detachFrontOrder } from './army_orders.js';
import { recruitmentPopulation } from './recruitment.js';
import { loseAirframes, loseGarrisonWings } from './air_attrition.js';
import { battleFormationSnapshot } from './battle_formation_snapshot.js';
import { militaryProductionSpeed, airRoleProfile, navalCompositionModifier, airBaseReadiness, navalRole } from './military_industry.js';
import { advanceCorruption,corruptionEffects,corruptionScandal } from './corruption.js';
import { stabilityBreakdown } from './administration.js';
import { applyVictoryCheck, victoryRace } from './victory.js';
import { townsOnCapture, townsOnRaid, governTowns } from './towns.js';
import { advanceReligion, runReligiousAction, religiousUnity, ensureReligionState, religionPressure, updateFaithHeads, aiReligionR07 } from './religion.js';
import { missionOf, skyFactor, guardFactor, separateArms } from './air_command.js';
import { buyMaterials, materialsCost, MATERIALS, AIR_MISSIONS, INDUSTRIAL_DOCTRINES, isDroneUnit, airMissionCombatMultipliers, setAirMission, setIndustrialDoctrine, preferredLandDoctrine, landDoctrineScore } from './warfare_24.js';
import { AI_ARCHETYPES } from '../data/ai_profiles.js';
import { recordBattleStats, promoteJuniorIfGeneralLost, staffAiCommands, staffFrontCommands, releaseFrontCommander, frontCommandMultiplier, frontPlanMultiplier } from './command_structure.js';
import { GOLD_SKILLS, updateWarDepthTurn, addBattleWarExhaustion, archiveFallenHero, isArmyInSupply, refreshArmySupply } from './war_depth.js';
import { applyCombatOutcome, advanceCombatReadiness, advanceFrontOperations, combatReadinessMultiplier, withdrawalCapabilityForArmy, engagementShouldCollapse, airCombatLossShare, engagementPhaseIntensity, sharedCombatProfile, combatPhases, domainForceProfile, domainPhaseModifier, battleTempo, battleDurationLabel, battleRound, phaseStage, assessEngagement, commanderSkill } from './combat_operations.js';
import { prepareBattleRound, clearBattleRound, phaseArmyMultiplier, generalsWithdraw, withdrawalTerms, recordWithdrawal, averageMorale, logBattleRound } from './battle_command.js';
import { ROUGH, OVERMATCH, WALL_AGE, AIR_DUEL } from '../data/combat.js';
import { platformClassOf, modernizationEffects, airSuperiorityCap, airDefenseAdjustedPower, orbitalSupremacyCap, orbitalSupremacyMultipliers, modernizationOrbitalPower, modernizationOrbitalPowerPct } from './modernization.js';
import { carrierAirPower, applyCarrierAirLoss, recoverCarrierAirWing } from './carrier_air_warfare.js';
import { advancePiracy } from './piracy.js';
import { airDefenceAt, flakCanReach, flakLossShare, noteAirDefenceFire } from './air_defence.js';
import { buildFieldWork, quoteFieldWork, fieldWorkTier, FIELD_WORK_BY_ID, noteBombardment, hitTerritory, structuralRoom } from './field_works.js';
import { aiStrikes, launchSitePlace } from './bombardment.js';
import { advanceProsperity, updateArmsScale, aiBuysMaterials } from './real_powers.js';
import { setGalacticDoctrine, resolveOrbitalEngagements, orbitalPower } from './galactic_war.js';
import { runCouncilAutomation } from './council_auto.js';
import { dutyActor, formationPolicy, formationLed, officeRunsCities } from './duties.js';
import { authorizeAutomationOrder, automationCategory } from './automation_approval.js';
import { purchaseStrategic } from './resource_market.js';
import { advanceGovernance } from './governance.js';
import { openCourt, seatFirst, advanceCourts } from './succession.js';
import { tickReparations, executePeaceDeal, evaluatePeaceDeal } from './peace.js';
import { offerExpiresTurn, isOfferExpired } from './diplomacy_offers.js';
/**
 * Turn systems plugged into the approved GameCore pipeline (baseline §3, steps 4–11, 13).
 * Every system mutates only the working state GameCore hands it.
 */
import { difficultyOf, AIR, RAIL, COLONY, ASSIMILATION, TACTICS, tacticBeats, TACTIC_RULES, FEUDAL, GOVERNMENT_BY_ID, BALANCE, BUILDING_BY_ID, completedBuildingList, UNIT_BY_ID, TECH_BY_ID, ERA_BY_ID, ERAS, CITY_LEVELS, cityRank, GOVERNMENTS, ROAD, TRADE, SIEGE } from '../data/rules.js';
import { CULTURE_BY_ID, GREAT_PERSON_TRAITS, TRAIT_BY_ID } from '../data/cultures.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { nationalFoodCap, storedFood, resolveStrategicEconomy } from './resource_flow.js';
import { medianResearchEra, researchPointsPerTurn } from './research_pace.js';
import { FAITHS, FAITH_BY_ID, FAITH_RULES, REGION_FOLK } from '../data/faiths.js';
import { MAP, terr, createCity, pushNews, makeCiv, eraStartConfig } from './world.js';
import { createRng, advanceCalendar, yearsPerTurn, yearLabel, pairKey, clamp, hashString, civPace, civYears, paceMult, isShortGame, shortDuration, shortGrowthMultiplier, campaignMovementBudget } from './util.js';
import { repairCost, wallHold, wallsOverrun, strategicIncome, nationAtWar, battlePlanOf, withModsCache, supportOf, realmYield, capacity, civMods, territoryMods, knows, unitsStrength, unitCount, armySpeed, availableBuildings, buildingReplaces, popOf, isFleet, isAirGroup, canRebaseAirGroup, stepCost, effectiveWalls, foodStoreCap, hasHarbor, tradeCapacity, tradeAgreements, cityProductionWork, menPerUnit } from './effects.js';
import { colonyCluster, validateOrder, applyOrder, sequenceOrders, delegatedCommandActive, reclaimArmyCommand, atWar, allied, findPath, findFleetPath, friendlyPort, fleetTargetHostile as fleetTargetHostileZ, releaseGeneral, affordable, pay, nextQid, attachTrainedRecruits } from './orders.js';
import { ZONES, isZone, zonesOf, zoneOk, zoneLinks, canalLinks, canSailDeep, voyageRange, voyagePath, liftForVoyage, fleetNeighbors, placeName, navalZoneBlocker, activeNavalFleet, usedLiftPersonnel } from './sea.js';
import { planAI, knownPower, strategicPriorities, musterOrders } from './ai.js';
import { executeCovertOp, espionageTurn, aiSpyChoice } from './espionage.js';
import { nameForces } from './force_names.js';
import { peopleOfLand, uniqueUnitFor } from './transform.js';
import { COLONIAL_NAMES } from '../data/transformations.js';
import { futureUpdates, techCost } from './future.js';
import { enterExile, restoreFromExile } from './exile.js';
import { advanceWonders } from './wonders.js';
import { PRICE, priced, movePrices, idleLoss, wageLevel } from './prices.js';
import { validateDrop, dropLoss, payForDrop } from './dropships.js';
import { HERITAGE, reviewAccords } from './cultural_victory.js';
import { advanceHistoricalEvents, registerFrictionActions } from './events.js';
import { advanceCanals } from './canals.js';
import { applyArmyCasualties, grantArmyExperience, grantCommanderExperience, engagementTrainingAward, pruneEngagementTraining, reinforceArmiesFromManpower } from './military_xp.js';
import { armyAvgRank, isEncircled, garrisonForce, garrisonCasualties, addToGarrison, setGarrison } from './military_xp.js';
import { countArmiesMen, countUnitsMen, breakdownCasualties, recordBattleReport } from './battle_reports.js';
import { promoteVeteranFromArmy, maxGreatPeopleCap } from './council.js';
import { aiLawChoice, aiDecisionChoice } from './laws.js';
import { pruneLeagues, unrestTurn, taxGrowthPct, addStabilityModifier, REBEL_UNIT, occupationIntegration, occupationRecoveryMultiplier } from './administration.js';
import { treasuryTurn, aiTreasuryOrders, refreshFinancialPressure } from './taxation.js';
import { withGreatPeopleIndex, seedStartingPeople, growTalent, candidateOf, careerTick, recruitCandidate, autoAppoint, appointGovernors, aiRecruit, recordLegacy, releaseFromPost } from './great_people.js';
import { aiSpendingOrders, programmeTurn, landPrice } from './spending.js';
import { siegeWorkEffects, aiSiegeOrders, formOf } from './siege_works.js';
import { SIEGE_ANSWER_BY_ID, SIEGE_WORK_BY_ID } from '../data/siege_works.js';
import { LAND_SALE, DEVELOPMENT } from '../data/spending.js';
import { nextFromQueue, techEraAvailable, breakthroughShortfall, buildingCostFor } from './research.js';
import { learnTech } from './tech.js';
import { campaignOf } from '../data/active_map.js';
import { storyOrders, alliesWait, siegeHaste } from './isles_rules.js';
import { ISLES_TRUCE, islesHomage } from '../data/isles_campaign.js';
import { eraCalendarStep } from './calendar.js';
import { drillMult } from './drill.js';
import { battleDeeds, siegeDeeds, deedsTurn, rulerDeed, battleCircumstance, circumstanceMult, deedStrengthPct, deedLossMult, deedSiegeMult, deedSettle } from './deeds.js';
import { plunder, plunderLine } from './plunder.js';
import { temperTurn } from './temperament.js';
import { advanceConfiguredDisasters, casualtiesToPopulation } from './statecraft.js';
import { manpowerFactorForCiv, peopleOf, changeRuler, settlePeopleUnderRuler } from './effects.js';
import { roman } from '../data/future.js';
import { isVisibleToCiv, mapSnapshot } from './intelligence.js';
import { armyPower, legacyScoreForCiv, withLegacyCache } from './legacy_score.js';
import { syncShares, shiftFaith, shareOf as faithShareOf, setFaithWhole } from './faith_shares.js';
import { SHARES } from '../data/religion_r07.js';
export { armyPower } from './legacy_score.js';

import { planFronts } from './front_ops.js';
import { breachShare, engineShare, tacticEligibility, currentTactic, tacticsFor, builtTrenchLevel } from './tactics.js';
import { trenchProtectionFactor } from './field_works.js';
import { allianceEligibility, opinionOf, addOpinion, mutualOpinion, boundOpinion, opinionYear, opinionContext, resentLeader, opinionWhy } from './opinion.js';
import { noteCapture, claimsTurn, aiForgeChoice, startForge, renounceClaims } from './claims.js';
import { applyWarGoal, joinWarGoal, warGoalTurn, noteGoalCapture, settleWarGoal, goalName } from './war_goals.js';
import { WAR_GOALS, OPINION as OPINION_RULES, CLAIMS as CLAIM_RULES } from '../data/diplomacy.js';
/* ---------- helpers ---------- */
const civIds = (s) => Object.keys(s.civilizations).filter(id => s.civilizations[id].alive);
const ownedBy = (s, civId) => { const o = ownership(s); return o ? (o.land.get(civId) || []).slice() : Object.values(s.territories).filter(t => t.owner === civId); };
/** Legacy scores and nation modifiers computed once for everything fn reads (the world must not change inside):
 *  the score update and the victory checks evaluate every nation several times a turn. */
const scoredOnce = (s, fn) => withModsCache(s, () => withLegacyCache(s, fn));
import { withStillWorld, ties, ownership } from './still.js';
/** Each nation runs on its own era's clock (no civId → the world's leading age, for world-wide effects). */
const years = (s, civId) => civYears(s, civId);
const pace = (s, civId) => civPace(s, civId);
function rngOf(s) { const r = createRng(Number(s.rngState)); return r; }
function saveRng(s, r) { s.rngState = String(r.state()); }
// Accept both the current structured news object and the legacy positional form used by
// older simulation helpers. Normalize here so every producer reaches the same Chronicle schema.
const news = (s) => (item, text, civIds = [], importance = 0, metadata = {}) => {
  const payload = typeof item === 'string'
    ? { kind: item, text, civIds, importance, ...metadata }
    : (item && typeof item === 'object' ? item : {});
  pushNews(s, { ...payload, turn: s.turn + 1 });
};

/* ---------- 4. orders ---------- */
/** What an order may do to the world beyond its own nation. Used at the end of the turn and by orders carried out at once. */
export function orderContext(s, say = news(s)) {
  return { news: say, siegeAnswer: (civId, tid, id) => siegeAnswer(s, civId, tid, id), diplomacy: (o) => resolveDiplomacy(s, o), covertOp: (o) => executeCovertOp(s, o.civId, o.targetCivId, o.opId, news(s), true), peaceDeal: (o) => { const target = s.civilizations[o.targetCivId]; if (target?.isPlayer) pushOffer(s, target.id, { kind: 'peace_deal', fromCivId: o.civId, deal: o.deal || {} }); else executePeaceDeal(s, o.civId, o.targetCivId, o.deal || {}, makePeace, news(s), capture); }, offer: (o) => resolveOffer(s, o), spawnGreatPerson: (civId, serial = null, deferAppointment=false) => { const r = rngOf(s); const gp=spawnGreatPerson(s, civId, r, true, serial, deferAppointment); saveRng(s, r); return gp; }, raiseLevies: (civId, turns) => raiseLevies(s, civId, turns), charterColony: (civId, tid) => charterColony(s, civId, tid), spawnArmy: (civId, tid, units, name) => spawnArmy(s, civId, tid, units, name) };
}
let REJECTED = []; // per-turn diagnostics, kept outside CampaignState (baseline §5)
function resolveOrders(s, orders) {
  const ctx = orderContext(s);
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
  const taxGrowth = new Map(), nationMods = new Map(); // a nation's modifiers do not change while its provinces grow
  for (const t of Object.values(s.territories)) {
    const cap = capacity(s, t.id);
    if (t.owner) {
      const y = years(s, t.owner);
      if (!nationMods.has(t.owner)) nationMods.set(t.owner, civMods(s, t.owner));
      const cm = nationMods.get(t.owner), tm = territoryMods(s, t.id);
      const city = s.cities[t.id];
      const fed = city?.siege ? (city.foodStore ?? foodStoreCap(city)) > 0 : (s.civilizations[t.owner]?.economyStatus ? ((s.resources[t.owner]?.food||0)>0 || !(s.civilizations[t.owner].economyStatus.foodShortfall > 0)) : (s.resources[t.owner]?.food ?? 0) > 0);
      let rate = fed ? BALANCE.baseGrowthPerYear + (tm.growth || 0) / 100 : -0.004;
      if (!taxGrowth.has(t.owner)) taxGrowth.set(t.owner, taxGrowthPct(s, t.owner)); // R06: high taxes slow growth
      if (rate > 0) rate *= Math.max(0, 1 + ((cm.growthPct || 0) + taxGrowth.get(t.owner)) / 100);
      const siegePenalty = city?.siege && rate > 0 ? 0.5 : 1;
      t.pop = logistic(t.pop, cap, rate * siegePenalty, y * shortGrowthMultiplier(s));
      settlePeopleUnderRuler(t);
      if ((t.integration ?? 100) < 100 || t.culturalIntegration) {
        const garrisonPower = unitCount(s.cities[t.id]?.garrison) + (armyMen.get(`${t.id}|${t.owner}`) || 0);
        const per = BALANCE.integrationPerYear + (cm.integration || 0) + (tm.integration || 0) + Math.min(2, garrisonPower * 0.15) + (t.roads >= 2 ? RAIL.integration : t.roads > 0 ? ROAD.integration : 0);
        // Review: integration is a rate per simulated year (BALANCE.integrationPerYear), so it uses years, not the economy pace;
        // otherwise a later-era conquest settled in two or three monthly turns and occupation never mattered.
        // Ancient and Bronze turns span 5-10 years; capping the occupation clock keeps a conquest restless for about a dozen turns.
        const occupationYears = Math.min(y, BALANCE.integrationYearsCap * paceMult(s)) * shortGrowthMultiplier(s);
        const culture=s.territories[s.civilizations[t.owner].capitalId]?.cultureId;
        if((t.integration??100)<100){
          if(culture&&t.cultureId&&culture!==t.cultureId&&!t.culturalIntegration)t.culturalIntegration={owner:t.owner,culture,progress:0};
          t.integration = Math.min(100, t.integration + Math.max(0,per) * occupationYears * occupationRecoveryMultiplier(s,t));
          if (t.integration >= 100) news(s)({ kind: 'integration', text: `${terr(t.id).name} is fully integrated into ${s.civilizations[t.owner].displayName}.`, civIds: [t.owner], territoryId: t.id, importance: s.civilizations[t.owner].isPlayer ? 1 : 0 });
        }else if(advanceCulturalIntegration(s,t,per)){
          news(s)({kind:'integration',text:`${terr(t.id).name} gradually adopts the culture of ${s.civilizations[t.owner].displayName}.`,civIds:[t.owner],territoryId:t.id,importance:s.civilizations[t.owner].isPlayer?1:0});
        }
      }
      t.devastation = Math.max(0, (t.devastation || 0) - 2 * y * shortGrowthMultiplier(s));
      if(fed&&!s.cities[t.id]?.siege&&!t.blockadedBy&&!((t.orbitalBlockadeUntil||0)>s.turn)){
        if(t.worksDamage)t.worksDamage=Math.max(0,t.worksDamage-10);
        if(t.transportDamage)t.transportDamage=Math.max(0,t.transportDamage-8*shortGrowthMultiplier(s));
        const city=s.cities[t.id];if(city&&!city.ruins){if(city.bombardBuildingDamage)city.bombardBuildingDamage=Math.max(0,city.bombardBuildingDamage-8*shortGrowthMultiplier(s));if(city.damage)city.damage=Math.max(0,city.damage-3*shortGrowthMultiplier(s));}
      }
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
  temperTurn(s, news(s), id => !!s.diplomacy?.[pairKey(id, s.playerCivilizationId)]); // who leads a nation decides how it behaves
  deedsTurn(s, news(s)); // what people did in office this turn (sim/deeds.js)
  // stability
  const integrityCapacity=new Map();
  // Every nation is weighed in the same world, before any of them moves.
  const weighed=withStillWorld(s,()=>civIds(s).map(id=>[id,stabilityBreakdown(s,id)]));
  for (const [id,b] of weighed) {s.civilizations[id].stability=b.total;integrityCapacity.set(id,b.admin);}
  advanceProsperity(s); withStillWorld(s,()=>updateArmsScale(s)); withStillWorld(s,()=>aiBuysMaterials(s)); // real economies and economies of scale (sim/real_powers.js)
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
    if (qualifies && c.assimilation.turns === shortDuration(s, ASSIMILATION.turns) && c.isPlayer) news(s)({ kind: 'decision', text: `Your people have lived among the ${top} lands for ${shortDuration(s, ASSIMILATION.turns)} turns. You may now adopt their ways (Realm › Decisions).`, civIds: [id], importance: 2 });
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
      const age=airAgeFactor(d),flown=missionOf(s,civ,u,sourceArmyId?s.armies[sourceArmyId]:null),mission=flown==='bombing'&&!knows(s,civ,'strategic_bombing')&&!knows(s,civ,'total_war')?'superiority':flown;
      if(role.fighter){fight+=power*role.fighter*age;radius=Math.max(radius,d.radius);fighterBands.push({power:power*role.fighter*age,radius:d.radius,unmanned:isDroneUnit(u),mission});}
      if(role.bomb){bomb+=power*role.bomb;bradius=Math.max(bradius,d.radius);bomberBands.push({power:power*role.bomb,radius:d.radius,mission});}
      if((role.land||role.sea)&&mission!=='scout')strikeBands.push({land:power*role.land,sea:power*role.sea,radius:d.radius,mission});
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
    const base = { id, sourceArmyId, order: sourceArmyId ? s.armies[sourceArmyId]?.airOrder || null : null, citySource:!sourceArmyId&&!carrierFleet, x: p.x, y: p.y, fight, bomb, radius, bradius, fighterBands, strikeBands, bomberBands, radar: 1 + Math.max(0, ...(s.cities[id]?.buildings || []).map(b => BUILDING_BY_ID[b]?.effects?.airDefence || 0)) / 100 };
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
    const nation = effectiveAirMission(s, owner);
    for(const b of list){
      const distance=Math.hypot(b.x-p.x,b.y-p.y);if(!b.fight||distance>b.radius)continue;
      const factor=(b.id===tid?b.radar:1)*guardFactor(b.order,p);
      for(const band of b.fighterBands||[{power:b.fight,radius:b.radius}])if(distance<=band.radius){const power=band.power*factor*skyFactor(band.mission||nation);sum+=power;if(band.unmanned)unmanned+=power;}
    }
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
  const aa=Math.max(fw.aa_nest?fieldWorkTier(s,s.territories[tid].owner,'aa_nest').airDefPct:0,fw.laser_bunker?FIELD_WORK_BY_ID.laser_bunker.airDefPct:0);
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
    let total=0,close=0,carrier=false;const nation=mission(id);
    for(const [owner,bases] of AIRMAP)if(owner===id||allied(s,owner,id))for(const base of bases)for(const band of base.strikeBands||[])if(Math.hypot(base.x-p.x,base.y-p.y)<=band.radius){
      const power=naval?band.sea:band.land;total+=power;if(!naval&&(band.mission||nation)==='cas')close+=power;
      if(owner===id&&base.carrierFleetIds?.length&&power>0)carrier=true;
    }
    return {total,close,carrier,mission:close>0?'cas':nation};
  };
  const ast=strike(a),bst=strike(b),sa=ast.total,sb=bst.total;
  const cas=(refits,st)=>(refits.air?.casPct||0)+(st.carrier?(refits.naval?.casPct||0):0);
  const result=airMissionCombatMultipliers(A,B,ast.mission,bst.mission,AIR.superiorityMax,{attackerCap:A?airSuperiorityCap(s,a):AIR.superiorityMax,defenderCap:B?airSuperiorityCap(s,b):AIR.superiorityMax,attackerCasPct:cas(ra,ast),defenderCasPct:cas(rb,bst),attackerStrike:naval?sa:ast.close,defenderStrike:naval?sb:bst.close});
  result.attacker*=1+Math.min(.15,sa/(sa+B+40)*.15);result.defender*=1+Math.min(.15,sb/(sb+A+40)*.15);
  result.attacker=Math.min(1.55,result.attacker);result.defender=Math.min(1.55,result.defender);
  return {...result, attackerPower: A, defenderPower: B, attackerUnmanned:aAir.unmanned, defenderUnmanned:bAir.unmanned, attackerMission:ast.mission, defenderMission:bst.mission};
}
/** The fighters a base sends up, by unit: recorded with the report so the battle screen shows what really flew. */
function fightersAtBase(s, civId, base) {
  const out={},city=s.cities?.[base.id],eligible=id=>{const u=UNIT_BY_ID[id];return u?.air&&airRoleProfile(u).fighter&&(!u.requires||knows(s,civId,u.requires));};
  const add=units=>{for(const [id,n] of Object.entries(units||{}))if(n>0&&eligible(id))out[id]=(out[id]||0)+n;};
  if(city&&!city.ruins&&!city.siege&&s.territories[base.id]?.owner===civId)add(city.garrison);
  for(const a of Object.values(s.armies||{}))if(a.owner===civId&&a.territoryId===base.id&&(!isAirGroup(a)||canRebaseAirGroup(s,a,a.territoryId)))add(a.units);
  return out;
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
/* ---------- guns against aircraft (air_defence.js) ---------- */
/** What each base has already lost to guns this turn, so that three battles under one air wing do not triple its losses. */
let FLAK_TOLL = new Map();
/** Shoot at the aircraft one base sends over `tid`. Returns the airframes lost. */
function fireOnAircraft(s, civId, base, guns, tid, aircraft, reaches = () => true) {
  const key = civId + '|' + base.id + '|' + (base.sourceArmyId || ''), before = FLAK_TOLL.get(key) || 0;
  const share = flakLossShare(guns.power, aircraft) - before;
  if (!(share > 0)) return 0;
  FLAK_TOLL.set(key, before + share);
  const hit = id => flakCanReach(UNIT_BY_ID[id]) && reaches(UNIT_BY_ID[id]), part = id => isDroneUnit(id) ? share * .7 : share;
  let lost = 0;
  const city = s.cities?.[base.id], army = base.sourceArmyId ? s.armies[base.sourceArmyId] : null;
  if (base.citySource && city && s.territories[base.id]?.owner === civId) for (const id of Object.keys(city.garrison || {})) if (hit(id)) lost += loseGarrisonWings(city, id, part(id)).lost;
  if (army?.owner === civId) for (const id of Object.keys(army.units || {})) if (hit(id)) lost += loseAirframes(army, id, part(id)).lost;
  for (const f of base.carrierFleetIds || []) lost += applyCarrierAirLoss(s.armies?.[f], share, UNIT_BY_ID, techId => knows(s, s.armies?.[f]?.owner, techId));
  if (guns.sites[0]) noteAirDefenceFire(s, guns.sites[0], tid, civId, lost);
  return lost;
}
const skyNeighbours = tid => isZone(tid) ? [] : terr(tid).adj;
/** Aircraft supporting a battle fly over the other side's guns. */
function battleAirDefence(s, tid, civId, enemyId) {
  if (!knows(s, civId, 'aviation')) return;
  const guns = airDefenceAt(s, enemyId, civId, tid, skyNeighbours(tid)); if (!guns.power) return;
  const p = isZone(tid) ? { x: ZONES.get(tid).cx, y: ZONES.get(tid).cy } : { x: terr(tid).lx, y: terr(tid).ly };
  let lost = 0;
  for (const base of AIRMAP.get(civId) || []) {
    const d = Math.hypot(base.x - p.x, base.y - p.y), over = [...(base.fighterBands || []).filter(b => d <= b.radius).map(b => b.power), ...(base.strikeBands || []).filter(b => d <= b.radius).map(b => Math.max(b.land, b.sea))].reduce((a, b) => a + b, 0);
    if (over > 0) lost += fireOnAircraft(s, civId, base, guns, tid, over, u => d <= (u.radius || 0));
  }
  reportShotDown(s, enemyId, civId, tid, lost);
}
function reportShotDown(s, gunsOf, civId, tid, lost) {
  if (!lost || !(s.civilizations[civId]?.isPlayer || s.civilizations[gunsOf]?.isPlayer)) return;
  const g = s.civilizations[gunsOf], c = s.civilizations[civId];
  news(s)({ kind: 'air', text: `${placeName(s, tid)}: ${g?.isPlayer ? 'your' : (g?.displayName || gunsOf) + '’s'} anti-aircraft defenses shoot down ${lost} ${c?.isPlayer ? 'of your' : (c?.displayName || civId)} aircraft.`, civIds: [gunsOf, civId], territoryId: tid, importance: 2 });
}
/** What radar at a base is worth in a fighter battle against another base (AIR_DUEL). */
export const radarEdge = base => 1 + ((base?.radar || 1) - 1) * AIR_DUEL.radarShare;
/** What a base can put into a dogfight: every flight under its own order. */
const flownPower = (base, nation = 'superiority') => (base.fighterBands || []).reduce((n, b) => n + b.power * skyFactor(b.mission || nation), 0);
/** Resolve fighter interception and dogfights between researched air wings each campaign turn. */
function airCombatUpdates(s, r) {
  s.airBattleReports ??= [];
  const civs = [...AIRMAP.keys()].sort();
  for (let i = 0; i < civs.length; i++) for (let j = i + 1; j < civs.length; j++) {
    const aCiv = civs[i], bCiv = civs[j];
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
      return [...grouped.values()].filter(base => flownPower(base) > 0);
    };
    const aBases = groupBases(AIRMAP.get(aCiv));
    const bBases = groupBases(AIRMAP.get(bCiv));
    const usedB = new Set();
    for (const aBase of aBases) {
      const candidates = bBases.filter(base => !usedB.has(base.id) &&
        Math.hypot(base.x - aBase.x, base.y - aBase.y) <= Math.max(aBase.radius || 0, base.radius || 0));
      if (!candidates.length) continue;
      candidates.sort((x, y) => Math.hypot(x.x - aBase.x, x.y - aBase.y) - Math.hypot(y.x - aBase.x, y.y - aBase.y));
      const bBase = candidates[0];
      usedB.add(bBase.id);
      const aMission = AIR_MISSIONS[effectiveAirMission(s, aCiv)] || AIR_MISSIONS.superiority;
      const bMission = AIR_MISSIONS[effectiveAirMission(s, bCiv)] || AIR_MISSIONS.superiority;
      // Fighters meet between the bases: radar there is half the help it is right over the city, and height, sun and
      // surprise go either way, so an even fight is open.
      // Part of it is each side's form, which holds for a few turns; the rest is the day itself.
      const form = id => 1 + (hashString(`${s.seed ?? s.meta?.seed ?? ''}|${id}|${aBase.id}|${bBase.id}|${Math.floor(s.turn / 8)}`) % 1000 / 500 - 1) * AIR.dogfightLuck;
      const luck = id => form(id) * r.range(...AIR_DUEL.luck);
      const aPower = flownPower(aBase, aMission.id) * radarEdge(aBase) * luck(aCiv);
      const bPower = flownPower(bBase, bMission.id) * radarEdge(bBase) * luck(bCiv);
      const aLossShare = airCombatLossShare(aPower, bPower, AIR.fighterLoss);
      const bLossShare = airCombatLossShare(bPower, aPower, AIR.fighterLoss);
      const seen = s.civilizations[aCiv]?.isPlayer || s.civilizations[bCiv]?.isPlayer, forceA = seen && fightersAtBase(s, aCiv, aBase), forceB = seen && fightersAtBase(s, bCiv, bBase);
      const lostA = applyFighterLossAtBase(s, aCiv, aBase, aLossShare, r);
      const lostB = applyFighterLossAtBase(s, bCiv, bBase, bLossShare, r);
      if (s.civilizations[aCiv]?.isPlayer || s.civilizations[bCiv]?.isPlayer) {
        s.airBattleReports.push({turn:s.turn,attackerId:aCiv,defenderId:bCiv,attackerEra:s.civilizations[aCiv]?.eraId,defenderEra:s.civilizations[bCiv]?.eraId,territoryId:aBase.id,opposingBaseId:bBase.id,attackerPower:Math.round(aPower),defenderPower:Math.round(bPower),attackerMission:aMission.id,defenderMission:bMission.id,attackerLost:lostA.lost,defenderLost:lostB.lost,attackerLostWings:lostA.wings,defenderLostWings:lostB.wings,attackerUnmannedLost:lostA.unmanned,defenderUnmannedLost:lostB.unmanned,attackerUnmannedPower:(aBase.fighterBands||[]).filter(b=>b.unmanned).reduce((n,b)=>n+b.power,0),defenderUnmannedPower:(bBase.fighterBands||[]).filter(b=>b.unmanned).reduce((n,b)=>n+b.power,0),attackerForce:forceA,defenderForce:forceB,attackerForceAfter:fightersAtBase(s,aCiv,aBase),defenderForceAfter:fightersAtBase(s,bCiv,bBase),phases:['air_detection','air_interception','air_engagement','air_recovery']});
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
function strategicBombing(s, r) {
  for (const [civId, list] of AIRMAP) {
    const civ = s.civilizations[civId]; if (!civ?.alive) continue;
    for (const b of list) {
      if (!b.bomb || !(b.bomberBands||[]).some(x=>x.mission==='bombing') && !(b.carrierFleetIds && effectiveAirMission(s,civId)==='bombing')) continue;
      const inRange = (tid) => (b.bomberBands||[]).some(x=>Math.hypot(terr(tid).lx-b.x,terr(tid).ly-b.y)<=x.radius);
      let target = civ.bombTarget && s.territories[civ.bombTarget]?.owner && atWar(s, civId, s.territories[civ.bombTarget].owner) && inRange(civ.bombTarget) ? civ.bombTarget : null;
      if (!target) { let best = -1; for (const c of Object.values(s.cities)) { const t = s.territories[c.territoryId]; if (!t.owner || c.ruins || !atWar(s, civId, t.owner) || !inRange(c.territoryId)) continue; const v = c.level * 2 + (c.buildings.includes('factory') ? 5 : 0) + c.buildings.length; if (v > best) { best = v; target = c.territoryId; } } }
      if (!target || structuralRoom(s,target)<2) continue;
      const t = s.territories[target], c = s.cities[target];
      const guns=airDefenceAt(s,t.owner,civId,target,terr(target).adj),aa=guns.power,cover=airAt(s,t.owner,target);
      const intercept = cover+aa;
      let bombPower=(b.bomberBands||[]).filter(x=>Math.hypot(terr(target).lx-b.x,terr(target).ly-b.y)<=x.radius).reduce((n,x)=>n+x.power,0);

      // interceptors take their toll on the bombers either way

      let downed=0;
      const sourceArmy=b.sourceArmyId?s.armies[b.sourceArmyId]:null;
      const sourceCity=b.citySource&&s.territories[b.id]?.owner===civId?s.cities[b.id]:null;
      const holders=[sourceArmy,sourceCity,...(b.carrierFleetIds||[]).map(id=>s.armies[id])].filter(Boolean);
      if(!holders.length||holders.some(h=>h.lastStrikeTurn===s.turn))continue;
      const bomberInRange=u=>airRoleProfile(UNIT_BY_ID[u]).bomb&&Math.hypot(terr(target).lx-b.x,terr(target).ly-b.y)<=UNIT_BY_ID[u].radius;
      const sortie=holders.map(h=>({units:Object.fromEntries(Object.entries(h.units||h.garrison||{}).filter(([u])=>bomberInRange(u)||UNIT_BY_ID[u]?.carrierAir)),hp:h.hp||h.garrisonHp}));
      const bill=phaseCost(sortie,{food:false});if(Object.entries(bill).some(([k,n])=>(s.resources[civId]?.[k]||0)<n))continue;
      for(const h of holders)h.lastStrikeTurn=s.turn;
      const costs=payPhaseCost(s,civId,bill);bombPower*=costs.power;
      const hit=r.chance(bombPower/(bombPower+intercept+1)),loss=Math.min(.5,AIR.bomberLoss*intercept/(bombPower+1));
      if (loss > 0) {
        if(sourceCity)for(const u of Object.keys(sourceCity.garrison||{}))if(bomberInRange(u))downed+=loseGarrisonWings(sourceCity,u,isDroneUnit(u)?loss*.5:loss).lost;
        if(sourceArmy?.owner===civId&&sourceArmy.territoryId===b.id)for(const u of Object.keys(sourceArmy.units||{}))if(bomberInRange(u))downed+=loseAirframes(sourceArmy,u,isDroneUnit(u)?loss*.5:loss).lost;
        for (const fleetId of b.carrierFleetIds || []) downed+=applyCarrierAirLoss(s.armies?.[fleetId], loss, UNIT_BY_ID, techId => knows(s, s.armies?.[fleetId]?.owner, techId));
      }
      if (guns.sites[0]) noteAirDefenceFire(s, guns.sites[0], target, civId, Math.round(downed * aa / Math.max(1, intercept)));
      const pl = s.playerCivilizationId;
      const bMission = AIR_MISSIONS.bombing;
      const bMult = bMission.bombMult || 1;
      let damage=null;
      if (hit) {
        damage={};hitTerritory(s,target,civId,{share:0,structure:Math.max(2,AIR.bombDamage*bMult*costs.power),targetKind:'city',report:damage});
        noteBombardment(s, { kind: 'air', from: b.sourceArmyId ? s.armies[b.sourceArmyId]?.territoryId || b.id : b.id, target, owner: civId, enemyId: t.owner, damage, lost:downed,costs,targetKind:'city' });
      }
      if (civId === pl || t.owner === pl) news(s)({ kind: 'air', text: hit ? `${civ.displayName} bomb${civ.isPlayer ? '' : 's'} ${c?.name ?? terr(target).name}. ${damageText(damage)}.${downed ? ` ${downed} bomber${downed === 1 ? ' is' : 's are'} shot down.` : ''}` : `${aa > cover ? 'Anti-aircraft guns turn' : 'Fighters turn'} back ${civ.displayName}'s bombers over ${c?.name ?? terr(target).name}${downed ? `, shooting down ${downed}` : ''}.`, civIds: [civId, t.owner], territoryId: target, importance: 2 });
    }
  }
}
/* ---------- Industrial: fronts & army groups ---------- */
// Planning, odds and names live in front_ops.js.
/** End-of-turn tidy: fronts never point at lost armies or fallen nations (the UI reads them between turns). */
function pruneFronts(s) {
  for (const f of Object.values(s.fronts || {})) {
    if (!s.civilizations[f.owner]?.alive || !s.civilizations[f.enemy]?.alive) { releaseFrontCommander(s,f); delete s.fronts[f.id]; continue; }
    f.armies = f.armies.filter(id => s.armies[id]?.owner === f.owner);
  }
}
export { planFronts } from './front_ops.js';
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
  for (const t of cluster) { const T = s.territories[t]; const governor=s.greatPeople?.[T.governorId];if(governor?.assignment===t&&governor.civId===founderId)releaseFromPost(s,governor); changeRuler(s, T, id); T.colony = undefined; T.governorId = null; T.automation=true; }
  for (const a of Object.values(s.armies)) if (a.owner === founderId && cluster.includes(a.territoryId)) { releaseGeneral(s, a); a.generalId=null;a.juniorIds=[];a.owner = id; a.order = null; for(const front of Object.values(s.fronts||{}))if(front.armies?.includes(a.id)){front.armies=front.armies.filter(x=>x!==a.id);if(!front.armies.length){releaseFrontCommander(s,front);delete s.fronts[front.id];}} }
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
    if ((ERA_BY_ID[s.settings?.startEra ?? s.meta?.settings?.startEra]?.index ?? 0) > f.eraIndex + 1) continue; // nobody founds the religion of Babylon in 1931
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
  setGarrison(s.cities[tid], era.index > 0 ? { [REBEL_UNIT[era.index] || 'warriors']: 3 } : { militia: 2, warriors: 1 });
  news(s)({ kind: 'tribe', text: `A new tribe, the ${c.displayName.replace(/ Tribe$/, '')}, emerges in ${mt.name} (${era.name}).`, civIds: [id], territoryId: tid, importance: 1 });
}
/** Seek Great Person (R02): recruit a chosen candidate, or the best fit for the nation's empty posts, from the talent pool. */
function spawnGreatPerson(s, civId, r, sought = false, serial = null, deferAppointment=false) {
  const c = s.civilizations[civId];
  const gp = recruitCandidate(s, civId, serial);
  if (!gp) return null;
  if (c.isPlayer) news(s)({ kind: 'greatperson', text: `${gp.historical ? 'The legendary ' : ''}${gp.name} (${TRAIT_BY_ID[gp.trait]?.name || gp.trait}) ${sought ? 'answers your call and joins' : 'rises among'} ${c.displayName}.`, civIds: [civId], importance: 2 });
  if (!deferAppointment && (!c.isPlayer || c.gpAutomation)) autoAssignGreatPerson(s, gp);
  return gp;
}
function retireGreatPerson(s, gp, fell = false) {
  gp.alive = false;
  recordLegacy(s, gp);
  releaseFromPost(s, gp); // clears governor, general, ruler's adviser and council seat alike
  if (s.civilizations[gp.civId]?.isPlayer && !fell) news(s)({ kind: 'greatperson', text: `${gp.name} has passed into history.`, civIds: [gp.civId], importance: 1 });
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
    if (!c.isPlayer || c.gpAutomation) {
      autoAppoint(s,id);
      // AI keeps its one-hire turn cadence; the delegated player court can
      // catch up to four vacant positions per turn without spending its reserve.
      const limit=c.isPlayer?4:1;
      for(let i=0;i<limit;i++){if(!aiRecruit(s,id))break;autoAppoint(s,id);}
    }
    if(c.isPlayer) {
      if (c.leaderPicksGovernors && s.greatPeople?.[c.leaderGpId]?.alive) {
        const made = appointGovernors(s, id);
        if (made.length) news(s)({ kind: 'greatperson', text: `${s.greatPeople[c.leaderGpId].name} appoints ${made.length === 1 ? `${made[0][0].name} governor of ${s.cities[made[0][1].id]?.name || 'a city'}` : `${made.length} governors`}.`, civIds: [id], importance: 1 });
      }
    }
  }
  applyPlayerAutomationPolicy(s);
}
/**
 * R04 AI parity: after the strategic AI has planned, each AI nation may change one law and proclaim one decision a
 * turn, through the same validated, paid orders the player uses (sim/laws.js aiLawChoice / aiDecisionChoice).
 */
function planStatecraftAI(s, expectedTurn, orders) {
  const out = orders.slice();
  const byCiv=new Map();
  for(const o of out){if(!byCiv.has(o.civId))byCiv.set(o.civId,[]);byCiv.get(o.civId).push(o);}
  const warNations=new Set();
  for(const [k,r] of Object.entries(s.diplomacy||{}))if(r?.status==='war')for(const id of k.split('|'))warNations.add(id);
  for (const id of civIds(s)) {
    const c = s.civilizations[id]; if (c.isPlayer || c.isTribe) continue;
    const own=byCiv.get(id)||[];
    const emit=o=>{if(validateOrder(o,s,own)===true){out.push(o);own.push(o);}};
    if ((hashString(`law:${id}:${expectedTurn}`) % 3) === 0) { // laws are reconsidered every few turns, not every turn
      const law = aiLawChoice(s, id,warNations.has(id));
      if (law) { const o = { orderId: `ai-${expectedTurn}-${id}-law`, expectedTurn, civId: id, type: 'toggle_law', ...law }; emit(o); }
    }
    let k = 0; // R06b: loans, repayment and the tithe, through the same orders as the player
    const gross = Math.max(0, realmYield(s, id).gold * pace(s, id));
    for (const t of [...aiTreasuryOrders(s, id, gross), ...aiSpendingOrders(s, id, gross), ...aiSiegeOrders(s, id, tid => siegeOutlook(s, tid))]) { const o = { orderId: `ai-${expectedTurn}-${id}-tre${k++}`, expectedTurn, civId: id, ...t }; emit(o); }
    // Espionage: networks are planted and deepened where the nation trusts least; caught spies are rooted out
    if ((hashString(`spy:${id}:${expectedTurn}`) % 5) === 0 && (s.resources[id]?.influence || 0) >= 40 && (s.resources[id]?.gold || 0) >= 80) {
      const sp = aiSpyChoice(s, id);
      if (sp) { const o = { orderId: `ai-${expectedTurn}-${id}-spy`, expectedTurn, civId: id, type: 'covert_op', targetCivId: sp.targetId, opId: sp.opId }; emit(o); }
    }
    // Diplomacy: nations forge claims on neighbours they dislike, so that their wars can have a just cause
    if ((hashString(`claim:${id}:${expectedTurn}`) % 4) === 0 && (s.resources[id]?.influence || 0) >= 60) {
      const fc = aiForgeChoice(s, id, (a, b) => opinionOf(s, a, b));
      if (fc) { const o = { orderId: `ai-${expectedTurn}-${id}-claim`, expectedTurn, civId: id, type: 'diplomacy', action: 'fabricate_claim', ...fc }; emit(o); }
    }
    // The strategic planner's generic decree is a fallback, not a veto on a
    // better statecraft decision. Evaluate alternatives against the same reserved
    // budget without that fallback, then replace it only with a valid choice.
    const fallback = own.find(p => p.type === 'decision');
    const alternatives = fallback ? own.filter(p => p !== fallback) : own;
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
/** A treasury that cannot carry its programmes closes them before any soldier goes unpaid. */
function suspendUnpaidProgrammes(s) {
  const books = withStillWorld(s, () => new Map(civIds(s).filter(id => s.civilizations[id].programmes).map(id => [id, realmYield(s, id)])));
  for (const [id, ry] of books) {
    const civ = s.civilizations[id];
    if ((s.resources[id].gold || 0) + (ry.gold - ry.upkeepGold) * pace(s, id) >= 0) continue;
    delete civ.programmes;
    if (civ.isPlayer) news(s)({ kind: 'economy', text: 'The treasury can no longer carry its spending programs: all of them are closed.', civIds: [id], importance: 3 });
  }
}
/** Keep the works running: buy the wood and stone the yards lack, or let them stand still. Returns the gold spent. */
function supplyWorks(st, civ, ry, y, needs) {
  if (!needs || !(needs.wood + needs.stone > 0)) { delete civ.worksDry; return 0; }
  const was = civ.worksDry, each = PRICE.materials * wageLevel({ civilizations: { x: civ } }, 'x');
  const lack = k => Math.max(0, -((st[k] || 0) + (ry[k] - (was ? needs[k] : 0)) * y)), total = Math.ceil(lack('wood') + lack('stone')), bill = Math.round(total * each);
  if (!total) { delete civ.worksDry; return 0; }
  if (civ.fuelContracts !== false && bill <= (st.gold || 0) * 0.5) { st.wood += lack('wood'); st.stone += lack('stone'); if (was) { delete civ.worksDry; } return bill; }
  civ.worksDry = true; return 0;
}
function economyAndUpkeep(s) {
  suspendUnpaidProgrammes(s);
  const pid=s.playerCivilizationId;
  const opening={...(s.resources?.[pid]||{})};
  updateTradeRoutes(s);
  const ids = civIds(s);
  const treasuryIncome = new Map();
  const recurring = {}; const researchMedian=medianResearchEra(s);
  // All the books are drawn up from the same world, before anybody is paid.
  const books = withStillWorld(s, () => new Map(ids.map(id => [id, { ry: realmYield(s, id), over: overlordOf(s, id), cap: storeCap(s, id) }])));
  const tributeTransfers = [];
  for (const id of ids) {
    const y = pace(s, id);
    const st = s.resources[id];
    const { ry } = books.get(id);
    const start={...st}, civ=s.civilizations[id], goldIncome=Math.max(0,ry.gold*y), goldBill=ry.upkeepGold*y+Math.max(0,-ry.gold*y), foodIncome=ry.food*y, foodBill=(ry.foodUse+ry.upkeepFood)*y;
    const status=civ.economyStatus={turn:s.turn+1,foodShortfall:Math.max(0,foodBill-start.food-foodIncome),unpaid:0,arrears:Math.max(0,civ.economyStatus?.arrears||0),arrearsPaid:0,debtPaid:0};
    st.food += foodIncome-foodBill;
    const sc = books.get(id).cap;
    const needs = ry.worksNeed, yardGold = supplyWorks(st, civ, ry, y, needs); status.materialsGold = yardGold;
    st.wood = Math.max(0, Math.min(st.wood + ry.wood * y, Math.max(sc, st.wood))); st.stone = Math.max(0, Math.min(st.stone + ry.stone * y, Math.max(sc, st.stone)));
    st.gold += goldIncome-goldBill-yardGold; if (s.settings?.campaign !== 'isles') movePrices(civ, goldIncome);
    const idle = idleLoss(st.gold, goldIncome); status.idleLoss = Math.round(idle * 10) / 10; st.gold -= idle;
    const influenceBeforeLaws=(ry.influenceBeforeLaws??ry.influence)*y,lawBill=(ry.lawUpkeep||0)*y;
    const influenceAvailable=Math.max(0,start.influence+influenceBeforeLaws),lawPaid=Math.min(lawBill,influenceAvailable);
    st.influence = Math.min(influenceCap(s, id), Math.max(0,start.influence+influenceBeforeLaws-lawPaid));
    status.lawUpkeep=lawBill;status.lawUpkeepPaid=lawPaid;status.lawUpkeepUnpaid=lawBill-lawPaid;
    const pop = ry.pop;
    // manpower pool: the share of the nation's real people that can be called up (see expansion_11.js)
    st.manpower = Math.max(0, Math.min(manpowerCap(s, id, ry), (st.manpower || 0) + ry.manpower * y));
    // granaries cap stored food; starvation and bankruptcy have consequences
    const foodCap = nationalFoodCap(s, id, pop);
    st.food = storedFood(st.food, foodCap);
    const vassalOf = books.get(id).over;
    if (vassalOf && s.civilizations[vassalOf]?.alive && s.resources[vassalOf]) {
      const tribute = Math.max(0, Math.min(st.gold, (ry.gold - ry.upkeepGold) * y * FEUDAL.tribute));
      tributeTransfers.push({ from: id, to: vassalOf, amount: tribute });
      s.civilizations[id].tributePaid = Math.round(tribute * 10) / 10;
    } else s.civilizations[id].tributePaid = 0;
    treasuryIncome.set(id, Math.max(0, goldIncome));
    recurring[id]={opening:start,era:civ.eraId,pace:y,population:peopleOf(s,id),research:researchPointsPerTurn(s,id,ry,researchMedian),production:{gold:goldIncome,food:foodIncome,wood:Math.max(0,ry.wood*y),stone:Math.max(0,ry.stone*y),influence:Math.max(0,influenceBeforeLaws),manpower:Math.max(0,ry.manpower*y)},demand:{gold:goldBill,food:foodBill,wood:Math.max(0,-ry.wood*y),stone:Math.max(0,-ry.stone*y),influence:Math.max(0,-influenceBeforeLaws)+lawBill},lawUpkeep:lawBill,lawUpkeepPaid:lawPaid,lawUpkeepUnpaid:lawBill-lawPaid,afterProduction:{...st},tributeIn:0,tributeOut:0};
  }
  // Settle every vassal transfer before any treasury/default decision. Iteration order
  // must not determine whether a sovereign can pay troops or service debt.
  for (const { from, to, amount } of tributeTransfers) {
    s.resources[from].gold -= amount;
    s.resources[to].gold += amount;
    recurring[from].tributeOut+=amount; if(recurring[to])recurring[to].tributeIn+=amount;
  }
  for (const id of ids) {
    const st = s.resources[id];
    const civ=s.civilizations[id],status=civ.economyStatus,b=recurring[id];
    // Outstanding bills are liabilities, never negative physical gold or invisible cancellation.
    if(st.gold<0){status.unpaid=-st.gold;status.arrears+=status.unpaid;st.gold=0;civ.unpaidTurn=s.turn;
      // One missed payment warns; persistent shortfalls cause proportionate attrition.
      status.missedTurns=(civ.economyMissedTurns||0)+1;civ.economyMissedTurns=status.missedTurns;
      const share=Math.min(.15,.15*status.unpaid/Math.max(1,b.demand.gold));
      if(status.missedTurns>1&&share>=.02)desertion(s,id,share);
      if(civ.isPlayer)news(s)({kind:'warning',text:'Unpaid bills: '+Math.round(status.unpaid)+' gold. Reduce costs, raise taxes, sell reserves or arrange credit. '+(status.missedTurns>1?'Continued nonpayment risks desertion.':'Troops await payment.'),civIds:[id],importance:3});
    }else{civ.economyMissedTurns=0;status.missedTurns=0;}
    if(!status.unpaid)programmeTurn(s,id);
    const beforeDebt=st.gold;
    treasuryTurn(s,id,treasuryIncome.get(id),{say:news(s),addStabilityModifier});
    status.debtPaid=Math.max(0,beforeDebt-st.gold);
    // Current bills and formal debt first; up to a quarter of gross income clears old arrears.
    status.arrearsPaid=Math.min(status.arrears,Math.max(0,st.gold),treasuryIncome.get(id)*.25);
    st.gold-=status.arrearsPaid;status.arrears-=status.arrearsPaid;
    refreshFinancialPressure(s,id,treasuryIncome.get(id),news(s));
    if(st.food<0){st.food=0;if(civ.isPlayer)news(s)({kind:'warning',text:'Food demand exceeded supply by '+Math.round(status.foodShortfall)+' food. Improve farms, reduce military use or secure imports.',civIds:[id],importance:3});}
    b.afterBills={...st};
    b.storageAndRounding=Object.fromEntries(Object.keys(b.production).map(k=>[k,(b.afterProduction[k]||0)-(b.opening[k]||0)-(b.production[k]||0)+(b.demand[k]||0)]));
    for (const k of ['food', 'wood', 'stone', 'gold', 'influence']) st[k] = Math.max(0, Math.round(st[k] * 10) / 10);
    st.manpower = Math.round(st.manpower * 100) / 100;
    b.billRounding=Object.fromEntries(Object.keys(st).filter(k=>Number.isFinite(st[k])).map(k=>[k,st[k]-(b.afterBills[k]||0)]));
  }
  // Resolve treaty imports after every nation has produced and paid domestic costs.
  const strategicBooks={};const transfers=resolveStrategicEconomy(s, news(s), strategicBooks);
  for(const [id,b] of Object.entries(recurring)){b.closing={...s.resources[id]};b.status={...s.civilizations[id].economyStatus};b.strategic=strategicBooks[id]||{};}
  s.lastEconomy={turn:s.turn+1,books:recurring,transfers};
  if(s.resources?.[pid]){
    s.automationIncome??={};
    s.automationIncome[pid]=Object.fromEntries(Object.entries(s.resources[pid]).filter(([k,v])=>Number.isFinite(v)).map(([k,v])=>[k,Math.max(0,v-(opening[k]||0))]));
  }
}
export function overlordOf(s, civId) { const known = ties(s); if (known) return known.overlord.get(civId) || null; for (const [k, r] of Object.entries(s.diplomacy)) if (r.overlord && r.overlord !== civId && k.split('|').includes(civId)) return r.overlord; return null; }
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
/** The most men a nation can hold ready: in a dated world never more than one in eight of the people who really live there. */
export function manpowerCap(s, id, ry = realmYield(s, id)) { return Math.min(recruitmentPopulation(s,id).available, s.realEconomy ? Math.max(1, peopleOf(s, id) * 0.12) : Infinity, ry.manpowerPop * BALANCE.manpowerCapShare * manpowerFactorForCiv(s, id) * Math.max(0, 1 + (civMods(s, id).manpowerPct || 0) / 100)); }
/** Influence is kept without limit since 27 Dec 2026: what a nation has earned in the eyes of the world is not lost. */
export const influenceCap = () => Infinity;
/** Unpaid troops go home: the same share of every army, garrison and colony force, counted in men and not in whole units. */
function desertion(s, civId, share) {
  for (const col of s.space?.[civId]?.colonies || []) if (col.arriveTurn <= s.turn) {
    applyArmyCasualties(col, share);
    if (col.returnGround) applyArmyCasualties({ units: col.returnGround, hp: (col.returnHp ??= {}), xp: (col.returnXp ??= {}) }, share);
  }
  applyArmyCasualties(s.civilizations[civId]?.exile, share);
  for (const city of Object.values(s.cities)) if (s.territories[city.territoryId]?.owner === civId) garrisonCasualties(city, share);
  for (const a of Object.values(s.armies)) if (a.owner === civId) {
    applyArmyCasualties(a, share);
    if (!unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; }
  }
}

/* ---------- trade routes (Bronze Age) ---------- */
/** Trace every trade agreement as a land or sea route between the partners' capitals. Routes are
 *  cut by war (enemy land or armies across the road, enemy fleets across the sea lane). */
export function updateTradeRoutes(s) {
  const T = s.trade || (s.trade = { routes: {} });
  const pops = new Map(); for (const t of Object.values(s.territories)) if (t.owner) pops.set(t.owner, (pops.get(t.owner) || 0) + t.pop);
  const armyAt = new Map(); for (const a of Object.values(s.armies)) { if (!armyAt.has(a.territoryId)) armyAt.set(a.territoryId, []); armyAt.get(a.territoryId).push(a); }
  const portsOf = new Map(); for (const c of Object.values(s.cities)) { const t = s.territories[c.territoryId]; if (t?.owner && hasHarbor(s, c.territoryId) && !t.blockadedBy) { if (!portsOf.has(t.owner)) portsOf.set(t.owner, []); portsOf.get(t.owner).push(c.territoryId); } }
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
    const portsA = portsOf.get(a) || [], portsB = new Set(portsOf.get(b) || []);
    if (portsA.length && portsB.size) {
      const deep = canSailDeep(s, a) && canSailDeep(s, b);
      const links = canalLinks(s, a, b);
      const next = (x) => isZone(x) ? [...zoneLinks(x, links).filter(n => zoneOk(ZONES.get(n), deep)), ...ZONES.get(x).land.filter(t => portsB.has(t))] : zonesOf(x).filter(z => zoneOk(ZONES.get(z), deep));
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
    const city = s.cities[t.id]; if (!city || city.ruins) continue;
    const pq = s.production[t.id] || (s.production[t.id] = { queue: [] });
    if (t.automation && pq.queue.length === 0 && (t.governorId || !s.civilizations[t.owner]?.isPlayer || officeRunsCities(s, t.owner))) governorChoose(s, t);   // your own land is automatic only under a leader (0.22)
    if (t.automation && s.civilizations[t.owner]?.isPlayer && (t.governorId || officeRunsCities(s, t.owner))) governTowns(s, t, news(s)); // a governor also founds and grows the road towns
    let budget = cityProductionWork(s,t.id);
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
    t.roads = 2;t.transportDamage=0;
    if (civ.isPlayer) news(s)({ kind: 'built', text: `The railway reaches ${terr(t.id).name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'road') {
    t.roads = 1;t.transportDamage=0;
    if (civ.isPlayer) news(s)({ kind: 'built', text: `A road now runs through ${terr(t.id).name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'unit') {
    addToGarrison(city, item.id, item.count);
    if(item.toArmyId && item.recruitOwner===t.owner)attachTrainedRecruits(s,t.owner,t.id,item.toArmyId,item.id,item.count);
    if (civ.isPlayer) news(s)({ kind: 'recruited', text: `${item.count} ${UNIT_BY_ID[item.id].name} ready in ${city.name}.`, civIds: [civ.id], territoryId: t.id, importance: 1 });
  } else if (item.kind === 'upgrade') {
    city.level = item.level;
    if (civ.isPlayer || item.level >= 4) news(s)({ kind: 'city', text: `${city.name} grows into a ${cityRank(item.level, civ.eraId)}.`, civIds: [civ.id], territoryId: t.id, importance: civ.isPlayer ? 2 : 0 });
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
  const atWarNow = nationAtWar(s, civId); // this nation's wars only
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
    if (e.produce) {
      const gap = Math.max(...Object.keys(e.produce).map(k => fuelGap(s, civId)[k] || 0));
      if (b.upkeep && gap <= 0) return 0; // no point paying to make fuel nobody burns
      v += (gap > 0 ? 3 + Math.min(40, 6 * gap) : 3) * (((pr.industry ?? 3) + (pr.military ?? 2)) / 5);
    }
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
    const bcost = BUILDING_BY_ID[b.id] ? buildingCostFor(s, civId, b.id, t.id) : priced(s, civId, b.cost); // Tier III mastery discount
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
  const war = !civ.isPlayer && !(civ.arms?.own >= 0.1) && nationAtWar(s, civId);
  const floor = !civ.isPlayer && civ.arms?.own >= 0.1 ? { stone: 500, gold: 200 } : war ? { stone: 150, gold: 200 } : {}; // great powers keep materials for their forces in peace too
  return Object.entries(cost).every(([k, v]) => (st[k] - v) >= 0 && (st[k] - v) >= st[k] * reserve - 1 && (st[k] - v) >= (floor[k] || 0));
}

/* ---------- 8. research and era checks ---------- */
function researchAndEraChecks(s) {
  // Help lagging civilizations catch up without taxing the leader's research investment.
  const medianEra = medianResearchEra(s);
  const books = withStillWorld(s, () => new Map(civIds(s).map(id => [id, realmYield(s, id)]))); // what is learned this turn pays from the next
  for (const id of civIds(s)) {
    const R = s.research[id]; const civ = s.civilizations[id];
    if (isShortGame(s) && civ.shortResearchEntry?.era !== civ.eraId) civ.shortResearchEntry = {era:civ.eraId, known:R.known.filter(k=>TECH_BY_ID[k]?.era===civ.eraId && !TECH_BY_ID[k]?.repeatable).length};
    // a tech already known (gained another way) or no longer valid is dropped rather than researched twice
    if (R.current && (!TECH_BY_ID[R.current] || TECH_BY_ID[R.current].locked || !techEraAvailable(s, id, R.current) || breakthroughShortfall(s, id, R.current) > 0 || !TECH_BY_ID[R.current].requires.every(req => R.known.includes(req)) || (!TECH_BY_ID[R.current].repeatable && R.known.includes(R.current)))) {
      if (TECH_BY_ID[R.current] && (!techEraAvailable(s, id, R.current) || breakthroughShortfall(s, id, R.current) > 0 || !TECH_BY_ID[R.current].requires.every(req => R.known.includes(req))) && R.progress > 0) {
        R.partial ??= {}; R.partial[R.current] = Math.max(R.partial[R.current] || 0, R.progress); R.progress = 0;
      }
      R.current = null;
    }
    if (!R.current && !nextFromQueue(R, s, id)) { if (R.progress > 50) R.progress = 50; continue; }
    { const Y = books.get(id); R.progress += researchPointsPerTurn(s, id, Y, medianEra) * (Y.developmentGold > 0 && (s.civilizations[id].economyStatus?.unpaid||0)>0 ? DEVELOPMENT.unpaid : 1); }
    const tech = TECH_BY_ID[R.current];
    const cost = techCost(s, id, tech);
    // Short campaigns pay the full RP cost of every queued technology, but can
    // complete several legal nodes in one campaign turn. Never spend next-era RP
    // or repeatable endgame tech more than once; Long retains its one-node rule.
    let nextTech = tech, nextCost = cost;
    const startingEra = civ.eraId;
    for (let completed = 0; nextTech && R.progress >= nextCost && completed < (isShortGame(s) ? 12 : 1); completed++) {
      const tech = nextTech, cost = nextCost;
      R.progress -= cost;
      learnTech(s, id, tech.id, news(s));
      if (civ.isPlayer) news(s)({ kind: 'tech', text: `${civ.displayName} discovers ${tech.name}${tech.repeatable ? ' ' + roman(R.futureLevel) : ''}.`, civIds: [id], importance: tech.breakthrough ? 3 : 2 });
      // knowledge spreads slowly to trade partners (charter §14): 10% head start
      for (const [k, rel] of Object.entries(s.diplomacy)) if (rel.trade && k.split('|').includes(id)) { const other = k.split('|').find(x => x !== id); const OR = s.research[other]; if (OR && OR.current === tech.id) OR.progress += tech.cost * 0.1; }
      if (!isShortGame(s) || civ.eraId !== startingEra || tech.repeatable) break;
      nextTech = TECH_BY_ID[R.current];
      if (!nextTech || nextTech.repeatable || !techEraAvailable(s,id,nextTech.id) || breakthroughShortfall(s,id,nextTech.id) || !nextTech.requires.every(req=>R.known.includes(req))) break;
      nextCost = techCost(s,id,nextTech);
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
    if(!civ?.isPlayer || !civ.alive || !army.auto || !formationLed(s,army) || isFleet(army) || isAirGroup(army) || tile?.owner!==army.owner || built.has(army.owner) || !knows(s,army.owner,'trench_warfare')) continue;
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
const AI_FIELD_WORK_ORDER=['laser_bunker','aa_nest','orbital_gun','missile_site','trenches','star_redoubt','bridge_fort','earthworks','watchtower'];
export function buildAiFieldWorks(s) {
  const built=new Set();
  for(const army of Object.values(s.armies||{}).sort((a,b)=>a.id.localeCompare(b.id))){
    const civ=s.civilizations?.[army.owner], tid=army.territoryId, tile=s.territories?.[tid];
    if(!civ||civ.isPlayer||!civ.alive||civ.isTribe||civ.isRebel||built.has(army.owner)||isFleet(army)||isAirGroup(army)||tile?.owner!==army.owner)continue;
    if(army.order&&!['defend','hold'].includes(army.order.stance))continue;
    if(!terr(tid)?.adj?.some(n=>s.territories?.[n]?.owner&&atWar(s,army.owner,s.territories[n].owner)))continue;
    const res=s.resources?.[army.owner];
    // Guns that point upwards are only worth their price against an enemy that flies.
    const foes=Object.keys(s.civilizations).filter(id=>id!==army.owner&&s.civilizations[id].alive&&atWar(s,army.owner,id));
    for(const workId of AI_FIELD_WORK_ORDER){
      if(workId==='aa_nest'&&!foes.some(id=>knows(s,id,'aviation'))||workId==='orbital_gun'&&!foes.some(id=>orbitalPower(s,id)>0)||workId==='missile_site')continue;
      const q=quoteFieldWork(s,army.owner,tid,workId);
      if(!q.ok||Object.entries(q.cost).some(([k,n])=>(res?.[k]||0)<3*n))continue;
      if(buildFieldWork(s,army.owner,tid,workId).ok){built.add(army.owner);break;}
    }
  }
  // a launch site reaches far, so it need not stand at the front (nations fighting overseas build one too)
  for(const [id,civ] of Object.entries(s.civilizations)){
    if(civ.isPlayer||!civ.alive||civ.isTribe||civ.isRebel||(s.resources?.[id]?.gold||0)<3500||!knows(s,id,'total_war'))continue;
    const tid=launchSitePlace(s,id);if(tid&&buildFieldWork(s,id,tid,'missile_site').ok)built.add(id);
  }
  return built.size;
}
/** Computer nations use their guns, ships and missiles too (bombardment.js). */
export function aiBombardments(s) { return aiStrikes(s, (civId, tid) => isVisibleToCiv(s, civId, tid), news(s)); }
/** CEO: armies that move into each other must fight. True while an enemy force stands on the same ground (or,
 *  for fleets, in the same waters). Whoever marched first, neither side may walk on past the other: only a
 *  retreat leaves before the battle is fought. */
function facesEnemy(s, a, neighbours) {
  if (!unitCount(a.units)) return false;
  for (const x of neighbours) if (x !== a && x.territoryId === a.territoryId && s.armies[x.id] && unitCount(x.units) && atWar(s, a.owner, x.owner)) return true;
  return false;
}
/** One turn's march of one army, fleet or wing. */
function marchOne(s, a, { engagedIds, occ, place, moveTo }) {
  if (!s.armies[a.id] || !a.order) return;
  if(a.order.delegatedCommand&&!delegatedCommandActive(s,a)&&a.order.stance!=='retreat'){reclaimArmyCommand(s,a);return;}
  if(isAirGroup(a)){if(a.order.stance==='move'&&canRebaseAirGroup(s,a,a.order.targetId))a.territoryId=a.order.targetId;a.order=null;return;}
  // An unresolved battle pins participants; explicit withdrawal remains legal.
  if (engagedIds.has(a.id) && a.order.stance !== 'retreat') return;
  if (engagedIds.has(a.id) && a.order.stance === 'retreat') {
    const target = a.order.targetId;
    const before = a.territoryId;
    const routes = isFleet(a) ? fleetNeighbors(s, a.owner, before, friendlyPort(s, a.owner)) : (terr(before)?.adj || []);
    const safe = routes.includes(target) && (isZone(target) ? isFleet(a) : (!s.territories[target]?.owner || s.territories[target].owner === a.owner || allied(s, a.owner, s.territories[target].owner))) && !Object.values(s.armies).some(enemy => enemy.territoryId === target && isFleet(enemy) === isFleet(a) && !isAirGroup(enemy) && unitCount(enemy.units)>0 && atWar(s,a.owner,enemy.owner));
    if (!safe) { a.order = null; return; }
    // R10: breaking off costs more or less by the phase just fought, and more if the enemy can pursue.
    const terms = withdrawalTerms(s, a);
    const outcome = retreat(s, a, target, terms);
    if (terms.engagement && outcome) recordWithdrawal(terms.engagement, { round: terms.engagement.rounds || 0, turn: s.turn, fromPhase: terms.engagement.phase, side: terms.side, armyId: a.id, army: a.name, to: outcome.to, lossPct: Math.round(outcome.loss * 1000) / 10, pursued: outcome.pursued,lost:outcome.lost });
    if (!isFleet(a)) { occ.get(before)?.delete(a); if (s.armies[a.id]) place(a, a.territoryId); }
    return;
  }
  if (a.order.stance !== 'retreat' && facesEnemy(s, a, isFleet(a) ? Object.values(s.armies).filter(isFleet) : occ.get(a.territoryId) || [])) return;
  if (isFleet(a)) { moveFleet(s, a); return; }
  if (a.order.drop) {
    const to = a.order.targetId, ok = validateDrop(s, a, to), mine = s.civilizations[a.owner].isPlayer, place = s.cities[to]?.name || terr(to)?.name;
    if (ok !== true) { if (mine) news(s)({ kind: 'war', text: `${a.name} could not take off for ${place}: ${ok}.`, civIds: [a.owner], territoryId: a.territoryId, importance: 2 }); a.order = null; return; }
    const loss = dropLoss(s, a, to), host = s.territories[to].owner; payForDrop(s, a);
    if (loss > 0) applyArmyCasualties(a, loss);
    moveTo(a, to, []); delete a.order.drop; a.lastDropFrom = a.lastMarchPath?.[0];
    news(s)({ kind: 'battle', op: 'orbital_drop', text: `${a.name} ${host && atWar(s, a.owner, host) ? 'lands from the sky on' : 'sets down in'} ${place}${loss > 0.02 ? `; ${Math.round(loss * 100)}% were lost on the way down` : ''}.`, civIds: [a.owner, ...(host && host !== a.owner ? [host] : [])], territoryId: to, importance: 3 });
    reconcileAt(s, to, engagedIds); if (a.order?.stance === 'move') a.order = null; return;
  }
  const path = findPath(s, a.owner, a.territoryId, a.order.targetId, a.order.stance === 'retreat' ? 'move' : a.order.stance);
  if (!path) { a.order = null; return; }
  let steps = campaignMovementBudget(s, armySpeed(s, a));
  let i = 0;
  while (steps > 0 && i < path.length - 1) {
    const cur = path[i], next = path[i + 1];
    const bySea = !terr(cur).adj.includes(next);
    if (bySea) {
      // a sea voyage: enemy galleys in a sea zone bar the way unless our own ships contest that zone
      const voyage = voyagePath(cur, next, voyageRange(s, a.owner), canSailDeep(s, a.owner), (z) => !!fleetBlocker(s, a.owner, z), canalLinks(s, a.owner));
      if (!voyage) {
        if (s.civilizations[a.owner].isPlayer) news(s)({ kind: 'navy', text: `${a.name} cannot sail to ${terr(next).name}: enemy galleys hold the waters. Send a fleet to clear the way.`, civIds: [a.owner], territoryId: cur, importance: 2 });
        break;
      }
      const lift = liftForVoyage(s, a.owner, a, voyage);
      if (!lift) {
        if (s.civilizations[a.owner].isPlayer) news(s)({ kind: 'navy', text: `${a.name} cannot cross to ${terr(next).name}: the ships waiting on the route do not have room for the whole army. Send more ships.`, civIds: [a.owner], territoryId: cur, importance: 2 });
        break;
      }
      for (const { fleet, men } of lift) {
        const prior = usedLiftPersonnel(fleet, s.turn), legacyUsed = fleet.transportUsedTurn === s.turn ? Math.max(0, Number(fleet.transportUsed) || 0) : 0;
        fleet.transportUsedTurn = s.turn;
        fleet.transportUsedPersonnel = prior + men;
        fleet.transportUsed = legacyUsed + unitCount(a.units); // legacy telemetry only
      }
      a.lastTransportFleetId = lift[0].fleet.id;
      a.lastTransportTurn = s.turn;
      moveTo(a, next, voyage); i++; steps = 0; // embark, cross, and land; the transport fleet remains on station
    } else {
      moveTo(a, next); i++;
      steps -= stepCost(s, a.owner, cur, next);
    }
    // stop on entering enemy territory or meeting hostile armies
    const owner = s.territories[next].owner;
    // An attack must resolve the hostile province it crosses before proceeding.
    if(owner&&atWar(s,a.owner,owner)&&a.order.stance==='attack'&&next!==a.order.targetId){a.order.routeTargetId??=a.order.targetId;a.order.targetId=next;}
    reconcileAt(s,next,engagedIds);
    if ((owner && atWar(s, a.owner, owner)) || [...(occ.get(next) || [])].some(x => x !== a && s.armies[x.id] && atWar(s, a.owner, x.owner))) break;
  }
  if (a.territoryId === a.order.targetId && !['attack','raid','defend'].includes(a.order.stance)) a.order = null;
}
/** The first day's march, at the moment the order is given. The rest of the way follows turn by turn. */
export function marchNow(s, armyId) {
  const a = s.armies?.[armyId]; if (!a?.order || a.marchedTurn === s.turn || a.order.stance === 'retreat') return false;
  const engagedIds = new Set(Object.values(s.activeEngagements || {}).filter(e => atWar(s, e.attackerId, e.defenderId)).flatMap(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].filter(id=>s.armies[id]?.territoryId===e.territoryId)));
  reconcileAt(s,a.territoryId,engagedIds);
  if (engagedIds.has(a.id)) return false;
  const occ = new Map(), place = (x, tid) => { if (!occ.has(tid)) occ.set(tid, new Set()); occ.get(tid).add(x); };
  for (const x of Object.values(s.armies)) if (!isFleet(x) && !isAirGroup(x)) place(x, x.territoryId);
  delete a.lastMarchPath; const from = a.territoryId;
  const moveTo = (x, tid, via = []) => { (x.lastMarchPath ??= [x.territoryId]).push(...via, tid); occ.get(x.territoryId)?.delete(x); x.territoryId = tid; place(x, tid); };
  marchOne(s, a, { engagedIds, occ, place, moveTo });
  if(s.armies[a.id]&&a.territoryId!==from){a.lowSupply=!isArmyInSupply(s,a);reconcileAt(s,a.territoryId,engagedIds);}
  if (s.armies[a.id] && a.territoryId !== from) { a.marchedTurn = s.turn; if (!a.lastMarchPath) a.lastMarchPath = [from, a.territoryId]; return true; }
  return false;
}
function militaryUpdates(s) {
  pruneEngagementTraining(s);
  FLAK_TOLL = new Map(); if (s.airDefenceFire) s.airDefenceFire = []; if (s.bombardFire) s.bombardFire = [];
  const r = rngOf(s);
  dismissLevies(s);
  staffAiCommands(s);
  staffFrontCommands(s);
  // Refresh supply before front planning and combat.
  withStillWorld(s, () => { for (const army of Object.values(s.armies || {})) refreshArmySupply(s,army); });
  planFronts(s);
  buildDelegatedTrenches(s);
  buildAiFieldWorks(s);
  aiBombardments(s);
  advanceFrontOperations(s);
  recoverCarrierAirWings(s);
  separateArms(s);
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
  // an army whose march began when the order was given has already covered this turn's ground
  for (const a of armies) if (a.marchedTurn !== s.turn || a.order?.stance === 'retreat') {
    reconcileAt(s,a.territoryId,engagedIds);const from=a.territoryId;
    marchOne(s,a,{engagedIds,occ,place,moveTo});
    if(s.armies[a.id]&&a.territoryId!==from)reconcileAt(s,a.territoryId,engagedIds);
  }
  // Movement can break or restore supply; use actual post-march logistics in combat.
  withStillWorld(s, () => { for (const army of Object.values(s.armies || {})) army.lowSupply = !isArmyInSupply(s, army); });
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
    const attackerId = besiegers[0].owner;
    const raiders = besiegers.filter(a => a.order.stance === 'raid');
    if (raiders.length === besiegers.length) { raid(s, t, raiders, r); continue; }
    if (city?.siege?.by === attackerId && city.siege.phaseTurn === s.turn) continue; // phases were already fought on this turn
    siegeTurn(s, t, city, besiegers.filter(a => a.owner === attackerId && a.order.stance === 'attack'), r);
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
  let steps = campaignMovementBudget(s, armySpeed(s, a)), i = 0;
  while (steps > 0 && i < path.length - 1) {
    if(a.owner===s.playerCivilizationId)(a.lastMarchPath??=[a.territoryId]).push(path[i+1]);
    a.territoryId = path[++i]; steps -= 1;
    reconcileAt(s,a.territoryId);
    if (Object.values(s.armies).some(x => x.territoryId === a.territoryId && isFleet(x) && unitCount(x.units)>0 && atWar(s, a.owner, x.owner))) break;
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
      const hostileThere = Object.values(s.armies).some(x => x.territoryId === a.order.targetId && !isFleet(x)&&!isAirGroup(x)&&unitCount(x.units)>0&&atWar(s, a.owner, x.owner));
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
export function armyGroupStrength(s, civId, armies, options = {}) {
  const { opposingArmies = [], defending = false, phase = null, ...strengthOptions } = options;
  let total = 0;
  for (const army of armies || []) {
    if (!army || !unitCount(army.units)) continue;
    const strength = unitsStrength(s, civId, army.units, {
      ...strengthOptions,
      general: gpOf(s, army),
      army,
    });
    const plan = battlePlanOf(s, army);
    // R10: each battle phase weighs troop roles, suited plans and tactics, command skill and supply.
    const phaseMultiplier = phase ? phaseArmyMultiplier(s, army, phase, { plan: plan.id, tactic: tacticOf(s, army, army.units,{defending:!strengthOptions.attacking,terrainId:strengthOptions.battleTerrain||strengthOptions.terrainId}), rough: strengthOptions.naval ? 0 : (ROUGH[terr(strengthOptions.battleTerrain || strengthOptions.terrainId)?.terrain] || 0) }) : 1;
    const fame = strengthOptions.air ? 1 : 1 + deedStrengthPct(s, army, { attacking: !!strengthOptions.attacking, siege: !!strengthOptions.siege, naval: !!strengthOptions.naval, tid: strengthOptions.battleTerrain || strengthOptions.terrainId || army.territoryId, foes: opposingArmies, vs: strengthOptions.vs, tactic: tacticOf(s, army, army.units,{defending:!strengthOptions.attacking,terrainId:strengthOptions.battleTerrain||strengthOptions.terrainId}), friends: armies }) / 100;
    total += strength * fame * phaseMultiplier * (strengthOptions.air||strengthOptions.naval?1:frontCommandMultiplier(s,army)*(defending?1:frontPlanMultiplier(s,army))) * (strengthOptions.air
      ? 1
      : armyTacticMultiplier(s, army, opposingArmies, defending));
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
/**
 * A trench system is taken one line at a time. The side that has the better of a round after the opening bombardment
 * storms a line; in the lull at the end of a cycle a defender who has the upper hand takes one back. Only one line
 * changes hands in a turn, however many phases are fought in it, so a deep system takes an offensive of several turns.
 * A line that was stormed is wrecked: it must be dug again after the battle.
 */
export function fightForTrenches(s, e, level, attackerAhead) {
  if (level > 0) e.trenchLines = Math.max(e.trenchLines || 0, level + (e.trenchesTaken || 0));
  if (!e.trenchLines || e.trenchTurn === s.turn) return null;
  const tile = s.territories[e.territoryId], stage = phaseStage(e.phase);
  if (tile?.owner !== e.defenderId || tile.trenchChangedTurn===s.turn) return null;
  let what = null;
  if (attackerAhead && level > 0 && stage !== 'opening') { tile.fieldWorks.trenches = level - 1; e.trenchesTaken = (e.trenchesTaken || 0) + 1; what = 'taken'; }
  else if (!attackerAhead && stage === 'assessment' && e.trenchesTaken > 0 && level < 3) { (tile.fieldWorks ??= {}).trenches = level + 1; e.trenchesTaken--; what = 'retaken'; }
  if (!what) return null;
  e.trenchTurn = s.turn; tile.trenchChangedTurn=s.turn;
  if (s.civilizations[e.attackerId]?.isPlayer || s.civilizations[e.defenderId]?.isPlayer) news(s)({
    kind: 'battle', civIds: [e.attackerId, e.defenderId], territoryId: e.territoryId, importance: 2,
    text: `${s.civilizations[what === 'taken' ? e.attackerId : e.defenderId]?.displayName} ${what === 'taken' ? 'storms a trench line' : 'takes a trench line back'} at ${placeName(s, e.territoryId)}: ${e.trenchesTaken} of ${e.trenchLines} lost.`,
  });
  return what;
}
function ensureBattleLedger(s,e){
 if(e.casualtyLedger)return;
 e.casualtyLedger={attacker:Math.max(0,e.deployedAttacker-countArmiesMen(engagementArmies(s,e.attackerArmyIds))),defender:Math.max(0,e.deployedDefender-countArmiesMen(engagementArmies(s,e.defenderArmyIds)))};
}
function recordEngagementLoss(e,side,lost){
 e.casualtyLedger[side]+=Math.max(0,lost);e.lostTotal={...e.casualtyLedger};
}
function battleSurvivors(e,side,forces){
 const dep=e[side==='attacker'?'deployedAttacker':'deployedDefender'];
 return e.casualtyLedger?Math.max(0,dep-e.casualtyLedger[side]):countArmiesMen(forces);
}
function recordPhaseCosts(e,costs){
 e.combatCosts??={};for(const [id,result] of Object.entries(costs)){const sum=e.combatCosts[id]??={};for(const [k,v] of Object.entries(result.paid))sum[k]=(sum[k]||0)+v;}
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
      if (terms?.engagement && outcome) recordWithdrawal(engagement, { round: engagement.rounds || 0, turn: s.turn, fromPhase: engagement.phase, side: terms.side, armyId: army.id, army: army.name, to: outcome.to, lossPct: Math.round(outcome.loss * 1000) / 10, pursued: outcome.pursued,lost:outcome.lost, general: true });
    }
  }
  const attRem = battleSurvivors(engagement,'attacker',att), defRem = battleSurvivors(engagement,'defender',def);
  const attLost = Math.max(0, engagement.deployedAttacker - attRem);
  const defLost = Math.max(0, engagement.deployedDefender - defRem);
  const attUnits = merge(att), defUnits = merge(def);
  const seenTactics = side => [...new Set((engagement.log || []).flatMap(e => e[side] || []))];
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
    attArmies: att, defArmies: def, attackerId:engagement.attackerId,defenderId:engagement.defenderId,attackerWins,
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
    attackerId: aCiv, defenderId: dCiv, attackerWins, attStats, defStats, ratio, odds: engagement.openingOdds ?? null,
    attGeneral, defGeneral, tacticText: engagement.tacticText || "",
    encircled: attackerWins ? defEnc : attEnc,
    durationTurns: Math.max(1, engagement.rounds || 1),
    durationYears: Math.max(0, Number(engagement.elapsedYears || 0)),
  });
  battleDeeds(s, { attackers: att, defenders: def, attackerWins, naval: engagement.naval, tid: engagement.territoryId, report, attUnits: engagement.openUnits?.a || attUnits, defUnits: engagement.openUnits?.d || defUnits, attackerTactics: seenTactics('attackerTactics'), defenderTactics: seenTactics('defenderTactics'), circumstance: engagement.circumstance || null, rounds: engagement.rounds || 1, decidedBy: engagement.decidedBy }, news(s));
  if (report) { report.fallen = [...fallenCommanders(s, att, { won: attackerWins, share: attLost / Math.max(1, engagement.deployedAttacker), tid: engagement.territoryId }), ...fallenCommanders(s, def, { won: !attackerWins, share: defLost / Math.max(1, engagement.deployedDefender), tid: engagement.territoryId })]; report.openUnits = engagement.openUnits || { a: attUnits, d: defUnits }; }
  const winner = attackerWins ? s.civilizations[aCiv] : s.civilizations[dCiv];
  const loser = attackerWins ? s.civilizations[dCiv] : s.civilizations[aCiv];
  const big = winner?.isPlayer || loser?.isPlayer;
  const rankTag = report ? " — " + report.winRankLabel + (report.isLegendary ? " ★" : "") : "";
  // R10: era-specific battle length and the per-phase log travel with the report.
  const battleDays = Number(engagement.battleDays) ||
    Math.max(1, engagement.rounds || 1) * battleTempo(s.civilizations[aCiv]?.eraId, s.civilizations[dCiv]?.eraId).roundDays;
  const decidedBy = engagement.decidedBy || "collapse";
  if (report) Object.assign(report, { circumstance: engagement.circumstance || null, battleDays, durationLabel: battleDurationLabel(battleDays), decidedBy, combatProfile: engagement.combatProfile || null, soundUnitIds: engagement.soundUnitIds || [], combatCosts:engagement.combatCosts||{}, phases: (engagement.log || []).map(entry => ({ ...entry })) });
  const how = decidedBy === "withdrawal" ? ", forcing a withdrawal," : decidedBy === "morale" ? ", breaking enemy morale," : decidedBy === "resolution" ? ", holding the field," : "";
  news(s)({
    kind: engagement.naval ? "navy" : "battle",
    text: (engagement.naval ? "Sea battle off " : engagement.circumstance === "night" ? "Night battle of " : engagement.circumstance === "bridge" ? "Battle at the river crossing of " : "Battle of ") + name + ": " +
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
/** A battle advances one campaign round at a time; the operation persists until collapse or withdrawal. */
function fieldBattle(s, tid, attInput, defInput, r, naval = false, now = false) {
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
      status: "active", attackerEncircled: false, defenderEncircled: false, casualtyLedger:{attacker:0,defender:0},
    };
    engagement.circumstance = battleCircumstance(s, tid, naval, att);
    s.activeEngagements[key] = engagement;
  }
  reconcileEngagement(s,engagement,[...att,...def]);
  const activeAtt = engagementArmies(s, engagement.attackerArmyIds).filter(a => a.territoryId === tid && unitCount(a.units) > 0);
  const activeDef = engagementArmies(s, engagement.defenderArmyIds).filter(a => a.territoryId === tid && unitCount(a.units) > 0);
  if (!activeAtt.length || !activeDef.length) return;
  att = activeAtt; def = activeDef;
  // Both paths see the current supply situation; the existing turn stamp prevents double drain.
  for(const a of [...att,...def])refreshArmySupply(s,a);
  // A battle fights one round when a turn passes, unless its commander already fought it on this turn. Rounds
  // ordered on the spot (fightBattleRound) have no limit; what belongs to the turn itself happens only once.
  const again = engagement.lastAdvancedTurn === s.turn;
  if (again && !now) return;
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
  // Older engagements seed their ledger from the already committed losses once.
  ensureBattleLedger(s,engagement);
  const costs={[aCiv]:payPhaseCost(s,aCiv,phaseCost(att,{intensity})),[dCiv]:payPhaseCost(s,dCiv,phaseCost(def,{intensity}))};
  recordPhaseCosts(engagement,costs);
  const showRound=aCiv===s.playerCivilizationId||dCiv===s.playerCivilizationId;
  const beforeFormation=showRound?{blue:battleFormationSnapshot(att),red:battleFormationSnapshot(def)}:null;
  const au = merge(att), du = merge(def);
  if (engagement.oddsMen !== engagement.deployedAttacker + engagement.deployedDefender) engagement.openUnits = { a: { ...au }, d: { ...du } }; // the armies as they met
  const aEnc = !naval && att.some(a => isEncircled(s, a, terr));
  const dEnc = !naval && def.some(d => isEncircled(s, d, terr));
  const sky = airCombatMults(s, tid, aCiv, dCiv, au, du, naval);
  const orbit = orbitalSkyMults(s, aCiv, dCiv);
  const aProfile = domainForceProfile(s,aCiv,au), dProfile = domainForceProfile(s,dCiv,du);
  const aDomain = domainPhaseModifier(s,aCiv,aProfile,dProfile,phase,domain,{lowSupply:att.every(a=>a.lowSupply)});
  const dDomain = domainPhaseModifier(s,dCiv,dProfile,aProfile,phase,domain,{lowSupply:def.every(a=>a.lowSupply)});
  const aS = armyGroupStrength(s, aCiv, att, { attacking: true, naval, vs: du, vsCivId: dCiv, battleTerrain: tid, opposingArmies: def, phase }) * r.range(0.85, 1.15) * diffMult(s, aCiv) * sky.attacker * orbit.attacker * (naval ? navalCompositionModifier(au, du, UNIT_BY_ID) : 1) * aDomain * costs[aCiv].power * combatReadinessMultiplier(s, att) * circumstanceMult(engagement.circumstance, au, true);
  const dS = armyGroupStrength(s, dCiv, def, { attacking: false, terrainId: tid, naval, vs: au, vsCivId: aCiv, opposingArmies: att, defending: true, phase, breach: naval ? 0 : breachOf(s, att) }) * r.range(0.85, 1.15) * diffMult(s, dCiv) * (!naval && def.some(d => d.order?.stance === "defend") ? 1.15 : 1) * sky.defender * orbit.defender * (naval ? navalCompositionModifier(du, au, UNIT_BY_ID) : 1) * dDomain * costs[dCiv].power * combatReadinessMultiplier(s, def) * circumstanceMult(engagement.circumstance, du, false);
  const attackerAhead = aS >= dS;
  const ratio = attackerAhead ? dS / Math.max(1, aS) : aS / Math.max(1, dS);
  // The odds before the first blow, taken again when fresh forces join: they decide what a victory is worth.
  if (engagement.oddsMen !== engagement.deployedAttacker + engagement.deployedDefender) { engagement.oddsMen = engagement.deployedAttacker + engagement.deployedDefender; engagement.openingOdds = Number((aS / Math.max(1, dS)).toFixed(3)); }
  // Per-turn losses are intentionally smaller than the old one-turn battle resolver; each phase scales them.
  const winLoss = (0.025 + 0.05 * ratio) * intensity, loseLoss = (0.08 + 0.09 * (1 - ratio)) * intensity;
  const aSup = supportOf(au), dSup = supportOf(du);
  const trenchLv = naval?0:builtTrenchLevel(s,tid,dCiv);
  const trenchProtection=trenchLv*trenchProtectionFactor(au);
  const aMed = (1 + aSup.casualtyPct / 100) * (1+.10*trenchProtection);
  const dMed = (1 + dSup.casualtyPct / 100) / (1 + .08*trenchProtection);
  const aTraining=engagementTrainingAward(s,engagement,aCiv,attackerAhead,0.7+ratio),dTraining=engagementTrainingAward(s,engagement,dCiv,!attackerAhead,0.7+ratio);
  const trainedCommanders=new Set();
  for (const army of att) {
    const mult = 1 * (battlePlanOf(s, army).casMult ?? 1) * (GOLD_SKILLS[s.greatPeople?.[army.generalId]?.goldSkill]?.casMult ?? 1) * deedLossMult(s, army) * (1 - .015 * armyAvgRank(army)); // veterans know how to stay alive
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
    const mult = (trenchLv>0 && s.civilizations[army.owner]?.industrialDoctrine === 'trench_attrition' && knows(s,army.owner,'telegraph') && knows(s,army.owner,'trench_warfare') ? INDUSTRIAL_DOCTRINES.trench_attrition.casualtyMult : 1) * (battlePlanOf(s, army).casMult ?? 1) * (GOLD_SKILLS[s.greatPeople?.[army.generalId]?.goldSkill]?.casMult ?? 1) * deedLossMult(s, army) * (1 - .015 * armyAvgRank(army)); // veterans know how to stay alive
    const before = countArmiesMen([army]);
    applyArmyCasualties(army, clamp((attackerAhead ? loseLoss : winLoss) * dMed * mult, 0.02, 0.95));
    const loss = before > 0 ? Math.max(0, (before - countArmiesMen([army])) / before) : 0;
    applyCombatOutcome(s, army, { casualtyShare: loss, won: !attackerAhead, encircled: dEnc });
    if (unitCount(army.units) > 0) {
      grantArmyExperience(army, !attackerAhead, 0.7 + ratio,dTraining);
      if(army.generalId&&!trainedCommanders.has(army.generalId)){grantCommanderExperience(s,army,!attackerAhead,dTraining);trainedCommanders.add(army.generalId);}
    }
  }
  if (!again) { battleAirDefence(s, tid, aCiv, dCiv); battleAirDefence(s, tid, dCiv, aCiv); }
  engagement.rounds++;
  if (!again) engagement.elapsedYears = Number(engagement.elapsedYears || 0) + yearsPerTurn(s.calendar?.eraId || s.civilizations[aCiv]?.eraId || 'ancient');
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
  const tacticIds = armies => [...new Set(armies.map(army => tacticOf(s, army, army.units)).filter(Boolean))];
  const tacticLabel = armies => tacticIds(armies).map(id => TACTICS[id]?.name).filter(Boolean).join(" / ");
  const attackerTactics = tacticLabel(att), defenderTactics = tacticLabel(def);
  engagement.tacticText = attackerTactics && defenderTactics ? attackerTactics + " vs " + defenderTactics : "";
  engagement.attackerResolve = averageCombatResolve(s, att);
  engagement.defenderResolve = averageCombatResolve(s, def);
  engagement.attackerRemaining = countArmiesMen(att);
  engagement.defenderRemaining = countArmiesMen(def);
  engagement.attackerPressure = Math.round((aS / Math.max(1, dS)) * 100); delete engagement.reinforcementPressure;
  engagement.lastRound = { phase, attackerStrength: Math.round(aS), defenderStrength: Math.round(dS), attackerAir: sky.attacker, defenderAir: sky.defender, attackerAirPower:sky.attackerPower, defenderAirPower:sky.defenderPower, attackerUnmanned:sky.attackerUnmanned, defenderUnmanned:sky.defenderUnmanned, attackerAirMission:sky.attackerMission, defenderAirMission:sky.defenderMission, attackerOrbit:orbit.attacker, defenderOrbit:orbit.defender, attackerOrbitalPower:orbit.attackerPower, defenderOrbitalPower:orbit.defenderPower, attackerDomain: aDomain, defenderDomain: dDomain, attackerSupply: att.filter(a => !a.lowSupply).length, defenderSupply: def.filter(a => !a.lowSupply).length };
  engagement.visualCues = {naval, trenches:trenchLv, artillery:aProfile.artillery>0||dProfile.artillery>0, armor:aProfile.armor>0||dProfile.armor>0, unmanned:aProfile.unmanned>0||dProfile.unmanned>0, electronic:aProfile.network>0||dProfile.network>0, ranged:Object.keys({...au,...du}).some(id=>UNIT_BY_ID[id]?.ranged), energy:[...Object.entries(au).map(([id,n])=>[aCiv,id,n]),...Object.entries(du).map(([id,n])=>[dCiv,id,n])].some(([c,id,n])=>n>0 && /laser|plasma|railgun|ion_|antimatter/.test(id) && UNIT_BY_ID[id] && (!UNIT_BY_ID[id].requires||knows(s,c,UNIT_BY_ID[id].requires)))};
  engagement.updatedTurn = s.turn;
  recordEngagementLoss(engagement,'attacker',attBefore-engagement.attackerRemaining);
  recordEngagementLoss(engagement,'defender',defBefore-engagement.defenderRemaining);
  const ground = naval ? null : fightForTrenches(s, engagement, trenchLv, attackerAhead);
  const plans = armies => [...new Set(armies.map(army => battlePlanOf(s, army).id))];
  const roundEntry = {
    round: engagement.rounds, turn: s.turn, phase, stage: engagement.stage, cycle: engagement.cycle,
    pressure: engagement.attackerPressure,costs,
    attackerLost: Math.max(0, attBefore - engagement.attackerRemaining), defenderLost: Math.max(0, defBefore - engagement.defenderRemaining),
    attackerRemaining: engagement.attackerRemaining, defenderRemaining: engagement.defenderRemaining,
    attackerResolve: engagement.attackerResolve, defenderResolve: engagement.defenderResolve,
    attackerOrbit:orbit.attacker, defenderOrbit:orbit.defender, attackerOrbitalPower:orbit.attackerPower, defenderOrbitalPower:orbit.defenderPower,
    attackerAir:sky.attacker, defenderAir:sky.defender, attackerAirPower:sky.attackerPower, defenderAirPower:sky.defenderPower,
    attackerPlans: plans(att), defenderPlans: plans(def), attackerTactics: tacticIds(att), defenderTactics: tacticIds(def),
    attackerDelegated: commanded.some(a => att.includes(a)), defenderDelegated: commanded.some(a => def.includes(a)),
    ...(ground ? { trench: ground } : {}),
  };
  if(beforeFormation)engagement.lastFormationRound={round:engagement.rounds,before:beforeFormation,after:{blue:battleFormationSnapshot(att),red:battleFormationSnapshot(def)}};
  logBattleRound(engagement, roundEntry);
  if(s.battleLabTrace){s.battleLabTrace.round={...structuredClone(roundEntry),attackerStrength:Math.round(aS),defenderStrength:Math.round(dS)};}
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
    const attLeaves = generalsWithdraw(s, att, engagement.attackerResolve, engagement.attackerPressure), defLeaves = generalsWithdraw(s, def, engagement.defenderResolve, defenderPressure);
    finalizeEngagement(s, engagement, attLeaves && defLeaves ? attackerAhead : defLeaves, { retreatLosers: true, rng: r }); // both had enough: the side that had the better of the round stays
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
        if (outcome) recordWithdrawal(engagement, { round: engagement.rounds, turn: s.turn, fromPhase: phase, side: "attacker", armyId: army.id, army: army.name, to: outcome.to, lossPct: Math.round(outcome.loss * 1000) / 10, pursued: outcome.pursued,lost:outcome.lost, general: true });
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
function recordEngagementStalemate(s, engagement, status = 'mutual_withdrawal') {
  const att = engagementArmies(s, engagement.attackerArmyIds);
  const def = engagementArmies(s, engagement.defenderArmyIds);
  const attRemaining = battleSurvivors(engagement,'attacker',att), defRemaining = battleSurvivors(engagement,'defender',def);
  const attLost = Math.max(0, engagement.deployedAttacker - attRemaining);
  const defLost = Math.max(0, engagement.deployedDefender - defRemaining);
  // Nobody was routed: each side brings its wounded away, and few men are taken.
  const toll = (armies, deployed, remaining) => breakdownCasualties({ deployed, remaining, isWinner: true, medSavePct: supportOf(merge(armies)).casualtyPct });
  const attStats = toll(att, engagement.deployedAttacker, attRemaining), defStats = toll(def, engagement.deployedDefender, defRemaining);
  addBattleWarExhaustion(s, engagement.attackerId, attLost);
  casualtiesToPopulation(s, engagement.attackerId, attStats.killed);
  addBattleWarExhaustion(s, engagement.defenderId, defLost);
  casualtiesToPopulation(s, engagement.defenderId, defStats.killed);
  for(const [id,stats,enemy] of [[engagement.attackerId,attStats,defStats],[engagement.defenderId,defStats,attStats]]){const civ=s.civilizations[id];if(civ){civ.stats??={};civ.stats.kiaSuffered=(civ.stats.kiaSuffered||0)+stats.killed;civ.stats.kiaInflicted=(civ.stats.kiaInflicted||0)+enemy.killed;}if(s.resources[id])s.resources[id].manpower=(s.resources[id].manpower||0)+stats.recovered/1000;}
  s.engagementHistory ??= [];
  s.engagementHistory.push({
    key: engagement.key, territoryId: engagement.territoryId,
    attackerId: engagement.attackerId, defenderId: engagement.defenderId,
    status, rounds: engagement.rounds || 0,
    durationYears: Math.max(0, Number(engagement.elapsedYears || 0)),
    attackerRemaining: attRemaining, defenderRemaining: defRemaining,
    attackerCasualties: attStats, defenderCasualties: defStats,combatCosts:engagement.combatCosts||{},
    turn: s.turn,
  });
  if (s.engagementHistory.length > 100) s.engagementHistory.splice(0, s.engagementHistory.length - 100);
  news(s)({
    kind: engagement.naval ? 'navy' : 'battle',
    text: (status === 'ceasefire' ? 'A ceasefire ends fighting at ' : engagement.naval ? 'Both fleets disengage near ' : 'Both armies disengage at ') +
      placeName(s, engagement.territoryId) + ' after ' + (engagement.rounds || 0) +
      (engagement.rounds === 1 ? ' round' : ' rounds') + ' of fighting. No decisive victory was achieved.',
    civIds: [engagement.attackerId, engagement.defenderId],
    territoryId: engagement.territoryId, importance: 1,
  });
}
/** Close engagements when a side voluntarily withdraws, is destroyed, or peace ends the fighting. */
function pruneActiveEngagements(s, only = null) {
  for (const engagement of Object.values(s.activeEngagements || {})) {
    if (only && engagement.key !== only) continue;
    if (!atWar(s, engagement.attackerId, engagement.defenderId)) {
      recordEngagementStalemate(s, engagement, 'ceasefire');
      delete s.activeEngagements[engagement.key];
      continue;
    }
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
/* ---------- battles on their own clock (CEO, 29 December 2026) ---------- */
/** The battle `civId` may lead, or why not. */
function battleToLead(s, civId, key) {
  const e = s.activeEngagements?.[key];
  if (!e || e.status !== 'active') return { reason: 'That battle is over.' };
  if (e.attackerId !== civId && e.defenderId !== civId) return { reason: 'That battle is not yours to lead.' };
  if(!atWar(s,e.attackerId,e.defenderId))return {reason:'The nations are no longer at war.'};
  return { e };
}
/** Carry out the retreat orders given in one battle, and close it if one side has left. */
function withdrawFrom(s, e) {
  const ids = [...e.attackerArmyIds, ...e.defenderArmyIds], occ = new Map(), place = (a, tid) => { if (!occ.has(tid)) occ.set(tid, new Set()); occ.get(tid).add(a); };
  for (const a of Object.values(s.armies)) if (!isFleet(a) && !isAirGroup(a)) place(a, a.territoryId);
  const engagedIds = new Set(ids.filter(id => s.armies[id]?.territoryId === e.territoryId));
  for (const id of ids) { const a = s.armies[id]; if (a?.order?.stance === 'retreat' && engagedIds.has(id)) marchOne(s, a, { engagedIds, occ, place, moveTo: () => {} }); }
  pruneActiveEngagements(s, e.key);
}
/** Battle phases do not use up campaign turns: fight the next round of one battle now, on land or at sea. The
 *  rules are those of the turn. Only this battle moves on; the rest of the world waits. */
export function fightBattleRound(s, civId, key) {
  const { e, reason } = battleToLead(s, civId, key); if (!e) return { ok: false, reason };
  reconcileEngagement(s,e);
  const r = rngOf(s), tid = e.territoryId;
  if (e.lastAdvancedTurn !== s.turn) FLAK_TOLL = new Map();
  AIRMAP = airBases(s);
  withdrawFrom(s, e);
  const side = id => Object.values(s.armies).filter(a => a.owner === id && a.territoryId === tid && isFleet(a) === !!e.naval && !isAirGroup(a) && unitCount(a.units) > 0);
  if (s.activeEngagements[key]) {
    const att = side(e.attackerId), def = side(e.defenderId);
    if (att.length && def.length) fieldBattle(s, tid, att, def, r, !!e.naval, true);
    for (const id of [...e.attackerArmyIds, ...e.defenderArmyIds]) { const a = s.armies[id]; if (a && !unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[id]; } }
    pruneActiveEngagements(s, key);
  }
  AIRMAP = airBases(s);
  saveRng(s, r);
  return { ok: true, over: !s.activeEngagements[key], rounds: e.rounds };
}
/** The armies that carry on the siege of a city, or why it cannot go on now. */
function siegeToLead(s, civId, tid) {
  const t = s.territories?.[tid], city = s.cities?.[tid], by = city?.siege?.by;
  if (!by || !t?.owner) return { reason: 'That siege is over.' };
  if (by !== civId && t.owner !== civId) return { reason: 'That siege is not yours to lead.' };
  const here = Object.values(s.armies).filter(a => a.territoryId === tid && !isFleet(a) && !isAirGroup(a) && unitCount(a.units) > 0);
  if (here.some(a => a.owner === t.owner || allied(s, a.owner, t.owner)) || here.some(a => atWar(s, a.owner, by))) return { reason: 'A relief army holds the field. Beat it first.' };
  const besiegers = here.filter(a => a.owner === by && atWar(s, a.owner, t.owner) && a.order?.stance === 'attack' && a.order.targetId === tid);
  return besiegers.length ? { t, city, by, besiegers } : { reason: 'The besieging army has no orders to take this city.' };
}
/** Fight the next phase of one siege now: the other side answers first, then walls, food and camp wear on by the rules
 *  of the turn. The date, incomes and every other army stand still. */
export function advanceSiege(s, civId, tid) {
  const { t, city, by, besiegers, reason } = siegeToLead(s, civId, tid); if (!city) return { ok: false, reason };
  const rival = by === civId ? t.owner : by, r = rngOf(s);
  AIRMAP = airBases(s); city.siege.phaseTurn = s.turn;
  if (!s.civilizations[rival]?.isPlayer) {
    for (const x of aiSiegeOrders(s, rival, id => siegeOutlook(s, id), tid)) { const o = { ...x, civId: rival, orderId: `phase-${s.turn}-${tid}-${city.siege.turns}`, expectedTurn: s.turn }; if (validateOrder(o, s, []) === true) applyOrder(s, o, orderContext(s, news(s))); }
    if (rival === by && !besiegers.some(a => a.order.assault) && (stormOutlook(s, tid)?.chance ?? 0) >= 0.9) besiegers[0].order.assault = true;
  }
  siegeTurn(s, t, city, besiegers, r);
  for (const a of Object.values(s.armies)) if (!unitCount(a.units)) { releaseGeneral(s, a); delete s.armies[a.id]; }
  if (city.siege && !Object.values(s.armies).some(a => a.owner === by && a.territoryId === tid && !isFleet(a) && !isAirGroup(a))) city.siege = null;
  pruneActiveEngagements(s); clearStaleOrders(s);
  AIRMAP = airBases(s); saveRng(s, r);
  return { ok: true, over: !city.siege, taken: t.owner === by };
}
/** A retreat from a battle happens when it is ordered. */
export function withdrawNow(s, civId, armyId) {
  const e = Object.values(s.activeEngagements || {}).find(x => [...x.attackerArmyIds, ...x.defenderArmyIds].includes(armyId) && s.armies[armyId]?.territoryId === x.territoryId);
  if (!e || s.armies[armyId].owner !== civId) return false;
  const from = e.territoryId; withdrawFrom(s, e);
  return s.armies[armyId]?.territoryId !== from;
}
/* ---------- Medieval: commanded battles ---------- */
const shareOf = (units, pred) => { let n = 0, k = 0; for (const [u, c] of Object.entries(units)) { n += c; if (pred(UNIT_BY_ID[u] || {})) k += c; } return n ? k / n : 0; };
/** An army's tactic: the commander's choice (Chivalry), else the AI's reading of its own troops. */
export function tacticOf(s, army, units, context={}) {
  const commanded = army.battleCommand?.tactic; // R10: a delegated general's choice for this round
  if (commanded && tacticEligibility(s, army, commanded,context) === true) return commanded;
  const manualBattle=s.civilizations[army.owner]?.isPlayer&&['command','observe'].includes(army.battleControl);
  const mine = army.tactic && (!army.auto||manualBattle) ? currentTactic(s, army, army.tactic) : null; // a retired formation goes over to the one that replaced it
  if (mine && tacticEligibility(s, army, mine,context) === true) return mine;
  if (isFleet(army)) return tacticsFor(s,army).filter(([id])=>tacticEligibility(s,army,id,context)===true).sort(([a],[b])=>Math.max(tacticMult(b,null,units,false),tacticMult(b,null,units,true))-Math.max(tacticMult(a,null,units,false),tacticMult(a,null,units,true))||a.localeCompare(b))[0]?.[0]||null;
  if(!s.civilizations[army.owner]?.isPlayer||army.auto){
    const useful=[['shield_screen',!!context.defending&&shareOf(units,d=>d.id==='shield_projector')>=.15],['chariot_charge',!context.defending&&shareOf(units,d=>d.id==='chariots')>=.4],['combined_line',true]];
    for(const [id,ready] of useful)if(ready&&tacticEligibility(s,army,id,context)===true)return id;
  }
  const m = shareOf(units, d => d.mounted), rg = shareOf(units, d => d.ranged);
  const preferred=s.civilizations[army.owner]?.isPlayer&&!army.auto?'hold':m>=0.4?'charge':rg>=0.4?'skirmish':(hashString(army.id)%2?'flank':'hold'), now=currentTactic(s,army,preferred);
  return tacticEligibility(s,army,now,context)===true?now:tacticsFor(s,army).find(([id])=>tacticEligibility(s,army,id,context)===true)?.[0]||null;
}
export function tacticMult(mine, theirs, units, defending) {
  const tactic = TACTICS[mine];
  if (!tactic) return 1;
  // At sea neither side holds ground, so a naval tactic is worth the same to both fleets.
  if (tactic.naval) return (sideTacticMult(tactic, mine, theirs, units, true) + sideTacticMult(tactic, mine, theirs, units, false)) / 2;
  return sideTacticMult(tactic, mine, theirs, units, defending);
}
function sideTacticMult(tactic, mine, theirs, units, defending) {
  let pct = (defending ? tactic.defPct : tactic.atkPct) || 0;
  pct += (tactic.rangedPct || 0) * shareOf(units, d => d.ranged);
  pct += (tactic.armorPct || 0) * shareOf(units, d => d.role === 'armor');
  if (tactic.enginePct && !defending) pct += tactic.enginePct * engineShare(units, tactic);
  // Naval tactics of the steam, missile and carrier ages scale with the fleet's make-up.
  if (tactic.subPct) pct += tactic.subPct * shareOf(units, d => navalRole(d) === 'submarine');
  if (tactic.screenPct) pct += tactic.screenPct * shareOf(units, d => navalRole(d) === 'screen');
  if (tactic.carrierPct) pct += tactic.carrierPct * shareOf(units, d => navalRole(d) === 'carrier');
  if (tactic.standoffPct) pct += tactic.standoffPct * shareOf(units, d => d.naval&&/missile|railgun|laser|antimatter|plasma/.test(d.id));
  if (theirs && tacticBeats(mine, theirs)) pct += TACTIC_RULES.win;
  if (theirs && tacticBeats(theirs, mine)) pct += TACTIC_RULES.lose;
  if(tactic.composition==='chariots'&&!defending)pct+=tactic.compositionPct*shareOf(units,d=>d.id==='chariots');
  if(tactic.composition==='combined')pct+=tactic.compositionPct*Math.min(1,3*Math.min(...[(u)=>['inf','spear'].includes(u.role),u=>u.ranged||u.role==='ranged',u=>u.role==='support'].map(role=>shareOf(units,role))));
  if(tactic.composition==='shield'&&defending)pct+=tactic.compositionPct*Math.min(1,4*shareOf(units,d=>d.id==='shield_projector'));
  if (mine === 'charge') pct += TACTIC_RULES.mountedCharge * shareOf(units, d => d.mounted);
  if (mine === 'skirmish') pct += TACTIC_RULES.rangedSkirmish * shareOf(units, d => d.ranged);
  if (mine === 'hold' && defending) pct += TACTIC_RULES.holdDefending;
  return Math.max(.75,Math.min(1.40,1+pct/100));
}

/** Share (0..1) of the enemy's defence bonus that these attackers break with their siege weapons, by the size of each army. */
export function breachOf(s, armies) {
  let men = 0, sum = 0;
  for (const a of armies || []) { const n = unitCount(a?.units); if (!n) continue; men += n; const t = TACTICS[tacticOf(s, a, a.units)]; if (t?.breach) sum += n * breachShare(t, a.units); }
  return men ? sum / men : 0;
}
/** Resolve one army's tactic against the weighted mix of opposing army tactics. */
export function armyTacticMultiplier(s, army, opposingArmies, defending = false) {
  const enemy = (opposingArmies || []).filter(a => unitCount(a?.units) > 0);
  const enemyTotal = enemy.reduce((n, a) => n + unitCount(a.units), 0);
  if (!army) return 1;
  const mine = tacticOf(s, army, army.units,{defending});
  const drill = beats => mine && !isFleet(army) ? drillMult(s, army.owner, beats) : 1; // sim/drill.js
  if (!enemyTotal) return tacticMult(mine, null, army.units, defending) * drill(false);
  let weighted = 0;
  for (const opponent of enemy) {
    const enemyWeight = unitCount(opponent.units) / enemyTotal;
    const theirs = tacticOf(s, opponent, opponent.units,{defending:!defending});
    weighted += enemyWeight * tacticMult(mine, theirs, army.units, defending) * drill(!!theirs && tacticBeats(mine, theirs));
  }
  return weighted;
}
function diffMult(s, civId) { const D = difficultyOf(s); return s.civilizations[civId]?.isPlayer ? D.playerCombat : D.aiCombat; }
/** Where an army can fall back to: the preferred neighbour if reachable, else an own, neutral or allied
 *  neighbour (a port or a clear sea zone for fleets). Undefined when there is no way back. */
function retreatTarget(s, a, preferredTarget = null) {
  const opts = isFleet(a) ? fleetNeighbors(s, a.owner, a.territoryId, friendlyPort(s, a.owner)) : terr(a.territoryId).adj;
  const naval=isFleet(a),safe=opts.filter(n=>{const owner=s.territories[n]?.owner;return (naval&&isZone(n)||!owner||owner===a.owner||allied(s,a.owner,owner))&&!Object.values(s.armies).some(x=>x.id!==a.id&&x.territoryId===n&&isFleet(x)===naval&&!isAirGroup(x)&&unitCount(x.units)>0&&atWar(s,a.owner,x.owner));});
  return safe.includes(preferredTarget)?preferredTarget:naval?(safe.find(n=>!isZone(n))??safe[0]):(safe.find(n=>s.territories[n]?.owner===a.owner)??safe[0]);
}
/** Fall back to a safe neighbouring territory, losing men to the withdrawal (at most 20%). A voluntary
 *  withdrawal from a battle passes its terms (R10 withdrawalTerms): a scale for the phase just fought,
 *  and whether the enemy on the field can pursue. Returns { to, loss, pursued }, or null if the army
 *  had nowhere to go and was lost. */
/** Read-only preview uses the same safe route and casualty rule as actual withdrawal. */
export function withdrawalPreview(s,a,preferredTarget=null,{lossScale=1,pursued:pursuedOnField=false}={}){
 const back=retreatTarget(s,a,preferredTarget);
 if(!back)return {ok:false,reason:'No safe adjacent withdrawal route.'};
 const withdrawal=withdrawalCapabilityForArmy(s,a,{encircled:!isFleet(a)&&isEncircled(s,a,terr),mobility:clamp(armySpeed(s,a)*20,0,100)});
 const pursued=pursuedOnField||Object.values(s.armies||{}).some(enemy=>enemy.id!==a.id&&enemy.territoryId===back&&atWar(s,a.owner,enemy.owner)&&(isFleet(a)?isFleet(enemy):hasMounted(enemy.units||{})));
 const loss=clamp(((62-withdrawal)/360+(pursued ? .06 : 0))*(Number(lossScale)||1),0,.20);
 return {ok:true,target:back,withdrawal,pursued,loss,men:Math.round(countArmiesMen([a])*loss)};
}
function retreat(s, a, preferredTarget = null, { lossScale = 1, pursued: pursuedOnField = false } = {}) {
  if (!s.armies[a.id] || !unitCount(a.units)) return null;
  const before=countArmiesMen([a]),e=Object.values(s.activeEngagements||{}).find(e=>e.territoryId===a.territoryId&&[...e.attackerArmyIds,...e.defenderArmyIds].includes(a.id));
  if(e)ensureBattleLedger(s,e);
  const back = retreatTarget(s, a, preferredTarget);
  if (back) {
    const {withdrawal,pursued,loss:retreatLoss}=withdrawalPreview(s,a,back,{lossScale,pursued:pursuedOnField});
    detachFrontOrder(s,a);
    a.territoryId = back;
    a.order = null;
    a.lastWithdrawalTurn = s.turn; a.marchedTurn=s.turn;
    a.withdrawalCapability = withdrawal;
    if (retreatLoss > 0) applyArmyCasualties(a, retreatLoss);
    const lost=Math.max(0,before-countArmiesMen([a]));if(e)recordEngagementLoss(e,e.attackerId===a.owner?'attacker':'defender',lost);
    return { to: back, loss: retreatLoss, pursued,lost };
  }
  if(e)recordEngagementLoss(e,e.attackerId===a.owner?'attacker':'defender',before);
  a.units = {}; releaseGeneral(s, a); delete s.armies[a.id];
  return null;
}
/** What one turn of siege does to a city: walls battered and stores eaten. The siege screen shows the same figures.
 *  Later eras count turns in months, so a turn never does less than a season's work on walls and stores. */
function siegeRates(s, t, city, besiegers, planId = city.siege?.plan) {
  const plan = SIEGE.plans[planId] && knows(s, besiegers[0].owner, SIEGE.planTech) ? SIEGE.plans[planId] : null;
  const pace = clamp(years(s, t.owner) / paceMult(s) / 2, SIEGE.minTurnWork, 2), general = gpOf(s, besiegers[0]);
  const works = siegeWorkEffects(city.siege?.by === besiegers[0].owner ? city.siege : null); // bought siege works
  // a heavy gun does more than a light one: every piece counts by its siege value, measured against the walls in front of it
  const rating = SIEGE.engineRating[clamp(Math.round(city.walls || 0), 0, SIEGE.engineRating.length - 1)];
  const engines = Math.round(Object.entries(merge(besiegers)).reduce((n, [u, k]) => n + (UNIT_BY_ID[u]?.siege ? k * clamp(UNIT_BY_ID[u].siege / rating, ...SIEGE.engineWeight) : 0), 0) * 10) / 10;
  const tanks = Object.entries(merge(besiegers)).reduce((n, [u, k]) => n + (UNIT_BY_ID[u]?.role === 'armor' && !UNIT_BY_ID[u].siege ? k : 0), 0) * WALL_AGE.tankAsEngine; // a tank's gun is a siege gun
  const gTrait = general ? (GREAT_PERSON_TRAITS.find(x => x.id === general.trait)?.general?.siege || 0) : 0;
  // later guns make short work of old walls
  const dmg = city.walls ? (SIEGE.wallDamageBase + SIEGE.wallDamagePerEngine * (engines + tanks + works.engines)) / (city.walls * Math.max(WALL_AGE.overrun, wallHold(city.walls, merge(besiegers)))) * pace * (1 + gTrait / 100) * (plan?.wall ?? 1) : 0;
  const cut = t.blockadedBy || (t.orbitalBlockadeUntil || 0) > (s.turn || 0), bySea = hasHarbor(s, t.id) && !cut;
  const eat = (3 + t.pop * 0.15) * pace * (plan?.eat ?? 1) * (1 + works.eat) * (bySea ? SIEGE.seaSupplyMult + (1 - SIEGE.seaSupplyMult) * works.sea : cut ? SIEGE.blockadeMult : 1);
  const haste = siegeHaste(s, besiegers[0].owner); // only the guided tutorial hurries a siege
  return { engines, dmg: dmg * haste * deedSiegeMult(s, besiegers[0]), eat: eat * haste * deedSiegeMult(s, besiegers[0]), bySea, camp: (plan?.camp ?? 1) * (1 - works.camp), works };
}
/** Turns until the walls break and until the city starves, for the commander of either side. */
export function siegeOutlook(s, tid, planId) {
  const t = s.territories?.[tid], city = s.cities?.[tid], by = city?.siege?.by;
  const besiegers = by ? Object.values(s.armies || {}).filter(a => a.owner === by && a.territoryId === tid && !isFleet(a) && !isAirGroup(a)) : [];
  if (!besiegers.length) return null;
  const { engines, dmg:baseDamage, eat, bySea, camp } = siegeRates(s, t, city, besiegers, planId === undefined ? city.siege.plan : planId), dmg=baseDamage*phasePower(s,by,phaseCost(besiegers)), wall = city.walls ? city.wallHp ?? 100 : 0;
  const stores = city.foodStore ?? foodStoreCap(city), men = countArmiesMen(besiegers), y = years(s, t.owner) / paceMult(s), medical = campCare(besiegers);
  return { engines, bySea, wallTurns: wall > 0 && dmg > 0 ? Math.ceil(wall / dmg) : 0, foodTurns: Math.max(1, Math.ceil(stores / Math.max(0.01, eat))),
    wallHit: Math.min(wall, dmg), stores: clamp(stores / Math.max(1, foodStoreCap(city)), 0, 1), eaten: eat / Math.max(1, foodStoreCap(city)),
    campLoss: men ? besiegers.reduce((n, a) => n + countArmiesMen([a]) * campShare(a, camp, y, medical), 0) / men : 0 };
}
/** Share of one army lost to sickness and short rations in a turn of siege, and what its surgeons save. */
const campShare = (a, camp, y, medical) => SIEGE.besiegerAttrition * camp * clamp(y / 2, 0.5, 2) * (a.lowSupply ? SIEGE.outOfSupplyAttrition : 1) * medical;
const campCare = (besiegers) => clamp(1 + supportOf(merge(besiegers)).casualtyPct / 100, 0.4, 1);
/** Both sides' strength if the besiegers storm now. siegeTurn fights with these numbers and the siege screen shows them. */
function stormForces(s, t, city, besiegers, standing) {
  const att = besiegers[0].owner, au = merge(besiegers), works = siegeWorkEffects(city.siege), opened = !!city.siege?.opened;
  // townspeople take up arms: a levy of the population defends alongside the garrison
  const levy = { militia: Math.max(1, Math.round(t.pop / 6)) }, garrison = city.garrison || {};
  const w = effectiveWalls(city, au) * (1 - works.storm), overrun = wallsOverrun(city, au);
  // R10: a starving garrison fights weaker, and the stormers' morale, fatigue and supply count.
  const stores = clamp((city.foodStore ?? foodStoreCap(city)) / Math.max(1, foodStoreCap(city)), 0, 1);
  const hunger = stores < SIEGE.hungryStores ? 0.85 + 0.15 * stores / SIEGE.hungryStores : 1;
  const orbit = orbitalSkyMults(s, att, t.owner), sky = airCombatMults(s, t.id, att, t.owner, au, garrison);
  const gS = (unitsStrength(s, t.owner, garrison, { attacking: false, terrainId: t.id, walls: w, vs: au, vsCivId: att, health: garrisonForce(city) }) + unitsStrength(s, t.owner, levy, { attacking: false, walls: w }) * 0.5 + 1 + city.level) * hunger * (1 - works.daze) * (opened ? 0.85 : 1) * orbit.defender * sky.defender;
  const aS = armyGroupStrength(s, att, besiegers, { attacking: true, siege: true, vs: garrison, vsCivId: t.owner, openCity: overrun || !city.walls }) * (standing && !opened ? 1 - (1 - SIEGE.stormPenalty) * (1 - works.storm) : 1) * sky.attacker * orbit.attacker * combatReadinessMultiplier(s, besiegers);
  return { levy, aS, gS, need: (city.walls || 0) > 0 && !overrun ? (standing ? 1 : 0.9) : 1.1 };
}
/** Several phases may be fought on one campaign turn: each has its own luck. */
const phaseMark = (s, city) => city?.siege?.phaseTurn === s.turn ? ':' + city.siege.turns : '';
/** Commanders share the danger of their soldiers. Whose army is destroyed may die with it; a hard victory can cost a commander too. */
function fallenCommanders(s, armies, { won, share, tid }) {
  const out = [], seen = new Set();
  for (const a of armies) for (const id of [a.generalId, ...(a.juniorIds || [])]) {
    const gp = id && s.greatPeople?.[id]; if (!gp?.alive || seen.has(id)) continue; seen.add(id);
    const p = (won ? share > .35 ? .05 : .01 : share >= .85 ? .4 : share >= .5 ? .2 : share >= .3 ? .07 : .02) * (id === a.generalId ? 1 : .6);
    if (hashString(`fallen:${s.rngSeed ?? s.meta?.seed ?? 0}:${s.turn}:${tid}:${id}${phaseMark(s, s.cities?.[tid])}`) % 10000 / 10000 >= p) continue;
    const civ = s.civilizations[gp.civId]; retireGreatPerson(s, gp, true); gp.fellAt = tid;
    if (civ) civ.renown = (civ.renown || 0) + 4 * Math.max(1, gp.commanderRank || 1); // a commander who dies at the head of his men is remembered
    out.push({ name: gp.name, civId: gp.civId, rank: gp.commanderRank || 1 });
    news(s)({ kind: 'greatperson', text: `${gp.name}, commander of ${civ?.displayName || 'the army'}, falls ${won ? 'in the hour of victory' : 'with his soldiers'} at ${placeName(s, tid)}.`, civIds: [gp.civId], territoryId: tid, importance: civ?.isPlayer ? 3 : 0 });
  }
  return out;
}
/** A stormed city teaches its besiegers as a battle does: troops and commanders both. */
function stormXp(s, besiegers, won) { for (const a of besiegers) { if (!s.armies[a.id]) continue; grantArmyExperience(a, won, 1, won ? .5 : .2); if (a.generalId) grantCommanderExperience(s, a, won, .7); } }
const STORM_ROLL = [0.85, 1.15], STORM_LOSS = { won: { walls: 0.22, open: 0.14 }, lost: { walls: 0.35, open: 0.25 } };
/** What a storm costs the attackers: the share for an even fight, less against a handful of defenders and more against odds. */
export const stormLoss = (won, on, odds) => clamp(STORM_LOSS[won ? 'won' : 'lost'][on] * clamp(0.3 + 0.8 / Math.max(0.2, odds), 0.35, 1.4), 0.03, 0.6);
/** The chance that a storm takes the city this turn, and the share of the besiegers it costs either way. */
export function stormOutlook(s, tid) {
  const t = s.territories?.[tid], city = s.cities?.[tid], by = city?.siege?.by;
  const besiegers = by ? Object.values(s.armies || {}).filter(a => a.owner === by && a.territoryId === tid && !isFleet(a) && !isAirGroup(a)) : [];
  if (!besiegers.length) return null;
  const standing = (city.walls || 0) > 0 && (city.wallHp ?? 100) > 0 && !wallsOverrun(city, merge(besiegers)), { aS:attack, gS:defense, need } = stormForces(s, t, city, besiegers, standing), on = standing ? 'walls' : 'open';
  const aS=attack*phasePower(s,by,phaseCost(besiegers)),gS=defense*phasePower(s,t.owner,phaseCost([garrisonForce(city)],{food:false}));
  return { chance: clamp((STORM_ROLL[1] - gS * need / Math.max(0.01, aS)) / (STORM_ROLL[1] - STORM_ROLL[0]), 0, 1), standing, winLoss: stormLoss(true, on, aS / Math.max(0.01, gS * need)), failLoss: stormLoss(false, on, aS / Math.max(0.01, gS * need)) };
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
/** The campaign time a siege has taken. Its phases may pass faster than the calendar. */
const siegeSpan = (s, city) => { const n = city.siege.since == null ? city.siege.turns : Math.max(1, s.turn - city.siege.since + 1); return { durationTurns: n, durationYears: Math.max(0, (n - 1) * yearsPerTurn(s.calendar?.eraId || 'ancient')) }; };
/** News of a siege remembers its phase, for the diary on the siege screen. */
const siegeNews = (s, city) => { const say = news(s); return item => say(item.kind === 'siege' && city?.siege ? { ...item, phase: Math.max(1, city.siege.turns) } : item); };
export function siegeTurn(s, t, city, besiegers, r) {
  if (!besiegers.length) return;
  const y = years(s, t.owner) / paceMult(s); // siege stores and walls count real campaign time, not World Pace
  const att = besiegers[0].owner;
  const au = merge(besiegers);
  if (!city || city.ruins) { capture(s, t, att, besiegers[0].order.fate, r); return; }
  const say = siegeNews(s, city); const involved = s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer;
  const overrun = wallsOverrun(city, au);
  const walled = (city.walls || 0) > 0 && !overrun;
  const standing = walled && (city.wallHp ?? 100) > 0;
  if (!city.siege || city.siege.by !== att) {
    city.siege = { by: att, turns: 0, walled, since: s.turn };
    if (walled) say({ kind: 'siege', text: `${s.civilizations[att].displayName} lays siege to ${city.name}.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
  }
  if (overrun && !city.siege.turns) say({ kind: 'siege', text: `The old walls of ${city.name} cannot stop these weapons: ${s.civilizations[att].displayName} attacks the city itself.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
  city.siege.turns++; city.siege.walled = walled;city.siege.phaseTurn=s.turn;
  const costs={[att]:payPhaseCost(s,att,phaseCost(besiegers)),[t.owner]:payPhaseCost(s,t.owner,phaseCost([garrisonForce(city)],{food:false}))};
  city.siege.lastPhaseCosts=costs;recordPhaseCosts(city.siege,costs);
  const works = siegeWorkEffects(city.siege);
  if (works.burn && Object.keys(city.garrison || {}).length) { // small losses gather until they count
    city.siege.burnt = (city.siege.burnt || 0) + works.burn;
    if (city.siege.burnt >= 0.15) { const before=countArmiesMen([garrisonForce(city)]);garrisonCasualties(city, city.siege.burnt);city.siege.burnt=0;const lost=before-countArmiesMen([garrisonForce(city)]);city.siege.garrisonAttrition=(city.siege.garrisonAttrition||0)+lost;casualtiesToPopulation(s,t.owner,lost); }
  }
  if (standing && works.gate && r.chance(works.gate * (city.foodStore != null && city.foodStore < foodStoreCap(city) * SIEGE.hungryStores ? 1.6 : 1))) {
    city.wallHp = 0; city.siege.opened = true;
    say({ kind: 'siege', text: `${formOf(s, att, SIEGE_WORK_BY_ID.gate)?.name || 'Treachery'}: a gate of ${city.name} opens from inside!`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 0 });
  }
  const storming = !standing || city.siege.opened || besiegers.some(a => a.order.assault);
  if (storming) {
    const { levy, aS:attack, gS:defense, need } = stormForces(s, t, city, besiegers, standing);
    const aS=attack*costs[att].power,gS=defense*costs[t.owner].power;
    const attDep = countArmiesMen(besiegers), defDep = countArmiesMen([garrisonForce(city)]) + countUnitsMen(levy);
    const aRoll = aS * r.range(...STORM_ROLL), dRoll = gS * need;
    const siegeDuration = { ...siegeSpan(s, city) };
    if (aRoll > dRoll) {
      const aLoss = stormLoss(true, standing ? 'walls' : 'open', aS / Math.max(0.01, gS * need));
      for (const a of besiegers) { applyArmyCasualties(a, aLoss); applyCombatOutcome(s, a, { casualtyShare: aLoss, won: true }); }
      const attRem = countArmiesMen(besiegers);
      const attStats = breakdownCasualties({ deployed: attDep, remaining: attRem, isWinner: true, medSavePct: supportOf(au).casualtyPct, decisive: true });
      const defStats = breakdownCasualties({ deployed: defDep, remaining: 0, isWinner: false, encircled: true, decisive: true });
      const stormReport = recordBattleReport(s, { territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: true, attStats, defStats, ratio: dRoll / Math.max(1, aRoll), odds: aS / Math.max(0.01, gS * need), attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: walled ? 'Breach Assault' : 'City Storming', encircled: true, ...siegeDuration });
      stormXp(s, besiegers, true); siegeDeeds(s, { besiegers, tid: t.id, how: 'stormed', report: stormReport }, say);
      recordBattleStats(s,{attArmies:besiegers,defArmies:[],attackerId:att,defenderId:t.owner,attackerWins:true,attKia:attStats.killed,defKia:defStats.killed,captives:defStats.captured});
      if (stormReport) {stormReport.combatCosts=city.siege.combatCosts;stormReport.campAttrition=city.siege.attritionLost||0;stormReport.openUnits = { a: { ...au }, d: { ...city.garrison, ...levy } }; stormReport.fallen = fallenCommanders(s, besiegers, { won: true, share: aLoss, tid: t.id }); }
      casualtiesToPopulation(s, att, attStats.killed);
      casualtiesToPopulation(s, t.owner, defStats.killed);
      setGarrison(city); capture(s, t, att, besiegers[0].order.fate, r); return;
    }
    const loss = stormLoss(false, standing ? 'walls' : 'open', aS / Math.max(0.01, gS * need));
    for (const a of besiegers) { applyArmyCasualties(a, loss); applyCombatOutcome(s, a, { casualtyShare: loss, won: false }); if (a.order) a.order.assault = false; }
    garrisonCasualties(city, 0.15);
    const attRem = countArmiesMen(besiegers), defRem = countArmiesMen([garrisonForce(city)]) + Math.round(countUnitsMen(levy) * 0.85);
    const attStats = breakdownCasualties({ deployed: attDep, remaining: attRem, isWinner: false, medSavePct: supportOf(au).casualtyPct });
    const defStats = breakdownCasualties({ deployed: defDep, remaining: defRem, isWinner: true });
    const failReport = recordBattleReport(s, { territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: false, attStats, defStats, ratio: aRoll / Math.max(1, dRoll), odds: aS / Math.max(0.01, gS * need), attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: 'Repelled Assault', ...siegeDuration });
    stormXp(s, besiegers, false); siegeDeeds(s, { besiegers, tid: t.id, how: 'thrown_back' }, say);
    recordBattleStats(s,{attArmies:besiegers,defArmies:[],attackerId:att,defenderId:t.owner,attackerWins:false,attKia:attStats.killed,defKia:defStats.killed,captives:attStats.captured});
    if (failReport) {failReport.combatCosts=city.siege.combatCosts;failReport.campAttrition=city.siege.attritionLost||0;failReport.openUnits = { a: { ...au }, d: { ...city.garrison, ...levy } }; failReport.fallen = fallenCommanders(s, besiegers, { won: false, share: loss, tid: t.id }); }
    casualtiesToPopulation(s, att, attStats.killed);
    casualtiesToPopulation(s, t.owner, defStats.killed);
    say({ kind: 'siege', text: `${walled ? 'The storming of' : 'The assault on'} ${city.name} is thrown back.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
    return;
  }
  // a proper siege: batter the walls, starve the city
  // a nation run by its staff picks whichever plan ends the siege sooner
  if (!s.civilizations[att].isPlayer && walled && !city.siege.plan && knows(s, att, SIEGE.planTech)) {
    const ends = id => { const o = siegeOutlook(s, t.id, id); return o ? Math.min(o.wallTurns || 0, o.foodTurns) : Infinity; };
    city.siege.plan = ends('walls') <= ends('starve') ? 'walls' : 'starve';
  }
  const rates=siegeRates(s,t,city,besiegers),dmg=rates.dmg*costs[att].power,eat=rates.eat,camp=rates.camp;
  city.wallHp = Math.max(0, (city.wallHp ?? 100) - dmg);
  city.foodStore = Math.max(0,(city.foodStore ?? foodStoreCap(city)) - eat);
  city.damage = Math.min(100, (city.damage || 0) + 2);
  // R10: disease and short rations thin the besieging camp. Staying in supply, medical support and a
  // quicker end (engines, a blockade, a storm) all reduce it. Small shares accumulate until they bite.
  const medical = campCare(besiegers);
  for (const a of besiegers) {
    a.siegeAttrition = (Number(a.siegeAttrition) || 0) + campShare(a, camp, y, medical);
    if (a.siegeAttrition < 0.02) continue;
    const before = countArmiesMen([a]);
    applyArmyCasualties(a, a.siegeAttrition);
    a.siegeAttrition = 0;
    const lost=Math.max(0,before-countArmiesMen([a]));city.siege.attritionLost=(city.siege.attritionLost||0)+lost;casualtiesToPopulation(s,att,lost);
  }
  if (city.foodStore <= 0) {
    const garrisonMen = countArmiesMen([garrisonForce(city)]);
    say({ kind: 'siege', text: `${city.name} surrenders from starvation.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 1 });
    // R10: a siege that ends in surrender is reported like a storm, with the camp's losses to disease.
    const attNow = countArmiesMen(besiegers), lostToCamp = city.siege.attritionLost || 0;
    // Camp deaths were already charged when incurred. A surrender captures the living garrison, not fictitious killed soldiers.
    const attStats={deployed:attNow+lostToCamp,remaining:attNow,lost:lostToCamp,killed:lostToCamp,wounded:0,captured:0,recovered:0};
    const defStats={deployed:garrisonMen,remaining:0,lost:garrisonMen,killed:0,wounded:0,captured:garrisonMen,recovered:0};
    recordBattleStats(s,{attArmies:besiegers,defArmies:[],attackerId:att,defenderId:t.owner,attackerWins:true,attKia:attStats.killed,defKia:0,captives:garrisonMen});
    const surrenderReport=recordBattleReport(s, {
      territoryId: t.id, placeName: city.name, siege: true, attackerId: att, defenderId: t.owner, attackerWins: true,
      attStats, defStats,
      ratio: 0.3, attGeneral: gpOf(s, besiegers[0])?.name || null, tacticText: 'Starved Into Surrender', encircled: true,
      ...siegeSpan(s, city),
    });
    if(surrenderReport)surrenderReport.combatCosts=city.siege.combatCosts;
    stormXp(s, besiegers, true); siegeDeeds(s, { besiegers, tid: t.id, how: 'starved' }, say);
    setGarrison(city);
    capture(s, t, att, besiegers[0].order.fate, r);
  } else if (city.wallHp <= 0 && dmg > 0 && city.wallHp + dmg > 0) {
    say({ kind: 'siege', text: `The walls of ${city.name} are breached!`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 3 : 0 });
  }
}
/** The besieged city answers: walls repaired, or a sally against the siege works. */
function siegeAnswer(s, civId, tid, id) {
  const city = s.cities[tid], f = formOf(s, civId, SIEGE_ANSWER_BY_ID[id]), by = city.siege.by, say = siegeNews(s, city);
  const seen = s.civilizations[by]?.isPlayer || s.civilizations[civId]?.isPlayer ? 2 : 0;
  (city.siege.answeredAt ??= {})[id] = city.siege.turns;
  if (id === 'repair') { city.wallHp = Math.min(100, (city.wallHp ?? 100) + f.effect.wall); say({ kind: 'siege', text: `${f.name}: the walls of ${city.name} stand at ${Math.round(city.wallHp)}%.`, civIds: [by, civId], territoryId: tid, importance: seen }); return; }
  garrisonCasualties(city, f.effect.loss);
  const r = createRng(hashString(`sally:${s.rngSeed ?? s.meta?.seed ?? 0}:${s.turn}:${tid}${phaseMark(s, city)}`)), built = Object.keys(city.siege.works || {}).sort();
  const hit = built.length && r.chance(f.effect.sally) ? built[r.int(built.length)] : null, name = hit && SIEGE_WORK_BY_ID[hit].ages[city.siege.works[hit] - 1].name;
  if (hit) delete city.siege.works[hit];
  say({ kind: 'siege', text: hit ? `${f.name} at ${city.name}: ${name} destroyed.` : `${f.name} at ${city.name} is driven back.`, civIds: [by, civId], territoryId: tid, importance: seen });
}
function raid(s, t, raiders, r) {
  const att = raiders[0].owner;
  const city = s.cities[t.id];
  const raidersUnits = merge(raiders), walled = effectiveWalls(city) > 0 && !wallsOverrun(city, raidersUnits); // walls keep the town safe; only the countryside is plundered
  const involved = s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer;
  // R10: the garrison rides out against the raiders. Mounted garrisons run raiders down, while mounted
  // raiders strike and get away; the raiders' morale and supply count. A garrison stronger than the
  // raiding party drives it off; a weaker one still cuts the plunder. Land already stripped by earlier
  // raids yields less.
  const garrison = city?.garrison || {};
  const mounted = units => shareOf(units, d => d.mounted || d.role === 'lightcav');
  // A raid is a pursuit outside the walls, not a pitched battle against a stationary pike line.
  // Foot guards still inflict losses and protect loot; mounted guards can actually catch raiders.
  const guard = unitCount(garrison) ? Math.max(0, unitsStrength(s, t.owner, garrison, { attacking: false, health: garrisonForce(city) })) * (0.35 + 1.35 * mounted(garrison)) : 0;
  const raidPower = armyGroupStrength(s, att, raiders, { attacking: true }) * (0.8 + 0.4 * mounted(merge(raiders))) * combatReadinessMultiplier(s, raiders);
  const resistance = guard > 0 ? guard / Math.max(1, raidPower) * r.range(0.85, 1.15) : 0;
  if (resistance >= 1) {
    for (const a of raiders) { applyArmyCasualties(a, 0.08); applyCombatOutcome(s, a, { casualtyShare: 0.08, won: false }); a.order = null; }
    garrisonCasualties(city, 0.04);
    news(s)({ kind: 'raid', text: `The garrison of ${city?.name || terr(t.id).name} drives off ${s.civilizations[att].displayName} raiders.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
    return;
  }
  if (guard > 0) {
    const cost = 0.02 + 0.04 * resistance;
    for (const a of raiders) { applyArmyCasualties(a, cost); applyCombatOutcome(s, a, { casualtyShare: cost, won: true }); }
  }
  const share = (walled ? 0.5 : 1) * (1 - 0.5 * resistance) * (1 - clamp(t.devastation || 0, 0, 60) / 100);
  const prize = plunder(s, { by: att, tid: t.id, kind: 'raid', armies: raiders, share }, news(s));
  t.devastation = Math.min(60, (t.devastation || 0) + 25);
  t.pop = Math.max(0.3, t.pop * 0.97);
  if (s.cities[t.id] && !walled && s.cities[t.id].level === 1) s.cities[t.id].damage = Math.min(100, s.cities[t.id].damage + 35);
  for (const a of raiders) a.order = null;
  const burned = townsOnRaid(s, t.id);
  if (burned) news(s)({ kind: 'raid', text: `Raiders burn ${burned}.`, civIds: [att, t.owner], territoryId: t.id, importance: (s.civilizations[att].isPlayer || s.civilizations[t.owner].isPlayer) ? 2 : 0 });
  news(s)({ kind: 'raid', text: `${s.civilizations[att].displayName} raid ${terr(t.id).name}, carrying off ${Math.round(prize.taken)} gold${prize.soldiers >= prize.taken && prize.taken >= 1 ? ' for the soldiers' : ''}${guard > 0 ? ' despite the garrison' : ''}.`, civIds: [att, t.owner], territoryId: t.id, importance: involved ? 2 : 0 });
  if (s.cities[t.id]?.damage >= 100) { s.cities[t.id].ruins = true; s.cities[t.id].buildings = []; s.cities[t.id].walls = 0; news(s)({ kind: 'raid', text: `${s.cities[t.id].name} is burned to the ground.`, civIds: [att, t.owner], territoryId: t.id, importance: 2 }); }
}
/** Ownership transfers immediately, with bounded integration based on pre-transfer loyalty and affinity. */
export function capture(s, t, newOwner, fate = 'occupy', r, {treaty=false}={}) {
  const oldOwner = t.owner; const city = s.cities[t.id];
  const oldCiv = s.civilizations[oldOwner], newCiv = s.civilizations[newOwner];
  const startingIntegration=occupationIntegration(s,t,newOwner,fate);
  const takers = Object.values(s.armies).filter(a => a.owner === newOwner && a.territoryId === t.id && a.order?.targetId === t.id);
  const prize = !treaty && city && !city.ruins && takers.length ? plunder(s, { by: newOwner, tid: t.id, kind: fate, armies: takers }, news(s)) : { taken: 0, soldiers: 0 };
  const claimed = noteCapture(s, t.id, oldOwner, newOwner); if(!treaty)noteGoalCapture(s, oldOwner, newOwner); // the loser keeps a claim; a claim the winner held is fulfilled
  { const war = s.diplomacy[pairKey(newOwner, oldOwner)]; if (!treaty&&war?.status === 'war') (war.gains ??= {})[t.id] = newOwner; } // named in the peace treaty
  changeRuler(s, t, newOwner); t.automation = !newCiv?.isPlayer; t.governorId = null;
  if (t.priorities) t.priorities = null;
  if (t.colony) t.colony = newOwner; // a captured colony stays a colony, of its new master
  t.integration = startingIntegration;
  delete t.culturalIntegration;
  const targetCulture=s.territories[newCiv?.capitalId]?.cultureId;
  if(targetCulture&&t.cultureId&&targetCulture!==t.cultureId)t.culturalIntegration={owner:newOwner,culture:targetCulture,progress:0};
  delete t.revoltRisk;
  delete t.autonomyUntil;
  { const kind = fate === 'occupy' ? Math.max(0, ...takers.map(a => deedSettle(s, a))) : 0; if (kind) t.integration = Math.min(100, t.integration + kind); }
  if (claimed) rulerDeed(s, newOwner, 'land_retaken', 1, news(s));
  if (claimed) t.integration = Math.min(100, t.integration + CLAIM_RULES.integrationBonus); // land we had a claim on settles faster
  if (city) {
    city.siege = null;if(!treaty)city.foodStore=20;else if(s.resources[oldOwner])s.resources[oldOwner].manpower=(s.resources[oldOwner].manpower||0)+countArmiesMen([garrisonForce(city)])/1000;setGarrison(city);
    s.production[t.id] = { queue: [] };
    if (fate === 'sack') { t.pop *= 0.8; city.damage = Math.min(100, city.damage + 30); }
    if (fate === 'raze') { city.ruins = true; city.buildings = []; city.walls = 0; city.level = 1; t.pop *= 0.4; }
    else if (city.level > 1 && r?.chance(0.5)) city.level -= 1;
  }
  townsOnCapture(s, t.id, fate, r);
  for (const a of Object.values(s.armies)) if (a.territoryId === t.id && a.owner === newOwner && a.order?.targetId === t.id) {
    const goal=a.order.routeTargetId;
    if(goal&&atWar(s,newOwner,s.territories[goal]?.owner)){a.order.targetId=goal;delete a.order.routeTargetId;}else a.order=null;
  }
  for (const gp of Object.values(s.greatPeople)) if (gp.role === 'governor' && gp.assignment === t.id) { gp.role = 'none'; gp.assignment = null; }
  const verb = treaty?'receives by treaty':fate === 'raze' ? 'razes' : fate === 'sack' ? 'sacks' : 'captures';
  news(s)({ kind: 'conquest', text: `${newCiv.displayName} ${verb} ${city?.name ?? terr(t.id).name} from ${oldCiv.displayName}${plunderLine(prize)}.`, civIds: [newOwner, oldOwner], territoryId: t.id, importance: (newCiv.isPlayer || oldCiv.isPlayer) ? 3 : 1 });
  if(!treaty)warScore(s,newOwner,oldOwner,5);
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
  finalizeDefunctNation(s,civId,by);
  pruneLeagues(s);
  if (c.isPlayer) s.victoryStatus = { outcome: 'defeat', turn: s.turn + 1 };
}
/** Defunct reserves are archived, not left looking spendable in a live ledger. */
function finalizeDefunctNation(s,id,by=null){
 const c=s.civilizations[id];if(!c||c.alive)return;
 if(!c.defeatRecord)c.defeatRecord={turn:s.turn+1,by,treasury:{...(s.resources[id]||{})},legacy:legacyScoreForCiv(s,id).score};
 for(const key of Object.keys(s.resources[id]||{}))s.resources[id][key]=0;
}
export function dissolveLandlessNations(s){
 const held=new Set(Object.values(s.territories||{}).filter(t=>t.owner).map(t=>t.owner));
 for(const [id,c] of Object.entries(s.civilizations||{})){
  if(!c.alive){finalizeDefunctNation(s,id);continue;}
  const offworld=(s.space?.[id]?.colonies||[]).some(col=>(col.arriveTurn||0)<=(s.turn||0));
  if(c.isPlayer||held.has(id)||c.exile||offworld){delete c.landlessSince;continue;}
  c.landlessSince??=s.turn;
  if(s.turn-c.landlessSince>=2)destroyCiv(s,id,null);
 }
}
function warScore(s, winner, loser, pts) {
  const rel = s.diplomacy[pairKey(winner, loser)]; if (!rel || rel.status !== 'war') return;
  awardWarScore(rel,winner,pts);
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
  if (rel.status === 'alliance' || rel.trade || (rel.truceUntil || 0) > s.turn) rulerDeed(s, aggressorId, 'betrayals', 1, say);
  rel.status = 'war'; rel.trade = false; rel.intelligenceSharing = false; rel.since = s.turn; rel.warScore = {}; delete rel.gains;delete rel.treaty;
  boundOpinion(s, targetId, aggressorId, 'war_declared', { atMost: -50 });
  boundOpinion(s, aggressorId, targetId, 'war_fought', { atMost: -50 });
  const g = applyWarGoal(s, rel, aggressorId, targetId, goal, say);
  say({ kind: 'war', text: `${me.displayName} declare${me.isPlayer ? '' : 's'} war on ${them.displayName}. War goal: ${goalName(s, g)}.`, civIds: [me.id, them.id], importance: (me.isPlayer || them.isPlayer) ? 3 : (me.isTribe || them.isTribe ? 0 : 1), public: true });
  if (alliesWait(s, me.id, them.id)) { const kin = Object.entries(s.diplomacy).filter(([k, r]) => r.status === 'alliance' && k.split('|').includes(me.isPlayer ? them.id : me.id)).length; if (kin) say({ kind: 'diplomacy', text: `The vassals of ${(me.isPlayer ? them : me).displayName} stay at home and wait to see who wins.`, civIds: [me.id, them.id], importance: 2 }); return; }
  if (WAR_GOALS[g.id]?.noAllies) return; // a war of independence or an uprising draws in no one
  // Defence Pacts: every member stands by an attacked member; the World Assembly condemns aggression
  for (const g of Object.values(s.organisations || {})) {
    if (!g.members.includes(them.id) || g.members.includes(me.id)) continue;
    if (g.kind === 'defence') for (const m of g.members) { if (m === them.id || m === me.id) continue; const r3 = relation(s, m, me.id); if (r3.status !== 'war') { r3.status = 'war'; r3.trade = false; r3.intelligenceSharing = false; r3.since = s.turn; r3.warScore = {}; joinWarGoal(s, r3, me.id); say({ kind: 'diplomacy', text: `${s.civilizations[m].displayName} honor the ${g.name} and go to war with ${me.displayName}.`, civIds: [m, me.id], importance: (me.isPlayer || s.civilizations[m].isPlayer) ? 3 : 1, public: true }); } }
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
      const evaluation=evaluatePeaceDeal(s,me.id,them.id,{});
      if(them.isPlayer&&evaluation.valid){pushOffer(s,them.id,{kind:'peace',fromCivId:me.id});break;}
      if(evaluation.willAccept)makePeace(s,me.id,them.id);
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
    case 'propose_heritage': {
      if (theirs() >= HERITAGE.opinion && !them.isTribe) { rel.heritage = me.id; say({ kind: 'diplomacy', text: `${them.displayName} sign a Heritage Accord: their World Wonders now count toward the legacy of ${me.displayName}.`, civIds: [me.id, them.id], importance: 2, public: true }); }
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline a Heritage Accord (their opinion of you ${Math.round(theirs())}; ${HERITAGE.opinion} needed).${why()}`, civIds: [me.id, them.id], importance: 2 });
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
      const land = ownedBy(s, them.id).length, isles = campaignOf(s) === 'isles'; // in the Isles a crown with half an island has to be beaten first
      if (ws >= (isles ? 30 * islesHomage(land) : 20) || (!isles || land <= 6) && knownArmyPower(s, them.id, me.id) < armyPower(s, me.id) * 0.5 || land <= 3) makeVassal(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} refuse to bend the knee.`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'royal_marriage': {
      if (them.isPlayer) { pushOffer(s, them.id, { kind: 'marriage', fromCivId: me.id }); break; }
      if (theirs() >= 0 && !['republic', 'city_state', 'tribal_council'].includes(them.government) && !them.isTribe) marry(s, me.id, them.id);
      else if (me.isPlayer) say({ kind: 'diplomacy', text: `${them.displayName} decline the match${theirs() < 0 ? ` (their opinion of you ${Math.round(theirs())}; 0 needed)` : ''}.${theirs() < 0 ? why() : ''}`, civIds: [me.id, them.id], importance: 2 });
      break;
    }
    case 'buy_land': {
      const price = landPrice(s, me.id, o.territoryId); const name = s.cities[o.territoryId]?.name ?? terr(o.territoryId).name;
      s.resources[them.id].gold += price; buyLand(s, me.id, them.id, o.territoryId);
      addOpinion(s, them.id, me.id, 'land_deal', 5); addOpinion(s, me.id, them.id, 'land_deal', 5);
      say({ kind: 'diplomacy', text: `${me.displayName} buy${me.isPlayer ? '' : 's'} ${name} from ${them.displayName} for ${price.toLocaleString('en-US')} gold.`, civIds: [me.id, them.id], territoryId: o.territoryId, importance: me.isPlayer ? 3 : 1, public: true });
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
/** A province changes hands for gold: no conquest, no claim, and the garrison goes home. */
function buyLand(s, buyer, seller, tid) {
  const t = s.territories[tid], city = s.cities[tid];
  const cap = s.civilizations[seller].capitalId, home = s.cities[cap];
  if (city && home) { for (const [u, n] of Object.entries(city.garrison || {})) addToGarrison(home, u, n, city.garrisonHp?.[u] ?? 1, city.garrisonXp?.[u] ?? 0); setGarrison(city); }
  s.production[tid] = { queue: [] };
  changeRuler(s, t, buyer); t.automation = !s.civilizations[buyer].isPlayer; t.governorId = null; if (t.priorities) t.priorities = null; if (t.colony) t.colony = buyer;
  t.integration = Math.min(t.integration ?? 100, LAND_SALE.integration); delete t.culturalIntegration; delete t.revoltRisk; delete t.autonomyUntil;
  const culture = s.territories[s.civilizations[buyer].capitalId]?.cultureId;
  if (culture && t.cultureId && culture !== t.cultureId) t.culturalIntegration = { owner: buyer, culture, progress: 0 };
  for (const gp of Object.values(s.greatPeople)) if (gp.role === 'governor' && gp.assignment === tid) { gp.role = 'none'; gp.assignment = null; }
  for (const a of Object.values(s.armies)) if (a.owner === seller && a.territoryId === tid && !isFleet(a)) retreatHome(s, a);
  if (s.claims?.[buyer]?.[tid]) delete s.claims[buyer][tid];
  s.civilizations[buyer].landBoughtTurn = s.turn; s.civilizations[seller].landSoldTurn = s.turn;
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
registerFrictionActions({ declareWar: (s, a, b, say) => { const rel = relation(s, a, b); if (rel.status === 'peace' && !((rel.truceUntil || 0) > s.turn)) declareWar(s, a, b, say || news(s)); }, marry, knownPower, makePeace, meet: (s, a, b) => { relation(s, a, b); }, offerPeace: (s, a, b) => pushOffer(s, b, { kind: 'peace', fromCivId: a }), offerAlliance: (s, a, b) => pushOffer(s, b, { kind: 'alliance', fromCivId: a }), capture: (s, tid, owner) => capture(s, s.territories[tid], owner, 'occupy', null) });
const OFFER_SAYS = { peace: 'sues for peace', peace_deal: 'offers a negotiated peace', trade: 'proposes a trade agreement', protection: 'asks for your protection', vassal: 'demands that you become its vassal', marriage: 'proposes a royal marriage', map_exchange: 'offers to exchange maps', intelligence: 'offers to share military intelligence', arms_reduction: 'proposes a nuclear arms-reduction treaty', disarmament: 'proposes bilateral nuclear disarmament', withdraw_disarmament: 'proposes to leave nuclear disarmament', alliance: 'proposes an alliance' };
/** Envoys with the same message share one line of the turn report. */
export function groupOffers(lines) {
  const out = [], seen = new Map();
  for (const line of lines) {
    const says = Object.values(OFFER_SAYS).find(v => line.endsWith(` ${v}. See Diplomacy.`));
    if (!says) { out.push(line); continue; }
    if (!seen.has(says)) { seen.set(says, []); out.push(says); }
    seen.get(says).push(line.slice(0, -` ${says}. See Diplomacy.`.length));
  }
  return out.map(x => { const who = seen.get(x); if (!who) return x; const [verb, ...rest] = x.split(' ');
    if (who.length === 1) return `${who[0]} ${x}. See Diplomacy.`;
    const names = who.length <= 3 ? who.slice(0, -1).join(', ') + ' and ' + who.at(-1) : `${who.slice(0, 2).join(', ')} and ${who.length - 2} others`;
    return `${names} ${verb.replace(/s$/, '')} ${rest.join(' ').replace('its vassal', 'their vassal')}. See Diplomacy.`; });
}
function pushOffer(s, toCivId, offer) {
  const c = s.civilizations[toCivId];
  const id = `offer-${s.turn}-${offer.fromCivId}-${offer.kind}`;
  if (c.offers.some(x => x.id === id)) return;
  c.offers.push({ id, ...offer, expiresTurn: offerExpiresTurn(s.turn, s) });
  const says = offer.kind === 'org' ? `invites you to join ${s.organisations?.[offer.orgId]?.name ?? 'its league'}` : OFFER_SAYS[offer.kind] || 'proposes an alliance';
  news(s)({ kind: 'offer', text: `${s.civilizations[offer.fromCivId].displayName} ${says}. See Diplomacy.`, civIds: [toCivId, offer.fromCivId], importance: 3 });
}
function resolveOffer(s, o) {
  const civ = s.civilizations[o.civId];
  const offer = civ.offers.find(x => x.id === o.offerId); if (!offer) return;
  civ.offers = civ.offers.filter(x => x.id !== o.offerId);
  if (o.type === 'decline_offer') { addOpinion(s, offer.fromCivId, o.civId, 'declined', -5); return; }
  if (!s.civilizations[offer.fromCivId]?.alive) return;
  const rel = relation(s, o.civId, offer.fromCivId);
  if (offer.kind === 'peace' && rel.status === 'war') {const ev=evaluatePeaceDeal(s,offer.fromCivId,o.civId,{});if(ev.valid)makePeace(s,o.civId,offer.fromCivId);}
  if (offer.kind === 'peace_deal' && rel.status === 'war') { const result = executePeaceDeal(s, offer.fromCivId, o.civId, offer.deal || {}, makePeace, news(s), capture, { agreed: true }); if (!result.ok) news(s)({ kind: 'diplomacy', text: result.reason || 'The peace settlement is no longer valid.', civIds: [o.civId, offer.fromCivId], importance: 2 }); return; }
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
export function makePeace(s, a, b) {
  const rel = relation(s, a, b);
  { const gap = (rel.warScore?.[a] || 0) - (rel.warScore?.[b] || 0); if (rel.status === 'war' && Math.abs(gap) >= 4) rulerDeed(s, gap > 0 ? a : b, 'war_won', 1, news(s)); }
  settleWarGoal(s, a, b, rel, news(s)); // reads the war score, so before it is cleared
  rel.status = 'peace'; rel.truceUntil = s.turn + (campaignOf(s) === 'isles' ? ISLES_TRUCE : 10); rel.warScore = {}; delete rel.gains;
  boundOpinion(s, a, b, 'peace', { atLeast: -20 }); boundOpinion(s, b, a, 'peace', { atLeast: -20 });
  for (const ar of Object.values(s.armies)) if (!isFleet(ar) && ((ar.owner === a && s.territories[ar.territoryId]?.owner === b) || (ar.owner === b && s.territories[ar.territoryId]?.owner === a))) { retreatHome(s, ar); }
  for(const c of Object.values(s.cities)){const owner=s.territories[c.territoryId]?.owner;if(c.siege&&((c.siege.by===a&&owner===b)||(c.siege.by===b&&owner===a)))c.siege=null;}
  for(const ar of Object.values(s.armies)){const enemy=ar.owner===a?b:ar.owner===b?a:null;if(enemy&&ar.order&&['attack','raid'].includes(ar.order.stance)&&s.territories[ar.order.targetId]?.owner===enemy)ar.order=null;}
  for(const f of Object.values(s.fronts||{}))if((f.owner===a&&f.enemy===b)||(f.owner===b&&f.enemy===a)){for(const id of [...f.armies])if(s.armies[id])detachFrontOrder(s,s.armies[id],f.id);releaseFrontCommander(s,f);delete s.fronts[f.id];}
  for(const e of Object.values(s.activeEngagements||{}))if([e.attackerId,e.defenderId].includes(a)&&[e.attackerId,e.defenderId].includes(b))pruneActiveEngagements(s,e.key);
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
    const seen = isVisibleToCiv(s, observerId, c2.territoryId), g = seen ? c2.garrison : { militia: Math.max(1, Math.round((s.territories[c2.territoryId]?.pop || 1) / 8)) };
    p += unitsStrength(s, targetId, g, { attacking: false, health: seen ? garrisonForce(c2) : undefined }) * 0.5;
  }
  c.by.set(key, p); return p;
}

function diplomacyUpdates(s) {
  tickReparations(s);
  advanceGovernance(s, news(s), { open: openCourt, seat: seatFirst }); if (s.playerCivilizationId) advanceCourts(s, s.playerCivilizationId, news(s));
  advanceReligion(s);
  runCouncilAutomation(s, news(s), { diplomacy: o => resolveDiplomacy(s,o), covertOp: o => executeCovertOp(s,o.civId,o.targetCivId,o.opId,news(s),true), storeCap, sees: isVisibleToCiv, spawnGreatPerson: (id, serial) => spawnGreatPerson(s, id, null, true, serial), muster: musterOrders });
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

/** What the nation's machines burn beyond what it makes and stands ready to make, worked out once a turn. */
const fuelGaps = new WeakMap();
function fuelGap(s, civId) {
  let c = fuelGaps.get(s); if (!c || c.turn !== s.turn) fuelGaps.set(s, c = { turn: s.turn, by: {} });
  if (!c.by[civId]) {
    const { income, burn } = strategicIncome(s, civId), gap = c.by[civId] = {}; for (const k of Object.keys(burn)) gap[k] = burn[k] - (income[k] || 0);
    for (const t of Object.values(s.territories)) if (t.owner === civId) for (const q of s.production?.[t.id]?.queue || []) for (const [k, n] of Object.entries((q.kind === 'building' && BUILDING_BY_ID[q.id]?.effects?.produce) || {})) gap[k] = (gap[k] || 0) - n;
  }
  return c.by[civId];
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
/** Routine reports of one kind (spies, trade, faith) share a line instead of filling the screen; the Gazette keeps them all. */
const ROUTINE = { intelligence: 'reports from your spies', trade: 'trade reports', faith: 'reports on faith', navy: 'reports from the fleet', city: 'reports from your cities', politics: 'reports from court' };
function gatherReports(all) {
  // A city that fell this turn is not also reported as coming under siege.
  const fallen = new Set(all.filter(n => n.kind === 'conquest').map(n => n.territoryId));
  const list = all.filter(n => !(n.kind === 'siege' && fallen.has(n.territoryId)));
  const count = {}; for (const n of list) if (ROUTINE[n.kind] && n.importance < 3) count[n.kind] = (count[n.kind] || 0) + 1;
  const said = new Set(), out = [];
  for (const n of list.slice().sort((a, b) => b.importance - a.importance)) {
    if (!(count[n.kind] > 1) || n.importance >= 3) { out.push(n.text); continue; }
    if (!said.has(n.kind)) { said.add(n.kind); out.push(`${n.text} (and ${count[n.kind] - 1} more ${ROUTINE[n.kind]}, in the Gazette)`); }
  }
  return out;
}
function createTurnReport(s) {
  const items = (s.newsLog || []).filter(n => n.turn === s.turn);
  const player = s.playerCivilizationId;
  return {
    turn: s.turn, year: yearLabel(s.calendar), eraId: s.calendar.eraId,
    headlines: groupOffers(gatherReports(items.filter(n => n.importance >= 2 && (n.civIds || []).includes(player)))),
    // What other nations' spies did is theirs to know; the player hears of it only when an agent is caught at home.
    worldHeadlines: items.filter(n => n.importance >= 1 && n.kind !== 'intelligence' && !(n.civIds || []).includes(player)).slice(0, 12).map(n => n.text),
    rejected: REJECTED.filter(x => x.civId === player),
  };
}

export function scoreUpdate(s) {
  for (const id of Object.keys(s.civilizations)) {
    const result = legacyScoreForCiv(s, id);
    s.civilizations[id].score = result.score;
    s.civilizations[id].legacy = result.score;
    s.civilizations[id].scoreParts = result.scoreParts;
  }
  const all = civIds(s).filter(id => !s.civilizations[id].isTribe).map(id => s.civilizations[id].score || 0);
  s.legacyAverage = all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : 0; // fame above the average brings influence (sim/effects.js)
}

/** The system map handed to GameCore. */
/** Player department defaults. An explicit item override always wins; new staffed items inherit. */
export function applyPlayerAutomationPolicy(s) {
  const pid=s.playerCivilizationId,civ=s.civilizations?.[pid],policy=civ?.automationPolicy;
  if(!policy||!civ.alive)return;
  for(const a of Object.values(s.armies||{})){
    const wanted=a.owner===pid?formationPolicy(policy,a):null; if(typeof wanted!=='boolean')continue;
    const enabled=(a.automationOverride??wanted)&&formationLed(s,a);
    if(enabled&&!a.auto){a.auto=true;a.battleControl='delegate';}
    if(!enabled&&a.auto)reclaimArmyCommand(s,a);
  }
  const steward=policy.cities&&officeRunsCities(s,pid);   // a steward who decides alone also runs the cities without a governor
  if(typeof policy.cities==='boolean')for(const t of Object.values(s.territories||{})){
    if(t.owner===pid)t.automation=!!((t.automationOverride??policy.cities)&&(steward||s.greatPeople?.[t.governorId]?.alive));
  }
}
export function createSystems() {
  return {
    validationScope: 'civilization',
    validateOrder: (order, state, pending) => validateOrder(order, state, pending),
    planAI: (snapshot, { expectedTurn }) => { const st = snapshot.state ?? snapshot; return storyOrders(st, planStatecraftAI(st, expectedTurn, planAI(st, expectedTurn))); },
    resolveOrders: (s, orders) => {const result=resolveOrders(s,orders);applyPlayerAutomationPolicy(s);return result;},
    civilizationAndCityUpdates,
    // stages that cannot change a nation's modifiers share one civMods cache (tech learned → that nation's entry is dropped)
    economyAndUpkeep: (s) => withModsCache(s, () => economyAndUpkeep(s)),
    productionAndConstruction: (s) => withModsCache(s, () => productionAndConstruction(s)),
    researchAndEraChecks: (s) => withModsCache(s, () => researchAndEraChecks(s)),
    militaryUpdates,
    diplomacyUpdates: (s) => { diplomacyUpdates(s); const r = rngOf(s); futureUpdates(s, r, news(s), { destroyCiv, spawnArmy, releaseGeneral }); resolveOrbitalEngagements(s, news(s)); advanceWonders(s, news(s)); reviewAccords(s, opinionOf, news(s)); advanceCanals(s, news(s)); advanceHistoricalEvents(s, r, news(s)); reinforceArmiesFromManpower(s, menPerUnit, army => army.owner === s.playerCivilizationId ? Math.min(0.12, (dutyActor(s,army.owner,'supply')?.skill||0)*0.02) : 0, (id, u) => repairCost(s, id, u)); saveRng(s, r); pruneFronts(s); for (const g of Object.values(s.greatPeople || {})) if (!g.alive) archiveFallenHero(s, g, yearLabel(s.calendar)); for (const a of Object.values(s.armies || {})) promoteJuniorIfGeneralLost(s, a, news(s)); updateWarDepthTurn(s); advanceCombatReadiness(s); advancePiracy(s, news(s)); advanceAiEvolution(s); dissolveLandlessNations(s); for(const rel of Object.values(s.diplomacy||{}))normalizeWarScores(rel); scoredOnce(s, () => { scoreUpdate(s); applyVictoryCheck(s, news(s)); }); },
    calendarAdvances,
    createTurnReport: (s) => { nameForces(s); return createTurnReport(s); },
  };
}

/** Build 3.1: Active AI Evolution — AI nations adopt archetype doctrines, air missions, market imports & border fortifications. */
const _ARCH_LIST_37 = ['militaristic', 'economic', 'scientific', 'diplomatic', 'religious', 'balanced'];
function advanceAiEvolution(s) {
  const incomes = withStillWorld(s, () => new Map(Object.values(s.civilizations || {}).filter(c => c.alive && !c.isPlayer && !c.isTribe && c.arms && Math.min(storeCap(s, c.id), 3000) - (s.resources[c.id]?.stone || 0) > 200 && s.research?.[c.id]?.known?.includes(MATERIALS.requires)).map(c => [c.id, realmYield(s, c.id).gold])));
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
    // a full treasury buys the materials its forces and works are waiting for
    if (known.includes(MATERIALS.requires) && civ.arms) {
      const room = Math.min(storeCap(s, id), 3000) - (st.stone || 0), income = incomes.get(id);
      if (room > 200 && income != null && st.gold > income * 12) buyMaterials(s, id, 'stone', 5 * Math.max(1, Math.min(10, Math.floor(room / (MATERIALS.lot * 5)), Math.floor((st.gold - income * 10) / 1500))), room);
    }
    // a small realm with gold and no timber or stone buys what its towns are waiting for, a third of the purse at most
    if (known.includes(MATERIALS.requires) && !civ.isTribe && (st.gold || 0) > 250) {
      const k = (st.wood || 0) < (st.stone || 0) ? 'wood' : 'stone', room = storeCap(s, id) - (st[k] || 0);
      if ((st[k] || 0) < 160) for (const lots of [8, 4, 2, 1]) if (lots * MATERIALS.lot <= room && materialsCost(s, id, k, lots) <= st.gold * .33) { buyMaterials(s, id, k, lots, room); break; }
    }
    if (known.includes('currency') && civ.shortages && (st.gold || 0) > 260) {
      for (const resId of Object.keys(civ.shortages)) {
        if ((st.gold || 0) > 260) purchaseStrategic(s, id, resId, 5);
      }
    }
    if ((s.turn || 0) % 4 === 0 && civ.capitalId && (st.gold || 0) > 220) {
      const candidates = ['laser_bunker', 'aa_nest', 'orbital_gun', 'trenches', 'star_redoubt', 'bridge_fort', 'watchtower'];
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
    combatProfile:profile,status:'active',attackerEncircled:false,defenderEncircled:false,casualtyLedger:{attacker:0,defender:0}};
  return key;
}
export function advanceBattleLab(s, domain) {
  s.turn++;
  if(domain==='orbital') { resolveOrbitalEngagements(s,news(s)); return; }
  // The exact campaign military stage: movement/withdrawal, air, land, sea, siege,
  // frontline and defensive works. No AI economic orders, research or calendar stage.
  militaryUpdates(s);
}
