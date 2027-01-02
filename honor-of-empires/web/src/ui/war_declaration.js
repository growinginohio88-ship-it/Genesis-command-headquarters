/**
 * Declaring war, in one place and one step (CEO, 27 December 2026: "Make sure it's easy to declare war").
 *
 * The same screen opens from the command post, from land on the map, from an army's Attack and from a nation's page. It
 * says who is stronger, who would come to their aid and what each reason for war costs, with the best one chosen already.
 */
import { defendersOf } from '../sim/opening_ties.js';
import { availableWarGoals } from '../sim/war_goals.js';
import { orderCost, validateOrder, atWar } from '../sim/orders.js';
import { forcesFacing, warFoes } from '../sim/war_table.js';
import { pairKey } from '../sim/util.js';
import { flagSvg } from './art.js';
import { mapActionIcon } from './map_buttons.js';
import { popupHeader, presentationEra } from './rc09_presentation.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const men = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n));

/** Why war cannot be declared at all, or true. */
export function warOpen(ui, foe) {
  const st = ui.st, pid = ui.s.playerId;
  return validateOrder({ type: 'diplomacy', action: 'declare_war', targetCivId: foe, civId: pid, orderId: 'probe', expectedTurn: st.turn }, st, ui.s.pending);
}
/** Every goal that can be chosen now, cheapest just cause first. */
export function warChoices(ui, foe) {
  const st = ui.st, pid = ui.s.playerId;
  return availableWarGoals(st, pid, foe).filter(g => g.ok === true).map(g => {
    const order = { type: 'diplomacy', action: 'declare_war', targetCivId: foe, warGoal: g.id, goalTarget: g.target || null };
    return { ...g, order, cost: orderCost(st, { ...order, civId: pid }).influence || 0 };
  }).map(g => ({ ...g, can: ui.probe(g.order) })).sort((a, b) => Number(b.can === true) - Number(a.can === true) || Number(b.justified) - Number(a.justified) || a.cost - b.cost);
}

/** The screen. `then` runs once the war has begun (an army sets off, the command post opens again). */
export function openWarDeclaration(ui, foe, then = null) {
  const st = ui.st, pid = ui.s.playerId, them = st.civilizations[foe]; if (!them) return;
  if (atWar(st, pid, foe)) { then?.(); return; }
  const open = warOpen(ui, foe);
  if (open !== true) { ui.toast(`${them.displayName}: ${open}.`, true); return; }
  const list = warChoices(ui, foe), f = forcesFacing(st, pid, foe), lands = id => Object.values(st.territories).filter(t => t.owner === id).length, aid = defendersOf(st, foe, pid), un = Object.values(st.organisations || {}).find(g => g.kind === 'world' && g.members.includes(foe));
  let pick = Math.max(0, list.findIndex(g => g.can === true));
  const m = document.createElement('div'); m.className = 'modal war-declare';
  const draw = () => {
    const g = list[pick], total = f.us.men + f.them.men || 1;
    m.innerHTML = `<div class="card" data-era="${presentationEra(st.civilizations[pid].eraId)}" role="dialog" aria-modal="true" aria-label="Declare war on ${esc(them.displayName)}">${popupHeader(st.civilizations[pid].eraId,"military","Declare war")}
      <div class="wd-sides"><div>${flagSvg(st.civilizations[pid], 'md')}<b>${esc(st.civilizations[pid].displayName)}</b><span>${men(f.us.men)} soldiers · ${lands(pid)} lands</span></div><div>${flagSvg(them, 'md')}<b>${esc(them.displayName)}</b><span>${f.them.armies ? men(f.them.men) + ' soldiers seen' : 'army not seen'} · ${lands(foe)} lands</span></div></div>
      <i class="wd-bar" style="--us:${Math.round(f.us.men / total * 100)}%" aria-hidden="true"></i>
      ${aid.length ? `<p class="note wd-aid"><b>Will fight beside them:</b> ${esc(aid.slice(0, 4).map(id => st.civilizations[id].displayName).join(', '))}${aid.length > 4 ? ` and ${aid.length - 4} more` : ''}.</p>` : '<p class="note wd-aid">They have no ally who would join them.</p>'}
      ${un ? `<p class="note wd-aid">The ${esc(un.name)} will condemn an attack: 30 influence lost, and every member thinks less of you.</p>` : ''}
      <div class="sec">WHY WE FIGHT</div><div class="wd-goals" role="radiogroup">${list.map((x, k) => `<button type="button" class="wd-goal" role="radio" aria-checked="${k === pick}" data-goal="${k}" ${x.can === true ? '' : 'disabled'}><b>${esc(x.name)}</b><em>✶${x.cost}</em><small>${esc(x.can === true ? x.text : x.can)}</small></button>`).join('')}</div>
      <div class="acts wd-acts"><button class="act" data-wd="no">CANCEL</button><button class="act danger wd-go" data-wd="yes" ${g?.can === true ? '' : 'disabled'}>DECLARE WAR</button></div></div>`;
  };
  draw(); m.dismissOutside = () => m.remove();
  m.addEventListener('click', e => {
    const goal = e.target.closest('[data-goal]'); if (goal) { pick = Number(goal.dataset.goal); draw(); return; }
    const b = e.target.closest('[data-wd]'); if (!b) return; m.remove(); if (b.dataset.wd !== 'yes') return;
    const r = ui.order(list[pick].order); if (!r.accepted) { ui.toast(r.reason, true); return; } ui.refresh(); then?.();
  });
  ui.root.append(m);
}
/** Choose whom to fight: the neighbours first, everybody else we know behind them. */
export function chooseWarTarget(ui) {
  const st = ui.st, pid = ui.s.playerId, near = warFoes(st, pid).filter(f => !f.war).map(f => f.id);
  const known = new Set(Object.values(st.territories).map(t => ui.map?.knownTerritory?.(t.id)?.owner).filter(o => o && o !== pid && !atWar(st, pid, o) && st.civilizations[o]?.alive));
  const ids = [...new Set([...near, ...known])].filter(id => warOpen(ui, id) === true);
  if (!ids.length) { ui.toast('No nation you know can be attacked now: they are allies, or a truce still holds.', true); return; }
  ui.chooserList('Declare war on', ids.map(id => [id, `${st.civilizations[id].displayName}${near.includes(id) ? ' · neighbor' : ''}`]), id => openWarDeclaration(ui, id), true, 'Search nations');
}
/** The button itself, the same wherever it stands. */
export const warButton = (foe, label = 'DECLARE WAR') => `<button type="button" class="act danger declare-war" data-a="declare-war" data-c="${esc(foe || '')}"><span class="ma-inline">${mapActionIcon('war')}</span>${esc(label)}</button>`;
