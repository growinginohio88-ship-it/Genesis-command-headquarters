/**
 * Honor of Empires: what things cost (CEO, 2 January 2027). People and industry make an economy grow faster and faster;
 * so do its prices. A rich nation pays its soldiers, builders and engineers rich wages, so the same division or factory
 * costs it several times what it costs a poor one. From the Industrial Age the works of the age also eat common wood and
 * stone every turn: when the yards are empty the machines stand still, or the state buys at the market.
 */
import { ERA_BY_ID } from '../data/rules.js';

/** Gold income per turn at which prices stand at their listed value, by age; and how sharply they climb above it. */
export const PRICE = {
  plain: { ancient: 12, bronze: 60, iron: 70, medieval: 80, renaissance: 110, industrial: 150, modern: 180, future: 700 },
  climb: { early: 0.3, late: 0.45 }, max: 9, adjust: 0.1,
  wages: 0.15,                // soldiers' pay follows prices slowly: a great power at peace spends a tenth to a quarter on arms
  reserveTurns: 8, reserveLeak: 0.03, // gold kept idle beyond eight turns of income melts away
  materials: 4,               // gold for one wood or stone when the yards are empty
};
const r2 = n => Math.round(n * 100) / 100;
export function fairPrice(eraId, gross) { const late = (ERA_BY_ID[eraId]?.index ?? 0) >= 5; return Math.min(PRICE.max, Math.max(1, Math.pow(Math.max(0, gross) / (PRICE.plain[eraId] || 100), late ? PRICE.climb.late : PRICE.climb.early))); }
/** The nation's price level: 1 is the listed price. */
export const priceLevel = (state, civId) => Math.max(1, state?.civilizations?.[civId]?.priceLevel || 1);
export const wageLevel = (state, civId) => Math.pow(priceLevel(state, civId), PRICE.wages);
/** A cost in this nation's prices. Only gold follows wages; stone is stone. */
export function priced(state, civId, cost) { const p = priceLevel(state, civId); return p === 1 || !cost?.gold ? { ...cost } : { ...cost, gold: Math.round(cost.gold * p) }; }
/** Prices follow income slowly, both ways. `opening` sets them at once. */
export function movePrices(civ, gross, opening = false) { const to = fairPrice(civ.eraId, gross), now = civ.priceLevel || (opening ? to : 1); civ.priceLevel = r2(opening ? to : now + (to - now) * PRICE.adjust); return civ.priceLevel; }
/** Gold that lies idle beyond eight turns of income: rents, graft and rising prices take a share every turn. */
export const idleLoss = (gold, gross) => Math.max(0, (gold || 0) - Math.max(200, PRICE.reserveTurns * gross)) * PRICE.reserveLeak;
