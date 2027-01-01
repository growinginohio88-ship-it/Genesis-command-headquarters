/**
 * Pages that never scroll down. Whatever a page contains, in whatever age, it is laid out like this:
 *   1. its headings cut it into parts; short neighbours are joined;
 *   2. if everything fits, it is shown at once, else each part gets a named button in the header;
 *   3. a part that is still too long is set in columns and turned like the leaves of a book (arrows, swipe, slider).
 * Pure presentation: elements are moved, never copied, so every button keeps its handler. No game state is touched.
 */
import { fillsWindow, scrollsWhole, POPUP_PANELS, pageKey } from './ui_map.js';

const WRAP = '.v6-page,.phase102-page,.wt,.wt-cards';
const HEAD = '.sec,.tier';
const GAP = 14, SLIDER_FROM = 5, MAX_JOIN = 3;

/** "LAWS · 3/8 IN FORCE" → "LAWS"; the count stays in the heading itself. */
export function partName(text) {
  const t = String(text || '').replace(/\s+/g, ' ').replace(/\s*\?\s*$/, '').trim();
  const name = t.split(' · ')[0].replace(/\s*\(\d[^)]*\)\s*$/, '').trim() || t;
  return name.length > 26 ? name.slice(0, 25).trimEnd() + '…' : name;
}
const headText = el => { const c = el.cloneNode(true); c.querySelectorAll?.('button,svg,.pill').forEach(x => x.remove()); return c.textContent; };

export class PageFit {
  constructor(ui) {
    this.ui = ui; this.root = ui.root; this.body = ui.$('sheet-b'); this.chips = ui.$('sheet-chips'); this.pager = ui.$('sheet-pager'); this.foot = ui.$('sheet-foot');
    this.key = ''; this.part = null; this.leaf = 0; this.groups = [];
    if (!this.body || typeof MutationObserver === 'undefined') return;
    this.watch = { childList: true, subtree: true };
    this.obs = new MutationObserver(list => { if (list.some(m => m.addedNodes.length || m.removedNodes.length)) this.run(); });
    this.obs.observe(this.body, this.watch);
    if (typeof ResizeObserver !== 'undefined') { this.size = new ResizeObserver(() => { const s = this.body.clientWidth + 'x' + this.body.clientHeight; if (s !== this.last) { this.last = s; this.run(true); } }); this.size.observe(this.body); }
    this.body.addEventListener('toggle', () => this.measure(), true);
    this.body.addEventListener('focusin',e=>{if(this.flow?.contains(e.target)||this.groups.some(g=>g.flow.contains(e.target)))this.reveal(e.target);});
    this.body.addEventListener('load', () => { clearTimeout(this.t); this.t = setTimeout(() => this.measure(), 60); }, true);
    this.chips.addEventListener('click', e => { const b = e.target.closest('[data-part]'); if (b) this.show(Number(b.dataset.part), 0); });
    this.chips.addEventListener('change', e => { if (e.target.matches('select')) this.show(Number(e.target.value), 0); });
    this.pager.addEventListener('click', e => { const b = e.target.closest('[data-leaf]'); if (b) this.turn(Number(b.dataset.leaf)); });
    this.foot.addEventListener('input', e => { if (e.target.type === 'range') this.goLeaf(Number(e.target.value)); });
    let x0 = null, y0 = 0, skip = false;
    this.body.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; skip = e.touches.length > 1 || !!e.target.closest('input,select,textarea,[data-scroll],.forces-scroll,.fit-list,.fit-strip'); }, { passive: true });
    this.body.addEventListener('touchend', e => { if (x0 == null || skip) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.8) this.turn(dx < 0 ? 1 : -1, true); }, { passive: true });
    let wheelAt = 0;
    this.body.addEventListener('wheel', e => { if (!this.flow || e.target.closest('[data-scroll],.fit-list')) return; const now = Date.now(); if (now - wheelAt < 260 || Math.abs(e.deltaY) < 8) return; wheelAt = now; this.turn(e.deltaY > 0 ? 1 : -1, true); }, { passive: true });
  }
  destroy() { this.obs?.disconnect(); this.size?.disconnect(); clearTimeout(this.t); }
  get flow() { return this.groups[this.at]?.flow; }

  /** Lay the open page out. Called whenever its content or the window changes. */
  run(resized = false) {
    const ui = this.ui, panel = ui.panel, tab = ui.tab?.[panel], sheet = ui.$('sheet');
    if (!panel || !this.body.clientHeight) return;
    const popup = POPUP_PANELS.has(panel); sheet.classList.toggle('page', !popup); const whole = scrollsWhole(panel, tab); sheet.classList.toggle('fills', fillsWindow(panel, tab)); sheet.classList.toggle('scrolls', whole); sheet.classList.toggle('tabs-top', panel === 'research');
    const key = [pageKey(panel, tab), panel === 'diplomacy' ? ui.selCiv || '' : '', panel === 'cityview' ? ui.$('sheet-title').textContent + (sheet.querySelector('[data-city-help-page]')?.dataset.cityHelpPage || '') : '', ui.pickLeader ? 'pick' : ''].join('|');
    if (key !== this.key) { this.key = key; this.part = null; this.leaf = 0; this.body.scrollTop = 0; }
    try {
      if (popup || whole || fillsWindow(panel, tab)) { this.groups = []; this.bar(); this.count(1); return; }
      if (resized && this.body.querySelector(':scope > .fit-root')) this.unwrap();
      if (!this.body.querySelector(':scope > .fit-root')) this.build(); else this.measure();
    } finally { this.obs.takeRecords(); }
  }
  unwrap() { // back to a plain list of blocks, before a new layout for another width
    const nodes = this.blocks || []; this.body.replaceChildren(...nodes.map(b => b.node)); this.kept = nodes;
  }
  collect(parent, chain, out) {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType === 3 && !node.textContent.trim()) continue;
      if (node.nodeType === 1 && node.matches(WRAP)) this.collect(node, [...chain, node], out);
      else out.push({ node, chain });
    }
    return out;
  }
  /** The pages of a city are its own rail. */
  cityRail() {
    const rail = this.ui.$('sheet-tabs'), own = this.body.querySelector('.ctabs');
    if (own) rail.replaceChildren(own); else if (this.ui.panel !== 'cityview' && rail.querySelector('.ctabs')) rail.replaceChildren();
  }
  build() {
    const body = this.body; if (!this.kept) this.cityRail();
    const blocks = this.blocks = this.kept || this.collect(body, [], []); this.kept = null;
    if (!blocks.length) { this.groups = []; this.bar(); this.count(1); return; }
    // a page that names its own parts is cut there and nowhere else
    const named = blocks.some(b => b.node.dataset?.part), light = b => b.node.nodeType === 1 && b.node.matches('.phase102-hero,.fit-back,[hidden]:not([data-part])');
    const parts = []; let cur = null;
    for (const b of blocks) {
      const el = b.node, head = el.nodeType === 1 && (named ? el.dataset.part : el.matches(HEAD));
      if (head || !cur) { const title = head ? el.dataset.part || partName(headText(el)) : ''; if (cur && !cur.title && cur.blocks.every(light)) { cur.title = title; } else { cur = { title, blocks: [] }; parts.push(cur); } }
      cur.blocks.push(b);
    }
    if (parts.length > 1 && !parts[0].title) parts[0].title = this.ui.panel === 'diplomacy' && this.ui.selCiv ? partName(this.ui.$('sheet-title').textContent) : 'SUMMARY';
    this.body.querySelectorAll('.echo').forEach(x => x.classList.remove('echo'));
    const root = document.createElement('div'); root.className = 'fit-root'; body.replaceChildren(root);
    const make = list => { const el = document.createElement('div'); el.className = 'fit-part'; const flow = document.createElement('div'); flow.className = 'fit-flow'; el.append(flow); root.append(el); const g = { el, flow }; this.fill(g, list); return g; };
    const one = make(parts.flatMap(p => p.blocks));
    if (this.leaves(one.flow) === 1 || parts.length === 1) { Object.assign(one, { title: parts.map(p => p.title).find(Boolean) || '', titles: parts.map(p => p.title) }); this.groups = [one]; this.bar(); this.show(0, this.leaf, true); return; }
    root.replaceChildren(); const groups = [];
    for (const p of parts) {
      const prev = groups.at(-1);
      if (prev && !named && prev.titles.length < MAX_JOIN && prev.leaves === 1) {
        const blocksNow = [...prev.blocks, ...p.blocks], g = make(blocksNow);
        if (this.leaves(g.flow) === 1) { prev.el.remove(); Object.assign(prev, g, { blocks: blocksNow, titles: [...prev.titles, p.title] }); prev.el.style.display = 'none'; continue; }
        g.el.remove(); this.fill(prev, prev.blocks);
      }
      // a short opening belongs to the first real part instead of asking for a tap of its own
      if (prev && !named && groups.length === 1 && prev.titles.length === 1 && prev.titles[0] === 'SUMMARY' && prev.leaves === 1) { prev.el.remove(); groups.pop(); p.blocks = [...prev.blocks, ...p.blocks]; }
      const g = make(p.blocks); groups.push(Object.assign(g, { titles: [p.title], blocks: p.blocks, leaves: this.leaves(g.flow) })); g.el.style.display = 'none';
    }
    for (const g of groups) { g.el.style.display = ''; g.el.hidden = true; const names = g.titles.filter(t => t && (t !== 'SUMMARY' || g.titles.length === 1)); g.title = names.slice(0, 2).join(' · ').length > 24 ? names[0] + (names.length > 1 ? ' +' : '') : names.slice(0, 2).join(' · ') + (names.length > 2 ? ' +' : ''); g.full = names.join(' · '); }
    // a heading that only repeats the pressed button above it is not shown twice
    if (groups.length > 1) for (const g of groups) { const first = g.flow.querySelector(HEAD); if (first && !first.querySelector('button') && g.titles.length === 1 && partName(headText(first)).toUpperCase() === g.title.toUpperCase() && !/\d/.test(headText(first))) first.classList.add('echo'); }
    this.groups = groups; this.bar();
    // stay on the part the player was reading; its count may have changed
    let at = this.part ? groups.findIndex(g => g.titles.includes(this.part)) : 0; if (at < 0) { at = 0; this.leaf = 0; }
    this.show(at, this.leaf, true);
  }
  /** Put blocks into a part, inside bare copies of the wrappers they came from, so that page styles still apply.
   *  Blocks marked data-strip (filters, totals) stay in sight above the leaves. */
  fill(g, blocks) {
    g.flow.replaceChildren(); g.el.querySelectorAll(':scope > .fit-strip').forEach(x => x.remove());
    let path = [], hosts = [g.flow];
    for (const b of blocks) {
      if (b.node.dataset?.strip != null) { let s = g.el.querySelector(':scope > .fit-strip'); if (!s) { s = document.createElement('div'); s.className = 'fit-strip'; g.flow.before(s); } s.append(b.node); continue; }
      let k = 0; while (k < path.length && path[k] === b.chain[k]) k++;
      path = b.chain; hosts.length = k + 1;
      for (let i = k; i < path.length; i++) { const w = path[i].cloneNode(false); w.classList.add('fit-w'); w.classList.remove('v6-tight', 'v6-flow'); hosts[i].append(w); hosts.push(w); }
      hosts.at(-1).append(b.node);
    }
  }
  leaves(flow) {
    const w = flow.clientWidth; if (!w) return 1;
    const wide = this.wide(w, flow); flow.style.columnWidth = wide > 1 ? Math.floor((w - GAP * (wide - 1)) / wide) + 'px' : w + 'px';
    return Math.max(1, Math.ceil((flow.scrollWidth - 4 + GAP) / (w + GAP)));
  }
  wide(w, flow) { return flow.querySelector('.phase6-army-row,.phase102-picker,.phase6-recruit-row,[data-one-column]') && w < 1000 ? 1 : w >= 1080 || (w >= 600 && flow.querySelector('.nt')) ? 3 : w >= 560 ? 2 : 1; }
  measure() {
    const g = this.groups[this.at]; if (!g?.flow?.isConnected) return;
    const n = this.leaves(g.flow); g.leaves = n; if (this.leaf >= n) this.leaf = n - 1; this.place(g, n);
  }
  show(i, leaf = 0, quiet = false) {
    const g = this.groups[i]; if (!g) return; this.at = i; this.part = g.titles.find(Boolean) || null;
    this.groups.forEach((x, j) => { x.el.hidden = j !== i; });
    this.chips.querySelectorAll('[data-part]').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    const pick = this.chips.querySelector('select'); if (pick) pick.value = String(i);
    const on = this.chips.querySelector('[aria-pressed="true"]'); if (on && this.chips.scrollWidth > this.chips.clientWidth) this.chips.scrollLeft = on.offsetLeft - (this.chips.clientWidth - on.offsetWidth) / 2;
    const n = g.leaves = this.leaves(g.flow); this.leaf = Math.min(leaf, n - 1); this.place(g, n); if (!quiet) this.ui.advisor?.refresh?.();
  }
  place(g, n) { g.flow.scrollLeft = this.leaf * (g.flow.clientWidth + GAP); g.flow.scrollTop = 0; this.body.scrollTop = 0; this.count(n); }
  goLeaf(k) { const g = this.groups[this.at]; if (!g) return; this.leaf = Math.max(0, Math.min((g.leaves || 1) - 1, k)); this.place(g, g.leaves || 1); }
  /** One leaf on; `through` also passes from one part of the page to the next. */
  turn(d, through = false) {
    const g = this.groups[this.at]; if (!g) return; const to = this.leaf + d;
    if (to >= 0 && to < (g.leaves || 1)) this.goLeaf(to);
    else if (through && this.groups[this.at + d]) { this.show(this.at + d, 0); if (d < 0) this.goLeaf(1e6); }
  }
  bar() {
    const many = this.groups.length > 1, sheet = this.ui.$('sheet'), safe = v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); this.chips.hidden = !many;
    const html = many ? this.groups.map((g, i) => `<button type="button" data-part="${i}" aria-pressed="false" title="${safe(g.full || g.title)}">${safe(g.title)}</button>`).join('') : '';
    this.chips.innerHTML = html;
    // short of room: the title gives way first (the bar below already names the section), then the buttons fold into a list
    sheet.classList.remove('crowded'); if (many) this.fold();
  }
  fold() {
    const sheet = this.ui.$('sheet'), safe = v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); const over = () => this.chips.scrollWidth > this.chips.clientWidth + 2;
    if (over()) sheet.classList.add('crowded');
    if (over()) this.chips.querySelectorAll('[data-part]').forEach((b, i) => { const t = this.groups[i].titles.filter(x => x && x !== 'SUMMARY'); if (t.length > 1) b.textContent = t[0] + ' +'; });
    if (over()) { this.chips.innerHTML = `<select aria-label="Part of this page">${this.groups.map((g, i) => `<option value="${i}">${safe(g.full || g.title)}</option>`).join('')}</select>`; }
  }
  count(n) {
    this.pager.hidden = n < 2; this.foot.hidden = n < SLIDER_FROM;
    if (n >= 2) this.pager.innerHTML = `<button type="button" data-leaf="-1" aria-label="Previous page" ${this.leaf ? '' : 'disabled'}>‹</button><span aria-live="polite" aria-label="Page ${this.leaf + 1} of ${n}">${this.leaf + 1}/${n}</span><button type="button" data-leaf="1" aria-label="Next page" ${this.leaf < n - 1 ? '' : 'disabled'}>›</button>`;
    // the arrows take room from the buttons: fold those once more if they no longer fit
    if (this.groups.length > 1 && this.chips.scrollWidth > this.chips.clientWidth + 2) { this.fold(); const pick = this.chips.querySelector('select'); if (pick) pick.value = String(this.at); }
    if (n >= SLIDER_FROM) { const r = this.foot.querySelector('input'); r.max = String(n - 1); r.value = String(this.leaf); }
  }
  /** Bring something on this page into sight, whichever part and leaf it is on. Returns false when it is not here. */
  reveal(el) {
    const i = this.groups.findIndex(g => g.flow?.contains(el)); if (i < 0) return this.body.contains(el);
    if (i !== this.at) this.show(i, 0); const g = this.groups[i], f = g.flow, x = el.getBoundingClientRect().left - f.getBoundingClientRect().left + f.scrollLeft;
    this.goLeaf(Math.floor((x + 2) / (f.clientWidth + GAP))); return true;
  }
}
