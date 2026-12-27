/**
 * The first capital (27 December 2026): what a place would yield, told before the choice, and a floor under the worst
 * openings, so that no founding people begins with a treasury that cannot move.
 */
import { realmYield } from './effects.js';
import { civPace } from './util.js';
import { createCity } from './world.js';

/** Net gold and food a turn if this nation had its capital here. `state` is any opening of the same campaign. */
export function capitalIncome(state, civId, tid) {
  const s = structuredClone(state), civ = s.civilizations[civId], old = Object.values(s.territories).filter(t => t.owner === civId), had = s.cities[civ.capitalId], t = s.territories[tid];
  if (!t) return null;
  for (const o of old) if (o.id !== tid) { o.owner = null; delete s.cities[o.id]; }
  t.owner = civId; t.integration = 100; t.prosperity = undefined; civ.capitalId = tid; s.cities[tid] = { ...(had ? structuredClone(had) : createCity(s, tid, 1)), id: tid, territoryId: tid };
  const y = realmYield(s, civId), p = civPace(s, civId);
  return { gold: (y.gold - y.upkeepGold) * p, food: (y.food - y.foodUse - y.upkeepFood) * p };
}
/** Net gold a founding people opens with at least. */
export const FOUNDING_GOLD = 4;
/** How good a start is, for ranking: money and bread both count, and a hungry capital is a bad one. */
export const startScore = y => Math.min(12, Math.max(y.gold, FOUNDING_GOLD)) + Math.min(14, y.food) * (y.food < 0 ? 3 : 0.5);
export const startWord = y => y.food < 0 ? ['Hungry', 'Uses more food than it grows. Settle fertile land at once.'] : y.gold < FOUNDING_GOLD + 0.5 ? ['Poor', 'Little gold at first. Grow with food and new villages.'] : y.gold >= 8 ? ['Rich', 'A strong treasury from the first day.'] : ['Fair', 'A steady start.'];
/** Trade with the neighbours lifts a poor founding capital to the floor. Belongs to the land, like all prosperity. */
export function floorFoundingIncome(state) {
  for (const civ of Object.values(state.civilizations)) {
    const t = state.territories[civ.capitalId]; if (!t) continue; const y = realmYield(state, civ.id), p = civPace(state, civ.id), net = (y.gold - y.upkeepGold) * p;
    if (net >= FOUNDING_GOLD || !(y.gold > 0)) continue;
    t.prosperity = Math.round(Math.min(6, (y.gold * p + FOUNDING_GOLD - net) / (y.gold * p)) * (t.prosperity ?? 1) * 1000) / 1000;
  }
}
