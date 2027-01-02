import { corruptionEffects } from './corruption.js';
/**
 * R06 — Governing capacity, the stability breakdown, taxes, timed stability modifiers and the graduated
 * consequences of low stability (unrest, rebels, separatists). Data and the design rule live in
 * data/administration.js.
 */
import { ADMIN, ADMIN_GOVERNMENT, ADMIN_TECHS, TAX, TAX_TOLERANCE_TECHS, TAX_TOLERANCE_GOVERNMENT, UNREST, REBELS, SEPARATISTS, STABILITY_MODS } from '../data/administration.js';
import { ERA_BY_ID, GOVERNMENT_BY_ID, UNIT_BY_ID } from '../data/rules.js';
import { ownership, stillMemo, isStill } from './still.js';
import { changeRuler, sharingMods, civMods, territoryMods, knows, unitCount, faithUnrest } from './effects.js';
import { terr, makeCiv } from './world.js';
import { releaseFromPost } from './great_people.js';
import { tariffEffects, titheStability, taxesOf } from './taxation.js';
import { CLAIMS } from '../data/diplomacy.js';
import { boundOpinion } from './opinion.js';
import { addClaim } from './claims.js';
import { warStabilityWeight } from './war_goals.js';

const eraIndex = (civ) => ERA_BY_ID[civ?.eraId]?.index ?? 0;
const round1 = (x) => Math.round(x * 10) / 10;
function h32(...parts) {
  let h = 2166136261 >>> 0; const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}
const ownedOf = (state, civId) => { const o = ownership(state); return o ? o.land.get(civId) || [] : Object.values(state.territories).filter(t => t.owner === civId); };
const peopleOf = (state, civId) => { const o = ownership(state); return o ? o.people.get(civId) || [] : Object.values(state.greatPeople || {}).filter(g => g.civId === civId); };
const atWarWith = (state, civId) => Object.entries(state.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(civId)).length;

/* ---------- Governing capacity ---------- */
/** Load of one province: roads, rail, colonies and granted autonomy all lighten it. */
export function territoryLoad(state, t) {
  let w = ADMIN.load.base;
  if (t.colony) w = ADMIN.load.colony;
  if (t.roads >= 2) w *= ADMIN.load.rail; else if (t.roads > 0) w *= ADMIN.load.road;
  if ((t.autonomyUntil || 0) > (state.turn || 0)) w *= 0.5;
  return w;
}
/** Governing capacity and load, with a row for every source so the panel can show them.
 *  { capacity, load, over, penalty, rows: [{label, value}], loadRows } */
const _frozenAdmin = new WeakMap(), _frozenStability = new WeakMap();
/** A frozen state never changes (the AI's planning view, the screens), so an answer worked out once is kept. */
function once(store, state, civId, make) {
  if (!Object.isFrozen(state)) return make();
  let m = store.get(state); if (!m) store.set(state, m = new Map());
  if (!m.has(civId)) m.set(civId, make()); return m.get(civId);
}
export function adminCapacity(state, civId, cm = null) { return isStill(state) && !cm ? stillMemo(state, 'admin:' + civId, () => computeAdminCapacity(state, civId, civMods(state, civId))) : !Object.isFrozen(state) ? computeAdminCapacity(state, civId, cm || civMods(state, civId)) : cm && cm !== civMods(state, civId) ? computeAdminCapacity(state, civId, cm) : once(_frozenAdmin, state, civId, () => computeAdminCapacity(state, civId, cm || civMods(state, civId))); }
function computeAdminCapacity(state, civId, cm) {
  const civ = state.civilizations[civId];
  const rows = [];
  const push = (label, value) => { if (value) rows.push({ label, value: round1(value) }); };
  push('Base', ADMIN.base);
  push(`Era (${ERA_BY_ID[civ?.eraId]?.name ?? 'Ancient'})`, eraIndex(civ) * ADMIN.perEra);
  push(`Government (${GOVERNMENT_BY_ID[civ?.government]?.name ?? '—'})`, ADMIN_GOVERNMENT[civ?.government] || 0);
  let tech = 0; for (const [id, v] of Object.entries(ADMIN_TECHS)) if (knows(state, civId, id)) tech += v;
  push('Technology', tech);
  push('Laws, decisions and council', cm.adminCapacity || 0);
  const owned = ownedOf(state, civId);
  let gov = 0, cities = 0, load = 0, roads = 0, colonies = 0, autonomous = 0;
  const countedGovernors = new Set();
  for (const t of owned) {
    const l = territoryLoad(state, t); load += l;
    if (t.colony) colonies++; else if (t.roads > 0) roads++;
    if ((t.autonomyUntil || 0) > (state.turn || 0)) autonomous++;
    if (t.governorId) {
      const gp = state.greatPeople?.[t.governorId];
      if (gp && gp.alive !== false && gp.civId === civId && !countedGovernors.has(t.governorId)) {
        countedGovernors.add(t.governorId);
        gov += ADMIN.governor + (ADMIN.governorTrait[gp.trait] || 0);
      }
    }
    const c = state.cities[t.id]; if (c && !c.ruins && (c.level || 1) >= ADMIN.cityLevel) cities += ADMIN.perCity;
  }
  push('Governors', Math.min(ADMIN.governorCap, gov));
  // Faith counters size too: monasteries, madrasas and clergy keep records and settle disputes.
  const institutions = owned.filter(t => t.faithInstitution).length;
  const clergy = peopleOf(state, civId).filter(g => g.alive !== false && g.role === 'clergy').length;
  push('Faith (institutions and clergy)', Math.min(ADMIN.faithCap, institutions * ADMIN.perInstitution + clergy * ADMIN.perClergy));
  push('Regional cities', Math.min(ADMIN.cityCap, cities));
  const capacity = rows.reduce((a, r) => a + r.value, 0);
  const over = Math.max(0, load - capacity);
  const penalty = Math.min(ADMIN.overloadCap, over * ADMIN.overloadPenalty);
  const loadRows = [{ label: 'Provinces', value: owned.length }];
  if (roads) loadRows.push({ label: 'On roads or rail (lighter)', value: roads });
  if (colonies) loadRows.push({ label: 'Colonies (half weight)', value: colonies });
  if (autonomous) loadRows.push({ label: 'Autonomous (half weight)', value: autonomous });
  return { capacity: round1(capacity), load: round1(load), over: round1(over), penalty: round1(penalty), rows, loadRows };
}

/* ---------- Taxes ---------- */
export function taxTolerance(state, civId, cm = civMods(state, civId)) {
  const civ = state.civilizations[civId];
  let t = (TAX_TOLERANCE_GOVERNMENT[civ?.government] || 0) + (cm.taxTolerance || 0);
  for (const [id, v] of Object.entries(TAX_TOLERANCE_TECHS)) if (knows(state, civId, id)) t += v;
  return t;
}
/** Stability and growth effect of the tax rate: { stability, growthPct, tolerance, rate } */
export function taxEffects(state, civId, cm = civMods(state, civId), rate = state.civilizations[civId]?.taxRate ?? TAX.neutral) {
  const tolerance = taxTolerance(state, civId, cm);
  if (rate <= TAX.neutral) return { stability: round1((TAX.neutral - rate) * TAX.lowBonusPerPoint), growthPct: 0, tolerance, rate };
  const excess = Math.max(0, rate - TAX.neutral - tolerance);
  return { stability: -round1(excess * TAX.stabilityPerPoint), growthPct: -round1(excess * TAX.growthPerPoint), tolerance, rate };
}
/** Growth change from taxes, for the population step. */
export const taxGrowthPct = (state, civId) => taxEffects(state, civId).growthPct;

/* ---------- Timed stability modifiers ---------- */
/** Add (or refresh) a timed stability modifier. `fade` makes it shrink evenly to nothing. */
export function addStabilityModifier(state, civId, { id, label, amount, turns, fade = false }) {
  const civ = state.civilizations?.[civId]; if (!civ || !amount || !turns) return;
  const now = state.turn || 0;
  civ.stabilityMods = (civ.stabilityMods || []).filter(m => m.until > now && m.id !== id);
  civ.stabilityMods.push({ id, label, amount, from: now, until: now + turns, fade: !!fade });
}
function modValue(m, now) {
  if (m.until <= now) return 0;
  return m.fade ? m.amount * (m.until - now) / Math.max(1, m.until - m.from) : m.amount;
}
export function stabilityModifierRows(state, civId) {
  const now = state.turn || 0;
  return (state.civilizations[civId]?.stabilityMods || []).filter(m => m.until > now).map(m => ({ label: `${m.label} (${m.until - now} turn${m.until - now === 1 ? '' : 's'})`, value: round1(modValue(m, now)) }));
}

/* ---------- The stability breakdown ---------- */
/** Every term of a nation's stability, so the number is never a mystery. nationStability returns .total. */
export function stabilityBreakdown(state, civId) { return isStill(state) ? stillMemo(state, 'stability:' + civId, () => sharingMods(state, () => computeStability(state, civId))) : once(_frozenStability, state, civId, () => Object.isFrozen(state) ? computeStability(state, civId) : sharingMods(state, () => computeStability(state, civId))); }
function computeStability(state, civId) {
  const civ = state.civilizations[civId];
  const cm = civMods(state, civId);
  const rows = [];
  const push = (label, value, kind) => rows.push({ label, value: round1(value), kind });
  push('Base', 50, 'base');
  // stability bonuses from laws, techs, wonders and leaders have diminishing returns (up to +35)
  const cs = cm.stability || 0;
  push('Government, laws, faith, council, leader and wonders', cs > 0 ? 35 * (1 - Math.exp(-cs / 40)) : cs, 'mods');
  let n = 0, local = 0, unint = 0;
  for (const t of Object.values(state.territories)) if (t.owner === civId) {
    n++; local += territoryMods(state, t.id).stability || 0;
    if ((t.integration ?? 100) < 100) unint += (100 - t.integration) / 25;
  }
  if (n) push('Temples, governors and local buildings', local / n, 'local');
  if (unint) push('Unintegrated provinces', -Math.min(ADMIN.unintegratedCap, unint), 'integration');
  const admin = adminCapacity(state, civId, cm);
  if (admin.penalty) push(`More land than your officials can manage (${admin.load} of ${admin.capacity})`, -admin.penalty, 'admin');
  const tax = taxEffects(state, civId, cm);
  if (tax.stability) push(`Land tax at ${tax.rate}%`, tax.stability, 'tax');
  const tariffs = tariffEffects(civ).stability; if (tariffs) push(`Tariffs at ${taxesOf(civ).trade}%`, tariffs, 'tax');
  const tithe = titheStability(civ); if (tithe) push(`Tithe at ${taxesOf(civ).church}%`, tithe, 'tax');
  // wars of defence and wars with a just cause (sim/war_goals.js) weigh half
  const wars = Object.entries(state.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(civId)).map(([, r]) => warStabilityWeight(state, civId, r));
  if (wars.length) { const light = wars.filter(w => w < 1).length; push(`At war (${wars.length}${light ? `, ${light} defensive or with a just cause` : ''})`, -Math.min(ADMIN.warCap, wars.reduce((a, w) => a + w, 0) * ADMIN.warEach), 'war'); }
  const we = civ?.warExhaustion || 0;
  if (we >= 25) push('War exhaustion', -Math.min(12, Math.floor(we / 8)), 'war');
  const fu = faithUnrest(state, civId, cm);
  if (fu) push('Provinces of another faith', -fu, 'faith');
  const debtLoss=civ.financialPressure?.stability||0;if(debtLoss)push('Debt and unpaid bills',-debtLoss,'debt');
  const integrityLoss=corruptionEffects(state,civId).stability;
  if(integrityLoss)push('Institutional corruption',-integrityLoss,'corruption');
  const modRows = stabilityModifierRows(state, civId);
  if (modRows.length) {
    const sum = modRows.reduce((a, r) => a + r.value, 0);
    const clamped = Math.max(STABILITY_MODS.floor, Math.min(STABILITY_MODS.ceiling, sum));
    for (const r of modRows) rows.push({ ...r, kind: 'recent' });
    if (clamped !== sum) push('Recent events (limit)', clamped - sum, 'recent');
  }
  const raw = rows.reduce((a, r) => a + r.value, 0);
  return { total: Math.max(0, Math.min(100, Math.round(raw))), raw: round1(raw), rows, admin, tax };
}

/* ---------- Occupation and peaceful integration ---------- */
/** Capture uses pre-transfer loyalty, stability, cultural and religious affinity.
 * The initial burden is bounded; no blanket half-productivity penalty for conquest.
 */
export function occupationIntegration(state,t,newOwner,fate='occupy') {
  const old=state.civilizations?.[t.owner], next=state.civilizations?.[newOwner];
  const culture=state.territories?.[next?.capitalId]?.cultureId??next?.cultureId;
  const sameCulture=!!culture&&t.cultureId===culture;
  const faithDifference=!!(next?.faith&&t.faith&&next.faith!==t.faith);
  const loyalty=Math.max(0,Math.min(100,t.integration??100));
  const stability=Math.max(0,Math.min(100,old?.stability??60));
  const devastation=Math.max(0,Math.min(100,t.devastation??0));
  // Beta 9.75 review: foreign conquests start restless (about 60-65%) so occupation is a real problem with real counters
  // (governors, garrisons, claims, roads, autonomy, martial law, shared culture). Kindred land still settles quickly.
  const score=68+(sameCulture?20:0)-(faithDifference?5:0)+(stability-60)*0.10-(100-loyalty)*0.12-devastation*0.08-(fate==="raze"?15:fate==="sack"?8:0);
  return Math.round(Math.max(45,Math.min(100,score)));
}
/** Bounded multiplier; existing governance, roads, garrison and integration effects remain additive. */
export function occupationRecoveryMultiplier(state,t) {
  const civ=state.civilizations?.[t.owner];
  const culture=state.territories?.[civ?.capitalId]?.cultureId??civ?.cultureId;
  const sameCulture=!!culture&&t.cultureId===culture;
  const faithDifference=!!(civ?.faith&&t.faith&&civ.faith!==t.faith);
  const stab=Math.max(0,Math.min(100,civ?.stability??60));
  const peaceful=state.cities?.[t.id]?.siege?0.85:1;
  return Math.max(.65,Math.min(1.35,(1+(stab-60)*.005+(sameCulture?.10:0)-(faithDifference?.08:0))*peaceful))*(1-corruptionEffects(state,t.owner).occupation);
}

/* ---------- Consequences ---------- */
/** Output lost to unrest (0..0.2), from the stability stored at the start of the turn. */
export function unrestLoss(state, civId) {
  const civ = state.civilizations?.[civId]; if (!civ || civ.isTribe) return 0;
  const s = civ.stability ?? 60;
  if (s >= UNREST.threshold) return 0;
  let loss = Math.min(UNREST.maxLoss, (UNREST.threshold - s) * UNREST.lossPerPoint) / 100;
  if ((civ.martialLawUntil || 0) > (state.turn || 0)) loss *= UNREST.martialLawRelief;
  return loss;
}
/** Output factor of a province in revolt. */
export const revoltYieldFactor = (t) => (t?.revolt ? REBELS.yieldFactor : 1);

function troopsIn(state, t) {
  let n = unitCount(state.cities[t.id]?.garrison);
  for (const a of Object.values(state.armies)) if (a.owner === t.owner && a.territoryId === t.id) n += unitCount(a.units);
  return n;
}
/** Why a province is restless, one row per cause (the panel lists them). Empty for the capital. */
export function restlessnessCauses(state, t, civ) {
  if (!civ || t.id === civ.capitalId) return [];
  const capCulture = state.territories[civ.capitalId]?.cultureId ?? terr(civ.capitalId)?.cultureId;
  const rows = [];
  if ((t.integration ?? 100) < 100) rows.push({ label: `Not yet integrated (${Math.round(t.integration ?? 100)}%)`, value: round1((100 - (t.integration ?? 100)) / 20) });
  if (t.cultureId && capCulture && t.cultureId !== capCulture) rows.push({ label: 'Another culture than the capital', value: 2 });
  if (civ.faith && t.faith && t.faith !== civ.faith) rows.push({ label: 'Another faith than the state', value: 1.5 });
  const troops=troopsIn(state,t);
  if (!troops) rows.push({ label: 'No troops or garrison', value: 2 });
  const gp=state.greatPeople?.[t.governorId];
  if (!gp||gp.alive===false||gp.civId!==t.owner) rows.push({ label: 'No governor', value: 1 });
  else rows.push({ label: 'Governor maintains order', value: -1.5 });
  if (troops) rows.push({ label: 'Local defensive forces', value: -1 });
  if ((t.autonomyUntil||0)>(state.turn||0)) rows.push({label:'Regional autonomy',value:-3});
  if (t.devastation) rows.push({ label: `Devastation (${Math.round(t.devastation)})`, value: round1(t.devastation / 20) });
  return rows;
}
/** How restless a province is (higher rises first). Below REBELS.minScore it never rises. */
export function restlessness(state, t, civ) {
  return restlessnessCauses(state, t, civ).reduce((a, r) => a + r.value, 0);
}
/** Severe local grievances can trigger a revolt even when the capital is stable. Unstaffed core land alone never qualifies. */
export function localRevoltPressure(state, t, civ) {
  if (!t || t.id === civ.capitalId || t.owner !== civ.id) return 0;
  const capCulture = state.territories[civ.capitalId]?.cultureId ?? terr(civ.capitalId)?.cultureId;
  const grievance = (t.integration ?? 100) < 80 || (t.cultureId && capCulture && t.cultureId !== capCulture) || (civ.faith && t.faith && t.faith !== civ.faith) || (t.devastation || 0) >= 30;
  if (!grievance || (t.autonomyUntil || 0) > (state.turn || 0)) return 0;
  const score = restlessness(state, t, civ);
  // Only genuinely severe local damage/occupation can endanger an otherwise stable realm.
  // Cultural or religious difference alone must never impose a large instability penalty.
  const integration=t.integration??100, devastation=t.devastation||0;
  // Recent occupation scales continuously; severe damage can reach 50.
  // Peaceful diversity alone is capped at 30 and cannot destabilize a stable realm.
  const cap=Math.max(30, Math.min(50, 30+(70-integration)*0.8), Math.min(50,30+Math.max(0,devastation-25)*0.8));
  return score >= 5 ? Math.min(cap, score * 5.5) : 0;
}
/** Rebel forces in a province (in units): troops at least this strong crush the revolt twice as fast. */
export function rebelStrength(t) {
  const base = Math.max(REBELS.minStrength, Math.min(REBELS.maxStrength, REBELS.minStrength + Math.round((t.pop || 0) / REBELS.popPerUnit)));
  return Math.min(REBELS.maxStrength + 3, base + (t.revolt?.idle || 0)); // unopposed rebels recruit
}
/** Can this province secede? Core lands of the ruler's own culture, fully integrated, never do. */
export function canSecede(state, t, civ) {
  if (t.id === civ.capitalId) return false;
  const capCulture = state.territories[civ.capitalId]?.cultureId ?? terr(civ.capitalId)?.cultureId;
  return (t.integration ?? 100) < 100 || (t.cultureId && capCulture && t.cultureId !== capCulture);
}

/** End a revolt and disband its remaining field force. */
function endRevolt(state, t) {
  if (t.revolt?.armyId) delete state.armies[t.revolt.armyId];
  delete t.revolt;
  delete t.revoltRisk;
}

/** A political rising: rebels take the field in a province at once and do not go home merely because the realm is calm. */
export function startRising(state, civ, tid, cause, say) {
  const t = state.territories[tid]; if (!t || t.owner !== civ.id || t.revolt) return false;
  t.revolt = { civId: civ.id, since: state.turn || 0, turns: 0, progress: 0, idle: 0, local: false, rising: true, causes: [cause] }; delete t.revoltRisk; t.revolt.strength = rebelStrength(t); raiseRebelArmy(state, civ, t); civ.lastRevolt = state.turn || 0;
  say?.({ kind: 'stability', text: `${t.revolt.strength} units of rebels rise in ${state.cities[tid]?.name || terr(tid)?.name} over ${cause}. Send an army to put them down.`, civIds: [civ.id], territoryId: tid, importance: 3 }); return true;
}
export const REBEL_UNIT = ['warriors', 'spearmen', 'swordsmen', 'men_at_arms', 'musketeers', 'rifle_division', 'mech_infantry', 'powered_armour'];

function ensureRebelFaction(state, civ, seed) {
  const prior = state.civilizations[civ.rebelFactionId];
  if (prior?.alive) return prior.id;
  state.meta.nextIds ??= {}; state.meta.nextIds.civ ??= 1;
  const id = `civ-rebel-${String(state.meta.nextIds.civ++).padStart(3, '0')}`;
  const rebel = makeCiv({ id, displayName: `${civ.displayName} Opposition`, cultureId: seed.cultureId || civ.cultureId, hue: ((civ.color?.h || 0) + 180) % 360, sat: 55, light: 45, people: civ.people, rng: null });
  Object.assign(rebel, { capitalId: seed.id, foundedTurn: state.turn, eraId: civ.eraId, faith: seed.faith || civ.faith, government: civ.government, parentCivId: civ.id, isRebel: true, taxRate: 50 });
  state.civilizations[id] = rebel;
  state.resources[id] = { food: 30, wood: 10, stone: 5, gold: 20, influence: 5, manpower: 1 };
  state.research[id] = { known: (state.research[civ.id]?.known || []).slice(), current: null, progress: 0 };
  state.lawsAndDecisions[id] = { laws: [] };
  state.diplomacy[[id, civ.id].sort().join('|')] = { status: 'war', opinion: -100, trade: false, since: state.turn, warScore: {}, warGoal: { by: id, id: 'civil_war', target: seed.id, since: state.turn, taken: 0, score: 0 } };
  civ.rebelFactionId = id;
  return id;
}

function raiseRebelArmy(state, civ, t) {
  if (t.revolt?.armyId && state.armies[t.revolt.armyId]) return;
  const owner = ensureRebelFaction(state, civ, t);
  state.meta.nextIds.army ??= 1;
  const id = `army-${String(state.meta.nextIds.army++).padStart(4, '0')}`;
  const unit = REBEL_UNIT[eraIndex(civ)] || 'warriors';
  state.armies[id] = { id, owner, territoryId: t.id, units: { [unit]: Math.max(1, t.revolt?.strength || rebelStrength(t)) }, generalId: null, order: null, name: `Rebels of ${state.cities[t.id]?.name || terr(t.id)?.name || t.id}`, rebelArmy: true };
  t.revolt.armyId = id;
}

/** Each turn, after stability is set: prune timed modifiers, then run revolts and secessions.
 *  helpers: { say, relation } from the turn system. */
export function unrestTurn(state, { say, relation, declareWar, spawnArmy } = {}) {
  const now = state.turn || 0;
  for (const civ of Object.values(state.civilizations)) {
    if (!civ.alive) continue;
    if (civ.stabilityMods?.length) civ.stabilityMods = civ.stabilityMods.filter(m => m.until > now);
  }
  // revolts that outlived their owner's rule end
  for (const t of Object.values(state.territories)) if (t.revolt && t.revolt.civId !== t.owner) {
    if (state.civilizations[t.owner]?.parentCivId === t.revolt.civId) delete t.revolt;
    else endRevolt(state, t);
  }
  for (const civ of Object.values(state.civilizations)) {
    if (!civ.alive || civ.isTribe) continue;
    const id = civ.id; const stab = civ.stability ?? 60;
    const owned = ownedOf(state, id); if (!owned.length) continue;
    const martial = (civ.martialLawUntil || 0) > now;
    const mine = civ.isPlayer;
    // 1. existing revolts: recovery, suppression, devastation
    for (const t of owned) {
      if (!t.revolt) continue;
      const name = state.cities[t.id]?.name ?? terr(t.id)?.name ?? t.id;
      if (!(t.revolt.rising && now - t.revolt.since < 5) && stab - (t.revolt.local ? localRevoltPressure(state, t, civ) : 0) >= (t.revolt.local ? REBELS.localThreshold+5 : REBELS.endAbove)) { endRevolt(state, t); if (mine) say?.({ kind: 'stability', text: `With order restored at home, the rebels of ${name} lay down their arms.`, civIds: [id], territoryId: t.id, importance: 1 }); continue; }
      const troops = troopsIn(state, t);
      if (t.revolt.armyId && (!state.armies[t.revolt.armyId]||!unitCount(state.armies[t.revolt.armyId].units))) { endRevolt(state,t); if(mine)say?.({kind:'stability',text:`The rebel force in ${name} has been defeated.`,civIds:[id],territoryId:t.id,importance:1}); continue; }
      t.revolt.strength = rebelStrength(t);
      raiseRebelArmy(state, civ, t);
      const governor=state.greatPeople?.[t.governorId];
      const validGovernor=governor&&governor.alive!==false&&governor.civId===id;
      let step = (troops ? 1 : 0) + (troops >= t.revolt.strength ? 1 : 0) + (validGovernor ? 1 : 0) + (martial ? 1 : 0);
      t.revolt.progress = (t.revolt.progress || 0) + step;
      t.revolt.turns = (t.revolt.turns || 0) + 1;
      if (t.revolt.progress >= REBELS.suppressTurns) { endRevolt(state, t); if (mine) say?.({ kind: 'stability', text: `The revolt in ${name} has been put down.`, civIds: [id], territoryId: t.id, importance: 1 }); continue; }
      if (!step) t.revolt.idle = (t.revolt.idle || 0) + 1;
      else t.revolt.idle = 0; // secession requires consecutive unopposed turns
      t.devastation = Math.min(80, (t.devastation || 0) + REBELS.devastationPerTurn);
      if (mine && stab < SEPARATISTS.threshold && canSecede(state, t, civ) && t.revolt.idle === SEPARATISTS.warnAt) {
        say?.({ kind: 'stability', text: `Separatists in ${name} will declare independence in ${SEPARATISTS.revoltTurns - SEPARATISTS.warnAt} turns unless troops, a governor, an amnesty, martial law or regional autonomy stop them, or stability rises above ${SEPARATISTS.threshold}.`, civIds: [id], territoryId: t.id, importance: 3 });
      }
    }
    // 2. new revolts: persistent dangerous conditions give a warning and a bounded
    // path to rebellion instead of an indefinitely unlucky random roll.
    const candidates=[];
    for(const t of owned){
      if(t.revolt||martial||(t.autonomyUntil||0)>now){delete t.revoltRisk;continue;}
      const score=restlessness(state,t,civ),pressure=localRevoltPressure(state,t,civ);
      const local=stab>=REBELS.threshold&&pressure>0&&stab-pressure<REBELS.localThreshold;
      const dangerous=!t.revolt&&!martial&&(t.autonomyUntil||0)<=now&&score>=REBELS.minScore&&(stab<REBELS.threshold||local);
      if(!dangerous){delete t.revoltRisk;continue;}
      const previous=t.revoltRisk;
      const turns=previous?.owner===id?(previous.lastTurn===now?previous.turns:previous.lastTurn===now-1?previous.turns+1:1):1;
      t.revoltRisk={owner:id,turns,lastTurn:now};
      if(mine&&turns===2&&previous?.lastTurn!==now)say?.({kind:'stability',text:`Unrest is rising in ${state.cities[t.id]?.name||terr(t.id)?.name||t.id}. Improve stability, appoint a governor, station troops or grant autonomy to prevent rebellion.`,civIds:[id],territoryId:t.id,importance:2});
      candidates.push({t,s:score,local,effective:local?stab-pressure:stab,turns});
    }
    const revolting=owned.filter(t=>t.revolt).length;
    if(!martial&&now-(civ.lastRevolt??-99)>=REBELS.cooldown&&revolting<Math.max(1,Math.floor(owned.length*REBELS.maxShare))){
      const pick=candidates.filter(x=>x.turns>=3).sort((a,b)=>b.turns-a.turns||a.effective-b.effective||b.s-a.s||a.t.id.localeCompare(b.t.id))[0];
      if(pick){
        const threshold=pick.local?REBELS.localThreshold:REBELS.threshold;
        const occupationBonus=pick.local&&(pick.t.integration??100)<85?0.05:0;
        const chance=Math.min(.5,REBELS.baseChance+(threshold-pick.effective)/threshold*REBELS.extraChance+occupationBonus);
        if(pick.turns>=6||h32(state.meta?.seed??0,now,id,'revolt')<chance){
          pick.t.revolt={civId:id,since:now,turns:0,progress:0,idle:0,local:pick.local,causes:restlessnessCauses(state,pick.t,civ).filter(r=>r.value>0).map(r=>r.label)};
          delete pick.t.revoltRisk;
          pick.t.revolt.strength=rebelStrength(pick.t);
          raiseRebelArmy(state,civ,pick.t);
          civ.lastRevolt=now;
          const name=state.cities[pick.t.id]?.name??terr(pick.t.id)?.name??pick.t.id;
          say?.({kind:'stability',text:`${pick.t.revolt.strength} units of rebels rise in ${name} (${civ.displayName}). ${mine?'Send troops or a governor, proclaim an amnesty or martial law, or address local grievances.':''}`.trim(),civIds:[id],territoryId:pick.t.id,importance:mine?3:1});
        }
      }
    }
    // 3. secession: long revolts in lands that are not core break away
    if (stab < SEPARATISTS.threshold && now - (civ.lastSecession ?? -99) >= SEPARATISTS.cooldown) {
      const ripe = owned.filter(t => t.revolt && (t.revolt.idle || 0) >= SEPARATISTS.revoltTurns && canSecede(state, t, civ));
      if (ripe.length) secede(state, civ, ripe, { say, relation, declareWar, spawnArmy });
    }
  }
  // Opposition without active forces, provinces or a live revolt must not remain a phantom rival.
  for(const rebel of Object.values(state.civilizations)){
    if(!rebel.alive||!rebel.isRebel)continue;
    if(Object.values(state.territories).some(t=>t.owner===rebel.id||(t.revolt&&t.revolt.civId===rebel.parentCivId)))continue;
    if(Object.values(state.armies).some(a=>a.owner===rebel.id&&unitCount(a.units)>0))continue;
    rebel.alive=false;
    const parent=state.civilizations[rebel.parentCivId];
    if(parent?.rebelFactionId===rebel.id)delete parent.rebelFactionId;
    for(const k of Object.keys(state.diplomacy||{}))if(k.split('|').includes(rebel.id))delete state.diplomacy[k];
  }
  pruneLeagues(state);
}

/** A cluster of revolting provinces becomes a new nation, and (when the war pipeline is passed in) fights a war of
 *  independence: its rebel bands become its army, and the old rulers keep a claim on every province it took. They can
 *  retake the land (a just cause) or make peace, which the rebels accept at once. */
function secede(state, civ, ripe, { say, relation, declareWar, spawnArmy }) {
  const seed = ripe.sort((a, b) => (b.pop || 0) - (a.pop || 0))[0];
  const culture = seed.cultureId;
  // the seed and any adjacent revolting provinces of the same culture leave together
  const group = new Set([seed.id]); const queue = [seed.id];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of terr(cur)?.adj || []) {
      const t = state.territories[n];
      if (t && !group.has(n) && t.owner === civ.id && t.revolt && t.cultureId === culture && canSecede(state, t, civ)) { group.add(n); queue.push(n); }
    }
  }
  const meta = state.meta; meta.nextIds ??= {}; meta.nextIds.civ ??= 1;
  const id = `civ-sep-${String(meta.nextIds.civ++).padStart(3, '0')}`;
  const placeName = state.cities[seed.id]?.name ?? terr(seed.id)?.name ?? 'the Provinces';
  const c = makeCiv({ id, displayName: `Free ${placeName}`, cultureId: culture ?? civ.cultureId, hue: ((civ.color?.h ?? 0) + 140) % 360, sat: 45, light: 50, people: civ.people, rng: null });
  const gov = GOVERNMENT_BY_ID[civ.government]?.eras?.includes(civ.eraId) ? civ.government : 'chiefdom';
  Object.assign(c, { capitalId: seed.id, foundedTurn: (state.turn || 0) + 1, eraId: civ.eraId, faith: seed.faith || civ.faith, government: gov, separatistOf: civ.id, taxRate: 50 });
  state.civilizations[id] = c;
  state.resources[id] = { food: 80, wood: 40, stone: 30, gold: 80, influence: 15, manpower: 1 };
  state.research[id] = { known: (state.research[civ.id]?.known || []).slice(), current: null, progress: 0 };
  state.lawsAndDecisions[id] = { laws: [] };
  let bands = 0, inField = 0;
  for (const tid of group) {
    const t = state.territories[tid];
    bands += rebelStrength(t);
    const gp = t.governorId && state.greatPeople?.[t.governorId]; if (gp) releaseFromPost(state, gp);
    changeRuler(state, t, id); t.governorId = null; t.automation = true; t.priorities = null; t.integration = 100; t.colony = undefined; delete t.revoltRisk;
    const rebelArmyId = t.revolt?.armyId; // rebels already in the field fight on for the new nation
    if (rebelArmyId && state.armies[rebelArmyId]) { state.armies[rebelArmyId].owner = id; inField += Object.values(state.armies[rebelArmyId].units || {}).reduce((n, k) => n + k, 0); }
    delete t.revolt;
    addClaim(state, civ.id, tid, 'seceded', CLAIMS.secededTurns);
  }
  // loyal troops in the lost provinces fall back to the capital
  for (const a of Object.values(state.armies)) if (a.owner === civ.id && group.has(a.territoryId) && civ.capitalId) { a.territoryId = civ.capitalId; a.order = null; }
  if (relation) relation(state, civ.id, id).since = state.turn;
  boundOpinion(state, civ.id, id, 'secession', { atMost: -30 }); boundOpinion(state, id, civ.id, 'former_rulers', { atMost: -30 });
  civ.lastSecession = state.turn || 0;
  const civil = typeof declareWar === 'function';
  say?.({ kind: 'diplomacy', text: `${group.size} province${group.size === 1 ? '' : 's'} of ${civ.displayName} break${group.size === 1 ? 's' : ''} away as ${c.displayName}${civil ? ' and fight for independence' : ''}.${civ.isPlayer ? ` You keep a claim on ${group.size === 1 ? 'it' : 'them'}: retake ${group.size === 1 ? 'it' : 'them'}, or make peace and the rebels accept at once.` : ''}`, civIds: [civ.id, id], territoryId: seed.id, importance: civ.isPlayer ? 3 : 1, public: true });
  if (civil) {
    declareWar(state, id, civ.id, say || (() => {}), { id: 'independence' });
    let unit = 'warriors'; for (let u = UNIT_BY_ID.warriors?.upgradesTo, n = 0; u && n < 20; u = UNIT_BY_ID[u]?.upgradesTo, n++) { if (!UNIT_BY_ID[u] || (UNIT_BY_ID[u].requires && !knows(state, id, UNIT_BY_ID[u].requires))) break; unit = u; } // the best foot soldiers the rebels' learning allows
    const raise = Math.min(REBELS.maxStrength * 2, bands) - inField; // topped up to the provinces' strength, never doubled
    if (typeof spawnArmy === 'function' && raise > 0) spawnArmy(state, id, seed.id, { [unit]: raise }, `Army of ${c.displayName}`);
  }
  return id;
}

/* ---------- Decision specials ---------- */
/** Specials added by R06. Returns true when handled. */
export function applyAdminDecisionSpecial(state, civId, d, say) {
  const civ = state.civilizations[civId]; const now = state.turn || 0;
  const owned = ownedOf(state, civId);
  switch (d.special) {
    case 'amnesty': {
      const n = owned.filter(t => t.revolt).length;
      for (const t of owned) if (t.revolt||t.revoltRisk?.owner===civId) endRevolt(state, t);
      civ.lastRevolt = now; // a grace period before anyone rises again
      if (civ.isPlayer) say?.({ kind: 'stability', text: n ? `The amnesty is accepted: ${n} revolt${n === 1 ? '' : 's'} end${n === 1 ? 's' : ''}.` : 'A general amnesty is proclaimed.', civIds: [civId], importance: 1 });
      return true;
    }
    case 'martial_law': { civ.martialLawUntil = now + (d.turns || 6); return true; }
    case 'regional_autonomy': {
      let n = 0;
      for (const t of owned) if (t.revolt||t.revoltRisk?.owner===civId&&t.revoltRisk.turns>=2) { endRevolt(state, t); t.autonomyUntil = now + 20; n++; }
      civ.lastRevolt = now;
      if (civ.isPlayer) say?.({ kind: 'stability', text: n ? `${n} province${n === 1 ? '' : 's'} accept${n === 1 ? 's' : ''} self-rule and return to order.` : 'Regional autonomy is offered, but no province is in revolt or showing serious unrest.', civIds: [civId], importance: 1 });
      return true;
    }
    default: return false;
  }
}
/** How much the AI wants an R06 decision right now (0 = not at all). */
export function aiAdminDecisionValue(state, civId, d) {
  // Only three decisions are valued here; returning early for the rest avoids scanning all 814 territories for each
  // of the ~100 decisions every AI nation scores each turn (two thirds of the AI decision cost).
  if (d.special !== 'amnesty' && d.special !== 'regional_autonomy' && d.special !== 'martial_law') return null;
  const owned = ownedOf(state, civId); const revolts = owned.filter(t => t.revolt).length;
  const civ = state.civilizations[civId];
  const risks=owned.filter(t=>!t.revolt&&t.revoltRisk?.owner===civId&&t.revoltRisk.turns>=2).length;
  if (d.special === 'amnesty') return 12*revolts+4*risks;
  if (d.special === 'regional_autonomy') return revolts+risks>=2?10*revolts+5*risks:0;
  if (d.special === 'martial_law') return (civ?.stability ?? 60) < REBELS.threshold ? 14 + 6 * revolts : 0;
  return null;
}

/* ---------- Ways to counter (for the panel) ---------- */
export const COUNTERS = {
  admin: ['Research better administration, such as Writing, Civil Service, Bureaucracy or Telegraph', 'Pass laws such as Provincial Administration or Regional Capitals', 'Choose a more centralized government', 'Appoint governors and clergy', 'Grow cities to level 3', 'Build roads and railways', 'Release distant land as vassals or colonies'],
  tax: ['Lower the tax rate', 'Research Tax Surveys, Accounting, Banking Houses or Economics', 'Enact Progressive Taxation', 'Appoint a Treasurer to the council'],
  unrest: ['Raise stability by any means', 'Proclaim Martial Law (halves the loss)'],
  rebels: ['Station troops or a garrison in the province', 'Appoint a governor there', 'Proclaim a General Amnesty', 'Proclaim Martial Law', 'Grant Regional Autonomy', 'Raise stability to 40 (every revolt ends)'],
  separatists: ['Everything that ends a revolt', 'Integrate conquered provinces (core lands never secede)', 'Raise stability above 10'],
};

/** A nation that has fallen leaves every pact, bloc and assembly; one with nobody left in it closes. Otherwise the
 *  dead would still count in votes and trade, and a defence pact would call them to war. */
export function pruneLeagues(state){
  for(const [id,g] of Object.entries(state.organisations||{})){
    const left=(g.members||[]).filter(m=>state.civilizations[m]?.alive);
    if(left.length===(g.members||[]).length)continue;
    if(!left.length){delete state.organisations[id];continue;}
    g.members=left;if(g.founder&&!left.includes(g.founder))g.founder=left[0];
  }
}
