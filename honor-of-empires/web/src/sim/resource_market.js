/** Offline national market: keep trade simple, protect committed orders and fuel reserves.
 * Prices are intentionally conservative initial tuning; no new currency or save schema. */
import { STRATEGIC_BY_ID, RES } from '../data/resources.js';
import { MARKET_PRICES, strategicPurchaseCost, buyStrategicResource, marketSupply } from './warfare_24.js';
import { strategicIncome } from './effects.js';
import { affordable } from './orders.js';

const BASIC_SALE = { food: 1, wood: 1, stone: 1 };
export function marketSalePrice(id) {
  return BASIC_SALE[id] ?? (STRATEGIC_BY_ID[id] ? Math.min(RES.importPrice, Math.floor((MARKET_PRICES[id] ?? 20) * 0.4)) : 0);
}
function check(state, civId, id, amount) {
  const civ = state.civilizations?.[civId], stock = state.resources?.[civId];
  if (!civ?.alive || !stock) return 'Civilization is not active';
  const known = state.research?.[civId]?.known || [];
  if (!known.includes('currency')) return 'Requires Currency';
  if (!marketSalePrice(id)) return 'Resource is not traded here';
  const reveal = STRATEGIC_BY_ID[id]?.reveal;
  if (reveal && !known.includes(reveal)) return 'Resource has not been discovered';
  if (!Number.isInteger(amount) || amount < 1 || amount > 50) return 'Choose 1–50 units';
  return true;
}
export function quoteResourceSale(state, civId, id, amount = 5, pending = [], income = null) {
  const valid = check(state, civId, id, amount);
  if (valid !== true) return { ok: false, reason: valid };
  // Prevent risk-free arbitrage against treaty imports (fixed RES.importPrice).
  // Keep two turns of fuel demand when exporting strategic reserves.
  const reserve = STRATEGIC_BY_ID[id] ? Math.ceil(((income ?? strategicIncome(state, civId)).burn[id] || 0) * 2) : 0;
  const allowed = affordable(state, civId, { [id]: amount + reserve }, pending);
  if (allowed !== true) return { ok: false, reason: reserve ? 'Keep fuel reserves and committed orders funded: ' + allowed : allowed };
  return { ok: true, amount, proceeds: amount * marketSalePrice(id), reserve };
}
export function sellResource(state, civId, id, amount = 5, pending = []) {
  const q = quoteResourceSale(state, civId, id, amount, pending);
  if (!q.ok) return q;
  const stock = state.resources[civId];
  stock[id] = Math.round((stock[id] - amount) * 10) / 10;
  stock.gold = Math.round(((stock.gold || 0) + q.proceeds) * 10) / 10;
  return q;
}
export function quoteStrategicPurchase(state, civId, id, amount = 5, pending = [], income = null) {
  const valid = check(state, civId, id, amount);
  if (valid !== true) return { ok: false, reason: valid };
  if (!STRATEGIC_BY_ID[id]) return { ok: false, reason: 'Not a strategic resource' };
  const cap = (income ?? strategicIncome(state, civId)).cap[id];
  if ((state.resources[civId][id] || 0) + amount > cap + 1e-9) return { ok: false, reason: 'Stockpile is too full for this purchase' };
  const supply = marketSupply(state, civId, id);
  if (amount > supply) return { ok: false, reason: supply ? `Merchants can bring only ${supply} more for now` : 'No merchant has any to sell for now' };
  const cost = strategicPurchaseCost(state,civId,id,amount);
  const allowed = affordable(state, civId, { gold: cost }, pending);
  return allowed === true ? { ok: true, cost } : { ok: false, reason: allowed };
}
export function purchaseStrategic(state, civId, id, amount = 5, pending = []) {
  const q = quoteStrategicPurchase(state, civId, id, amount, pending);
  return q.ok ? buyStrategicResource(state, civId, id, amount) : q;
}
