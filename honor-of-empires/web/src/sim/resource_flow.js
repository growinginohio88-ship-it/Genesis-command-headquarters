/** National stockpiles and deterministic treaty trade. Existing currencies and prices retained. */
import { STRATEGIC, RES } from '../data/resources.js';
import { SIEGE } from '../data/rules.js';
import { strategicIncome } from './effects.js';
import { shortEconomyMultiplier } from './util.js';
import { strategicPurchaseCost, buyStrategicResource, marketSupply } from './warfare_24.js';

export function nationalFoodCap(state, civId, pop) {
  const own = Object.values(state.territories || {}).filter(t => t.owner === civId);
  const population = Number.isFinite(pop) ? pop : own.reduce((n,t) => n + (t.pop || 0), 0);
  const granaries = own.filter(t => {
    const c = state.cities?.[t.id];
    return c && !c.ruins && c.buildings?.includes('granary');
  }).length;
  return 60 + population * 1.2 + granaries * SIEGE.granaryStore;
}

/** Allocate simultaneously from pre-trade balances, not the result of earlier transactions.
 * A buyer cannot spend income from its own exports this turn; a seller cannot export newly bought stock.
 * Ration limited supply, buyer budget and target stock proportionally. Round down to tenths.
 */
export function allocateStrategicTrades(requests, supply, demand, budgets, price = RES.importPrice) {
  const sorted = [...requests].filter(r => r.buyer !== r.seller && r.qty > 0).sort((a,b) =>
    a.buyer.localeCompare(b.buyer) || a.seller.localeCompare(b.seller) || a.resource.localeCompare(b.resource));
  const sellerTotals = new Map(), buyerTotals = new Map(), resourceTotals = new Map();
  const rk = (id, res) => id + '|' + res;
  for (const r of sorted) {
    const sk = rk(r.seller, r.resource), bk = rk(r.buyer, r.resource);
    sellerTotals.set(sk, (sellerTotals.get(sk) || 0) + r.qty);
    resourceTotals.set(bk, (resourceTotals.get(bk) || 0) + r.qty);
    buyerTotals.set(r.buyer, (buyerTotals.get(r.buyer) || 0) + r.qty * price);
  }
  const scale = (available, total) => total > 0 ? Math.max(0, Math.min(1, (available || 0) / total)) : 0;
  return sorted.map(r => {
    const sk = rk(r.seller, r.resource), bk = rk(r.buyer, r.resource);
    const factor = Math.min(scale(supply[sk], sellerTotals.get(sk)), scale(demand[bk], resourceTotals.get(bk)), scale(budgets[r.buyer], buyerTotals.get(r.buyer)));
    return { ...r, qty: Math.floor((r.qty * factor + 1e-9) * 10) / 10 };
  }).filter(r => r.qty > 0);
}

export function resolveStrategicEconomy(state, addNews = () => {}, ledger = null) {
  const ids = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && state.resources[c.id]).map(c => c.id).sort();
  const plans = {}, supply = {}, demand = {}, budgets = {};
  const rk = (id, res) => id + '|' + res;
  for (const id of ids) {
    const st = state.resources[id], si = strategicIncome(state, id);
    const local = {}, eligible = new Set();
    for (const r of STRATEGIC) {
      const k = r.id;
      if (!si.revealed.includes(k) && !(st[k] > 0) && !si.burn[k] && !si.idle[k]) continue;
      eligible.add(k);
      local[k] = (st[k] || 0) + (si.income[k] || 0) - (si.burn[k] || 0);
      // Protect the nation's own fuel consumption and the existing five-unit export reserve.
      supply[rk(id,k)] = Math.max(0, local[k] - Math.max(5, si.burn[k] || 0));
      demand[rk(id,k)] = Math.max(0, si.cap[k] / 2 - local[k]);
    }
    plans[id] = { local, eligible, si, opening:{...st},market:{} };
    budgets[id] = Math.max(0, st.gold || 0);
  }
  const requests = [];
  for (const [key, rel] of Object.entries(state.diplomacy || {})) {
    if (!rel.trade || rel.status === 'war') continue;
    const route = state.trade?.routes?.[key];
    if (route?.cut || (state.trade?.routes && !route)) continue;
    const [a,b] = key.split('|');
    if (!plans[a] || !plans[b]) continue;
    const importQty = (buyer, seller, k) => Math.min(RES.importPerPartner * shortEconomyMultiplier(state), supply[rk(seller,k)] || 0, demand[rk(buyer,k)] || 0);
    for (const k of new Set([...plans[a].eligible, ...plans[b].eligible])) {
      const net = importQty(a, b, k) - importQty(b, a, k);
      if (net > 0) requests.push({ buyer: a, seller: b, resource: k, qty: net });
      if (net < 0) requests.push({ buyer: b, seller: a, resource: k, qty: -net });
    }
  }
  const transfers = allocateStrategicTrades(requests, supply, demand, budgets);
  for (const {buyer,seller,resource,qty} of transfers) {
    plans[buyer].local[resource] += qty;
    plans[seller].local[resource] -= qty;
    state.resources[buyer].gold -= qty * RES.importPrice;
    state.resources[seller].gold += qty * RES.importPrice;
  }
  for (const id of ids) {
    const civ = state.civilizations[id], st = state.resources[id], {local, eligible, si} = plans[id];
    const was = civ.shortages || {}, short = {};
    // fuel contracts: what the machines will burn and the nation neither makes nor trades for is bought on the market
    if (civ.fuelContracts !== false) for (const k of new Set([...Object.keys(si.burn), ...Object.keys(si.idle)])) {
      const need = (si.burn[k] || 0) + (si.idle[k] || 0), lack = Math.ceil(need * 2 - (local[k] ?? 0)); if (!(need > 0) || lack < 1) continue;
      // no more than the stores can hold, and no more than the merchants have
      const unitPrice = strategicPurchaseCost(state,id,k,1);
      let qty = Math.min(50, lack, Math.floor(si.cap[k] - Math.max(0, local[k] ?? 0)), marketSupply(state, id, k),Math.floor(Math.max(0,st.gold||0)/Math.max(1,unitPrice)));
      while(qty>0&&strategicPurchaseCost(state,id,k,qty)>st.gold)qty--;if(qty<1)continue;
      const price = strategicPurchaseCost(state, id, k, qty); if (price > (st.gold || 0)) continue;
      if (buyStrategicResource(state,id,k,qty).ok){local[k]=(local[k]??0)+qty;plans[id].market[k]={qty,cost:price};}
    }
    for (const k of eligible) {
      const v = local[k];
      // idle works start again only when there is fuel to run them, not the moment the last machine stops asking
      if (v < -1e-9 || (was[k] && v < (si.idle[k] || 0) - 1e-9)) short[k] = true;
      st[k] = Math.round(Math.min(Math.max(si.cap[k],plans[id].opening[k]||0), Math.max(0, v)) * 100) / 100; // preserve small standby consumption
      if (short[k] && !was[k] && civ.isPlayer) {
        const def = STRATEGIC.find(r => r.id === k);
        const advice = def.space ? 'Develop off-world supplies or secure imports.' : 'Develop deposits, extraction buildings or secure trade routes.';
        addNews({ kind: 'warning', text: 'Out of ' + def.name.toLowerCase() + '! Dependent equipment and facilities lose effectiveness. ' + advice, civIds: [id], importance: 3 });
      }
    }
    if(ledger){const p=plans[id];const imported={},exported={};let tradeGold=0;for(const t of transfers){if(t.buyer===id){imported[t.resource]=(imported[t.resource]||0)+t.qty;tradeGold-=t.qty*RES.importPrice;}if(t.seller===id){exported[t.resource]=(exported[t.resource]||0)+t.qty;tradeGold+=t.qty*RES.importPrice;}}
      ledger[id]={resources:Object.fromEntries([...eligible].map(k=>[k,{opening:p.opening[k]||0,production:si.income[k]||0,burn:si.burn[k]||0,imported:imported[k]||0,exported:exported[k]||0,market:p.market[k]?.qty||0,unserved:Math.max(0,-(local[k]||0)),overflow:Math.max(0,(local[k]||0)-Math.max(si.cap[k],p.opening[k]||0)),adjustment:(st[k]||0)-(local[k]||0),closing:st[k]||0,short:!!short[k]}])),tradeGold,marketGold:Object.values(p.market).reduce((n,x)=>n+x.cost,0),goldRounding:Math.round(Math.max(0,st.gold||0)*10)/10-(st.gold||0)};}
    civ.shortages = Object.keys(short).length ? short : undefined;
    st.gold = Math.round(Math.max(0, st.gold || 0) * 10) / 10;
  }
  return transfers;
}

/** Food beyond the granaries is not lost at once: a quarter of what does not fit spoils each turn. */
export const SPOILAGE = 0.25;
export const storedFood = (food, cap) => food > cap ? cap + (food - cap) * (1 - SPOILAGE) : food;
