/**
 * Compatibility layer for the first directional-opinion build. The engine is sim/opinion.js (each side's own
 * opinion, made of named reasons: standing ones that build every year and memories that fade), sim/claims.js and
 * sim/war_goals.js. These exports keep the nation dossier (ui/game_ui.js) and older callers working on it.
 */
import { opinionOf, opinionReasons } from './opinion.js';
import { availableWarGoals as warGoalsFor } from './war_goals.js';


/** What `viewerId` thinks of `targetId`, and why: { opinion, reasons: [{ id, label, value, perYear }] }. */
export function diplomaticView(state, viewerId, targetId) {
  return {
    opinion: Math.round(opinionOf(state, viewerId, targetId)),
    reasons: opinionReasons(state, viewerId, targetId).map(r => ({ id: r.id, label: r.label, value: Math.round(r.value), perYear: r.perYear || 0 })).filter(r => r.value),
  };
}



/** Every war goal against a nation, each with ok: true or the reason it is not open yet, for the declare-war menu:
 *  [{ id, name, territoryId, text, ok }]. Orders carry warGoal and goalTerritoryId (or goalTarget). */
export function availableWarGoals(state, aggressorId, targetId) {
  return warGoalsFor(state, aggressorId, targetId).map(g => ({ id: g.id, name: g.name, territoryId: g.target || null, text: g.why ? `${g.text} (${g.why})` : g.text, ok: g.ok }));
}

