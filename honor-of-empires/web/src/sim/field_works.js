/**
 * Honor of Empires — Build 2.2 Era-Evolving Field Fortifications,
 * Fortified River/Bridge Bottlenecks, and 1-Tile Long-Range Artillery Barrage.
 */
import { releaseGeneral } from './util.js';
import { reconcileAt } from './engagement_roster.js';
import { countArmiesMen } from './battle_reports.js';
import { combatResolveForArmy } from './combat_operations.js';
import { strikeSnapshot, strikeDamage, damageText } from './strike_damage.js';
import { BUILDING_BY_ID, UNIT_BY_ID, ERA_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { BREACH_FIELD } from '../data/siege_works.js';
import { fortHold, unitsStrength, invalidateMods } from './effects.js';

const knows = (state, civId, techId) => !!state.research?.[civId]?.known?.includes(techId);
import { applyArmyCasualties, EQUIP_TIERS, RANK_BONUS_PCT } from './military_xp.js';
import { modernizationEffects as modernizationEffectsOf } from './modernization.js';
import { terr } from './world.js';
import { MAP_WIDTH } from '../data/active_map.js';
import { isZone, pointOf, zonesOf } from './sea.js';
import { navalRole } from './military_industry.js';

export const FIELD_WORKS = [
  {
    id: 'watchtower',
    name: 'Border Watchtowers',
    icon: '🗼',
    minEra: 'ancient',
    requires: 'masonry',
    cost: { gold: 25, wood: 20 },
    defPct: 12,
    sightBonus: 1,
    text: '+12% territory defense and extends border sight +1 ring.',
  },
  {
    id: 'bridge_fort',
    name: 'Fortified Bridgehead',
    icon: '🌉',
    minEra: 'iron',
    requires: 'engineering',
    cost: { gold: 45, stone: 30, wood: 15 },
    defPct: 20,
    riverPenalty: 25,
    text: 'Funnels attackers into a brutal bridge fight (−25% attacker strength without Engineers; +20% defense).',
  },
  {
    id: 'earthworks',
    name: 'Ditch and Bank',
    icon: '⛰',
    minEra: 'iron',
    requires: 'engineering',
    cost: { gold: 35, wood: 20 },
    defPct: 15,
    text: 'A dug ditch, an earth bank and stakes (+15% territory defense). Siege engines and engineers reduce it.',
  },
  {
    id: 'star_redoubt',
    name: 'Bastion Redoubt',
    icon: '⛫',
    minEra: 'renaissance',
    requires: 'bastion_forts',
    cost: { gold: 70, stone: 50 },
    defPct: 25,
    text: 'Earthen-and-stone field bastion (+25% territory defense).',
  },
  {
    id: 'trenches',
    name: 'Field Trench Line & Bunkers',
    icon: '🪖',
    minEra: 'industrial',
    requires: 'trench_warfare',
    maxLevel: 3,
    cost: { gold: 80, stone: 40 },
    defPctPerLevel: 15, // Lv1 +15%, Lv2 +30%, Lv3 +45%
    text: 'Digs visible zigzag trenches & pillboxes on the map (+15% defense per level, up to +45% at Lv.3).',
  },
  {
    id: 'aa_nest',
    name: 'Flak & AA Emplacement',
    icon: '⌖',
    minEra: 'industrial',
    requires: 'aviation',
    cost: { gold: 90, stone: 35 },
    defPct: 8,
    airDefPct: 60,
    text: 'Heavy anti-aircraft guns: shoot down enemy aircraft that raid or fight here, and at half strength next door. Never fire at your own or allied aircraft.',
    // The same site is re-armed as its owner learns: guns, then missiles, then lasers.
    tiers: [
      { power: 60, airDefPct: 60 },
      { requires: 'guided_missiles', power: 95, airDefPct: 80, name: 'Surface-to-Air Missile Site', text: 'Guided missiles: shoot down enemy aircraft here and over every neighboring territory. Never fire at your own or allied aircraft.' },
      { requires: 'laser_weapons', power: 140, airDefPct: 100, name: 'Laser Point-Defense Site', text: 'Laser batteries: burn enemy aircraft and drones out of the sky here and over every neighboring territory. Never fire at your own or allied aircraft.' },
    ],
  },
  {
    id: 'laser_bunker',
    name: 'Hardened Orbital Bunker',
    icon: '🛡',
    minEra: 'future',
    requires: 'planetary_shield',
    cost: { gold: 220, stone: 90 },
    defPct: 40,
    airDefPct: 80,
    text: 'Reinforced defense grid (+40% ground defense, +80% air defense).',
  },
  {
    id: 'orbital_gun',
    name: 'Orbital Defense Cannon',
    icon: '⇑',
    minEra: 'future',
    requires: 'railguns',
    cost: { gold: 320, stone: 140 },
    defPct: 5,
    text: 'A giant railgun aimed at the sky: hits enemy craft in orbit every turn, and halves an Orbital Plasma Barrage on this or a neighboring territory. An Ion Cannon silences it for 3 turns.',
    tiers: [
      { power: 220 },
      { requires: 'laser_weapons', power: 320, name: 'Orbital Defense Lance', text: 'A beam weapon aimed at the sky: hits enemy craft in orbit every turn, and halves an Orbital Plasma Barrage on this or a neighboring territory. An Ion Cannon silences it for 3 turns.' },
    ],
  },
  {
    id: 'missile_site',
    name: 'Rocket Launch Ramp',
    icon: '▲',
    minEra: 'industrial',
    requires: 'total_war',
    cost: { gold: 900, stone: 200 },
    defPct: 0,
    text: 'Launches one missile a turn at enemy land in range. Every missile is paid for when it is fired.',
    tiers: [
      {},
      { requires: 'guided_missiles', name: 'Missile Launch Site', text: 'Launches one tactical, cruise or medium-range missile a turn at enemy land in range. Every missile is paid for when it is fired.' },
      { requires: 'satellite_recon_3', name: 'Missile Silo', text: 'Launches any missile up to the ICBM, one strike a turn, from the national store or rushed at full price.' },
    ],
  },
];

export const FIELD_WORK_BY_ID = Object.fromEntries(FIELD_WORKS.map(w => [w.id, w]));
/** The form a work takes with what its owner knows: { level, power, name, text, airDefPct }. */
export function fieldWorkTier(state, civId, workId) {
  const w = FIELD_WORK_BY_ID[workId], tiers = w?.tiers || [{}];
  let level = 0; tiers.forEach((t, i) => { if (!t.requires || knows(state, civId, t.requires)) level = i; });
  return { name: w?.name, text: w?.text, airDefPct: w?.airDefPct || 0, power: 0, ...tiers[level], level };
}

/** Total defensive bonus % from all built field works on territory `tid`. */
/** Armor, engineers and heavy artillery progressively neutralize the real trench line. */
export function trenchProtectionFactor(attackerUnits={}){
  let total=0,breach=0;
  for(const [id,n] of Object.entries(attackerUnits||{})){
    const u=UNIT_BY_ID[id];if(!u||n<=0)continue;
    const w=n*Math.max(1,(u.attack||0)+(u.defense||0));total+=w;
    if(u.role==='armor'||(u.siege||0)>=14||/engineer|sapper|pioneer/.test(id))breach+=w;
  }
  return 1-.65*Math.min(1,2*breach/Math.max(1,total));
}
/** Siege weapons, armour and engineers in the attacking army open every other fixed defence the same way (22 Dec 2026).
 *  Lighter engines are enough for a bank, a tower or a bastion; a deep trench line still needs heavy guns. */
export function worksProtectionFactor(attackerUnits = {}) {
  let total = 0, breach = 0;
  for (const [id, n] of Object.entries(attackerUnits || {})) {
    const u = UNIT_BY_ID[id]; if (!u || n <= 0 || u.naval || u.air) continue;
    const w = n * Math.max(1, (u.attack || 0) + (u.defense || 0)); total += w;
    if (u.role === 'armor' || u.role === 'siege' || (u.siege || 0) >= BREACH_FIELD.siege || /engineer|sapper|pioneer/.test(id)) breach += w * (u.role === 'siege' ? 1.5 : 1);
  }
  return 1 - BREACH_FIELD.most * Math.min(1, 2 * breach / Math.max(1, total));
}
export function fieldWorkDefensePct(state, tid, { attackerUnits = null } = {}) {
  const t = state.territories?.[tid];
  if (!t?.fieldWorks) return 0;
  let pct = 0;
  const fw = t.fieldWorks;
  // Newer main fortifications replace, rather than multiply, the older defensive line.
  const trench=Math.max(0,Math.min(3,Number(fw.trenches)||0))*FIELD_WORK_BY_ID.trenches.defPctPerLevel*trenchProtectionFactor(attackerUnits);
  const open=worksProtectionFactor(attackerUnits||{});
  const aged=id=>attackerUnits?fortHold(ERA_BY_ID[TECH_BY_ID[FIELD_WORK_BY_ID[id].requires]?.era]?.index??0,attackerUnits):1; // old works against later weapons (WALL_AGE)
  pct+=Math.max((fw.watchtower?FIELD_WORK_BY_ID.watchtower.defPct*aged('watchtower'):0)*open,(fw.star_redoubt?FIELD_WORK_BY_ID.star_redoubt.defPct*aged('star_redoubt'):0)*open,trench,(fw.earthworks?FIELD_WORK_BY_ID.earthworks.defPct*aged('earthworks'):0)*open,(fw.laser_bunker?FIELD_WORK_BY_ID.laser_bunker.defPct:0)*open);
  if (fw.aa_nest) pct += FIELD_WORK_BY_ID.aa_nest.defPct*open;
  if (fw.orbital_gun) pct += FIELD_WORK_BY_ID.orbital_gun.defPct*open;
  if (fw.bridge_fort) {
    pct += FIELD_WORK_BY_ID.bridge_fort.defPct*aged('bridge_fort');
    // Funneling bridgehead penalty unless attacker brought Engineers / Bridging / Hover / Air-Assault!
    const hasEngineers = attackerUnits && Object.entries(attackerUnits).some(([u, n]) => n > 0 && /engineer|sapper|pioneer|grav|air_assault|odst/.test(u));
    if (!hasEngineers) pct += FIELD_WORK_BY_ID.bridge_fort.riverPenalty;
  }
  return pct;
}

/** Quote the same fortification cost used by manual, AI and delegated construction. No mutation. */
export function quoteFieldWork(state, civId, tid, workId) {
  const w = FIELD_WORK_BY_ID[workId];
  if (!w) return { ok: false, reason: 'Unknown fortification.' };
  const t = state.territories?.[tid];
  if (!t || t.owner !== civId) return { ok: false, reason: 'You must own this territory.' };
  if (w.requires && !state.research?.[civId]?.known?.includes(w.requires)) {
    return { ok: false, reason: `Requires technology: ${TECH_BY_ID[w.requires]?.name || w.requires}.` };
  }
  const level = t.fieldWorks?.[workId] || 0;
  const maxLevel = w.maxLevel || 1;
  if (level >= maxLevel) return { ok: false, reason: `${w.name} already at maximum level (${maxLevel}).` };
  const cost = Object.fromEntries(Object.entries(w.cost || {}).map(([k,v]) => [k,Math.round(v*(1+level*0.45))]));
  const res=state.resources?.[civId];
  for(const [k,n] of Object.entries(cost)) if((res?.[k]||0)<n) return {ok:false,reason:`Need ${n} ${k}.`,cost,level};
  return {ok:true,cost,level,maxLevel};
}

/** Build or upgrade directly, using the shared quote and charging once. */
export function buildFieldWork(state, civId, tid, workId) {
  const q=quoteFieldWork(state,civId,tid,workId);
  if(!q.ok)return q;
  const t=state.territories[tid],res=state.resources[civId],w=FIELD_WORK_BY_ID[workId];
  for(const [k,n] of Object.entries(q.cost))res[k]-=n;
  t.fieldWorks ??= {};
  t.fieldWorks[workId]=q.level+1;
  const place=state.cities?.[tid]?.name||tid;
  return {ok:true,summary:`${fieldWorkTier(state,civId,workId).name}${q.maxLevel>1?' Lv.'+(q.level+1):''} constructed in ${place}!`};
}

/** The defences that make sense along a whole border, best first. Each still needs its own technology. */
export const FRONT_WORKS = ['trenches', 'laser_bunker', 'aa_nest', 'star_redoubt', 'earthworks'];
/**
 * One step of a defensive work along a front: every territory of the line that is furthest behind gets the next
 * level. Nothing is built until the player (or a nation's staff) pays for it. Most threatened territories first,
 * as far as the treasury reaches.
 */
export function quoteFrontWorks(state, civId, tids, workId) {
  const w = FIELD_WORK_BY_ID[workId]; if (!w) return { ok: false, reason: 'Unknown fortification.' };
  if (w.requires && !knows(state, civId, w.requires)) return { ok: false, reason: `Requires technology: ${TECH_BY_ID[w.requires]?.name || w.requires}.` };
  const own = tids.filter(id => state.territories?.[id]?.owner === civId), max = w.maxLevel || 1;
  if (!own.length) return { ok: false, reason: 'This front has no border to fortify.' };
  const level = id => state.territories[id].fieldWorks?.[workId] || 0, lowest = Math.min(...own.map(level));
  const base = { level: lowest, maxLevel: max, count: own.length, built: own.filter(id => level(id) > lowest || level(id) >= max).length };
  if (lowest >= max) return { ok: false, done: true, reason: `${w.name} complete along the whole front.`, ...base };
  const each = Object.fromEntries(Object.entries(w.cost || {}).map(([k, v]) => [k, Math.round(v * (1 + lowest * 0.45))]));
  const todo = own.filter(id => level(id) === lowest), res = state.resources?.[civId] || {};
  const reach = Math.min(todo.length, ...Object.entries(each).map(([k, n]) => Math.floor((res[k] || 0) / n)));
  const cost = Object.fromEntries(Object.entries(each).map(([k, n]) => [k, n * Math.max(1, reach)]));
  if (reach < 1) return { ok: false, reason: 'Need ' + Object.entries(each).filter(([k, n]) => (res[k] || 0) < n).map(([k, n]) => `${n} ${k}`).join(' and ') + ' for each territory.', cost: each, todo, ...base };
  return { ok: true, cost, todo, tids: todo.slice(0, reach), ...base };
}
export function buildFrontWorks(state, civId, tids, workId) {
  const q = quoteFrontWorks(state, civId, tids, workId); if (!q.ok) return q;
  let n = 0; for (const tid of q.tids) if (buildFieldWork(state, civId, tid, workId).ok) n++;
  const w = FIELD_WORK_BY_ID[workId];
  return { ok: n > 0, built: n, summary: `${fieldWorkTier(state, civId, workId).name}${q.maxLevel > 1 ? ' Lv.' + (q.level + 1) : ''} built on ${n} of ${q.count} border territories.` };
}

/* ---------- bombardment from the map: guns and warships (aircraft and missiles: bombardment.js) ---------- */
/** Bombardment begins with Gunpowder. Catapults and trebuchets fight at the walls. */
export const BOMBARD_TECH = 'gunpowder';
/** most: the greatest share of its troops a territory loses to all bombardment in one turn. */
export const BARRAGE = { most: 0.26, wreck: 40, structure: 60 };
export const STRIKE_TARGETS = Object.freeze({combined:'Combined bombardment',military:'Military forces',infrastructure:'Infrastructure',city:'City and defenses'});
export function structuralRoom(state,tid){const t=state.territories[tid];return Math.max(0,BARRAGE.structure-(t.barrageTurn===state.turn?Math.max(0,Number(t.barrageStructure)||0):0));}
/** Raw weapon estimates are shaped exactly once, at forecast/impact. */
export function targetImpact(state,tid,{share=0,rawShare=share,structure=0,shock=null,...rest},kind='combined'){
 const weights={combined:[1,1],military:[1.2,.2],infrastructure:[.15,1.25],city:[.35,1.25]}[kind]||[0,0];
 return {...rest,share:Math.max(0,Math.min(barrageRoom(state,tid),rawShare*weights[0])),structure:Math.max(0,Math.min(structuralRoom(state,tid),structure*weights[1])),shock:shock==null?null:Math.round(shock*weights[0])};
}
export const usefulImpact=(impact,kind='combined')=>kind==='military'?impact.share>=.02:kind==='city'||kind==='infrastructure'?impact.structure>=2:impact.share>=.02||impact.structure>=2;
export function sourceEngaged(s,a){return Object.values(s.activeEngagements||{}).some(e=>!e.resolved&&e.territoryId===a.territoryId&&s.diplomacy?.[[e.attackerId,e.defenderId].sort().join('|')]?.status==='war'&&[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(a.id)&&((e.attackerId===a.owner?e.defenderArmyIds:e.attackerArmyIds)||[]).some(id=>s.armies[id]?.territoryId===a.territoryId&&Object.values(s.armies[id].units||{}).some(n=>n>0)));}
export function targetKindReason(state,tid,kind='combined'){
 if(!Object.hasOwn(STRIKE_TARGETS,kind))return 'Unknown bombardment target type.';
 const t=state.territories[tid],c=state.cities?.[tid];if(!t?.owner||!state.civilizations[t.owner]?.alive)return 'Choose a territory of a living enemy.';
 if(kind==='city'&&(!c||c.ruins))return 'No functioning city here.';
 if(kind==='infrastructure'&&!(t.roads>0||Object.values(t.fieldWorks||{}).some(Boolean)||c&&!c.ruins||state.production?.[tid]?.queue?.length))return 'No infrastructure here.';
 if(kind==='military'&&!Object.values(state.armies||{}).some(a=>a.owner===t.owner&&a.territoryId===tid&&Object.entries(a.units||{}).some(([u,n])=>n>0&&!UNIT_BY_ID[u]?.naval&&!UNIT_BY_ID[u]?.air))&&!Object.entries(c?.garrison||{}).some(([u,n])=>n>0&&!UNIT_BY_ID[u]?.naval&&!UNIT_BY_ID[u]?.air))return 'No eligible ground forces here.';
 return true;
}
const eraIndex = d => ERA_BY_ID[d?.era || TECH_BY_ID[d?.requires]?.era]?.index ?? 0, REN = ERA_BY_ID.renaissance.index;
export function isGun(unitId) {
  const d = UNIT_BY_ID[unitId];
  return !!d && (d.role === 'art' || d.role === 'siege') && eraIndex(d) >= REN;
}
const isShipGun = d => !!d?.naval && eraIndex(d) >= REN && (['capital', 'cruiser', 'screen'].includes(navalRole(d)) || /nuclear_sub|cloaked_sub/.test(d.id));
/** How far a gun reaches beyond the land next door, in map units (neighbours lie about 20 apart, 12 in Europe). 0: next door only. */
const GUN_RADIUS = { trench_mortar_team: 0, chemical_artillery: 0, heavy_mortar_m: 0, siege_mech: 0, railway_gun: 36, railway_siege_gun: 42, rocket_artillery_i: 26, mlrs_battery: 38, cruise_missile_bat: 60, kinetic_artillery: 55, orbital_mass_driver: 80, orbital_rail_bat: 100 };
const ERA_RADIUS = { industrial: 22, modern: 28, future: 40 };
/** Ships reach every coast on their own waters, and this far from the middle of them. */
const SHIP_RADIUS = { industrial: 24, modern: 32, future: 50 };
export function gunReach(unitId) {
  const d = UNIT_BY_ID[unitId], era = d?.era || TECH_BY_ID[d?.requires]?.era;
  if (isShipGun(d)) return /missile_cruiser|aegis|nuclear_sub/.test(d.id) ? 75 : (SHIP_RADIUS[era] || 0) * (navalRole(d) === 'screen' ? 0.6 : 1);
  return isGun(unitId) ? GUN_RADIUS[unitId] ?? ERA_RADIUS[era] ?? 0 : -1;
}
/**
 * Four generations of guns, one for each age from Gunpowder on. What changes is how a bombardment works, not only how hard:
 *  power  the share of a target one salvo can destroy at best (how far each gun reaches: GUN_RADIUS);
 *  shock  morale the target loses at best;       walls   damage to city walls, against the same strength of field guns;
 *  dug    how much of the enemy's trenches and field works still protects the target.
 */
export const GUN_GENERATIONS = [
  { era: 'renaissance', id: 'cannon', name: 'Field Guns', power: 0.14, shock: 8, walls: 1.3, dug: 1, text: 'Solid shot: best against walls, weak against men who have dug in.' },
  { era: 'industrial', id: 'heavy', name: 'Heavy Artillery', power: 0.2, shock: 20, walls: 1, dug: 0.75, text: 'High explosive: breaks trenches and nerves.' },
  { era: 'modern', id: 'guided', name: 'Guided Artillery', power: 0.22, shock: 14, walls: 1.1, dug: 0.4, text: 'Rockets and guided shells: reach far and find dug-in troops.' },
  { era: 'future', id: 'kinetic', name: 'Kinetic Batteries', power: 0.26, shock: 24, walls: 1.6, dug: 0.15, text: 'Rail and plasma fire: reaches furthest and cuts through any field work.' },
];
/** The generation that fires: the newest guns that make up a real part of the battery. */
export function gunGeneration(army) {
  const byAge = new Map(); let all = 0;
  for (const [u, n] of Object.entries(army?.units || {})) if (n > 0 && gunReach(u) >= 0) { const p = gunPower(army, u, n), g = Math.min(3, eraIndex(UNIT_BY_ID[u]) - REN); byAge.set(g, (byAge.get(g) || 0) + p); all += p; }
  if (!all) return null;
  let share = 0;
  for (let g = 3; g >= 0; g--) { share += byAge.get(g) || 0; if (share >= all * 0.4) return GUN_GENERATIONS[g]; }
  return GUN_GENERATIONS[0];
}
/** The furthest any gun of this army or fleet reaches. */
export const gunRadius = (state, army) => Math.max(0, ...Object.entries(army?.units || {}).filter(([u, n]) => n > 0&&gunEligible(state,army,u)).map(([u]) => gunReach(u)));
const besides = (from, tid) => isZone(from) ? zonesOf(tid).includes(from) : (terr(from)?.adj || []).includes(tid);
const gunEligible=(s,a,u)=>!s||eraIndex(UNIT_BY_ID[u])<=(ERA_BY_ID[s.civilizations[a.owner]?.eraId]?.index??0);
const besidesShip = (from, tid) => isZone(from) ? zonesOf(tid).includes(from) : from !== tid && zonesOf(from).some(z => zonesOf(tid).includes(z));
const gapTo = (from, tid) => { const p = pointOf(from), q = pointOf(tid); if (!p || !q) return Infinity; const dx = Math.abs(p.x - q.x); return Math.hypot(Math.min(dx, MAP_WIDTH - dx), p.y - q.y); };

/** One kind of gun in this army: its attack, its siege weight, the state of its crews and the grade of its weapons. */
function gunPower(army, u, n) {
  const d = UNIT_BY_ID[u], rank = Math.min(9, Math.floor(army.xp?.[u] || 0));
  return (d.naval ? d.attack * 0.6 : d.attack + (d.siege || 0)) * n * Math.max(0, Math.min(1, army.hp?.[u] ?? 1)) * (1 + (EQUIP_TIERS[army.equip?.w || 0]?.atkPct || 0) / 100) * (1 + rank * RANK_BONUS_PCT / 100);
}
/** Bombardment strength of an army or fleet: its guns, their weapon grade and crews and, with the state, the nation's
 *  artillery upgrades. With a target, only the guns that reach it count. */
function reachingGuns(a,tid,state){return Object.fromEntries(Object.entries(a.units||{}).filter(([u,n])=>n>0&&gunReach(u)>=0&&gunEligible(state,a,u)&&(!tid||(UNIT_BY_ID[u].naval?besidesShip:besides)(a.territoryId,tid)||gapTo(a.territoryId,tid)<=gunReach(u))));}
export function armyArtilleryPower(army, tid = null, state = null) {
  if (!army?.units) return 0;
  let p = 0;
  for (const [u, n] of Object.entries(army.units)) {
    const d = UNIT_BY_ID[u], reach = n > 0&&gunEligible(state,army,u) ? gunReach(u) : -1; if (reach < 0) continue;
    if (tid && !(d.naval ? besidesShip : besides)(army.territoryId, tid) && gapTo(army.territoryId, tid) > reach) continue;
    p += gunPower(army, u, n);
  }
  if (p && state) { const refit = modernizationEffectsOf(state, army.owner).artillery; p *= 1 + ((refit?.atkPct || 0) + (refit?.phasePct?.opening || 0)) / 100; }
  return Math.round(p);
}
/** Hostile territories this army or fleet could shell now, or the reason it cannot. */
export function barrageTargets(state, army) {
  const fleet = Object.keys(army.units || {}).some(u => UNIT_BY_ID[u]?.naval), them = fleet ? 'fleet' : 'army';
  if(!state.civilizations[army.owner]?.alive)return {ok:false,reason:"This formation is no longer active."};
  if(sourceEngaged(state,army))return {ok:false,reason:"Formation is already fighting; use another battery for supporting fire."};
  if ((ERA_BY_ID[state.civilizations[army.owner]?.eraId]?.index??0)<REN||!knows(state, army.owner, BOMBARD_TECH)) return { ok: false, reason: `Bombardment requires ${TECH_BY_ID[BOMBARD_TECH].name}.` };
  if (armyArtilleryPower(army,null,state) <= 0) return { ok: false, reason: fleet ? 'These ships have no guns for the shore.' : 'This army has no guns. Train cannon or artillery first.' };
  if ((army.lastBarrageTurn ?? -1) >= state.turn) return { ok: false, reason: `This ${them} has already bombarded this turn.` };
  const war = new Map(), atWar = o => { if (!war.has(o)) war.set(o, state.diplomacy?.[[army.owner, o].sort().join('|')]?.status === 'war'); return war.get(o); };
  const tids = Object.values(state.territories).filter(t => t.owner && t.owner !== army.owner && state.civilizations[t.owner]?.alive && atWar(t.owner) && Object.keys(reachingGuns(army,t.id,state)).length>0).map(t => t.id);
  return tids.length ? { ok: true, tids } : { ok: false, reason: `No enemy land within range of this ${them}.` };
}
/** How much more of its troops a territory can lose to bombardment this turn. */
export const barrageRoom = (state, tid) => { const t = state.territories[tid]; return Math.max(0, BARRAGE.most - (t.barrageTurn === state.turn ? Math.max(0, Number(t.barrageShare) || 0) : 0)); };
/** Land drones of this nation reached this turn (bombardment.js): its guns see where their shells fall. */
export const isMarked = (state, civId, tid) => state.territories?.[tid]?.markedTurn === state.turn && state.territories[tid].markedBy === civId;
/** Shells cost more with every generation: a guided salvo is not the price of round shot. */
const SHELL_PRICE = [1, 1.6, 3.2, 6];
const shellPrice = (army, gun) => Math.round(Math.max(15, Math.min(60, 9 + 4 * Object.entries(army.units).reduce((n, [u, k]) => n + (k > 0 && gunReach(u) >= 0 ? k : 0), 0))) * SHELL_PRICE[GUN_GENERATIONS.indexOf(gun)]);
/**
 * What an army's or fleet's guns would do to a territory; the screen, the computer nations and the guns themselves use this
 * one answer. The generation's best is scaled by the weight of the salvo against the strength of what it hits, so old
 * cannon hardly mark a modern army and one battery cannot flatten a garrisoned capital.
 */
export function barrageEstimate(state, a, tid) {
  const t = state.territories[tid], guns={...a,units:reachingGuns(a,tid,state)}, gun = gunGeneration(guns), room = barrageRoom(state, tid), seen = isMarked(state, a.owner, tid);
  if (!gun) return { share: 0, structure: 0, effective: 0, shock: 0, price: 0, gun, seen };
  const ready = Math.max(0, Math.min(1, (a.combatResolve ?? a.morale ?? 70) / 70)), rested = Math.max(0, Math.min(1, 1 - (a.fatigue ?? 0) / 100));
  const effective = armyArtilleryPower(a, tid, state) * (seen ? 1.2 : 1) * ready * rested * (a.lowSupply ? 0.5 : 1);
  const defenders = Object.values(state.armies || {}).filter(e => e.owner === t.owner && e.territoryId === tid), city = state.cities?.[tid];
  // Guns answer guns, but only those that reach back.
  const answer = defenders.reduce((n, e) => n + armyArtilleryPower(e, isZone(a.territoryId) ? null : a.territoryId, state), 0) / (1 + (modernizationEffectsOf(state, a.owner).artillery?.vsPct?.art || 0) / 100);
  // men and machines under fire; a garrison is sheltered by its city and is hit through the walls instead
  const mass = 25 + defenders.reduce((n, e) => n + unitsStrength(state, e.owner, e.units, { attacking: false, terrainId: tid }), 0) * 0.2;
  const works = 1 + Math.max(0, fieldWorkDefensePct(state, tid, { attackerUnits: a.units })) * gun.dug / 100, weight = effective / Math.max(1, effective + mass + answer);
  const rawShare=Math.min(BARRAGE.most,gun.power*weight/works),share=Math.min(room,rawShare), walls = city && !city.ruins && city.walls || 0;
  return { share,rawShare, effective, seen, gun, price: shellPrice(guns, gun), breaksWorks: weight >= 0.5 && share >= 0.07,
    shock: Math.round(gun.shock * weight / works * Math.min(1, room / gun.power)),
    structure: Math.min(35, (18 + effective / 20) * gun.walls) * rawShare / BARRAGE.most * Math.min(1, 6 / (3 + walls)) };
}
/** Remember what fired at what, for the map. Only this turn's fire is kept. */
export function noteBombardment(state, shot) {
  state.bombardFire = (state.bombardFire || []).filter(x => x.turn === state.turn);
  const seq=(state.bombardFire.at(-1)?.seq||0)+1;
  state.bombardFire.push({ turn: state.turn, seq,...shot });
  if(state.bombardFire.length>40)state.bombardFire.shift();
}
/** Works a bombardment can knock out, the most exposed first. */
const WRECK_ORDER = ['missile_site', 'orbital_gun', 'aa_nest', 'watchtower', 'star_redoubt', 'bridge_fort'];
/**
 * The harm of one strike. share: of the troops there; structure: 0–35, to walls, city, field works and countryside;
 * precise: knocks out one field work at once. Returns one sentence on what was hit.
 */
export function hitTerritory(state, tid, civId, { share = 0, structure = 0, precise = false, digs = false, shock = null, report = null, targetKind = 'combined' }) {
  const t = state.territories[tid], owner = t.owner, city = state.cities?.[tid], said = [];
  const before=strikeSnapshot(state,tid,owner);
  ({share,structure,shock}=targetImpact(state,tid,{share,structure,shock},targetKind));
  const spent=BARRAGE.most-barrageRoom(state,tid), spentStructure=BARRAGE.structure-structuralRoom(state,tid);
  t.barrageTurn = state.turn; t.barrageShare = spent + share;t.barrageStructure=spentStructure+structure;
  let armies = 0;
  if (share >= 0.02) for (const ea of Object.values(state.armies || {})) {
    const ground = ea.territoryId === tid && ea.owner === owner ? Object.fromEntries(Object.entries(ea.units || {}).filter(([id, n]) => n > 0 && !UNIT_BY_ID[id]?.naval && !UNIT_BY_ID[id]?.air)) : {};
    if (!Object.keys(ground).length) continue;
    const formation = { units: ground, hp: { ...ea.hp }, xp: { ...ea.xp } };
    const originalMen=countArmiesMen([ea]);
    for(const e of Object.values(state.activeEngagements||{}))if(e.territoryId===tid&&[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(ea.id)&&!e.casualtyLedger){e.casualtyLedger={attacker:Math.max(0,e.deployedAttacker-countArmiesMen(e.attackerArmyIds.map(id=>state.armies[id]).filter(Boolean))),defender:Math.max(0,e.deployedDefender-countArmiesMen(e.defenderArmyIds.map(id=>state.armies[id]).filter(Boolean)))};}
    applyArmyCasualties(formation, share);
    ea.hp ??= {}; ea.xp ??= {};
    for (const id of Object.keys(ea.units)) {
      if (UNIT_BY_ID[id]?.naval || UNIT_BY_ID[id]?.air) continue;
      if (formation.units[id]) { ea.units[id] = formation.units[id]; ea.hp[id] = formation.hp[id]; } else { delete ea.units[id]; delete ea.hp[id]; delete ea.xp[id]; }
    }
    ea.morale = Math.max(5, (ea.morale ?? 70) - (shock ?? Math.round(30 * share)));ea.combatResolve=combatResolveForArmy(state,ea); // shellfire wears men down as well as killing them
    for(const e of Object.values(state.activeEngagements||{}))if(e.territoryId===tid&&e.casualtyLedger){const side=e.attackerArmyIds.includes(ea.id)?'attacker':e.defenderArmyIds.includes(ea.id)?'defender':null;if(side){e.casualtyLedger[side]+=Math.max(0,originalMen-countArmiesMen([ea]));e.lostTotal={...e.casualtyLedger};}}
    if (!Object.keys(ea.units).length) { releaseGeneral(state, ea); delete state.armies[ea.id]; }
    armies++;
  }
  if (city && !city.ruins) {
    if (share >= 0.02) { // troops in the city have cover: half the loss, whole units at a time
      city.shellCarry ??= {}; let fell = 0;
      for (const [id, n] of Object.entries(city.garrison || {})) {
        if (!(n > 0) || UNIT_BY_ID[id]?.naval || UNIT_BY_ID[id]?.air) continue;
        const due = n * share * 0.5 + (city.shellCarry[id] || 0), k = Math.min(n, Math.floor(due)); city.shellCarry[id] = due - k; fell += k;
        if (n > k) city.garrison[id] = n - k; else { delete city.garrison[id]; delete city.shellCarry[id]; }
      }
      if (fell) said.push(`${fell} garrison unit${fell === 1 ? '' : 's'} lost`);
    }
    if (targetKind!=='military'&&targetKind!=='infrastructure'&&city.walls) city.wallHp = Math.max(0, (city.wallHp ?? 100) - Math.round(structure));
    if(targetKind!=='military')city.damage = Math.max(city.damage || 0, Math.min(85, (city.damage || 0) + Math.round(structure * (targetKind==='infrastructure'?.15:.45))));
    // Only focused city attacks can destroy a completed ordinary building. One
    // accumulated threshold per building; city level and wonders are not removed.
    if(targetKind==='city'&&structure>0){city.bombardBuildingDamage=(city.bombardBuildingDamage||0)+structure;const vulnerable=(city.buildings||[]).find(id=>BUILDING_BY_ID[id]&&!BUILDING_BY_ID[id].wonder&&!BUILDING_BY_ID[id].unique&&!BUILDING_BY_ID[id].effects?.walls);if(vulnerable&&city.bombardBuildingDamage>=60){city.buildings.splice(city.buildings.indexOf(vulnerable),1);city.bombardBuildingDamage-=60;invalidateMods(owner);}city.bombardBuildingDamage=Math.min(59,city.bombardBuildingDamage);}

    const q = state.production?.[tid]?.queue?.[0]; if (q && structure >= 20) q.yearsLeft = (q.yearsLeft || 0) + 1;
    said.push('the city is damaged');
  }
  const fw = t.fieldWorks || {};
  if (digs && structure>0 && targetKind!=='city' && t.trenchChangedTurn!==state.turn) { t.trenchChangedTurn=state.turn; if (fw.trenches) { fw.trenches = Math.max(0, fw.trenches - 1); said.push('trenches broken'); } else if (fw.earthworks) { delete fw.earthworks; said.push('earthworks levelled'); } }
  if(targetKind!=='city'&&targetKind!=='military')t.worksDamage = Math.min(BARRAGE.wreck * 2, (t.worksDamage || 0) + structure);
  if(targetKind==='infrastructure'&&t.roads>0&&structure>0){t.transportDamage=(t.transportDamage||0)+structure;if(t.transportDamage>=40){t.roads=Math.max(0,t.roads-1);t.transportDamage-=40;}t.transportDamage=t.roads?Math.min(39,t.transportDamage):0;}
  const target = WRECK_ORDER.find(id => fw[id]);
  if (target && structure>0 && targetKind!=='city' && targetKind!=='military' && (precise || t.worksDamage >= BARRAGE.wreck)) { said.push(`${fieldWorkTier(state, owner, target).name} destroyed`); delete fw[target]; t.worksDamage = 0; }
  t.devastation = Math.max(t.devastation || 0, Math.min(80, (t.devastation || 0) + Math.round(structure * 0.35)));
  reconcileAt(state,tid);
  const damage=strikeDamage(before,strikeSnapshot(state,tid,owner));
  if(report)Object.assign(report,damage);
  return damageText(damage)+(armies?' · Fighting spirit reduced':'')+'.';
}

/** `armyId` (an army with guns, or a fleet) shells enemy land in range without entering battle. */
export function fireArtilleryBarrage(state, civId, armyId, targetTid, terrFn, newsFn, targetKind='combined') {
  const a = state.armies?.[armyId];
  if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
  const t = state.territories?.[targetTid];
  if (!t || !t.owner || t.owner === civId) return { ok: false, reason: 'Target must be a hostile territory.' };
  if (state.diplomacy?.[[civId, t.owner].sort().join('|')]?.status !== 'war') return { ok: false, reason: 'You must be at war with this nation.' };
  const q = barrageTargets(state, a); if (!q.ok) return q;
  if (!q.tids.includes(targetTid)) return { ok: false, reason: 'That land is out of range.' };
  const why=targetKindReason(state,targetTid,targetKind);if(why!==true)return {ok:false,reason:why};
  const e = barrageEstimate(state, a, targetTid), impact=targetImpact(state,targetTid,e,targetKind);
  // The casualty helper has a 2% minimum; reject sub-minimum fire rather than exceed the budget.
  if ((e.rawShare??e.share) < 0.02 || !usefulImpact(impact,targetKind)) return { ok: false, reason: (e.rawShare??e.share)<.02 ? 'These guns are too few or too old to hurt this target.' : 'This territory has reached its barrage limit this turn.' };
  const res = state.resources?.[civId], shellCost = e.price;
  if ((res?.gold || 0) < shellCost) return { ok: false, reason: `Need ${shellCost} Gold for munitions.` };
  res.gold -= shellCost;
  a.lastBarrageTurn = state.turn;
  const damage={};
  const hit = hitTerritory(state, targetTid, civId, { share: e.rawShare??e.share, structure: e.structure, digs: e.breaksWorks, shock: e.shock, report:damage,targetKind });
  const weapon = Object.keys(a.units).some(u => UNIT_BY_ID[u]?.naval) ? 'ship' : 'guns';
  noteBombardment(state, { kind: weapon, from: a.territoryId, target: targetTid, owner: civId, enemyId: t.owner, share: impact.share, structure: impact.structure, damage,targetKind });
  const summary = `${a.name} bombarded ${state.cities?.[targetTid]?.name || terr(targetTid)?.name || targetTid}. ${hit}`;
  if (newsFn) newsFn({ kind: 'battle', text: summary, civIds: [civId, t.owner], territoryId: targetTid, importance: 2 });
  return { ok: true, summary, fromTid: a.territoryId, toTid: targetTid, weapon, gun: e.gun.id, damage,targetKind };
}
