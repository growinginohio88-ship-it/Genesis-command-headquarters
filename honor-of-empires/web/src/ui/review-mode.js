(() => {
  const enabled = document.documentElement?.dataset?.hoeReviewBuild === 'true'
    || new URLSearchParams(location.search).get('review') === '1';
  if (!enabled) return;
  window.__HOE_REVIEW_MODE__ = true;
  document.documentElement.classList.add('hoe-review-mode');
  try { Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: undefined }); } catch { try { window.AudioContext = undefined; } catch {} }
  try { Object.defineProperty(window, 'webkitAudioContext', { configurable: true, writable: true, value: undefined }); } catch { try { window.webkitAudioContext = undefined; } catch {} }
  if (window.HTMLMediaElement) {
    HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
  }
  function labelFor(el, kind) {
    const alt = el.getAttribute('alt') || el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('class') || el.getAttribute('id');
    const source = el.getAttribute('src') || el.getAttribute('poster') || el.querySelector?.('img')?.getAttribute('src') || '';
    const file = source.split(/[?#]/)[0].split('/').pop()?.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    return String(alt || file || (kind === 'VIDEO' ? 'CINEMATIC / ANIMATION' : 'VISUAL ASSET')).trim().slice(0, 64);
  }
  function placeholder(el, kind) {
    if (!el?.parentNode || el.classList?.contains('hoe-review-placeholder')) return;
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const label = labelFor(el, kind);
    const box = document.createElement('div');
    box.className = 'hoe-review-placeholder';
    box.dataset.assetKind = kind.toLowerCase();
    box.textContent = kind === 'VECTOR ART' ? ((rect.width >= 80 || rect.height >= 80) ? '[VECTOR ART: ' + label + ']' : '[VEC]') : '[' + kind + ' PLACEHOLDER: ' + label + ']';
    box.title = kind + ' placeholder: ' + label;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', kind + ' placeholder: ' + label);
    const width = rect.width || Number(el.getAttribute('width')) || 0;
    const height = rect.height || Number(el.getAttribute('height')) || 0;
    if (style.width && style.width !== 'auto' && style.width !== '0px') box.style.width = style.width;
    else if (width > 0) box.style.width = Math.min(width, 1000) + 'px';
    else box.style.width = '100%';
    if (style.height && style.height !== 'auto' && style.height !== '0px') box.style.height = style.height;
    else if (height > 0) box.style.height = height + 'px';
    else if (rect.height > 0) box.style.height = rect.height + 'px';
    box.style.minHeight = rect.height < 28 ? '34px' : '52px';
    if (el.className && typeof el.className === 'string') box.dataset.originalClass = el.className.slice(0, 120);
    el.replaceWith(box);
  }
  function scan(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9)) return;
    if (root.matches?.('svg[width="0"][height="0"]')) return; // retain the hidden symbol definitions
    if (root.matches?.('picture')) placeholder(root, 'IMAGE');
    else if (root.matches?.('video')) placeholder(root, 'VIDEO');
    else if (root.matches?.('img')) placeholder(root, 'IMAGE');
    else if (root.matches?.('svg:not([width="0"][height="0"])')) placeholder(root, 'VECTOR ART');
    root.querySelectorAll?.('picture, video, img, svg:not([width="0"][height="0"])').forEach(el => {
      if (el.isConnected) placeholder(el, el.matches('video') ? 'VIDEO' : el.matches('svg') ? 'VECTOR ART' : 'IMAGE');
    });
    root.querySelectorAll?.('audio').forEach(el => el.remove());
  }
  const contextPrototype = window.CanvasRenderingContext2D?.prototype;
  if (contextPrototype && !contextPrototype.__hoeReviewPatched) {
    const nativeDrawImage = contextPrototype.drawImage;
    contextPrototype.drawImage = function (source, ...args) {
      if (source instanceof HTMLImageElement || source instanceof HTMLVideoElement
        || (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap)
        || (typeof SVGImageElement !== 'undefined' && source instanceof SVGImageElement)) return;
      return nativeDrawImage.call(this, source, ...args);
    };
    Object.defineProperty(contextPrototype, '__hoeReviewPatched', { value: true });
  }
  scan(document);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(node => scan(node));
      else if (record.type === 'attributes' && record.target.matches?.('img, video, picture')) {
        placeholder(record.target, record.target.matches('video') ? 'VIDEO' : 'IMAGE');
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'poster'] });
  const banner = document.createElement('div');
  banner.id = 'hoe-review-mode-banner';
  banner.textContent = 'REVIEW BUILD · ART / AUDIO OFF';
  const mountBanner = () => { if (!banner.isConnected && document.body) document.body.appendChild(banner); };
  mountBanner();
  document.addEventListener('DOMContentLoaded', mountBanner, { once: true });
})();