/**
 * The merchants' gift (27 Dec 2026): half a turn's gold income, at most once every ten turns. A free player asks for it by
 * watching an ad; a Premium player simply takes it. Rivals never know, no victory counts it, and nothing else is for sale.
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
 * Volunteers (CEO, 28 Dec 2026): a small army of plain soldiers, at most once every twenty turns. Always the same handful,
 * so it helps a young nation and means nothing to a great power. Never the good troops of the age.
 */
export const VOLUNTEERS = { turns: 20 };
const PLAIN = { ancient: { warriors: 6 }, bronze: { warriors: 6 }, iron: { spearmen: 6 }, medieval: { spearmen: 6 } }, LATER = { militia: 8 };
export function volunteerQuote(st, civId) {
  const civ = st.civilizations?.[civId], last = st.volunteers?.[civId], wait = last == null ? 0 : Math.max(0, last + VOLUNTEERS.turns - st.turn);
  const units = PLAIN[civ?.eraId] || LATER, city = st.cities?.[civ?.capitalId], home = !!civ?.alive && st.territories?.[civ.capitalId]?.owner === civId && !!city && !city.ruins && !city.siege;
  return { units, count: Object.values(units).reduce((a, b) => a + b, 0), wait, home, ok: wait === 0 && home, reason: wait ? `More volunteers in ${wait} turn${wait === 1 ? '' : 's'}` : home ? '' : 'They gather at the capital, and it is not free' };
}
export function takeVolunteers(st, civId) {
  const q = volunteerQuote(st, civId); if (!q.ok) return { ok: false, reason: q.reason };
  st.meta.nextIds ??= {}; st.meta.nextIds.army ??= Object.keys(st.armies).length + 1;
  const id = `army-${String(st.meta.nextIds.army++).padStart(4, '0')}`;
  st.armies[id] = { id, owner: civId, territoryId: st.civilizations[civId].capitalId, units: { ...q.units }, generalId: null, order: null, name: 'Volunteers' };
  (st.volunteers ||= {})[civId] = st.turn;
  return { ok: true, armyId: id, count: q.count };
}
