/* ATB-UPDATE-001: reader navigation and search result links.
 * Loaded after the recovered v10.2 application. Keep the original asset intact.
 */
(() => {
  'use strict';
  const content = $('readerContent');
  const status = $('readerStatus');
  const sticky = document.querySelector('.reader-sticky');
  if (!content || !status || !sticky) throw new Error('ATB reader contract changed');
  let catalogDb, catalog, rowsByBook;
  let frame = 0, suspend = false;
  const originalGet = getChapterEntries;
  const key = b => norm(b) === 'psalms' ? 'psalm' : norm(b);
  function catalogForDb() {
    if (catalog && catalogDb === db) return catalog;
    rowsByBook = new Map();
    for (const v of db) {
      const k = key(v.book);
      if (!rowsByBook.has(k)) rowsByBook.set(k, new Map());
      const chapters = rowsByBook.get(k);
      const c = Number(v.chapter);
      if (!chapters.has(c)) chapters.set(c, []);
      chapters.get(c).push(v);
    }
    catalog = [];
    for (const book of availableBooks()) {
      const local = rowsByBook.get(key(book));
      const bundled = FULL_KJV_DATA[book] ||
        FULL_KJV_DATA[Object.keys(FULL_KJV_DATA).find(b => key(b) === key(book))] || {};
      const chapters = local && local.size ? [...local.keys()] : Object.keys(bundled).map(Number);
      for (const chapter of chapters.sort((a,b) => a-b)) catalog.push({book,chapter});
    }
    catalogDb = db;
    return catalog;
  }
  getChapterEntries = function(book, chapter) {
    catalogForDb();
    const rows = rowsByBook.get(key(book))?.get(Number(chapter));
    if (rows?.length) return rows.slice().sort((a,b) => a.verse-b.verse)
      .map(v => [String(v.verse),v.text,v]);
    if (!db.length) return originalGet(book,chapter);
    const bundled = FULL_KJV_DATA[book] ||
      FULL_KJV_DATA[Object.keys(FULL_KJV_DATA).find(b => key(b) === key(book))];
    return Object.entries(bundled?.[String(chapter)] || {})
      .sort((a,b) => Number(a[0])-Number(b[0])).map(([v,t]) => [v,t,null]);
  };
  function indexOf(book, chapter) {
    return catalogForDb().findIndex(c => key(c.book) === key(book) && c.chapter === Number(chapter));
  }
  function make(c) { return buildChapterSection(c.book,c.chapter); }
  function sections() { return [...content.querySelectorAll(':scope > .reader-chapter-section')]; }
  function idx(s) { return indexOf(s.dataset.book,s.dataset.chapter); }
  function readingLine() {
    return Math.max(0,sticky.getBoundingClientRect().bottom) + 12;
  }
  function setPosition(s) {
    const changedBook = !bookMatch(readerBook,s.dataset.book);
    const chapter = Number(s.dataset.chapter);
    if (!changedBook && readerChapter === chapter) return;
    readerBook = s.dataset.book; readerChapter = chapter;
    if (changedBook) readerInit();
    else $('readerChapter').value = String(chapter);
    status.textContent = readerBook + ' ' + readerChapter + ' · Scroll up or down to read.';
  }
  function preserve(anchor, mutate) {
    const before = anchor.getBoundingClientRect().top;
    mutate();
    const delta = anchor.getBoundingClientRect().top - before;
    if (Math.abs(delta) > 0.5) window.scrollBy({top:delta,behavior:'instant'});
  }
  function updateWindow() {
    frame = 0;
    if (suspend || activeTab !== 'reader') return;
    let list = sections();
    if (!list.length) return;
    const line = readingLine();
    let current = list.find(s => s.getBoundingClientRect().bottom > line) || list[list.length-1];
    setPosition(current);
    const all = catalogForDb();
    const n = idx(current);
    if (n < 0) return;
    // Keep two chapters on either side; recycle outside this range.
    // At most five chapter DOMs; no one-way deletion or duplicate chapters.
    const lo = Math.max(0,n-2), hi = Math.min(all.length-1,n+2);
    preserve(current, () => {
      for (const s of list) if (idx(s)<lo || idx(s)>hi) s.remove();
      list = sections();
      for (let i=idx(list[0])-1;i>=lo;i--) content.prepend(make(all[i]));
      list = sections();
      for (let i=idx(list[list.length-1])+1;i<=hi;i++) content.append(make(all[i]));
    });
  }
  function schedule() {
    if (!frame && !suspend && activeTab === 'reader') frame = requestAnimationFrame(updateWindow);
  }
  function jump(element) {
    if (!element) return;
    const offset = sticky.getBoundingClientRect().height + 12;
    const top = window.scrollY + element.getBoundingClientRect().top - offset;
    window.scrollTo({top:Math.max(0,top),behavior:'instant'});
  }
  renderReaderChapter = function() {
    if (chapterLoader) chapterLoader.disconnect();
    if (frame) cancelAnimationFrame(frame);
    frame = 0; suspend = true;
    try {
      readerInit();
      const all = catalogForDb(), n = indexOf(readerBook,readerChapter);
      if (n < 0) { content.replaceChildren(buildChapterSection(readerBook,readerChapter)); return; }
      const first = Math.max(0,n-2), last = Math.min(all.length-1,n+2);
      const nodes = all.slice(first,last+1).map(make);
      content.replaceChildren(...nodes);
      status.textContent = readerBook+' '+readerChapter+' · Scroll up or down to read.';
      jump(nodes[n-first]);
    } finally { suspend = false; schedule(); }
  };
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});

  function openVerse(book,chapter,verse) {
    const n = indexOf(book,chapter);
    if (n < 0) return;
    const c = catalogForDb()[n];
    readerBook = c.book; readerChapter = c.chapter;
    $('readerQuery').value = '';
    setTab('reader');
    const section = sections().find(s => idx(s) === n);
    const target = section?.querySelector('.reader-verse[data-verse="'+Number(verse)+'"]');
    if (target) {
      jump(target);
      target.classList.add('atb-jump-target');
      setTimeout(() => target.classList.remove('atb-jump-target'),1800);
    }
  }
  const originalRenderResults = renderResults;
  renderResults = function(...args) {
    const result = originalRenderResults.apply(this,args);
    for (const card of $('answerArea').querySelectorAll('.verse')) {
      const r = card.querySelector('.ref');
      const m = r?.textContent.trim().match(/^(.+?)\s+(\d+):(\d+)$/);
      if (!m) continue;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'ref atb-verse-link';
      button.textContent = r.textContent;
      button.setAttribute('aria-label','Open '+r.textContent+' in Bible reader');
      button.addEventListener('click',() => openVerse(m[1],+m[2],+m[3]));
      r.replaceWith(button);
      card.addEventListener('click',e => {
        if (e.target.closest('button,a,input,select') || window.getSelection()?.toString()) return;
        openVerse(m[1],+m[2],+m[3]);
      });
    }
    return result;
  };
  const originalSearchReader = searchReader;
  searchReader = function(q) {
    const m = q.trim().match(/^(.+?)\s+(\d+):(\d+)$/);
    if (m && indexOf(m[1],+m[2])>=0 &&
        getChapterEntries(m[1],+m[2]).some(row => Number(row[0])===+m[3])) {
      openVerse(m[1],+m[2],+m[3]); return;
    }
    return originalSearchReader(q);
  };
})();
