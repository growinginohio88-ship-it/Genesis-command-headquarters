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
