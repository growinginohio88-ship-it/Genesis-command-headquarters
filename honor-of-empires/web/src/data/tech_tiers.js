/**
 * Tech tiers (Tech pacing plan, 13 Dec 2026): eras grow from ~35–48 techs to 50–120 research nodes by splitting
 * existing technologies into Tiers I / II / III rather than inventing new ones.
 *  - Tier I keeps the original id, name, unlocks and special flags; Tiers II and III are `<id>_2` / `<id>_3`.
 *  - The original bonus is shared between the tiers (50/50 or 40/30/30), so a fully researched line gives the same total.
 *  - Splits grow era by era: Ancient barely splits, Modern and Future split nearly every technology.
 *  - Breakthroughs never split, and an era's breakthrough can always be reached from Tier I and II nodes alone,
 *    so Tier III stays optional breadth that can be finished (at its own era's cost) in later eras.
 * Every per-node cost is set by applyNodeCosts, calibrated so a typical nation finishes a node in ~2.5 turns.
 */

/** Research nodes per era after splitting (Future: before the endless Future Tech). */
export const ERA_NODE_TARGET = Object.freeze({ ancient: 50, bronze: 60, iron: 70, medieval: 80, renaissance: 90, industrial: 100, modern: 110, future: 120 });
/** Nodes of its own era an era breakthrough needs known first. ~2.5 turns a node → Ancient ~110 turns, Modern ~150. */
export const ERA_REQUIRED_NODES = Object.freeze({ ancient: 44, bronze: 50, iron: 52, medieval: 54, renaissance: 56, industrial: 58, modern: 60 });
/** How a tech's numeric effects are shared between its tiers. */
export const TIER_SPLIT = Object.freeze({ 2: [0.5, 0.5], 3: [0.4, 0.3, 0.3] });
const ROMAN = ['', 'I', 'II', 'III'];
/** Techs that never split: free starting techs and anything without a normal cost. */
const NEVER_SPLIT = new Set(['pottery', 'sailing_coastal']);

const splittable = (t) => !t.breakthrough && !t.repeatable && !t.locked && !t.doctrine && !NEVER_SPLIT.has(t.id);
const numericEffects = (t) => Object.entries(t.effects || {}).filter(([, v]) => typeof v === 'number' && v !== 0);
const scaleEffects = (effects, share) => {
  const out = {};
  for (const [k, v] of Object.entries(effects || {})) if (typeof v === 'number') out[k] = Math.round(v * share * 1000) / 1000;
  return out;
};

/** How many tiers each tech of an era gets, so the era reaches its node target. Deterministic: bonus-rich techs split first,
 *  then cheaper (earlier) techs; a tech only gets Tier III after every candidate has Tier II. */
export function planTiers(techs) {
  const plan = {};
  for (const era of Object.keys(ERA_NODE_TARGET)) {
    const inEra = techs.filter(t => t.era === era && !t.repeatable && !t.doctrine);
    let extra = ERA_NODE_TARGET[era] - inEra.length;
    const cand = inEra.filter(splittable).sort((a, b) => numericEffects(b).length - numericEffects(a).length || (a.column ?? 0) - (b.column ?? 0) || a.id.localeCompare(b.id));
    for (const t of inEra) plan[t.id] = 1;
    for (const level of [2, 3]) for (const t of cand) { if (extra <= 0) break; if (plan[t.id] === level - 1) { plan[t.id] = level; extra--; } }
  }
  return plan;
}

/** Split techs into tiers in place: shrink Tier I's effects and append the Tier II/III nodes. Returns the new nodes. */
export function applyTiers(techs, effectText = () => '') {
  const plan = planTiers(techs);
  const added = [];
  for (const t of [...techs]) {
    const n = plan[t.id] || 1;
    if (n < 2) continue;
    const split = TIER_SPLIT[n];
    const full = { ...(t.effects || {}) };
    const hasNumeric = numericEffects(t).length > 0;
    t.tier = 1; t.tiers = n;
    t.effects = hasNumeric ? { ...full, ...scaleEffects(full, split[0]) } : full;
    // Retain the full-line description for reference, but report the actual Tier I effect.
    t.fullLineText = t.text || '';
    const actual = effectText(t.effects);
    const say = String(hasNumeric ? (actual || 'Initial research') : t.fullLineText).replace(/\.+$/, '');
    t.text = `${say}. Tier I of ${ROMAN[n]}: everything it opens is open now, and the next tiers add to it.${hasNumeric && (t.doomsday || t.counter) ? ' ' + t.fullLineText : ''}`;
    let prev = t.id;
    for (let k = 2; k <= n; k++) {
      // a tech that only unlocks something still gets later tiers: a small research return for mastering it
      const effects = hasNumeric ? scaleEffects(full, split[k - 1]) : { researchPct: 1 };
      const node = { id: `${t.id}_${k}`, name: `${t.name} ${ROMAN[k]}`, era: t.era, branch: t.branch, cost: 0, requires: [prev], effects, tierOf: t.id, tier: k, tiers: n, column: (t.column ?? 0) + k - 1 };
      node.text = `${(effectText(effects) || 'Mastery').replace(/^./, c => c.toUpperCase())}. Tier ${ROMAN[k]} of ${t.name}.`;
      added.push(node); prev = node.id;
    }
  }
  techs.push(...added);
  return added;
}

/** Base research cost of one node in each era, paired with researchPointsPerTurn: at investment quality 1.0 a nation
 *  earns ERA_BASE_COST/5 × era calibration a turn. Seeded campaigns measure a typical nation at quality ~1.45
 *  (research ratio ~1.7), so a node costs 3.6 quality-1.0 turns: ~2.5 turns typical, ~1.5 fully invested. */
export const NODE_TURNS = 3.6;
/** Typical research quality a nation reaches in each era (seeded campaigns, Dec 2026): later eras start with more
 *  research buildings, so a typical nation earns more per turn. The neglect floor is half of this. */
export const ERA_TYPICAL_QUALITY = Object.freeze({ ancient: 1.22, bronze: 1.46, iron: 1.64, medieval: 1.84, renaissance: 1.96, industrial: 2.13, modern: 2.2, future: 2.2 });
/** Per-era node cost scale measured against those campaigns, so typical play lands on the era turn targets. */
export const ERA_NODE_SCALE = Object.freeze({ ancient: 0.5, bronze: 0.8, iron: 1.1, /* 27 Dec 2026: the first ages have the fewest choices, so they pass the quickest */ medieval: 1.65, renaissance: 1.92, industrial: 2.05, modern: 2.1, future: 1.35 });
/** Per-era research normalisation used by researchPointsPerTurn (kept here so costs and income share one table). */
export const ERA_RP_CALIBRATION = Object.freeze({ bronze: 0.82, industrial: 0.82, modern: 0.82, renaissance: 0.95 });
export const NODE_COLUMN_STEP = 0.10;
export const NODE_COLUMN_CAP = 0.30;
export const TIER3_MULT = 1.15;
export const BREAKTHROUGH_NODES = 2;
/** The road into the Future is a moderate wall: the Modern breakthrough costs this many nodes. */
export const MODERN_WALL_NODES = 2.5;
export function applyNodeCosts(techs, eraBaseCost, eraCalibration) {
  for (const t of techs) {
    if (t.repeatable || NEVER_SPLIT.has(t.id) && t.cost === 0) continue;
    const base = (eraBaseCost[t.era] ?? 1000) / 5 * (eraCalibration[t.era] ?? 1) * NODE_TURNS * (ERA_NODE_SCALE[t.era] ?? 1);
    const col = 1 + Math.min(NODE_COLUMN_CAP, NODE_COLUMN_STEP * (t.column ?? 0));
    const mult = t.breakthrough ? (t.era === 'modern' ? MODERN_WALL_NODES : BREAKTHROUGH_NODES) : t.tier === 3 ? TIER3_MULT : 1;
    t.cost = Math.max(5, Math.round(base * col * mult));
  }
}

export const TECH_TIERS_VERSION = 1;
/** Old saves: a known tech that is now split also counts its new tiers as known, so nobody loses a bonus. */
export function withTierNodes(known, techById) {
  const out = new Set(known);
  for (const id of known) {
    const t = techById[id];
    if (t?.tiers > 1 && t.tier === 1) for (let k = 2; k <= t.tiers; k++) out.add(`${id}_${k}`);
  }
  return [...out];
}

/** The Future is endless but its endgame is hard to reach: the deepest Future technologies (column 3+, e.g. Hyperspace
 *  Navigation, Dyson Swarm, Vacuum Energy) need this many Future nodes known first. Future Tech follows Hyperspace. */
export const FUTURE_ENDGAME_NODES = 80;
export function markEndgame(techs) {
  const finalTechs = new Set(['hyperspace_navigation','dyson_swarm','vacuum_energy','void_dreadnoughts','mind_uploading']);
  // Gate the actual endgame, not every deep prerequisite and defensive counter.
  for (const t of techs) if (finalTechs.has(t.id)) t.endgame = true;
}

/* ---------- Doctrine forks (Tech pacing plan, decisions 13 Dec 2026) ----------
 * Each group offers 2–3 doctrines for an age of war. Choosing one never locks a nation out of the others: every
 * doctrine stays researchable, but each one after the first in its group costs DOCTRINE_EXTRA_MULT more, so a nation's
 * first pick defines its way of war. Doctrines are optional breadth: they count toward the era like any node. */
export const DOCTRINE_EXTRA_MULT = 1.5;
const D = (id, name, effects) => ({ id, name, effects });
export const DOCTRINE_GROUPS = [
  { id: 'bronze_warfare', name: 'Bronze Age Warfare', era: 'bronze', branch: 'military', requires: ['bronze_casting'], options: [
    D('doctrine_horde', 'Horde Tactics', { role_lightcav: 8, manpowerPct: 5 }),
    D('doctrine_phalanx', 'Phalanx Doctrine', { role_spear: 8, defensePct: 4 }),
    D('doctrine_cavalry_masters', 'Cavalry Masters', { role_cav: 8, attackPct: 3 }) ] },
  { id: 'iron_warfare', name: 'Iron Age Warfare', era: 'iron', branch: 'military', requires: ['iron_swords'], options: [
    D('doctrine_legions', 'Legionary Doctrine', { role_inf: 8, manpowerPct: 5 }),
    D('doctrine_horse_archers', 'Horse Archer Hosts', { role_lightcav: 8, role_ranged: 4 }),
    D('doctrine_siege_masters', 'Siege Masters', { role_siege: 10, siegePct: 5 }) ] },
  { id: 'revolutionary_warfare', name: 'Revolutionary Warfare', era: 'industrial', branch: 'military', requires: ['rifling'], options: [
    D('doctrine_levee_en_masse', 'Levée en Masse', { manpowerPct: 12, upkeepPct: -5 }),
    D('doctrine_professional_army', 'Professional Army', { attackPct: 5, defensePct: 5 }),
    D('doctrine_skirmishers', 'Light Infantry & Skirmishers', { role_ranged: 8, role_lightcav: 5 }) ] },
  { id: 'great_war', name: 'The Great War', era: 'industrial', branch: 'military', requires: ['machine_guns'], options: [
    D('doctrine_defence_in_depth', 'Defense in Depth', { defensePct: 10 }),
    D('doctrine_combined_offensive', 'Combined Arms Offensive', { attackPct: 6, role_art: 6 }),
    D('doctrine_total_mobilisation', 'Total Mobilization', { manpowerPct: 12, warExhaustionPct: -10 }) ] },
  { id: 'second_world_war', name: 'The Second World War', era: 'industrial', branch: 'military', requires: ['mechanized_warfare'], options: [
    D('doctrine_blitzkrieg', 'Blitzkrieg', { role_armor: 10, attackPct: 4 }),
    D('doctrine_deep_battle', 'Deep Battle', { manpowerPct: 10, role_art: 6 }),
    D('doctrine_air_sea_supremacy', 'Air-Sea Supremacy', { airPct: 8, navalPct: 8 }) ] },
  { id: 'future_warfare', name: 'Future Warfare', era: 'future', branch: 'military', requires: ['drone_warfare'], options: [
    D('doctrine_machine_legions', 'Machine Legions', { role_armor: 8, upkeepPct: -10 }),
    D('doctrine_orbital_supremacy', 'Orbital Supremacy', { spacePct: 10, airPct: 8 }),
    D('doctrine_network_warfare', 'Network-Centric Warfare', { attackPct: 6, defensePct: 6 }) ] },
  { id: 'future_society', name: 'Future Society', era: 'future', branch: 'culture', requires: ['neural_networks'], options: [
    D('doctrine_post_human', 'Post-Human Ascension', { researchPct: 6, stability: 2 }),
    D('doctrine_expansion_mandate', 'Expansion Mandate', { spacePct: 8, growthPct: 5 }),
    D('doctrine_harmony_compact', 'Harmony Compact', { stability: 5, influence: 0.5 }) ] },
];
export const DOCTRINE_GROUP_OF = Object.fromEntries(DOCTRINE_GROUPS.flatMap(g => g.options.map(o => [o.id, g])));
// First researched doctrine is primary. Later studies remain available and give limited secondary expertise.
export const SECONDARY_DOCTRINE_SHARE = 0.25;
const _doctrineTotals = new WeakMap(); // per `known` array, rebuilt when it grows
function doctrineTotals(known) {
  const hit = _doctrineTotals.get(known); if (hit?.n === known.length) return hit.result;
  const result = {}, seen = new Set();
  for (const id of new Set(known || [])) {
    const g = DOCTRINE_GROUP_OF[id]; if (!g) continue;
    const share = seen.has(g.id) ? SECONDARY_DOCTRINE_SHARE : 1;
    seen.add(g.id);
    const option = g.options.find(o => o.id === id);
    for (const [key, value] of Object.entries(option.effects)) result[key] = (result[key] || 0) + value * share;
  }
  _doctrineTotals.set(known, { n: known.length, result }); return result;
}
export function researchDoctrineEffects(known, legacy = {}) {
  const result = known ? { ...doctrineTotals(known) } : {};
  // The separately equipped operational doctrine already contributes its full effect.
  // Apply only the incremental same-direction research benefit, not two copies of it.
  for (const [key, value] of Object.entries(result)) if (Math.sign(legacy[key]) === Math.sign(value)) result[key] = Math.sign(value) * Math.max(0, Math.abs(value) - Math.abs(legacy[key]));
  return result;
}
/** Doctrine techs, ready to join the tree (costed later with every other node). */
export function doctrineTechs(effectText = () => '') {
  return DOCTRINE_GROUPS.flatMap(g => g.options.map(o => ({
    id: o.id, name: o.name, era: g.era, branch: g.branch, cost: 0, requires: [...g.requires], effects: { ...o.effects },
    doctrine: g.id, column: 1, iconOf: g.requires[0],
    text: `${effectText(o.effects).replace(/^./, c => c.toUpperCase())}. Doctrine of ${g.name}: your first doctrine here sets your way of war; the others stay open at ${Math.round((DOCTRINE_EXTRA_MULT - 1) * 100)}% more research and grant ${Math.round(SECONDARY_DOCTRINE_SHARE * 100)}% secondary effects.`,
  })));
}

/* ---------- Requirement webs ----------
 *  - Cross-lane links: Tier II of a deeper technology (column 1+) also needs Tier I of a technology in another lane of
 *    its era, so a nation cannot race down a single lane.
 *  - Infrastructure: Tier III of a technology that unlocks a building needs one of those buildings in the realm.
 *    Tier III is always optional (breakthroughs are reachable from Tier I/II), so this never blocks an era.
 *  - Soft gate: owning that building, or having the law the technology unlocks enacted, makes Tier II INFRA_DISCOUNT cheaper.
 *  - Mastery perk: knowing Tier III makes that building MASTERY_BUILD_DISCOUNT cheaper to build. */
export const INFRA_DISCOUNT = 0.25;
export const MASTERY_BUILD_DISCOUNT = 0.25;
// Cross-lane dependencies follow existing prerequisites, related effects, and supporting disciplines.
const SUPPORT_LANES = { economy: ['industry','science','culture','naval','military'], industry: ['science','economy','military','naval','culture'], science: ['culture','industry','economy','naval','military'], military: ['industry','science','economy','naval','culture'], naval: ['industry','science','economy','military','culture'], culture: ['science','economy','industry','military','naval'] };
function ancestorsOf(base, byId) {
  const ancestors = new Set();
  const visit = id => { if (ancestors.has(id)) return; ancestors.add(id); for (const r of byId[id]?.requires || []) visit(r); };
  for (const id of base.requires) visit(id);
  return ancestors;
}
function crossLaneScore(base, candidate, ancestors) {
  const overlap = Object.keys(base.effects || {}).filter(k => candidate.effects?.[k] != null).length;
  const shared = candidate.requires.filter(id => ancestors.has(id)).length;
  const lane = (SUPPORT_LANES[base.branch] || []).indexOf(candidate.branch);
  return (ancestors.has(candidate.id) ? 100 : 0) + overlap * 12 + shared * 5 + (lane < 0 ? 0 : 5 - lane) + (candidate.column ?? 0) * 0.1;
}
export function applyWebs(techs, buildings, laws) {
  const byId = Object.fromEntries(techs.map(t => [t.id, t]));
  const buildingOf = {}, lawOf = {};
  for (const b of buildings) if (b.requires && !b.coastal && !b.wonder && byId[b.requires] && !buildingOf[b.requires]) buildingOf[b.requires] = b.id;
  for (const l of laws) if (l.requires && byId[l.requires] && !lawOf[l.requires]) lawOf[l.requires] = l.id;
  const anchors = techs.filter(t => !t.tierOf && !t.breakthrough && !t.repeatable && !t.locked && !t.doctrine && !t.endgame && t.cost > 0);
  for (const node of techs.filter(t => t.tierOf)) {
    const base = byId[node.tierOf];
    if (node.tier === 2) {
      if (buildingOf[base.id]) node.infraBuilding = buildingOf[base.id];
      if (lawOf[base.id]) node.infraLaw = lawOf[base.id];
      if ((base.column ?? 0) >= 1) {
        const cand = anchors.filter(a => a.era === base.era && a.branch !== base.branch && (a.column ?? 0) <= (base.column ?? 0) - 1).sort((a, b) => a.id.localeCompare(b.id));
        if (cand.length) { const line = ancestorsOf(base, byId), score = new Map(cand.map(c => [c, crossLaneScore(base, c, line)])); const partner = cand.sort((a,b) => score.get(b) - score.get(a) || a.id.localeCompare(b.id))[0]; node.requires = [...node.requires, partner.id]; node.crossLink = partner.id; }
      }
    }
    if (node.tier === 3 && buildingOf[base.id]) { node.needsBuilding = buildingOf[base.id]; node.masteryBuilding = buildingOf[base.id]; }
  }
}
