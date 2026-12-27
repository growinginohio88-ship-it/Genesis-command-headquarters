/**
 * Opinion with reasons. Each nation now has its own opinion of another, made of named reasons ("Trade agreement +12",
 * "Denounced us −18"), so two nations no longer share one number and the player can always see why.
 *
 * Storage, per pair in state.diplomacy:
 *   rel.views = { [civA]: { reasonId: value, … }, [civB]: { … } }   civA's opinion of civB, reason by reason
 *   rel.opinion                                                      the average of the two sides (kept for older code)
 *   rel.osync                                                        rel.opinion as this module last left it
 * A change written straight to rel.opinion by any other code is noticed (rel.opinion ≠ rel.osync) and shared by both
 * sides as "Other dealings", so the reasons always add up to the number shown. A relation from an older save starts
 * with its old number as "Past dealings" on both sides.
 *
 * Every reason fades by 2% a year (the old decay), and standing reasons add their yearly amount (the old drift), so
 * the sum behaves exactly like the old single number did.
 */
import { OPINION, STANDING, MEMORIES, GRIEVANCES, GRIEVANCE_MIN } from '../data/diplomacy.js';
import { IDEOLOGY } from '../data/rules.js';
import { FAITH_RULES } from '../data/faiths.js';
import { pairKey } from './util.js';
import { claimTally } from './claims.js';

const r3 = (x) => Math.round(x * 1000) / 1000;
const sum = (v) => { let s = 0; for (const k in v) s += v[k]; return s; };
const otherOf = (key, id) => { const [a, b] = key.split('|'); return a === id ? b : a; };

function relOf(state, a, b, create = true) {
  state.diplomacy ??= {};
  const k = pairKey(a, b);
  if (!state.diplomacy[k]) {
    if (!create) return null;
    state.diplomacy[k] = { status: 'peace', opinion: 0, trade: false, since: state.turn || 0 };
  }
  return state.diplomacy[k];
}

/** Keep each side within ±100 (scaling its reasons together) and refresh the shared average. */
function settle(rel, a, b) {
  for (const x of [a, b]) {
    const v = rel.views[x]; const t = sum(v);
    if (t > OPINION.max || t < OPINION.min) { const f = (t > 0 ? OPINION.max : OPINION.min) / t; for (const k in v) v[k] = r3(v[k] * f); }
    else for (const k in v) v[k] = r3(v[k]);
  }
  rel.opinion = Math.round(((sum(rel.views[a]) + sum(rel.views[b])) / 2) * 100) / 100;
  rel.osync = rel.opinion;
}

/** Both sides' reasons for a pair, migrating an older relation and absorbing changes made elsewhere. */
export function ensureViews(rel, a, b) {
  if (rel.views && rel.osync != null) {
    rel.views[a] ??= {}; rel.views[b] ??= {};
    const pending = (rel.opinion || 0) - rel.osync;
    if (Math.abs(pending) > 1e-6) { for (const x of [a, b]) rel.views[x].other = (rel.views[x].other || 0) + pending; settle(rel, a, b); }
    return rel.views;
  }
  const old = rel.views || {};
  rel.views = { [a]: {}, [b]: {} };
  // the first directional build kept { base, reasons: { 'war:12': { value } } } per side, with outside changes to the
  // shared number pending against _directionalBase: carried over reason by reason
  const pending = (rel.opinion || 0) - (rel._directionalBase ?? rel.opinion ?? 0);
  for (const x of [a, b]) {
    const o = old[x];
    if (o && typeof o === 'object' && ('base' in o || 'reasons' in o)) {
      const v = rel.views[x];
      if (o.base) v.past = o.base;
      if (pending) v.other = pending;
      for (const [id, r] of Object.entries(o.reasons || {})) { const k = FIRST_BUILD[String(id).split(':')[0]] || 'other'; if (r?.value) v[k] = (v[k] || 0) + r.value; }
    } else if (rel.opinion) rel.views[x].past = rel.opinion;
  }
  delete rel._directionalBase;
  settle(rel, a, b);
  return rel.views;
}
const FIRST_BUILD = { war: 'war_declared', denounced: 'denounced', gift: 'gifts' };

/** `from`'s opinion of `to`. Relations that never had reasons read the old shared number. */
export function opinionOf(state, from, to) {
  const rel = state.diplomacy?.[pairKey(from, to)]; if (!rel) return 0;
  const v = rel.views?.[from];
  if (!v || rel.osync == null) return rel.opinion || 0;
  return Math.max(OPINION.min, Math.min(OPINION.max, sum(v) + ((rel.opinion || 0) - rel.osync)));
}

/** B975-06: ordinary alliances require shared interests, not purchased opinion alone.
 * The consenting AI must meet the existing opinion threshold; the player may consent manually.
 */
export function allianceEligibility(state, from, to, { manual = false } = {}) {
  const rel = state.diplomacy?.[pairKey(from,to)];
  if (rel?.status !== 'peace' || !state.civilizations?.[from]?.alive || !state.civilizations?.[to]?.alive) return 'Requires two living nations at peace';
  const views = rel.views?.[from] || {};
  const gifts = Math.max(0, views.gifts || 0);
  const trust = opinionOf(state,from,to) - gifts;
  const effective = trust + Math.min(gifts,OPINION.giftCap);
  const standing = standingFor(state,rel,from,to);
  const shared = rel.trade || rel.marriage || rel.intelligenceSharing || standing.has('common_enemy') || standing.has('bloc') || trust >= 35;
  if (!shared) return 'Build shared interests through trade, a common enemy, a treaty or lasting trust';
  if (!manual && effective < (rel.marriage ? 20 : 35)) return 'Not enough goodwill for an alliance';
  return true;
}

/** Change `from`'s opinion of `to` for one reason. opts.cap bounds that reason (gifts); opts.create: false skips
 *  nations that have no relation yet. Returns the change actually made. */
export function addOpinion(state, from, to, reason, amount, opts = {}) {
  if (!amount || !from || !to || from === to) return 0;
  const rel = relOf(state, from, to, opts.create !== false); if (!rel) return 0;
  ensureViews(rel, from, to);
  const v = rel.views[from];
  const cur = v[reason] || 0;
  let next = cur + amount;
  if (reason === 'gifts' && amount > 0) next = Math.min(OPINION.giftCap,next);
  if (opts.cap != null) next = amount > 0 ? Math.min(next, Math.max(cur, opts.cap)) : Math.max(next, Math.min(cur, opts.cap));
  if (next === cur) return 0;
  v[reason] = next;
  settle(rel, from, to);
  return r3(next - cur);
}
/** The same reason felt by both sides. */
export function mutualOpinion(state, a, b, reason, amountAB, amountBA = amountAB, opts) {
  addOpinion(state, a, b, reason, amountAB, opts);
  addOpinion(state, b, a, reason, amountBA, opts);
}
/** Move `from`'s whole opinion of `to` to at most / at least a value, booking the change under one reason
 *  (war: "at most −50"; peace: "at least −20"). */
export function boundOpinion(state, from, to, reason, { atMost = null, atLeast = null } = {}, opts = {}) {
  const now = opinionOf(state, from, to);
  if (atMost != null && now > atMost) return addOpinion(state, from, to, reason, atMost - now, opts);
  if (atLeast != null && now < atLeast) return addOpinion(state, from, to, reason, atLeast - now, opts);
  return 0;
}

/* ---------- standing reasons ---------- */
/** What each nation feels toward the others this year: war, treaties, faith, ideology, common enemies, claims. */
export function opinionContext(state) {
  const enemies = new Map();
  for (const [k, r] of Object.entries(state.diplomacy || {})) if (r.status === 'war') {
    const [a, b] = k.split('|');
    if (!enemies.has(a)) enemies.set(a, new Set()); if (!enemies.has(b)) enemies.set(b, new Set());
    enemies.get(a).add(b); enemies.get(b).add(a);
  }
  const blocs = Object.values(state.organisations || {}).filter(g => g.kind === 'trade');
  return { enemies, blocs, claims: claimTally(state), weight: influenceWeights(state) };
}
/** How much more a nation is listened to than the average one: 0 for most, 1 at twice the usual influence, up to 3. */
export function influenceWeights(state) {
  const rows = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => [c.id, Math.max(0, state.resources?.[c.id]?.influence || 0)]);
  const avg = rows.length ? rows.reduce((n, r) => n + r[1], 0) / rows.length : 0, out = new Map();
  for (const [id, n] of rows) out.set(id, Math.max(0, Math.min(3, Math.log2((n + 60) / (avg + 60)))));
  return out;
}
export function standingFor(state, rel, x, y, ctx = opinionContext(state)) {
  const out = new Map();
  const rs = rel.status === 'war' ? 'war' : rel.trade ? 'trade' : rel.status === 'alliance' ? 'alliance' : null;
  if (rs) out.set(rs, STANDING[rs].perYear);
  if (rel.marriage) out.set('marriage', STANDING.marriage.perYear);
  if (ctx.blocs.some(g => g.members.includes(x) && g.members.includes(y))) out.set('bloc', STANDING.bloc.perYear);
  const cx = state.civilizations?.[x], cy = state.civilizations?.[y];
  if (cx?.ideology && cy?.ideology) out.set(cx.ideology === cy.ideology ? 'ideology_same' : 'ideology_other', cx.ideology === cy.ideology ? IDEOLOGY.opinionSame : IDEOLOGY.opinionOther);
  if (cx?.faith && cy?.faith) out.set(cx.faith === cy.faith ? 'faith_same' : 'faith_other', cx.faith === cy.faith ? FAITH_RULES.opinionSame : FAITH_RULES.opinionOther);
  if (rel.status !== 'war') { const ex = ctx.enemies.get(x), ey = ctx.enemies.get(y); if (ex && ey) for (const e of ex) if (ey.has(e)) { out.set('common_enemy', STANDING.common_enemy.perYear); break; } }
  const heard = rel.status === 'war' ? 0 : ctx.weight?.get(y) || 0; if (heard >= .25) out.set('respect', STANDING.respect.perYear * heard);
  const mine = ctx.claims.get(`${x}>${y}`) || 0, theirs = ctx.claims.get(`${y}>${x}`) || 0;
  if (mine) out.set('holds_claim', Math.max(STANDING.holds_claim.capPerYear, mine * STANDING.holds_claim.perYear));
  if (theirs) out.set('claims_ours', Math.max(STANDING.claims_ours.capPerYear, theirs * STANDING.claims_ours.perYear));
  return out;
}

/** One year-step for a pair: every reason fades, standing reasons build. Replaces the old single-number drift. */
export function opinionYear(state, rel, a, b, years, ctx) {
  ensureViews(rel, a, b);
  const f = Math.pow(OPINION.decayPerYear, years);
  for (const [x, y] of [[a, b], [b, a]]) {
    const v = rel.views[x]; const st = standingFor(state, rel, x, y, ctx);
    for (const k in v) v[k] *= f;
    for (const [k, perYear] of st) v[k] = (v[k] || 0) + perYear * years;
    for (const k in v) if (Math.abs(v[k]) < OPINION.prune && !st.has(k)) delete v[k];
  }
  settle(rel, a, b);
}

/** A nation close to victory is feared: others think less of it, and it of those ganging up on it. */
export function resentLeader(state, leader, amount) {
  for (const [k, rel] of Object.entries(state.diplomacy || {})) {
    if (!k.split('|').includes(leader) || rel.overlord) continue;
    const other = otherOf(k, leader);
    const room = opinionOf(state, other, leader) - OPINION.leaderFloor;
    if (room > 0) addOpinion(state, other, leader, 'leader', -Math.min(amount, room));
    const room2 = opinionOf(state, leader, other) - OPINION.leaderFloor;
    if (room2 > 0) addOpinion(state, leader, other, 'leader_rivals', -Math.min(amount / 2, room2));
  }
}

/* ---------- reading the reasons ---------- */
export function reasonLabel(id, active = true) {
  if (STANDING[id]) return active ? STANDING[id].label : (STANDING[id].past || STANDING[id].label);
  return MEMORIES[id] || id.replace(/_/g, ' ');
}
/** `from`'s reasons for its opinion of `to`, biggest first: [{ id, label, value, standing, active }]. */
export function opinionReasons(state, from, to, ctx = null) {
  const rel = state.diplomacy?.[pairKey(from, to)]; if (!rel) return [];
  if (!rel.views || rel.osync == null) return rel.opinion ? [{ id: 'past', label: MEMORIES.past, value: Math.round((rel.opinion || 0) * 10) / 10, standing: false, active: false }] : [];
  const st = standingFor(state, rel, from, to, ctx || opinionContext(state));
  const v = { ...(rel.views[from] || {}) };
  const pending = (rel.opinion || 0) - rel.osync; if (Math.abs(pending) > 1e-6) v.other = (v.other || 0) + pending;
  return Object.entries(v).filter(([, x]) => Math.abs(x) >= 0.5)
    .map(([id, x]) => ({ id, label: reasonLabel(id, st.has(id)), value: Math.round(x * 10) / 10, standing: !!STANDING[id], active: st.has(id), perYear: st.get(id) || 0 }))
    .sort((p, q) => Math.abs(q.value) - Math.abs(p.value) || (p.id < q.id ? -1 : 1));
}
/** A short "why": the biggest reasons, for news lines and refusals. */
export function opinionWhy(state, from, to, n = 3) {
  return opinionReasons(state, from, to).slice(0, n).map(r => `${r.label.toLowerCase()} ${r.value > 0 ? '+' : '−'}${Math.abs(Math.round(r.value))}`).join(', ');
}
/** Grievances `from` holds against `to` (each a cause for a war of Retaliation). */
export function grievances(state, from, to) {
  const v = state.diplomacy?.[pairKey(from, to)]?.views?.[from]; if (!v) return [];
  return GRIEVANCES.filter(g => (v[g] || 0) <= GRIEVANCE_MIN).map(g => ({ id: g, label: MEMORIES[g], value: Math.round(v[g]) }));
}
