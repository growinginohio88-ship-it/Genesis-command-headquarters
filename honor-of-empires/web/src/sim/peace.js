/**
 * Honor of Empires — Build 1.7 Negotiated Peace Conferences (Age of History II style).
 * Spend War Score to annex specific provinces, demand War Reparations, force vassalage,
 * humiliate rivals, or liberate conquered lands.
 */

import { campaignOf } from '../data/active_map.js';
import { islesHomage } from '../data/isles_campaign.js';
import { peaceCostFactor, warGoalOf } from './war_goals.js';
import { willingToSettle } from './peace_policy.js';
import { claimOn } from './claims.js';
import { setGarrison } from './military_xp.js';
import { changeRuler } from './effects.js';

export const PEACE_CLAUSES = {
  reparations: { id: 'reparations', name: 'War Reparations', cost: 15, text: '5% of the enemy treasury paid to you each turn for 10 turns.' },
  vassalize:   { id: 'vassalize',   name: 'Force Vassalage', cost: 45, text: 'Enemy becomes your tributary vassal.' },
  humiliate:   { id: 'humiliate',   name: 'Humiliate & Demilitarize', cost: 12, text: '+20 Influence, a 15-turn truce, and the enemy disbands a third of its field armies.' },
};

/** Compute available War Score negotiation budget for `proposerId` against `targetId`. */
export function peaceBudget(state, proposerId, targetId) {
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  if (!rel || rel.status !== 'war') return 0;
  const mine = rel.warScore?.[proposerId] || 0;
  const theirs = rel.warScore?.[targetId] || 0;
  const net = mine - theirs;
  // Land already taken is kept anyway, so the score buys what comes on top: about one ordinary province for each
  // province or field army won. A clear victory is worth a little more. Small leads no longer buy whole regions.
  const raw = Math.round(net * 3 + (net >= 10 ? 10 : 0));
  return Math.max(0, raw); // no ceiling (CEO, 27 Dec 2026): what a nation wins in the war is what it can ask for
}

/** War Score cost of a clause for this proposer: its war goal can make one cheaper (sim/war_goals.js). */
export function clauseCost(state, proposerId, targetId, clauseId) {
  const base = (PEACE_CLAUSES[clauseId]?.cost ?? 0) * (clauseId === 'vassalize' && campaignOf(state) === 'isles' ? islesHomage(Object.values(state.territories).filter(t => t.owner === targetId).length) : 1);
  return proposerId ? Math.round(base * peaceCostFactor(state, proposerId, targetId, { clause: clauseId })) : base;
}

/** War Score cost to annex a specific enemy territory in a Peace Conference (claimed provinces cost less when the
 *  proposer is given). */
export function territoryPeaceCost(state, tid, targetId, proposerId = null) {
  const t = state.territories?.[tid];
  const city = state.cities?.[tid];
  const target = state.civilizations?.[targetId];
  if (!t || t.owner !== targetId) return 999;
  const isCap = target?.capitalId === tid;
  const lvl = city?.level || 1;
  const pop = t.pop || 1;
  const base = Math.max(8, Math.round(7 + lvl * 4 + Math.min(18, pop * 0.22) + (isCap ? 14 : 0)));
  return proposerId ? Math.max(5, Math.round(base * peaceCostFactor(state, proposerId, targetId, { tid }))) : base;
}

/** List annexable enemy territories (preferring border or occupied/adjacent lands, sorted by cost). */
export function annexableTerritories(state, proposerId, targetId, terrFn) {
  const mineIds = new Set(Object.values(state.territories || {}).filter(t => t.owner === proposerId).map(t => t.id));
  const enemy = Object.values(state.territories || {}).filter(t => t.owner === targetId);
  return enemy.map(t => {
    const geo = terrFn ? terrFn(t.id) : null;
    const border = geo ? (geo.adj || []).some(n => mineIds.has(n)) : false;
    const cost = territoryPeaceCost(state, t.id, targetId, proposerId);
    const city = state.cities?.[t.id];
    const claimed = claimOn(state, proposerId, t.id)?.kind || null;
    return { id: t.id, name: city?.name || geo?.name || t.id, level: city?.level || 1, pop: Math.round(t.pop || 0), border, isCapital: state.civilizations?.[targetId]?.capitalId === t.id, cost, claimed };
  }).sort((a, b) => (!!b.claimed - !!a.claimed) || (b.border - a.border) || (a.cost - b.cost));
}

/** Value of a treaty's terms, in war score points, for the side that gains from it. */
export function dealValue(state, winnerId, loserId, deal = {}) {
  let v = 0;
  for (const tid of new Set(Array.isArray(deal.annex) ? deal.annex : [])) v += territoryPeaceCost(state, tid, loserId, winnerId);
  for (const c of ['reparations', 'vassalize', 'humiliate']) if (deal[c]) v += clauseCost(state, winnerId, loserId, c);
  return v;
}
/** The settlement a winner would ask for, or a loser would offer: the war goal first, then border land, then money.
 *  Only the war score limits it (CEO, 27 Dec 2026): a crushing war can take everything, the capital last of all.
 *  Land is taken outward from the winner's border, so treaties leave no scattered islands behind. */
export function settlementFor(state, winnerId, loserId, terrFn, { budget = peaceBudget(state, winnerId, loserId), vassal = false, seesTreasury = true, seesArmies = true } = {}) {
  const rel = state.diplomacy?.[[winnerId, loserId].sort().join('|')];
  const g = warGoalOf(rel), goal = g?.by === winnerId ? g.id : null;
  let left = Math.min(budget,peaceBudget(state,winnerId,loserId)); const deal = {};
  const clause = (c) => { const k = clauseCost(state, winnerId, loserId, c); if (deal[c] || k > left) return false; deal[c] = true; left -= k; return true; };
  const held = Object.values(state.territories || {}).filter(t => t.owner === loserId).length;
  if (vassal && (goal === 'subjugate' || held <= 6 || budget >= 110) && clause('vassalize')) return deal;
  if (goal === 'humiliate' && seesArmies) clause('humiliate');
  if (goal === 'retaliation' || goal === 'liberation') clause('reparations');
  const annex = [], open = annexableTerritories(state, winnerId, loserId, terrFn).sort((a, b) => a.isCapital - b.isCapital);
  const reach = new Set(open.filter(t => t.border || t.claimed).map(t => t.id));
  for (let grew = true; grew;) {
    grew = false;
    for (const t of open) {
      if (annex.includes(t.id) || !reach.has(t.id) || t.cost > left || (t.isCapital && annex.length < held - 1)) continue;
      annex.push(t.id); left -= t.cost; grew = true;
      for (const n of terrFn?.(t.id)?.adj || []) reach.add(n);
    }
    if (!grew) for (const t of open) if (!reach.has(t.id) && open.every(x => annex.includes(x.id) || !reach.has(x.id) || x.isCapital)) { reach.add(t.id); grew = true; } // far shores last
  }
  if (annex.length) deal.annex = annex;
  if (seesTreasury) clause('reparations');
  if (seesArmies) clause('humiliate');
  return deal;
}
/** A nation that is winning does not sign a White Peace unless it has had enough of the war. */
export function refusesWhitePeace(state, targetId, proposerId) {
  return peaceBudget(state, targetId, proposerId) >= 15 && !willingToSettle(state, targetId, proposerId, 1, 1);
}
/** Share of what the winner could take that it accepts without a fight at the table. */
export const YIELD_SHARE = 0.8;
/** Terms the proposer gives up (deal.yield): accepted when they are worth most of what the winner could take. */
function evaluateYield(state, proposerId, targetId, deal) {
  const budget = peaceBudget(state, targetId, proposerId), totalCost = dealValue(state, targetId, proposerId, deal), need = Math.ceil(budget * YIELD_SHARE);
  const foreign = (Array.isArray(deal.annex)?deal.annex:[]).some(tid => state.territories?.[tid]?.owner !== proposerId);
  const valid=!foreign&&totalCost<=budget;const willAccept=valid&&(totalCost>=need||!refusesWhitePeace(state,targetId,proposerId));
  return {yield:true,budget,need,totalCost,remaining:budget-totalCost,valid,willAccept,reason:!valid?(foreign?'You can only offer your own provinces.':`Terms exceed the winner’s ${budget} war score leverage.`):willAccept?'They will accept these terms.':`They are winning and want more: your terms are worth ${totalCost} pts, they expect ${need}.`};
}
/** Evaluate whether the target will accept a negotiated Peace Treaty deal. */
export function evaluatePeaceDeal(state, proposerId, targetId, deal = {}) {
  const proposer = state.civilizations?.[proposerId];
  const target = state.civilizations?.[targetId];
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  if (!proposer?.alive || !target?.alive || proposerId === targetId || rel?.status !== 'war') {
    return { budget: 0, totalCost: 0, remaining: 0, valid:false,willAccept: false, reason: 'A peace conference requires two living civilizations currently at war.' };
  }
  if([proposer,target].some(c=>c.isMachine&&state.turn<(c.machineUntil||0)))return {budget:0,totalCost:0,remaining:0,valid:false,willAccept:false,reason:"This war cannot end until the machine war deadline."};
  if (deal.yield && dealValue(state, targetId, proposerId, deal) > 0) return evaluateYield(state, proposerId, targetId, deal);
  const budget = peaceBudget(state, proposerId, targetId);
  const annex = [...new Set(Array.isArray(deal.annex) ? deal.annex : [])];
  let totalCost = 0;
  for (const tid of annex) totalCost += territoryPeaceCost(state, tid, targetId, proposerId);
  for (const c of ['reparations', 'vassalize', 'humiliate']) if (deal[c]) totalCost += clauseCost(state, proposerId, targetId, c);

  const whitePeace = totalCost === 0; // a breakaway nation already has what it wants: it accepts peace from the first day
  const turns = Math.max(0, (state.turn || 0) - (rel?.since || 0));
  const foreign=annex.some(tid=>state.territories?.[tid]?.owner!==targetId);
  const valid=!foreign&&(whitePeace?(budget>0||turns>=4||warGoalOf(rel)?.id==='independence'):totalCost<=budget);
  const refuses=whitePeace&&refusesWhitePeace(state,targetId,proposerId);
  const willAccept=valid&&!refuses;

  return {
    budget,
    totalCost,
    remaining: budget - totalCost,
    valid,willAccept,
    reason: foreign?'Only provinces currently owned by the other side can be demanded.':willAccept ? 'Target will accept this treaty.' : refuses ? 'They are winning and refuse a White Peace. Offer them terms, or turn the war around.' : whitePeace ? 'The war has only begun. They will talk peace after four turns.' : `Demands (${totalCost} pts) exceed your War Score leverage (${budget} pts).`,
  };
}

/** Provinces that changed hands in this war and are still held by the side that took them: { civId: [territoryId] }. */
export function warGains(state, rel) {
  const out = {};
  for (const [tid, by] of Object.entries(rel?.gains || {})) if (state.territories?.[tid]?.owner === by) (out[by] ??= []).push(tid);
  return out;
}

/** Execute an accepted negotiated Peace Treaty immediately on game state. */
export function executePeaceDeal(state, proposerId, targetId, deal = {}, makePeaceFn, newsFn, captureFn = null, { agreed = false } = {}) {
  const ev = evaluatePeaceDeal(state, proposerId, targetId, deal);
  // A side suing for peace gives up land or money: the other side is then the one that gains.
  if(!ev.valid||(!ev.willAccept&&!agreed))return {ok:false,reason:ev.reason};
  if(ev.yield)return executePeaceDeal(state,targetId,proposerId,{...deal,yield:undefined},makePeaceFn,newsFn,captureFn,{agreed:true});

  const pCiv = state.civilizations?.[proposerId];
  const tCiv = state.civilizations?.[targetId];
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  const clauses = [];

  // Land taken during the war stays with whoever holds it; the treaty names it.
  const kept = warGains(state, rel);

  // 1. Annex selected provinces
  const annex = [...new Set(Array.isArray(deal.annex) ? deal.annex : [])].filter(tid => state.territories?.[tid]?.owner === targetId);
  const annexedNames = [];
  for (const tid of annex) {
    const t = state.territories[tid];
    annexedNames.push(state.cities?.[tid]?.name ?? tid);
    if (captureFn) {
      // the same hand-over as a conquest: build queue cleared, governors recalled, capital moved, a nation with no land left falls
      captureFn(state,t,proposerId,'occupy',null,{treaty:true});
      t.integration = Math.max(t.integration || 0, 60); // ceded by treaty, not taken by storm
    } else {
      changeRuler(state, t, proposerId); t.integration = Math.max(t.integration || 0, 60); t.governorId = null; t.automation = !pCiv?.isPlayer;
      if (state.cities?.[tid]) { state.cities[tid].siege = null; setGarrison(state.cities[tid]); }
      if (state.production?.[tid]) state.production[tid] = { queue: [] };
    }
  }
  if (annexedNames.length) clauses.push(`annexed ${annexedNames.slice(0, 3).join(', ')}${annexedNames.length > 3 ? ` +${annexedNames.length - 3} more` : ''}`);
  if (!captureFn && tCiv && annex.includes(tCiv.capitalId)) {
    const rem = Object.values(state.territories || {}).filter(t => t.owner === targetId);
    if (rem.length) tCiv.capitalId = rem[0].id; else tCiv.alive = false;
  }

  // 2. War Reparations
  if (deal.reparations && tCiv?.alive) {
    state.reparations ??= [];
    state.reparations.push({ from: targetId, to: proposerId, until: (state.turn || 0) + 10, pct: 0.2 });
    clauses.push('10-turn War Reparations (5% of current gold per turn)');
  }

  // 3. Force Vassalage
  if (deal.vassalize && rel && tCiv?.alive) {
    rel.overlord = proposerId;
    clauses.push(`${tCiv.displayName} became a vassal`);
  }

  // 4. Humiliate / Demilitarize
  if (deal.humiliate) {
    if (state.resources?.[proposerId]) state.resources[proposerId].influence = (state.resources[proposerId].influence || 0) + 20;
    let cut = 0;
    if (tCiv?.alive) for (const a of Object.values(state.armies || {})) {
      if (a.owner !== targetId) continue;
      for (const u of Object.keys(a.units || {})) { const k = Math.floor(a.units[u] / 3); if (k > 0) { a.units[u] -= k; cut += k; } }
    }
    clauses.push(`Humiliated (+20 Influence${cut ? `, ${cut} regiments disbanded` : ''})`);
  }

  // 5. Close the war cleanly (a nation annexed out of existence has no peace left to sign). The treaty is noted on
  // the pair first so that the war goal can be judged against it (sim/war_goals.js settleWarGoal).
  if (rel) rel.treaty = { by: proposerId, annex, reparations: !!deal.reparations, vassalize: !!deal.vassalize, humiliate: !!deal.humiliate };
  if (makePeaceFn && tCiv?.alive) makePeaceFn(state, proposerId, targetId);
  // makePeace() clears the war status; restore the vassal relationship after it runs.
  if (deal.vassalize && tCiv?.alive) { rel.status = 'alliance'; rel.overlord = proposerId; }
  if (deal.humiliate && rel) rel.truceUntil = (state.turn || 0) + (campaignOf(state) === 'isles' ? 5 : 15);

  const keepText = Object.entries(kept).map(([id, tids]) => `${state.civilizations?.[id]?.displayName} keep${state.civilizations?.[id]?.isPlayer ? '' : 's'} ${tids.slice(0, 3).map(t => state.cities?.[t]?.name ?? t).join(', ')}${tids.length > 3 ? ` +${tids.length - 3} more` : ''}`).join('; ');
  const summary = clauses.length
    ? `Treaty signed with ${tCiv?.displayName || targetId}: ${clauses.join('; ')}.`
    : keepText ? `Peace signed with ${tCiv?.displayName || targetId}: ${keepText}.` : `White Peace signed with ${tCiv?.displayName || targetId}.`;

  if (newsFn) {
    newsFn({
      kind: 'peace',
      public: true,
      text: `Peace Conference: ${pCiv?.displayName || proposerId} & ${tCiv?.displayName || targetId} — ${[clauses.join(', '), keepText].filter(Boolean).join('; ') || 'White Peace'}.`,
      civIds: [proposerId, targetId],
      importance: 3,
    });
  }

  return { ok: true, summary, clauses };
}

/** Tick active War Reparations each turn: transfer approximately 5% of current debtor gold to the creditor. */
export function tickReparations(state) {
  if (!Array.isArray(state.reparations) || !state.reparations.length) return;
  const keep = [];
  for (const r of state.reparations) {
    if (r.until <= state.turn) continue;
    const fromCiv = state.civilizations?.[r.from], toCiv = state.civilizations?.[r.to];
    if (!fromCiv?.alive || !toCiv?.alive) continue;
    const fromRes = state.resources?.[r.from], toRes = state.resources?.[r.to];
    if (fromRes && toRes && (fromRes.gold || 0) > 5) {
      const pay = Math.max(2, Math.min(fromRes.gold * 0.15, Math.round((fromRes.gold || 0) * (r.pct || 0.2) * 0.25)));
      fromRes.gold = Math.max(0, fromRes.gold - pay);
      toRes.gold = (toRes.gold || 0) + pay;
    }
    keep.push(r);
  }
  state.reparations = keep;
}
