/**
 * R07 — Multi-faith provinces. territory.faiths holds shares (0..1, summing to 1); territory.faith stays the
 * majority so all older code keeps working. Saves without shares are read as 100% of territory.faith and
 * migrated the first time a share moves.
 */
import { SHARES } from '../data/religion_r07.js';
import { FAITH_BY_ID } from '../data/faiths.js';

const round3 = (x) => Math.round(x * 1000) / 1000;

/** Shares of a province (never writes). */
export function faithShares(t) {
  if (t?.faiths && Object.keys(t.faiths).length) return t.faiths;
  return t?.faith ? { [t.faith]: 1 } : {};
}
export const shareOf = (t, fid) => faithShares(t)[fid] || 0;
export function majorityOf(shares) {
  let best = null, v = -1;
  for (const [f, s] of Object.entries(shares)) if (s > v || (s === v && f < best)) { best = f; v = s; }
  return best;
}
/** Bring shares in line when older code set territory.faith directly (a holy site, a conquest, an inquisition). */
export function syncShares(t) {
  if (!t?.faiths) return;
  if (!t.faith) { delete t.faiths; return; }
  if (majorityOf(t.faiths) !== t.faith) {
    const top = Math.max(...Object.values(t.faiths), 0);
    t.faiths[t.faith] = round3(Math.min(1, top + 0.05));
    normalise(t);
  }
}
function normalise(t) {
  let sum = 0; for (const v of Object.values(t.faiths)) sum += v;
  for (const [f, v] of Object.entries(t.faiths)) { const n = v / (sum || 1); if (n < SHARES.minShare) delete t.faiths[f]; else t.faiths[f] = round3(n); }
  sum = 0; for (const v of Object.values(t.faiths)) sum += v;
  for (const f of Object.keys(t.faiths)) t.faiths[f] = round3(t.faiths[f] / (sum || 1));
  const maj = majorityOf(t.faiths);
  if (maj) t.faith = maj;
  if (Object.keys(t.faiths).length === 1) delete t.faiths; // a single faith needs no map
}
/** Move `amount` of a province's people to `fid`, taken evenly from the others. Returns true if the majority changed. */
export function shiftFaith(t, fid, amount) {
  if (!t || !fid || amount <= 0) return false;
  const before = t.faith;
  t.faiths = { ...faithShares(t) };
  const others = Object.keys(t.faiths).filter(f => f !== fid);
  const pool = others.reduce((a, f) => a + t.faiths[f], 0);
  const move = Math.min(amount, pool);
  if (move <= 0) { t.faith = fid; delete t.faiths; return before !== fid; }
  for (const f of others) t.faiths[f] -= move * (t.faiths[f] / pool);
  t.faiths[fid] = (t.faiths[fid] || 0) + move;
  normalise(t);
  return before !== t.faith;
}
/** Set a province wholly to one faith (a newly founded holy site). */
export function setFaithWhole(t, fid) { t.faith = fid; delete t.faiths; }

/** A nation's followers of its state faith, as a share of its provinces' people (0..100). */
export function faithUnityShares(state, civId) {
  const faith = state.civilizations?.[civId]?.faith; if (!faith) return 0;
  let pop = 0, same = 0;
  for (const t of Object.values(state.territories || {})) if (t.owner === civId) { const p = Math.max(0.1, t.pop || 1); pop += p; same += p * shareOf(t, faith); }
  return pop ? Math.round(same / pop * 100) : 100;
}
/** Weighted unrest units from people of other faiths (folk 1/3, kindred family 1/2, else 1), per province 0..1. */
export function otherFaithWeight(t, stateFaith) {
  const sf = FAITH_BY_ID[stateFaith];
  let w = 0;
  for (const [f, s] of Object.entries(faithShares(t))) {
    if (f === stateFaith) continue;
    const ff = FAITH_BY_ID[f];
    w += s * (ff?.folk ? 0.33 : ff?.family && ff.family === sf?.family ? 0.5 : 1);
  }
  return w;
}

/** Religious map overlay for a viewer, with fog: provinces the viewer cannot see show only what was last known
 *  of their majority (from the remembered map) and no shares. Pass `visible` (a Set of ids) from the intel layer. */
export function religionOverlay(state, viewerId, { visible = null, remembered = null } = {}) {
  const out = {};
  for (const t of Object.values(state.territories || {})) {
    const own = t.owner === viewerId;
    const seen = own || !visible || visible.has(t.id);
    if (seen) out[t.id] = { majority: t.faith || null, shares: { ...faithShares(t) }, hue: FAITH_BY_ID[t.faith]?.hue ?? null, holy: t.holy || null, mission: !!t.mission, institution: t.faithInstitution?.kind || null };
    else if (remembered?.[t.id]?.faith) out[t.id] = { majority: remembered[t.id].faith, shares: null, hue: FAITH_BY_ID[remembered[t.id].faith]?.hue ?? null, holy: null, stale: true };
  }
  return out;
}
