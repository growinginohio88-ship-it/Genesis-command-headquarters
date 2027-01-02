/**
 * What is free, what is Premium, and the page that says so (docs/MONETIZATION.md).
 * The native part (native/android-templates/HoeStorePlugin.java) knows whether Premium is owned. Without it, in a browser or
 * in a build whose store is not set up, there is no store: nothing is locked and nothing is offered.
 * A saved campaign always opens, whoever saved it: only the start of a new one is ever locked.
 */
import { ERAS, ERA_BY_ID } from '../data/rules.js';
import { eraBannerArt } from './art.js';
/** The Lite game is the first three eras (CEO, 2 January 2027); the tutorial is free for everybody. */
export const LITE_LAST = 'iron';
export const isFreeEra = era => (ERA_BY_ID[era]?.index ?? 0) <= ERA_BY_ID[LITE_LAST].index;
const native = () => globalThis.Capacitor?.Plugins?.HoeStore || null;
export const store = { active: false, test: false, owned: false, price: '', ready: false, ads: false, banners: false, adChoices: false };
const watchers = new Set();
export const onStore = fn => { watchers.add(fn); fn(store); return () => watchers.delete(fn); };
function learn(s) { if (!s) return; for (const k of Object.keys(store)) if (k in s) store[k] = s[k]; for (const fn of watchers) fn(store); }
export const isLocked = era => store.active && !store.owned && !isFreeEra(era);
/** Asks the native part, and listens for a purchase, a refund or a late answer from Google Play. */
export async function openStore() {
  const n = native(); if (!n) return store;
  try { n.addListener?.('change', learn); learn(await n.status()); } catch (e) { console.warn('[Store] not available', e); }
  return store;
}
const SAYS = {
  offline: 'Google Play cannot be reached. Check your connection and try again.',
  failed: 'The purchase did not go through. You were not charged.',
  pending: 'Your payment is being processed. Premium opens as soon as Google Play confirms it.',
  none: 'No Premium purchase was found for this Google account.',
  busy: 'One moment, please.', unavailable: 'Not available in this version.',
  refused: 'No ad was shown, so there is no reward this time.', closed: 'The ad was closed early, so there is no reward this time.',
};
async function call(name) {
  try { const r = await native()[name](); learn(r); return r.result; } catch (e) { console.warn('[Store]', name, e); return 'failed'; }
}
export const buyPremium = () => call('buy');
export const restorePremium = () => call('restore');
export const watchRewardAd = async () => { const r = await call('reward'); return { ok: r === 'rewarded', text: r === 'offline' ? 'No ad could be loaded. Check your connection and try again.' : r === 'failed' ? 'No ad could be shown.' : SAYS[r] || '' }; };
export const saysOf = result => SAYS[result] || '';

const ERA_SHORT = e => e.name.replace(/ (Era|Age)\b.*$/i, '');
const list = rows => `<ul>${rows.map(r => `<li>${r}</li>`).join('')}</ul>`;
const LITE = ['First three eras', 'Offline gameplay', 'Reward ads', 'Core game mechanics'];
const PREMIUM = ['All eight eras', 'No advertisements, except reward ads', 'Offline gameplay', 'Keep existing campaigns', 'Permanent ownership'];
const TITLE_REWARDS = '<p class="st-none">The merchants’ gift and the Basic Army wait in the store of an open campaign.</p>';
/** The store: what Lite is, what Premium adds, and the rewards for watching an ad. `rewards` is the campaign's own list. */
export function storeHtml(rewards = TITLE_REWARDS) {
  const s = store, strip = ERAS.map(e => `<figure class="${isFreeEra(e.id) ? 'free' : s.owned ? 'free' : 'shut'}"><img src="${eraBannerArt(e.id)}" alt="" loading="lazy"><figcaption>${ERA_SHORT(e)}</figcaption></figure>`).join('');
  return `<header class="st-head"><h2 id="h-prem" tabindex="-1">STORE</h2><button class="x" data-pr="close" aria-label="Close">✕</button></header>
    <div class="st-body"><div class="st-eras" aria-hidden="true">${strip}</div>
    ${s.ads && rewards !== TITLE_REWARDS && rewards ? `<section class="st-rewards" aria-label="Rewards">${rewards}</section>` : ''}<div class="st-plans"><section class="st-lite"><h3>LITE<b>FREE</b></h3>${list(LITE)}${s.owned ? '' : '<p class="st-now">You are playing this now</p>'}</section>
    <section class="st-prem"><h3>PREMIUM<b>${s.owned ? 'YOURS' : s.price || ''}</b></h3>${list(PREMIUM)}${s.owned ? `<p class="st-now">Thank you. Every era is open</p>${s.test ? '<button class="linkbtn" data-pr="reset">Test build: back to Lite</button>' : ''}` : `<button class="st-buy" data-pr="buy">UNLOCK PREMIUM${s.price ? ` · ${s.price}` : ''}</button><small>One-time purchase. Bought it before? <button class="linkbtn" data-pr="restore">Restore it</button></small>`}</section></div>
    ${s.ads && rewards === TITLE_REWARDS ? TITLE_REWARDS : ''}<p class="pr-note" role="status"></p></div>`;
}
/** Draws the store into its panel and wires it. `close` goes back to wherever the player came from; `drawn` wires what the caller added. */
export function bindStore(panel, close, { rewards = () => undefined, drawn = null } = {}) {
  panel.classList.add('st-page');
  const draw = () => { panel.innerHTML = storeHtml(rewards()); drawn?.(panel); };
  const say = t => { const n = panel.querySelector('.pr-note'); if (n) n.textContent = t; };
  panel.addEventListener('click', async e => {
    const b = e.target.closest('[data-pr]'); if (!b || b.disabled) return; const k = b.dataset.pr;
    if (k === 'close') { close(); return; }
    b.disabled = true; const r = await storeAction(k); b.disabled = false; if (r) say(r);
  });
  panel.redraw = draw;
  let last = null; return onStore(s => { const key = [s.owned, s.price, s.test, s.ads].join('|'); if (key !== last) { last = key; draw(); } });
}
/** Buys, restores or (test build) resets; gives the sentence to show when nothing changed. */
export async function storeAction(k) {
  const before = store.owned, r = await (k === 'buy' ? buyPremium() : k === 'restore' ? restorePremium() : call('resetTest'));
  return store.owned !== before || r === 'cancelled' ? '' : SAYS[r] || '';
}
