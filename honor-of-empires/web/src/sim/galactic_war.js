/**
 * Honor of Empires — Future Era Orbital & Planetary Theatre Warfare.
 * Original grand-strategy sci-fi warfare: Orbital Supremacy, Planetary Shield Generators,
 * 3 Galactic Military Doctrines, and 4 Direct Theatre Operations (Orbital Drop,
 * Orbital Plasma Barrage, Ion Cannon Shield-Breaker, and Orbital Sector Blockade).
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { applyArmyCasualties } from './military_xp.js';
import { unitManpower } from './effects.js';
import { domainPhase, engagementPhaseIntensity } from './combat_operations.js';
import { orbitalGuns, orbitalGunOver, flakLossShare, noteAirDefenceFire, ORBITAL_DEFENCE } from './air_defence.js';
import { terr } from './world.js';

export const GALACTIC_DOCTRINES = {
  imperial_armada: {
    id: 'imperial_armada',
    name: 'Hegemony Fleet Doctrine',
    icon: '❖',
    cost: 25,
    effects: { siegePct: 15, navalPct: 15 },
    unitMatch: (u) => /walker|dreadnought|siege_mech|antimatter|battlestation/.test(u.id),
    unitBonusPct: 22,
    text: 'Star Dreadnoughts & Heavy Walkers: +22% Walkers & Void Dreadnoughts, +15% siege & fleet power.',
  },
  rebel_alliance: {
    id: 'rebel_alliance',
    name: 'Coalition Strike Doctrine',
    icon: '✦',
    cost: 25,
    effects: { defensePct: 10, influence: 0.5 },
    unitMatch: (u) => u.air || u.elite || /starfighter|commando|odst|stealth|scout/.test(u.id),
    unitBonusPct: 25,
    text: 'Starfighters & Strike Commandos: +25% Starfighters, Stealth Wings & SpecOps, +10% defense.',
  },
  grand_republic: {
    id: 'grand_republic',
    name: 'Vanguard Exo-Corps',
    icon: '⛨',
    cost: 25,
    effects: { buildSpeed: 20, manpowerPct: 15 },
    unitMatch: (u) => /powered_armour|exo|grav|hover_tank|mech|plasma_infantry/.test(u.id),
    unitBonusPct: 18,
    text: 'Combined-Arms Exo-Corps: +18% Powered Armor & Hover Armor, +20% build speed, −25% Orbital Drop cost.',
  },
};

export const GALACTIC_OPS = [
  {
    id: 'orbital_drop',
    name: 'Orbital Drop Assault',
    icon: '🚀',
    cost: { gold: 180, influence: 12 },
    needsOrbit: false,
    blockedByShield: true,
    text: 'Drop-pod an elite Orbital Trooper & Powered Armor strike force straight behind enemy lines.',
  },
  {
    id: 'turbolaser_barrage',
    name: 'Orbital Plasma Barrage',
    icon: '⚡',
    cost: { gold: 160, influence: 10 },
    needsOrbit: true,
    blockedByShield: true,
    text: 'Requires Orbital Supremacy. Batters fortress walls (−50% HP) and inflicts 25% casualties on defenders.',
  },
  {
    id: 'ion_cannon',
    name: 'Ion Cannon Shield-Breaker',
    icon: '🛰',
    cost: { gold: 150, influence: 12 },
    needsOrbit: false,
    blockedByShield: false,
    text: 'Disables the target city’s Planetary Shield for 3 turns and ion-stuns enemy armor & walkers (−25% combat).',
  },
  {
    id: 'orbital_blockade',
    name: 'Orbital Sector Blockade',
    icon: '🛡',
    cost: { gold: 120, influence: 8 },
    needsOrbit: false,
    blockedByShield: false,
    text: 'Locks down the sector from orbit for 3 turns: cuts supply (Encirclement −25%) and halts enemy reinforcement.',
  },
];

export const GALACTIC_OP_BY_ID = Object.fromEntries(GALACTIC_OPS.map(o => [o.id, o]));

const ORBITAL_IDS = new Set([
  'starfighter_wing', 'stealth_starfighter', 'orbital_battlestation',
  'void_dreadnought', 'carrier_dreadnought', 'aegis_orbital_ship',
  'orbital_bomber', 'orbital_gunship', 'drone_swarm', 'hunter_drone_hives',
]);

const ORBITAL_CACHE = new WeakMap();
const hasTech=(state,civ,id)=>(state.research?.[civ]?.known || []).includes(id);
const orbitalUnitLegal=(state,civ,id)=>(ORBITAL_IDS.has(id)||UNIT_BY_ID[id]?.orbitalCrew) && hasTech(state,civ,'orbital_mechanics') && !!UNIT_BY_ID[id] && (!UNIT_BY_ID[id].requires || hasTech(state,civ,UNIT_BY_ID[id].requires));
/** Compute a nation's total Orbital / Space Fleet Power (cached per state & turn for fast Future turns). */
export function orbitalPower(state, civId) {
  let c = ORBITAL_CACHE.get(state);
  if (!Object.isFrozen(state) || !c || c.turn !== state.turn) {
    const byCiv = {};
    const addUnits = (owner, units, hp={}) => {
      if (!owner || !units) return;
      let sum = 0;
      for (const [u, n] of Object.entries(units)) {
        if (n <= 0 || !orbitalUnitLegal(state,owner,u)) continue;
        const d = UNIT_BY_ID[u];
        if (d) sum += (d.attack + d.defense) * n * Math.max(0,Math.min(1,hp[u]??1));
      }
      if (sum) byCiv[owner] = (byCiv[owner] || 0) + sum;
    };
    for (const a of Object.values(state.armies || {})) addUnits(a.owner, a.units,a.hp);
    for (const city of Object.values(state.cities || {})) {
      const ow = state.territories?.[city.territoryId]?.owner;
      if (ow) addUnits(ow, city.garrison, city.garrisonHp);
    }
    for (const [id, sp] of Object.entries(state.space || {})) {
      if (!hasTech(state,id,'orbital_mechanics')) continue;
      const arrived=(sp?.colonies||[]).filter(col=>col.arriveTurn<=state.turn);
      for(const col of arrived)addUnits(id,col.units,col.hp);
      let b = arrived.length * 40 + (sp?.done?.includes('orbital_ring') ? 180 : 0);
      if (b) byCiv[id] = (byCiv[id] || 0) + b;
    }
    c = { turn: state.turn, byCiv };
    if(Object.isFrozen(state))ORBITAL_CACHE.set(state, c);
  }
  return Math.round(c.byCiv[civId] || 0);
}

/**
 * Military orbital power only: unlike Orbital Supremacy, this excludes colonies and
 * orbital infrastructure so only deployable combat units can inflict fleet casualties.
 */
export function orbitalFleetPower(state, civId) {
  const civ = state.civilizations?.[civId];
  if (!civ?.alive || !hasTech(state,civId,'orbital_mechanics')) return 0;
  const doctrine = GALACTIC_DOCTRINES[civ.galacticDoctrine];
  const unitBonus = doctrine?.unitBonusPct || 0;
  let power = 0;
  const add = (units, hp = {}, xp = {}) => {
    for (const [id, count] of Object.entries(units || {})) {
      if (count <= 0 || !orbitalUnitLegal(state,civId,id)) continue;
      const unit = UNIT_BY_ID[id];
      if (!unit) continue;
      const health = Math.max(0.05, Math.min(1, Number(hp[id] ?? 1) || 1));
      const veterancy = Math.min(9, Math.max(0, Number(xp[id]) || 0));
      let value = (unit.attack + unit.defense) * count * health * (1 + veterancy * 0.03);
      if (doctrine?.unitMatch?.(unit)) value *= 1 + unitBonus / 100;
      power += value;
    }
  };
  for (const army of Object.values(state.armies || {})) if (army.owner === civId) add(army.units, army.hp, army.xp);
  for (const city of Object.values(state.cities || {})) {
    if (state.territories?.[city.territoryId]?.owner === civId) add(city.garrison, city.garrisonHp, city.garrisonXp);
  }
  for(const col of state.space?.[civId]?.colonies||[])if(col.arriveTurn<=state.turn)add(col.units,col.hp,col.xp);
  if (doctrine?.effects?.navalPct) power *= 1 + doctrine.effects.navalPct / 100;
  return Math.round(power);
}

/** Every orbital craft a nation has in service, by unit (recorded with the report for the battle screen). */
function orbitalForce(state, civId) {
  const out={},add=units=>{for(const [id,n] of Object.entries(units||{}))if(n>0&&orbitalUnitLegal(state,civId,id))out[id]=(out[id]||0)+n;};
  for(const army of Object.values(state.armies||{}))if(army.owner===civId)add(army.units);
  for(const city of Object.values(state.cities||{}))if(state.territories?.[city.territoryId]?.owner===civId)add(city.garrison);
  for(const col of state.space?.[civId]?.colonies||[])if(col.arriveTurn<=state.turn)add(col.units);
  return out;
}

function applyOrbitalUnitLoss(state,civId,holder, unitsKey, share) {
  const units = holder?.[unitsKey];
  if (!units) return;
  const orbital = Object.fromEntries(Object.entries(units).filter(([id, count]) => count > 0 && orbitalUnitLegal(state,civId,id)));
  if (!Object.keys(orbital).length) return;
  if(unitsKey==='garrison'){
    holder.orbitalLossCarry??={};
    for(const [id,n] of Object.entries(orbital)){
      const expected=n*Math.min(1,share)+(holder.orbitalLossCarry[id]||0),lost=Math.min(n,Math.floor(expected));
      if(n>lost){units[id]=n-lost;holder.orbitalLossCarry[id]=expected-lost;}else{delete units[id];delete holder.orbitalLossCarry[id];}
    }
    return;
  }
  const temporary = { units: orbital, hp: { ...(holder.hp || {}) }, xp: { ...(holder.xp || {}) } };
  applyArmyCasualties(temporary, share);
  for (const id of Object.keys(orbital)) {
    if (temporary.units[id] == null) delete units[id];
    else units[id] = temporary.units[id];
    if (holder.hp) {
      if (temporary.hp[id] == null) delete holder.hp[id];
      else holder.hp[id] = temporary.hp[id];
    }
    if (holder.xp && temporary.xp[id] == null) delete holder.xp[id];
  }
}

/**
 * Resolve one automatic global orbital-fleet round per campaign turn between future
 * civilizations at war. Casualties affect orbital units only; ground forces remain intact.
 */
export function resolveOrbitalEngagements(state, newsFn = null) {
  const turn = state.turn || 0;
  if (state.lastOrbitalCombatTurn === turn) return 0;
  state.lastOrbitalCombatTurn = turn;
  const powers = Object.values(state.civilizations || {})
    .filter(civ => civ.alive && hasTech(state,civ.id,'orbital_mechanics'))
    .map(civ => ({ id: civ.id, name: civ.displayName || civ.id, power: orbitalFleetPower(state, civ.id) }))
    .filter(civ => civ.power > 0);
  let resolved = 0;
  state.orbitalBattleReports ??= [];
  for (let i = 0; i < powers.length; i++) {
    for (let j = i + 1; j < powers.length; j++) {
      const a = powers[i], b = powers[j];
      const relationKey = [a.id, b.id].sort().join('|');
      if (state.diplomacy?.[relationKey]?.status !== 'war') continue;
      const powerA=orbitalFleetPower(state,a.id), powerB=orbitalFleetPower(state,b.id);
      if (!powerA || !powerB) continue;
      const previous=state.orbitalBattleReports.findLast(r=>[r.attackerId,r.defenderId].sort().join('|')===relationKey && r.turn===turn-1);
      const round=(previous?.round||0)+1;
      const phase=domainPhase('orbital',round), intensity=engagementPhaseIntensity(phase);
      const total=powerA+powerB;
      const seen=state.civilizations[a.id]?.isPlayer||state.civilizations[b.id]?.isPlayer,forceA=seen&&orbitalForce(state,a.id),forceB=seen&&orbitalForce(state,b.id);
      const lossA=(0.025+0.12*(powerB/total))*intensity;
      const lossB=(0.025+0.12*(powerA/total))*intensity;
      for (const army of Object.values(state.armies || {})) {
        if (army.owner === a.id) applyOrbitalUnitLoss(state,a.id,army, 'units', lossA);
        else if (army.owner === b.id) applyOrbitalUnitLoss(state,b.id,army, 'units', lossB);
      }
      for (const city of Object.values(state.cities || {})) {
        const owner = state.territories?.[city.territoryId]?.owner;
        if (owner === a.id) applyOrbitalUnitLoss(state,a.id,city, 'garrison', lossA);
        else if (owner === b.id) applyOrbitalUnitLoss(state,b.id,city, 'garrison', lossB);
      }
      // Satellite shields protect local defenders only; they never generate free attack power.
      for(const [id,loss] of [[a.id,lossA],[b.id,lossB]])for(const col of state.space?.[id]?.colonies||[]){
        if(col.arriveTurn>turn)continue;
        const shield=hasTech(state,id,'planetary_shield')?Math.min(2,col.defenseLevel||0):0;
        col.hp??={};col.xp??={};
        applyOrbitalUnitLoss(state,id,col,'units',loss/(1+0.5*shield));
      }
      const winnerId = powerA > powerB * 1.15 ? a.id : powerB > powerA * 1.15 ? b.id : null;
      const report = {
        turn, attackerId: a.id, defenderId: b.id,
        attackerPower: powerA, defenderPower: powerB, round, phase, nextPhase:domainPhase('orbital',round+1),
        attackerLossShare: Number(lossA.toFixed(3)),
        defenderLossShare: Number(lossB.toFixed(3)),
        winnerId,
        ...(seen?{attackerForce:forceA,defenderForce:forceB,attackerForceAfter:orbitalForce(state,a.id),defenderForceAfter:orbitalForce(state,b.id)}:{}),
      };
      state.orbitalBattleReports.push(report);
      if (state.orbitalBattleReports.length > 50) state.orbitalBattleReports.splice(0, state.orbitalBattleReports.length - 50);
      if (newsFn) {
        const outcome = winnerId ? `${state.civilizations[winnerId]?.displayName || winnerId} holds orbital advantage` : 'the orbital engagement remains contested';
        newsFn({
          kind: 'battle',
          text: `⚔ Orbital engagement: ${a.name} vs ${b.name}; ${outcome}. Fleet losses: ${Math.round(lossA * 100)}% / ${Math.round(lossB * 100)}%.`,
          civIds: [a.id, b.id],
          importance: 2,
        });
      }
      resolved++;
    }
  }
  groundFireOnOrbit(state, newsFn);
  ORBITAL_CACHE.delete(state);
  return resolved;
}

/** Orbital cannon on the ground hit the craft of every nation their owner is at war with. */
function groundFireOnOrbit(state, newsFn) {
  const guns = new Map();
  for (const t of Object.values(state.territories || {})) if (t.owner && t.fieldWorks?.orbital_gun && !guns.has(t.owner)) guns.set(t.owner, orbitalGuns(state, t.owner));
  const total = f => Object.values(f).reduce((a, b) => a + b, 0);
  for (const [owner, g] of [...guns].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (g.power) for (const enemy of Object.keys(state.civilizations).sort()) {
    if (enemy === owner || state.diplomacy?.[[owner, enemy].sort().join('|')]?.status !== 'war') continue;
    const power = orbitalFleetPower(state, enemy); if (!power) continue;
    const share = flakLossShare(g.power, power, ORBITAL_DEFENCE), before = total(orbitalForce(state, enemy));
    for (const army of Object.values(state.armies || {})) if (army.owner === enemy) applyOrbitalUnitLoss(state, enemy, army, 'units', share);
    for (const city of Object.values(state.cities || {})) if (state.territories?.[city.territoryId]?.owner === enemy) applyOrbitalUnitLoss(state, enemy, city, 'garrison', share);
    const lost = Math.max(0, before - total(orbitalForce(state, enemy)));
    for (const site of g.sites.slice(0, 6)) noteAirDefenceFire(state, site, site.tid, enemy, lost, 'orbit');
    const a = state.civilizations[owner], b = state.civilizations[enemy];
    if (newsFn && (a?.isPlayer || b?.isPlayer)) newsFn({ kind: 'battle', text: `${a?.isPlayer ? 'Your' : (a?.displayName || owner) + '’s'} orbital cannon hit ${b?.isPlayer ? 'your' : (b?.displayName || enemy) + '’s'} craft in orbit: ${Math.round(share * 100)}% damage${lost ? `, ${lost} destroyed` : ''}.`, civIds: [owner, enemy], territoryId: g.sites[0].tid, importance: 2 });
  }
}

/** True if `civId` holds Orbital Supremacy over `enemyId` (or globally if enemyId omitted). */
export function hasOrbitalSupremacy(state, civId, enemyId = null) {
  const mine = orbitalPower(state, civId);
  if (mine <= 0) return false;
  if (!enemyId) return mine >= 80;
  const theirs = orbitalPower(state, enemyId);
  return mine > theirs * 1.1;
}

/** True if a territory currently has an active, un-disabled Planetary Shield Generator. */
export function hasActivePlanetaryShield(state, tid) {
  const c = state.cities?.[tid];
  if (!c || c.ruins) return false;
  if (!(c.buildings || []).includes('shield_generator')) return false;
  return (c.shieldDisabledUntil || 0) <= (state.turn || 0);
}

export const GALACTIC_OP_COOLDOWN = 5;
const orbitalDropRoster = civ => civ?.galacticDoctrine === 'rebel_alliance'
  ? { odst_troopers: 2, neural_commandos: 1 }
  : { odst_troopers: 2, powered_armour: 2 };
export function galacticOpCost(state, civId, opId) {
  const op = GALACTIC_OP_BY_ID[opId];
  if (!op) return { gold: 999, influence: 999 };
  const doc = state.civilizations?.[civId]?.galacticDoctrine;
  const mult = (opId === 'orbital_drop' && doc === 'grand_republic') ? 0.75 : 1;
  const cost = {
    gold: Math.round((op.cost.gold || 0) * mult),
    influence: Math.round((op.cost.influence || 0) * mult),
  };
  // The doctrine discount applies to launch overhead, not the troops' replacement cost.
  if (opId === 'orbital_drop') {
    for (const [id,n] of Object.entries(orbitalDropRoster(state.civilizations?.[civId]))) {
      const unit = UNIT_BY_ID[id];
      if (!unit) continue;
      for (const [resource,amount] of Object.entries(unit.cost || {})) {
        if (resource !== 'manpower') cost[resource] = (cost[resource] || 0) + Math.ceil(amount * n);
      }
      cost.manpower = (cost.manpower || 0) + unitManpower(id) * n;
    }
    cost.oil = (cost.oil || 0) + 10;
  }
  return cost;
}

/** Set a Future Era nation's Galactic Military Doctrine. */
export function setGalacticDoctrine(state, civId, doctrineId) {
  const doc = GALACTIC_DOCTRINES[doctrineId];
  if (!doc) return { ok: false, reason: 'Unknown doctrine.' };
  const civ = state.civilizations?.[civId];
  if (!civ?.alive || !hasTech(state,civId,'orbital_mechanics')) return { ok: false, reason: 'Requires an active civilization with Orbital Mechanics.' };
  if (civ.galacticDoctrine === doctrineId) return { ok: false, reason: 'Already adopted.' };
  const res = state.resources?.[civId];
  if ((res?.influence || 0) < doc.cost) return { ok: false, reason: `Need ${doc.cost} Influence.` };
  res.influence -= doc.cost;
  civ.galacticDoctrine = doctrineId;
  return { ok: true, summary: `Adopted ${doc.name}.` };
}

/** Return true or the exact reason a Galactic Operation cannot currently execute. */
export function galacticOpEligibility(state, civId, tid, opId) {
  const op = GALACTIC_OP_BY_ID[opId];
  if (!op) return 'Unknown orbital operation.';
  const civ = state.civilizations?.[civId];
  if (!civ?.alive || !hasTech(state,civId,'orbital_mechanics')) {
    return 'Requires an active civilization with Orbital Mechanics.';
  }
  const target = state.territories?.[tid];
  if (!target || !target.owner || target.owner === civId || !state.civilizations?.[target.owner]?.alive) {
    return 'Target must be territory owned by a living hostile civilization.';
  }
  const relKey = [civId, target.owner].sort().join('|');
  if (state.diplomacy?.[relKey]?.status !== 'war') return 'You must be at war with this nation.';
  const dropUnits = Object.keys(orbitalDropRoster(civ));
  if (opId === 'orbital_drop' && dropUnits.some(id => !UNIT_BY_ID[id])) {
    return 'Orbital drop roster is incomplete; required unit definitions are missing.';
  }
  const requires = opId==='orbital_drop' ? dropUnits.map(id=>UNIT_BY_ID[id]?.requires).filter(Boolean) : opId==='orbital_blockade' ? ['orbital_logistics'] : ['laser_weapons'];
  const missing=requires.find(id=>!hasTech(state,civId,id));
  if(missing) return 'Requires researched technology: '+missing.replaceAll('_',' ');
  const cost = galacticOpCost(state, civId, opId);
  const resources = state.resources?.[civId];
  const missingResource = Object.entries(cost).find(([k,v]) => !Number.isFinite(resources?.[k]) || resources[k] < v);
  if (missingResource) return `Need ${missingResource[1]} ${missingResource[0]}.`;
  const cdKey = `${civId}|${opId}`;
  const last = state.galacticOpCd?.[cdKey];
  if (Number.isFinite(last) && (state.turn || 0) < last + GALACTIC_OP_COOLDOWN) {
    return `${op.name} already executed; available on turn ${last + GALACTIC_OP_COOLDOWN}.`;
  }
  if (op.needsOrbit && !hasOrbitalSupremacy(state, civId, target.owner)) {
    return `Requires Orbital Supremacy over ${state.civilizations[target.owner]?.displayName || 'enemy'} (build Starfighters, Battlestations, or Void Dreadnoughts).`;
  }
  if (op.blockedByShield && hasActivePlanetaryShield(state, tid)) {
    return 'Blocked by an active Planetary Shield Generator! Fire an Ion Cannon Shield-Breaker first, or assault with ground walkers.';
  }
  return true;
}

/** Execute one of the 4 Orbital Theatre Operations on target territory `tid`. */
export function executeGalacticOp(state, civId, tid, opId, newsFn) {
  const eligibility = galacticOpEligibility(state, civId, tid, opId);
  if (eligibility !== true) return { ok: false, reason: eligibility };
  const op = GALACTIC_OP_BY_ID[opId];
  const civ = state.civilizations[civId];
  const t = state.territories[tid];
  const dropUnits = orbitalDropRoster(civ);
  const cost = galacticOpCost(state, civId, opId);
  const res = state.resources[civId];
  state.galacticOpCd ??= {};
  const cdKey = `${civId}|${opId}`;

  for (const [resource,amount] of Object.entries(cost)) res[resource] -= amount;
  state.galacticOpCd[cdKey] = state.turn;

  const city = state.cities?.[tid];
  const place = city?.name || tid;
  const gun = orbitalGunOver(state, tid, terr(tid)?.adj || []), soften = gun ? ORBITAL_DEFENCE.barrageShare : 1;
  let summary = '';

  if (opId === 'orbital_drop') {
    let sequence = Object.keys(state.armies || {}).length + 1;
    while (state.armies?.[`drop_${state.turn}_${sequence}`]) sequence++;
    const id = `drop_${state.turn}_${sequence}`;
    const units = dropUnits;
    state.armies ??= {};
    state.armies[id] = {
      id,
      owner: civId,
      name: `${civ.displayName} Orbital Strike Corps`,
      territoryId: tid,
      units,
      hp: Object.fromEntries(Object.keys(units).map(u => [u, gun ? ORBITAL_DEFENCE.dropShare : 1])),
      xp: Object.fromEntries(Object.keys(units).map(u => [u, 0])),
      equip: { w: 0, a: 0 },
      order: { stance: 'attack', targetId: tid, fate: 'occupy' },
    };
    summary = `Orbital Drop Assault landed in ${place}! Elite drop-troopers deployed behind enemy lines${gun ? ', a quarter of them lost to the orbital cannon on the way down' : ''}.`;
  } else if (opId === 'turbolaser_barrage') {
    if (city) {
      city.wallHp = Math.max(0, (city.wallHp ?? 100) - Math.round(50 * soften));
      city.damage = Math.min(90, (city.damage || 0) + Math.round(22 * soften));
    }
    t.devastation = Math.min(85, (t.devastation || 0) + Math.round(20 * soften));
    let hitArmies = 0;
    for (const a of Object.values(state.armies || {})) {
      if (a.territoryId === tid && a.owner === t.owner) {
        applyArmyCasualties(a, 0.25 * soften);
        hitArmies++;
      }
    }
    summary = `Orbital Plasma Barrage struck ${place}: walls −${Math.round(50 * soften)}%, ${hitArmies ? `${hitArmies} enemy corps hammered (−${Math.round(25 * soften)}%)` : 'garrison & infrastructure scorched'}${gun ? '. An orbital cannon broke up half the salvo' : ''}.`;
  } else if (opId === 'ion_cannon') {
    if (city) city.shieldDisabledUntil = (state.turn || 0) + 3;
    const silenced = !!t.fieldWorks?.orbital_gun; if (silenced) t.gunsSilencedUntil = (state.turn || 0) + 3;
    let stunned = 0;
    for (const a of Object.values(state.armies || {})) {
      if (a.territoryId === tid && a.owner === t.owner) {
        a.ionStunnedUntil = (state.turn || 0) + 2;
        stunned++;
      }
    }
    summary = `Ion Cannon hit ${place}: Planetary Shield disabled for 3 turns${silenced ? ', its orbital cannon silenced' : ''}${stunned ? ` and ${stunned} enemy force(s) ion-stunned (−25% combat)` : ''}!`;
  } else if (opId === 'orbital_blockade') {
    t.orbitalBlockadeUntil = (state.turn || 0) + 3;
    // Apply the supply penalty immediately; the normal turn supply pass keeps it active.
    for (const a of Object.values(state.armies || {})) {
      if (a.territoryId === tid && a.owner === t.owner) a.lowSupply = true;
    }
    summary = `Orbital Sector Blockade established over ${place} for 3 turns (defenders encircled & cut off from supply).`;
  }

  if (newsFn) {
    newsFn({
      kind: 'battle',
      text: `${op.icon} ${summary}`,
      civIds: [civId, t.owner],
      territoryId: tid,
      importance: 3,
    });
  }

  return { ok: true, summary };
}
