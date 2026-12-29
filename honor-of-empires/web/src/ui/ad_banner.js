/**
 * The banner of the free game (CEO, 28 Dec 2026): on the title page and under the pages, 320 by 50 at the very bottom.
 * Never over the map, a battle, an event, the tutorial or a purchase. The native part draws it (HoeStorePlugin.java); here
 * we only say when it may be seen, and keep its room free so that it covers nothing and nobody taps it by mistake.
 */
import { store } from './store.js';
const native = () => globalThis.Capacitor?.Plugins?.HoeStore || null;
const visible = el => !!el && !el.hidden && el.getClientRects().length > 0;
/** Pure rule: may a banner be seen now? */
export const bannerAllowed = v => !!v.active && !v.owned && !!v.banners && !v.tutorial && !v.covered && (v.title || v.page);
let shown = false, height = 0;
function look() {
  const game = document.getElementById('game'), playing = visible(game), ui = globalThis.__ui;
  return { active: store.active, owned: store.owned, banners: store.banners, tutorial: playing && ui?.st?.settings?.campaign === 'isles', title: !playing && visible(document.getElementById('stage')),
    page: playing && !!game.querySelector('.sheet.open.page'),
    covered: !!document.querySelector('.scrim.open,.battle-moment,.opening-campaign,.battle-stage,.siege-deck,.hoe-combat-deck,.engagement-modal,.deployment-modal') || (playing && [...game.querySelectorAll('.modal,.modal-wrap,.hoe-combat-deck')].some(visible)) };
}
function room() { const on = shown && height > 0, root = document.documentElement; root.style.setProperty('--ad-h', on ? `${height + 6}px` : '0px'); if (root.classList.contains('ad-on') !== on) { root.classList.toggle('ad-on', on); globalThis.dispatchEvent(new Event('resize')); } }
export function startBanners() {
  const n = native(); if (!n?.banner || startBanners.on) return; startBanners.on = true;
  n.addListener?.('banner', e => { height = Number(e?.height) || 0; room(); });
  setInterval(() => { const want = bannerAllowed(look()); if (want === shown) return; shown = want; n.banner({ show: want }).catch?.(e => console.warn('[Banner]', e)); room(); }, 200);
}
