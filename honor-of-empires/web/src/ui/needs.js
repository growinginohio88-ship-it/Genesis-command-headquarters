/**
 * What needs you this turn, told by the bell (CEO, 28 Dec 2026: "utilize the bell at the top left for notifications like
 * that"). Nothing lies over the map: the bell carries the number, and opens on the matters themselves, the gravest first,
 * each one tap away. The turn ends with the play button at the top.
 */
import { courtView } from '../sim/succession.js';
import { isFleet, isAirGroup, realmYield } from '../sim/effects.js';
import { studyChoice } from '../sim/council_help.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Every matter of this turn: { id, level 3|2|1, text, act, go }. `help` marks what the council can do by itself. */
export function mattersOf(ui) {
  const st = ui.st, pid = ui.s.playerId, civ = st.civilizations[pid], out = [], add = (id, level, text, act, go, help = false) => out.push({ id, level, text, act, go, help });
  if (!civ?.alive) return out;
  const ev = st.histEvents?.pending?.[pid], review = ui.turnReview();
  for (const [i, x] of review.crit.entries()) add('crit' + i, 3, x.text, { combat: 'COMMAND', court: 'CHOOSE' }[x.kind] || (x.siege ? 'RELIEVE' : 'LOOK'), x);
  if (ev) add('event', 3, `${ev.title}: they wait for your answer.`, 'ANSWER', { event: ev });
  if (civ.offers?.length) { const o = civ.offers[0], who = st.civilizations[o.fromCivId]?.displayName; add('offer', 2, civ.offers.length > 1 ? `${civ.offers.length} nations wait for an answer.` : `${who || 'A nation'} has made you an offer.`, 'READ', { go: 'diplomacy' }); }
  const wars = Object.entries(st.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid));
  if (wars.length) { const idle = Object.values(st.armies || {}).filter(a => a.owner === pid && !a.order && !isFleet(a) && !isAirGroup(a) && (a.morale ?? 70) >= 45 && !a.auto); if (idle.length) add('idle', 2, idle.length === 1 ? `${idle[0].name} stands idle in wartime.` : `${idle.length} armies stand idle in wartime.`, 'ORDER', { army: idle[0].id }); }
  const y = realmYield(st, pid); if (y.gold < y.upkeepGold) add('gold', 2, 'You spend more gold than you earn.', 'FIX', { go: 'economy' });
  for (const x of review.info) add(x.go, 1, x.text.replace(/\.$/, '') + '.', x.go === 'research' ? 'CHOOSE' : 'BUILD', x, x.go !== 'research' || !!studyChoice(st, pid));
  return out.sort((a, b) => b.level - a.level);
}
/** The top of the bell's list: every matter as one row, and the council at the end when it can take some of them. */
export function needsHtml(list) {
  if (!list.length) return '';
  return `<div class="needs-rows">${list.map((x, i) => `<button class="needs-row l${x.level}" data-needs="${i}"><span>${esc(x.text)}</span><b>${x.act === 'BUILD' ? '<i class="hammer" role="img" aria-label="Build"></i>' : x.act}</b></button>`).join('')}`
    + (list.some(x => x.help) ? '<button class="needs-row council" data-needs="council"><span>Leave research and building to the council.</span><b>DELEGATE</b></button>' : '') + '</div>';
}
/** The number the bell carries: what cannot wait, not every idle workshop. */
export const urgentCount = list => list.filter(x => x.level > 1).length;
export { courtView };
