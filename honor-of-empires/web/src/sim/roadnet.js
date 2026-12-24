/** The hidden road network (Core Build 0.17): a path between the city sites of every two neighbouring territories.
 *  Nothing here is drawn on its own; the map shows a path once roads are built at both ends, and land trade, marches and
 *  rail lines follow it. Data: src/data/roads.mjs (tools/build_roads.py). */
import { roadPoints } from '../data/roads.js';
import { ROADS } from '../data/active_map.js';

function chaikin(P, n = 2) {
  for (let k = 0; k < n && P.length > 2; k++) {
    const Q = [P[0]];
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
    Q.push(P[P.length - 1]); P = Q;
  }
  return P;
}
const LINES = new Map();   // "a|b" (as built) -> { pts, ferry }
const NEIGH = new Map();   // id -> [neighbour ids with a path]
for (const r of ROADS) {
  const raw = roadPoints(r), pts = r.n || r.f ? raw : chaikin(raw, 2);
  LINES.set(`${r.a}|${r.b}`, { pts, ferry: !!r.f });
  (NEIGH.get(r.a) ?? NEIGH.set(r.a, []).get(r.a)).push(r.b); (NEIGH.get(r.b) ?? NEIGH.set(r.b, []).get(r.b)).push(r.a);
}
export const ROAD_COUNT = ROADS.length;
/** The path from city a to city b as [[x, y], ...] (a's end first), or null when they are not neighbours. */
export function roadLine(a, b) {
  let e = LINES.get(`${a}|${b}`); if (e) return e;
  e = LINES.get(`${b}|${a}`); if (!e) return null;
  const r = { pts: e.pts.slice().reverse(), ferry: e.ferry }; LINES.set(`${a}|${b}`, r); return r;
}
export const roadNeighbours = (id) => NEIGH.get(id) ?? [];
/** A chain of territory ids as one polyline of map points, following the road paths where they exist. `at(id)` gives a city site. */
export function followRoads(ids, at) {
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    const L = i ? roadLine(ids[i - 1], ids[i]) : null;
    if (L) { for (let k = out.length ? 1 : 0; k < L.pts.length; k++) out.push({ x: L.pts[k][0], y: L.pts[k][1] }); }
    else { const p = at(ids[i]); if (p) out.push({ x: p.x, y: p.y }); }
  }
  return out;
}
