/** Platform modernization (see data/modernization.js): national refits for tanks, guns, aircraft,
 *  warships and orbital craft, plus the air and orbital supremacy ceilings they raise. */
import { MODERNIZATIONS, MODERNIZATION_BY_ID, MODERNIZATION_CLASSES, AIR_SUPERIORITY, ORBITAL_SUPREMACY } from '../data/modernization.js';
import { orbitalPlatform, navalRole } from './military_industry.js';

/** The machine class a unit is refitted under, or null for soldiers, horses and support troops. */
export function platformClassOf(unit) {
  if (!unit) return null;
  if (orbitalPlatform(unit)) return 'orbital';
  if (unit.air || unit.role === 'gunship') return 'air';
  if (unit.naval) return 'naval';
  if (unit.role === 'armor') return 'armor';
  if (unit.role === 'art') return 'artillery';
  if (unit.siege && unit.role === 'siege' && ['industrial', 'modern', 'future'].includes(unit.era)) return 'artillery';
  return null;
}

// Static catalog indexes avoid rebuilding search/sort work for every AI nation.
const PREVIOUS = new Map(MODERNIZATIONS.map(m=>[m.id,MODERNIZATIONS.find(x=>x.cls===m.cls&&x.step===m.step-1)]));
const BY_COST = [...MODERNIZATIONS].sort((a,b)=>(a.cost.gold||0)-(b.cost.gold||0));
const known = (state, civId, techId) => (state.research?.[civId]?.known || []).includes(techId);
export const modernizationsOf = (state, civId) => Array.isArray(state.civilizations?.[civId]?.modernization)?state.civilizations[civId].modernization:[];
export const hasModernization = (state, civId, id) => modernizationsOf(state, civId).includes(id);

const EMPTY = Object.freeze({});
const CACHE = new WeakMap();
/** Combined refit effects of a nation, by class: { armor: { atkPct, vsPct: {…}, … }, … }. */
export function modernizationEffects(state, civId) {
  const list = modernizationsOf(state, civId);
  if (!list.length) return EMPTY;
  const hit = CACHE.get(list);
  if (hit) return hit;
  const out = {};
  for (const id of new Set(list)) {
    if(!Object.hasOwn(MODERNIZATION_BY_ID,id))continue;
    const m = MODERNIZATION_BY_ID[id];
    const e = out[m.cls] ??= {};
    for (const [k, v] of Object.entries(m.effects)) {
      if (v && typeof v === 'object') { e[k] ??= {}; for (const [kk, vv] of Object.entries(v)) e[k][kk] = (e[k][kk] || 0) + vv; }
      else if (typeof v === 'boolean') e[k] = e[k] || v;
      else e[k] = (e[k] || 0) + v;
    }
  }
  CACHE.set(list, out);
  return out;
}
/** The refit effects that apply to one unit of a nation (null when it has none). */
export function unitModernization(state, civId, unit) {
  const cls = platformClassOf(unit);
  return cls ? modernizationEffects(state, civId)[cls] || null : null;
}

/** Why a refit cannot be bought yet, or true. Refits follow their track in order. */
export function modernizationLockReason(state, civId, id) {
  if(typeof id!=='string'||!Object.hasOwn(MODERNIZATION_BY_ID,id)) return 'Unknown refit';
  const m = MODERNIZATION_BY_ID[id];
  if (hasModernization(state, civId, id)) return 'Already fitted';
  const prev = PREVIOUS.get(id);
  if (prev && !hasModernization(state, civId, prev.id)) return `Fit ${prev.name} first`;
  if (!known(state, civId, m.requires)) return `Requires technology: ${m.requires.replace(/_/g, ' ')}`;
  return true;
}
/** Every track with its refits and their state, for the Armory. */
export function modernizationTracks(state, civId) {
  return Object.values(MODERNIZATION_CLASSES).map(c => ({
    ...c,
    items: MODERNIZATIONS.filter(m => m.cls === c.id).map(m => ({ ...m, owned: hasModernization(state, civId, m.id), lock: modernizationLockReason(state, civId, m.id) })),
  }));
}
export function applyModernization(state, civId, id) {
  const civ = state.civilizations?.[civId];
  if (!civ || modernizationLockReason(state, civId, id) !== true) return false;
  civ.modernization = [...(civ.modernization || []), id];
  return true;
}

const countBuildings = (state, civId, ids) => {
  let n = 0;
  for (const c of Object.values(state.cities || {})) {
    if (c.ruins || c.siege || state.territories?.[c.territoryId]?.owner !== civId) continue;
    for (const b of c.buildings || []) if (ids.includes(b)&&++n>=AIR_SUPERIORITY.airfieldNetwork.count) return n;
  }
  return n;
};
/** The air superiority ceiling of a nation (percentage points): base 25, +5 per interception and
 *  AWACS refit, +5 for an airfield network of three or more airfields or launch complexes; at most 40. */
export function airSuperiorityCap(state, civId) {
  let cap = AIR_SUPERIORITY.base + (modernizationEffects(state, civId).air?.airCap || 0);
  if (countBuildings(state, civId, ['airfield', 'launch_complex']) >= AIR_SUPERIORITY.airfieldNetwork.count) cap += AIR_SUPERIORITY.airfieldNetwork.cap;
  return Math.min(AIR_SUPERIORITY.max, cap);
}
/** The orbital supremacy ceiling of a nation: base 10, raised by orbital refits; at most 20. */
export function orbitalSupremacyCap(state, civId) {
  return Math.min(ORBITAL_SUPREMACY.max, ORBITAL_SUPREMACY.base + (modernizationEffects(state, civId).orbital?.orbitalCap || 0));
}
/** Orbital presence that comes from refits (satellites and networks) rather than craft. */
export function modernizationOrbitalPower(state, civId) { return modernizationEffects(state, civId).orbital?.orbitalPower || 0; }
export function modernizationOrbitalPowerPct(state, civId) { return modernizationEffects(state, civId).orbital?.orbitalPowerPct || 0; }

/**
 * The high ground: two nations' orbital presence sets a bounded bonus like air superiority, a second
 * sky above it. The side ahead gains up to its own ceiling; the other side loses the reciprocal.
 */
export function orbitalSupremacyMultipliers(attackerPower, defenderPower, attackerCap = ORBITAL_SUPREMACY.base, defenderCap = ORBITAL_SUPREMACY.base) {
  const a = Math.max(0, Number(attackerPower) || 0), d = Math.max(0, Number(defenderPower) || 0);
  if (a + d <= 0) return { attacker: 1, defender: 1 };
  const cap = Math.max(0,Math.min(ORBITAL_SUPREMACY.max,Number(a>=d?attackerCap:defenderCap)||0))/100;
  const lead = 1 + cap * Math.abs(a - d) / (a + d);
  return a >= d ? { attacker: lead, defender: 1 / lead } : { attacker: 1 / lead, defender: lead };
}

/** Fleet strength from refits that depend on the fleet's role at sea. */
export function navalRoleModernizationPct(effects, unit, enemyShares) {
  if (!effects || !unit?.naval) return 0;
  const role = navalRole(unit);
  let pct = 0;
  if (role === 'submarine') pct += effects.subPct || 0;
  if (role === 'carrier') pct += effects.carrierPct || 0;
  if (role === 'capital' || role === 'cruiser') pct += effects.standoffPct || 0;
  if (role === 'screen' && enemyShares) pct += (effects.screenVsSubPct || 0) * (enemyShares.submarine || 0);
  return pct;
}
/** Share of a fleet by naval role, by unit count. */
export function fleetRoleShares(units, byId) {
  const out = {}; let n = 0;
  for (const [id, c] of Object.entries(units || {})) { const r = navalRole(byId[id]); if (!r || c <= 0) continue; out[r] = (out[r] || 0) + c; n += c; }
  if (n) for (const k of Object.keys(out)) out[k] /= n;
  return out;
}

/** AI: the next refit worth buying: a track whose machines the nation fields, cheapest first. */
export function aiModernizationPick(state, civId, fielded, stock=state.resources?.[civId]||{}) {
  // Eligibility and tie order remain identical; skip impossible tracks before lock checks.
  for(const m of BY_COST){
    if(!(fielded[m.cls]||m.cls==='orbital'&&fielded.space)||(stock.gold||0)<3*m.cost.gold)continue;
    if(!Object.entries(m.cost).every(([k,v])=>(stock[k]||0)>=v))continue;
    if(modernizationLockReason(state,civId,m.id)===true)return m;
  }
  return null;
}

/** Matchup-specific air defence: land AA always applies; naval flak only at sea. Stealth mitigates
 * the combined defence but cannot generate air power or bypass the need for operational wings. */
export function airDefenseAdjustedPower(power,landDefense,navalDefense,stealthPct,naval=false) {
  const aa=Math.max(0,Number(landDefense)||0)+(naval?Math.max(0,Number(navalDefense)||0):0);
  const stealth=Math.min(100,Math.max(0,Number(stealthPct)||0));
  return Math.max(0,Number(power)||0)/(1+aa*(1-stealth/100)/100);
}
