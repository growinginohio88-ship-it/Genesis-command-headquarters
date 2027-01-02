/**
 * Honor of Empires — bombardment from the map: guns, warships, aircraft and missiles.
 *
 * One idea for all four, as in Call of War: whoever outranges the enemy hurts it without being hurt back. A source
 * strikes once a turn at any land within its range that belongs to a nation its owner is at war with. The strike
 * wears down troops and their morale, walls, field works, the city and the countryside (field_works.js, hitTerritory);
 * a territory can only suffer so much in one turn, however many sources fire at it.
 *  - Guns (Gunpowder): cannon reach the land next door. Later artillery reaches further, railway guns furthest.
 *  - Warships with guns: every coast on their own waters, and with later guns and missiles a way inland.
 *  - Aircraft: anything within their flying range, but fighters and anti-aircraft guns shoot some of them down.
 *  - Missiles: fired from a missile site. Five types, each with its technology, up to the ICBM that reaches anywhere;
 *    from the medium-range missile upwards they can carry a nuclear warhead. Each is a large expense.
 *  - Drones: sent by an army or fleet itself, no site needed. The cheap alternative: less harm, poorer aim and shorter
 *    reach than the missiles of their time, better with every generation. Land they reach is marked for the guns.
 */
import { dutyActor, noteDeed } from './duties.js';
import { phaseCost,payPhaseCost,phasePower } from './combat_cost.js';
import { strikeSnapshot, strikeDamage, damageText } from './strike_damage.js';
import { UNIT_BY_ID, TECH_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { MAP_WIDTH } from '../data/active_map.js';
import { terr } from './world.js';
import { isZone, pointOf } from './sea.js';
import { isDroneUnit } from './warfare_24.js';
import { skyFactor, guardFactor } from './air_command.js';
import { hashString, releaseGeneral } from './util.js';
import { airRoleProfile } from './military_industry.js';
import { carrierAirPower, applyCarrierAirLoss } from './carrier_air_warfare.js';
import { loseAirframes, loseGarrisonWings } from './air_attrition.js';
import { airDefenceAt, noteAirDefenceFire } from './air_defence.js';
import { armyArtilleryPower, barrageTargets, barrageEstimate, fireArtilleryBarrage, hitTerritory, noteBombardment, gunRadius, barrageRoom, structuralRoom, targetImpact, usefulImpact, targetKindReason, sourceEngaged, STRIKE_TARGETS, isMarked, BARRAGE } from './field_works.js';
import { launchNuclearStrike, nuclearReady } from './future.js';
import { DOOM } from '../data/future.js';
import { fromStore, store, missilePrice, seriesSize, arsenalOf, SALVO } from './real_powers.js';

const knows = (s, civ, tech) => !!s.research?.[civ]?.known?.includes(tech);
const atWar = (s, a, b) => !!a && !!b && a !== b && s.diplomacy?.[[a, b].sort().join('|')]?.status === 'war';
/** Distance on the map, the short way round the world. */
const gap = (p, q) => { const dx = Math.abs(p.x - q.x); return Math.hypot(Math.min(dx, MAP_WIDTH - dx), p.y - q.y); };
const enemyLand = (s, civId, tid) => !!s.civilizations[s.territories?.[tid]?.owner]?.alive&&atWar(s, civId, s.territories?.[tid]?.owner);
const eraReady=(s,id,tech)=>knows(s,id,tech)&&(ERA_BY_ID[s.civilizations[id]?.eraId]?.index??0)>=(ERA_BY_ID[TECH_BY_ID[tech]?.era]?.index??0);

/* ---------- missiles ---------- */
/** Weakest first. radius: map units (a neighbouring territory is about 20 away); share: of the troops there; aim: chance
 *  to strike what it was aimed at (one that goes wide does a quarter of the harm; a nuclear warhead need not be exact). */
export const MISSILES = [
  { id: 'rocket', name: 'Long-Range Rocket', requires: 'total_war', radius: 45, cost: { gold: 1200 }, share: 0.1, structure: 14, aim: 0.6, speed: 'ballistic', text: 'The first rockets: short range, poor aim, a shock to morale.' },
  { id: 'tactical', name: 'Tactical Missile', requires: 'guided_missiles', radius: 70, cost: { gold: 2600 }, share: 0.17, structure: 18, aim: 0.8, speed: 'ballistic', text: 'A short-range guided missile against troops near the front.' },
  { id: 'cruise', name: 'Cruise Missile', requires: 'smart_munitions', radius: 150, cost: { gold: 5000 }, share: 0.16, structure: 28, aim: 0.95, precise: true, speed: 'cruise', text: 'Flies low and strikes exactly: knocks out one field work. Easier to shoot down than a ballistic missile.' },
  { id: 'medium', name: 'Medium-Range Ballistic Missile', requires: 'satellite_recon', radius: 280, cost: { gold: 12000 }, share: 0.22, structure: 32, aim: 0.85, speed: 'ballistic', nuclear: true, text: 'Reaches across a continent. Can carry a nuclear warhead.' },
  { id: 'icbm', name: 'Intercontinental Missile (ICBM)', requires: 'satellite_recon_3', radius: Infinity, cost: { gold: 28000 }, share: 0.26, structure: 35, aim: 0.9, speed: 'space', nuclear: true, text: 'Reaches any land on Earth. Can carry a nuclear warhead.' },
];
export const MISSILE_BY_ID = Object.fromEntries(MISSILES.map(m => [m.id, m]));
export const missilesOf = (s, civId) => MISSILES.filter(m => eraReady(s, civId, m.requires));

/* ---------- drones ---------- */
/** stealth: how much of the enemy's anti-aircraft fire they slip past; swarm: guns thin them out but never stop them all. */
export const DRONES = [
  { id: 'loitering', name: 'Loitering Drones', requires: 'computers', radius: 30, cost: { gold: 90 }, share: 0.04, structure: 5, aim: 0.55, stealth: 0, text: 'Small flying bombs that circle and dive. Cheap, short-ranged and often off target.' },
  { id: 'armed', name: 'Armed Drones', requires: 'satellite_recon', radius: 60, cost: { gold: 260 }, share: 0.07, structure: 9, aim: 0.72, stealth: 0.1, text: 'Flown by satellite link. They wait over the target and fire guided bombs.' },
  { id: 'swarm', name: 'Drone Swarm', requires: 'drone_warfare', radius: 90, cost: { gold: 700 }, share: 0.12, structure: 15, aim: 0.85, stealth: 0.35, swarm: true, text: 'Dozens of linked drones. Anti-aircraft fire thins the swarm but cannot stop it all.' },
  { id: 'hunter', name: 'Autonomous Hunter Swarm', requires: 'self_replicating_nanites', radius: 150, cost: { gold: 1500 }, share: 0.18, structure: 23, aim: 0.96, stealth: 0.6, swarm: true, text: 'Self-guiding machines that seek out their own targets. Hard to see, harder to stop.' },
];
export const DRONE_BY_ID = Object.fromEntries(DRONES.map(d => [d.id, d]));
export const dronesOf = (s, civId) => DRONES.filter(d => eraReady(s, civId, d.requires));
/** Whether this army or fleet can send drones (air groups fly themselves). */
export const carriesDrones = a => Object.entries(a?.units || {}).some(([id, n]) => n > 0 && UNIT_BY_ID[id] && !UNIT_BY_ID[id].air);
/** Every anti-aircraft gun, flak included, can hit a drone. */
export function droneLosses(s, civId, tid, drone) {
  const owner = s.territories?.[tid]?.owner; if (!atWar(s, civId, owner)) return 0;
  const power = airDefenceAt(s, owner, civId, tid, terr(tid)?.adj || []).power;
  return Math.round(Math.min(0.7, 0.85 * (1 - drone.stealth) * power / (power + 110)) * 100) / 100;
}
const roll = (s, ...k) => (hashString([...k, s.rngSeed ?? s.meta?.seed ?? 0, s.turn].join('|')) % 1000) / 1000;
/** Land a nation's drones reached this turn: its guns fire 20% harder there and its missiles aim better. */
const aimOf = (s, civId, tid, missile) => Math.min(0.98, missile.aim + (isMarked(s, civId, tid) ? 0.1 : 0));

const siteOf = (s, civId, tid) => s.territories?.[tid]?.owner === civId && !!s.territories[tid].fieldWorks?.missile_site;

/** Chance that guided missiles or lasers near the target shoot an incoming missile down. */
export function interceptChance(s, civId, tid, missile) {
  const owner = s.territories?.[tid]?.owner; if (!atWar(s, civId, owner)) return 0;
  const power = airDefenceAt(s, owner, civId, tid, terr(tid)?.adj || []).sites.filter(x => x.tier >= (missile.speed === 'cruise' ? 1 : missile.speed === 'space' ? 2 : 1)).reduce((n, x) => n + x.power, 0);
  return Math.round(Math.min(0.6, (missile.speed === 'cruise' ? 0.9 : 0.6) * power / (power + 150)) * 100) / 100;
}

/* ---------- aircraft ---------- */
const strikeWeight = u => { const p = airRoleProfile(u); return Math.max(p.land || 0, p.bomb || 0); };
const flies = u => !!u?.air && strikeWeight(u) >= 0.5 && !/battlestation|orbital_|starfighter/.test(u.id);
/** Bombers and attack aircraft based in a city, an air group or a carrier fleet: [{ id, n, power, radius, bomber }]. */
export function wingsOf(s, civId, src) {
  const units = src.kind === 'city' ? (s.territories?.[src.id]?.owner === civId ? s.cities?.[src.id]?.garrison : null) : s.armies?.[src.id]?.owner === civId ? s.armies[src.id].units : null;
  const hp = src.kind === 'city' ? s.cities?.[src.id]?.garrisonHp : s.armies?.[src.id]?.hp, out = [];
  // a city sends its aircraft; its drones strike once they form a group of their own
  for (const [id, n] of Object.entries(units || {})) { const u = UNIT_BY_ID[id]; if (n > 0 && flies(u) && !(src.kind === 'city' && isDroneUnit(id)) && (!u.requires || eraReady(s, civId, u.requires))) out.push({ id, n, power: n * u.attack * strikeWeight(u) * (hp?.[id] ?? 1), radius: u.radius || 0, bomber: !!airRoleProfile(u).bomb }); }
  if (src.kind !== 'city') { const c = carrierAirPower(units, UNIT_BY_ID, s.armies?.[src.id]?.carrierAirLoss, t => knows(s, civId, t)); if (c.bomb > 0) out.push({ id: 'carrier', n: c.bombers, power: c.bomb, radius: c.bradius, bomber: false, carrier: true }); }
  return out;
}
/** Enemy fighters that can rise over a place. */
function fighterCover(s, civId, p) {
  let n = 0;
  const add = (units, at, hp, order) => { for (const [id, k] of Object.entries(units || {})) { const u = UNIT_BY_ID[id]; const f = u?.air ? airRoleProfile(u).fighter || 0 : 0; if (f && gap(at, p) <= (u.radius || 0)) n += k * u.attack * f * (hp?.[id] ?? 1) * (order ? skyFactor(order.mission) * guardFactor(order, p) : 1); } };
  for (const c of Object.values(s.cities || {})) if (!c.ruins && enemyLand(s, civId, c.territoryId)) add(c.garrison, pointOf(c.territoryId));
  for (const a of Object.values(s.armies || {})) if (atWar(s, civId, a.owner)) { const at = pointOf(a.territoryId); if (at) add(a.units, at, a.hp, a.airOrder); }
  return n;
}

/* ---------- one interface for the map and the computer ---------- */

/**
 * What a source can strike this turn. src: { kind: 'guns' | 'air' | 'missile', id, missile, nuclear }; for aircraft
 * in a city the kind is 'air' and `city` is true. Returns { ok, reason, from, radius, tids, weapon }.
 */
export function strikeReach(s, civId, src) {
  if(!src||!['guns','air','drone','missile'].includes(src.kind)||!Object.hasOwn(STRIKE_TARGETS,src.targetKind||'combined'))return {ok:false,reason:'Unknown bombardment source or target type.'};
  if(!s.civilizations[civId]?.alive)return {ok:false,reason:"This civilization is no longer active."};
  if(src.nuclear&&(src.kind!=='missile'||(src.targetKind&&src.targetKind!=='combined')))return {ok:false,reason:'Nuclear strikes cannot target individual assets.'};
  if (src.kind === 'guns') {
    const a = s.armies?.[src.id]; if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
    const q = barrageTargets(s, a); return { ...q, from: a.territoryId, radius: gunRadius(s, a), weapon: 'guns' };
  }
  if (src.kind === 'air') {
    const holder = src.city ? s.cities?.[src.id] : s.armies?.[src.id], from = src.city ? src.id : holder?.territoryId;
    if (!holder || (src.city ? s.territories[src.id]?.owner : holder.owner) !== civId) return { ok: false, reason: 'No air base here.' };
    const wings = wingsOf(s, civId, { kind: src.city ? 'city' : 'army', id: src.id });
    if (!wings.length) return { ok: false, reason: 'No eligible bombers or attack aircraft here.' };
    if(!src.city&&sourceEngaged(s,holder))return {ok:false,reason:'Formation already fighting.'};
    const radius = Math.max(...wings.map(w => w.radius)), p = pointOf(from);
    if (src.city && (holder.ruins || holder.siege)) return { ok: false, reason: 'The airfield is out of action.', from, radius };
    if ((holder.lastStrikeTurn ?? -1) >= s.turn) return { ok: false, reason: 'These aircraft have already flown this turn.', from, radius };
    const tids = Object.keys(s.territories).filter(id => enemyLand(s, civId, id) && gap(p, pointOf(id)) <= radius);
    return tids.length ? { ok: true, tids, from, radius, weapon: 'air' } : { ok: false, reason: 'No enemy land within flying range.', from, radius };
  }
  if (src.kind === 'drone') {
    const a = s.armies?.[src.id], d = DRONE_BY_ID[src.drone]; if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
    if (!d) return { ok: false, reason: 'Unknown drone.' };
    if (!eraReady(s, civId, d.requires)) return { ok: false, reason: `Requires ${TECH_BY_ID[d.requires]?.name}.` };
    if(sourceEngaged(s,a))return {ok:false,reason:'Formation already fighting.'};
    if (!carriesDrones(a)) return { ok: false, reason: 'Drones are sent by armies and fleets.' };
    const base = { from: a.territoryId, radius: d.radius };
    if ((a.lastDroneTurn ?? -1) >= s.turn) return { ok: false, reason: 'Drones have already flown from here this turn.', ...base };
    if ((s.resources?.[civId]?.gold || 0) < d.cost.gold) return { ok: false, reason: `Need ${d.cost.gold} gold.`, ...base };
    const p = pointOf(a.territoryId), next = isZone(a.territoryId) ? [] : terr(a.territoryId)?.adj || [];
    const tids = Object.keys(s.territories).filter(id => enemyLand(s, civId, id) && (next.includes(id) || gap(p, pointOf(id)) <= d.radius));
    return tids.length ? { ok: true, tids, weapon: d.id, ...base } : { ok: false, reason: 'No enemy land within reach of the drones.', ...base };
  }
  const m = MISSILE_BY_ID[src.missile];
  if (!m) return { ok: false, reason: 'Unknown missile.' };
  if (!siteOf(s, civId, src.id)) return { ok: false, reason: 'Build a missile site here first.' };
  if (!eraReady(s, civId, m.requires)) return { ok: false, reason: `Requires ${TECH_BY_ID[m.requires]?.name}.` };
  if ((s.territories[src.id].gunsSilencedUntil || 0) > s.turn) return { ok: false, reason: 'The site is out of action.' };
  if ((s.territories[src.id].lastLaunchTurn ?? -1) >= s.turn) return { ok: false, reason: 'This site has already launched this turn.' };
  if (src.nuclear) { if (!m.nuclear) return { ok: false, reason: 'This missile cannot carry a nuclear warhead.' }; const n = nuclearReady(s, civId); if (n !== true) return { ok: false, reason: n }; }
  const cost = launchCost(s, civId, m, src.nuclear), short = Object.entries(cost).find(([k, n]) => (s.resources?.[civId]?.[k] || 0) < n);
  if (short) return { ok: false, reason: `Need ${short[1]} ${short[0]}.` };
  const p = pointOf(src.id), tids = Object.keys(s.territories).filter(id => enemyLand(s, civId, id) && (m.radius === Infinity || terr(src.id).adj.includes(id) || gap(p, pointOf(id)) <= m.radius));
  return tids.length ? { ok: true, tids, from: src.id, radius: m.radius, weapon: src.nuclear ? 'nuclear' : m.id } : { ok: false, reason: 'No enemy land within range.', from: src.id, radius: m.radius };
}
/** What this launch costs now: missiles and warheads from the store are free, the rest is rushed at the full price. */
export function launchCost(s, civId, m, nuclear) {
  const have = fromStore(s, civId, m.id, nuclear), k = missilePrice(s, civId), cost = {};
  const gold = (have.missiles ? 0 : m.cost.gold) + (nuclear && !have.warheads ? DOOM.atomic.cost.gold : 0); if (gold) cost.gold = Math.round(gold * k);
  if (nuclear) { cost.influence = DOOM.atomic.cost.influence; if (!have.warheads) cost.uranium = DOOM.atomic.cost.uranium; }
  return cost;
}
/** Gold for `n` conventional launches in one turn: the store pays for as many as it can, the rest is rushed at the full price. */
export function launchesCost(s, civId, m, n) {
  const stored = Math.floor((arsenalOf(s, civId)[m.id] || 0) / SALVO[m.id]);
  return Math.max(0, n - stored) * Math.round(m.cost.gold * missilePrice(s, civId));
}
/** A series for the store: missiles of one type, or nuclear warheads. */
export function seriesOffer(s, civId, kind) {
  const m = MISSILE_BY_ID[kind], k = missilePrice(s, civId); if (!m && kind !== 'warheads') return null;
  return { kind, count: seriesSize(kind), name: m ? m.name : 'Nuclear Warheads', cost: m ? { gold: Math.round(m.cost.gold * k) } : { gold: Math.round(DOOM.atomic.cost.gold * k), uranium: DOOM.atomic.cost.uranium } };
}
export function canBuildSeries(s, civId, kind) {
  const o = seriesOffer(s, civId, kind), c = s.civilizations[civId]; if (!o) return 'Unknown missile';
  if (kind === 'warheads') { if (c.nuclearDisarmed) return 'Your nuclear arsenal has been stood down by treaty.'; if (!c.nuclear) return 'Build a Nuclear Deterrent first (Decisions).'; }
  else if (!knows(s, civId, MISSILE_BY_ID[kind].requires)) return `Requires ${TECH_BY_ID[MISSILE_BY_ID[kind].requires]?.name}.`;
  if (!Object.values(s.territories).some(t => t.owner === civId && t.fieldWorks?.missile_site)) return 'Build a missile site first.';
  const short = Object.entries(o.cost).find(([r, n]) => (s.resources[civId]?.[r] || 0) < n); return short ? `Need ${short[1]} ${short[0]}.` : true;
}
export const missileCost = (m, nuclear) => nuclear ? { gold: m.cost.gold + DOOM.atomic.cost.gold, influence: DOOM.atomic.cost.influence, uranium: DOOM.atomic.cost.uranium } : m.cost;

/** What a strike would do: { share: troops lost, structure: harm to city and works, loss: own aircraft, intercept }. */
export function strikeEstimate(s, civId, src, tid) {
  if (src.kind === 'guns') return barrageEstimate(s, s.armies[src.id], tid);
  const room = barrageRoom(s, tid);
  if (src.kind === 'drone') { const d = DRONE_BY_ID[src.drone], lost = droneLosses(s, civId, tid, d), k = d.swarm ? 1 - lost : 1; return { share: Math.min(room, d.share * k),rawShare:d.share*k, structure: d.structure * k, aim: d.aim, ...(d.swarm ? { thinned: lost } : { intercept: lost }), marks: true }; }
  if (src.kind === 'missile') { const m = MISSILE_BY_ID[src.missile]; return src.nuclear ? { share: DOOM.atomic.armyLoss, structure: 80, intercept: interceptChance(s, civId, tid, m) } : { share: Math.min(room, m.share),rawShare:m.share, structure: m.structure, aim: aimOf(s, civId, tid, m), intercept: interceptChance(s, civId, tid, m) }; }
  const from = pointOf(src.city ? src.id : s.armies[src.id].territoryId), p = pointOf(tid), d = gap(from, p);
  const wings = wingsOf(s, civId, { kind: src.city ? 'city' : 'army', id: src.id }).filter(w => d <= w.radius), power = wings.reduce((n, w) => n + w.power, 0);
  const guns = airDefenceAt(s, s.territories[tid].owner, civId, tid, terr(tid).adj), cover = fighterCover(s, civId, p), through = power / Math.max(1, power + 0.6 * (guns.power + cover));
  const heavy = power ? wings.filter(w => w.bomber).reduce((n, w) => n + w.power, 0) / power : 0;
  const holder=src.city?s.cities[src.id]:s.armies[src.id],actualUnits=src.city?holder.garrison:holder.units;
  const cost=phaseCost([{units:Object.fromEntries(Object.entries(actualUnits||{}).filter(([id])=>wings.some(w=>w.id===id)||wings.some(w=>w.carrier)&&UNIT_BY_ID[id]?.carrierAir)),hp:src.city?holder.garrisonHp:holder.hp}],{food:false});
  const force = power * through * phasePower(s,civId,cost);
  return { share: Math.min(room, BARRAGE.most, force / 700 * (1 - 0.5 * heavy)),rawShare:Math.min(BARRAGE.most,force/700*(1-.5*heavy)), structure: Math.min(34, force / 14 * (0.6 + 0.9 * heavy)), loss: Math.min(0.3, 0.3 * guns.power / Math.max(1, guns.power + power) + 0.25 * cover / Math.max(1, cover + power)), wings, guns, power,cost };
}

/** A successful-hit forecast on an isolated local copy. Never expose unseen target strength in UI. */
export function forecastStrikeDamage(s,civId,src,tid){
 if(src.nuclear){const copy=structuredClone(s),owner=s.territories[tid]?.owner,before=strikeSnapshot(copy,tid,owner,true);launchNuclearStrike(copy,civId,tid,()=>{});return strikeDamage(before,strikeSnapshot(copy,tid,owner,true));}
 const e=strikeEstimate(s,civId,src,tid),owner=s.territories[tid]?.owner;
 const copy={...s,territories:{[tid]:structuredClone(s.territories[tid])},cities:{[tid]:structuredClone(s.cities?.[tid])},armies:Object.fromEntries(Object.entries(s.armies||{}).filter(([,a])=>a.territoryId===tid&&a.owner===owner).map(([id,a])=>[id,{...structuredClone(a),generalId:null,juniorIds:[]} ])),greatPeople:{},activeEngagements:{},production:{[tid]:structuredClone(s.production?.[tid])}};
 const report={};hitTerritory(copy,tid,civId,{share:e.rawShare??e.share,structure:e.structure,digs:e.breaksWorks,shock:e.shock,targetKind:src.targetKind||'combined',precise:src.kind==='missile'&&!!MISSILE_BY_ID[src.missile]?.precise,report});return report;
}
/** Fire. Mutates the state; returns { ok, reason | summary, fromTid, toTid, weapon }. */
export function strikeTarget(s, civId, src, tid, news) {
  const targetKind=src?.targetKind||'combined';
  if (src?.kind === 'guns') return fireArtilleryBarrage(s, civId, src.id, tid, terr, news,targetKind);
  const q = strikeReach(s, civId, src); if (!q.ok) return q;
  if (!q.tids.includes(tid)) return { ok: false, reason: 'That land is out of range.' };
  const why=targetKindReason(s,tid,targetKind);if(why!==true)return {ok:false,reason:why};
  const owner = s.territories[tid].owner, place = s.cities?.[tid]?.name || terr(tid).name, who = s.civilizations[civId].displayName, tell = text => news?.({ kind: 'battle', text, civIds: [civId, owner], territoryId: tid, importance: 2 });
  const e = strikeEstimate(s, civId, src, tid), impact=targetImpact(s,tid,e,targetKind);
  if(!src.nuclear&&!usefulImpact(impact,targetKind))return {ok:false,reason:'No useful damage possible this turn.'};
  if (src.kind === 'air') {
    if (!usefulImpact(impact,targetKind)) return { ok: false, reason: barrageRoom(s, tid) < 0.02 ? 'This territory has already suffered all it can this turn.' : 'Too few aircraft would get through.' };
    const short=Object.entries(e.cost||{}).find(([k,n])=>(s.resources[civId]?.[k]||0)<n);if(short)return {ok:false,reason:`Need ${short[1]} ${short[0]} for sortie supplies.`};
    const holder = src.city ? s.cities[src.id] : s.armies[src.id]; holder.lastStrikeTurn = s.turn;const costs=payPhaseCost(s,civId,e.cost||{});
    let lost = 0;
    if (e.loss > 0) for (const w of e.wings) lost += w.carrier ? applyCarrierAirLoss(holder, e.loss, UNIT_BY_ID, t => knows(s, civId, t)) : src.city ? loseGarrisonWings(holder, w.id, e.loss).lost : loseAirframes(holder, w.id, e.loss).lost;
    if (e.guns.sites[0]) noteAirDefenceFire(s, e.guns.sites[0], tid, civId, lost);
    if (!src.city && !Object.keys(holder.units).length) { releaseGeneral(s, holder); delete s.armies[holder.id]; }
    const damage={};const hit = hitTerritory(s, tid, civId, { share: e.rawShare??e.share, structure: e.structure, report:damage,targetKind });
    noteBombardment(s, { kind: 'air', from: q.from, target: tid, owner: civId, enemyId: owner, share: impact.share, structure: impact.structure, lost, damage,costs,targetKind });
    const summary = `${who}: aircraft bombed ${place}. ${hit}${lost ? ` ${lost} aircraft were shot down.` : ''}`; tell(summary);
    return { ok: true, summary, fromTid: q.from, toTid: tid, weapon: 'air', damage,costs };
  }
  if (src.kind === 'drone') {
    const a = s.armies[src.id], d = DRONE_BY_ID[src.drone]; if (!usefulImpact(impact,targetKind)) return { ok: false, reason: 'This territory has already suffered all it can this turn.' };
    s.resources[civId].gold -= d.cost.gold; a.lastDroneTurn = s.turn;
    const down = !d.swarm && roll(s, 'dronedown', src.id, tid) < (e.intercept || 0), wide = !down && roll(s, 'droneaim', src.id, tid) >= e.aim, k = wide ? 0.25 : 1;
    if ((down || e.thinned > 0)) { const site = airDefenceAt(s, owner, civId, tid, terr(tid).adj).sites[0]; if (site) noteAirDefenceFire(s, site, tid, civId, 1); }
    const damage={};const hit = down ? '' : hitTerritory(s, tid, civId, { share: (e.rawShare??e.share) * k, structure: e.structure * k, report:damage,targetKind });
    if (!down) { s.territories[tid].markedTurn = s.turn; s.territories[tid].markedBy = civId; }
    noteBombardment(s, { kind: 'drone_' + d.id, from: q.from, target: tid, owner: civId, enemyId: owner, down, wide, share: down ? 0 : impact.share * k, structure: down ? 0 : impact.structure * k, thinned: e.thinned || 0, damage,targetKind });
    const summary = `${who}: ${d.name} ${down ? `sent against ${place} were shot down.` : wide ? `reached ${place} but mostly missed. ${hit}` : `struck ${place}. ${hit}`}`; tell(summary);
    return { ok: true, summary, fromTid: q.from, toTid: tid, weapon: 'drone_' + d.id, down, wide, damage };
  }
  const m = MISSILE_BY_ID[src.missile], res = s.resources[civId];
  const have = fromStore(s, civId, m.id, src.nuclear);
  for (const [k, n] of Object.entries(launchCost(s, civId, m, src.nuclear))) res[k] -= n;
  if (have.missiles) store(s, civId, m.id, -have.missiles); if (have.warheads) store(s, civId, 'warheads', -1);
  s.territories[src.id].lastLaunchTurn = s.turn;
  const down = (hashString(`missile|${s.rngSeed ?? s.meta?.seed ?? 0}|${s.turn}|${src.id}|${tid}`) % 1000) / 1000 < (e.intercept || 0);
  const wide = !down && !src.nuclear && roll(s, 'aim', src.id, tid) >= e.aim, k = wide ? 0.25 : 1;
  const damage={};const shot={kind:src.nuclear?'nuclear':m.id,from:src.id,target:tid,owner:civId,enemyId:owner,down,wide,share:down?0:impact.share*k,structure:down?0:impact.structure*k,damage,targetKind};
  if (down) {
    const site = airDefenceAt(s, owner, civId, tid, terr(tid).adj).sites.find(x => x.tier > 0); if (site) noteAirDefenceFire(s, site, tid, civId, 1);
    if (src.nuclear) launchNuclearStrike(s, civId, tid, news, true);
    noteBombardment(s,shot);const summary = `${who}: a ${m.name} aimed at ${place} was shot down. No recorded damage.`; tell(summary);
    return { ok: true, summary, fromTid: src.id, toTid: tid, weapon: src.nuclear ? 'nuclear' : m.id, down: true,damage };
  }
  if (src.nuclear) { const before=strikeSnapshot(s,tid,owner,true);launchNuclearStrike(s,civId,tid,news);Object.assign(damage,strikeDamage(before,strikeSnapshot(s,tid,owner,true)));noteBombardment(s,shot);return {ok:true,summary:`A nuclear warhead struck ${place}. ${damageText(damage)}.`,fromTid:src.id,toTid:tid,weapon:'nuclear',damage}; }
  const hit = hitTerritory(s, tid, civId, { share: (e.rawShare??e.share) * k, structure: e.structure * k, precise: m.precise && !wide, report:damage,targetKind });noteBombardment(s,shot);
  const summary = wide ? `${who}: a ${m.name} fell wide of ${place}. ${hit}` : `${who}: a ${m.name} struck ${place}. ${hit}`; tell(summary);
  return { ok: true, summary, fromTid: src.id, toTid: tid, weapon: m.id, wide, damage };
}

/* ---------- computer nations ---------- */
const worth = (s, civId, tid) => { const c = s.cities[tid]; return (c?.walls ? 2 : 0) + (c && !c.ruins ? c.level || 1 : 0) + 2 * Object.values(s.armies).filter(x => x.territoryId === tid && atWar(s, civId, x.owner) && !isZone(x.territoryId)).length; };
/** Each nation at war fires once a turn with an army, once with a fleet, sends drones every second turn, and every third turn with a missile when it is
 *  a small part of its treasury. A nuclear warhead is only used in answer to one. `sees(civId, tid)`: what it can see. */
export function aiStrikes(s, sees, news) {
  const done = new Set(); let fired = 0;
  // fire goes first where the nation's own armies are about to attack: that is what the guns are for
  const aims = {}; for (const a of Object.values(s.armies || {})) if (a.order?.targetId && ['attack', 'raid'].includes(a.order.stance)) (aims[a.owner] ??= new Set()).add(a.order.targetId);
  const best = (civId, tids) => { const v = id => worth(s, civId, id) + (aims[civId]?.has(id) ? 20 : 0); return tids.filter(id => sees(civId, id) && v(id) > 1).sort((a, b) => v(b) - v(a) || a.localeCompare(b))[0]; };
  const shoot = (civId, src) => { const q = strikeReach(s, civId, src); if (!q.ok) return false; const tid = best(civId, q.tids); if (!tid || src.kind === 'guns' && s.resources[civId].gold < strikeEstimate(s, civId, src, tid).price * 6) return false; const kind=src.nuclear?'combined':src.kind==='missile'&&targetKindReason(s,tid,'infrastructure')===true?'infrastructure':aims[civId]?.has(tid)&&s.cities[tid]?.walls?'city':targetKindReason(s,tid,'military')===true?'military':s.cities[tid]&&!s.cities[tid].ruins?'city':'combined';const r = strikeTarget(s, civId, {...src,targetKind:kind}, tid, civId === pid || s.civilizations[s.territories[tid].owner]?.isPlayer ? news : null); if (r.ok) fired++; return r.ok; };
  const wars = new Set(Object.entries(s.diplomacy || {}).filter(([, r]) => r.status === 'war').flatMap(([k]) => k.split('|')));
  const pid = s.playerCivilizationId, told = {}; // the player's officials fire only what is their duty, and keep back what they were told to
  const led = civId => civId === pid && !!s.civilizations[pid]?.isPlayer;   // a nation the computer plays needs no officials for this
  const official = duty => told[duty] ??= wars.has(pid) && dutyActor(s, pid, duty) || { none: true };
  const acts = (civId, duty) => { const c = s.civilizations[civId]; return wars.has(civId) && c?.alive && !c.isTribe && !c.isRebel && (!c.isPlayer || (led(civId) && !official(duty).none)); };
  const report = (civId, duty, text) => { if (led(civId)) noteDeed(s, pid, official(duty).seatId, text); };
  const keep = (civId, duty) => led(civId) ? official(duty).approach.reserve : 1;
  for (const a of Object.values(s.armies || {}).sort((x, y) => x.id.localeCompare(y.id))) {
    if (led(a.owner) && !a.auto || (s.resources[a.owner]?.gold || 0) < 450) continue;
    const drone = acts(a.owner, 'drones') && !done.has(a.owner + 'd') && !((s.turn + hashString(a.owner)) % 2) ? dronesOf(s, a.owner).filter(d => s.resources[a.owner].gold > d.cost.gold * 8 * keep(a.owner, 'drones')).at(-1) : null;
    if (drone && carriesDrones(a) && shoot(a.owner, { kind: 'drone', id: a.id, drone: drone.id })) { done.add(a.owner + 'd'); report(a.owner, 'drones', `${drone.name} sent by ${a.name}`); }
    const sea = Object.keys(a.units || {}).some(u => UNIT_BY_ID[u]?.naval), key = a.owner + (sea ? 's' : 'l');
    if (done.has(key) || !acts(a.owner, sea ? 'shore' : 'guns') || armyArtilleryPower(a) <= 0) continue;
    if (shoot(a.owner, { kind: 'guns', id: a.id })) { done.add(key); report(a.owner, sea ? 'shore' : 'guns', `${a.name} opened fire`); }
  }
  for (const t of Object.values(s.territories)) {
    if (!t.fieldWorks?.missile_site || !acts(t.owner, 'launch') || done.has(t.owner + 'm')) continue;
    const gold = s.resources[t.owner]?.gold || 0, hit = s.doomsday?.struckBy?.[t.owner], foe = t.owner !== pid && hit && s.turn - hit.turn <= 3 && atWar(s, t.owner, hit.by) && !((s.doomsday.lastStrike?.[t.owner] ?? -1) >= hit.turn) ? hit.by : null;
    if (foe) { const m = missilesOf(s, t.owner).filter(x => x.nuclear).at(-1), src = m && { kind: 'missile', id: t.id, missile: m.id, nuclear: true }, q = m && strikeReach(s, t.owner, src), tid = q?.ok && (q.tids.includes(s.civilizations[foe].capitalId) ? s.civilizations[foe].capitalId : q.tids.find(id => s.territories[id].owner === foe)); if (tid && strikeTarget(s, t.owner, src, tid, news).ok) { done.add(t.owner + 'm'); fired++; continue; } }
    if ((s.turn + hashString(t.owner)) % 3) continue;
    for (const m of missilesOf(s, t.owner).reverse()) if ((fromStore(s, t.owner, m.id).missiles || gold > (launchCost(s, t.owner, m).gold || 0) * 4 * keep(t.owner, 'launch')) && shoot(t.owner, { kind: 'missile', id: t.id, missile: m.id })) { done.add(t.owner + 'm'); report(t.owner, 'launch', `Fired: ${m.name}`); break; }
  }
  return fired;
}
/** The series a computer nation adds to its store: a small part of a full treasury, up to what its size asks for. */
export function aiMissileSeries(s, civId, purse) {
  const c = s.civilizations[civId], own = c.arms?.own || 0; if (own < 0.06) return null;
  const have = arsenalOf(s, civId), kinds = [...missilesOf(s, civId).map(m => m.id), ...(c.nuclear ? ['warheads'] : [])].reverse();
  return kinds.map(k => seriesOffer(s, civId, k)).find(o => o.cost.gold <= purse * 0.25 && (have[o.kind] || 0) < o.count * Math.round(34 * own) && canBuildSeries(s, civId, o.kind) === true) || null;
}
/** Where a nation at war should put its one launch site: the capital if a missile it knows reaches the enemy from there, else its land closest to one. */
export function launchSitePlace(s, civId) {
  const m = missilesOf(s, civId), radius = m.length ? Math.max(...m.map(x => x.radius)) : 0; if (!radius) return null;
  const mine = [], foes = []; for (const t of Object.values(s.territories)) { if (t.fieldWorks?.missile_site && t.owner === civId) return null; if (t.owner === civId) mine.push(t.id); else if (enemyLand(s, civId, t.id)) foes.push(pointOf(t.id)); }
  if (!foes.length) return null;
  const near = id => { const p = pointOf(id); let d = Infinity; for (const f of foes) d = Math.min(d, gap(p, f)); return d; }, capital = s.civilizations[civId].capitalId;
  if (mine.includes(capital) && near(capital) <= radius) return capital;
  const [d, id] = mine.map(x => [near(x), x]).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))[0] || [Infinity]; return d <= radius ? id : null;
}
export { siteOf as hasMissileSite };
