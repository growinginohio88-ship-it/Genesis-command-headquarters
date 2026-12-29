/** What a free player may earn with an ad and a Premium player simply takes (sim/gift.js): gold, and a few volunteers. */
import { GIFT, VOLUNTEERS, giftQuote, takeGift, volunteerQuote, takeVolunteers } from '../sim/gift.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { store, watchRewardAd } from './store.js';
const fmt = n => Math.round(n).toLocaleString('en-US');
const offered = () => store.active && (store.owned || store.ads);
const card = (kind, title, note, label, ok) => `<div class="gift"><div><b>${title}</b><small>${note}</small></div><button class="act gift-go" data-gift="${kind}" ${ok ? '' : 'disabled'}>${store.owned ? '' : '<small>WATCH AN AD</small>'}<b>${label}</b></button></div>`;
export function giftHtml(ui) {
  if (!offered()) return '';
  const id = ui.s.playerId, q = giftQuote(ui.st, id), v = volunteerQuote(ui.st, id), [unit, n] = Object.entries(v.units)[0];
  return card('gold', 'The merchants’ gift', q.ok ? `Half a turn of income. Once every ${GIFT.turns} turns` : `They return in ${q.wait} turn${q.wait === 1 ? '' : 's'}`, `+${fmt(q.gold)} GOLD`, q.ok)
    + card('army', 'Volunteers', v.ok ? `${n} ${UNIT_BY_ID[unit].name} gather at the capital. Once every ${VOLUNTEERS.turns} turns` : v.reason, 'BASIC ARMY', v.ok);
}
const TAKE = {
  gold: { take: takeGift, say: r => `The merchants brought ${fmt(r.gold)} gold`, cue: 'coin' },
  army: { take: takeVolunteers, say: r => `${r.count} units of volunteers stand ready at the capital`, cue: 'recruit' },
};
export function bindGift(ui, m) {
  const all = [...(m?.querySelectorAll('[data-gift]') || [])];
  for (const b of all) b.onclick = async () => {
    if (b.disabled) return; const kind = TAKE[b.dataset.gift], id = ui.s.playerId, session = ui.s, was = all.map(x => x.disabled); all.forEach(x => { x.disabled = true; }); // one ad at a time
    const back = () => all.forEach((x, i) => { x.disabled = was[i]; });
    if (!store.owned) { ui.setPlay?.(0); const ad = await watchRewardAd(); if (!ad.ok) { back(); if (ad.text) ui.toast(ad.text, true); return; } }
    if (ui.s !== session) return; // another campaign was opened meanwhile
    const r = session.commitImmediate(d => kind.take(d, id));
    ui.toast(r.ok ? kind.say(r) : r.reason, !r.ok); if (r.ok) { ui.playCue?.(kind.cue); m.remove(); ui.refresh(); } else back();
  };
}
