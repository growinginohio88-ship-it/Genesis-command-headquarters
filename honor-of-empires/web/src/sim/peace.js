/**
 * Honor of Empires — Build 1.7 Negotiated Peace Conferences (Age of History II style).
 * Spend War Score to annex specific provinces, demand War Reparations, force vassalage,
 * humiliate rivals, or liberate conquered lands.
 */

import { peaceCostFactor } from './war_goals.js';
import { claimOn } from './claims.js';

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
  const turns = Math.max(0, (state.turn || 0) - (rel.since || 0));
  const raw = Math.round(net * 3.5 + (net >= 0 && turns >= 5 ? 10 : 0) + (net > 8 ? 12 : 0));
  return Math.max(0, Math.min(200, raw));
}

/** War Score cost of a clause for this proposer: its war goal can make one cheaper (sim/war_goals.js). */
export function clauseCost(state, proposerId, targetId, clauseId) {
  const base = PEACE_CLAUSES[clauseId]?.cost ?? 0;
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

/** Evaluate whether the target will accept a negotiated Peace Treaty deal. */
export function evaluatePeaceDeal(state, proposerId, targetId, deal = {}) {
  const proposer = state.civilizations?.[proposerId];
  const target = state.civilizations?.[targetId];
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  if (!proposer?.alive || !target?.alive || proposerId === targetId || rel?.status !== 'war') {
    return { budget: 0, totalCost: 0, remaining: 0, willAccept: false, reason: 'A peace conference requires two living civilizations currently at war.' };
  }
  const budget = peaceBudget(state, proposerId, targetId);
  const annex = [...new Set(Array.isArray(deal.annex) ? deal.annex : [])];
  let totalCost = 0;
  for (const tid of annex) totalCost += territoryPeaceCost(state, tid, targetId, proposerId);
  for (const c of ['reparations', 'vassalize', 'humiliate']) if (deal[c]) totalCost += clauseCost(state, proposerId, targetId, c);

  const whitePeace = totalCost === 0;
  const turns = Math.max(0, (state.turn || 0) - (rel?.since || 0));
  const willAccept = whitePeace ? (budget > 0 || turns >= 4) : (totalCost <= budget);

  return {
    budget,
    totalCost,
    remaining: budget - totalCost,
    willAccept,
    reason: willAccept ? 'Target will accept this treaty.' : `Demands (${totalCost} pts) exceed your War Score leverage (${budget} pts).`,
  };
}

/** Execute an accepted negotiated Peace Treaty immediately on game state. */
export function executePeaceDeal(state, proposerId, targetId, deal = {}, makePeaceFn, newsFn, captureFn = null) {
  const ev = evaluatePeaceDeal(state, proposerId, targetId, deal);
  if (!ev.willAccept) return { ok: false, reason: ev.reason };

  const pCiv = state.civilizations?.[proposerId];
  const tCiv = state.civilizations?.[targetId];
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  const clauses = [];

  // 1. Annex selected provinces
  const annex = [...new Set(Array.isArray(deal.annex) ? deal.annex : [])].filter(tid => state.territories?.[tid]?.owner === targetId);
  const annexedNames = [];
  for (const tid of annex) {
    const t = state.territories[tid];
    annexedNames.push(state.cities?.[tid]?.name ?? tid);
    if (captureFn) {
      // the same hand-over as a conquest: build queue cleared, governors recalled, capital moved, a nation with no land left falls
      captureFn(state, t, proposerId, 'occupy', null);
      t.integration = Math.max(t.integration || 0, 60); // ceded by treaty, not taken by storm
    } else {
      t.owner = proposerId; t.integration = Math.max(t.integration || 0, 60); t.governorId = null; t.automation = !pCiv?.isPlayer;
      if (state.cities?.[tid]) { state.cities[tid].siege = null; state.cities[tid].garrison = {}; }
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
  if (deal.humiliate && rel) rel.truceUntil = (state.turn || 0) + 15;

  const summary = clauses.length
    ? `Treaty signed with ${tCiv?.displayName || targetId}: ${clauses.join('; ')}.`
    : `White Peace signed with ${tCiv?.displayName || targetId}.`;

  if (newsFn) {
    newsFn({
      kind: 'peace',
      public: true,
      text: `Peace Conference: ${pCiv?.displayName || proposerId} & ${tCiv?.displayName || targetId} — ${clauses.length ? clauses.join(', ') : 'White Peace'}.`,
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
