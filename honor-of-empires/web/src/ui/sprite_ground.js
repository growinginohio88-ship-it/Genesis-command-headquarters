/* How map art meets the ground.
 *
 * Two small, cached measurements keep sprites from looking pasted on or floating:
 *  - clearPaper(): several supplied cut-outs still carry the white paper they were painted on (under bridge arches,
 *    around hulls, below camps). It is removed once, in memory; the art files are untouched.
 *  - groundOf(): where a sprite really stands: the row of its widest footing and its lowest pixel. A contact shadow
 *    drawn from those numbers hugs the art instead of hanging below it.
 */
const PAPER_MIN = 226, PAPER_CHROMA = 14, PURE_PAPER = 246, PAINTED_SHADOW_MIN = 178;

/** Clear left-over white paper from RGBA pixels, in place. Returns how many pixels were cleared.
 *  Paper touching the outside is always cleared; enclosed paper only where it is pure white and large. */
export function clearPaper({ data, width: w, height: h }) {
  const n = w * h, white = new Uint8Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    if (data[o + 3] < 24) continue;
    const r = data[o], g = data[o + 1], b = data[o + 2], lo = Math.min(r, g, b), hi = Math.max(r, g, b);
    if (lo >= PAPER_MIN && hi - lo <= PAPER_CHROMA) white[i] = lo >= PURE_PAPER ? 2 : 1;
  }
  const seen = new Uint8Array(n), queue = new Int32Array(n);
  let cleared = 0;
  for (let start = 0; start < n; start++) {
    if (!white[start] || seen[start]) continue;
    let head = 0, tail = 0, outside = false, pure = 0;
    queue[tail++] = start; seen[start] = 1;
    while (head < tail) {
      const i = queue[head++], x = i % w, y = (i - x) / w;
      if (white[i] === 2) pure++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) outside = true;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j < 0) continue;
        if (white[j]) { if (!seen[j]) { seen[j] = 1; queue[tail++] = j; } }
        else if (data[j * 4 + 3] < 24) outside = true;
      }
    }
    if (tail < 12) continue;                                                     // a glint on armour or water, not paper
    if (!outside && (tail < n * 0.0025 || pure < tail * 0.55)) continue;         // a white sail or a snowy roof
    for (let k = 0; k < tail; k++) data[queue[k] * 4 + 3] = 0;
    cleared += tail;
  }
  return cleared + clearPaintedShadow({ data, width: w, height: h }, queue);
}
/** Many cut-outs were painted with a soft shadow on white paper, which reads as a pale halo on the map. Working in from
 *  the outside along the lower half, pale paper becomes what it stood for: transparent ground, darkened by the shadow. */
function clearPaintedShadow({ data, width: w, height: h }, queue) {
  const n = w * h, done = new Uint8Array(n); let top = h, bottom = -1, head = 0, tail = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] >= 24) { const y = (i - i % w) / w; if (y < top) top = y; if (y > bottom) bottom = y; }
  if (bottom < 0) return 0;
  const from = Math.round(top + (bottom - top) * 0.45);
  const pale = i => {
    const o = i * 4; if (data[o + 3] < 24) return false;
    const r = data[o], g = data[o + 1], b = data[o + 2], lo = Math.min(r, g, b);
    return lo >= PAINTED_SHADOW_MIN && Math.max(r, g, b) - lo <= 27;
  };
  const visit = (i) => { if (!done[i] && pale(i)) { done[i] = 1; queue[tail++] = i; } };
  for (let y = from; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (data[i * 4 + 3] >= 24) { if (x === 0 || x === w - 1 || y === h - 1) visit(i); continue; }
    if (x > 0) visit(i - 1); if (x < w - 1) visit(i + 1); if (y > from) visit(i - w); if (y < h - 1) visit(i + w);
  }
  while (head < tail) {
    const i = queue[head++], x = i % w, y = (i - x) / w;
    if (x > 0) visit(i - 1); if (x < w - 1) visit(i + 1); if (y > from) visit(i - w); if (y < h - 1) visit(i + w);
  }
  if (tail < 30) return 0;
  for (let k = 0; k < tail; k++) {
    const o = queue[k] * 4, light = (data[o] + data[o + 1] + data[o + 2]) / 765;
    data[o + 3] = Math.round(Math.max(0, 0.93 - light) * 1.6 * data[o + 3]); data[o] = 16; data[o + 1] = 12; data[o + 2] = 8;
  }
  return tail;
}

/** Footing of RGBA pixels as shares of the picture: { cy, bottom, left, right }, or null when it is empty. */
export function measureGround({ data, width: w, height: h }, min = 110) {
  const rows = []; let widest = 0, bottom = -1, left = w, right = -1;
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > min) { if (a < 0) a = x; b = x; }
    rows.push(a < 0 ? null : [a, b]);
    if (a >= 0) bottom = y;
  }
  if (bottom < 0) return null;
  // only the lower half of the picture can be its footing: a wide crown or a sail is not the ground
  const from = Math.floor(bottom * 0.45);
  for (let y = from; y <= bottom; y++) if (rows[y]) widest = Math.max(widest, rows[y][1] - rows[y][0] + 1);
  let cy = bottom;
  for (let y = bottom; y >= from; y--) if (rows[y] && rows[y][1] - rows[y][0] + 1 >= widest * 0.94) { cy = y; [left, right] = rows[y]; break; }
  return { cy: (cy + 0.5) / h, bottom: (bottom + 1) / h, left: left / w, right: (right + 1) / w };
}

const GROUND = new WeakMap();
const PLAIN = Object.freeze({ cy: 0.78, bottom: 0.92, left: 0.1, right: 0.9 });
export function groundOf(img) {
  if (!img || typeof document === 'undefined') return PLAIN;
  const hit = GROUND.get(img); if (hit) return hit;
  let g = null;
  try {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    if (!(W > 0 && H > 0)) return PLAIN;                                         // still loading: measure it later
    const k = Math.min(1, 96 / Math.max(W, H)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
    g = measureGround(x.getImageData(0, 0, c.width, c.height));
  } catch { g = null; }
  GROUND.set(img, g || PLAIN);
  return g || PLAIN;
}

/** The ellipse of ground a sprite drawn at (left, top, w, h) stands on. */
export function footing(img, left, top, w, h) {
  const g = groundOf(img), rx = (g.right - g.left) * w / 2;
  return { x: left + (g.left + g.right) / 2 * w, y: top + g.cy * h, rx, ry: Math.max(rx * 0.16, (g.bottom - g.cy) * h), bottom: top + g.bottom * h };
}

/** A soft, tight shadow under a sprite, drawn before the sprite itself. */
export function drawFooting(ctx, img, left, top, w, h, alpha = 0.3) {
  const f = footing(img, left, top, w, h);
  ctx.fillStyle = `rgba(12,9,5,${alpha * 0.45})`;
  ctx.beginPath(); ctx.ellipse(f.x + w * 0.02, f.y + f.ry * 0.12, f.rx * 1.12, f.ry * 1.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(12,9,5,${alpha})`;
  ctx.beginPath(); ctx.ellipse(f.x, f.y, f.rx * 0.98, f.ry, 0, 0, Math.PI * 2); ctx.fill();
  return f;
}
