/**
 * Cooldowns for instant (1-tap) actions — religion, governance and similar actions applied immediately through
 * Session.commitImmediate. Without them an action could be repeated as often as the treasury allowed in a single
 * turn (P1-5, 5 Dec 2026 review). The record lives in CampaignState so it is saved, loaded and shared by the AI.
 */
export const ACTION_COOLDOWNS = {
  // religion
  set_rel_stance: 10, send_inquisitors: 4, raise_holy_order: 3, call_holy_war: 20,
  // governance
  royal_match: 6, adopt_gp: 10, clan_assembly: 5, set_directive: 8, campaign_speech: 3, public_rally: 5,
  nominate_gp: 3, royal_tournament: 6, party_purge: 10, five_year_plan: 10,
};

/** null when the action may be used now, else the reason it cannot. */
export function actionCooldownReason(state, civId, action) {
  const turns = ACTION_COOLDOWNS[action]; if (!turns) return null;
  const last = state.actionCooldowns?.[civId]?.[action];
  if (last == null) return null;
  const ready = last + turns;
  const now = state.turn || 0;
  return now >= ready ? null : `Available again in ${ready - now} turn${ready - now === 1 ? '' : 's'}.`;
}

/** Record that an action was used this turn. */
export function markActionUsed(state, civId, action) {
  if (!ACTION_COOLDOWNS[action]) return;
  state.actionCooldowns ??= {};
  state.actionCooldowns[civId] ??= {};
  state.actionCooldowns[civId][action] = state.turn || 0;
}
