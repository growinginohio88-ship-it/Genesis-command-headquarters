/**
 * How an army fights (27 Dec 2026). One choice decides the battle: the formation, shown with the army's own soldiers.
 * Below it, what the army does between battles, and who gets the plunder. Nothing on this page needs a manual.
 */
import { OP_STANCES } from '../data/sandbox_traits.js';
import { TACTICS } from '../data/rules.js';
import { SPOILS } from '../sim/plunder.js';
import { tacticsFor, tacticEligibility, currentTactic } from '../sim/tactics.js';
import { isFleet, isAirGroup } from '../sim/effects.js';
import { TECH_BY_ID } from '../data/rules.js';
import { combatBackground } from './tactical_visual.js';
import { flagSvg } from './art.js';
import { terr } from '../sim/world.js';
import { formationPicture, SAY } from './field_formation.js';
import { tacticOf } from '../sim/systems.js';
import { drillLevel, nextDrill, DRILL_PCT, DRILL_TECHS } from '../sim/drill.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = (n, word) => n ? `<i class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : '−'}${Math.abs(n)}% ${word}</i>` : '';
const POSTURE = {
  normal: '<i>No bonus, no cost</i>', ambush: chip(10, 'defense') + chip(20, 'in rough land') + '<i class="down">Slower</i>', night_attack: chip(10, 'attack, veterans') + chip(-5, 'attack, others'),
  forced_march: '<i class="up">Faster</i>' + chip(-15, 'defense'), rest: '<i class="up">Heals twice as fast</i>' + chip(-10, 'attack') + '<i class="down">Slower</i>', scorched_earth: '<i class="up">Starves the enemy</i>',
};
const card = ({ on, name, facts, attrs, off = '' }) => `<button class="conduct${on ? ' on' : ''}" aria-pressed="${!!on}" ${attrs} ${off ? 'disabled' : ''}><b>${esc(name)}</b><span>${off ? `<em>${esc(off)}</em>` : facts}</span></button>`;
/** The formation an army fights in: one large picture, and small buttons to change it. Six choices or so in any age, all on
 * one screen: better formations retire older ones (data/rules.js TACTIC_REPLACES). Nothing here says what beats what. */
export function formationPicker(ui, a, { attrs } = {}) {
  const st = ui.st, all = tacticsFor(st, a), list = all.filter(([id]) => tacticEligibility(st, a, id) === true), pool = list.map(x => x[0]); if (!list.length) return '';
  const era = st.civilizations[a.owner]?.eraId, tiles = ui.prefs?.battleView === 'tiles', pending = ui.pendingFor(o => o.type === 'set_tactic' && o.armyId === a.id).at(-1)?.tactic;
  const own = pending || (a.tactic && currentTactic(st, a, a.tactic)), now = own && pool.includes(own) ? own : tacticOf(st, a, a.units), t = TACTICS[now];
  const civ = st.civilizations[a.owner], gp = a.generalId && st.greatPeople?.[a.generalId], naval = isFleet(a), ground = combatBackground(naval ? 'naval' : 'land', era, terr(a.territoryId)?.terrain);
  return `<div class="fm" data-era="${esc(era)}"><div class="fm-main">${formationPicture(a.units, now, era, tiles, { ground })}<div class="fm-crest">${flagSvg(civ, 'sm')}<span><small>${gp ? esc(gp.name) : esc(a.name)}</small></span></div>
    <div class="fm-text"><b>${esc(t?.name || '')}</b><em>${esc(SAY[now] || '')}</em><p>${esc(t?.text || '')}</p></div></div>
    <div class="fm-picks" role="group" aria-label="Change formation">${list.map(([id, x]) => `<button class="fm-pick${id === now ? ' on' : ''}" aria-pressed="${id === now}" ${attrs(id)} title="${esc(x.text)}">${formationPicture(a.units, id, era, true, { chart: true })}<b>${esc(x.name)}</b></button>`).join('')}</div></div>`;
}
export function drillLine(st, pid) {
  const lv = drillLevel(st, pid), next = nextDrill(st, pid), pct = x => (Math.round(x * 10) / 10).toString();
  return `<p class="drill"><b>Drill ${lv} of ${DRILL_TECHS.length}</b><span class="drill-bar">${DRILL_TECHS.map((_, i) => `<i${i < lv ? ' class="on"' : ''}></i>`).join('')}</span><span>${lv ? `<i class="up">+${pct(lv * DRILL_PCT)}%</i> strength` : 'Untrained men'}${next ? `. Next: ${esc(TECH_BY_ID[next].name)}` : ''}</span></p>`;
}

/** The page of its own: how this army fights. */
export function formationPage(ui, a) {
  const st = ui.st, land = !isFleet(a) && !isAirGroup(a), foe = Object.values(st.activeEngagements || {}).find(e => e.status === 'active' && [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].includes(a.id)), attacks = foe?.attackerArmyIds?.includes(a.id), last = foe?.log?.filter(r => r.phase !== 'withdrawal').at(-1), theirs = last?.[attacks ? 'defenderTactics' : 'attackerTactics']?.[0] || null;
  return (theirs ? `<p class="fm-enemy">Last round they used <b>${esc(TACTICS[theirs]?.name || theirs)}</b>.</p>` : '') + formationPicker(ui, a, { attrs: id => `data-a="order" data-o='${esc(JSON.stringify({ type: 'set_tactic', armyId: a.id, tactic: id }))}'` }) + (land ? drillLine(st, ui.s.playerId) : '');
}
export function conductHtml(ui, a) {
  const st = ui.st, pid = ui.s.playerId, land = !isFleet(a) && !isAirGroup(a), section = (n, title, body, cls = '') => `<div class="sec conduct-h"><b>${n}</b> ${title}</div><div class="conducts${cls}">${body}</div>`;
  let h = '';
  if (land) h += section(1, 'BETWEEN BATTLES', Object.values(OP_STANCES).map(o => card({ on: (a.opStance || 'normal') === o.id, name: o.name, facts: POSTURE[o.id], attrs: `data-a="set-op-stance" data-id="${esc(a.id)}" data-op="${o.id}" title="${esc(o.text)}"` })).join(''));
  if (land) {
    const c = st.civilizations[pid].spoils || 'treasury';
    h += section(2, 'PLUNDER AND CAPTURED CITIES', Object.values(SPOILS).map(s => card({ on: c === s.id, name: s.name, facts: { treasury: '<i>All to the nation</i>', share: '<i class="up">Some morale</i>', soldiers: '<i class="up">Morale, rest, experience</i>' }[s.id], attrs: `title="${esc(s.text)}" data-a="set-spoils" data-spoils="${s.id}"` })).join(''), ' three')
      + `<div class="conducts three">${[['occupy', 'Occupy', '<i class="up">City kept whole</i>'], ['sack', 'Sack', '<i class="up">Takes their gold</i><i class="down">City damaged</i>'], ['raze', 'Raze', '<i class="up">Some gold</i><i class="down">City destroyed</i>']].map(([f, name, facts]) => card({ on: (ui.fate || 'occupy') === f, name, facts, attrs: `data-a="set-fate" data-fate="${f}"` })).join('')}</div>`;
  }
  return h;
}
