import { armySizeTier, maxArmyUnits } from '../sim/command_structure.js';
import { combatUnitCount } from '../sim/effects.js';
/**
 * World map view: Canvas 2D renderer with on-demand redraw.
 * - Political / terrain / population / culture / military / resources map modes
 * - Nation borders from shared territory edges (computed once at load)
 * - Tap assist: tiny territories are picked by nearest label point; ambiguous taps return candidates
 * - Terrain layer: baked hillshade/snow/forest relief and real rivers; zoomed in, raised land edges and a gentle CSS tilt.
 *   Picking inverts the tilt exactly, so taps land where the eye expects.
 */
import { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } from '../data/map_data.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { SEA_ZONES } from '../data/sea_zones.js';
import { isZone, pointOf } from '../sim/sea.js';
import { wonderAtTerritory } from '../sim/wonders.js';
import { findPath, findFleetPath } from '../sim/orders.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { mapShipSrc, getMapShipImage, mapArmySrc, getMapArmyImage } from './art.js';
const MAP_BLDG_IMG_CACHE = new Map();
function getMapBldgImage(key) {
  if (typeof Image === 'undefined' || !key) return null;
  let img = MAP_BLDG_IMG_CACHE.get(key);
  if (!img) { img = new Image(); img.onload = () => terrainListeners.forEach(f => f()); img.src = `./src/assets/buildings/${key}.webp`; MAP_BLDG_IMG_CACHE.set(key, img); }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
const IMP_ASSET = { farm: 'granary', lumber: 'lumber_camp', quarry: 'quarry', harbor: 'harbor', barracks: 'barracks', temple: 'cathedral', industry: 'factory', radar: 'radar_station', launch: 'launch_pad', arcology: 'arcology', mine: 'mine', oil: 'oil_derrick' };
import { drawUnitSilhouette, drawAircraftSprite } from './unit_silhouettes.js';
import { isEncircled } from '../sim/military_xp.js';
const TERR_BY = new Map(TERRITORIES.map(t => [t.id, t])); const terrOf = (id) => TERR_BY.get(id);
import { FAITH_BY_ID } from '../data/faiths.js';
import { RIVERS, riverPoints } from '../data/rivers.js';
import { roadLine, followRoads } from '../sim/roadnet.js';
import { TerrainGL, PASS } from './terrain_gl.js';
/* painted terrain (Core Build 0.16): one shared WebGL painter; a plain relief image only if WebGL is missing */
let TERRAIN = null, SHADE_IMG = null, shadeReady = false;
const terrainListeners = new Set();
function terrain() {
  if (TERRAIN || typeof document === 'undefined') return TERRAIN;
  TERRAIN = new TerrainGL(() => terrainListeners.forEach(f => f()));
  if (!TERRAIN.gl && typeof Image !== 'undefined') { SHADE_IMG = new Image(); SHADE_IMG.onload = () => { shadeReady = true; terrainListeners.forEach(f => f()); }; SHADE_IMG.src = new URL('../data/terrain_shade.webp', import.meta.url).href; }
  return TERRAIN;
}
/* rivers (0.16): real courses, laid on territory borders where the river is the border; each piece is split into
   chunks so it can widen from source to mouth */
const RIVER_PATHS = typeof Path2D !== 'undefined' ? RIVERS.map(r => {
  const q = riverPoints(r), n = q.length, K = Math.max(1, Math.min(5, Math.floor(n / 6))), chunks = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  for (let k = 0; k < K; k++) {
    const a = Math.floor(k * (n - 1) / K), b = Math.floor((k + 1) * (n - 1) / K), p = new Path2D();
    p.moveTo(q[a][0], q[a][1]); for (let i = a + 1; i <= b; i++) p.lineTo(q[i][0], q[i][1]);
    chunks.push({ path: p, w: r.w0 + (r.w1 - r.w0) * (k + 0.5) / K });
  }
  return { rank: r.r, chunks, x0, y0, x1, y1 };
}) : [];
/* sea zones (Gemini Order 3): drawn faintly, picked when a fleet is being ordered */
const ZGEO = SEA_ZONES.map(z => { const n = z.d.match(/-?\d+(?:\.\d+)?/g).map(Number); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return { id: z.id, kind: z.kind, d: z.d, path: null, x0, y0, x1, y1 }; });
const isFleetA = (a) => Object.keys(a.units || {}).length > 0 && Object.keys(a.units).every(u => UNIT_BY_ID[u]?.naval);

const SEA = '#16304a', SEA_DEEP = '#0f2438', UNOWNED = '#8f8a7c', DARK = '#39414e';
// terrain-mode tile colours when zoomed out (the painted terrain takes over as you zoom in)
const TERRAIN_COL = { plains: '#9aae5c', woodland: '#4a7438', mountains: '#8f877a', desert: '#d8bf82', arctic: '#e6edf2' };
const PERSPECTIVE = 1400, MAX_TILT = 28, RISE = 2.4;
/** Deepest zoom (0.31: was 22). The painted terrain keeps adding detail as you go in. */
const MAX_ZOOM = 60;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export const hsl = (c, dl = 0, a = 1) => `hsla(${c.h},${c.s}%,${Math.max(5, Math.min(95, c.l + dl))}%,${a})`;

/* ---------- static geometry ---------- */
const GEO = (() => {
  const list = TERRITORIES.map(t => {
    const nums = t.d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < nums.length; i += 2) { const x = nums[i], y = nums[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { id: t.id, name: t.name, terrain: t.terrain, adj: t.adj || [], lx: t.lx, ly: t.ly, area: t.area, inner: Math.sqrt(t.area) / 2, d: t.d, path: null, x0, y0, x1, y1, pts: null, edges: [] };
  });
  const byId = new Map(list.map(g => [g.id, g]));
  // shared edges: key by rounded endpoints
  const edgeOwner = new Map();
  for (const g of list) {
    for (const ring of g.d.split('M').filter(Boolean)) {
      const p = ring.replace(/Z/g, '').split('L').map(s => s.split(',').map(Number));
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const ka = `${a[0]},${a[1]}`, kb = `${b[0]},${b[1]}`;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const e = edgeOwner.get(key);
        if (e) e.push(g.id); else edgeOwner.set(key, [a[0], a[1], b[0], b[1], g.id]);
      }
    }
  }
  for (const e of edgeOwner.values()) {
    const [ax, ay, bx, by, t1, t2 = null] = e;
    byId.get(t1).edges.push([ax, ay, bx, by, t2]);
    if (t2) byId.get(t2).edges.push([ax, ay, bx, by, t1]);
  }
  // spatial grid for picking
  const CELL = 30, grid = new Map();
  for (const g of list) for (let cx = Math.floor(g.x0 / CELL); cx <= Math.floor(g.x1 / CELL); cx++) for (let cy = Math.floor(g.y0 / CELL); cy <= Math.floor(g.y1 / CELL); cy++) {
    const k = cx * 1000 + cy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(g);
  }
  return { list, byId, grid, CELL };
})();
export const geometry = GEO;

export class MapView {
  /** Stop the render loop and release observers/listeners (call when leaving a campaign). */
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro?.disconnect();
    for (const [tgt, ev, fn] of this.envHandlers || []) tgt.removeEventListener(ev, fn);
    this.envHandlers = []; terrainListeners.delete(this.onTerrain); this.host.replaceChildren?.();
  }
  constructor(host, { onTap, onArmyTap, onBattleTap, onZoomChange } = {}) {
    this.host = host;
    this.wrap = document.createElement('div'); this.wrap.className = 'map-wrap';
    this.canvas = document.createElement('canvas'); this.canvas.className = 'map-canvas';
    this.fog = document.createElement('div'); this.fog.className = 'map-fog';
    this.wrap.append(this.canvas); host.append(this.wrap, this.fog);
    this.ctx = this.canvas.getContext('2d');
    this.pick = document.createElement('canvas').getContext('2d');
    for (const g of GEO.list) g.path = new Path2D(g.d);
    for (const z of ZGEO) z.path = new Path2D(z.d);
    this.zonePick = false;
    this.onTerrain = () => { this.dirty = true; }; terrainListeners.add(this.onTerrain); terrain();
    this.cam = { x: 1000, y: 260, z: 1.2 };
    this.mode = 'political';
    this.state = null; this.pending = []; this.intel = null; this.visSet = null; this.expSet = null;
    this.selected = null; this.selectedArmy = null; this.highlight = null; this.soft = null; this.good = null; this.dimOthers = false;
    this.preview = null; // {from, path, color}
    this.onTap = onTap; this.onArmyTap = onArmyTap; this.onBattleTap = onBattleTap; this.onZoomChange = onZoomChange;
    this.dirty = true; this.badges = []; this.battleMarkers = []; this.vfx = []; this.basicCounters = false;
    this.tiltOn = true;
    this.resize(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    // Android WebView can drop the canvas when the app is backgrounded (v0.896 camera fix): re-measure on return
    this.envHandlers = [];
    for (const ev of ['pageshow', 'visibilitychange', 'orientationchange']) { const tgt = ev === 'visibilitychange' ? document : window; const fn = () => requestAnimationFrame(() => requestAnimationFrame(() => this.resize())); tgt.addEventListener(ev, fn); this.envHandlers.push([tgt, ev, fn]); }
    this.bindInput();
    let lastAnim = 0; const loop = (now) => {
      if (this.dead) return;
      this.raf = requestAnimationFrame(loop); // re-arm first, so one bad frame can never stop the map
      const calm = typeof document !== 'undefined' && document.body?.classList.contains('no-motion');
      const animDue = ((this.vfx && this.vfx.length) || (!calm && this._hasLivingMotion)) && now - lastAnim > 40;
      try {
        if (this.dirty) { this.dirty = false; lastAnim = now; this.draw(); }
        else if (animDue) { lastAnim = now; this.drawAnimFrame(); }
      } catch (err) { if (!this._drawErr) { this._drawErr = true; console.error('Map draw failed', err); } }
    };
    this.raf = requestAnimationFrame(loop);
  }
  resize() {
    const r = this.host.getBoundingClientRect();
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.ox = 0; this.oy = 0; this.sizeCanvas(true);
    this.clamp(); this.dirty = true;
  }
  /** Tilted, the far part of the flat canvas shrinks toward the middle, so the canvas is drawn larger than the screen
   *  (extra above and to each side). The tilted picture then covers the whole screen and the far edge sits under the haze. */
  tiltPad() {
    const a = this.tilt() * Math.PI / 180; if (a < 0.01) return { ox: 0, oy: 0 };
    const W = this.W, H = this.H, P = PERSPECTIVE, Oty = H * 0.9, sy = H * 0.06;
    const v = P * (sy - Oty) / (P * Math.cos(a) + (sy - Oty) * Math.sin(a)), k = P / (P - v * Math.sin(a));
    const q = (n, st) => Math.ceil(n / st) * st; // steps, so the canvas is not reallocated on every zoom frame
    return { ox: q(Math.max(0, W / (2 * k) - W / 2), 32), oy: q(Math.max(0, -(Oty + v)), 48) };
  }
  sizeCanvas(force) {
    const { ox, oy } = this.tiltPad();
    if (!force && ox === this.ox && oy === this.oy) return;
    this.ox = ox; this.oy = oy; this.CW = this.W + 2 * ox; this.CH = this.H + oy;
    const c = this.canvas;
    c.width = Math.round(this.CW * this.dpr); c.height = Math.round(this.CH * this.dpr);
    c.style.width = this.CW + 'px'; c.style.height = this.CH + 'px'; c.style.left = -ox + 'px'; c.style.top = -oy + 'px';
  }
  baseScale() { return Math.max(this.W / MAP_WIDTH, this.H / MAP_HEIGHT); }
  scale() { return this.baseScale() * this.cam.z; }
  clamp() {
    this.cam.z = Math.max(1, Math.min(MAX_ZOOM, this.cam.z));
    const s = this.scale(), hw = this.W / 2 / s, hh = this.H / 2 / s;
    this.cam.x = Math.max(hw, Math.min(MAP_WIDTH - hw, this.cam.x));
    this.cam.y = Math.max(Math.min(hh, MAP_HEIGHT / 2), Math.min(MAP_HEIGHT - hh, this.cam.y));
  }
  tilt() { return this.tiltOn ? MAX_TILT * sm(7, 13, this.cam.z) : 0; }
  setState(state, pending = []) { this.state = state; this.pending = pending; this.borderCache = null; this.dirty = true; }
  setMode(m) { this.mode = m; this.dirty = true; }
  fitTo(ids) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) { const g = GEO.byId.get(id); if (!g) continue; x0 = Math.min(x0, g.lx); y0 = Math.min(y0, g.ly); x1 = Math.max(x1, g.lx); y1 = Math.max(y1, g.ly); }
    if (!isFinite(x0)) return;
    this.cam.x = (x0 + x1) / 2; this.cam.y = (y0 + y1) / 2;
    this.cam.z = Math.max(1, Math.min(4, Math.min(this.W / (x1 - x0 + 80), this.H / (y1 - y0 + 60)) / this.baseScale()));
    this.clamp(); this.dirty = true; this.onZoomChange?.(this.cam.z);
  }
  flyTo(id, z) { const g = GEO.byId.get(id); if (!g) return; this.cam.x = g.lx; this.cam.y = g.ly; if (z) this.cam.z = z; this.clamp(); this.dirty = true; this.onZoomChange?.(this.cam.z); }
  /** Slide the map just enough that a territory is not under a panel (bottom sheet or side panel). */
  reveal(id, { top = 0, bottom = 0, right = 0 } = {}) {
    const g = pointOf(id); if (!g) return; const s = this.scale();
    const sy = (g.y - this.cam.y) * s + this.H / 2, sx = (g.x - this.cam.x) * s + this.W / 2;
    let dx = 0, dy = 0;
    if (sy < top + 40 || sy > this.H - bottom - 40) dy = sy - (top + this.H - bottom) / 2;
    if (sx < 40 || sx > this.W - right - 40) dx = sx - (this.W - right) / 2;
    if (!dx && !dy) return;
    const from = { ...this.cam }, to = { x: from.x + dx / s, y: from.y + dy / s }; const t0 = performance.now();
    const calm = document.body.classList.contains('no-motion'); const step = (t) => { const k = calm ? 1 : sm(0, 1, (t - t0) / 280); this.cam = { ...this.cam, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; this.clamp(); this.dirty = true; if (k < 1 && !this.dead) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  animateTo(id, z, ms = 900) {
    if (document.body.classList.contains('no-motion')) ms = 1;
    const g = pointOf(id); if (!g) return;
    const from = { ...this.cam }, to = { x: g.x, y: g.y, z }; const t0 = performance.now();
    const step = (t) => { const k = sm(0, 1, (t - t0) / ms); this.cam = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k }; this.clamp(); this.dirty = true; this.onZoomChange?.(this.cam.z); if (k < 1 && !this.dead) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------- coordinate transforms (with CSS tilt) ---------- */
  toMap(sx, sy) {
    // undo CSS rotateX(tilt) about (W/2, H*0.9) with perspective PERSPECTIVE at (W/2, H*0.55)
    const a = this.tilt() * Math.PI / 180;
    let ex = sx, ey = sy;
    if (a > 0) {
      const Otx = this.W / 2, Oty = this.H * 0.9, Ppx = Otx, Ppy = Oty, P = PERSPECTIVE; // transform: perspective() projects from the transform origin
      const v = P * (sy - Oty) / (P * Math.cos(a) + (sy - Ppy) * Math.sin(a));
      const k = P / (P - v * Math.sin(a));
      const u = (sx - Ppx) / k + Ppx - Otx;
      ex = Otx + u; ey = Oty + v;
    }
    const s = this.scale();
    return { x: (ex - this.W / 2) / s + this.cam.x, y: (ey - this.H / 2) / s + this.cam.y };
  }
  toScreenFlat(x, y) { const s = this.scale(); return { x: (x - this.cam.x) * s + this.W / 2 + this.ox, y: (y - this.cam.y) * s + this.H / 2 + this.oy }; }

  /** Pick: armies first, then territory; tap assist returns candidates for tiny territories. */
  pickAt(sx, sy) {
    const fl = this.unTiltScreen(sx, sy);
    for (const b of this.badges) if (Math.hypot(b.x - fl.x, b.y - fl.y) <= b.r + 8) return { armyId: b.armyId };
    for (const bm of this.battleMarkers) if (Math.hypot(bm.x - fl.x, bm.y - fl.y) <= bm.r + 7) return { battleId: bm.battleId };
    const m = this.toMap(sx, sy);
    const s = this.scale();
    let hit = null;
    const cell = GEO.grid.get(Math.floor(m.x / GEO.CELL) * 1000 + Math.floor(m.y / GEO.CELL)) || [];
    for (const g of cell) if (m.x >= g.x0 && m.x <= g.x1 && m.y >= g.y0 && m.y <= g.y1 && this.pick.isPointInPath(g.path, m.x, m.y)) { hit = g; break; }
    // candidates by label distance (screen px)
    const R = 30 / s;
    const near = [];
    for (let cx = Math.floor((m.x - R) / GEO.CELL); cx <= Math.floor((m.x + R) / GEO.CELL); cx++) for (let cy = Math.floor((m.y - R) / GEO.CELL); cy <= Math.floor((m.y + R) / GEO.CELL); cy++)
      for (const g of GEO.grid.get(cx * 1000 + cy) || []) { const d = Math.hypot(g.lx - m.x, g.ly - m.y) * s; if (d < 30 && !near.some(n => n.g === g)) near.push({ g, d }); }
    near.sort((a, b) => a.d - b.d);
    const tiny = (g) => g.inner * s < 14;
    if (hit) return { territoryId: hit.id }; // a tap inside a land selects that land alone, however small (CEO report: Jerusalem selected a group)
    if (!hit && this.zonePick) for (const z of ZGEO) if (m.x >= z.x0 && m.x <= z.x1 && m.y >= z.y0 && m.y <= z.y1 && this.pick.isPointInPath(z.path, m.x, m.y, 'evenodd')) return { territoryId: z.id };
    // a tap in a gap (sea, a border) only snaps to a tiny land whose name is right there
    const close = near.filter(n => n.d < 16 && tiny(n.g));
    if (!hit && close.length) hit = close[0].g;
    if (!hit) return null;
    const cands = close.map(n => n.g.id);
    return { territoryId: hit.id, candidates: cands.length > 1 ? cands.slice(0, 5) : null };
  }
  unTiltScreen(sx, sy) { const m = this.toMap(sx, sy); return this.toScreenFlat(m.x, m.y); }

  /* ---------- input: pan, pinch, wheel, tap ---------- */
  bindInput() {
    const el = this.canvas; const ptr = new Map(); let moved = false, start = null, pinch = null;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 1) { moved = false; start = { x: e.clientX, y: e.clientY, cam: { ...this.cam } }; } if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.z }; moved = true; } });
    el.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptr.size === 1 && start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 7) moved = true;
        if (moved) { const s = this.scale(); const k = 1 / Math.cos(this.tilt() * Math.PI / 180); this.cam.x = start.cam.x - dx / s; this.cam.y = start.cam.y - dy / s * k; this.clamp(); this.dirty = true; }
      } else if (ptr.size === 2 && pinch) {
        const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        const r = this.host.getBoundingClientRect(); const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
        this.zoomAround(cx, cy, pinch.z * d / Math.max(1, pinch.d));
      }
    });
    const up = e => {
      const wasSingle = ptr.size === 1; ptr.delete(e.pointerId);
      if (ptr.size < 2) pinch = null;
      if (wasSingle && !moved && start) { const r = this.host.getBoundingClientRect(); this.handleTap(e.clientX - r.left, e.clientY - r.top); }
      if (ptr.size === 0) start = null; else if (ptr.size === 1) { const p = [...ptr.values()][0]; start = { x: p.x, y: p.y, cam: { ...this.cam } }; }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); pinch = null; start = null; });
    el.addEventListener('wheel', e => { e.preventDefault(); const r = this.host.getBoundingClientRect(); this.zoomAround(e.clientX - r.left, e.clientY - r.top, this.cam.z * Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
  }
  zoomAround(sx, sy, z) {
    const before = this.toMap(sx, sy);
    this.cam.z = Math.max(1, Math.min(MAX_ZOOM, z));
    this.clamp();
    const after = this.toMap(sx, sy);
    this.cam.x += before.x - after.x; this.cam.y += before.y - after.y; this.clamp(); this.dirty = true;
    this.onZoomChange?.(this.cam.z);
  }
  setZoom(z) { this.zoomAround(this.W / 2, this.H / 2, z); }
  handleTap(sx, sy) {
    const p = this.pickAt(sx, sy);
    if (!p) { this.onTap?.(null); return; }
    if (p.armyId) this.onArmyTap?.(p.armyId); else if (p.battleId) this.onBattleTap?.(p.battleId); else this.onTap?.(p.territoryId, p.candidates);
  }

  /* ---------- fog of war (0.30): the player's intelligence picture ---------- */
  setIntelligence(intel) {
    this.intel = intel || null;
    this.visSet = intel ? new Set(intel.visible || []) : null;
    this.expSet = intel ? new Set(intel.explored || []) : null;
    this.dirty = true;
  }
  isVisible(id) { return !this.visSet || this.visSet.has(id) || this.state?.territories[id]?.owner === this.state?.playerCivilizationId; }
  isExplored(id) { return !this.expSet || this.expSet.has(id) || this.isVisible(id); }
  /** The territory as the player knows it: live when in sight, remembered when explored, nothing otherwise. */
  knownTerritory(id) { if (this.isVisible(id)) return this.state?.territories[id]; return this.intel?.knownTerritories?.[id] || null; }
  /** What the player may know of an army's size: exact for their own, a band for everyone else. */
  armySize(a, n) {
    if (a.owner === this.state?.playerCivilizationId || !this.intel) return { n, label: String(n) };
    const band = this.intel.lastKnownArmies?.[a.id]?.strength || (n >= 30 ? 'massive' : n >= 12 ? 'large' : n >= 5 ? 'moderate' : 'small');
    return { n: { small: 3, moderate: 8, large: 20, massive: 40 }[band], label: { small: 'S', moderate: 'M', large: 'L', massive: 'XL' }[band] };
  }

  /* ---------- colours ---------- */
  fillFor(g, tz) {
    const st = this.state; const t = this.knownTerritory(g.id);
    const terrainC = TERRAIN_COL[g.terrain];
    if (this.dimOthers && this.highlight && !this.highlight.has(g.id)) return DARK;
    if (!st || !t) return this.intel && !this.isExplored(g.id) ? DARK : UNOWNED;
    const civ = t.owner ? st.civilizations[t.owner] : null;
    switch (this.mode) {
      case 'terrain': return terrainC;
      case 'population': { const v = Math.min(1, Math.log10(1 + t.pop) / 2.2); return `hsl(${40 - v * 40},${40 + v * 45}%,${80 - v * 45}%)`; }
      case 'culture': { if (!t.owner) return UNOWNED; const h = (hashStr(t.cultureId) % 360); return `hsl(${h},45%,${(t.integration ?? 100) < 100 ? 40 : 58}%)`; }
      case 'military': { if (!this.isVisible(g.id)) return '#5c5a55'; if (!t.owner) return UNOWNED; const c = st.cities[g.id]; const w = (c?.walls || 0); const gar = Object.values(c?.garrison || {}).reduce((a, b) => a + b, 0); const v = Math.min(1, (w * 3 + gar) / 12); return `hsl(${civ.isPlayer ? 214 : 0},${30 + v * 50}%,${70 - v * 35}%)`; }
      case 'trade': {
        if (!civ) return UNOWNED;
        if (civ.isPlayer) return '#3d6fb8';
        const r = st.diplomacy[[st.playerCivilizationId, t.owner].sort().join('|')];
        return r?.trade ? '#c9a54a' : mix(UNOWNED, hsl(civ.color), 0.25);
      }
      case 'faith': { const f = FAITH_BY_ID[t.faith]; if (!f) return mix(UNOWNED, terrainC, 0.3); const off = civ?.faith && civ.faith !== t.faith; return f.grey ? `hsl(0,0%,${off ? 42 : 62}%)` : `hsl(${f.hue},${f.folk ? 28 : 50}%,${(f.folk ? 50 : 55) - (off ? 17 : 0)}%)`; }
      case 'resources': return { plains: '#c9b45a', woodland: '#3f7d3a', mountains: '#8a8a95', desert: '#e0c27a', arctic: '#dfe9ee' }[g.terrain];
      default: {
        if (!civ) return mix(UNOWNED, terrainC, tz * 0.8);
        return civ.isTribe ? hsl(civ.color, 8, 0.85) : hsl(civ.color);
      }
    }
  }

  /* ---------- drawing ---------- */
  draw() {
    const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr, s = this.scale(), z = this.cam.z;
    const tilt = this.tilt();
    this.sizeCanvas();
    const CW = this.CW, CH = this.CH;
    this.wrap.style.transform = tilt > 0.1 ? `perspective(${PERSPECTIVE}px) rotateX(${tilt.toFixed(2)}deg)` : '';
    this.fog.style.opacity = String(Math.min(1, tilt / MAX_TILT));
    const tx = W / 2 - this.cam.x * s + this.ox, ty = H / 2 - this.cam.y * s + this.oy;
    const pad = 30 / s;
    const vx0 = -tx / s - pad, vx1 = (CW - tx) / s + pad, vy0 = -ty / s - pad, vy1 = (CH - ty) / s + pad;
    const vis = GEO.list.filter(g => g.x1 >= vx0 && g.x0 <= vx1 && g.y1 >= vy0 && g.y0 <= vy1);
    const tz = sm(2.5, 5.5, z), relief = sm(6, 11, z);
    // painted terrain fades in with zoom (0 = flat map colours, 1 = the full painting)
    const T = terrain(), gl = T?.ready, td = (gl || shadeReady) ? sm(2.3, 5.2, z) : 0;
    const terrainMode = this.mode === 'terrain';
    // the GL view: it may render a little below device resolution on very dense screens; the 2-D canvas scales it up
    // adaptive: a slow phone drops the painting's resolution until frames are quick again
    this.glRes ??= Math.min(dpr, 1.5);
    const gr = this.glRes, gw = Math.max(1, Math.round(CW * gr)), gh = Math.max(1, Math.round(CH * gr));
    const t0 = performance.now();
    const rise = RISE * (tilt / MAX_TILT);   // mountains stand up as the view tilts
    const glView = (pass, detail) => T.render(pass, gw, gh, -tx / s, -ty / s, 1 / (s * gr), detail, rise);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sea = gl && glView(PASS.SEA, td);
    if (sea) ctx.drawImage(sea, 0, 0, CW * dpr, CH * dpr);
    else { const grd = ctx.createLinearGradient(0, 0, 0, CH * dpr); grd.addColorStop(0, SEA_DEEP); grd.addColorStop(1, SEA); ctx.fillStyle = grd; ctx.fillRect(0, 0, CW * dpr, CH * dpr); }
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * tx, dpr * ty);
    // sea zones: faint zone lines, highlighted zones while ordering a fleet (coastal tint only without the painted sea)
    for (const z of ZGEO) {
      if (z.x1 < vx0 || z.x0 > vx1 || z.y1 < vy0 || z.y0 > vy1) continue;
      if (z.kind === 'coastal' && !sea) { ctx.fillStyle = 'rgba(90,150,200,.10)'; ctx.fill(z.path, 'evenodd'); }
      if (this.highlight?.has(z.id)) { ctx.fillStyle = 'rgba(150,205,255,.13)'; ctx.fill(z.path, 'evenodd'); }
    }
    if ((z > 1.4 && !(terrainMode && td > 0.5)) || this.zonePick) { ctx.strokeStyle = this.zonePick ? 'rgba(246,227,161,.35)' : 'rgba(170,210,240,.12)'; ctx.lineWidth = 0.7 / s; for (const zz of ZGEO) if (!(zz.x1 < vx0 || zz.x0 > vx1 || zz.y1 < vy0 || zz.y0 > vy1)) ctx.stroke(zz.path); }
    // raised slab (3-D thickness) when zoomed
    if (relief > 0) { ctx.save(); ctx.translate(0, 5 * relief / s); ctx.fillStyle = 'rgba(10,14,8,.75)'; for (const g of vis) ctx.fill(g.path); ctx.restore(); }
    // painted land, clipped to the territory outlines so the coasts stay crisp
    let land = null;
    if (td > 0) { land = new Path2D(); for (const g of vis) land.addPath(g.path); }
    if (gl && td > 0) {
      const img = glView(PASS.LAND, td);
      ctx.save(); ctx.clip(land); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, 0, 0, CW * dpr, CH * dpr); ctx.restore();
    }
    // map-mode colours: solid when zoomed out; a wash over the painted land when zoomed in.
    // Terrain mode shows each territory's terrain colour, then only the painting (no colours, no borders).
    for (const g of vis) {
      const owned = !!this.knownTerritory(g.id)?.owner;
      const a = terrainMode ? 1 - td : 1 - td * (this.mode === 'political' ? (owned ? 0.58 : 0.9) : 0.5);
      if (a <= 0.01) continue;
      ctx.globalAlpha = (gl && td > 0) || !td ? a : 1;
      ctx.fillStyle = this.fillFor(g, tz); ctx.fill(g.path);
    }
    ctx.globalAlpha = 1;
    // relief laid over the map-mode colours, so mountains and valleys read in every mode once zoomed in
    if (td > 0 && !terrainMode) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = td;
      if (gl) { const img = glView(PASS.SHADE, td); ctx.clip(land); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, 0, 0, CW * dpr, CH * dpr); }
      else if (shadeReady) { ctx.clip(land); ctx.drawImage(SHADE_IMG, 0, 0, MAP_WIDTH, MAP_HEIGHT); }
      ctx.restore();
    } else if (td > 0 && terrainMode && !gl && shadeReady) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.clip(land); ctx.drawImage(SHADE_IMG, 0, 0, MAP_WIDTH, MAP_HEIGHT); ctx.restore();
    }
    // province borders (terrain mode drops them as the painting takes over)
    ctx.lineJoin = 'round';
    const pb = terrainMode ? 0.55 * (1 - td) : 0.55;
    if (z > 1.6 && pb > 0.02) { ctx.strokeStyle = `rgba(20,28,36,${pb})`; ctx.lineWidth = Math.max(0.35 / s, 0.25); for (const g of vis) ctx.stroke(g.path); }
    // rivers: the great rivers first, the smaller ones as you zoom in
    this.drawRivers(ctx, s, vx0, vy0, vx1, vy1, td);
    if (gl) {
      const ms = performance.now() - t0; this.glMs = (this.glMs ?? ms) * 0.7 + ms * 0.3;
      if (this.glMs > 34 && this.glRes > 0.6) { this.glRes = Math.max(0.6, this.glRes * 0.8); this.glMs = 20; }
      else if (this.glMs < 12 && this.glRes < Math.min(dpr, 1.5)) this.glRes = Math.min(Math.min(dpr, 1.5), this.glRes * 1.1);
    }
    // fog of war: unexplored land is concealed; explored land keeps a dimmed, remembered map
    if (this.expSet) {
      let dark = null, dim = null;
      for (const g of vis) { if (!this.isExplored(g.id)) (dark ??= new Path2D()).addPath(g.path); else if (!this.isVisible(g.id)) (dim ??= new Path2D()).addPath(g.path); }
      if (dark) { ctx.fillStyle = 'rgba(9,14,20,.96)'; ctx.fill(dark); }
      if (dim) { ctx.fillStyle = 'rgba(12,18,25,.5)'; ctx.fill(dim); }
    }
    // highlights
    if (this.highlight) {
      ctx.fillStyle = this.dimOthers ? 'rgba(246,227,161,.55)' : 'rgba(246,227,161,.22)'; ctx.strokeStyle = 'rgba(255,240,190,.95)'; ctx.lineWidth = (this.dimOthers ? 2.2 : 1.4) / s;
      ctx.save(); ctx.shadowColor = 'rgba(255,225,140,.95)'; ctx.shadowBlur = 12;
      for (const g of vis) if (this.highlight.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); }
      ctx.restore();
    }
    if (this.good) { ctx.save(); ctx.fillStyle = 'rgba(255,214,90,.2)'; ctx.strokeStyle = 'rgba(255,226,130,.95)'; ctx.lineWidth = 2 / s; ctx.shadowColor = 'rgba(255,214,90,1)'; ctx.shadowBlur = 14; for (const g of vis) if (this.good.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); } ctx.restore(); }
    if (this.soft) {   // legal targets of the open army, faint: a hint before any order is chosen
      ctx.save(); ctx.fillStyle = 'rgba(246,227,161,.10)'; ctx.strokeStyle = 'rgba(255,240,190,.6)'; ctx.lineWidth = 1.6 / s; ctx.shadowColor = 'rgba(255,225,140,.9)'; ctx.shadowBlur = 9;
      for (const g of vis) if (this.soft.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); }
      ctx.restore();
    }
    // nation borders (never in terrain mode: a Rome-style map of the land itself, without borders)
    if (!terrainMode) this.drawNationBorders(ctx, vis, s);
    // selection
    if (this.selected) { const g = GEO.byId.get(this.selected); if (g) { ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 3 / s; ctx.stroke(g.path); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1 / s; ctx.stroke(g.path); } }
    // labels, armies and order arrows in screen space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawRoads(ctx, vis);
    this.drawFronts(ctx);
    this.drawTrade(ctx);
    this.drawArrows(ctx);
    this.drawLabels(ctx, vis, s);
    this.drawStaticImprovementsAndClashes(ctx, vis);
    this.drawGood(ctx);
    if (this.cam.z >= 3.0) this.drawDeposits(ctx, vis);
    this.drawArmies(ctx, s);
    this.rebuildAnimCaches(vis);
    // keep the finished base map, so animation frames only redraw the moving overlay
    if (!this.baseLayer) this.baseLayer = document.createElement('canvas');
    if (this.baseLayer.width !== this.canvas.width || this.baseLayer.height !== this.canvas.height) { this.baseLayer.width = this.canvas.width; this.baseLayer.height = this.canvas.height; }
    const bctx = this.baseLayer.getContext('2d'); bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, this.baseLayer.width, this.baseLayer.height); bctx.drawImage(this.canvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawAnimated(ctx);
  }
  /** Gold stars over the best sites (homeland choice; expansion sites in game). */
  drawGood(ctx) {
    if (!this.good?.size) return;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 ${Math.round(18 + Math.min(10, this.cam.z * 1.5))}px Georgia, serif`; ctx.lineJoin = 'round';
    for (const id of this.good) { const g = GEO.byId.get(id); if (!g) continue; const p = this.toScreenFlat(g.lx, g.ly - 0); if (p.x < -30 || p.y < -30 || p.x > this.CW + 30 || p.y > this.CH + 30) continue;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,18,0,.85)'; ctx.strokeText('★', p.x, p.y - 22); ctx.fillStyle = '#ffe28a'; ctx.fillText('★', p.x, p.y - 22); }
    ctx.restore();
  }
  drawRivers(ctx, s, vx0, vy0, vx1, vy1, td) {
    const z = this.cam.z, terrainMode = this.mode === 'terrain';
    if (!['political', 'terrain', 'resources', 'culture', 'faith', 'population', 'trade'].includes(this.mode)) return;
    // political and the other modes keep rivers out of the zoomed-out map; terrain mode shows the great ones at once
    const start = terrainMode ? [0, 3.4, 2.0, 1.2] : [0, 3.8, 2.8, 2.0];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const r of RIVER_PATHS) {
      if (r.x1 < vx0 || r.x0 > vx1 || r.y1 < vy0 || r.y0 > vy1) continue;
      const a = sm(start[r.rank], start[r.rank] + 0.8, z); if (a <= 0) continue;
      const minPx = [0, 0.8, 1.1, 1.5][r.rank];
      for (const c of r.chunks) {
        const w = Math.max(c.w * 0.55, minPx / s);
        ctx.strokeStyle = `rgba(28,52,66,${0.45 * a})`; ctx.lineWidth = w + 1.1 / s; ctx.stroke(c.path);
        ctx.strokeStyle = `rgba(${td > 0.3 ? '84,140,176' : '104,160,206'},${0.92 * a})`; ctx.lineWidth = w; ctx.stroke(c.path);
        if (z > 7 && w * s > 3) { ctx.strokeStyle = `rgba(190,220,240,${0.25 * a})`; ctx.lineWidth = w * 0.3; ctx.stroke(c.path); }
      }
    }
  }
  /** Build 4.0.1: Batched HOI4/CK3 atlas political borders — grouped per nation + single dark contour pass. */
  drawNationBorders(ctx, vis, s) {
    const st = this.state; if (!st) return;
    const z = this.cam.z;
    const atlasStrength = 0.55 + 0.45 * (1 - sm(2.4, 6.5, z));
    const byCiv = new Map();
    for (const g of vis) {
      const own = this.knownTerritory(g.id)?.owner; if (!own) continue;
      let list = byCiv.get(own);
      for (const [ax, ay, bx, by, other] of g.edges) {
        if (other && this.knownTerritory(other)?.owner === own) continue;
        if (!list) { list = []; byCiv.set(own, list); }
        list.push(ax, ay, bx, by);
      }
    }
    if (!byCiv.size) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const glowW = Math.max(4.6 / s, 1.4), darkW = Math.max(2.3 / s, 0.85), crestW = Math.max(1.25 / s, 0.45);
    ctx.lineWidth = glowW;
    for (const [own, segs] of byCiv) {
      const civ = st.civilizations[own]; if (!civ) continue;
      ctx.strokeStyle = civ.isPlayer ? `rgba(246,216,120,${0.38 * atlasStrength})` : hsl(civ.color, -10, 0.34 * atlasStrength);
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 4) { ctx.moveTo(segs[i], segs[i + 1]); ctx.lineTo(segs[i + 2], segs[i + 3]); }
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(12,16,22,${0.62 * atlasStrength})`;
    ctx.lineWidth = darkW;
    ctx.beginPath();
    for (const segs of byCiv.values()) {
      for (let i = 0; i < segs.length; i += 4) { ctx.moveTo(segs[i], segs[i + 1]); ctx.lineTo(segs[i + 2], segs[i + 3]); }
    }
    ctx.stroke();
    ctx.lineWidth = crestW;
    for (const [own, segs] of byCiv) {
      const civ = st.civilizations[own]; if (!civ) continue;
      ctx.strokeStyle = civ.isPlayer ? 'rgba(255,238,175,.96)' : hsl(civ.color, -24, .95);
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 4) { ctx.moveTo(segs[i], segs[i + 1]); ctx.lineTo(segs[i + 2], segs[i + 3]); }
      ctx.stroke();
    }
    ctx.restore();
  }
  /** Strategic deposits the player's technology has revealed (0.11): small icons in the corner of each land. */
  drawDeposits(ctx, vis) {
    const st = this.state; const pid = st?.playerCivilizationId; if (!pid) return;
    const alpha = sm(3.0, 4.3, this.cam.z); if (alpha <= 0.02) return;
    const known = new Set(st.research[pid]?.known || []);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const g of vis) {
      if (!this.isExplored(g.id)) continue;
      const dep = depositsOf(terrOf(g.id)).filter(id => known.has(STRATEGIC_BY_ID[id].reveal)); if (!dep.length) continue;
      const p = this.toScreenFlat(g.lx, g.ly);
      dep.forEach((id, i) => { const x = p.x - 12 + i * 13, y = p.y + 14; ctx.fillStyle = 'rgba(20,16,10,.75)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(246,227,161,.55)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(STRATEGIC_BY_ID[id].icon, x, y + 0.5); });
    }
    ctx.restore();
  }
  /** Build 4.0: Smooth political atlas → living regional cities cross-fade with era/culture city silhouettes & ruins. */
  drawLabels(ctx, vis, s) {
    const st = this.state; if (!st) return;
    const z = this.cam.z;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const nationAlpha = 1 - sm(2.5, 4.0, z);
    if (nationAlpha > 0.02 && this.mode !== 'terrain') {
      ctx.save(); ctx.globalAlpha = nationAlpha;
      const groups = new Map();
      for (const id of Object.keys(st.territories)) { const owner = this.knownTerritory(id)?.owner; if (!owner) continue; const g = GEO.byId.get(id); if (!g) continue; const e = groups.get(owner) || { x: 0, y: 0, w: 0, n: 0 }; e.x += g.lx * g.area; e.y += g.ly * g.area; e.w += g.area; e.n++; groups.set(owner, e); }
      for (const [civId, e] of groups) {
        const civ = st.civilizations[civId]; if (!civ || (civ.isTribe && !civ.isPlayer)) continue;
        const p = this.toScreenFlat(e.x / e.w, e.y / e.w);
        const size = Math.max(9, Math.min(24, Math.sqrt(e.w) * s * 0.165));
        if (size < 9.5 && !civ.isPlayer) continue;
        if (p.x < -60 || p.x > this.CW + 60 || p.y < -20 || p.y > this.CH + 20) continue;
        ctx.font = `700 ${size}px Cinzel, "HOE Caps", "Trajan Pro", Georgia, serif`;
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,9,18,.68)'; ctx.fillStyle = civ.isPlayer ? '#fff3c4' : 'rgba(255,255,255,.9)';
        const txt = civ.displayName.toUpperCase();
        ctx.strokeText(txt, p.x, p.y); ctx.fillText(txt, p.x, p.y);
        if (civ.capitalId && this.isExplored(civ.capitalId)) {
          const cg = GEO.byId.get(civ.capitalId);
          if (cg) { const cp = this.toScreenFlat(cg.lx, cg.ly); ctx.fillStyle = civ.isPlayer ? '#ffe27a' : '#f2d89b'; ctx.font = '700 9px system-ui, sans-serif'; ctx.fillText('★', cp.x, cp.y - 1); }
        }
      }
      ctx.restore();
    }
    const cityAlpha = sm(2.2, 3.4, z);
    if (cityAlpha <= 0.02) return;
    ctx.save(); ctx.globalAlpha = cityAlpha;
    for (const g of vis) {
      if (g.inner * s < 14 || !this.isExplored(g.id)) continue;
      const p = this.toScreenFlat(g.lx, g.ly);
      if (p.x < -50 || p.x > this.CW + 50 || p.y < -20 || p.y > this.CH + 20) continue;
      const kt = this.knownTerritory(g.id) || {}, seen = this.isVisible(g.id);
      const city = seen ? st.cities[g.id] : kt.cityName ? { name: kt.cityName, level: kt.cityLevel || 1, ruins: kt.ruins } : null;
      const name = city && kt.owner ? city.name : g.name;
      const size = Math.max(9, Math.min(14, g.inner * s * 0.18));
      if (city && kt.owner) {
        const ownerCiv = st.civilizations?.[kt.owner];
        const isCap = ownerCiv?.capitalId === g.id;
        const r = 3 + (city.level || 1) * 1.15;
        const cx = p.x, cy = p.y - 7;
        if (city.ruins) {
          ctx.save();
          ctx.fillStyle = 'rgba(22,16,12,.72)'; ctx.beginPath(); ctx.ellipse(cx, cy + 1, r + 4, (r + 2) * 0.72, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#5a5046'; ctx.strokeStyle = '#1f1812'; ctx.lineWidth = 0.9;
          for (let ri = 0; ri < 4; ri++) {
            const ang = ri * 1.6 + 0.4, dx = Math.cos(ang) * (r * 0.65), dy = Math.sin(ang) * (r * 0.45);
            ctx.fillRect(cx + dx - 2.2, cy + dy - 1.5, 4.4, 3); ctx.strokeRect(cx + dx - 2.2, cy + dy - 1.5, 4.4, 3);
          }
          ctx.restore();
        } else {
          this.drawCityCenter(ctx, cx, cy, r, city, ownerCiv, isCap, st.production?.[g.id]?.queue || []);
          if (seen) this.drawCityImprovements(ctx, p, city, st.territories[g.id], st, r, g);
        }
        if (seen && (city.siege || st.territories[g.id].blockadedBy)) { ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#ff6b5b'; ctx.fillText(city.siege ? '⚔' : '⚓', cx - r - 9, cy); }
        const wm = wonderAtTerritory(st, g.id);
        if (wm && wm.wonder && (seen || wm.status === 'built')) {
          const wx = cx + r + 11, wy = cy - 2;
          ctx.save();
          ctx.beginPath(); ctx.arc(wx, wy, wm.status === 'built' ? 8.5 : 7, 0, Math.PI * 2);
          ctx.fillStyle = wm.status === 'built' ? 'rgba(246, 206, 98, 0.94)' : 'rgba(218, 146, 54, 0.85)'; ctx.fill();
          ctx.lineWidth = 1.6; ctx.strokeStyle = wm.status === 'built' ? '#2c1d04' : '#fff2c2'; ctx.stroke();
          ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          this.drawWonderSilhouette(ctx, wm.wonder.id, wx, wy, wm.status === 'built' ? 7 : 5.5, wm.wonder.glyph || '★');
          ctx.restore();
        }
      }
      ctx.font = `600 ${size}px "Cormorant Garamond", "HOE Serif", Georgia, serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.68)'; ctx.fillStyle = 'rgba(255,255,255,.94)';
      ctx.strokeText(name, p.x, p.y + 7); ctx.fillText(name, p.x, p.y + 7);
    }
    ctx.restore();
  }
  /** Build 4.0: Era- and level-evolving miniature city architecture silhouette with walls, capital spire & active construction scaffolding. */
  drawCityCenter(ctx, cx, cy, r, city, civ, isCap, queue) {
    const era = civ?.eraId || 'ancient';
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,16,.48)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.55, r + 2.5, r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
    if (city.walls) {
      ctx.strokeStyle = city.walls >= 3 ? '#d7dee6' : city.walls === 2 ? '#e8d8b0' : '#a97b49';
      ctx.lineWidth = 1.2 + city.walls * 0.35;
      ctx.beginPath(); ctx.rect(cx - r - 2.6, cy - r - 2.6, (r + 2.6) * 2, (r + 2.6) * 2); ctx.stroke();
    }
    ctx.strokeStyle = '#1b1408'; ctx.lineWidth = 0.9;
    if (era === 'future') {
      ctx.fillStyle = '#56d8ff';
      ctx.beginPath(); ctx.moveTo(cx, cy - r - 2.5); ctx.lineTo(cx + r, cy + r * 0.65); ctx.lineTo(cx - r, cy + r * 0.65); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8fbff'; ctx.fillRect(cx - 1.5, cy - r * 0.7, 3, r * 1.2);
    } else if (era === 'modern') {
      ctx.fillStyle = '#c9d6e4';
      ctx.fillRect(cx - r * 0.9, cy - r * 0.55, r * 0.65, r * 1.25); ctx.strokeRect(cx - r * 0.9, cy - r * 0.55, r * 0.65, r * 1.25);
      ctx.fillStyle = '#e8f0f8';
      ctx.fillRect(cx - r * 0.25, cy - r * 1.15, r * 0.6, r * 1.85); ctx.strokeRect(cx - r * 0.25, cy - r * 1.15, r * 0.6, r * 1.85);
      ctx.fillStyle = '#9db0c4';
      ctx.fillRect(cx + r * 0.35, cy - r * 0.75, r * 0.55, r * 1.45); ctx.strokeRect(cx + r * 0.35, cy - r * 0.75, r * 0.55, r * 1.45);
    } else if (era === 'industrial') {
      ctx.fillStyle = '#9e4b3c'; ctx.fillRect(cx - r * 0.95, cy - r * 0.3, r * 1.9, r * 1.0); ctx.strokeRect(cx - r * 0.95, cy - r * 0.3, r * 1.9, r * 1.0);
      ctx.fillStyle = '#535862'; ctx.fillRect(cx - r * 0.6, cy - r * 1.1, r * 0.35, r * 0.8); ctx.fillRect(cx + r * 0.2, cy - r * 1.2, r * 0.35, r * 0.9);
    } else if (era === 'medieval' || era === 'renaissance') {
      ctx.fillStyle = '#d8cfb8'; ctx.fillRect(cx - r * 0.85, cy - r * 0.35, r * 1.7, r * 1.05); ctx.strokeRect(cx - r * 0.85, cy - r * 0.35, r * 1.7, r * 1.05);
      ctx.fillStyle = era === 'renaissance' ? '#b83c32' : '#506482';
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 1.2); ctx.lineTo(cx + r * 0.55, cy - r * 0.35); ctx.lineTo(cx - r * 0.55, cy - r * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (era === 'iron' || era === 'bronze') {
      ctx.fillStyle = '#efe5ce'; ctx.fillRect(cx - r * 0.9, cy - r * 0.35, r * 1.8, r * 1.0); ctx.strokeRect(cx - r * 0.9, cy - r * 0.35, r * 1.8, r * 1.0);
      ctx.fillStyle = '#c85a3b';
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.95); ctx.lineTo(cx + r * 1.05, cy - r * 0.35); ctx.lineTo(cx - r * 1.05, cy - r * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#c9a66b';
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.95); ctx.lineTo(cx + r * 0.95, cy + r * 0.55); ctx.lineTo(cx - r * 0.95, cy + r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (queue.length && queue[0].kind !== 'unit') {
      ctx.strokeStyle = 'rgba(255,214,98,.85)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
      ctx.strokeRect(cx - r - 1.5, cy - r - 1.5, (r + 1.5) * 2, (r + 1.5) * 2);
      ctx.setLineDash([]);
    }
    if (isCap) {
      ctx.font = '700 10px system-ui, sans-serif'; ctx.fillStyle = '#ffe37a'; ctx.strokeStyle = '#241604'; ctx.lineWidth = 2;
      ctx.strokeText('★', cx, cy - r - 4.5); ctx.fillText('★', cx, cy - r - 4.5);
    }
    ctx.restore();
  }
  /** Roads: drawn between neighbouring road territories once zoomed in. */
  drawRoads(ctx, vis) {
    const st = this.state; if (!st || this.cam.z < 1.8 || !['political', 'terrain', 'trade'].includes(this.mode)) return;
    const roadAlpha = sm(1.8, 3.2, this.cam.z); if (roadAlpha <= 0.02) return;
    const seg = [];
    for (const g of vis) {
      const rd = (id) => this.isExplored(id) ? (this.knownTerritory(id)?.roads || 0) : 0;
      if (!(rd(g.id) > 0)) continue;
      for (const n of g.adj) if (n > g.id && rd(n) > 0) { const L = roadLine(g.id, n); if (L) seg.push({ a: g.id, b: n, L }); }
    }
    if (!seg.length) return;
    const trace = (list) => { ctx.beginPath(); for (const { L } of list) { L.pts.forEach(([x, y], i) => { const p = this.toScreenFlat(x, y); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); } ctx.stroke(); };
    ctx.save(); ctx.globalAlpha = roadAlpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const land = seg.filter(q => !q.L.ferry), ferries = seg.filter(q => q.L.ferry);
    const rails = land.filter(({ a, b }) => (this.knownTerritory(a)?.roads || 0) >= 2 && (this.knownTerritory(b)?.roads || 0) >= 2);
    for (const [w, c, dash, list] of [[4.5, 'rgba(35,22,8,.6)', [], land], [2.2, '#a87c45', [6, 4], land], [1.6, 'rgba(235,225,200,.8)', [2, 5], ferries]]) { if (!list.length) continue; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.setLineDash(dash); trace(list); }
    if (rails.length) { ctx.setLineDash([]); for (const [w, c] of [[5, 'rgba(10,10,14,.75)'], [2.4, '#c9ccd3']]) { ctx.lineWidth = w; ctx.strokeStyle = c; trace(rails); } ctx.setLineDash([7, 7]); ctx.lineWidth = 1.6; ctx.strokeStyle = '#3a3d45'; trace(rails); }
    ctx.setLineDash([]); ctx.restore();
  }
  /** Front lines (Hearts of Iron style): every border where you are at war is drawn as a line;
   *  borders assigned to an army group take its stance colour, with teeth pointing at the enemy when advancing. */
  drawFronts(ctx) {
    const st = this.state; if (!st) return;
    const pid = st.playerCivilizationId;
    const enemies = new Set(Object.entries(st.diplomacy).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid)).map(([k]) => k.split('|').find(x => x !== pid)));
    if (!enemies.size) return;
    const assigned = new Map(); for (const f of Object.values(st.fronts || {})) if (f.owner === pid) for (const id of f.line || []) assigned.set(id, f.stance);
    const segs = [];
    for (const t of Object.values(st.territories)) {
      if (t.owner !== pid) continue; const g = GEO.byId.get(t.id); if (!g) continue;
      for (const [ax, ay, bx, by, other] of g.edges) {
        const o = other && st.territories[other]?.owner; if (!o || !enemies.has(o)) continue;
        const A = this.toScreenFlat(ax, ay), B = this.toScreenFlat(bx, by);
        if (Math.max(A.x, B.x) < -10 || Math.min(A.x, B.x) > this.CW + 10 || Math.max(A.y, B.y) < -10 || Math.min(A.y, B.y) > this.CH + 10) continue;
        const og = GEO.byId.get(other); segs.push({ A, B, stance: assigned.get(t.id) ?? null, to: og ? this.toScreenFlat(og.lx, og.ly) : null });
      }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(15,10,8,.75)'; ctx.lineWidth = 6; ctx.beginPath(); for (const q of segs) { ctx.moveTo(q.A.x, q.A.y); ctx.lineTo(q.B.x, q.B.y); } ctx.stroke();
    for (const [stance, col] of [[null, '#b8342b'], ['hold', '#f0c75a'], ['advance', '#ff5a45']]) {
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
      for (const q of segs) if (q.stance === stance) { ctx.moveTo(q.A.x, q.A.y); ctx.lineTo(q.B.x, q.B.y); }
      ctx.stroke();
    }
    // teeth toward the enemy on advancing fronts
    ctx.fillStyle = '#ff5a45';
    for (const q of segs) {
      if (q.stance !== 'advance' || !q.to) continue;
      const mx = (q.A.x + q.B.x) / 2, my = (q.A.y + q.B.y) / 2, len = Math.hypot(q.B.x - q.A.x, q.B.y - q.A.y); if (len < 6) continue;
      let nx = -(q.B.y - q.A.y) / len, ny = (q.B.x - q.A.x) / len; if ((q.to.x - mx) * nx + (q.to.y - my) * ny < 0) { nx = -nx; ny = -ny; }
      const tx = (q.B.x - q.A.x) / len * 3.5, ty = (q.B.y - q.A.y) / len * 3.5;
      ctx.beginPath(); ctx.moveTo(mx - tx, my - ty); ctx.lineTo(mx + tx, my + ty); ctx.lineTo(mx + nx * 6, my + ny * 6); ctx.closePath(); ctx.fill();
    }
  }
  /** A Hearts of Iron division counter: nation colour, NATO symbol of the army's main arm, divisions, strength bar. */
  drawCounter(ctx, a, civ, x, y, n, label = String(n)) {
    const W = civ.isPlayer ? 40 : 34, H = civ.isPlayer ? 22 : 19, x0 = x - W / 2 + 6, y0 = y - H / 2;
    const roles = {}; for (const [u, c] of Object.entries(a.units)) { const r = UNIT_BY_ID[u]?.role; if (r && r !== 'support') roles[r] = (roles[r] || 0) + c; }
    const main = Object.entries(roles).sort((p, q) => q[1] - p[1])[0]?.[0] ?? 'inf';
    const mech = main === 'inf' && Object.keys(a.units).some(u => /mech|motor|powered/.test(u));
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x0 + 1.5, y0 + 2, W, H);
    ctx.fillStyle = hsl(civ.color, civ.isPlayer ? 22 : 12); ctx.fillRect(x0, y0, W, H);
    const sel = a.id === this.selectedArmy; ctx.lineWidth = sel ? 2.8 : civ.isPlayer ? 2 : 1.2; ctx.strokeStyle = sel ? '#fff3c4' : civ.isPlayer ? '#f0c75a' : '#1b1712'; ctx.strokeRect(x0, y0, W, H);
    // NATO symbol box
    const bx = x0 + 3, by = y0 + 3, bw = 18, bh = H - 9;
    ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1.2; ctx.strokeRect(bx, by, bw, bh); ctx.beginPath();
    if (main === 'inf' || mech) { ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by + bh); ctx.moveTo(bx + bw, by); ctx.lineTo(bx, by + bh); }
    if (main === 'armor' || mech) ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2 - 3, bh / 2 - 2, 0, 0, 7);
    if (main === 'cav' || main === 'lightcav') { ctx.moveTo(bx, by + bh); ctx.lineTo(bx + bw, by); }
    if (main === 'at') { ctx.moveTo(bx, by + bh); ctx.lineTo(bx + bw / 2, by); ctx.lineTo(bx + bw, by + bh); }
    if (main === 'aa') ctx.arc(bx + bw / 2, by + bh, bw / 2 - 2, Math.PI, 0);
    if (main === 'gunship') { ctx.moveTo(bx + 3, by + bh / 2); ctx.lineTo(bx + bw - 3, by + bh / 2); ctx.moveTo(bx + bw / 2, by + 2); ctx.lineTo(bx + bw / 2, by + bh - 2); }
    ctx.stroke();
    if (main === 'art' || main === 'siege') { ctx.fillStyle = '#1b1712'; ctx.beginPath(); ctx.arc(bx + bw / 2, by + bh / 2, 2.6, 0, 7); ctx.fill(); }
    if (!this.basicCounters) {
      // Illustrated Unit Counter plaque: clear dark-slate inset with crisp cultural & era unit silhouette
      ctx.fillStyle = 'rgba(20, 17, 13, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#f0c75a'; ctx.lineWidth = 0.9;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.save();
      ctx.filter = 'invert(0.92) sepia(0.25) saturate(1.4)';
      drawUnitSilhouette(ctx, a, civ, bx + bw / 2, by + bh / 2, Math.min(bw, bh) * 0.56);
      ctx.restore();
    }
    // divisions
    ctx.fillStyle = '#1b1712'; ctx.font = `800 ${civ.isPlayer ? 11 : 10}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x0 + bw + 3 + (W - bw - 3) / 2, y0 + (H - 4) / 2 + 0.5);
    // Build 3.2: Tech-driven army fullness bar & 5-stage growing miniature army formation above badge!
    const { cap: maxCap } = maxArmyUnits(this.state, a.owner);
    const cCnt = combatUnitCount(a.units);
    const full = Math.min(1, cCnt / Math.max(4, maxCap));
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x0, y0 + H - 4, W, 4); ctx.fillStyle = full > 0.5 ? '#5fc24a' : full > 0.25 ? '#e3c13b' : '#e0483c'; ctx.fillRect(x0, y0 + H - 4, W * full, 4);
    const szTier = armySizeTier(this.state, a); // 1..5 growing miniature formation
    const figGap = 5.8;
    const startX = x - ((szTier - 1) * figGap) / 2;
    const fy = y0 - 4.5;
    for (let fi = 0; fi < szTier; fi++) {
      const fx = startX + fi * figGap;
      ctx.fillStyle = `hsl(${civ.color.h}, ${civ.color.s}%, ${Math.max(36, civ.color.l)}%)`;
      ctx.strokeStyle = '#14110d'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.arc(fx, fy - 2.6, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillRect(fx - 1.4, fy - 1.1, 2.8, 3.6);
      ctx.strokeRect(fx - 1.4, fy - 1.1, 2.8, 3.6);
    }
    if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x0 + W - 3, y0 + 3, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1; ctx.stroke(); }
    if (a.lowSupply) { ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(x0 + 3, y0 + 3, 3.6, 0, 7); ctx.fill(); ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1; ctx.stroke(); }
    this.badges.push({ x, y, r: W / 2, armyId: a.id });
  }
  /** Trade routes: always in TRADE mode; the player's own routes in Political mode when zoomed out. */
  drawTrade(ctx) {
    const st = this.state; if (!st?.trade) return;
    const pid = st.playerCivilizationId;
    if (this.mode !== 'trade' && this.mode !== 'political') return;
    for (const r of Object.values(st.trade.routes)) {
      const mine = r.a === pid || r.b === pid;
      if (this.mode === 'political' && (!mine || this.cam.z > 4)) continue;
      if (!r.path?.length || (!mine && r.path.some(id => !this.isExplored(id)))) continue;
      const pts = followRoads(r.path, pointOf).map(g => this.toScreenFlat(g.x, g.y));   // land legs follow the road paths
      ctx.lineWidth = mine ? 3 : 1.6; ctx.setLineDash(r.kind === 'sea' ? [7, 5] : []);
      ctx.strokeStyle = r.cut ? 'rgba(200,60,50,.7)' : mine ? 'rgba(246,212,110,.95)' : 'rgba(246,212,110,.45)';
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  /** Diplomatic standing of a civilization relative to the player: player | enemy | ally | neutral */
  armyRelation(st, civ) {
    if (civ.isPlayer) return 'player';
    const pid = st.playerCivilizationId;
    const r = st.diplomacy?.[[pid, civ.id].sort().join('|')];
    if (r?.status === 'war') return 'enemy';
    if (r?.status === 'alliance' || r?.overlord === pid || r?.overlord === civ.id) return 'ally';
    return 'neutral';
  }
  /** Era-specific 3D miniature commander & squad counter with diplomatic styling and Small/Medium/Full size tiers. */
  drawArmy3D(ctx, a, civ, rel, x, y, n, label = String(n)) {
    const sp = getMapArmyImage(mapArmySrc(civ.eraId, rel), () => { this.dirty = true; });
    if (!sp) return false;
    const sel = a.id === this.selectedArmy;
    // Size tiers: Small (1-3), Medium (4-7), Full (8+), smoothly scaled with camera zoom
    const tier = n >= 8 ? 2 : n >= 4 ? 1 : 0;
    const zScale = Math.max(0.7, Math.min(1.14, 0.62 + this.cam.z * 0.1));
    const sz = Math.round((tier === 2 ? 56 : tier === 1 ? 44 : 34) * zScale);
    const PAL = {
      player:  { base: '#15428a', rim: '#f6d56a', pill: '#123a7a', glow: 'rgba(246,213,106,.45)' },
      enemy:   { base: '#9e1b22', rim: '#ff6b60', pill: '#a61b22', glow: 'rgba(235,55,48,.48)' },
      ally:    { base: '#1b6b42', rim: '#7fe3a8', pill: '#19663e', glow: 'rgba(110,224,155,.4)' },
      neutral: { base: '#4c463d', rim: '#d8ccb4', pill: hsl(civ.color, -12), glow: 'rgba(216,204,180,.28)' },
    }[rel];
    const rx = sz * (tier === 2 ? 0.46 : tier === 1 ? 0.43 : 0.4);
    const ry = rx * 0.38;
    const baseY = y + sz * 0.28;

    ctx.save();
    // 1. Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,.52)';
    ctx.beginPath(); ctx.ellipse(x + 1.5, baseY + 3.5, rx * 1.06, ry * 1.08, 0, 0, 7); ctx.fill();

    // 2. Full-army imperial outer formation ring / selection halo
    if (tier === 2 || sel || rel === 'enemy') {
      ctx.strokeStyle = sel ? '#fff3c4' : PAL.glow;
      ctx.lineWidth = sel ? 2.6 : tier === 2 ? 2 : 1.4;
      ctx.beginPath(); ctx.ellipse(x, baseY + 1, rx + (tier === 2 ? 4 : 2.5), ry + (tier === 2 ? 2.2 : 1.4), 0, 0, 7); ctx.stroke();
    }

    // 3. 3D Beveled Tabletop Pedestal (thicker for Medium & Full armies)
    const thick = tier === 2 ? 4.5 : tier === 1 ? 3 : 1.8;
    ctx.fillStyle = '#141210';
    ctx.beginPath(); ctx.ellipse(x, baseY + thick, rx, ry, 0, 0, 7); ctx.fill();
    ctx.fillStyle = PAL.base;
    ctx.beginPath(); ctx.ellipse(x, baseY, rx, ry, 0, 0, 7); ctx.fill();
    ctx.lineWidth = sel ? 2.2 : tier === 2 ? 1.8 : 1.3;
    ctx.strokeStyle = sel ? '#fff3c4' : PAL.rim;
    ctx.stroke();

    // 4. Era-specific 3D Miniature Commander + Troops + Flag Sprite
    const aspect = sp.width / Math.max(1, sp.height);
    const drawH = sz;
    const drawW = sz * aspect;
    ctx.drawImage(sp, x - drawW / 2, baseY - drawH * 0.88, drawW, drawH);

    // 5. Dynamic Nation-Color Pennant Badge (for Medium & Full armies)
    if (tier >= 1) {
      const fx = x - rx * 0.85, fy = baseY - drawH * 0.72;
      const fw = tier === 2 ? 13 : 10, fh = tier === 2 ? 8 : 6.5;
      ctx.strokeStyle = '#d9c48c'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(fx, fy + fh + 7); ctx.lineTo(fx, fy - 1); ctx.stroke();
      ctx.fillStyle = rel === 'enemy' ? '#b81d24' : rel === 'ally' ? '#1f7a4b' : hsl(civ.color, 4);
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeStyle = PAL.rim; ctx.lineWidth = 0.8;
      ctx.strokeRect(fx, fy, fw, fh);
    }

    // 6. Troop Count Pill + Diplomatic Rim (top-right)
    const px = x + rx * 0.72, py = baseY - drawH * 0.68;
    const pr = tier === 2 ? 9 : tier === 1 ? 8 : 7;
    ctx.fillStyle = PAL.pill;
    ctx.strokeStyle = sel ? '#fff3c4' : PAL.rim;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${tier === 2 ? 10 : 9}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, px, py + 0.5);

    // 7. Size Tier Rank Pips + HOI-style Strength Bar on Industrial+ or Full armies
    const isModern = (ERA_IDX[civ.eraId] ?? 0) >= 5;
    if (tier >= 1 || isModern) {
      const bw = tier === 2 ? 32 : 24, bh = 3.5;
      const bx = x - bw / 2, by = baseY + ry + 3;
      const fill = Math.min(1, n / 12);
      ctx.fillStyle = 'rgba(15,13,11,.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = rel === 'enemy' ? '#e8483c' : rel === 'ally' ? '#49c97b' : fill > 0.5 ? '#5fc24a' : fill > 0.25 ? '#e3c13b' : '#e0483c';
      ctx.fillRect(bx, by, bw * fill, bh);
    }
    if (tier >= 1) {
      ctx.fillStyle = PAL.rim;
      ctx.font = '700 8px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(tier === 2 ? '★★★' : '★★', x, baseY + ry + (tier >= 1 || isModern ? 7.5 : 3));
    }

    // 8. Gold Commander Star if led by a Great Person General
    if (a.generalId) {
      const gx = x - rx * 0.65, gy = baseY - drawH * 0.22;
      ctx.fillStyle = '#f6e3a1'; ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(gx, gy, 4.2, 0, 7); ctx.fill(); ctx.stroke();
    }

    ctx.restore();
    this.badges.push({ x, y: baseY - drawH * 0.35, r: sz * 0.48, armyId: a.id });
    return true;
  }
  drawArmies(ctx, s) {
    const st = this.state; this.badges = []; if (!st) return;
    const z = this.cam.z;
    const byTerr = new Map();
    for (const a of Object.values(st.armies)) { if (a.owner !== st.playerCivilizationId && !this.isVisible(a.territoryId)) continue; if (!byTerr.has(a.territoryId)) byTerr.set(a.territoryId, []); byTerr.get(a.territoryId).push(a); }
    for (const [tid, list] of byTerr) {
      const g = pointOf(tid); if (!g) continue; const atSea = isZone(tid);
      list.sort((a, b) => (st.civilizations[b.owner]?.isPlayer ? 1 : 0) - (st.civilizations[a.owner]?.isPlayer ? 1 : 0));
      list.forEach((a, i) => {
        const civ = st.civilizations[a.owner]; if (!civ) return;
        const rel = this.armyRelation(st, civ);
        if (z < 2.2 && rel !== 'player' && rel !== 'enemy') return;
        const p = this.toScreenFlat(g.x, g.y);
        const fleet = isFleetA(a);
        const x = p.x + (atSea ? (i - (list.length - 1) / 2) * 28 : 10 + i * 24);
        const y = atSea ? p.y : fleet ? p.y + 18 : p.y - 10 + (i % 2) * 10;
        if (x < -40 || x > this.CW + 40 || y < -40 || y > this.CH + 40) return;
        const { n, label } = this.armySize(a, Object.values(a.units).reduce((q, w) => q + w, 0));
        const r = civ.isPlayer ? 11 : 9;
        if (!fleet && this.basicCounters) { this.drawCounter(ctx, a, civ, x, y, n, label); return; }
        if (!fleet && this.drawArmy3D(ctx, a, civ, rel, x, y, n, label)) return;
        if (!fleet) { this.drawCounter(ctx, a, civ, x, y, n, label); return; }
        if (fleet) {
          const sp = getMapShipImage(mapShipSrc(a, civ.eraId), () => { this.dirty = true; });
          if (sp) {
            const tier = n >= 8 ? 2 : n >= 4 ? 1 : 0;
            const zScale = Math.max(0.72, Math.min(1.14, 0.64 + this.cam.z * 0.1));
            const sz = Math.round((tier === 2 ? 46 : tier === 1 ? 38 : 30) * zScale);
            const sel = a.id === this.selectedArmy;
            const rimCol = rel === 'enemy' ? '#ff6b60' : rel === 'ally' ? '#7fe3a8' : rel === 'player' ? '#f6d56a' : '#d8ccb4';
            const pillCol = rel === 'enemy' ? '#a61b22' : rel === 'ally' ? '#19663e' : rel === 'player' ? '#123a7a' : hsl(civ.color, -12);
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,.44)';
            ctx.beginPath(); ctx.ellipse(x, y + sz * 0.28, sz * 0.4, sz * 0.15, 0, 0, 7); ctx.fill();
            if (sel || rel === 'enemy' || rel === 'ally') {
              ctx.strokeStyle = sel ? '#fff3c4' : rimCol; ctx.lineWidth = sel ? 2.4 : 1.5;
              ctx.beginPath(); ctx.ellipse(x, y + sz * 0.24, sz * 0.45, sz * 0.2, 0, 0, 7); ctx.stroke();
            }
            ctx.drawImage(sp, x - sz / 2, y - sz / 2, sz, sz);
            const bx = x + sz * 0.34, by = y - sz * 0.3;
            ctx.fillStyle = pillCol;
            ctx.strokeStyle = sel ? '#fff3c4' : rimCol; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(bx, by, tier === 2 ? 8.5 : 7.5, 0, 7); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.font = '800 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(label, bx, by + 0.5);
            if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x - sz * 0.3, y - sz * 0.3, 3.2, 0, 7); ctx.fill(); }
            ctx.restore();
            this.badges.push({ x, y, r: sz * 0.46, armyId: a.id });
            return;
          }
        }
        const sel = a.id === this.selectedArmy;
        if (!fleet) {
          // RTW-style Heraldic Heater Shield Badge for pre-Industrial land armies
          const sw = civ.isPlayer ? 22 : 18, sh = civ.isPlayer ? 25 : 21;
          const sx = x - sw / 2, sy = y - sh / 2;
          ctx.save();
          // Ground drop shadow
          ctx.fillStyle = 'rgba(0,0,0,.48)';
          ctx.beginPath();
          ctx.moveTo(sx + 1.5, sy + 2); ctx.lineTo(sx + sw + 1.5, sy + 2);
          ctx.lineTo(sx + sw + 1.5, sy + sh * 0.58 + 2);
          ctx.quadraticCurveTo(sx + sw + 1.5, sy + sh * 0.88 + 2, x + 1.5, sy + sh + 2);
          ctx.quadraticCurveTo(sx + 1.5, sy + sh * 0.88 + 2, sx + 1.5, sy + sh * 0.58 + 2);
          ctx.closePath(); ctx.fill();
          // Shield body
          ctx.beginPath();
          ctx.moveTo(sx, sy); ctx.lineTo(sx + sw, sy);
          ctx.lineTo(sx + sw, sy + sh * 0.58);
          ctx.quadraticCurveTo(sx + sw, sy + sh * 0.88, x, sy + sh);
          ctx.quadraticCurveTo(sx, sy + sh * 0.88, sx, sy + sh * 0.58);
          ctx.closePath();
          ctx.fillStyle = civ.isPlayer ? '#163f82' : hsl(civ.color, -12);
          ctx.fill();
          // Subtle heraldic top sheen
          ctx.fillStyle = 'rgba(255,244,204,.16)';
          ctx.fillRect(sx + 1, sy + 1, sw - 2, sh * 0.34);
          // Brushed gold border
          ctx.lineWidth = sel ? 2.8 : civ.isPlayer ? 1.8 : 1.3;
          ctx.strokeStyle = sel ? '#fff3c4' : civ.isPlayer ? '#f0c75a' : 'rgba(246,227,161,.78)';
          ctx.stroke();
          // Troop count
          ctx.fillStyle = '#fff';
          ctx.font = `800 ${civ.isPlayer ? 10 : 9}px system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, x, y - 0.5);
          // Gold general pip
          if (a.generalId) {
            ctx.fillStyle = '#f6e3a1'; ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(sx + sw - 1, sy + 1, 3.6, 0, 7); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
          this.badges.push({ x, y, r: sw * 0.65, armyId: a.id });
          return;
        }
        ctx.beginPath();
        ctx.moveTo(x - r - 2, y - r * 0.5); ctx.lineTo(x + r + 2, y - r * 0.5); ctx.quadraticCurveTo(x + r, y + r, x, y + r); ctx.quadraticCurveTo(x - r, y + r, x - r - 2, y - r * 0.5);
        ctx.fillStyle = civ.isPlayer ? '#123a7a' : hsl(civ.color, -15); ctx.fill();
        ctx.lineWidth = sel ? 3 : 1.5; ctx.strokeStyle = sel ? '#f6e3a1' : 'rgba(246,227,161,.8)'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `700 ${r > 10 ? 10 : 9}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y + 0.5);
        if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x + r - 2, y - r + 2, 3.2, 0, 7); ctx.fill(); }
        this.badges.push({ x, y, r, armyId: a.id });
      });
    }
    this.drawSightings(ctx);
    this.drawHistoricBattles(ctx);
    this.drawFrontlines(ctx);
  }
  /** Animated overlay (ships' wakes, air patrols, siege smoke, order chevrons, effects): drawn over the cached base map. */
  drawAnimated(ctx) {
    this.drawLivingSkiesAndSeas(ctx);
    this.drawVfx(ctx);
  }
  /** Cheap frame: blit the last full map and redraw only the animated overlay. */
  drawAnimFrame() {
    if (!this.baseLayer || this.baseLayer.width !== this.canvas.width || this.baseLayer.height !== this.canvas.height) { this.draw(); return; }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.baseLayer, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawAnimated(ctx);
  }
  /** Build 2.2: Eastern Front WWII-style Tactical Frontline Ribbons & Encircled Pocket Rings. */
  drawFrontlines(ctx) {
    const st = this.state; if (!st) return;
    ctx.save();
    for (const f of Object.values(st.fronts || {})) {
      if (!f.line?.length) continue;
      const col = f.stance === 'spearhead' ? '#ff3b30' : f.stance === 'advance' ? '#e05344' : '#4d9bff';
      ctx.strokeStyle = col;
      ctx.lineWidth = f.stance === 'spearhead' ? 3.2 : 2.2;
      ctx.setLineDash(f.stance === 'hold' ? [6, 4] : []);
      const pts = f.line.map(id => pointOf(id)).filter(Boolean).map(g => this.toScreenFlat(g.x, g.y));
      if (pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // Highlight Encircled Pockets on the map!
    for (const a of Object.values(st.armies || {})) {
      if (isFleetA(a) || !this.isVisible(a.territoryId)) continue;
      if (isEncircled(st, a, terrOf)) {
        const g = pointOf(a.territoryId); if (!g) continue;
        const p = this.toScreenFlat(g.x, g.y);
        const pulse = 1 + 0.15 * Math.sin(performance.now() * 0.006);
        ctx.strokeStyle = '#ff9500'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(p.x + 8, p.y - 4, 17 * pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }
  /** Build 4.0.2: Living World overlay — zero world-table scans at 25 FPS (uses pre-filtered draw() caches). */
  drawLivingSkiesAndSeas(ctx) {
    const st = this.state; if (!st) return;
    const now = performance.now() * 0.001;
    let activeMotion = false;
    ctx.save();
    // 1. Sailing ship ocean V-wakes (cached visible fleets)
    if (this._animFleets?.length) {
      activeMotion = true;
      const drift = (now * 8) % 10;
      ctx.strokeStyle = 'rgba(225, 244, 255, 0.42)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const p of this._animFleets) {
        ctx.moveTo(p.x - 4 - drift * 0.4, p.y + 8 + drift * 0.3);
        ctx.lineTo(p.x, p.y + 5);
        ctx.lineTo(p.x + 4 + drift * 0.4, p.y + 8 + drift * 0.3);
      }
      ctx.stroke();
    }
    // 1b. Animated Trade Caravans & Trains (cached visible road segments)
    const roadLifeAlpha = sm(3.2, 4.6, this.cam.z);
    const segs = this._animRoadSegs;
    if (roadLifeAlpha > 0.02 && segs?.length && ['political', 'terrain', 'trade'].includes(this.mode)) {
      ctx.save(); ctx.globalAlpha = roadLifeAlpha;
      for (const seg of segs) {
        const spd = seg.isRail ? 0.24 : 0.11;
        const ph = (now * spd + seg.seed) % 1;
        const fIdx = ph * (seg.pts.length - 1), i0 = Math.floor(fIdx), i1 = Math.min(seg.pts.length - 1, i0 + 1), fr = fIdx - i0;
        const mx = seg.pts[i0][0] + (seg.pts[i1][0] - seg.pts[i0][0]) * fr, my = seg.pts[i0][1] + (seg.pts[i1][1] - seg.pts[i0][1]) * fr;
        const sp = this.toScreenFlat(mx, my);
        activeMotion = true;
        if (seg.isRail) {
          ctx.fillStyle = '#dce3ec'; ctx.strokeStyle = '#181c24'; ctx.lineWidth = 0.8;
          ctx.fillRect(sp.x - 3, sp.y - 1.5, 6, 3); ctx.strokeRect(sp.x - 3, sp.y - 1.5, 6, 3);
          ctx.fillStyle = 'rgba(230,235,245,0.5)'; ctx.beginPath(); ctx.arc(sp.x - 2, sp.y - 4, 1.8, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#f6df98'; ctx.strokeStyle = '#3b2509'; ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 1c. Animated Merchant Sails along active sea trade routes (cached routes, z >= 2.4)
    const tradeShipAlpha = sm(2.4, 3.8, this.cam.z);
    if (tradeShipAlpha > 0.02 && this._animTradeRoutes?.length) {
      ctx.save(); ctx.globalAlpha = tradeShipAlpha;
      for (const r of this._animTradeRoutes) {
        const ph = (now * 0.09 + r.seed) % 1;
        const fi = ph * (r.pts.length - 1), i0 = Math.floor(fi), i1 = Math.min(r.pts.length - 1, i0 + 1), fr = fi - i0;
        const p0 = r.pts[i0], p1 = r.pts[i1];
        const sp = this.toScreenFlat(p0.x + (p1.x - p0.x) * fr, p0.y + (p1.y - p0.y) * fr);
        if (sp.x < -30 || sp.x > this.CW + 30 || sp.y < -30 || sp.y > this.CH + 30) continue;
        activeMotion = true;
        ctx.fillStyle = '#fff5dc'; ctx.strokeStyle = '#3b2810'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y - 4.5); ctx.lineTo(sp.x + 3.5, sp.y + 1.5); ctx.lineTo(sp.x - 2.5, sp.y + 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    // 2. Orbiting Aircraft Patrols & Dogfights (cached visible air cities, z >= 3.6)
    const airAlpha = sm(3.6, 4.8, this.cam.z);
    if (airAlpha > 0.02 && this._animAirCities?.length) {
      const warPlanes = [];
      const pScale = Math.min(1.15, 0.72 + this.cam.z * 0.08);
      ctx.save(); ctx.globalAlpha = airAlpha;
      for (const ac of this._animAirCities) {
        activeMotion = true;
        for (let w = 0; w < ac.wings; w++) {
          const ang = now * (0.9 + w * 0.25) + ac.hash + w * 3.1;
          const rad = 16 + w * 9;
          const px = ac.x + Math.cos(ang) * rad, py = ac.y - 6 + Math.sin(ang) * rad * 0.65;
          const heading = Math.atan2(Math.cos(ang) * 0.65, -Math.sin(ang));
          drawAircraftSprite(ctx, px, py, heading, ac.civ.eraId, ac.civ, pScale);
          warPlanes.push({ x: px, y: py, owner: ac.owner });
        }
      }
      for (let i = 0; i < warPlanes.length; i++) {
        for (let j = i + 1; j < warPlanes.length; j++) {
          const A = warPlanes[i], B = warPlanes[j];
          if (A.owner === B.owner) continue;
          if (Math.hypot(A.x - B.x, A.y - B.y) < 115 && st.diplomacy?.[[A.owner, B.owner].sort().join('|')]?.status === 'war') {
            const blink = Math.sin(now * 16 + i) > 0;
            if (blink) {
              ctx.strokeStyle = 'rgba(255, 224, 110, 0.9)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
              ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
              ctx.setLineDash([]);
              const mx = (A.x + B.x) * 0.5 + Math.sin(now * 9 + j) * 6, my = (A.y + B.y) * 0.5 + Math.cos(now * 9 + i) * 6;
              ctx.fillStyle = 'rgba(255, 160, 60, 0.78)'; ctx.beginPath(); ctx.arc(mx, my, 2.8, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = 'rgba(60, 65, 72, 0.55)'; ctx.beginPath(); ctx.arc(mx + 4, my - 3, 3.6, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }
      ctx.restore();
    }
    ctx.restore();
    this._hasLivingMotion = activeMotion;
  }
  /** Trigger a live on-map visual effect (turbolaser, ion_cannon, orbital_drop, war, peace, build, upgrade). */
  triggerEffect(kind, territoryId, fromTid = null) {
    if (!territoryId) return;
    const dur = (kind === 'turbolaser' || kind === 'ion_cannon' || kind === 'orbital_drop') ? 1350 : 950;
    this.vfx.push({ kind, territoryId, fromTid, t0: performance.now(), dur });
    this.dirty = true;
  }
  /** Build 2.3: Recognizable miniature Rome: Total War World Wonder silhouettes on the map. */
  drawWonderSilhouette(ctx, id, wx, wy, s, fallback) {
    ctx.fillStyle = '#1b1204'; ctx.strokeStyle = '#1b1204'; ctx.lineWidth = 1.1;
    const w = (id || '').toLowerCase();
    if (/pyramid/.test(w)) {
      ctx.beginPath(); ctx.moveTo(wx, wy - s * 0.72); ctx.lineTo(wx + s * 0.78, wy + s * 0.58); ctx.lineTo(wx - s * 0.78, wy + s * 0.58); ctx.closePath(); ctx.fill();
    } else if (/lighthouse|pharos/.test(w)) {
      ctx.fillRect(wx - s * 0.28, wy - s * 0.45, s * 0.56, s * 1.05);
      ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.arc(wx, wy - s * 0.55, s * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (/eiffel|spire|tower/.test(w)) {
      ctx.beginPath(); ctx.moveTo(wx, wy - s * 0.85); ctx.lineTo(wx + s * 0.55, wy + s * 0.65); ctx.lineTo(wx + s * 0.22, wy + s * 0.65); ctx.lineTo(wx, wy + s * 0.2); ctx.lineTo(wx - s * 0.22, wy + s * 0.65); ctx.lineTo(wx - s * 0.55, wy + s * 0.65); ctx.closePath(); ctx.fill();
    } else if (/colosseum|parthenon|library|palace|wisdom/.test(w)) {
      ctx.fillRect(wx - s * 0.7, wy - s * 0.25, s * 1.4, s * 0.8);
      ctx.beginPath(); ctx.moveTo(wx - s * 0.8, wy - s * 0.25); ctx.lineTo(wx, wy - s * 0.72); ctx.lineTo(wx + s * 0.8, wy - s * 0.25); ctx.closePath(); ctx.fill();
    } else if (/hagia|taj|dom|gardens|petra/.test(w)) {
      ctx.beginPath(); ctx.arc(wx, wy + s * 0.1, s * 0.58, Math.PI, 0); ctx.lineTo(wx + s * 0.58, wy + s * 0.58); ctx.lineTo(wx - s * 0.58, wy + s * 0.58); ctx.closePath(); ctx.fill();
    } else if (/wall|canal/.test(w)) {
      ctx.fillRect(wx - s * 0.75, wy - s * 0.1, s * 1.5, s * 0.65);
      ctx.fillRect(wx - s * 0.7, wy - s * 0.48, s * 0.35, s * 0.4);
      ctx.fillRect(wx + s * 0.35, wy - s * 0.48, s * 0.35, s * 0.4);
    } else {
      ctx.fillText(fallback, wx, wy + 0.5);
    }
  }
    /** Build 1.9: Living zoomed-in map — city sprawl, visible buildings/improvements, Planetary Shield Domes & Orbital Blockades. */
  drawCityImprovements(ctx, p, city, terrState, st, r, geo = null) {
    const cx = p.x, cy = p.y - 7;
    const blds = city.buildings || [];
    const has = (id) => blds.includes(id);
    const z = this.cam.z;
    ctx.save();
    // Planetary Shield Dome (visible even at medium zoom z >= 1.8!)
    if (has('shield_generator') && (city.shieldDisabledUntil || 0) <= (st.turn || 0)) {
      const sr = Math.max(11, r + 7);
      const grad = ctx.createRadialGradient(cx - 2, cy - 2, 2, cx, cy, sr);
      grad.addColorStop(0, 'rgba(130, 230, 255, 0.08)');
      grad.addColorStop(0.75, 'rgba(72, 202, 255, 0.24)');
      grad.addColorStop(1, 'rgba(125, 226, 255, 0.65)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#7de2ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Orbital Sector Blockade ring
    if (terrState && (terrState.orbitalBlockadeUntil || 0) > (st.turn || 0)) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#ff5a52';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, r + 11, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    const impAlpha = sm(3.0, 4.4, z);
    if (impAlpha <= 0.02) { ctx.restore(); return; }
    ctx.globalAlpha *= impAlpha;
    const sc = Math.min(1.65, 0.78 + (z - 3.0) * 0.11);
    // 1. Expanding urban rooftop sprawl scaled by city.level (1..5)
    const blocks = Math.min(10, (city.level || 1) * 2);
    for (let i = 0; i < blocks; i++) {
      const ang = (i / blocks) * Math.PI * 2 + 0.35;
      const dist = (r + 3.5 + (i % 2) * 2.8) * sc;
      const bx = cx + Math.cos(ang) * dist, by = cy + Math.sin(ang) * dist;
      const bw = (2.6 + (i % 2)) * sc, bh = (2.2 + ((i + 1) % 2)) * sc;
      const cid = (terrState?.cultureId || '').toLowerCase();
      ctx.strokeStyle = 'rgba(20,14,6,.78)'; ctx.lineWidth = 0.7;
      if (has('arcology')) {
        ctx.fillStyle = '#7de2ff';
        ctx.beginPath(); ctx.moveTo(bx, by - bh); ctx.lineTo(bx + bw * 0.7, by + bh * 0.6); ctx.lineTo(bx - bw * 0.7, by + bh * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (/east_asian|sinitic/.test(cid)) {
        // Swept crimson-and-gold Pagoda roof
        ctx.fillStyle = i % 2 ? '#b8322a' : '#d6a94a';
        ctx.beginPath(); ctx.moveTo(bx, by - bh * 0.8); ctx.lineTo(bx + bw * 0.85, by + bh * 0.45); ctx.lineTo(bx - bw * 0.85, by + bh * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (/nile|levantine|berber|iranian|anatolian|mesopotamian|indic/.test(cid)) {
        // Ivory-and-gold Dome & Pavilion
        ctx.fillStyle = i % 2 ? '#efe2c0' : '#d8b45c';
        ctx.beginPath(); ctx.arc(bx, by, bw * 0.52, Math.PI, 0); ctx.lineTo(bx + bw * 0.52, by + bh * 0.5); ctx.lineTo(bx - bw * 0.52, by + bh * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (/mesoamerican|andean/.test(cid)) {
        // Stepped Stone Pyramid
        ctx.fillStyle = '#b9a684';
        ctx.fillRect(bx - bw * 0.65, by, bw * 1.3, bh * 0.55);
        ctx.fillRect(bx - bw * 0.4, by - bh * 0.45, bw * 0.8, bh * 0.45);
        ctx.strokeRect(bx - bw * 0.65, by, bw * 1.3, bh * 0.55);
      } else if (/italic|aegean|iberian/.test(cid)) {
        // Mediterranean Terracotta & Marble
        ctx.fillStyle = i % 2 ? '#c96242' : '#efe7d5';
        ctx.fillRect(bx - bw / 2, by - bh / 2, bw, bh); ctx.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
      } else {
        // Timber & Stone Keeps
        ctx.fillStyle = i % 2 ? '#9c7c4e' : '#7a756c';
        ctx.fillRect(bx - bw / 2, by - bh / 2, bw, bh); ctx.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
      }
    }
    // Star fort / Castle bastions
    if (has('star_fort') || has('fortified_line')) {
      const fr = (r + 5.5) * sc;
      ctx.strokeStyle = '#f2cf7e'; ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 === 0 ? fr : fr * 0.78;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
    }
    // 2. Distinct terrain improvements orbiting the city
    const imps = [];
    if (has('granary') || has('irrigation_works') || has('mill')) imps.push('farm');
    if (has('lumber_camp')) imps.push('lumber');
    if (has('quarry')) imps.push('quarry');
    if (has('harbor') || has('fishing_huts')) imps.push('harbor');
    if (has('barracks') || has('proving_grounds') || has('war_college')) imps.push('barracks');
    if (has('temple') || has('cathedral') || has('monastery') || has('shrine')) imps.push('temple');
    if (has('factory') || has('refinery') || has('power_grid') || has('nuclear_plant') || has('fusion_reactor')) imps.push('industry');
    if (has('radar_station')) imps.push('radar');
    if (has('launch_complex')) imps.push('launch');
    if (has('arcology')) imps.push('arcology');

    const pathAngles = [];
    if (geo?.adj) {
      for (const nid of geo.adj) {
        const L = roadLine(geo.id, nid);
        if (L && L.pts.length >= 2) {
          const pt = L.pts[0][0] === geo.lx && L.pts[0][1] === geo.ly ? L.pts[1] : L.pts[L.pts.length - 2];
          const sp2 = this.toScreenFlat(pt[0], pt[1]);
          pathAngles.push(Math.atan2(sp2.y - cy, sp2.x - cx));
        }
      }
    }
    const ringR = (r + 13.5) * sc;
    const useSprites = z >= 5.2;
    imps.forEach((kind, i) => {
      const ang = pathAngles.length && i < pathAngles.length
        ? pathAngles[i] + (i % 2 ? 0.24 : -0.24)
        : (i / Math.max(1, imps.length)) * Math.PI * 2 - 0.6;
      const ix = cx + Math.cos(ang) * ringR, iy = cy + Math.sin(ang) * ringR;
      if (useSprites) {
        const spr = getMapBldgImage(IMP_ASSET[kind]);
        if (spr) {
          const sr = Math.min(8.5, 5.2 * sc);
          ctx.save();
          ctx.beginPath(); ctx.arc(ix, iy, sr, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(spr, ix - sr, iy - sr, sr * 2, sr * 2);
          ctx.restore();
          ctx.strokeStyle = 'rgba(246,227,161,.85)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(ix, iy, sr, 0, Math.PI * 2); ctx.stroke();
          return;
        }
      }
      if (kind === 'farm') {
        ctx.fillStyle = '#d4b24c'; ctx.strokeStyle = '#6e5618'; ctx.lineWidth = 0.7;
        ctx.fillRect(ix - 4.5, iy - 3, 9, 6); ctx.strokeRect(ix - 4.5, iy - 3, 9, 6);
        ctx.strokeStyle = '#9c7c22'; ctx.beginPath(); ctx.moveTo(ix - 4, iy); ctx.lineTo(ix + 4, iy); ctx.stroke();
      } else if (kind === 'lumber') {
        ctx.fillStyle = '#5c3f1e'; ctx.strokeStyle = '#241709'; ctx.lineWidth = 0.7;
        ctx.fillRect(ix - 3.5, iy - 2.5, 7, 5); ctx.strokeRect(ix - 3.5, iy - 2.5, 7, 5);
      } else if (kind === 'quarry') {
        ctx.fillStyle = '#9aa1a8'; ctx.strokeStyle = '#3c4248'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(ix, iy, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (kind === 'harbor') {
        ctx.fillStyle = '#4aa3df'; ctx.strokeStyle = '#e6c26b'; ctx.lineWidth = 1;
        ctx.fillRect(ix - 4, iy - 2, 8, 4); ctx.strokeRect(ix - 4, iy - 2, 8, 4);
      } else if (kind === 'barracks') {
        ctx.fillStyle = '#a82c2c'; ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 0.9;
        ctx.fillRect(ix - 3.5, iy - 3.5, 7, 7); ctx.strokeRect(ix - 3.5, iy - 3.5, 7, 7);
      } else if (kind === 'temple') {
        ctx.fillStyle = '#f5eedc'; ctx.strokeStyle = '#c89e43'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.arc(ix, iy, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (kind === 'industry') {
        ctx.fillStyle = has('fusion_reactor') ? '#56d8ff' : '#4a525e';
        ctx.strokeStyle = '#d8ccb4'; ctx.lineWidth = 0.8;
        ctx.fillRect(ix - 4, iy - 3, 8, 6); ctx.strokeRect(ix - 4, iy - 3, 8, 6);
        ctx.fillStyle = 'rgba(220,225,235,.55)';
        ctx.beginPath(); ctx.arc(ix + 2, iy - 5, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'radar') {
        ctx.strokeStyle = '#65e0ff'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(ix, iy, 4.5, -0.9, 0.9); ctx.stroke();
        ctx.fillStyle = '#65e0ff'; ctx.beginPath(); ctx.arc(ix, iy, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'launch') {
        ctx.fillStyle = '#eef4ff'; ctx.strokeStyle = '#f0a23a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ix, iy - 6); ctx.lineTo(ix + 3, iy + 4); ctx.lineTo(ix - 3, iy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (kind === 'arcology') {
        ctx.fillStyle = '#9ef0ff'; ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ix, iy - 7); ctx.lineTo(ix + 4, iy + 3); ctx.lineTo(ix - 4, iy + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    });
    // Build 2.2: Visible Field Fortifications (Trenches, Pillboxes, Bridgeheads, Watchtowers, AA, Orbital Bunkers)
    const fw = terrState?.fieldWorks;
    if (fw) {
      if (fw.trenches > 0) {
        // Zigzag WWII-style trench earthworks & pillboxes along the city's outer ring!
        const trR = (r + 8.5) * sc;
        ctx.strokeStyle = '#5c4628'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const rr = trR + (i % 2 === 0 ? 2.4 : -2.4);
          const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.strokeStyle = '#c8b48a'; ctx.lineWidth = 0.9; ctx.stroke();
        // Pillbox bunkers for Lv 2-3 trenches
        for (let b = 0; b < fw.trenches; b++) {
          const a = b * 2.1 + 0.5;
          ctx.fillStyle = '#7e848c'; ctx.strokeStyle = '#1f2328'; ctx.lineWidth = 0.8;
          ctx.fillRect(cx + Math.cos(a) * trR - 2.5, cy + Math.sin(a) * trR - 2.5, 5, 5);
          ctx.strokeRect(cx + Math.cos(a) * trR - 2.5, cy + Math.sin(a) * trR - 2.5, 5, 5);
        }
      }
      if (fw.bridge_fort) {
        ctx.fillStyle = '#b4a58a'; ctx.strokeStyle = '#2a2216'; ctx.lineWidth = 1;
        ctx.fillRect(cx - r - 11, cy + 4, 9, 4); ctx.strokeRect(cx - r - 11, cy + 4, 9, 4);
      }
      if (fw.watchtower) {
        ctx.fillStyle = '#8b5e34'; ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 0.8;
        ctx.fillRect(cx + r + 8, cy + 4, 4, 7); ctx.strokeRect(cx + r + 8, cy + 4, 4, 7);
      }
      if (fw.aa_nest) {
        ctx.strokeStyle = '#f0c75a'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(cx - r - 8, cy - 8, 3.5, 0, Math.PI * 2); ctx.stroke();
      }
      if (fw.laser_bunker) {
        ctx.fillStyle = '#2d3b4e'; ctx.strokeStyle = '#65e0ff'; ctx.lineWidth = 1.1;
        ctx.fillRect(cx + r + 6, cy - 9, 6, 6); ctx.strokeRect(cx + r + 6, cy - 9, 6, 6);
      }
    }
    ctx.restore();
  }
  /** Build 4.0.1: Baked into baseLayer during draw() — static mines/quarries/irrigation & frontline clash beams. */
  drawStaticImprovementsAndClashes(ctx, vis) {
    const st = this.state; if (!st) return;
    if (this.cam.z >= 3.2) {
      const alpha = sm(3.2, 4.4, this.cam.z);
      ctx.save(); ctx.globalAlpha = alpha;
      for (const g of vis) {
        const t = st.territories[g.id]; if (!t?.owner || !this.isVisible(g.id)) continue;
        const bldgs = st.cities?.[g.id]?.buildings;
        if (!bldgs?.length) continue;
        const sp = this.toScreenFlat(g.lx, g.ly);
        if (sp.x < -40 || sp.x > this.CW + 40 || sp.y < -40 || sp.y > this.CH + 40) continue;
        const hasOil = bldgs.includes('oil_derrick') || bldgs.includes('refinery');
        if (!hasOil && (bldgs.includes('mine') || bldgs.includes('quarry'))) {
          const mx = sp.x + 13, my = sp.y + 8;
          ctx.fillStyle = bldgs.includes('mine') ? '#4a3a2a' : '#d6d0c4';
          ctx.fillRect(mx - 4, my - 2, 8, 5);
          ctx.fillStyle = '#18181b'; ctx.beginPath(); ctx.arc(mx, my + 3, 2.4, Math.PI, 0); ctx.fill();
        }
        if (bldgs.includes('irrigation_works') || bldgs.includes('mill')) {
          ctx.strokeStyle = 'rgba(130, 210, 95, 0.7)'; ctx.lineWidth = 1.1;
          for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.moveTo(sp.x - 16, sp.y + 7 + r * 2.2); ctx.lineTo(sp.x - 7, sp.y + 7 + r * 2.2); ctx.stroke(); }
        }
      }
      ctx.restore();
    }
    const fieldArmies = Object.values(st.armies || {}).filter(a => a.territoryId && !isZone(a.territoryId) && this.isVisible(a.territoryId));
    for (let i = 0; i < fieldArmies.length; i++) {
      const a1 = fieldArmies[i], adj = TERR_ADJ.get(a1.territoryId) || [];
      for (let j = i + 1; j < fieldArmies.length; j++) {
        const a2 = fieldArmies[j]; if (a2.owner === a1.owner) continue;
        if (a2.territoryId !== a1.territoryId && !adj.includes(a2.territoryId)) continue;
        const rk = [a1.owner, a2.owner].sort().join('|');
        if (st.diplomacy?.[rk]?.status !== 'war') continue;
        const g1 = pointOf(a1.territoryId), g2 = pointOf(a2.territoryId); if (!g1 || !g2) continue;
        const p1 = this.toScreenFlat(g1.x, g1.y), p2 = this.toScreenFlat(g2.x, g2.y);
        const c1 = st.civilizations[a1.owner]?.color, c2 = st.civilizations[a2.owner]?.color;
        ctx.save();
        const grad = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
        grad.addColorStop(0, c1 ? `hsl(${c1.h},${c1.s}%,${c1.l}%)` : '#f87171');
        grad.addColorStop(1, c2 ? `hsl(${c2.h},${c2.s}%,${c2.l}%)` : '#60a5fa');
        ctx.strokeStyle = grad; ctx.lineWidth = 2.4; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.restore();
      }
    }
  }
  /** Build 4.0.2: Pre-filter all visible animated objects (fleets, roads, sea trade, air wings, city VFX) once per draw() so 25 FPS frames do ZERO world scans. */
  rebuildAnimCaches(vis) {
    const st = this.state;
    const roadSegs = [], animNodes = [], animFleets = [], animAirCities = [], animTradeRoutes = [];
    if (st) {
      const z = this.cam.z, wantRoads = z >= 3.2 && ['political', 'terrain', 'trade'].includes(this.mode);
      const wantDerrickRadar = z >= 3.2, wantFactory = z >= 4.2, wantAir = z >= 3.6;
      let planeBudget = 22;
      for (const g of vis) {
        if (!this.isVisible(g.id)) continue;
        const t = st.territories[g.id]; if (!t?.owner) continue;
        const sp = this.toScreenFlat(g.lx, g.ly);
        const onScreen = sp.x >= -45 && sp.x <= this.CW + 45 && sp.y >= -45 && sp.y <= this.CH + 45;
        if (wantRoads && t.roads > 0 && roadSegs.length < 26 && sp.x >= -80 && sp.x <= this.CW + 80 && sp.y >= -80 && sp.y <= this.CH + 80) {
          for (const n of g.adj) {
            if (n <= g.id || roadSegs.length >= 26) continue;
            const nt = st.territories[n]; if (!nt?.owner || !(nt.roads > 0)) continue;
            const L = roadLine(g.id, n); if (!L || L.ferry || L.pts.length < 2) continue;
            roadSegs.push({ pts: L.pts, isRail: t.roads >= 2 && nt.roads >= 2, seed: (hashStr(g.id + n) % 100) / 100 });
          }
        }
        if (!onScreen) continue;
        const city = st.cities?.[g.id], bldgs = city?.buildings || [], fw = t.fieldWorks || {};
        const oil = wantDerrickRadar && (bldgs.includes('oil_derrick') || bldgs.includes('refinery'));
        const radar = wantDerrickRadar && (bldgs.includes('radar_station') ? 'radar' : fw.aa_nest ? 'aa' : null);
        const siege = !!city?.siege, ruins = !!city?.ruins;
        const factory = wantFactory && !ruins && !siege && bldgs.some(b => b === 'factory' || b === 'refinery' || b === 'war_foundry');
        if (oil || radar || siege || ruins || factory) {
          animNodes.push({ x: sp.x, y: sp.y, oil, radar, siege, ruins, factory, seed: (hashStr(g.id) % 100) / 100 });
        }
        if (wantAir && planeBudget > 0 && city?.garrison) {
          let airN = 0;
          for (const [u, k] of Object.entries(city.garrison)) if (k > 0 && UNIT_BY_ID[u]?.air) airN += k;
          if (airN > 0) {
            const civ = st.civilizations[t.owner];
            if (civ) {
              const wings = Math.min(2, airN, planeBudget);
              animAirCities.push({ x: sp.x, y: sp.y, wings, owner: t.owner, civ, hash: hashStr(g.id) });
              planeBudget -= wings;
            }
          }
        }
      }
      for (const a of Object.values(st.armies || {})) {
        if (!isFleetA(a) || !this.isVisible(a.territoryId)) continue;
        const g = pointOf(a.territoryId); if (!g) continue;
        const p = this.toScreenFlat(g.x, g.y);
        if (p.x >= -30 && p.x <= this.CW + 30 && p.y >= -30 && p.y <= this.CH + 30) animFleets.push({ x: p.x, y: p.y });
      }
      if (z >= 2.4 && st.trade?.routes) {
        for (const r of Object.values(st.trade.routes)) {
          if (animTradeRoutes.length >= 14 || r.cut || r.kind !== 'sea' || !r.path || r.path.length < 2) continue;
          const pts = r.path.map(id => pointOf(id)).filter(Boolean);
          if (pts.length >= 2) animTradeRoutes.push({ pts, seed: (hashStr(r.a + r.b) % 100) / 100 });
        }
      }
    }
    this._animRoadSegs = roadSegs;
    this._animNodes = animNodes;
    this._animFleets = animFleets;
    this._animAirCities = animAirCities;
    this._animTradeRoutes = animTradeRoutes;
  }
  /** Render active animated on-map VFX (derricks, radar sweeps, siege/ruin/factory smoke, order chevrons, orbital beams). */
  drawVfx(ctx) {
    const now = performance.now();
    if (this._animNodes?.length) {
      this._hasLivingMotion = true;
      ctx.save();
      for (const nd of this._animNodes) {
        if (nd.oil) {
          const ox = nd.x + 14, oy = nd.y + 8, bob = Math.sin(now * 0.005) * 2.2;
          ctx.strokeStyle = '#222'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(ox - 4, oy + 4); ctx.lineTo(ox, oy - 6); ctx.lineTo(ox + 4, oy + 4); ctx.moveTo(ox - 5, oy - 3 + bob); ctx.lineTo(ox + 5, oy - 3 - bob); ctx.stroke();
        }
        if (nd.radar) {
          const rx = nd.x - 14, ry = nd.y - 8, ang = (now * 0.003) % (Math.PI * 2);
          ctx.strokeStyle = nd.radar === 'radar' ? '#5ce1ff' : '#f59e0b'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(rx, ry, 4.5, ang, ang + 1.1); ctx.stroke();
          ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(rx, ry, 1.5, 0, Math.PI * 2); ctx.fill();
        }
        const ph = ((now * 0.0011) + nd.seed) % 1;
        if (nd.siege) {
          ctx.beginPath(); ctx.arc(nd.x + Math.sin(now * 0.004) * 3, nd.y - 6 - ph * 18, 4 + ph * 8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(120, 125, 135, ${(1 - ph) * 0.48})`; ctx.fill();
          ctx.beginPath(); ctx.arc(nd.x, nd.y - 3, 2.6 + Math.sin(now * 0.012) * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 118, 42, 0.88)'; ctx.fill();
        } else if (nd.ruins) {
          ctx.beginPath(); ctx.arc(nd.x + Math.sin(now * 0.0025 + nd.x) * 2.5, nd.y - 7 - ph * 12, 2.2 + ph * 4.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(85, 80, 75, ${(1 - ph) * 0.35})`; ctx.fill();
        } else if (nd.factory) {
          ctx.beginPath(); ctx.arc(nd.x + 5 + ph * 6, nd.y - 12 - ph * 11, 1.8 + ph * 3.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(215, 222, 232, ${(1 - ph) * 0.32})`; ctx.fill();
        }
      }
      ctx.restore();
    }
    for (const o of this.pending || []) {
      if (o.type !== 'army_move' || !o.armyId || !o.targetId) continue;
      const ar = this.state?.armies?.[o.armyId]; if (!ar) continue;
      const g1 = pointOf(ar.territoryId), g2 = pointOf(o.targetId);
      if (!g1 || !g2) continue;
      const p1 = this.toScreenFlat(g1.x, g1.y), p2 = this.toScreenFlat(g2.x, g2.y);
      const isAtk = o.stance === 'attack' || o.stance === 'raid';
      this._hasLivingMotion = true;
      const ph = (now * 0.0011) % 1;
      const cx = p1.x + (p2.x - p1.x) * ph, cy = p1.y + (p2.y - p1.y) * ph;
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.strokeStyle = isAtk ? 'rgba(255, 92, 92, 0.92)' : 'rgba(96, 178, 255, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(2, 0); ctx.lineTo(-4, 4); ctx.stroke();
      ctx.restore();
    }
    if (!this.vfx || !this.vfx.length) return;
    const keep = [];
    ctx.save();
    for (const fx of this.vfx) {
      const k = (now - fx.t0) / fx.dur;
      if (k >= 1) continue;
      keep.push(fx);
      const g = pointOf(fx.territoryId); if (!g) continue;
      const p = this.toScreenFlat(g.x, g.y);
      const alpha = Math.max(0, 1 - k);
      if (fx.kind === 'turbolaser') {
        // Descending green-gold orbital beam + shockwave
        const beamA = k < 0.45 ? 1 : Math.max(0, 1 - (k - 0.45) / 0.55);
        ctx.strokeStyle = `rgba(110, 255, 165, ${beamA * 0.9})`;
        ctx.lineWidth = 7 * (1 - k * 0.5);
        ctx.beginPath(); ctx.moveTo(p.x - 18, Math.max(0, p.y - 260)); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 250, 220, ${beamA})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(p.x - 18, Math.max(0, p.y - 260)); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 196, 80, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8 + k * 42, 0, Math.PI * 2); ctx.stroke();
      } else if (fx.kind === 'ion_cannon') {
        // Electric cyan orbital bolt + double EMP shockwave
        ctx.strokeStyle = `rgba(85, 220, 255, ${alpha})`;
        ctx.lineWidth = 5 * (1 - k * 0.4);
        ctx.beginPath(); ctx.moveTo(p.x + 14, Math.max(0, p.y - 260)); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 10 + k * 52, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 4 + k * 28, 0, Math.PI * 2); ctx.stroke();
      } else if (fx.kind === 'orbital_drop') {
        // 5 glowing drop-pod streaks slamming from orbit
        for (let i = 0; i < 5; i++) {
          const ox = (i - 2) * 8, oy = (i % 2) * 6 - 3;
          const prog = Math.min(1, k * 1.6);
          const sx = p.x + ox - 55 * (1 - prog), sy = p.y + oy - 140 * (1 - prog);
          ctx.strokeStyle = `rgba(255, 215, 120, ${alpha})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(sx - 12, sy - 28); ctx.lineTo(sx, sy); ctx.stroke();
        }
        if (k > 0.45) {
          const rk = (k - 0.45) / 0.55;
          ctx.strokeStyle = `rgba(255, 232, 165, ${1 - rk})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(p.x, p.y, 6 + rk * 34, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (fx.kind === 'artillery' && fx.fromTid) {
        const gf = pointOf(fx.fromTid);
        if (gf) {
          const pf = this.toScreenFlat(gf.x, gf.y);
          const mx = (pf.x + p.x) / 2, my = Math.min(pf.y, p.y) - 42;
          ctx.strokeStyle = `rgba(255, 185, 70, ${alpha * 0.9})`; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(pf.x, pf.y); ctx.quadraticCurveTo(mx, my, p.x, p.y); ctx.stroke();
          ctx.setLineDash([]);
          if (k > 0.5) {
            const ek = (k - 0.5) / 0.5;
            ctx.strokeStyle = `rgba(255, 110, 50, ${1 - ek})`; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(p.x, p.y, 5 + ek * 28, 0, Math.PI * 2); ctx.stroke();
          }
        }
      } else if (fx.kind === 'clash') {
        const era = this.state?.calendar?.eraId || 'ancient';
        const isFuture = era === 'future' || era === 'modern';
        const isGun = era === 'renaissance' || era === 'industrial';
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + k * 2.4;
          const dist = 6 + k * 24;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(ang) * dist * 0.35, p.y + Math.sin(ang) * dist * 0.35);
          ctx.lineTo(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist);
          ctx.strokeStyle = isFuture ? `rgba(92, 225, 255, ${alpha})` : isGun ? `rgba(255, 165, 65, ${alpha})` : `rgba(255, 232, 145, ${alpha})`;
          ctx.lineWidth = isFuture ? 2.4 : 1.9;
          ctx.stroke();
        }
        if (isGun) {
          ctx.beginPath(); ctx.arc(p.x, p.y - k * 14, 6 + k * 15, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(190, 195, 205, ${alpha * 0.42})`; ctx.fill();
        }
      } else if (fx.kind === 'upgrade') {
        for (let i = 0; i < 3; i++) {
          const dy = -k * 26 - i * 6;
          ctx.beginPath();
          ctx.moveTo(p.x - 8, p.y + dy + 4); ctx.lineTo(p.x, p.y + dy - 4); ctx.lineTo(p.x + 8, p.y + dy + 4);
          ctx.strokeStyle = `rgba(255, 212, 71, ${alpha})`; ctx.lineWidth = 2.4; ctx.stroke();
        }
      } else {
        const col = fx.kind === 'war' ? `rgba(240, 82, 74, ${alpha})` : `rgba(246, 206, 98, ${alpha})`;
        ctx.strokeStyle = col;
        ctx.lineWidth = fx.kind === 'war' ? 3.5 : 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8 + k * 44, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
    this.vfx = keep;
  }
  /** Rome: Total War style permanent crossed-swords monuments for Legendary & Heroic victories. */
  drawHistoricBattles(ctx) {
    const st = this.state; this.battleMarkers = [];
    const list = st?.historicBattles;
    if (!list || !list.length) return;
    const z = this.cam.z;
    const seenTerr = new Map();
    ctx.save();
    for (const b of list) {
      if (!this.isExplored(b.territoryId)) continue;
      const g = pointOf(b.territoryId); if (!g) continue;
      const idx = seenTerr.get(b.territoryId) || 0;
      seenTerr.set(b.territoryId, idx + 1);
      const p = this.toScreenFlat(g.x, g.y);
      const x = p.x - 14 - idx * 14, y = p.y + 13;
      if (x < -24 || x > this.CW + 24 || y < -24 || y > this.CH + 24) continue;
      const heroic = b.winRank === 'heroic';
      const r = heroic ? 9.5 : 8;
      // Soft dark halo
      ctx.fillStyle = 'rgba(10,8,6,.72)';
      ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.fill();
      // Burnished gold/bronze monument disc
      const grad = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, r);
      grad.addColorStop(0, heroic ? '#fff1a8' : '#f2cf7e');
      grad.addColorStop(1, heroic ? '#b87d14' : '#85531a');
      ctx.fillStyle = grad;
      ctx.strokeStyle = heroic ? '#fff6cc' : '#f0c75a';
      ctx.lineWidth = heroic ? 1.8 : 1.3;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Crossed swords glyph
      ctx.fillStyle = '#1b1104';
      ctx.font = `900 ${heroic ? 11 : 10}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚔', x, y + 0.5);
      // Year sub-label when zoomed in
      if (z >= 2.8 && b.year) {
        ctx.font = '700 8px system-ui, sans-serif';
        ctx.fillStyle = '#f6e3a1';
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.lineWidth = 2.4;
        ctx.strokeText(b.year, x, y + r + 7);
        ctx.fillText(b.year, x, y + r + 7);
      }
      this.battleMarkers.push({ x, y, r, battleId: b.id });
    }
    ctx.restore();
  }
  /** Last-known positions of armies that have gone out of sight: faded, dashed, fading further with age. */
  drawSightings(ctx) {
    const st = this.state, reps = this.intel?.lastKnownArmies; if (!st || !reps) return;
    const tag = { small: 'S', moderate: 'M', large: 'L', massive: 'XL' };
    ctx.save(); ctx.setLineDash([3, 3]); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 9px system-ui, sans-serif';
    for (const r of Object.values(reps)) {
      if (r.turn >= st.turn || this.isVisible(r.territoryId)) continue;
      const g = pointOf(r.territoryId); if (!g) continue; const p = this.toScreenFlat(g.x, g.y);
      if (p.x < -20 || p.x > this.CW + 20 || p.y < -20 || p.y > this.CH + 20) continue;
      const x = p.x + 10, y = p.y - 10;
      ctx.globalAlpha = Math.max(0.22, 0.7 - (st.turn - r.turn) * 0.04);
      ctx.fillStyle = 'rgba(70,78,88,.85)'; ctx.strokeStyle = '#d6dce2'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eef1f4'; ctx.fillText(tag[r.strength] || '?', x, y + 0.5);
    }
    ctx.restore();
  }
  /** Route an order along the real march (roads, rivers, sea lanes); cached per turn. */
  routeOf(civId, from, to, stance, fleet) {
    const key = `${this.state.turn}|${civId}|${from}|${to}|${stance}|${fleet ? 1 : 0}`;
    this.routes ??= new Map();
    if (!this.routes.has(key)) {
      if (this.routes.size > 400) this.routes.clear();
      let p = null; try { p = fleet ? findFleetPath(this.state, civId, from, to) : findPath(this.state, civId, from, to, stance); } catch { p = null; }
      this.routes.set(key, p && p.length > 1 ? (p[0] === from ? p : [from, ...p]) : [from, to]);
    }
    return this.routes.get(key);
  }
  /** Movement arrows (CEO directive): blue for moves and defence, red for attacks and raids.
   *  Your standing orders (dashed), orders you are giving (solid), and enemy armies marching on your land (red, thin). */
  drawArrows(ctx) {
    const st = this.state; if (!st) return;
    const pid = st.playerCivilizationId; const arrows = [];
    const atWarWith = (o) => st.diplomacy[[pid, o].sort().join('|')]?.status === 'war';
    for (const a of Object.values(st.armies)) {
      if (!a.order?.targetId) continue;
      if (a.owner === pid) arrows.push({ army: a, from: a.territoryId, to: a.order.targetId, stance: a.order.stance, faint: true });
      else if (atWarWith(a.owner) && this.isVisible(a.territoryId)) {
        // enemy marches you can see: toward your land or from next to it
        const tgtMine = st.territories[a.order.targetId]?.owner === pid;
        const near = (TERR_ADJ.get(a.territoryId) || []).some(n => st.territories[n]?.owner === pid) || st.territories[a.territoryId]?.owner === pid;
        if (tgtMine || near) arrows.push({ army: a, from: a.territoryId, to: a.order.targetId, stance: 'attack', enemy: true });
      }
    }
    for (const o of this.pending) if (o.type === 'army_move' && st.armies[o.armyId]) arrows.push({ army: st.armies[o.armyId], from: st.armies[o.armyId].territoryId, to: o.targetId, stance: o.stance });
    if (this.preview) arrows.push(this.preview);
    for (const ar of arrows) {
      const fleet = ar.army && Object.keys(ar.army.units).length && Object.keys(ar.army.units).every(u => UNIT_BY_ID[u]?.naval);
      const path = ar.path || (ar.army ? this.routeOf(ar.army.owner, ar.from, ar.to, ar.stance, fleet) : [ar.from, ar.to]);
      const pts = followRoads(path, pointOf).map(g => this.toScreenFlat(g.x, g.y));   // marches follow the road paths
      if (pts.length < 2) continue;
      const red = ar.stance === 'attack' || ar.stance === 'raid';
      const col = red ? (ar.enemy ? 'rgba(235,60,50,.75)' : '#e0483c') : '#4d9bff';
      const w = ar.enemy ? 2.5 : 4;
      // smooth the route through midpoints
      const trace = () => { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length - 1; i++) { const m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }; ctx.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y); } ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash(ar.faint ? [8, 6] : ar.enemy ? [4, 5] : []);
      ctx.strokeStyle = 'rgba(10,8,6,.55)'; ctx.lineWidth = w + 3; trace(); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = w; trace(); ctx.stroke(); ctx.setLineDash([]);
      const b = pts[pts.length - 1], a2 = pts[pts.length - 2];
      const ang = Math.atan2(b.y - a2.y, b.x - a2.x), L = ar.enemy ? 11 : 15;
      ctx.beginPath(); ctx.moveTo(b.x + 2 * Math.cos(ang), b.y + 2 * Math.sin(ang)); ctx.lineTo(b.x - L * Math.cos(ang - 0.5), b.y - L * Math.sin(ang - 0.5)); ctx.lineTo(b.x - L * Math.cos(ang + 0.5), b.y - L * Math.sin(ang + 0.5)); ctx.closePath();
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(10,8,6,.6)'; ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
      if (ar.stance === 'raid' && !ar.enemy) { ctx.fillStyle = '#fff'; ctx.font = '700 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('RAID', (pts[0].x + b.x) / 2, (pts[0].y + b.y) / 2 - 6); }
    }
  }
}

const ERA_IDX = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, modern: 6, future: 7 };
const TERR_ADJ = new Map(TERRITORIES.map(t => [t.id, t.adj || []]));
function hashStr(s) { let h = 0; for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) | 0; return Math.abs(h); }
function hex(h) { if (h.startsWith('#')) return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; return null; }
function mix(a, b, t) {
  const A = hex(a) || parseColor(a), B = hex(b) || parseColor(b);
  if (!A || !B) return a;
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
const colorCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
const colorCache = new Map();
function parseColor(c) {
  if (colorCache.has(c)) return colorCache.get(c);
  colorCtx.fillStyle = '#000'; colorCtx.fillStyle = c; const v = colorCtx.fillStyle;
  const out = hex(v) || (v.match(/\d+/g) || []).slice(0, 3).map(Number);
  colorCache.set(c, out); return out;
}
const SP = 4.2;
export { UNIT_BY_ID };
