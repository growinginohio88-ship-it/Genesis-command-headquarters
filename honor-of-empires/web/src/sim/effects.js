import { priced, priceLevel, wageLevel } from './prices.js';
import { tooEarlyFor } from '../data/interwar.js';
import { researchDoctrineEffects } from '../data/tech_tiers.js';
import { personAttributes, attributeFactor } from './person_attributes.js';
import { orbitalPlatform } from './military_industry.js';
import { corruptionEffects } from './corruption.js';
import { territoryTownEffects, townTradeRoutes } from './towns.js';
import { fieldWorkDefensePct, trenchProtectionFactor } from './field_works.js';
import { religionEffects, holyOrderUnitFor } from './religion.js';
import { governanceEffects } from './governance.js';
import { GALACTIC_DOCTRINES } from './galactic_war.js';
import { platformClassOf, navalRoleModernizationPct, fleetRoleShares, modernizationEffects as modernizationEffectsOf } from './modernization.js';
import { INDUSTRIAL_DOCTRINES, isDroneUnit, isArmorUnit, isArtilleryOrAirUnit } from './warfare_24.js';
import { juniorCommandersBonusPct, commandCoordinationPenalty, menPerUnit } from './command_structure.js';
import { BATTLE_PLANS, PLAN_OF_TACTIC, GOLD_SKILLS, hasShoreBombardment } from './war_depth.js';
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';
import { SANDBOX_TRAIT_BY_ID, OP_STANCES } from '../data/sandbox_traits.js';
/** Modifiers, yields and strengths. Pure functions over CampaignState; shared by the
 *  simulation and the UI so the numbers the player sees are the numbers that apply. */
import { LANDMARK_BY_TID, LANDMARK_TYPES } from '../data/landmarks.js';
import { difficultyOf, BUILDING_BY_ID, GOVERNMENT_BY_ID, LAW_BY_ID, PEOPLES, BALANCE, UNIT_BY_ID, CITY_LEVELS, TECH_BY_ID, DECISION_BY_ID, ROAD, TRADE, SIEGE, COLONY, RAIL } from '../data/rules.js';
import { TRAIT_BY_ID } from '../data/cultures.js';
import { scaledTraitEffects } from './great_people.js';
import { ownership, stillMemo, isStill, ties } from './still.js';
import { deedNationEffects, deedLandEffects } from './deeds.js';
import { POP_SCALE, MOBILISABLE } from '../data/expansion_11.js';
import { FAITH_BY_ID, FAITH_RULES, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { terr, pushNews } from './world.js';
import { civPace, shortEconomyMultiplier } from './util.js';
import { MAP_WIDTH } from '../data/active_map.js';
import { SPACE_BODY_BY_ID, MEGAPROJECT_BY_ID, FUTURE_TECH, DOOM } from '../data/future.js';
import { TECHS, ERAS } from '../data/rules.js';
const ERA_INDEX = Object.fromEntries(ERAS.map(e => [e.id, e.index]));
import { COUNTER, ROUGH, ROUGH_PENALTY, SUPPORT, OVERMATCH, WALL_AGE } from '../data/combat.js';
import { STRATEGIC, STRATEGIC_BY_ID, RES, depositsOf, EXTRACTION_COST } from '../data/resources.js';
import { campaignOf, IS_ISLES } from '../data/active_map.js';
import { ISLES_SUPPORT, ISLES_PACE } from '../data/isles_campaign.js';
import { ISLES_ARMORY } from '../data/isles_units.js';
import { transformationEffects, uniqueUnitFor } from './transform.js';
import { wonderEffects } from './wonders.js';
import { eventEffects } from './events.js';
import { councilEffects } from './council.js';
import { stabilityBreakdown, revoltYieldFactor, unrestLoss } from './administration.js';
import { taxationMods, tariffEffects, titheGold, inflationLoss, lawUpkeep } from './taxation.js';
import { projectEffects } from './projects.js';
import { canalEffects } from './canals.js';
import { programmeEffects, programmeShare } from './spending.js';
import { developmentShare } from '../data/spending.js';
import { otherFaithWeight } from './faith_shares.js';
import { INSTITUTIONS } from '../data/religion_r07.js';
import { EQUIP_TIERS, RANK_BONUS_PCT, eraWarfareBonus, isEncircled } from './military_xp.js';

export const WAR_ECONOMY = { upkeepPct: -40, recruitCostPct: -40, goldPct: 20 };
/** Changes to army pay apply one after another to what is left (-40% and -10% make -46%), so pay never reaches zero
 *  (CEO, 23 Dec 2026). Every other bonus is simply added up. */
export const stackUpkeep = (a, b) => ((100 + (a || 0)) * Math.max(10, 100 + (b || 0))) / 100 - 100;
const add = (acc, eff) => { if (eff) for (const k of Object.keys(eff)) { const v = eff[k]; if (typeof v === 'number') acc[k] = k === 'upkeepPct' ? stackUpkeep(acc[k], v) : (acc[k] || 0) + v; } return acc; };

/** Is this nation at war with anyone? Reads the relation keys directly: with 150 nations there are thousands of them. */
const _warsFrozen = new WeakMap();
function warringNations(state) {
  const set = new Set(), all = state.diplomacy || {};
  for (const key in all) if (all[key].status === 'war') { const i = key.indexOf('|'); set.add(key.slice(0, i)); set.add(key.slice(i + 1)); }
  return set;
}
/** How many of this nation's relations pass the test. Looks each partner up by name: a world of 150 nations has 11,000 pairs,
 *  and walking all of them for one nation was the slowest step of a modern turn. */
export function relationsOf(state, civId, test, first = false) {
  const all = state.diplomacy || {}, ids = state.civilizations || {}; let n = 0;
  if (Object.keys(ids).length < 12) { for (const k in all) if ((k.startsWith(civId + '|') || k.endsWith('|' + civId)) && test(all[k])) { n++; if (first) break; } return n; }
  for (const o in ids) { if (o === civId) continue; const r = all[civId < o ? civId + '|' + o : o + '|' + civId]; if (r && test(r)) { n++; if (first) break; } }
  return n;
}
export function nationAtWar(state, civId) {
  const t = ties(state); if (t) return t.war.has(civId);
  if (_modsScope?.state === state) return (_modsScope.wars ??= warringNations(state)).has(civId);
  if (Object.isFrozen(state)) { let wars = _warsFrozen.get(state); if (!wars) _warsFrozen.set(state, wars = warringNations(state)); return wars.has(civId); }
  return relationsOf(state, civId, r => r.status === 'war', true) > 0;
}
/** Known-tech lookups through a Set kept beside each `known` array (rebuilt when the array grows). */
const _knownSets = new WeakMap();
export function knownSet(known) {
  if (!known) return null;
  let e = _knownSets.get(known);
  if (!e || e.n !== known.length) { e = { n: known.length, set: new Set(known) }; _knownSets.set(known, e); }
  return e.set;
}
export const knows = (state, civId, techId) => !!knownSet(state.research?.[civId]?.known)?.has(techId);
/** Technologies with nation-wide effects (Future Era: doomsday power, counters, Global Network…). */
const EFFECT_TECHS = TECHS.filter(t => t.effects);
/** Future Era: modifiers from technologies, Future Tech levels and finished megaprojects (WeakMap cached). */
const _futureModsCache = new WeakMap();
export function futureMods(state, civId) {
  const R = state.research?.[civId]; if (!R) return {};
  const done = state.space?.[civId]?.done ?? [];
  const sig = `${R.known.length}:${R.futureLevel || 0}:${done.length}`;
  let byCiv = _futureModsCache.get(state);
  if (!byCiv) { byCiv = new Map(); _futureModsCache.set(state, byCiv); }
  const cached = byCiv.get(civId);
  if (cached && cached.sig === sig) return cached.m;
  const m = {};
  const knownSet = new Set(R.known);
  for (const t of EFFECT_TECHS) if (!t.doctrine && knownSet.has(t.id)) add(m, t.effects);
  const lv = Math.min(FUTURE_TECH.cap, R.futureLevel || 0);
  if (lv) add(m, { researchPct: FUTURE_TECH.perLevel.researchPct * lv, goldPct: FUTURE_TECH.perLevel.goldPct * lv, stability: Math.floor(lv / FUTURE_TECH.stabilityEvery) });
  for (const id of done) add(m, MEGAPROJECT_BY_ID[id]?.effects);
  byCiv.set(civId, { sig, m });
  return m;
}
/** Off-world colonies: per-YEAR yields shipped home. */
export function spaceYield(state, civId, cm = civMods(state, civId)) {
  const out = { gold: 0, research: 0, stone: 0, influence: 0, colonies: 0 };
  const S = state.space?.[civId]; if (!S) return out;
  const ministry = S.colonies?.length && Object.values(state.cities || {}).some(c => !c.ruins && c.buildings?.includes('colony_ministry') && state.territories?.[c.territoryId]?.owner === civId);
  const mult = 1 + ((cm.spacePct || 0) + (knows(state, civId, 'terraforming') ? 25 : 0) + (ministry ? 15 : 0)) / 100;
  for (const c of S.colonies || []) {
    const b = SPACE_BODY_BY_ID[c.body]; if (!b || c.arriveTurn > state.turn) continue;
    for (const k of ['gold', 'research', 'stone', 'influence']) out[k] += (b.yield[k] || 0) * c.level * mult;
    out.colonies++;
  }
  return out;
}
/** World-wide penalties from a catastrophe still under way (Nuclear Winter, Runaway Climate). */
export function worldFoodPct(state, civId, coastal) {
  const D = state.doomsday; if (!D) return 0;
  let p = 0;
  if (D.winterUntil > state.turn) p += DOOM.winter.foodPct * (knows(state, civId, 'planetary_shield') ? 0.5 : 1);
  if (D.climateUntil > state.turn && !knows(state, civId, 'climate_restoration')) p += DOOM.climate.foodPct * (coastal ? 1.5 : 1);
  return p;
}
/** Fleets are armies made only of naval units (Bronze Age seafaring). */
/** Aircraft-only formations are national air groups, never ground occupation forces. */
export const isAirGroup = army => {
  const units=Object.entries(army?.units||{}).filter(([,n])=>n>0);
  return units.length>0&&units.every(([id])=>UNIT_BY_ID[id]?.air);
};
export function airGroupRange(state,army){
  const ranges=Object.entries(army?.units||{}).filter(([id,n])=>n>0&&UNIT_BY_ID[id]?.air&&(!UNIT_BY_ID[id].requires||knows(state,army.owner,UNIT_BY_ID[id].requires))).map(([id])=>UNIT_BY_ID[id].radius||0);
  return isAirGroup(army)&&ranges.length===Object.values(army.units).filter(n=>n>0).length?Math.min(...ranges):0;
}
export function canRebaseAirGroup(state,army,tid){
  if(!isAirGroup(army)||!knows(state,army.owner,'aviation'))return false;
  const city=state.cities?.[tid],to=terr(tid),from=terr(army.territoryId);
  const orbital=Object.keys(army.units||{}).some(id=>orbitalPlatform(UNIT_BY_ID[id]));
  return !!(city&&!city.ruins&&!city.siege&&state.territories?.[tid]?.owner===army.owner&&from&&to&&(!orbital||tid===army.territoryId||city.buildings?.includes('launch_complex'))&&Math.hypot(Math.min(Math.abs(to.lx-from.lx),MAP_WIDTH-Math.abs(to.lx-from.lx)),to.ly-from.ly)<=airGroupRange(state,army));
}
export const isFleet = (army) => !!army && Object.keys(army.units || {}).length > 0 && Object.keys(army.units).every(u => UNIT_BY_ID[u]?.naval);
export const hasHarbor = (state, tid) => !!state.cities[tid]?.buildings?.includes('harbor') && !state.cities[tid].ruins;
/** Cost of one land step from a to b: half a step on roads (a third once paved by Engineering). */
export function stepCost(state, civId, a, b) {
  const terrain = terr(b)?.terrain;
  const people = PEOPLES[state.civilizations?.[civId]?.people];
  const terrainCost = people?.effects?.movementCostTerrain?.[terrain] ?? 1;
  if (!(state.territories[a]?.roads > 0 && state.territories[b]?.roads > 0)) return terrainCost;
  if (!terr(a).adj.includes(b)) return 1;
  // railways carry armies only through their own and allied land
  const friendly = (t) => { const o = state.territories[t].owner; return o === civId || (o && state.diplomacy[[civId, o].sort().join('|')]?.status === 'alliance'); };
  if (state.territories[a].roads >= 2 && state.territories[b].roads >= 2 && friendly(a) && friendly(b) && knows(state, civId, 'railways')) return RAIL.stepCost;
  const romanBonus = CULTURAL_PILLARS[state.civilizations?.[civId]?.people]?.romanRoads ? 0.85 : 1;
  return (knows(state, civId, 'engineering') ? ROAD.pavedStepCost : ROAD.stepCost) * romanBonus * terrainCost;
}
/** Maximum number of trade agreements a nation can hold. */
export function tradeCapacity(state, civId) {
  if (!knows(state, civId, 'currency')) return 0;
  let markets = 0, harbors = 0, guilds = 0, exchanges = 0;
  for (const c of Object.values(state.cities)) if (state.territories[c.territoryId]?.owner === civId && !c.ruins) { if (c.buildings.includes('market') || c.buildings.includes('stock_exchange')) markets++; if (c.buildings.includes('stock_exchange')) exchanges++; if (c.buildings.includes('harbor')) harbors++; if (c.buildings.includes('guild_hall')) guilds++; }
  return TRADE.baseRoutes + guilds + exchanges + (knows(state, civId, 'mercantilism') ? 1 : 0) + (Object.values(state.organisations || {}).some(o => o.kind === 'trade' && o.members.includes(civId)) ? 1 : 0) + Math.floor(markets / TRADE.perMarkets) + (harbors ? TRADE.harborBonus : 0) + (knows(state, civId, 'trade_networks') ? TRADE.networksBonus : 0) + townTradeRoutes(state, civId);
}
export function tradeAgreements(state, civId) {
  return Object.entries(state.diplomacy).filter(([k, r]) => r.trade && k.split('|').includes(civId)).map(([k]) => k.split('|').find(x => x !== civId));
}
/** Effective wall level of a city (walls scaled by how much of them still stands). */
/** Protection of a city's walls: their level, how whole they are and, when the attacker is known (his units, or just
 *  his age as { era }), how much of it his weapons leave (WALL_AGE). */
export const effectiveWalls = (city, attacker = null) => city?.walls ? city.walls * Math.max(0, city.wallHp ?? 100) / 100 * (attacker ? wallHold(city.walls, attacker) : 1) : 0;
/** Share (0..1) of a fortification's protection that holds against an attacker, by the age it was built for. */
export function fortHold(builtFor, attacker) {
  const at = (era, heavy) => era < WALL_AGE.firearmsEraIndex ? 1 : WALL_AGE.byGap[Math.min(WALL_AGE.byGap.length - 1, Math.max(0, era + (heavy && era >= WALL_AGE.heavyEraIndex ? 1 : 0) - builtFor))];
  if (Number.isFinite(attacker?.era)) return at(attacker.era, false);
  let total = 0, lost = 0, most = 0;
  for (const [id, n] of Object.entries(attacker || {})) {
    const u = UNIT_BY_ID[id]; if (!u || !(n > 0) || u.naval || u.air || u.role === 'support') continue;
    const w = n * Math.max(1, (u.attack || 0) + (u.defense || 0)); total += w;
    const share = 1 - at(ERA_INDEX[u.era] ?? 0, u.role === 'armor' || (u.siege || 0) >= WALL_AGE.heavySiege);
    lost += w * share; most = Math.max(most, share);
  }
  return total ? 1 - Math.min(most, 1.5 * lost / total) : 1; // the gap that the newest weapons open serves the whole army
}
export const wallHold = (level, attacker) => fortHold(WALL_AGE.builtFor[Math.max(0, Math.min(WALL_AGE.builtFor.length - 1, Math.round(level || 0)))], attacker);
/** One line for the player when a city's walls belong to an earlier age than the weapons now in use, or ''. */
export function wallAgeNote(city, eraIndex) {
  const hold = city?.walls ? wallHold(city.walls, { era: eraIndex }) : 1;
  return hold >= 1 ? '' : hold < WALL_AGE.overrun ? 'obsolete: they cannot stop the weapons of this age' : `ageing: they keep ${Math.round(hold * 100)}% of their strength against the weapons of this age`;
}
/** Walls this attacker does not need to besiege: he drives or shoots straight through them. */
export const wallsOverrun = (city, attacker) => (city?.walls || 0) > 0 && wallHold(city.walls, attacker) < WALL_AGE.overrun;
export function foodStoreCap(city) {
  return SIEGE.foodStoreBase + SIEGE.foodStorePerLevel * (city?.level || 1) + (city?.buildings?.includes('granary') ? SIEGE.granaryStore : 0);
}

/* civMods cache. Frozen states (UI snapshots, the AI's planning view) never change, so they are cached for good;
 * the working state of a turn is cached only inside pipeline stages that cannot change a nation's modifiers. */
const _modsFrozen = new WeakMap();
let _modsScope = null;
export function withModsCache(state, fn) { const prev = _modsScope; _modsScope = { state, map: new Map() }; try { return fn(); } finally { _modsScope = prev; } }
/** Read-only work on a changing state: share the modifiers already worked out, or keep them for the length of `fn`. */
export const sharingMods = (state, fn) => _modsScope?.state === state ? fn() : withModsCache(state, fn);
export function invalidateMods(civId) { _modsScope?.map.delete(civId); }
/** Nation-wide modifiers: government, laws, people, leader. */
export function civMods(state, civId) {
  let map = null;
  if (_modsScope && _modsScope.state === state) map = _modsScope.map;
  else if (Object.isFrozen(state)) { map = _modsFrozen.get(state); if (!map) { map = new Map(); _modsFrozen.set(state, map); } }
  if (!map) return computeCivMods(state, civId);
  let m = map.get(civId); if (!m) { m = Object.freeze(computeCivMods(state, civId)); map.set(civId, m); }
  return m;
}
function computeCivMods(state, civId) {
  const civ = state.civilizations[civId];
  const m = {};
  if (!civ) return m;
  add(m, GOVERNMENT_BY_ID[civ.government]?.effects);
  for (const l of state.lawsAndDecisions[civId]?.laws ?? []) add(m, LAW_BY_ID[l]?.effects);
  if (civ.people) add(m, PEOPLES[civ.people]?.effects);
  if (civ.people && CULTURAL_PILLARS[civ.people]) add(m, CULTURAL_PILLARS[civ.people].effects);
  if ((civ.postWarBoomUntil || 0) > (state.turn || 0)) m.growthPct = (m.growthPct || 0) + 15;
  for (const tid of civ.customTraits || []) add(m, SANDBOX_TRAIT_BY_ID[tid]?.effects);
  const operationalDoctrine = {};
  if (civ.galacticDoctrine) add(operationalDoctrine, GALACTIC_DOCTRINES[civ.galacticDoctrine]?.effects);
  if (civ.industrialDoctrine && INDUSTRIAL_DOCTRINES[civ.industrialDoctrine]?.requires?.every(id=>knows(state,civId,id))) add(operationalDoctrine, INDUSTRIAL_DOCTRINES[civ.industrialDoctrine]?.effects);
  add(m, operationalDoctrine);
  add(m, researchDoctrineEffects(state.research?.[civId]?.known, operationalDoctrine));
  if (civ.faith) add(m, FAITH_BY_ID[civ.faith]?.effects);
  if (civ.ideology) add(m, IDEOLOGY_BY_ID[civ.ideology]?.effects);
  if (civ.nuclear) add(m, { stability: 5 });
  // Build 1.1 war economy: from the Industrial era a nation at war mobilises its whole economy, so mass armies
  // become affordable in wartime (cheaper divisions, lower pay and upkeep) while peacetime armies stay lean
  if ((ERA_INDEX[civ.eraId] ?? 0) >= 5 && nationAtWar(state, civId)) add(m, WAR_ECONOMY);
  add(m, futureMods(state, civId));
  for (const o of Object.values(state.organisations || {})) if (o.members.includes(civId)) add(m, o.kind === 'world' ? { stability: 5, influence: 0.5 } : o.kind === 'trade' ? { tradePct: 20 } : {});
  if (knows(state, civId, 'banking')) { m.goldPct = (m.goldPct || 0) + 15; m.tradePct = (m.tradePct || 0) + 25; }
  add(m, transformationEffects(state, civId));
  if (campaignOf(state) === 'isles') { add(m, ISLES_PACE); if (civ.isPlayer) add(m, ISLES_SUPPORT[state.settings?.difficulty] || {}); }
  add(m, wonderEffects(state, civId));
  add(m, eventEffects(state, civId));
  add(m, councilEffects(state, civId));
  add(m, taxationMods(state, civId)); // R06b: exemptions and tariffs
  add(m, projectEffects(state, civId)); // R04b: permanent great works
  add(m, canalEffects(state, civId)); // tolls of the Suez and Panama canals
  add(m, programmeEffects(state, civId)); // spending programmes
  add(m, governanceEffects(state, civId));
  add(m, religionEffects(state, civId));
  if (civ.eventStability) add(m, { stability: civ.eventStability });
  for (const d of state.lawsAndDecisions[civId]?.active ?? []) if (d.until > state.turn) add(m, DECISION_BY_ID[d.id]?.effects);
  if (civ.leaderGpId) {
    const gp = state.greatPeople[civ.leaderGpId];
    if (gp?.alive !== false && gp) add(m, scaledTraitEffects(gp, 'leader'));
  }
  add(m, deedNationEffects(state, civId)); // what the ruler and the council are known for
  if (knows(state, civId, 'philosophy')) m.researchPct = (m.researchPct || 0) + 15;
  if (knows(state, civId, 'mining')) { m.stonePct = (m.stonePct || 0) + 25; m.goldPct = (m.goldPct || 0) + 10; }
  return m;
}

/** What a set of buildings does together. The same set always does the same, so each is added up once. */
const _buildingSets = new Map();
function buildingEffects(buildings, short, dry) {
  let key = buildings.join(); if (dry) key += '|dry'; if (short) for (const k in short) if (short[k]) key += '|' + k;
  let sum = _buildingSets.get(key);
  if (!sum) {
    sum = {};
    for (const b of buildings) { const d = BUILDING_BY_ID[b]; if (short && d?.fuel && Object.keys(d.fuel).some(k => short[k]) || dry && d?.run) continue; add(sum, d?.effects); } // a factory without coal stands idle
    if (_buildingSets.size > 6000) _buildingSets.clear();
    _buildingSets.set(key, sum);
  }
  return { ...sum };
}
/** Territory modifiers: buildings, governor, natural landmark. */
export function territoryMods(state, tid) {
  const city = state.cities[tid];
  const t = state.territories[tid];
  const short = t?.owner ? state.civilizations[t.owner]?.shortages : null;
  const m = city && !city.ruins ? buildingEffects(city.buildings, short, !!state.civilizations?.[state.territories[tid]?.owner]?.worksDry) : {};
  if (t?.governorId) { const gp = state.greatPeople[t.governorId]; if (gp) { add(m, scaledTraitEffects(gp, 'governor')); const known = deedLandEffects(gp); if (known) add(m, known); } }
  if (t?.faithInstitution) add(m, INSTITUTIONS[t.faithInstitution.kind]?.effects); // R07: monastery, madrasa, vihara…
  const lm = t?.owner && LANDMARK_BY_TID.get(tid); if (lm) add(m, LANDMARK_TYPES[lm.type].effects);   // a natural landmark (0.35)
  if (t?.owner && state.towns?.[tid]) add(m, territoryTownEffects(state, tid).mods); // satellite towns (5 Dec 2026)
  return m;
}

export function effectiveFertility(state, tid, civId) {
  const mt = terr(tid);
  let f = mt.fertility;
  const civ = state.civilizations[civId];
  const p = civ?.people ? PEOPLES[civ.people] : null;
  if (p?.effects?.desertFertility && mt.terrain === 'desert') f = Math.max(f, p.effects.desertFertility);
  if (p?.effects?.arcticFertility && mt.terrain === 'arctic') f = Math.max(f, p.effects.arcticFertility);
  return f;
}

export function capacity(state, tid) {
  const mt = terr(tid);
  const t = state.territories[tid];
  const tm = territoryMods(state, tid);
  const level = state.cities[tid]?.level ?? 0;
  const f = effectiveFertility(state, tid, t.owner);
  // soft cap: huge, empty territories cannot hold millions (raw capacity flattens toward ~120k at village level)
  const raw = Math.max(3, mt.area * BALANCE.capacityPerArea * f);
  const base = 120 * (1 - Math.exp(-raw / 120)) * (1 + 0.25 * Math.max(0, level - 1));
  const land = base * (1 + (tm.capacityPct || 0) / 100) * (t.owner ? 1 : 0.6);
  // a great city is fed by its trade: it always has room for the people its own rank requires
  return level > 1 ? Math.max(land, CITY_LEVELS[level - 1]?.minPop ?? 0) : land;
}

/** Per-YEAR yields of one owned territory, before nation-wide upkeep. */
/** People (thousands) represented by one unit of territory population in this era. */
export const popScale = (eraId) => POP_SCALE[eraId] ?? 1;
/** Manpower relative to the old flat 8% rule: more people per unit of land, a smaller share called up. */
export const manpowerFactor = (eraId) => popScale(eraId) * (MOBILISABLE[eraId] ?? 0.05) / BALANCE.manpowerCapShare;

// A breakthrough changes available technology immediately, but population and mobilisation
// grow into the new era. Historical starts and old saves keep their established era scale.
function demographicValue(state, civId, field, target) {
  const civ = state?.civilizations?.[civId], tr = civ?.demographicTransition;
  const from = tr?.[field];
  if (!tr || tr.eraId !== civ.eraId || !Number.isFinite(from) || from <= 0 ||
      !Number.isFinite(tr.startTurn) || !Number.isFinite(tr.turns) || tr.turns <= 0) return target;
  const progress = Math.max(0, Math.min(1, ((Number(state.turn) || 0) - tr.startTurn) / tr.turns));
  return progress >= 1 ? target : from * Math.pow(target / from, progress);
}
export function populationScaleForCiv(state, civId) {
  return demographicValue(state, civId, 'fromPopulation', popScale(state?.civilizations?.[civId]?.eraId));
}
export function manpowerFactorForCiv(state, civId) {
  return demographicValue(state, civId, 'fromManpower', manpowerFactor(state?.civilizations?.[civId]?.eraId));
}
export function beginDemographicTransition(state, civId, nextEra) {
  const civ = state?.civilizations?.[civId];
  if (!civ || nextEra === civ.eraId || !POP_SCALE[nextEra]) return;
  const fromPopulation = populationScaleForCiv(state, civId);
  const fromManpower = manpowerFactorForCiv(state, civId);
  const ratio = Math.max(popScale(nextEra) / fromPopulation, manpowerFactor(nextEra) / fromManpower, 1);
  // F-15: the era changes immediately; people and mobilization change gradually.
  const turns = Math.max(4, Math.ceil(Math.log(ratio) / Math.log(1.02)));
  civ.demographicTransition = { eraId: nextEra, startTurn: Number(state.turn) || 0, turns, fromPopulation, fromManpower, maxGrowth: .02 };
  if(state.meta)pushNews(state,{kind:'population',text:`${civ.displayName||'This nation'} begins a demographic transition. Population and mobilization scales change by at most 2% per turn; the new era does not multiply its people overnight.`,civIds:[civId],importance:civ.isPlayer?2:0});
}
/** Resume an older fast transition from its current value, without a jump on load. */
export function migrateDemographicTransition(state,civId){
 const c=state.civilizations?.[civId],tr=c?.demographicTransition;
 if(!tr||tr.eraId!==c.eraId||tr.maxGrowth===.02)return;
 const fromPopulation=populationScaleForCiv(state,civId),fromManpower=manpowerFactorForCiv(state,civId);
 const ratio=Math.max(popScale(c.eraId)/fromPopulation,manpowerFactor(c.eraId)/fromManpower,1);
 c.demographicTransition={eraId:c.eraId,startTurn:Number(state.turn)||0,turns:Math.max(4,Math.ceil(Math.log(ratio)/Math.log(1.02))),fromPopulation,fromManpower,maxGrowth:.02};
}
/** People (thousands) one unit of population stands for in a land: its nation's age, and how densely peopled it is. */
export const folkScale = (state, t, civId = t?.owner) => populationScaleForCiv(state, civId) * densityOf(t);
/** How crowded a land is beside its nation's average: its own density, and what is left of the change of rulers. */
export const densityOf = (t) => (t?.folk ?? 1) * (t?.newRule ?? 1);
/** A land passes to another nation. The same people live there the day after: when the two nations count people by
 *  different ages, `newRule` carries the difference. The land's yields do not change with it. */
export function changeRuler(state, t, newOwner) {
  const from = t.owner, before = from && state.civilizations?.[from] ? populationScaleForCiv(state, from) : 0;
  t.owner = newOwner;
  const after = newOwner && state.civilizations?.[newOwner] ? populationScaleForCiv(state, newOwner) : 0;
  if (!(before > 0) || !(after > 0) || before === after) return;
  t.newRule = (t.newRule ?? 1) * before / after;
  if (Math.abs(t.newRule - 1) < 1e-6) delete t.newRule;
}
/** Under new rulers a land slowly grows, or thins out, to the numbers their age can feed: 2% a turn. */
export function settlePeopleUnderRuler(t) {
  if (t.newRule == null) return;
  t.newRule = t.newRule < 1 ? Math.min(1, t.newRule * 1.02) : Math.max(1, t.newRule / 1.02);
  if (t.newRule === 1) delete t.newRule;
}
/** Real people (thousands) in a nation. */
export function peopleOf(state, civId) {
  let n = popOf(state, civId); for (const t of Object.values(state.territories)) if (t.owner === civId && (t.folk != null || t.newRule != null)) n += t.pop * (densityOf(t) - 1);
  return n * populationScaleForCiv(state, civId);
}
/** Manpower (thousands of men) one regiment or division costs: its men for land units, its crew for ships and aircraft. */
export function unitManpower(unitId) {
  const d = UNIT_BY_ID[unitId]; if (!d) return 0.5;
  if (d.naval || d.air) return isDroneUnit(unitId)?(d.manpower??0.2):(d.men?d.men/1000:d.manpower??0.5);
  return menPerUnit(unitId) / 1000;
}
export function territoryYield(state, tid) {
  const t = state.territories[tid];
  const civId = t.owner;
  const mt = terr(tid);
  const cm = civMods(state, civId);
  const tm = territoryMods(state, tid);
  const civ = state.civilizations[civId];
  const prod = Math.max(0, Math.min(1, (t.integration ?? 100) / 100)) * Math.max(0, Math.min(1, 1 - (t.devastation || 0) / 100)) * Math.max(0, revoltYieldFactor(t)); // R06: rebels hold the countryside
  const pop = t.pop;
  const f = effectiveFertility(state, tid, civId);
  let food = (BALANCE.baseFoodPerYear + pop * BALANCE.foodYieldPerYear) * (0.55 + 0.65 * f);
  let foodPct = (cm.foodPct || 0) + (tm.foodPct || 0);
  if (mt.terrain === 'plains' && knows(state, civId, 'animal_husbandry')) foodPct += 10;
  if (mt.coastal && cm.coastalFoodPct) foodPct += cm.coastalFoodPct;
  if (t.blockadedBy && tm.harbor) foodPct -= BUILDING_BY_ID.harbor.effects.foodPct; // a blockaded port loses its fishing fleet
  if (state.doomsday) foodPct += worldFoodPct(state, civId, mt.coastal);
  food *= 1 + foodPct / 100;
  const needs = state.towns?.[tid] ? territoryTownEffects(state, tid).needs : {}; // what the satellite towns consume
  const foodUse = pop * BALANCE.foodPerPopPerYear + (needs.food || 0);
  let wood = BALANCE.woodBasePerYear + (tm.wood || 0) + (mt.terrain === 'woodland' ? 0.35 + (tm.wood ? 0.8 : 0) : mt.terrain === 'jungle' ? 0.25 + (tm.wood ? 0.6 : 0) : 0);
  wood *= 1 + ((cm.woodPct || 0) + (tm.woodPct || 0)) / 100;
  let stone = BALANCE.stoneBasePerYear + (tm.stone || 0) + (mt.terrain === 'mountains' ? 0.3 + (tm.stone ? 0.6 : 0) : 0);
  stone *= 1 + ((cm.stonePct || 0) + (tm.stonePct || 0)) / 100;
  const landRate = civ?.taxRate ?? 50;
  const tax = (landRate > 75 ? 75 + (landRate - 75) * 0.35 : landRate) / 50; // diminishing revenue above 75%
  const blockaded = !!t.blockadedBy;
  const harborGold = blockaded && tm.harbor ? BUILDING_BY_ID.harbor.effects.gold : 0;
  let gold = (pop * BALANCE.goldPerPopPerYear * tax + (tm.gold || 0) - harborGold + (t.roads >= 2 ? RAIL.gold : t.roads > 0 ? ROAD.gold : 0)) * (1 + ((cm.goldPct || 0) + (tm.goldPct || 0)) / 100) * (t.prosperity ?? 1); // how rich the land is (sim/real_powers.js)
  // Occupation and devastation reduce production, not the upkeep of surviving towns.
  const research = (tm.research || 0); // realm research adds a population term in realmYield
  const influence = (tm.influence || 0);
  return {
    food: Math.max(0, food * prod), foodUse, wood: wood * prod - (needs.wood || 0), stone: stone * prod - (needs.stone || 0), gold: gold * prod - (needs.gold || 0),
    research: research * prod, influence: influence * prod,
    manpower: pop * BALANCE.manpowerPerPopPerYear * (1 + ((cm.manpowerPct || 0) + (tm.manpowerPct || 0)) / 100) * prod * manpowerFactorForCiv(state, civId),
    manpowerPop: pop * (1 + (tm.manpowerPct || 0) / 100),
    stability: (tm.stability || 0),
  };
}

/** Per-YEAR realm totals including army upkeep and trade. */
const _yieldFrozen = new WeakMap();
const ownershipOfFrozen=ownership; // one index for a world that does not change (sim/still.js)
const ownedLand=(state,id)=>{const index=ownershipOfFrozen(state);return index?(index.land.get(id)||[]):Object.values(state.territories).filter(t=>t.owner===id);};
const ownedCities=(state,id)=>{const index=ownershipOfFrozen(state);return index?(index.cities.get(id)||[]):Object.values(state.cities).filter(c=>state.territories[c.territoryId]?.owner===id);};
const ownedArmies=(state,id)=>{const index=ownershipOfFrozen(state);return index?(index.armies.get(id)||[]):Object.values(state.armies).filter(a=>a.owner===id);};
/** Per-YEAR realm totals; cached for frozen states (UI snapshots, the AI's planning view). */
export function realmYield(state, civId) {
  // Reading a nation's books changes nothing, so its modifiers are worked out once for all of its lands.
  if (!Object.isFrozen(state) && isStill(state)) return stillMemo(state, 'yield:' + civId, () => sharingMods(state, () => computeRealmYield(state, civId)));
  if (!Object.isFrozen(state)) return _modsScope?.state === state ? computeRealmYield(state, civId) : withModsCache(state, () => computeRealmYield(state, civId));
  let map = _yieldFrozen.get(state); if (!map) { map = new Map(); _yieldFrozen.set(state, map); }
  let y = map.get(civId); if (!y) { y = Object.freeze(computeRealmYield(state, civId)); map.set(civId, y); }
  return y;
}
/** % more influence from Legacy above the world's average. */
export function legacyInfluence(state, civId) {
  const avg = state.legacyAverage || 0, own = state.civilizations?.[civId]?.score || 0;
  return avg > 0 && own > avg ? Math.round(Math.min(60, 20 * Math.log2(own / avg))) : 0;
}
function computeRealmYield(state, civId) {
  const tot = { food: 0, foodUse: 0, wood: 0, stone: 0, gold: 0, research: 0, influence: 0, manpower: 0, upkeepGold: 0, upkeepFood: 0, trade: 0, pop: 0, manpowerPop: 0 };
  let colonies=0;
  for (const t of ownedLand(state,civId)) {
    if(t.colony)colonies++;
    const y = territoryYield(state, t.id);
    for (const k of Object.keys(y)) if (k in tot) tot[k] += y[k];
    tot.pop += t.pop;
  }
  const cm = civMods(state, civId);
  const _civ = state.civilizations?.[civId];
  const eraIdx = ERA_INDEX[_civ?.eraId] ?? 0;
  // Build 2.4 pacing: scale late-era research & industrial/future output so full campaigns run ~400-600 turns
  const eraResScale = 1 + eraIdx * 0.25 + (eraIdx >= 5 ? (eraIdx - 4) * 0.35 : 0);
  const _D = difficultyOf(state), diffPct = (_civ?.isPlayer ? _D.playerYieldPct : _D.aiYieldPct) || 0;
  tot.research = (tot.research + BALANCE.researchBasePerYear + (cm.research || 0) + BALANCE.researchSqrtPop * Math.sqrt(tot.pop)) * (1 + ((cm.researchPct || 0) + diffPct) / 100) * eraResScale;
  tot.gold *= 1 + diffPct / 100;
  if (eraIdx >= 4) {
    tot.gold *= 1 + (eraIdx - 3) * 0.28;
    tot.stone *= 1 + (eraIdx - 3) * 0.35;
  }
  // Build 1.1: from the Industrial era, industry turns a working population into materials
  if (eraIdx >= 5) {
    tot.stone += tot.pop * 0.02 * (eraIdx - 4) * (1 + (cm.stonePct || 0) / 100);
    tot.gold += tot.pop * 0.05 * (1 + (cm.goldPct || 0) / 100);
  }
  const _weGold = _civ?.warExhaustion || 0;
  if (_weGold >= 25) tot.gold *= Math.max(0.75, 1 - Math.floor(_weGold / 10) / 100);
  const wonderCount = Object.values(state.wonders?.built || {}).filter(w => w.owner === civId).length;
  const bonds = ties(state), partnerCount = bonds ? bonds.partner.get(civId) || 0 : relationsOf(state, civId, r => r.trade || r.status === 'alliance');
  const stabBonus = (_civ?.stability ?? 70) >= 80 ? 0.5 : 0;
  const baseInf = BALANCE.influenceBasePerYear + eraIdx * 0.4 + wonderCount * 0.6 + Math.min(2.5, partnerCount * 0.25) + stabBonus + (cm.influence || 0);
  // Legacy speaks for a nation: twice the average fame of the world brings a fifth more influence, up to three fifths.
  tot.fame = legacyInfluence(state, civId);
  tot.influence = (tot.influence + baseInf) * (1 + ((cm.influencePct || 0) + tot.fame) / 100);
  // trade routes (Bronze Age): value is fixed when routes are traced each turn
  for (const r of Object.values(state.trade?.routes || {})) {
    if (r.cut || (r.a !== civId && r.b !== civId)) continue;
    let v = r.value;
    if (knows(state, civId, 'trade_networks')) v *= TRADE.networksMult;
    if (r.kind === 'sea') { const lv = state.piracy?.byCiv?.[civId] || 0; if (lv >= 40) v *= 1 - Math.min(0.5, lv / 150); } // pirates prey on sea lanes
    v *= 1 + (cm.tradePct || 0) / 100;
    tot.trade += v;
  }
  tot.trade *= tariffEffects(_civ).goldMult; // R06b: tariffs scale the state's share of trade
  tot.gold += tot.trade;
  // colonial goods (Renaissance): every colony ships goods home
  tot.colonial = colonies * COLONY.goodsPerColony * (1 + ((knows(state, civId, 'mercantilism') ? COLONY.mercantilismPct : 0) + (cm.colonialPct || 0)) / 100);
  tot.gold += tot.colonial;
  // off-world colonies (Future Era)
  const sp = spaceYield(state, civId, cm);
  tot.space = sp.gold; tot.gold += sp.gold; tot.stone += sp.stone; tot.influence += sp.influence;
  tot.research += sp.research * (1 + (cm.researchPct || 0) / 100);
  // Bounded space-only population and life-support production, proportional to actual arrived colony levels.
  if(_civ?.exile){
    const levels=(state.space?.[civId]?.colonies||[]).filter(col=>SPACE_BODY_BY_ID[col.body]&&!SPACE_BODY_BY_ID[col.body].station&&col.arriveTurn<=state.turn).reduce((n,col)=>n+Math.max(0,Math.min(3,col.level||0)),0);
    // One colony level represents 225,000 inhabitants at Future population scale.
    // At 2% mobilization a developed level-2 colony can support three 3,000-person ODST regiments, but must accumulate and pay manpower.
    const pop=levels*0.75;tot.pop+=pop;tot.manpowerPop+=pop;tot.manpower+=levels*0.20;tot.food+=levels*2;tot.foodUse+=levels*0.7;tot.wood+=levels*0.4;tot.stone+=levels*0.6;tot.gold+=levels*2.5;
  }
  // R06: unrest below 40 stability costs up to 20% of gold, research and influence (martial law halves it)
  tot.tithe = titheGold(_civ, tot.pop); tot.gold += tot.tithe; // R06b: the church tax
  const infl = inflationLoss(_civ); if (infl) { tot.inflationLoss = infl; tot.gold *= 1 - infl; tot.trade *= 1-infl; } // R06b: inflation eats gold income
  tot.lawUpkeep = lawUpkeep(state, civId); // RC-06: apply fixed law bill after income losses, never discount it through corruption.
  const unrest = unrestLoss(state, civId);
  const earned = tot.influence > 0; // unrest and corruption take from what is earned; they do not make laws cheaper
  if (unrest) { tot.unrestLoss = unrest; tot.gold *= 1 - unrest; tot.trade *= 1-unrest; tot.research *= 1 - unrest; if (earned) tot.influence *= 1 - unrest; }
  const integrity=corruptionEffects(state,civId);
  const leakedTrade=Math.max(0,Math.min(tot.trade,tot.gold))*integrity.trade;
  const leakedGold=Math.min(Math.max(0,tot.gold),Math.max(0,tot.gold-tot.trade)*integrity.gold+leakedTrade);
  tot.trade-=leakedTrade;tot.gold-=leakedGold;tot.corruptionLoss=leakedGold;
  tot.research*=1-integrity.research;if(earned)tot.influence*=1-integrity.influence;
  tot.influenceBeforeLaws=tot.influence;tot.influence-=tot.lawUpkeep||0;
  const upkeepMult = (1 + (cm.upkeepPct || 0) / 100) * wageLevel(state, civId); // a rich nation pays rich wages (prices.js); // discounts were already taken one after another (stackUpkeep)
  for (const a of ownedArmies(state,civId)) addUpkeep(tot, a.units, upkeepMult);
  for (const c of ownedCities(state,civId)) addUpkeep(tot, c.garrison, upkeepMult * 0.6);
  for(const col of state.space?.[civId]?.colonies||[])if(col.arriveTurn<=state.turn){addUpkeep(tot,col.units,upkeepMult);addUpkeep(tot,col.returnGround,upkeepMult);}
  if(_civ?.exile?.units)addUpkeep(tot,_civ.exile.units,upkeepMult);
  for(const e of state.space?.[civId]?.expeditions||[])addUpkeep(tot,{[e.unitId]:e.count},upkeepMult);
  // Procurement leakage is a financial cost, not additional biological food consumption.
  tot.upkeepGold *= 1+integrity.military;
  tot.equipmentServiceGold=(tot.equipmentServiceGold||0)*(1+integrity.military);
  tot.militaryGold=tot.upkeepGold;
  const warLogistics=nationAtWar(state,civId)?tot.militaryGold*(.08+.025*eraIdx):0;
  tot.warLogisticsGold=warLogistics;tot.upkeepGold+=warLogistics;
  // Mines and wells: wages, pit props and machines, a fixed sum each turn for every deposit with its works.
  const known = r => knows(state, civId, r.reveal), perYear = 1 / Math.max(0.01, civPace(state, civId));
  for (const t of ownedLand(state, civId)) {
    const city = state.cities[t.id]; if (!city || city.ruins) continue;
    for (const id of depositsOf(terr(t.id))) {
      const run = EXTRACTION_COST[id]?.run, r = STRATEGIC_BY_ID[id]; if (!run || !city.buildings.includes(r.extract) || !known(r)) continue;
      tot.worksGold = (tot.worksGold || 0) + (run.gold || 0) * perYear; tot.wood -= (run.wood || 0) * perYear; tot.stone -= (run.stone || 0) * perYear;
    }
  }
  // the works of the later ages eat wood and stone; while the yards are empty they stand still and eat nothing
  if (eraIdx >= 5) { const need = { wood: 0, stone: 0 }; for (const c of ownedCities(state, civId)) if (!c.ruins) for (const b of c.buildings) { const run = BUILDING_BY_ID[b]?.run; if (run) { need.wood += run.wood; need.stone += run.stone; } }
    tot.worksNeed = need; if (!_civ?.worksDry) { tot.wood -= need.wood; tot.stone -= need.stone; } }
  tot.upkeepGold += tot.worksGold || 0;
  // Spending programmes are paid like upkeep, as a share of income (sim/spending.js).
  if ((ERA_INDEX[_civ?.eraId] ?? 0) >= 5) for (const c of ownedCities(state, civId)) if (!c.ruins) for (const b of c.buildings) tot.upkeepGold += BUILDING_BY_ID[b]?.upkeep?.gold || 0; // plants that cost money to run
  const _dev = developmentShare(TECH_BY_ID[state.research?.[civId]?.current]); if (_dev) { tot.developmentGold = Math.max(0, tot.gold) * _dev; tot.upkeepGold += tot.developmentGold; }
  { const svc = publicServices(_civ?.eraId, tot.gold); /* War does not automatically create a free civilian-budget saving. */ if (svc > 0) { tot.servicesGold = svc; tot.upkeepGold += svc; } }
  if (_civ?.programmes) { tot.programmeGold = Math.max(0, tot.gold) * programmeShare(_civ); tot.upkeepGold += tot.programmeGold; }
  return tot;
}
/**
 * From the Industrial Era on a state pays for schools, pensions, police and offices, and a rich state pays the larger part:
 * a small one a few percent of its income, a great power up to two fifths. Before, great powers had so much gold left over
 * that nothing had a price for them (28 Dec 2026). The middle is the yearly income at which a quarter goes this way.
 */
const SERVICES = { most: { industrial: 0.5, modern: 0.5, future: 0.55 }, middle: { industrial: 300, modern: 700, future: 1300 } };
export function publicServices(eraId, gold) { const m = SERVICES.middle[eraId]; return m && gold > 0 ? gold * SERVICES.most[eraId] * gold / (gold + m) : 0; }
function addUpkeep(tot, units, mult) {
  for (const [u, n] of Object.entries(units || {})) {
    const def = UNIT_BY_ID[u]; if (!def) continue;
    const base=def.upkeep.gold||0;
    // Routine servicing of powered equipment is part of upkeep, not a second
    // repair charge. Value-based floor only for fuel-dependent Industrial+ units.
    const service=requiresIndustrialProduction(def)?Math.max(0,(def.cost.gold||0)*.0125-base):0;
    tot.equipmentServiceGold=(tot.equipmentServiceGold||0)+service*n*mult;
    tot.upkeepGold += (base+service)*n*mult;
    tot.upkeepFood += (def.upkeep.food || 0) * n * mult;
  }
}
export function popOf(state, civId) { let p = 0; for (const t of Object.values(state.territories)) if (t.owner === civId) p += t.pop; if(state.civilizations?.[civId]?.exile)p+=(state.space?.[civId]?.colonies||[]).filter(col=>SPACE_BODY_BY_ID[col.body]&&!SPACE_BODY_BY_ID[col.body].station&&col.arriveTurn<=state.turn).reduce((n,col)=>n+Math.max(0,Math.min(3,col.level||0))*0.75,0);return p; }

/** Stability 0..100. R06: every term is listed by stabilityBreakdown (sim/administration.js), which replaces the
 *  flat territory-size penalty with governing capacity, caps the unintegrated and war terms, adds taxes and
 *  keeps spy, battle and government-change effects as timed modifiers. */
export function nationStability(state, civId) {
  return stabilityBreakdown(state, civId).total;
}
/** The culture region a nation calls home (the player's from its capital's land). */
export function homeRegion(state, civ) {
  if (!civ) return null;
  if (civ.cultureId && civ.cultureId !== 'player') return civ.cultureId;
  const cap = civ.capitalId ?? Object.values(state.territories).find(t => t.owner === civ.id)?.id;
  return cap ? terr(cap).cultureId : null;
}
/** Can this nation adopt this faith? Realism: a faith must be born in your region, grow out of your own faith,
 *  or have reached you — in your own land, a neighbour, an ally or a trading partner. Returns true or a reason. */
export function faithAvailable(state, civId, fid) {
  // R07: adoption needs only the faith's technology (and, for a branch, that it has been founded or grows
  // out of your own faith). Where faiths actually live still follows natural spread: holy sites, neighbours, missions.
  const f = FAITH_BY_ID[fid]; const civ = state.civilizations[civId];
  if (!f || !civ) return 'Unknown faith';
  if (f.requires && !knows(state, civId, f.requires)) return `Requires ${TECH_BY_ID[f.requires]?.name}`;
  if (f.parent && civ.faith !== f.parent && !state.faithsFounded?.[fid] && !Object.values(state.territories).some(t => t.faith === fid)) return `${f.name} grows out of ${FAITH_BY_ID[f.parent].name}: adopt that first, or wait until it is founded`;
  return true;
}
/** Lands holding another organised faith than the state's grow restless (Religious Tolerance halves it).
 *  Folk beliefs give a third of the unrest; a kindred faith (same family) half. */
export function faithUnrest(state, civId, cm = civMods(state, civId)) {
  // R07: weighted by the share of each province's people who follow another faith
  const f = state.civilizations[civId]?.faith; if (!f) return 0;
  let n = 0, other = 0;
  for (const t of Object.values(state.territories)) if (t.owner === civId) { n++; other += otherFaithWeight(t, f); }
  return n ? FAITH_RULES.unrest * other / n * (cm.tolerance ? 0.5 : 1) : 0;
}

/** Combat strength of a set of units for a civ, attacking or defending. */
/** Strategic resources (0.11): per-turn income from revealed deposits (doubled by their extraction building),
 *  the Moon's helium-3, storage caps, and fuel burned by engines and buildings. */
export function strategicIncome(state, civId) {
  const out = {}; const deposits = {}; const works = {};
  for (const r of STRATEGIC) { out[r.id] = 0; deposits[r.id] = 0; }
  const known = (r) => knows(state, civId, r.reveal);
  for (const t of ownedLand(state,civId)) {
    const city = state.cities[t.id];
    for (const id of depositsOf(terr(t.id))) {
      const r = STRATEGIC_BY_ID[id]; if (!known(r)) continue;
      deposits[id]++;
      const ext = city && !city.ruins && city.buildings.includes(r.extract);
      out[id] += RES.perDeposit * (ext ? RES.extractMult : 1) * ((t.integration ?? 100) >= 50 ? 1 : 0.5);
      if (ext) for (const [k, v] of Object.entries(EXTRACTION_COST[id]?.run || {})) works[k] = (works[k] || 0) + v;
    }
    // plants that make strategic resources (synthetic fuel, breeder reactors, helium refineries); idle if starved of their own fuel
    if (city && !city.ruins) for (const b of city.buildings) {
      const d = BUILDING_BY_ID[b]; if (!d?.effects?.produce) continue;
      if (d.fuel && Object.keys(d.fuel).some(k => state.civilizations[civId]?.shortages?.[k])) continue;
      for (const [k, v] of Object.entries(d.effects.produce)) out[k] = (out[k] || 0) + v;
    }
  }
  for (const r of STRATEGIC) if (r.trickle && known(r)) out[r.id] += r.trickle; // local smiths, scrap and herds
  for (const c of state.space?.[civId]?.colonies ?? []) { const y = RES.space[c.body]; if (y && c.arriveTurn <= state.turn) for (const [k, v] of Object.entries(y)) out[k] += v * c.level; }
  const burn = {}, idle = {}, starved = state.civilizations?.[civId]?.shortages;
  for (const a of ownedArmies(state,civId)) for (const [u, n] of Object.entries(a.units)) { const f = UNIT_BY_ID[u]?.fuel; if (f) for (const [k, v] of Object.entries(f)) burn[k] = (burn[k] || 0) + v * n; }
  for (const c of ownedCities(state,civId)) if (!c.ruins) for (const b of c.buildings) {
    const f = BUILDING_BY_ID[b]?.fuel; if (!f) continue;
    // a works that stands idle for want of fuel burns none; `idle` is what it would need to start again
    const into = starved && Object.keys(f).some(k => starved[k]) ? idle : burn;
    for (const [k, v] of Object.entries(f)) into[k] = (into[k] || 0) + v;
  }
  // Powered equipment in garrison consumes a smaller standby fuel allowance.
  for (const c of ownedCities(state,civId)) if (!c.ruins) for (const [u,n] of Object.entries(c.garrison||{})) for (const [k,v] of Object.entries(UNIT_BY_ID[u]?.fuel||{})) burn[k]=(burn[k]||0)+v*n*0.25;
  for(const col of state.space?.[civId]?.colonies||[])if(col.arriveTurn<=state.turn)for(const [u,n] of Object.entries(col.units||{}))for(const [k,v] of Object.entries(UNIT_BY_ID[u]?.fuel||{}))burn[k]=(burn[k]||0)+v*n;
  for(const e of state.space?.[civId]?.expeditions||[])for(const [k,v] of Object.entries(UNIT_BY_ID[e.unitId]?.fuel||{}))burn[k]=(burn[k]||0)+v*e.count;
  for(const col of state.space?.[civId]?.colonies||[])if(col.arriveTurn<=state.turn)for(const [u,n] of Object.entries(col.returnGround||{}))for(const [k,v] of Object.entries(UNIT_BY_ID[u]?.fuel||{}))burn[k]=(burn[k]||0)+v*n*0.25;
  for(const [u,n] of Object.entries(state.civilizations?.[civId]?.exile?.units||{}))for(const [k,v] of Object.entries(UNIT_BY_ID[u]?.fuel||{}))burn[k]=(burn[k]||0)+v*n*0.25;
  const burnMult = Math.max(0.3, 1 + (civMods(state, civId).fuelPct || 0) / 100);
  for (const k of Object.keys(burn)) burn[k] *= burnMult;
  for (const k of Object.keys(idle)) idle[k] *= burnMult;
  let extraCap = 0;
  for (const c of ownedCities(state,civId)) if (!c.ruins) for (const b of c.buildings) extraCap += BUILDING_BY_ID[b]?.effects?.fuelCap || 0;
  const flow = shortEconomyMultiplier(state);
  if(flow!==1) { for(const k of Object.keys(out)) out[k]*=flow; for(const k of Object.keys(burn)) burn[k]*=flow; for(const k of Object.keys(idle)) idle[k]*=flow; }
  const cap = Object.fromEntries(STRATEGIC.map(r => [r.id, RES.capBase + RES.capPerDeposit * deposits[r.id] + extraCap]));
  return { income: out, deposits, burn, idle, cap, works, revealed: STRATEGIC.filter(known).map(r => r.id) };
}
/** Share of each combat role in a force (by unit count; support, ships and aircraft excluded). */
export function roleShares(units) {
  const out = {}; let n = 0;
  for (const [u, c] of Object.entries(units || {})) { const d = UNIT_BY_ID[u]; if (!d || c <= 0 || d.naval || d.air || d.role === 'support') continue; out[d.role] = (out[d.role] || 0) + c; n += c; }
  if (n) for (const k of Object.keys(out)) out[k] /= n;
  return out;
}
/** Support units' effects on their army, scaled by how much of the line they can cover. */
export function supportOf(units) {
  let line = 0; const out = { attackPct: 0, defensePct: 0, siegePct: 0, casualtyPct: 0, airDefPct: 0 };
  for (const [u, c] of Object.entries(units || {})) { const d = UNIT_BY_ID[u]; if (d && !d.naval && !d.air && d.role !== 'support' && !d.support) line += c; }
  for (const [u, c] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d?.support || c <= 0 || line===0) continue;
    const cover = Math.min(1, c * (d.cover || 6) / Math.max(1, line));
    for (const [k, v] of Object.entries(d.support)) out[k] += v * cover;
  }
  // Bound overlapping medical, siege and defensive support; obsolete variants
  // cannot be stacked into immunity. Additional support can cover larger armies.
  for(const [key,limit] of Object.entries({attackPct:45,defensePct:45,siegePct:85,airDefPct:100}))out[key]=Math.min(limit,Math.max(0,out[key]));
  out.casualtyPct=Math.max(-55,Math.min(0,out.casualtyPct));
  return out;
}
/** B975-13: combined site protection has diminishing returns above 60%.
 * Terrain remains important, and better defenses still improve protection. */
export function siteDefenseBonus(raw) {
  const n=Math.max(0,Number(raw)||0);
  return Math.min(95,n<=60?n:60+(n-60)*0.35);
}
/** How a unit fares against a force: its role's counters, weighted by the enemy's make-up. */
export function counterMult(role, vsShares) {
  const row = COUNTER[role]; if (!row || !vsShares) return 1;
  let m = 1; for (const [r, sh] of Object.entries(vsShares)) m += (row[r] || 0) * sh;
  return Math.max(0.35, m);
}
/** The make-up of an enemy force by age (and armour), by unit count, for technology overmatch.
 *  Support troops are left out; ships only count at sea and soldiers only on land. */
export function overmatchProfile(vs, { naval = false } = {}) {
  const groups = new Map(); let n = 0;
  for (const [u, c] of Object.entries(vs || {})) {
    const d = UNIT_BY_ID[u]; if (!d || c <= 0 || d.air || !!d.naval !== naval || d.role === 'support') continue;
    const key = (ERA_INDEX[d.era] ?? 0) + (d.role === 'armor' ? 'a' : '');
    groups.set(key, (groups.get(key) || 0) + c); n += c;
  }
  return n ? [...groups].map(([k, c]) => ({ era: parseInt(k, 10), armor: k.endsWith('a'), share: c / n })) : null;
}
/** How well a unit fights a force from later ages: 1 against its own age or older, less for every age
 *  behind, weighted by the enemy's make-up. */
export function overmatchMult(unit, profile) {
  if (!unit || !profile) return 1;
  const own = ERA_INDEX[unit.era] ?? 0;
  let m = 0;
  for (const g of profile) {
    const gap = Math.max(0, g.era - own);
    let f = OVERMATCH.byGap[Math.min(gap, OVERMATCH.byGap.length - 1)];
    if (g.armor && own < OVERMATCH.prefirearmEraIndex && !unit.naval) f *= OVERMATCH.prefirearmVsArmor;
    m += f * g.share;
  }
  return m;
}
/** B975-03: the active, legal land battle plan is shared by previews, combat and casualties. */
export function battlePlanOf(state, army) {
  if (!army || isFleet(army) || isAirGroup(army)) return BATTLE_PLANS.standard;
  // The player chooses a formation, and the plan comes with it; a plan kept from an older save still holds.
  const own = army.battlePlan && army.battlePlan !== 'standard' ? army.battlePlan : state.civilizations?.[army.owner]?.isPlayer && army.tactic && !army.auto ? PLAN_OF_TACTIC[army.tactic] : army.battlePlan;
  const plan = BATTLE_PLANS[army.battleCommand?.plan ?? own] || BATTLE_PLANS.standard;
  return plan.requires && !knows(state, army.owner, plan.requires) ? BATTLE_PLANS.standard : plan;
}
export function battlePlanStrengthMultiplier(state, army, units, { attacking, siege = false, naval = false, air = false } = {}) {
  if (!army || naval || air) return 1;
  const plan = battlePlanOf(state, army);
  const land = Object.entries(units || {}).filter(([id,n]) => n > 0 && UNIT_BY_ID[id] && !UNIT_BY_ID[id].naval && !UNIT_BY_ID[id].air);
  const total = land.reduce((sum,[,n]) => sum+n,0);
  const mounted = land.reduce((sum,[id,n]) => sum + (UNIT_BY_ID[id].mounted || isArmorUnit(UNIT_BY_ID[id],id) ? n : 0),0);
  const pct = (attacking ? (plan.atkPct || 0) + (plan.cavArmorBonus || 0) * mounted / Math.max(1,total) : (plan.defPct || 0)) + (siege ? plan.siegePct || 0 : 0);
  return Math.max(0.5, 1 + pct / 100);
}
// Unit definitions are a static catalog; the platform class never changes in battle.
const PLATFORM_CLASSES_BY_ID = Object.fromEntries(Object.entries(UNIT_BY_ID).map(([id,unit])=>[id,platformClassOf(unit)]));
/** Strength of a set of units. There is no ground to hold at sea: both fleets shoot and are shot at, so a fleet fights with
 *  the mean of its attacking and defending strength whoever sailed in (23 Dec 2026). Tactics do the same (systems.js tacticMult). */
export function unitsStrength(state, civId, units, options = {}) {
  if (!options.naval) return sideStrength(state, civId, units, options);
  return (sideStrength(state, civId, units, { ...options, attacking: true }) + sideStrength(state, civId, units, { ...options, attacking: false })) / 2;
}
function sideStrength(state, civId, units, { attacking, terrainId = null, walls = 0, general = null, siege = false, vsMounted = false, naval = false, air = false, vs = null, battleTerrain = null, army = null, vsCivId = null, breach = 0, openCity = false, health = army } = {}) { // health: the hp and xp records of troops who are not an army, such as a garrison
  const cm = civMods(state, civId);
  const civ = state.civilizations[civId];
  const vsShares = vs ? roleShares(vs) : null;
  const vsAges = vs && !air ? overmatchProfile(vs, { naval }) : null;
  const vsFleet = vs && naval ? fleetRoleShares(vs, UNIT_BY_ID) : null;
  const refits = modernizationEffectsOf(state,civId);
  const doctrine=civ?.industrialDoctrine&&INDUSTRIAL_DOCTRINES[civ.industrialDoctrine];
  const idoc=doctrine?.requires?.every(id=>knows(state,civId,id))?doctrine:null;
  const eqTier = attacking ? (army?.equip?.w || 0) : (army?.equip?.a || 0);
  const eqMultiplier = eqTier>0 ? 1+((EQUIP_TIERS[eqTier]?.[attacking?'atkPct':'defPct']||0)/100) : 1;
  const rough = (() => { const id = battleTerrain || terrainId; const mt = id && !naval ? terr(id) : null; return mt ? (ROUGH[mt.terrain] || 0) : 0; })();
  let s = 0;
  for (const [u, n] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d || n <= 0) continue;
    if (!!d.naval !== naval) continue; // galleys fight at sea, soldiers on land
    if (!!d.air !== air) continue;     // aircraft fight for the skies (air superiority), not in the line
    const hpFrac = health?.hp?.[u] ?? 1;
    let v = (attacking ? d.attack : d.defense) * n * Math.max(0.05, Math.min(1, hpFrac));
    if (eqTier > 0) v *= eqMultiplier;
    const rk = Math.min(9, Math.floor(health?.xp?.[u] || 0));
    if (rk > 0) v *= 1 + (rk * RANK_BONUS_PCT) / 100;
    const uu = uniqueUnitFor(state, civId, u);
    if (uu) {
      let uPct = (attacking ? uu.attackPct : uu.defensePct) || 0;
      const bt = (battleTerrain || terrainId) && !naval ? terr(battleTerrain || terrainId)?.terrain : null;
      if (uu.terrain && bt === uu.terrain) uPct += uu.terrainBonusPct || 0;
      if (siege && uu.siegeBonusPct) uPct += uu.siegeBonusPct;
      v *= 1 + uPct / 100;
    }
    if (siege && d.siege) v *= d.siege;
    if (vsAges) v *= overmatchMult(d, vsAges); // older troops against a later age's weapons
    const platform=PLATFORM_CLASSES_BY_ID[u];
    const refit=platform ? refits[platform] : null; // same national refits, combined once per force
    if (refit) {
      let rPct = (attacking ? refit.atkPct : refit.defPct) || 0;
      if (refit.vsPct && vsShares) for (const [role, pctVs] of Object.entries(refit.vsPct)) rPct += pctVs * (vsShares[role] || 0);
      if (naval) rPct += navalRoleModernizationPct(refit, d, vsFleet);
      if (rPct) v *= 1 + rPct / 100;
    }
    if (d.fuel && civ?.shortages && Object.keys(d.fuel).some(k => civ.shortages[k])) v *= RES.shortageMult; // out of fuel
    if (!naval && !air) {
      if (d.role === 'support') v *= SUPPORT.combatShare;
      else if (vsShares && !siege) v *= counterMult(d.role, vsShares);
      if (rough && ROUGH_PENALTY[d.role] && !refit?.roughIgnore) v *= 1 - ROUGH_PENALTY[d.role] * rough;
      if (rough && d.rough) v *= 1 + 0.25 * rough;
      if (siege && !d.siege && d.role !== 'inf' && d.role !== 'support' && !(openCity && d.role === 'armor')) v *= 0.7; // horses and guns cannot climb walls; tanks need not where nothing stands in their way
    }
    if (d.ability && !naval && !air) v *= abilityFactor(state, civId, d.ability, { attacking, siege, at: battleTerrain || terrainId, vs });
    if (cm['role_' + d.role]) v *= 1 + cm['role_' + d.role] / 100; // role bonuses from technology (0.15)
    if (d.mounted && general && TRAIT_BY_ID[general.trait]?.general?.mountedPct) v *= 1 + TRAIT_BY_ID[general.trait].general.mountedPct * attributeFactor(general,'military') / 100;
    if (idoc) {
      if (attacking && idoc?.armorAttackPct && isArmorUnit(d, u)) v *= 1 + idoc.armorAttackPct / 100;
      if (attacking && idoc?.artAirAttackPct && isArtilleryOrAirUnit(d, u)) v *= 1 + idoc.artAirAttackPct / 100;
    }
    s += v;
  }
  let pct = attacking ? (cm.attackPct || 0) : (cm.defensePct || 0);
  if (naval) pct += cm.navalPct || 0; if (air) pct += cm.airPct || 0; if (siege) pct += cm.siegePct || 0;
  if (!naval && !air) { const sp = supportOf(units); pct += attacking ? sp.attackPct : sp.defensePct; if (siege) pct += sp.siegePct; }
  if (general) { const g = scaledTraitEffects(general,'general') || {}; pct += (personAttributes(general).military-50)*0.5; const cRank = Math.max(1, Math.min(10, general.commanderRank || (1 + Math.floor((general.xp || 0) / 2)))); pct += (cRank - 1) * 3 + (attacking ? (g.attackPct || 0) : (g.defensePct || 0)); if (siege) pct += g.siege || 0; }
  if (army?.juniorIds?.length) pct += juniorCommandersBonusPct(state, army, { attacking, siege });
  if (army) pct -= commandCoordinationPenalty(state,army);
  if (!attacking && terrainId && !naval && !air && terr(terrainId)) {
    const mt = terr(terrainId);
    const terrDef = { mountains: 30, woodland: 15, jungle: 20, plains: 0, desert: 5, arctic: 10 }[mt.terrain] || 0;
    const actualTrenches=state.territories?.[terrainId]?.owner===civId&&state.territories[terrainId].fieldWorks?.trenches>0;
    const trenchDoctrine=actualTrenches&&civ?.industrialDoctrine==='trench_attrition'&&INDUSTRIAL_DOCTRINES.trench_attrition.requires.every(id=>knows(state,civId,id))?10*trenchProtectionFactor(vs):0;
    pct += siteDefenseBonus(trenchDoctrine + terrDef + (PEOPLES[civ?.people]?.effects?.defenseTerrain?.[mt.terrain] || 0) +
      (state.territories?.[terrainId]?.owner===civId ? fieldWorkDefensePct(state,terrainId,{attackerUnits:vs}) + (territoryMods(state,terrainId).unitStrength||0) : 0) +
      (walls||0)*SIEGE.wallBonusPct);
  } else if (!attacking && !naval && !air && walls) pct += siteDefenseBonus(walls*SIEGE.wallBonusPct);
  if (breach && !attacking) pct *= pct > 0 ? 1 - breach : 1; // siege weapons in the open field break what the defender gained from drill, ground and works
  const doc = eraWarfareBonus(state, civId, units, { attacking, vs, naval, air });
  if (doc.pct) pct += doc.pct;
  if (army && !naval && !air && isEncircled(state, army, terr)) pct -= 25 * Math.min(1,Math.max(0.33,(army.supplyCutTurns??3)/3));
  if (army && !naval && !air && army.lowSupply) pct -= 20 * Math.min(1,Math.max(0.33,(army.supplyCutTurns??3)/3));
  if (attacking && !naval && !air && (battleTerrain || terrainId) && hasShoreBombardment(state, civId, battleTerrain || terrainId)) pct += 15 + (modernizationEffectsOf(state, civId).naval?.shoreBombardPct || 0);
  if (attacking && !naval && !air && army?.lastTransportTurn === state.turn && army?.lastTransportFleetId) {
    pct += PEOPLES[civ?.people]?.effects?.amphibiousAttackPct || 0;
  }
  if (attacking && !naval && !air && army?.lastDropTurn != null && army.lastDropTurn === state.turn) pct += 15; // they come out of the sky (dropships.js)
  if (general?.goldSkill && GOLD_SKILLS[general.goldSkill]) {
    const gs = GOLD_SKILLS[general.goldSkill];
    pct += attacking ? gs.atkPct : gs.defPct;
    if (siege) pct += gs.siegePct || 0;
  }
  if (army && !naval && !air && army.opStance) {
    const btId = battleTerrain || terrainId || army.territoryId, bt = btId ? terr(btId)?.terrain : null, st = OP_STANCES[army.opStance];
    if (st && !siege) pct += attacking ? st.attackPct || 0 : st.defensePct || 0;
    if (st?.roughPct && ['woodland', 'mountains', 'jungle'].includes(bt) && !siege) pct += st.roughPct;
    if (army.opStance === 'night_attack' && attacking && !siege) pct += armyAvgRankOf(army) >= 2 ? 10 : -5; // only drilled troops keep together in the dark
  }
  if (army && (army.ionStunnedUntil || 0) > (state.turn || 0)) pct -= 25;
  if (civ?.eraId === 'future' && !naval && !air) {
    if (civ.galacticDoctrine) {
      const gdoc = GALACTIC_DOCTRINES[civ.galacticDoctrine];
      if(gdoc){let all=0,matched=0;for(const [uid,n] of Object.entries(units||{})){const u=UNIT_BY_ID[uid];if(!u||u.naval||u.air||n<=0)continue;const weight=n*Math.max(1,u.attack+u.defense);all+=weight;if(gdoc.unitMatch(u))matched+=weight;}pct+=(gdoc.unitBonusPct||0)*matched/Math.max(1,all);}
    }
    // Orbital supremacy is fought out as its own layer above the air war (sim/modernization.js).
  }
  return s * Math.max(0.15,1 + pct / 100) * battlePlanStrengthMultiplier(state, army, units, { attacking, siege, naval, air });
}

const MACHINES = new Set(['auto_combat_mechs', 'drone_swarm', 'hunter_drone_hives', 'ai_command_node', 'siege_mech']);
/** What a unit's own gift is worth in this fight: the ground, home soil, walls, or the kind of enemy. */
export function abilityFactor(state, civId, ab, { attacking, siege, at, vs }) {
  let p = 0; const t = at ? state.territories?.[at] : null;
  if (ab.desertPct && at && terr(at)?.terrain === 'desert') p += ab.desertPct;
  if (ab.homePct && !attacking && t?.owner === civId) p += ab.homePct;
  if (ab.capitalPct && !attacking && at && state.civilizations?.[civId]?.capitalId === at) p += ab.capitalPct;
  if (ab.wallsPct && attacking && siege) p += ab.wallsPct;
  if (ab.machinePct && vs) { let all = 0, m = 0; for (const [u, n] of Object.entries(vs)) if (n > 0) { all += n; if (MACHINES.has(u)) m += n; } if (all) p += ab.machinePct * m / all; }
  return 1 + p / 100;
}
const armyAvgRankOf = army => { let n = 0, x = 0; for (const [u, k] of Object.entries(army?.units || {})) if (k > 0) { n += k; x += k * (army.xp?.[u] || 0); } return n ? x / n : 0; };
export const unitCount = (units) => Object.values(units || {}).reduce((a, b) => a + b, 0);
export const isSupportUnit = (u) => UNIT_BY_ID[u]?.role === 'support';
export const combatUnitCount = (units) => Object.entries(units || {}).reduce((a, [u, n]) => a + (isSupportUnit(u) ? 0 : (n || 0)), 0);
export const supportUnitCount = (units) => Object.entries(units || {}).reduce((a, [u, n]) => a + (isSupportUnit(u) ? (n || 0) : 0), 0);
/** Soldiers per unit: a regiment of 500 early on, ten thousand per division by the World Wars. */
export { menPerUnit } from './command_structure.js';
export const menOf = (units, hp = null) => Object.entries(units || {}).reduce((a, [u, n]) => a + (UNIT_BY_ID[u]?.naval ? 0 : Math.round(n * menPerUnit(u) * (hp ? Math.max(0.05, Math.min(1, hp[u] ?? 1)) : 1))), 0);
export const armySpeed = (state, army) => {
  let sp = Infinity;
  for (const [u, n] of Object.entries(army.units)) if (n > 0) sp = Math.min(sp, UNIT_BY_ID[u]?.speed ?? 1);
  if (!isFinite(sp)) sp = 1;
  const gp = army.generalId ? state.greatPeople[army.generalId] : null;
  if (gp && TRAIT_BY_ID[gp.trait]?.general?.speed) sp += TRAIT_BY_ID[gp.trait].general.speed;
  let docSpeed = 0;
  const civ = state.civilizations?.[army.owner];
  if (civ?.industrialDoctrine === 'blitzkrieg' && INDUSTRIAL_DOCTRINES.blitzkrieg.requires.every(id=>knows(state,army.owner,id))) {
    if (Object.entries(army.units || {}).some(([u, n]) => n > 0 && isArmorUnit(UNIT_BY_ID[u], u))) docSpeed = 1;
  }
  const _sp = (sp); return Math.max(1, _sp + docSpeed + (OP_STANCES[army?.opStance]?.speed || 0));
};

/** Work capacity of one city on one campaign turn, before unit-specific facilities.
 * Shared by simulation and UI. Work units are internal, never displayed as years.
 */
export function cityProductionWork(state, tid) {
  const owner=state.territories?.[tid]?.owner;
  if(!owner || !state.cities?.[tid] || state.cities[tid].ruins) return 0;
  const tm=territoryMods(state,tid), cm=civMods(state,owner);
  let speed=1+((tm.buildSpeed||0)+(cm.buildSpeed||0)+(knows(state,owner,'construction')?20:0))/100;
  speed*=1-corruptionEffects(state,owner).construction;
  if(state.cities[tid].siege) speed*=.3;
  speed*=1-Math.max(0,Math.min(100,state.cities[tid].damage||0))*.005;
  return civPace(state,owner)*speed;
}
export function cityLevelInfo(level) { return CITY_LEVELS.find(c => c.level === level) ?? CITY_LEVELS[0]; }
export function nextCityLevel(state, tid) {
  const city = state.cities[tid]; if (!city) return null;
  const nxt = CITY_LEVELS.find(c => c.level === city.level + 1);
  if (!nxt) return null;
  const owner = state.territories[tid].owner;
  const techOk = !nxt.requires || knows(state, owner, nxt.requires);
  const popOk = state.territories[tid].pop >= nxt.minPop;
  return { ...nxt, cost: priced(state, owner, nxt.cost), techOk, popOk, techName: nxt.requires ? TECH_BY_ID[nxt.requires]?.name : null };
}

/** A replacement chain reserves the predecessor's slot, never an additional slot. */
export function buildingReplaces(descendant, ancestor) {
  return buildingSupersedes(descendant,ancestor);
}
export function projectedBuildings(state,tid,pending=[]) {
  const city=state.cities?.[tid],t=state.territories?.[tid];
  let list=[...new Set(city?.buildings||[])];
  const queued=[...(state.production?.[tid]?.queue??[]).filter(q=>q.kind==='building').map(q=>q.id),...pending.filter(o=>o.type==='build'&&o.territoryId===tid&&o.civId===t?.owner).map(o=>o.buildingId)];
  for(const id of queued)list=completedBuildingList(list,id);
  return list;
}
export function availableBuildings(state, tid, pending = []) {
  const city=state.cities[tid],t=state.territories[tid];
  if(!city||city.ruins||!t?.owner)return [];
  const queued=new Set([...(state.production?.[tid]?.queue??[]).filter(q=>q.kind==='building').map(q=>q.id),...pending.filter(o=>o.type==='build'&&o.territoryId===tid&&o.civId===t.owner).map(o=>o.buildingId)]);
  const built=new Set(city.buildings||[]);
  const projected=projectedBuildings(state,tid,pending),standing=[...built,...queued];
  const slots=cityLevelInfo(city.level).slots;
  const used=buildingSlotCount(projected);
  const {BUILDINGS}=BUILDINGS_REF;
  return BUILDINGS.filter(b=>{
    if(built.has(b.id)||queued.has(b.id))return false;
    if(b.requires&&!knows(state,t.owner,b.requires))return false;
    if(standing.some(id=>buildingReplaces(id,b.id)))return false;
    if(b.coastal&&!terr(tid)?.coastal)return false;
    if(b.replaces){
      if([...queued].some(id=>buildingReplaces(b.id,id)))return false;
      if(!b.standaloneUpgrade&&(!built.has(b.replaces)||!projected.includes(b.replaces)))return false;
    }
    const after=buildingSlotCount(completedBuildingList(projected,b.id));
    if(after>used&&after>slots)return false;
    return true;
  });
}
import { BUILDINGS, buildingSupersedes, completedBuildingList, buildingSlotCount } from '../data/rules.js';
const BUILDINGS_REF = { BUILDINGS };

/** A small national industrial base, rather than a factory in every recruiting city.
 * Only advanced fuel-dependent equipment requires it; ordinary infantry and early weapons remain available.
 * Already fielded forces are grandfathered; their normal fuel consumption still applies.
 */
export function requiresIndustrialProduction(unit) {
  return !!unit && (ERA_INDEX[unit.era]??-1)>=5 && Object.values(unit.fuel||{}).some(n=>n>0);
}
const _industryFrozen=new WeakMap();
export function hasIndustrialProduction(state,civId) {
  if(!Object.isFrozen(state))return Object.entries(state.cities||{}).some(([tid,c])=>!c.ruins&&!c.siege&&state.territories?.[tid]?.owner===civId&&c.buildings?.some(b=>b==='factory'||b==='nanoforge'));
  let map=_industryFrozen.get(state);if(!map){map=new Map();_industryFrozen.set(state,map);}
  if(!map.has(civId))map.set(civId,ownedCities(state,civId).some(c=>!c.ruins&&!c.siege&&c.buildings?.some(b=>b==='factory'||b==='nanoforge')));
  return map.get(civId);
}
export function industrialProductionReady(state,civId,unit,industry) {
  if(tooEarlyFor(state,unit?.id))return false;
  return !requiresIndustrialProduction(unit)||(industry??hasIndustrialProduction(state,civId));
}
/** A standard predecessor becomes obsolete when any explicit later generation is unlocked.
 * Unique replacements, elite/specialty and levy units remain independent options. Existing troops are untouched. */
/** Holy-order units belong to one faith family each (see holyOrderUnitFor); other realms cannot raise them. */
export const HOLY_ORDER_UNIT_IDS = Object.freeze(['templar_knights','ghazi_riders','warrior_monks','sacred_zealots']);
export function holyOrderLockReason(state,civId,id) {
  const home=UNIT_BY_ID[id]?.realms,folk=state.civilizations?.[civId];if(home&&!home.includes(folk?.historicalRealmId)&&!home.includes(folk?.nationId))return 'Another people of the Isles raises these men';
  if(IS_ISLES&&!UNIT_BY_ID[id]?.special&&!ISLES_ARMORY.has(id))return 'Nobody in the Isles of 1297 knows how to raise these';
  if(!HOLY_ORDER_UNIT_IDS.includes(id)||uniqueUnitFor(state,civId,id))return null;
  const civ=state.civilizations?.[civId];const own=holyOrderUnitFor(civ?.faith);
  if((ERA_INDEX_OF[civ?.eraId]??0)>=ERA_INDEX_OF.industrial)return 'The holy orders laid down their swords long ago';
  return own?.id===id?null:`${UNIT_BY_ID[id]?.name||id} serves another faith; your holy order is the ${own?.name||'temple guard'}`;
}
// Elite and specialist regiments stay recruitable through their own era, then age out once the realm has moved on
// to a later era and their upgrade is available (a realm's own unique unit is exempt). Without this, industrial
// armies were filled with medieval holy orders bought for their low manpower cost.
const ERA_INDEX_OF=Object.fromEntries(ERAS.map((e,i)=>[e.id,i]));
export function obsoleteRecruitmentTarget(state,civId,id,industry) {
  const u=UNIT_BY_ID[id];if(!u||u.levy||u.special)return null;
  if((u.elite||u.specialty)&&!((ERA_INDEX[state.civilizations?.[civId]?.eraId]??0)>(ERA_INDEX[u.era]??99)))return null;
  let next=u.upgradesTo,best=null;const seen=new Set([id]);while(next&&!seen.has(next)){seen.add(next);const d=UNIT_BY_ID[next];if(!d)break;if((!d.requires||knows(state,civId,d.requires))&&industrialProductionReady(state,civId,d,industry))best=d;next=d.upgradesTo;}
  // A nation's own version of a unit outlives the common one by an age, not for ever: no spearmen beside tanks.
  const behind=(ERA_INDEX[state.civilizations?.[civId]?.eraId]??0)-(ERA_INDEX[u.era]??99);
  return best&&(!uniqueUnitFor(state,civId,id)||behind>=2)?best:null;
}
const _availableFrozen = new WeakMap(); // the AI's planning view and UI snapshots never change
export function availableUnits(state, civId) {
  if (!Object.isFrozen(state)) return listAvailableUnits(state, civId);
  let map = _availableFrozen.get(state); if (!map) _availableFrozen.set(state, map = new Map());
  if (!map.has(civId)) map.set(civId, listAvailableUnits(state, civId));
  return map.get(civId).slice();
}
function listAvailableUnits(state, civId) {
  const industry=hasIndustrialProduction(state,civId);
  return Object.values(UNIT_BY_ID).filter(u => (!u.requires || knows(state, civId, u.requires))&&industrialProductionReady(state,civId,u,industry)&&!obsoleteRecruitmentTarget(state,civId,u.id,industry)&&!holyOrderLockReason(state,civId,u.id));
}
/** Mending machines (30 Dec 2026): what it costs in gold and material to bring one lost tank, ship, aircraft or powered
 *  unit back, as a share of a new one. Men on foot and on horseback need only recruits: null. */
export const REPAIR_SHARE = 0.4;
export function repairCost(state, civId, unitId) {
  const u = UNIT_BY_ID[unitId]; if (!u || !(u.naval || u.air || u.role === 'armor' || requiresIndustrialProduction(u))) return null;
  return Object.fromEntries(Object.entries(unitCost(state, civId, unitId)).filter(([k, v]) => k !== 'food' && k !== 'manpower' && v > 0).map(([k, v]) => [k, v * REPAIR_SHARE]));
}
export function unitCost(state, civId, unitId) {
  const u = UNIT_BY_ID[unitId];
  const cm = civMods(state, civId);
  const f = u.mounted && cm.mountedCostPct ? 1 + cm.mountedCostPct / 100 : 1;
  const g = !u.naval && !u.air && cm.recruitCostPct ? Math.max(0.4, 1 + cm.recruitCostPct / 100) : 1;
  const variant=uniqueUnitFor(state,civId,unitId),premium=1+Math.max(0,variant?.costPct||0)/100;
  const long = ['industrial','modern','future'].includes(u.era || TECH_BY_ID[u.requires]?.era) ? 1 - (state.civilizations?.[civId]?.arms?.scale || 0) : 1; // long production runs of large nations and alliances
  return Object.fromEntries(Object.entries(u.cost).map(([k, v]) => [k, Math.round(v * f * premium * (k === 'gold' || k === 'stone' ? g : 1) * (k === 'gold' ? long * priceLevel(state, civId) : 1))]));
}
