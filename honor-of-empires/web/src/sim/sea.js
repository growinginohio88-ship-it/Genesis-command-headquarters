import { menPerUnit } from './command_structure.js';
/**
 * Sea movement on Gemini's sea zones (Order 3 prototype, remapped to map v3).
 * CEO rules (SEA_MOVEMENT_RULES.md): fleets sit only in sea zones or in ports; troops embark aboard
 * fleets waiting on the way (every ship lifts some soldiers) and land on any coast. In this build a port is a city with a Harbor.
 *   Coastal zones: open from Sailing (Coastal People: canoes from the start).
 *   Deep zones: open with Ocean Navigation (Renaissance, a later build); Coastal People's
 *   wayfinders may cross deep water once they know Sailing.
 * Zone ids start with 'Z'; territory ids are numeric strings, so the two never collide.
 */
import { SEA_ZONES, TERRITORY_ZONES } from '../data/active_map.js';
import { CANALS, CANAL_RULES } from '../data/canals.js';
import { PEOPLES, UNIT_BY_ID } from '../data/rules.js';
import { MAP, terr } from './world.js';

export const ZONES = new Map(SEA_ZONES.map(z => [z.id, z]));
export const isZone = (id) => typeof id === 'string' && id.charCodeAt(0) === 90; // 'Z'
export const zonesOf = (tid) => TERRITORY_ZONES[tid] || [];
export const hasSeaAccess = (tid) => zonesOf(tid).length > 0;

/** Total embarked land-unit capacity carried by a fleet's dedicated transport vessels. */
/** Real operational fleet presence, shared by supply, voyage checks and blockades. */
export function activeNavalFleet(fleet){
  const active=Object.entries(fleet?.units||{}).filter(([,n])=>Number(n)>0);
  return active.length>0&&active.every(([id])=>UNIT_BY_ID[id]?.naval);
}
export function navalZoneBlocker(state,civId,zone){
  const relation=id=>id===civId?'own':state.diplomacy?.[[civId,id].sort().join('|')]?.status;
  const here=Object.values(state.armies||{}).filter(f=>f.territoryId===zone&&activeNavalFleet(f));
  if(here.some(f=>['own','alliance'].includes(relation(f.owner))))return null;
  return here.find(f=>relation(f.owner)==='war')?.owner||null;
}
export function fleetTransportCapacity(fleetOrUnits) {
  const units = fleetOrUnits?.units || fleetOrUnits || {};
  return Object.entries(units).reduce((total, [unitId, count]) => {
    const capacity = Math.max(0, Number(UNIT_BY_ID[unitId]?.transportCapacity) || 0);
    return total + capacity * Math.max(0, Number(count) || 0);
  }, 0);
}

/** Actual lift capacity and demand in personnel; old stack-capacity helper remains for legacy callers/tests. */
export function fleetLiftPersonnel(fleetOrUnits){const units=fleetOrUnits?.units||fleetOrUnits||{};return Object.entries(units).reduce((sum,[id,n])=>sum+(UNIT_BY_ID[id]?.transportPersonnel||0)*Math.max(0,Number(n)||0),0);}
export function armyLiftPersonnel(armyOrUnits){const units=armyOrUnits?.units||armyOrUnits||{};return Object.entries(units).reduce((sum,[id,n])=>sum+(!UNIT_BY_ID[id]||UNIT_BY_ID[id].naval||UNIT_BY_ID[id].air?0:Math.ceil(menPerUnit(id)*Math.max(0,Number(n)||0))),0);}
export function usedLiftPersonnel(fleet,turn){if(fleet.transportUsedTurn!==turn)return 0;if(fleet.transportUsedPersonnel!=null)return Math.max(0,Number(fleet.transportUsedPersonnel)||0);return Math.ceil(fleetLiftPersonnel(fleet)*Math.min(1,Math.max(0,Number(fleet.transportUsed)||0)/Math.max(1,fleetTransportCapacity(fleet))));}
/** A fleet built around troop holds (rafts, cogs, galleons, assault ships) is kept for lift duty. */
export function isLiftFleet(fleet){
  return Object.entries(fleet?.units||{}).some(([id,n])=>n>0&&UNIT_BY_ID[id]?.primaryTransport);
}
/** A fleet can escort (contest blocked waters) when it holds at least one combat ship. */
export function isEscortFleet(fleet){
  return activeNavalFleet(fleet)&&Object.entries(fleet.units||{}).some(([id,n])=>n>0&&!UNIT_BY_ID[id]?.dedicatedTransport);
}
/** The first of the friendly fleets that carry this army over the route, or null when their spare room together is too small. */
export function transportFleetForVoyage(state, civId, army, route) { return liftForVoyage(state, civId, army, route)?.[0].fleet ?? null; }
/** Every ship carries soldiers, so all friendly fleets waiting on the route (or in a port beside it) share the load:
 *  [{ fleet, men }], the roomiest first, or null when they cannot take the whole army. */
export function liftForVoyage(state, civId, army, route) {
  if (!army || !Array.isArray(route) || !route.length) return null;
  let left = armyLiftPersonnel(army);
  if (!left) return null;
  const room = (fleet) => fleetLiftPersonnel(fleet) - usedLiftPersonnel(fleet, state.turn), out = [];
  const fleets = Object.values(state.armies || {})
    .filter(fleet => fleet.owner === civId && !fleet.order && (route.includes(fleet.territoryId) || zonesOf(fleet.territoryId).some(zoneId => route.includes(zoneId))))
    .filter(fleet => {
      const entries = Object.entries(fleet.units || {}).filter(([, count]) => count > 0);
      return entries.length > 0 && entries.every(([unitId]) => UNIT_BY_ID[unitId]?.naval) && room(fleet) > 0;
    })
    .sort((a, b) => room(b) - room(a) || String(a.id).localeCompare(String(b.id)));
  for (const fleet of fleets) { const men = Math.min(left, room(fleet)); out.push({ fleet, men }); left -= men; if (left <= 0) return out; }
  return null;
}

const knows = (state, civId, t) => !!state.research?.[civId]?.known?.includes(t);
const people = (state, civId) => PEOPLES[state.civilizations?.[civId]?.people]?.effects || {};
/** May this nation's troops take to the water at all? */
export const canEmbark = (state, civId) => knows(state, civId, 'sailing') || knows(state, civId, 'sailing_coastal');
/** May its ships enter deep (ocean) zones? */
export const canSailDeep = (state, civId) => knows(state, civId, 'ocean_navigation') || (!!people(state, civId).seafaring && knows(state, civId, 'sailing'));
/** Zones a troop voyage may cross in one turn. */
export function voyageRange(state, civId) {
  return 3 + ['trade_networks', 'shipbuilding', 'ocean_navigation', 'cartography'].filter(t => knows(state, civId, t)).length + (people(state, civId).seafaring ? 1 : 0);
}
export const zoneOk = (z, deep) => !!z && (z.kind === 'coastal' || deep);

/** May this nation's ships use an open canal? The holder's enemies never may; nobody but the holder during a siege. */
export function canalPasses(state, civId, canal) {
  const open = state.canals?.open?.[canal.id]; if (!open) return false;
  const holder = state.territories?.[canal.land]?.owner; if (!holder || holder === civId) return true;
  const rel = state.diplomacy?.[[civId, holder].sort().join('|')];
  if (rel?.status === 'war' || state.cities?.[canal.land]?.siege) return false;
  if (open.policy !== 'friends' || open.builderId === civId || open.partnerId === civId) return true;
  return !!rel && (rel.status === 'alliance' || (rel.opinion || 0) >= CANAL_RULES.friendOpinion || !!rel.trade || rel.overlord === civId || rel.overlord === holder);
}
const NO_CANALS = { key: '', at: null };
/** Sea links that exist only through a canal, for one nation or for two that trade: { key, at: { zone: [zones] } }. */
export function canalLinks(state, civId, otherId = null) {
  if (!state?.canals?.open) return NO_CANALS;
  let key = '', at = null;
  for (const c of CANALS) {
    if (!canalPasses(state, civId, c) || (otherId && !canalPasses(state, otherId, c))) continue;
    key += c.id + ';'; at ??= {}; (at[c.a] ??= []).push(c.b); (at[c.b] ??= []).push(c.a);
  }
  return at ? { key, at } : NO_CANALS;
}
export const zoneLinks = (id, links) => links?.at?.[id] ? [...ZONES.get(id).nb, ...links.at[id]] : ZONES.get(id).nb;
/** A route with the canals it passes written in, for drawing: 'K:suez' stands between the two seas. */
export function withCanals(path) {
  const out = [];
  for (const [i, id] of (path || []).entries()) {
    const c = i && isZone(id) ? CANALS.find(k => (k.a === id && k.b === path[i - 1]) || (k.b === id && k.a === path[i - 1])) : null;
    if (c) out.push(`K:${c.id}`);
    out.push(id);
  }
  return out;
}
const CANAL_POINT = Object.fromEntries(CANALS.map(c => { const [la, lo] = c.way[Math.floor(c.way.length / 2)]; return [`K:${c.id}`, { x: (lo + 180) * 5, y: (90 - la) * 5 }]; }));

/** Coastal territories reachable from tid by a voyage of at most `range` zones (geography only, cached). */
const voyageCache = new Map();
const VOYAGE_CACHE_LIMIT=4096;
export function voyageTargets(tid, range, deep, links = null) {
  const key = `${tid}|${range}|${deep ? 1 : 0}|${links?.key || ''}`;
  if (voyageCache.has(key)){const hit=voyageCache.get(key);voyageCache.delete(key);voyageCache.set(key,hit);return hit;}
  const out = new Set();
  const start = zonesOf(tid).filter(z => zoneOk(ZONES.get(z), deep));
  const dist = new Map(start.map(z => [z, 1])); const q = [...start];
  while (q.length) {
    const z = q.shift(); const d = dist.get(z); const Z = ZONES.get(z);
    for (const t of Z.land) if (t !== tid) out.add(t);
    if (d >= range) continue;
    for (const n of zoneLinks(z, links)) if (!dist.has(n) && zoneOk(ZONES.get(n), deep)) { dist.set(n, d + 1); q.push(n); }
  }
  const list = [...out];
  voyageCache.set(key, list);
  if(voyageCache.size>VOYAGE_CACHE_LIMIT)voyageCache.delete(voyageCache.keys().next().value);
  return list;
}
/** Zone path for a voyage from a to b avoiding blocked zones; null if none within range. */
export function voyagePath(a, b, range, deep, blocked = () => false, links = null) {
  const goals = new Set(zonesOf(b));
  const start = zonesOf(a).filter(z => zoneOk(ZONES.get(z), deep) && !blocked(z));
  const prev = new Map(start.map(z => [z, null])); let frontier = start;
  for (let d = 1; d <= range && frontier.length; d++) {
    const nf = [];
    for (const z of frontier) {
      if (goals.has(z)) { const p = [z]; let c = prev.get(z); while (c) { p.unshift(c); c = prev.get(c); } return p; }
      for (const n of zoneLinks(z, links)) if (!prev.has(n) && zoneOk(ZONES.get(n), deep) && !blocked(n)) { prev.set(n, z); nf.push(n); }
    }
    frontier = nf;
  }
  return null;
}

/** Fleet graph neighbours: zone↔zone, zone↔port (a Harbor city of the owner or an ally). */
export function fleetNeighbors(state, civId, id, isFriendlyPort) {
  const deep = canSailDeep(state, civId);
  if (!isZone(id)) return zonesOf(id).filter(z => zoneOk(ZONES.get(z), deep));
  const Z = ZONES.get(id); if (!Z) return [];
  const out = zoneLinks(id, canalLinks(state, civId)).filter(n => zoneOk(ZONES.get(n), deep));
  for (const t of Z.land) if (isFriendlyPort(t)) out.push(t);
  return out;
}
export function findFleetRoute(state, civId, from, to, isFriendlyPort) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]); const q = [from];
  while (q.length) {
    const x = q.shift();
    for (const n of fleetNeighbors(state, civId, x, isFriendlyPort)) {
      if (prev.has(n)) continue;
      prev.set(n, x);
      if (n === to) { const p = [n]; let c = x; while (c) { p.unshift(c); c = prev.get(c); } return p; }
      q.push(n);
    }
  }
  return null;
}

/** Display name for a zone: the waters off its largest coast, or the open sea near it. */
const nameCache = new Map();
export function zoneName(id) {
  if (nameCache.has(id)) return nameCache.get(id);
  const Z = ZONES.get(id); let n = 'Open sea';
  if (Z?.name) n = Z.name;
  else if (Z) {
    const land = Z.land.map(t => terr(t)).filter(Boolean).sort((a, b) => b.area - a.area)[0];
    if (land) n = Z.kind === 'deep' ? `Open sea off ${land.name}` : `Waters off ${land.name}`;
    else {
      let best = null, bd = Infinity;
      for (const tid of MAP.ids) { const t = terr(tid); if (!t.coastal) continue; const d = Math.hypot(t.lx - Z.cx, t.ly - Z.cy); if (d < bd) { bd = d; best = t; } }
      n = best ? `Open sea near ${best.name}` : 'Open sea';
    }
  }
  nameCache.set(id, n); return n;
}
export const placeName = (state, id) => isZone(id) ? zoneName(id) : (state.cities[id]?.name ?? terr(id)?.name ?? id);
export const pointOf = (id) => { if (CANAL_POINT[id]) return CANAL_POINT[id]; if (isZone(id)) { const z = ZONES.get(id); return z ? { x: z.cx, y: z.cy } : null; } const t = terr(id); return t ? { x: t.lx, y: t.ly } : null; };


/** Read-only, bounded sea supply route to an operational friendly harbor.
 * Hostile-held zones interrupt supply, but friendly/allied fleets can contest them.
 * Range is twice the ordinary researched voyage range (initial balance tuning).
 */
export function navalSupplyPath(state,civId,fromZone){
  if(!ZONES.has(fromZone)||!canEmbark(state,civId))return null;
  const deep=canSailDeep(state,civId),max=2*voyageRange(state,civId);
  const relation=id=>id===civId?'own':state.diplomacy?.[[civId,id].sort().join('|')]?.status;
  const friendly=id=>!!id&&(relation(id)==='own'||relation(id)==='alliance');
  const control=new Map();
  for(const f of Object.values(state.armies||{})){
    if(!isZone(f.territoryId))continue;
    if(!activeNavalFleet(f))continue;
    const c=control.get(f.territoryId)||{friendly:false,hostile:false};
    c.friendly||=friendly(f.owner);c.hostile||=relation(f.owner)==='war';
    control.set(f.territoryId,c);
  }
  const open=z=>zoneOk(ZONES.get(z),deep)&&!(control.get(z)?.hostile&&!control.get(z)?.friendly);
  if(!open(fromZone))return null;
  const port=id=>{
    const t=state.territories?.[id],c=state.cities?.[id];
    return friendly(t?.owner)&&!t.blockadedBy&&!(t.orbitalBlockadeUntil>state.turn)&&!!c&&!c.ruins&&!c.siege&&c.buildings?.includes('harbor');
  };
  const links=canalLinks(state,civId),parent=new Map([[fromZone,null]]);
  let frontier=[fromZone];
  for(let d=1;d<=max&&frontier.length;d++){
    const next=[];
    for(const z of frontier){
      const source=ZONES.get(z).land.find(port);
      if(source){const path=[source,z];let p=parent.get(z);while(p!==null){path.push(p);p=parent.get(p);}return path.reverse();}
      for(const n of zoneLinks(z,links))if(!parent.has(n)&&open(n)){parent.set(n,z);next.push(n);}
    }
    frontier=next;
  }
  return null;
}
