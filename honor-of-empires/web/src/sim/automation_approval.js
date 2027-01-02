/** Phase 9.5: player authorization for council-generated orders. Plain campaign state, no external side effects.
 * Unknown orders are major by default; only explicitly recognized routine work can execute without approval.
 * B975-01: extraordinary spending is measured against net income with a resource-specific floor, not current stock.
 * Routine expensive proposals are nonurgent; major decisions take priority.
 */
import { officeRunsCities, decidesAloneAt, seatActs } from './duties.js';
const ROUTINE = new Set(['integrate', 'rearm_army', 'upgrade_units', 'build', 'build_road', 'build_rail', 'upgrade_city', 'found_town', 'upgrade_town', 'build_field_work', 'religious_mission', 'religious_stance']);
const SPEND_FLOOR = Object.freeze({gold:150,wood:100,stone:100,food:100,influence:25,manpower:10});
export const isUrgentApproval = request => !String(request.category||'').startsWith('spending:');
// Same spending policy used by governors; remembered permissions cannot bypass it.
export function automationReserveFraction(state,civId) {
  const level=state.civilizations?.[civId]?.automationPolicy?.spending;
  return [.75,.60,.45,.35,.20,.10][level??3]??.35;
}
export function automationKeepsReserve(state,civId,cost={}) {
  const stock=state.resources?.[civId]||{};
  const reserve=automationReserveFraction(state,civId);
  return Object.entries(cost).every(([id,n])=>!(n>0)||(Number(stock[id])||0)-n>=Math.max(0,(Number(stock[id])||0)*reserve-1));
}
// Never left to an official, whatever the player allowed them.
const PLAYER_ONLY = /^(diplomacy:declare_war|order:(wmd|nuclear|doomsday))/;
const decidesAlone = (state,civId,seat,category) => decidesAloneAt(state,civId,seat) && !PLAYER_ONLY.test(category);
const keyPart = value => String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
export function automationCategory(order, cost = {}, stock = {}, income = {}) {
  if (order.type === 'governance_action') return 'governance:' + keyPart(order.action);
  if (order.type === 'religious_mission' && order.foreign) return 'faith:foreign_mission';
  if (order.type === 'diplomacy') return 'diplomacy:' + keyPart(order.action);
  if (order.type === 'decision') return 'decision:' + keyPart(order.decisionId);
  if (order.type === 'covert_op' && order.opId !== 'recon') return 'covert:' + keyPart(order.opId);
  const routine = ROUTINE.has(order.type) || (order.type === 'covert_op' && order.opId === 'recon');
  if (!routine) return 'order:' + keyPart(order.type);
  if (Object.entries(cost).some(([id, n]) => n > Math.max(SPEND_FLOOR[id] ?? 10, 4 * Math.max(0, income[id] || 0)))) return 'spending:' + keyPart(order.type);
  return null;
}
// Pending approvals are not player orders. A paused or lost source must not keep
// submitting them; legacy requests without a source continue through normal validation.
function activeSource(state,civId,request) {
  if (request.sourceSeat==='leader') {
    if (!seatActs(state,civId,'leader') || !state.greatPeople?.[state.civilizations?.[civId]?.leaderGpId]?.alive) return false;
  } else if (request.sourceSeat) {
    if (!seatActs(state,civId,request.sourceSeat)) return false;
    if (state.councils && state.greatPeople) {
      const gp=state.greatPeople[state.councils[civId]?.[request.sourceSeat]];
      if (!gp?.alive || gp.civId!==civId) return false;
    }
  }
  if (request.sourceTerritory && state.territories) {
    const t=state.territories[request.sourceTerritory];
    if (!t || t.owner!==civId || t.automation===false || t.automationOverride===false) return false;
    // A governor may retire or die between turn-policy refreshes. Do not carry
    // their spending approval through that gap, even if the territory flag is still on.
    if (state.greatPeople) {
      const governor=state.greatPeople[t.governorId];
      if ((!governor?.alive || governor.civId!==civId) && !officeRunsCities(state,civId)) return false;
    }
  }
  const armyId=request.payload?.armyId;
  if (armyId && state.armies) {
    const a=state.armies[armyId];
    if (!a || a.owner!==civId || a.automationOverride===false) return false;
    if (request.payload.type==='build_field_work' && a.auto===false) return false;
  }
  return true;
}
export function cancelSeatAutomationRequests(state,civId,seatId) {
  const a=state.automationApproval?.[civId];
  if (a?.requests) a.requests=a.requests.filter(r=>r.sourceSeat!==seatId);
}
export function cancelTerritoryAutomationRequests(state,civId,territoryId) {
  const a=state.automationApproval?.[civId];
  if (a?.requests) a.requests=a.requests.filter(r=>r.sourceTerritory!==territoryId);
}
export function cancelArmyAutomationRequests(state,civId,armyId) {
  const a=state.automationApproval?.[civId];
  if (a?.requests) a.requests=a.requests.filter(r=>r.payload?.armyId!==armyId);
}
export function automationRequests(state, civId) {
  return (state.automationApproval?.[civId]?.requests || []).filter(r => r.expires >= state.turn && activeSource(state,civId,r)).sort((a,b)=>Number(isUrgentApproval(b))-Number(isUrgentApproval(a))||a.created-b.created||a.id.localeCompare(b.id));
}
export function automationOverflow(state,civId) {
  const overflow=state.automationApproval?.[civId]?.overflow;
  return overflow && overflow.turn>=state.turn-1 ? overflow.count || 0 : 0;
}
export function urgentAutomationRequests(state,civId) {
  return automationRequests(state,civId).filter(isUrgentApproval);
}
export function automationPermissions(state, civId) {
  return state.automationApproval?.[civId]?.permissions || {};
}
function record(state, civId) {
  state.automationApproval ??= {};
  const a = state.automationApproval[civId] ??= { requests: [], permissions: {}, declined: {} };
  a.requests ??= []; a.permissions ??= {}; a.declined ??= {};
  a.requests = a.requests.filter(r => r.expires >= state.turn && activeSource(state,civId,r));
  for (const [k, until] of Object.entries(a.declined)) if (until < state.turn) delete a.declined[k];
  return a;
}
export function authorizeAutomationOrder(state, civId, order, cost = {}, sourceSeat = null, sourceTerritory = null) {
  if (civId !== state.playerCivilizationId) return true;
  if (!activeSource(state,civId,{sourceSeat,sourceTerritory,payload:order})) return false;
  let category = automationCategory(order, cost, state.resources?.[civId], state.automationIncome?.[civId] || {});
  // Explicitly chosen spending settings constrain all automatic paid orders.
  // Old campaigns without a chosen slider retain their existing approval behavior.
  const configured=state.civilizations?.[civId]?.automationPolicy?.spending != null;
  const reserveBlocked=configured&&!automationKeepsReserve(state,civId,cost);
  if (!category && reserveBlocked) category='spending:'+keyPart(order.type);
  if (!category) return true;
  if (!reserveBlocked && decidesAlone(state,civId,sourceSeat||(sourceTerritory?'steward':'war'),category)) return true;
  const a = record(state, civId);
  if (a.permissions[category] === true && !reserveBlocked) return true;
  const { civId: ignoredCiv, expectedTurn, orderId, ...payload } = order;
  const signature = category + ':' + JSON.stringify(Object.entries(payload).sort(([a],[b]) => a.localeCompare(b)));
  if ((a.declined[signature] ?? -1) >= state.turn || a.requests.some(r => r.id === signature)) return false;
  const request={ id: signature, category, payload, sourceSeat, sourceTerritory, cost: { ...cost }, created: state.turn, expires: state.turn + 3 };
  // Major proposals may displace a routine one; overflow remains visible, and candidates retry on later turns.
  const limit=96;
  if(a.requests.length<limit) a.requests.push(request);
  else {
    const idx=isUrgentApproval(request)?a.requests.findIndex(r=>!isUrgentApproval(r)):-1;
    if(idx>=0){a.requests.splice(idx,1);a.requests.push(request);}
    if(a.overflow?.turn!==state.turn)a.overflow={turn:state.turn,count:0};
    a.overflow.count++;
  }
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
