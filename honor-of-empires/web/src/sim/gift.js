/**
 * The merchants' gift (27 Dec 2026): half a turn's gold income, at most once every ten turns. The player asks
 * for it by watching an ad. Rivals never know, no victory counts it, and nothing else is for sale.
 */
import { quarrelGold } from './friction.js';
export const GIFT = { turns: 10, income: .5 };
export function giftQuote(st, civId) {
  const last = st.merchantGift?.[civId], wait = last == null ? 0 : Math.max(0, last + GIFT.turns - st.turn);
  return { gold: quarrelGold(st, civId, GIFT.income), wait, ok: wait === 0 && !!st.civilizations?.[civId]?.alive };
}
export function takeGift(st, civId) {
  const q = giftQuote(st, civId); if (!q.ok) return { ok: false, reason: `The merchants return in ${q.wait} turn${q.wait === 1 ? '' : 's'}` };
  const mine = st.resources[civId]; mine.gold = Math.round(((mine.gold || 0) + q.gold) * 10) / 10;
  (st.merchantGift ||= {})[civId] = st.turn;
  return { ok: true, gold: q.gold };
}
/**
 * The Basic Army (CEO, 28 Dec 2026 and 2 Jan 2027): six formations of the plain troops of the nation's own era, the Future
 * included, at most once every twenty turns. Never the elite of the age. Where the newest plain troops still need a
 * technology, the kind before them comes.
 */
export const VOLUNTEERS = { turns: 20 };
const PLAIN = { ancient: { warriors: 4, archers: 2 }, bronze: { spearmen: 4, archers: 2 }, iron: { swordsmen: 4, composite_archers: 2 }, medieval: { pikemen: 4, crossbowmen: 2 }, renaissance: { pike_and_shot: 3, musketeers: 3 }, industrial: { rifle_division: 6 }, modern: { mech_infantry: 6 }, future: { powered_armour: 6 } };
const BEFORE = { modern: ['combined_arms', { rifle_division: 6 }], future: ['powered_armour', { mech_infantry: 6 }] };
export function basicArmy(st, civId) {
  const era = st.civilizations?.[civId]?.eraId, [tech, older] = BEFORE[era] || [];
  return tech && !st.research?.[civId]?.known?.includes(tech) ? older : PLAIN[era] || PLAIN.ancient;
}
export function volunteerQuote(st, civId) {
  const civ = st.civilizations?.[civId], last = st.volunteers?.[civId], wait = last == null ? 0 : Math.max(0, last + VOLUNTEERS.turns - st.turn);
  const units = basicArmy(st, civId), city = st.cities?.[civ?.capitalId], home = !!civ?.alive && st.territories?.[civ.capitalId]?.owner === civId && !!city && !city.ruins && !city.siege;
  return { units, count: Object.values(units).reduce((a, b) => a + b, 0), wait, home, ok: wait === 0 && home, reason: wait ? `Another gathers in ${wait} turn${wait === 1 ? '' : 's'}` : home ? '' : 'It gathers at the capital, and the capital is not free' };
}
export function takeVolunteers(st, civId) {
  const q = volunteerQuote(st, civId); if (!q.ok) return { ok: false, reason: q.reason };
  st.meta.nextIds ??= {}; st.meta.nextIds.army ??= Object.keys(st.armies).length + 1;
  const id = `army-${String(st.meta.nextIds.army++).padStart(4, '0')}`;
  st.armies[id] = { id, owner: civId, territoryId: st.civilizations[civId].capitalId, units: { ...q.units }, generalId: null, order: null, name: 'Basic Army' };
  (st.volunteers ||= {})[civId] = st.turn;
  return { ok: true, armyId: id, count: q.count };
}
