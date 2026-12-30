/**
 * Front lines on the map, as geometry: the borders of the map are many short, crooked pieces. This file joins them
 * into whole lines, smooths them, and gives every point a direction toward the enemy, so that the front, its teeth
 * and the trenches behind it are drawn as unbroken strokes that always face the right way.
 * Pure functions: map_view.js decides what is drawn and where.
 */
const key = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;

/**
 * Join border pieces end to end. segs: [{ ax, ay, bx, by, tid, foe, own: {x,y}, other: {x,y} }] in map units.
 * Returns [{ pts: [{x,y}], legs: [{ tid, foe }], side }]: legs[i] lies between pts[i] and pts[i+1]; `side` (+1 or -1)
 * says on which hand of the direction of travel the enemy lies, decided by the whole line and not by one bend of it.
 */
export function joinBorder(segs) {
  const at = new Map(), used = new Set(), out = [];
  const add = (k, i) => { if (!at.has(k)) at.set(k, []); at.get(k).push(i); };
  segs.forEach((s, i) => { add(key(s.ax, s.ay), i); add(key(s.bx, s.by), i); });
  const walk = (start, i) => {
    const pts = [start], legs = []; let here = start, next = i;
    while (next !== undefined && !used.has(next)) {
      used.add(next); const s = segs[next], a = { x: s.ax, y: s.ay }, b = { x: s.bx, y: s.by }, fwd = key(a.x, a.y) === key(here.x, here.y);
      here = fwd ? b : a; pts.push(here); legs.push(s);
      next = (at.get(key(here.x, here.y)) || []).find(n => !used.has(n));
    }
    let vote = 0;
    legs.forEach((s, n) => { const dx = pts[n + 1].x - pts[n].x, dy = pts[n + 1].y - pts[n].y; vote += -dy * (s.other.x - s.own.x) + dx * (s.other.y - s.own.y); });
    out.push({ pts, legs: legs.map(s => ({ tid: s.tid, foe: s.foe })), side: vote >= 0 ? 1 : -1 });
  };
  // open lines first, from their loose ends; what is left are rings
  for (const list of at.values()) if (list.length === 1 && !used.has(list[0])) { const s = segs[list[0]], a = { x: s.ax, y: s.ay }; walk(at.get(key(a.x, a.y)) === list ? a : { x: s.bx, y: s.by }, list[0]); }
  segs.forEach((s, i) => { if (!used.has(i)) walk({ x: s.ax, y: s.ay }, i); });
  return out;
}

/** One joined line in screen units, even steps, bends softened: [{ x, y, nx, ny, tid, foe, d }]; (nx, ny) points at the enemy. */
export function smoothLine(line, project, { step = 4, soft = 3 } = {}) {
  const p = line.pts.map(project), raw = []; let carry = 0, d = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const len = Math.hypot(p[i + 1].x - p[i].x, p[i + 1].y - p[i].y); if (!len) continue;
    for (let t = carry; t < len; t += step) { raw.push({ x: p[i].x + (p[i + 1].x - p[i].x) * t / len, y: p[i].y + (p[i + 1].y - p[i].y) * t / len, tid: line.legs[i].tid, foe: line.legs[i].foe, d }); d += step; }
    carry = (carry - len) % step; if (carry < 0) carry += step;
  }
  const end = p.at(-1), last = line.legs.at(-1); if (!last) return [];
  raw.push({ x: end.x, y: end.y, tid: last.tid, foe: last.foe, d });
  const mean = (list, r) => list.map((q, i) => { const k = Math.min(r, i, list.length - 1 - i); let x = 0, y = 0; for (let n = i - k; n <= i + k; n++) { x += list[n].x; y += list[n].y; } return { ...q, x: x / (2 * k + 1), y: y / (2 * k + 1) }; });
  const pts = mean(mean(raw, soft), soft), wide = Math.max(2, soft * 2);
  pts.forEach((q, i) => { const a = pts[Math.max(0, i - wide)], b = pts[Math.min(pts.length - 1, i + wide)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1; q.nx = -(b.y - a.y) / len * line.side; q.ny = (b.x - a.x) / len * line.side; });
  return pts;
}

/**
 * A dug line beside the front: runs of points `shift` from it (negative: on our side), in the square zigzag of a real
 * trench. `has(point)` says where it has been dug. grow 0..1 draws it as it is being dug.
 */
export function trenchRuns(pts, shift, has, { bay = 9, depth = 1.6, grow = 1 } = {}) {
  const runs = []; let run = null;
  for (const q of pts) {
    if (!has(q)) { run = null; continue; }
    if (!run) runs.push(run = []);
    const off = shift + (Math.floor(q.d / bay) % 2 ? depth : -depth);
    run.push({ x: q.x + q.nx * off, y: q.y + q.ny * off });
  }
  return runs.map(r => grow >= 1 ? r : r.slice(0, Math.ceil(r.length * grow))).filter(r => r.length > 1);
}

/** The best place for a front's name: on our side of the line, clear of towns and armies. taken: [{ x, y, r }]. */
export function badgePlace(pts, w, h, { CW, CH, top = 0, taken = [], placed = [] }) {
  let best = null;
  for (const share of [.5, .35, .65, .2, .8]) for (const away of [26, 42, 60]) {
    const q = pts[Math.round((pts.length - 1) * share)]; if (!q) continue;
    const x = Math.max(w / 2 + 4, Math.min(CW - w / 2 - 4, q.x - q.nx * (away + w / 2 * Math.abs(q.nx)))), y = Math.max(top + h, Math.min(CH - h, q.y - q.ny * away));
    let cost = away / 20 + Math.abs(share - .5) * 4 + (q.x < 0 || q.y < top || q.x > CW || q.y > CH ? 30 : 0);
    for (const t of taken) { const dx = Math.max(0, Math.abs(t.x - x) - w / 2), dy = Math.max(0, Math.abs(t.y - y) - h / 2); if (Math.hypot(dx, dy) < t.r) cost += 6; }
    for (const t of placed) if (Math.abs(t.x - x) < (t.w + w) / 2 && Math.abs(t.y - y) < h + 2) cost += 40;
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return best;
}
