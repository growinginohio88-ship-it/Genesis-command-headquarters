/** The armed forces in real numbers: what the nation has, what it costs, how it compares, and the missile store. */
import { forcesOf, inDollars, arsenalOf } from '../sim/real_powers.js';
import { realmYield } from '../sim/effects.js';
import { civPace } from '../sim/util.js';
import { optionHelp } from './option_help.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => n >= 1e6 ? (n / 1e6).toFixed(2) + ' million' : Math.round(n).toLocaleString('en-US');
const short = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1000) + 'k' : Math.round(n).toLocaleString('en-US');
const money = b => b >= 1000 ? `$${(b / 1000).toFixed(1)} trillion` : b >= 1 ? `$${Math.round(b)} billion` : `$${Math.round(b * 1000)} million`;
const LABEL = [['soldiers', 'Field soldiers'], ['guard', 'Home guard'], ['tanks', 'Tanks'], ['aircraft', 'Combat aircraft'], ['carriers', 'Aircraft carriers'], ['warships', 'Warships'], ['submarines', 'Submarines'], ['longRange', 'Intercontinental missiles'], ['missiles', 'Other missiles'], ['warheads', 'Nuclear warheads']];
/** Upkeep without the shares paid for research and national programmes. */
const defence = y => y.upkeepGold - (y.developmentGold || 0) - (y.programmeGold || 0) - (y.servicesGold || 0);

export function forcesHtml(st, pid) {
  const f = forcesOf(st, pid), y = realmYield(st, pid), cost = defence(y), pace = civPace(st, pid), usd = inDollars(st, cost), arms = st.civilizations[pid].arms || {}, scale = Math.round((arms.scale || 0) * 100), own = Math.round((arms.own || 0) * 100);
  const all = Object.values(st.civilizations).filter(c => c.alive !== false && !c.isTribe).map(c => ({ c, y: realmYield(st, c.id) })).sort((a, b) => b.y.gold - a.y.gold);
  const shown = all.slice(0, 8), me = all.find(r => r.c.id === pid); if (me && !shown.includes(me)) shown.push(me);
  const table = shown.map(({ c, y }) => { const x = forcesOf(st, c.id); return `<tr${c.id === pid ? ' class="me"' : ''}><th scope="row">${esc(c.displayName)}</th>${[y.gold * civPace(st, c.id), x.soldiers + x.guard, x.tanks, x.aircraft, x.carriers + x.warships + x.submarines, x.longRange + x.missiles, x.warheads].map(n => `<td>${short(n)}</td>`).join('')}</tr>`; }).join('');
  return `<div class="sec">ARMED FORCES ${optionHelp('Armed forces', 'Everything you have under arms, and what it costs.', { tip: 'A nation with a large income builds weapons in long series and pays less for each one. Allies count part of their income together.' })}</div><dl class="kv">${LABEL.filter(([k]) => f[k] > 0).map(([k, l]) => `<dt>${l.toUpperCase()}</dt><dd>${num(f[k])}</dd>`).join('')}<dt>DEFENSE COST</dt><dd>${Math.round(cost * pace).toLocaleString('en-US')} gold a turn${usd ? `, about ${money(usd)} a year` : ''} · ${Math.round(cost / Math.max(1, y.gold) * 100)}% of income</dd>${scale ? `<dt>LARGE-SERIES SAVING</dt><dd>${scale}% off the gold price of arms${scale > own ? ` (${own}% by yourself, the rest through your allies)` : ''}</dd>` : ''}</dl>`

    + `<details class="note"><summary>COMPARE WITH THE GREAT POWERS</summary><div class="forces-scroll"><table class="forces-table"><thead><tr>${['Nation', 'Income', 'Soldiers', 'Tanks', 'Aircraft', 'Ships', 'Missiles', 'Warheads'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div></details>`;
}
/** The switch for buying missing fuel every turn. */
export function fuelContractsHtml(st, pid) {
  const civ = st.civilizations[pid]; if (!['industrial', 'modern', 'future'].includes(civ.eraId) || !st.research[pid].known.includes('currency')) return '';
  return `<div class="acts"><button class="act ${civ.fuelContracts ? 'primary' : ''}" data-a="fuel-contracts" aria-pressed="${!!civ.fuelContracts}">BUY MISSING FUEL: ${civ.fuelContracts ? 'ON' : 'OFF'}</button>${optionHelp('Buy missing fuel', 'Your machines need fuel. When this is on, the fuel you do not make yourself is bought every turn at the market price.')}</div>`;
}
/** rows: [{ offer: { kind, count, name, cost }, ok: true or the reason it cannot be ordered }] */
export function missileStoreHtml(st, pid, rows, costText) {
  if (!rows.length) return '';
  const a = arsenalOf(st, pid);
  return `<div class="sec">MISSILE STORE ${optionHelp('Missile store', 'Missiles you have built and can launch.', { steps: ['Build a series here.', 'Launch from the War command page or from a target on the map.'], tip: 'You can also launch with an empty store, but one missile then costs as much as a whole series.' })}</div>${rows.map(({ offer: o, ok }) => `<div class="row"><img class="weapon-thumb" src="./src/assets/cards/weapons/${o.kind}.webp" alt="" loading="lazy"><div class="main"><b>${esc(o.name.toUpperCase())}</b><span>${num(a[o.kind] || 0)} in store</span><span class="cost">A series of ${o.count} · ${costText(o.cost)}</span>${ok === true ? '' : `<span class="why">${esc(ok)}</span>`}</div><button class="act sm" data-a="build-missiles" data-m="${o.kind}" ${ok === true ? '' : 'disabled'}>BUILD</button></div>`).join('')}`;
}
