/* Animated air cover over fronts.
 *
 * Each front sector with air cover (sim: front.airCoverage) gets one to three of the owner's own aircraft
 * (painted era × culture planes, tools/build_flight_sprites.py) flying a racetrack over the sector, with their
 * shadow on the map below. Close air support peels one plane off into a diving pass that ends in a strike; where
 * both sides fly over the same sector, tracers cross between them. The player's fronts and the enemy air cover
 * the player can see are shown.
 *
 * Cost: at most MAX_PLANES planes, drawn on the effects canvas only while effects are on (Map Effects: Full and
 * no reduced motion); the map itself is not redrawn. Positions are pure functions of time (planePose), so nothing
 * accumulates and a paused or resumed map picks up where the clock is.
 */
import { depthSprite, silhouetteSprite } from './sprite_depth.js';

export const MAX_PLANES = 12;
export const CAS_PERIOD = 6.5;      // seconds between close-air-support dives per sector
export const DIVE_TIME = 1.6;       // seconds a dive lasts

/** Planes a sector shows for its air power: 1, 2 or 3. */
export function planesFor(power) { return power >= 14 ? 3 : power >= 6 ? 2 : 1; }

/** Small stable hash, so each sector has its own phase and turning direction. */
export function seedOf(id) { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }

/**
 * Where plane `j` of `n` over a sector is at time `t` (seconds).
 * Returns ground point (gx, gy), altitude, heading (+1 flying right, -1 left), bank (radians), depth scale,
 * and `diving` / `strike` (true from the bottom of a dive on; `cycle` numbers the dive) for close air support.
 */
export function planePose(site, j, n, t, scale = 1) {
  const seed = seedOf(site.id), turn = seed < 0.5 ? 1 : -1;
  const rx = 38 * scale, ry = 15 * scale, speed = site.kind === 'jet' || site.kind === 'orbital' ? 0.9 : 0.6;
  const ang = (t * speed + seed * 6.283 + j * 6.283 / n) * turn;
  const c = Math.cos(ang), s = Math.sin(ang);
  let alt = (24 + 3 * Math.sin(t * 1.7 + j)) * scale, diving = false, strike = false, cycle = -1;
  if (site.mission === 'cas' && j === 0) {
    const v = t + seed * CAS_PERIOD, u = v % CAS_PERIOD;
    if (u < DIVE_TIME) { const k = Math.sin(Math.PI * u / DIVE_TIME); alt *= 1 - 0.78 * k; diving = true; strike = u >= DIVE_TIME / 2; cycle = Math.floor(v / CAS_PERIOD); }
  }
  const vx = -s * rx * turn;                       // velocity along x decides which way the nose points
  return {
    gx: site.x + c * rx, gy: site.y + s * ry, alt,
    heading: vx >= 0 ? 1 : -1,
    bank: 0.22 * c * turn * (vx >= 0 ? 1 : -1),
    depth: 0.92 + 0.08 * s,                         // a touch larger on the near side of the loop
    diving, strike, cycle,
  };
}

/** Choose which sectors fly, nearest the middle of the screen first, within the plane budget. */
export function budgetSites(sites, max = MAX_PLANES) {
  const out = []; let used = 0;
  for (const s of sites) { const n = Math.min(planesFor(s.power), max - used); if (n <= 0) break; out.push({ ...s, planes: n }); used += n; }
  return out;
}

/**
 * Draw every patrol on the effects canvas. sites: [{ id, x, y, img, power, mission, kind, side, contested, color }],
 * t: seconds, w: plane width in px. onStrike(x, y) fires when a dive bottoms out.
 */
const struck = new Map();   // sector id → last dive that already struck, so each dive strikes once
export function drawAirPatrols(ctx, sites, t, w, onStrike) {
  const poses = [];
  for (const site of budgetSites(sites)) {
    const img = site.img; if (!img?.width) continue;
    const lit = depthSprite(img), sil = silhouetteSprite(img), h = w * img.height / img.width;
    for (let j = 0; j < site.planes; j++) {
      const p = planePose(site, j, site.planes, t, w / 30);
      const pw = w * p.depth, ph = h * p.depth, x = p.gx, y = p.gy - p.alt;
      // shadow on the ground, thrown away from the north-west sun, softer the higher the plane flies
      if (sil) {
        ctx.save(); ctx.globalAlpha = 0.30 - Math.min(0.14, p.alt / 300);
        ctx.translate(p.gx + p.alt * 0.28, p.gy + p.alt * 0.12); ctx.scale(p.heading, 0.55);
        ctx.drawImage(sil, -pw / 2, -ph / 2, pw, ph); ctx.restore();
      }
      // jets and spacecraft leave a short fading trail
      if (site.kind !== 'prop') {
        ctx.save(); ctx.globalAlpha = 0.28; ctx.strokeStyle = site.kind === 'orbital' ? '#9fe8ff' : '#f4f1ea'; ctx.lineWidth = Math.max(1, pw * 0.06);
        ctx.beginPath(); ctx.moveTo(x - p.heading * pw * 0.45, y); ctx.lineTo(x - p.heading * pw * 1.25, y + Math.sin(p.bank) * pw * 0.3); ctx.stroke(); ctx.restore();
      }
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.bank); ctx.scale(p.heading, 1);
      ctx.drawImage(lit, -pw / 2, -ph / 2, pw, ph); ctx.restore();
      if (p.strike && struck.get(site.id) !== p.cycle) { struck.set(site.id, p.cycle); if (struck.size > 64) struck.delete(struck.keys().next().value); onStrike?.(p.gx, p.gy); }
      poses.push({ site, x, y, heading: p.heading });
    }
  }
  // contested sky: tracers from each side's planes toward the nearest plane of the other side, in short bursts
  if (Math.sin(t * 9) > 0.55) {
    ctx.save(); ctx.globalAlpha = 0.75; ctx.lineWidth = 1;
    for (const a of poses) {
      if (!a.site.contested) continue;
      let best = null, d = 1e9;
      for (const b of poses) if (b.site.side !== a.site.side && b.site.tid === a.site.tid) { const q = Math.hypot(b.x - a.x, b.y - a.y); if (q < d) { d = q; best = b; } }
      if (!best || d > w * 6) continue;
      ctx.strokeStyle = a.site.side === 'player' ? '#ffe08a' : '#ff8a6b';
      const fx = a.x + a.heading * w * 0.5, k = Math.min(1, (w * 1.6) / d);
      ctx.beginPath(); ctx.moveTo(fx, a.y); ctx.lineTo(fx + (best.x - fx) * k, a.y + (best.y - a.y) * k); ctx.stroke();
    }
    ctx.restore();
  }
  return poses.length;
}
