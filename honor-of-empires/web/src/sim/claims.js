/**
 * Claims on land (diplomacy refinement). A claim is a nation's stated right to a province another nation holds.
 *  - Stored claims (state.claims[civId][tid] = { kind, since, until }): provinces lost in war or by treaty ("lost"),
 *    provinces that broke away ("seceded"), and claims forged by the chancery ("forged"). They expire.
 *  - Living claims, worked out when asked: our own people across the border under a foreign people's rule ("kin"),
 *    and holy sites of our faith held by a nation of another faith ("holy").
 * A claim gives a just cause for war (war goal "Press our claim"), costs less at the peace table, and a claimed
 * province integrates faster once taken. Claims sour the holder's opinion of the claimant, which the claimant can
 * mend by renouncing them.
 */
import { CLAIMS, CLAIM_KINDS } from '../data/diplomacy.js';
import { FAITH_HEADS } from '../data/religion_r07.js';
import { TECH_BY_ID } from '../data/rules.js';
import { MAP, terr } from './world.js';
import { addOpinion } from './opinion.js';
import { knows } from './effects.js';
import { eraScale } from './statecraft.js';
import { pairKey, shortDuration } from './util.js';

const cultureOf = (civ) => civ ? (civ.isPlayer ? 'player' : civ.cultureId) : null;
const nameOf = (state, tid) => state.cities?.[tid]?.name ?? terr(tid)?.name ?? tid;
const neighbours = (tid) => { const g = terr(tid); return g ? [...(g.adj || []), ...(g.sea || [])] : []; };

let SEATS = null;
/** Seats of the heads of faith (R07), by territory id → faiths. */
function seats() {
  if (SEATS) return SEATS;
  const byName = new Map(); for (const id of MAP.ids) { const nm = terr(id)?.name; if (nm && !byName.has(nm)) byName.set(nm, id); }
  SEATS = new Map();
  for (const [fid, H] of Object.entries(FAITH_HEADS)) for (const nm of H.seats || []) { const id = byName.get(nm); if (id) { if (!SEATS.has(id)) SEATS.set(id, new Set()); SEATS.get(id).add(fid); } }
  return SEATS;
}
export function isHolySite(state, tid, faith) {
  return !!faith && (state.territories?.[tid]?.holy === faith || !!seats().get(tid)?.has(faith));
}
function holySites(state, faith) {
  const out = new Set();
  for (const [tid, fs] of seats()) if (fs.has(faith)) out.add(tid);
  for (const t of Object.values(state.territories || {})) if (t.holy === faith) out.add(t.id);
  return out;
}

/** Stored claims from the first claims build ({ targetId, createdTurn, source }) were forged by spies and never
 *  expired: they read as forged claims that run out like any other. */
const kindOf = (c) => c.kind || 'forged';
const sinceOf = (c) => c.since ?? c.createdTurn ?? 0;
const untilOf = (c) => c.until !== undefined ? c.until : c.kind ? null : sinceOf(c) + CLAIMS.forgedTurns;
function silenced(state, civId, holder) { return (state.claimRenounced?.[civId]?.[holder] || 0) > (state.turn || 0); }
function vassalPair(state, a, b) { return !!state.diplomacy?.[pairKey(a, b)]?.overlord; }

/** Every claim a nation holds on land others hold: [{ tid, kind, holder, since?, until? }]. opts.holder filters. */
export function claimsOf(state, civId, { holder = null, owned = null } = {}) {
  const civ = state.civilizations?.[civId]; if (!civ?.alive) return [];
  const now = state.turn || 0; const out = []; const seen = new Set();
  const live = (h) => h && h !== civId && state.civilizations[h]?.alive && (!holder || h === holder) && !vassalPair(state, civId, h);
  for (const [tid, c] of Object.entries(state.claims?.[civId] || {})) {
    const h = state.territories?.[tid]?.owner;
    const until = untilOf(c);
    if (!live(h) || (until != null && until <= now)) continue;
    out.push({ tid, kind: kindOf(c), holder: h, since: sinceOf(c), until }); seen.add(tid);
  }
  const culture = cultureOf(civ);
  const mine = owned || Object.values(state.territories || {}).filter(t => t.owner === civId);
  if (culture) for (const t of mine) for (const n of terr(t.id)?.adj || []) {
    if (seen.has(n)) continue; const T = state.territories[n]; const h = T?.owner;
    if (!T || T.cultureId !== culture || !live(h) || cultureOf(state.civilizations[h]) === culture || silenced(state, civId, h)) continue;
    out.push({ tid: n, kind: 'kin', holder: h }); seen.add(n);
  }
  if (civ.faith) for (const tid of holySites(state, civ.faith)) {
    if (seen.has(tid)) continue; const h = state.territories[tid]?.owner;
    if (!live(h) || state.civilizations[h].faith === civ.faith || silenced(state, civId, h)) continue;
    out.push({ tid, kind: 'holy', holder: h }); seen.add(tid);
  }
  return out;
}
/** The claim (if any) a nation has on one province. */
export function claimOn(state, civId, tid) {
  return claimsOf(state, civId, { holder: state.territories?.[tid]?.owner || '-' }).find(c => c.tid === tid) || null;
}
/** How many provinces each nation claims from each other nation: Map "claimant>holder" → count. */
export function claimTally(state) {
  const owned = new Map();
  for (const t of Object.values(state.territories || {})) if (t.owner) { if (!owned.has(t.owner)) owned.set(t.owner, []); owned.get(t.owner).push(t); }
  const out = new Map();
  for (const [id, c] of Object.entries(state.civilizations || {})) {
    if (!c.alive) continue;
    for (const cl of claimsOf(state, id, { owned: owned.get(id) || [] })) { const k = `${id}>${cl.holder}`; out.set(k, (out.get(k) || 0) + 1); }
  }
  return out;
}
/** Who claims a province. */
export function claimantsOf(state, tid) {
  const out = [];
  for (const [id, c] of Object.entries(state.civilizations || {})) if (c.alive) { const cl = claimOn(state, id, tid); if (cl) out.push({ civId: id, kind: cl.kind }); }
  return out;
}

export function addClaim(state, civId, tid, kind, turns) {
  if (!state.civilizations?.[civId]?.alive) return;
  state.claims ??= {}; state.claims[civId] ??= {};
  const now = state.turn || 0; const prev = state.claims[civId][tid];
  const until = turns == null ? null : now + turns; const prevUntil = prev ? untilOf(prev) : 0;
  if (prev && (prevUntil == null || prevUntil > now) && (prevUntil == null || (until != null && prevUntil >= until))) return;
  state.claims[civId][tid] = { kind, since: prev && (prevUntil == null || prevUntil > now) ? sinceOf(prev) : now, until };
}
export function dropClaim(state, civId, tid) { if (state.claims?.[civId]) delete state.claims[civId][tid]; }

/** Called by capture() before a province changes hands: the old owner keeps a claim on what it lost; a claim the new
 *  owner held is fulfilled. Returns the new owner's claim kind (claimed land integrates faster) or null. */
export function noteCapture(state, tid, oldOwner, newOwner) {
  const had = newOwner && oldOwner ? claimOn(state, newOwner, tid) : null;
  dropClaim(state, newOwner, tid);
  if (oldOwner && oldOwner !== newOwner) addClaim(state, oldOwner, tid, 'lost', CLAIMS.lostTurns);
  return had?.kind || null;
}

/* ---------- forging and renouncing ---------- */
export const forgeCost = (state, civId) => ({ influence: Math.round(CLAIMS.forgeInfluence * eraScale(state, civId)) });
export function canForgeClaim(state, civId, tid) {
  const civ = state.civilizations?.[civId]; const t = state.territories?.[tid];
  if (!civ?.alive) return 'Unknown nation';
  if (!knows(state, civId, CLAIMS.forgeTech)) return `Forging claims needs ${TECH_BY_ID[CLAIMS.forgeTech]?.name ?? CLAIMS.forgeTech}`;
  if (!t?.owner || t.owner === civId || !state.civilizations[t.owner]?.alive) return 'Choose a province another nation holds';
  if (vassalPair(state, civId, t.owner)) return 'Not against your own vassal or overlord';
  if (state.diplomacy?.[pairKey(civId, t.owner)]?.status === 'war') return 'Forge claims in peacetime';
  if (!neighbours(tid).some(n => state.territories[n]?.owner === civId)) return 'Only provinces that border your land';
  if (claimOn(state, civId, tid)) return 'You already claim it';
  const f = state.claimForge?.[civId]; if (f) return `Your chancery is still forging a claim on ${nameOf(state, f.tid)} (turn ${f.done})`;
  return true;
}
export function startForge(state, civId, tid, say) {
  const holder = state.territories[tid].owner; const now = state.turn || 0;
  state.claimForge ??= {}; state.claimForge[civId] = { tid, target: holder, done: now + shortDuration(state, CLAIMS.forgeTurns) };
  addOpinion(state, holder, civId, 'claims_forged', CLAIMS.forgeOpinion);
  const civ = state.civilizations[civId], h = state.civilizations[holder];
  if (civ?.isPlayer || h?.isPlayer) say?.({ kind: 'diplomacy', text: `${civ.displayName} begin${civ.isPlayer ? '' : 's'} forging a claim on ${nameOf(state, tid)} (${h.displayName}); ready in ${shortDuration(state, CLAIMS.forgeTurns)} turns.`, civIds: [civId, holder], territoryId: tid, importance: 2 });
}
export function canRenounce(state, civId, targetId) {
  return claimsOf(state, civId, { holder: targetId }).length || state.claimForge?.[civId]?.target === targetId ? true : 'You hold no claims on their land';
}
export function renounceClaims(state, civId, targetId, say) {
  const list = claimsOf(state, civId, { holder: targetId });
  for (const c of list) dropClaim(state, civId, c.tid);
  if (state.claimForge?.[civId]?.target === targetId) delete state.claimForge[civId];
  state.claimRenounced ??= {}; state.claimRenounced[civId] ??= {}; state.claimRenounced[civId][targetId] = (state.turn || 0) + CLAIMS.renounceTurns;
  addOpinion(state, targetId, civId, 'claims_renounced', Math.min(CLAIMS.renounceCap, Math.max(1, list.length) * CLAIMS.renounceOpinion));
  const civ = state.civilizations[civId], t = state.civilizations[targetId];
  say?.({ kind: 'diplomacy', text: `${civ.displayName} renounce${civ.isPlayer ? '' : 's'} ${list.length === 1 ? 'a claim' : `${list.length} claims`} on the land of ${t.displayName}.`, civIds: [civId, targetId], importance: civ.isPlayer || t.isPlayer ? 2 : 0, public: true });
  return list.length;
}

/** Each turn: claims expire or are fulfilled, forged claims are finished, renunciations lapse. */
export function claimsTurn(state, say) {
  const now = state.turn || 0;
  for (const [civId, map] of Object.entries(state.claims || {})) {
    if (!state.civilizations[civId]?.alive) { delete state.claims[civId]; continue; }
    for (const [tid, c] of Object.entries(map)) { const u = untilOf(c); if ((u != null && u <= now) || state.territories[tid]?.owner === civId) delete map[tid]; }
    if (!Object.keys(map).length) delete state.claims[civId];
  }
  for (const [civId, f] of Object.entries(state.claimForge || {})) {
    if (f.done > now) continue;
    delete state.claimForge[civId];
    const holder = state.territories[f.tid]?.owner;
    if (!state.civilizations[civId]?.alive || !holder || holder === civId) continue;
    addClaim(state, civId, f.tid, 'forged', CLAIMS.forgedTurns);
    const civ = state.civilizations[civId], h = state.civilizations[holder];
    if (civ.isPlayer || h?.isPlayer) say?.({ kind: 'diplomacy', text: `${civ.displayName} now claim${civ.isPlayer ? '' : 's'} ${nameOf(state, f.tid)} (${h?.displayName}). A war to press it has a just cause.`, civIds: [civId, holder], territoryId: f.tid, importance: 2 });
  }
  for (const [civId, m] of Object.entries(state.claimRenounced || {})) { for (const [k, until] of Object.entries(m)) if (until <= now) delete m[k]; if (!Object.keys(m).length) delete state.claimRenounced[civId]; }
}

/** Map overlay for one viewer (fog-safe: only its own claims and claims on its own land). */
export function claimsOverlay(state, viewerId) {
  const out = {};
  for (const c of claimsOf(state, viewerId)) out[c.tid] = { mine: c.kind, against: [] };
  for (const [id, civ] of Object.entries(state.civilizations || {})) {
    if (!civ.alive || id === viewerId) continue;
    for (const c of claimsOf(state, id, { holder: viewerId })) (out[c.tid] ??= { mine: null, against: [] }).against.push({ civId: id, kind: c.kind });
  }
  return out;
}
export const claimKindName = (kind) => CLAIM_KINDS[kind]?.name ?? kind;

/** AI: forge a claim on the best border province of a neighbour it dislikes or outweighs. */
export function aiForgeChoice(state, civId, opinionOfFn) {
  if (state.claimForge?.[civId] || !knows(state, civId, CLAIMS.forgeTech)) return null;
  let best = null, bestV = 0;
  const seen = new Set();
  for (const t of Object.values(state.territories)) if (t.owner === civId) for (const n of neighbours(t.id)) {
    if (seen.has(n)) continue; seen.add(n);
    const T = state.territories[n]; const h = T?.owner; if (!h || h === civId) continue;
    const hc = state.civilizations[h]; if (!hc?.alive || hc.isPlayer && (state.turn || 0) < 20) continue;
    const op = opinionOfFn(civId, h); if (op > 5) continue;
    if (canForgeClaim(state, civId, n) !== true) continue;
    const v = (T.pop || 0) + (state.cities[n] ? state.cities[n].level * 4 : 0) - op / 10 - (hc.capitalId === n ? 10 : 0);
    if (v > bestV) { bestV = v; best = { targetCivId: h, territoryId: n }; }
  }
  return best;
}
