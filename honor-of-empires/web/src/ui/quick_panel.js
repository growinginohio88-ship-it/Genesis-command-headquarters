/**
 * Quick management: the list behind the + button on the map (CEO, 27 Dec 2026: "like the Hearts of Iron management tab, but simple").
 * One narrow list of everything that runs: wars, armies, navy, air, drones, cities, training and research. What stands idle comes
 * first and is marked. A tap goes straight to the thing. The list only shows and leads; every order is given where it always was.
 */
import { nationUnitName } from '../sim/force_names.js';
import { isFleet, isAirGroup, menOf, unitCount, knows } from '../sim/effects.js';
import { armForces, armOpen, groupMissionText } from './air_pages.js';
import { frontOf } from '../sim/orders.js';
import { techCost } from '../sim/future.js';
import { TECH_BY_ID, BUILDING_BY_ID } from '../data/rules.js';
import { WONDER_BY_ID } from '../data/wonders.js';
import { civPace } from '../sim/util.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** What an army, fleet or air group is doing, in a few words; `idle` when it waits for an order. */
export function doingOf(st, a, placeName) {
  const o = a.order, there = () => placeName(st, o.targetId);
  if (Object.values(st.activeEngagements || {}).some(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].includes(a.id))) return { text: 'In battle', tone: 'war' };
  const front = frontOf(st, a.id); if (front) return { text: front.name, tone: 'busy' };
  if (o?.targetId && o.targetId !== a.territoryId) return { text: `${{ attack: 'Attacking', raid: 'Raiding', retreat: 'Falling back to' }[o.stance] || (isFleet(a) ? 'Sailing to' : 'Marching to')} ${there()}`, tone: o.stance === 'attack' || o.stance === 'raid' ? 'war' : 'busy' };
  if (o?.stance === 'attack') return { text: `Besieging ${placeName(st, a.territoryId)}`, tone: 'war' };
  if (o?.stance === 'defend') return { text: 'Holding the line', tone: 'busy' };
  if (isAirGroup(a)) return { text: groupMissionText(st, a, placeName), tone: 'busy' };
  return { text: 'Idle', tone: 'idle' };
}

export function quickSections(ui, { placeName, compactMen, wingsOf }) {
  const st = ui.st, pid = ui.s.playerId, pace = civPace(st, pid) || 1, turns = y => Math.max(1, Math.ceil((y || 0) / pace)), out = [];
  const left = y => plural(turns(y), 'turn');
  const mine = Object.values(st.armies || {}).filter(a => a.owner === pid), rank = { idle: 0, war: 1, busy: 2 };
  const forces = (id, label, list, size) => {
    const rows = list.map(a => { const d = doingOf(st, a, placeName); return { tone: d.tone, title: a.name, sub: d.text, note: size(a), bar: a.hp ?? 100, attrs: `data-a="army-view" data-id="${esc(a.id)}"` }; }).sort((a, b) => rank[a.tone] - rank[b.tone]);
    out.push({ id, label, rows, idle: rows.filter(r => r.tone === 'idle').length, empty: 'None in the field.' });
  };
  const wars = Object.entries(st.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid)).map(([k, r]) => {
    const foe = k.split('|').find(x => x !== pid), net = Math.round((r.warScore?.[pid] || 0) - (r.warScore?.[foe] || 0));
    return { tone: 'war', title: st.civilizations[foe]?.displayName, sub: net > 0 ? 'We are winning' : net < 0 ? 'We are losing' : 'Even', value: net, attrs: `data-a="nation" data-c="${esc(foe)}"` };
  });
  if (wars.length) out.push({ id: 'wars', label: 'Wars', rows: wars, idle: 0 });
  const R = st.research?.[pid] || {}, cur = TECH_BY_ID[R.current];
  out.push({ id: 'research', label: 'Research', rows: [{ tone: cur ? 'busy' : 'idle', title: cur ? cur.name : 'Nothing chosen', sub: cur ? `${Math.min(99, Math.round(100 * (R.progress || 0) / Math.max(1, techCost(st, pid, cur))))}% done` : 'Choose a technology', attrs: 'data-quick-panel="research"' }], idle: cur ? 0 : 1 });
  forces('army', 'Armies', mine.filter(a => !isFleet(a) && !isAirGroup(a)), a => compactMen(menOf(a.units, a.hp)));
  const town = id => st.cities?.[id] && !st.cities[id].ruins && st.territories[id]?.owner === pid, base = town(ui.player().capitalId) ? ui.player().capitalId : Object.keys(st.cities || {}).filter(town).sort((a, b) => st.territories[b].pop - st.territories[a].pop)[0];
  if (base) out.at(-1).add = ['RECRUIT', `data-a="recruit-menu" data-t="${esc(base)}"`]; // a realm may be ruled for a while from land without a city
  const fleets = mine.filter(isFleet); if (fleets.length || knows(st, pid, 'sailing')) forces('fleet', 'Navy', fleets, a => plural(unitCount(a.units), 'ship'));
  for (const [arm, label] of [['air', 'Air force'], ['drones', 'Drones']]) if (armOpen(st, pid, arm)) forces(arm, label, armForces(st, pid, arm).groups, wingsOf);
  const cities = Object.values(st.cities || {}).filter(c => !c.ruins && st.territories[c.territoryId]?.owner === pid);
  const works = cities.sort((a, b) => (st.territories[b.territoryId]?.pop || 0) - (st.territories[a.territoryId]?.pop || 0)).map(c => { const q = st.production?.[c.territoryId]?.queue || [], it = q.find(x => x.kind !== 'unit'), auto = !!st.territories[c.territoryId]?.governorId, wonder = Object.entries(st.wonders?.inProgress || {}).find(([, l]) => (l || []).some(x => x.territoryId === c.territoryId && x.civId === pid));
    const name = !it && wonder ? WONDER_BY_ID[wonder[0]]?.name : it && (it.kind === 'building' ? BUILDING_BY_ID[it.id]?.name : it.kind === 'wonder' ? WONDER_BY_ID[it.id]?.name : it.kind === 'road' ? 'Road' : it.kind === 'rail' ? 'Railway' : 'A larger city');
    return { tone: c.siege ? 'war' : it || wonder || auto ? 'busy' : 'idle', title: c.name || placeName(st, c.territoryId), sub: c.siege ? 'Under siege' : it || wonder ? name || 'Building' : auto ? 'Run by its governor' : 'Building nothing', note: it ? left(it.yearsLeft) : '', attrs: `data-a="city" data-t="${esc(c.territoryId)}"` }; }).sort((a, b) => rank[a.tone] - rank[b.tone]);
  out.push({ id: 'cities', label: 'Cities', rows: works, idle: works.filter(r => r.tone === 'idle').length, add: ['LET OFFICIALS RUN THEM', 'data-a="automation-management"'] });
  const training = cities.flatMap(c => (st.production?.[c.territoryId]?.queue || []).filter(x => x.kind === 'unit').map(x => ({ tone: 'busy', title: `${x.count}× ${nationUnitName(st, c.owner ?? st.playerCivilizationId, x.id)}`, sub: c.name || placeName(st, c.territoryId), note: left(x.yearsLeft), attrs: `data-a="recruit-menu" data-t="${esc(c.territoryId)}"` })));
  if (training.length) out.push({ id: 'training', label: 'In training', rows: training, idle: 0 });
  return out;
}

export function quickPanelHtml(sections, open) {
  return `<header><b>MANAGE</b><button data-quick-close aria-label="Close">✕</button></header>` + sections.map(s => {
    const on = open.has(s.id);
    return `<section data-quick-id="${s.id}"><button class="qp-head" data-quick-domain="${s.id}" aria-expanded="${on}"><b>${esc(s.label)}</b><i>${s.id === 'research' ? '' : s.rows.length}</i>${s.idle ? `<em>${s.idle} idle</em>` : ''}<u>${on ? '▴' : '▾'}</u></button>`
      + (on ? `<div class="qp-rows">${s.rows.map(r => `<button class="qp-row" data-tone="${r.tone}" ${r.attrs}><b>${esc(r.title)}</b>${r.note ? `<i>${esc(r.note)}</i>` : ''}${r.value != null ? `<i class="${r.value > 0 ? 'sg-up' : r.value < 0 ? 'sg-dn' : ''}">${r.value > 0 ? '+' : r.value < 0 ? '−' : ''}${Math.abs(r.value)}</i>` : ''}<span>${esc(r.sub)}</span>${r.bar != null ? `<s><q style="width:${Math.max(0, Math.min(100, Math.round(r.bar)))}%"></q></s>` : ''}</button>`).join('') || `<p>${s.empty || 'Nothing here yet.'}</p>`}${s.add ? `<button class="qp-add" ${s.add[1]}>+ ${s.add[0]}</button>` : ''}</div>` : '') + '</section>';
  }).join('');
}
