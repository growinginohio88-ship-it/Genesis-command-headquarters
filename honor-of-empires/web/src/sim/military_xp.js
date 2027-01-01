import { shortGrowthMultiplier } from './util.js';
/**
 * Military Progression, Equipment Upgrades, Veterancy & Soldier-Health Engine (Build 1.1).
 * Modeled after Rome: Total War's iconic unit card system:
 *  - Equipment Tiers 0–3: Standard, Bronze (Tier 1), Silver (Tier 2), Gold (Tier 3) Weapons & Armor.
 *  - Experience Ranks 0–9: one to five silver chevrons, then one to five gold.
 *  - Soldier-Health Model: Each unit's living headcount IS its health (e.g., 50% HP = 5,000 / 10,000 men).
 *  - Manpower-Backed Healing: Damaged regiments reinforce in friendly land by drawing directly from manpower.
 *  - Era Warfare Doctrines: Distinct tactical mechanics for Musket Volley, Trench Warfare, and Combined Arms.
 */
import { townEffects } from './towns.js';
import { BUILDING_BY_ID, UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { ensureGoldCommanderSkill, isArmyInSupply } from './war_depth.js';
import { isArmorUnit } from './warfare_24.js';

export const EQUIP_TIERS = [
  { tier: 0, name: 'Standard', metal: null, atkPct: 0, defPct: 0, costGold: 0 },
  { tier: 1, name: 'Bronze', metal: 'bronze', atkPct: 8, defPct: 8, costGold: 25 },
  { tier: 2, name: 'Silver', metal: 'silver', atkPct: 16, defPct: 16, costGold: 55 },
  { tier: 3, name: 'Gold', metal: 'gold', atkPct: 24, defPct: 24, costGold: 95 },
];

export const RANK_BONUS_PCT = 5; // +5% attack & +5% defense per grade above the first (up to +45% at five gold chevrons)

/** Rank of troops from their experience (0-9): one to five silver chevrons, then one to five gold. */
export function rankInfo(xp = 0) {
  const rank = Math.max(0, Math.min(9, Math.floor(xp || 0))), gold = rank >= 5, count = rank % 5 + 1;
  return { rank, metal: gold ? 'gold' : 'silver', count, label: `Rank ${rank + 1} of 10` };
}

/** Max equipment tier (0–3) a city can forge based on its buildings & nation technologies. */
export function cityEquipTier(state, civId, territoryId) {
  const city = state.cities?.[territoryId];
  const known = state.research?.[civId]?.known || [];
  let tier = 0;
  for (const bId of city?.buildings || []) {
    const t = BUILDING_BY_ID[bId]?.effects?.equipTier || 0;
    if (t > tier) tier = t;
  }
  // High-era metallurgical & weapons tech floor if the city has at least a Barracks or Factory
  const hasMil = (city?.buildings || []).some(b => ['barracks', 'factory', 'smithy', 'armory', 'war_foundry'].includes(b));
  if (hasMil) {
    if (known.includes('steel') || known.includes('combined_arms')) tier = Math.max(tier, 2);
    if (known.includes('nanofabrication') || known.includes('powered_armour') || known.includes('fusion_power')) tier = Math.max(tier, 3);
  }
  return Math.min(3, tier);
}

/** Starting experience rank (0–4) for newly raised troops in a city. */
export function cityStartRank(state, territoryId) {
  const city = state.cities?.[territoryId];
  let rank = 0;
  for (const bId of city?.buildings || []) {
    const r = BUILDING_BY_ID[bId]?.effects?.startRank || 0;
    if (r > rank) rank = r;
  }
  for (const t of state.towns?.[territoryId] ?? []) rank = Math.max(rank, townEffects(t).startRank || 0); // a military academy town
  return rank;
}

/** Average health fraction (0..1) of an army across its unit stacks. */
export function armyHealthPct(army) {
  if (!army?.units) return 100;
  let total = 0, weighted = 0;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    const h = army.hp?.[u] ?? 1;
    total += n;
    weighted += n * Math.max(0.05, Math.min(1, h));
  }
  return total ? Math.round((weighted / total) * 100) : 100;
}

/** Average experience rank (0..9) of an army across its unit stacks. */
export function armyAvgRank(army) {
  if (!army?.units) return 0;
  let total = 0, weighted = 0;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    total += n;
    weighted += n * (army.xp?.[u] || 0);
  }
  return total ? Math.floor(weighted / total) : 0;
}

/** Active era warfare doctrine label & combat modifier for a battle. */
export function eraWarfareBonus(state, civId, units, { attacking, vs = null, naval = false, air = false } = {}) {
  if (naval || air) return { pct: 0, label: null };
  const known = state.research?.[civId]?.known || [];
  const has = (pred) => Object.entries(units || {}).some(([u, n]) => n > 0 && pred(UNIT_BY_ID[u] || {}, u));
  const vsHas = (pred) => Object.entries(vs || {}).some(([u, n]) => n > 0 && pred(UNIT_BY_ID[u] || {}));

  // Modern / Future Combined Arms (infantry + armor + artillery/support)
  if (known.includes('combined_arms')) {
    const inf = has(d => d.ranged || d.role === 'inf');
    const arm = has((d, id) => isArmorUnit(d, id));
    const art = has(d => d.siege || d.role === 'support' || d.role === 'art');
    if (inf && arm && art) return { pct: 15, label: 'Combined Arms Doctrine (+15%)' };
  }

  // Entrenchment is a constructed local field work, not a free rifle-era doctrine bonus.

  // Renaissance Musket Volley Fire
  if (attacking && known.includes('gunpowder') && has(d => ['musketeers', 'pike_and_shot'].includes(d.id))) {
    return { pct: 12, label: 'Musket Volley Doctrine (+12% atk)' };
  }

  return { pct: 0, label: null };
}

/**
 * Retrain an army stack without erasing the unit's battle damage or veterancy.
 * Existing target stacks are combined using count-weighted health and XP averages.
 */
export function transferArmyUnitProgression(army, fromId, toId, requestedCount) {
  if (!army?.units || !fromId || !toId || fromId === toId) return 0;
  const available = Math.max(0, Math.floor(Number(army.units[fromId]) || 0));
  const moved = Math.min(available, Math.max(0, Math.floor(Number(requestedCount) || 0)));
  if (!moved) return 0;

  const targetCount = Math.max(0, Math.floor(Number(army.units[toId]) || 0));
  const sourceHp = Math.max(0.05, Math.min(1, Number(army.hp?.[fromId] ?? 1) || 1));
  const targetHp = targetCount > 0 ? Math.max(0.05, Math.min(1, Number(army.hp?.[toId] ?? 1) || 1)) : 1;
  const sourceXp = Math.max(0, Number(army.xp?.[fromId]) || 0);
  const targetXp = targetCount > 0 ? Math.max(0, Number(army.xp?.[toId]) || 0) : 0;
  const combinedCount = targetCount + moved;

  army.hp ??= {};
  army.xp ??= {};
  army.units[toId] = combinedCount;
  army.hp[toId] = Number(((targetCount * targetHp + moved * sourceHp) / combinedCount).toFixed(3));
  army.xp[toId] = Number(((targetCount * targetXp + moved * sourceXp) / combinedCount).toFixed(2));

  const remaining = available - moved;
  if (remaining > 0) {
    army.units[fromId] = remaining;
  } else {
    delete army.units[fromId];
    delete army.hp[fromId];
    delete army.xp[fromId];
  }
  return moved;
}

/**
 * Apply proportional soldier-health casualties to an army.
 * If a 10,000-soldier division drops 50% health, it remains alive with 5,000 soldiers (hp = 0.50)
 * instead of vanishing or rounding awkwardly.
 */
export function applyArmyCasualties(army, share) {
  if (!army?.units || !Number.isFinite(share) || share <= 0) return;
  if (!army.hp) army.hp = {};
  const lossFrac = Math.max(0.02, Math.min(0.95, share));
  for (const u of Object.keys(army.units)) {
    const count = army.units[u];
    if (count <= 0) { delete army.units[u]; delete army.hp[u]; continue; }
    const curHp = army.hp[u] ?? 1;
    const totalStrength = count * curHp;
    const remaining = totalStrength * (1 - lossFrac);
    if (remaining < 0.12) {
      delete army.units[u];
      delete army.hp[u];
      if (army.xp) delete army.xp[u];
    } else {
      const newCount = Math.max(1, Math.ceil(remaining));
      army.units[u] = Math.min(count, newCount);
      army.hp[u] = Math.max(0.12, Math.min(1, Number((remaining / army.units[u]).toFixed(3))));
    }
  }
}

/* ---------- Garrisons keep their health and experience ----------
 * city.garrison counts units. city.garrisonHp and city.garrisonXp hold what is left of them, by unit type;
 * a type that is not listed is at full strength and untried, so saves from before these fields still load. */
/** A garrison in the shape of an army, sharing its records. */
export const garrisonForce = (city) => ({ units: city?.garrison || {}, hp: city?.garrisonHp || {}, xp: city?.garrisonXp || {} });
const blend = (oldN, oldV, n, v) => (oldN * oldV + n * v) / (oldN + n);
function setGarrisonRecord(city, u, hp, xp) {
  const put = (key, v, plain) => { if (Math.abs(v - plain) > 1e-9) (city[key] ??= {})[u] = v; else if (city[key]) { delete city[key][u]; if (!Object.keys(city[key]).length) delete city[key]; } };
  put('garrisonHp', hp, 1); put('garrisonXp', xp, 0);
}
/** Units march into a city. Those already there keep their losses; the average is weighted by numbers. */
export function addToGarrison(city, u, n, hp = 1, xp = 0) {
  if (!(n > 0)) return;
  city.garrison ??= {};
  const old = Math.max(0, city.garrison[u] || 0);
  setGarrisonRecord(city, u, blend(old, city.garrisonHp?.[u] ?? 1, n, hp), blend(old, city.garrisonXp?.[u] ?? 0, n, xp));
  city.garrison[u] = old + n;
}
/** Units leave a city with the health and experience they had there. */
export function takeFromGarrison(city, u, n) {
  const out = { hp: city.garrisonHp?.[u] ?? 1, xp: city.garrisonXp?.[u] ?? 0 };
  city.garrison[u] = (city.garrison[u] || 0) - n;
  if (city.garrison[u] <= 0) { delete city.garrison[u]; setGarrisonRecord(city, u, 1, 0); }
  return out;
}
/** A new garrison, or none at all: nothing of the old one is left. */
export function setGarrison(city, units = {}) { city.garrison = units; delete city.garrisonHp; delete city.garrisonXp; }
/** Losses fall on a garrison as they do on an army: men first, whole units only when nobody is left. */
export function garrisonCasualties(city, share) {
  if (!city?.garrison) return;
  const force = garrisonForce(city);
  applyArmyCasualties(force, share);
  for (const u of new Set([...Object.keys(force.units), ...Object.keys(force.hp), ...Object.keys(force.xp)])) setGarrisonRecord(city, u, force.units[u] ? force.hp[u] ?? 1 : 1, force.units[u] ? force.xp[u] ?? 0 : 0);
}
/** Units join others of their kind in an army. Health and experience are averaged by numbers, so nobody is raised or lost. */
export function addToArmy(army, u, n, hp = 1, xp = 0) {
  if (!(n > 0)) return;
  army.hp ??= {}; army.xp ??= {};
  const old = Math.max(0, army.units[u] || 0);
  army.hp[u] = blend(old, army.hp[u] ?? 1, n, hp);
  army.xp[u] = blend(old, army.xp[u] ?? 0, n, xp);
  army.units[u] = old + n;
}

/** Grant combat experience (Rome: Total War 0–9 chevrons) to surviving regiments in an army. */
export function grantArmyExperience(army, won, intensity = 1, maxGain = Infinity) {
  if (!army?.units) return;
  if (!army.xp) army.xp = {};
  const gain = Math.min(maxGain,(won ? 1.0 : 0.45) * Math.max(0.5, Math.min(1.8, intensity)));
  if (!(gain > 0)) return;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    army.xp[u] = Math.min(9, Number(((army.xp[u] || 0) + gain).toFixed(2)));
  }
}

/**
 * Heal/reinforce damaged armies in friendly territory by pulling living soldiers from national manpower.
 * (1.0 manpower unit = 1,000 recruits). Dilutes veteran XP slightly if massive rookie replacements arrive.
 */
export function reinforceArmiesFromManpower(state, menPerUnitFn, bonusRate = () => 0, repairCost = null) {
  const holders=Object.values(state.armies||{}).map(army=>({army,owner:army.owner,satellite:false}));
  // troops resting in a city are brought back to strength by the same rules
  for(const city of Object.values(state.cities||{}))if(city.garrisonHp&&!city.ruins){
    const owner=state.territories?.[city.territoryId]?.owner;
    if(owner)holders.push({army:{...garrisonForce(city),territoryId:city.territoryId,owner},owner,satellite:false,city});
  }
  for(const [owner,space] of Object.entries(state.space||{})){
    if(!state.civilizations?.[owner]?.alive||!state.research?.[owner]?.known?.includes('orbital_mechanics'))continue;
    for(const col of space.colonies||[])if(col.arriveTurn<=state.turn&&col.level>=2)holders.push({army:col,owner,satellite:true});
  }
  const engaged=new Set(Object.values(state.activeEngagements||{}).flatMap(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].filter(id=>state.armies[id]?.territoryId===e.territoryId)));
  for (const {army,owner,satellite} of holders) {
    if(engaged.has(army.id))continue;
    if (!army?.hp || !army.units) continue;
    if (state.civilizations?.[owner]?.unpaidTurn === state.turn) continue; // nobody enlists with a nation that cannot pay its troops
    const t = state.territories?.[army.territoryId];
    if (!satellite&&(!t || t.owner !== owner || !isArmyInSupply(state,army))) continue;
    const city = state.cities?.[army.territoryId];
    if (city?.siege) continue;
    const res = state.resources?.[owner];
    if (!res || (res.manpower || 0) <= 0.01) continue;

    const hasBarracks = !!city?.buildings?.includes('barracks');
    const bonus = satellite?0:Math.max(0,Math.min(0.12,Number(bonusRate(army))||0));
    const healRate = (satellite ? 0.22 : hasBarracks ? 0.35 : 0.22) + (bonus && isArmyInSupply(state,army) ? bonus : 0);

    for (const [u, n] of Object.entries(army.units)) {
      if (n <= 0) continue;
      const curHp = army.hp[u] ?? 1;
      if (curHp >= 0.999) { army.hp[u] = 1; continue; }
      const d = UNIT_BY_ID[u];
      if (!d) continue; if (d.naval && !satellite && !city?.buildings?.includes('harbor')) continue;
      if(satellite&&d.requires&&!state.research?.[owner]?.known?.includes(d.requires))continue;
      const menPerUnit = Number(typeof menPerUnitFn === 'function' ? menPerUnitFn(u) : 0);
      if (!Number.isFinite(menPerUnit) || menPerUnit <= 0) continue;

      const missingFrac = 1 - curHp;
      const wantFrac = Math.min(missingFrac, healRate * shortGrowthMultiplier(state));
      const maxMen = n * menPerUnit;
      const wantMen = maxMen * wantFrac;
      const wantManpower = wantMen / 1000; // 1 manpower = 1,000 soldiers
      const avail = Math.max(0, res.manpower || 0);
      if (avail <= 0.001) break;

      let actualManpower = Math.min(avail, wantManpower);
      // men come from the villages, but a tank, a ship or an aircraft is mended with gold and material
      const bill = repairCost?.(owner, u); if (bill) {
        const whole = n * actualManpower / (maxMen / 1000), share = Math.min(1, ...Object.entries(bill).filter(([, c]) => c > 0).map(([k, c]) => (res[k] || 0) / (c * whole)));
        if (!(share > 0)) continue; actualManpower *= share;
        for (const [k, c] of Object.entries(bill)) if (c > 0) res[k] = Math.max(0, Math.round((res[k] - c * whole * share) * 100) / 100);
      }
      const actualFrac = actualManpower / (maxMen / 1000);
      res.manpower = Math.max(0, Number((avail - actualManpower).toFixed(4)));
      const nextHp = Math.min(1, Number((curHp + actualFrac).toFixed(3)));

      // RTW-style retraining: incoming green recruits slightly dilute high veterancy
      if (army.xp?.[u] > 0 && actualFrac > 0) {
        const oldWeight = curHp;
        const newWeight = actualFrac * 0.45; // recruits retain partial unit NCO cohesion
        army.xp[u] = Number(((army.xp[u] * oldWeight) / (oldWeight + newWeight)).toFixed(2));
      }
      army.hp[u] = nextHp;
    }
  }
  for (const {army,city} of holders) if (city) for (const u of Object.keys(army.units)) setGarrisonRecord(city, u, army.hp[u] >= 0.999 ? 1 : army.hp[u] ?? 1, army.xp[u] ?? 0);
}

/**
 * Hearts of Iron III-style Encirclement / Out-of-Supply check.
 * A land army cut off under the shared logistics route rules
 * is encircled: -25% combat power and zero manpower reinforcement until relieved.
 */
export function isEncircled(state, army, terrFn) {
  if (!army?.territoryId || !terrFn) return false;
  const activeUnits = Object.entries(army.units || {}).filter(([, n]) => n > 0);
  if (activeUnits.length && activeUnits.every(([u]) => UNIT_BY_ID[u]?.naval)) return false;
  if (!state.territories?.[army.territoryId] || !terrFn(army.territoryId)) return false;
  return !isArmyInSupply(state,army);
}

/** Build 2.9: Advance attached Commander across 10 Ranks (1–5 Silver Stars -> 1–5 Gold Stars). */
export function grantCommanderExperience(state, army, won = true, fraction = 1) {
  if (!army?.generalId) return;
  const gp = state.greatPeople?.[army.generalId];
  if (!gp || !gp.alive) return;
  if (!(fraction > 0)) return;
  gp.xp = (gp.xp || 0) + (won ? 1.5 : 0.5) * Math.min(1,fraction);
  gp.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(gp.xp / 2)));
  ensureGoldCommanderSkill(gp);
}

/** B975-07: one rank budget per side of a continuous field engagement. The key
 * describes the front and opposing nations, so splitting/merging/replacing formations
 * or briefly leaving the battlefield does not reset it. */
export function engagementTrainingAward(state, engagement, civId, won, intensity=1) {
  const now=state.turn||0,key=engagement.key;
  state.engagementXpBudget??={};
  let rec=state.engagementXpBudget[key];
  if(!rec||now-rec.lastTurn>3){
    const prior=Math.min(1,Math.max(0,engagement.rounds||0)*0.35);
    rec=state.engagementXpBudget[key]={lastTurn:now,used:prior?{[engagement.attackerId]:prior,[engagement.defenderId]:prior}:{}};
  }
  rec.lastTurn=now;rec.used??={};
  const proposed=Math.min(0.4,(won?1:0.45)*Math.max(0.5,Math.min(1.8,intensity))*0.4);
  const amount=Math.max(0,Math.min(proposed,1-(rec.used[civId]||0)));
  rec.used[civId]=Math.min(1,(rec.used[civId]||0)+amount);
  return amount;
}
export function pruneEngagementTraining(state){
  for(const [key,rec] of Object.entries(state.engagementXpBudget||{}))if((state.turn||0)-(rec.lastTurn||0)>3&&!state.activeEngagements?.[key])delete state.engagementXpBudget[key];
}
