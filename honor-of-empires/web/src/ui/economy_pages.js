import { priceLevel } from '../sim/prices.js';
import { treasuryPanelHtml } from './statecraft_panels.js';
/**
 * ECONOMY: the money of the realm, one subject to a page.
 *   BALANCE  what comes in, what goes out, what is in store
 *   MARKET   one trading desk for every good
 *   TAXES    rates on sliders, exemptions, loans, prices
 *   SPENDING programmes, overtime, great projects, provinces for sale
 *   TRADE    routes, pirates, goods from the colonies
 * Reads the state, builds HTML; orders and purchases go through the same rules as before.
 */
import { amount as goods, UNIT_OF } from '../data/real_units.js';
import { realmYield, strategicIncome } from '../sim/effects.js';
import { storeCap } from '../sim/systems.js';
import { nationalFoodCap } from '../sim/resource_flow.js';
import { marketSalePrice, quoteResourceSale, quoteStrategicPurchase, sellResource, purchaseStrategic } from '../sim/resource_market.js';
import { strategicPurchaseCost, marketSupply, buyMaterials, materialsCost, MATERIALS } from '../sim/warfare_24.js';
import { corruptionOf } from '../sim/corruption.js';
import { ledgerFor } from '../sim/economy_ledger.js';
import { civPace } from '../sim/util.js';
import { STRATEGIC, STRATEGIC_BY_ID } from '../data/resources.js';
import { RESOURCE_LABELS } from '../data/rules.js';
import { phase102Resource } from './phase102_art.js';
import { fuelContractsHtml } from './forces_panel.js';
import { spendingPageHtml } from './option_panels.js';

export const ECONOMY_TABS = [['balance', 'BALANCE'], ['market', 'MARKET'], ['taxes', 'TAXES'], ['spending', 'SPENDING'], ['trade', 'TRADE ROUTES']];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('en-US');
const signed = (v, id) => `<strong class="${v > 0.04 ? 'p7-up' : v < -0.04 ? 'p7-down' : 'p7-flat'}">${v > 0.04 ? '+' : v < -0.04 ? '−' : ''}${goods(id, Math.abs(v))}</strong>`;
const nameOf = id => RESOURCE_LABELS[id] || STRATEGIC_BY_ID[id]?.name || id;
const icon = id => { const src = phase102Resource(id); return src ? `<img src="${src}" alt="">` : `<i>${STRATEGIC_BY_ID[id]?.icon || '◆'}</i>`; };
/** The picture with its name under it (CEO, 28 Dec 2026). */
const marked = id => `<span class="ec-res">${icon(id)}<em>${esc(nameOf(id))}</em></span>`;

const knows = (st, pid, t) => !!st.research?.[pid]?.known?.includes(t);

/** Everything in store: what there is, what fits, what changes in a turn. */
export function storesOf(st, pid) {
  const y = realmYield(st, pid), pace = civPace(st, pid), si = strategicIncome(st, pid), r = st.resources[pid], room = storeCap(st, pid), short = st.civilizations[pid].shortages || {};
  return [
    { id: 'food', have: r.food, cap: nationalFoodCap(st, pid, y.pop), net: (y.food - y.foodUse - y.upkeepFood) * pace },
    { id: 'wood', have: r.wood, cap: room, net: y.wood * pace }, { id: 'stone', have: r.stone, cap: room, net: y.stone * pace },
    ...STRATEGIC.filter(x => si.revealed.includes(x.id)).map(x => ({ id: x.id, have: r[x.id] || 0, cap: si.cap[x.id], net: (si.income[x.id] || 0) - (si.burn[x.id] || 0), short: !!short[x.id], strategic: true })),
  ].map(x => ({ ...x, have: x.have || 0 }));
}

/** Gold in and gold out for one turn. The lines add up to the change shown in the resource bar. */
export function goldFlow(st, pid) {
  const y = realmYield(st, pid), pace = civPace(st, pid), g = v => (v || 0) * pace;
  // the parts are measured before the realm's losses, so the first line carries what remains of the total
  const parts = [['Trade routes', g(y.trade)], ['Colonies', g(y.colonial)], ['Space', g(y.space)], ['Tithe', g(y.tithe)]].filter(([, v]) => v > 0.05);
  const land = g(y.gold) - parts.reduce((n, [, v]) => n + v, 0);
  const extras = [['Equipment servicing',g(y.equipmentServiceGold)], ['War logistics',g(y.warLogisticsGold)], ['Public services', g(y.servicesGold)], ['Spending programs', g(y.programmeGold)], ['Technology development', g(y.developmentGold)], ['Mines and wells', g(y.worksGold)]].filter(([, v]) => v > 0.05);
  return { in: [['Taxes and towns', land], ...parts], out: [['Forces and buildings', g(y.upkeepGold) - extras.reduce((n, [, v]) => n + v, 0)], ...extras], total: g(y.gold) - g(y.upkeepGold), lost: g(y.corruptionLoss), y, pace };
}

export function influenceFlow(st,pid){const y=realmYield(st,pid),pace=civPace(st,pid),income=(y.influenceBeforeLaws??y.influence)*pace,law=(y.lawUpkeep||0)*pace;return {income,law,total:income-law};}
export function actualEconomyHtml(st,pid,probe){const l=ledgerFor(st,pid),status=st.civilizations[pid].economyStatus||{},debt=st.civilizations[pid].debt,pressure=st.civilizations[pid].financialPressure||{};const notes='<div class="sec">TREASURY HEALTH</div><p class="note">Debt '+goods('gold',debt?.owed||0)+' · Unpaid bills '+goods('gold',status.arrears||0)+'. '+(pressure.stress?'Debt pressure: −'+fmt(pressure.stability)+' stability, +'+fmt(pressure.corruption)+' corruption pressure.':'No debt crisis.')+'</p>'+(status.foodShortfall>0?'<p class="why">Food shortfall: '+goods('food',status.foodShortfall)+'</p>':'')+'<button class="act" data-a="treasury-popup" data-section="taxes">TAX</button>'+treasuryPanelHtml(st,pid,{probe,section:'health'});
 if(!l)return notes+'<p class="note">Complete a turn to see actual income and spending.</p>';
 const names={orders:'Orders, purchases and transfers',civilizationAndCityUpdates:'Growth and recovery',economyAndUpkeep:'Production, wages, trade and debt',productionAndConstruction:'Construction and training',researchAndEraChecks:'Research and era changes',militaryUpdates:'Military operations and repairs',diplomacyUpdates:'Diplomacy and transfers',calendarAdvances:'Calendar and final adjustments'};
 const b=st.lastEconomy?.books?.[pid], rows=Object.entries(l.stages).map(([stage,delta])=>'<div class="ec-line"><span>'+esc(names[stage]||stage)+'</span>'+signed(delta.gold||0,'gold')+'</div>').join('');
 return notes+'<div class="sec">ACTUAL TURN '+l.turn+'</div><p class="note">Opening '+goods('gold',l.opening.gold||0)+' · Closing '+goods('gold',l.closing.gold||0)+'</p>'+rows+(b?'<p class="note">Gross income '+goods('gold',b.production.gold)+' · Operating bills '+goods('gold',b.demand.gold)+' · Debt paid '+goods('gold',b.status.debtPaid)+' · Old bills paid '+goods('gold',b.status.arrearsPaid)+' · New unpaid bills '+goods('gold',b.status.unpaid)+'</p>'+(b.lawUpkeep!=null?'<p class="note">Law upkeep due '+goods('influence',b.lawUpkeep)+' influence · paid '+goods('influence',b.lawUpkeepPaid)+' · uncovered '+goods('influence',b.lawUpkeepUnpaid)+'</p>':''):'')+'<details><summary>All resource changes</summary>'+Object.keys(l.closing).map(k=>'<div class="ec-line"><span>'+esc(nameOf(k))+'</span><b>'+goods(k,l.opening[k]||0)+' → '+goods(k,l.closing[k]||0)+'</b></div>').join('')+'</details><p class="note">Includes committed End Turn changes; orders made since that turn are not part of this record.</p>';}
/** What a growing economy does to itself: prices, materials its works burn, and gold that lies idle. */
function priceNote(st, pid) {
  const civ = st.civilizations[pid], status = civ.economyStatus || {}, level = priceLevel(st, pid), out = [];
  if (level > 1.05) out.push(`Prices stand at <b>${fmt(Math.round(level * 100))}%</b>. The richer your people, the more everything costs.`);
  if (status.materialsGold > 0.5) out.push(`Works and factories burned more wood and stone than you make. Buying the rest cost <b>${goods('gold', status.materialsGold)}</b>.`);
  if (civ.worksDry) out.push('<b class="neg">Your modern works stand idle for want of wood and stone.</b> Make more, buy some, or allow supply contracts.');
  if (status.idleLoss > 0.5) out.push(`Idle gold lost <b>${goods('gold', status.idleLoss)}</b> of its worth. Spend it or invest it.`);
  return out.length ? `<p class="ec-note">${out.join(' ')}</p>` : '';
}
function balanceHtml(ui) {
  const st = ui.st, pid = ui.s.playerId, f = goldFlow(st, pid), res = st.resources[pid], y = f.y;
  const inf=influenceFlow(st,pid),most = Math.max(1, ...f.in.map(x => x[1]), ...f.out.map(x => x[1]));
  const lines = (list, cls) => list.map(([k, v]) => `<div class="ec-line ${cls}"><span>${k}</span><i><u style="width:${Math.max(1, Math.round(Math.max(0, v) / most * 100))}%"></u></i><b>${goods('gold', v)}</b></div>`).join('');
  const tile = x => `<button class="ec-tile${x.short ? ' short' : ''}" data-a="resource-details" data-res="${x.id}" title="${esc(nameOf(x.id))}">${marked(x.id)}<b>${goods(x.id, x.have)}</b><small>${signed(x.net, x.id)}</small>${x.cap ? `<i class="ov-bar"><u style="width:${Math.min(100, Math.round(x.have / x.cap * 100))}%"></u></i>` : ''}</button>`;
  return `<div class="ec"><section class="ec-flow"><header><b>PROJECTED OPERATING BALANCE</b><span class="ec-total">${signed(f.total, 'gold')}</span></header>
      ${lines(f.in, 'in')}${lines(f.out, 'out')}
      <div class="rc06-influence-balance"><header><b>INFLUENCE OPERATING BALANCE</b>${signed(inf.total,'influence')}</header><div class="ec-line in"><span>Influence earned after losses</span><i><u style="width:${Math.round(Math.abs(inf.income)/Math.max(1,Math.abs(inf.income),inf.law)*100)}%"></u></i>${signed(inf.income,'influence')}</div><div class="ec-line out"><span>Law upkeep</span><i><u style="width:${Math.round(inf.law/Math.max(1,Math.abs(inf.income),inf.law)*100)}%"></u></i>${signed(-inf.law,'influence')}</div><p class="ec-note">Law bills use influence, not gold. The projected balance excludes one-time orders and stock caps.</p></div>
      <p class="ec-note">Treasury <b>${goods('gold', res.gold)}</b>${f.lost > 0.5 ? ` · corruption took <b>${goods('gold', f.lost)}</b> (${corruptionOf(st, pid)}%)` : ''}${y.inflationLoss ? ` · high prices took <b>${Math.round(y.inflationLoss * 100)}%</b>` : ''}${y.unrestLoss ? ` · unrest took <b>${Math.round(y.unrestLoss * 100)}%</b>` : ''}</p>${priceNote(st, pid)}${actualEconomyHtml(st,pid,o=>ui.probe(o))}</section>
    <section class="ec-stores"><header><b>IN STORE</b><button class="act sm" data-a="open-ledger" data-ltab="resources">LEDGER</button></header><div class="ec-tiles">${storesOf(st, pid).map(tile).join('')}</div></section></div>`;
}

/* ---------- the market ---------- */
/** What the desk may do with one good: { modes, max, step, quote(mode, qty) }. */
export function deskFor(st, pid, id, pending = []) {
  const material = MATERIALS.price[id] != null, strategic = !!STRATEGIC_BY_ID[id], si = strategic ? strategicIncome(st, pid) : null;
  const buys = strategic || (material && knows(st, pid, MATERIALS.requires));
  return {
    modes: !knows(st, pid, 'currency') ? ['buy'] : buys ? ['buy', 'sell'] : ['sell'], step: mode => mode === 'buy' && material ? MATERIALS.lot : 1, max: mode => mode === 'buy' && material ? MATERIALS.lot * MATERIALS.maxLots : 50,
    quote(mode, qty) {
      if (mode === 'sell') { const q = quoteResourceSale(st, pid, id, qty, pending, si); return { ...q, gold: qty * marketSalePrice(id) }; }
      if (strategic) { const q = quoteStrategicPurchase(st, pid, id, qty, pending, si); return { ...q, gold: strategicPurchaseCost(st, pid, id, qty) }; }
      const lots = Math.max(1, Math.round(qty / MATERIALS.lot)), q = buyMaterials(st, pid, id, lots, storeCap(st, pid) - (st.resources[pid][id] || 0), true); return { ...q, gold: materialsCost(st, pid, id, lots) };
    },
  };
}
/** The largest amount up to the slider's end that the rules allow now. */
export function mostAllowed(desk, mode) { const step = desk.step(mode); let lo = 0, hi = Math.floor(desk.max(mode) / step); while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (desk.quote(mode, mid * step).ok) lo = mid; else hi = mid - 1; } return lo * step; }

function dealHtml(ui, x, desk, m) {
  const res = ui.st.resources[ui.s.playerId], q = desk.quote(m.mode, m.qty), buy = m.mode === 'buy', after = x.have + (buy ? m.qty : -m.qty), gold = res.gold + (buy ? -q.gold : q.gold);
  return `<div class="mk-deal"><div><small>GOLD</small><b>${goods('gold', res.gold)} → <span class="${buy ? 'p7-down' : 'p7-up'}">${goods('gold', gold)}</span></b></div><div><small>${esc(nameOf(x.id).toUpperCase())}</small><b>${goods(x.id, x.have)} → <span class="${buy ? 'p7-up' : 'p7-down'}">${goods(x.id, after)}</span></b></div></div>
    <button class="act primary mk-go" data-a="market-go" ${q.ok ? '' : 'disabled'}>${buy ? 'BUY' : 'SELL'} ${goods(x.id, m.qty)} FOR ${goods('gold', q.gold)} GOLD</button>${q.ok ? '' : `<p class="why">${esc(q.reason)}</p>`}`;
}
function marketState(ui, stores) {
  const m = ui.market ||= { id: null, mode: 'buy', qty: null };
  if (!stores.some(x => x.id === m.id)) { m.id = (stores.find(x => x.short) || stores.at(-1)).id; m.qty = null; }
  return m;
}
function marketHtml(ui) {
  const st = ui.st, pid = ui.s.playerId; const coin = knows(st, pid, 'currency'); if (!coin && !knows(st, pid, MATERIALS.requires)) return '<div class="mk-shut"><b>THE MARKET IS NOT OPEN YET</b><p>Barter for wood and stone begins with Mining, full trade with Currency.</p><button class="act primary" data-a="ui-go" data-panel="research">OPEN TECHNOLOGY</button></div>';
  const stores = storesOf(st, pid).filter(s => coin || MATERIALS.price[s.id] != null), m = marketState(ui, stores), x = stores.find(s => s.id === m.id), desk = deskFor(st, pid, x.id, ui.s.pending);
  if (!desk.modes.includes(m.mode)) { m.mode = desk.modes[0]; m.qty = null; }
  const step = desk.step(m.mode), max = desk.max(m.mode); if (m.qty == null) m.qty = Math.max(step, Math.min(mostAllowed(desk, m.mode), m.mode === 'buy' && !x.strategic ? 100 : 10)); m.qty = Math.max(step, Math.min(max, Math.round(m.qty / step) * step));
  return `<div class="mk"><div class="mk-goods" role="group" aria-label="Goods">${stores.map(s => `<button class="ec-tile${s.short ? ' short' : ''}" data-a="market-pick" data-res="${s.id}" aria-pressed="${s.id === m.id}">${marked(s.id)}<b>${goods(s.id, s.have)}</b><small>${signed(s.net, s.id)}</small></button>`).join('')}</div>
    <section class="mk-desk"><header>${icon(x.id)}<div><b>${esc(nameOf(x.id))}</b><small>${x.short ? '<span class="why">SHORTAGE</span> · ' : ''}store holds ${goods(x.id, x.cap)} ${UNIT_OF[x.id] || ''}</small></div><div class="mk-mode" role="group" aria-label="Buy or sell">${['buy', 'sell'].map(k => `<button data-a="market-mode" data-mode="${k}" aria-pressed="${m.mode === k}" ${desk.modes.includes(k) ? '' : 'disabled'}>${k.toUpperCase()}</button>`).join('')}</div></header>
      <label class="mk-qty"><span>${x.strategic && m.mode === 'buy' ? `Merchants have ${goods(x.id, marketSupply(st, pid, x.id))}` : 'Amount'} <output>${goods(x.id, m.qty)}</output></span><input type="range" data-market-qty min="${step}" max="${max}" step="${step}" value="${m.qty}" aria-label="Amount of ${esc(nameOf(x.id))}"></label>
      <div class="mk-out">${dealHtml(ui, x, desk, m)}</div>${fuelContractsHtml(st, pid)}</section></div>`;
}
/** Only the numbers change while the slider moves, so the finger keeps hold of it. */
export function onMarketSlide(ui, el) {
  const m = ui.market; if (!m) return; m.qty = Number(el.value); const box = el.closest('.mk-desk'), x = storesOf(ui.st, ui.s.playerId).find(s => s.id === m.id); if (!x) return;
  box.querySelector('output').textContent = goods(x.id, m.qty); box.querySelector('.mk-out').innerHTML = dealHtml(ui, x, deskFor(ui.st, ui.s.playerId, m.id, ui.s.pending), m);
}
export function onMarketClick(ui, b) {
  const a = b.dataset.a, m = ui.market ||= { id: null, mode: 'buy', qty: null };
  if (a === 'market-pick') { m.id = b.dataset.res; m.qty = null; ui.renderSheet(); return true; }
  if (a === 'market-mode') { m.mode = b.dataset.mode; m.qty = null; ui.renderSheet(); return true; }
  if (a !== 'market-go') return false;
  const pid = ui.s.playerId, { id, mode, qty } = m, name = nameOf(id).toLowerCase();
  const r = ui.s.commitImmediate(d => mode === 'sell' ? sellResource(d, pid, id, qty, ui.s.pending) : STRATEGIC_BY_ID[id] ? purchaseStrategic(d, pid, id, qty, ui.s.pending) : buyMaterials(d, pid, id, qty / MATERIALS.lot, storeCap(d, pid) - (d.resources[pid][id] || 0)));
  ui.toast(r.ok ? mode === 'sell' ? `Sold ${fmt(qty)} ${name} for ${fmt(r.proceeds)} gold` : `Bought ${fmt(r.bought ?? qty)} ${name} for ${fmt(r.cost)} gold` : r.reason, !r.ok);
  if (r.ok) { ui.playCue('coin'); ui.refresh(); } return true;
}

/** One page of the section. `parts` are pages the main screen already knows how to draw. */
export function economyHtml(ui, tab, parts) {
  if (tab === 'market') return marketHtml(ui);
  if (tab === 'taxes') return parts.treasury();
  if (tab === 'spending') return '<div class="rc06-spending"><button class="act primary" data-a="treasury-popup" data-section="loans">LOANS</button>'+spendingPageHtml(ui.st, ui.s.playerId, ui.optionCtx())+'</div>';
  if (tab === 'trade') return '<button class="act primary" data-a="ui-go" data-panel="diplomacy" data-tab="trade">SET UP NEW TRADE ROUTE</button>'+parts.trade();
  return balanceHtml(ui);
}

