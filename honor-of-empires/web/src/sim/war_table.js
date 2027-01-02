/**
 * The war table: one plan for a whole arm of the forces, turned into the same orders the player could give one by one.
 * Nothing here is a new power. Land plans use the odds of the fronts (front_ops.js), strikes use the rules of
 * bombardment.js, and every order still passes validateOrder. Each arm opens with its own technology.
 */
import { isDroneGroup } from './air_command.js';
import { FRONT } from '../data/rules.js';
import { APPROACH, DUTIES } from '../data/council_duties.js';
import { terr } from './world.js';
import { isZone, zonesOf, isLiftFleet } from './sea.js';
import { atWar, findPath, findFleetPath, fleetTargetHostile, frontOf } from './orders.js';
import { knows, isFleet, isAirGroup, hasHarbor, menOf, unitsStrength } from './effects.js';
import { isVisibleToCiv } from './intelligence.js';
import { armyArtilleryPower, barrageRoom, BOMBARD_TECH, FIELD_WORK_BY_ID, FRONT_WORKS } from './field_works.js';
import { strikeReach, strikeEstimate, strikeTarget, wingsOf, carriesDrones, missilesOf, dronesOf, launchesCost, MISSILE_BY_ID, DRONE_BY_ID } from './bombardment.js';
import { frontSituation, frontArmyReady, frontPowers, planAttacks, sharedBorder } from './front_ops.js';
import { GALACTIC_OPS, galacticOpEligibility } from './galactic_war.js';
import { dutyHolder, dutyOpen, modeOf, setMode, setApproach, approachOf } from './duties.js';

const ground = a => !isFleet(a) && !isAirGroup(a);
const far = (a, b) => { const p = terr(a), q = terr(b); return p && q ? Math.hypot(p.lx - q.lx, p.ly - q.ly) : Infinity; };
const engagedIn = s => new Set(Object.values(s.activeEngagements || {}).flatMap(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])]));

/** Which arms the nation's technology (or what it already owns) puts on the table. */
export function armsOpen(s, pid) {
  const armies = Object.values(s.armies || {}).filter(a => a.owner === pid), fp = frontPowers(s, pid);
  return {
    land: true, fronts: fp.fronts, trenchLine: fp.trenchLine,
    siege: Object.values(s.cities || {}).some(c => c.siege?.by === pid),
    works: FRONT_WORKS.some(id => knows(s, pid, FIELD_WORK_BY_ID[id].requires)),
    guns: knows(s, pid, BOMBARD_TECH), sea: knows(s, pid, 'sailing') || armies.some(isFleet),
    air: knows(s, pid, 'aviation'), missiles: Object.values(MISSILE_BY_ID).some(m => knows(s, pid, m.requires)) || missilesOf(s, pid).length > 0, drones: Object.values(DRONE_BY_ID).some(d => knows(s, pid, d.requires)) || dronesOf(s, pid).length > 0, orbit: knows(s, pid, 'orbital_mechanics'),
  };
}
/** Opponents for the list: enemies first, then neighbours by the length of the border. */
export function warFoes(s, pid) {
  const n = new Map();
  for (const c of Object.values(s.civilizations)) if (c.alive && c.id !== pid && atWar(s, pid, c.id)) n.set(c.id, 0);
  for (const t of Object.values(s.territories)) if (t.owner === pid) for (const x of terr(t.id)?.adj || []) { const o = s.territories[x]?.owner; if (o && o !== pid && s.civilizations[o]?.alive) n.set(o, (n.get(o) || 0) + 1); }
  return [...n].map(([id, border]) => ({ id, border, war: atWar(s, pid, id) })).sort((a, b) => Number(b.war) - Number(a.war) || b.border - a.border || a.id.localeCompare(b.id));
}
/** Men under arms: ours, and those of theirs we can see. */
export function forcesFacing(s, pid, foe) {
  const sum = (id, seen) => { let men = 0, armies = 0; for (const a of Object.values(s.armies)) if (a.owner === id && ground(a) && (!seen || isVisibleToCiv(s, pid, a.territoryId))) { men += menOf(a.units, a.hp); armies++; } return { men, armies }; };
  return { us: sum(pid, false), them: foe ? sum(foe, true) : { men: 0, armies: 0 } };
}

/* ---------- the armies ---------- */
export const LAND_PLANS = {
  march: { name: 'March on them', text: 'Attacks wherever we are strong enough. The rest gather for it.' },
  raid: { name: 'Raid their land', text: 'Small blows at the weakest land: plunder, then away.' },
  guard: { name: 'Guard the border', text: 'Spreads along the border, most where they mass.' },
  home: { name: 'Come home', text: 'Marches back to our cities to rest and refit.' },
};
/** Ground armies that can take an order from the table: not on a front, not in a battle and not storming a city. */
/** Says in numbers what an attack lacks: our strength against the weakest place on their border. */
function weakReason(s, pid, sit, ready, ratio) {
  const ours = Math.round(ready.reduce((n, a) => n + unitsStrength(s, pid, a.units, { attacking: true, siege: true }), 0)), weakest = sit.enemyLine.slice().sort((x, y) => sit.estimate.get(x) - sit.estimate.get(y))[0];
  if (!weakest) return 'Not strong enough yet. Send more armies or be bolder.';
  const need = Math.ceil(sit.estimate.get(weakest) * ratio), place = s.cities[weakest]?.name || terr(weakest)?.name;
  return `Not strong enough yet: ${place}, their weakest border land, needs strength ${need} and these armies bring ${ours}. Walls and terrain count, not only men. Send more armies, add siege engines or be bolder.`;
}
export function tableArmies(s, pid) { const busy = engagedIn(s); return Object.values(s.armies).filter(a => a.owner === pid && ground(a) && !frontOf(s, a.id) && !busy.has(a.id) && s.cities[a.territoryId]?.siege?.by !== pid).sort((a, b) => a.id.localeCompare(b.id)); }
/**
 * Orders for one plan. opts: { foe, plan, share (0..1 of the armies, nearest first), bold (0..4), armyIds }.
 * Returns { orders, armies, attacks, gather, odds, reason }.
 */
export function landOrders(s, pid, { foe, plan = 'guard', share = 1, bold = 2, armyIds = null }) {
  const all = tableArmies(s, pid).filter(a => !armyIds || armyIds.includes(a.id)), none = reason => ({ orders: [], armies: 0, attacks: 0, gather: 0, reason });
  if (!all.length) return none(armyIds ? 'This army is busy.' : 'No free army. Raise one from a garrison.');
  const move = (a, targetId, stance) => ({ type: 'army_move', armyId: a.id, targetId, stance, ...(stance === 'attack' || stance === 'raid' ? { fate: 'occupy' } : {}) });
  if (plan === 'home') {
    const cities = Object.values(s.cities).filter(c => !c.ruins && !c.siege && s.territories[c.territoryId]?.owner === pid).map(c => c.territoryId), orders = [];
    for (const a of all) { if (cities.includes(a.territoryId)) continue; const to = cities.slice().sort((x, y) => far(a.territoryId, x) - far(a.territoryId, y)).slice(0, 4).find(t => findPath(s, pid, a.territoryId, t, 'move')); if (to) orders.push(move(a, to, 'defend')); }
    return { orders, armies: orders.length, attacks: 0, gather: 0, reason: orders.length ? '' : 'Every free army already rests in a city.' };
  }
  if (!foe) return none('No opponent. All is quiet.');
  const war = atWar(s, pid, foe); if (!war && plan !== 'guard') return none('You are at peace with them. Declare war first, or guard the border.');
  const front = { id: 'table', owner: pid, enemy: foe, stance: 'advance', armies: all.map(a => a.id), ratio: FRONT.advanceRatio * (APPROACH[bold] || APPROACH[2]).odds }, sit = frontSituation(s, front, []);
  const near = a => sit.line.length ? Math.min(...sit.line.map(t => far(a.territoryId, t))) : 0;
  const picked = all.slice().sort((a, b) => near(a) - near(b) || a.id.localeCompare(b.id)).slice(0, Math.max(1, Math.round(all.length * share)));
  if (!sit.line.length) {
    const goals = Object.values(s.territories).filter(t => t.owner === foe).map(t => t.id), orders = [];
    if (plan === 'guard') return none('You share no border with them.');
    for (const a of picked) { const to = goals.slice().sort((x, y) => far(a.territoryId, x) - far(a.territoryId, y)).slice(0, 5).find(t => findPath(s, pid, a.territoryId, t, plan === 'raid' ? 'raid' : 'attack')); if (to) orders.push(move(a, to, plan === 'raid' ? 'raid' : 'attack')); }
    return orders.length ? { orders, armies: orders.length, attacks: new Set(orders.map(o => o.targetId)).size, gather: 0, reason: '' } : none('No way there over land. Take the army to sea from the map.');
  }
  const orders = [], load = new Map();
  const post = a => {
    const worth = t => (sit.threat.get(t) ?? 1) / (1 + (load.get(t) || 0)) * (a.territoryId === t ? 1.25 : 1);
    const to = sit.line.slice().sort((x, y) => worth(y) - worth(x) || x.localeCompare(y)).find(t => t === a.territoryId || findPath(s, pid, a.territoryId, t, 'defend')); if (!to) return;
    load.set(to, (load.get(to) || 0) + Math.max(1, unitsStrength(s, pid, a.units, { attacking: false, terrainId: to }))); if (a.order?.stance!=='defend'||a.order.targetId!==to) orders.push(move(a,to,'defend'));
  };
  if (plan === 'guard') { for (const a of picked) post(a); return { orders, armies: picked.length, attacks: 0, gather: orders.length, reason: orders.length ? '' : 'The border is already guarded.' }; }
  const ready = picked.filter(frontArmyReady), tired = picked.length - ready.length;
  if (plan === 'raid') {
    const weak = sit.enemyLine.slice().sort((x, y) => sit.estimate.get(x) - sit.estimate.get(y) || x.localeCompare(y)), used = new Set();
    for (const a of ready) { const to = weak.filter(t => !used.has(t)).concat(weak).slice(0, 8).find(t => findPath(s, pid, a.territoryId, t, 'raid')); if (to) { used.add(to); orders.push(move(a, to, 'raid')); } }
    return { orders, armies: orders.length, attacks: used.size, gather: 0, tired, reason: orders.length ? '' : tired ? 'Your armies must rest first.' : 'No land within reach.' };
  }
  const p = planAttacks(s, front, ready, sit), hit = new Set();
  for (const a of ready) {
    const o = p.attacks.get(a.id); if (o) { if (a.order?.targetId !== o.targetId || a.order?.stance !== 'attack') orders.push(move(a, o.targetId, 'attack')); hit.add(o.targetId); }
    else if (p.gather.has(a.id)) { if (p.gather.get(a.id) !== a.territoryId) orders.push(move(a, p.gather.get(a.id), 'defend')); }
    else post(a);
  }
  return { orders, armies: picked.length, attacks: hit.size, gather: p.gather.size, best: p.best, tired, reason: orders.length ? '' : hit.size ? 'The attack is already ordered.' : tired === picked.length ? 'Your armies must rest first.' : weakReason(s, pid, sit, ready, front.ratio) };
}

/* ---------- the fleets ---------- */
export const SEA_PLANS = {
  blockade: { name: 'Blockade their harbors', text: 'Warships close the waters off enemy ports.' },
  hunt: { name: 'Hunt their fleets', text: 'Warships sail for the enemy ships we can see.' },
  home: { name: 'Return to harbor', text: 'All ships sail to the nearest friendly port.' },
};
export function seaOrders(s, pid, { foe, plan = 'blockade' }) {
  const busy = engagedIn(s), fleets = Object.values(s.armies).filter(a => a.owner === pid && isFleet(a) && !busy.has(a.id) && (plan === 'home' || !isLiftFleet(a))).sort((a, b) => a.id.localeCompare(b.id));
  if (!fleets.length) return { orders: [], reason: 'No warships at sea.' };
  let goals;
  if (plan === 'home') goals = Object.values(s.territories).filter(t => t.owner === pid && hasHarbor(s, t.id) && !t.blockadedBy).map(t => t.id);
  else {
    if (!foe || !atWar(s, pid, foe)) return { orders: [], reason: 'You are at peace with them.' };
    goals = plan === 'hunt' ? Object.values(s.armies).filter(a => a.owner === foe && isZone(a.territoryId) && isVisibleToCiv(s, pid, a.territoryId)).map(a => a.territoryId) : Object.values(s.territories).filter(t => t.owner === foe && hasHarbor(s, t.id)).flatMap(t => zonesOf(t.id));
    goals = [...new Set(goals)].filter(z => fleetTargetHostile(s, pid, z));
  }
  if (!goals.length) return { orders: [], reason: plan === 'hunt' ? 'No enemy ships in sight.' : plan === 'home' ? 'No open harbor of ours.' : 'They have no harbor we could close.' };
  const orders = [], load = new Map();
  for (const f of fleets) {
    const way = goals.map(t => ({ t, d: (t === f.territoryId ? 0 : findFleetPath(s, pid, f.territoryId, t)?.length ?? Infinity) + 3 * (load.get(t) || 0) })).filter(x => Number.isFinite(x.d)).sort((a, b) => a.d - b.d || a.t.localeCompare(b.t))[0];
    if (!way) continue; load.set(way.t, (load.get(way.t) || 0) + 1);
    if (plan === 'home' ? f.territoryId !== way.t : f.order?.targetId !== way.t) orders.push({ type: 'army_move', armyId: f.id, targetId: way.t, stance: plan === 'home' ? 'move' : 'attack' });
  }
  return { orders, reason: orders.length ? '' : plan === 'home' ? 'All ships are in harbor.' : 'The fleets already have this order.' };
}

/* ---------- fire: guns, ships, aircraft, drones and missiles ---------- */
export const AIMS = { ahead: 'Where we attack', armies: 'Their armies', cities: 'Cities and walls', works: 'Their defenses' };
/** Every place one arm can fire from this turn. weapon: which missile or drone. */
export function fireSources(s, pid, kind, weapon) {
  const own = Object.values(s.armies).filter(a => a.owner === pid);
  if (kind === 'guns' || kind === 'ships') return own.filter(a => isFleet(a) === (kind === 'ships') && !isAirGroup(a) && armyArtilleryPower(a) > 0).map(a => ({ kind: 'guns', id: a.id }));
  if (kind === 'dronewings') return own.filter(isDroneGroup).map(a => ({ kind: 'air', id: a.id }));
  if (kind === 'drones') return own.filter(carriesDrones).map(a => ({ kind: 'drone', id: a.id, drone: weapon }));
  if (kind === 'missiles') return Object.values(s.territories).filter(t => t.owner === pid && t.fieldWorks?.missile_site).map(t => ({ kind: 'missile', id: t.id, missile: weapon, nuclear: false }));
  return [...Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === pid && wingsOf(s, pid, { kind: 'city', id: c.territoryId }).length).map(c => ({ kind: 'air', id: c.territoryId, city: true })),
    ...own.filter(a => !isDroneGroup(a) && wingsOf(s, pid, { kind: 'army', id: a.id }).length).map(a => ({ kind: 'air', id: a.id }))];
}
function targetWorth(s, pid, foe, aim, ahead) {
  const at = new Map(), put = (t, n) => at.set(t, (at.get(t) || 0) + n);
  for (const a of Object.values(s.armies)) if (a.owner === foe && !isZone(a.territoryId) && isVisibleToCiv(s, pid, a.territoryId)) put(a.territoryId, (aim === 'armies' ? 40 : 4) + Math.min(30, menOf(a.units, a.hp) / 2000));
  for (const t of Object.values(s.territories)) if (t.owner === foe) {
    const c = s.cities[t.id]; if (c && !c.ruins) put(t.id, aim === 'cities' ? 30 + 6 * (c.level || 1) + 8 * (c.walls || 0) : 2 + (c.level || 1));
    const f = Object.keys(t.fieldWorks || {}).filter(k => t.fieldWorks[k]).length; if (f) put(t.id, aim === 'works' ? 30 + 10 * f : f);
    if (ahead.has(t.id)) put(t.id, aim === 'ahead' ? 100 : 8);
  }
  return at;
}
const goalsOf = (s, pid, pending) => new Set([...Object.values(s.armies).filter(a => a.owner === pid).map(a => a.order), ...pending.filter(o => o.type === 'army_move')].filter(o => o && ['attack', 'raid'].includes(o.stance)).map(o => o.targetId));
/** Which source would fire at what. { shots: [{ src, tid }], ready, sources, cost, reason } */
export function firePlan(s, pid, kind, { foe, aim = 'armies', weapon, limit = Infinity } = {}, pending = []) {
  const sources = fireSources(s, pid, kind, weapon), empty = reason => ({ shots: [], sources: sources.length, cost: 0, reason });
  if (!sources.length) return empty({ guns: 'No army has guns.', ships: 'No warship has guns.', drones: 'Drones are sent by armies and fleets.', missiles: 'Build a missile site first.', air: 'No bombers or attack aircraft.', dronewings: 'No drone group.' }[kind]);
  if (!foe || !atWar(s, pid, foe)) return empty('You are at peace with them.');
  const worth = targetWorth(s, pid, foe, aim, goalsOf(s, pid, pending)), left = new Map(), shots = [], shells = kind === 'guns' || kind === 'ships'; let why = '', spent = 0;
  for (const src of sources) {
    if (shots.length >= limit) break;
    const q = strikeReach(s, pid, src); if (!q.ok) { why ||= q.reason; continue; }
    const best = q.tids.filter(t => s.territories[t]?.owner === foe && (left.get(t) ?? barrageRoom(s, t)) > 0.02).map(t => [t, worth.get(t) || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6);
    for (const [tid] of best) { const e = strikeEstimate(s, pid, src, tid); if (e.share < 0.01 && e.structure < 2 || shells && e.share < 0.02) continue; if (shells && spent + e.price > (s.resources[pid]?.gold || 0)) { why ||= `Need ${e.price} Gold for munitions.`; continue; } spent += e.price || 0; left.set(tid, (left.get(tid) ?? barrageRoom(s, tid)) - e.share); shots.push({ src, tid }); break; }
  }
  const cost = kind === 'drones' ? (DRONE_BY_ID[weapon]?.cost.gold || 0) * shots.length : kind === 'missiles' && MISSILE_BY_ID[weapon] ? launchesCost(s, pid, MISSILE_BY_ID[weapon], shots.length) : spent;
  return { shots, sources: sources.length, cost, reason: shots.length ? '' : why || 'Nothing of theirs in range.' };
}
/** Fire them all, choosing again before each shot because the last one changed the target. */
export function fireAll(s, pid, kind, opts, news, pending = []) {
  const done = new Set(), hits = new Map(); let fired = 0, last = '', from, to; const limit = opts.limit ?? Infinity;
  while (fired < limit) {
    const p = firePlan(s, pid, kind, { ...opts, limit: Infinity }, pending), shot = p.shots.find(x => !done.has(x.src.id)); if (!shot) { last ||= p.reason; break; }
    done.add(shot.src.id); const r = strikeTarget(s, pid, shot.src, shot.tid, news); if (!r.ok) { last = r.reason; continue; }
    fired++; hits.set(shot.tid, (hits.get(shot.tid) || 0) + 1); from ??= r.fromTid; to ??= r.toTid;
  }
  if (!fired) return { ok: false, reason: last || 'Nothing to fire at.' };
  const names = [...hits.keys()].map(t => s.cities[t]?.name || terr(t).name);
  return { ok: true, fired, fromTid: from, toTid: to, summary: `${fired} ${fired === 1 ? 'strike' : 'strikes'} on ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.` };
}

/* ---------- orbit ---------- */
export function orbitalTarget(s, pid, opId, { foe, aim = 'armies' }, pending = []) {
  if (!foe || !atWar(s, pid, foe)) return { reason: 'You are at peace with them.' };
  const list = [...targetWorth(s, pid, foe, aim, goalsOf(s, pid, pending))].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); let why = 'Nothing of theirs in view.';
  for (const [tid] of list.slice(0, 12)) { const v = galacticOpEligibility(s, pid, tid, opId); if (v === true) return { tid, reason: '' }; if (typeof v === 'string') why = v; }
  return { reason: why };
}
export const orbitalOps = () => GALACTIC_OPS;
export { sharedBorder };

/* ---------- who fights ---------- */
const WAR_OFFICES = ['war', 'navy', 'air', 'strategic', 'orbital'];
/** The seats that carry war duties now, without repeats. */
export const warSeats = (s, pid) => [...new Set(DUTIES.filter(d => WAR_OFFICES.includes(d.office) && dutyOpen(s, pid, d.id)).map(d => dutyHolder(s, pid, d.id)?.seatId).filter(Boolean))];
export function warMode(s, pid) { const m = new Set(warSeats(s, pid).map(x => modeOf(s, pid, x))); return !m.size ? null : m.size === 1 ? [...m][0] : 'mixed'; }
export function setWarMode(s, pid, mode) { const seats = warSeats(s, pid); if (!seats.length) return { ok: false, reason: 'Appoint an official for war in the Council first.' }; for (const x of seats) { const r = setMode(s, pid, x, mode); if (!r.ok) return r; } return { ok: true }; }
export const warBoldness = (s, pid) => { const x = warSeats(s, pid)[0]; return x ? APPROACH.indexOf(approachOf(s, pid, x)) : 2; };
export function setWarBoldness(s, pid, n) { for (const x of warSeats(s, pid)) { const r = setApproach(s, pid, x, n); if (!r.ok) return r; } return { ok: true }; }
