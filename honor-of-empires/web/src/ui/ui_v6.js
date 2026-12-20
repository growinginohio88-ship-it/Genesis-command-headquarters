// Imperial V6 presentation helpers. Pure presentation: no game state is read or written.
// 1. Hero banners get their own art as a blurred backdrop, so wide screens show no letterbox bars.
// 2. Bronze Age page titles use the Greek-style capital lambda for A (screen readers keep the plain title).
// 3. Long lists are tagged for the two-column landscape layout.
const LONG_LIST_MIN = 6;

function heroBackdrops(root) {
  for (const hero of root.querySelectorAll('.phase102-hero:not([data-v6])')) {
    const img = hero.querySelector('img');
    if (!img?.getAttribute('src')) continue;
    hero.dataset.v6 = '1';
    hero.style.setProperty('--v6-hero', `url("${img.getAttribute('src')}")`);
  }
}

const ERA_FONT = { ancient: 'HOE Ancient', bronze: 'HOE Bronze', iron: 'HOE V6 Caps', medieval: 'HOE Medieval', renaissance: 'HOE Renaissance', industrial: 'HOE Industrial', world_wars: 'HOE Industrial', modern: 'HOE Modern', future: 'HOE Future' };
let loadedEra = null;
function preloadEraFont(root) {
  const era = root.dataset?.era;
  if (!era || era === loadedEra || !ERA_FONT[era]) return;
  loadedEra = era;
  const loaded = globalThis.document?.fonts?.load?.(`700 24px "${ERA_FONT[era]}"`);
  loaded?.catch?.(() => {});
}

function bronzeTitle(root) {
  const h = root.querySelector('#sheet-title');
  if (!h) return;
  const era = root.dataset?.era;
  const plain = h.dataset.v6Plain;
  const shown = h.textContent;
  if (era !== 'bronze') {
    if (plain && shown === plain.toUpperCase().replace(/A/g, 'Λ')) { h.textContent = plain; }
    delete h.dataset.v6Plain; h.removeAttribute('aria-label');
    return;
  }
  if (plain && shown === plain.toUpperCase().replace(/A/g, 'Λ')) return;
  h.dataset.v6Plain = shown;
  h.setAttribute('aria-label', shown);
  h.textContent = shown.toUpperCase().replace(/A/g, 'Λ');
}

function longLists(root) {
  const body = root.querySelector('#sheet-b');
  if (!body) return;
  for (const box of body.querySelectorAll(':scope > div, :scope > section, :scope > .phase102-page > div')) {
    if (box.classList.contains('v6-cols') || box.dataset.v6Cols === 'no') continue;
    if (box.querySelector(':scope > .pick, :scope > .phase102-picker, :scope > .ctabs, :scope > .city-banner')) continue;
    const rows = [...box.children].filter(c => c.classList.contains('row') || c.tagName === 'ARTICLE');
    if (rows.length >= LONG_LIST_MIN && rows.length >= box.children.length * 0.6) box.classList.add('v6-cols');
  }
}

export function installV6(root) {
  if (!root || root.__v6) return;
  root.__v6 = true;
  let queued = false;
  const run = () => { queued = false; try { preloadEraFont(root); heroBackdrops(root); bronzeTitle(root); longLists(root); } catch { /* presentation only */ } };
  const schedule = () => { if (!queued) { queued = true; (globalThis.requestAnimationFrame || setTimeout)(run); } };
  const Observer = globalThis.MutationObserver;
  if (Observer) new Observer(schedule).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-era'] });
  run();
}
