/**
 * What affects what. Every link names a real rule of the simulation (see `rule`), and tests/ui_command.test.mjs
 * pushes the cause and checks that the effect moves the way the arrow says.
 * sign: 1 = more of the cause gives more of the effect, -1 = less of it.
 */
import { nationStability, realmYield, peopleOf, tradeCapacity, tradeAgreements } from '../sim/effects.js';
import { corruptionOf } from '../sim/corruption.js';
import { adminCapacity } from '../sim/administration.js';
import { taxesOf, inflationOf } from '../sim/taxation.js';
import { researchPointsPerTurn } from '../sim/research_pace.js';
import { civPace } from '../sim/util.js';
import { minutesToMidnight } from '../data/future.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = v => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('en-US');
const big = k => k >= 1e6 ? (k / 1e6).toFixed(2) + 'B' : k >= 1000 ? (k / 1000).toFixed(1) + 'M' : Math.round(k) + 'k';
const per = (s, p, v) => `${v * civPace(s, p) >= 0 ? '+' : '−'}${n(Math.abs(v * civPace(s, p)))}`;
const knows = (s, p, t) => !!s.research?.[p]?.known?.includes(t);
const wars = (s, p) => Object.entries(s.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(p)).length;

export const NODES = Object.freeze([
  { id: 'land', name: 'Land', mark: '⛰', go: ['cities'], value: (s, p) => { const a = adminCapacity(s, p); return `${n(a.load)} of ${n(a.capacity)} governed`; } },
  { id: 'people', name: 'Population', mark: '👥', go: ['cities'], value: (s, p) => big(peopleOf(s, p)) },
  { id: 'food', name: 'Food', mark: '🌾', go: ['economy', 'balance'], value: (s, p) => { const y = realmYield(s, p); return per(s, p, y.food - y.foodUse - y.upkeepFood) + ' a turn'; } },
  { id: 'taxes', name: 'Taxes', mark: '⚖', go: ['economy', 'taxes'], value: (s, p) => taxesOf(s.civilizations[p]).land + '%' },
  { id: 'gold', name: 'Gold', mark: '🪙', go: ['economy', 'balance'], value: (s, p) => { const y = realmYield(s, p); return per(s, p, y.gold - y.upkeepGold) + ' a turn'; } },
  { id: 'trade', name: 'Trade', mark: '⇄', go: ['economy', 'trade'], when: (s, p) => knows(s, p, 'currency'), value: (s, p) => `${tradeAgreements(s, p).length} of ${tradeCapacity(s, p)} routes` },
  { id: 'prices', name: 'Prices', mark: '📈', go: ['economy', 'taxes'], when: (s, p) => knows(s, p, 'currency'), value: (s, p) => 'inflation ' + inflationOf(s.civilizations[p]) },
  { id: 'stability', name: 'Stability', mark: '⚓', go: ['realm', 'stability'], value: (s, p) => nationStability(s, p) + ' of 100' },
  { id: 'corruption', name: 'Corruption', mark: '🕳', go: ['realm', 'stability'], value: (s, p) => corruptionOf(s, p) + '%' },
  { id: 'laws', name: 'Laws', mark: '📜', go: ['realm', 'laws'], value: (s, p) => (s.lawsAndDecisions?.[p]?.laws || []).length + ' in force' },
  { id: 'faith', name: 'Faith', mark: '✝', go: ['realm', 'faith'], value: (s, p) => s.civilizations[p].faith ? 'state faith' : 'none yet' },
  { id: 'influence', name: 'Influence', mark: '✶', go: ['realm', 'laws'], value: (s, p) => per(s, p, realmYield(s, p).influence) + ' a turn' },
  { id: 'research', name: 'Research', mark: '🔬', go: ['research'], value: (s, p) => n(researchPointsPerTurn(s, p, realmYield(s, p))) + ' a turn' },
  { id: 'army', name: 'Forces', mark: '⚔', go: ['military', 'army'], value: (s, p) => Object.values(s.armies || {}).filter(a => a.owner === p).length + ' in the field' },
  { id: 'war', name: 'War', mark: '🔥', go: ['military', 'command'], value: (s, p) => { const w = wars(s, p); return w ? `${w} war${w > 1 ? 's' : ''} · ${Math.round(s.civilizations[p].warExhaustion || 0)}% weary` : 'at peace'; } },
  { id: 'clock', name: 'Doomsday', mark: '☢', go: ['diplomacy', 'doomsday'], when: s => !!s.doomsday, value: s => minutesToMidnight(s.doomsday.clock) + ' min to midnight' },
]);
const L = (from, to, sign, text, rule) => ({ from, to, sign, text, rule });
export const LINKS = Object.freeze([
  L('people', 'gold', 1, 'More people pay more tax', 'effects.territoryYield'), L('people', 'research', 1, 'More minds, more ideas', 'effects.realmYield'),
  L('people', 'army', 1, 'Manpower for new soldiers', 'effects.territoryYield'), L('people', 'food', -1, 'Every mouth eats', 'effects.territoryYield'),
  L('food', 'people', 1, 'Well-fed people grow in number', 'systems.population'), L('land', 'people', 1, 'More land, more people', 'effects.peopleOf'),
  L('land', 'corruption', 1, 'A large realm is hard to watch', 'corruption.corruptionPressure'), L('land', 'stability', -1, 'Land beyond your governing capacity grows restless', 'administration.stabilityBreakdown'),
  L('taxes', 'gold', 1, 'A higher rate brings more gold', 'effects.territoryYield'), L('taxes', 'stability', -1, 'Rates above 50% anger people', 'administration.taxEffects'),
  L('taxes', 'people', -1, 'High rates slow growth', 'administration.taxEffects'), L('taxes', 'corruption', 1, 'Rates above 65% invite bribes', 'corruption.corruptionPressure'),
  L('trade', 'gold', 1, 'Every open route earns', 'effects.realmYield'), L('trade', 'influence', 1, 'Partners speak well of you', 'effects.realmYield'),
  L('gold', 'prices', 1, 'Idle hoards and loans push prices up', 'taxation.treasuryTurn'), L('prices', 'gold', -1, 'High prices eat your income', 'taxation.inflationLoss'),
  L('prices', 'corruption', 1, 'Dear bread, open palms', 'corruption.corruptionPressure'),
  L('stability', 'influence', 1, 'A calm country is respected', 'effects.realmYield'), L('stability', 'gold', 1, 'Below 40, unrest takes up to a fifth', 'administration.unrestLoss'),
  L('stability', 'research', 1, 'Below 40, unrest slows learning', 'administration.unrestLoss'), L('stability', 'corruption', -1, 'Order keeps officials honest', 'corruption.corruptionPressure'),
  L('corruption', 'gold', -1, 'Officials keep a part', 'corruption.corruptionEffects'), L('corruption', 'research', -1, 'Funds go missing', 'corruption.corruptionEffects'),
  L('corruption', 'influence', -1, 'Your word counts for less', 'corruption.corruptionEffects'), L('corruption', 'stability', -1, 'People lose trust', 'corruption.corruptionEffects'),
  L('corruption', 'army', -1, 'Forces cost more to keep', 'corruption.corruptionEffects'),
  L('laws', 'influence', -1, 'Each law after the first costs upkeep', 'taxation.lawUpkeep'), L('laws', 'stability', 1, 'Good laws calm the country', 'administration.stabilityBreakdown'),
  L('laws', 'corruption', -1, 'Some laws bind officials', 'corruption.corruptionPressure'),
  L('faith', 'stability', -1, 'Provinces of another faith are restless', 'effects.faithUnrest'), L('faith', 'gold', 1, 'The tithe', 'taxation.titheGold'),
  L('influence', 'laws', 1, 'Pays for laws and decrees', 'orders.orderCost'),
  L('research', 'gold', -1, 'Development costs gold', 'effects.realmYield'), L('research', 'corruption', -1, 'Better administration', 'corruption.corruptionPressure'),
  L('army', 'gold', -1, 'Pay and upkeep', 'effects.realmYield'), L('army', 'food', -1, 'Rations', 'effects.realmYield'),
  L('war', 'stability', -1, 'Every war weighs on the people', 'administration.stabilityBreakdown'), L('war', 'gold', -1, 'Weariness from 25% cuts income', 'effects.realmYield'),
  L('war', 'corruption', 1, 'War profiteers', 'corruption.corruptionPressure'),
  L('research', 'clock', 1, 'Dangerous technology moves the clock', 'future.clockDrift'), L('clock', 'people', -1, 'Midnight ends every nation left on Earth', 'future.doomsday'),
]);

/** The page is named after the subject on it: National Stability, National Treasury… */
const TITLES = { land: 'National Territory', people: 'National Population', food: 'National Food Supply', taxes: 'National Taxes', gold: 'National Treasury', trade: 'National Trade', prices: 'National Prices', stability: 'National Stability', corruption: 'National Corruption', laws: 'National Laws', faith: 'National Faith', influence: 'National Influence', research: 'National Research', army: 'National Forces', war: 'The Nation at War', clock: 'The Doomsday Clock' };
export const systemsTitle = ui => TITLES[ui.systemNode] || TITLES.stability;
export function systemsHtml(ui) {
  const st = ui.st, pid = ui.s.playerId, open = NODES.filter(x => !x.when || x.when(st, pid)), ids = new Set(open.map(x => x.id));
  const at = open.find(x => x.id === ui.systemNode) || open.find(x => x.id === 'stability'), by = Object.fromEntries(open.map(x => [x.id, x]));
  const side = (list, key, title) => `<section class="sy-side" data-side="${key}"><header>${title}</header>${list.map(l => { const o = by[l[key]]; return `<button class="sy-link ${l.sign > 0 ? 'up' : 'down'}" data-a="system-node" data-id="${o.id}"><i>${o.mark}</i><span><b>${esc(o.name)}</b><small>${esc(l.text)}</small></span><em aria-label="${l.sign > 0 ? 'raises' : 'lowers'}">${l.sign > 0 ? '▲' : '▼'}</em></button>`; }).join('') || '<p class="note">Nothing directly.</p>'}</section>`;
  const into = LINKS.filter(l => l.to === at.id && ids.has(l.from)), out = LINKS.filter(l => l.from === at.id && ids.has(l.to)), rows = Math.max(into.length, out.length);
  return `<div class="sy" data-dense="${rows > 9 ? 3 : rows > 4 ? 2 : 1}"><div class="sy-flow">${side(into, 'from', 'CAUSES')}
      <div class="sy-at"><i>${at.mark}</i><b>${esc(at.name)}</b><span>${esc(at.value(st, pid))}</span><button class="act primary" data-a="ui-go" data-panel="${at.go[0]}" data-tab="${at.go[1] || ''}">OPEN</button></div>
      ${side(out, 'to', 'EFFECTS')}</div>
    <div class="sy-all" role="group" aria-label="All systems">${open.map(x => `<button data-a="system-node" data-id="${x.id}" aria-pressed="${x.id === at.id}"><i>${x.mark}</i>${esc(x.name)}</button>`).join('')}</div></div>`;
}
