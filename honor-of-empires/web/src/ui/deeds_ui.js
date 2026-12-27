/** What people are known for, on their cards and pages (sim/deeds.js). */
import { earnedTraits, nextTraits, CIRCUMSTANCES } from '../sim/deeds.js';
import { GRADE, traitText } from '../data/deed_traits.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const up = s => s.charAt(0).toUpperCase() + s.slice(1);
/** Up to three names, for lists and pickers. */
export function deedChips(gp, limit = 3) {
  const list = earnedTraits(gp); if (!list.length) return '';
  return `<div class="deed-chips">${list.slice(0, limit).map(x => `<span class="${x.trait.flaw ? 'flaw' : 'g' + x.grade}">${esc(x.trait.name)}${x.grade > 1 ? ' ' + GRADE[x.grade] : ''}</span>`).join('')}${list.length > limit ? `<em>+${list.length - limit}</em>` : ''}</div>`;
}
/** Everything: each name, what it gives, how it was earned, and what the person is close to earning next. */
export function deedList(gp) {
  const list = earnedTraits(gp), next = nextTraits(gp);
  if (!list.length && !next.length) return '<p class="note">No deeds yet. People make their name by what they do in office.</p>';
  return `<div class="deed-list">${list.map(x => `<div class="deed${x.trait.flaw ? ' flaw' : ''}"><b>${esc(x.trait.name)} ${GRADE[x.grade]}</b><span>${esc(traitText(x.trait, x.grade))}</span><small>${esc(up(x.trait.because))}: ${x.count}</small></div>`).join('')}${next.map(x => `<div class="deed next"><b>${esc(x.trait.name)} ${GRADE[x.grade]}</b><small>${esc(up(x.trait.because))}: ${x.have} of ${x.at}</small><i style="--p:${Math.round(100 * x.have / x.at)}%"></i></div>`).join('')}</div>`;
}
export const groundLine = id => CIRCUMSTANCES[id] ? `<p class="battle-ground"><b>${CIRCUMSTANCES[id].name}</b> ${CIRCUMSTANCES[id].text}</p>` : '';
/** The commanders who died on the field: ours in red, theirs in green. */
export const fallenLine = (list, pid) => (list || []).map(f => `<p class="battle-ground"><b class="${f.civId === pid ? 'down' : 'up'}">${esc(f.name)}</b> fell in the battle${f.civId === pid ? '. The army needs a new commander.' : '.'}</p>`).join('');
