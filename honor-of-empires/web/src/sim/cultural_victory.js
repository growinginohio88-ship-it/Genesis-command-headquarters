import { WONDERS } from '../data/wonders.js';

/**
 * Wonder & Legacy (CEO, 2 January 2027): hold two thirds of every World Wonder this world can have, and earn new Legacy.
 * A Wonder counts for whoever holds it, however it was won: built, conquered, bought, ceded in a treaty, standing in a
 * vassal's land, or pledged by a friendly nation in a Heritage Accord.
 */
export const LEGACY_SCORE_TARGET = 2000, WONDER_SHARE = 2 / 3;
/** A friendly nation pledges its Wonders to one other nation, until they fall out. */
export const HERITAGE = { cost: { influence: 60 }, opinion: 60, keep: 20 };
/** Every World Wonder that stands or can still be built; those lost to history before the campaign are gone. */
export const wondersPossible = state => WONDERS.filter(w => state.wonders?.lost?.[w.id] == null).length;

/** civId → { own, vassals, pledged, total }: whose victory each standing Wonder serves. */
export function wonderHoldings(state) {
  const out = new Map(), row = id => out.get(id) || out.set(id, { own: 0, vassals: 0, pledged: 0, total: 0 }).get(id);
  const standing = Object.values(state.wonders?.built || {}).filter(w => w?.owner); if (!standing.length) return out;
  const lord = new Map(), friend = new Map(), holders = new Set(standing.map(w => w.owner));
  for (const k in state.diplomacy || {}) { const r = state.diplomacy[k]; if (!r.overlord && !r.heritage) continue; const [a, b] = k.split('|');
    for (const [x, y] of [[a, b], [b, a]]) if (holders.has(x)) { if (r.overlord === y && state.civilizations?.[y]?.alive) lord.set(x, y); if (r.heritage === y && r.status !== 'war' && state.civilizations?.[y]?.alive) friend.set(x, y); } }
  for (const w of standing) { const to = lord.get(w.owner) ?? friend.get(w.owner) ?? w.owner, r = row(to); r.total++; r[to === w.owner ? 'own' : lord.has(w.owner) ? 'vassals' : 'pledged']++; }
  return out;
}
/** Each accord a nation already holds makes the next one dearer. */
export const heritageCost = (state, civId) => ({ influence: HERITAGE.cost.influence * (1 + Object.values(state.diplomacy || {}).filter(r => r.heritage === civId).length) });
/** Does this nation's own soil hold a Wonder? */
export const hasWonder = (state, civId) => Object.values(state.wonders?.built || {}).some(w => w.owner === civId);
/** Who already counts this nation's Wonders, if anyone. */
export const heritageOf = (state, civId) => { for (const k in state.diplomacy || {}) { const r = state.diplomacy[k]; if (r.heritage && r.heritage !== civId && k.split('|').includes(civId)) return r.heritage; } return null; };
/** War ends a Heritage Accord, and so does lost friendship. */
export function reviewAccords(state, opinionOf, say) {
  for (const k in state.diplomacy || {}) { const r = state.diplomacy[k]; if (!r.heritage) continue; const [a, b] = k.split('|'), to = r.heritage, from = to === a ? b : a;
    const A = state.civilizations[to], B = state.civilizations[from];
    if (A?.alive && B?.alive && r.status !== 'war' && opinionOf(state, from, to) >= HERITAGE.keep) continue;
    delete r.heritage; if (A?.alive && B?.alive) say?.('diplomacy', `${B.displayName} end their Heritage Accord with ${A.displayName}.`, [to, from], 2); }
}

export function culturalTargets(state, civId, scale = 1) {
  const start = Math.max(0, state.civilizations?.[civId]?.victoryStart?.legacy || 0), possible = wondersPossible(state);
  // Late worlds earn Legacy much faster, so a campaign that opens in the Modern or Future age asks for more of it.
  const late = state.settings?.gameLength === 'short' ? .5 : ({ modern: 1, future: 1.25 })[state.settings?.startEra] || .5;
  const gain = Math.ceil(Math.max(LEGACY_SCORE_TARGET, start * late) * scale / 100) * 100;
  return { legacyStart: start, legacyGain: gain, legacyGoal: start + gain, possible, wonderGoal: Math.ceil(possible * WONDER_SHARE - 1e-9), available: possible > 0 && state.settings?.wondersEnabled !== false };
}
/** Who this nation would have to win over, conquer, or buy out: every Wonder and who holds it now. */
export const wonderLedger = state => WONDERS.filter(w => state.wonders?.lost?.[w.id] == null).map(w => ({ id: w.id, name: w.name, owner: state.wonders?.built?.[w.id]?.owner || null, territoryId: state.wonders?.built?.[w.id]?.territoryId || null }));
