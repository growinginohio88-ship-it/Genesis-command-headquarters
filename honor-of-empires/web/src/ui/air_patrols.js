/* Animated air cover over fronts.
 *
 * Each front sector with air cover (sim: front.airCoverage) is worked by sorties of the owner's own aircraft
 * (painted era × culture planes, tools/build_flight_sprites.py): a flight of one to three planes in echelon comes in
 * from beyond the sector, crosses it on a long, gently curving track, and leaves; after a pause the next flight comes
 * through on a different line and often from the other side. Close air support turns the lead plane's pass into a
 * shallow dive onto the sector, a strike at the bottom and a climb away. Where both sides fly over the same sector,
 * tracers cross between their planes when they meet. The player's fronts and visible enemy air cover are shown.
 *
 * Cost: at most MAX_PLANES planes, drawn on the effects canvas only while effects are on (Map Effects: Full and
 * no reduced motion); the map itself is not redrawn. Every pose is a pure function of time (planePose), so nothing
 * accumulates and a paused or resumed map picks up where the clock is.
 */
import { depthSprite, silhouetteSprite } from './sprite_depth.js';

export const MAX_PLANES = 12;
/** Seconds a flight takes to cross its track, by aircraft kind. */
export const TRANSIT = { prop: 11, jet: 8, orbital: 7 };

/** Planes in a flight for the sector's air power: 1, 2 or 3. */
export function planesFor(power) { return power >= 14 ? 3 : power >= 6 ? 2 : 1; }

/** Small stable hash (0..1), so each sector has its own timing and tracks. */
export function seedOf(id) { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
const frac = x => x - Math.floor(x);
const smooth = x => x * x * (3 - 2 * x);

/** The timing of a sector's sorties: one flight crosses (transit), then the sky is clear for a while (gap). */
export function sortieTiming(site) {
  const seed = seedOf(site.id), transit = TRANSIT[site.kind] || TRANSIT.prop;
  return { seed, transit, period: transit + 3 + seed * 3 };
}

/** Track of flight `cycle` over the sector: centre line through the sector, heading, bow and side offset. */
function track(site, cycle, seed, scale) {
  const r1 = frac(seed * 7.13 + cycle * 0.618), r2 = frac(seed * 3.71 + cycle * 0.414), r3 = frac(seed * 5.27 + cycle * 0.732);
  const dir = (cycle + Math.floor(seed * 2) + (site.side === 'enemy' ? 1 : 0)) % 2 ? -1 : 1;   // alternate sides of the front
  const ang = (r1 - 0.5) * 0.4;                     // within ~±11° of level: the art is drawn side-on
  return { dir, ang, bow: (r2 - 0.5) * 22 * scale, off: (r3 - 0.5) * 22 * scale, half: 150 * scale };
}

/**
 * Pose of plane `j` of `n` over a sector at time `t` (seconds), or null while the sky over it is clear.
 * Returns the ground point (gx, gy) under the plane, altitude, screen heading angle and facing (+1 right, -1 left),
 * bank, opacity (fading in and out at the ends of the track), and `strike` / `cycle` for close air support.
 */
export function planePose(site, j, n, t, scale = 1) {
  const { seed, transit, period } = sortieTiming(site);
  const v = t + seed * period, cycle = Math.floor(v / period), u0 = (v - cycle * period) / transit;
  // wingmen trail the lead in echelon: a little behind and to alternate sides
  const lag = j * 0.035, u = u0 - lag;
  if (u < 0 || u > 1) return null;
  const tr = track(site, cycle, seed, scale);
  const cos = Math.cos(tr.ang), sin = Math.sin(tr.ang);
  const wing = j === 0 ? 0 : (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 13 * scale;
  const cas = site.mission === 'cas' && j === 0;
  // altitude along the pass: come in high, ride a long swell of gentle dives and climbs, climb away at the end;
  // close air support turns the lead's middle into a deeper dive onto the sector
  const r4 = frac(seed * 9.41 + cycle * 0.287), r5 = frac(seed * 2.93 + cycle * 0.531);
  const amp = (7 + 7 * r4) * scale, waves = 1 + r5 * 0.9, phase = r4 * 6.283;
  const altAt = s => {
    let a = 32 * scale + amp * Math.sin(6.283 * waves * s + phase) * Math.sin(Math.PI * s)
      + 12 * scale * (1 - smooth(Math.min(1, s / 0.2))) + 14 * scale * smooth(Math.max(0, (s - 0.8) / 0.2));
    if (cas) { const d = Math.min(1, Math.max(0, (s - 0.18) / 0.5)); a *= 1 - 0.7 * Math.sin(Math.PI * d) ** 1.5; }
    return Math.max(5 * scale, a);
  };
  const at = s => {                                     // ground point and screen point along the track at s (0..1)
    const along = (s - 0.5) * 2 * tr.half * tr.dir, side = tr.off + tr.bow * Math.sin(Math.PI * s);
    const x = site.x + along * cos - side * sin, y = site.y + along * sin * 0.5 + side * cos * 0.5;   // ground plane seen at a tilt
    return { x, y, sy: y - altAt(s) };
  };
  const e = 0.006, p = at(u), q = at(Math.min(1, u + e)), pr = at(Math.max(0, u - e));
  const dx = q.x - pr.x, dy = q.y - pr.y, len = Math.hypot(dx, dy) || 1;
  const gx = p.x - dy / len * wing, gy = p.y + dx / len * wing * 0.5, alt = altAt(u);
  const facing = dx >= 0 ? 1 : -1;
  // the nose follows the flight path on screen: pitches down into a dive, up into a climb
  const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(q.sy - pr.sy, Math.abs(dx) || 1e-6)));
  return {
    gx, gy, alt, facing,
    heading: pitch * facing,
    bank: tr.bow / (22 * scale) * 0.3 * tr.dir,          // lean into the curve
    size: 0.88 + 0.22 * Math.min(1, alt / (46 * scale)), // a touch larger when high and nearer the eye
    alpha: smooth(Math.min(1, u * 6, (1 - u) * 6)),      // ease in and out at the ends of the track
    strike: cas && u >= 0.43, cycle,
  };
}

/** Choose which sectors fly, in the order given (nearest the middle first), within the plane budget. */
export function budgetSites(sites, max = MAX_PLANES) {
  const out = []; let used = 0;
  for (const s of sites) { const n = Math.min(planesFor(s.power), max - used); if (n <= 0) break; out.push({ ...s, planes: n }); used += n; }
  return out;
}

const struck = new Map();   // sector id → last sortie that already struck, so each pass strikes once
/**
 * Draw every flight on the effects canvas. sites: [{ id, tid, x, y, img, power, mission, kind, side, contested }],
 * t: seconds, w: plane width in px. Returns where each plane was drawn. onStrike(x, y) fires once per close-air-support pass.
 */
export function drawAirPatrols(ctx, sites, t, w, onStrike) {
  const poses = [];
  for (const site of budgetSites(sites)) {
    const img = site.img; if (!img?.width) continue;
    const lit = depthSprite(img), sil = silhouetteSprite(img), h = w * img.height / img.width;
    for (let j = 0; j < site.planes; j++) {
      const p = planePose(site, j, site.planes, t, w / 30); if (!p) continue;
      const x = p.gx, y = p.gy - p.alt;
      // shadow on the ground, thrown away from the north-west sun, fainter the higher the plane flies
      if (sil) {
        ctx.save(); ctx.globalAlpha = p.alpha * (0.32 - Math.min(0.16, p.alt / 260));
        ctx.translate(p.gx + p.alt * 0.30, p.gy + p.alt * 0.14); ctx.rotate(p.heading * 0.5); ctx.scale(p.facing, 0.5);
        ctx.drawImage(sil, -w / 2, -h / 2, w, h); ctx.restore();
      }
      // jets and spacecraft draw a thin vapour trail along their track
      if (site.kind !== 'prop') {
        const tx = -Math.cos(p.heading) * p.facing, ty = -Math.sin(p.heading) * p.facing;
        const g = ctx.createLinearGradient(x, y, x + tx * w * 2.2, y + ty * w * 2.2);
        g.addColorStop(0, site.kind === 'orbital' ? 'rgba(160,232,255,.45)' : 'rgba(250,248,240,.42)'); g.addColorStop(1, 'rgba(250,248,240,0)');
        ctx.save(); ctx.globalAlpha = p.alpha; ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, w * 0.05); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + tx * w * 0.42, y + ty * w * 0.42); ctx.lineTo(x + tx * w * 2.2, y + ty * w * 2.2); ctx.stroke(); ctx.restore();
      }
      ctx.save(); ctx.globalAlpha = p.alpha; ctx.translate(x, y); ctx.rotate(p.heading + p.bank * 0.25); ctx.scale(p.facing * p.size, p.size);
      ctx.drawImage(lit, -w / 2, -h / 2, w, h); ctx.restore();
      if (p.strike && struck.get(site.id) !== p.cycle) { struck.set(site.id, p.cycle); if (struck.size > 64) struck.delete(struck.keys().next().value); onStrike?.(p.gx, p.gy); }
      poses.push({ site, owner: site.owner, x, y, facing: p.facing, alpha: p.alpha });
    }
  }
  // contested sky: short tracer bursts from each side's planes at the nearest plane of the other side, when in range
  if (Math.sin(t * 7) > 0.7) {
    ctx.save(); ctx.lineWidth = 1;
    for (const a of poses) {
      if (!a.site.contested || a.alpha < 0.8) continue;
      let best = null, d = 1e9;
      for (const b of poses) if (b.site.side !== a.site.side && b.site.tid === a.site.tid) { const q = Math.hypot(b.x - a.x, b.y - a.y); if (q < d) { d = q; best = b; } }
      if (!best || d > w * 5 || Math.sign(best.x - a.x) !== a.facing) continue;   // only fire forwards
      ctx.globalAlpha = 0.8; ctx.strokeStyle = a.site.side === 'player' ? '#ffe08a' : '#ff8a6b';
      const fx = a.x + a.facing * w * 0.5, k = Math.min(1, (w * 1.4) / d);
      ctx.beginPath(); ctx.moveTo(fx, a.y); ctx.lineTo(fx + (best.x - fx) * k, a.y + (best.y - a.y) * k); ctx.stroke();
    }
    ctx.restore();
  }
  return poses;
}
