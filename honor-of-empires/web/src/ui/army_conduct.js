/**
 * How an army fights (27 Dec 2026): three plain questions on one page instead of three lists in three places.
 *   1 Posture  what it does between orders      2 Plan  how the battle is fought      3 Tactic  the move, and what it beats
 * and, below, who gets the plunder. Each choice shows what it gives in green and what it costs in red.
 */
import { OP_STANCES } from '../data/sandbox_traits.js';
import { TACTICS, tacticBeats } from '../data/rules.js';
import { BATTLE_PLANS } from '../sim/war_depth.js';
import { SPOILS } from '../sim/plunder.js';
import { tacticsFor, tacticEligibility } from '../sim/tactics.js';
import { knows, isFleet, isAirGroup } from '../sim/effects.js';
import { TECH_BY_ID } from '../data/rules.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = (n, word) => n ? `<i class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : '−'}${Math.abs(n)}% ${word}</i>` : '';
const POSTURE = {
  normal: '<i>No bonus, no cost</i>', ambush: chip(10, 'defense') + chip(20, 'in rough land') + '<i class="down">Slower</i>', night_attack: chip(10, 'attack, veterans') + chip(-5, 'attack, others'),
  forced_march: '<i class="up">Faster</i>' + chip(-15, 'defense'), rest: '<i class="up">Heals twice as fast</i>' + chip(-10, 'attack') + '<i class="down">Slower</i>', scorched_earth: '<i class="up">Starves the enemy</i>',
};
const card = ({ on, name, facts, attrs, off = '' }) => `<button class="conduct${on ? ' on' : ''}" aria-pressed="${!!on}" ${attrs} ${off ? 'disabled' : ''}><b>${esc(name)}</b><span>${off ? `<em>${esc(off)}</em>` : facts}</span></button>`;
const planFacts = p => p.id === 'standard' ? '<i>No bonus, no cost</i>' : chip(p.atkPct, 'attack') + chip(p.defPct, 'defense') + chip(p.siegePct, 'siege') + (p.casMult !== 1 ? `<i class="${p.casMult < 1 ? 'up' : 'down'}">${p.casMult < 1 ? '−' : '+'}${Math.round(Math.abs(p.casMult - 1) * 100)}% losses</i>` : '');
/** Names of the tactics this one beats, and is beaten by, among those that can meet it in this age. */
export function rivalsOf(id, pool) { const beats = pool.filter(x => tacticBeats(id, x)), loses = pool.filter(x => tacticBeats(x, id)); return { beats, loses }; }
const names = ids => ids.slice(0, 3).map(x => TACTICS[x].name).join(', ');

export function conductHtml(ui, a) {
  const st = ui.st, pid = ui.s.playerId, land = !isFleet(a) && !isAirGroup(a), section = (n, title, body, cls = '') => `<div class="sec conduct-h"><b>${n}</b> ${title}</div><div class="conducts${cls}">${body}</div>`;
  let h = '';
  if (land) {
    h += section(1, 'POSTURE', Object.values(OP_STANCES).map(o => card({ on: (a.opStance || 'normal') === o.id, name: o.name, facts: POSTURE[o.id], attrs: `data-a="set-op-stance" data-id="${esc(a.id)}" data-op="${o.id}" title="${esc(o.text)}"` })).join(''));
    h += section(2, 'BATTLE PLAN', Object.values(BATTLE_PLANS).map(p => card({ on: (a.battlePlan || 'standard') === p.id, name: p.name, facts: planFacts(p), off: p.requires && !knows(st, pid, p.requires) ? `Needs ${TECH_BY_ID[p.requires]?.name || p.requires}` : '', attrs: `data-a="set-plan" data-id="${esc(a.id)}" data-plan="${p.id}" title="${esc(p.desc)}"` })).join(''));
  }
  const list = tacticsFor(st, a), pool = list.map(x => x[0]), current = ui.pendingFor(o => o.type === 'set_tactic' && o.armyId === a.id).at(-1)?.tactic || a.tactic;
  if (list.length) h += section(land ? 3 : 1, 'TACTIC', list.map(([id, t]) => { const r = rivalsOf(id, pool), why = tacticEligibility(st, a, id), order = { type: 'set_tactic', armyId: a.id, tactic: id };
    return card({ on: current === id, name: t.name, off: why === true ? '' : why, facts: `${r.beats.length ? `<i class="up">Beats ${esc(names(r.beats))}</i>` : ''}${r.loses.length ? `<i class="down">Loses to ${esc(names(r.loses))}</i>` : ''}`, attrs: `data-a="order" data-o='${esc(JSON.stringify(order))}' title="${esc(t.text)}"` }); }).join(''));
  if (land) {
    const c = st.civilizations[pid].spoils || 'treasury';
    h += section(4, 'PLUNDER AND CAPTURED CITIES', Object.values(SPOILS).map(s => card({ on: c === s.id, name: s.name, facts: { treasury: '<i>All to the nation</i>', share: '<i class="up">Some morale</i>', soldiers: '<i class="up">Morale, rest, experience</i>' }[s.id], attrs: `title="${esc(s.text)}" data-a="set-spoils" data-spoils="${s.id}"` })).join(''), ' three')
      + `<div class="conducts three">${[['occupy', 'Occupy', '<i class="up">City kept whole</i>'], ['sack', 'Sack', '<i class="up">Takes their gold</i><i class="down">City damaged</i>'], ['raze', 'Raze', '<i class="up">Some gold</i><i class="down">City destroyed</i>']].map(([f, name, facts]) => card({ on: (ui.fate || 'occupy') === f, name, facts, attrs: `data-a="set-fate" data-fate="${f}"` })).join('')}</div>`;
  }
  return h;
}
