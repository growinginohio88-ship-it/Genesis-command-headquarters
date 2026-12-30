/**
 * Honor of Empires — Build 2.4 Warfare & Strategic Market Systems
 *  - 1-Tap Air Wing Mission Toggle (Air Superiority / Close Air Support / Strategic Bombing)
 *  - Distinct Drone Warfare Specialty (zero manpower loss on sorties, +1 ring recon)
 *  - Industrial & Modern 3-Choice Military Doctrines (Grand Battleplan / Blitzkrieg / Superior Firepower)
 *  - 1-Tap Strategic Resource Market (buy Iron, Coal, Oil, Uranium, Helium-3, etc. for Gold)
 */
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { terr } from './world.js';
import { UNIT_BY_ID } from '../data/rules.js';

export const AIR_MISSIONS = {
  superiority: {
    id: 'superiority',
    name: 'Air Superiority',
    icon: '✈',
    short: '+25% Sky Control & Interception',
    desc: 'Focus fighter wings on sweeping enemy aircraft and protecting friendly skies (+25% air dominance & interception).',
    airAtMult: 1.25,
    casBonus: 0,
    bombMult: 1.0,
  },
  cas: {
    id: 'cas',
    name: 'Close Air Support',
    icon: '🎯',
    short: '+18% Ground Attack under Air Cover',
    desc: 'Direct strike wings to hammer enemy frontline formations (+18% ground attack under friendly air cover).',
    airAtMult: 1.0,
    casBonus: 0.18,
    bombMult: 1.0,
  },
  bombing: {
    id: 'bombing',
    name: 'Strategic Bombing',
    icon: '💣',
    short: '+40% Enemy City Bomb Damage',
    desc: 'Prioritize enemy factories, rail hubs, and urban centers (+40% strategic bombing damage & devastation).',
    airAtMult: 0.9,
    casBonus: 0,
    bombMult: 1.4,
  },
};

/**
 * Resolve each side's air mission independently; CAS is additive to the sky-control modifier.
 * Missions are technology-gated by the caller before they reach this calculation.
 */
export function airMissionCombatMultipliers(attackerPower, defenderPower, attackerMissionId = 'superiority', defenderMissionId = 'superiority', superiorityMax = 25, options = {}) {
  const a = Math.max(0, Number(attackerPower) || 0);
  const d = Math.max(0, Number(defenderPower) || 0);
  const total = a + d;
  // The side that holds the sky uses its own ceiling (raised by radar interception, AWACS and airfields).
  const { attackerCap = superiorityMax, defenderCap = superiorityMax, attackerCasPct = 0, defenderCasPct = 0 } = options || {};
  const ceiling = Math.max(0, Number(a >= d ? attackerCap : defenderCap) || 0) / 100;
  // The original five-argument API stays compatible. Live combat supplies explicit caps;
  // its leading side gets its own bounded bonus regardless of attacking or defending.
  const explicitCaps=options?.attackerCap!=null||options?.defenderCap!=null;
  const leadSky=total>0?1+Math.min(.40,ceiling)*Math.abs(a-d)/total:1;
  const attackerSky=explicitCaps?(a>=d?leadSky:1/leadSky):(total>0?1+ceiling*(a-d)/total:1);
  const defenderSky=attackerSky>0?1/attackerSky:1;
  const attackerMission = AIR_MISSIONS[attackerMissionId] || AIR_MISSIONS.superiority;
  const defenderMission = AIR_MISSIONS[defenderMissionId] || AIR_MISSIONS.superiority;
  const supportA=options?.attackerStrike!=null?Math.min(1,Math.max(0,options.attackerStrike)/Math.max(1,a*.5)):1;
  const supportD=options?.defenderStrike!=null?Math.min(1,Math.max(0,options.defenderStrike)/Math.max(1,d*.5)):1;
  const attackerCAS = a > 0 ? Math.max(0, Number(attackerMission.casBonus) || 0) * contestedAirSupportMultiplier(a,d)*supportA : 0;
  const defenderCAS = d > 0 ? Math.max(0, Number(defenderMission.casBonus) || 0) * contestedAirSupportMultiplier(d,a)*supportD : 0;
  // Refitted close air support (forward air controllers, carrier wings) adds only while that side holds the sky.
  const lead = (own, enemy) => own > enemy ? Math.min(1, 2 * (own - enemy) / (own + enemy)) : 0;
  const attackerExtra = attackerMission.casBonus ? Math.max(0, Number(attackerCasPct) || 0) / 100 * lead(a, d)*supportA : 0;
  const defenderExtra = defenderMission.casBonus ? Math.max(0, Number(defenderCasPct) || 0) / 100 * lead(d, a)*supportD : 0;
  return { attacker: attackerSky + attackerCAS + attackerExtra, defender: defenderSky + defenderCAS + defenderExtra };
}

/** CAS is constrained by contested skies. Equal air power retains existing baseline. */
export function contestedAirSupportMultiplier(ownPower, enemyPower) {
  const a=Math.max(0,Number(ownPower)||0), b=Math.max(0,Number(enemyPower)||0);
  return a>0 ? Math.min(1,2*a/Math.max(1,a+b)) : 0;
}
// One active national land doctrine, evolved through technology. Keep the legacy field/key for saves.
export const INDUSTRIAL_DOCTRINES = {
  bronze_mass: {id:'bronze_mass', era:1, requires:['bronze_casting','war_bands'], name:'Massed Warriors', icon:'⚔', desc:'Infantry +10% strength; upkeep −5%.', effects:{role_inf:10,upkeepPct:-5}, roleBias:{inf:1.4}},
  bronze_formation: {id:'bronze_formation', era:1, requires:['phalanx','bronze_armour'], name:'Shield Formations', icon:'🛡', desc:'Spear units +12% strength; defense +5%.', effects:{role_spear:12,defensePct:5},roleBias:{spear:1.5}},
  bronze_mobile: {id:'bronze_mobile',era:1,requires:['chariotry'],name:'Mobile Chariots',icon:'⚑',desc:'Mounted forces +12% strength.',effects:{role_cav:12,role_lightcav:12},roleBias:{cav:1.5,lightcav:1.4}},
  iron_professional: {id:'iron_professional',era:2,requires:['legions','professional_soldiers'],name:'Professional Formations',icon:'🛡',desc:'Infantry +12%, spear units +8% strength.',effects:{role_inf:12,role_spear:8},roleBias:{inf:1.4,spear:1.2}},
  iron_mounted: {id:'iron_mounted',era:2,requires:['mounted_shock'],name:'Mounted Maneuver',icon:'⚑',desc:'Mounted forces +15% strength.',effects:{role_cav:15,role_lightcav:15},roleBias:{cav:1.5,lightcav:1.5}},
  iron_siege: {id:'iron_siege',era:2,requires:['siege_towers','military_logistics'],name:'Siege & Logistics',icon:'⛫',desc:'Siege +15%; upkeep −8%.',effects:{siegePct:15,upkeepPct:-8},roleBias:{art:1.3}},
  medieval_levies: {id:'medieval_levies',era:3,requires:['manorialism'],name:'Feudal Host',icon:'⚔',desc:'Infantry and spear units +10% strength.',effects:{role_inf:10,role_spear:10},roleBias:{inf:1.3,spear:1.3}},
  medieval_knights: {id:'medieval_knights',era:3,requires:['chivalry','stirrups'],name:'Knightly Shock',icon:'⚑',desc:'Cavalry +15% strength.',effects:{role_cav:15},roleBias:{cav:1.6}},
  medieval_defense: {id:'medieval_defense',era:3,requires:['plate_armour','pike_drill'],name:'Defensive Formations',icon:'🛡',desc:'Spear units +12%; defense +6%.',effects:{role_spear:12,defensePct:6},roleBias:{spear:1.5}},
  renaissance_line: {id:'renaissance_line',era:4,requires:['military_drill','bayonets'],name:'Line Warfare',icon:'⚔',desc:'Infantry and ranged forces +10% strength.',effects:{role_inf:10,role_ranged:10},roleBias:{inf:1.3,ranged:1.3}},
  renaissance_guns: {id:'renaissance_guns',era:4,requires:['ballistics'],name:'Artillery Warfare',icon:'⛫',desc:'Artillery +12% strength; siege +12%.',effects:{role_art:12,siegePct:12},roleBias:{art:1.6}},
  renaissance_regulars: {id:'renaissance_regulars',era:4,requires:['standing_armies'],name:'Standing Army',icon:'🛡',desc:'Infantry +8% strength; upkeep −10%.',effects:{role_inf:8,upkeepPct:-10},roleBias:{inf:1.4}},
  industrial_mass: {id:'industrial_mass',era:5,requires:['conscription','total_war'],name:'Mass Mobilization',icon:'⚔',desc:'Infantry +12% strength; upkeep −8%.',effects:{role_inf:12,upkeepPct:-8},roleBias:{inf:1.5}},
  modern_joint: {id:'modern_joint',era:6,requires:['combined_arms','modern_logistics'],name:'Joint Operations',icon:'⚑',desc:'Armor and infantry +22% strength; upkeep −8%.',effects:{role_armor:22,role_inf:22,upkeepPct:-8},roleBias:{armor:1.3,inf:1.3}},
  modern_precision: {id:'modern_precision',era:6,requires:['precision_munitions'],name:'Precision Warfare',icon:'⌖',desc:'Artillery +23% strength; air power +22%.',effects:{role_art:23,airPct:22},roleBias:{art:1.5}},
  future_networked: {id:'future_networked',era:7,requires:['neural_command'],name:'Networked Warfare',icon:'⚑',desc:'Infantry and armor +25% strength.',effects:{role_inf:25,role_armor:25},roleBias:{inf:1.3,armor:1.3}},
  future_defense: {id:'future_defense',era:7,requires:['energy_shields'],name:'Shielded Defense',icon:'🛡',desc:'Defense +30%; battle casualties −15%.',effects:{defensePct:30},casualtyMult:0.85,roleBias:{inf:1.2}},

  trench_attrition: {
    id: 'trench_attrition', era:5,
    requires: ['telegraph','trench_warfare'],
    name: 'Grand Battleplan',
    icon: '🪖',
    short: 'Built trenches: +10% Defense · −15% Casualties',
    desc: 'Defenders occupying a constructed friendly trench line gain +10% defense and −15% battle casualties. No trench bonus on open ground.',
    effects: {},
    casualtyMult: 0.85,
  },
  blitzkrieg: {
    id: 'blitzkrieg', era:5,
    requires: ['total_war','mechanized_warfare'],
    name: 'Mobile Warfare (Blitzkrieg)',
    icon: '⚡',
    short: '+20% Armor Atk · +1 Armor Speed',
    desc: 'Concentrated armored spearheads and rapid encirclement (+20% armor/tank attack, +1 speed for armored armies).',
    effects: {},
    armorAttackPct: 20,
    armorSpeedBonus: 1,
  },
  superior_firepower: {
    id: 'superior_firepower', era:5,
    requires: ['telegraph','field_artillery'],
    name: 'Superior Firepower',
    icon: '💥',
    short: '+22% Artillery/Air · +20% Siege',
    desc: 'Overwhelming artillery barrages and integrated air-land firepower (+22% artillery & air attack, +20% siege).',
    effects: { siegePct: 20, airPct: 22 },
    artAirAttackPct: 22,
  },
};

export const DRONE_UNIT_IDS = new Set([
  'loitering_drones',
  'combat_ucav',
  'drone_swarm',
  'hunter_drone_hives',
]);

export function isDroneUnit(unitId) {
  if (!unitId) return false;
  if (DRONE_UNIT_IDS.has(unitId)) return true;
  const s = String(unitId).toLowerCase();
  return s.includes('drone') || s.includes('ucav');
}

export function isArmorUnit(unitDef, unitId = '') {
  if (!unitDef) return false;
  const role = unitDef.role || '';
  const id = String(unitId || unitDef.id || '').toLowerCase();
  return role === 'armor' || role === 'tank' || id.includes('tank') || id.includes('panzer') || id.includes('armor') || id.includes('mech') || id.includes('walker') || id.includes('hover');
}

export function isArtilleryOrAirUnit(unitDef, unitId = '') {
  if (!unitDef) return false;
  const role = unitDef.role || '';
  const id = String(unitId || unitDef.id || '').toLowerCase();
  return !!unitDef.air || role === 'art' || role === 'arty' || role === 'siege' || role === 'gun' || id.includes('artillery') || id.includes('howitzer') || id.includes('rocket') || id.includes('missile');
}

export const MARKET_PRICES = {
  bronze: 12,
  iron: 16,
  horses: 14,
  saltpetre: 18,
  coal: 20,
  oil: 26,
  uranium: 42,
  helium3: 55,
};

/** Building materials by the shipload, from the Industrial Age: dearer the more a nation buys within five turns. */
export const MATERIALS = { requires: 'mining', price: { wood: 3, stone: 4 }, lot: 20, maxLots: 100, rise: 0.02, most: 4 };
export function materialsCost(state, civId, id, lots = 1) {
  const base = MATERIALS.price[id]; if (!base || !Number.isInteger(lots) || lots < 1 || lots > MATERIALS.maxLots) return Infinity;
  const used = marketWindow(state, civId, id).reduce((n, r) => n + r.qty, 0) / MATERIALS.lot; let cost = 0;
  for (let i = 0; i < lots; i++) cost += Math.round(base * MATERIALS.lot * Math.min(MATERIALS.most, 1 + MATERIALS.rise * (used + i)));
  return cost;
}
/** room: what the stores can still take. Returns { ok, cost, bought } or { ok: false, reason }. */
export function buyMaterials(state, civId, id, lots, room, preview = false) {
  const stock = state.resources?.[civId], known = state.research?.[civId]?.known || [], cost = materialsCost(state, civId, id, lots), qty = lots * MATERIALS.lot;
  if (!stock || !Number.isFinite(cost)) return { ok: false, reason: 'Not traded here' };
  if (!known.includes(MATERIALS.requires) && !known.includes('currency')) return { ok: false, reason: 'Requires Mining' };
  if (qty > room) return { ok: false, reason: 'Your stores are too full' };
  if ((stock.gold || 0) < cost) return { ok: false, reason: `Need ${cost} gold` };
  if (!preview) {
    stock.gold = Math.round((stock.gold - cost) * 10) / 10; stock[id] = (stock[id] || 0) + qty;
    const seen = marketWindow(state, civId, id), today = seen.find(r => r.turn === (state.turn || 0)); if (today) today.qty += qty; else seen.push({ turn: state.turn || 0, qty });
    ((state.marketPurchases ??= {})[civId] ??= {})[id] = seen;
  }
  return { ok: true, cost, bought: qty };
}

export function setAirMission(state, civId, missionId) {
  const civ = state.civilizations?.[civId];
  if (!civ || !AIR_MISSIONS[missionId]) return { ok: false, reason: 'Invalid air mission' };
  const known = state.research?.[civId]?.known || [];
  if (!known.includes('aviation')) return { ok: false, reason: 'Requires technology: Aviation' };
  if (missionId === 'bombing' && !known.includes('strategic_bombing') && !known.includes('total_war')) return { ok: false, reason: 'Requires Total War or Strategic Bombing' };
  civ.airMission = missionId;
  return { ok: true, missionId };
}

export function availableLandDoctrines(state,civId) {
  const known=new Set(state.research?.[civId]?.known||[]);
  return Object.values(INDUSTRIAL_DOCTRINES).filter(d=>d.requires.every(id=>known.has(id)));
}
/** Compare doctrine benefits to fielded combat power, not only the era label. */
const fieldedLand=(state,civId)=>{
  const rows=[];
  for(const army of Object.values(state.armies||{}))if(army.owner===civId)for(const [id,count] of Object.entries(army.units||{})) {
    const u=UNIT_BY_ID[id];if(!u||u.naval||!(count>0))continue;
    rows.push({u,id,w:count*Math.max(1,(u.attack||0)+(u.defense||0)),defenseShare:army.order?.stance==='defend'?0.75:0.5,armor:isArmorUnit(u,id),art:isArtilleryOrAirUnit(u,id)});
  }
  return rows;
};
export function landDoctrineScore(state,civId,d,preferredId,fielded=fieldedLand(state,civId)) {
  if(!d||!d.requires.every(id=>state.research?.[civId]?.known?.includes(id)))return -Infinity;
  const e=d.effects||{};
  let total=0,benefit=0;
  for(const {u,w,defenseShare,armor,art} of fielded) {
    const role=e['role_'+u.role]||0;
    const atk=(armor?d.armorAttackPct||0:0)+(art?d.artAirAttackPct||0:0);
    benefit+=w*(role+(u.air?e.airPct||0:0)+atk*(1-defenseShare)+(e.defensePct||0)*defenseShare+(e.siegePct||0)*(art?0.25:0.05));
    total+=w;
  }
  const base=total?benefit/total:((d.era||0)*2);
  return base+Math.min(4,Math.max(0,-(e.upkeepPct||0))*0.3)+Math.max(0,1-(d.casualtyMult??1))*10+(d.era||0)*0.25+(d.id===preferredId?0.5:0);
}
export function preferredLandDoctrine(state,civId,preferredId) {
  const fielded=fieldedLand(state,civId);
  return availableLandDoctrines(state,civId).map(d=>({d,score:landDoctrineScore(state,civId,d,preferredId,fielded)})).sort((a,b)=>b.score-a.score||a.d.id.localeCompare(b.d.id))[0]?.d||null;
}
export function setIndustrialDoctrine(state, civId, doctrineId) {
  const civ = state.civilizations?.[civId];
  if (!civ || !INDUSTRIAL_DOCTRINES[doctrineId]) return { ok: false, reason: 'Invalid doctrine' };
  const missing=INDUSTRIAL_DOCTRINES[doctrineId].requires.find(id=>!state.research?.[civId]?.known?.includes(id));
  if(missing) return {ok:false,reason:'Requires technology: '+missing.replaceAll('_',' ')};
  civ.industrialDoctrine = doctrineId;
  return { ok: true, doctrineId };
}

/** Per-nation market pressure, recovering after five turns. Identical marginal prices
 * regardless of whether purchases are made as one order or split into smaller orders. */
const marketWindow = (state,civId,id) => (state.marketPurchases?.[civId]?.[id] || []).filter(r=>Number.isFinite(r.turn)&&r.turn>=(state.turn||0)-4&&r.turn<=(state.turn||0)&&Number.isSafeInteger(r.qty)&&r.qty>0);
export function strategicPurchaseCost(state,civId,id,amount=5) {
  if(!STRATEGIC_BY_ID[id]||!Number.isInteger(amount)||amount<1||amount>50)return Infinity;
  const used=marketWindow(state,civId,id).reduce((sum,r)=>sum+r.qty,0);
  const base=MARKET_PRICES[id]??20;
  let cost=0;
  for(let i=0;i<amount;i++)cost+=Math.ceil(base*Math.min(3,1+Math.floor((used+i)/5)*0.12));
  return cost;
}
/** What the merchants can bring a nation in five turns: a little from smiths and scrap, and more for every deposit
 *  that other living nations hold. Nobody sells what nobody digs. (30 Dec 2026) */
export const MARKET_SUPPLY = { base: 10, perDeposit: 10, most: 150 };
const foreignDeposits = new WeakMap();
function depositsAbroad(state, civId, id) {
  let c = foreignDeposits.get(state); if (!c || c.turn !== state.turn) foreignDeposits.set(state, c = { turn: state.turn, n: new Map() });
  if (!c.n.has(id)) { const by = {}; let all = 0; for (const t of Object.values(state.territories || {})) if (t.owner && state.civilizations?.[t.owner]?.alive) { const n = depositsOf(terr(t.id)).filter(x => x === id).length; if (n) { by[t.owner] = (by[t.owner] || 0) + n; all += n; } } c.n.set(id, { all, by }); }
  const { all, by } = c.n.get(id); return all - (by[civId] || 0);
}
export function marketSupply(state, civId, id) {
  const sold = marketWindow(state, civId, id).reduce((n, r) => n + r.qty, 0);
  return Math.max(0, Math.min(MARKET_SUPPLY.most, MARKET_SUPPLY.base + MARKET_SUPPLY.perDeposit * depositsAbroad(state, civId, id)) - sold);
}
export function buyStrategicResource(state, civId, resId, amount = 5) {
  const civ = state.civilizations?.[civId];
  const st = state.resources?.[civId];
  const def = STRATEGIC_BY_ID[resId];
  if (!civ?.alive || !st || !def) return { ok: false, reason: 'Unknown strategic resource or inactive civilization' };
  if (!state.research?.[civId]?.known?.includes('currency')) return { ok: false, reason: 'Requires technology: Currency' };
  if (!state.research?.[civId]?.known?.includes(def.reveal)) return {ok:false,reason:'Resource has not been discovered'};
  if (!Number.isInteger(amount)||amount<1||amount>50)return {ok:false,reason:'Choose 1–50 units'};
  const qty=amount,supply=marketSupply(state,civId,resId);
  if(qty>supply)return {ok:false,reason:supply?`Merchants can bring only ${supply} more ${def.name.toLowerCase()} for now`:`No merchant has ${def.name.toLowerCase()} to sell for now`};
  const cost = strategicPurchaseCost(state,civId,resId,qty);
  if ((st.gold || 0) < cost) return { ok: false, reason: `Need ${cost} gold (have ${Math.floor(st.gold || 0)})` };
  st.gold = Math.round((st.gold - cost) * 10) / 10;
  st[resId] = (st[resId] || 0) + qty;
  const history=marketWindow(state,civId,resId),turn=state.turn||0;
  const today=history.find(r=>r.turn===turn);
  if(today)today.qty+=qty;else history.push({turn,qty});
  state.marketPurchases??={};state.marketPurchases[civId]??={};state.marketPurchases[civId][resId]=history;
  if (civ.shortages && civ.shortages[resId] && st[resId] > 0) delete civ.shortages[resId];
  return { ok: true, resId, bought: qty, cost, newStock: st[resId] };
}
