/**
 * A still world: while nothing changes, an answer about it worked out once can be kept. Frozen states (the screens, the
 * computer nations' planning view) are still for good. Inside a turn, code that only reads, or that writes nothing the
 * kept answers depend on, opens a scope with withStillWorld. Everywhere else every question is answered afresh.
 */
const FROZEN = new WeakMap();
let SCOPE = null;
export function withStillWorld(state, fn) {
  if (SCOPE?.state === state || Object.isFrozen(state)) return fn();
  const prev = SCOPE; SCOPE = { state, memo: new Map() };
  try { return fn(); } finally { SCOPE = prev; }
}
function memoOf(state) {
  if (SCOPE?.state === state) return SCOPE.memo;
  if (!Object.isFrozen(state)) return null;
  let m = FROZEN.get(state); if (!m) FROZEN.set(state, m = new Map()); return m;
}
export const isStill = state => SCOPE?.state === state || Object.isFrozen(state);
export function stillMemo(state, key, make) {
  const m = memoOf(state); if (!m) return make();
  if (m.has(key)) return m.get(key);
  const v = make(); m.set(key, v); return v;
}
/** Who owns what, built once: { land, cities, armies, people } as Map of nation to list; null when the world may change. */
export function ownership(state) {
  if (!isStill(state)) return null;
  return stillMemo(state, 'ownership', () => {
    const index = { land: new Map(), cities: new Map(), armies: new Map(), people: new Map() };
    const add = (map, id, item) => { if (!id) return; const l = map.get(id); if (l) l.push(item); else map.set(id, [item]); };
    for (const t of Object.values(state.territories || {})) add(index.land, t.owner, t);
    for (const c of Object.values(state.cities || {})) add(index.cities, state.territories?.[c.territoryId]?.owner, c);
    for (const a of Object.values(state.armies || {})) add(index.armies, a.owner, a);
    for (const g of Object.values(state.greatPeople || {})) add(index.people, g.civId, g);
    return index;
  });
}
/** Every nation's ties, read from the relations once: { war, partner, overlord } as Map; null when the world may change. */
export function ties(state) {
  if (!isStill(state)) return null;
  return stillMemo(state, 'ties', () => {
    const war = new Map(), partner = new Map(), overlord = new Map();
    for (const k in state.diplomacy || {}) {
      const r = state.diplomacy[k]; if (r.status !== 'war' && r.status !== 'alliance' && !r.trade && !r.overlord) continue;
      const i = k.indexOf('|'), a = k.slice(0, i), b = k.slice(i + 1);
      if (r.status === 'war') { if (!war.has(a)) war.set(a, new Set()); if (!war.has(b)) war.set(b, new Set()); war.get(a).add(b); war.get(b).add(a); }
      if (r.trade || r.status === 'alliance') { partner.set(a, (partner.get(a) || 0) + 1); partner.set(b, (partner.get(b) || 0) + 1); }
      if (r.overlord) overlord.set(r.overlord === a ? b : a, r.overlord);
    }
    return { war, partner, overlord };
  });
}
