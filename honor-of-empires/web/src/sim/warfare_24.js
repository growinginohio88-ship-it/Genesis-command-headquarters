/**
 * Honor of Empires — Build 2.4 Warfare & Strategic Market Systems
 *  - 1-Tap Air Wing Mission Toggle (Air Superiority / Close Air Support / Strategic Bombing)
 *  - Distinct Drone Warfare Specialty (zero manpower loss on sorties, +1 ring recon)
 *  - Industrial & Modern 3-Choice Military Doctrines (Grand Battleplan / Blitzkrieg / Superior Firepower)
 *  - 1-Tap Strategic Resource Market (buy Iron, Coal, Oil, Uranium, Helium-3, etc. for Gold)
 */
import { STRATEGIC_BY_ID } from '../data/resources.js';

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
    desc: 'Prioritise enemy factories, rail hubs, and urban centres (+40% strategic bombing damage & devastation).',
    airAtMult: 0.9,
    casBonus: 0,
    bombMult: 1.4,
  },
};

/**
 * Resolve each side's air mission independently; CAS is additive to the sky-control modifier.
 * Missions are technology-gated by the caller before they reach this calculation.
 */
export function airMissionCombatMultipliers(attackerPower, defenderPower, attackerMissionId = 'superiority', defenderMissionId = 'superiority', superiorityMax = 25) {
  const a = Math.max(0, Number(attackerPower) || 0);
  const d = Math.max(0, Number(defenderPower) || 0);
  const total = a + d;
  const ceiling = Math.max(0, Number(superiorityMax) || 0) / 100;
  const attackerSky = total > 0 ? 1 + ceiling * (a - d) / total : 1;
  const defenderSky = attackerSky > 0 ? 1 / attackerSky : 1;
  const attackerMission = AIR_MISSIONS[attackerMissionId] || AIR_MISSIONS.superiority;
  const defenderMission = AIR_MISSIONS[defenderMissionId] || AIR_MISSIONS.superiority;
  const attackerCAS = a > 0 ? Math.max(0, Number(attackerMission.casBonus) || 0) * contestedAirSupportMultiplier(a,d) : 0;
  const defenderCAS = d > 0 ? Math.max(0, Number(defenderMission.casBonus) || 0) * contestedAirSupportMultiplier(d,a) : 0;
  return { attacker: attackerSky + attackerCAS, defender: defenderSky + defenderCAS };
}

/** CAS is constrained by contested skies. Equal air power retains existing baseline. */
export function contestedAirSupportMultiplier(ownPower, enemyPower) {
  const a=Math.max(0,Number(ownPower)||0), b=Math.max(0,Number(enemyPower)||0);
  return a>0 ? Math.min(1,2*a/Math.max(1,a+b)) : 0;
}
export const INDUSTRIAL_DOCTRINES = {
  trench_attrition: {
    id: 'trench_attrition',
    requires: ['telegraph','trench_warfare'],
    name: 'Grand Battleplan',
    icon: '🪖',
    short: '+20% Defense · −15% Casualties',
    desc: 'Methodical entrenchment, fortified lines, and disciplined attrition warfare (+20% defense, −15% battle casualties).',
    effects: { defensePct: 20 },
    casualtyMult: 0.85,
  },
  blitzkrieg: {
    id: 'blitzkrieg',
    requires: ['total_war','mechanized_warfare'],
    name: 'Mobile Warfare (Blitzkrieg)',
    icon: '⚡',
    short: '+20% Armor Atk · +1 Armor Speed',
    desc: 'Concentrated armoured spearheads and rapid encirclement (+20% armor/tank attack, +1 speed for armoured armies).',
    effects: {},
    armorAttackPct: 20,
    armorSpeedBonus: 1,
  },
  superior_firepower: {
    id: 'superior_firepower',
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

export function setAirMission(state, civId, missionId) {
  const civ = state.civilizations?.[civId];
  if (!civ || !AIR_MISSIONS[missionId]) return { ok: false, reason: 'Invalid air mission' };
  const known = state.research?.[civId]?.known || [];
  if (!known.includes('aviation')) return { ok: false, reason: 'Requires technology: Aviation' };
  if (missionId === 'bombing' && !known.includes('strategic_bombing')) return { ok: false, reason: 'Requires technology: Strategic Bombing' };
  civ.airMission = missionId;
  return { ok: true, missionId };
}

export function setIndustrialDoctrine(state, civId, doctrineId) {
  const civ = state.civilizations?.[civId];
  if (!civ || !INDUSTRIAL_DOCTRINES[doctrineId]) return { ok: false, reason: 'Invalid doctrine' };
  const missing=INDUSTRIAL_DOCTRINES[doctrineId].requires.find(id=>!state.research?.[civId]?.known?.includes(id));
  if(missing) return {ok:false,reason:'Requires technology: '+missing.replaceAll('_',' ')};
  civ.industrialDoctrine = doctrineId;
  return { ok: true, doctrineId };
}

export function buyStrategicResource(state, civId, resId, amount = 5) {
  const civ = state.civilizations?.[civId];
  const st = state.resources?.[civId];
  const def = STRATEGIC_BY_ID[resId];
  if (!civ || !st || !def) return { ok: false, reason: 'Unknown strategic resource' };
  if (!state.research?.[civId]?.known?.includes('currency')) return { ok: false, reason: 'Requires technology: Currency' };
  const qty = Math.max(1, Math.min(50, Math.round(amount)));
  const unitPrice = MARKET_PRICES[resId] ?? 20;
  const cost = unitPrice * qty;
  if ((st.gold || 0) < cost) return { ok: false, reason: `Need ${cost} gold (have ${Math.floor(st.gold || 0)})` };
  st.gold = Math.round((st.gold - cost) * 10) / 10;
  st[resId] = (st[resId] || 0) + qty;
  if (civ.shortages && civ.shortages[resId] && st[resId] > 0) delete civ.shortages[resId];
  return { ok: true, resId, bought: qty, cost, newStock: st[resId] };
}
