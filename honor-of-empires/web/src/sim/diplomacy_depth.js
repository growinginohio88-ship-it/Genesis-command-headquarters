import { pairKey, clamp } from './util.js';
import { terr } from './world.js';

const liveReasons = (view, turn) => Object.entries(view?.reasons || {})
  .filter(([, reason]) => !reason.until || reason.until > turn);

export function diplomaticView(state, viewerId, targetId) {
  const relation = state.diplomacy?.[pairKey(viewerId, targetId)];
  const view = relation?.views?.[viewerId];
  return {
    opinion: clamp(Math.round((view?.base ?? relation?.opinion ?? 0) + liveReasons(view, state.turn).reduce((n, [, reason]) => n + reason.value, 0)), -100, 100),
    reasons: liveReasons(view, state.turn).map(([id, reason]) => ({ id, ...reason })),
  };
}

export function recordOpinionReason(state, viewerId, targetId, id, label, value, turns = 0) {
  const relation = state.diplomacy[pairKey(viewerId, targetId)];
  if (!relation) return;
  relation.views ??= {};
  relation.views[viewerId] ??= { base: relation.opinion || 0, reasons: {} };
  relation.views[viewerId].reasons ??= {};
  relation.views[viewerId].reasons[id] = { label, value, until: turns ? state.turn + turns : 0 };
}

export function advanceDirectionalOpinion(state, relation, a, b, drift, years) {
  relation.views ??= {};
  for (const id of [a, b]) relation.views[id] ??= { base: relation.opinion || 0, reasons: {} };
  const legacyDelta = (relation.opinion || 0) - (relation._directionalBase ?? relation.opinion ?? 0);
  for (const id of [a, b]) {
    const view = relation.views[id];
    view.base = clamp((view.base + legacyDelta) * Math.pow(0.98, years) + drift * years, -100, 100);
    for (const [key, reason] of Object.entries(view.reasons || {})) if (reason.until && reason.until <= state.turn) delete view.reasons[key];
  }
  relation.opinion = (relation.views[a].base + relation.views[b].base) / 2;
  relation._directionalBase = relation.opinion;
}

export function availableWarGoals(state, aggressorId, targetId) {
  const target = state.civilizations[targetId];
  const goals = [
    { id: 'conquest', name: 'Conquest', text: 'Seize and annex enemy territory through occupation and the peace conference.' },
    { id: 'humiliate', name: 'Humiliate', text: 'Break the rival’s prestige and demand influence or reparations at peace.' },
  ];
  const claims = state.claims?.[aggressorId] || {};
  for (const [territoryId, claim] of Object.entries(claims)) if (claim.targetId === targetId && state.territories?.[territoryId]?.owner === targetId) {
    goals.unshift({ id: 'claim', name: `Claim ${state.cities?.[territoryId]?.name || terr(territoryId)?.name || territoryId}`, territoryId, text: 'Press a recognized territorial claim. Taking the claimed province carries less diplomatic backlash.' });
  }
  if (target?.overlord || Object.values(state.diplomacy || {}).some(r => r.overlord === targetId)) {
    goals.push({ id: 'liberation', name: 'Liberation', text: 'Break vassalage and release nations dominated by the target.' });
  }
  return goals;
}

export function validWarGoal(state, aggressorId, targetId, goalId, territoryId = null) {
  return availableWarGoals(state, aggressorId, targetId).some(goal => goal.id === goalId && (!goal.territoryId || goal.territoryId === territoryId));
}
