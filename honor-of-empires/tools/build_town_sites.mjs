#!/usr/bin/env node
/**
 * Builds web/src/data/town_sites.js: up to four optional town sites in each territory, placed on the road paths
 * (data/roads.js) and named after the real towns that stand there today, most of them old market, river and
 * crossroads towns. Where the land holds no recorded town near a road, a site is still placed on the road
 * and given a descriptive name from its territory.
 *
 * Source: GeoNames cities1000 (CC BY 4.0, https://www.geonames.org), via the geonamescache package.
 * Projection: x = 900.55 + 4.99 * lon, y = 441 - 4.8 * lat. Fitted against the territory polygons: it puts 82% of
 * cities over 300k inside a territory of their own country, against 60% for the GIS master note's x = 900 + 5 lon, y = 434 - 5 lat.
 *
 * Usage: node tools/build_town_sites.mjs /path/to/cities1000.json
 * The map, territory ids, geometry and adjacency are read only; nothing here changes them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, '../web/src');
const { TERRITORIES } = await import(path.join(SRC, 'data/map_data.js'));
const { ROADS, roadPoints } = await import(path.join(SRC, 'data/roads.js'));

const citiesPath = process.argv[2];
if (!citiesPath) { console.error('usage: build_town_sites.mjs cities1000.json'); process.exit(2); }
const CITIES = Object.values(JSON.parse(fs.readFileSync(citiesPath, 'utf8')));

// ---- geometry ----
function rings(d) {
  const out = []; let cur = null;
  for (const m of d.matchAll(/([MLZ])([^MLZ]*)/g)) {
    if (m[1] === 'Z') { if (cur) out.push(cur); cur = null; continue; }
    const [x, y] = m[2].split(',').map(Number);
    if (m[1] === 'M') { if (cur) out.push(cur); cur = [[x, y]]; } else cur.push([x, y]);
  }
  if (cur) out.push(cur);
  return out;
}
function inside(R, x, y) {
  let c = false;
  for (const ring of R) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function edgeDist(R, x, y) {
  let best = Infinity;
  for (const ring of R) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j], [bx, by] = ring[i]; const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function densify(P, step = 0.35) {
  const o = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const n = Math.max(1, Math.ceil(dist(P[i], P[i + 1]) / step));
    for (let k = 0; k < n; k++) o.push([P[i][0] + (P[i + 1][0] - P[i][0]) * k / n, P[i][1] + (P[i + 1][1] - P[i][1]) * k / n]);
  }
  if (P.length) o.push(P[P.length - 1]);
  return o;
}

// ---- roads by territory ----
const roadsOf = new Map();
for (const r of ROADS) {
  if (r.f) continue; // ferry legs are water
  const pts = densify(roadPoints(r));
  for (const id of [r.a, r.b]) (roadsOf.get(id) ?? roadsOf.set(id, []).get(id)).push({ to: id === r.a ? r.b : r.a, pts });
}

// ---- cities projected ----
const proj = c => [900.55 + 4.99 * c.longitude, 441 - 4.8 * c.latitude];
const projected = CITIES.filter(c => c.population >= 1000).map(c => ({ name: c.name, pop: c.population, p: proj(c) }));
const grid = new Map(); const cell = 10;
for (const c of projected) { const k = `${Math.floor(c.p[0] / cell)}|${Math.floor(c.p[1] / cell)}`; (grid.get(k) ?? grid.set(k, []).get(k)).push(c); }
function citiesIn(R) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const ring of R) for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const out = [];
  for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++)
    for (const c of grid.get(`${gx}|${gy}`) ?? []) if (inside(R, c.p[0], c.p[1])) out.push(c);
  return out;
}

const SUFFIX = { mountains: ['Pass', 'Watch', 'Bridge', 'Gate'], hills: ['Bridge', 'Watch', 'Ford', 'Market'], desert: ['Wells', 'Springs', 'Post', 'Station'],
  tundra: ['Post', 'Camp', 'Ford', 'Station'], arctic: ['Post', 'Camp', 'Station', 'Landing'], jungle: ['Landing', 'Ford', 'Clearing', 'Post'],
  forest: ['Ford', 'Clearing', 'Market', 'Bridge'], default: ['Crossing', 'Market', 'Ford', 'Bridge'] };
const cleanName = s => s.replace(/\s+/g, ' ').trim();
// Towns named for modern officials, colonies, planned suburbs and districts rank after the old market and river towns.
const MODERN = /\b(General|Presidente|President|Doctor|Coronel|Colonel|Libertador|Mariscal|Comandante|Township|Colonia|Sector|Estate|Industrial|Satellite|Cantonment|Nuevo|Nueva|Novo|Nova)\b|\bCity$|\d/i;
const rank = c => c.pop * (MODERN.test(c.name) ? 0.15 : 1);

export function sitesFor(t) {
  const R = rings(t.d); const home = [t.lx, t.ly];
  const want = t.area < 25 ? 1 : t.area < 80 ? 2 : t.area < 160 ? 3 : 4;
  const spacing = Math.max(1.2, Math.sqrt(t.area) * 0.18);
  const snap = Math.max(1.0, Math.sqrt(t.area) * 0.12);
  const road = []; // road points inside this territory, away from the home city
  for (const r of roadsOf.get(t.id) ?? []) for (const p of r.pts) if (inside(R, p[0], p[1]) && dist(p, home) > spacing * 0.8) road.push({ p, to: r.to });
  const towns = citiesIn(R).filter(c => dist(c.p, home) > spacing * 0.6 && cleanName(c.name).toLowerCase() !== t.name.toLowerCase()).sort((a, b) => rank(b) - rank(a));
  const chosen = [];
  // a site is stored to 0.1 map unit: the rounded point must still lie inside the territory
  const free = p => inside(R, +p[0].toFixed(1), +p[1].toFixed(1)) && dist(p, home) > spacing * 0.8 && chosen.every(s => dist([s.x, s.y], p) >= spacing);
  const used = new Set();
  // 1. real towns that stand on (or next to) a road: the town moves onto the road
  for (const c of towns) {
    if (chosen.length >= want) break;
    let best = null, bd = Infinity; for (const r of road) { const d = dist(r.p, c.p); if (d < bd) { bd = d; best = r; } }
    if (!best || bd > snap) continue;
    const p = best.p; if (!free(p) || used.has(c.name)) continue;
    chosen.push({ n: cleanName(c.name), x: +p[0].toFixed(1), y: +p[1].toFixed(1), k: Math.max(1, Math.round(c.pop / 1000)), r: best.to, h: 1 }); used.add(c.name);
  }
  // 2. islands and roadless land: real towns where they stand
  if (!road.length) for (const c of towns) {
    if (chosen.length >= want) break;
    if (!free(c.p) || used.has(c.name)) continue;
    chosen.push({ n: cleanName(c.name), x: +c.p[0].toFixed(1), y: +c.p[1].toFixed(1), k: Math.max(1, Math.round(c.pop / 1000)), r: null, h: 1 }); used.add(c.name);
  }
  // 3. fill the remaining slots on the road: far along each road first, so the towns spread toward the borders
  if (chosen.length < want && road.length) {
    const byRoad = [...new Set(road.map(r => r.to))].map(to => road.filter(r => r.to === to));
    const cands = [];
    for (const pts of byRoad) {
      const sorted = pts.slice().sort((a, b) => dist(b.p, home) - dist(a.p, home));
      for (const frac of [0.55, 0.25, 0.8]) { const r = sorted[Math.floor(frac * (sorted.length - 1))]; if (r) cands.push(r); }
    }
    cands.sort((a, b) => edgeDist(R, b.p[0], b.p[1]) - edgeDist(R, a.p[0], a.p[1]));
    const sfx = SUFFIX[t.terrain] ?? SUFFIX.default; let si = 0;
    for (const r of cands) {
      if (chosen.length >= want) break;
      if (!free(r.p)) continue;
      // the nearest recorded town not yet used lends its name; otherwise a descriptive name
      const near = towns.find(c => !used.has(c.name) && dist(c.p, r.p) <= snap * 2);
      let name; if (near) { name = cleanName(near.name); used.add(near.name); } else name = `${t.name} ${sfx[si++ % sfx.length]}`;
      chosen.push({ n: name, x: +r.p[0].toFixed(1), y: +r.p[1].toFixed(1), k: near ? Math.max(1, Math.round(near.pop / 1000)) : 0, r: r.to, h: near ? 1 : 0 });
    }
  }
  return chosen;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = {}; let n = 0, real = 0; const hist = [0, 0, 0, 0, 0];
  for (const t of TERRITORIES) { const s = sitesFor(t); hist[s.length]++; if (s.length) { out[t.id] = s; n += s.length; real += s.filter(x => x.h).length; } }
  const body = `/* GENERATED by tools/build_town_sites.mjs. Optional town sites along the road network: up to four per territory.
 * n = name, x/y = map point on the road, k = today's population in thousands (0 = no recorded town; drives starting size),
 * r = the neighbouring territory the road leads to (null for roadless islands), h = 1 when named after a real town.
 * Town names: GeoNames (CC BY 4.0, geonames.org). ${n} sites, ${real} named after real towns. */
export const TOWN_SITES = ${JSON.stringify(out)};
export const TOWN_SITE_COUNT = ${n};
`;
  fs.writeFileSync(path.join(SRC, 'data/town_sites.js'), body);
  console.log('sites', n, 'real', real, 'per-territory histogram', hist);
}
