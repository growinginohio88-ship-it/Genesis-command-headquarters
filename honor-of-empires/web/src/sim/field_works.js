/**
 * Honor of Empires — Build 2.2 Era-Evolving Field Fortifications,
 * Fortified River/Bridge Bottlenecks, and 1-Tile Long-Range Artillery Barrage.
 */
import { UNIT_BY_ID, ERA_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { BREACH_FIELD } from '../data/siege_works.js';
import { fortHold } from './effects.js';

const knows = (state, civId, techId) => !!state.research?.[civId]?.known?.includes(techId);
import { applyArmyCasualties, EQUIP_TIERS, RANK_BONUS_PCT } from './military_xp.js';
import { modernizationEffects as modernizationEffectsOf } from './modernization.js';
import { unitsStrength } from './effects.js';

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
    text: '+12% territory defence and extends border sight +1 ring.',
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
    text: 'Funnels attackers into a brutal bridge fight (−25% attacker strength without Engineers; +20% defence).',
  },
  {
    id: 'earthworks',
    name: 'Ditch and Bank',
    icon: '⛰',
    minEra: 'iron',
    requires: 'engineering',
    cost: { gold: 35, wood: 20 },
    defPct: 15,
    text: 'A dug ditch, an earth bank and stakes (+15% territory defence). Siege engines and engineers reduce it.',
  },
  {
    id: 'star_redoubt',
    name: 'Bastion Redoubt',
    icon: '⛫',
    minEra: 'renaissance',
    requires: 'bastion_forts',
    cost: { gold: 70, stone: 50 },
    defPct: 25,
    text: 'Earthen-and-stone field bastion (+25% territory defence).',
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
    text: 'Digs visible zigzag trenches & pillboxes on the map (+15% defence per level, up to +45% at Lv.3).',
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
    text: 'Heavy anti-aircraft emplacements (+60% local air defence, +8% ground defence).',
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
    text: 'Reinforced sci-fi defense grid (+40% ground defence, +80% air/orbital defence).',
  },
];

export const FIELD_WORK_BY_ID = Object.fromEntries(FIELD_WORKS.map(w => [w.id, w]));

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
  return {ok:true,summary:`${w.name}${q.maxLevel>1?' Lv.'+(q.level+1):''} constructed in ${place}!`};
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
  return { ok: n > 0, built: n, summary: `${w.name}${q.maxLevel > 1 ? ' Lv.' + (q.level + 1) : ''} built on ${n} of ${q.count} border territories.` };
}

/** Guns that can reach the next territory: cannon and everything after them. Catapults and trebuchets
 *  fight at the walls; bombardment from the map begins with Gunpowder. */
export const BOMBARD_TECH = 'gunpowder';
export function isGun(unitId) {
  const d = UNIT_BY_ID[unitId];
  return !!d && (d.role === 'art' || d.role === 'siege') && (ERA_BY_ID[d.era || TECH_BY_ID[d.requires]?.era]?.index ?? 0) >= ERA_BY_ID.renaissance.index;
}
/**
 * Four generations of guns, one for each age from Gunpowder on. What changes is how a bombardment works, not only how hard:
 *  range  territories the guns reach;            power   the share of a target one salvo can destroy at best;
 *  shock  morale the target loses at best;       walls   damage to city walls, against the same strength of field guns;
 *  dug    how much of the enemy's trenches and field works still protects the target.
 */
export const GUN_GENERATIONS = [
  { era: 'renaissance', id: 'cannon', name: 'Field Guns', range: 1, power: 0.14, shock: 8, walls: 1.3, dug: 1, text: 'Solid shot: best against walls, weak against men who have dug in.' },
  { era: 'industrial', id: 'heavy', name: 'Heavy Artillery', range: 1, power: 0.2, shock: 20, walls: 1, dug: 0.75, text: 'High explosive: breaks trenches and nerves.' },
  { era: 'modern', id: 'guided', name: 'Guided Artillery', range: 2, power: 0.22, shock: 14, walls: 1.1, dug: 0.4, text: 'Rockets and guided shells: reach two territories and find dug-in troops.' },
  { era: 'future', id: 'kinetic', name: 'Kinetic Batteries', range: 3, power: 0.26, shock: 24, walls: 1.6, dug: 0.15, text: 'Rail and plasma fire: reaches three territories and cuts through any field work.' },
];
const gunAge = (unitId) => { const d = UNIT_BY_ID[unitId]; return ERA_BY_ID[d.era || TECH_BY_ID[d.requires]?.era]?.index ?? 0; };
/** The generation that fires: the newest guns that make up a real part of the battery. */
export function gunGeneration(army) {
  const byAge = new Map(); let all = 0;
  for (const [u, n] of Object.entries(army?.units || {})) if (n > 0 && isGun(u)) { const p = gunPower(army, u, n), g = Math.min(3, gunAge(u) - ERA_BY_ID.renaissance.index); byAge.set(g, (byAge.get(g) || 0) + p); all += p; }
  if (!all) return null;
  let share = 0;
  for (let g = 3; g >= 0; g--) { share += byAge.get(g) || 0; if (share >= all * 0.4) return GUN_GENERATIONS[g]; }
  return GUN_GENERATIONS[0];
}
/** Every territory within the reach of these guns, nearest first. */
export function gunReach(fromTid, range, terrFn) {
  const steps = new Map([[fromTid, 0]]), q = [fromTid];
  for (let i = 0; i < q.length; i++) { const d = steps.get(q[i]); if (d < range) for (const n of terrFn(q[i])?.adj || []) if (!steps.has(n)) { steps.set(n, d + 1); q.push(n); } }
  steps.delete(fromTid); return steps;
}
/** Hostile territories this army could shell now, or the reason it cannot. `terrain` is the map lookup, or the list of
 *  neighbours when only the next territory matters. */
export function barrageTargets(state, army, terrain) {
  if (!knows(state, army.owner, BOMBARD_TECH)) return { ok: false, reason: `Bombardment requires ${TECH_BY_ID[BOMBARD_TECH].name}.` };
  if (armyArtilleryPower(army, state) <= 0) return { ok: false, reason: 'This army has no guns. Train cannon or artillery first.' };
  if ((army.lastBarrageTurn ?? -1) >= state.turn) return { ok: false, reason: 'This army has already bombarded this turn.' };
  const range = gunGeneration(army).range, near = typeof terrain === 'function' ? [...gunReach(army.territoryId, range, terrain).keys()] : terrain || [];
  const tids = near.filter(id => { const o = state.territories?.[id]?.owner; return o && o !== army.owner && state.diplomacy?.[[army.owner, o].sort().join('|')]?.status === 'war'; });
  return tids.length ? { ok: true, tids, range } : { ok: false, reason: range > 1 ? `No enemy land within ${range} territories.` : 'No enemy land next to this army.' };
}

/** One kind of gun in this army: its attack, its siege weight, the state of its crews and the grade of its weapons. */
function gunPower(army, u, n) {
  const d = UNIT_BY_ID[u], rank = Math.min(9, Math.floor(army.xp?.[u] || 0));
  return (d.attack + (d.siege || 0)) * n * Math.max(0, Math.min(1, army.hp?.[u] ?? 1)) * (1 + (EQUIP_TIERS[army.equip?.w || 0]?.atkPct || 0) / 100) * (1 + rank * RANK_BONUS_PCT / 100);
}
/** Bombardment strength of an army: its guns, their weapon grade and crews, and the nation's artillery upgrades. */
export function armyArtilleryPower(army, state = null) {
  if (!army?.units) return 0;
  let p = 0;
  for (const [u, n] of Object.entries(army.units)) if (n > 0 && isGun(u)) p += gunPower(army, u, n);
  if (p && state) { const refit = modernizationEffectsOf(state, army.owner).artillery; p *= 1 + ((refit?.atkPct || 0) + (refit?.phasePct?.opening || 0)) / 100; }
  return Math.round(p);
}

/**
 * What a bombardment would do, before it is ordered. The screen, the computer nations and the guns themselves use this one
 * answer. Damage is the generation's best, scaled by the weight of the salvo against the strength of what it hits, so
 * old cannon hardly mark a modern army and one battery cannot flatten a garrisoned capital.
 */
export function barrageForecast(state, army, targetTid) {
  const gun = gunGeneration(army), t = state.territories?.[targetTid]; if (!gun || !t) return null;
  const power = armyArtilleryPower(army, state);
  const ready = Math.max(0, Math.min(1, (army.combatResolve ?? army.morale ?? 70) / 70)), rested = Math.max(0, Math.min(1, 1 - (army.fatigue ?? 0) / 100));
  const effective = power * ready * rested * (army.lowSupply ? 0.5 : 1);
  const defenders = Object.values(state.armies || {}).filter(e => e.owner === t.owner && e.territoryId === targetTid), city = state.cities?.[targetTid];
  const answer = defenders.reduce((sum, e) => sum + armyArtilleryPower(e, state), 0) / (1 + (modernizationEffectsOf(state, army.owner).artillery?.vsPct?.art || 0) / 100);
  // men and machines under fire; a garrison is sheltered by its city and is hit through the walls instead
  const mass = 25 + defenders.reduce((n, e) => n + unitsStrength(state, e.owner, e.units, { attacking: false, terrainId: targetTid }), 0) * 0.2;
  const works = 1 + Math.max(0, fieldWorkDefensePct(state, targetTid, { attackerUnits: army.units })) * gun.dug / 100;
  const weight = effective / (effective + mass + answer);
  const spent = t.barrageTurn === state.turn ? Math.max(0, Number(t.barrageShare) || 0) : 0, remaining = Math.max(0, 0.26 - spent);
  const damage = Math.min(remaining, gun.power * weight / works), scale = damage / 0.26;
  return { gun, power, effective, answer, spent, remaining, damage, weight,
    shock: Math.round(gun.shock * weight / works * Math.min(1, remaining / gun.power)),
    wall: city && !city.ruins && city.walls ? Math.round(Math.min(35, (18 + effective / 20) * gun.walls) * scale * Math.min(1, 6 / (3 + city.walls))) : 0,
    cityDamage: Math.round(10 * scale), devastation: Math.round(12 * scale),
    breaksWorks: weight >= 0.5 && damage >= 0.07, cost: shellPrice(army, gun) };
}
/** Shells cost more with every generation: a guided salvo is not the price of round shot. */
const SHELL_PRICE = [1, 1.6, 3.2, 6];
function shellPrice(army, gun) { const guns = Object.entries(army.units).reduce((n, [u, k]) => n + (isGun(u) ? k : 0), 0); return Math.round(Math.max(15, Math.min(60, 9 + guns * 4)) * SHELL_PRICE[GUN_GENERATIONS.indexOf(gun)]); }

/**
 * Artillery bombardment from the map (Gunpowder): `armyId` shells the hostile territory `targetTid` within its range.
 * Inflicts casualties and fear, damages walls and trenches, without entering melee.
 */
export function fireArtilleryBarrage(state, civId, armyId, targetTid, terrFn, newsFn) {
  const a = state.armies?.[armyId];
  if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!knows(state, civId, BOMBARD_TECH)) return { ok: false, reason: `Bombardment requires ${TECH_BY_ID[BOMBARD_TECH].name}.` };
  if (armyArtilleryPower(a, state) <= 0) return { ok: false, reason: 'This army has no guns. Train cannon or artillery first.' };
  const gun = gunGeneration(a), distance = terrFn ? gunReach(a.territoryId, gun.range, terrFn).get(targetTid) : null;
  if (!distance) return { ok: false, reason: gun.range > 1 ? `The target must be within ${gun.range} territories.` : 'The target must be the next territory.' };
  const t = state.territories?.[targetTid];
  if (!t || !t.owner || t.owner === civId) return { ok: false, reason: 'Target must be a hostile territory.' };
  const rel = state.diplomacy?.[[civId, t.owner].sort().join('|')];
  if (rel?.status !== 'war') return { ok: false, reason: 'You must be at war with this nation.' };

  if ((a.lastBarrageTurn ?? -1) >= state.turn) return { ok: false, reason: 'This army already fired an artillery barrage this turn.' };
  // B975-05: shared territorial barrage budget, not a fresh allowance per firing army.
  const f = barrageForecast(state, a, targetTid), dmgFrac = f.damage;
  // The casualty helper has a 2% minimum; reject sub-minimum fire rather than exceed the budget.
  if (dmgFrac < 0.02) return { ok: false, reason: f.remaining < 0.02 ? 'This territory has reached its barrage limit this turn.' : 'These guns are too few or too old to hurt this target.' };
  const res = state.resources?.[civId], shellCost = f.cost;
  if ((res?.gold || 0) < shellCost) return { ok: false, reason: `Need ${shellCost} Gold for munitions.` };

  res.gold -= shellCost;
  a.lastBarrageTurn = state.turn;
  state.barrages = [...(state.barrages || []).filter(x => x.turn === state.turn), { turn: state.turn, by: civId, on: t.owner, from: a.territoryId, to: targetTid, gun: gun.id, men: Math.round(dmgFrac * 100) }].slice(-60); // shown on the map

  t.barrageTurn = state.turn;
  t.barrageShare = f.spent + dmgFrac;
  let hitCount = 0;
  for (const ea of Object.values(state.armies || {})) {
    if (ea.territoryId === targetTid && ea.owner === t.owner && Object.entries(ea.units||{}).some(([id,n])=>n>0&&!UNIT_BY_ID[id]?.naval&&!UNIT_BY_ID[id]?.air)) {
      const ground=Object.fromEntries(Object.entries(ea.units||{}).filter(([id])=>!UNIT_BY_ID[id]?.naval&&!UNIT_BY_ID[id]?.air));
      const formation={units:ground,hp:{...ea.hp},xp:{...ea.xp}};
      applyArmyCasualties(formation,dmgFrac);
      ea.hp??={};ea.xp??={};
      for(const id of Object.keys(ea.units)){if(UNIT_BY_ID[id]?.naval||UNIT_BY_ID[id]?.air)continue;if(formation.units[id]){ea.units[id]=formation.units[id];ea.hp[id]=formation.hp[id];}else{delete ea.units[id];delete ea.hp[id];delete ea.xp[id];}}
      ea.morale = Math.max(5, (ea.morale ?? 70) - f.shock);
      hitCount++;
    }
  }
  const city = state.cities?.[targetTid];
  if (city && !city.ruins) {
    if (city.walls) city.wallHp = Math.max(0, (city.wallHp ?? 100) - f.wall);
    city.damage = Math.min(85, (city.damage || 0) + f.cityDamage);
  }
  if (t.fieldWorks?.trenches && f.breaksWorks) {
    t.fieldWorks.trenches = Math.max(0, t.fieldWorks.trenches - 1);
  } else if (t.fieldWorks?.earthworks && f.breaksWorks) delete t.fieldWorks.earthworks;
  t.devastation = Math.min(80, (t.devastation || 0) + f.devastation);

  const place = city?.name || targetTid;
  const summary = `${a.name}, ${gun.name.toLowerCase()}, bombarded ${place}: ${hitCount ? `−${Math.round(dmgFrac * 100)}% men, −${f.shock} morale` : 'no army there'}${f.wall ? `, walls −${f.wall}%` : ''}${f.breaksWorks && t.fieldWorks ? ', field works broken' : ''}.`;
  if (newsFn) newsFn({ kind: 'battle', text: `💥 ${summary}`, civIds: [civId, t.owner], territoryId: targetTid, importance: 2 });
  return { ok: true, summary, fromTid: a.territoryId, toTid: targetTid, gun: gun.id };
}
