/**
 * Military Progression, Equipment Upgrades, Veterancy & Soldier-Health Engine (Build 1.1).
 * Modeled after Rome: Total War's iconic unit card system:
 *  - Equipment Tiers 0–3: Standard, Bronze (Tier 1), Silver (Tier 2), Gold (Tier 3) Weapons & Armor.
 *  - Experience Ranks 0–9: 1–3 Bronze Chevrons, 4–6 Silver Chevrons, 7–9 Gold Chevrons.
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

export const RANK_BONUS_PCT = 5; // +5% attack & +5% defense per chevron (up to +45% at 3 Gold Chevrons)

/** Return chevron metadata for an experience rank (0–9, Rome: Total War style). */
export function rankInfo(xp = 0) {
  const rank = Math.max(0, Math.min(9, Math.floor(xp || 0)));
  if (rank === 0) return { rank: 0, metal: null, count: 0, label: 'Recruits', glyph: '' };
  if (rank <= 3) return { rank, metal: 'bronze', count: rank, label: `Bronze Veterans (${rank})`, glyph: '›'.repeat(rank) };
  if (rank <= 6) return { rank, metal: 'silver', count: rank - 3, label: `Silver Veterans (${rank})`, glyph: '»'.repeat(rank - 3) };
  return { rank, metal: 'gold', count: rank - 6, label: `Gold Veterans (${rank})`, glyph: '★'.repeat(rank - 6) };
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

  // Industrial Trench Warfare (entrenched defense countered by Tanks or Heavy Artillery)
  if (!attacking && (known.includes('rifling') || known.includes('artillery'))) {
    const enemyTanks = vsHas(d => ['armored_division', 'main_battle_tank', 'hover_tank', 'assault_walker'].includes(d.id));
    const enemyHeavyArt = vsHas(d => (d.siege || 0) >= 14);
    if (!enemyTanks && !enemyHeavyArt) return { pct: 28, label: 'Trench Warfare Entrenchment (+28% def)' };
    if (!enemyTanks && enemyHeavyArt) return { pct: 12, label: 'Trench Line under Barrage (+12% def)' };
    return { pct: 0, label: 'Trenches Breached by Armor' };
  }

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
export function reinforceArmiesFromManpower(state, menPerUnitFn, bonusRate = () => 0) {
  const holders=Object.values(state.armies||{}).map(army=>({army,owner:army.owner,satellite:false}));
  for(const [owner,space] of Object.entries(state.space||{})){
    if(!state.civilizations?.[owner]?.alive||!state.research?.[owner]?.known?.includes('orbital_mechanics'))continue;
    for(const col of space.colonies||[])if(col.arriveTurn<=state.turn&&col.level>=2)holders.push({army:col,owner,satellite:true});
  }
  for (const {army,owner,satellite} of holders) {
    if (!army?.hp || !army.units) continue;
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
      const wantFrac = Math.min(missingFrac, healRate);
      const maxMen = n * menPerUnit;
      const wantMen = maxMen * wantFrac;
      const wantManpower = wantMen / 1000; // 1 manpower = 1,000 soldiers
      const avail = Math.max(0, res.manpower || 0);
      if (avail <= 0.001) break;

      const actualManpower = Math.min(avail, wantManpower);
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
