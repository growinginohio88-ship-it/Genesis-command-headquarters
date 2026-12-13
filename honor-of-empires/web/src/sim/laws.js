import { corruptionOf,corruptionDecisionValue } from './corruption.js';
import { hashString } from './util.js';
import { CORRUPTION_LAW_MODS } from '../data/corruption.js';
/**
 * R04 — Laws and decisions: capacity, gating, exclusive groups, lapsing, decision specials and AI hooks (Claude).
 * Data: data/laws_r04.js (merged into LAWS / DECISIONS in data/rules.js).
 *
 * Law capacity: base 2 + 1 per era + government + 5 milestone techs + council seats with `lawSlots`.
 * Laws already in force when a save loads are never repealed for being over capacity; new ones wait for room.
 * Enacting a law of an exclusive group replaces the others of that group (one order, one cost).
 */
import { LAWS, LAW_BY_ID, DECISIONS, DECISION_BY_ID, TECH_BY_ID, ERA_BY_ID, GOVERNMENT_BY_ID, BALANCE } from '../data/rules.js';
import { LAW_CAPACITY, LAW_CATEGORIES } from '../data/laws_r04.js';
import { unlockedGovernmentSeats } from './government_councils.js';
import { growTalent } from './great_people.js';
import { terr } from './world.js';
import { aiAdminDecisionValue } from './administration.js';
import { aiProjectValue } from './projects.js';

const knows = (state, civId, id) => !!state.research?.[civId]?.known?.includes(id);
const lawsOf = (state, civId) => state.lawsAndDecisions?.[civId]?.laws || [];

/** Law slots from filled council seats (a Speaker or Compliance Officer): whole slots, not scaled by the holder's level. */
export function councilLawSlots(state, civId) {
  const seats = state.councils?.[civId] || {};
  let n = 0;
  for (const seat of unlockedGovernmentSeats(state, civId)) {
    const gp = state.greatPeople?.[seats[seat.id]];
    if (gp?.alive !== false && gp?.civId === civId) n += seat.effects?.lawSlots || 0;
  }
  return n;
}
export function lawCapacity(state, civId) {
  const civ = state.civilizations?.[civId];
  if (!civ) return { total: 0, rows: [] };
  const rows = [
    { id: 'base', label: 'Base', value: LAW_CAPACITY.base },
    { id: 'era', label: 'Era', value: (ERA_BY_ID[civ.eraId]?.index ?? 0) * LAW_CAPACITY.perEra },
    { id: 'government', label: GOVERNMENT_BY_ID[civ.government]?.name || 'Government', value: LAW_CAPACITY.government[civ.government] || 0 },
    { id: 'techs', label: 'Legal traditions (techs)', value: LAW_CAPACITY.techs.filter(t => knows(state, civId, t)).length },
    { id: 'council', label: 'Council', value: councilLawSlots(state, civId) },
  ];
  return { total: rows.reduce((a, r) => a + r.value, 0), rows };
}

const govAllows = (law, govId) => (!law.govs || law.govs.includes(govId)) && !(law.notGovs || []).includes(govId);

/** Why a law cannot be enacted now (or true). `pending` lets the UI and AI see orders already queued this turn. */
export function canEnactLaw(state, civId, lawId, { ignoreCooldown = false } = {}) {
  const l = LAW_BY_ID[lawId];
  if (!l) return 'Unknown law';
  const civ = state.civilizations?.[civId];
  const active = lawsOf(state, civId);
  if (active.includes(lawId)) return 'Already in force';
  if (l.requires && !knows(state, civId, l.requires) && !(l.alsoBy && knows(state, civId, l.alsoBy))) return `${l.name} requires ${TECH_BY_ID[l.requires]?.name || l.requires}`;
  if (!govAllows(l, civ?.government)) return l.govs ? `Only under ${l.govs.map(g => GOVERNMENT_BY_ID[g]?.name || g).join(', ')}` : `Not under ${GOVERNMENT_BY_ID[civ?.government]?.name || 'this government'}`;
  if (l.requiresLaw && !active.includes(l.requiresLaw)) return `Requires the law ${LAW_BY_ID[l.requiresLaw]?.name}`;
  if ((l.excludes || []).some(x => active.includes(x))) return `Cannot stand beside ${(l.excludes || []).filter(x => active.includes(x)).map(x => LAW_BY_ID[x]?.name).join(', ')}`;
  const last = state.lawsAndDecisions?.[civId]?.changed?.[lawId];
  if (!ignoreCooldown && last != null && state.turn - last < LAW_CAPACITY.changeCooldown) return `Laws can change again on turn ${last + LAW_CAPACITY.changeCooldown}`;
  const replaced = l.group ? active.filter(x => LAW_BY_ID[x]?.group === l.group) : [];
  const cap = lawCapacity(state, civId).total;
  if (active.length - replaced.length + 1 > cap) return `No room for another law (${active.length}/${cap}). Repeal one, or raise capacity: new era, legal techs, government or council.`;
  return true;
}

/** Laws an enactment will replace (same exclusive group). */
export function lawsReplacedBy(state, civId, lawId) {
  const g = LAW_BY_ID[lawId]?.group;
  return g ? lawsOf(state, civId).filter(x => x !== lawId && LAW_BY_ID[x]?.group === g) : [];
}

/** Apply a toggle (called by orders.js after validation). */
export function applyLawToggle(state, civId, lawId, on) {
  const LD = state.lawsAndDecisions[civId] ??= { laws: [] };
  LD.laws ??= []; LD.changed ??= {};
  LD.changed[lawId] = state.turn;
  if (on) {
    for (const x of lawsReplacedBy(state, civId, lawId)) { LD.laws.splice(LD.laws.indexOf(x), 1); LD.changed[x] = state.turn; }
    if (!LD.laws.includes(lawId)) LD.laws.push(lawId);
  } else {
    const i = LD.laws.indexOf(lawId); if (i >= 0) LD.laws.splice(i, 1);
  }
}

/** Laws that no longer fit the government lapse (after a change of government, conquest of the capital, etc.). */
export function lapseInvalidLaws(state, civId, say) {
  const civ = state.civilizations?.[civId];
  const LD = state.lawsAndDecisions?.[civId];
  if (!civ || !LD?.laws?.length) return [];
  const gone = LD.laws.filter(id => LAW_BY_ID[id] && !govAllows(LAW_BY_ID[id], civ.government));
  if (!gone.length) return [];
  LD.laws = LD.laws.filter(id => !gone.includes(id));
  if (civ.isPlayer && say) say({ kind: 'government', text: `Under the new government these laws lapse: ${gone.map(x => LAW_BY_ID[x].name).join(', ')}.`, civIds: [civId], importance: 2 });
  return gone;
}

/* ---------- decisions ---------- */
// With a player context, expose only discovered policies. Preserve the full catalog
// for simulation/AI callers and keep previously enacted laws visible for repeal.
function discoveredPolicy(state, civId, policy) {
  if (!state || !civId) return true;
  return !policy.requires || knows(state, civId, policy.requires) || (policy.alsoBy && knows(state, civId, policy.alsoBy));
}
export function decisionsByCategory(state = null, civId = null) {
  const out = Object.fromEntries(LAW_CATEGORIES.map(c => [c, []]));
  for (const d of DECISIONS) if (!d.hidden && discoveredPolicy(state, civId, d)) (out[d.category] ??= []).push(d);
  return out;
}
export function lawsByCategory(state = null, civId = null) {
  const out = Object.fromEntries(LAW_CATEGORIES.map(c => [c, []]));
  const active = state && civId ? lawsOf(state, civId) : [];
  for (const l of LAWS) if (active.includes(l.id) || discoveredPolicy(state, civId, l)) (out[l.category] ??= []).push(l);
  return out;
}

const eraScale = (state, civId) => 1 + (ERA_BY_ID[state.civilizations?.[civId]?.eraId]?.index ?? 0) * 0.5;

/** Specials added by R04. Returns true when handled. */
export function applyR04DecisionSpecial(state, civId, d, say) {
  const civ = state.civilizations[civId], st = state.resources[civId];
  const owned = Object.values(state.territories).filter(t => t.owner === civId);
  switch (d.special) {
    case 'sell_surplus': {
      const cap = BALANCE.storeCapBase + BALANCE.storeCapPerTerritory * owned.length;
      let gold = 0;
      for (const r of ['wood', 'stone']) { const extra = Math.max(0, (st[r] || 0) - cap / 2); const sold = Math.floor(extra / 2); st[r] -= sold; gold += sold * 0.8; }
      st.gold += Math.round(gold);
      if (civ.isPlayer) say?.({ kind: 'economy', text: `Merchants buy your surplus timber and stone for ${Math.round(gold)} gold.`, civIds: [civId], importance: 1 });
      return true;
    }
    case 'fortify_frontier': {
      const border = owned.filter(t => state.cities[t.id] && !state.cities[t.id].ruins && (terr(t.id)?.adj || []).some(n => state.territories[n]?.owner && state.territories[n].owner !== civId));
      let n = 0;
      const LADDER = ['palisade', 'stone_walls', 'fortress_walls']; // walls are buildings: raise each city one rung
      for (const t of border.sort((a, b) => (b.pop || 0) - (a.pop || 0))) {
        const c = state.cities[t.id]; const have = LADDER.reduce((k, id, i) => (c.buildings || []).includes(id) ? i : k, -1);
        if (have >= LADDER.length - 1) continue;
        c.buildings = (c.buildings || []).filter(x => !LADDER.includes(x)); c.buildings.push(LADDER[have + 1]);
        c.walls = have + 2; c.wallHp = 100; if (++n >= 3) break;
      }
      if (civ.isPlayer) say?.({ kind: 'military', text: `${n} frontier cities raise stronger walls.`, civIds: [civId], importance: 1 });
      return true;
    }
    case 'talent_search': { const T = state.talent?.[civId]; if (T) T.acc = (T.acc || 0) + (d.amount || 4); growTalent(state, civId, 0); return true; }
    case 'research_grant': {
      const R = state.research[civId];
      const amount = Math.round(60 * eraScale(state, civId));
      if (R?.current) R.progress = (R.progress || 0) + amount; else st.gold += Math.round((d.cost?.gold || 0) * 0.5);
      if (civ.isPlayer) say?.({ kind: 'research', text: R?.current ? `A research grant adds ${amount} progress to ${TECH_BY_ID[R.current]?.name}.` : 'No research under way: half the grant is returned.', civIds: [civId], importance: 1 });
      return true;
    }
    case 'grand_tour': { for (const g of Object.values(state.greatPeople || {})) if (g.civId === civId && g.alive && g.role && g.role !== 'none') g.careerXp = (g.careerXp || 0) + (d.amount || 6); return true; }
    case 'integration_drive': { for (const t of owned) if ((t.integration ?? 100) < 100) t.integration = Math.min(100, (t.integration ?? 100) + (d.amount || 15)); return true; }
    case 'rebuild_lands': { for (const t of owned) { const city=state.cities?.[t.id]; if (city?.siege) continue; if (t.devastation) t.devastation=Math.max(0,t.devastation-40); if (city&&!city.ruins&&city.damage) city.damage=Math.max(0,city.damage-25); } return true; }
    default: return false;
  }
}

/* ---------- AI hooks ---------- */
/** A stable national taste for a law or decision (no RNG, nothing saved). Each nation leans towards some
 *  categories and away from others, so AI realms with the same archetype no longer converge on one law set. */
export function aiNationalTaste(state, civId, item, spread = 1) {
  const civ = state.civilizations?.[civId];
  const key = civ?.rosterId || civ?.nationId || civ?.displayName || civId;
  const cat = (hashString(`${key}|cat|${item?.category || 'misc'}`) % 1000) / 1000;
  const own = (hashString(`${key}|item|${item?.id}`) % 1000) / 1000;
  return 1 + spread * ((cat - 0.5) * 0.5 + (own - 0.5) * 0.3);
}
/** Which nations are at war, computed once per turn and diplomacy table: aiValueOfEffects runs for every law and
 *  decision of every AI nation, and rescanning the whole diplomacy table each time was a large share of a turn. */
const WAR_CACHE = new WeakMap();
function atWarCached(state, civId) {
  const dip = state.diplomacy || {};
  let c = WAR_CACHE.get(dip);
  if (!c || c.turn !== state.turn) {
    const set = new Set();
    for (const [k, r] of Object.entries(dip)) if (r?.status === 'war') for (const x of k.split('|')) set.add(x);
    c = { turn: state.turn, set }; WAR_CACHE.set(dip, c);
  }
  return c.set.has(civId);
}
/** How much a nation of this archetype and situation values an effect bundle. Positive = wanted. */
function aiWeights(state, civId) {
  const civ = state.civilizations[civId];
  const arch = civ?.aiArchetype || 'balanced';
  const stab = civ?.stability ?? 60;
  const atWar = atWarCached(state, civId);
  const corr = corruptionOf(state, civId);
  const W = {
    corruptionResistance: corr>=25?1.3:corr>=12?.65:.15,
    stability: stab < 45 ? 2.2 : stab < 65 ? 1.2 : 0.5, goldPct: arch === 'economic' ? 1.3 : 0.9, tradePct: arch === 'economic' ? 0.8 : 0.5,
    researchPct: arch === 'scientific' || arch === 'expansionist' ? 1.2 : 0.8, attackPct: arch === 'militaristic' || atWar ? 1.3 : 0.5, defensePct: atWar ? 1.1 : 0.5,
    manpowerPct: arch === 'militaristic' || atWar ? 0.7 : 0.3, foodPct: 0.6, growthPct: 0.7, influence: 8, integration: 3, adminCapacity: 1.5, taxTolerance: 0.4,
    buildSpeed: 0.6, conversion: arch === 'religious' ? 60 : 20, gpTalent: 6, clergyPosts: arch === 'religious' ? 4 : 2, upkeepPct: -0.6, warExhaustionPct: atWar ? -0.6 : -0.15,
    stonePct: 0.4, woodPct: 0.3, navalPct: 0.4, airPct: 0.4, siegePct: 0.3, leviesPct: 0.2, spacePct: 0.4, colonialPct: 0.4, disasterPct: -0.3, mountedCostPct: -0.3, coastalFoodPct: 0.4, piracyPct: -0.2, fuelPct: -0.4,
  };
  return W;
}
// The weights depend only on the nation's situation, so they are built once per nation and turn rather than for
// each of the ~220 laws and decisions the AI scores.
let WEIGHT_CACHE = null;
export function aiValueOfEffects(state, civId, effects = {}) {
  const civ = state.civilizations[civId];
  const c = WEIGHT_CACHE;
  let W;
  if (c && c.state === state && c.civId === civId && c.turn === state.turn && c.stab === civ?.stability && c.arch === civ?.aiArchetype) W = c.W;
  else { W = aiWeights(state, civId); WEIGHT_CACHE = { state, civId, turn: state.turn, stab: civ?.stability, arch: civ?.aiArchetype, W }; }
  let v = 0;
  for (const [k, x] of Object.entries(effects || {})) if (typeof x === 'number') v += x * (W[k] ?? 0.3);
  return v;
}

/** AI law choice for this turn: { lawId, on } or null. Used by the turn system for AI nations (R11 may call it from ai.js). */
export function aiLawChoice(state, civId) {
  const civ = state.civilizations[civId];
  if (!civ || civ.isPlayer || civ.isTribe) return null;
  const inf = state.resources?.[civId]?.influence ?? 0;
  if (inf < 60) return null;
  const active = lawsOf(state, civId);
  // drop a law that has become a net harm (for example a stability cost while unrest is high)
  const worst = active.map(id => ({ id, v: aiValueOfEffects(state, civId, {...LAW_BY_ID[id]?.effects,corruptionResistance:(LAW_BY_ID[id]?.effects?.corruptionResistance||0)+(CORRUPTION_LAW_MODS[id]||0)}) })).sort((a, b) => a.v - b.v)[0];
  if (worst && worst.v < -6 && canRepeal(state, civId, worst.id)) return { lawId: worst.id, on: false };
  let best = null;
  for (const l of LAWS) {
    if (active.includes(l.id)) continue;
    if (canEnactLaw(state, civId, l.id) !== true) continue;
    const v = aiValueOfEffects(state, civId, {...l.effects,corruptionResistance:(l.effects?.corruptionResistance||0)+(CORRUPTION_LAW_MODS[l.id]||0)}) - lawsReplacedBy(state, civId, l.id).reduce((a, x) => a + aiValueOfEffects(state, civId, {...LAW_BY_ID[x]?.effects,corruptionResistance:(LAW_BY_ID[x]?.effects?.corruptionResistance||0)+(CORRUPTION_LAW_MODS[x]||0)}), 0);
    const tv = v > 0 ? v * aiNationalTaste(state, civId, l) : v;
    if (tv > 4 && (!best || tv > best.v)) best = { lawId: l.id, on: true, v: tv };
  }
  return best ? { lawId: best.lawId, on: true } : null;
}
function canRepeal(state, civId, lawId) {
  const last = state.lawsAndDecisions?.[civId]?.changed?.[lawId];
  return !(last != null && state.turn - last < LAW_CAPACITY.changeCooldown);
}

/** AI decision choice: spend surpluses on the most valuable decision it can afford, at most one a turn. */
export function aiDecisionChoice(state, civId, affordable) {
  const civ = state.civilizations[civId];
  if (!civ || civ.isPlayer || civ.isTribe) return null;
  const st = state.resources?.[civId] || {};
  const LD = state.lawsAndDecisions?.[civId] || {};
  const candidates = [];
  for (const d of DECISIONS) {
    if (d.hidden || d.adoptWays || d.deterrent || d.levies || !d.category) continue;
    if (d.requires && !knows(state, civId, d.requires)) continue;
    const last = LD.lastUsed?.[d.id]; if (last != null && state.turn - last < d.cooldown) continue;
    if ((LD.active || []).some(a => a.id === d.id && a.until > state.turn)) continue;
    let v = aiValueOfEffects(state, civId, d.effects) * (d.turns ? Math.min(1.5, d.turns / 8) : 1);
    if (d.special === 'sell_surplus') v = (st.wood || 0) + (st.stone || 0) > 600 ? 25 : 0;
    if (d.special === 'rebuild_lands') v = Object.values(state.territories).filter(t => t.owner === civId && (t.devastation || 0) > 20).length * 6;
    if (d.special === 'integration_drive') v = Object.values(state.territories).filter(t => t.owner === civId && (t.integration ?? 100) < 70).length * 4;
    if (d.special === 'research_grant') v = (st.gold || 0) > 1500 ? 30 : 0;
    if (d.special === 'currency_reform') v = (civ.inflation || 0) >= 12 ? civ.inflation : 0; // R06b
    if (d.special === 'debt_consolidation') v = (civ.debt?.owed || 0) > 300 ? 15 : 0;
    if (d.special === 'talent_search') v = 6;
    if (d.special === 'reduce_war_exhaustion') v += Math.min(civ.warExhaustion||0,d.amount||15)*((civ.warExhaustion||0)>=30?1.2:0.3);
    const pv = aiProjectValue(state, civId, d, v); if (pv != null) v = pv; // R04b: great works and old-resource drives
    const av = aiAdminDecisionValue(state, civId, d); // R06: amnesty, martial law and autonomy answer revolts
    if (av != null) v = d.special === 'amnesty' ? Math.max(v, av) : av;
    const integrity=corruptionDecisionValue(state,civId,d);if(integrity!==null)v=integrity;
    if (d.instant?.gold) v += (st.gold || 0) < 200 ? 18 : 2;
    // spend what is piling up: decisions paid in plentiful resources are cheaper in the AI's eyes
    const strain = Object.entries(d.cost || {}).reduce((a, [r, c]) => a + c / Math.max(1, st[r] || 0), 0);
    v -= strain * 10;
    if (v > 0) v *= aiNationalTaste(state, civId, d, 0.6);
    if (v > 8) candidates.push({ d, v });
  }
  // Value first, full order validation only for the best candidates: same pick as validating every decision,
  // at a fraction of the cost (the probe was about a fifth of a whole AI turn).
  candidates.sort((a, b) => b.v - a.v);
  for (const c of candidates) if (!affordable || affordable(c.d) === true) return { decisionId: c.d.id };
  return null;
}
