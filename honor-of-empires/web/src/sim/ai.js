import { dropReady, dropTargets, dropLoss } from './dropships.js';
import { onWarRoad, restless, sittingWar } from './war_road.js';
import { aiModernizationPick, platformClassOf } from './modernization.js';
import { defendersOf, sameDefencePact } from './opening_ties.js';
import { productionFacility, airRoleProfile, navalRole } from './military_industry.js';
/**
 * AI planner (baseline §3 step 3 and §6): plans from the frozen pre-resolution snapshot and
 * returns ORDERS only — it never mutates CampaignState. Every order is pre-checked with the same
 * validateOrder() the player uses, so an AI order can never abort a turn.
 * Economy and construction come from the governor logic in production (the AI's territories are
 * always automated), so the planner focuses on research, expansion, recruitment, war and peace.
 */
import { INDUSTRIAL_DOCTRINES, isDroneUnit } from './warfare_24.js';
import { townsOf, townSlots, townSites, townLevelCap, aiTownFocus } from './towns.js';
import { breakthroughShortfall, researchPath, validateResearchPlan } from './research.js';
import { LANDMARK_BY_TID } from '../data/landmarks.js';
import { TECHS, TECH_BY_ID, UNIT_BY_ID, GOVERNMENT_BY_ID, ERA_BY_ID, FEUDAL, settleCost, DIFFICULTY, difficultyOf } from '../data/rules.js';
import { AI_ARCHETYPES } from '../data/ai_profiles.js';
import { FAITHS, FAITH_BY_ID, BRANCH_REGIONS } from '../data/faiths.js';
import { terr } from './world.js';
import { validateOrder, findPath, atWar, orderCost, committed, delegatedCommandActive } from './orders.js';
import { peopleOf, homeRegion, faithAvailable, knows, unitsStrength, unitCount, combatUnitCount, supportUnitCount, isSupportUnit, availableUnits, industrialProductionReady, hasIndustrialProduction, unitCost, isFleet, isAirGroup, canRebaseAirGroup, hasHarbor, effectiveWalls, nationStability } from './effects.js';
import { unitManpower, menOf, realmYield } from './effects.js';
import { findFleetPath, frontOf } from './orders.js';
import { zonesOf, pointOf, canalLinks, voyageTargets, canSailDeep, voyagePath, voyageRange, fleetLiftPersonnel, armyLiftPersonnel, usedLiftPersonnel, navalZoneBlocker, activeNavalFleet, isEscortFleet, isLiftFleet } from './sea.js';
import { COLONY } from '../data/rules.js';
import { pairKey, hashString, civPace, isShortGame } from './util.js';
import { aiEmpireReady } from './transform.js';
import { DOOM_TRACKS, SPACE_BODIES, MEGAPROJECTS } from '../data/future.js';
import { WONDERS } from '../data/wonders.js';
import { COUNTER } from '../data/combat.js';
import { STRATEGIC, depositsOf } from '../data/resources.js';
import { techCost, hasLaunchComplex, strikeWeapon, futureCost, COLONY_UNITS, colonyExpeditionCandidates, colonyDefensePower } from './future.js';
import { isVisibleToCiv, visibleSetForCiv } from './intelligence.js';
import { returnOptions, RETURN_UNITS, returnLandingScore } from './exile.js';
import { hasOrbitalSupremacy } from './galactic_war.js';
import { commandOdds, formationLed } from './duties.js';
import { landTaxWish } from './taxation.js';
import { activeSpyTargets } from './espionage.js';
import { victoryRace } from './victory.js';
import { adminCapacity } from './administration.js';
import { techEraAvailable } from './research.js';
import { maxArmyUnits, maxSupportUnits } from './command_structure.js';
import { peaceBudget, evaluatePeaceDeal, settlementFor } from './peace.js';
import { pickWarGoal, warGoalOf, goalHeld } from './war_goals.js';
import { willingToSettle } from './peace_policy.js';
import { temperOf } from './temperament.js';
import { garrisonForce } from './military_xp.js';
import { frontPowers, frontOutlook } from './front_ops.js';
const capitalOfAI = (s, civId) => { const c = s.civilizations[civId]; return c?.capitalId && s.territories[c.capitalId]?.owner === civId ? c.capitalId : Object.values(s.territories).find(t => t.owner === civId)?.id; };

const rel = (s, a, b) => s.diplomacy[pairKey(a, b)] || { status: 'peace', opinion: 0 };

/** Existing archetypes are stable priors, not fixed decision classes. Strategic weights
 * are derived from the campaign snapshot (no saved state or per-turn random rerolls).
 * Stable nation/culture variation is small; circumstances can move each weight within
 * a bounded range. A shortage suppresses new expansion, not defensive operations. */
export function strategicPriorities(civ, context = {}) {
  const keys = ['expansionist','commercial','religious','militarist','diplomatic','isolationist','scientific'];
  const identity = civ?.rosterId || civ?.nationId || civ?.id || 'realm';
  const culture = civ?.cultureId || 'unknown';
  const base = Object.fromEntries(keys.map(k => [k, 1 + (((hashString(`${context.seed ?? 0}|${identity}|${culture}|${k}`) >>> 0) % 1000) / 999 - 0.5) * 0.16]));
  const add = (k, v) => { base[k] += v; };
  const prior = { militaristic:'militarist', economic:'commercial', religious:'religious', diplomatic:'diplomatic', scientific:'scientific', expansionist:'expansionist', isolationist:'isolationist' }[civ?.aiArchetype];
  if (prior) add(prior, 0.55);
  add('expansionist', ((civ?.ai?.expansion ?? 0.5)-0.5)*0.55);
  add('militarist', ((civ?.ai?.aggression ?? 0.5)-0.5)*0.55);
  const gov = civ?.government;
  if (['theocracy'].includes(gov) && civ?.faith) add('religious',0.20);
  if (['military_junta','vanguard_state','despotic_empire'].includes(gov)) add('militarist',0.20);
  if (['city_state','corporate_directorate'].includes(gov)) add('commercial',0.20);
  if (['democratic_republic','constitutional_monarchy'].includes(gov)) add('diplomatic',0.16);
  const leader = { scholar:'scientific', administrator:'commercial', unifier:'diplomatic', philosopher:'scientific', zealot:'religious', warrior:'militarist' }[context.leaderTrait];
  if (leader) add(leader,0.18);
  if (civ?.faith && context.faithPriority) add('religious',0.15);
  if ((context.eraIndex ?? 0) >= 5) add('scientific',0.10);
  if (context.foodStress || context.financialStress) { add('commercial',0.28); add('isolationist',0.30); add('expansionist',-0.30); add('militarist',-0.14); }
  if (context.overextended || (civ?.stability ?? 70) < 50) { add('expansionist',-0.30); add('isolationist',0.24); add('diplomatic',0.12); }
  if (context.atWar) { add('militarist',0.24); add('expansionist',-0.12); }
  if ((civ?.warExhaustion || 0) >= 35) { add('diplomatic',0.25); add('isolationist',0.20); add('militarist',-0.20); }
  return Object.fromEntries(keys.map(k=>[k,Math.max(0.55,Math.min(1.85,base[k]))]));
}
/** Peace-time manpower budgets reflect strategy and shortages; wartime defense retains its baseline. */
export function strategicLandManpowerTarget(reserve, fielded, atWar, p, stressed=false) {
  const available=Math.max(0,Number(reserve)||0)*1000+Math.max(0,Number(fielded)||0);
  const posture=Math.max(0.65,Math.min(1.35,1+0.35*((p?.militarist??1)-1)-0.25*((p?.isolationist??1)-1)));
  return available*(atWar?0.4*Math.max(1,posture):0.1*posture*(stressed?0.65:1));
}
export function strategicResearchWeight(branch, p) {
  const w = { military:p.militarist, industry:(p.commercial+p.militarist)/2, economy:p.commercial,
    culture:(p.religious+p.diplomatic)/2, science:p.scientific, naval:(p.commercial+p.scientific)/2 }[branch] ?? 1;
  return Math.max(0.80,Math.min(1.12,1-0.20*(w-1)));
}

/** Context-sensitive government preferences; legality remains enforced by the live government registry. */
export function aiGovernmentPriority(civ, resources = {}, atWar = false, govRoll = 0.5) {
  const archetype = civ?.aiArchetype || 'balanced';
  const stability = Number.isFinite(resources.stability) ? resources.stability : (Number.isFinite(civ?.stability) ? civ.stability : 70);
  const gold = resources.gold || 0, influence = resources.influence || 0, manpower = resources.manpower || 0;
  const futurePool = govRoll < 0.34 ? ['synth_collective', 'planetary_hegemony', 'corporate_directorate'] : govRoll < 0.67 ? ['planetary_hegemony', 'democratic_republic', 'synth_collective'] : ['corporate_directorate', 'democratic_republic', 'vanguard_state'];
  const modernPool = govRoll < 0.40 ? ['democratic_republic', 'corporate_directorate', 'constitutional_monarchy'] : govRoll < 0.72 ? ['corporate_directorate', 'vanguard_state', 'democratic_republic'] : ['vanguard_state', 'military_junta', 'constitutional_monarchy'];
  const indPool = govRoll < 0.38 ? ['democratic_republic', 'constitutional_monarchy', 'absolute_monarchy'] : govRoll < 0.70 ? ['constitutional_monarchy', 'vanguard_state', 'military_junta'] : ['vanguard_state', 'military_junta', 'absolute_monarchy'];
  const renPool = govRoll < 0.35 ? ['constitutional_monarchy', 'republic', 'absolute_monarchy'] : ['absolute_monarchy', 'feudal_monarchy', 'republic'];
  const medRoll = (govRoll * 7) % 1; // decorrelated from the tradition-first threshold below
  const medPool = medRoll < 0.30 ? ['feudal_monarchy', 'monarchy'] : medRoll < 0.50 ? ['monarchy', 'despotic_empire'] : medRoll < 0.65 ? ['theocracy', 'feudal_monarchy'] : medRoll < 0.80 ? ['city_state', 'republic'] : ['republic', 'monarchy'];
  const eraPool = civ?.eraId === 'future' ? futurePool : civ?.eraId === 'modern' ? modernPool : civ?.eraId === 'industrial' ? indPool : civ?.eraId === 'renaissance' ? renPool : civ?.eraId === 'medieval' || civ?.eraId === 'iron' ? medPool : [];
  const preferences = [];
  // Nearly half of all realms follow their own era tradition before their archetype's ideal, so one archetype-favoured
  // constitution (formerly the republic) no longer takes over the whole world.
  if (govRoll >= 0.55 && !(stability < 38) && !atWar) preferences.push(...eraPool);

  if (archetype === 'religious' && civ?.faith) preferences.push('theocracy', 'feudal_monarchy');
  if (archetype === 'militaristic' || (atWar && (stability < 52 || manpower > gold * 0.35))) preferences.push('military_junta', 'vanguard_state', 'absolute_monarchy');
  if (archetype === 'economic' || gold > 900) preferences.push('corporate_directorate', 'republic', 'city_state', 'constitutional_monarchy');
  if (archetype === 'diplomatic' || (!atWar && stability >= 78)) preferences.push('democratic_republic', 'constitutional_monarchy', 'republic');
  if (archetype === 'scientific') preferences.push('synth_collective', 'democratic_republic', 'constitutional_monarchy', 'republic');
  if (archetype === 'balanced') preferences.push('republic', 'constitutional_monarchy', 'monarchy');
  if (stability < 38) preferences.push('absolute_monarchy', 'monarchy', 'feudal_monarchy');
  if (influence > 180 && civ?.faith) preferences.push('theocracy');
  if (civ?.eraId === 'future') preferences.push(...futurePool);
  if (civ?.eraId === 'modern') preferences.push(...modernPool);
  if (civ?.eraId === 'industrial') preferences.push(...indPool);
  if (civ?.eraId === 'renaissance') preferences.push(...renPool);

  return [...new Set([...preferences, 'feudal_monarchy', 'republic', 'monarchy', 'despotic_empire', 'city_state', 'chiefdom'])];
}


/** Enemy territory data available to this planner under current fog of war. */
export function knownEnemyTerritories(state, civId, enemyIds, owned) {
  return enemyIds.flatMap(enemyId => (owned.get(enemyId) || [])
    .filter(territory => isVisibleToCiv(state, civId, territory.id)));
}

/** A balanced army that answers the enemy's: fill the role furthest below its share, leaning toward counters. */
const ROLE_WEIGHT = { inf: 0.34, ranged: 0.18, spear: 0.14, cav: 0.14, lightcav: 0.06, elephant: 0.04, art: 0.1, armor: 0.22, at: 0.08, gunship: 0.05, aa: 0.04 };
/**
 * What a war minister does for the player's army: raise troops and give the garrisons that can spare them a field army.
 * The same aims and choice of troops as the computer's nations. In peace never so many that the country runs at a loss.
 * reserve: how careful the minister is with gold (1 = the usual).
 */
export function musterOrders(s, id, { reserve = 1 } = {}) {
  const st = s.resources[id], mine = Object.values(s.territories).filter(t => t.owner === id && s.cities[t.id] && !s.cities[t.id].ruins && !s.cities[t.id].siege), out = [];
  if (!st || !mine.length) return out;
  const enemies = Object.keys(s.civilizations).filter(o => o !== id && s.civilizations[o].alive && atWar(s, id, o)), war = enemies.length > 0;
  const land = Object.values(s.armies).filter(a => a.owner === id && !isFleet(a) && !isAirGroup(a));
  const men = land.reduce((n, a) => n + menOf(a.units), 0) + mine.reduce((n, t) => n + menOf(Object.fromEntries(Object.entries(s.cities[t.id].garrison || {}).filter(([u]) => u !== 'militia' && !UNIT_BY_ID[u]?.naval && !UNIT_BY_ID[u]?.air))), 0);
  const y = realmYield(s, id), spare = y.gold - y.upkeepGold, gold = (st.gold || 0) - (war ? 40 : 6 * Math.max(10, y.gold)) * reserve;
  const hungry = (st.food || 0) < 40 && y.food < (y.foodUse || 0) + (y.upkeepFood || 0);
  const roll = k => (hashString(`muster:${id}:${s.turn}:${k}`) % 1000) / 1000, late = (ERA_BY_ID[s.civilizations[id].eraId]?.index ?? 0) >= 5;
  // in war the state may live off its treasury, but not for less than about eight turns
  const canCarry = war ? spare > 0 || (st.gold || 0) > -spare * 8 : spare > 0.12 * y.gold;
  if (gold > 0 && canCarry && !hungry && (st.manpower || 0) >= 1 && (men < strategicLandManpowerTarget(st.manpower, men, war, null) || (war && power(s, id) < 1.2 * enemies.reduce((n, e) => n + knownPower(s, e, id), 0)))) {
    let units = availableUnits(s, id).filter(u => u.id !== 'militia' && !u.levy && !u.naval && !u.air && industrialProductionReady(s, id, u) && Object.keys(u.fuel || {}).every(k => (st[k] || 0) >= u.fuel[k]));
    if (late) { const recent = units.filter(u => (ERA_BY_ID[u.era || TECH_BY_ID[u.requires]?.era]?.index ?? 0) >= ERA_BY_ID[s.civilizations[id].eraId].index - 1); if (recent.length) units = recent; }
    const count = u => { let n = Math.min(late ? 8 : 4, Math.floor(st.manpower / unitManpower(u.id))); for (const [k, v] of Object.entries(unitCost(s, id, u.id))) if (v > 0) n = Math.min(n, Math.floor((k === 'gold' ? gold * (war ? 0.6 : 0.25) : (st[k] || 0) * 0.7) / v)); return n; };
    units = units.filter(u => count(u) >= 1);
    const engines = land.reduce((n, a) => n + Object.entries(a.units).reduce((k, [u, c]) => k + (UNIT_BY_ID[u]?.siege ? c : 0), 0), 0), engine = units.filter(u => u.siege && u.role !== 'inf').sort((a, b) => b.siege * b.attack - a.siege * a.attack)[0];
    const pick = war && engine && engines < 4 && roll('engines') < 0.4 ? engine : chooseUnit(s, id, units, enemies, roll);
    const wait = t => (s.production[t.id]?.queue || []).reduce((n, q) => n + (q.yearsLeft || 0), 0), where = mine.slice().sort((a, b) => wait(a) - wait(b) || b.pop - a.pop || a.id.localeCompare(b.id));
    // a full war chest arms several cities at once; the orders share the gold, the men and the materials
    const cities = war ? Math.min(4, where.length, 1 + Math.floor(gold / Math.max(100, y.gold * 3))) : 1, left = { ...st, gold: gold * (war ? 0.6 : 0.25) };
    const roles = [pick, ...units.filter(u => u !== pick && u.role !== 'support' && u.role !== 'siege').sort((a, b) => b.attack + b.defense - a.attack - a.defense)].filter(Boolean);
    for (let i = 0, k = 0; i < cities && k < roles.length; k++) {
      const u = roles[k], cost = unitCost(s, id, u.id); let n = Math.min(count(u), Math.floor(left.manpower / unitManpower(u.id)));
      for (const [r, v] of Object.entries(cost)) if (v > 0) n = Math.min(n, Math.floor((r === 'gold' ? left.gold : (left[r] || 0) * 0.7) / v));
      if (n < 1) continue;
      out.push({ type: 'recruit', territoryId: where[i].id, unitId: u.id, count: n }); i++;
      left.manpower -= n * unitManpower(u.id); for (const [r, v] of Object.entries(cost)) left[r] = (left[r] || 0) - v * n;
    }
  }
  // reserves that wait in a city take the field, and a unit or two of each kind stay as its guard
  const guard = war ? 1 : 2, cap = maxArmyUnits(s, id).cap;
  if (land.length < Math.max(2, Math.ceil(mine.length / 2)) + (war ? 2 : 0)) for (const t of mine.slice().sort((a, b) => a.id.localeCompare(b.id))) {
    let room = cap; const field = {};
    for (const [u, n] of Object.entries(s.cities[t.id].garrison || {})) if (u !== 'militia' && !UNIT_BY_ID[u]?.naval && !UNIT_BY_ID[u]?.air && !isSupportUnit(u) && n > guard && room > 0) { field[u] = Math.min(n - guard, room); room -= field[u]; }
    if (combatUnitCount(field) >= 2) { out.push({ type: 'form_army', territoryId: t.id, units: field }); break; }
  }
  return out;
}
function chooseUnit(s, id, units, enemies, jitter, idx = null) {
  if (!units.length) return null;
  // Strength alone favors expensive elite units even when an affordable regiment is better.
  const stocks = s.resources[id] || {};
  const ratings = new Map();
  const scoreUnit = u => {
    if (ratings.has(u.id)) return ratings.get(u.id);
    const costs = unitCost(s, id, u.id);
    const burden = Object.entries(costs).reduce((v,[k,n]) => v + n * (k === 'gold' ? 1 : 0.6) * (1 + Math.min(2, n / Math.max(1, stocks[k] || 0))), 0) + unitManpower(u.id) * 18;
    const score = (u.attack + u.defense) / Math.pow(Math.max(1, burden), 0.30);
    ratings.set(u.id, score); return score;
  };
  const byRole = {}; for (const u of units) if (u.role !== 'siege') { const cur = byRole[u.role]; if (!cur || scoreUnit(u) > scoreUnit(cur)) byRole[u.role] = u; }
  const mine = {}, theirs = {}; let line = 0, sup = 0;
  const myArmyList = idx ? (idx.armiesByOwner.get(id) || []) : Object.values(s.armies).filter(a => a.owner === id);
  for (const a of myArmyList) {
    for (const [u, n] of Object.entries(a.units)) { const d = UNIT_BY_ID[u]; if (!d || d.naval || d.air) continue; mine[d.role] = (mine[d.role] || 0) + n; d.role === 'support' ? sup += n : line += n; }
  }
  for (const e of enemies) {
    const eArmies = idx ? (idx.armiesByOwner.get(e) || []) : Object.values(s.armies).filter(a => a.owner === e);
    for (const a of eArmies) {
      if (!isVisibleToCiv(s, id, a.territoryId)) continue;
      for (const [u, n] of Object.entries(a.units)) { const d = UNIT_BY_ID[u]; if (!d || d.naval || d.air) continue; theirs[d.role] = (theirs[d.role] || 0) + n; }
    }
  }
  const myCities = idx ? (idx.citiesByOwner.get(id) || []) : Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === id);
  for (const c of myCities) for (const [u, n] of Object.entries(c.garrison || {})) { const d = UNIT_BY_ID[u]; if (d && !d.naval && !d.air && u !== 'militia') { mine[d.role] = (mine[d.role] || 0) + n; d.role === 'support' ? sup += n : line += n; } }
  const supCap = maxSupportUnits(s, id);
  if (byRole.support && supCap > 0 && line >= 6 && sup < Math.max(1, myArmyList.length) * supCap && sup * 6 < line && jitter('support') < 0.5) return byRole.support;
  const roles = Object.keys(byRole).filter(r => ROLE_WEIGHT[r]); if (!roles.length) return units[0];
  const doctrine=INDUSTRIAL_DOCTRINES[s.civilizations[id]?.industrialDoctrine];
  const bias=doctrine?.requires.every(t=>knows(s,id,t))?doctrine.roleBias||{}:{};
  const roleWeight=r=>ROLE_WEIGHT[r]*(bias[r]||1);
  const wsum = roles.reduce((n, r) => n + roleWeight(r), 0); const total = Math.max(1, roles.reduce((n, r) => n + (mine[r] || 0), 0));
  const tot = Object.values(theirs).reduce((a, b) => a + b, 0);
  const score = (r) => roleWeight(r) / wsum - (mine[r] || 0) / total + (tot ? Object.entries(theirs).reduce((n, [e, k]) => n + (COUNTER[r]?.[e] || 0) * k / tot, 0) * 0.5 : 0) + jitter('role' + r) * 0.05;
  return byRole[roles.sort((a, b) => score(b) - score(a))[0]];
}
function power(s, civId, idx = null) {
  let p = 0;
  const armies = idx ? (idx.armiesByOwner.get(civId) || []) : Object.values(s.armies).filter(a => a.owner === civId);
  const cities = idx ? (idx.citiesByOwner.get(civId) || []) : Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === civId);
  for (const a of armies) if (!isFleet(a) && !isAirGroup(a)) p += unitsStrength(s, civId, a.units, { attacking: true, army:a });
  for (const c of cities) p += unitsStrength(s, civId, c.garrison, { attacking: false, health: garrisonForce(c) }) * 0.5;
  return p;
}
/** What an observer can know of a nation's strength: sighted armies and garrisons in full, hidden garrisons
 *  guessed from population as militia, hidden field armies not at all. */
export function knownPower(s, civId, observerId, idx = null) {
  if (civId === observerId) return power(s, civId, idx);
  let p = 0;
  for (const a of (idx ? (idx.armiesByOwner.get(civId) || []) : Object.values(s.armies))) if (a.owner === civId && !isFleet(a) && !isAirGroup(a) && isVisibleToCiv(s, observerId, a.territoryId)) p += unitsStrength(s, civId, a.units, { attacking: true, army:a });
  for (const c of (idx ? (idx.citiesByOwner.get(civId) || []) : Object.values(s.cities))) if (s.territories[c.territoryId]?.owner === civId) p += unitsStrength(s, civId, isVisibleToCiv(s, observerId, c.territoryId) ? c.garrison : guessGarrison(s, c.territoryId), { attacking: false, health: isVisibleToCiv(s, observerId, c.territoryId) ? garrisonForce(c) : undefined }) * 0.5;
  return p;
}
const guessGarrison = (s, tid) => ({ militia: Math.max(1, Math.round((s.territories[tid]?.pop || 1) / 8)) });
/** Defence of a target as the attacker sees it. Walls are visible from afar; troops only within sight. */
/** In the age of Total War a nation begins a war only if its armies, with the reserves it would call up, could take at
 *  least one enemy territory on the border. Wars across the sea are judged by the ordinary rules. */
function canTakeGround(s, id, enemyId, mine, armiesByOwner, armiesByTerr, nerve = 1.1) {
  if (!knows(s, id, 'total_war')) return true;
  const border = [...new Set(mine.flatMap(t => terr(t.id).adj))].filter(n => s.territories[n]?.owner === enemyId);
  if (!border.length) return true;
  let force = 0;
  for (const a of armiesByOwner.get(id) || []) if (!isFleet(a) && !isAirGroup(a)) force += unitsStrength(s, id, a.units, { attacking: true, siege: true });
  for (const t of mine) {
    const troops = Object.fromEntries(Object.entries(s.cities[t.id]?.garrison || {}).filter(([u]) => UNIT_BY_ID[u] && !UNIT_BY_ID[u].naval && !UNIT_BY_ID[u].air && u !== 'militia'));
    if (combatUnitCount(troops) >= 8) force += 0.6 * unitsStrength(s, id, troops, { attacking: true, siege: true });
  }
  return border.some(n => force >= seenDefence(s, id, s.territories[n], armiesByTerr) * 1.14 * nerve);
}
function seenDefence(s, observerId, t, armiesByTerr = null) {
  const city = s.cities[t.id], seen = isVisibleToCiv(s, observerId, t.id);
  let d = unitsStrength(s, t.owner, seen ? (city?.garrison || {}) : city ? guessGarrison(s, t.id) : {}, { attacking: false, health: seen ? garrisonForce(city) : undefined, terrainId: t.id, walls: effectiveWalls(city, { era: ERA_BY_ID[s.civilizations[observerId]?.eraId]?.index ?? 0 }) });
  // The townspeople fight too, as they do when the storm comes (stormForces in systems.js). Forgetting them sent army after army to be thrown back.
  if (city && !city.ruins) d = (d + unitsStrength(s, t.owner, { militia: Math.max(1, Math.round((t.pop || 1) / 6)) }, { attacking: false }) * 0.5 + 1 + (city.level || 1)) * 1.1;
  if (seen) {
    const here = armiesByTerr ? (armiesByTerr.get(t.id) || []) : Object.values(s.armies).filter(x => x.territoryId === t.id);
    for (const x of here) if (x.owner === t.owner && !isFleet(x) && !isAirGroup(x)) d += unitsStrength(s, x.owner, x.units, { attacking: false, terrainId: t.id, army:x });
  }
  return d;
}
function acceptsPeace(s,civId,otherId,idx=null){
 return willingToSettle(s,civId,otherId,power(s,civId,idx),knownPower(s,otherId,civId,idx));
}
/** Routine delegated naval command. Preserve lift fleets for embarked-army logistics;
 * combat fleets may blockade a known enemy harbor or return to a friendly port.
 * All selected routes still pass the ordinary army_move validator. */
export function planDelegatedFleetOrder(s, fleet, enemyHarbors, ownPorts) {
  const id=fleet.owner;
  if(!isFleet(fleet)||!delegatedCommandActive(s,fleet)||!knows(s,id,'sailing'))return null;
  if(Object.values(s.activeEngagements||{}).some(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(fleet.id)))return null;
  const recovering=fleet.lowSupply||(fleet.morale??70)<40;
  // Only interrupt the commander's own blockade. Never cancel player orders or a retreat.
  if(fleet.order&&!(recovering&&fleet.order.delegatedCommand&&fleet.order.stance==='attack'))return null;
  const routes=(targets)=>targets.map(targetId=>({targetId,path:findFleetPath(s,id,fleet.territoryId,targetId)})).filter(x=>x.path).sort((a,b)=>a.path.length-b.path.length||a.targetId.localeCompare(b.targetId));
  const home=()=>routes(ownPorts.filter(t=>s.territories[t.id]?.owner===id&&hasHarbor(s,t.id)&&!s.territories[t.id].blockadedBy&&!s.cities[t.id]?.siege).map(t=>t.id))[0];
  if(recovering){
    const p=home();return p&&p.targetId!==fleet.territoryId?{type:'army_move',armyId:fleet.id,targetId:p.targetId,stance:'move'}:null;
  }
  // Healthy troop transports remain available for lift rather than blockade duty.
  if(isLiftFleet(fleet))return null;
  const targets=[...new Set(enemyHarbors.filter(t=>s.territories[t.id]?.owner&&atWar(s,id,s.territories[t.id].owner)&&hasHarbor(s,t.id)).flatMap(t=>zonesOf(t.id)))];
  const target=routes(targets)[0];
  return target?{type:'army_move',armyId:fleet.id,targetId:target.targetId,stance:'attack'}:null;
}

/** Stage actual idle lift and escorts for the next sea leg. Never issue an order
 * to a manually commanded player fleet, reserve lift twice, or claim a blocked
 * crossing is ready. The caller uses the normal movement validator for every order. */
export function coordinateVoyage(s, army, targetId, {fleets, reserved=new Map(), assigned=new Set(), emit}){
  const id=army.owner,path=findPath(s,id,army.territoryId,targetId,'attack');
  if(!path)return {ready:false,needed:false};
  const i=path.findIndex((t,j)=>j>0&&!terr(path[j-1])?.adj.includes(t));
  if(i<0)return {ready:true,needed:false};
  const from=path[i-1],to=path[i],route=voyagePath(from,to,voyageRange(s,id),canSailDeep(s,id),undefined,canalLinks(s,id));
  if(!route)return {ready:false,needed:true};
  const required=armyLiftPersonnel(army);
  const eligible=f=>f.owner===id&&activeNavalFleet(f)&&!f.order&&!assigned.has(f.id)&&!f.lowSupply&&(f.morale??70)>=40&&(!s.civilizations[id]?.isPlayer||delegatedCommandActive(s,f))&&!Object.values(s.activeEngagements||{}).some(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(f.id));
  const free=f=>fleetLiftPersonnel(f)-usedLiftPersonnel(f,s.turn)-(reserved.get(f.id)||0);
  const safe=voyagePath(from,to,voyageRange(s,id),canSailDeep(s,id),z=>!!navalZoneBlocker(s,id,z),canalLinks(s,id));
  if(!safe){
    const blocked=route.find(z=>navalZoneBlocker(s,id,z));
    if(blocked){
      const escort=fleets.filter(f=>eligible(f)&&!reserved.has(f.id)&&isEscortFleet(f)).map(f=>({f,path:findFleetPath(s,id,f.territoryId,blocked)})).filter(x=>x.path).sort((a,b)=>a.path.length-b.path.length||a.f.id.localeCompare(b.f.id))[0];
      if(escort&&emit({type:'army_move',armyId:escort.f.id,targetId:blocked,stance:'attack'}))assigned.add(escort.f.id);
    }
    return {ready:false,needed:true};
  }
  const onRoute=f=>safe.includes(f.territoryId)||zonesOf(f.territoryId).some(z=>safe.includes(z));
  const stationed=fleets.filter(f=>f.owner===id&&activeNavalFleet(f)&&!f.order&&!assigned.has(f.id)&&free(f)>=required&&onRoute(f)).sort((a,b)=>free(b)-free(a)||a.id.localeCompare(b.id))[0];
  if(stationed){reserved.set(stationed.id,(reserved.get(stationed.id)||0)+required);return {ready:true,needed:true,fleetId:stationed.id};}
  const staging=fleets.filter(f=>eligible(f)&&!reserved.has(f.id)&&free(f)>=required).map(f=>({f,path:findFleetPath(s,id,f.territoryId,safe[0])})).filter(x=>x.path).sort((a,b)=>a.path.length-b.path.length||a.f.id.localeCompare(b.f.id))[0];
  if(staging&&emit({type:'army_move',armyId:staging.f.id,targetId:safe[0],stance:'move'}))assigned.add(staging.f.id);
  return {ready:false,needed:true};
}

/** Rebase a delegated national air group only if it improves coverage of its assigned front.
 * No new aircraft, free range, or extra combat bonus: actual wings project existing air power. */
export function planDelegatedAirOrder(s,group){
  if(!isAirGroup(group)||!delegatedCommandActive(s,group)||group.order||!knows(s,group.owner,'total_war'))return null;
  const f=s.fronts?.[group.supportFrontId];
  if(!f||f.owner!==group.owner||!f.armies?.length||!atWar(s,group.owner,f.enemy))return null;
  const points=[...new Set([...(f.line||[]),...(f.enemyLine||[])])].map(terr).filter(Boolean);
  if(!points.length)return null;
  const coverage=tid=>{const p=terr(tid);if(!p)return -1;return points.reduce((sum,t)=>sum+Object.entries(group.units||{}).reduce((n,[u,count])=>n+(UNIT_BY_ID[u]?.air&&Math.hypot(t.lx-p.lx,t.ly-p.ly)<=UNIT_BY_ID[u].radius?count:0),0),0);};
  const current=coverage(group.territoryId);
  const candidates=Object.values(s.cities||{}).filter(c=>c.territoryId!==group.territoryId&&canRebaseAirGroup(s,group,c.territoryId)).map(c=>({id:c.territoryId,score:coverage(c.territoryId)})).filter(c=>c.score>current).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return candidates.length?{type:'army_move',armyId:group.id,targetId:candidates[0].id,stance:'move'}:null;
}

/** AI uses the same independent air-group formation and assignment orders as the player. */
export function planNationalAirOrders(s,id,ownTerritories,ownArmies,emit){
  if(!knows(s,id,'aviation'))return;
  const groups=ownArmies.filter(isAirGroup);
  const fronts=Object.values(s.fronts||{}).filter(f=>f.owner===id&&f.armies?.length&&atWar(s,id,f.enemy)).sort((a,b)=>a.id.localeCompare(b.id));
  const cap=Math.max(1,Math.min(4,Math.ceil(ownTerritories.length/8)));
  if(groups.length<cap&&fronts.length){
    for(const t of ownTerritories){
      const c=s.cities[t.id];if(!c||c.ruins||c.siege||groups.some(g=>g.territoryId===t.id))continue;
      const flyers=Object.entries(c.garrison||{}).filter(([u,n])=>UNIT_BY_ID[u]?.air&&n>0),ofArm=drones=>Object.fromEntries(flyers.filter(([u])=>isDroneUnit(u)===drones));
      const wings=[ofArm(false),ofArm(true)].sort((a,b)=>unitCount(b)-unitCount(a))[0];
      if(unitCount(wings)>=2&&emit({type:'form_army',territoryId:t.id,units:wings}))break;
    }
  }
  if(!knows(s,id,'total_war')||!fronts.length)return;
  for(const g of groups){
    if(g.order)continue;
    const commander=s.greatPeople?.[g.generalId];
    if(!commander?.alive||commander.civId!==id||commander.assignment!==g.id||commander.role!=='general')continue;
    if(!g.auto){emit({type:'set_army_auto',armyId:g.id,enabled:true});continue;}
    if(!fronts.some(f=>f.id===g.supportFrontId)){
      const preferred=fronts.slice().sort((a,b)=>groups.filter(x=>x.supportFrontId===a.id).length-groups.filter(x=>x.supportFrontId===b.id).length||a.id.localeCompare(b.id))[0];
      emit({type:'attach_air_group',armyId:g.id,frontId:preferred.id});continue;
    }
    const order=planDelegatedAirOrder(s,g);if(order)emit({...order,delegatedCommand:true});
  }
}

/** Exiled nations must still research, recruit and pay for a legal return. */
export function planExileOrders(s,id,expectedTurn,orders=[]){
  const civ=s.civilizations[id],ex=civ?.exile;
  if(!ex||!civ.alive)return orders;
  const colonies=(s.space?.[id]?.colonies||[]).filter(c=>c.arriveTurn<=s.turn);
  const base=colonies.find(c=>c.body===(ex.originBody||ex.capitalBody));
  const emit=(o,key)=>{
    const order={...o,civId:id,expectedTurn,orderId:'ai-exile-'+key+'-'+expectedTurn+'-'+id};
    if(validateOrder(order,s,orders)!==true)return false;
    orders.push(order);return true;
  };
  const R=s.research?.[id];
  if(R){
    const required=['orbital_mechanics','orbital_logistics',SPACE_BODIES.find(b=>b.id===base?.body)?.requires, ...RETURN_UNITS.map(u=>UNIT_BY_ID[u]?.requires),...COLONY_UNITS.slice().reverse().map(u=>UNIT_BY_ID[u]?.requires)].filter(Boolean);
    const tech=required.find(t=>!R.known.includes(t));
    if(tech&&R.current!==tech&&!(R.queue||[]).includes(tech))emit({type:'research',techId:tech,path:true},'research');
  }
  const ground=Object.values(base?.returnGround||{}).reduce((n,v)=>n+v,0);
  const desired=Math.max(2,Math.min(ex.transport||((base?.level||1)*2),(base?.level||1)*2));
  // Recover a stalled expedition through ordinary retreat/attack orders.
  // Do not overwrite an active assault or decide on behalf of a human player.
  if(ex.stage==='landed'){
    const a=s.armies?.[ex.armyId];
    if(a&&!a.order){
      if(emit({type:'rte_withdraw'},'recovery'))return orders;
      if(s.territories?.[ex.targetId]?.owner&&atWar(s,id,s.territories[ex.targetId].owner))
        emit({type:'army_move',armyId:a.id,targetId:ex.targetId,stance:'attack',fate:'occupy'},'resume');
    }
    return orders;
  }
  const opts=returnOptions(s,id).filter(o=>o.type!=='rte_cancel'&&(!(o.type==='rte_launch'||o.type==='rte_target')||ground>=desired)&&o.type!=='rte_withdraw');
  if(ex.stage==='rebuilding'&&base&&base.level<2)opts.push({type:'develop_colony',bodyId:base.body,expectedLevel:base.level});
  if(ex.stage==='preparing'){
    for(const col of colonies){
      if(col.level<2||col.militaryProject||Object.values(col.units||{}).reduce((a,b)=>a+b,0)>=col.level*2)continue;
      for(const unitId of COLONY_UNITS.slice().reverse())opts.push({type:'recruit_colony',bodyId:col.body,unitId});
    }
  }
  const priority={rte_launch:0,rte_target:1,rte_transport:2,rte_train:3,recruit_colony:4,develop_colony:1,rte_authorize:4,rte_withdraw:0};
  opts.sort((a,b)=>priority[a.type]-priority[b.type]||
    (a.type==='rte_target'&&b.type==='rte_target'?returnLandingScore(s,id,a.territoryId)-returnLandingScore(s,id,b.territoryId):
    a.type==='rte_train'&&b.type==='rte_train'?(UNIT_BY_ID[b.unitId]?.attack||0)-(UNIT_BY_ID[a.unitId]?.attack||0):0));
  for(const o of opts){
    if(o.type==='rte_target'){
      const owner=s.territories[o.territoryId]?.owner;
      if(!hasOrbitalSupremacy(s,id,owner)||(ex.targetId===o.territoryId&&ex.targetOwner===owner))continue;
    }
    if(o.type==='rte_train'&&ground>=desired)continue;
    if(emit(o,'recovery'))break;
  }
  return orders;
}

export function planAI(s, expectedTurn) {
  const orders = [];
  let seq = 0;
  const owned = new Map();
  const armiesByOwner = new Map();
  const armiesByTerr = new Map();
  const citiesByOwner = new Map();
  for (const t of Object.values(s.territories)) if (t.owner) {
    if (!owned.has(t.owner)) owned.set(t.owner, []);
    owned.get(t.owner).push(t);
  }
  // Preserve the original city iteration order when accumulating floating-point strength.
  for (const c of Object.values(s.cities)) {
    const owner = s.territories[c.territoryId]?.owner;
    if (!owner) continue;
    if (!citiesByOwner.has(owner)) citiesByOwner.set(owner, []);
    citiesByOwner.get(owner).push(c);
  }
  for (const a of Object.values(s.armies)) {
    if (!armiesByOwner.has(a.owner)) armiesByOwner.set(a.owner, []);
    armiesByOwner.get(a.owner).push(a);
    if (!armiesByTerr.has(a.territoryId)) armiesByTerr.set(a.territoryId, []);
    armiesByTerr.get(a.territoryId).push(a);
  }
  const turnIdx = { owned, armiesByOwner, armiesByTerr, citiesByOwner };
  const powers = new Map();
  const observedPowers = new Map();
  const KP = (target, observer) => {
    let byTarget = observedPowers.get(observer);
    if (!byTarget) { byTarget = new Map(); observedPowers.set(observer, byTarget); }
    if (!byTarget.has(target)) byTarget.set(target, knownPower(s, target, observer, turnIdx));
    return byTarget.get(target);
  };
  const P = (id) => { if (!powers.has(id)) powers.set(id, power(s, id, turnIdx)); return powers.get(id); };
  const pathCache = new Map();
  const cachedPath = (cid, from, to, stance) => {
    const k = `${cid}|${from}|${to}|${stance}`;
    if (!pathCache.has(k)) pathCache.set(k, findPath(s, cid, from, to, stance));
    return pathCache.get(k);
  };
  const fleetPathCache = new Map();
  const cachedFleetPath = (cid, from, to) => {
    const k = `${cid}|${from}|${to}`;
    if (!fleetPathCache.has(k)) fleetPathCache.set(k, findFleetPath(s, cid, from, to));
    return fleetPathCache.get(k);
  };
  const civs = Object.values(s.civilizations).filter(c => c.alive && !c.isPlayer).sort((a, b) => a.id.localeCompare(b.id));
  const selectedDifficulty = difficultyOf(s), story = selectedDifficulty === DIFFICULTY.Story;
  // Story protects the player, not the entire world's independent simulation.
  const D = story ? DIFFICULTY.Classic : selectedDifficulty;
  // The race for victory: every nation's best path. A nation close to winning becomes everyone's problem —
  // AI reacts to the leading nation under the same target rules regardless of controller.
  const race = victoryRace(s);
  let leaderId = null, leaderPct = 0; for (const [cid, v] of race) if (v.pct > leaderPct) { leaderPct = v.pct; leaderId = cid; }
  const alarmAt = Math.max(40, Math.min(90, 70 / D.rivalry));
  const frontRunner = leaderPct >= alarmAt && s.turn > D.grace ? leaderId : null;
  const ownerOfT = (tid) => s.territories[tid]?.owner;
  /** The victory each AI nation pursues: its temperament, else whichever path it is already closest to. */
  const goalOf = (c) => {
    const a = c.aiArchetype, late = (ERA_BY_ID[c.eraId]?.index ?? 0) >= 5;
    if (a === 'militaristic') return 'domination';
    if (a === 'scientific') return late ? 'exodus' : 'cultural';
    if (a === 'economic') return late ? 'exodus' : 'cultural';
    if (a === 'religious') return 'cultural';
    if (a === 'diplomatic') return 'diplomatic';
    const best = race.get(c.id)?.path; return best === 'ascension' || !best ? 'domination' : best;
  };

  for (const civ of civs) {
    const id = civ.id;
    const mine = owned.get(id) || [];
    if (!mine.length) {
      if(civ.exile) planExileOrders(s,id,expectedTurn,orders);
      continue;
    }
    const st = s.resources[id];
    const visible = visibleSetForCiv(s, id);
    const spyTargets = new Set(activeSpyTargets(s, id));
    const atWarNow = enemiesNow(s, id).length > 0;
    const population = mine.reduce((sum, t) => sum + (t.pop || 0), 0);
    const foodStress = (st.food || 0) < Math.max(12, population * 0.25);
    const financialStress = (st.gold || 0) < Math.max(35, mine.length * 5) || (civ.financialPressure?.stress||0)>=8 || (civ.economyStatus?.unpaid||0)>0;
    const fuelReady = u => industrialProductionReady(s,id,u) && Object.keys(u.fuel || {}).every(k => !civ.shortages?.[k] && (st[k] || 0) >= (u.fuel[k] || 0));
    const arch = AI_ARCHETYPES[civ.aiArchetype || 'balanced'] || AI_ARCHETYPES.balanced;
    const administration = adminCapacity(s,id);
    const overextended = administration.over > Math.max(2,administration.capacity*0.25);
    const leader = s.greatPeople?.[civ.leaderGpId];
    const priorities = strategicPriorities(civ,{seed:s.meta?.seed,leaderTrait:leader?.alive && leader.civId===id ? leader.trait : null,
      faithPriority:s.religion?.[id]?.stance==='orthodoxy',eraIndex:ERA_BY_ID[civ.eraId]?.index,
      atWar:atWarNow,foodStress,financialStress,overextended});
    const warMult = Math.max(0.5, Number(arch.warMult) || 1) * Math.max(0.75,Math.min(1.20,1+0.18*(priorities.militarist-1)-0.18*(priorities.isolationist-1)));
    const allyBias = (Number(arch.allyBias) || 0) + 8*(priorities.diplomatic-1);
    const wonderBias = Math.max(0.25, Number(arch.wonderBias) || 1) * (1+0.15*((priorities.religious+priorities.commercial)/2-1));
    const spaceBias = Math.max(0.25, Number(arch.spaceBias) || 1) * (1+0.18*(priorities.scientific-1));
    const goal = goalOf(civ);
    const T = civ.isTribe ? temperOf(s, '') : temperOf(s, id); // how this leader goes about it (sim/temperament.js)
    const wit = selectedDifficulty.wit ?? 1; // lower difficulties miss chances; they do not cheat
    const eraI = ERA_BY_ID[civ.eraId]?.index ?? 0;
    // Rich is what a nation of this size calls rich: six turns of its own income, or the flat sum of a great realm.
    const purse = civ.isTribe ? Infinity : Math.min(1200 * (1 + eraI), Math.max(200, 6 * realmYield(s, id).gold * civPace(s, id)));
    const rich = !civ.isTribe && (st.gold || 0) > purse;
    // Validator and cost reservations only inspect this nation's own pending orders.
    // Keep the global list for diplomacy coordination and final execution ordering.
    const ownOrders=orders.filter(o=>o.civId===id);
    const emit = (o) => {
      if (story && o.type==='diplomacy' && o.action==='declare_war' && s.civilizations[o.targetCivId]?.isPlayer) {
        const target=o.targetCivId;
        if (expectedTurn <= DIFFICULTY.Story.grace || jitter('story-war:'+target) >= 0.55) return false;
        if (Object.values(s.civilizations).some(other=>other.alive && other.id!==id && other.id!==target && atWar(s,other.id,target)) || orders.some(q=>q.civId!==id&&q.type==='diplomacy'&&q.action==='declare_war'&&q.targetCivId===target)) return false;
      }
      // On Classic a third nation waits its turn; the two higher levels show no such manners.
      if (selectedDifficulty === DIFFICULTY.Classic && o.type === 'diplomacy' && o.action === 'declare_war' && s.civilizations[o.targetCivId]?.isPlayer && Object.values(s.civilizations).filter(x => x.alive && x.id !== o.targetCivId && atWar(s, x.id, o.targetCivId)).length + orders.filter(q => q.type === 'diplomacy' && q.action === 'declare_war' && q.targetCivId === o.targetCivId).length >= 2) return false;
      if(o.type==='diplomacy'&&o.action==='declare_war'){
        if(!restless(s,id,o.targetCivId))return false;
        // A planned offensive requires supplies, domestic capacity and a usable field force.
        // Existing wars, defending allies and peace offers remain unaffected.
        const fieldForce=(armiesByOwner.get(id)||[]).some(a=>!isFleet(a)&&!isAirGroup(a)&&!a.lowSupply&&combatUnitCount(a.units)>0);
        if(foodStress||financialStress||overextended&&T.odds<2||(civ.warExhaustion||0)>=T.tired||!fieldForce)return false;
        if(!canTakeGround(s,id,o.targetCivId,mine,armiesByOwner,armiesByTerr,T.attack))return false;
        if(!o.warGoal){const g=pickWarGoal(s,id,o.targetCivId);o={...o,warGoal:g.id,goalTarget:g.target};}
      }
      const order = { orderId: `ai-${expectedTurn}-${id}-${String(seq++).padStart(4, '0')}`, expectedTurn, civId: id, ...o };
      if (validateOrder(order, s, ownOrders) === true) { orders.push(order); ownOrders.push(order); return true; }
      return false;
    };
    const jitter = (k) => (hashString(`${id}:${expectedTurn}:${k}`) % 1000) / 1000;
    // In peace a realm in persistent arrears may stand down an idle formation. Never
    // force this on the player or disband an engaged army; the usual validator applies.
    if(!atWarNow&&(civ.economyMissedTurns||0)>=3){const idle=(armiesByOwner.get(id)||[]).filter(a=>!a.order&&s.territories[a.territoryId]?.owner===id);if(idle.length>1)emit({type:'disband',armyId:idle.sort((a,b)=>unitCount(a.units)-unitCount(b.units))[0].id});}
    // A single national factory unlocks advanced equipment; pursue one through normal paid construction.
    if (!civ.isTribe && knows(s,id,'industrialization') && !hasIndustrialProduction(s,id) && !financialStress && !foodStress && !mine.some(t=>(s.production[t.id]?.queue||[]).some(q=>q.kind==='building'&&['factory','nanoforge'].includes(q.id)))) {
      const sites=mine.filter(t=>s.cities[t.id]&&!s.cities[t.id].ruins&&!s.cities[t.id].siege).sort((a,b)=>Number(b.id===civ.capitalId)-Number(a.id===civ.capitalId)||b.pop-a.pop||a.id.localeCompare(b.id));
      for(const t of sites){if(emit({type:'build',territoryId:t.id,buildingId:'factory'}))break;}
    }

    // research
    const R = s.research[id];
    if (!R.current) {
      const avail = TECHS.filter(t => !t.locked && techEraAvailable(s, id, t.id) && !R.known.includes(t.id) && t.requires.every(x => R.known.includes(x)) && !breakthroughShortfall(s, id, t.id));
      if (avail.length) {
        // Future Era: doomsday technology grows less tempting as the Clock nears midnight; counters more urgent once others hold the threat
        const clock = s.doomsday?.clock || 0;
        const threat = (track) => (s.doomsday?.clock || 0) >= 30 || [...spyTargets].some(o => o !== id && s.civilizations[o]?.alive && DOOM_TRACKS[track].techs.some(t => s.research[o]?.known.includes(t)));
        const fw = (t) => t.doomsday ? (1.1 + clock / 30) * (civ.isMachine ? 0.5 : 1.3 - civ.ai.aggression * 0.6) : t.counter ? (threat(t.counter) ? 0.6 + Math.max(0, civ.ai.aggression - 0.5) * 1.6 : 1.1) : t.repeatable ? 1.6 : 1;
        const archW = (t) => (arch.techBranches.includes(t.branch) ? 0.65 : 1.05) * (arch.victoryGoal === 'exodus' && (t.era === 'modern' || t.era === 'future') && (t.branch === 'science' || t.branch === 'naval') ? 0.72 : 1);
        // Doctrine research values fielded forces and strategy, not just its RP price.
        const roles = {}; let strength = 0, sea = 0, air = 0;
        if (avail.some(t => t.doctrine)) for (const army of armiesByOwner.get(id) || []) {
          for (const [unitId, count] of Object.entries(army.units || {})) {
            const u = UNIT_BY_ID[unitId]; if (!u || count <= 0) continue;
            const power = count * Math.max(1, (u.attack || 0) + (u.defense || 0));
            strength += power; roles[u.role] = (roles[u.role] || 0) + power;
            if (u.naval) sea += power; if (u.air) air += power;
          }
        }
        const doctrineWeight = t => {
          if (!t.doctrine) return 1;
          const e = t.effects || {}, total = Math.max(1, strength);
          let benefit = 0;
          for (const [k,v] of Object.entries(e)) if (k.startsWith('role_')) benefit += Math.max(0,v) * (roles[k.slice(5)] || 0) / total;
          const coastalShare = mine.filter(tile => terr(tile.id)?.coastal).length / Math.max(1,mine.length);
          benefit += (e.navalPct || 0) * Math.max(sea / total, coastalShare * 0.6);
          benefit += (e.airPct || 0) * air / total;
          benefit += (e.attackPct || 0) * civ.ai.aggression + (e.defensePct || 0) * (1 - civ.ai.aggression);
          if (goal === 'exodus') benefit += (e.spacePct || 0) + (e.researchPct || 0);
          if (financialStress) benefit += Math.max(0,-(e.upkeepPct || 0));
          if (atWarNow) benefit += (e.manpowerPct || 0) * 0.5 + Math.max(0,-(e.warExhaustionPct || 0)) * 0.4;
          return Math.max(0.65, 1.12 - benefit * 0.035);
        };
        const w = (t) => techCost(s, id, t) * (t.breakthrough ? 0.45 : 1) * archW(t) * strategicResearchWeight(t.branch,priorities) * (t.branch === 'military' ? 1.2 - civ.ai.aggression * 0.5 : 1) * fw(t) * doctrineWeight(t) * (0.8 + jitter(t.id) * 0.4);
        const wt = new Map(avail.map(t => [t.id, w(t)])); // score once, then sort
        avail.sort((a, b) => wt.get(a.id) - wt.get(b.id));
        // Queue a legal breakthrough route in Short; the same orders and prerequisites
        // are available to the player. Fall back to the existing strategic pick if blocked.
        const goalTech = isShortGame(s) && TECHS.find(t=>t.era===civ.eraId && t.breakthrough && t.advancesTo && !R.known.includes(t.id));
        if (!goalTech || !validateResearchPlan(s,id,goalTech.id,researchPath(s,id,goalTech.id)) || !emit({type:'research',techId:goalTech.id,path:true})) emit({ type: 'research', techId: avail[0].id });
      }
    }
    // Respond to shortages without imposing indiscriminate tax increases.
    if (!civ.isTribe) {
      const tax = civ.taxRate ?? 50, stability = nationStability(s, id);
      const reserve = (st.gold || 0) / Math.max(1, mine.length);
      // Wartime and expansion need revenue; prosperous and unstable realms buy calm.
      const desired = landTaxWish({ stability, stress: financialStress, atWar: atWarNow, perProvince: reserve, militaristic: civ.aiArchetype === 'militaristic' });
      const target = tax + Math.max(-5, Math.min(5, desired - tax));
      if (target !== tax) emit({ type: 'set_tax', rate: target });
    }
    // government (Build 2.4: AI adopts era-appropriate governments across all 8 eras)
    if (!civ.isTribe) {
      // Stable per nation and era: a nation keeps one constitutional leaning instead of re-rolling it every turn.
      const govRoll = (hashString(`${civ.rosterId || id}:${civ.eraId}:gov-pref`) % 1000) / 1000;
      const priority = aiGovernmentPriority(civ, { ...st, stability: nationStability(s, id) }, enemiesNow(s, id).length > 0, govRoll);
      const ownedCount = mine.length;
      const legal = priority.filter(g => {
        const G = GOVERNMENT_BY_ID[g];
        if (!G) return false;
        if (G.requires && !knows(s, id, G.requires)) return false;
        if (!G.eras.includes(civ.eraId)) return false;
        if (G.minTerritories && ownedCount < G.minTerritories) return false;
        return true;
      });
      const best = legal[0];
      // Hysteresis: a government that is still among the nation's top three legal choices is kept, so a passing war
      // or a dip in stability no longer makes the AI change its constitution every five turns.
      // One constitution an age: having chosen (or having opened a historical start with its own), a nation is governed
      // that way until the next age, unless its form is no longer known to the age or the realm is falling apart.
      const chosen = civ.governmentEra === civ.eraId && GOVERNMENT_BY_ID[civ.government]?.eras?.includes(civ.eraId);
      const crisis = nationStability(s, id) < 30 && s.turn - (civ.lastGovernmentChangeTurn ?? -999) >= 20;
      const settled = chosen ? !crisis : legal.slice(0, 3).includes(civ.government);
      if (best && !settled && civ.government !== best && !(civ.government === 'republic' && ['feudal_monarchy', 'monarchy', 'chiefdom'].includes(best))) {
        emit({ type: 'set_government', govId: best });
      }
    }
    // Medieval: a state faith — the neighbours' faith if they share one, else the region's tradition
    // Faith (Core Build 0.10): the state follows its people — the organised faith most of its land holds —
    // else the best of its own region's traditions; faiths divide along regional lines; newer faiths win converts.
    if (!civ.isTribe && knows(s, id, 'polytheism') && (!civ.faith || jitter('faith') < 0.06)) {
      const home = homeRegion(s, civ);
      const avail = FAITHS.filter(f => faithAvailable(s, id, f.id) === true);
      const share = {}; for (const t of mine) if (t.faith) share[t.faith] = (share[t.faith] || 0) + 1 / mine.length;
      const era = ERA_BY_ID[civ.eraId]?.index ?? 0;
      const zeal = (f) => (f.missionary || f.effects?.conversion) && era >= 3 ? 1.5 : 0; // the appeal of the universal faiths from the Middle Ages
      const score = (f) => f.pref + (f.origin.includes(home) ? 1 : 0) + (share[f.id] || 0) * (f.folk ? 1 : 3) + (f.folk ? -1 : 0) + zeal(f) - (f.family === 'pagan' && era >= 3 ? 1 : 0);
      const kids = avail.filter(f => f.parent && f.parent === civ.faith);
      if (!civ.faith) { const best = avail.sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0]; if (best) emit({ type: 'set_faith', faithId: best.id }); }
      else if (kids.length && st.influence > 80) {
        // a schism or reformation: the region's branch, else the neighbours', else the first
        const pick = kids.find(f => BRANCH_REGIONS[f.id]?.includes(home)) ?? kids.find(f => share[f.id] > 0.3) ?? (kids.some(f => f.id === 'REL_PROTESTANT') && jitter('reformation') > 0.35 ? null : kids.sort((a, b) => b.pref - a.pref || a.id.localeCompare(b.id))[0]);
        if (pick && jitter('schism') < 0.5) emit({ type: 'set_faith', faithId: pick.id });
      } else if (st.influence > 120) {
        const cur = FAITH_BY_ID[civ.faith]; const best = avail.filter(f => f.id !== civ.faith && !f.parent).sort((a, b) => score(b) - score(a))[0];
        // kings of the old ways are won over by an organised faith that has reached them; others convert only for a clearly better fit
        // …and any ruler follows once most of the people have converted
        const peoples = avail.find(f => f.id !== civ.faith && !f.folk && (share[f.id] || 0) >= 0.55);
        if (peoples && jitter('follow') < 0.4) emit({ type: 'set_faith', faithId: peoples.id });
        else if (best && (cur?.folk ? score(best) >= 2 : score(best) >= score(cur) + 1.5) && jitter('convert') < (cur?.folk ? 0.35 : 0.2)) emit({ type: 'set_faith', faithId: best.id });
      }
    }
    if (aiEmpireReady(s, id)) emit({ type: 'transform', nodeId: 'ai_empire' });
    // influence: integrate conquests, then statecraft when rich
    for (const t of mine) if ((t.integration ?? 100) < 70 && st.influence > 40) { emit({ type: 'integrate', territoryId: t.id }); break; }
    if (!civ.isTribe && st.influence > 120) {
      if (enemiesNow(s, id).length) emit({ type: 'decision', decisionId: 'war_council' }) || emit({ type: 'decision', decisionId: 'call_levies' });
      else emit({ type: 'decision', decisionId: jitter('dec') < 0.5 ? 'patronage' : 'public_works' }) || emit({ type: 'decision', decisionId: 'festival' });
    }
    // expansion into empty land
    const settles = 1;
    // in a dated world a people of twenty thousand does not fill a continent: small nations send out settlers rarely
    const settlers = s.realEconomy?.year < 1800 ? Math.max(0.12, Math.min(1, peopleOf(s, id) / 2500)) : 1;
    const sc = settleCost(mine.length, administration.capacity);
    if (!foodStress && !financialStress && st.influence >= sc.influence + 4 && st.gold >= sc.gold + 15 && jitter('settle') < settlers * Math.min(0.90,(0.35 + civ.ai.expansion * 0.4)*(1+0.25*(priorities.expansionist-1))/(1+administration.over/Math.max(1,administration.capacity)))) {
      const cands = new Map();
      for (const t of mine) for (const n of terr(t.id).adj) { const nt = s.territories[n]; if (!nt.owner) cands.set(n, (nt.pop + 1) * terr(n).fertility * (LANDMARK_BY_TID.has(n) ? 1.5 : 1)); }   // natural landmarks are prized
      const ranked = [...cands].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      let k = 0;
      for (const [tid] of ranked) { if (k >= settles) break; if (emit({ type: 'settle', territoryId: tid })) k++; }
    }

    // satellite towns along the roads: found one where the city can support it, else grow one (5 Dec 2026)
    if (!civ.isTribe && st.gold > 60 && jitter('town') < Math.min(0.75,(0.3 + (civ.ai.expansion || 0) * 0.3)*(1+0.18*(priorities.commercial-1)+0.10*(priorities.scientific-1)))) {
      const towned = mine.filter(t => townsOf(s, t.id).length < townSlots(s, t.id) && !s.cities[t.id]?.siege).sort((a, b) => b.pop - a.pop || a.id.localeCompare(b.id));
      let done = false;
      for (const t of towned.slice(0, 4)) {
        const used = new Set(townsOf(s, t.id).map(x => x.site));
        const site = townSites(t.id).findIndex((_, i) => !used.has(i));
        if (site >= 0 && emit({ type: 'found_town', territoryId: t.id, site, focus: foodStress ? 'farming' : financialStress ? 'trade' : aiTownFocus(s, civ, t.id, site) })) { done = true; break; }
      }
      if (!done) for (const t of mine) { const tw = townsOf(s, t.id).find(x => x.level < townLevelCap(s, t.id)); if (tw && emit({ type: 'upgrade_town', territoryId: t.id, site: tw.site })) break; }
    }

    // One affordable national refit per turn; preserve twice its price in the treasury.
    if (!civ.isTribe && eraI>=5 && (atWarNow||rich) && !foodStress && !financialStress) {
      const fielded={};
      const mark=units=>{for(const [uid,n] of Object.entries(units||{})){const cls=platformClassOf(UNIT_BY_ID[uid]);if(n>0&&cls)fielded[cls]=true;}};
      for(const a of armiesByOwner.get(id)||[])mark(a.units);
      for(const t of mine)mark(s.cities[t.id]?.garrison);
      fielded.space=knows(s,id,'satellite_recon');
      const reserved=committed(s,id,ownOrders);
      const available=Object.fromEntries(Object.entries(st).map(([k,v])=>[k,Math.max(0,v-(reserved[k]||0))]));
      const refit=aiModernizationPick(s,id,fielded,available);
      if(refit)emit({type:'modernize',refitId:refit.id});
    }
    // recruitment: keep an army proportional to population, threat and temperament
    const pop = mine.reduce((n, t) => n + t.pop, 0);
    const enemies = Object.keys(s.civilizations).filter(o => o !== id && s.civilizations[o].alive && atWar(s, id, o));
    // A large economy keeps large standing forces in peace too, for as long as they cost less than a sixth of its income.
    const books = (civ.arms?.own || 0) >= 0.1 ? realmYield(s, id) : { gold: 0, upkeepGold: 0 }, defence = books.upkeepGold - (books.developmentGold || 0) - (books.programmeGold || 0) - (books.servicesGold || 0);
    const standing = (civ.arms?.own || 0) >= 0.1 && !foodStress && !financialStress && defence < books.gold * (0.12 + 0.1 * (civ.ai.aggression || 0));
    const threat = enemies.reduce((n, e) => n + KP(e, id), 0);
    const desired = (pop * 0.12 * (0.6 + civ.ai.aggression) * D.aiArmy * T.army + threat * 0.6) * warMult * (1 + Math.min(1.8, 0.6 * (st.gold || 0) / purse)) * (goal === 'domination' ? 1.2 : 1);
    // Build 1.1: armies also follow manpower, so late-era nations field corps and fronts, not a handful of divisions
    // Naval and air personnel cannot satisfy the land force readiness target.
    const menNow = (armiesByOwner.get(id) || []).filter(a=>!isFleet(a)&&!isAirGroup(a)).reduce((n, a) => n + menOf(a.units), 0);
    const wantMen = strategicLandManpowerTarget(st.manpower,menNow,enemies.length>0,priorities,foodStress||financialStress) * (civ.ai.aggression >= 0.72 && !enemies.length ? 2 : 1) * T.army; // a conqueror keeps a standing army
    const lateEra = (ERA_BY_ID[civ.eraId]?.index ?? 0) >= 5;
    if ((P(id) < desired || menNow < wantMen || (standing && jitter('standing') < 0.5)) && st.gold > 35 && st.manpower >= 1 && (atWarNow || (!foodStress && !financialStress))) {
      let units = availableUnits(s, id).filter(u => u.id !== 'militia' && !u.naval && !u.air && fuelReady(u));
      // from the Industrial Age no nation raises troops more than one age old, unless it is at war and has nothing else
      if (lateEra) { const recent = units.filter(u => (ERA_BY_ID[u.era || TECH_BY_ID[u.requires]?.era]?.index ?? 0) >= ERA_BY_ID[civ.eraId].index - 1); if (recent.length || !enemies.length) units = recent; }
      let pick = chooseUnit(s, id, units.filter(u => !u.levy), enemies, jitter, turnIdx);
      // facing walls: bring siege engines
      if (enemies.length && knows(s, id, 'siege_craft') && jitter('engines') < 0.5) {
        const walledFoes = enemies.some(e => (citiesByOwner.get(e) || []).some(c => visible.has(c.territoryId) && c.walls));
        const engines = (armiesByOwner.get(id) || []).reduce((n, a) => n + Object.entries(a.units).reduce((k, [u, c]) => k + (UNIT_BY_ID[u]?.siege ? c : 0), 0), 0);
        const engine = units.filter(u => u.siege && u.role !== 'inf').sort((a, b) => b.siege * b.attack - a.siege * a.attack)[0];
        if (walledFoes && engines < 4 && engine) pick = engine;
      }
      // Build 1.1: recruit where the production queue is shortest, so troops do not wait behind long building projects
      const qLen = (tid) => (s.production[tid]?.queue || []).reduce((n, q) => n + (q.yearsLeft || 0), 0);
      const where = mine.filter(t => s.cities[t.id] && !s.cities[t.id].ruins && !s.cities[t.id].siege).sort((a, b) => qLen(a.id) - qLen(b.id) || (s.cities[b.id]?.buildings.includes('barracks') ? 1 : 0) - (s.cities[a.id]?.buildings.includes('barracks') ? 1 : 0) || b.pop - a.pop)[0];
      // size the order by every resource it needs (sizing by gold alone silently failed every unit that costs stone)
      const afford = (u) => { const c = unitCost(s, id, u.id); let n = Math.min((rich ? 8 : 4) * (lateEra ? 2 : 1), Math.floor(st.manpower / unitManpower(u.id))); for (const [k, v] of Object.entries(c)) if (v > 0) n = Math.min(n, Math.floor((st[k] || 0) * (k === 'gold' ? (lateEra && enemies.length ? 0.8 : 0.5) : 0.8) / v)); return n; };
      if (pick && afford(pick) < 1) pick = chooseUnit(s, id, units.filter(u => !u.levy && afford(u) >= 1), enemies, jitter, turnIdx);
      if (where && pick && afford(pick) >= 1) emit({ type: 'recruit', territoryId: where.id, unitId: pick.id, count: afford(pick) });
      if ((rich || (lateEra && enemies.length)) && pick) { const second = mine.filter(t => t.id !== where?.id && s.cities[t.id] && !s.cities[t.id].ruins && !s.cities[t.id].siege).sort((a, b) => qLen(a.id) - qLen(b.id))[0]; if (second && afford(pick) >= 1) emit({ type: 'recruit', territoryId: second.id, unitId: pick.id, count: afford(pick) }); }
    }
    // one army of a Future nation at war is given its own dropships
    if (enemies.length && knows(s, id, 'drop_doctrine') && !financialStress) {
      const ship = knows(s, id, 'global_lift') ? 'dropship_heavy' : 'dropship_assault', have = n => (n?.dropship_heavy || 0) + (n?.dropship_assault || 0);
      const fleet = (armiesByOwner.get(id) || []).reduce((n, a) => n + have(a.units), 0) + mine.reduce((n, t) => n + have(s.cities[t.id]?.garrison) + (s.production[t.id]?.queue || []).filter(q => /^dropship/.test(q.id)).length, 0);
      if (fleet < 3) emit({ type: 'recruit', territoryId: civ.capitalId, unitId: ship, count: 1 });
    }
    // turn garrisons into field armies (keep a small garrison; respect separate combat and support caps)
    const myArmiesNow = (armiesByOwner.get(id) || []).filter(a => !isFleet(a)&&!isAirGroup(a));
    // Amphibious support is planned from the same snapshot as land orders. A transport
    // fleet must be on the actual sea-zone route and have enough lift for the whole army.
    const ports = knows(s, id, 'sailing') ? mine.filter(t => hasHarbor(s, t.id) && !s.cities[t.id]?.siege) : [];
    if(enemies.length&&knows(s,id,'industrialization')&&!financialStress&&ports.length&&!ports.some(t=>s.cities[t.id]?.buildings?.some(b=>['factory','nanoforge','naval_dockyard'].includes(b))||(s.production[t.id]?.queue||[]).some(q=>q.id==='naval_dockyard')))emit({type:'build',territoryId:ports[0].id,buildingId:'naval_dockyard'});
    const navalAvail = knows(s, id, 'sailing') ? availableUnits(s, id).filter(u => u.naval && !u.levy && fuelReady(u)).sort((a, b) => (b.attack + b.defense) - (a.attack + a.defense)) : [];
    const bestShip = navalAvail.find(u=>!u.dedicatedTransport);
    const fleets = (armiesByOwner.get(id) || []).filter(isFleet);
    const transportDemandByPort = new Map();
    const reservedTransportFleetIds = new Set();
    const reservedTransportLift = new Map();
    const aiVoyageRange = knows(s, id, 'sailing') ? voyageRange(s, id) : 0;
    const aiDeepWater = canSailDeep(s, id);
    const armyCap = maxArmyUnits(s, id).cap;
    const supCap = maxSupportUnits(s, id);
    const groundIn = t => Object.entries(s.cities[t.id]?.garrison || {}).reduce((n, [u, c]) => n + (u === 'militia' || UNIT_BY_ID[u]?.naval || UNIT_BY_ID[u]?.air || isSupportUnit(u) ? 0 : c), 0);
    // Barracks full of idle regiments become another army instead of sitting out the war.
    const barracks = mine.reduce((n, t) => n + groundIn(t), 0);
    const maxArmies = Math.max(1, Math.ceil(mine.length / 4)) + (rich ? 1 : 0) + (enemies.length ? Math.min(3, Math.floor(barracks / (armyCap * 2))) : 0);
    // With Total War known, a nation at war also sends the reserves of its great garrisons to the front, up to three
    // more armies, and keeps a home guard of two in five. Before, a capital could sit on forty units while five fought.
    const mobilised = enemies.length > 0 && knows(s, id, 'total_war') && !civ.isTribe;
    for (const t of mine) {
      const g = s.cities[t.id]?.garrison || {};
      const field = {};
      const reserve = mobilised && groundIn(t) >= 8 && !s.cities[t.id]?.siege;
      let room = reserve ? Math.min(armyCap, Math.floor(groundIn(t) * 0.6)) : armyCap, supRoom = supCap;
      for (const [u, n] of Object.entries(g)) {
        if (u === 'militia' || UNIT_BY_ID[u]?.naval || UNIT_BY_ID[u]?.air) continue;
        if (isSupportUnit(u)) {
          if (n > 0 && supRoom > 0) { const take = Math.min(n, supRoom); field[u] = take; supRoom -= take; }
        } else if (n > 1 && room > 0) {
          const take = Math.min(n - 1, room); field[u] = take; room -= take;
        }
      }
      if (combatUnitCount(field) < 2) continue;
      const here = myArmiesNow.find(a => a.territoryId === t.id);
      if ((!here || reserve) && myArmiesNow.length < maxArmies + (reserve ? 3 : 0)) { if (emit({ type: 'form_army', territoryId: t.id, units: field })) break; }
    }
    // Armies at home fill their ranks from the garrison, and leave a guard: larger in peace, smaller for a leader who gambles.
    for (const a of myArmiesNow) {
      const c = s.cities[a.territoryId]; if (a.order || a.levyUntil || civ.isTribe || !c || c.ruins || c.siege || s.territories[a.territoryId]?.owner !== id) continue;
      let room = armyCap - combatUnitCount(a.units), spare = groundIn({ id: a.territoryId }); if (room < 1 || spare < 2) continue;
      spare = Math.floor(spare * Math.max(.3, Math.min(.75, (enemies.length ? .65 : .4) / Math.max(.7, T.attack))) * wit);
      const pool = Object.entries(c.garrison).filter(([u, n]) => n > 0 && u !== 'militia' && UNIT_BY_ID[u] && !UNIT_BY_ID[u].naval && !UNIT_BY_ID[u].air && !UNIT_BY_ID[u].levy && !isSupportUnit(u)).sort((x, y) => UNIT_BY_ID[y[0]].attack - UNIT_BY_ID[x[0]].attack || x[0].localeCompare(y[0]));
      for (const [u, n] of pool) { const take = Math.min(n, room, spare); if (take < 1) break; if (emit({ type: 'reinforce_army', armyId: a.id, unitId: u, count: take })) { room -= take; spare -= take; } }
    }
    // armies sharing a territory join up when combined combat & support stay within tech caps
    const seenAt = new Map();
    for (const a of [...myArmiesNow].sort((x, y) => x.id.localeCompare(y.id))) {
      if (a.order) continue;
      const into = seenAt.get(a.territoryId);
      if (into && !a.levyUntil && !s.armies[into].levyUntil && combatUnitCount(a.units) + combatUnitCount(s.armies[into].units) <= armyCap && supportUnitCount(a.units) + supportUnitCount(s.armies[into].units) <= supCap) emit({ type: 'merge_armies', armyId: a.id, intoArmyId: into }); else if (!into) seenAt.set(a.territoryId, a.id);
    }

    // war and peace
    // Industrial: ordinary single front; additional sectors only for large wars with reserves
    if (frontPowers(s, id).fronts) {
      // A front needs a border. Armies told off against an enemy across the sea stood idle for the whole war while the
      // neighbor marched in; they stay free now, and sail when there is a landing to make.
      const facing = enemies.filter(e => mine.some(t => terr(t.id).adj.some(n => s.territories[n]?.owner === e)));
      const groupsOf = e => Object.values(s.fronts || {}).filter(x => x.owner === id && x.enemy === e);
      // One staff plan for the whole country. Every front used to claim the same first armies, so only one ever opened.
      // Now each border gets its part of the army: by the enemy's strength and the length of the line, and half as much
      // again for the enemy that can be knocked out first.
      const plan = new Map(facing.map(e => [e, []]));
      if (facing.length) {
        const free = (armiesByOwner.get(id) || []).filter(a => !isFleet(a) && !isAirGroup(a) && !frontOf(s, a.id) && !a.levyUntil);
        const line = new Map(facing.map(e => [e, mine.filter(t => terr(t.id).adj.some(n => s.territories[n]?.owner === e))]));
        const first = facing.filter(e => KP(e, id) < P(id) * .9).sort((x, y) => Number(warGoalOf(rel(s, id, y))?.by === id) - Number(warGoalOf(rel(s, id, x))?.by === id) || KP(x, id) - KP(y, id) || x.localeCompare(y))[0];
        const weight = new Map(facing.map(e => [e, Math.sqrt(Math.min(KP(e, id), P(id) * 2) + 1) * Math.sqrt(line.get(e).length) * (e === first ? 1.5 : 1)]));
        const all = [...weight.values()].reduce((n, w) => n + w, 0), size = a => Math.max(1, combatUnitCount(a.units));
        const has = new Map(facing.map(e => [e, groupsOf(e).reduce((n, f) => n + f.armies.reduce((k, x) => k + (s.armies[x] ? size(s.armies[x]) : 0), 0), 0)]));
        const total = free.reduce((n, a) => n + size(a), 0) + [...has.values()].reduce((n, x) => n + x, 0);
        const away = (a, e) => Math.min(...line.get(e).map(t => Math.hypot(terr(t.id).lx - terr(a.territoryId).lx, terr(t.id).ly - terr(a.territoryId).ly)));
        for (const a of free.slice().sort((x, y) => size(y) - size(x) || x.id.localeCompare(y.id))) {
          const lack = e => (total * weight.get(e) / all - has.get(e)) / (1 + away(a, e) / 90);
          const e = facing.slice().sort((x, y) => lack(y) - lack(x) || x.localeCompare(y))[0];
          plan.get(e).push(a); has.set(e, has.get(e) + size(a));
        }
        // A border nobody holds: the best manned front sends its nearest army.
        const open = facing.find(e => !has.get(e));
        if (open) {
          const rich = facing.flatMap(groupsOf).filter(f => f.armies.length > 2).sort((x, y) => y.armies.length - x.armies.length || String(x.id).localeCompare(String(y.id)))[0];
          const sent = rich?.armies.map(x => s.armies[x]).filter(a => a && !a.order).sort((x, y) => away(x, open) - away(y, open) || x.id.localeCompare(y.id))[0];
          if (sent) emit({ type: 'set_front', frontId: rich.id, removeArmyIds: [sent.id] });
        }
      }
      for (const e of enemies) {
        const groups = groupsOf(e);
        if (!facing.includes(e)) { for (const f of groups) emit({ type: 'disband_front', frontId: f.id }); continue; }
        // An army group attacks only where the odds are good, so a nation goes over to the attack when it is the
        // stronger side or when the war is its own; with narrower odds it masses everything on one breakthrough.
        const ratio = P(id) / Math.max(1, KP(e, id)), mineWar = warGoalOf(rel(s, id, e))?.by === id;
        const want = !knows(s,id,'total_war') || sittingWar(s, id, e) ? 'hold' : ratio > 1.35 ? 'advance' : ratio > 1.05 || (mineWar && ratio > 0.8) ? 'spearhead' : 'hold';
        // Armies raised or freed since the front was opened join it; before, they stood idle at home and most
        // attacks never had the strength to begin. A second sector is a choice for large wars only.
        let joining = plan.get(e);
        if (groups.length && groups.length < 3 && knows(s, id, 'total_war') && joining.length >= 3 && groups.reduce((n, f) => n + f.armies.length, 0) >= 8) {
          if (emit({ type: 'create_front', enemyCivId: e, armyIds: joining.map(a => a.id), stance: want })) joining = [];
        }
        const weakest = groups.slice().sort((x, y) => x.armies.length - y.armies.length || String(x.id).localeCompare(String(y.id)))[0];
        for (const f of groups) {
          const add = f === weakest ? joining.map(a => a.id) : [];
          // weaker as a nation, but stronger here: a badly held border is attacked all the same
          const stance = want === 'hold' && !sittingWar(s, id, e) && knows(s, id, 'total_war') && frontOutlook(s, f, Object.values(s.fronts)).odds === 'strong' ? 'advance' : want;
          if (f.stance !== stance || add.length) emit({ type: 'set_front', frontId: f.id, ...(f.stance !== stance ? { stance } : {}), ...(add.length ? { addArmyIds: add } : {}) });
        }
        if (!groups.length && joining.length) emit({ type: 'create_front', enemyCivId: e, armyIds: joining.map(a => a.id), stance: want });
      }
      for (const f of Object.values(s.fronts || {})) if (f.owner === id && !enemies.includes(f.enemy)) emit({ type: 'disband_front', frontId: f.id });
    } else if (frontPowers(s, id).trenchLine && !civ.isTribe) {
      // The First World War way: a nation that is outmatched puts half its armies in a trench line and only defends there.
      for (const e of enemies) {
        const line = Object.values(s.fronts || {}).find(x => x.owner === id && x.enemy === e), outmatched = KP(e, id) > P(id) * 1.1;
        if (line) { if (KP(e, id) * 1.3 < P(id)) emit({ type: 'disband_front', frontId: line.id }); continue; }
        if (!outmatched || !mine.some(t => terr(t.id).adj.some(n => s.territories[n]?.owner === e))) continue;
        const free = (armiesByOwner.get(id) || []).filter(a => !isFleet(a) && !isAirGroup(a) && !frontOf(s, a.id) && !a.levyUntil);
        if (free.length > 1) emit({ type: 'create_front', enemyCivId: e, armyIds: free.slice(0, Math.floor(free.length / 2)).map(a => a.id), stance: 'hold' });
      }
      for (const f of Object.values(s.fronts || {})) if (f.owner === id && !enemies.includes(f.enemy)) emit({ type: 'disband_front', frontId: f.id });
    }
    // resource hunger (0.11): revealed strategic resources we hold no deposit of and are running low on — fight or trade for them
    const held = new Set(mine.flatMap(t => depositsOf(terr(t.id))));
    const hunger = civ.isTribe ? [] : STRATEGIC.filter(x => !x.space && knows(s, id, x.reveal) && !held.has(x.id) && (st[x.id] || 0) < 15).map(x => x.id);
    const prize = (tid) => visible.has(tid) ? hunger.filter(k => depositsOf(terr(tid)).includes(k)).length : 0;
    const myArmies = myArmiesNow.filter(a => !frontOf(s, a.id));
    const recentlyAtWar = Object.entries(s.diplomacy).some(([k, r]) => k.split('|').includes(id) && (r.status === 'war' || (r.truceUntil || -1) > expectedTurn - 6));
    // empires are built by one war after another: a conqueror waits for no truce but the one it signed itself
    const fraying = eraI >= 6 ? Math.min(1, Math.max(0, expectedTurn - 10) / 80) : 1; // the order of 2026 holds at first and frays with the years: this is the age in which the campaign is decided
    const freeHand = (eraI < 6 || expectedTurn > 40 || T.war > .3) && (civ.ai.aggression >= 0.72 && T.war >= 0 || T.war > .1) && (civ.warExhaustion || 0) < Math.max(25, T.tired - 20) && (!enemies.length || (enemies.length < 2 && threat < P(id) * 0.2));
    const temper = civ.ai.aggression + D.aggression + (goal === 'domination' ? 0.12 : 0) + T.war;
    const warPressure = temper * warMult;
    const warlike = civ.ai.aggression >= 0.72 && T.war >= 0 || goal === 'domination' && T.war >= 0 || T.war > .1;
    const neigh = new Set();
    for (const t of mine) for (const n of terr(t.id).adj) { const o = ownerOfT(n); if (o && o !== id) neigh.add(o); }
    // Build 3.9: AI acts within diplomatic reason — wars require genuine diplomatic breakdown (or warlike personality + soured relations),
    // and nations denounce rivals to telegraph hostility before attacking.
    const frRel = frontRunner ? rel(s, id, frontRunner) : null;
    const distantRival = frontRunner && frontRunner !== id && !neigh.has(frontRunner) && s.diplomacy?.[pairKey(id, frontRunner)] && frRel.status === 'peace';
    if (!civ.isTribe && distantRival && (frRel.opinion || 0) < 0 && (frRel.denouncedTurn == null || expectedTurn - frRel.denouncedTurn >= 10) && jitter('distant-rival') < 0.1 * D.rivalry) emit({type:'diplomacy',action:'denounce',targetCivId:frontRunner});
    const canContestLeader = !foodStress && !financialStress && !enemies.length && frontRunner && frontRunner !== id && neigh.has(frontRunner) && !atWar(s, id, frontRunner) && !civ.isTribe
      && !((frRel.truceUntil || -1) > expectedTurn) && frRel.status !== 'alliance'
      && !sameDefencePact(s, id, frontRunner) && KP(frontRunner, id) + 0.5 * defendersOf(s, frontRunner, id).reduce((n, x) => n + KP(x, id), 0) < P(id) * (0.9 + 0.35 * D.rivalry) && jitter('stop-leader') < 0.12 + 0.08 * D.rivalry;
    if (canContestLeader) {
      const stopThresh = warlike ? -5 : -20;
      if ((frRel.opinion || 0) <= stopThresh) emit({ type: 'diplomacy', action: 'declare_war', targetCivId: frontRunner });
      else if ((frRel.denouncedTurn == null || expectedTurn - frRel.denouncedTurn >= 10) && (frRel.opinion || 0) < 25) emit({ type: 'diplomacy', action: 'denounce', targetCivId: frontRunner });
    } else if (!foodStress && !financialStress && (!enemies.length && !recentlyAtWar || freeHand) && expectedTurn > 4 && warPressure > (hunger.length ? 0.40 : 0.48) && jitter('war') < (eraI >= 6 ? 0.06 + 0.16 * fraying + T.war * .12 : 0.25 + T.war * .3)) { // open war between states is rare when a modern campaign opens
      const coveted = (o) => mine.some(t => terr(t.id).adj.some(n => ownerOfT(n) === o && prize(n)));
      const warOpLimit = (warlike ? 0 : Math.max(-35, Math.min(-10, -25 + (warMult - 1) * 20))) + T.opinion;
      // What a leader sees in a neighbor: old claims for the proud, wars elsewhere for the opportunist, warheads for anyone sane.
      const busy = (o) => Object.entries(s.diplomacy).some(([k, r]) => r.status === 'war' && k.split('|').includes(o));
      const lure = (o) => T.odds * (T.id === 'opportunist' && busy(o) ? 1.35 : 1) * (T.id === 'proud' && (Object.keys(s.claims?.[id] || {}).some(x => ownerOfT(x) === o) || rel(s, id, o).denouncedTurn != null) ? 1.25 : 1) * (s.civilizations[o]?.nuclear && !civ.nuclear && T.war < .3 ? .5 : 1)
        * (1 - .1 * Math.max(0, Math.min(3, Math.log2(((s.resources[o]?.influence || 0) + 60) / ((st.influence || 0) + 60))))); // nations with influence have friends in every court
      // Hidden armies are assumed from the size of the nation, so wars are not begun on an empty horizon.
      const myPop = mine.reduce((n, t) => n + t.pop, 0) || 1, popIn = (o) => Object.values(s.territories).reduce((n, t) => n + (t.owner === o ? t.pop : 0), 0);
      const targets = [...neigh].filter(o => { const r = rel(s, id, o); return r.status === 'peace' && !((r.truceUntil || -1) > expectedTurn) && (r.opinion || 0) < 15 + T.opinion * .4; })
        .filter(o => !sameDefencePact(s, id, o)).map(o => [o, Math.max(KP(o, id), P(id) * 0.5 * Math.min(1.6, popIn(o) / myPop)) + 0.5 * defendersOf(s, o, id).reduce((n, x) => n + KP(x, id), 0)]).filter(([o, p]) => !(s.civilizations[o].isTribe && civ.isTribe) && p < P(id) * (0.55 + Math.min(1.1, warPressure) * 0.3 + (coveted(o) ? 0.15 : 0)) * lure(o))
        .sort((a, b) => coveted(b[0]) - coveted(a[0]) || a[1] - b[1]); // a neighbour sitting on what we lack comes first
      // The opening truce protects the player. Computer nations in a historical world settle old scores sooner.
      const opening = (o) => s.civilizations[o]?.isPlayer || (s.settings?.startEra ?? 'ancient') === 'ancient' ? D.grace : Math.min(D.grace, 6);
      const open = targets.find(([o]) => expectedTurn > opening(o));
      if (open) {
        const tgt = open[0];
        const tr = rel(s, id, tgt);
        const diplomaticBreakdown = (tr.opinion || 0) <= warOpLimit && (tr.opinion <= -25 + T.opinion || (warlike && (tr.opinion < 0 || tr.denouncedTurn != null)) || T.war > .3);
        if (diplomaticBreakdown) emit({ type: 'diplomacy', action: 'declare_war', targetCivId: tgt });
        else if ((tr.denouncedTurn == null || expectedTurn - tr.denouncedTurn >= 10) && (warlike || coveted(tgt))) emit({ type: 'diplomacy', action: 'denounce', targetCivId: tgt });
      }
    }
    // allies against the front-runner, and alliances for nations chasing World Hegemony
    if (!civ.isTribe && (goal === 'diplomatic' || (frontRunner && frontRunner !== id)) && jitter('ally') < Math.max(0.04, Math.min(0.45, (goal === 'diplomatic' ? 0.25 : 0.1) + allyBias / 200))) {
      const allyThreshold = Math.max(5, Math.min(50, 30 - allyBias * 0.5));
      const friend = [...neigh].filter(o => o !== frontRunner && !s.civilizations[o]?.isTribe && rel(s, id, o).status === 'peace' && rel(s, id, o).opinion >= allyThreshold)
        .sort((a, b) => rel(s, id, b).opinion - rel(s, id, a).opinion)[0];
      if (friend) emit({ type: 'diplomacy', action: 'propose_alliance', targetCivId: friend });
    }
    // Diplomatic gifts: spend a modest surplus to repair relations before hostility hardens.
    if (!civ.isTribe && st.gold > 1000 && jitter('diplomatic-gift') < 0.12) {
      const alreadyOrderedDiplomacy = new Set(orders.filter(o => o.civId === id && o.type === 'diplomacy').map(o => o.targetCivId));
      const recipient = [...neigh].filter(o => s.civilizations[o]?.alive && !s.civilizations[o]?.isTribe
        && !alreadyOrderedDiplomacy.has(o) && rel(s, id, o).status === 'peace' && (rel(s, id, o).opinion || 0) < 15)
        .sort((a, b) => (rel(s, id, a).opinion || 0) - (rel(s, id, b).opinion || 0))[0];
      if (recipient) {
        const amount = Math.min(150, Math.max(50, Math.floor(st.gold * 0.03 / 10) * 10));
        emit({ type: 'diplomacy', action: 'gift_gold', targetCivId: recipient, amount });
      }
    }
    // Covert operations use the same order validator and affordability path as player orders.
    if (!civ.isTribe && knows(s, id, 'statecraft') && st.gold > 500 && st.influence > 50
      && jitter('covert-operation') < 0.22) {
      const targetId = enemies[0] || [...neigh]
        .filter(o => s.civilizations[o]?.alive && !s.civilizations[o]?.isTribe && rel(s, id, o).status === 'peace')
        .sort((a, b) => KP(b, id) - KP(a, id))[0];
      if (targetId) {
        const target = s.civilizations[targetId];
        const ownTechs = s.research[id]?.known?.length || 0;
        const targetTechs = spyTargets.has(targetId) ? (s.research[targetId]?.known?.length || 0) : 0;
        const hasPort = (citiesByOwner.get(targetId) || []).some(city =>
          visible.has(city.territoryId) && hasHarbor(s, city.territoryId));
        const opId = targetTechs >= ownTechs + 3 ? 'steal_tech'
          : enemies.includes(targetId) ? 'sabotage'
          : spyTargets.has(targetId) && (target.stability ?? 70) < 50 ? 'incite_rebels'
          : civ.aiArchetype === 'economic' && hasPort ? 'sponsor_privateers'
          : 'recon';
        emit({ type: 'covert_op', targetCivId: targetId, opId });
      }
    }
    if (enemies.length && knows(s, id, 'feudalism') && st.influence > 40) emit({ type: 'decision', decisionId: 'call_banners' });
    for (const e of enemies) {
      const r = rel(s, id, e);
      if (warGoalOf(r)?.id !== 'conquest' && knows(s, id, 'feudalism') && (r.warScore?.[id] || 0) - (r.warScore?.[e] || 0) >= FEUDAL.vassalWarscore + 5 && !s.civilizations[e].isPlayer && emit({ type: 'diplomacy', action: 'demand_vassal', targetCivId: e })) continue;
      const stubborn = e === frontRunner && (r.warScore?.[e] || 0) <= (r.warScore?.[id] || 0) + 6 && P(id) > KP(e, id) * 0.5;
      const warTurns = expectedTurn - (r.since || 0);
      // some wars of the forties were fought to the end: neither side asks for terms while it still has half its country
      if ((r.grimUntil || 0) > expectedTurn && !s.civilizations[e].isPlayer && mine.length > (r.grimLand?.[id] || 0) / 2 && (owned.get(e)?.length || 0) > (r.grimLand?.[e] || 0) / 2) continue;
      // The losing side sues for peace with terms worth taking; the winner may fight on for more.
      if (warTurns > 5 && peaceBudget(s, e, id) >= 15 && acceptsPeace(s, id, e, turnIdx)) {
        if (jitter('sue-for-peace-' + e) < 0.35) {
          const terms = settlementFor(s, e, id, terr, { budget: Math.round(peaceBudget(s, e, id) * (P(id) < KP(e, id) * 0.6 ? 1 : 0.85)) });
          if (terms.annex || terms.reparations || terms.humiliate) emit({ type: 'peace_deal', targetCivId: e, deal: { ...terms, yield: true } });
        }
        continue;
      }
      // The winning side stops when it holds what it came for, or has won enough to dictate the peace.
      // A conqueror that is still the stronger presses on until the peace would pay for most of the enemy's land.
      const wg = warGoalOf(r), spoils = peaceBudget(s, id, e), mineWar = wg?.by === id && !wg.joined;
      const pressOn = mineWar && T.war >= 0 && (wg.id === 'conquest' || wg.id === 'subjugate' || warlike) && P(id) > KP(e, id) * (1.15 / Math.sqrt(T.odds)) && (civ.warExhaustion || 0) < T.tired - 5 && warTurns < 30;
      const wanted = pressOn ? Math.max(60, (owned.get(e)?.length || 0) * 15) : 70;
      const satisfied = goalHeld(s, r) && mineWar && !pressOn && spoils >= 20 || spoils >= wanted;
      if (!stubborn && warTurns > 4 && (satisfied || !pressOn && acceptsPeace(s, id, e, turnIdx)) && jitter('peace-conference-' + e) < 0.35) {
        const deal = settlementFor(s, id, e, terr, { vassal: knows(s, id, 'feudalism') || KP(e, id) < P(id) * 0.45, seesTreasury: !spyTargets.has(e) || (s.resources[e]?.gold || 0) >= 100, seesArmies: (armiesByOwner.get(e) || []).some(a => isVisibleToCiv(s, id, a.territoryId)) });
        const evaluation = evaluatePeaceDeal(s, id, e, deal);
        if (evaluation.willAccept) emit({ type: 'peace_deal', targetCivId: e, deal });
        else emit({ type: 'diplomacy', action: 'propose_peace', targetCivId: e });
      }
    }
    // What becomes of a city that falls: most leaders keep it whole, some let the soldiers loose. Kin and holy places are spared.
    const fateOf = (t) => { const kin = s.territories[civ.capitalId]?.cultureId === t.cultureId || t.holy && t.faith === civ.faith, r = jitter('fate' + t.id); return kin || Object.keys(s.claims?.[id] || {}).includes(t.id) ? 'occupy' : r < T.raze ? 'raze' : r < T.raze + T.sack * (financialStress ? 1.5 : 1) ? 'sack' : 'occupy'; };
    // conduct war: idle armies attack the weakest reachable enemy territory, or fall back to defend
    if (enemies.length) {
      const enemyTerr = knownEnemyTerritories(s, id, enemies, owned);
      // Concentration of force: idle armies near the same strong place march on it together when none could take it alone.
      const hosts = new Map();
      { const idle = myArmiesNow.filter(a => !a.order && !a.lowSupply && (a.morale ?? 100) >= 45).map(a => ({ a, p: terr(a.territoryId), str: unitsStrength(s, id, a.units, { attacking: true, siege: true }) }));
        if (idle.length > 1 && jitter('staff') < wit) {
          const used = new Set();
          const goals = enemyTerr.map(t => { const g = terr(t.id), near = idle.filter(x => Math.hypot(g.lx - x.p.lx, g.ly - x.p.ly) <= 60); return { t, near, def: near.length > 1 ? seenDefence(s, id, t, armiesByTerr) : Infinity }; })
            .filter(g => g.near.length > 1 && g.near.every(x => x.str <= g.def * 1.1)).sort((x, y) => (y.t.pop + prize(y.t.id) * 30) / y.def - (x.t.pop + prize(x.t.id) * 30) / x.def || x.t.id.localeCompare(y.t.id));
          for (const g of goals.slice(0, 6)) {
            const host = []; let sum = 0;
            for (const x of g.near.filter(x => !used.has(x.a.id)).sort((x, y) => y.str - x.str)) { if (sum > g.def * 1.23 * T.attack) break; if (!cachedPath(id, x.a.territoryId, g.t.id, 'attack')) continue; host.push(x); sum += x.str; }
            if (host.length > 1 && sum > g.def * 1.23 * T.attack) for (const x of host) { used.add(x.a.id); hosts.set(x.a.id, g.t); }
          }
        } }
      for (const a of myArmiesNow) {
        if (a.order) continue;
        const myStr = unitsStrength(s, id, a.units, { attacking: true, siege: true });
        let best = hosts.get(a.id) || null, bestScore = -Infinity, needsTransport = false;
        if (!best) for (const t of enemyTerr) {
          const d = Math.hypot(terr(t.id).lx - terr(a.territoryId).lx, terr(t.id).ly - terr(a.territoryId).ly);
          if (d > 120) continue;
          const def = seenDefence(s, id, t, armiesByTerr);
          const score = myStr / Math.max(1, def) - d / 60 + t.pop / 40 + prize(t.id) * 1.5;
          if (myStr > def * T.attack && score > bestScore) { bestScore = score; best = t; }
        }
        let moveIssued = false;
        if (best) {
          const path = cachedPath(id, a.territoryId, best.id, 'attack');
          if (path) {
            const coordinated=coordinateVoyage(s,a,best.id,{fleets,reserved:reservedTransportLift,assigned:reservedTransportFleetIds,emit});
            let seaReady=coordinated.ready;
            // Reserved lift remains available to further crossings only up to actual spare capacity.
            if(!seaReady&&coordinated.needed){
              needsTransport=true;
              const i=path.findIndex((t,j)=>j>0&&!terr(path[j-1]).adj.includes(t));
              const route=i>0?voyagePath(path[i-1],path[i],aiVoyageRange,aiDeepWater,z=>!!navalZoneBlocker(s,id,z),canalLinks(s,id)):null;
              const port=route&&ports.find(p=>zonesOf(p.id).some(z=>route.includes(z)));
              const required=armyLiftPersonnel(a);
              if(port&&!fleets.some(f=>fleetLiftPersonnel(f)>=required)){
                const prior=[...transportDemandByPort.values()][0];
                if(!prior||required>prior.demand){transportDemandByPort.clear();transportDemandByPort.set(port.id,{demand:required,route});}
              }
            }
            if (seaReady) {
              // R10c: raid only fresh, lightly defended visible land; strong garrisons and
              // devastated provinces are poor plunder targets. Otherwise pursue conquest.
              const garrison = s.cities[best.id]?.garrison || {};
              const guard = unitsStrength(s, best.owner, garrison, { attacking: false, terrainId: best.id, health: garrisonForce(s.cities[best.id]) });
              const mountedGuard = Object.entries(garrison).reduce((sum, [uid, n]) => sum + ((UNIT_BY_ID[uid]?.mounted || UNIT_BY_ID[uid]?.role === 'lightcav') ? n : 0), 0) / Math.max(1, unitCount(garrison));
              const raidSuitable = (best.devastation || 0) < 35 && guard * (0.6 + 0.8 * mountedGuard) < myStr * 0.45 && !a.lowSupply && (a.morale ?? 100) >= 45;
              emit({ type: 'army_move', armyId: a.id, targetId: best.id, stance: raidSuitable && jitter(a.id) < 0.15 * T.raid * (financialStress ? 1.6 : 1) ? 'raid' : 'attack', fate: fateOf(best) }); moveIssued = true;
            }
          }
        }
        // the sky is a road too: an army that can drop looks far beyond the front for a soft place to land
        if (!moveIssued && civ.eraId === 'future' && dropReady(s, a) === true) {
          const open = new Set(dropTargets(s, a)); let spot = null, top = -Infinity;
          for (const t of enemyTerr) if (open.has(t.id)) { const def = seenDefence(s, id, t, armiesByTerr), loss = dropLoss(s, a, t.id), score = myStr * (1 - loss) / Math.max(1, def) + t.pop / 40 + prize(t.id) * 1.5; if (myStr * (1 - loss) * 1.15 > def * T.attack && score > top) { top = score; spot = t; } }
          if (spot) moveIssued = emit({ type: 'army_move', armyId: a.id, targetId: spot.id, stance: 'attack', fate: fateOf(spot), drop: true }) !== false;
        }
        if (!moveIssued && !needsTransport && a.territoryId !== civ.capitalId && civ.capitalId) {
          emit({ type: 'army_move', armyId: a.id, targetId: civ.capitalId, stance: 'defend' });
        }
      }
    }
    // sieges: storm the walls once breached or when overwhelmingly strong
    for (const a of myArmies) {
      const city = s.cities[a.territoryId];
      if (!city?.siege || city.siege.by !== id || a.order?.assault || a.order?.targetId !== a.territoryId) continue;
      const t = s.territories[a.territoryId];
      const myStr = unitsStrength(s, id, a.units, { attacking: true, siege: true, vs: city.garrison });
      const def = unitsStrength(s, t.owner, city.garrison, { attacking: false, terrainId: t.id, walls: effectiveWalls(city, a.units), vs: a.units, health: garrisonForce(city) }) + 1 + city.level + t.pop / 12;
      if ((city.wallHp ?? 100) <= 25 ? myStr > def * 1.1 : myStr * 0.75 > def * 1.6) emit({ type: 'assault', armyId: a.id });
    }
    // seafaring: a few galleys for coastal realms; fleets blockade enemy ports in war and guard home waters in peace
    if (knows(s, id, 'sailing')) {
      const coastal = mine.filter(t => terr(t.id).coastal).length;
      const shipCountIn = (gar) => Object.entries(gar || {}).reduce((n, [u, c]) => n + (UNIT_BY_ID[u]?.naval ? c : 0), 0);
      const shipsTotal = fleets.reduce((n, a) => n + unitCount(a.units), 0) + ports.reduce((n, t) => n + shipCountIn(s.cities[t.id]?.garrison), 0);
      const reach = civ.arms?.own || 0, want = Math.max(Math.min(8, Math.ceil(coastal / 4) * (enemies.length ? 2 : 1)), standing ? Math.round(reach * 150) : 0); // a great power keeps a great fleet
      const fleetRoles={screen:0,carrier:0,capital:0,submarine:0};for(const a of fleets)for(const [id,n] of Object.entries(a.units||{})){const role=navalRole(UNIT_BY_ID[id]);if(role in fleetRoles)fleetRoles[role]+=n;}

      // Reposition an idle lift fleet if one exists; otherwise recruit enough lift
      // at the matching port. Reserve the fleet so the blockade planner cannot divert it.
      let transportRecruitIssued = false;
      for (const [portId, plan] of transportDemandByPort) {
        const route = plan.route;
        const existing = fleets.find(f => {
          if (f.order || reservedTransportFleetIds.has(f.id)) return false;
          const used = usedLiftPersonnel(f,s.turn);
          const reserved = reservedTransportLift.get(f.id) || 0;
          return fleetLiftPersonnel(f) - used - reserved >= plan.demand;
        });
        if (existing) {
          const onRoute = route.includes(existing.territoryId) || zonesOf(existing.territoryId).some(z => route.includes(z));
          const targetZone = route[0];
          const canStage = onRoute || !!cachedFleetPath(id, existing.territoryId, targetZone);
          if (canStage) {
            const reserved = reservedTransportLift.get(existing.id) || 0;
            reservedTransportLift.set(existing.id, reserved + plan.demand);
            reservedTransportFleetIds.add(existing.id);
            if (!onRoute) emit({ type: 'army_move', armyId: existing.id, targetId: targetZone, stance: 'move' });
            continue;
          }
        }
        const garrison = s.cities[portId]?.garrison || {};
        const lift = fleetLiftPersonnel(garrison);
        const localTransport=navalAvail.filter(u=>u.transportPersonnel>0&&!productionFacility(s.cities[portId],u)).sort((a,b)=>b.transportPersonnel-a.transportPersonnel||a.id.localeCompare(b.id))[0];
        if (lift < plan.demand && localTransport && st.gold > (localTransport.cost?.gold || 40) * 1.4) {
          emit({ type: 'recruit', territoryId: portId, unitId: localTransport.id, count: 1 });
          transportRecruitIssued = true;
        }
      }
      if (!transportDemandByPort.size && !transportRecruitIssued && ports.length && bestShip && shipsTotal < want && st.gold > (bestShip.cost?.gold || 40) * 1.4 && jitter('navy') < 0.55) {
        const preferScreen=knows(s,id,'industrialization')&&fleetRoles.screen<Math.max(1,fleetRoles.capital+fleetRoles.carrier);
        const options=navalAvail.filter(u=>!u.dedicatedTransport).sort((a,b)=>Number(preferScreen&&navalRole(b)==='screen')-Number(preferScreen&&navalRole(a)==='screen')||(b.attack+b.defense)-(a.attack+a.defense));
        outer:for(const ship of options)for(const port of ports){if(!productionFacility(s.cities[port.id],ship)&&emit({type:'recruit',territoryId:port.id,unitId:ship.id,count:1}))break outer;}
      }

      for (const t of ports) {
        const ships = {}; let sc = 0;
        for (const [u, c] of Object.entries(s.cities[t.id]?.garrison || {})) if (UNIT_BY_ID[u]?.naval && c > 0) { ships[u] = c; sc += c; }
        const plan = transportDemandByPort.get(t.id);
        const lift = fleetLiftPersonnel(ships);
        const shouldForm = plan ? lift >= plan.demand : sc >= 2;
        if (shouldForm && fleets.length < 3 + Math.round((civ.arms?.own || 0) * 25)) {
          emit({ type: 'form_army', territoryId: t.id, units: ships });
          break;
        }
      }
      const home = ports[0]?.id;
      const enemyHarbors = knownEnemyTerritories(s, id, enemies, owned).filter(t => hasHarbor(s, t.id));
      for (const f of fleets) {
        if (f.order || reservedTransportFleetIds.has(f.id) || reservedTransportLift.has(f.id)) continue;
        const me = pointOf(f.territoryId);
        let target = null, bestD = Infinity;
        for (const t of enemyHarbors) {
          const d = Math.hypot(terr(t.id).lx - me.x, terr(t.id).ly - me.y);
          if (d < bestD && d < 200) { const z = zonesOf(t.id).find(z => cachedFleetPath(id, f.territoryId, z)); if (z) { bestD = d; target = z; } }
        }
        if (target && target !== f.territoryId) emit({ type: 'army_move', armyId: f.id, targetId: target, stance: 'attack' });
        else if (!target && home && f.territoryId !== home && cachedFleetPath(id, f.territoryId, home)) emit({ type: 'army_move', armyId: f.id, targetId: home, stance: 'move' });
      }
    }
    // Modern: ideology, organisations, deterrence, air power
    if (!civ.isTribe && knows(s, id, 'mass_media') && !civ.ideology) {
      const byGov = { democratic_republic: 'IDEO_LIBERALISM', constitutional_monarchy: 'IDEO_LIBERALISM', vanguard_state: 'IDEO_SOCIALISM', military_junta: 'IDEO_NATIONALISM', corporate_directorate: 'IDEO_TECHNOCRACY' };
      const pool = ['IDEO_NATIONALISM', 'IDEO_LIBERALISM', 'IDEO_SOCIALISM', 'IDEO_TECHNOCRACY', 'IDEO_ECOCENTRISM'];
      emit({ type: 'set_ideology', ideologyId: byGov[civ.government] ?? pool[Math.floor(jitter('ideo') * pool.length) % pool.length] });
    }
    if (!civ.isTribe && knows(s, id, 'international_law')) {
      const orgs = Object.values(s.organisations || {});
      const world = orgs.find(g => g.kind === 'world');
      if (world && !world.members.includes(id) && !world.excluded?.includes(id) && !world.members.some(m => atWar(s, id, m))) emit({ type: 'join_org', orgId: world.id });
      else if (!world && jitter('found-world') < 0.08) emit({ type: 'found_org', kind: 'world' });
      const mineOrgs = orgs.filter(g => g.members.includes(id) && g.kind !== 'world');
      const opOf = o => s.diplomacy[[id, o].sort().join('|')]?.opinion ?? 0;
      for (const kind of ['trade', 'defence']) {
        if (kind === 'defence' && (!enemies.length || (onWarRoad(s) && s.calendar.year < 1947))) continue; // before NATO, guarantees between two capitals
        const mine = orgs.find(g => g.kind === kind && g.members.includes(id));
        // Prefer a friendly bloc that will take us over standing alone
        const open = orgs.filter(g => g.kind === kind && g !== mine && opOf(g.founder) >= 20 && !g.members.some(m => atWar(s, id, m))).sort((a, b) => b.members.length - a.members.length)[0];
        if (mine && mine.members.length === 1 && open && jitter('quit-' + kind) < 0.5) emit({ type: 'leave_org', orgId: mine.id });
        else if (!mine && open) emit({ type: 'join_org', orgId: open.id });
        else if (!mine && jitter('found-' + kind) < (kind === 'trade' ? 0.03 : 0.06)) emit({ type: 'found_org', kind });
      }
      for (const g of mineOrgs) {
        if (g.kind === 'defence' && onWarRoad(s) && s.calendar.year < 1947) continue;
        const friends = Object.entries(s.diplomacy).filter(([k, r]) => k.split('|').includes(id) && r.status !== 'war' && r.opinion >= (g.kind === 'defence' ? 30 : 15)).map(([k]) => k.split('|').find(x => x !== id)).filter(o => !g.members.includes(o) && knows(s, o, 'international_law') && !s.civilizations[o]?.isPlayer);
        if (friends.length && jitter('invite' + g.id) < 0.3) emit({ type: 'diplomacy', action: 'invite_org', orgId: g.id, targetCivId: friends[0] });
      }
    }
    if (knows(s, id, 'nuclear_fission') && !civ.nuclear && !civ.nuclearDisarmed && st.gold > 900 && st.influence > 90) emit({ type: 'decision', decisionId: 'nuclear_deterrent' });
    if (knows(s, id, 'fusion_warheads') && !civ.nuclearDisarmed) {
      const armsPartners = Object.entries(s.diplomacy || {}).filter(([key, rel]) =>
        key.split('|').includes(id) && rel.status === 'peace'
      ).map(([key, rel]) => ({ other: key.split('|').find(x => x !== id), rel }))
        .filter(x => x.other && !s.civilizations[x.other]?.isPlayer && s.civilizations[x.other]?.alive
          && knows(s, x.other, 'fusion_warheads'));
      const disarmPartner = armsPartners.find(x => (x.rel.opinion || 0) >= 60 && !x.rel.disarmament);
      const reducePartner = armsPartners.find(x => (x.rel.opinion || 0) >= 0 && !x.rel.armsReduction && !x.rel.disarmament);
      if (disarmPartner && jitter('disarm-' + disarmPartner.other) < 0.08) {
        emit({ type: 'diplomacy', action: 'propose_disarmament', targetCivId: disarmPartner.other });
      } else if (reducePartner && jitter('reduce-' + reducePartner.other) < 0.16) {
        emit({ type: 'diplomacy', action: 'propose_arms_reduction', targetCivId: reducePartner.other });
      }
    }
    planNationalAirOrders(s,id,mine,armiesByOwner.get(id)||[],emit);
    if ((enemies.length || (standing && jitter('air') < 0.5)) && civ.capitalId && s.cities[civ.capitalId] && !s.cities[civ.capitalId]?.siege && st.gold > 600) {
      const cap = s.cities[civ.capitalId]; const air = (armiesByOwner.get(id)||[]).reduce((n,a)=>n+Object.entries(a.units||{}).reduce((sum,[u,k])=>sum+(UNIT_BY_ID[u]?.air?k:0),0),0)+mine.reduce((n,t)=>n+Object.entries(s.cities[t.id]?.garrison||{}).reduce((sum,[u,k])=>sum+(UNIT_BY_ID[u]?.air?k:0),0)+ (s.production[t.id]?.queue||[]).reduce((sum,q)=>sum+(q.kind==='unit'&&UNIT_BY_ID[q.id]?.air?(q.count||1):0),0),0);
      if(knows(s,id,'aviation')&&!cap.buildings?.some(b=>['airfield','factory','nanoforge'].includes(b))&&!(s.production[civ.capitalId]?.queue||[]).some(q=>q.id==='airfield'))emit({type:'build',territoryId:civ.capitalId,buildingId:'airfield'});
      const airAvail = availableUnits(s, id).filter(u => u.air && airRoleProfile(u).fighter>=.5 && fuelReady(u)&&!productionFacility(cap,u)).sort((a, b) => (b.attack + b.defense) - (a.attack + a.defense));
      const bombAvail = availableUnits(s, id).filter(u => u.air && (airRoleProfile(u).bomb||airRoleProfile(u).land>=.6) && fuelReady(u)&&!productionFacility(cap,u)).sort((a, b) => (b.attack + b.defense) - (a.attack + a.defense));
      const airWant = Math.round((civ.arms?.own || 0) * 100); if (airAvail[0] && air < Math.max(5, airWant)) emit({ type: 'recruit', territoryId: civ.capitalId, unitId: airAvail[0].id, count: 1 });
      if (bombAvail[0] && air < Math.max(6, airWant + 1) && st.gold > (bombAvail[0].cost?.gold || 400) * 1.4) emit({ type: 'recruit', territoryId: civ.capitalId, unitId: bombAvail[0].id, count: 1 });
    }
    // Modernise (Core Build 0.10): retrain old troops into their successors, armies at the front first
    if (!civ.isTribe && (rich || jitter('modernise') < 0.4)) {
      const stacks = [...(armiesByOwner.get(id) || []).map(a => ({ armyId: a.id, units: a.units, w: enemies.length ? 2 : 1 })),
        ...mine.filter(t => s.cities[t.id]?.garrison).map(t => ({ territoryId: t.id, units: s.cities[t.id].garrison, w: 0.5 }))].sort((a, b) => b.w - a.w);
      let done = 0; const spent = {};
      for (const sk of stacks) {
        for (const u of Object.keys(sk.units)) {
          const d = UNIT_BY_ID[u]; if (!d?.upgradesTo || d.levy) continue;
          const o = { type: 'upgrade_units', unitId: u, ...(sk.armyId ? { armyId: sk.armyId } : { territoryId: sk.territoryId }) };
          if (validateOrder({ ...o, civId: id, orderId: 'probe', expectedTurn }, s, ownOrders) !== true) continue;
          // retrain as many as the treasury allows
          const one = orderCost(s, { ...o, count: 1, civId: id }); let n = sk.units[u];
          for (const [k, v] of Object.entries(one)) if (v > 0) n = Math.min(n, Math.floor(((st[k] || 0) - (spent[k] || 0) - (k === 'gold' ? 120 : 0)) / v));
          if (n < 1) continue; if (n < sk.units[u]) o.count = n;
          const c = orderCost(s, { ...o, civId: id });
          if (!Object.entries(c).every(([k, n]) => (st[k] || 0) - (spent[k] || 0) - n >= (k === 'gold' ? 120 : 0))) continue;
          emit(o); for (const [k, n] of Object.entries(c)) spent[k] = (spent[k] || 0) + n; if (++done >= 2) break;
        }
        if (done >= 2) break;
      }
    }
    // World Wonders race (Civ 6 style): established AI nations occasionally start an eligible Wonder
    if (!civ.isTribe && s.settings?.wondersEnabled !== false && civ.capitalId && jitter('wonder') < Math.min(0.95, (goal === 'cultural' ? 0.4 : 0.1) * wonderBias * (rich ? 2 : 1))) {
      const w = WONDERS.find(w => (st.gold || 0) >= (w.cost.gold || 0) + 120 && (st.stone || 0) >= (w.cost.stone || 0) + 25 && validateOrder({ type: 'build_wonder', territoryId: civ.capitalId, wonderId: w.id, civId: id, orderId: 'probe', expectedTurn }, s, ownOrders) === true);
      if (w) emit({ type: 'build_wonder', territoryId: civ.capitalId, wonderId: w.id });
    }
    // Future Era: space programme, megaprojects, treaties and — when desperate or struck — weapons of mass destruction
    if (!civ.isTribe && civ.eraId === 'future') {
      const v = (o) => validateOrder({ ...o, civId: id, orderId: 'probe', expectedTurn }, s, ownOrders) === true;
      if (knows(s, id, 'orbital_mechanics') && !hasLaunchComplex(s, id) && civ.capitalId && s.cities[civ.capitalId] && !s.production[civ.capitalId]?.queue.some(q => q.id === 'launch_complex')) { const o = { type: 'build', territoryId: civ.capitalId, buildingId: 'launch_complex' }; if (v(o)) emit(o); }
      if (jitter('launch') < Math.min(0.95, (goal === 'exodus' ? 0.85 : 0.3) * spaceBias)) { const b = SPACE_BODIES.find(b => v({ type: 'launch_colony', bodyId: b.id }) && Object.entries(futureCost(s, { type: 'launch_colony', bodyId: b.id, civId: id })).every(([k, n]) => st[k] - n >= (k === 'gold' ? 400 : 0))); if (b) emit({ type: 'launch_colony', bodyId: b.id }); }
      if(jitter('colony-development')<Math.min(0.9,0.35*spaceBias)){
        const col=(s.space?.[id]?.colonies||[]).find(c=>{const o={type:'develop_colony',bodyId:c.body,expectedLevel:c.level};return v(o)&&Object.entries(futureCost(s,{...o,civId:id})).every(([k,n])=>(st[k]||0)-n>=(k==='gold'?400:0));});
        if(col)emit({type:'develop_colony',bodyId:col.body,expectedLevel:col.level});
      }
      if(enemies.length&&jitter('space-defense')<Math.min(0.9,0.4*spaceBias)){
        const candidates=(s.space?.[id]?.colonies||[]).flatMap(col=>[{type:'fortify_colony',bodyId:col.body,expectedDefense:col.defenseLevel||0},...COLONY_UNITS.slice().reverse().map(unitId=>({type:'recruit_colony',bodyId:col.body,unitId}))]);
        const o=candidates.find(o=>v(o)&&Object.entries(futureCost(s,{...o,civId:id})).every(([k,n])=>(st[k]||0)-n>=(k==='gold'?400:0)));if(o)emit(o);
      }
      if(enemies.length&&jitter('space-expedition')<.35){
        const candidates=(s.space?.[id]?.colonies||[]).flatMap(col=>colonyExpeditionCandidates(s,id,col));
        const attack=candidates.find(o=>o.type==='assault_colony'&&v(o)&&Object.entries(futureCost(s,{...o,civId:id})).every(([k,n])=>(st[k]||0)-n>=(k==='gold'?400:0))&&(()=>{const src=s.space[id].colonies.find(c=>c.body===o.bodyId),target=s.space[o.targetCivId]?.colonies.find(c=>c.body===o.targetBodyId);return target&&UNIT_BY_ID[o.unitId].attack*o.count*(src.hp?.[o.unitId]??1)>1.5*colonyDefensePower(target);})());
        if(attack)emit(attack);
      }
      if (jitter('mega') < Math.min(0.95, (goal === 'exodus' ? 0.7 : 0.2) * spaceBias)) { const p = MEGAPROJECTS.find(p => v({ type: 'build_megaproject', projectId: p.id }) && st.gold - p.cost.gold > 150 && st.stone >= p.cost.stone); if (p) emit({ type: 'build_megaproject', projectId: p.id }); }
      if ((s.doomsday?.clock || 0) > 35 && jitter('treaty') < 0.3) { const k = Object.keys(DOOM_TRACKS).find(k => (s.doomsday?.holders?.[k] || 0) > 0 && v({ type: 'sponsor_treaty', track: k })); if (k) emit({ type: 'sponsor_treaty', track: k }); }
      if (enemies.length && strikeWeapon(s, id) && (s.doomsday?.clock || 0) < 85) {
        // retaliate once for a fresh strike; a first strike only when losing badly (enemy armies on our soil) and the Clock is not yet high
        const hit = s.doomsday?.struckBy?.[id]; const fresh = hit && expectedTurn - hit.turn <= 2 && enemies.includes(hit.by) && !(s.doomsday?.lastStrike?.[id] > hit.turn) ? hit.by : null;
        const invaded = (e) => (armiesByOwner.get(e) || []).some(a => s.territories[a.territoryId]?.owner === id);
        const desperate = (s.doomsday?.clock || 0) < 70 && enemies.find(e => KP(e, id) > P(id) * 1.6 && invaded(e) && (T.nuke > 0 && (civ.isMachine || civ.ai.aggression > 0.6 || T.nuke > 1)));
        const target = fresh ?? desperate;
        if (target && jitter('wmd' + target) < (fresh ? 0.7 : 0.08 * Math.max(.25, T.nuke))) {
          const tid = capitalOfAI(s, target);
          if (tid && v({ type: 'wmd_strike', territoryId: tid })) emit({ type: 'wmd_strike', territoryId: tid });
        }
      }
    }
    // Renaissance colonies: send colonists from a port to the best unclaimed coast in reach
    if (!civ.isTribe && knows(s, id, 'cartography') && st.gold > 260 && st.food > 120 && st.influence > 25 && st.manpower > 2 && jitter('colony') < 0.3) {
      const deep = canSailDeep(s, id); let best = null, bv = -1;
      for (const t of mine) {
        if (!hasHarbor(s, t.id) || s.territories[t.id].blockadedBy) continue;
        for (const c of voyageTargets(t.id, COLONY.range, deep, canalLinks(s, id))) {
          if (!isVisibleToCiv(s, id, c)) continue;
          const T = s.territories[c]; if (T.owner) continue;
          const v = terr(c).fertility * 2 + T.pop;
          if (v > bv) { bv = v; best = c; }
        }
      }
      if (best) emit({ type: 'colonize', territoryId: best });
    }
    // feudal diplomacy: royal marriages with friendly houses; strong vassals seek independence
    if (!civ.isTribe && knows(s, id, 'feudalism') && jitter('marriage') < 0.05) {
      const cand = Object.entries(s.diplomacy).filter(([k, r]) => k.split('|').includes(id) && r.status !== 'war' && !r.marriage && r.opinion >= 10).map(([k]) => k.split('|').find(x => x !== id)).filter(o => !s.civilizations[o]?.isPlayer);
      if (cand.length) emit({ type: 'diplomacy', action: 'royal_marriage', targetCivId: cand[0] });
    }
    for (const [k, r] of Object.entries(s.diplomacy)) if (r.overlord && r.overlord !== id && k.split('|').includes(id) && P(id) > P(r.overlord) * 0.75 && expectedTurn > D.grace && jitter('indep') < 0.1) emit({ type: 'diplomacy', action: 'break_alliance', targetCivId: r.overlord });
    if (civ.faith && st.influence > 150 && jitter('preach') < 0.2) emit({ type: 'decision', decisionId: 'crusade_preaching' });
    // trade and friendship
    if (!civ.isTribe && knows(s, id, 'currency') && jitter('trade') < 0.3) {
      const neigh = new Set();
      for (const t of mine) for (const n of [...terr(t.id).adj, ...terr(t.id).sea]) { if (!isVisibleToCiv(s, id, n)) continue; const o = s.territories[n].owner; if (o && o !== id) neigh.add(o); }
      // partners holding resources we lack come first (strategic imports, 0.11)
      const lack = STRATEGIC.filter(x => knows(s, id, x.reveal) && !((st[x.id] || 0) > 10)).map(x => x.id);
      const visibleDeposits = new Map();
      for (const tid of visible) { const owner = s.territories[tid]?.owner; if (!neigh.has(owner)) continue; if (!visibleDeposits.has(owner)) visibleDeposits.set(owner, new Set()); for (const k of depositsOf(terr(tid))) visibleDeposits.get(owner).add(k); }
      const potential = o => lack.filter(k => visibleDeposits.get(o)?.has(k)).length;
      const order = [...neigh].sort((a, b) => potential(b) - potential(a) || a.localeCompare(b));
      for (const o of order) { const r = rel(s, id, o); if (r.status !== 'war' && !r.trade && r.opinion >= -5 && !s.civilizations[o].isTribe && knows(s, o, 'currency')) { if (emit({ type: 'diplomacy', action: 'propose_trade', targetCivId: o })) break; } }
    }
    // friendly neighbours of the player now and then offer to swap maps or share what their scouts see (0.30)
    const pid = s.playerCivilizationId, pr = s.civilizations[pid]?.alive ? rel(s, id, pid) : null;
    if (pr && !civ.isTribe && pr.status !== 'war' && !(s.civilizations[pid].offers || []).some(x => x.fromCivId === id)) {
      if (!pr.mapExchange && pr.opinion >= 15 && jitter('mapx') < 0.04) emit({ type: 'diplomacy', action: 'propose_map_exchange', targetCivId: pid });
      else if (!pr.intelligenceSharing && pr.status !== 'alliance' && pr.opinion >= 35 && jitter('intel') < 0.03) emit({ type: 'diplomacy', action: 'propose_intelligence_sharing', targetCivId: pid });
    }
  }
  // the player's automated armies (0.22): a general commands them. They fight a war you have declared, never start one,
  // strike only where they clearly outmatch the defenders, and fall back to your own land otherwise.
  for (const civ of Object.values(s.civilizations).filter(c => c.alive && c.isPlayer)) {
    const id = civ.id, enemies = enemiesNow(s, id).map(([k]) => k.split('|').find(x => x !== id)); let n = 0;
    const emit = (o) => { const order = { orderId: `auto-${expectedTurn}-${id}-${String(n++).padStart(3, '0')}`, expectedTurn, civId: id, ...o, ...(o.type==='army_move'||o.type==='assault'?{delegatedCommand:true}:{}) }; if (validateOrder(order, s, orders) === true) { orders.push(order); return true; } return false; };
    const enemyTerr = knownEnemyTerritories(s, id, enemies, owned), mineT = owned.get(id) || [];
    const odds = commandOdds(s, id, 'command'), stayHome = commandOdds(s, id, 'fleets') > 1.3; // set at the war minister's and the admiral's desks
    const assigned = new Set();
    if(frontPowers(s,id).any) for(const enemy of enemies.sort()){
      if(Object.values(s.fronts||{}).some(f=>f.owner===id && f.enemy===enemy)) continue;
      const free=(armiesByOwner.get(id)||[]).filter(a=>a.auto && formationLed(s,a) && !isFleet(a) && !isAirGroup(a) && !a.levyUntil && !a.order && !frontOf(s,a.id) && !assigned.has(a.id) && s.territories[a.territoryId]?.owner===id && terr(a.territoryId)?.adj?.some(n=>s.territories[n]?.owner===enemy));
      if(free.length<2) continue;
      if(emit({type:'create_front',enemyCivId:enemy,armyIds:free.map(a=>a.id),stance:'hold',delegated:true})) for(const a of free) assigned.add(a.id);
    }
    const ownForces=armiesByOwner.get(id)||[],navy=ownForces.filter(isFleet),liftReservations=new Map();
    // Existing orders get first claim; naval commanders support land orders before routine blockades.
    for(const a of ownForces.filter(a=>!isFleet(a)&&!isAirGroup(a)&&a.order))coordinateVoyage(s,a,a.order.targetId,{fleets:navy,reserved:liftReservations,assigned,emit});
    const ledLand=ownForces.filter(a=>!isFleet(a)&&!isAirGroup(a)&&!assigned.has(a.id)&&delegatedCommandActive(s,a)&&!a.levyUntil&&!frontOf(s,a.id));
    const span=(x,y)=>Math.hypot(terr(x).lx-terr(y).lx,terr(x).ly-terr(y).ly);
    // The walls are stormed by everybody who lies before them, so their strength counts together. An army in a siege
    // carries its order all the while, which is why this comes before the armies with orders are passed over.
    const stormed=new Set();
    for(const a of ledLand){
      const here=s.cities[a.territoryId],ht=s.territories[a.territoryId];
      if(!here?.siege||here.siege.by!==id||stormed.has(ht.id)||ownForces.some(x=>x.territoryId===ht.id&&x.order?.assault))continue;
      const all=ownForces.filter(x=>x.territoryId===ht.id&&!isFleet(x)&&!isAirGroup(x)&&x.order?.targetId===ht.id);
      const join=(o)=>all.reduce((n,x)=>n+unitsStrength(s,id,x.units,{attacking:true,siege:true,...o}),0),mix={};
      for(const x of all)for(const [u,k] of Object.entries(x.units))mix[u]=(mix[u]||0)+k;
      const def=unitsStrength(s,ht.owner,here.garrison,{attacking:false,terrainId:ht.id,walls:effectiveWalls(here,mix),vs:mix,health:garrisonForce(here)})+1+here.level+ht.pop/12,storm=join({vs:here.garrison});
      if(((here.wallHp??100)<=25?storm>def*1.1*odds:storm*0.75>def*1.6*odds)&&emit({type:'assault',armyId:a.id}))stormed.add(ht.id);
    }
    // Strength already on its way to a place, so that one town does not draw the whole army while others lie open.
    const sent=new Map(),str=a=>unitsStrength(s,id,a.units,{attacking:true,siege:true}),send=(tid,v)=>sent.set(tid,(sent.get(tid)||0)+v);
    for(const a of ownForces)if(!isFleet(a)&&!isAirGroup(a)&&a.order?.targetId)send(a.order.targetId,str(a));
    // Our own cities come first: the nearest free armies march to raise a siege, together if one is too weak. For the
    // capital, armies that lie before an enemy town break off as well.
    const foeAt=tid=>(armiesByTerr.get(tid)||[]).filter(x=>enemies.includes(x.owner)&&!isFleet(x)&&!isAirGroup(x)).reduce((n,x)=>n+unitsStrength(s,x.owner,x.units,{attacking:false,terrainId:tid,army:x}),0);
    const relieving=new Set();
    for(const t of mineT.filter(t=>s.cities[t.id]?.siege&&enemies.includes(s.cities[t.id].siege.by)).sort((x,y)=>(y.id===civ.capitalId)-(x.id===civ.capitalId)||y.pop-x.pop||x.id.localeCompare(y.id))){
      const need=foeAt(t.id)*1.1*odds,free=ledLand.filter(a=>!relieving.has(a.id)&&a.territoryId!==t.id&&!stormed.has(a.territoryId)&&(!a.order||t.id===civ.capitalId&&s.territories[a.territoryId]?.owner!==id&&a.order.targetId===a.territoryId)&&span(a.territoryId,t.id)<=90).sort((x,y)=>span(x.territoryId,t.id)-span(y.territoryId,t.id)||x.id.localeCompare(y.id));
      let have=(sent.get(t.id)||0)+unitsStrength(s,id,s.cities[t.id].garrison||{},{attacking:true,health:garrisonForce(s.cities[t.id])})*0.5;if(have>=need&&sent.get(t.id))continue;
      const pick=[];for(const a of free){if(have>=need&&pick.length)break;if(!cachedPath(id,a.territoryId,t.id,'attack'))continue;pick.push(a);have+=str(a);}
      if(have>=need)for(const a of pick)if(emit({type:'army_move',armyId:a.id,targetId:t.id,stance:'attack',fate:'occupy'})){relieving.add(a.id);send(t.id,str(a));}
    }
    for (const a of ownForces.filter(a=>!isFleet(a))) {
      if (assigned.has(a.id) || relieving.has(a.id) || a.owner !== id || !delegatedCommandActive(s,a) || a.levyUntil || frontOf(s, a.id)) continue;
      if(a.order)continue;
      if(isAirGroup(a)){const command=planDelegatedAirOrder(s,a);if(command)emit(command);continue;}
      if(!enemies.length)continue;
      const ht = s.territories[a.territoryId], myStr = str(a);
      if (s.cities[a.territoryId]?.siege?.by === id) continue;
      let best = null, bestScore = -Infinity;
      for (const t of enemyTerr) {
        const d = span(t.id, a.territoryId); if (d > 90) continue;
        const def = Math.max(1, seenDefence(s, id, t, armiesByTerr)), already = sent.get(t.id) || 0;
        if (already > def * 1.6 * odds) continue;   // enough men are there already
        const score = myStr / def - d / 60 + t.pop / 40 - already / def;
        if (myStr + already > def * 1.25 * odds && score > bestScore) { bestScore = score; best = t; }
      }
      if (best && cachedPath(id, a.territoryId, best.id, 'attack')) {
        const voyage=coordinateVoyage(s,a,best.id,{fleets:navy,reserved:liftReservations,assigned,emit});
        if(voyage.ready&&emit({type:'army_move',armyId:a.id,targetId:best.id,stance:'attack',fate:'occupy'}))send(best.id,myStr);
      }
      else if (ht?.owner !== id && mineT.length) {
        const home = mineT.map(t => [t, Math.hypot(terr(t.id).lx - terr(a.territoryId).lx, terr(t.id).ly - terr(a.territoryId).ly)]).sort((x, y) => x[1] - y[1])[0][0];
        emit({ type: 'army_move', armyId: a.id, targetId: home.id, stance: 'defend' });
      }
    }
    for(const f of navy){
      if(assigned.has(f.id)||liftReservations.has(f.id))continue;
      const command=planDelegatedFleetOrder(s,f,stayHome?[]:enemyTerr,mineT);if(command)emit(command);
    }
  }
  return orders;
}

function enemiesNow(s, id) { return Object.entries(s.diplomacy).filter(([k, r]) => r.status === 'war' && k.split('|').includes(id)); }
