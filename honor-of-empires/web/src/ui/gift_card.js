/** The merchants' gift on the page of the gold store (sim/gift.js). Free players watch an ad for it, Premium players take it. */
import { giftQuote, takeGift } from '../sim/gift.js';
import { store, watchRewardAd } from './store.js';
const fmt = n => Math.round(n).toLocaleString('en-US');
const offered = () => store.active && (store.owned || store.ads);
export function giftHtml(ui) {
  if (!offered()) return '';
  const q = giftQuote(ui.st, ui.s.playerId);
  return `<div class="gift"><div><b>The merchants’ gift</b><small>${q.ok ? 'Half a turn of income. They come once every 10 turns' : `They return in ${q.wait} turn${q.wait === 1 ? '' : 's'}`}</small></div><button class="act gift-go" data-gift ${q.ok ? '' : 'disabled'}>${store.owned ? '' : '<small>WATCH AN AD</small>'}<b>+${fmt(q.gold)} GOLD</b></button></div>`;
}
export function bindGift(ui, m) {
  const b = m?.querySelector('[data-gift]'); if (!b) return;
  b.onclick = async () => {
    if (b.disabled) return; b.disabled = true; const id = ui.s.playerId, session = ui.s;
    if (!store.owned) { ui.setPlay?.(0); const ad = await watchRewardAd(); if (!ad.ok) { b.disabled = false; if (ad.text) ui.toast(ad.text, true); return; } }
    if (ui.s !== session) return; // another campaign was opened meanwhile
    const r = session.commitImmediate(d => takeGift(d, id));
    ui.toast(r.ok ? `The merchants brought ${fmt(r.gold)} gold` : r.reason, !r.ok); if (r.ok) { ui.playCue?.('coin'); m.remove(); ui.refresh(); } else b.disabled = false;
  };
}
