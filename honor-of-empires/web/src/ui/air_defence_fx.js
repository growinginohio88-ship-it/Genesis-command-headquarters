/**
 * Anti-aircraft sites and orbital cannon on the map, and their fire.
 *
 * The site itself (sandbags or concrete, and what it stands on) is drawn with the map. The barrels, launchers and
 * lasers sit on the effects layer: they sweep the sky while it is quiet, turn to follow an enemy aircraft that is
 * drawn near them, and fire. Tier 0 (Industrial) is a flak gun with tracers and shell bursts, tier 1 (Modern) a
 * missile launcher whose missiles climb on a smoke trail, tier 2 (Future) a laser. The orbital cannon throws a
 * slug, later a beam, straight up. They fire only at aircraft of nations their owner fights: at the enemy aircraft
 * on screen, or, for a while after a turn in which they really fired (state.airDefenceFire), at the sky over the
 * place they defended. Every frame is a pure function of time, so nothing accumulates.
 */
import { weaponArt } from './weapon_art.js';

const TAU = Math.PI * 2, frac = x => x - Math.floor(x);
export const MAX_FIRING = 6;
const PERIOD = [1.5, 3.4, 2.6], ORBIT_PERIOD = 4.2;
/** Small stable number per site, so batteries do not fire in step. */
const phaseOf = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 997) / 997; };

/** The painted weapon of a site: its picture, the point it turns on (in 160ths), the way it points as painted, and how far off its muzzle is. */
const ART = { flak: { px: 64, py: 104, at: -.82, muzzle: 15.5 }, missile: { px: 80, py: 86, at: -2.6, muzzle: 9, turn: .22 }, laser: { px: 80, py: 80, at: -.1, muzzle: 6 }, orbital: { px: 62, py: 100, at: -.84, muzzle: 15 } };
const artOf = site => site.kind === 'orbit' ? 'orbital' : ['flak', 'missile', 'laser'][site.tier] || 'laser', SIZE = 23;
/** How a painted weapon is turned towards `a`: mirrored for the other side of the sky, and tilted no further than looks right from above. */
export function poseOf(kind, a) {
  const q = ART[kind], away = Math.cos(a) * Math.cos(q.at) < 0, want = away ? -Math.PI - a : a, turn = Math.atan2(Math.sin(want - q.at), Math.cos(want - q.at));
  return { flip: away, tilt: Math.max(-(q.turn || .7), Math.min(q.turn || .7, turn)) };
}
/** The part that never moves. k: scale (1 = about 16 px across). */
export function drawSiteBase(ctx, { x, y, k, tier, kind }) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(16,12,8,.38)'; ctx.beginPath(); ctx.ellipse(1.5, 2.4, 11, 4.8, 0, 0, TAU); ctx.fill();
  const art = weaponArt(`defence/${artOf({ kind, tier })}_base`); if (art) { ctx.drawImage(art, -SIZE / 2, -SIZE / 2 + .5, SIZE, SIZE); ctx.restore(); return; }
  if (kind === 'orbit' || tier === 2) {           // concrete pad with a lit rim
    ctx.fillStyle = '#4b565f'; ctx.beginPath(); ctx.ellipse(0, 1, 9.5, 4.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#79868f'; ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 4.4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = kind === 'orbit' ? '#ffd58a' : '#7fe3f2'; ctx.lineWidth = .7; ctx.beginPath(); ctx.ellipse(0, 0, 7.6, 3.3, 0, 0, TAU); ctx.stroke();
  } else if (tier === 1) {                        // cleared hardstanding
    ctx.fillStyle = '#6b6a55'; ctx.beginPath(); ctx.ellipse(0, .6, 9.5, 4.3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3c3b2e'; ctx.lineWidth = .7; ctx.stroke();
  } else {                                        // ring of sandbags
    ctx.fillStyle = '#5d4b33'; ctx.beginPath(); ctx.ellipse(0, .4, 8.4, 3.9, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; ctx.fillStyle = i % 2 ? '#c3a878' : '#ab9164'; ctx.strokeStyle = '#4a3a25'; ctx.lineWidth = .4; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 8.6, Math.sin(a) * 4 + .2, 2.1, 1.3, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  }
  ctx.restore();
}

/** The angle a site's weapon points at: its target, or a slow sweep of the empty sky. Up is −90°. */
export function aimOf(site, target, t) {
  if (site.kind === 'orbit') return -Math.PI / 2 + (site.firing ? 0 : Math.sin(t * .22 + site.phase * TAU) * .22);
  if (!target) return -Math.PI / 2 + Math.sin(t * .45 + site.phase * TAU) * .75;
  const a = Math.atan2(target.y - site.y, target.x - site.x);
  return a > 0 ? (a < Math.PI / 2 ? -.12 : -Math.PI + .12) : Math.max(-Math.PI + .12, Math.min(-.12, a));   // barrels never point into the ground
}
function weapon(ctx, site, a, recoil) {
  const { k, tier, kind } = site, name = artOf(site), art = weaponArt(`defence/${name}_gun`);
  if (art) {
    const q = ART[name], { flip, tilt } = poseOf(name, a), s = SIZE * .92 / 160;
    ctx.save(); ctx.translate(site.x, site.y - 1.5 * k); ctx.scale(flip ? -k : k, k); ctx.rotate(tilt); ctx.translate(-Math.cos(q.at) * recoil * 1.4, -Math.sin(q.at) * recoil * 1.4);
    ctx.drawImage(art, -q.px * s, -q.py * s, 160 * s, 160 * s); ctx.restore(); return;
  }
  ctx.save(); ctx.translate(site.x, site.y - 2 * k); ctx.scale(k, k);
  const steel = tier === 0 ? '#5c6257' : tier === 1 ? '#6f7a5a' : '#c9d6dc', dark = '#22241f';
  if (kind === 'orbit') {
    ctx.fillStyle = '#39434b'; ctx.fillRect(-5, -2, 10, 4);
    ctx.save(); ctx.rotate(a); ctx.translate(-recoil * 2.4, 0);
    ctx.fillStyle = dark; ctx.fillRect(-3, -3, 23, 6); ctx.fillStyle = '#aebac2'; ctx.fillRect(-2.4, -2.3, 21.6, 1.7); ctx.fillRect(-2.4, .6, 21.6, 1.7);
    ctx.fillStyle = tier ? '#8df1ff' : '#ffcf7a'; ctx.globalAlpha = .55 + .45 * recoil; ctx.fillRect(0, -.5, 19, 1);
    ctx.restore(); ctx.restore(); return;
  }
  ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill(); ctx.fillStyle = steel; ctx.beginPath(); ctx.arc(0, -.4, 2.7, 0, TAU); ctx.fill();
  ctx.rotate(a);
  if (tier === 0) { ctx.translate(-recoil * 1.8, 0); for (const s of [-1.3, 1.3]) { ctx.fillStyle = dark; ctx.fillRect(0, s - .95, 13, 1.9); ctx.fillStyle = '#8b9284'; ctx.fillRect(0, s - .5, 12.4, .8); } }
  else if (tier === 1) { for (const s of [-2.6, 0, 2.6]) { ctx.fillStyle = dark; ctx.fillRect(-3, s - 1.15, 12, 2.3); ctx.fillStyle = '#e8e4d2'; ctx.fillRect(-2.6, s - .7, 10, 1.4); ctx.fillStyle = '#c8553d'; ctx.fillRect(7.4, s - .7, 1.7, 1.4); } }
  else { ctx.fillStyle = dark; ctx.fillRect(-1, -2.1, 11, 4.2); ctx.fillStyle = '#dbe7ec'; ctx.fillRect(-.6, -1.6, 10, 3.2); ctx.fillStyle = '#7ff0ff'; ctx.beginPath(); ctx.arc(10.4, 0, 1.5 + recoil * .8, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function burst(ctx, x, y, r, u) {                  // the black puff of a flak shell, with its flash
  if (u < .22) { ctx.globalAlpha = 1 - u / .22; ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x, y, r * (.5 + u * 2), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = .62 * (1 - u); ctx.fillStyle = '#25221f';
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + x; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * (.35 + u * .6), y + Math.sin(a) * r * (.3 + u * .5) - u * 2, r * (.42 + u * .35), 0, TAU); ctx.fill(); }
}
/** Fire at a point in the sky. u: 0..1 through the site's firing cycle; returns the recoil. */
function fire(ctx, site, target, a, t) {
  const { k, tier, kind } = site, period = kind === 'orbit' ? ORBIT_PERIOD : PERIOD[tier];
  const c = t / period + site.phase, u = frac(c), shot = Math.floor(c), jit = n => frac(Math.sin((shot * 13.7 + n * 7.1 + site.phase * 50)) * 4375.5) - .5;
  const art = weaponArt(`defence/${artOf(site)}_gun`), len = (art ? ART[artOf(site)].muzzle : kind === 'orbit' ? 20 : 13) * k, mx = site.x + Math.cos(a) * len, my = site.y - 2 * k + Math.sin(a) * len;
  ctx.save(); ctx.lineCap = 'round';
  let recoil = 0;
  if (kind === 'orbit') {
    const g = Math.max(0, 1 - Math.abs(u - .1) / .1); ctx.globalAlpha = g; ctx.fillStyle = tier ? '#bff7ff' : '#ffe2a6'; ctx.beginPath(); ctx.arc(mx, my, 5 * k * g, 0, TAU); ctx.fill();   // charge
    if (u > .1 && u < .42) {
      const v = (u - .1) / .32, top = my - 190 * k; recoil = 1 - v;
      const col = tier ? '140,240,255' : '255,214,140', gr = ctx.createLinearGradient(0, my, 0, top); gr.addColorStop(0, `rgba(${col},.95)`); gr.addColorStop(1, `rgba(${col},0)`);
      ctx.globalAlpha = 1 - v; ctx.strokeStyle = gr; ctx.lineWidth = (tier ? 3.4 : 2.2) * k * (1 - v * .6); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, top); ctx.stroke();
      ctx.lineWidth = 1.1 * k; for (let i = 0; i < 3; i++) { ctx.globalAlpha = (1 - v) * .6; ctx.beginPath(); ctx.ellipse(mx, my - (14 + i * 16) * k, (3 + v * 9) * k, (1.2 + v * 3) * k, 0, 0, TAU); ctx.stroke(); }
    }
  } else if (tier === 0) {                         // four quick rounds, each with a tracer and a burst near the target
    for (let i = 0; i < 4; i++) {
      const v = (u - i * .11) / .16; const bx = target.x + jit(i) * 26 * k, by = target.y + jit(i + 9) * 18 * k;
      if (v >= 0 && v < 1) { recoil = Math.max(recoil, 1 - v); if (v < .35) { ctx.globalAlpha = 1 - v / .35; ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(mx, my, 2.6 * k, 0, TAU); ctx.fill(); } const q = Math.max(0, v - .22); ctx.globalAlpha = .95; ctx.strokeStyle = '#ffcf6b'; ctx.lineWidth = 1.2 * k; ctx.beginPath(); ctx.moveTo(mx + (bx - mx) * q, my + (by - my) * q); ctx.lineTo(mx + (bx - mx) * v, my + (by - my) * v); ctx.stroke(); }
      const w = (u - i * .11 - .16) / .36; if (w >= 0 && w < 1) burst(ctx, bx, by, 4 * k, w);
    }
  } else if (tier === 1) {                         // one missile that curves after its target
    const v = u / .42, bx = target.x + jit(1) * 8 * k, by = target.y + jit(2) * 6 * k, cx = mx + Math.cos(a) * 26 * k, cy = my - 34 * k;
    const at = q => [(1 - q) ** 2 * mx + 2 * q * (1 - q) * cx + q * q * bx, (1 - q) ** 2 * my + 2 * q * (1 - q) * cy + q * q * by];
    const fade = v < 1 ? 1 : Math.max(0, 1 - (u - .42) / .3), end = Math.min(1, v);
    if (fade > 0) { for (let i = 1; i <= 14; i++) { const q = end * i / 14, [sx, sy] = at(q); ctx.globalAlpha = fade * .5 * (i / 14); ctx.fillStyle = '#f1efe8'; ctx.beginPath(); ctx.arc(sx, sy, (2.6 - 1.5 * i / 14) * k * (1 + (1 - fade)), 0, TAU); ctx.fill(); } }
    if (v < 1) { const [hx, hy] = at(end), [px, py] = at(Math.max(0, end - .05)), h = Math.atan2(hy - py, hx - px); ctx.globalAlpha = 1; ctx.strokeStyle = '#fdfbf2'; ctx.lineWidth = 1.9 * k; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - Math.cos(h) * 6 * k, hy - Math.sin(h) * 6 * k); ctx.stroke(); ctx.fillStyle = '#ffb14d'; ctx.beginPath(); ctx.arc(hx - Math.cos(h) * 7 * k, hy - Math.sin(h) * 7 * k, 1.7 * k, 0, TAU); ctx.fill(); }
    else if (u < .72) { const w = (u - .42) / .3; ctx.globalAlpha = 1 - w; ctx.fillStyle = '#ffb65c'; ctx.beginPath(); ctx.arc(bx, by, (3 + 6 * w) * k, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(bx, by, (2.4 - 2 * w) * k, 0, TAU); ctx.fill(); }
  } else if (u < .3) {                             // a held beam with a hot point where it burns
    const v = u / .3, pulse = Math.sin(v * Math.PI); recoil = pulse;
    ctx.strokeStyle = '#48dff5'; ctx.globalAlpha = pulse * .35; ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.strokeStyle = '#eafeff'; ctx.globalAlpha = pulse; ctx.lineWidth = 1.3 * k; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(target.x, target.y, (2 + 1.5 * Math.sin(t * 40)) * k, 0, TAU); ctx.fill();
  }
  ctx.restore();
  return recoil;
}

/** The enemy aircraft a site shoots at: the nearest one on screen within reach that belongs to a nation its owner fights. */
export function targetFor(site, planes) {
  let best = null, d = site.reach;
  for (const p of planes) { if (!site.enemies.has(p.owner) || p.alpha < .5) continue; const q = Math.hypot(p.x - site.x, p.y - site.y); if (q < d) { d = q; best = p; } }
  return best;
}
/**
 * Draw the weapons of every site and their fire. sites: [{ id, x, y, k, tier, kind, reach, enemies:Set, firedAt:{x,y}|null }],
 * planes: [{ x, y, owner, alpha }] as drawn this frame; fresh: the last turn's fire is still being shown.
 */
export function drawAirDefence(ctx, sites, planes, t, { fresh = false, motion = true } = {}) {
  let firing = 0;
  for (const s of sites) {
    s.phase ??= phaseOf(s.id);
    const plane = s.kind === 'orbit' || !motion ? null : targetFor(s, planes);
    const target = plane || (motion && fresh && s.firedAt ? s.kind === 'orbit' ? { x: s.x, y: s.y - 200 } : { x: s.firedAt.x + Math.sin(t * .8 + s.phase * 6) * 20 * s.k, y: s.firedAt.y - (46 + 8 * Math.cos(t * .6)) * s.k } : null);
    s.firing = !!target && firing < MAX_FIRING;
    const a = aimOf(s, target, motion ? t : 0), recoil = s.firing ? (firing++, fire(ctx, s, target, a, t)) : 0;
    weapon(ctx, s, a, recoil);
  }
  return firing;
}
