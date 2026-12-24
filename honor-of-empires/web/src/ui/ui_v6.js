// Imperial V6 presentation helpers. Pure presentation: no game state is read or written.
// 1. Hero banners get their own art as a blurred backdrop, so wide screens show no letterbox bars.
// 2. Bronze Age page titles use the Greek-style capital lambda for A (screen readers keep the plain title).
// 3. Long lists are tagged for the two-column layout of wide screens.
// 4. A page that is a little too tall is fitted: first its banner shrinks, then its sections flow into two columns.
//    A page that would scroll even so keeps its single column, because reading down and up again is worse than scrolling.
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
  globalThis.document?.fonts?.load?.(`700 24px "${ERA_FONT[era]}"`).catch(() => {});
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
  for (const box of body.querySelectorAll(':scope > div, :scope > section, :scope > .phase102-page > div, :scope > .v6-page > div')) {
    if (box.classList.contains('v6-cols') || box.dataset.v6Cols === 'no') continue;
    const rows = [...box.children].filter(c => c.classList.contains('row') || c.tagName === 'ARTICLE');
    if (rows.length >= LONG_LIST_MIN && rows.length >= box.children.length * 0.6) box.classList.add('v6-cols');
  }
}

/** Pages without a wrapper of their own get one, so that every page can be laid out the same way. */
function wrapPage(root) {
  if (root.querySelector('#sheet.page')) return; // page_fit.js lays full pages out
  const body = root.querySelector('#sheet-b'); if (!body || body.childElementCount < 2 || body.querySelector(':scope > .v6-page')) return;
  const page = document.createElement('div'); page.className = 'v6-page'; page.append(...body.childNodes); body.append(page);
}

/** Fit the open page into its window, so that it does not scroll where it need not. Returns the step used, for tests. */
export function fitPage(root) {
  const body = root.querySelector('#sheet-b'), sheet = root.querySelector('#sheet');
  if (!body || !sheet || !body.clientHeight || sheet.classList?.contains('page')) return 0;
  const page = body.childElementCount === 1 ? body.firstElementChild : null;
  const key = [root.clientWidth, root.clientHeight, sheet.dataset.snap || '', body.childElementCount, body.textContent.length, body.querySelectorAll('details[open]').length].join('|');
  if (body.__fitPage === page && body.__fitKey === key && body.firstElementChild === body.__fitFirst) return body.__fitStep;
  const top = body.scrollTop, steps = ['v6-tight', 'v6-flow'], box = page || body, over = () => body.scrollHeight > body.clientHeight + 3;
  box.classList.remove(...steps); let step = 0;
  if (over()) { box.classList.add('v6-tight'); step = 1; }
  if (step && over() && page && page.clientWidth >= 820 && !page.querySelector('.wt,.node,.tc,.council-chamber,canvas')) {
    page.classList.add('v6-flow'); step = 2;
    if (over() || page.scrollWidth > page.clientWidth + 3) { page.classList.remove('v6-flow'); step = 1; }
  }
  Object.assign(body, { __fitPage: page, __fitKey: key, __fitFirst: body.firstElementChild, __fitStep: step }); body.scrollTop = top;
  return step;
}

export function installV6(root) {
  if (!root || root.__v6) return;
  root.__v6 = true;
  let queued = false;
  const run = () => { queued = false; try { preloadEraFont(root); heroBackdrops(root); bronzeTitle(root); wrapPage(root); longLists(root); fitPage(root); } catch { /* presentation only */ } };
  const schedule = () => { if (!queued) { queued = true; (globalThis.requestAnimationFrame || setTimeout)(run); } };
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-era'] });
  root.addEventListener('toggle', schedule, true); globalThis.addEventListener?.('resize', schedule);
  run();
}
