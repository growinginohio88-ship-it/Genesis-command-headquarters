/** The front page of the realm: who you are, eight figures that matter, and the way to each. Fits one window in every age. */
import { amount as goods } from '../data/real_units.js';
import { headcount } from '../data/numbers.js';
import { nationStability, realmYield, peopleOf } from '../sim/effects.js';
import { influenceCap } from '../sim/systems.js';
import { corruptionOf } from '../sim/corruption.js';
import { adminCapacity } from '../sim/administration.js';
import { researchPointsPerTurn } from '../sim/research_pace.js';
import { civPace } from '../sim/util.js';
import { nationStanding, standingText, place as ordinal } from './standing.js';
import { TECH_BY_ID, GOVERNMENT_BY_ID, ERA_BY_ID } from '../data/rules.js';

export function realmOverviewHtml(ui, { esc, fmt, change, pplN, portraitArt, flagSvg, lead, heritage }) {
  const st = ui.st, pid = ui.s.playerId, civ = ui.player(), res = st.resources[pid], y = realmYield(st, pid), pace = civPace(st, pid);
  const stab = nationStability(st, pid), corr = corruptionOf(st, pid), admin = adminCapacity(st, pid), stand = nationStanding(st, pid), cap = influenceCap(st, pid);
  const lands = Object.values(st.territories).filter(t => t.owner === pid).length, R = st.research[pid] || {}, now = TECH_BY_ID[R.current];
  const tone = (v, bad, fair) => v < bad ? 'bad' : v < fair ? 'fair' : 'good';
  const tile = (label, value, sub, go, { fill = null, mood = '', title = '' } = {}) => `<button class="ov-tile" ${go} data-mood="${mood}" ${title ? `title="${esc(title)}"` : ''}><small>${label}</small><b>${value}</b><span>${sub}</span>${fill == null ? '' : `<i class="ov-bar"><u style="width:${Math.max(0, Math.min(100, Math.round(fill)))}%"></u></i>`}</button>`;
  const go = (panel, tab = '') => `data-a="ui-go" data-panel="${panel}" data-tab="${tab}"`, more = k => `data-a="resource-details" data-res="${k}"`;
  return `<div class="ov">
    <div class="ov-id imperial-realm-hero">${lead ? `<img src="${portraitArt(lead, civ)}" alt="">` : ''}<div>
      <h2 class="phase8-nation-title"><button class="phase7-flag-edit" data-a="customize-banner" aria-label="Customize flag">${flagSvg(civ, 'lg')}</button><span class="rc08-name-pair"><span>${esc(civ.displayName)}</span><button class="phase6-pencil" data-a="rename" data-kind="civ" data-id="${pid}" aria-label="Rename nation">✎</button></span></h2>
      <div class="ov-sub"><p>${lead ? esc(lead.name) + ' · ' : ''}${esc(ERA_BY_ID[civ.eraId].name)}</p><p>${esc(heritage)}</p></div></div>
      <button class="act" ${go('realm', 'gov')}>${esc(GOVERNMENT_BY_ID[civ.government].name)} ›</button></div>
    <div class="ov-tiles">
      ${tile('STABILITY', stab, admin.over > 0 ? 'Too much land to govern' : stab < 40 ? 'Unrest costs you income' : stab >= 80 ? 'Calm and content' : 'Steady', 'data-a="stability-ledger"', { fill: stab, mood: tone(stab, 40, 60) })}
      ${tile('CORRUPTION', corr + '%', `costs ${fmt((y.corruptionLoss || 0) * pace)} gold a turn`, 'data-a="realm-metric" data-metric="corruption"', { fill: corr, mood: corr > 40 ? 'bad' : corr > 10 ? 'fair' : 'good' })}
      ${tile('VICTORY / LEGACY', ordinal(stand.rank), `of ${stand.of} · ${fmt(civ.score)} points`, 'data-a="realm-metric" data-metric="legacy"', { mood: { ahead: 'good', level: 'fair', behind: 'bad' }[stand.mood], title: standingText(st, stand) })}
      ${tile('PEOPLE', pplN(peopleOf(st, pid)), `${lands} ${lands === 1 ? 'territory' : 'territories'}`, 'data-a="realm-metric" data-metric="people"')}
      ${tile('TREASURY', goods('gold', res.gold), change((y.gold - y.upkeepGold) * pace, goods('gold', Math.abs((y.gold - y.upkeepGold) * pace))) + ' a turn', more('gold'))}
      ${tile('INFLUENCE', fmt(res.influence), change(y.influence * pace) + ' a turn', more('influence'), { fill: cap ? res.influence / cap * 100 : 0 })}
      ${tile('MANPOWER', headcount(res.manpower ?? 0), change(y.manpower * pace, headcount(Math.abs(y.manpower * pace))) + ' a turn', more('manpower'))}
      ${tile('RESEARCH', fmt(researchPointsPerTurn(st, pid, y)), now ? esc(now.name) : '<span class="why">Nothing chosen</span>', 'data-a="realm-metric" data-metric="research"', { mood: now ? '' : 'bad' })}
    </div>
    <div class="ov-go"><button class="act primary" data-a="stability-ledger">STABILITY LEDGER</button><button class="act" data-a="realm-sub" data-sub="ambitions">MISSIONS</button><button class="act" data-a="realm-sub" data-sub="path">NATIONAL PATH</button><button class="act" data-a="realm-sub" data-sub="wonders">WORLD WONDERS</button><button class="act" data-a="automation-management">AUTO</button><button class="act" data-a="open-ledger" data-ltab="nation">LEDGER</button></div>
  </div>`;
}
