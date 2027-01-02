import { damageText } from '../sim/strike_damage.js';
import { bindMapInput } from './map_input.js';
/**
 * World map view: Canvas 2D renderer with on-demand redraw.
 * - Political / terrain / population / culture / military / resources map modes
 * - Nation borders from shared territory edges (computed once at load)
 * - Tap assist: tiny territories are picked by nearest label point; ambiguous taps return candidates
 * - Terrain layer: baked hillshade/snow/forest relief and real rivers; zoomed in, raised land edges and a gentle CSS tilt.
 *   Picking inverts the tilt exactly, so taps land where the eye expects.
 */
import { townNameIn } from '../data/interwar.js';
import { lookOf } from './era_look.js';
import { joinBorder, smoothLine, trenchRuns, badgePlace } from './front_lines.js';
import { frontArrows, thrusts, drawThrust, planLabel } from './battle_plans.js';
import { drawScene, drawAmbient, SCENE_LIFE } from './order_scenes.js';
import { drawSwords } from './emblems.js';
import { isDroneGroup, droneMissionOf } from '../sim/air_command.js';
import { isAirGroup } from '../sim/effects.js';
import { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } from '../data/active_map.js';

/** Canonical horizontal wrap helpers; map_data.js remains untouched. */
export function wrapMapX(x) {
  if (!Number.isFinite(x)) return 0;
  return ((x % MAP_WIDTH) + MAP_WIDTH) % MAP_WIDTH;
}
export function wrapMapDeltaX(from, to) {
  let delta = wrapMapX(to) - wrapMapX(from);
  if (delta > MAP_WIDTH / 2) delta -= MAP_WIDTH;
  if (delta < -MAP_WIDTH / 2) delta += MAP_WIDTH;
  return delta;
}
export function wrapOffsetsForViewport(x0, x1) {
  const offsets = [0];
  if (x0 < 0) offsets.push(-MAP_WIDTH);
  if (x1 > MAP_WIDTH) offsets.push(MAP_WIDTH);
  return offsets;
}
import { UNIT_BY_ID } from '../data/rules.js';
import { SEA_ZONES } from '../data/active_map.js';
import { isZone, pointOf, withCanals } from '../sim/sea.js';
import { CANALS } from '../data/canals.js';
import { canalState, canalProgress } from '../sim/canals.js';
import { findPath, findFleetPath } from '../sim/orders.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { mapInfo } from './map_info.js';
import { hasActivePlanetaryShield } from '../sim/galactic_war.js';
import { ERA_INDEX, onSpriteLoad, drawMedallion, sprite, RING, armySprite, fleetSprite, citySprite, siegeCampSprite, improvementSprites, aircraftSprite, flightSprite, bridgeSprite, resourceNodeSprite, futureSprite, drawRoadPaths, LOD, sprAlpha } from './map_sprites.js';
const TERR_BY = new Map(TERRITORIES.map(t => [t.id, t])); const terrOf = (id) => TERR_BY.get(id);
import { FAITH_BY_ID } from '../data/faiths.js';
import { armySupplyStatus } from '../sim/war_depth.js';
import { wonderAtTerritory } from '../sim/wonders.js';   // merged from Release 1.0
import { isEncircled } from '../sim/military_xp.js';   // merged from Release 1.0
import { riverPoints } from '../data/rivers.js';
import { RIVERS, SCENERY, TERRAIN_FILES, IS_ISLES } from '../data/active_map.js';
import { roadLine, followRoads } from '../sim/roadnet.js';
import { townSites } from '../sim/towns.js';
import { townArtImages } from './map_sprites.js';
import { townWidth, townCrop } from './town_art.js';
import { depthSprite, drawDepthSprite, cropSprite, beginDepthFrame, depthPending } from './sprite_depth.js';
import { drawAirPatrols } from './air_patrols.js';
import { drawSiteBase, drawAirDefence } from './air_defence_fx.js';
import { weaponArt, warmWeapons } from './weapon_art.js';
import { drawShot, drawRangeDisc, impactAt, warmShots, MAX_SHOTS } from './bombard_fx.js';
import { fieldWorkTier } from '../sim/field_works.js';
import { CITY_DOT_ZOOM, CITY_MODEL_ZOOM, spriteZoomFactor, CITY_DOT_COLORS, cityMiniatureWidth, cityDotRadius, layoutCityMarkers } from './city_visuals.js';
import { SPRITE_STANDARDS, isPhase8Sprite, cityFootprint, townFootprint, improvementFootprint } from './phase8_sprite_manifest.js';
import { TerrainGL, PASS } from './terrain_gl.js';
import { getFogPattern, getOccupationPattern, drawSelectionRing, drawEraVignette } from './map_polish.js';
import { MapVFXEngine, selectWarfareEffects } from './map_vfx.js';
import { drawFooting, footing, groundOf } from './sprite_ground.js';
import { drawMarkerOutline } from './sprite_depth.js';
import { armyMarkerWidth } from './army_formations.js';
import { flagSvg, portraitArt } from './art.js';
const commanderCache=new Map();
const mapFlagCache=new Map(), DOT_FLAG_ZOOM=4.6;
// Keep decoded flags bounded without dropping active downloads.
function trimMapFlags(){for(const [k,v] of mapFlagCache){if(mapFlagCache.size<=512)break;if(v.pic||v.failed)mapFlagCache.delete(k);}} // below this only capitals and the selected city fly a flag
import { cityStatuses, armyStatuses } from './map_status.js';
import { LANDMARKS } from '../data/landmarks.js';
/* painted terrain (Core Build 0.16): one shared WebGL painter; a plain relief image only if WebGL is missing */
let TERRAIN = null, SHADE_IMG = null, shadeReady = false;
const terrainListeners = new Set();
function terrain() {
  if (TERRAIN || typeof document === 'undefined') return TERRAIN;
  TERRAIN = new TerrainGL(() => terrainListeners.forEach(f => f()));
  if (!TERRAIN.gl && typeof Image !== 'undefined') { SHADE_IMG = new Image(); SHADE_IMG.onload = () => { shadeReady = true; terrainListeners.forEach(f => f()); }; SHADE_IMG.src = new URL('../data/' + TERRAIN_FILES[0], import.meta.url).href; }
  return TERRAIN;
}
/* rivers (0.16): real courses, laid on territory borders where the river is the border; each piece is split into
   chunks so it can widen from source to mouth */
const SCENERY_PATH = SCENERY && typeof Path2D !== 'undefined' ? new Path2D(SCENERY) : null;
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
/* bridges (0.32 map package): where a road's line crosses a river, found once per road and cached */
const RIVER_LINES = RIVERS.map(r => { const q = riverPoints(r); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { q, x0, y0, x1, y1 }; });
const BRIDGES = new Map();
function bridgesOf(key, pts) {
  if (BRIDGES.has(key)) return BRIDGES.get(key);
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const [x, y] of pts) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  const out = [];
  for (const R of RIVER_LINES) {
    if (R.x1 < bx0 || R.x0 > bx1 || R.y1 < by0 || R.y0 > by1) continue;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      for (let j = 1; j < R.q.length; j++) {
        const [cx, cy] = R.q[j - 1], [dx, dy] = R.q[j];
        const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!den) continue;
        const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { const x = ax + t * (bx - ax), y = ay + t * (by - ay); if (!out.some(p => Math.hypot(p.x - x, p.y - y) < 3)) out.push({ x, y, a: Math.atan2(by - ay, bx - ax) }); }
      }
    }
  }
  BRIDGES.set(key, out);
  return out;
}
/** A bridge drawn along its road: timber, then stone, then steel. */
function drawRoadBridge(ctx, x, y, angle, length, k, era) {
  const [deck, rail, tie] = era >= 5 ? ['#59636b', '#aebac2', '#38424a'] : era >= 2 ? ['#a89c86', '#dccfb4', '#6f6553'] : ['#7d5c37', '#b98f5c', '#4a3520'], half = 2.3 * k + length * 0.045, l = length / 2;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.lineCap = 'butt';
  ctx.fillStyle = 'rgba(8,14,20,.4)'; ctx.fillRect(-l, -half + 1.4, length, half * 2 + 0.6);
  ctx.fillStyle = tie; ctx.fillRect(-l - 1.2, -half - 0.9, 2.6, half * 2 + 1.8); ctx.fillRect(l - 1.4, -half - 0.9, 2.6, half * 2 + 1.8);
  ctx.fillStyle = deck; ctx.fillRect(-l, -half, length, half * 2);
  ctx.strokeStyle = tie; ctx.lineWidth = 0.6; ctx.beginPath(); for (let q = -l + 2; q < l - 0.5; q += era >= 5 ? 3.4 : 2.4) { ctx.moveTo(q, -half); ctx.lineTo(era >= 5 ? q + 1.6 : q, half); } ctx.stroke();
  ctx.strokeStyle = rail; ctx.lineWidth = Math.max(0.8, half * 0.3); ctx.beginPath(); ctx.moveTo(-l, -half); ctx.lineTo(l, -half); ctx.moveTo(-l, half); ctx.lineTo(l, half); ctx.stroke();
  ctx.restore();
}
/** Zurich and Zürich are one name: a city's own suburb does not repeat it. */
const plainName = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();
function starPath(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; if (i) ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
/** Where a coastal land's fleet lies at anchor: the closest open water to its city, with the direction out to sea. */
const HARBOURS = new Map();
let harbourPick = null;
function harbourOf(g) {
  if (HARBOURS.has(g.id)) return HARBOURS.get(g.id);
  harbourPick ??= document.createElement('canvas').getContext('2d');
  const land = (x, y) => (GEO.grid.get(Math.floor(wrapMapX(x) / GEO.CELL) * 1000 + Math.floor(y / GEO.CELL)) || []).some(q => harbourPick.isPointInPath(q.path, wrapMapX(x), y));
  let best = null; const step = Math.max(0.6, g.inner * 0.1);
  for (let i = 0; i < 40; i++) {
    const ux = Math.cos(i * Math.PI / 20), uy = Math.sin(i * Math.PI / 20);
    for (let r = g.inner * 0.4; r < g.inner * 5 && (!best || r < best.r); r += step) {
      if (land(g.lx + ux * r, g.ly + uy * r)) continue;
      if (!land(g.lx + ux * (r + step * 3), g.ly + uy * (r + step * 3)) && !land(g.lx + ux * (r + step * 6), g.ly + uy * (r + step * 6))) best = { r, x: wrapMapX(g.lx + ux * r), y: g.ly + uy * r, ux, uy };
      break;
    }
  }
  HARBOURS.set(g.id, best); return best;
}
/* sea zones (Gemini Order 3): drawn faintly, picked when a fleet is being ordered */
const ZGEO = SEA_ZONES.map(z => { const n = z.d.match(/-?\d+(?:\.\d+)?/g).map(Number); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return { id: z.id, kind: z.kind, d: z.d, path: null, x0, y0, x1, y1 }; });
const isFleetA = (a) => { const active = Object.entries(a.units || {}).filter(([, n]) => n > 0); return active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval); };

const SEA = '#16304a', SEA_DEEP = '#0f2438', UNOWNED = '#8f8a7c', DARK = '#39414e';
// terrain-mode tile colours when zoomed out (the painted terrain takes over as you zoom in)
const TERRAIN_COL = { plains: '#9aae5c', woodland: '#4a7438', jungle: '#1f6b5a', mountains: '#8f877a', desert: '#d8bf82', arctic: '#e6edf2' };
const PERSPECTIVE = 1400, MAX_TILT = 28, RISE = 2.4;
/** Deepest zoom (0.31: was 22). The painted terrain keeps adding detail as you go in. */
const MAX_ZOOM = 60;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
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
  // HOE-MAP-BETA-01: map_data.js is one planar partition (tools/map_geometry_repair.py), so neighbours share the very
  // same vertices along their common border and every shared edge matches exactly by endpoint. The old tolerance
  // pairing (EDGE_TOL 3) is gone: it paired coastlines across narrow straits (Messina, Gibraltar) with the far shore,
  // which hid coasts inside one nation and drew national borders across open water.
  // Where one land draws a border as one long edge and its neighbour draws the same line in several pieces (Virginia and
  // North Carolina), the pieces are matched here, so the line is an inland border and not a "coast" through the country.
  const alone = new Map(); for (const [key, e] of edgeOwner) if (e.length === 5 && Math.hypot(e[2] - e[0], e[3] - e[1]) > 1) { if (!alone.has(e[4])) alone.set(e[4], []); alone.get(e[4]).push([key, e]); }
  const onLine = (x, y, [ax, ay, bx, by]) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), k = ((x - ax) * dx + (y - ay) * dy) / (L * L); return k > -.001 && k < 1.001 && Math.abs((x - ax) * dy - (y - ay) * dx) / L < .15; };
  for (const [id, own] of alone) for (const [key, long] of own) {
    if (Math.hypot(long[2] - long[0], long[3] - long[1]) < 8) continue;
    for (const other of byId.get(id).adj) {
      const pieces = (alone.get(other) || []).filter(([, e]) => e.length === 5 && onLine(e[0], e[1], long) && onLine(e[2], e[3], long));
      if (pieces.length > 1) { for (const [, e] of pieces) e.push(id); edgeOwner.delete(key); }
    }
  }
  const edges = [];
  for (const e of edgeOwner.values()) {
    const [ax, ay, bx, by, t1, t2 = null] = e;
    edges.push(e.length > 5 ? e : [ax, ay, bx, by, t1, null]);
    byId.get(t1).edges.push([ax, ay, bx, by, t2]);
    if (t2) byId.get(t2).edges.push([ax, ay, bx, by, t1]);
  }
  // spatial grid for picking
  const CELL = 30, grid = new Map();
  for (const g of list) for (let cx = Math.floor(g.x0 / CELL); cx <= Math.floor(g.x1 / CELL); cx++) for (let cy = Math.floor(g.y0 / CELL); cy <= Math.floor(g.y1 / CELL); cy++) {
    const k = cx * 1000 + cy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(g);
  }
  const rank = new Map(list.map((g, i) => [g.id, i]));
  return { list, byId, grid, CELL, rank, edges };
})();
export const geometry = GEO;

/** National borders from current ownership (HOE-MAP-BETA-01). Every unique edge is looked at once:
 *  - an edge between two lands of the same owner is internal and never becomes a national border;
 *  - an edge between two different owners (or an owner and unclaimed land) is an international border, listed once;
 *  - an owned coast is that owner's outline.
 *  Returns, per owner, the edges that outline its realm (each side gets its own copy for its inner colour band) and one
 *  shared list of the dividing lines, so the dark line between two countries is drawn once, never doubled. */
export function nationBorderModel(ownerOf, edges = GEO.edges) {
  const byOwner = new Map(), dividers = [];
  const add = (o, e) => { let L = byOwner.get(o); if (!L) byOwner.set(o, L = []); L.push(e); };
  for (const e of edges) {
    const a = ownerOf(e[4]) || null, b = e[5] ? ownerOf(e[5]) || null : null;
    if (a === b && e[5]) continue;            // inside one realm, or between two unclaimed lands
    if (!a && !b) continue;                   // unclaimed coast
    if (a) add(a, e);
    if (b) add(b, e);
    dividers.push(e);
  }
  return { byOwner, dividers };
}

/** The part of the national borders that is in view, as paths: per realm the lands that touch its border and their outline. */
export function bordersInView({ byOwner, dividers }, vis, ownerOf, newPath = () => new Path2D()) {
  const seen = new Set(vis.map(g => g.id)), inView = e => seen.has(e[4]) || seen.has(e[5]), realms = new Map();
  const trace = (path, [ax, ay, bx, by]) => { path.moveTo(ax, ay); path.lineTo(bx, by); };
  for (const [o, list] of byOwner) {
    let r = null; const lands = new Set();
    for (const e of list) for (const id of [e[4], e[5]]) if (id && seen.has(id) && ownerOf(id) === o) { r ??= { edge: newPath(), land: newPath() }; if (!lands.has(id)) { lands.add(id); r.land.addPath(GEO.byId.get(id).path); } trace(r.edge, e); }
    if (r) realms.set(o, r);
  }
  const line = newPath(); for (const e of dividers) if (inView(e)) trace(line, e);
  return { realms, line };
}

/** Viewport query over the shared geometry grid; preserves canonical draw order. */
export function visibleGeometry(x0, x1, y0, y1) {
  const { grid, CELL, list, rank } = GEO;
  const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
  const cy0 = Math.floor(y0 / CELL), cy1 = Math.floor(y1 / CELL);
  const cellCount = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
  // At world scale a direct 814-item scan is cheaper than walking a mostly empty grid.
  if (cellCount > list.length * 0.5) return list.filter(g => g.x1 >= x0 && g.x0 <= x1 && g.y1 >= y0 && g.y0 <= y1);
  const candidates = new Set();
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
    for (const g of grid.get(cx * 1000 + cy) || []) candidates.add(g);
  }
  return [...candidates]
    .filter(g => g.x1 >= x0 && g.x0 <= x1 && g.y1 >= y0 && g.y0 <= y1)
    .sort((a, b) => rank.get(a.id) - rank.get(b.id));
}

const droneSprite = () => weaponArt('weapons/drone_armed');
const rndOf = id => { let h = 5; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 100) / 100; };
/** A missile site: a ramp with a rocket (Industrial), a launcher truck (Modern), a silo with its lid open (from Space Flight). */
function drawLaunchSite(ctx, x, y, k, tier) {
  const art = weaponArt(`weapons/${['site_ramp', 'site_truck', 'site_silo'][tier] || 'site_silo'}`);
  if (art) { ctx.save(); ctx.fillStyle = 'rgba(16,12,8,.38)'; ctx.beginPath(); ctx.ellipse(x + k, y + 2.6 * k, 11 * k, 4.2 * k, 0, 0, Math.PI * 2); ctx.fill(); const w = 25 * k; ctx.drawImage(art, x - w / 2, y + 4.5 * k - w * (tier === 1 ? .82 : .95), w, w); ctx.restore(); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(16,12,8,.38)'; ctx.beginPath(); ctx.ellipse(1.5, 2.4, 11, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = tier ? '#7c8385' : '#8a7a5c'; ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#33322b'; ctx.lineWidth = .7; ctx.stroke();
  if (tier === 2) { ctx.fillStyle = '#17191b'; ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 2.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ece9df'; ctx.fillRect(-1.6, -5, 3.2, 5.4); ctx.fillStyle = '#c8452f'; ctx.beginPath(); ctx.moveTo(-1.6, -5); ctx.lineTo(0, -8.6); ctx.lineTo(1.6, -5); ctx.fill(); ctx.fillStyle = '#e0b23c'; ctx.fillRect(4.6, -4.4, 1.3, 4.6); }
  else { ctx.save(); ctx.rotate(tier ? -.75 : -.62); ctx.fillStyle = '#2c2d28'; ctx.fillRect(-7, .6, 15, 1.6); ctx.fillStyle = '#e9e5d6'; ctx.fillRect(-6, -2, 12, 2.6); ctx.fillStyle = '#c8452f'; ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(9.6, -.7); ctx.lineTo(6, .6); ctx.fill(); ctx.fillRect(-6, -3.2, 2, 5); ctx.restore(); if (tier) { ctx.fillStyle = '#56603f'; ctx.fillRect(-7, -.6, 11, 3); ctx.fillStyle = '#20211d'; for (const w of [-5, -1, 3]) { ctx.beginPath(); ctx.arc(w, 2.8, 1.3, 0, Math.PI * 2); ctx.fill(); } } }
  ctx.restore();
}
/** Pixels painted beyond each side of the screen while the finished picture slides under the finger. */
const GLIDE_SPARE = 72;
/** Where a picture drawn from one camera belongs under another, and whether it still covers the whole screen. */
export function glideOf(drawn, cam, scale, W, H) {
  const k = scale / drawn.s, dx = wrapMapDeltaX(cam.x, drawn.x) * scale, dy = (drawn.y - cam.y) * scale;
  const covers = k < 1.5 && k > 0.6 && (W / 2 + drawn.ox) * k >= W / 2 + Math.abs(dx) - .5 && (H / 2 + drawn.oy) * k >= H / 2 + dy - .5 && (H / 2 + drawn.ob) * k >= H / 2 - dy - .5;
  return { k, dx, dy, covers };
}
/** Keep exact vector paths and sprite resolution; reduce only procedural terrain pixels
 * while moving on a device that has already demonstrated slow full paints. */
export function terrainGestureScale(base,width,height,interactive){
 if(!interactive)return base;
 return Math.min(base,.5,Math.sqrt(140000/Math.max(1,width*height)));
}
/** Invert the projection of the actual painted frame, not an unpainted target camera. */
export function flatScreenPoint(sx,sy,W,H,tilt){
 const a=tilt*Math.PI/180;if(a<=0)return {x:sx,y:sy};
 const Otx=W/2,Oty=H*.9,P=PERSPECTIVE;
 const v=P*(sy-Oty)/(P*Math.cos(a)+(sy-Oty)*Math.sin(a)),k=P/(P-v*Math.sin(a));
 return {x:Otx+(sx-Otx)/k,y:Oty+v};
}
export function paintedPickPoint(drawn,glide,sx,sy){
 const p=flatScreenPoint(sx,sy,drawn.W,drawn.H,drawn.tilt||0),k=glide?.k||1;
 const x=(p.x-drawn.W/2-(glide?.dx||0))/k,y=(p.y-drawn.H/2-(glide?.dy||0))/k;
 return {flat:{x:x+drawn.W/2+drawn.ox,y:y+drawn.H/2+drawn.oy},
  world:{x:wrapMapX(drawn.x+x/drawn.s),y:drawn.y+y/drawn.s},scale:drawn.s*k};
}
export class MapView {
  /** Stop the render loop and release observers/listeners (call when leaving a campaign). */
  destroy() {
    this.dead = true; this.cancelCameraAnimation(); this.mapInput?.destroy(); this.armyGroupCache = null; this.landPathCache = null; this.fogPathCache=null; this.occupationCache=null; this.borderCache=null;this.anchorCache=null;this.displayGlide=null; if (this.raf !== null) cancelAnimationFrame(this.raf); this.raf = null; this.ro?.disconnect();
    for (const [tgt, ev, fn] of this.envHandlers || []) tgt.removeEventListener(ev, fn);
    for(const entry of this.flagCache?.values()||[])entry.owners?.delete(this);
    for(const entry of mapFlagCache.values())entry.owners?.delete(this);
    this.flagCache?.clear();
    this.envHandlers = []; this.offSpriteLoad?.(); this.offSpriteLoad = null; terrainListeners.delete(this.onTerrain); this.host.replaceChildren?.();
  }
  constructor(host, { onTap, onArmyTap, onBattleTap, onZoomChange, onCityOpen, isTargeting, onBeforeTap, onShot } = {}) {
    this.host = host; this.onShot = onShot;
    this.wrap = document.createElement('div'); this.wrap.className = 'map-wrap';
    this.canvas = document.createElement('canvas'); this.canvas.className = 'map-canvas';
    this.fog = document.createElement('div'); this.fog.className = 'map-fog';
    // 0.35: a second canvas over the map for what moves (combat, smoke, marching orders, trade, selection, pop-ups):
    // it redraws on its own, so the map itself is only repainted when it changes
    this.fxc = document.createElement('canvas'); this.fxc.className = 'map-canvas map-fx'; this.fxc.style.pointerEvents = 'none';
    this.wrap.append(this.canvas, this.fxc); host.append(this.wrap, this.fog);
    this.ctx = this.canvas.getContext('2d'); this.fx = this.fxc.getContext('2d');
    this.vfx = new MapVFXEngine(); this.fxMode = 'full'; this.fxFlows = []; this.fxAmbient = []; this.fxRoutes = []; this.fxSieges = []; this.fxBattles = []; this.fxShields = []; this.fxWarfare = []; this.fxFlags=[]; this.fxAirPatrols = []; this.fxGuns = []; this.selPos = null;
    this.fxQueue = []; this.battleUntil = 0; this.lastTurn = null; this.statusCache = new Map(); this.flagCache = new Map();
    this.pick = document.createElement('canvas').getContext('2d');
    for (const g of GEO.list) g.path = new Path2D(g.d);
    for (const z of ZGEO) z.path = new Path2D(z.d);
    this.zonePick = false;
    this.onTerrain = () => this.artArrived(); terrainListeners.add(this.onTerrain); terrain();
    this.offSpriteLoad = onSpriteLoad(() => this.artArrived());
    this.cam = { x: 1000, y: 260, z: 1.2 };
    this.mode = 'political';
    this.state = null; this.pending = []; this.intel = null; this.visSet = null; this.expSet = null;
    this.selected = null; this.selectedArmy = null; this.highlight = null; this.soft = null; this.good = null; this.dimOthers = false;
    this.preview = null; // {from, path, color}
    this.campaignPreview = null;
    this.onTap = onTap; this.onBeforeTap=onBeforeTap; this.onCityOpen = onCityOpen; this.isTargeting = isTargeting; this.cityFocus = null; this.onArmyTap = onArmyTap; this.onBattleTap = onBattleTap; this.onZoomChange = onZoomChange;
    this.battleMarkers = []; this.activeBattleMarkers = []; this.basicCounters = false;   // Release 1.0: historic battle markers, basic counters option
    this.dirty = true; this.badges = []; this.hits = []; this.raf = null; this.lastFx = 0;
    this.paintSamples=[];this.frameSamples=[];this.coverageRepaints=0;this.terrainPasses=0;this.terrainPixels=0;this.gestureTerrainPaints=0;this.canvasResizes=0;
    this.pop = document.createElement('div'); this.pop.className = 'map-pop'; this.pop.hidden = true; host.append(this.pop);
    for (const ev of ['pointerdown', 'pointerup', 'wheel']) this.pop.addEventListener(ev, e => e.stopPropagation());
    this.tiltOn = true;
    this.resize(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    // Android WebView can drop the canvas when the app is backgrounded (v0.896 camera fix): re-measure on return
    this.envHandlers = [];
    for (const ev of ['pageshow', 'visibilitychange', 'orientationchange']) { const tgt = ev === 'visibilitychange' ? document : window; const fn = () => requestAnimationFrame(() => requestAnimationFrame(() => this.resize())); tgt.addEventListener(ev, fn); this.envHandlers.push([tgt, ev, fn]); }
    this.bindInput();
    this.scheduleFrame();
  }
  covered() { return !!this.host.parentElement?.querySelector('.sheet.page.open'); }
  scheduleFrame() {
    if (this.dead || this.raf !== null) return;
    this.raf = requestAnimationFrame(t => {
      if (this.dead) { this.raf = null; return; }
      this.mapInput?.flush();
      this.raf = null;
      if(this.lastScheduledFrame!=null){this.frameSamples.push(t-this.lastScheduledFrame);if(this.frameSamples.length>240)this.frameSamples.shift();}
      this.lastScheduledFrame=t;
      if (this.handDraw) { this.noteDrawCost(t - this.handDraw); this.handDraw = 0; }
      // marching armies and new plans are part of the painting: on a slow device they move in fewer, larger steps
      const due=!this.slowDraw||t-(this.paintedAt||0)>Math.min(500,2.5*(this.drawCost||0));
      if((this.planBorn||this.digBorn)&&due)this.dirty=true;
      if(this.marchAnimations?.size){for(const [id,m] of this.marchAnimations)if(t>=m.end||!this.fxOn())this.marchAnimations.delete(id);if(due||!this.marchAnimations.size)this.dirty=true;}
      // a full page lies over the map: nothing behind it needs painting until it closes
      if (this.covered()) { if (this.fxDirty || this.dirty || this.animating(t)) { this.lastFx = 0; clearTimeout(this.coverWait); this.coverWait = setTimeout(() => this.scheduleFrame(), 180); } this.lastScheduledFrame = null; return; }
      if (this.gliding && !this.dirty) this.glideFrame(t);
      if (this.dirty) { this.dirty = false; this.paintedAt = t; if (this.gliding || this.marchAnimations?.size) this.handDraw = t; beginDepthFrame(6); const paintStart=performance.now(); this.draw(); const paintMs=performance.now()-paintStart;this.paintSamples.push(paintMs);if(paintMs>27&&!this.slowDraw)this.noteDrawCost(paintMs);if(this.paintSamples.length>240)this.paintSamples.shift(); this.fxDirty = true; if (depthPending() && !(this.gliding && this.slowDraw)) this.dirty = true; }
      // Keep the main map asleep when static; only moving effects request another frame.
      const moving = this.animating(t);
      if (!this.glided && (this.fxDirty || (moving && t - this.lastFx > (this.fxAirPatrols?.length && !this.slowDraw ? 15 : 32)))) {   // aircraft move at 60 fps for smoothness
        const dt = this.lastFx ? Math.min(0.1, (t - this.lastFx) / 1000) : 0.016;
        this.lastFx = t; this.fxDirty = false; this.drawFx(dt, t);
      }
      if (this.dirty || this.gliding || this.fxDirty || this.animating(t) || this.marchAnimations?.size || this.planBorn || this.digBorn) this.scheduleFrame();else this.lastScheduledFrame=null;
    });
  }
  performanceSummary(){const stats=a=>{const v=[...a].sort((x,y)=>x-y);return {count:v.length,median:v[Math.floor((v.length-1)*.5)]??null,p95:v[Math.floor((v.length-1)*.95)]??null,max:v.at(-1)??null};};return {paintMs:stats(this.paintSamples),frameIntervalMs:stats(this.frameSamples),coverageRepaints:this.coverageRepaints,decodedFlags:mapFlagCache.size,terrainPasses:this.terrainPasses,terrainPixels:this.terrainPixels,gestureTerrainPaints:this.gestureTerrainPaints,canvasResizes:this.canvasResizes};}
  invalidate() { this.dirty = true; this.scheduleFrame(); }
  /**
   * The camera is moved by hand. A quick device repaints the map every frame as always. Where that is too slow, the
   * finished picture (drawn a little larger than the screen) slides and grows with the finger instead, and the map is
   * painted again only when its edge would show, when the zoom has changed much, or when the hand rests.
   */
  moveByHand() {
    this.cancelCameraAnimation();
    this.handStill = 0; this.handAt = performance.now(); this.gliding = true;
    if (!this.slowDraw || !this.drawn) this.dirty = true;
    this.scheduleFrame();
  }
  noteDrawCost(ms) {
    if (!(ms > 0)) return;
    ms = Math.min(ms, 400); this.drawCost = this.drawCost == null ? ms : this.drawCost * 0.6 + ms * 0.4;
    if (this.drawCost > 27) this.slowDraw = true; else if (this.drawCost < 18) this.slowDraw = false;
  }
  glideFrame(t) {
    if (++this.handStill > 3 && t - this.handAt > 160) { this.settle(); return; }
    const g = glideOf(this.drawn, this.cam, this.scale(), this.W, this.H);
    // Never slide a painted frame far enough to expose an unpainted viewport.
    // scheduleFrame paints immediately below, in the same animation callback.
    if (!g.covers) { this.coverageRepaints++; this.dirty = true; return; }
    this.glided = true;this.displayGlide=g;
    for (const c of [this.canvas, this.fxc]) { c.style.transformOrigin = `${this.W / 2 + this.ox}px ${this.H / 2 + this.oy}px`; c.style.transform = `translate(${g.dx.toFixed(2)}px,${g.dy.toFixed(2)}px) scale(${g.k.toFixed(4)})`; }
  }
  /** A picture finished loading: paint it in now, or when the hand rests. */
  artArrived() { if (!(this.gliding && this.slowDraw)) this.invalidate(); }
  /** The hand has let go: paint the map where it now stands. */
  settle() { if (!this.gliding) return; this.gliding = false; this.invalidate(); }
  invalidateFx() { this.fxDirty = true; this.scheduleFrame(); }
  resize() {
    const r = this.host.getBoundingClientRect();
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    // Resizing a canvas clears it. Defer allocation until the replacement is painted.
    if(!this.drawn)this.sizeCanvas(true);else this.resizePending=true;
    this.gliding=false;
    this.clamp(); this.invalidate();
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
    const pad = this.tiltPad(), spare = this.gliding && this.slowDraw, side = spare ? GLIDE_SPARE : 0;
    const ox = Math.max(pad.ox, side), oy = Math.max(pad.oy, side), ob = side;
    if (!force && ox === this.ox && oy === this.oy && ob === this.ob) return;
    this.canvasResizes=(this.canvasResizes||0)+1;
    this.ox = ox; this.oy = oy; this.ob = ob; this.CW = this.W + 2 * ox; this.CH = this.H + oy + ob;
    const c = this.canvas;
    c.width = Math.round(this.CW * this.dpr); c.height = Math.round(this.CH * this.dpr);
    c.style.width = this.CW + 'px'; c.style.height = this.CH + 'px'; c.style.left = -ox + 'px'; c.style.top = -oy + 'px';
    const f = this.fxc; if (f) { f.width = c.width; f.height = c.height; f.style.width = c.style.width; f.style.height = c.style.height; f.style.left = c.style.left; f.style.top = c.style.top; this.fxDirty = true; }
  }
  baseScale() { return Math.max(this.W / MAP_WIDTH, this.H / MAP_HEIGHT); }
  scale() { return this.baseScale() * this.cam.z; }
  clamp() {
    this.cam.z = Math.max(1, Math.min(MAX_ZOOM, this.cam.z));
    const s = this.scale(), hh = this.H / 2 / s;
    this.cam.x = wrapMapX(this.cam.x);
    this.cam.y = Math.max(Math.min(hh, MAP_HEIGHT / 2), Math.min(MAP_HEIGHT - hh, this.cam.y));
  }
  tilt() { return this.tiltOn ? MAX_TILT * sm(7, 13, this.cam.z) : 0; }
  invalidateKnowledgeCaches(){this.armyGroupCache=null;this.fogPathCache=null;this.occupationCache=null;this.borderKnowledgeDirty=true;this.anchorKnowledgeDirty=true;this.ownBattles=null;}
  setState(state, pending = []) {
    this.invalidateKnowledgeCaches();
    const prior=this.state;
    if(prior && state && state!==prior){
      if(state.turn!==prior.turn||!this.marchAnimations)this.marchAnimations=new Map();
      if(this.fxOn()){
        const start=performance.now();
        for(const a of Object.values(state.armies||{})){
          const old=prior.armies?.[a.id],path=a.lastMarchPath;
          if(a.owner!==state.playerCivilizationId||!old||!path||old.territoryId===a.territoryId||path[0]!==old.territoryId||path.at(-1)!==a.territoryId)continue;
          const pts=(isFleetA(a)?withCanals(path).map(pointOf).filter(Boolean):followRoads(path,pointOf));
          if(pts.length<2)continue;
          const lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+Math.hypot(wrapMapDeltaX(pts[i-1].x,pts[i].x),pts[i].y-pts[i-1].y));
          if(lengths.at(-1)>0)this.marchAnimations.set(a.id,{pts,lengths,start,end:start+(state.turn===prior.turn?1100+path.length*260:Math.min(1250,650+path.length*100))});
        }
      }
    }
    this.takeShots(state); this.bornPlans(prior, state);
    this.state = state; this.pending = pending;
    if(this.cityFocus&&(!state?.cities?.[this.cityFocus]||state?.territories?.[this.cityFocus]?.owner!==state?.playerCivilizationId))this.clearCityFocus(); if(state!==prior){this.statusCache = new Map();for(const entry of this.flagCache.values())entry.owners?.delete(this);this.flagCache = new Map();} this.invalidate();
    if (state && state.turn !== this.lastTurn) { const first = this.lastTurn == null; this.lastTurn = state.turn; if (!first) this.onNewTurn(state); }
  }
  /** Map effects: 'full' (animated) or 'minimal' (still; pop-ups only). Reduce Motion also keeps the map still. */
  setFxMode(mode) { this.fxMode = mode === 'minimal' ? 'minimal' : 'full'; this.vfx.setPerfMode(this.fxOn() ? 'full' : 'minimal'); this.invalidateFx(); }
  fxOn() { return this.fxMode === 'full' && !document.body.classList.contains('no-motion') && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; }
  /** The player's era: it sets the look of the fog, the selection ring and the vignette. */
  era() { const st = this.state; return lookOf(this.campaignPreview?.era || st?.civilizations[st.playerCivilizationId]?.eraId || 'ancient'); }
  lodTier() { const z = this.cam.z; return z < LOD.ARMY_SPRITE_START ? 'strategic' : z < LOD.CITY_SPRITE_START ? 'mid' : 'tactical'; }
  /** A new turn: this turn's battles flare for a moment; works finished and troops raised rise as pop-ups. */
  onNewTurn(st) {
    this.vfx.setPerfMode(this.fxOn() ? 'full' : 'minimal');
    this.battleUntil = performance.now() + 2600; this.gunsUntil = performance.now() + 9000;   // guns that fired this turn go on a little longer
    const pid = st.playerCivilizationId;
    for (const n of st.newsLog || []) {
      if (n.turn !== st.turn || !n.territoryId || !(n.civIds || []).includes(pid)) continue;
      const text = n.kind === 'built' ? '✓ ' + (n.text.match(/^(.+?) completed/)?.[1] ?? (/railway/.test(n.text) ? 'Railway' : /road/.test(n.text) ? 'Road' : 'Built'))
        : n.kind === 'recruited' ? '+ ' + (n.text.match(/^(.+?) ready/)?.[1] ?? 'Troops')
        : n.kind === 'settle' ? '✦ New city' : n.kind === 'upgrade' ? '▲ City grows' : n.kind === 'conquest' ? '⚑ City changes hands' : null;
      if (text || n.kind === 'air') this.fxQueue.push({ tid: n.territoryId, text: (text || '').slice(0, 32), color: n.kind === 'recruited' ? '#bfe3ff' : '#f6e3a1', development: ['built','settle','upgrade'].includes(n.kind), eventKind: n.kind === 'conquest' ? 'capture' : n.kind === 'air' ? 'air' : null });
    }
  }
  /** New bombardments in the state (state.bombardFire) become scenes on the effects layer. A loaded game replays none. */
  takeShots(state) {
    const key = q => [q.turn, q.seq??0, q.kind, q.from, q.target, q.owner].join('|'), list = state?.bombardFire || [], known = this.shotsSeen;
    if (!known || !this.state || this.state.playerCivilizationId !== state?.playerCivilizationId) { this.shotsSeen = new Set(list.map(key)); this.fxShots = []; return; }
    const fresh = list.filter(q => !known.has(key(q)) && (q.owner === state.playerCivilizationId || q.enemyId === state.playerCivilizationId || q.kind === 'nuclear' || (this.isVisible(q.target) && this.isVisible(q.from))));
    this.shotsSeen = new Set(list.map(key)); this.fxShots ??= [];
    const moving = this.fxOn(), age = q => ERA_INDEX[state.civilizations[q.owner]?.eraId] ?? 0, mine = q => q.owner === state.playerCivilizationId || q.enemyId === state.playerCivilizationId;
    const says = q => q.down ? '✕ Shot down · No damage' : (q.wide?'Off target · ':'')+(q.kind==='nuclear'?'☢ ':'')+damageText(q.damage,{compact:true});
    if (fresh.length) { warmShots(); warmWeapons(); }
    const begin = (q, i) => { const wait = moving ? .15 + i * .45 : 0; this.fxQueue.push({ tid: q.target, text: says(q), color: q.down || q.wide ? '#dfe7ea' : '#fff3df', at: performance.now() / 1000 + (moving ? wait + impactAt(q.kind) + .75 : 0), up: 58 }); this.onShot?.({ ...q, age: age(q), mine: mine(q), order: i }, wait, impactAt(q.kind), moving); return wait; };
    if (!moving) { fresh.slice(0, MAX_SHOTS).forEach(begin); this.invalidateFx(); return; }
    fresh.slice(0, MAX_SHOTS).forEach((q, i) => {if(q.kind==='orbital'){this.fxQueue.push({tid:q.target,text:says(q),color:'#fff3df',at:performance.now()/1000,up:58});return;}this.fxShots.push({ ...q, id: key(q), begin: () => begin(q, i), seed: (q.target.length * 7 + i * 13 + q.turn) % 97 + rndOf(q.target) });});
    this.fxShots = this.fxShots.slice(-MAX_SHOTS); if (fresh.length) this.invalidateFx();
  }
  /** Bring a shot into view: both ends on screen and far enough apart to follow. The map stays put if they already are. */
  watchShot(from, to) {
    const p = pointOf(from), t = pointOf(to); if (!p || !t) return;
    const a = this.toScreenFlat(p.x, p.y), b = this.toScreenFlat(t.x, t.y), inside = q => q.x > 40 && q.y > 90 && q.x < this.CW - 40 && q.y < this.CH - 90;
    if (inside(a) && inside(b) && Math.hypot(a.x - b.x, a.y - b.y) >= 110) return;
    const dx = wrapMapDeltaX(p.x, t.x), dy = t.y - p.y;
    this.cam.x = p.x + dx / 2; this.cam.y = p.y + dy / 2;
    this.cam.z = Math.max(1, Math.min(9, Math.min(this.W * .45 / Math.max(6, Math.abs(dx)), this.H * .38 / Math.max(6, Math.abs(dy))) / this.baseScale()));
    this.clamp(); this.invalidate();
  }
  /** A short scene where an order takes effect (order_scenes.js). Shown even with effects reduced: as one still frame. */
  playScene(kind, tid, { to = null, tone = '', delay = 0 } = {}) {
    if (!pointOf(tid)) return; const st = this.state, age = ERA_INDEX[st?.civilizations?.[st.playerCivilizationId]?.eraId] ?? 0;
    (this.fxScenes ??= []).push({ kind, tid, to, tone, age, seed: rndOf(tid) * 97, t0: performance.now() / 1000 + delay, color: st?.civilizations?.[st.playerCivilizationId] ? hsl(st.civilizations[st.playerCivilizationId].color) : '#b8342b' });
    this.fxScenes = this.fxScenes.slice(-6); this.invalidateFx();
  }
  /** A light over the land a task speaks of. */
  drawBeacon(g, t) {
    const p = pointOf(this.beacon); if (!p) return; const q = this.toScreenFlat(p.x, p.y), edge = 26, x = Math.max(edge, Math.min(this.CW - edge, q.x)), y = Math.max(70, Math.min(this.CH - 60, q.y)), off = x !== q.x || y !== q.y;
    g.save(); g.translate(x, y); if (off) { g.rotate(Math.atan2(q.y - y, q.x - x) - Math.PI / 2); } else for (let i = 0; i < 2; i++) { const v = (t * .55 + i * .5) % 1; g.globalAlpha = 1 - v; g.strokeStyle = '#ffd86b'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 10 + v * 32, (10 + v * 32) * .55, 0, 0, 7); g.stroke(); }
    g.globalAlpha = 1; const b = off ? 0 : -16 - Math.abs(Math.sin(t * 3)) * 8; g.beginPath(); g.moveTo(0, b + 12); g.lineTo(-11, b - 5); g.lineTo(-4.500, b - 5); g.lineTo(-4.500, b - 20); g.lineTo(4.500, b - 20); g.lineTo(4.500, b - 5); g.lineTo(11, b - 5); g.closePath(); g.fillStyle = '#ffd35a'; g.strokeStyle = '#3a2406'; g.lineWidth = 2; g.fill(); g.stroke(); g.restore();
  }
  drawScenes(g) {
    if (!this.fxScenes?.length) return; const now = performance.now() / 1000, still = !this.fxOn(); if (this.covered()) { for (const s of this.fxScenes) s.t0 = now + .25; return; } // a page covers the map: the scene waits
    const k = Math.max(.9, Math.min(2, 1.15 * spriteZoomFactor(this.cam.z)));
    this.fxScenes = this.fxScenes.filter(s => {
      const p = pointOf(s.tid), a = p && this.toScreenFlat(p.x, p.y), q = s.to && pointOf(s.to); if (!a) return false;
      const b = q && this.toScreenFlat(q.x, q.y); if (b) b.x = a.x + wrapMapDeltaX(p.x, q.x) * this.scale();
      const life = SCENE_LIFE[s.kind] || 2; if (still) { if (now - s.t0 > life) return false; drawScene(g, { ...s, x: a.x, y: a.y, b, k, t0: now - life * .55 }, now); return true; }
      return drawScene(g, { ...s, x: a.x, y: a.y, b, k }, now);
    });
    if (still && this.fxScenes.length) setTimeout(() => { if (!this.dead) this.invalidateFx(); }, 400);
  }
  /** Bring a place into view without changing the zoom more than needed. */
  watch(tid) { const p = pointOf(tid); if (!p) return; const a = this.toScreenFlat(p.x, p.y); if (a.x > 60 && a.y > 70 && a.x < this.CW - 60 && a.y < this.CH - 70) return; this.cam.x = p.x; this.cam.y = p.y; this.clamp(); this.invalidate(); }
  /** When a plan is new its arrows are drawn as if by hand. */
  bornPlans(prior, state) { const sig = s => Object.values(s?.fronts || {}).filter(f => f.owner === s.playerCivilizationId).map(f => f.id + f.stance + (f.objectiveId || '') + f.armies.join()).join('|') + Object.values(s?.armies || {}).filter(a => a.owner === s.playerCivilizationId && a.order).map(a => a.id + a.order.targetId + a.order.stance).join('|'); if (prior && sig(prior) !== sig(state)) this.planBorn = performance.now(); }
  planGrow() { if (!this.planBorn || !this.fxOn()) return 1; const u = (performance.now() - this.planBorn) / 750; if (u >= 1) { this.planBorn = 0; return 1; } return Math.max(.15, 1 - (1 - u) ** 3); }
  /** The scenes still running; positions follow the map as it moves. */
  drawShots(g) {
    if (!this.fxShots?.length) { this.shotsDrawn = undefined; return; }
    const now = performance.now() / 1000, gap = now - (this.shotsDrawn ?? now), k = Math.max(1.35, Math.min(2.5, 1.5 * spriteZoomFactor(this.cam.z)));
    this.shotsDrawn = now;
    this.fxShots = this.fxShots.filter(q => {
      // the scene and its sounds start with the first picture; after a stall it goes on where it was
      if (q.begin) { q.t0 = now + q.begin(); q.begin = null; } else if (gap > .5) q.t0 += gap - .5;
      const p = pointOf(q.from), t = pointOf(q.target); if (!p || !t) return false;
      const age = ERA_INDEX[this.state.civilizations[q.owner]?.eraId] ?? 0;
      const b = this.toScreenFlat(t.x, t.y), s0 = this.toScreenFlat(p.x, p.y), a = { x: b.x - wrapMapDeltaX(p.x, t.x) * this.scale(), y: s0.y };   // the short way round the world
      return drawShot(g, { kind: q.kind, seed: q.seed, a, b, k, jet: age >= 6, age, down: q.down, wide: q.wide, thinned: q.thinned, W: this.CW, H: this.CH }, now - q.t0);
    });
  }
  /** Something on the effects layer is moving (only in Full mode; pop-ups always finish). */
  animating(t) {
    if (this.vfx.active || this.fxQueue.length) return true;
    if (!this.fxOn()) return false;
    return !!(this.beacon || this.fxScenes?.length || this.fxAmbient?.length || this.fxShots?.length || this.fxFlows.length || this.fxRoutes.length || this.fxFlags.length || this.fxAirPatrols?.length || this.fxGuns?.length || this.selPos || this.fxSieges.length || ((this.fxBattles.length || this.fxWarfare.length) && t < this.battleUntil));
  }
  /** The effects layer, in the same screen space as the map's labels and armies. */
  drawFx(dt, t) {
    const g = this.fx, dpr = this.dpr; if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.fxc.width, this.fxc.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vp = { minX: 0, minY: 0, maxX: this.CW, maxY: this.CH }, lod = this.lodTier(), era = this.era(), on = this.fxOn();
    if (on) {
      for (const f of this.fxFlows) this.vfx.drawFlow(g, f.pts, f.col, f.w);
      for (const r of this.fxRoutes) this.vfx.drawRouteDots(g, r.pts, era, vp, 'mid', r.seed);
      this.fxT = (this.fxT || 0) + dt;
      // aircraft flying the air cover over fronts (air_patrols.js)
      let planes = [];
      if (this.fxAirPatrols?.length && lod !== 'strategic') {
        beginDepthFrame(3);
        const w = Math.max(16, Math.min(44, 17 * spriteZoomFactor(this.cam.z)));
        planes = drawAirPatrols(g, this.fxAirPatrols, t / 1000, w, (x, y) => this.vfx.spawnCombatCue(x, y, vp, lod, 'artillery'));
      }
      // anti-aircraft guns, missiles, lasers and orbital cannon follow and fire at enemy aircraft only
      if (this.fxGuns?.length) drawAirDefence(g, this.fxGuns, planes, t / 1000, { fresh: t < (this.gunsUntil || 0) });
      this.fxWarT=(this.fxWarT||0)+dt;
      if(this.fxWarT>.7 && t<this.battleUntil){
        this.fxWarT=0;
        for(const q of selectWarfareEffects(this.fxWarfare,vp,lod,6)){
          // the plain vector pass is only a stand-in: never fly it under painted aircraft already over that territory
          if(q.kind==='air'){ if(!q.tid||!this.fxAirPatrols?.some(a=>a.tid===q.tid)) this.vfx.spawnAirPass(q.x,q.y,vp,lod,q); }
          else if(q.kind==='shield') this.vfx.spawnHexShieldPulse(q.x,q.y,vp,lod);
          else this.vfx.spawnCombatCue(q.x,q.y,vp,lod,q.kind);
        }
      }
      if (this.fxT > 0.2) {
        this.fxT = 0;
        for (const q of this.fxSieges) this.vfx.spawnSiegeSmoke(q.x + (Math.random() - 0.5) * q.w * 0.5, q.y, vp, lod);
        if (t < this.battleUntil) for (const b of selectWarfareEffects(this.fxBattles,vp,lod,4)) {
          // News markers contain no attacker/defender positions. Never invent projectiles
          // or orbital strikes here; use the contact effect at the actual clash marker.
          this.vfx.spawnClash(b.x, b.y, b.era, vp, lod);
        }
        if (t < this.battleUntil) for (const q of this.fxShields) this.vfx.spawnHexShieldPulse(q.x, q.y, vp, lod);
      }
    }
    else if (this.fxGuns?.length) drawAirDefence(g, this.fxGuns, [], 0, { motion: false });
    for(const flag of this.fxFlags)this.drawCityFlag(g,flag,on?t*.004:null);
    if (on && this.fxAmbient?.length) drawAmbient(g, this.fxAmbient, t / 1000);
    this.drawScenes(g); if (this.beacon) this.drawBeacon(g, t / 1000);
    if (on) this.drawShots(g); else this.fxShots = [];
    // what each strike did, over the place it hit, the moment it hits
    const at = performance.now() / 1000, later = this.fxQueue.filter(q => q.at > at); if (later.length) this.fxQueue = this.fxQueue.filter(q => !(q.at > at));
    // pop-ups for this turn's works and recruits, over their cities
    while (this.fxQueue.length) { const q = this.fxQueue.shift(), pt = pointOf(q.tid); if (!pt) continue; const p = this.toScreenFlat(pt.x, pt.y); this.vfx.spawnPopup(p.x, p.y - (q.up || 18), q.text, q.color, vp); if (on && q.development) this.vfx.spawnDevelopment(p.x,p.y,vp,lod); if(on && q.eventKind) this.vfx.spawnCampaignEvent(p.x,p.y,q.eventKind,vp,lod); }
    if (later.length) this.fxQueue.push(...later);
    if (this.selPos) drawSelectionRing(g, this.selPos.x, this.selPos.y, this.selPos.r, era, { timeSec: this.vfx.timeSec, perfMode: on ? 'full' : 'minimal' });
    this.vfx.updateAndDraw(g, dt, vp, lod);
  }
  /** The nation's own flag over one of its cities, on a pole, stirring in the wind (still when motion is reduced).
   *  The cloth is drawn in narrow strips, each a little higher or lower, so the real design waves. */
  drawCityFlag(ctx,{x,y,flag,w,phase,dim,pole=7},time){
    const pic=flag?.pic,h=w*2/3,top=y-h-pole;
    ctx.save();if(dim)ctx.globalAlpha=.6;
    ctx.lineCap='round';ctx.strokeStyle='#1d1811';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x,y+2);ctx.lineTo(x,top-1.5);ctx.stroke();
    ctx.strokeStyle='#c9ad6a';ctx.lineWidth=1;ctx.stroke();
    if(pic){
      const n=time===null?1:Math.max(6,Math.round(w/2)),sw=w/n,at=i=>time===null?0:Math.sin(time+phase-i/n*4.2)*h*.085*(i/n);
      ctx.fillStyle='rgba(20,15,10,.92)';for(let i=0;i<n;i++)ctx.fillRect(x+i*sw-(i?0:.7),top-.8+at(i),sw+.7,h+1.6);
      ctx.imageSmoothingQuality='high';
      for(let i=0;i<n;i++)ctx.drawImage(pic,i*pic.width/n,0,pic.width/n,pic.height,x+i*sw,top+at(i),sw+.25,h);
    }
    ctx.restore();
  }
  /** Cached statuses of a city this draw (a new state clears them). */
  statusesOf(tid) {
    let v = this.statusCache.get(tid);
    if (!v) { const st = this.state; v = cityStatuses(st, tid, { mine: st.territories[tid]?.owner === st.playerCivilizationId }); this.statusCache.set(tid, v); }
    return v;
  }
  /** A status badge: its art in a small disc; tapping it explains it. */
  drawStatus(ctx, stt, x, y, size, tid) {
    const img = sprite('vfx_badges', 'any', stt.id); if (!img) return;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    this.hit(x, y, Math.max(8, size * 0.5), { kind: 'status', tid, img, status: stt });
  }
  setMode(m) { this.mode = m; this.invalidate(); }
  // Preview actual world generation without constructing a second simulation or exposing fog-of-war data.
  setCampaignPreview({owners,civs,playerTerritories,era,playerColor='#bd9650'}){
    const owned=new Map(owners),realms={...civs};
    for(const id of playerTerritories||[])owned.set(id,'preview-player');
    realms['preview-player']={isPlayer:true,displayName:'Your realm',previewColor:playerColor};
    this.campaignPreview={owners:owned,civs:realms,era};this.borderKnowledgeDirty=true;
    this.invalidate();
  }
  fitTo(ids) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) { const g = GEO.byId.get(id); if (!g) continue; x0 = Math.min(x0, g.lx); y0 = Math.min(y0, g.ly); x1 = Math.max(x1, g.lx); y1 = Math.max(y1, g.ly); }
    if (!isFinite(x0)) return;
    this.cam.x = (x0 + x1) / 2; this.cam.y = (y0 + y1) / 2;
    this.cam.z = Math.max(1, Math.min(4, Math.min(this.W / (x1 - x0 + 80), this.H / (y1 - y0 + 60)) / this.baseScale()));
    this.clamp(); this.invalidate();
  }
  /** Frame whole territories inside the part of the map that panels leave free. */
  frame(ids, { top = 0, bottom = 0, max = 16 } = {}) {
    const list = ids.map(id => GEO.byId.get(id)).filter(Boolean); if (!list.length) return;
    const x0 = Math.min(...list.map(g => g.x0)), x1 = Math.max(...list.map(g => g.x1)), y0 = Math.min(...list.map(g => g.y0)), y1 = Math.max(...list.map(g => g.y1));
    const free = Math.max(80, this.H - top - bottom);
    const z = Math.max(1.5, Math.min(max, Math.min((this.W - 40) / Math.max(1, x1 - x0), (free - 24) / Math.max(1, y1 - y0)) / this.baseScale()));
    this.cam = { ...this.cam, z, x: (x0 + x1) / 2, y: (y0 + y1) / 2 - ((top + free / 2) - this.H / 2) / (this.baseScale() * z) };
    this.clamp(); this.invalidate();
  }
  flyTo(id, z) { const g = GEO.byId.get(id); if (!g) return; this.cam.x = g.lx; this.cam.y = g.ly; if (z) this.cam.z = z; this.clamp(); this.invalidate(); }
  /** Slide the map just enough that a territory is not under a panel (bottom sheet or side panel). */
  reveal(id, { top = 0, bottom = 0, right = 0 } = {}) {
    const g = pointOf(id); if (!g) return; const s = this.scale();
    const sy = (g.y - this.cam.y) * s + this.H / 2, sx = wrapMapDeltaX(this.cam.x, g.x) * s + this.W / 2;
    let dx = 0, dy = 0;
    if (sy < top + 40 || sy > this.H - bottom - 40) dy = sy - (top + this.H - bottom) / 2;
    if (sx < 40 || sx > this.W - right - 40) dx = sx - (this.W - right) / 2;
    if (!dx && !dy) return;
    const from = { ...this.cam }, to = { x: from.x + dx / s, y: from.y + dy / s }; const t0 = performance.now();
    this.cancelCameraAnimation(); const motion = this.cameraMotion;
    const calm = document.body.classList.contains('no-motion'); const step = (t) => { if (this.dead || this.cameraMotion !== motion) return; const k = calm ? 1 : sm(0, 1, (t - t0) / 280); this.cam = { ...this.cam, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; this.clamp(); this.invalidate(); if (k < 1 && !this.dead) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  cancelCameraAnimation() { this.cameraMotion = (this.cameraMotion || 0) + 1; }
  /** Current rendered sprite anchor, including stacked armies, harbours and marching units. */
  armyMapPoint(id) {
    const army = this.state?.armies?.[id]; if (!army) return null;
    const marching = this.marchPosition(id); if (marching) return marching;
    const badge = this.badges?.find(b => (b.armyId === id || b.stack?.includes(id)) && b.territoryId === army.territoryId);
    const drawn = this.drawn;
    if (badge && drawn?.s > 0) return {
      x: wrapMapX(drawn.x + (badge.x - (drawn.W ?? this.W) / 2 - drawn.ox) / drawn.s),
      y: drawn.y + (badge.y - (drawn.H ?? this.H) / 2 - drawn.oy) / drawn.s
    };
    return pointOf(army.territoryId);
  }
  /** `cover` is the height hidden by panels: the army settles in the middle of what is left. */
  animateToArmy(id, z, ms = 900, cover = null) {
    const army = this.state?.armies?.[id]; if (!army) return;
    this.animateTo(army.territoryId, z, ms, () => this.armyMapPoint(id), cover ? ((cover.bottom || 0) - (cover.top || 0)) / 2 : 0);
  }
  animateTo(id, z, ms = 900, spritePoint = null, lift = 0) {
    if (document.body.classList.contains('no-motion')) ms = 1;
    const initial = spritePoint?.() || pointOf(id); if (!initial) return;
    this.cancelCameraAnimation(); const motion = this.cameraMotion;
    const from = { ...this.cam }, t0 = performance.now(); let finalFrames = 0;
    const step = t => {
      if (this.dead || this.cameraMotion !== motion) return;
      const target = spritePoint?.() || initial, k = sm(0, 1, (t - t0) / ms);
      this.cam = { x: from.x + wrapMapDeltaX(from.x, target.x) * k, y: from.y + (target.y - from.y) * k, z: from.z + (z - from.z) * k };
      if (lift) this.cam.y += lift * k / this.scale();
      this.clamp(); this.invalidate();
      // Once the target zoom is painted, center its actual sprite rather than its city's former position.
      if (k < 1 || (spritePoint && finalFrames++ < 2)) requestAnimationFrame(step);
    };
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
    return { x: wrapMapX((ex - this.W / 2) / s + this.cam.x), y: (ey - this.H / 2) / s + this.cam.y };
  }
  toScreenFlat(x, y) { const s = this.scale(); return { x: wrapMapDeltaX(this.cam.x, x) * s + this.W / 2 + this.ox, y: (y - this.cam.y) * s + this.H / 2 + this.oy }; }

  /** Pick: armies first, then territory; tap assist returns candidates for tiny territories. */
  pickAt(sx, sy) {
    const painted=this.drawn?.W&&this.drawn?.H?paintedPickPoint(this.drawn,this.displayGlide,sx,sy):null;
    const fl = painted?.flat||this.unTiltScreen(sx, sy);
    const cityAction=this.hits.find(h=>h.info.kind==='city_open'&&Math.hypot(h.x-fl.x,h.y-fl.y)<=h.r+4);
    if(cityAction)return {sprite:cityAction.info};
    for (const bm of this.activeBattleMarkers || []) if (Math.hypot(bm.x - fl.x, bm.y - fl.y) <= bm.r + 4) return { battleId: bm.battleId };
    // troops stand beside their city, so a tap goes to whichever of the two is nearer
    let army = null, ad = Infinity, town = Infinity;
    for (const b of this.badges) { const d = Math.hypot(b.x - fl.x, b.y - fl.y); if (d <= b.r + 8 && d < ad) { ad = d; army = b; } }
    if (army) { for (const h of this.hits) if (h.info.kind === 'city' && Math.abs(h.x - fl.x) <= h.r && Math.abs(h.y - fl.y) <= h.r) town = Math.min(town, Math.hypot(h.x - fl.x, h.y - fl.y)); if (ad <= town) return { armyId: army.armyId, stack: army.stack }; }
    for (const bm of this.battleMarkers) if (Math.hypot(bm.x - fl.x, bm.y - fl.y) <= bm.r + 7) return { battleId: bm.battleId };
    for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (Math.hypot(h.x - fl.x, h.y - fl.y) <= h.r + 4) return { sprite: h.info }; }
    const m = painted?.world||this.toMap(sx, sy);
    const s = painted?.scale||this.scale();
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
  bindInput() { this.mapInput = bindMapInput(this); }

  zoomAround(sx, sy, z) {
    const before = this.toMap(sx, sy);
    this.cam.z = Math.max(1, Math.min(MAX_ZOOM, z));
    this.clamp();
    const after = this.toMap(sx, sy);
    this.cam.x += wrapMapDeltaX(after.x, before.x); this.cam.y += before.y - after.y; this.clamp(); this.moveByHand();
    this.onZoomChange?.(this.cam.z);
  }
  setZoom(z) { this.zoomAround(this.W / 2, this.H / 2, z); }
  clearCityFocus() {
    if(!this.cityFocus)return;
    if(this.selected===this.cityFocus)this.selected=null;
    this.cityFocus=null;this.invalidate();
  }
  handleTap(sx, sy) {
    if(!this.isTargeting?.()){
      if(this.pop&&!this.pop.hidden){this.hideInfo();return;}
      if(this.onBeforeTap?.())return;
    }
    const p = this.pickAt(sx, sy);
    if(p?.sprite&&this.isTargeting?.()){
      this.clearCityFocus();this.hideInfo();this.onTap?.(p.sprite.tid);return;
    }
    if(p?.sprite?.kind==='city_open'){
      const tid=p.sprite.tid;this.clearCityFocus();this.hideInfo();
      if(this.state?.territories?.[tid]?.owner===this.state?.playerCivilizationId&&this.state?.cities?.[tid])this.onCityOpen?.(tid);
      return;
    }
    if(p?.sprite?.kind==='city'&&this.onCityOpen&&this.state?.territories?.[p.sprite.tid]?.owner===this.state?.playerCivilizationId){
      this.hideInfo();this.cityFocus=p.sprite.tid;this.selected=p.sprite.tid;this.selectedArmy=null;this.invalidate();return;
    }
    this.clearCityFocus();
    if (p?.sprite) { this.showInfo(p.sprite, sx, sy); return; }
    this.hideInfo();
    if (!p) { this.onTap?.(null); return; }
    if (p.armyId) this.onArmyTap?.(p.armyId, p.stack); else if (p.battleId) this.onBattleTap?.(p.battleId); else this.onTap?.(p.territoryId, p.candidates);
  }

  /* ---------- map pop-ups (0.32): the art of what was tapped and what it does ---------- */
  showInfo(hit, sx, sy) {
    const st = this.state; if (!st) return;
    let d; try { d = mapInfo(st, hit); } catch (e) { console.warn('map info', e); return; }
    const pop = this.pop;
    pop.innerHTML = `<button class="mp-x" aria-label="Close">✕</button><div class="mp-art"></div><div class="mp-h"><b>${d.title}</b><span>${d.sub}</span></div>`
      + `<dl class="mp-rows">${d.rows.map(([k, v]) => k ? `<dt>${k}</dt><dd>${v}</dd>` : `<dd class="wide">${v}</dd>`).join('')}</dl>`
      + (d.note ? `<p class="mp-note">${d.note}</p>` : '')
      + (d.tid ? `<button class="mp-go">OPEN TERRITORY</button>` : '');
    // the asset itself, large
    if (hit.img) { const c = document.createElement('canvas'); c.width = hit.img.width; c.height = hit.img.height; c.getContext('2d').drawImage(hit.img, 0, 0); pop.querySelector('.mp-art').append(c); }
    pop.querySelector('.mp-x').onclick = (e) => { e.stopPropagation(); this.hideInfo(); };
    const go = pop.querySelector('.mp-go'); if (go) go.onclick = (e) => { e.stopPropagation(); this.hideInfo(); this.onTap?.(d.tid); };
    pop.hidden = false;
    // beside the tap, kept on screen (a sheet along the bottom on narrow phones)
    const W = this.W, H = this.H, pw = pop.offsetWidth, ph = pop.offsetHeight;
    if (W < 520) { pop.style.left = `${(W - pw) / 2}px`; pop.style.top = `${Math.max(8, H - ph - 12)}px`; }
    else { pop.style.left = `${Math.max(8, Math.min(W - pw - 8, sx + 16))}px`; pop.style.top = `${Math.max(8, Math.min(H - ph - 8, sy - ph / 2))}px`; }
  }
  hideInfo() { if (this.pop && !this.pop.hidden) { this.pop.hidden = true; this.pop.innerHTML = ''; } }

  /* ---------- fog of war (0.30): the player's intelligence picture ---------- */
  setIntelligence(intel) {
    this.invalidateKnowledgeCaches();
    this.intel = intel || null;
    this.visSet = intel ? new Set(intel.visible || []) : null;
    this.expSet = intel ? new Set(intel.explored || []) : null;
    this.invalidate();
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
    if(this.campaignPreview){const p=this.campaignPreview,c=p.civs[p.owners.get(g.id)];return c?(c.previewColor||hsl(c.color)):UNOWNED;}
    if (this.dimOthers && this.highlight && !this.highlight.has(g.id)) return DARK;
    if (!st || !t) return this.intel && !this.isExplored(g.id) ? DARK : UNOWNED;
    const civ = t.owner ? st.civilizations[t.owner] : null;
    switch (this.mode) {
      case 'terrain': return terrainC;
      case 'population': { const v = Math.min(1, Math.log10(1 + t.pop) / 2.2); return `hsl(${40 - v * 40},${40 + v * 45}%,${80 - v * 45}%)`; }
      case 'culture': { if (!t.owner) return UNOWNED; const h = (hashStr(t.cultureId) % 360); return `hsl(${h},45%,${(t.integration ?? 100) < 100 ? 40 : 58}%)`; }
      case 'military': { if (!this.isVisible(g.id)) return '#5c5a55'; if (!t.owner) return UNOWNED; const c = st.cities[g.id]; const w = (c?.walls || 0); const gar = Object.values(c?.garrison || {}).reduce((a, b) => a + b, 0); const v = Math.min(1, (w * 3 + gar) / 12); return `hsl(${civ.isPlayer ? 214 : 0},${30 + v * 50}%,${70 - v * 35}%)`; }
      case 'supply': {
        if (!civ) return '#706e62';
        if (civ.isPlayer) return '#315f72';
        const r=st.diplomacy?.[[st.playerCivilizationId,t.owner].sort().join('|')];
        return r?.status==='alliance'?'#547e69':r?.status==='war'?'#80514d':'#716b63';
      }
      case 'trade': {
        if (!civ) return UNOWNED;
        if (civ.isPlayer) return '#3d6fb8';
        const r = st.diplomacy[[st.playerCivilizationId, t.owner].sort().join('|')];
        return r?.trade ? '#c9a54a' : mix(UNOWNED, hsl(civ.color), 0.25);
      }
      case 'faith': { const f = FAITH_BY_ID[t.faith]; if (!f) return mix(UNOWNED, terrainC, 0.3); const off = civ?.faith && civ.faith !== t.faith; return f.grey ? `hsl(0,0%,${off ? 42 : 62}%)` : `hsl(${f.hue},${f.folk ? 28 : 50}%,${(f.folk ? 50 : 55) - (off ? 17 : 0)}%)`; }
      case 'resources': return { plains: '#c9b45a', woodland: '#3f7d3a', jungle: '#1f6b5a', mountains: '#8a8a95', desert: '#e0c27a', arctic: '#dfe9ee' }[g.terrain];
      default: {
        if (!civ) return mix(UNOWNED, terrainC, tz * 0.8);
        if (this.accessibleColors) {
          const rel = st.diplomacy?.[[st.playerCivilizationId,t.owner].sort().join('|')];
          if(civ.isPlayer) return '#0072B2';
          if(rel?.status==='war') return '#D55E00';
          if(rel?.status==='alliance'||rel?.overlord===st.playerCivilizationId) return '#009E73';
          const palette=['#E69F00','#CC79A7','#56B4E9','#F0E442','#949494','#AA88CC'];
          return palette[hashStr(t.owner)%palette.length];
        }
        return civ.isTribe ? hsl(civ.color, 8, 0.85) : hsl(civ.color);
      }
    }
  }

  /* ---------- drawing ---------- */
  draw() {
    const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr, s = this.scale(), z = this.cam.z;
    const tilt = this.tilt();
    this.sizeCanvas(this.resizePending);this.resizePending=false;
    const CW = this.CW, CH = this.CH;
    this.drawn = { x: this.cam.x, y: this.cam.y, s, W, H, tilt, ox: this.ox, oy: this.oy, ob: this.ob || 0 };
    this.displayGlide=null;
    if (this.glided) { this.glided = false; this.canvas.style.transform = this.fxc.style.transform = ''; }
    this.wrap.style.transform = tilt > 0.1 ? `perspective(${PERSPECTIVE}px) rotateX(${tilt.toFixed(2)}deg)` : '';
    this.fog.style.opacity = String(Math.min(1, tilt / MAX_TILT));
    const tx = W / 2 - this.cam.x * s + this.ox, ty = H / 2 - this.cam.y * s + this.oy;
    const pad = 30 / s;
    const vx0 = -tx / s - pad, vx1 = (CW - tx) / s + pad, vy0 = -ty / s - pad, vy1 = (CH - ty) / s + pad;
    const wrapOffsets = wrapOffsetsForViewport(vx0, vx1);
    const visById = new Map();
    for (const off of wrapOffsets) for (const g of visibleGeometry(vx0 - off, vx1 - off, vy0, vy1)) visById.set(g.id, g);
    const vis = [...visById.values()].sort((a, b) => GEO.rank.get(a.id) - GEO.rank.get(b.id));
    const tz = sm(2.5, 5.5, z), relief = sm(6, 11, z);
    // painted terrain fades in with zoom (0 = flat map colours, 1 = the full painting)
    const T = terrain(), gl = T?.ready, td = (gl || shadeReady) ? sm(2.3, 5.2, z) : 0;
    const terrainMode = this.mode === 'terrain';
    // the GL view: it may render a little below device resolution on very dense screens; the 2-D canvas scales it up
    // adaptive: a slow phone drops the painting's resolution until frames are quick again
    this.glRes ??= Math.min(dpr, 1.5);
    const reduced=!!(this.gliding&&this.slowDraw),gr = terrainGestureScale(this.glRes,CW,CH,reduced), gw = Math.max(1, Math.round(CW * gr)), gh = Math.max(1, Math.round(CH * gr));
    const t0 = performance.now();
    const rise = RISE * (tilt / MAX_TILT);   // mountains stand up as the view tilts
    if(reduced)this.gestureTerrainPaints=(this.gestureTerrainPaints||0)+1;
    const glView = (pass, detail) => {this.terrainPasses=(this.terrainPasses||0)+1;this.terrainPixels=(this.terrainPixels||0)+gw*gh;return T.render(pass, gw, gh, -tx / s, -ty / s, 1 / (s * gr), detail, rise);};
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sea = gl && glView(PASS.SEA, td);
    if (sea) ctx.drawImage(sea, 0, 0, CW * dpr, CH * dpr);
    else { const grd = ctx.createLinearGradient(0, 0, 0, CH * dpr); grd.addColorStop(0, SEA_DEEP); grd.addColorStop(1, SEA); ctx.fillStyle = grd; ctx.fillRect(0, 0, CW * dpr, CH * dpr); }
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * tx, dpr * ty);
    if (SCENERY_PATH) { ctx.fillStyle = '#5d6152'; ctx.strokeStyle = 'rgba(16,24,30,.7)'; ctx.lineWidth = 1 / s; ctx.fill(SCENERY_PATH); ctx.stroke(SCENERY_PATH); }
    // Sea-zone overlays repeat at the horizontal world seam.
    for (const off of wrapOffsets) {
      const qx0 = vx0 - off, qx1 = vx1 - off;
      ctx.save(); if (off) ctx.translate(off, 0);
      for (const zone of ZGEO) {
        if (zone.x1 < qx0 || zone.x0 > qx1 || zone.y1 < vy0 || zone.y0 > vy1) continue;
        if (zone.kind === 'coastal' && !sea) { ctx.fillStyle = 'rgba(90,150,200,.10)'; ctx.fill(zone.path, 'evenodd'); }
        if (this.highlight?.has(zone.id)) { ctx.fillStyle = 'rgba(150,205,255,.13)'; ctx.fill(zone.path, 'evenodd'); }
      }
      if ((z > 1.4 && !(terrainMode && td > 0.5)) || this.zonePick) {
        ctx.strokeStyle = this.zonePick ? 'rgba(246,227,161,.35)' : 'rgba(170,210,240,.12)'; ctx.lineWidth = 0.7 / s;
        for (const zone of ZGEO) if (!(zone.x1 < qx0 || zone.x0 > qx1 || zone.y1 < vy0 || zone.y0 > vy1)) ctx.stroke(zone.path);
      }
      ctx.restore();
    }
    // raised slab (3-D thickness) when zoomed
    if (relief > 0) { ctx.fillStyle = 'rgba(10,14,8,.75)'; for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); ctx.translate(0, 5 * relief / s); for (const g of vis) ctx.fill(g.path); ctx.restore(); } }
    // painted land, clipped to the territory outlines so the coasts stay crisp
    let land = null;
    if (td > 0) land = this.landInView(vis, wrapOffsets);
    let landPainted=false;
    if (gl && td > 0) {
      const img = glView(PASS.LAND, td);
      if(img){ctx.save(); ctx.clip(land); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, 0, 0, CW * dpr, CH * dpr); ctx.restore();landPainted=true;}
    }
    // map-mode colours: solid when zoomed out; a wash over the painted land when zoomed in.
    // Terrain mode shows each territory's terrain colour, then only the painting (no colours, no borders).
    for (const g of vis) {
      const owned = !!this.knownTerritory(g.id)?.owner;
      const a = !landPainted ? 1 : terrainMode ? 1 - td : 1 - td * (this.mode === 'political' ? (owned ? 0.58 : 0.9) : 0.5);
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = this.fillFor(g, tz); for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); ctx.fill(g.path); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
    // relief laid over the map-mode colours, so mountains and valleys read in every mode once zoomed in
    if (td > 0 && !terrainMode) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = td;
      if (gl) { const img = glView(PASS.SHADE, td); if(img){ctx.clip(land); ctx.setTransform(1, 0, 0, 1, 0, 0);ctx.drawImage(img, 0, 0, CW * dpr, CH * dpr);} }
      else if (shadeReady) { ctx.clip(land); for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); ctx.drawImage(SHADE_IMG, 0, 0, MAP_WIDTH, MAP_HEIGHT); ctx.restore(); } }
      ctx.restore();
    } else if (td > 0 && terrainMode && !gl && shadeReady) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.clip(land); for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); ctx.drawImage(SHADE_IMG, 0, 0, MAP_WIDTH, MAP_HEIGHT); ctx.restore(); } ctx.restore();
    }
    // province borders (terrain mode drops them as the painting takes over)
    ctx.lineJoin = 'round';
    const pb = terrainMode && landPainted ? 0.55 * (1 - td) : 0.55;
    if (z > 1.6 && pb > 0.02) { ctx.strokeStyle = `rgba(20,28,36,${pb})`; ctx.lineWidth = Math.max(0.35 / s, 0.25); for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); for (const g of vis) ctx.stroke(g.path); ctx.restore(); } }
    // rivers: the great rivers first, the smaller ones as you zoom in
    for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); this.drawRivers(ctx, s, vx0 - off, vy0, vx1 - off, vy1, td); ctx.restore(); }
    if (gl&&!reduced) {
      const ms = performance.now() - t0; this.glMs = (this.glMs ?? ms) * 0.7 + ms * 0.3;
      if (this.glMs > 34 && this.glRes > 0.6) { this.glRes = Math.max(0.6, this.glRes * 0.8); this.glMs = 20; }
      else if (this.glMs < 12 && this.glRes < Math.min(dpr, 1.5)) this.glRes = Math.min(Math.min(dpr, 1.5), this.glRes * 1.1);
    }
    // fog of war: unexplored land is concealed; explored land keeps a dimmed, remembered map
    if (this.expSet) {
      const {dark,dim}=this.fogPaths(vis,wrapOffsets);
      // 0.35: unexplored land wears the era's fog (parchment, then charts, then the dark of radar and the holo-table)
      if (dark) { const pat = getFogPattern(ctx, this.era()); try { pat.setTransform(new DOMMatrix().scale(1 / s)); } catch { } ctx.fillStyle = 'rgba(9,14,20,.9)'; ctx.fill(dark); ctx.fillStyle = pat; ctx.fill(dark); }
      if (dim) { ctx.fillStyle = 'rgba(12,18,25,.5)'; ctx.fill(dim); }
    }
    // occupation (0.35, Hearts of Iron style): land where an enemy army stands is hatched in the occupier's colour
    if (this.state && ['political', 'military', 'terrain'].includes(this.mode)) {
      const st=this.state,occ=this.occupiedTerritories();
      for (const g of vis) {
        const by = occ.get(g.id); if (!by) continue; const civ = st.civilizations[by]; if (!civ) continue;
        const col = civ.isPlayer ? '#2f6fd0' : this.armyRelation(st, civ) === 'enemy' ? '#c8322a' : hsl(civ.color, -8);
        const pat = getOccupationPattern(ctx, col, 0.62); try { pat.setTransform(new DOMMatrix().scale(1 / s)); } catch { }
        ctx.fillStyle = pat; for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); ctx.fill(g.path); ctx.restore(); }
      }
    }
    // the range of what is about to fire: the disc, the land inside it, and in red the enemy land that can be hit
    if (this.range) {
      const R = this.range;
      for (const off of wrapOffsets) {
        ctx.save(); if (off) ctx.translate(off, 0);
        for (const g of vis) if (R.reach.has(g.id) && !R.hits.has(g.id)) { ctx.fillStyle = 'rgba(255,196,120,.13)'; ctx.fill(g.path); }
        drawRangeDisc(ctx, R, s);
        for (const g of vis) if (R.hits.has(g.id)) { const on = g.id === R.target; ctx.fillStyle = on ? 'rgba(255,60,30,.5)' : 'rgba(235,70,40,.27)'; ctx.fill(g.path); ctx.strokeStyle = on ? '#fff1d6' : 'rgba(255,150,110,.95)'; ctx.lineWidth = (on ? 3 : 1.6) / s; ctx.stroke(g.path); }
        ctx.restore();
      }
    }
    // highlights
    if (this.highlight) {
      ctx.fillStyle = this.dimOthers ? 'rgba(246,227,161,.55)' : 'rgba(246,227,161,.22)'; ctx.strokeStyle = 'rgba(255,240,190,.95)'; ctx.lineWidth = (this.dimOthers ? 2.2 : 1.4) / s;
      ctx.save(); ctx.shadowColor = 'rgba(255,225,140,.95)'; ctx.shadowBlur = 12;
      ctx.save(); ctx.shadowColor = 'rgba(255,225,140,.95)'; ctx.shadowBlur = 12;
      for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); for (const g of vis) if (this.highlight.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); } ctx.restore(); }
      ctx.restore();
      ctx.restore();
    }
    if (this.good) { ctx.save(); ctx.fillStyle = 'rgba(255,214,90,.2)'; ctx.strokeStyle = 'rgba(255,226,130,.95)'; ctx.lineWidth = 2 / s; ctx.shadowColor = 'rgba(255,214,90,1)'; ctx.shadowBlur = 14; for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); for (const g of vis) if (this.good.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); } ctx.restore(); } ctx.restore(); }
    if (this.soft) {   // legal targets of the open army, faint: a hint before any order is chosen
      ctx.save(); ctx.fillStyle = 'rgba(246,227,161,.10)'; ctx.strokeStyle = 'rgba(255,240,190,.6)'; ctx.lineWidth = 1.6 / s; ctx.shadowColor = 'rgba(255,225,140,.9)'; ctx.shadowBlur = 9;
      for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); for (const g of vis) if (this.soft.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); } ctx.restore(); }
      ctx.restore();
    }
    // nation borders (never in terrain mode: a Rome-style map of the land itself, without borders)
    if (!terrainMode) this.drawNationBorders(ctx, vis, s, wrapOffsets);
    // selection
    if (this.selected) { const g = GEO.byId.get(this.selected); if (g) { for (const off of wrapOffsets) { ctx.save(); if (off) ctx.translate(off, 0); ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 3 / s; ctx.stroke(g.path); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1 / s; ctx.stroke(g.path); ctx.restore(); } } }
    // labels, armies and order arrows in screen space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.hits = []; this.badges=[]; this.labelQueue=[];this.activeBattleMarkers=[];this.battleMarkers=[]; this.fxFlows = []; this.fxAmbient = []; this.fxRoutes = []; this.fxSieges = []; this.fxBattles = []; this.fxShields = []; this.fxWarfare = []; this.fxFlags=[]; this.fxAirPatrols = []; this.fxGuns = []; this.selPos = null;
    const politicalOverview=this.mode==='political'&&this.cam.z<CITY_DOT_ZOOM&&!this.isTargeting?.();
    this.frontMarks = [];
    if(!politicalOverview){
    this.drawRoads(ctx, vis);
    if(this.cam.z>=CITY_MODEL_ZOOM)this.drawTowns(ctx, vis, s);
    this.drawWarfareInfrastructure(ctx,vis);
    this.drawCanals(ctx);
    this.drawTrade(ctx);
    this.drawSupply(ctx);
    this.drawFronts(ctx);
    this.drawArrows(ctx);
    if (this.cam.z >= Math.max(CITY_MODEL_ZOOM,LOD.WORK_ICONS)) this.drawImprovements(ctx, vis, s);
    if(this.cam.z>=CITY_MODEL_ZOOM)this.drawLandmarks(ctx, vis, s);
    }
    if(politicalOverview)this.drawFronts(ctx); // fronts stay visible on the whole-world view
    this.drawLabels(ctx, vis, s);
    if(!politicalOverview){
    if (this.cam.z >= LOD.CITY_SPRITE_START) this.drawSkiesAndBattles(ctx, vis, s);
    this.drawFrontAirCover(ctx);
    this.drawGood(ctx);
    if(this.campaignPreview)this.drawPreviewCapitals(ctx,vis);
    if (this.cam.z >= 3.2) this.drawDeposits(ctx, vis);
    this.drawArmies(ctx, s);
    this.flushLabels(ctx);
    this.drawFrontBadges(ctx);
    this.drawTargetNotes(ctx);
    this.drawCityFocus(ctx);
    } else { this.flushLabels(ctx); this.drawFrontBadges(ctx); this.drawTargetNotes(ctx); if(this.campaignPreview)this.drawPreviewCapitals(ctx,vis); }
    // a faint vignette in the era's tone frames the map (0.35)
    ctx.setTransform(1, 0, 0, 1, 0, 0); drawEraVignette(ctx, this.canvas.width, this.canvas.height, this.era());
  }
  /** The selected city remains anchored; a small magnifier is the only management shortcut. */
  drawCityFocus(ctx) {
    const tid=this.cityFocus,marker=this.cityMarkerLayout?.get(tid);
    if(!marker||marker.mode==='hidden'||this.selected!==tid||this.isTargeting?.())return;
    const x=marker.x,y=(marker.mode==='sprite'?marker.bounds.top:marker.y-marker.r)-17,r=13;
    ctx.save();ctx.fillStyle='#31291c';ctx.strokeStyle='#f6d56a';ctx.lineWidth=1.8;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#fff3c4';ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.arc(x-2,y-2,5.2,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(x+2,y+2);ctx.lineTo(x+7,y+7);ctx.stroke();ctx.restore();
    this.hit(x,y,r,{kind:'city_open',tid});
  }
  /** On-screen width of a city sprite: grows with its level and with zoom, never wider than its land. */
  cityWidth(g, city, s) {
    return cityMiniatureWidth(city?.level, this.cam.z, g.inner*s);
  }
  /** Radius of a city's icon in the zoomed-out view: capitals and great cities read larger. */
  cityIconR(city, capital) { return cityDotRadius(capital, this.cam.z); }
  /** A tappable thing on the map: tapping it opens its pop-up. */
  hit(x, y, r, info) { this.hits.push({ x, y, r, info }); }
  /** A city's works (0.32 map package): defences, hubs, port, farms, lumber, quarry, mine on a known deposit, factory…
   *  and the besiegers' camp. Mid zoom: a row of small icons under the city's name; close in: the buildings themselves
   *  around the city. Out of sight, nothing: only the city as last seen is remembered. */
  drawImprovements(ctx, vis, s) {
    const st = this.state; if (!st || !['political', 'terrain', 'resources', 'trade'].includes(this.mode)) return;
    const z = this.cam.z;
    const sa = sprAlpha(z, LOD.IMPROVEMENTS - 1, LOD.IMPROVEMENTS), ia = sprAlpha(z, LOD.WORK_ICONS, LOD.WORK_ICONS + 0.5) * (1 - sa);
    if (sa <= 0 && ia <= 0) return;
    const known = new Set(st.research[st.playerCivilizationId]?.known || []);
    const SLOTS = [[-1.0, -0.02], [-0.62, 0.62], [0.6, 0.66], [-1.5, 0.55]];   // left, lower left, lower right, far left (armies stand to the right)
    const ir = Math.min(12, 7.5 + (z - LOD.WORK_ICONS) * 1.1);
    for (const g of vis) {
      if (g.inner * s < (sa > 0.5 ? 60 : 30) || !this.isVisible(g.id)) continue;
      const t = st.territories[g.id], city = st.cities[g.id];
      const p = this.toScreenFlat(g.lx, g.ly);
      if (p.x < -120 || p.x > this.CW + 120 || p.y < -120 || p.y > this.CH + 120) continue;
      if (!t?.owner || !city || city.ruins) {
        // a deposit nobody works yet
        if (!depositsOf(terrOf(g.id)).some(id => known.has(STRATEGIC_BY_ID[id].reveal))) continue;
        const img = resourceNodeSprite(g.id); if (!img) continue;
        const info = { kind: 'node', tid: g.id, img };
        if (sa > 0) { const w = Math.min(15 * spriteZoomFactor(z), g.inner * s * 0.4), h = w * img.height / img.width; const dy = p.y - h * 0.5; ctx.save(); ctx.globalAlpha = sa; drawFooting(ctx, img, p.x - w / 2, dy, w, h); drawDepthSprite(ctx, img, p.x - w / 2, dy, w, h); ctx.restore(); if (sa >= 0.5) this.hit(p.x, p.y, w * 0.45, info); }
        continue;
      }
      const civ = st.civilizations[t.owner]; if (!civ) continue;
      const cw = this.cityWidth(g, city, s), iw = cw * 0.55;
      const dep = depositsOf(terrOf(g.id)).some(id => known.has(STRATEGIC_BY_ID[id].reveal));
      const airbase = Object.entries(city.garrison || {}).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.air);
      const wonder = wonderAtTerritory(st, g.id);
      const voyage = civ.capitalId === g.id && (st.space?.[civ.id]?.colonies || []).some(c => c.arriveTurn > st.turn), hasSpaceProgram = civ.capitalId === g.id && (voyage || st.space?.[civ.id]?.done?.length > 0);
      const list = improvementSprites(civ, g.id, city, { hasDeposit: dep, railway: (t.roads || 0) >= 2, airbase, wonder, shield: hasActivePlanetaryShield(st, g.id) }, city.siege ? 3 : 4);
      if (hasSpaceProgram) {   // Future megaprojects are distinct from historical World Wonders.
        const done = st.space?.[civ.id]?.done || [], tether = done.filter(d => d === 'space_elevator' || d === 'orbital_ring'), spire = done.filter(d => ['dyson_swarm', 'global_mind', 'generation_ark'].includes(d));
        const megas = [voyage && { img: futureSprite('colony_ship'), mega: [], title: 'Colony Ship' }, tether.length && { img: sprite('vfx_landmarks', 'any', 'future_orbital_tether'), mega: tether, title: 'Orbital Tether' }, spire.length && { img: sprite('vfx_landmarks', 'any', 'future_energy_spire'), mega: spire, title: 'Energy Spire' }].filter(m => m && m.img);
        for (const mega of megas.slice(0, 2)) {
          while (list.length >= 4) list.pop();
          list.push({ ...mega, type: 'megaproject' });
        }
      }
      if (city.siege) { const camp = siegeCampSprite(civ, g.id); if (camp) list.push({ img: camp, camp: true }); }
      const ring = RING[this.armyRelation(st, civ)];
      list.forEach(({ img, camp, type, ids, mega, title }, i) => {
        const info = camp ? { kind: 'siege', tid: g.id, img } : mega ? { kind: 'megaproject', tid: g.id, img, ids: mega, title } : { kind: 'works', tid: g.id, type, ids, img };
        if (sa > 0) {
          const [ox, oy] = SLOTS[i]; const p8=isPhase8Sprite(img), w = p8 ? this.cityWidth(g,{level:1},s)*improvementFootprint(type) : camp ? iw * 1.15 : iw, h = w * img.height / img.width;
          const cx = p.x + ox * cw, by = p.y + 3 + oy * cw * 0.5;
          const top=by-h*(p8?SPRITE_STANDARDS.anchorY:1);
          ctx.save(); ctx.globalAlpha = sa; drawFooting(ctx, img, cx - w / 2, top, w, h); drawDepthSprite(ctx, img, cx - w / 2, top, w, h); ctx.restore();
          if (sa >= 0.5) this.hit(cx, top+h*.5, Math.max(9, w * 0.42), info);
        }
        if (ia > 0) {
          // a row of small icons under the city's name
          const x = p.x + (i - (list.length - 1) / 2) * (ir * 2 + 3), y = p.y + 22 + ir;
          ctx.save(); ctx.globalAlpha = ia; drawMedallion(ctx, img, ir, camp ? RING.enemy : ring, false, x, y); ctx.restore();
          if (sa < 0.5) this.hit(x, y, ir, info);
        }
      });
    }
  }
  /** The sea canals: a line of water once they are open, a dug line growing across the land while the work goes on. */
  drawCanals(ctx) {
    const st = this.state, z = this.cam.z; if (!st?.canals || z < 1.9) return;
    if (IS_ISLES) return;
    for (const c of CANALS) {
      const how = canalState(st, c.id); if (how === 'none' || !this.isExplored(c.land)) continue;
      const pts = c.way.map(([la, lo]) => this.toScreenFlat((lo + 180) * 5, (90 - la) * 5));
      if (pts.every(p => p.x < -60 || p.x > this.CW + 60 || p.y < -60 || p.y > this.CH + 60)) continue;
      const w = Math.max(2, Math.min(7, 1.1 * z)), line = (list) => { ctx.beginPath(); list.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (how === 'open') {
        ctx.strokeStyle = 'rgba(38,30,18,.75)'; ctx.lineWidth = w + 3; line(pts);
        ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = w + 1.4; line(pts);   // the banks
        ctx.strokeStyle = '#3f8fc0'; ctx.lineWidth = w; line(pts);
      } else {
        const lengths = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y)), dug = [pts[0]];
        let left = lengths.reduce((a, b) => a + b, 0) * (canalProgress(st, c.id)?.share || 0);
        for (let i = 0; i < lengths.length && left > 0; i++) { const k = Math.min(1, left / lengths[i]); dug.push({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k }); left -= lengths[i]; }
        ctx.strokeStyle = 'rgba(38,30,18,.6)'; ctx.lineWidth = w + 1.5; ctx.setLineDash([w * 1.4, w * 1.8]); line(pts); ctx.setLineDash([]);
        if (dug.length > 1) { ctx.strokeStyle = '#caa15a'; ctx.lineWidth = w; line(dug); }
      }
      ctx.restore();
      // its name stands in the open water at one end, clear of the cities beside it
      if (z >= 3.6) { const north = c.id === 'suez', p = north ? pts[0] : pts.at(-1); this.queueLabel(how === 'open' ? c.name : `${c.name} (digging)`, p.x, p.y + (north ? -10 : 14), { size: 11, color: '#cfe8f7', prio: 40, italic: true }); }
    }
  }
  /** Natural landmarks (0.35) at their real places: a framed icon from mid zoom, the landmark itself close in.
   *  Only on land the player has explored; tap one to see what it gives. */
  drawLandmarks(ctx, vis, s) {
    const st = this.state; if (!st || !['political', 'terrain', 'resources', 'trade', 'culture', 'faith'].includes(this.mode)) return;
    const z = this.cam.z; if (z < LOD.ICONS_START) return;
    const ia = sprAlpha(z, LOD.ICONS_START, LOD.ICONS_FULL), sa = sprAlpha(z, LOD.CITY_SPRITE_START, LOD.CITY_SPRITE_FULL);
    const visIds = new Set(vis.map(g => g.id));
    for (const L of LANDMARKS) {
      if (!visIds.has(L.tid) || !this.isExplored(L.tid)) continue;
      const img = sprite('vfx_landmarks', 'any', L.type); if (!img) continue;
      let p = this.toScreenFlat(L.x, L.y);
      if (p.x < -80 || p.x > this.CW + 80 || p.y < -80 || p.y > this.CH + 80) continue;
      // keep clear of the city drawn at the territory's centre
      const g = GEO.byId.get(L.tid), c = this.toScreenFlat(g.lx, g.ly), city = st.cities[L.tid], room = city && this.knownTerritory(L.tid)?.owner ? this.cityWidth(g, city, s) * 0.9 + 14 : 40;   // or of the land's name
      if (room && Math.hypot(p.x - c.x, p.y - c.y) < room) p = { x: c.x - room, y: c.y + 4 };
      const info = { kind: 'landmark', tid: L.tid, img, landmark: L };
      if (sa < 1 && ia > 0) {
        const r = Math.min(9, 5 + (z - LOD.ICONS_START) * 1.3);
        ctx.save(); ctx.globalAlpha = ia * (1 - sa); drawMedallion(ctx, img, r, '#8fe0d0', false, p.x, p.y); ctx.restore();
        if (sa < 0.5) this.hit(p.x, p.y, r, info);
      }
      if (sa > 0) {
        const w = 17 * spriteZoomFactor(z), h = w * img.height / img.width;   // smaller than the smallest city
        ctx.save(); ctx.globalAlpha = sa; drawFooting(ctx, img, p.x - w / 2, p.y - h * 0.6, w, h); drawDepthSprite(ctx, img, p.x - w / 2, p.y - h * 0.6, w, h); ctx.restore();
        if (sa >= 0.5) this.hit(p.x, p.y - h * 0.1, w * 0.42, info);
        if (z >= 5) {   // its name, small, once there is room
          this.queueLabel(L.name, p.x, p.y - h * 0.6 - 6, { size: 11, color: '#d9f3ee', prio: 24, italic: true });
        }
      }
    }
  }
  /** Battles fought this turn (a clash on the field) and air wings flying over the cities that base them. */
  drawSkiesAndBattles(ctx, vis, s) {
    const st = this.state; if (!st) return;
    const a = sprAlpha(this.cam.z, LOD.CITY_SPRITE_START, LOD.CITY_SPRITE_FULL); if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    // Completed battle reports live in the report toolbar; live engagements and historic monuments are drawn separately.
    // air wings based in cities
    for (const g of vis) {
      if (!this.isVisible(g.id)) continue;
      const t = st.territories[g.id], city = st.cities[g.id]; if (!t?.owner || !city || city.ruins || !city.garrison) continue;
      const civ = st.civilizations[t.owner], img = civ && aircraftSprite(civ, g.id, city.garrison, UNIT_BY_ID); if (!img) continue;
      // parked on the field outside the city: an aircraft that hangs over a town reads as a mistake
      if (this.cam.z < CITY_MODEL_ZOOM) continue;
      const cw = this.cityWidth(g, city, s), w = cw * 0.46, h = w * img.height / img.width, p = this.toScreenFlat(g.lx, g.ly), x = p.x - cw * 0.98, y = p.y - cw * 0.42;
      drawFooting(ctx, img, x - w / 2, y - h / 2, w, h); drawDepthSprite(ctx, img, x - w / 2, y - h / 2, w, h);
      this.hit(x, y, Math.max(8, w * 0.5), { kind: 'air', tid: g.id, img });
    }
    ctx.restore();
  }
  /** Gold stars over the best sites (homeland choice; expansion sites in game). */
  drawPreviewCapitals(ctx,vis){
    const preview=this.campaignPreview;if(!preview||this.cam.z<2)return;
    const visible=new Set(vis.map(g=>g.id)),placed=[];
    ctx.save();ctx.font='700 13px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const caps=Object.values(preview.civs).filter(c=>c.capitalId&&visible.has(c.capitalId));
    for(const c of caps){const g=GEO.byId.get(c.capitalId),p=this.toScreenFlat(g.lx,g.ly);if(p.x<10||p.y<10||p.x>this.CW-10||p.y>this.CH-10||placed.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<30))continue;placed.push(p);ctx.strokeStyle='#101522';ctx.lineWidth=3;ctx.strokeText('★',p.x,p.y);ctx.fillStyle='#e2dfd7';ctx.fillText('★',p.x,p.y);}
    ctx.restore();
  }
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
  /** Reuse the exact immutable land clip until its visible territories or wrap copies change. */
  fogPaths(vis,offsets){
    const c=this.fogPathCache;
    if(c&&c.vis.length===vis.length&&c.offsets.length===offsets.length&&c.vis.every((g,i)=>g===vis[i])&&c.offsets.every((o,i)=>o===offsets[i]))return c;
    let dark=null,dim=null;
    for(const off of offsets){const transform=off?new DOMMatrix().translate(off,0):null;for(const g of vis){
      const target=!this.isExplored(g.id)?(dark??=new Path2D()):!this.isVisible(g.id)?(dim??=new Path2D()):null;
      if(target){if(transform)target.addPath(g.path,transform);else target.addPath(g.path);}
    }}
    this.fogPathBuilds=(this.fogPathBuilds||0)+1;
    return this.fogPathCache={vis:vis.slice(),offsets:offsets.slice(),dark,dim};
  }
  occupiedTerritories(){
    if(this.occupationCache)return this.occupationCache;
    const st=this.state,occ=new Map();
      for (const a of Object.values(st.armies)) {
        if (isZone(a.territoryId) || isFleetA(a) || (a.owner !== st.playerCivilizationId && !this.isVisible(a.territoryId))) continue;
        const o = st.territories[a.territoryId]?.owner; if (!o || o === a.owner) continue;
        if (st.diplomacy[[o, a.owner].sort().join('|')]?.status !== 'war') continue;
        if (!occ.has(a.territoryId)) occ.set(a.territoryId, a.owner);
      }

    return this.occupationCache=occ;
  }
  landInView(vis, offsets = [0]) {
    const cache = this.landPathCache;
    if (cache && cache.vis.length === vis.length && cache.offsets.length === offsets.length &&
        cache.vis.every((g,i) => g === vis[i]) && cache.offsets.every((off,i) => off === offsets[i])) return cache.path;
    const path = new Path2D(), transforms = offsets.map(off => off ? new DOMMatrix().translate(off,0) : null);
    for (const g of vis) for (const transform of transforms) {
      if (transform) path.addPath(g.path,transform); else path.addPath(g.path);
    }
    this.landPathBuilds = (this.landPathBuilds || 0) + 1;
    this.landPathCache = {vis:vis.slice(),offsets:offsets.slice(),path};
    return path;
  }
  drawNationBorders(ctx, vis, s, wrapOffsets = [0]) {
    const st = this.state, preview = this.campaignPreview; if (!st && !preview) return;
    const owner = id => preview ? preview.owners.get(id) : this.knownTerritory(id)?.owner;
    const civs = preview ? preview.civs : st.civilizations;
    // Rebuilt only when what the player knows of ownership changes (conquest, annexation, rebellion, transfer, a new
    // scenario, a loaded save, the start preview): one owner lookup per land per frame decides that, nothing else.
    const list = GEO.list, sig = this.borderSig ??= new Array(list.length);
    let c = this.borderCache, stale = !c || c.preview !== preview;
    if(stale||this.borderKnowledgeDirty!==false){for (let k = 0; k < list.length; k++) { const o = owner(list[k].id) || null; if (sig[k] !== o) { sig[k] = o; stale = true; } }this.borderKnowledgeDirty=false;}
    if (stale) {
      c = this.borderCache = { preview, model: nationBorderModel(id => sig[GEO.rank.get(id)]), look: 0, view: null };
    }
    // Only what is in view is outlined, and only lands that touch a border are clipped to: a realm of a hundred lands
    // costs no more than the stretch of its border on the screen. Kept until other lands come into view.
    if (!c.view || c.vis?.length!==vis.length || !c.vis.every((g,i)=>g===vis[i])) { c.vis=vis.slice();c.view = bordersInView(c.model, vis, id => sig[GEO.rank.get(id)]); }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const off of wrapOffsets) {
      ctx.save(); if (off) ctx.translate(off, 0);
      // each realm's colour band sits inside its own land only (clipped), so it never bleeds into a neighbour or the sea
      for (const [o, r] of c.view.realms) {
        const civ = civs[o]; if (!civ) continue;
        ctx.save(); ctx.clip(r.land);
        ctx.strokeStyle = civ.isPlayer ? 'rgba(250,236,180,.95)' : hsl(civ.color, -28, .95); ctx.lineWidth = 3.2 / s;
        ctx.stroke(r.edge); ctx.restore();
      }
      // one crisp dark line along every national boundary and owned coast, drawn once
      ctx.strokeStyle = 'rgba(12,10,8,.88)'; ctx.lineWidth = 0.9 / s; ctx.stroke(c.view.line);
      ctx.restore();
    }
  }
  /** Strategic deposits the player's technology has revealed (0.11): small icons in the corner of each land. */
  drawDeposits(ctx, vis) {
    if (this.mode !== 'resources') return;   // on the other maps each place's resources stand beside its name
    const st = this.state; const pid = st?.playerCivilizationId; if (!pid) return;
    const known = new Set(st.research[pid]?.known || []);
    ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const g of vis) {
      if (!this.isExplored(g.id)) continue;
      const dep = depositsOf(terrOf(g.id)).filter(id => known.has(STRATEGIC_BY_ID[id].reveal)); if (!dep.length) continue;
      const p = this.toScreenFlat(g.lx, g.ly);
      dep.forEach((id, i) => { const x = p.x - 12 + i * 13, y = p.y + 14; ctx.fillStyle = 'rgba(20,16,10,.7)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(STRATEGIC_BY_ID[id].icon, x, y + 0.5); });
    }
  }
  /** Icons of the known strategic deposits of a land, shown after its name. */
  depositIcons(tid) {
    const pid = this.state?.playerCivilizationId; if (!pid || this.mode === 'resources') return '';
    if (this.knownFor?.st !== this.state) this.knownFor = { st: this.state, set: new Set(this.state.research[pid]?.known || []) };
    return depositsOf(terrOf(tid)).filter(id => this.knownFor.set.has(STRATEGIC_BY_ID[id].reveal)).slice(0, 2).map(id => STRATEGIC_BY_ID[id].icon).join('');
  }
  /** Names wait here until the whole map is drawn, then the important ones are written and none may cover another. */
  queueLabel(text, x, y, { size = 11, prio = 0, color = 'rgba(255,255,255,.93)', italic = false, nation = false, icons = '' } = {}) {
    if (text) (this.labelQueue ??= []).push({ text: String(text), x, y, size, prio, color, italic, nation, icons });
  }
  flushLabels(ctx) {
    const queue = this.labelQueue || []; this.labelQueue = []; if (!queue.length) return;
    queue.sort((p, q) => q.prio - p.prio || (p.text < q.text ? -1 : p.text > q.text ? 1 : 0) || p.x - q.x);
    const taken = this.badges.map(b => ({ l: b.x - b.r * 0.8, r: b.x + b.r * 0.8, t: b.y - b.r * 0.8, b: b.y + b.r * 0.8, army: true })).concat((this.activeBattleMarkers || []).map(b => ({ l: b.x - 16, r: b.x + 16, t: b.y - 16, b: b.y + 17 })));
    // the small flags over far-off cities: a nation's name keeps clear of them where it can, and wins where it cannot
    const flags = this.fxFlags.filter(f => f.dot).map(f => ({ f, l: f.x - 1, r: f.x + f.w + 1, t: f.y - f.w * 2 / 3 - f.pole - 1, b: f.y + 3 })), named = [], hits = (p, k) => p.l < k.r && p.r > k.l && p.t < k.b && p.b > k.t;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.62)';
    for (const q of queue) {
      ctx.font = q.nation ? `700 ${q.size}px Cinzel, "HOE Caps", "Trajan Pro", Georgia, serif` : `${q.italic ? 'italic ' : ''}600 ${q.size}px "Cormorant Garamond", "HOE Serif", Georgia, serif`;
      const w = ctx.measureText(q.text).width, iw = q.icons ? q.size * 1.25 * [...q.icons].length : 0, half = w / 2 + 1.5, h = q.size * 0.55 + 1;
      const at = y => ({ l: q.x - half, r: q.x + half + iw, t: y - h, b: y + h }), free = b => !taken.some(k => (!k.army || q.prio < 50) && b.l < k.r && b.r > k.l && b.t < k.b && b.b > k.t);
      let box = at(q.y);
      if (q.nation) {   // a nation's name may move up or down a little inside its land; a town's stays with its town
        let best = null, low = Infinity;
        for (const k of [0, -1.1, 1.1, -2.1, 2.1, -3, 3, -4, 4]) {
          const b = at(q.y + k * h); if (!free(b)) continue;
          const cost = Math.abs(k) + flags.reduce((n, g) => n + (hits(b, g) ? (g.f.dot > 1 ? 6 : 1.4) : 0), 0); if (cost < low) { low = cost; best = k * h; }
        }
        if (best === null) continue;
        q.y += best; box = at(q.y); named.push(box);
      } else if (!free(box)) continue;
      taken.push(box); ctx.fillStyle = q.color; ctx.strokeText(q.text, q.x, q.y); ctx.fillText(q.text, q.x, q.y);
      if (q.icons) { ctx.font = `${q.size * 0.92}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.strokeText(q.icons, q.x + half + 1, q.y); ctx.fillText(q.icons, q.x + half + 1, q.y); ctx.textAlign = 'center'; }
    }
    ctx.restore();
    if (named.length && flags.length) { const drop = new Set(flags.filter(g => named.some(b => hits(b, g))).map(g => g.f)); if (drop.size) this.fxFlags = this.fxFlags.filter(f => !drop.has(f)); }
  }
  /** Where nations' names belong: the middle of each large connected block of a nation's known land. */
  nationAnchors() {
    if(this.anchorKnowledgeDirty===false&&this.anchorCache)return this.anchorCache.blocks;
    const list = GEO.list, owners = list.map(g => this.knownTerritory(g.id)?.owner || ''), key = owners.join(',');
    this.anchorKnowledgeDirty=false;if (this.anchorCache?.key === key) return this.anchorCache.blocks;
    const seen = new Set(), byOwner = new Map();
    list.forEach((g, k) => {
      const o = owners[k]; if (!o || seen.has(g.id)) return;
      const block = [], stack = [g]; seen.add(g.id);
      while (stack.length) {
        const q = stack.pop(); block.push(q);
        for (const id of q.adj) { const m = GEO.byId.get(id); if (m && !seen.has(id) && owners[GEO.rank.get(id)] === o) { seen.add(id); stack.push(m); } }
      }
      let area = 0, x = 0, y = 0, x0 = 0, x1 = 0;
      for (const q of block) { const dx = wrapMapDeltaX(g.lx, q.lx); area += q.area; x += dx * q.area; y += q.ly * q.area; x0 = Math.min(x0, dx - q.inner); x1 = Math.max(x1, dx + q.inner); }
      const cx = x / area, cy = y / area;
      // the nearest of its own lands to the middle, so a crescent-shaped realm is not named out at sea
      let best = block[0], bd = Infinity; for (const q of block) { const d = Math.hypot(wrapMapDeltaX(g.lx, q.lx) - cx, q.ly - cy); if (d < bd) { bd = d; best = q; } }
      const near = bd < best.inner * 1.6;
      if (!byOwner.has(o)) byOwner.set(o, []);
      byOwner.get(o).push({ owner: o, n: block.length, area, w: x1 - x0, x: near ? wrapMapX(g.lx + cx) : best.lx, y: near ? cy : best.ly });
    });
    const blocks = []; for (const l of byOwner.values()) { l.sort((p, q) => q.area - p.area); l.forEach((b, i) => { if (!i || b.n >= 6) blocks.push({ ...b, main: !i }); }); }
    this.anchorCache = { key, blocks }; return blocks;
  }
  drawLabels(ctx, vis, s) {
    const st=this.state, z=this.cam.z;
    this.cityMarkerLayout=new Map();
    if(!st)return;
    ctx.textAlign='center';ctx.textBaseline='middle';
    const entries=[];
    if(z>=CITY_DOT_ZOOM && (z>=CITY_MODEL_ZOOM || this.mode!=='terrain')) {
      for(const g of vis) {
        if(!this.isExplored(g.id))continue;
        const kt=this.knownTerritory(g.id);if(!kt?.owner)continue;
        const seen=this.isVisible(g.id),city=seen?st.cities[g.id]:kt.cityName?{name:kt.cityName,level:kt.cityLevel||1,ruins:kt.ruins}:null;
        const civ=st.civilizations[kt.owner];if(!city||!civ)continue;
        const p=this.toScreenFlat(g.lx,g.ly);
        if(p.x< -50||p.x>this.CW+50||p.y< -50||p.y>this.CH+50)continue;
        const img=z>=CITY_MODEL_ZOOM?citySprite(civ,g.id,city):null;
        const p8=isPhase8Sprite(img), cap=civ.capitalId===g.id;
        const w=p8?Math.min(44*spriteZoomFactor(z),this.cityWidth(g,{level:1},s)*cityFootprint(city.level,cap),g.inner*s*.72):this.cityWidth(g,city,s);
        const h=img&&img.width?w*img.height/img.width:0;
        entries.push({id:g.id,g,city,civ,seen,cap:civ.capitalId===g.id,level:city.level||1,x:p.x,y:p.y,width:w,height:h,hasArt:!!img,img,anchorY:p8?SPRITE_STANDARDS.anchorY:undefined});
      }
    }
    this.cityMarkerLayout=layoutCityMarkers(entries,z);
    // Render miniatures first and dots last. All markers share the unmodified territory anchor.
    const drawOrder=[...entries].sort((a,b)=>Number(this.cityMarkerLayout.get(b.id).mode==='sprite')-Number(this.cityMarkerLayout.get(a.id).mode==='sprite')||a.y-b.y||Number(a.cap)-Number(b.cap));
    for(const e of drawOrder) {
      const {g,city,civ,seen,cap,img,x,y}=e,m=this.cityMarkerLayout.get(e.id);
      if(m.mode==='hidden')continue;
      const relation=this.armyRelation(st,civ),selected=this.selected===g.id;
      const info={kind:'city',tid:g.id,img:img||undefined};
      const model=m.mode==='sprite';
      let mx=x-m.r-6,my=y-3,ny=y+m.r+7;
      if(model) {
        const {w,h,bounds}=m;
        ctx.save();
        // A tight shadow measured from the art itself: the town stands on its land instead of hovering over a disc.
        const f=drawFooting(ctx,img,bounds.left,bounds.top,w,h,.32);
        if(city.walls||selected){ctx.strokeStyle=selected?'#fff3c4':'rgba(246,227,161,.75)';ctx.lineWidth=selected?1.6:1.1;ctx.beginPath();ctx.ellipse(f.x,f.y,f.rx*1.12,f.ry*1.12,0,0,7);ctx.stroke();}
        ctx.drawImage(depthSprite(img),bounds.left,bounds.top,w,h);ctx.restore();
        this.hit(x,y,Math.max(7,w*.25),info);
        // The upper silhouette remains tappable without relocating the ground anchor.
        this.hit(x,y-h*.32,Math.max(7,w*.32),info);
        ny=bounds.bottom+7;mx=bounds.left-4;my=bounds.top+h*.32;
        // the flag of whoever holds the city (the last known holder where you cannot see)
        if(!city.ruins&&x>=-10&&x<=this.CW+10&&y>=-10&&y<=this.CH+30)this.fxFlags.push({x:x+w*.27,y:bounds.top+h*.34,flag:this.nationFlag(civ),w:Math.max(12,Math.min(24,w*.42))*(cap?1.12:1),phase:(Number(g.id)||0)%7,dim:!seen});
      } else {
        ctx.save();ctx.beginPath();ctx.arc(x,y,m.r,0,7);ctx.fillStyle=city.ruins?'#807769':CITY_DOT_COLORS[relation]||CITY_DOT_COLORS.neutral;ctx.fill();
        ctx.strokeStyle=selected?'#f6d56a':'rgba(15,12,9,.92)';ctx.lineWidth=selected?2:1.2;ctx.stroke();
        if(cap){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?m.r*.62:m.r*1.65;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fillStyle=CITY_DOT_COLORS[relation]||'#f6e3a1';ctx.fill();ctx.strokeStyle='#302419';ctx.lineWidth=1;ctx.stroke();}
        ctx.restore();this.hit(x,y,m.r,info);
        if(!city.ruins&&(cap||selected||z>=DOT_FLAG_ZOOM)&&x>=0&&x<=this.CW&&y>=0&&y<=this.CH+12)this.fxFlags.push({x,y:y-m.r*(cap?1.5:1)-1.4,flag:this.nationFlag(civ),w:cap?14:10,pole:cap?2:3,dot:cap?2:1,phase:(Number(g.id)||0)%7,dim:!seen});
      }
      // At close zoom, names and statuses accompany models; crowded dots stay uncluttered.
      if(z>=CITY_MODEL_ZOOM&&(model||selected)) {
        const size=Math.max(10.5,Math.min(14,g.inner*s*.18))+(cap?1:0);
        this.queueLabel(city.name,x,ny,{size,prio:selected?100:(cap?80:50)+(civ.isPlayer?8:0)+(city.level||1),icons:this.depositIcons(g.id)});
        if(seen) {
          const list=this.statusesOf(g.id).slice(0,model?3:1),bs=Math.max(12,Math.min(20,10+z));
          list.forEach((q,i)=>this.drawStatus(ctx,q,mx-bs*.2,my-i*(bs+2),bs,g.id));
          if(city.siege&&model)this.fxSieges.push({x,y:y-6,w:m.w});
          if(st.territories[g.id].blockadedBy){ctx.font='700 12px system-ui,sans-serif';ctx.fillStyle='#ff6b5b';ctx.fillText('⚓',mx-(list.length?bs+2:0),my);}
        }
        const wm=wonderAtTerritory(st,g.id);
        if(wm?.wonder&&(seen||wm.status==='built')) {
          const wx=x+(model?m.w/2:m.r)+6,wy=y-5;
          ctx.save();ctx.beginPath();ctx.arc(wx,wy,6.5,0,7);ctx.fillStyle=wm.status==='built'?'rgba(246,206,98,.94)':'rgba(218,146,54,.85)';ctx.fill();
          ctx.lineWidth=1.3;ctx.strokeStyle='#2c1d04';ctx.stroke();this.drawWonderSilhouette(ctx,wm.wonder.id,wx,wy,5,wm.wonder.glyph||'★');ctx.restore();
        }
      }
    }
    if(z<CITY_MODEL_ZOOM) {
      if(this.mode==='terrain')return;
      // nation names, each on the largest block of its own land (colonies big enough to need one get their own)
      for (const { owner, x, y, w, area, main } of this.nationAnchors()) {
        const civ = st.civilizations[owner]; if (!civ || civ.isTribe && !civ.isPlayer) continue;
        const p = this.toScreenFlat(x, y); if (p.x < -50 || p.x > this.CW + 50 || p.y < -20 || p.y > this.CH + 20) continue;
        const text = civ.displayName.toUpperCase(), wide = Math.max(w * s, Math.sqrt(area) * s);
        const size = Math.max(civ.isPlayer ? 10 : 8.5, Math.min(22, Math.sqrt(area) * s * 0.17, wide * 1.15 / (text.length * 0.72)));
        if (size * text.length * 0.72 > wide * (civ.isPlayer ? 9 : 1.9) || (!main && size < 10)) continue;
        this.queueLabel(text, p.x, p.y, { size, prio: (civ.isPlayer ? 95 : 60) + Math.min(30, size) + (main ? 0.5 : 0), nation: true, color: civ.isPlayer ? '#fff3c4' : 'rgba(255,255,255,.92)' });
      }
    } else {
      // Unsettled provinces retain their own geographic labels.
      for(const g of vis) {
        if(this.cityMarkerLayout.has(g.id)||g.inner*s<16||!this.isExplored(g.id))continue;
        const p=this.toScreenFlat(g.lx,g.ly);if(p.x< -40||p.x>this.CW+40||p.y< -10||p.y>this.CH+10)continue;
        const size=Math.max(9,Math.min(14,g.inner*s*.18));
        this.queueLabel(g.name,p.x,p.y+6,{size,prio:30,icons:this.depositIcons(g.id)});
      }
    }
  }
  /** Roads (0.32 map package): dirt tracks, paved roads once the owner knows Engineering, railways; drawn once zoomed in. */
  /** Satellite towns on the roads (5 Dec 2026): founded towns in sight, and your own open sites as rings, close in. */
  drawTowns(ctx, vis, s) {
    const st = this.state, z = this.cam.z;
    if (!st || z < 2.4 || !['political', 'terrain', 'trade'].includes(this.mode)) return;
    const pid = st.playerCivilizationId, names = z >= 4.2, r0 = Math.min(2.4, 1.1 + z * 0.17);   // smaller than a city's dot
    const plans = new Map();
    for (const o of this.pending ?? []) if (o.type === 'found_town' || o.type === 'upgrade_town') plans.set(`${o.territoryId}:${o.site}`,o);
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
    ctx.font = `600 ${Math.round(Math.min(13, 8 + z * 0.5))}px "Cormorant Garamond", "HOE Serif", Georgia, serif`;
    for (const g of vis) {
      const sites = townSites(g.id); if (!sites.length || !this.isVisible(g.id)) continue;
      const t = st.territories[g.id], towns = st.towns?.[g.id] ?? [], mine = t?.owner === pid;
      const civ = t?.owner ? st.civilizations[t.owner] : null;
      sites.forEach((site, i) => {
        const town = towns.find(x => x.site === i), plan = mine ? plans.get(`${g.id}:${i}`) : null;
        const ruin = !town && !plan ? st.townArtRuins?.[g.id]?.[i] : null;
        if (!town && !plan && !ruin && !(mine && z >= 3.2)) return;
        const p = this.toScreenFlat(site.x, site.y);
        if (p.x < -45 || p.x > this.CW + 45 || p.y < -45 || p.y > this.CH + 45) return;
        const shown = town || (plan ? {level:1,focus:plan.focus} : ruin);
        if (shown) {
          const status = plan ? 'under_construction' : ruin ? 'burned_ruined' : null;
          const owner = ruin ? st.civilizations[ruin.ownerId] || civ : civ;
          const art = townArtImages(owner, g.id, shown, status, z < 3.2);
          const r = r0 * (0.75 + 0.25 * shown.level);
          const city = st.cities?.[g.id];
          const parentWidth = z < 3.2 ? 2*this.cityIconR(city || {level:1},civ?.capitalId === g.id) : this.cityWidth(g,city,s);
          const p8=isPhase8Sprite(art.base), w = p8 ? Math.min(40*spriteZoomFactor(z),this.cityWidth(g,{level:1},s)*townFootprint(shown.level)) : townWidth(z,shown.level,parentWidth), x = p.x, y = p.y;
          ctx.save();
          const showTownArt=z>=3.2&&w>=10&&!!art.base;
          ctx.fillStyle = ruin ? '#766e60' : owner ? hsl(owner.color) : '#cfc6a8'; ctx.strokeStyle = 'rgba(25,16,4,.9)'; ctx.lineWidth = 1;
          if (showTownArt) {
            const [sx,sy,sw,sh]=p8?[0,0,art.base.naturalWidth||art.base.width,art.base.naturalHeight||art.base.height]:townCrop(art.base.spriteKey), h=w*sh/sw, bx=x-w/2, by=p8?y-h*SPRITE_STANDARDS.anchorY:y-h+2;
            ctx.globalAlpha = ruin ? .48 : plan && !town ? .62 : 1;
            const townArt=cropSprite(art.base,sx,sy,sw,sh); if(townArt) { drawFooting(ctx,townArt,bx,by,w,h); drawDepthSprite(ctx,townArt,bx,by,w,h); } else ctx.drawImage(art.base,sx,sy,sw,sh,bx,by,w,h); ctx.globalAlpha=1;
            if (art.overlay) { const os=z<3.2 ? Math.max(10,w*.65) : w; ctx.drawImage(art.overlay,x-os/2,y-os*.68,os,os); }
            if (art.badge && !ruin && w>=24) {const b=Math.max(7,Math.min(13,w*.26));ctx.drawImage(art.badge,x+w*.28-b/2,by-b*.25,b,b);}
          } else {
            ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
            if(shown.level>=2){ctx.beginPath();ctx.arc(x,y,r*.42,0,Math.PI*2);ctx.fillStyle='rgba(255,240,200,.85)';ctx.fill();}
          }
          ctx.restore();
          if (names && plainName(townNameIn(st, site.n)) !== plainName(city?.name)) this.queueLabel(townNameIn(st, site.n),x,y+(showTownArt?w*.12:0)+8,{size:Math.min(10.5,8+z*.12),color:'rgba(243,230,196,.9)',prio:20+shown.level});
          this.hit(x,showTownArt?y-w*.22:y,showTownArt?Math.max(7,w*.54):r,{kind:'town',tid:g.id,site:i,img:art.base||undefined,townArtStatus:status});
        } else {
          ctx.beginPath(); ctx.arc(p.x,p.y,r0*.8,0,Math.PI*2);
          ctx.setLineDash([2,2]);ctx.lineWidth=1.2;ctx.strokeStyle='rgba(243,230,196,.75)';ctx.stroke();ctx.setLineDash([]);
          this.hit(p.x,p.y,6,{kind:'town',tid:g.id,site:i});
        }
      });
    }
    ctx.restore();
  }
  drawRoads(ctx, vis) {
    const st = this.state; if (!st || this.cam.z < 2.0 || !['political', 'terrain', 'trade'].includes(this.mode)) return;
    const rd = (id) => this.isExplored(id) ? (this.knownTerritory(id)?.roads || 0) : 0;
    const hasEngineering = (id) => { const o = this.knownTerritory(id)?.owner; return !!o && (st.research?.[o]?.known || []).includes('engineering'); };
    const tiers = { 1: [], 2: [], 3: [] }, stone = [], pavedPaths = [], ferries = [], bridges = [];
    for (const g of vis) {
      if (!(rd(g.id) > 0)) continue;
      for (const n of g.adj) {
        if (!(n > g.id && rd(n) > 0)) continue;
        const L = roadLine(g.id, n); if (!L) continue;
        const pts = L.pts.map(([x, y]) => this.toScreenFlat(x, y));
        if (L.ferry) { ferries.push(pts); continue; }
        const tier = rd(g.id) >= 2 && rd(n) >= 2 ? 3 : hasEngineering(g.id) && hasEngineering(n) ? 2 : 1;
        if (tier === 1 || tier === 3) tiers[tier].push(pts);
        else {
          const owner = this.knownTerritory(g.id)?.owner;
          const era = st.civilizations?.[owner]?.eraId || 'ancient';
          ( (ERA_INDEX[era] ?? 0) >= 5 ? pavedPaths : stone ).push(pts);
        }
        if (this.cam.z >= 5) for (const b of bridgesOf(`${g.id}|${n}`, L.pts)) bridges.push({ ...b, tid: g.id });
      }
    }
    if(this.cam.z<CITY_MODEL_ZOOM){ctx.save();ctx.strokeStyle='rgba(235,219,177,.75)';ctx.lineWidth=1;ctx.lineCap='round';ctx.beginPath();for(const pts of [...tiers[1],...tiers[3],...stone,...pavedPaths,...ferries])pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore();return;}
    const k = Math.min(1.15, Math.max(0.8, 0.62 + this.cam.z * 0.07));
    drawRoadPaths(ctx, tiers[1], 1, k);
    drawRoadPaths(ctx, stone, 2, k, 'stone');
    drawRoadPaths(ctx, pavedPaths, 2, k, 'paved');
    drawRoadPaths(ctx, tiers[3], 3, k);
    if (bridges.length) {
      ctx.save(); ctx.globalAlpha = sprAlpha(this.cam.z, 5, 6);
      // A bridge carries its own road: laid along it, over the water, and never longer than half a small town.
      const w = Math.min(34, 6.5 * spriteZoomFactor(this.cam.z));
      for (const b of bridges) {
        const o = this.knownTerritory(b.tid)?.owner, owner = o ? st.civilizations[o] : null, p = this.toScreenFlat(b.x, b.y);
        if (p.x < -w || p.x > this.CW + w || p.y < -w || p.y > this.CH + w) continue;
        drawRoadBridge(ctx, p.x, p.y, b.a, w, k, ERA_INDEX[owner?.eraId] ?? 0);
        const img = bridgeSprite(owner, b.tid); if (img) this.hit(p.x, p.y, Math.max(6, w * 0.5), { kind: 'bridge', tid: b.tid, img });
      }
      ctx.restore();
    }
    if (ferries.length) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(235,225,200,.8)'; ctx.setLineDash([2, 5]);
      ctx.beginPath(); for (const pts of ferries) pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.restore();
    }
  }
  /** The borders at war joined into whole lines, in map units (front_lines.js). Kept until the game or the fronts change. */
  frontLines(st, pid, enemies, views) {
    const sig = views.map(v => v.id + v.enemy + v.outlook.line.join()).join('|') + '/' + [...enemies].join(), c = this.frontLineCache;
    if (c && c.st === st && c.sig === sig) return c;
    const assigned = new Map(); for (const v of views) for (const id of v.outlook.line) assigned.set(id + '|' + v.enemy, v);
    const loose = [], held = new Map(views.map(v => [v.id, []]));
    for (const t of Object.values(st.territories)) {
      if (t.owner !== pid) continue; const g = GEO.byId.get(t.id); if (!g) continue;
      for (const [ax, ay, bx, by, other] of g.edges) {
        const o = other && st.territories[other]?.owner; if (!o || o === pid) continue;
        const v = assigned.get(t.id + '|' + o); if (!v && !enemies.has(o)) continue;
        const f = GEO.byId.get(other); (v ? held.get(v.id) : loose).push({ ax, ay, bx, by, tid: t.id, foe: other, own: { x: g.lx, y: g.ly }, other: { x: f?.lx ?? g.lx, y: f?.ly ?? g.ly } });
      }
    }
    return this.frontLineCache = { st, sig, loose: joinBorder(loose), held: new Map([...held].map(([id, segs]) => [id, joinBorder(segs)])) };
  }
  /** New trenches are drawn as they are dug, from one end of the line to the other. */
  showDigging(tids, level) { this.digSite = { tids: new Set(tids), level }; this.digBorn = performance.now(); this.invalidate(); }
  digGrow() { if (!this.digBorn || !this.fxOn()) return 1; const u = (performance.now() - this.digBorn) / 2200; if (u >= 1) { this.digBorn = 0; return 1; } return Math.max(.05, u); }
  /** Front lines (Hearts of Iron style). Every border where you are at war is drawn; borders held by a front take the
   *  colour of its orders: gold holds, blue falls back, red advances with teeth, orange spearheads. A trench line is
   *  earth-coloured with its barbs. Trenches appear along the line only where they have been built. */
  drawFronts(ctx) {
    const st = this.state; if (!st) return;
    const pid = st.playerCivilizationId;
    const enemies = new Set(Object.entries(st.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid)).map(([k]) => k.split('|').find(x => x !== pid)));
    const views = (this.frontViews || Object.values(st.fronts || {}).filter(f => f.owner === pid).map(f => ({ ...f, outlook: { line: f.line || [], attacking: 0 } }))).filter(v => !v.closing);
    this.frontMarks = [];
    if (!enemies.size && !views.length) return;
    const zoom = Math.min(1.5, Math.max(0.8, spriteZoomFactor(this.cam.z))), lines = this.frontLines(st, pid, enemies, views), scale = this.scale();
    // a line that crosses the edge of the map stays in one piece: each point follows the one before it
    const onScreen = l => { let last = null, at = null; return l.pts.map(p => { at = last ? { x: at.x + wrapMapDeltaX(last.x, p.x) * scale, y: at.y + (p.y - last.y) * scale } : this.toScreenFlat(p.x, p.y); last = p; return at; }); };
    const shown = l => onScreen(l).some(q => q.x > -20 && q.x < this.CW + 20 && q.y > -20 && q.y < this.CH + 20);
    const smooth = l => smoothLine({ ...l, pts: onScreen(l) }, p => p, { step: 4, soft: this.cam.z < 3 ? 2 : 3 });
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (runs, color, width, dash = []) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath(); for (const r of runs) r.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke(); ctx.setLineDash([]); };
    const loose = lines.loose.filter(shown).map(smooth); if (loose.length) { stroke(loose, 'rgba(15,10,8,.7)', 5); stroke(loose, '#b8342b', 2.6, [5, 4]); }
    const depth = tid => st.territories[tid]?.fieldWorks?.trenches || 0, digging = this.digGrow();
    for (const v of views) {
      const runs = (lines.held.get(v.id) || []).filter(shown).map(smooth).filter(r => r.length > 1); if (!runs.length) continue;
      const look = v.trenchLine ? FRONT_LOOK.trench : FRONT_LOOK[v.stance] || FRONT_LOOK.hold, sel = this.selectedFront === v.id;
      // built trenches, one dug line for each level: ours behind the front, theirs (where we can see them) before it
      const dug = (shift, has, grow, theirs) => { const t = runs.flatMap(r => trenchRuns(r, shift, has, { bay: 9 * zoom, depth: 1.7 * zoom, grow })); if (!t.length) return; stroke(t, 'rgba(30,20,12,.95)', 4.2 * zoom); stroke(t, theirs ? '#c98672' : '#d3b27c', 1.3 * zoom); };
      for (let level = 0; level < 3; level++) {
        const at = (8 + level * 7) * zoom, isNew = q => this.digSite?.tids.has(q.tid) && level === this.digSite.level;
        dug(-at, q => depth(q.tid) > level && !(digging < 1 && isNew(q)), 1);
        if (digging < 1) dug(-at, q => depth(q.tid) > level && isNew(q), digging);
        dug(at, q => depth(q.foe) > level && this.isVisible(q.foe), 1, true);
      }
      if (sel) stroke(runs, 'rgba(255,248,214,.55)', 11 * zoom);
      stroke(runs, 'rgba(15,10,8,.82)', 6.5 * zoom); stroke(runs, look.color, 3.4 * zoom, look.dash || []);
      if (look.barbs || look.teeth) {
        ctx.fillStyle = look.color; ctx.strokeStyle = look.color; ctx.lineWidth = 1.6 * zoom; ctx.beginPath();
        const step = (look.teeth ? 16 : 9) * zoom, tall = (look.teeth || look.barbs) * zoom, half = 4.5 * zoom;
        for (const r of runs) for (let d = step / 2; d < r.at(-1).d; d += step) {
          const q = r[Math.min(r.length - 1, Math.round(d / 4))], dx = -q.ny * half, dy = q.nx * half;
          if (look.teeth) { ctx.moveTo(q.x - dx, q.y - dy); ctx.lineTo(q.x + dx, q.y + dy); ctx.lineTo(q.x + q.nx * tall, q.y + q.ny * tall); ctx.closePath(); }
          else { ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + q.nx * tall, q.y + q.ny * tall); }
        }
        if (look.teeth) ctx.fill(); else ctx.stroke();
      }
      const main = runs.slice().sort((p, q) => q.length - p.length)[0], mid = main[Math.floor(main.length / 2)];
      this.frontMarks.push({ v, pts: main, x: mid.x, y: mid.y, nx: mid.nx, ny: mid.ny, color: look.color, sel });
    }
    // what the front will do, as a staff would draw it (battle_plans.js)
    const grow = this.planGrow(), at = tid => { const g = GEO.byId.get(tid); return g ? this.toScreenFlat(g.lx, g.ly) : null; };
    for (const m of this.frontMarks) {
      const o = m.v.outlook, offensive = m.v.stance === 'advance' || m.v.stance === 'spearhead', goal = o.objectiveId ? at(o.objectiveId) : null;
      if (goal) { drawThrust(ctx, { kind: offensive ? 'drive' : 'aim', from: m, to: goal, side: 1 }, { zoom, grow }); drawObjectiveMark(ctx, goal.x, goal.y, 9 * zoom, offensive ? '#ff5a45' : '#f0c75a'); }
      const plan = frontArrows(st, m.v, at), order = { gather: 0, withdraw: 1, flank: 2, main: 3 };
      for (const a of plan.sort((x, y) => order[x.kind] - order[y.kind])) { const pts = drawThrust(ctx, a, { zoom, grow, label: planLabel(a, plan.some(x => x.kind === 'flank' && x.tid === a.tid)) }); if (pts) this.fxFlows.push({ pts: [pts[2], pts[8], pts[14], pts.at(-3)].filter(Boolean), col: 'rgba(255,246,224,.8)', w: 1.6 }); }
      m.plan = plan;
    }
    ctx.restore();
  }
  /** What an order would do, written over each highlighted target. */
  drawTargetNotes(ctx) {
    if (!this.targetNotes) return;
    ctx.save(); ctx.font = '700 12px "HOE Display", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const taken = [];
    for (const [tid, text] of this.targetNotes) {
      const g = pointOf(tid); if (!g) continue;
      const p = this.toScreenFlat(g.x, g.y), w = ctx.measureText(text).width + 14, h = 20; let y = p.y - 26;
      if (p.x < -w || p.x > this.CW + w || y < 0 || y > this.CH) continue;
      for (let i = 0; i < 8 && taken.some(b => Math.abs(b.x - p.x) < (b.w + w) / 2 && Math.abs(b.y - y) < h + 2); i++) y -= h + 2;
      taken.push({ x: p.x, y, w });
      ctx.fillStyle = 'rgba(18,12,8,.92)'; ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(p.x - w / 2, y - h / 2, w, h, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe9c9'; ctx.fillText(text, p.x, y + 0.5);
    }
    ctx.restore();
  }
  /** Front badges: name and orders on the line itself. A tap opens its commands. */
  drawFrontBadges(ctx) {
    if (!this.frontMarks?.length || this.isTargeting?.()) return;
    ctx.save(); ctx.font = '700 11px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; const placed = [];
    const taken = [...this.hits.filter(h => h.info.kind === 'city').map(h => ({ x: h.x, y: h.y, r: Math.max(16, h.r) })), ...this.badges];
    for (const m of this.frontMarks) {
      if (m.sel) continue; // its orders are open: the bar already names it
      const name = m.v.name.replace(/^Army Group /, 'AG '), w = ctx.measureText(name).width + 28, h = 20;
      const { x, y } = badgePlace(m.pts, w, h, { CW: this.CW, CH: this.CH, taken, placed });
      placed.push({ x, y, w });
      ctx.fillStyle = 'rgba(18,14,10,.9)'; ctx.strokeStyle = m.color; ctx.lineWidth = m.sel ? 2.4 : 1.5; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 5); ctx.fill(); ctx.stroke();
      const ix = x - w / 2 + 11; ctx.fillStyle = m.color; ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.beginPath();
      const s = m.v.trenchLine ? 'trench' : m.v.stance;
      if (s === 'advance' || s === 'spearhead') { ctx.moveTo(ix - 4, y - 5); ctx.lineTo(ix + 5, y); ctx.lineTo(ix - 4, y + 5); ctx.closePath(); ctx.fill(); }
      else if (s === 'fallback') { ctx.moveTo(ix + 4, y - 5); ctx.lineTo(ix - 5, y); ctx.lineTo(ix + 4, y + 5); ctx.closePath(); ctx.fill(); }
      else if (s === 'trench') { ctx.moveTo(ix - 6, y + 3); ctx.lineTo(ix - 3, y - 3); ctx.lineTo(ix, y + 3); ctx.lineTo(ix + 3, y - 3); ctx.lineTo(ix + 6, y + 3); ctx.stroke(); }
      else { ctx.fillRect(ix - 4, y - 5, 3, 10); ctx.fillRect(ix + 1, y - 5, 3, 10); }
      ctx.fillStyle = '#fff3d6'; ctx.fillText(name, x - w / 2 + 21, y + 0.5);
      for (let i = -1; i <= 1; i++) this.hit(x + i * w / 3, y, h * 0.7, { kind: 'front', frontId: m.v.id });
    }
    ctx.restore();
  }
  /** A Hearts of Iron division counter: nation colour, NATO symbol of the army's main arm, divisions, strength bar. */
  drawCounter(ctx, a, civ, x, y, n, label = String(n), ids = [a.id]) {
    // counters keep to the size of a small city at every zoom, like the painted armies
    const scale = Math.min(1, Math.max(0.6, 0.6 * spriteZoomFactor(this.cam.z)));
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.translate(-x, -y);
    const W = civ.isPlayer ? 40 : 34, H = civ.isPlayer ? 22 : 19, x0 = x - W / 2, y0 = y - H / 2;
    if (ids.length > 1) { ctx.fillStyle = hsl(civ.color, -14); ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1; ctx.fillRect(x0 + 3, y0 - 3, W, H); ctx.strokeRect(x0 + 3, y0 - 3, W, H); }
    const roles = {}; for (const [u, c] of Object.entries(a.units)) { if (c <= 0) continue; const r = UNIT_BY_ID[u]?.role; if (r && r !== 'support') roles[r] = (roles[r] || 0) + c; }
    const main = Object.entries(roles).sort((p, q) => q[1] - p[1])[0]?.[0] ?? 'inf';
    const mech = main === 'inf' && Object.entries(a.units).some(([u, count]) => count > 0 && /mech|motor|powered/.test(u));
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x0 + 1.5, y0 + 2, W, H);
    ctx.fillStyle = hsl(civ.color, civ.isPlayer ? 22 : 12); ctx.fillRect(x0, y0, W, H);
    const sel = ids.includes(this.selectedArmy); ctx.lineWidth = sel ? 2.8 : civ.isPlayer ? 2 : 1.2; ctx.strokeStyle = sel ? '#fff3c4' : civ.isPlayer ? '#f0c75a' : '#1b1712'; ctx.strokeRect(x0, y0, W, H);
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
    // divisions
    ctx.fillStyle = '#1b1712'; ctx.font = `800 ${civ.isPlayer ? 11 : 10}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x0 + bw + 3 + (W - bw - 3) / 2, y0 + (H - 4) / 2 + 0.5);
    // strength bar (share of a full 12-division army)
    const full = Math.min(1, n / 12);
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x0, y0 + H - 4, W, 4); ctx.fillStyle = full > 0.5 ? '#5fc24a' : full > 0.25 ? '#e3c13b' : '#e0483c'; ctx.fillRect(x0, y0 + H - 4, W * full, 4);
    if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x0 + W - 3, y0 + 3, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
    this.badges.push({ x, y, r: Math.max(9, W * scale / 2), armyId: a.id, stack: ids });
    if (sel) this.selPos = { x, y, r: W * scale / 2 + 4 };
  }
  /** Only the player's logistics and known port blockades; never expose foreign army routes. */
  drawSupply(ctx) {
    const st=this.state;if(this.mode!=='supply'||!st)return;
    const pid=st.playerCivilizationId;
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    for(const a of Object.values(st.armies||{})){
      if(a.owner!==pid)continue;
      const status=armySupplyStatus(st,a), points=withCanals(status.path).map(pointOf).filter(Boolean).map(p=>this.toScreenFlat(p.x,p.y));
      if(!points.length)continue;
      ctx.strokeStyle=status.supplied?(status.kind==='sea'?'#67c9e8':'#9fe29b'):'#f36a63';ctx.lineWidth=3;
      ctx.setLineDash(status.kind==='sea'?[7,4]:[]);
      for(let i=1;i<points.length;i++){
        const p=points[i-1],q=points[i];if(Math.abs(p.x-q.x)>this.CW*.85)continue;
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
      }
      const p=points[0];ctx.setLineDash([]);ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.stroke();
      if(!status.supplied){ctx.beginPath();ctx.moveTo(p.x-5,p.y-5);ctx.lineTo(p.x+5,p.y+5);ctx.moveTo(p.x+5,p.y-5);ctx.lineTo(p.x-5,p.y+5);ctx.stroke();}
    }
    for(const t of Object.values(st.territories||{})){
      if(t.owner!==pid||(!t.blockadedBy&&!((t.orbitalBlockadeUntil||0)>st.turn)))continue;
      const g=pointOf(t.id);if(!g)continue;const p=this.toScreenFlat(g.x,g.y);
      ctx.strokeStyle='#f6b94d';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,12,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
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
      const pts = followRoads(withCanals(r.path), pointOf).map(g => this.toScreenFlat(g.x, g.y));   // land legs follow the road paths
      ctx.lineWidth = mine ? 3 : 1.6; ctx.setLineDash(r.kind === 'sea' ? [7, 5] : []);
      ctx.strokeStyle = r.cut ? 'rgba(200,60,50,.7)' : mine ? 'rgba(246,212,110,.95)' : 'rgba(246,212,110,.45)';
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
      if (!r.cut && (mine || this.mode === 'trade') && this.fxRoutes.length < 24) this.fxRoutes.push({ pts, seed: this.fxRoutes.length });   // caravans and ships (0.35)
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
  /** Everything drawn for one army or fleet: a small body of troops standing on the ground beside its city, its own
   *  nation's flag, and its strength. Several of a nation's armies in one place share a marker (stack = how many). */
  drawArmyMarker(ctx, a, civ, rel, x, y, g, s, { n, label, fleet = false, stack = 1, ids = [a.id] }) {
    const z = this.cam.z, sel = ids.includes(this.selectedArmy), tier = n >= 8 ? 2 : n >= 4 ? 1 : 0;
    const w = armyMarkerWidth(tier, z, g?.inner ? g.inner * s : Infinity, fleet), k = Math.max(1, Math.min(1.45, w / 24));
    const sp = fleet ? fleetSprite(civ, a.territoryId, a) : armySprite(civ, a.territoryId, tier, rel === 'enemy' ? 'enemy' : 'friendly');
    const RIM = { player: '#f6d56a', enemy: '#ff6b60', ally: '#7fe3a8', neutral: '#d8ccb4' }[rel];
    const PILL = { player: '#123a7a', enemy: '#a61b22', ally: '#19663e', neutral: hsl(civ.color, -12) }[rel];
    if (!sp) { this.drawCompactArmy(ctx, a, civ, rel, x, y - 6, label, fleet, ids); return; }
    const h = w * sp.height / sp.width, gr = groundOf(sp), left = x - w / 2, top = y - gr.cy * h, foot = footing(sp, left, top, w, h);
    ctx.save();
    if (fleet) {   // a hull sits in its own wake, not on a shadow above the water
      ctx.fillStyle = 'rgba(196,222,232,.34)'; ctx.beginPath(); ctx.ellipse(x, foot.bottom - h * 0.05, w * 0.52, Math.max(1.6, h * 0.11), 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(4,16,28,.23)'; ctx.beginPath(); ctx.ellipse(x, foot.bottom - h * 0.03, w * 0.42, Math.max(1, h * 0.065), 0, 0, 7); ctx.fill();
    } else drawFooting(ctx, sp, left, top, w, h, 0.18);
    if (sel || rel === 'enemy' || rel === 'ally') {
      ctx.strokeStyle = sel ? '#fff3c4' : RIM; ctx.globalAlpha = sel ? 1 : 0.75; ctx.lineWidth = sel ? 1.8 : 1.1;
      ctx.beginPath(); ctx.ellipse(foot.x, foot.y, foot.rx * 1.12, foot.ry * 1.18, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // the nation's flag stands behind the men (or flies at the stern), so its foot is hidden by them
    const fw = Math.max(9, Math.min(26, w * 0.56)), fh = fw * 2 / 3, px = fleet ? left + w * 0.2 : left + w * 0.72, pTop = top - fh * (fleet ? 0.25 : 0.62);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#2b2115'; ctx.lineWidth = Math.max(1, w * 0.045);
    ctx.beginPath(); ctx.moveTo(px, pTop - 0.5); ctx.lineTo(px, top + h * 0.45); ctx.stroke();
    ctx.imageSmoothingQuality = 'high'; drawMarkerOutline(ctx,sp,left,top,w,h); ctx.drawImage(sp, left, top, w, h);   // plain art: shading darkens figures this small
    this.drawArmyFlag(ctx, civ, px, pTop, fw, fh);
    // strength, at the foot of the formation
    ctx.font = `800 ${(7.6 * k).toFixed(1)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ph = 9.4 * k, pw = Math.max(ph, ctx.measureText(label).width + 5 * k), cx = x + w * 0.5, cy = foot.bottom - ph * 0.3;
    const pill = (dx, dy) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - pw / 2 + dx, cy - ph / 2 + dy, pw, ph, ph / 2); else ctx.rect(cx - pw / 2 + dx, cy - ph / 2 + dy, pw, ph); ctx.fillStyle = PILL; ctx.fill(); ctx.strokeStyle = sel ? '#fff3c4' : RIM; ctx.lineWidth = 1; ctx.stroke(); };
    for (let q = Math.min(2, stack - 1); q > 0; q--) pill(q * 2.1, -q * 2.1);
    pill(0, 0); ctx.fillStyle = '#fff'; ctx.fillText(label, cx, cy + 0.4);
    const leader = ids.map(id => this.state.armies[id]?.generalId).find(Boolean);
    if (leader) {   // a general: his portrait once there is room, otherwise a gold star
      const gp = this.state.greatPeople?.[leader], r = Math.min(13, w * 0.2);
      if (r < 6 || !this.drawCommander(ctx, civ, gp, left + r * 0.35, foot.bottom - r * 0.7, r)) { ctx.fillStyle = '#ffe28a'; ctx.strokeStyle = '#1b1204'; ctx.lineWidth = 0.8; starPath(ctx, left + 1, foot.bottom - 2, 3.4 * k); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
    // aircraft that fly with the army pass overhead, with their shadow on the ground below
    if (!fleet && z >= CITY_MODEL_ZOOM + 2 && Object.entries(a.units || {}).some(([u, c]) => c > 0 && UNIT_BY_ID[u]?.air)) {
      const air = flightSprite(civ, a.territoryId);
      if (air) {
        const aw = w * 0.6, ah = aw * air.height / air.width, ax = x - w * 0.75; ctx.save(); ctx.fillStyle = 'rgba(8,8,6,.22)';
        ctx.beginPath(); ctx.ellipse(ax, foot.y + 2, aw * 0.3, aw * 0.09, 0, 0, 7); ctx.fill(); ctx.drawImage(air, ax - aw / 2, top - fh - ah * 0.7, aw, ah); ctx.restore();
      }
    }
    this.badges.push({ x, y: top + h * 0.5, r: Math.max(9, w * 0.52), armyId: a.id, stack: ids });
    if (sel) this.selPos = { x: foot.x, y: foot.y - h * 0.18, r: w * 0.5 + 4 };
    if (a.owner === this.state.playerCivilizationId) {
      const bs = Math.max(9, Math.min(15, w * 0.6));
      armyStatuses(this.state, a).slice(0, 2).forEach((q, i) => this.drawStatus(ctx, q, left - bs * 0.55, top + bs * 0.5 + i * (bs + 1), bs, a.territoryId));
    }
  }
  /** A general's portrait in a small round frame. Returns false while the portrait is still loading. */
  drawCommander(ctx, civ, gp, x, y, r) {
    if (!gp?.alive) return false;
    const key = portraitArt(gp, civ); let img = commanderCache.get(key);
    if (!img) { img = new Image(); img.onload = () => this.invalidate(); img.src = key; commanderCache.set(key, img); while (commanderCache.size > 64) commanderCache.delete(commanderCache.keys().next().value); }
    else { commanderCache.delete(key); commanderCache.set(key, img); }
    if (!img.complete || !img.naturalWidth) return false;
    const d = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#1d1811'; ctx.fill(); ctx.clip();
    ctx.drawImage(img, (img.naturalWidth - d) / 2, 0, d, d, x - r, y - r, r * 2, r * 2); ctx.restore();
    ctx.strokeStyle = '#e6c56f'; ctx.lineWidth = Math.max(1, r * 0.14); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    return true;
  }
  /** The nation's own flag as a small ready-to-draw picture, shared by its cities and armies (pic is null while it loads). */
  nationFlag(civ) {
    if (!civ) return null;
    let entry = this.flagCache.get(civ.id); if (entry) return entry;
    const markup = flagSvg(civ, 'sm'); entry = markup && mapFlagCache.get(markup);
    if(entry){mapFlagCache.delete(markup);mapFlagCache.set(markup,entry);}
    if (markup && !entry) {
      const svg = markup.match(/<svg[\s\S]*?<\/svg>/)?.[0]; entry = { pic: null, owners: new Set() }; mapFlagCache.set(markup, entry);
      if (svg) {
        const img = new Image(), external = svg.match(/<image[^>]*href="([^"]+)"/), made = entry;
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = 96; c.height = 64; const g = c.getContext('2d');
          g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, 96, 64); made.pic = c; for (const v of made.owners) if(!v.dead)v.invalidate(); made.owners.clear();trimMapFlags();
        };
        img.onerror=()=>{made.failed=true;for(const v of made.owners)if(!v.dead)v.invalidate();made.owners.clear();trimMapFlags();};
        img.src = external ? external[1] : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64" '));
      }else entry.failed=true;
      trimMapFlags();
    }
    if (entry && !entry.pic && !entry.failed && !this.dead) entry.owners.add(this);
    if (entry) this.flagCache.set(civ.id, entry);
    return entry;
  }
  /** The nation's own flag; a plain cloth in its colour until the picture is ready. */
  drawArmyFlag(ctx, civ, x, y, w, h) {
    const pic = this.nationFlag(civ)?.pic;
    if (pic) ctx.drawImage(pic, x, y, w, h); else { ctx.fillStyle = hsl(civ.color); ctx.fillRect(x, y, w, h); }
    ctx.strokeStyle = 'rgba(29,24,17,.95)'; ctx.lineWidth = Math.max(0.7, w * 0.05); ctx.strokeRect(x, y, w, h);
  }
  /** Mid zoom, where cities are still dots: an army is a small shield in its nation's colour, a fleet a small sail. */
  drawCompactArmy(ctx, a, civ, rel, x, y, label, fleet, ids = [a.id]) {
    const rim = { player: '#ffe9a8', ally: '#7fe3a8', enemy: '#ff6b60', neutral: '#d8ccb4' }[rel] || '#d8ccb4', sel = ids.includes(this.selectedArmy);
    const w = 7.4, h = 7.8; ctx.save(); ctx.fillStyle = hsl(civ.color, civ.isPlayer ? 6 : -6); ctx.strokeStyle = 'rgba(12,10,8,.9)'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (fleet) { ctx.moveTo(x - w / 2 - 1, y - 0.5); ctx.lineTo(x + w / 2 + 1, y - 0.5); ctx.lineTo(x + w / 2 - 1.6, y + h / 2 - 1); ctx.lineTo(x - w / 2 + 1.6, y + h / 2 - 1); ctx.closePath(); ctx.moveTo(x, y - 1); ctx.lineTo(x, y - h / 2 - 1); ctx.lineTo(x + w * 0.42, y - 1.4); ctx.closePath(); }
    else { ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x + w / 2, y - h / 2); ctx.lineTo(x + w / 2, y + h * 0.1); ctx.quadraticCurveTo(x + w * 0.38, y + h * 0.36, x, y + h / 2); ctx.quadraticCurveTo(x - w * 0.38, y + h * 0.36, x - w / 2, y + h * 0.1); ctx.closePath(); }
    ctx.lineWidth = sel ? 4 : 2.6; ctx.stroke(); ctx.lineWidth = sel ? 2.2 : 1.2; ctx.strokeStyle = sel ? '#fff3c4' : rim; ctx.stroke(); ctx.fill();
    if (ids.length > 1) { ctx.fillStyle = '#fff'; ctx.font = '800 6.5px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(ids.length), x, y - 0.4); }
    ctx.restore();
    this.badges.push({ x, y, r: 9, armyId: a.id, stack: ids });
  }
  marchPosition(id){
    const m=this.marchAnimations?.get(id);if(!m)return null;
    const f=Math.max(0,Math.min(1,(performance.now()-m.start)/(m.end-m.start)));
    const d=f*m.lengths.at(-1);let i=1;while(i<m.lengths.length-1&&m.lengths[i]<d)i++;
    const t=(d-m.lengths[i-1])/Math.max(0.00001,m.lengths[i]-m.lengths[i-1]),a=m.pts[i-1],b=m.pts[i];
    return {x:wrapMapX(a.x+wrapMapDeltaX(a.x,b.x)*t),y:a.y+(b.y-a.y)*t};
  }
  /** Immutable session state lets camera frames reuse grouping and unit totals.
   * Explicit setState/setIntelligence calls also invalidate same-object tool updates.
   */
  armyGroups() {
    const st = this.state, marches = this.marchAnimations, marchCount = marches?.size || 0, cache = this.armyGroupCache;
    if (cache && cache.state === st && cache.visible === this.visSet && cache.marches === marches && cache.marchCount === marchCount) return cache;
    const places = new Map(), totals = new Map();
    for (const a of Object.values(st.armies)) {
      if (a.owner !== st.playerCivilizationId && !this.isVisible(a.territoryId)) continue;
      const civ = st.civilizations[a.owner]; if (!civ) continue;
      const fleet = isFleetA(a), marchingId = marches?.has(a.id) ? a.id : null;
      const key = marchingId ? `m|${a.id}` : `${a.owner}|${fleet ? 'f' : 'l'}`;
      if (!places.has(a.territoryId)) places.set(a.territoryId, new Map());
      const groups = places.get(a.territoryId);
      if (!groups.has(key)) groups.set(key, { civ, fleet, marchingId, list: [] });
      groups.get(key).list.push(a);
      totals.set(a.id, Object.values(a.units).reduce((sum,n) => sum+n,0));
    }
    this.armyGroupBuilds = (this.armyGroupBuilds || 0) + 1;
    return this.armyGroupCache = {state:st,visible:this.visSet,marches,marchCount,places,totals};
  }
  drawArmies(ctx, s) {
    const st = this.state; this.badges = []; if (!st) return;
    const z = this.cam.z;
    if(z<CITY_DOT_ZOOM&&this.mode==='political'&&!this.isTargeting?.())return;
    const { places, totals } = this.armyGroups();
    const total = a => totals.get(a.id) || 0, jobs = [];
    for (const [tid, groups] of places) {
      const point = pointOf(tid); if (!point) continue;
      const atSea = isZone(tid), g = atSea ? null : GEO.byId.get(tid), mark = this.cityMarkerLayout?.get(tid);
      const cityHalf = mark?.mode === 'sprite' ? mark.w * 0.4 : mark?.mode === 'dot' ? mark.r : 0, room = g ? g.inner * s : Infinity;
      const order = [...groups.values()].sort((p, q) => (q.civ.isPlayer ? 1 : 0) - (p.civ.isPlayer ? 1 : 0));
      let onLand = 0, afloat = 0;
      for (const { civ, fleet, marchingId, list } of order) {
        const marching = marchingId ? this.marchPosition(marchingId) : null;
        list.sort((p, q) => Number(q.id === this.selectedArmy) - Number(p.id === this.selectedArmy) || total(q) - total(p) || String(p.id).localeCompare(String(q.id)));
        const a = list[0], sum = list.reduce((q, b) => q + total(b), 0);
        const { n, label } = civ.isPlayer ? { n: sum, label: String(sum) } : this.armySize(a, total(a));
        const w = z < CITY_MODEL_ZOOM ? 9 : armyMarkerWidth(n >= 8 ? 2 : n >= 4 ? 1 : 0, z, room, fleet);
        let x, y;
        if (marching) { const p = this.toScreenFlat(marching.x, marching.y); x = p.x; y = p.y; }
        else if (atSea) { const p = this.toScreenFlat(point.x, point.y); x = p.x + (afloat - (order.length - 1) / 2) * w * 1.5; y = p.y; afloat++; }
        else if (fleet) {   // in harbour: on the water off the nearest shore, never on the land itself
          const b = harbourOf(g), p = b ? this.toScreenFlat(b.x, b.y) : this.toScreenFlat(point.x, point.y);
          x = p.x + (b ? b.ux * w * 0.7 - b.uy * afloat * w * 1.2 : 0); y = p.y + (b ? b.uy * w * 0.55 + b.ux * afloat * w * 0.8 : room * 0.6); afloat++;
        } else {            // beside the city, on the same ground line, and inside its own land
          const p = this.toScreenFlat(point.x, point.y), step = w * 1.18, reach = Math.max(cityHalf + w * 0.52, Math.min(cityHalf + w * 0.62 + 2, room * 0.92));
          const col = onLand % 2, line = Math.floor(onLand / 2);
          x = p.x + (cityHalf ? reach + col * Math.min(step, Math.max(w * 0.7, room - reach)) : (onLand - (order.length - 1) / 2) * step);
          y = p.y + (cityHalf ? w * 0.1 : 0) + line * w * 0.75; onLand++;
        }
        if (x < -40 || x > this.CW + 40 || y < -40 || y > this.CH + 40) continue;
        jobs.push({ a, civ, x, y, g, n, label, fleet, ids: list.map(b => b.id) });
        if (z >= CITY_MODEL_ZOOM && !marching && this.fxAmbient.length < 14) { const age = ERA_INDEX[civ.eraId] ?? 0, k = Math.max(.8, Math.min(1.6, w / 26)); if (fleet && (atSea || a.order)) this.fxAmbient.push({ kind: 'station', x, y: y + 2, k, age, seed: rndOf(a.id) }); else if (!fleet && !a.order && age <= 4 && !isAirGroup(a)) this.fxAmbient.push({ kind: 'camp', x: x + w * .72, y: y + w * .2, k: k * .8, age, seed: rndOf(a.id) }); }
      }
    }
    // far ones first, so nearer troops stand in front
    jobs.sort((p, q) => p.y - q.y);
    for (const { a, civ, x, y, g, n, label, fleet, ids } of jobs) {
      const rel = this.armyRelation(st, civ);
      if (z < CITY_MODEL_ZOOM) this.drawCompactArmy(ctx, a, civ, rel, x, y, label, fleet, ids);
      else if (!fleet && this.basicCounters) this.drawCounter(ctx, a, civ, x, y - 5, n, label, ids);
      else this.drawArmyMarker(ctx, a, civ, rel, x, y, g, s, { n, label, fleet, stack: ids.length, ids });
    }
    for (const badge of this.badges) badge.territoryId = st.armies[badge.armyId]?.territoryId;
    this.drawSightings(ctx);
    this.drawHistoricBattles(ctx);   // Release 1.0
    this.drawFrontlines(ctx);        // Release 1.0
    this.drawActiveBattles(ctx);
  }
  /** Actual constructed defenses; no fieldwork is implied by research alone. */
  drawWarfareInfrastructure(ctx,vis){
    if(this.cam.z<LOD.ARMY_SPRITE_START)return;
    const st=this.state;if(!st)return;ctx.save();ctx.lineJoin='round';
    const fronted=new Set((this.frontViews||[]).filter(v=>!v.closing).flatMap(v=>v.outlook.line)); // drawn along the front itself
    if(this.era()==='future'&&!this.futureArt){this.futureArt=true;futureSprite('dropship_flying');futureSprite('orbital_fleet');} // ready before the first landing
    const landed=new Map(Object.values(st.armies||{}).filter(a=>a.lastDropTurn!=null&&a.dropSupplyUntil>st.turn&&!a.order).map(a=>[a.territoryId,a]));
    for(const g of vis){
      if(!this.isVisible(g.id))continue;
      const t=st.territories[g.id],fw=t?.fieldWorks||{},city=st.cities[g.id], p=this.toScreenFlat(g.lx,g.ly);
      if(p.x<-30||p.y<-30||p.x>this.CW+30||p.y>this.CH+30)continue;
      const x=p.x-14,y=p.y+19;
      if(fw.trenches&&!fronted.has(g.id)){
        for(let level=0;level<Math.min(3,fw.trenches);level++){
          ctx.beginPath();for(let i=0;i<7;i++){const xx=x+i*4,yy=y+level*5+(i%2?3:0);if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}
          ctx.lineWidth=3.5;ctx.strokeStyle='#372b20';ctx.stroke();ctx.lineWidth=1.2;ctx.strokeStyle='#c8aa79';ctx.stroke();
        }
      }
      if(fw.earthworks){ // a bank with its ditch: hachures point down the slope
        ctx.beginPath();ctx.arc(p.x,p.y+4,20,.2*Math.PI,.8*Math.PI);ctx.lineWidth=5;ctx.strokeStyle='#33271a';ctx.stroke();ctx.lineWidth=2.4;ctx.strokeStyle='#a58557';ctx.stroke();
        ctx.beginPath();for(let i=0;i<=8;i++){const a=(.2+.6*i/8)*Math.PI;ctx.moveTo(p.x+Math.cos(a)*21,p.y+4+Math.sin(a)*21);ctx.lineTo(p.x+Math.cos(a)*25,p.y+4+Math.sin(a)*25);}ctx.lineWidth=1.3;ctx.strokeStyle='#d9bb86';ctx.stroke();
      }
      if(fw.star_redoubt){ // the plan of a bastion fort, clear of the city name above it
        ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?3.6:8;ctx[i?'lineTo':'moveTo'](p.x+24+Math.cos(a)*r,p.y+27+Math.sin(a)*r);}ctx.closePath();ctx.fillStyle='#8d7f6a';ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#2b2118';ctx.stroke();
      }
      if(fw.aa_nest||fw.orbital_gun||fw.missile_site){ // smaller than the city, beside it, and clear of its name below and its flag at the top right
        const k=Math.max(.75,Math.min(1.7,.75*spriteZoomFactor(this.cam.z))),near=16+18*k;
        if(fw.aa_nest)this.addGunSite(ctx,g.id,'aa_nest','air',p.x-near,p.y-1,k);
        if(fw.missile_site)drawLaunchSite(ctx,p.x-near*.72,p.y-near*.68,k,fieldWorkTier(st,t.owner,'missile_site').level);
        if(fw.orbital_gun)this.addGunSite(ctx,g.id,'orbital_gun','orbit',p.x+near,p.y-1,k);
      }
      if((t?.orbitalBlockadeUntil||0)>st.turn){const img=futureSprite('orbital_fleet');if(img){const w=Math.min(74,46*spriteZoomFactor(this.cam.z)),h=w*img.height/img.width;ctx.globalAlpha=.95;ctx.drawImage(img,p.x-w/2,p.y-30-h,w,h);ctx.globalAlpha=1;}}
      if(t?.blockadedBy || (t?.orbitalBlockadeUntil||0)>st.turn){ctx.strokeStyle='#d98a71';ctx.lineWidth=2;ctx.setLineDash([3,3]);ctx.beginPath();ctx.arc(p.x,p.y,18,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
      if(city?.buildings?.includes('shield_generator') && (city.shieldDisabledUntil||0)<=st.turn && !city.ruins){if(this.cam.z<Math.max(CITY_MODEL_ZOOM,LOD.WORK_ICONS)){const img=futureSprite('shield_dome');if(img)ctx.drawImage(img,p.x-44,p.y-18,26,26*img.height/img.width);}}
      const camp=landed.get(g.id);if(camp){ // a landing: the burnt circle with its crates, and the ship while it is still on the ground
        const k=Math.max(.8,Math.min(1.9,.9*spriteZoomFactor(this.cam.z))),cx=p.x-30*k,cy=p.y+30*k,zone=futureSprite('drop_zone'),ship=camp.lastDropTurn>=st.turn-1&&futureSprite('dropship_landed');
        if(zone)ctx.drawImage(zone,cx-17*k,cy-17*k*zone.height/zone.width,34*k,34*k*zone.height/zone.width);
        if(ship)ctx.drawImage(ship,cx-13*k,cy-4*k-20*k*ship.height/ship.width,26*k,26*k*ship.height/ship.width);
      }
    }
    ctx.restore();
  }
  /** One anti-aircraft site or orbital cannon: its base on the map, its weapon on the effects layer (air_defence_fx.js). */
  addGunSite(ctx,tid,work,kind,x,y,k){
    const st=this.state,owner=st.territories[tid].owner;if(!owner||this.fxGuns.length>=40)return;
    const tier=fieldWorkTier(st,owner,work).level,fired=(st.airDefenceFire||[]).find(q=>q.tid===tid&&q.kind===kind&&q.owner===owner),pt=fired&&pointOf(fired.target);
    this.gunFoes??=new Map();if(this.gunFoes.state!==st){this.gunFoes.clear();this.gunFoes.state=st;}
    if(!this.gunFoes.has(owner))this.gunFoes.set(owner,new Set(Object.entries(st.diplomacy||{}).filter(([key,r])=>r.status==='war'&&key.split('|').includes(owner)).map(([key])=>key.split('|').find(id=>id!==owner))));
    drawSiteBase(ctx,{x,y,k,tier,kind});
    this.fxGuns.push({id:tid+work,x,y,k,tier,kind,reach:(tier?190:130)*k,enemies:this.gunFoes.get(owner),firedAt:pt?this.toScreenFlat(pt.x,pt.y):null});
  }
  /** Every air and drone group of the player flies where its order sends it: over its base, its post, our troops or their city. */
  addGroupPatrols(sites) {
    const st = this.state, pid = st.playerCivilizationId, civ = st.civilizations[pid], e = ERA_INDEX[civ.eraId] ?? 0, plane = e >= 7 ? 'orbital' : e >= 6 ? 'jet' : 'prop';
    const foes = new Set(Object.entries(st.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid)).map(([k]) => k.split('|').find(x => x !== pid)));
    for (const a of Object.values(st.armies)) {
      if (a.owner !== pid || !isAirGroup(a)) continue;
      const drone = isDroneGroup(a), mission = a.airOrder?.mission || (drone ? droneMissionOf(civ) : civ.airMission || 'superiority'), home = pointOf(a.territoryId); if (!home) continue;
      const near = ids => ids.map(id => ({ id, p: pointOf(id) })).filter(x => x.p).map(x => ({ ...x, d: Math.hypot(wrapMapDeltaX(home.x, x.p.x), x.p.y - home.y) })).sort((x, y) => x.d - y.d)[0];
      const reach = Math.max(20, ...Object.keys(a.units).map(u => UNIT_BY_ID[u]?.radius || 0));
      let goal = mission === 'guard' && a.airOrder?.tid ? near([a.airOrder.tid]) : null;
      if (mission === 'bombing' && foes.size) goal = near(Object.values(st.cities).filter(c => foes.has(st.territories[c.territoryId]?.owner) && !c.ruins && this.isVisible(c.territoryId)).map(c => c.territoryId));
      if (mission === 'cas' && foes.size) goal = near(Object.values(st.armies).filter(x => x.owner === pid && !isAirGroup(x) && !isFleetA(x)).map(x => x.territoryId));
      const spot = goal && goal.d <= reach ? goal : { id: a.territoryId, p: home }, p = this.toScreenFlat(spot.p.x, spot.p.y), n = Object.values(a.units).reduce((q, w) => q + w, 0);
      sites.push({ id: 'g:' + a.id, tid: spot.id, x: p.x, y: p.y, priority: 3, kind: 'air', plane, side: 'player', group: true, drone, power: n * 5, civ, direction: 1, strike: false, unmanned: drone, color: '#cfe6ee', mission: mission === 'cas' && !foes.size ? 'superiority' : mission, superiority: false });
    }
  }
  /** Air cover over fronts: the player's own, and the enemy's where the player can see it. Labels for the player's
   *  sectors; the aircraft themselves fly on the effects layer (air_patrols.js), or as a quick pass if their art is missing. */
  drawFrontAirCover(ctx){
    const st=this.state,pid=st?.playerCivilizationId;if(!pid||this.cam.z<LOD.ARMY_SPRITE_START)return;
    const sites=[];
    for(const f of Object.values(st.fronts||{})){
      const side=f.owner===pid?'player':f.enemy===pid?'enemy':null;if(!side)continue;
      const civ=st.civilizations[f.owner];if(!civ)continue;
      const e=ERA_INDEX[civ.eraId]??0,kind=e>=7?'orbital':e>=6?'jet':'prop';
      for(const q of f.airCoverage||[]){
        const pt=pointOf(q.tid);if(!pt||!this.isVisible(q.tid))continue;const p=this.toScreenFlat(pt.x,pt.y);
        sites.push({id:f.id+':'+q.tid,tid:q.tid,x:p.x,y:p.y,priority:side==='player'?2:1,kind:'air',plane:kind,side,power:q.power,civ,direction:1,strike:false,unmanned:q.unmanned>0&&q.unmanned>=q.power*.5,color:q.superiority?'#a8d7dd':'#d4bb8f',mission:q.mission,superiority:q.superiority});
      }
    }
    this.addGroupPatrols(sites);
    const vp={minX:0,minY:0,maxX:this.CW,maxY:this.CH},chosen=selectWarfareEffects(sites,vp,this.lodTier(),12);
    const sides=new Map();for(const q of chosen)sides.set(q.tid,(sides.get(q.tid)||new Set()).add(q.side));
    ctx.save();ctx.font='700 10px system-ui';ctx.textAlign='center';
    for(const q of chosen){
      const img=q.drone?droneSprite():flightSprite(q.civ,q.tid);
      if(img)this.fxAirPatrols.push({id:q.id,tid:q.tid,x:q.x,y:q.y,img,power:q.power,mission:q.mission,kind:q.plane,side:q.side,owner:q.civ.id,contested:sides.get(q.tid).size>1});
      else if(q.side==='player')this.fxWarfare.push(q);
      if(q.side==='player'&&!q.group){ctx.fillStyle=q.color;ctx.fillText(q.mission==='cas'?'CAS':q.superiority?'AIR+':'AIR',q.x,q.y-39);}
    }
    ctx.restore();
  }
  /** Is one of the player's own battles still being fought here? */
  ownBattleAt(tid) {
    const st = this.state, pid = st?.playerCivilizationId; if (!pid) return false;
    if (this.ownBattles?.state !== st) this.ownBattles = { state: st, at: new Set(Object.values(st.activeEngagements || {}).filter(e => e.attackerId === pid || e.defenderId === pid).map(e => e.territoryId)) };
    return this.ownBattles.at.has(tid);
  }
  /** Live campaign engagements are distinct from historic monuments. Only the player's own battles are shown. */
  drawActiveBattles(ctx) {
    this.activeBattleMarkers = [];
    const st = this.state, pid = st?.playerCivilizationId;
    if (!pid) return;
    const grouped = new Map();
    for (const e of Object.values(st.activeEngagements || {})) {
      if (e.attackerId !== pid && e.defenderId !== pid) continue;
      if (![...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].some(id => st.armies[id]?.owner === pid && st.armies[id]?.territoryId === e.territoryId)) continue;
      if (!grouped.has(e.territoryId)) grouped.set(e.territoryId, []);
      grouped.get(e.territoryId).push(e);
    }
    ctx.save();
    for (const [tid, battles] of grouped) {
      const pt = pointOf(tid); if (!pt) continue;
      const p = this.toScreenFlat(pt.x, pt.y);
      if (p.x < -40 || p.y < -40 || p.x > this.CW + 40 || p.y > this.CH + 40) continue;
      const sorted = battles.sort((a,b) => String(a.key).localeCompare(String(b.key)));
      for (let i = 0; i < sorted.length; i++) {
        // over the roofs of the city, clear of its flag; the city, its name and the armies beside it stay in sight
        const mark = this.cityMarkerLayout?.get(tid), focus = this.cityFocus === tid && this.selected === tid ? 30 : 0, top = (mark?.mode === 'sprite' ? mark.bounds.top - 17 : p.y - 33) - focus;
        const e = sorted[i], x = p.x + (i - (sorted.length - 1) / 2) * 30 - (mark?.mode === 'sprite' ? 5 : 0), y = top;
        const ownAtt = e.attackerId === pid, own = ownAtt ? e.attackerResolve : e.defenderResolve, enemy = ownAtt ? e.defenderResolve : e.attackerResolve;
        // the bubble answers "who is winning?": our share of the fight, from the strength and the nerve both sides have left
        const R0 = e.lastRound || {}, sOwn = (ownAtt ? R0.attackerStrength : R0.defenderStrength) || 1, sFoe = (ownAtt ? R0.defenderStrength : R0.attackerStrength) || 1;
        const a0 = sOwn * Math.max(5, own ?? 70), b0 = sFoe * Math.max(5, enemy ?? 70), share = Math.max(1, Math.min(99, Math.round(a0 / (a0 + b0) * 100)));
        const color = share >= 56 ? '#5fc26a' : share >= 45 ? '#f0b93f' : '#ef5a4a', tip = share >= 56 ? '#2f7d3a' : share >= 45 ? '#8a6410' : '#96281d';
        ctx.beginPath(); ctx.arc(x,y+1.5,15,0,Math.PI*2); ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x,y,14,0,Math.PI*2); ctx.fillStyle=tip; ctx.fill(); ctx.strokeStyle='#17120d'; ctx.lineWidth=4; ctx.stroke();
        ctx.beginPath(); ctx.arc(x,y,14,-Math.PI/2,-Math.PI/2+Math.PI*2*share/100); ctx.strokeStyle=color; ctx.lineWidth=2.6; ctx.stroke();
        ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#fff'; ctx.font='800 13px "HOE Display", system-ui, sans-serif'; ctx.fillText(String(share),x,y+3);
        if(e.naval){ctx.font='700 8px system-ui';ctx.fillText('⚓',x,y-7);}else drawSwords(ctx,x,y-7,8.5,'#fff','rgba(0,0,0,.35)');
        this.activeBattleMarkers.push({x,y,r:15,battleId:e.key});
        const cue=e.visualCues||{}, round=e.lastRound||{};
        const priority=tid===this.selected?10:5;
        if(this.cam.z>=CITY_MODEL_ZOOM){
          if(!e.naval && !this.fxBattles.some(b=>b.tid===tid) && (cue.ranged||cue.artillery||cue.energy)){
            this.fxBattles.push({tid,id:e.key,x:p.x,y:p.y,era:cue.energy?'future':cue.artillery?'industrial':'ancient',priority});
          }
          const add=(kind,extra={})=>this.fxWarfare.push({id:e.key+kind+String(extra.direction||''),tid,x:p.x,y:p.y,priority,kind,...extra});
          if(e.naval)add('naval');
          if(cue.artillery)add('artillery');
          if(cue.electronic)add('electronic');
          if(round.attackerAirPower>0)add('air',{direction:1,art:flightSprite(st.civilizations[e.attackerId],tid),color:'#dbe8ed',unmanned:round.attackerUnmanned>0 && round.attackerUnmanned>=round.attackerAirPower*.5,strike:round.attackerAirMission==='cas' && round.attackerAirPower>=round.defenderAirPower});
          if(round.defenderAirPower>0)add('air',{direction:-1,art:flightSprite(st.civilizations[e.defenderId],tid),color:'#d7b3a3',unmanned:round.defenderUnmanned>0 && round.defenderUnmanned>=round.defenderAirPower*.5,strike:round.defenderAirMission==='cas' && round.defenderAirPower>=round.attackerAirPower});
        }
      }
    }
    ctx.restore();
  }
  /** Release 1.0 API: a one-off effect at a territory (battle, war, build, peace, artillery, orbital strike…), drawn by the 0.35 effects layer. */
  triggerEffect(kind, territoryId, fromTid = null) {
    if (!territoryId || !this.fxOn?.()) return;
    const pt = pointOf(territoryId); if (!pt) return;
    const p = this.toScreenFlat(pt.x, pt.y), vp = { minX: 0, minY: 0, maxX: this.CW, maxY: this.CH }, lod = this.lodTier(), era = this.era();
    if (kind === 'naval' || kind === 'air' || kind === 'capture') this.vfx.spawnCampaignEvent(p.x,p.y,kind,vp,lod);
    else if (kind === 'build') { this.vfx.spawnPopup(p.x, p.y - 18, '✓', '#f5e6c4', vp); this.vfx.spawnDevelopment(p.x,p.y,vp,lod); }
    else if (kind === 'peace') this.vfx.spawnPopup(p.x, p.y - 18, '☮ Peace', '#bfe8c8', vp);
    else if (kind === 'war') this.vfx.spawnPopup(p.x, p.y - 18, 'War', '#ff8a7a', vp);
    else if (['orbital_drop','turbolaser_barrage','ion_cannon','orbital_blockade'].includes(kind)) this.vfx.spawnFutureOperation(p.x,p.y,kind,vp,lod,kind==='orbital_drop'?futureSprite('dropship_flying'):kind==='orbital_blockade'?futureSprite('orbital_fleet'):null);
    else if (/orbital|kinetic/.test(kind)) this.vfx.spawnOrbitalStrike(p.x, p.y, vp, lod);
    else if (kind === 'shield') this.vfx.spawnHexShieldPulse(p.x, p.y, vp, lod);
    else {
      const f = fromTid && pointOf(fromTid);
      if (f && fromTid !== territoryId) {
        const q = this.toScreenFlat(f.x, f.y);
        // Across the wrapped seam or at long distances, use a local contact effect.
        if (Math.hypot(p.x-q.x,p.y-q.y) <= 160) this.vfx.spawnCombatBurst(q.x,q.y,p.x,p.y,era,vp,lod);
        else this.vfx.spawnClash(p.x,p.y,era,vp,lod);
      } else this.vfx.spawnClash(p.x,p.y,era,vp,lod);
    }
    this.invalidateFx();
  }
  /* merged from Release 1.0 */
  drawHistoricBattles(ctx) {
    const st = this.state; this.battleMarkers = [];
    const list = st?.historicBattles;
    if (!list || !list.length) return;
    const z = this.cam.z; if (z < CITY_MODEL_ZOOM) return;
    const seenTerr = new Set();
    ctx.save();
    for (const b of [...list].reverse()) {
      if (seenTerr.has(b.territoryId) || !this.isExplored(b.territoryId) || this.ownBattleAt(b.territoryId)) continue;
      const g = pointOf(b.territoryId); if (!g) continue;
      seenTerr.add(b.territoryId);
      const p = this.toScreenFlat(g.x, g.y), mark = this.cityMarkerLayout?.get(b.territoryId);
      const x = mark?.mode === 'sprite' ? mark.bounds.left - 9 : p.x - 16, y = p.y + 16;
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
      drawSwords(ctx, x, y, heroic ? 14 : 12, '#2a1804', 'rgba(255,240,190,.35)');
      // Year sub-label when zoomed in
      if (z >= 11 && b.year) {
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
  /* merged from Release 1.0 */
  drawFrontlines(ctx) {
    const st = this.state; if (!st) return;
    ctx.save();
    // Shared hostile-border renderer owns front geometry. Never join arbitrary territory centres.
    ctx.setLineDash([]);
    // Highlight Encircled Pockets on the map!
    for (const a of Object.values(st.armies || {})) {
      if (isFleetA(a) || !this.isVisible(a.territoryId)) continue;
      if (isEncircled(st, a, terrOf)) {
        const mark = this.badges.find(b => b.stack?.includes(a.id)); if (!mark) continue;
        const pulse = 1 + 0.15 * Math.sin(performance.now() * 0.006);
        ctx.strokeStyle = '#ff9500'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(mark.x, mark.y, (mark.r + 2) * pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }
  /* merged from Release 1.0 */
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
      this.routes.set(key, p && p.length > 1 ? (p[0] === from ? p : [from, ...p]) : []);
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
    // several armies on one target: the first is the main attack, the others come round its flanks
    const zoom = Math.min(1.4, Math.max(.8, spriteZoomFactor(this.cam.z))), at = tid => { const g = GEO.byId.get(tid); return g ? this.toScreenFlat(g.lx, g.ly) : null; }, fronted = new Set((this.frontViews || []).flatMap(v => v.armies)), blows = [];
    for (const ar of arrows) {
      if (!ar.army || ar.enemy || ar.stance !== 'attack' || isFleetA(ar.army) || isZone(ar.to)) continue;
      const path = ar.path || this.routeOf(ar.army.owner, ar.from, ar.to, ar.stance, false), last = path.length > 1 ? path.at(-2) : ar.from; ar.last = last;
      if (fronted.has(ar.army.id)) { ar.skip = true; continue; }
      if (last !== ar.to) { blows.push({ id: ar.army.id, from: last, to: ar.to }); ar.blow = true; }
    }
    const many = thrusts(blows, at, id => Object.values(st.armies[id]?.units || {}).reduce((n, x) => n + x, 0));
    for (const ar of arrows) {
      if (ar.skip) continue;
      const fleet = ar.army && Object.keys(ar.army.units).length && Object.keys(ar.army.units).every(u => UNIT_BY_ID[u]?.naval);
      let path = ar.path || (ar.army ? this.routeOf(ar.army.owner, ar.from, ar.to, ar.stance, fleet) : [ar.from, ar.to]);
      if (ar.blow) path = path.slice(0, -1);
      const pts = (fleet?withCanals(path).map(pointOf).filter(Boolean):followRoads(path, pointOf)).map(g => this.toScreenFlat(g.x, g.y));   // land roads; fleet sea-zone route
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
      this.fxFlows.push({ pts, col: ar.enemy ? 'rgba(255,190,180,.9)' : red ? '#ffd2c8' : '#dcecff', w: Math.max(1.4, w * 0.45) });   // marching toward the target (0.35)
      if (ar.blow) continue;
      const b = pts[pts.length - 1], a2 = pts[pts.length - 2];
      const ang = Math.atan2(b.y - a2.y, b.x - a2.x), L = ar.enemy ? 11 : 15;
      ctx.beginPath(); ctx.moveTo(b.x + 2 * Math.cos(ang), b.y + 2 * Math.sin(ang)); ctx.lineTo(b.x - L * Math.cos(ang - 0.5), b.y - L * Math.sin(ang - 0.5)); ctx.lineTo(b.x - L * Math.cos(ang + 0.5), b.y - L * Math.sin(ang + 0.5)); ctx.closePath();
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(10,8,6,.6)'; ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
      if (ar.stance === 'raid' && !ar.enemy) { ctx.fillStyle = '#fff'; ctx.font = '700 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('RAID', (pts[0].x + b.x) / 2, (pts[0].y + b.y) / 2 - 6); }
    }
    const grow = this.planGrow();
    for (const a of many.sort((x, y) => Number(x.kind === 'main') - Number(y.kind === 'main'))) { const pts = drawThrust(ctx, a, { zoom, grow, label: planLabel(a, many.some(x => x.kind === 'flank' && x.tid === a.tid)) }); if (pts) this.fxFlows.push({ pts: [pts[2], pts[8], pts[14], pts.at(-3)].filter(Boolean), col: 'rgba(255,246,224,.8)', w: 1.6 }); }
  }
}

const FRONT_LOOK = { hold: { color: '#f0c75a' }, fallback: { color: '#8fc0e8', dash: [9, 6] }, advance: { color: '#ff5a45', teeth: 9 }, spearhead: { color: '#ff9b3d', teeth: 14 }, trench: { color: '#d9b983', barbs: 5 } };
function drawObjectiveMark(ctx, x, y, r, color) {
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(15,10,8,.75)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.4; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * 0.36, 0, Math.PI * 2); ctx.fill();
}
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
export { UNIT_BY_ID };
