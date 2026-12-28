/** A small map of a nation's borders on the opening date, for the nation screen. */
import { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } from '../data/active_map.js';
import { historicalRealms } from '../sim/world.js';

const byId = new Map(TERRITORIES.map(t => [t.id, t]));
const paths = new Map(), boxes = new Map(), cache = new Map();
const pathOf = (id) => { if (!paths.has(id)) paths.set(id, new Path2D(byId.get(id).d)); return paths.get(id); };
function boxOf(id) {
  if (boxes.has(id)) return boxes.get(id);
  const n = byId.get(id).d.match(/-?\d+(?:\.\d+)?/g), b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 1 < n.length; i += 2) { b[0] = Math.min(b[0], +n[i]); b[1] = Math.min(b[1], +n[i + 1]); b[2] = Math.max(b[2], +n[i]); b[3] = Math.max(b[3], +n[i + 1]); }
  boxes.set(id, b); return b;
}
/** The home region: the land joined to the capital, so far colonies do not shrink the picture to a world map. */
function frame(nation, aspect) {
  const mine = new Set(nation.territories), home = new Set([nation.capitalId]), queue = [nation.capitalId];
  while (queue.length) for (const n of byId.get(queue.pop()).adj || []) if (mine.has(n) && !home.has(n)) { home.add(n); queue.push(n); }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of home) { const b = boxOf(id); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  let w = Math.max(150, (x1 - x0) * 1.35), h = Math.max(150 / aspect, (y1 - y0) * 1.35);
  if (w / h < aspect) w = h * aspect; else h = w / aspect;
  if (w > MAP_WIDTH) { w = MAP_WIDTH; h = w / aspect; }
  const cx = Math.max(w / 2, Math.min(MAP_WIDTH - w / 2, (x0 + x1) / 2)), cy = Math.max(Math.min(h, MAP_HEIGHT) / 2, Math.min(MAP_HEIGHT - Math.min(h, MAP_HEIGHT) / 2, (y0 + y1) / 2));
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}
/** Data-URL picture of `nation` (from historicalRealms) in gold among its neighbours of the time. */
export function bordersImage(nation, width = 760, height = 260) {
  if (!nation?.territories?.length) return null;
  if (cache.has(nation.id + nation.year)) return cache.get(nation.id + nation.year);
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d'); if (!ctx) return null;
  const v = frame(nation, width / height), s = width / v.w, mine = new Set(nation.territories), owner = new Map();
  for (const n of historicalRealms(nation.era, nation.year)) if (!n.otherCentury && n.id !== nation.id) for (const id of n.territories) if (!mine.has(id)) owner.set(id, n);
  ctx.fillStyle = '#0e2440'; ctx.fillRect(0, 0, width, height);
  ctx.setTransform(s, 0, 0, s, -v.x * s, -v.y * s); ctx.lineJoin = 'round';
  const seen = TERRITORIES.filter(t => { const b = boxOf(t.id); return b[2] >= v.x && b[0] <= v.x + v.w && b[3] >= v.y && b[1] <= v.y + v.h; });
  for (const t of seen) { ctx.fillStyle = '#5b6270'; ctx.fill(pathOf(t.id)); const o = owner.get(t.id); if (o) { ctx.globalAlpha = 0.42; ctx.fillStyle = o.color; ctx.fill(pathOf(t.id)); ctx.globalAlpha = 1; } }
  ctx.strokeStyle = 'rgba(6,14,28,.45)'; ctx.lineWidth = 0.7 / s; for (const t of seen) ctx.stroke(pathOf(t.id));
  // each realm's outline: draw its land as one shape edged in dark, then refill the inside
  const groups = new Map(); for (const t of seen) { const o = mine.has(t.id) ? nation : owner.get(t.id); if (o) { if (!groups.has(o)) groups.set(o, new Path2D()); groups.get(o).addPath(pathOf(t.id)); } }
  const own = groups.get(nation);
  if (own) {
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 5 / s; ctx.stroke(own); ctx.fillStyle = '#e6bd55'; ctx.fill(own);
    ctx.strokeStyle = 'rgba(90,60,14,.45)'; ctx.lineWidth = 0.9 / s; ctx.stroke(own);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cap = byId.get(nation.capitalId), x = (cap.lx - v.x) * s, y = (cap.ly - v.y) * s, r = 9;
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath();
  ctx.fillStyle = '#8f1d1d'; ctx.strokeStyle = '#fff4d6'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill();
  const url = canvas.toDataURL('image/webp', 0.86); cache.set(nation.id + nation.year, url); return url;
}
