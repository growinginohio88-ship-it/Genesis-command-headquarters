/**
 * Honor of Empires: dropships (CEO, 2 January 2027). In the Future an army can leave the ground.
 * Troops that can jump cross a few territories; an army with enough dropships lands far away; with Global Lift, or
 * from orbit, it lands anywhere on Earth. Planetary Shields close the sky, and guns that point upward make it costly.
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { terr } from './world.js';
import { menPerUnit } from './command_structure.js';
import { airDefenceAt, orbitalGunOver } from './air_defence.js';
import { hasActivePlanetaryShield } from './galactic_war.js';
const wrapDx = (a, b) => { const d = Math.abs(a - b) % 1800; return d > 900 ? 1800 - d : d; }; // the map is 1800 units round

export const DROP = {
  techs: ['drop_doctrine', 'jump_packs', 'orbital_mechanics'],
  radius: 300,          // a regional landing, in map units: a sixth of the way round the world
  hops: 3,              // jump troopers land up to three territories away
  cooldown: 3,          // turns before the same army can drop again (one fewer from a Dropship Yard)
  supplyTurns: 4,       // supplies landed with the troops (three more with an Orbital Tether Port)
  goldPerThousand: 30,  // fuel and launch crews (half from a Dropship Yard); jumping is free
  shockPct: 15,         // attack on the turn of the landing
  flakScale: 0.3, flakMax: 0.3, gun: 0.1, net: 0.15, hardShare: 0.5,
};
const knows = (s, c, t) => !!s.research?.[c]?.known?.includes(t);
const live = a => Object.entries(a?.units || {}).filter(([u, n]) => n > 0 && UNIT_BY_ID[u]);
const has = (s, tid, b) => { const c = s.cities?.[tid]; return !!c && !c.ruins && !c.siege && (c.buildings || []).includes(b); };
const relation = (s, a, b) => s.diplomacy?.[[a, b].sort().join('|')]?.status;
const owns = (s, civ, b) => Object.values(s.cities || {}).some(c => s.territories?.[c.territoryId]?.owner === civ && has(s, c.territoryId, b));
const inOrbit = (s, civ) => (s.space?.[civ]?.colonies || []).some(c => c.body === 'orbit' && c.arriveTurn <= s.turn);

/** Soldiers an army's dropships can lift, and the soldiers who need lifting. */
export function dropLift(a) {
  let lift = 0, need = 0;
  for (const [u, n] of live(a)) { const d = UNIT_BY_ID[u], up = Math.max(0, Math.min(1, a.hp?.[u] ?? 1)); if (d.dropLift) lift += d.dropLift * n * up; else if (!d.air) need += menPerUnit(u) * n * up; }
  return { lift: Math.round(lift), need: Math.round(need) };
}
/** How this army can leave the ground: { mode, global, radius, hops }, or the reason it cannot. */
export function dropMeans(s, a) {
  const units = live(a), civ = a?.owner; if (!units.length || units.some(([u]) => UNIT_BY_ID[u].naval)) return 'Only armies can drop';
  const ships = units.some(([u]) => UNIT_BY_ID[u].dropLift), all = k => units.every(([u]) => UNIT_BY_ID[u][k] || UNIT_BY_ID[u].dropLift);
  if (ships && knows(s, civ, 'drop_doctrine')) { const { lift, need } = dropLift(a); if (lift >= need) return { mode: 'ship', global: knows(s, civ, 'global_lift') }; if (!all('dropPods') && !all('jumps')) return `Dropships have room for ${lift.toLocaleString()} of ${need.toLocaleString()} soldiers`; }
  if (all('dropPods') && inOrbit(s, civ)) return { mode: 'pods', global: true };
  if (all('jumps')) return { mode: 'jump', global: false };
  return all('dropPods') ? 'Drop pods need a Low Orbit Station' : 'This army has no dropships';
}
/** May this army drop at all this turn? true or the reason. */
export function dropReady(s, a) {
  if (!DROP.techs.some(t => knows(s, a?.owner, t))) return 'Needs Drop Doctrine';
  const m = dropMeans(s, a); if (typeof m === 'string') return m;
  if ((a.dropReadyTurn || 0) > s.turn) return `Dropships are being refitted until turn ${a.dropReadyTurn}`;
  if (a.lowSupply) return 'Out of supply: no fuel for a landing';
  const gold = dropCost(s, a, m); return (s.resources?.[a.owner]?.gold || 0) < gold ? `Needs ${gold.toLocaleString()} gold for fuel` : true;
}
export function dropCost(s, a, m = dropMeans(s, a)) { if (typeof m === 'string' || m.mode === 'jump') return 0; return Math.round(dropLift(a).need / 1000 * DROP.goldPerThousand * (has(s, a.territoryId, 'dropship_yard') ? 0.5 : 1)); }
function hopsWithin(from, hops) { const seen = new Set([from]); let edge = [from]; for (let i = 0; i < hops; i++) { const next = []; for (const x of edge) for (const n of terr(x)?.adj || []) if (!seen.has(n)) { seen.add(n); next.push(n); } edge = next; } return seen; }
/** Does the sky over this land let strangers through? */
export const skyClosed = (s, a, tid) => relation(s, a.owner, s.territories[tid]?.owner) === 'war' && hasActivePlanetaryShield(s, tid) && !live(a).some(([u]) => UNIT_BY_ID[u].opensShields);
/** Every land this army can reach from the air. */
export function dropTargets(s, a) {
  const m = dropMeans(s, a), from = terr(a?.territoryId); if (typeof m === 'string' || !from) return [];
  const near = m.mode === 'jump' ? hopsWithin(a.territoryId, DROP.hops) : null, out = [];
  for (const t of Object.values(s.territories)) {
    if (t.id === a.territoryId || (near ? !near.has(t.id) : !m.global && Math.hypot(wrapDx(from.lx, terr(t.id).lx), terr(t.id).ly - from.ly) > DROP.radius)) continue;
    const r = t.owner && t.owner !== a.owner ? relation(s, a.owner, t.owner) : 'own';
    if (['own', 'alliance', 'war'].includes(r) && !skyClosed(s, a, t.id)) out.push(t.id);
  }
  return out;
}
export function validateDrop(s, a, tid) {
  const ready = dropReady(s, a); if (ready !== true) return ready;
  if (!s.territories?.[tid]) return 'Unknown destination';
  if (skyClosed(s, a, tid)) return 'A Planetary Shield closes the sky there';
  return dropTargets(s, a).includes(tid) ? true : 'Out of range for a landing';
}
/** Share of the army lost on the way down. */
export function dropLoss(s, a, tid) {
  const foe = s.territories?.[tid]?.owner; if (!foe || relation(s, a.owner, foe) !== 'war') return 0;
  const adj = terr(tid)?.adj || [], guns = airDefenceAt(s, foe, a.owner, tid, adj).power, men = Math.max(1, dropLift(a).need / 1000 + 20);
  let loss = Math.min(DROP.flakMax, DROP.flakScale * guns / (guns + men * 10));
  if (orbitalGunOver(s, tid, adj)) loss += DROP.gun;
  if ([tid, ...adj].some(x => s.territories?.[x]?.owner === foe && has(s, x, 'planetary_defense_net'))) loss += DROP.net;
  const units = live(a); if (units.every(([u]) => UNIT_BY_ID[u].hardLanding || UNIT_BY_ID[u].dropLift)) loss *= DROP.hardShare;
  return Math.min(0.45, loss);
}
/** The landing itself. The caller moves the army; this pays for it and remembers it. */
export function payForDrop(s, a) {
  const m = dropMeans(s, a), yard = has(s, a.territoryId, 'dropship_yard'); s.resources[a.owner].gold -= dropCost(s, a, m);
  a.dropReadyTurn = s.turn + DROP.cooldown - (yard ? 1 : 0); a.lastDropTurn = s.turn;
  a.dropSupplyUntil = s.turn + DROP.supplyTurns + (owns(s, a.owner, 'orbital_tether_port') ? 3 : 0);
}
