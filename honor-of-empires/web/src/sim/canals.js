/**
 * Sea canals (data/canals.js): the decision to dig, the years of work, the opening, the tolls and who may pass.
 * state.canals = { works: { id: { builderId, partnerId, turn, startYear, years } },
 *                  open:  { id: { builderId, partnerId, turn, year, policy, policyTurn } } }
 * The route itself is read in sim/sea.js (canalLinks), so fleets, voyages, supply and trade all follow it.
 */
import { CANALS, CANAL_BY_ID, CANAL_RULES } from '../data/canals.js';
import { canalPasses } from './sea.js';
import { terr } from './world.js';
import { toSigned, pairKey, shortDuration } from './util.js';
import { opinionOf } from './opinion.js';

const R = CANAL_RULES;
const year = (s) => toSigned(s.calendar) + (s.calendar?.part || 0);
const relOf = (s, a, b) => s.diplomacy?.[pairKey(a, b)] || { status: 'peace', opinion: 0 };   // as everywhere: strangers are at peace
const atWar = (s, a, b) => !!a && !!b && a !== b && relOf(s, a, b)?.status === 'war';
const nameOf = (s, id) => s.civilizations?.[id]?.displayName ?? 'A foreign company';
const alive = (s, id) => !!id && !!s.civilizations?.[id]?.alive;
const knows = (s, id, t) => !!s.research?.[id]?.known?.includes(t);
export const canalHolder = (s, c) => s.territories?.[c.land]?.owner || null;
export const canalState = (s, id) => s.canals?.open?.[id] ? 'open' : s.canals?.works?.[id] ? 'works' : 'none';
export const canalsOnLand = (tid) => CANALS.filter(c => c.land === tid);

/** Dredgers and levies shorten the work in turns as well as in years. */
const longest = (s,c,w) => Math.max(shortDuration(s,R.minTurns), shortDuration(s,Math.round(R.maxTurns*w.years/c.years)));
/** How far the digging has come (0..1), and about how many years are left. */
export function canalProgress(s, id) {
  const w = s.canals?.works?.[id]; if (!w) return null;
  const done = Math.max(0, Math.min(1, Math.max((year(s) - w.startYear) / w.years, (s.turn - w.turn) / longest(s,CANAL_BY_ID[id],w))));
  const min=shortDuration(s,R.minTurns), elapsed=s.turn-w.turn;
  const yearsLeft=Math.max(0,w.years-(year(s)-w.startYear));
  const calendarEstimate=Math.ceil(yearsLeft/Math.max(1/12,s.calendar?.step||1/12));
  const turnsLeft=Math.max(1,min-elapsed,Math.min(longest(s,CANAL_BY_ID[id],w)-elapsed,calendarEstimate));
  return { share:Math.min(done,(elapsed+1)/min), yearsLeft:Math.max(1,Math.round(w.years*(1-done))),turnsLeft };
}

/** A rich, friendly sea power that would buy half of the shares. The player is never asked to pay unasked. */
export function canalPartner(s, civId, c) {
  const price = c.cost.gold * R.partnerShare;
  return Object.values(s.civilizations).filter(x => x.alive && !x.isTribe && !x.isPlayer && x.id !== civId && !atWar(s, civId, x.id)
    && knows(s, x.id, 'sailing') && (s.resources?.[x.id]?.gold || 0) >= price * 1.5 && opinionOf(s, x.id, civId) >= 0)
    .sort((a, b) => s.resources[b.id].gold - s.resources[a.id].gold || (a.id < b.id ? -1 : 1))[0]?.id ?? null;
}

/** May this nation take the canal decision now? true or a reason. */
export function canCanalDecision(s, civId, d) {
  const c = CANAL_BY_ID[d.canal]; if (!c) return 'Unknown canal';
  const land = terr(c.land)?.name ?? 'the land', holder = canalHolder(s, c), st = canalState(s, c.id);
  if (st === 'open') return `The ${c.name} is already open`;
  if (st === 'works') return `The ${c.name} is already being dug`;
  if (!holder) return `Nobody holds ${land} yet: settle it first`;
  if (d.special === 'dig_canal') return holder === civId ? true : `Only the holder of ${land} can dig it (now ${nameOf(s, holder)})`;
  if (holder === civId) return 'You hold the land: dig it yourself';
  const rel = relOf(s, civId, holder);
  if (rel.status === 'war') return `At war with ${nameOf(s, holder)}, who hold ${land}`;
  if (s.civilizations[holder]?.isPlayer) return `${nameOf(s, holder)} will decide that themselves`;
  if (rel.overlord !== civId && rel.status !== 'alliance' && opinionOf(s, holder, civId) < 0) return `${nameOf(s, holder)} do not trust you enough (opinion of you must be 0 or better)`;
  return true;
}
/** Only the decision that fits is listed: dig on your own land, buy the concession on another's. */
export function canalDecisionShown(s, civId, d) {
  const c = CANAL_BY_ID[d.canal]; if (!c || canalState(s, c.id) !== 'none') return false;
  return (canalHolder(s, c) === civId) === (d.special === 'dig_canal');
}

const queueCard = (s, civId, eventId, targetId) => {
  const E = s.histEvents ??= { pending: {}, seen: [], lastTurn: {}, activeMods: {} };
  (E.followUps ??= []).push({ civId, eventId, dueTurn: s.turn, chainId: eventId, ...(targetId ? { targetId } : {}) });
};

export function applyCanalDecision(s, civId, d, say) {
  const c = CANAL_BY_ID[d.canal]; if (canCanalDecision(s, civId, d) !== true) return false;
  const holder = canalHolder(s, c), C = s.canals ??= {};
  (C.works ??= {})[c.id] = { builderId: civId, partnerId: null, turn: s.turn, startYear: year(s), seen: year(s), years: c.years };
  if (holder !== civId) { s.resources[holder].gold += Math.round(c.cost.gold * R.concessionFee); }
  say?.({ kind: 'wonder', text: `${nameOf(s, civId)} ${holder === civId ? 'begins' : `and ${nameOf(s, holder)} agree`} to dig the ${c.name}. It will join ${c.seas}.`, civIds: [...new Set([civId, holder])], territoryId: c.land, importance: 3, public: true });
  queueCard(s, civId, `canal_${c.id}_dig`, c.land);
  return true;
}

/** Why a choice on a canal card cannot be taken now, or null. */
export function canalChoiceLock(s, civId, ch) {
  const c = CANAL_BY_ID[ch.id];
  if (ch.way && !s.canals?.works?.[ch.id]) return 'The digging is over';
  if (ch.way === 'partner' && s.canals.works[ch.id].partnerId) return 'The shares are sold';
  if (ch.way === 'partner' && !canalPartner(s, civId, c)) return 'No friendly sea power can pay for it now';
  if (ch.policy && (!s.canals?.open?.[ch.id] || canalHolder(s, c) !== civId)) return 'The canal is not in your hands';
  return null;
}
export function applyCanalChoice(s, civId, ch, say) {
  const c = CANAL_BY_ID[ch.id], w = s.canals?.works?.[ch.id];
  if (ch.policy) { const o = s.canals?.open?.[ch.id]; if (o) { o.policy = ch.policy; o.policyTurn = s.turn; } return; }
  if (!w) return;
  w.way = ch.way;
  if (ch.way === 'fast') w.years = Math.max(3, w.years - 3);
  if (ch.way === 'levy') w.years = Math.max(3, w.years - 2);
  if (ch.way === 'partner') {
    const p = canalPartner(s, civId, c); if (!p) return;
    const pay = Math.round(c.cost.gold * R.partnerShare);
    w.partnerId = p; s.resources[p].gold -= pay; s.resources[civId].gold += pay;
    say?.({ kind: 'economy', text: `${nameOf(s, p)} buy half of the shares in the ${c.name} for ${pay} gold.`, civIds: [civId, p], importance: 2, public: true });
  }
}

/** One turn of digging. A canal rests while its land is under siege, or held by an enemy of the builder. */
export function advanceCanals(s, say) {
  const W = s.canals?.works; if (!W) return;
  for (const c of CANALS) {
    const w = W[c.id]; if (!w) continue;
    const holder = canalHolder(s, c);
    if (!alive(s, w.builderId)) { delete W[c.id]; say?.({ kind: 'wonder', text: `Work on the ${c.name} stops: its builders are gone.`, civIds: holder ? [holder] : [], territoryId: c.land, importance: 2, public: true }); continue; }
    if (!holder || atWar(s, holder, w.builderId) || s.cities?.[c.land]?.siege) { w.startYear += Math.max(0, year(s) - w.seen); w.turn++; w.seen = year(s); continue; }
    w.seen = year(s);
    const turns = s.turn - w.turn;
    if (turns < shortDuration(s,R.minTurns) || (year(s) - w.startYear < w.years && turns < longest(s,c,w))) continue;
    delete W[c.id];
    // the builder never answered the first card: the work is done, so the question is gone
    const E = s.histEvents, dig = `canal_${c.id}_dig`;
    if (E) { for (const [id, p] of Object.entries(E.pending || {})) if (p?.id === dig) delete E.pending[id]; E.followUps = (E.followUps || []).filter(f => f.eventId !== dig); }
    openCanal(s, c, { builderId: w.builderId, partnerId: w.partnerId, year: Math.floor(year(s)) });
    const [a, b] = c.seas.replace(/^the /, '').split(' and ');
    say?.({ kind: 'wonder', text: `The ${c.name} is open. Ships now sail straight between the ${a} and ${b}.`, civIds: [...new Set([holder, w.builderId])], territoryId: c.land, importance: 3, public: true });
    queueCard(s, holder, `canal_${c.id}_open`, c.land);
  }
}
export function openCanal(s, c, { builderId = null, partnerId = null, year: y = c.opened, policy = 'open' } = {}) {
  ((s.canals ??= {}).open ??= {})[c.id] = { builderId, partnerId, turn: s.turn ?? 0, year: y, policy };
}

/** Tolls: a permanent source of effects while the nation holds the land, or owns the shares. */
export function canalEffects(s, civId) {
  const m = {};
  const add = (k, v) => { if (v) m[k] = Math.round(((m[k] || 0) + v) * 100) / 100; };
  for (const c of CANALS) {
    const o = s.canals?.open?.[c.id]; if (!o) continue;
    const holder = canalHolder(s, c), other = [o.partnerId, o.builderId].find(x => x && x !== holder && alive(s, x) && !atWar(s, x, holder)) ?? null;
    if (civId !== holder && civId !== other) continue;
    const k = (o.policy === 'friends' ? R.friendsTolls : 1) * (other ? 0.5 : 1);
    add('tradePct', R.tolls.tradePct * k); add('influence', R.tolls.influence * k);
    if (civId === holder && o.policy === 'friends') add('navalPct', R.friendsNaval);
  }
  return m;
}

/** Order canal_passage { canalId, policy }: the holder changes who may pass. */
export function canSetPassage(s, civId, canalId, policy) {
  const c = CANAL_BY_ID[canalId], o = s.canals?.open?.[canalId];
  if (!c || !['open', 'friends'].includes(policy)) return 'Unknown canal';
  if (!o) return `The ${c.name} is not open yet`;
  if (canalHolder(s, c) !== civId) return 'Only the holder of the canal decides who may pass';
  if (o.policy === policy) return 'That is the rule now';
  if (o.policyTurn != null && s.turn - o.policyTurn < R.passageCooldown) return `The rule can change again on turn ${o.policyTurn + R.passageCooldown}`;
  return true;
}
export function setPassage(s, civId, canalId, policy, say) {
  const o = s.canals.open[canalId]; o.policy = policy; o.policyTurn = s.turn;
  say?.({ kind: 'diplomacy', text: `${nameOf(s, civId)} ${policy === 'open' ? 'open' : 'close'} the ${CANAL_BY_ID[canalId].name} ${policy === 'open' ? 'to every flag' : 'to all but friends'}.`, civIds: [civId], importance: 2, public: true });
}

/** How much a computer nation wants the decision (null when it is no canal decision). */
export function aiCanalValue(s, civId, d) {
  if (!d.canal) return null;
  if (!canalDecisionShown(s, civId, d) || canCanalDecision(s, civId, d) !== true) return 0;
  const gold = s.resources?.[civId]?.gold || 0, price = d.cost.gold;
  if (d.special === 'dig_canal') return gold >= price * 1.15 ? 60 : 0;
  return gold >= price * 1.5 && knows(s, civId, 'ocean_navigation') && Object.values(s.territories).filter(t => t.owner === civId).length >= 8 ? 45 : 0;
}
export { canalPasses };
