/** Phase 9.5: player authorization for council-generated orders. Plain campaign state, no external side effects.
 * Unknown orders are major by default; only explicitly recognized routine work can execute without approval.
 * Spending at least 25% of any current resource stock also requires approval (initial balance threshold).
 */
const ROUTINE = new Set(['integrate', 'rearm_army', 'upgrade_units', 'build', 'build_road', 'build_rail', 'upgrade_city', 'found_town', 'upgrade_town', 'build_field_work', 'religious_mission']);
const keyPart = value => String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
export function automationCategory(order, cost = {}, stock = {}) {
  if (order.type === 'governance_action') return 'governance:' + keyPart(order.action);
  if (order.type === 'religious_mission' && order.foreign) return 'faith:foreign_mission';
  if (order.type === 'diplomacy') return 'diplomacy:' + keyPart(order.action);
  if (order.type === 'decision') return 'decision:' + keyPart(order.decisionId);
  if (order.type === 'covert_op' && order.opId !== 'recon') return 'covert:' + keyPart(order.opId);
  const routine = ROUTINE.has(order.type) || (order.type === 'covert_op' && order.opId === 'recon');
  if (!routine) return 'order:' + keyPart(order.type);
  if (Object.entries(cost).some(([id, n]) => n > 0 && n >= 0.25 * Math.max(0, stock[id] || 0))) return 'spending:' + keyPart(order.type);
  return null;
}
export function automationRequests(state, civId) {
  return (state.automationApproval?.[civId]?.requests || []).filter(r => r.expires >= state.turn);
}
export function automationPermissions(state, civId) {
  return state.automationApproval?.[civId]?.permissions || {};
}
function record(state, civId) {
  state.automationApproval ??= {};
  const a = state.automationApproval[civId] ??= { requests: [], permissions: {}, declined: {} };
  a.requests ??= []; a.permissions ??= {}; a.declined ??= {};
  a.requests = a.requests.filter(r => r.expires >= state.turn);
  for (const [k, until] of Object.entries(a.declined)) if (until < state.turn) delete a.declined[k];
  return a;
}
export function authorizeAutomationOrder(state, civId, order, cost = {}, sourceSeat = null, sourceTerritory = null) {
  if (civId !== state.playerCivilizationId) return true;
  const category = automationCategory(order, cost, state.resources?.[civId]);
  if (!category) return true;
  const a = record(state, civId);
  if (a.permissions[category] === true) return true;
  const { civId: ignoredCiv, expectedTurn, orderId, ...payload } = order;
  const signature = category + ':' + JSON.stringify(Object.entries(payload).sort(([a],[b]) => a.localeCompare(b)));
  if ((a.declined[signature] ?? -1) >= state.turn || a.requests.some(r => r.id === signature)) return false;
  if (a.requests.length < 12) a.requests.push({ id: signature, category, payload, sourceSeat, sourceTerritory, cost: { ...cost }, created: state.turn, expires: state.turn + 3 });
  return false;
}
/** Called only after a player accepts a currently legal order, or explicitly declines it. */
export function resolveAutomationRequest(state, civId, id, accepted, remember = false) {
  if (civId !== state.playerCivilizationId) return { ok: false, reason: 'Not your nation.' };
  const a = record(state, civId);
  const r = a.requests.find(x => x.id === id);
  if (!r) return { ok: false, reason: 'Request expired or already resolved.' };
  a.requests = a.requests.filter(x => x.id !== id);
  if (!accepted) a.declined[id] = state.turn + 5;
  else if (remember) {
    a.permissions[r.category] = true;
    a.requests = a.requests.filter(x => x.category !== r.category);
  }
  return { ok: true };
}
export function resetAutomationPermission(state, civId, category) {
  if (civId !== state.playerCivilizationId) return { ok: false };
  const a = record(state, civId);
  if (category == null) a.permissions = {};
  else delete a.permissions[category];
  return { ok: true };
}
