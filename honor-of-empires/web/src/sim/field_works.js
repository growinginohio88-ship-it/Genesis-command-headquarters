/**
 * Honor of Empires — Build 2.2 Era-Evolving Field Fortifications,
 * Fortified River/Bridge Bottlenecks, and 1-Tile Long-Range Artillery Barrage.
 */
import { UNIT_BY_ID, ERA_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { BREACH_FIELD } from '../data/siege_works.js';

const knows = (state, civId, techId) => !!state.research?.[civId]?.known?.includes(techId);
import { applyArmyCasualties } from './military_xp.js';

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
    text: 'Heavy anti-aircraft guns: shoot down enemy aircraft that raid or fight here, and at half strength next door. Never fire at your own or allied aircraft.',
    // The same site is re-armed as its owner learns: guns, then missiles, then lasers.
    tiers: [
      { power: 60, airDefPct: 60 },
      { requires: 'guided_missiles', power: 95, airDefPct: 80, name: 'Surface-to-Air Missile Site', text: 'Guided missiles: shoot down enemy aircraft here and over every neighbouring territory. Never fire at your own or allied aircraft.' },
      { requires: 'laser_weapons', power: 140, airDefPct: 100, name: 'Laser Point-Defence Site', text: 'Laser batteries: burn enemy aircraft and drones out of the sky here and over every neighbouring territory. Never fire at your own or allied aircraft.' },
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
    text: 'Reinforced defence grid (+40% ground defence, +80% air defence).',
  },
  {
    id: 'orbital_gun',
    name: 'Orbital Defence Cannon',
    icon: '⇑',
    minEra: 'future',
    requires: 'railguns',
    cost: { gold: 320, stone: 140 },
    defPct: 5,
    text: 'A giant railgun aimed at the sky: hits enemy craft in orbit every turn, and halves an Orbital Plasma Barrage on this or a neighbouring territory. An Ion Cannon silences it for 3 turns.',
    tiers: [
      { power: 220 },
      { requires: 'laser_weapons', power: 320, name: 'Orbital Defence Lance', text: 'A beam weapon aimed at the sky: hits enemy craft in orbit every turn, and halves an Orbital Plasma Barrage on this or a neighbouring territory. An Ion Cannon silences it for 3 turns.' },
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
  pct+=Math.max((fw.watchtower?FIELD_WORK_BY_ID.watchtower.defPct:0)*open,(fw.star_redoubt?FIELD_WORK_BY_ID.star_redoubt.defPct:0)*open,trench,(fw.earthworks?FIELD_WORK_BY_ID.earthworks.defPct:0)*open,(fw.laser_bunker?FIELD_WORK_BY_ID.laser_bunker.defPct:0)*open);
  if (fw.aa_nest) pct += FIELD_WORK_BY_ID.aa_nest.defPct*open;
  if (fw.orbital_gun) pct += FIELD_WORK_BY_ID.orbital_gun.defPct*open;
  if (fw.bridge_fort) {
    pct += FIELD_WORK_BY_ID.bridge_fort.defPct;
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

/** Guns that can reach the next territory: cannon and everything after them. Catapults and trebuchets
 *  fight at the walls; bombardment from the map begins with Gunpowder. */
export const BOMBARD_TECH = 'gunpowder';
export function isGun(unitId) {
  const d = UNIT_BY_ID[unitId];
  return !!d && (d.role === 'art' || d.role === 'siege') && (ERA_BY_ID[d.era || TECH_BY_ID[d.requires]?.era]?.index ?? 0) >= ERA_BY_ID.renaissance.index;
}
/** Hostile territories this army could shell now, or the reason it cannot. */
export function barrageTargets(state, army, adjacent) {
  if (!knows(state, army.owner, BOMBARD_TECH)) return { ok: false, reason: `Bombardment requires ${TECH_BY_ID[BOMBARD_TECH].name}.` };
  if (armyArtilleryPower(army) <= 0) return { ok: false, reason: 'This army has no guns. Train cannon or artillery first.' };
  if ((army.lastBarrageTurn ?? -1) >= state.turn) return { ok: false, reason: 'This army has already bombarded this turn.' };
  const tids = (adjacent || []).filter(id => { const o = state.territories?.[id]?.owner; return o && o !== army.owner && state.diplomacy?.[[army.owner, o].sort().join('|')]?.status === 'war'; });
  return tids.length ? { ok: true, tids } : { ok: false, reason: 'No enemy land next to this army.' };
}

/** Bombardment strength of an army: the guns that can reach the next territory. */
export function armyArtilleryPower(army) {
  if (!army?.units) return 0;
  let p = 0;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    const d = UNIT_BY_ID[u];
    if (d && isGun(u)) p += (d.attack + (d.siege || 0)) * n * Math.max(0, Math.min(1, army.hp?.[u] ?? 1));
  }
  return Math.round(p);
}

/**
 * Artillery bombardment from the map (Gunpowder): `armyId` shells the adjacent hostile territory `targetTid`.
 * Inflicts casualties, damages walls & trenches, without entering melee!
 */
export function fireArtilleryBarrage(state, civId, armyId, targetTid, terrFn, newsFn) {
  const a = state.armies?.[armyId];
  if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!knows(state, civId, BOMBARD_TECH)) return { ok: false, reason: `Bombardment requires ${TECH_BY_ID[BOMBARD_TECH].name}.` };
  const artP = armyArtilleryPower(a);
  if (artP <= 0) return { ok: false, reason: 'This army has no guns. Train cannon or artillery first.' };
  const geo = terrFn ? terrFn(a.territoryId) : null;
  if (!geo || !(geo.adj || []).includes(targetTid)) return { ok: false, reason: 'Target must be an adjacent territory (range 1).' };
  const t = state.territories?.[targetTid];
  if (!t || !t.owner || t.owner === civId) return { ok: false, reason: 'Target must be a hostile territory.' };
  const rel = state.diplomacy?.[[civId, t.owner].sort().join('|')];
  if (rel?.status !== 'war') return { ok: false, reason: 'You must be at war with this nation.' };

  if ((a.lastBarrageTurn ?? -1) >= state.turn) return { ok: false, reason: 'This army already fired an artillery barrage this turn.' };
  // B975-05: shared territorial barrage budget, not a fresh allowance per firing army.
  const spent = t.barrageTurn === state.turn ? Math.max(0, Number(t.barrageShare) || 0) : 0;
  const remaining = Math.max(0, 0.26 - spent);
  const ready = Math.max(0, Math.min(1, (a.combatResolve ?? a.morale ?? 70) / 70));
  const fatigue = Math.max(0, Math.min(1, 1 - (a.fatigue ?? 0) / 100));
  const effective = artP * ready * fatigue * (a.lowSupply ? 0.5 : 1);
  const protection = 1 + Math.max(0, fieldWorkDefensePct(state, targetTid, { attackerUnits: a.units })) / 100;
  const counter = Object.values(state.armies || {}).filter(e => e.owner === t.owner && e.territoryId === targetTid)
    .reduce((sum, e) => sum + armyArtilleryPower(e), 0);
  const counterMultiplier = effective / Math.max(1, effective + counter);
  const dmgFrac = Math.min(remaining, 0.26, effective / 450 / protection * counterMultiplier);
  // The casualty helper has a 2% minimum; reject sub-minimum fire rather than exceed the budget.
  if (dmgFrac < 0.02) return { ok: false, reason: remaining < 0.02 ? 'This territory has reached its barrage limit this turn.' : 'Insufficient effective artillery power against this target.' };
  const res = state.resources?.[civId];
  const shellCost = Math.max(15, Math.min(75, Math.round(artP * 0.35)));
  if ((res?.gold || 0) < shellCost) return { ok: false, reason: `Need ${shellCost} Gold for munitions.` };

  res.gold -= shellCost;
  a.lastBarrageTurn = state.turn;

  t.barrageTurn = state.turn;
  t.barrageShare = spent + dmgFrac;
  const damageScale = dmgFrac / 0.26;
  let hitCount = 0;
  for (const ea of Object.values(state.armies || {})) {
    if (ea.territoryId === targetTid && ea.owner === t.owner && Object.entries(ea.units||{}).some(([id,n])=>n>0&&!UNIT_BY_ID[id]?.naval&&!UNIT_BY_ID[id]?.air)) {
      const ground=Object.fromEntries(Object.entries(ea.units||{}).filter(([id])=>!UNIT_BY_ID[id]?.naval&&!UNIT_BY_ID[id]?.air));
      const formation={units:ground,hp:{...ea.hp},xp:{...ea.xp}};
      applyArmyCasualties(formation,dmgFrac);
      ea.hp??={};ea.xp??={};
      for(const id of Object.keys(ea.units)){if(UNIT_BY_ID[id]?.naval||UNIT_BY_ID[id]?.air)continue;if(formation.units[id]){ea.units[id]=formation.units[id];ea.hp[id]=formation.hp[id];}else{delete ea.units[id];delete ea.hp[id];delete ea.xp[id];}}
      hitCount++;
    }
  }
  const city = state.cities?.[targetTid];
  if (city && !city.ruins) {
    if (city.walls) city.wallHp = Math.max(0, (city.wallHp ?? 100) - Math.round(Math.min(35, 18 + effective / 20) * damageScale));
    city.damage = Math.min(85, (city.damage || 0) + Math.round(10 * damageScale));
  }
  if (t.fieldWorks?.trenches && effective >= 40 && dmgFrac >= 0.13) {
    t.fieldWorks.trenches = Math.max(0, t.fieldWorks.trenches - 1);
  } else if (t.fieldWorks?.earthworks && effective >= 40 && dmgFrac >= 0.13) delete t.fieldWorks.earthworks;
  t.devastation = Math.min(80, (t.devastation || 0) + Math.round(12 * damageScale));

  const place = city?.name || targetTid;
  const summary = `${a.name} bombarded ${place}: −${Math.round(dmgFrac * 100)}% to ${hitCount ? `${hitCount} ${hitCount === 1 ? 'army' : 'armies'}` : 'the defences'}, fortifications battered.`;
  if (newsFn) newsFn({ kind: 'battle', text: `💥 ${summary}`, civIds: [civId, t.owner], territoryId: targetTid, importance: 2 });
  return { ok: true, summary, fromTid: a.territoryId, toTid: targetTid };
}
