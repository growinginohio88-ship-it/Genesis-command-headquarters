/**
 * What is free, what is Premium, and the page that says so (docs/MONETIZATION.md).
 * The native part (native/android-templates/HoeStorePlugin.java) knows whether Premium is owned. Without it, in a browser or
 * in a build whose store is not set up, there is no store: nothing is locked and nothing is offered.
 * A saved campaign always opens, whoever saved it: only the start of a new one is ever locked.
 */
export const FREE_STARTS = Object.freeze(['ancient', 'medieval']);
const native = () => globalThis.Capacitor?.Plugins?.HoeStore || null;
export const store = { active: false, test: false, owned: false, price: '', ready: false, ads: false, banners: false, adChoices: false };
const watchers = new Set();
export const onStore = fn => { watchers.add(fn); fn(store); return () => watchers.delete(fn); };
function learn(s) { if (!s) return; for (const k of Object.keys(store)) if (k in s) store[k] = s[k]; for (const fn of watchers) fn(store); }
export const isLocked = era => store.active && !store.owned && !FREE_STARTS.includes(era);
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

const A = './src/assets/';
const WORLDS = [['keyart/title_iron', '200 BC'], ['keyart/title_renaissance', '1600'], ['keyart/title_industrial', '1871'], ['eras/world_wars', '1930'], ['keyart/title_future', '2050']];
export function premiumHtml() {
  const s = store, art = WORLDS.map(([src, year]) => `<figure><img src="${A}${src}.webp" alt="" loading="lazy"><figcaption>${year}</figcaption></figure>`).join('');
  if (s.owned) return `<div class="pr-art" aria-hidden="true">${art}</div><div class="pr-in"><small class="pr-kick">PREMIUM</small><h2 id="h-prem" tabindex="-1">THE WHOLE OF HISTORY IS YOURS</h2><p class="pr-say">Thank you for your support. Every starting age is open.</p>
    <div class="pr-acts"><button class="btn solid" data-pr="close">DONE</button>${s.test ? '<button class="linkbtn" data-pr="reset">Test build: be a free player again</button>' : ''}</div></div>`;
  return `<div class="pr-art" aria-hidden="true">${art}</div><div class="pr-in"><small class="pr-kick">PREMIUM</small><h2 id="h-prem" tabindex="-1">SIX MORE AGES TO RULE</h2>
    <ul class="pr-list"><li><b>Every starting age</b><span>1500 BC, 200 BC, 1600, 1871, 1930, 2026 and 2050, with every nation in them</span></li><li><b>No ads</b><span>No banners, and the merchants’ gift and the volunteers come without one</span></li><li><b>Yours for good</b><span>One payment, no subscription. Plays offline</span></li></ul>
    <div class="pr-acts"><button class="btn solid pr-buy" data-pr="buy">${s.price ? `UNLOCK FOREVER · ${s.price}` : 'UNLOCK FOREVER'}</button><button class="btn" data-pr="close">NOT NOW</button></div>
    <p class="pr-fine">Bought it before? <button class="linkbtn" data-pr="restore">Restore my purchase</button></p><p class="pr-note" role="status"></p></div>`;
}
/** Draws the page into its panel and wires it. `close` goes back to wherever the player came from. */
export function bindPremium(panel, close) {
  const draw = () => { panel.innerHTML = premiumHtml(); };
  const say = t => { const n = panel.querySelector('.pr-note'); if (n) n.textContent = t; };
  panel.addEventListener('click', async e => {
    const b = e.target.closest('[data-pr]'); if (!b || b.disabled) return; const k = b.dataset.pr;
    if (k === 'close') { close(); return; }
    b.disabled = true; const before = store.owned, r = await (k === 'buy' ? buyPremium() : k === 'restore' ? restorePremium() : call('resetTest')); b.disabled = false;
    if (store.owned !== before) draw(); else if (r !== 'cancelled') say(SAYS[r] || '');
  });
  panel.redraw = draw;
  let last = null; onStore(s => { const key = s.owned + '|' + s.price + '|' + s.test; if (key !== last) { last = key; draw(); } });
}
