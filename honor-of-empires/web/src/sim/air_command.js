/**
 * Who flies what, and where. Aircraft and drones are two arms: each has its own groups, its own standing order for the
 * nation and its own page. Neither ever joins an army on the ground.
 *
 * A group follows the order of its nation unless it is given one of its own:
 *   superiority - win the sky wherever they reach        guard - circle over one place, strong there, thin elsewhere
 *   cas         - help the troops on the ground          bombing - bomb cities (aircraft)
 *   scout       - look, do not fight (drones)
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { AIR_MISSIONS, isDroneUnit } from './warfare_24.js';
import { terr } from './world.js';

const has = (s, civId, tech) => (s.research?.[civId]?.known || []).includes(tech);
const flying = (units) => Object.entries(units || {}).filter(([id, n]) => n > 0 && UNIT_BY_ID[id]?.air);

/** 'land' | 'sea' | 'air' | 'drones': the arm a unit belongs to. */
export const armOfUnit = (u) => u?.naval ? 'sea' : u?.air ? isDroneUnit(u.id) ? 'drones' : 'air' : 'land';
/** The arms found in a set of units. */
export const armsIn = (units) => [...new Set(Object.entries(units || {}).filter(([id, n]) => n > 0 && UNIT_BY_ID[id]).map(([id]) => armOfUnit(UNIT_BY_ID[id])))];
export const isDroneGroup = (a) => { const arms = armsIn(a?.units); return arms.length === 1 && arms[0] === 'drones'; };
/** Whether a unit may join this army, fleet or group. */
export const sameArm = (a, u) => { const arms = armsIn(a?.units); return arms.length === 1 && arms[0] === armOfUnit(u); };
export const ARM_RULE = 'Soldiers, ships, aircraft and drones serve in separate formations';

export const GROUP_MISSIONS = {
  superiority: { id: 'superiority', name: 'Win the sky', drone: 'Guard the skies', text: 'Fights enemy aircraft anywhere within reach.' },
  guard: { id: 'guard', name: 'Guard a place', drone: 'Guard a place', text: 'Circles over one place. Half again as strong there, half as strong elsewhere.', place: true },
  cas: { id: 'cas', name: 'Support the troops', drone: 'Support the troops', text: 'Strikes the enemy army in front of our soldiers.' },
  bombing: { id: 'bombing', name: 'Bomb cities', text: 'Bombs enemy cities within reach.' },
  scout: { id: 'scout', name: 'Scout', drone: 'Scout ahead', text: 'Sees twice as far, and does not fight.' },
};
/** The orders open to an arm, by technology: what aircraft carry decides whether bombing is of use. */
export function missionsFor(s, civId, arm, units = null) {
  const ids = arm === 'drones' ? ['superiority', 'guard', 'cas', 'scout'] : ['superiority', 'guard', 'cas', 'bombing'];
  return ids.filter(id => id !== 'bombing' || (has(s, civId, 'strategic_bombing') || has(s, civId, 'total_war')) && (!units || flying(units).some(([u]) => UNIT_BY_ID[u].bomber))).map(id => GROUP_MISSIONS[id]);
}
/** The order drones of a nation follow; until one is given they do what the air force does. */
export const droneMissionOf = (civ) => civ?.droneMission || (civ?.airMission === 'bombing' ? 'cas' : civ?.airMission) || 'superiority';
/** The order one kind of craft flies under: its group's own, or its nation's. */
export function missionOf(s, civId, unitId, army = null) {
  const civ = s.civilizations?.[civId];
  return army?.airOrder?.mission || (isDroneUnit(unitId) ? droneMissionOf(civ) : civ?.airMission || 'superiority');
}
/** Strength in the air under an order, before the place is considered. */
export const skyFactor = (mission) => mission === 'scout' ? 0 : mission === 'guard' ? 1.25 : AIR_MISSIONS[mission]?.airAtMult || 1;
export const GUARD = { near: 40, over: 1.5, away: 0.5 };
/** A guard flight is strong over its own place and weak away from it. at: { x, y } on the map. */
export function guardFactor(order, at) {
  if (order?.mission !== 'guard' || !order.tid) return 1;
  const p = terr(order.tid); return p && Math.hypot(p.lx - at.x, p.ly - at.y) <= GUARD.near ? GUARD.over : GUARD.away;
}

/** Give one group an order of its own (mission: null follows the nation again). */
export function setGroupMission(s, civId, armyId, mission, tid = null) {
  const a = s.armies?.[armyId], arms = armsIn(a?.units);
  if (!a || a.owner !== civId || arms.some(x => x !== 'air' && x !== 'drones') || !arms.length) return { ok: false, reason: 'Choose one of your air or drone groups.' };
  if (!mission) { delete a.airOrder; return { ok: true }; }
  if (!has(s, civId, 'aviation')) return { ok: false, reason: 'Requires Aviation.' };
  if (!missionsFor(s, civId, isDroneGroup(a) ? 'drones' : 'air', a.units).some(m => m.id === mission)) return { ok: false, reason: 'This group cannot fly that mission.' };
  if (!GROUP_MISSIONS[mission].place) { a.airOrder = { mission }; return { ok: true }; }
  const to = terr(tid), from = terr(a.territoryId), reach = Math.max(0, ...flying(a.units).map(([u]) => UNIT_BY_ID[u].radius || 0));
  if (!to || !from) return { ok: false, reason: 'Choose a place to guard.' };
  if (Math.hypot(to.lx - from.lx, to.ly - from.ly) > reach) return { ok: false, reason: 'That place is beyond their reach.' };
  a.airOrder = { mission, tid }; return { ok: true };
}
/** The standing order of a nation's drones. */
export function setDroneMission(s, civId, mission) {
  const civ = s.civilizations?.[civId];
  if (!civ || mission === 'guard' || !missionsFor(s, civId, 'drones').some(m => m.id === mission)) return { ok: false, reason: 'Drones cannot fly that mission.' };
  if (!has(s, civId, 'aviation')) return { ok: false, reason: 'Requires Aviation.' };
  civ.droneMission = mission; return { ok: true };
}
/** Older games let aircraft and drones share a group, or fly with an army: give each arm a group of its own. */
export function separateArms(s) {
  for (const a of Object.values(s.armies || {})) {
    const arms = armsIn(a.units); if (arms.length < 2 || !arms.some(x => x === 'air' || x === 'drones')) continue;
    const keep = arms.includes('land') ? 'land' : arms.includes('sea') ? 'sea' : 'air';
    for (const arm of arms) {
      if (arm === keep || arm === 'land' || arm === 'sea') continue;
      const id = `army-${String(s.meta.nextIds.army++).padStart(4, '0')}`, g = { id, owner: a.owner, territoryId: a.territoryId, units: {}, hp: {}, xp: {}, equip: { ...(a.equip || { w: 0, a: 0 }) }, generalId: null, order: null, name: arm === 'drones' ? `Drones of ${a.name}` : `Aircraft of ${a.name}` };
      for (const [u, n] of flying(a.units)) if (armOfUnit(UNIT_BY_ID[u]) === arm) { g.units[u] = n; g.hp[u] = a.hp?.[u] ?? 1; if (a.xp?.[u]) g.xp[u] = a.xp[u]; delete a.units[u]; if (a.hp) delete a.hp[u]; if (a.xp) delete a.xp[u]; }
      s.armies[id] = g;
    }
  }
}
