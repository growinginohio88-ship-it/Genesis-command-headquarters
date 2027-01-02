/* Semi-3D map sprites (prototype).
 *
 * Two cheap ways to make flat painted miniatures read as solid objects standing on the terrain, both baked ONCE per
 * sprite into a cached canvas, so drawing a frame costs the same as before (one drawImage for the shadow, which
 * replaces the old ellipse fill, and one for the sprite):
 *
 *   'depth' — fake depth: a darker base and lighter roofs, contact shade where the model meets the ground,
 *             a warm rim on edges that face the sun and a cool rim on edges that face away, and a soft cast
 *             shadow thrown away from the sun onto the map.
 *   'lit'   — 'depth' plus normal-map lighting: a height field and normal map are derived from each sprite
 *             (silhouette dome + painted detail), then lit by the same sun the terrain shader uses, so roofs and
 *             walls turned toward the sun brighten and the rest falls into shade. Hand-made or pre-rendered
 *             normal maps can replace the derived ones later through the same path.
 *
 * The sun is shared with the terrain relief (terrain_gl.js: L = normalize(-0.62, -0.62, 0.48), i.e. from the
 * north-west, screen up-left). setSpriteSun() can move it (time of day, seasons); every cache is keyed by it.
 * The pixel functions work on plain {data, width, height} objects so they run (and are tested) without a DOM.
 */

export const DEPTH_MODES = Object.freeze(['off', 'depth', 'lit']);
let mode = 'lit';   // CEO choice 2026-12-11: fake depth + sun light on by default
const DEFAULT_SUN = Object.freeze({ x: -0.62, y: -0.62, z: 0.48 });
let sun = norm(DEFAULT_SUN), sunKey = keyOf(sun);

function norm(v) { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }
function keyOf(v) { return `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`; }

export function spriteDepthMode() { return mode; }
export function setSpriteDepthMode(m) { if (!DEPTH_MODES.includes(m) || m === mode) return false; mode = m; resetLightingCache(); return true; }
export function spriteSun() { return sun; }
/** Move the sun: azimuth in degrees (0 = from screen-right, 90 = from screen-bottom, 225 = from the north-west) and elevation in degrees. */
export function setSpriteSun(azimuthDeg = 225, elevationDeg = 28.7) {
  const a = azimuthDeg * Math.PI / 180, e = elevationDeg * Math.PI / 180;
  sun = norm({ x: Math.cos(a) * Math.cos(e), y: Math.sin(a) * Math.cos(e), z: Math.sin(e) }); sunKey = keyOf(sun); resetLightingCache();
}
export function resetSpriteSun() { sun = norm(DEFAULT_SUN); sunKey = keyOf(sun); resetLightingCache(); }
/** Changes whenever the mode or sun changes, so callers can key their own caches on it. */
export function spriteDepthKey() { return `${mode}|${sunKey}`; }

/* ---------- pixel work (pure, DOM-free) ---------- */

/** Separable box blur of a Float32 field, `passes` times (3 passes ≈ gaussian). */
function blurField(src, w, h, r, passes = 3) {
  let a = Float32Array.from(src), b = new Float32Array(w * h);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {           // horizontal
      let acc = 0; const row = y * w;
      for (let x = -r; x <= r; x++) acc += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[row + x] = acc / (2 * r + 1);
        acc += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {           // vertical
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = acc / (2 * r + 1);
        acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return a;
}

/** Vertical extent of the opaque pixels: [top, bottom] rows, or null for an empty sprite. */
export function alphaRows(img, min = 24) {
  const { data, width: w, height: h } = img; let top = -1, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > min) { if (top < 0) top = y; bottom = y; break; }
  return top < 0 ? null : [top, bottom];
}

/** Height field (0..1) of a painted miniature: a soft dome from the silhouette plus a little painted detail. */
export function heightField(img) {
  const { data, width: w, height: h } = img, n = w * h;
  const alpha = new Float32Array(n), lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3] / 255; alpha[i] = a;
    lum[i] = a * (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
  }
  const r = Math.max(2, Math.round(w / 40));
  const dome = blurField(alpha, w, h, r, 3), soft = blurField(lum, w, h, 1, 1), wide = blurField(lum, w, h, r, 2);
  const H = new Float32Array(n);
  for (let i = 0; i < n; i++) H[i] = alpha[i] > 0 ? Math.min(1, dome[i] * 0.85 + (soft[i] - wide[i]) * 0.7 + soft[i] * 0.1) : 0;
  return H;
}

/** Tangent-space normal map (x right, y down, z toward the viewer) from a height field. */
export function normalMap(H, w, h, strength = 3) {
  const N = new Float32Array(w * h * 3), at = (x, y) => H[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // Sobel gradient
    const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    let nx = -gx * strength, ny = -gy * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
    const o = (y * w + x) * 3; N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l;
  }
  return N;
}

/**
 * Shade a sprite in place. opts: { lit: boolean (normal-map light), sun: {x,y,z} }.
 * Colour stays in the art's palette: every change is a gentle multiply toward shade or a lift toward warm light.
 */
export function shadeSprite(img, opts = {}) {
  const { data, width: w, height: h } = img, L = opts.sun || sun, rows = alphaRows(img);
  if (!rows) return img;
  const [top, bottom] = rows, span = Math.max(1, bottom - top);
  const a = i => data[i * 4 + 3];
  // edge probes one and two pixels toward / away from the sun (screen space)
  const sx = -Math.sign(L.x) || 0, sy = -Math.sign(L.y) || 0;   // step toward the sun is (-sx, -sy)
  let N = null;
  if (opts.lit) N = normalMap(heightField(img), w, h, 2.4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (a(i) < 8) continue;
    const t = (y - top) / span;                                   // 0 = roof line, 1 = ground
    // 1. base dark, roofs light; 2. contact shade in the lowest tenth
    let k = 1.10 - 0.26 * t - 0.16 * Math.max(0, (t - 0.86) / 0.14);
    // 3. rims: transparent neighbour toward the sun → lit edge; away from the sun → shaded edge
    const xs = x - sx, ys = y - sy, xa = x + sx, ya = y + sy;
    const towardSun = xs < 0 || ys < 0 || xs >= w || ys >= h || a(ys * w + xs) < 40;
    const awaySun = xa < 0 || ya < 0 || xa >= w || ya >= h || a(ya * w + xa) < 40;
    let warm = 0;
    if (towardSun) warm += 0.16;
    if (awaySun) k *= 0.86;
    // 4. normal-map light from the shared sun, relative to a flat surface facing the viewer
    if (N) {
      const o = i * 3, d = N[o] * L.x + N[o + 1] * L.y + N[o + 2] * L.z, lambert = (d - L.z) / (1 - L.z);
      k *= 1 + 0.34 * Math.max(-0.55, Math.min(0.9, lambert)) + 0.04;
      warm += Math.max(0, lambert) * 0.10;
    }
    const p = i * 4;
    data[p]     = Math.min(255, data[p] * k + warm * 255 * 0.55);
    data[p + 1] = Math.min(255, data[p + 1] * k + warm * 255 * 0.45);
    data[p + 2] = Math.min(255, data[p + 2] * k * (k < 1 ? 1.04 : 1) + warm * 255 * 0.25);   // shade drifts slightly cool
  }
  return img;
}

/**
 * Cast-shadow mask (alpha only, 0..255) for a sprite whose ground line is at `groundY` rows.
 * Everything above the ground line is thrown away from the sun and flattened onto the map plane
 * (the map is seen at about a 3/4 tilt, so ground depth is halved); the footprint below stays put.
 * Returns { data: Uint8ClampedArray alpha, width, height, ox, oy } — (ox, oy) is where the sprite's top-left lands.
 */
export function castShadow(img, groundY, opts = {}) {
  const { data, width: w, height: h } = img, L = opts.sun || sun;
  const elev = Math.asin(Math.min(0.99, Math.max(0.15, L.z)));
  const reach = Math.min(1.1, 0.42 / Math.tan(elev));             // artistic: long low sun, clamped
  const g = Math.hypot(L.x, L.y) || 1, dx = -L.x / g * reach, dy = -L.y / g * reach * 0.5;
  const padL = Math.ceil(Math.max(0, -dx) * h) + 6, padR = Math.ceil(Math.max(0, dx) * h) + 6;
  const padT = Math.ceil(Math.max(0, -dy) * h) + 6, padB = Math.ceil(Math.max(0, dy) * h) + 6;
  const W = w + padL + padR, Hh = h + padT + padB, out = new Float32Array(W * Hh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const av = data[(y * w + x) * 4 + 3]; if (av < 24) continue;
    const H = Math.max(0, groundY - y);                            // height above the ground line
    const tx = Math.round(x + dx * H + 2) + padL, ty = Math.round(Math.max(y, groundY) + dy * H + 1) + padT;
    if (tx >= 0 && ty >= 0 && tx < W && ty < Hh) out[ty * W + tx] = Math.max(out[ty * W + tx], av / 255);
  }
  // close the holes left by the forward mapping, then soften
  const soft = blurField(out, W, Hh, Math.max(1, Math.round(w / 64)), 3);
  const alpha = new Uint8ClampedArray(W * Hh), strength = opts.strength ?? 0.42;
  for (let i = 0; i < alpha.length; i++) alpha[i] = Math.min(1, soft[i] * 1.6) * strength * 255;
  return { data: alpha, width: W, height: Hh, ox: padL, oy: padT };
}

/* ---------- canvas helpers (browser) ---------- */

// Caches hang off the source sprite object itself (sprites are cached by their loaders), so two different
// sprites can never share an entry, and nothing is kept alive once a source sprite is dropped.
let SHADED = new WeakMap(), SHADOWS = new WeakMap(), CROPS = new WeakMap();
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// Lighting changes invalidate obsolete derived canvases; crop cache remains valid.
function resetLightingCache(){SHADED=new WeakMap();SHADOWS=new WeakMap();}
function slot(map, src) { let m = map.get(src); if (!m) { m = new Map(); map.set(src, m); } return m; }
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/* Bake budget: baking happens the first time a sprite appears. Spread it over frames so a screen full of
 * new sprites never stalls one frame: past the budget a sprite is drawn plain for a frame and baked next time. */
let budget = Infinity, spent = 0, pending = false;
/** Call at the start of a frame; `ms` is how long this frame may spend baking. */
export function beginDepthFrame(ms = 6) { budget = ms; spent = 0; pending = false; }
/* Only baking is counted. Counting the whole painting left a slow phone no time for any sprite, so they stayed plain
 * and the map painted itself again without end. */
/** True when some sprite was left unbaked this frame (draw again soon to finish). */
export function depthPending() { return pending; }
function overBudget() { if (spent >= budget) { pending = true; return true; } return false; }
const usable = src => src && (src.width || 0) > 0 && (src.height || 0) > 0 && (src.complete !== false);

/** A cached canvas holding one region of a sprite sheet, so the region can be shaded on its own. */
export function cropSprite(src, sx, sy, sw, sh) {
  if (!usable(src)) return null;
  const m = slot(CROPS, src), key = `${sx},${sy},${sw},${sh}`;
  let c = m.get(key); if (c) return c;
  c = canvasOf(Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh)));
  c.getContext('2d')?.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  c.spriteKey = `${src.spriteKey || 'crop'}|${key}`; m.set(key, c); return c;
}

/** Shaded copy of a sprite for the current mode and sun (the sprite itself when the mode is 'off'). */
export function depthSprite(src) {
  if (mode === 'off' || !usable(src)) return src;
  const m = slot(SHADED, src), key = spriteDepthKey();
  let c = m.get(key); if (c) return c;
  if (overBudget()) return src;
  const t = now();
  try {
    c = canvasOf(src.width, src.height); const ctx = c.getContext('2d', { willReadFrequently: true }); if (!ctx) return src;
    ctx.drawImage(src, 0, 0); const id = ctx.getImageData(0, 0, c.width, c.height);
    shadeSprite(id, { lit: mode === 'lit', sun }); ctx.putImageData(id, 0, 0);
  } catch { c = src; }   // a cross-origin sprite cannot be read back: keep it plain
  spent += now() - t; c.spriteKey ??= src.spriteKey; m.set(key, c); return c;
}

/** Cached cast shadow { canvas, ox, oy } for a sprite, or null when the mode is 'off'. groundFrac: ground line as a share of height. */
export function depthShadow(src, groundFrac) {
  if (mode === 'off' || !usable(src)) return null;
  const m = slot(SHADOWS, src), key = `${groundFrac}|${sunKey}`;
  if (m.has(key)) return m.get(key);
  if (overBudget()) return null;
  let s = null; const t = now();
  try {
    const r = canvasOf(src.width, src.height), rctx = r.getContext('2d', { willReadFrequently: true });
    if (rctx) {
      rctx.drawImage(src, 0, 0);
      const sh = castShadow(rctx.getImageData(0, 0, r.width, r.height), Math.round(src.height * groundFrac), { sun });
      const c = canvasOf(sh.width, sh.height), ctx = c.getContext('2d'), id = ctx.createImageData(sh.width, sh.height);
      for (let i = 0; i < sh.data.length; i++) { id.data[i * 4] = 14; id.data[i * 4 + 1] = 11; id.data[i * 4 + 2] = 18; id.data[i * 4 + 3] = sh.data[i]; }
      ctx.putImageData(id, 0, 0); s = { canvas: c, ox: sh.ox, oy: sh.oy };
    }
  } catch { s = null; }
  spent += now() - t; m.set(key, s); return s;
}

/**
 * Draw a map sprite with the semi-3D treatment at (dx, dy, w, h), exactly where it would be drawn plain.
 * ground: share of the sprite's height where it meets the map (cast shadow starts there), or null for things
 * in the air (no shadow). Returns true when a cast shadow was drawn, so callers can skip their flat ellipse.
 */
export function drawDepthSprite(ctx, img, dx, dy, w, h, ground = null) {
  let shadowed = false;
  if (ground != null) {
    const s = depthShadow(img, ground);
    if (s) { const k = w / img.width, kh = h / img.height; ctx.drawImage(s.canvas, dx - s.ox * k, dy - s.oy * kh, s.canvas.width * k, s.canvas.height * kh); shadowed = true; }
  }
  ctx.drawImage(depthSprite(img), dx, dy, w, h);
  return shadowed;
}
/** A flat dark copy of a sprite, for the shadow an aircraft throws on the map below it. */
let SILHOUETTES = new WeakMap();
export function silhouetteSprite(src) {
  if (!usable(src)) return null;
  let c = SILHOUETTES.get(src); if (c) return c;
  if(overBudget())return null;
  const t = now(); c = canvasOf(src.width, src.height); const ctx = c.getContext('2d'); if (!ctx) return null;
  ctx.drawImage(src, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = 'rgb(14,11,18)'; ctx.fillRect(0, 0, c.width, c.height);
  spent += now() - t; SILHOUETTES.set(src, c); return c;
}

/** Small high-contrast outline around map armies/fleets. Retains the exact art and
 * the ground anchor; one cached silhouette is reused across zooms. */
export function drawMarkerOutline(ctx,img,x,y,w,h,rim='#141922'){
 const mask=silhouetteSprite(img);if(!mask)return;
 const d=Math.max(.5,Math.min(.85,w*.035));
 ctx.save();ctx.globalAlpha=.75;
 // A fine dark edge plus the existing relation ring remains legible on light or dark terrain.
 for(const [dx,dy] of [[-d,0],[d,0],[0,-d],[0,d]])ctx.drawImage(mask,x+dx,y+dy,w,h);
 ctx.restore();
}
