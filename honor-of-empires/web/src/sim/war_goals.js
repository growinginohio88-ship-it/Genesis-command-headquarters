/**
 * War goals (diplomacy refinement). Every war now has a goal, chosen when war is declared (or picked for the
 * declarer when none is given: the best just cause it has, else Conquest). The goal decides:
 *  - how the war is seen: nations that border or deal with either side think less of an aggressor without a cause;
 *  - how much more the victim resents it;
 *  - whether the attacker's people feel it (a fading stability modifier for wars without a cause);
 *  - how much the war weighs on stability (wars of defence or with a just cause weigh half);
 *  - what is cheaper at the peace table, and what counts as winning. Holding a claimed province adds war score.
 * Stored on the pair: rel.warGoal = { by, id, target, claimKind, since, taken, score, joined? }. Goals saved by the
 * first war-goal build ({ aggressorId, targetId, territoryId, declaredTurn }) are read through warGoalOf().
 */
import { WAR_GOALS, CHOOSABLE_GOALS, CLAIM_KINDS, MILITARIST_GOVERNMENTS, GOAL_REWARD, PEACE_DISCOUNTS, CLAIMS } from '../data/diplomacy.js';
import { ERA_BY_ID } from '../data/rules.js';
import { opinionOf, addOpinion, grievances } from './opinion.js';
import { claimsOf, claimOn } from './claims.js';
import { knows } from './effects.js';
import { addStabilityModifier } from './administration.js';
import { pairKey } from './util.js';
import { terr } from './world.js';

const nameOf = (state, tid) => state.cities?.[tid]?.name ?? terr(tid)?.name ?? tid;
const popOf = (state, id) => { let p = 0; for (const t of Object.values(state.territories || {})) if (t.owner === id) p += t.pop || 0; return p; };
const CLAIM_ORDER = { seceded: 0, lost: 1, holy: 2, kin: 3, forged: 4 };
const subjectsOf = (state, overlord) => Object.entries(state.diplomacy || {}).filter(([, r]) => r.overlord === overlord).map(([k]) => k.split('|').find(x => x !== overlord)).filter(id => state.civilizations?.[id]?.alive);

/** The war goal on a pair, in the current shape (older saves stored { aggressorId, territoryId, declaredTurn }). */
export function warGoalOf(rel) {
  const g = rel?.warGoal; if (!g) return null;
  if (g.by == null && g.aggressorId != null) { g.by = g.aggressorId; g.target ??= g.territoryId ?? null; g.since ??= g.declaredTurn ?? 0; g.taken ??= 0; g.score ??= 0; if (g.id === 'claim') g.claimKind ??= 'forged'; }
  return g;
}

/** The name of a goal as the player reads it ("Retake Kish", "Press our claim on Ur"…). */
export function goalName(state, g) {
  if (!g) return 'No stated goal';
  if (g.id === 'claim' && g.target) {
    const n = nameOf(state, g.target);
    return g.claimKind === 'lost' || g.claimKind === 'seceded' ? `Retake ${n}` : g.claimKind === 'kin' ? `Unite our people in ${n}` : g.claimKind === 'holy' ? `Free the holy site of ${n}` : `Press our claim on ${n}`;
  }
  return WAR_GOALS[g.id]?.name ?? g.id;
}
export function goalAggression(g) { const W = WAR_GOALS[g?.id]; if (!W) return 0; return W.aggression ?? CLAIM_KINDS[g.claimKind]?.aggression ?? 3; }

/** Every goal the attacker could declare against the target, each with ok: true or the reason it is not open. */
export function availableWarGoals(state, attackerId, targetId) {
  const out = [];
  const claims = claimsOf(state, attackerId, { holder: targetId })
    .sort((a, b) => (CLAIM_ORDER[a.kind] ?? 9) - (CLAIM_ORDER[b.kind] ?? 9) || (state.territories[b.tid]?.pop || 0) - (state.territories[a.tid]?.pop || 0) || (a.tid < b.tid ? -1 : 1));
  for (const c of claims.slice(0, 6)) {
    const g = { id: 'claim', target: c.tid, claimKind: c.kind };
    out.push({ ...g, name: goalName(state, g), ok: true, aggression: goalAggression(g), victim: 0, stability: 0, justified: true, text: `${CLAIM_KINDS[c.kind]?.name ?? 'Claim'}. ${WAR_GOALS.claim.text}` });
  }
  if (!claims.length) out.push({ id: 'claim', target: null, name: WAR_GOALS.claim.name, ok: `Needs ${WAR_GOALS.claim.needs.toLowerCase()} (forge one, or lose land to them)`, aggression: 3, victim: 0, stability: 0, justified: true, text: WAR_GOALS.claim.text });
  const gr = grievances(state, attackerId, targetId);
  const humil = opinionOf(state, attackerId, targetId) <= -25 || opinionOf(state, targetId, attackerId) <= -25;
  const sub = !knows(state, attackerId, 'feudalism') ? 'Needs Feudalism' : popOf(state, targetId) > popOf(state, attackerId) * 0.5 ? 'They are more than half your size' : true;
  const add = (id, ok, extra = {}) => { const W = WAR_GOALS[id]; out.push({ id, target: null, name: W.name, ok, aggression: W.aggression, victim: W.victim || 0, stability: W.stability || 0, justified: !!W.justified, text: W.text, ...extra }); };
  add('retaliation', gr.length ? true : `Needs ${WAR_GOALS.retaliation.needs.toLowerCase()}`, gr.length ? { why: gr.map(x => `${x.label} ${x.value}`).join(', ') } : {});
  const freed = subjectsOf(state, targetId).filter(id => id !== attackerId);
  add('liberation', freed.length ? true : `Needs ${WAR_GOALS.liberation.needs.toLowerCase()}`, freed.length ? { why: freed.map(id => state.civilizations[id].displayName).join(', ') } : {});
  add('humiliate', humil ? true : `Needs ${WAR_GOALS.humiliate.needs.toLowerCase()}`);
  add('subjugate', sub);
  add('conquest', true);
  return out;
}
/** The goal a declaration without one gets: the best just cause, else the least resented. */
export function pickWarGoal(state, attackerId, targetId) {
  const g = availableWarGoals(state, attackerId, targetId).find(x => x.ok === true) || { id: 'conquest' };
  return { id: g.id, target: g.target ?? null, claimKind: g.claimKind ?? null };
}
/** Validation for a chosen goal (orders.js). */
export function checkWarGoal(state, attackerId, targetId, goalId, target = null) {
  if (!CHOOSABLE_GOALS.includes(goalId)) return 'Unknown war goal';
  if (goalId === 'claim') {
    if (target) return claimOn(state, attackerId, target)?.holder === targetId ? true : 'You hold no claim on that province';
    return claimsOf(state, attackerId, { holder: targetId }).length ? true : `Needs ${WAR_GOALS.claim.needs.toLowerCase()}`;
  }
  return availableWarGoals(state, attackerId, targetId).find(g => g.id === goalId)?.ok ?? 'Unknown war goal';
}
export function resolveGoal(state, attackerId, targetId, goal) {
  if (!goal?.id) return pickWarGoal(state, attackerId, targetId);
  const target = goal.target ?? goal.territoryId ?? null; // territoryId: the order field used by the first build
  if (goal.id === 'claim') {
    const c = target ? claimOn(state, attackerId, target) : null;
    if (c && c.holder === targetId) return { id: 'claim', target, claimKind: c.kind };
    const best = availableWarGoals(state, attackerId, targetId).find(x => x.id === 'claim' && x.ok === true);
    return best ? { id: 'claim', target: best.target, claimKind: best.claimKind } : pickWarGoal(state, attackerId, targetId);
  }
  return { id: goal.id, target, claimKind: goal.claimKind ?? null };
}

/** Nations that see a war: those bordering or dealing with either side. */
export function witnesses(state, a, b) {
  const set = new Set();
  for (const t of Object.values(state.territories || {})) if (t.owner === a || t.owner === b) for (const n of terr(t.id)?.adj || []) { const o = state.territories[n]?.owner; if (o) set.add(o); }
  for (const k of Object.keys(state.diplomacy || {})) { const [x, y] = k.split('|'); if (x === a || x === b) set.add(y); if (y === a || y === b) set.add(x); }
  set.delete(a); set.delete(b);
  return [...set].filter(id => state.civilizations[id]?.alive && !state.civilizations[id].isTribe).sort();
}

/** Record the goal on the pair and apply how it is seen. Called by declareWar once the war has begun. */
export function applyWarGoal(state, rel, attackerId, targetId, goal, say) {
  const g = resolveGoal(state, attackerId, targetId, goal);
  const W = WAR_GOALS[g.id] || WAR_GOALS.conquest;
  rel.warGoal = { by: attackerId, id: g.id, target: g.target ?? null, claimKind: g.claimKind ?? null, since: state.turn || 0, taken: 0, score: 0 };
  if (W.victim) addOpinion(state, targetId, attackerId, 'unprovoked', W.victim);
  const ag = goalAggression(g);
  if (ag) for (const w of witnesses(state, attackerId, targetId)) addOpinion(state, w, attackerId, 'aggression', -ag);
  const civ = state.civilizations[attackerId];
  if (W.stability && civ && !MILITARIST_GOVERNMENTS.includes(civ.government) && !civ.isTribe)
    addStabilityModifier(state, attackerId, { id: `war_goal:${g.id}:${targetId}`, label: g.id === 'conquest' ? 'War without a cause' : `War goal: ${W.name}`, amount: W.stability, turns: 6, fade: true });
  return rel.warGoal;
}
/** Allies and pacts drawn in: the war is theirs too, with no goal of their own. */
export function joinWarGoal(state, rel, aggressorId) {
  if (!rel.warGoal) rel.warGoal = { by: aggressorId, id: 'conquest', target: null, since: state.turn || 0, taken: 0, score: 0, joined: true };
}
/** Did the attacker reach its goal so far? */
export function goalHeld(state, rel) {
  const g = warGoalOf(rel); if (!g) return false;
  if (g.target) return state.territories[g.target]?.owner === g.by;
  if (g.id === 'conquest') return (g.taken || 0) > 0;
  const k = Object.keys(rel.warScore || {}); const mine = rel.warScore?.[g.by] || 0; const theirs = k.filter(x => x !== g.by).reduce((a, x) => a + (rel.warScore[x] || 0), 0);
  return mine - theirs >= (g.id === 'humiliate' ? 10 : 1);
}
/** Each turn: holding the claimed province adds war score for the attacker. */
export function warGoalTurn(state) {
  for (const rel of Object.values(state.diplomacy || {})) {
    const g = warGoalOf(rel); if (rel.status !== 'war' || !g || g.joined || !g.target) continue;
    const W = WAR_GOALS[g.id]; if (!W?.scorePerTurn) continue;
    if (state.territories[g.target]?.owner !== g.by || (g.score || 0) >= W.scoreCap) continue;
    rel.warScore ??= {}; rel.warScore[g.by] = (rel.warScore[g.by] || 0) + W.scorePerTurn; g.score = (g.score || 0) + W.scorePerTurn;
  }
}
/** capture(): count land the attacker takes from the defender in a goal war. */
export function noteGoalCapture(state, oldOwner, newOwner) {
  const g = warGoalOf(state.diplomacy?.[pairKey(oldOwner, newOwner)]); if (g && g.by === newOwner) g.taken = (g.taken || 0) + 1;
}

/** At peace (makePeace): was the goal achieved? Winners gain influence and a stability lift; a defender who saw a
 *  goal fail is heartened. No side is punished for failing. rel.treaty is set by peace conferences just before. */
export function settleWarGoal(state, a, b, rel, say) {
  const g = warGoalOf(rel); const treaty = rel.treaty || {};
  if (g) rel.lastWarGoal = g;
  delete rel.warGoal; delete rel.treaty;
  if (!g || g.joined) return null;
  const by = g.by, other = by === a ? b : a;
  const margin = (rel.warScore?.[by] || 0) - (rel.warScore?.[other] || 0);
  const mine = treaty.by === by;
  let achieved;
  switch (g.id) {
    case 'claim': achieved = state.territories[g.target]?.owner === by; break;
    case 'conquest': achieved = (g.taken || 0) > 0; break;
    case 'subjugate': achieved = (mine && !!treaty.vassalize); break;
    case 'humiliate': achieved = (mine && !!treaty.humiliate) || margin >= 10; break;
    case 'retaliation': achieved = margin > 0 || (mine && !!(treaty.reparations || treaty.humiliate)); break;
    case 'independence': achieved = !!state.civilizations[by]?.alive; break;
    case 'liberation': achieved = margin > 0 || (mine && Object.keys(treaty).length > 1); break;
    default: achieved = margin > 0 || (!!g.target && state.territories[g.target]?.owner === by);
  }
  const civ = state.civilizations[by], foe = state.civilizations[other];
  if (achieved && civ?.alive) {
    const ei = ERA_BY_ID[civ.eraId]?.index ?? 0;
    const inf = GOAL_REWARD.influence + GOAL_REWARD.influencePerEra * ei;
    if (state.resources?.[by]) state.resources[by].influence = (state.resources[by].influence || 0) + inf;
    addStabilityModifier(state, by, { id: `war_goal_won:${other}`, label: 'War goal achieved', amount: GOAL_REWARD.stability, turns: GOAL_REWARD.stabilityTurns });
    if (g.id === 'liberation') for (const v of subjectsOf(state, other)) { // every subject of the beaten overlord goes free
      const r = state.diplomacy[pairKey(other, v)]; r.status = 'peace'; delete r.overlord;
      addOpinion(state, v, by, 'liberated', 25);
      say?.({ kind: 'diplomacy', text: `${state.civilizations[v].displayName} ${state.civilizations[v].isPlayer ? 'are' : 'is'} freed from ${foe?.displayName ?? 'its overlord'} by ${civ.displayName}.`, civIds: [v, by, other], importance: (state.civilizations[v].isPlayer || civ.isPlayer || foe?.isPlayer) ? 2 : 0, public: true });
    }
    if (civ.isPlayer || foe?.isPlayer) say?.({ kind: 'peace', text: `${civ.displayName} achieve${civ.isPlayer ? '' : 's'} ${civ.isPlayer ? 'your' : 'their'} war goal: ${goalName(state, g)} (+${inf} influence).`, civIds: [by, other], importance: 2 });
  } else if (!achieved && foe?.alive && g.id !== 'independence') {
    addStabilityModifier(state, other, { id: `war_goal_held:${by}`, label: 'Held off the invaders', amount: GOAL_REWARD.defenderStability, turns: GOAL_REWARD.stabilityTurns });
    if (civ?.isPlayer || foe.isPlayer) say?.({ kind: 'peace', text: `${civ?.displayName ?? 'The attackers'} end the war without reaching ${civ?.isPlayer ? 'your' : 'their'} goal (${goalName(state, g)}).`, civIds: [by, other], importance: 2 });
  }
  return { goal: g, achieved };
}

/** Peace-table price factor for one province or clause, from claims and the proposer's war goal. */
export function peaceCostFactor(state, proposerId, targetId, { tid = null, clause = null } = {}) {
  if (tid) return claimOn(state, proposerId, tid) ? CLAIMS.peaceDiscount : 1;
  const g = warGoalOf(state.diplomacy?.[pairKey(proposerId, targetId)]);
  if (clause && g && g.by === proposerId) return PEACE_DISCOUNTS[clause]?.[g.id] ?? 1;
  return 1;
}
/** How much one war weighs on a nation's stability: wars of defence and wars with a just cause weigh half. */
export function warStabilityWeight(state, civId, rel) {
  const g = warGoalOf(rel); if (!g) return 1;
  if (g.by !== civId) return 0.5;
  return WAR_GOALS[g.id]?.justified ? 0.5 : 1;
}
