/**
 * Battle plans on the map: what the orders you gave will do, drawn the way a staff draws them (CEO, 24 December 2026).
 *
 *   red     the main attack: a broad arrow into the land it strikes
 *   orange  a flank: a curved arrow that comes round the side when several armies strike the same place
 *   gold    armies on their way to where the attack will start
 *   blue    armies giving ground to the next line
 *
 * The arrows are not decoration: they are read from the same plan the armies carry out (sim/front_ops.js planAttacks).
 */
const TAU = Math.PI * 2;
export const PLAN_LOOK = {
  main: { color: [226, 62, 46], width: 11, bend: .06 }, flank: { color: [255, 142, 48], width: 8, bend: .34 },
  gather: { color: [244, 204, 98], width: 5, bend: .16, dash: true }, withdraw: { color: [104, 170, 232], width: 7, bend: .12 },
  drive: { color: [226, 62, 46], width: 15, bend: .1, ghost: true }, aim: { color: [244, 204, 98], width: 12, bend: .1, ghost: true },
};
const cross = (a, b) => a.x * b.y - a.y * b.x;

/**
 * Turn "these armies strike that place" into a picture. moves: [{ id, from, to }] in territory ids; at(tid) gives a
 * point on the screen (or null). Armies that start from the same place share one arrow. Where a place is struck from
 * several sides the strongest blow (or the one between the others) is the main attack and the rest are its flanks.
 */
export function thrusts(moves, at, power = () => 1) {
  const byGoal = new Map(), out = [];
  for (const m of moves) { if (m.from === m.to) continue; if (!byGoal.has(m.to)) byGoal.set(m.to, new Map()); const g = byGoal.get(m.to); const e = g.get(m.from) || { from: m.from, ids: [], power: 0 }; e.ids.push(m.id); e.power += power(m.id); g.set(m.from, e); }
  for (const [to, starts] of byGoal) {
    const goal = at(to); if (!goal) continue;
    const list = [...starts.values()].map(e => ({ ...e, p: at(e.from) })).filter(e => e.p); if (!list.length) continue;
    const turn = e => Math.atan2(goal.y - e.p.y, goal.x - e.p.x);
    if (list.length > 2) { const mean = Math.atan2(list.reduce((n, e) => n + Math.sin(turn(e)), 0), list.reduce((n, e) => n + Math.cos(turn(e)), 0)); list.sort((a, b) => Math.abs(Math.sin((turn(a) - mean) / 2)) - Math.abs(Math.sin((turn(b) - mean) / 2)) || b.power - a.power); }
    else list.sort((a, b) => b.power - a.power || a.from.localeCompare(b.from));
    const main = list[0], dir = { x: goal.x - main.p.x, y: goal.y - main.p.y };
    out.push({ kind: 'main', from: main.p, to: goal, ids: main.ids, tid: to, start: main.from, side: 1 });
    for (const e of list.slice(1)) {
      const side = cross(dir, { x: e.p.x - goal.x, y: e.p.y - goal.y }) >= 0 ? 1 : -1; // on the screen: +1 is the attacker's right
      const len = Math.hypot(dir.x, dir.y) || 1, off = Math.min(16, len * .22);
      out.push({ kind: 'flank', from: e.p, to: { x: goal.x - dir.y / len * off * side, y: goal.y + dir.x / len * off * side }, ids: e.ids, tid: to, start: e.from, side });
    }
  }
  return out;
}
/** Everything one front will do, as arrows. */
export function frontArrows(st, view, at) {
  const o = view.outlook, out = []; if (!o || view.closing) return out;
  const offensive = view.stance === 'advance' || view.stance === 'spearhead', power = id => st.armies[id] ? Object.values(st.armies[id].units || {}).reduce((n, x) => n + x, 0) : 0;
  if (offensive && o.war && o.plan) {
    out.push(...thrusts([...o.plan.attacks].map(([id, q]) => ({ id, from: st.armies[id]?.territoryId, to: q.targetId })).filter(m => m.from), at, power));
    for (const [id, post] of o.plan.gather) { const a = st.armies[id], p = a && at(a.territoryId), q = at(post); if (p && q && a.territoryId !== post) out.push({ kind: 'gather', from: p, to: q, ids: [id], tid: post, start: a.territoryId, side: 1 }); }
  }
  if (view.stance === 'fallback') for (const id of view.armies) {
    const a = st.armies[id], p = a && o.line.includes(a.territoryId) && at(a.territoryId); if (!p) continue;
    const back = (o.second || []).map(t => ({ t, p: at(t) })).filter(x => x.p).sort((x, y) => Math.hypot(x.p.x - p.x, x.p.y - p.y) - Math.hypot(y.p.x - p.x, y.p.y - p.y))[0];
    if (back) out.push({ kind: 'withdraw', from: p, to: back.p, ids: [id], tid: back.t, start: a.territoryId, side: 1 });
  }
  return out;
}
/** The middle line of an arrow: 25 points on a curve. */
export function spine(from, to, bend = .1, side = 1) {
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, off = Math.min(90, len * bend) * side;
  const cx = (from.x + to.x) / 2 - dy / len * off, cy = (from.y + to.y) / 2 + dx / len * off, pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; pts.push({ x: u * u * from.x + 2 * u * t * cx + t * t * to.x, y: u * u * from.y + 2 * u * t * cy + t * t * to.y }); }
  return pts;
}
/** One tapering staff-map arrow. grow 0..1 draws it as if a hand were drawing it. Returns its middle line. */
export function drawThrust(ctx, a, { zoom = 1, grow = 1, label = '' } = {}) {
  const look = PLAN_LOOK[a.kind], [r, g, b] = look.color, all = spine(a.from, a.to, look.bend, -a.side), W = look.width * zoom;
  let length = 0; for (let i = 1; i < all.length; i++) length += Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y);
  if (length < 12) return null;
  const pts = all.slice(0, Math.max(3, Math.round(all.length * grow))), head = Math.min(length * .42, W * 2);
  // the shaft ends where the head begins
  let cut = pts.length - 1, left = head; while (cut > 1 && left > 0) { left -= Math.hypot(pts[cut].x - pts[cut - 1].x, pts[cut].y - pts[cut - 1].y); cut--; }
  const L = [], R = [];
  for (let i = 0; i <= cut; i++) { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d, w = W * (.26 + .3 * i / cut); L.push([pts[i].x + nx * w, pts[i].y + ny * w, nx, ny]); R.push([pts[i].x - nx * w, pts[i].y - ny * w]); }
  const tip = pts.at(-1), n = L.at(-1), base = pts[cut], strong = look.ghost ? .34 : .95;
  ctx.save(); ctx.lineJoin = 'round';
  const path = () => { ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.lineTo(base.x + n[2] * W, base.y + n[3] * W); ctx.lineTo(tip.x, tip.y); ctx.lineTo(base.x - n[2] * W, base.y - n[3] * W); for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); };
  if (!look.ghost) { ctx.save(); ctx.translate(1.5, 2.5); path(); ctx.fillStyle = 'rgba(8,6,4,.4)'; ctx.fill(); ctx.restore(); }
  const fade = ctx.createLinearGradient(a.from.x, a.from.y, a.to.x, a.to.y);
  fade.addColorStop(0, `rgba(${r},${g},${b},${strong * .3})`); fade.addColorStop(.45, `rgba(${r},${g},${b},${strong * .85})`); fade.addColorStop(1, `rgba(${r},${g},${b},${strong})`);
  path(); ctx.fillStyle = fade; ctx.fill(); ctx.setLineDash(look.dash ? [6, 4] : []); ctx.strokeStyle = look.ghost ? `rgba(${r},${g},${b},.6)` : 'rgba(24,10,6,.85)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
  if (!look.ghost) { ctx.strokeStyle = 'rgba(255,244,220,.5)'; ctx.lineWidth = 1; ctx.beginPath(); L.forEach((p, i) => { const x = p[0] - p[2] * 1.6, y = p[1] - p[3] * 1.6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
  if (label && length > 58 && grow >= 1) {
    const m = pts[Math.round(cut * .5)]; ctx.font = `800 ${Math.round(9.5 * Math.min(1.25, zoom))}px "HOE Display",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(18,8,4,.9)'; ctx.strokeText(label, m.x, m.y); ctx.fillStyle = '#fff4dc'; ctx.fillText(label, m.x, m.y);
  }
  ctx.restore(); return pts;
}
export const planLabel = (a, many) => a.kind === 'main' ? many ? 'MAIN ATTACK' : 'ATTACK' : a.kind === 'flank' ? a.side > 0 ? 'RIGHT FLANK' : 'LEFT FLANK' : a.kind === 'withdraw' ? 'FALL BACK' : a.kind === 'gather' ? 'GATHER' : '';
/** One line for the command bar: how the blow will fall. */
export function planWords(arrows) {
  const main = arrows.filter(a => a.kind === 'main').length, flank = arrows.filter(a => a.kind === 'flank');
  if (!main) return '';
  const both = flank.some(a => a.side > 0) && flank.some(a => a.side < 0);
  return `${main} ${main === 1 ? 'attack' : 'attacks'}${flank.length ? both ? ', round both flanks' : `, ${flank.length} on the flank` : ''}`;
}
export { TAU };
