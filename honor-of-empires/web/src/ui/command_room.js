/**
 * The map room: the war as the commander of the day would have seen it (CEO, 24 December 2026).
 *
 * A picture of the real theatre, drawn from the game: the land on both sides of the border, our armies, what we can see
 * of theirs, and the arrows of the plan that is on the table. The surface and the markers follow the age: a tray of sand
 * with stones, a clay tablet, a painted hide, vellum with banners, an engraved chart, a staff map with pins, a radar
 * plot, a field of light. Touch a marker to open that army; touch their land to face that nation.
 */
import { terr } from '../sim/world.js';
import { sharedBorder } from '../sim/front_ops.js';
import { isVisibleToCiv } from '../sim/intelligence.js';
import { isFleet, isAirGroup, menOf } from '../sim/effects.js';
import { isDroneGroup } from '../sim/air_command.js';
import { ZONES } from '../sim/sea.js';
import { geometry, wrapMapDeltaX, hsl } from './map_view.js';
import { thrusts, drawThrust, planLabel } from './battle_plans.js';

const TAU = Math.PI * 2, AGES = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
//            ground     ours       theirs     others     sea        line       ink        glow
const SURFACE = [
  ['#c79b62', '#dcb680', '#b2744a', '#bd935e', '#8a6a42', '#5f3f20', '#2c1809'],
  ['#b9835a', '#d3a075', '#96512f', '#ab7650', '#7a5038', '#4a2815', '#241006'],
  ['#c9ad7c', '#dcc797', '#b0714e', '#bda06e', '#8a9a90', '#4c3218', '#23140a'],
  ['#e4d2a4', '#f0e2b8', '#c98a6a', '#d6c293', '#a9bfc0', '#5b3b1d', '#2a180a'],
  ['#efe4c6', '#f8f0d8', '#dba58c', '#e2d6b4', '#bcd0d2', '#6a5233', '#2a1e10'],
  ['#e8e2cf', '#f3efdf', '#dcab9d', '#dbd4bf', '#b7c9d2', '#54503f', '#1f1c14'],
  ['#0e1c21', '#1c4a50', '#5a2622', '#15292f', '#091419', '#3f9a92', '#c9f3ec'],
  ['#071420', '#0d4a66', '#5c1f3a', '#0b2233', '#050d16', '#39d0f5', '#dcf8ff'],
];
const pos = id => { const z = ZONES.get(id); if (z) return { x: z.lx ?? z.x, y: z.ly ?? z.y }; const g = geometry.byId.get(id); return g ? { x: g.lx, y: g.ly } : null; };

/** Which land belongs on the table. */
function theatre(st, pid, foe) {
  const b = foe ? sharedBorder(st, pid, foe) : { line: [], enemyLine: [] }, ids = new Set([...b.line, ...b.enemyLine]), cap = st.civilizations[pid].capitalId;
  for (const id of [...ids]) for (const n of terr(id)?.adj || []) if ([pid, foe].includes(st.territories[n]?.owner)) ids.add(n);
  if (!b.line.length) { for (const id of [cap, foe && st.civilizations[foe]?.capitalId]) if (id) { ids.add(id); for (const n of terr(id)?.adj || []) ids.add(n); } }
  if (ids.size > 46) { const mid = pos(b.line[Math.floor(b.line.length / 2)]); const near = [...ids].sort((p, q) => { const a = pos(p), c = pos(q); return Math.hypot(wrapMapDeltaX(mid.x, a.x), a.y - mid.y) - Math.hypot(wrapMapDeltaX(mid.x, c.x), c.y - mid.y); }).slice(0, 46); return { ids: near, line: b.line }; }
  return { ids: [...ids], line: b.line };
}
/** Draw the room. plan: { moves:[{id,from,to,stance}], shots:[{from,to}] }. Returns the places that can be touched. */
export function drawCommandRoom(canvas, st, pid, foe, plan = {}, { arm = 'land', selected = null, time = 0 } = {}) {
  const box = canvas.getBoundingClientRect(), dpr = Math.min(2, globalThis.devicePixelRatio || 1), W = Math.round(box.width), H = Math.round(box.height); if (W < 40 || H < 40) return [];
  canvas.width = W * dpr; canvas.height = H * dpr; const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const age = Math.max(0, AGES.indexOf(st.civilizations[pid].eraId)), S = SURFACE[age], glow = age >= 6, th = theatre(st, pid, foe), hits = [];
  const c0 = pos(th.line[0] || st.civilizations[pid].capitalId) || { x: 0, y: 0 }, rel = p => ({ x: wrapMapDeltaX(c0.x, p.x), y: p.y - c0.y });
  const geos = th.ids.map(id => geometry.byId.get(id)).filter(Boolean); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const g of geos) { const p = rel({ x: g.lx, y: g.ly }), dx = p.x - g.lx, dy = p.y - g.ly; x0 = Math.min(x0, g.x0 + dx); x1 = Math.max(x1, g.x1 + dx); y0 = Math.min(y0, g.y0 + dy); y1 = Math.max(y1, g.y1 + dy); }
  const pad = 14, k = Math.min((W - pad * 2) / Math.max(4, x1 - x0), (H - pad * 2) / Math.max(4, y1 - y0)), ox = W / 2 - (x0 + x1) / 2 * k, oy = H / 2 - (y0 + y1) / 2 * k;
  const at = id => { const p = pos(id); if (!p) return null; const q = rel(p); return { x: ox + q.x * k, y: oy + q.y * k }; };
  // the surface
  c.fillStyle = S[4]; c.fillRect(0, 0, W, H);
  const seen = new Set(th.ids), all = [...geometry.byId.values()].filter(g => { const p = at(g.id); return p && p.x > -W * .5 && p.x < W * 1.5 && p.y > -H * .5 && p.y < H * 1.5; });
  const put = g => { const p = rel({ x: g.lx, y: g.ly }); c.setTransform(dpr * k, 0, 0, dpr * k, dpr * (ox + (p.x - g.lx) * k), dpr * (oy + (p.y - g.ly) * k)); };
  for (const g of all) { const o = st.territories[g.id]?.owner; put(g); c.fillStyle = o === pid ? S[1] : o === foe && foe ? S[2] : S[3]; c.globalAlpha = seen.has(g.id) || o === pid || o === foe ? 1 : .75; g.path ??= new Path2D(g.d); c.fill(g.path); c.globalAlpha = 1; c.lineWidth = (glow ? .8 : 1) / k; c.strokeStyle = S[5]; c.globalAlpha = glow ? .55 : .5; c.stroke(g.path); c.globalAlpha = 1; }
  // our border with them, heavy
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = 'round';
  if (foe) { c.beginPath(); for (const id of th.line) { const g = geometry.byId.get(id); if (!g) continue; const p = rel({ x: g.lx, y: g.ly }), dx = p.x - g.lx, dy = p.y - g.ly; for (const [ax, ay, bx, by, other] of g.edges) if (other && st.territories[other]?.owner === foe) { c.moveTo(ox + (ax + dx) * k, oy + (ay + dy) * k); c.lineTo(ox + (bx + dx) * k, oy + (by + dy) * k); } } c.strokeStyle = glow ? (age === 7 ? '#ff5f9a' : '#ff6b52') : '#8f2417'; c.lineWidth = glow ? 2 : 3; if (glow) { c.shadowColor = c.strokeStyle; c.shadowBlur = 8; } c.stroke(); c.shadowBlur = 0; }
  texture(c, W, H, age, S, time);
  for (const id of th.ids) { // towns: the capitals stand out
    const t = st.territories[id], city = st.cities[id]; if (!city || city.ruins) continue; const p = at(id), cap = st.civilizations[t.owner]?.capitalId === id; c.fillStyle = S[6]; c.globalAlpha = .85; c.beginPath(); if (cap) star(c, p.x, p.y, 5); else c.arc(p.x, p.y, 1.8, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (cap || th.ids.length < 13 && k > 6) { c.font = `${age >= 6 ? 700 : 'italic 600'} 10px ${age >= 6 ? 'system-ui' : 'Georgia,serif'}`; c.textAlign = 'center'; c.fillStyle = S[6]; c.globalAlpha = .85; c.fillText(city.name, p.x, p.y + 14); c.globalAlpha = 1; }
  }
  // the plan
  const moves = (plan.moves || []).filter(m => at(m.from) && at(m.to) && m.from !== m.to), hard = moves.filter(m => m.stance === 'attack' || m.stance === 'raid');
  const zoom = Math.min(1.15, Math.max(.62, W / 420)), blows = thrusts(hard, at, id => Object.values(st.armies[id]?.units || {}).reduce((n, x) => n + x, 0));
  for (const m of moves.filter(m => !hard.includes(m))) drawThrust(c, { kind: 'gather', from: at(m.from), to: at(m.to), side: 1 }, { zoom });
  for (const a of blows.sort((x, y) => Number(x.kind === 'main') - Number(y.kind === 'main'))) drawThrust(c, a, { zoom, label: planLabel(a, blows.some(x => x.kind === 'flank' && x.tid === a.tid)) });
  for (const s of (plan.shots || []).slice(0, 14)) { const a = at(s.from), b = at(s.to); if (!a || !b) continue; const h = Math.min(46, Math.hypot(b.x - a.x, b.y - a.y) * .3); c.strokeStyle = glow ? '#ffb347' : '#a3301f'; c.lineWidth = 1.8; c.setLineDash([5, 4]); c.lineDashOffset = -time * 22; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - h, b.x, b.y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(b.x, b.y, 8, 0, TAU); c.moveTo(b.x - 12, b.y); c.lineTo(b.x + 12, b.y); c.moveTo(b.x, b.y - 12); c.lineTo(b.x, b.y + 12); c.stroke(); }
  // the forces
  const inArm = a => arm === 'sea' ? isFleet(a) : arm === 'air' ? isAirGroup(a) && !isDroneGroup(a) : arm === 'drones' ? isDroneGroup(a) || !isAirGroup(a) : !isFleet(a) && !isAirGroup(a), stack = new Map();
  const crowd = Object.values(st.armies).filter(a => a.owner === pid).length > 9;
  for (const a of Object.values(st.armies)) {
    const own = a.owner === pid; if (!own && a.owner !== foe || !own && !isVisibleToCiv(st, pid, a.territoryId)) continue; const p = at(a.territoryId); if (!p || p.x < 0 || p.y < 0 || p.x > W || p.y > H) continue;
    if (crowd && own && !inArm(a) && !['front', 'works', 'staff'].includes(arm)) continue; if (crowd && own && ['front', 'works', 'staff'].includes(arm) && (isFleet(a) || isAirGroup(a))) continue;
    const key = a.territoryId + own, n = stack.get(key) || 0; stack.set(key, n + 1); if (n > 2) continue;
    const x = Math.max(16, Math.min(W - 16, p.x + (own ? -7 : 7) + n * 6)), y = Math.max(14, Math.min(H - 14, p.y - 11 - n * 6)), kind = isFleet(a) ? 'sea' : isAirGroup(a) ? 'air' : 'land';
    c.globalAlpha = own && !inArm(a) ? .5 : 1; token(c, x, y, age, own, kind, menOf(a.units, a.hp), own ? hsl(st.civilizations[pid].color) : hsl(st.civilizations[a.owner].color), a.id === selected); c.globalAlpha = 1; if (own) hits.push({ x, y, r: 18, army: a.id });
  }
  for (const id of th.ids) { const o = st.territories[id]?.owner; if (o && o !== pid) { const p = at(id); hits.push({ x: p.x, y: p.y, r: 14, civ: o }); } }
  return hits;
}
function star(c, x, y, r) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
function texture(c, W, H, age, S, t) {
  c.save();
  if (age <= 2) { for (let i = 0; i < W * H / 95; i++) { c.fillStyle = rnd(i) > .5 ? 'rgba(255,236,200,.16)' : 'rgba(50,26,8,.16)'; c.fillRect(rnd(i + .3) * W, rnd(i + .7) * H, 1 + rnd(i + .1), 1); } if (age === 0) { c.strokeStyle = 'rgba(70,40,14,.16)'; c.lineWidth = 2; for (let i = 0; i < 7; i++) { c.beginPath(); for (let x = 0; x <= W; x += 14) c.lineTo(x, H * (i + .5) / 7 + Math.sin(x * .025 + i) * 5); c.stroke(); } } }
  else if (age <= 5) { c.strokeStyle = S[5]; c.globalAlpha = .13; c.lineWidth = 1; if (age === 4) for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(W * .86, H * .18); c.lineTo(W * .86 + Math.cos(i * TAU / 16) * W * 1.4, H * .18 + Math.sin(i * TAU / 16) * W * 1.4); c.stroke(); } if (age === 5) { for (let x = 0; x < W; x += 34) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } } c.globalAlpha = 1; for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(90,60,20,.07)'; c.beginPath(); c.arc(rnd(i) * W, rnd(i + .5) * H, 2 + rnd(i + .2) * 9, 0, TAU); c.fill(); } }
  else { c.strokeStyle = S[5]; c.globalAlpha = .12; c.lineWidth = 1; for (let x = 0; x < W; x += 26) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 26) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.globalAlpha = .2; const R = Math.hypot(W, H) * .6, a = t * .9, g = c.createConicGradient?.(a, W / 2, H / 2); if (g) { g.addColorStop(0, S[5]); g.addColorStop(.001, 'rgba(0,0,0,0)'); g.addColorStop(.86, 'rgba(0,0,0,0)'); g.addColorStop(1, S[5]); c.fillStyle = g; c.beginPath(); c.arc(W / 2, H / 2, R, 0, TAU); c.fill(); } }
  c.restore();
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .58); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, age >= 6 ? 'rgba(0,0,0,.6)' : 'rgba(45,22,4,.45)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
}
/** A marker of the age: stone, clay seal, shield, banner, block, pin, unit sign, light. */
function token(c, x, y, age, own, kind, men, color, sel) {
  const us = '#2f6f9f', them = '#a8321f', big = men >= 60000 ? 1.18 : men >= 15000 ? 1.05 : .94, r = 9.5 * big; c.save(); c.translate(x, y); c.lineJoin = 'round';
  if (sel) { c.strokeStyle = '#ffd86b'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 6, 0, TAU); c.stroke(); }
  if (age < 6) { c.fillStyle = 'rgba(20,10,2,.4)'; c.beginPath(); c.ellipse(1.5, r * .95, r * .95, r * .34, 0, 0, TAU); c.fill(); }
  const fill = own ? us : them; c.strokeStyle = '#150c05'; c.lineWidth = 1.5;
  if (age <= 1) { const g = c.createRadialGradient(-r * .4, -r * .5, 1, 0, 0, r * 1.2); g.addColorStop(0, own ? '#dfe9ee' : '#f0a07e'); g.addColorStop(1, own ? '#4a6b7c' : '#7d2c17'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * .84, .2, 0, TAU); c.fill(); c.stroke(); }
  else if (age <= 3) { c.fillStyle = fill; c.beginPath(); c.moveTo(-r * .85, -r); c.lineTo(r * .85, -r); c.lineTo(r * .85, r * .2); c.quadraticCurveTo(r * .7, r * .85, 0, r * 1.2); c.quadraticCurveTo(-r * .7, r * .85, -r * .85, r * .2); c.closePath(); c.fill(); c.strokeStyle = '#ecc978'; c.lineWidth = 2; c.stroke(); }
  else if (age <= 5) { c.fillStyle = fill; c.fillRect(-r, -r * .62, r * 2, r * 1.3); c.strokeRect(-r, -r * .62, r * 2, r * 1.3); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-r, -r * .62, r * 2, 3); c.strokeStyle = '#2a1a0a'; c.beginPath(); c.moveTo(r * .8, -r * .6); c.lineTo(r * .8, -r * 1.7); c.stroke(); c.fillStyle = color; c.beginPath(); c.moveTo(r * .8, -r * 1.7); c.lineTo(r * .8 + 8, -r * 1.45); c.lineTo(r * .8, -r * 1.15); c.fill(); }
  else { const g = own ? (age === 7 ? '#46dcff' : '#5fd0ff') : (age === 7 ? '#ff5f9a' : '#ff6b52'); c.shadowColor = g; c.shadowBlur = 9; c.strokeStyle = g; c.fillStyle = own ? 'rgba(10,60,84,.92)' : 'rgba(84,20,16,.92)'; c.lineWidth = 1.8; c.beginPath(); if (own || age === 7) c.rect(-r * 1.15, -r * .75, r * 2.3, r * 1.5); else { c.moveTo(0, -r * 1.25); c.lineTo(r * 1.25, 0); c.lineTo(0, r * 1.25); c.lineTo(-r * 1.25, 0); c.closePath(); } c.fill(); c.stroke(); c.shadowBlur = 0; }
  c.strokeStyle = c.fillStyle = age >= 6 ? '#fff' : '#fff6de'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath();
  if (kind === 'sea') { c.moveTo(-5, 1); c.lineTo(5, 1); c.lineTo(3, 4.5); c.lineTo(-3, 4.5); c.closePath(); c.moveTo(0, 0); c.lineTo(0, -5); c.lineTo(4, -1); c.stroke(); }
  else if (kind === 'air') { c.moveTo(0, -5); c.lineTo(0, 5); c.moveTo(-6, 1); c.lineTo(0, -2); c.lineTo(6, 1); c.moveTo(-2.5, 5); c.lineTo(2.500, 5); c.stroke(); }
  else if (age >= 6) { c.moveTo(-r * .8, -r * .45); c.lineTo(r * .8, r * .45); c.moveTo(r * .8, -r * .45); c.lineTo(-r * .8, r * .45); c.stroke(); }
  else { c.font = '800 8.5px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(men >= 1000 ? Math.round(men / 1000) + 'k' : String(Math.round(men)), 0, age <= 1 ? .5 : 0); }
  c.restore();
}
