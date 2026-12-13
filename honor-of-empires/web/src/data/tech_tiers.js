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

const splittable = (t) => !t.breakthrough && !t.repeatable && !t.locked && !NEVER_SPLIT.has(t.id);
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
    const inEra = techs.filter(t => t.era === era && !t.repeatable);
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
    t.text = `${t.text || ''} Tier I of ${ROMAN[n]}: later tiers complete the full bonus.`.trim();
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
export const ERA_NODE_SCALE = Object.freeze({ ancient: 0.79, bronze: 1.11, iron: 1.30, medieval: 1.65, renaissance: 1.92, industrial: 2.05, modern: 2.1, future: 1.35 });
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
  for (const t of techs) if (t.era === 'future' && !t.repeatable && !t.tierOf && (t.column ?? 0) >= 3) t.endgame = true;
}
