/**
 * Bombardment on the map: what fires, what flies, what it does where it lands, and what it sounds like.
 *
 * Shots come from the game itself (state.bombardFire): guns, ship salvos, bombing runs, drones, missiles and nuclear
 * warheads. Each is one short scene: something leaves the source, crosses the map and strikes the target, which burns
 * and smokes for a while. A missile that was shot down breaks up before it arrives; one that went wide lands beside
 * its target. Explosions use the painted BC-06 effect sheets over drawn light, sparks and shock waves, and fall back
 * to the drawn part alone while a sheet loads. Every frame is a pure function of the shot's age, and the sounds
 * (shotCues) are timed from the same numbers as the picture.
 */
import { weaponArt } from './weapon_art.js';

const TAU = Math.PI * 2, clamp = x => Math.max(0, Math.min(1, x)), ease = u => u * u * (3 - 2 * u);
export const MAX_SHOTS = 14;
const FLIGHT = { guns: 1.1, ship: 1.3, air: 2.6, rocket: 1.7, tactical: 1.7, cruise: 2.8, medium: 2.5, icbm: 3.5, nuclear: 3.5, drone_loitering: 2.6, drone_armed: 2.9, drone_swarm: 2.7, drone_hunter: 2.3 };
const SMOKE = 5.5, NUKE = 9;
const isDrone = kind => kind.startsWith('drone_');
/** Seconds one shot is on screen. */
export const shotLife = kind => (FLIGHT[kind] || 1.5) + (kind === 'nuclear' ? NUKE : SMOKE);
/** Seconds from launch to the (first) hit. */
export const impactAt = kind => (FLIGHT[kind] || 1.5) * (kind === 'air' ? .72 : 1);
const rnd = (seed, n) => { const v = Math.sin(seed * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); };

/* ---------- painted sheets: 3 × 2 frames each ---------- */
const sheets = new Map();
function sheet(name) {
  if (typeof Image === 'undefined') return null;
  let im = sheets.get(name);
  if (!im) { im = new Image(); im.src = `./src/assets/combat/bc06/effects/fx_${name}.webp`; sheets.set(name, im); }
  return im.complete && im.naturalWidth ? im : null;
}
/** Fetch the sheets before the first shot needs them. */
export const warmShots = () => { for (const n of ['trench_shellburst', 'missile_hit', 'masonry_hit', 'blast_panel_hit', 'ship_damage_smoke', 'naval_broadside', 'aircraft_hit', 'plasma_hit']) sheet(n); };
/** Frame `f` (0–5, fractions blend two frames). low: where the ground lies in the frame (0 top, 1 bottom). */
export function frame(g, name, f, x, y, w, { alpha = 1, low = .5, turn = 0, flip = false } = {}) {
  const im = sheet(name); if (!im || f < 0 || f >= 6) return !!im;
  const cw = im.naturalWidth / 3, ch = im.naturalHeight / 2, i = Math.floor(f), part = f - i;
  g.save(); g.translate(x, y); if (turn) g.rotate(turn); if (flip) g.scale(-1, 1);
  const put = (n, a) => { if (n > 5 || a <= .01) return; g.globalAlpha = a; g.drawImage(im, n % 3 * cw, Math.floor(n / 3) * ch, cw, ch, -w / 2, -w * low, w, w); };
  put(i, alpha * (1 - part * .55)); put(i + 1, alpha * part);
  g.restore(); return true;
}
/* ---------- light, sparks, smoke ---------- */
const lights = new Map();
/** One soft light per colour, painted once and stretched: much cheaper than a new gradient for every light in every frame. */
function light(rgb) {
  let c = lights.get(rgb); if (c) return c;
  if (typeof document === 'undefined') return null;
  c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); if (!g) return null;
  const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.35, `rgba(${rgb},.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 96, 96); if (lights.size > 40) lights.clear(); lights.set(rgb, c); return c;
}
export function glow(g, x, y, r, rgb, a, ry = r) {
  const im = a > .01 && r > 0 && light(rgb); if (!im) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.drawImage(im, x - r, y - ry, r * 2, ry * 2); g.restore();
}
export function sparks(g, x, y, r, t, seed, n, rgb) {       // thrown up and out, falling back
  if (t < 0 || t > 1.1) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineWidth = Math.max(.8, r * .09);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (.08 + .84 * rnd(seed, i + 40)), v = r * (3 + 4 * rnd(seed, i + 60)), at = u => ({ x: x + Math.cos(a) * v * u, y: y + Math.sin(a) * v * u + r * 6.5 * u * u }), p = at(t), q = at(Math.max(0, t - .07)), life = .55 + .5 * rnd(seed, i + 80);
    if (t > life || p.y > y + r * .8) continue;
    g.globalAlpha = 1 - t / life; g.strokeStyle = `rgb(${rgb})`; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke();
  }
  g.restore();
}
const LOOK = {
  shell: { art: 'trench_shellburst', low: .84, size: 6.4, light: '255,190,95', ring: '#f3dcae' },
  bomb: { art: 'masonry_hit', low: .6, size: 7, light: '255,205,120', ring: '#fff0cf' },
  missile: { art: 'missile_hit', low: .62, size: 7.2, light: '255,150,60', ring: '#ffd9a0' },
  drone: { art: 'blast_panel_hit', low: .6, size: 5.6, light: '255,165,75', ring: '#ffd9a0' },
  plasma: { art: 'plasma_hit', low: .55, size: 7, light: '120,205,255', ring: '#c9f1ff' },
  air: { art: 'aircraft_hit', low: .5, size: 6, light: '255,170,80', ring: '#ffe2b0' },
};
/** One explosion. r: its scale in pixels, t: seconds since it went off. */
function blast(g, x, y, r, t, seed, look = 'shell') {
  if (t < 0 || t > 1.1) return;
  const L = LOOK[look];
  glow(g, x, y, r * (3.4 + t * 5), L.light, .95 * Math.pow(clamp(1 - t / .42), 1.6));
  if (t < .5) { g.globalAlpha = .75 * (1 - t / .5); g.strokeStyle = L.ring; g.lineWidth = Math.max(.7, r * .22 * (1 - t / .5)); g.beginPath(); g.ellipse(x, y, r * (.6 + t * 8), r * (.3 + t * 4), 0, 0, TAU); g.stroke(); }
  if (!frame(g, L.art, t / .95 * 6, x, y, r * L.size, { low: L.low, flip: rnd(seed, 3) > .5 }) && t < .5) { g.globalAlpha = 1 - t / .5; g.fillStyle = '#ff9a3c'; g.beginPath(); g.arc(x, y, r * (.5 + t * 3), 0, TAU); g.fill(); }
  sparks(g, x, y, r, t, seed, 11, look === 'plasma' ? '170,230,255' : '255,196,110');
}
/** What is left: a burnt patch, fire and a leaning column of smoke. v: 0–1 over its life. */
function aftermath(g, x, y, r, v, seed) {
  if (v < 0 || v > 1) return;
  const a = Math.min(1, v * 9) * Math.min(1, (1 - v) * 3);
  g.globalAlpha = a * .5; g.fillStyle = '#1d1611'; g.beginPath(); g.ellipse(x, y + r * .2, r * 1.9, r * .8, 0, 0, TAU); g.fill();
  const f = v < .2 ? .6 + v / .2 * 1.6 : v < .72 ? 2.2 + .7 * (.5 + .5 * Math.sin(v * 26 + seed)) : 2.9 + (v - .72) / .28 * 2.6;
  if (!frame(g, 'ship_damage_smoke', f, x + Math.sin(v * 9 + seed) * r * .2, y + r * .3, r * 7.5, { alpha: a * .92, low: .94, flip: rnd(seed, 8) > .5 })) for (let i = 0; i < 6; i++) { const w = (v * 1.5 + i / 6) % 1; g.globalAlpha = a * .4 * Math.sin(w * Math.PI); g.fillStyle = i % 2 ? '#3a342e' : '#57504a'; g.beginPath(); g.arc(x + w * r * .9, y - w * r * 3, r * (.3 + w * .7), 0, TAU); g.fill(); }
  glow(g, x, y, r * 1.9, '255,120,40', a * (.42 + .16 * Math.sin(v * 95 + seed) + .1 * Math.sin(v * 211)) * (1 - v * .6));
}

/** A point on the path from a to b; `lift` is the height of the arc in pixels. */
export function arcPoint(a, b, lift, u) { return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - 4 * lift * u * (1 - u) }; }
const liftOf = (kind, a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y); return kind === 'cruise' ? Math.min(12, d * .06) : kind === 'icbm' || kind === 'nuclear' ? Math.min(230, 50 + d * .4) : kind === 'medium' ? Math.min(170, 36 + d * .36) : Math.min(90, 14 + d * .28); };

/** Muzzle flash and smoke towards `turn`. */
function muzzle(g, x, y, k, t, turn, big) {
  if (t < 0 || t > .8) return;
  glow(g, x, y, (big ? 17 : 12) * k, '255,205,120', clamp(1 - t / .16));
  if (!frame(g, 'naval_broadside', t / .8 * 6, x + Math.cos(turn) * 9 * k, y + Math.sin(turn) * 9 * k, (big ? 34 : 25) * k, { alpha: .9, turn })) { g.globalAlpha = .4 * (1 - t / .8); g.fillStyle = '#ddd6c8'; g.beginPath(); g.arc(x, y - t * 9 * k, (3 + t * 9) * k, 0, TAU); g.fill(); }
}
function body(g, p, turn, k, long, kind) {          // the missile itself
  const art = weaponArt(`weapons/${kind === 'nuclear' ? 'icbm' : kind}`);
  if (art) { const w = (long + 9) * 1.5; g.save(); g.globalAlpha = 1; g.translate(p.x, p.y); g.rotate(turn); g.scale(k, Math.cos(turn) < 0 ? -k : k); g.drawImage(art, 6 - w, -w / 2, w, w); g.restore(); return; }
  g.save(); g.globalAlpha = 1; g.translate(p.x, p.y); g.rotate(turn); g.scale(k, k);
  g.fillStyle = '#23262a'; g.fillRect(-long - .5, -2, long + 2, 4); g.fillStyle = '#eceae0'; g.fillRect(-long, -1.4, long + 1, 2.8); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-long, .3, long + 1, 1.1);
  g.fillStyle = kind === 'nuclear' ? '#e8c02c' : '#c8452f'; g.beginPath(); g.moveTo(1, -1.7); g.lineTo(5, 0); g.lineTo(1, 1.7); g.fill(); g.fillRect(-long, -2.8, 2, 5.6);
  if (kind === 'cruise') { g.fillStyle = '#cfcdc2'; g.fillRect(-long * .6, -4.6, 1.8, 9.2); }
  g.restore();
}
/** Launch smoke, a trail that spreads and drifts, the burning engine, and the glow of re-entry. */
function rocketFlight(g, kind, a, b, lift, s, fly, end, k, long, seed) {
  const path = u => arcPoint(a, b, lift, kind === 'cruise' ? u : u * u * (3 - 2 * u)), now = Math.min(end, s / fly), n = kind === 'icbm' || kind === 'nuclear' ? 46 : 32, fade = kind === 'cruise' ? 1 : 2.3;
  if (s < 1.6) for (let i = 0; i < 9; i++) { const side = (i - 4) / 4, w = s / 1.6; g.globalAlpha = .62 * (1 - w); g.fillStyle = i % 2 ? '#e9e4d8' : '#c9c2b4'; g.beginPath(); g.ellipse(a.x + side * (5 + 26 * Math.sqrt(w)) * k, a.y + (rnd(seed, i) - .3) * 5 * k, (3.4 + w * 9) * k, (2.6 + w * 6) * k, 0, 0, TAU); g.fill(); }
  glow(g, a.x, a.y, 26 * k, '255,190,100', clamp(1 - s / .55));
  for (let i = 0; i < n; i++) {
    const u = i / n * end; if (u > now) break;
    const age = s - u * fly; if (age > fade) continue;
    const p = path(u), v = age / fade; g.globalAlpha = .6 * Math.pow(1 - v, 1.4); g.fillStyle = v < .08 ? '#ffe9c0' : i % 2 ? '#f1ede4' : '#d9d4c9'; g.beginPath(); g.arc(p.x + (rnd(seed, i + 9) - .5) * 5 * k * v + 6 * k * v, p.y - 4 * k * v, k * (1.4 + 5.5 * v), 0, TAU); g.fill();
  }
  if (s / fly >= end) return null;
  const p = path(now), q = path(Math.max(0, now - .012)), turn = now < .01 ? -Math.PI / 2 : Math.atan2(p.y - q.y, p.x - q.x), tail = { x: p.x - Math.cos(turn) * long * k, y: p.y - Math.sin(turn) * long * k }, hot = lift > 100 ? clamp((now - .72) / .2) : 0;
  glow(g, tail.x, tail.y, (11 + 3 * Math.sin(s * 60)) * k, '255,176,80', .95);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .95; g.translate(tail.x, tail.y); g.rotate(turn); g.scale(k, k); const L = 9 + 3 * Math.sin(s * 71); g.fillStyle = '#ff8d2e'; g.beginPath(); g.moveTo(0, -2); g.lineTo(-L, 0); g.lineTo(0, 2); g.fill(); g.fillStyle = '#fff1c9'; g.beginPath(); g.moveTo(0, -1); g.lineTo(-L * .55, 0); g.lineTo(0, 1); g.fill(); g.restore();
  body(g, p, turn, k, long, kind); if (hot) glow(g, p.x, p.y, 15 * k, '255,90,40', hot * .9);
  return p;
}
function plane(g, x, y, h, k, jet, s) {
  g.save(); g.translate(x, y); g.save(); g.translate(5 * k, 20 * k); g.rotate(h); g.scale(k, k); g.globalAlpha = .26; g.fillStyle = '#000'; g.beginPath(); g.ellipse(0, 0, 9, 3, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, 0, 2.4, 9, 0, 0, TAU); g.fill(); g.restore();
  g.rotate(h); g.scale(k * 1.15, k * 1.15);
  g.globalAlpha = 1; g.fillStyle = jet ? '#8b98a3' : '#6c7358'; g.strokeStyle = '#1c1f1d'; g.lineWidth = .8; g.beginPath();
  if (jet) { g.moveTo(11, 0); g.lineTo(2, -2); g.lineTo(-6, -9); g.lineTo(-8, -9); g.lineTo(-5, -2); g.lineTo(-10, -4); g.lineTo(-10, 4); g.lineTo(-5, 2); g.lineTo(-8, 9); g.lineTo(-6, 9); g.lineTo(2, 2); }
  else { g.moveTo(9, 0); g.lineTo(6, -1.8); g.lineTo(3, -2); g.lineTo(2, -12); g.lineTo(-2, -12); g.lineTo(-2, -2); g.lineTo(-8, -1.2); g.lineTo(-9, -4.5); g.lineTo(-11, -4.5); g.lineTo(-11, 4.5); g.lineTo(-9, 4.5); g.lineTo(-8, 1.2); g.lineTo(-2, 2); g.lineTo(-2, 12); g.lineTo(2, 12); g.lineTo(3, 2); g.lineTo(6, 1.8); }
  g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-7, -.7, 14, .9);
  if (!jet) { g.strokeStyle = 'rgba(240,240,230,.7)'; g.lineWidth = .9; for (const w of [-6.5, 0, 6.5]) { const d = 2.6 * Math.abs(Math.sin(s * 55 + w)) + .6, nose = w ? 3.4 : 10; g.beginPath(); g.moveTo(nose, w - d); g.lineTo(nose, w + d); g.stroke(); } }
  g.restore();
  if (jet) glow(g, x - Math.cos(h) * 12 * k, y - Math.sin(h) * 12 * k, 8 * k, '255,170,90', .75);
}
/** Drones by generation: a winged bomb with a propeller, a long-winged aircraft, a four-armed craft, a dark dart. */
function droneCraft(g, kind, x, y, h, k, s, i) {
  g.save(); g.translate(x, y); g.globalAlpha = .24; g.fillStyle = '#000'; g.beginPath(); g.ellipse(3 * k, 12 * k, (kind === 'drone_armed' ? 9 : 4) * k, 1.8 * k, 0, 0, TAU); g.fill();
  g.rotate(h); g.scale(k, k); g.globalAlpha = 1;
  const art = weaponArt(`weapons/${kind}`), one = DRONE_ART[kind];
  if (art) { g.rotate(Math.PI / 2); const [sx, sy, sw, sh, w] = one, high = w * sh / sw; g.drawImage(art, sx, sy, sw, sh, -w / 2, -high / 2, w, high); }
  else droneShape(g, kind, s, i);
  g.restore();
  if (kind === 'drone_hunter') glow(g, x - Math.cos(h) * 3 * k, y - Math.sin(h) * 3 * k, 6.5 * k, '90,225,255', art ? .6 : .85);
  else if (Math.sin(s * 11 + i * 1.7) > .3) glow(g, x, y, 3.6 * k, '255,60,45', .9);
}
/** One drone out of each picture (the swarms show several): x, y, width, height in the picture, and its width on the map. */
const DRONE_ART = { drone_loitering: [8, 2, 144, 156, 15], drone_armed: [2, 14, 156, 130, 28], drone_swarm: [56, 54, 48, 50, 12], drone_hunter: [46, 2, 68, 46, 14] };
function droneShape(g, kind, s, i) {                // the simple stand-in
  g.strokeStyle = '#15181a'; g.lineWidth = .7; g.beginPath();
  if (kind === 'drone_armed') { g.fillStyle = '#a9b1b5'; g.moveTo(9, 0); g.quadraticCurveTo(8, -2, 3, -1.2); g.lineTo(1.5, -13); g.lineTo(-1, -13); g.lineTo(-1.5, -1.2); g.lineTo(-7, -1); g.lineTo(-10, -4.4); g.lineTo(-11, -4); g.lineTo(-9, 0); g.lineTo(-11, 4); g.lineTo(-10, 4.4); g.lineTo(-7, 1); g.lineTo(-1.5, 1.2); g.lineTo(-1, 13); g.lineTo(1.5, 13); g.lineTo(3, 1.2); g.quadraticCurveTo(8, 2, 9, 0); g.closePath(); g.fill(); g.stroke(); }
  else if (kind === 'drone_swarm') { g.strokeStyle = '#c9d3d8'; g.lineWidth = 2.2; for (const q of [.78, 2.36, 3.92, 5.5]) { g.moveTo(0, 0); g.lineTo(Math.cos(q) * 4.2, Math.sin(q) * 4.2); } g.stroke(); g.beginPath(); g.strokeStyle = '#1b2024'; g.lineWidth = 1.2; for (const q of [.78, 2.36, 3.92, 5.5]) { g.moveTo(0, 0); g.lineTo(Math.cos(q) * 4.2, Math.sin(q) * 4.2); } g.stroke(); g.globalAlpha = .55; g.strokeStyle = '#dfe9ee'; g.lineWidth = .7; for (const q of [.78, 2.36, 3.92, 5.5]) { g.beginPath(); g.ellipse(Math.cos(q) * 4.2, Math.sin(q) * 4.2, 2.3, .8 + Math.abs(Math.sin(s * 47 + i)), s * 40, 0, TAU); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#39434a'; g.beginPath(); g.arc(0, 0, 1.9, 0, TAU); g.fill(); }
  else if (kind === 'drone_hunter') { g.fillStyle = '#1d2630'; g.moveTo(7, 0); g.lineTo(-3, -4.6); g.lineTo(-1.4, 0); g.lineTo(-3, 4.6); g.closePath(); g.fill(); g.strokeStyle = '#7ff0ff'; g.lineWidth = .8; g.stroke(); }
  else { g.fillStyle = '#7d8068'; g.moveTo(6, 0); g.lineTo(2, -1.3); g.lineTo(-4, -6.4); g.lineTo(-6, -6.4); g.lineTo(-4.6, 0); g.lineTo(-6, 6.4); g.lineTo(-4, 6.4); g.lineTo(2, 1.3); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = 'rgba(240,240,230,.75)'; g.beginPath(); const d = 2.6 * Math.abs(Math.sin(s * 60 + i)); g.moveTo(-6, -d); g.lineTo(-6, d); g.stroke(); }
}
const FLOCK = { drone_loitering: 3, drone_armed: 1, drone_swarm: 11, drone_hunter: 14 };
function droneRaid(g, shot, s, fly, b) {
  const { kind, a, k, seed } = shot, n = FLOCK[kind], h = Math.atan2(b.y - a.y, b.x - a.x), wide = (n > 1 ? Math.min(34, 17 + n * 1.3) : 0) * k, armed = kind === 'drone_armed', late = n > 3 ? .8 : .45, shotDown = Math.round(n * (shot.down ? 1 : clamp(shot.thinned || 0)));
  for (let i = 0; i < n; i++) {
    const wait = i / n * late, u = (s - wait) / (fly - (armed ? 0 : .1)), side = n > 3 ? (rnd(seed, i) - .5) * 2 * wide : (i - (n - 1) / 2) * wide * .8, end = { x: b.x + (rnd(seed, i + 9) - .5) * 26 * k * (n > 1), y: b.y + (rnd(seed, i + 14) - .5) * 15 * k * (n > 1) }, lost = (i * 5 + n - 1) % n < shotDown, stop = lost ? .62 + .2 * rnd(seed, i + 33) : 1;
    const at = v => { const e = v < 0 ? 0 : v, spread = Math.sin(Math.min(1, e) * Math.PI), wob = kind === 'drone_hunter' ? Math.sin(e * 19 + i * 2) * 6 : Math.sin(e * 11 + i * 2) * 4; return { x: a.x + (end.x - a.x) * e - Math.sin(h) * (side * spread + wob * k * spread), y: a.y + (end.y - a.y) * e + Math.cos(h) * (side * spread + wob * k * spread) - 26 * k * Math.min(1, spread * 1.5) }; };
    if (armed) {                                      // stays high, fires two guided bombs and turns away
      const w = s / fly, stand = v => { const e = Math.min(v, .82), p = at(e * .86), out = Math.max(0, v - .82) * 420 * k; return { x: p.x + Math.cos(h - 1.3) * out, y: p.y + Math.sin(h - 1.3) * out }; };
      const p = stand(w), q = stand(w - .01); if (w < (lost ? stop : 1.55)) { g.save(); droneCraft(g, kind, p.x, p.y, Math.atan2(p.y - q.y, p.x - q.x) || h, k * 1.15, s, i); g.restore(); } else if (lost) blast(g, p.x, p.y, 5 * k, s - stop * fly, seed, 'air');
      if (!lost) for (const j of [0, 1]) { const f = stand(.74 + j * .05), t0 = (.74 + j * .05) * fly, v = (s - t0) / (fly - t0 + j * .16), to = { x: b.x + (j ? 9 : -5) * k, y: b.y + (j ? -4 : 3) * k }; if (v > 0 && v < 1) { const p2 = arcPoint(f, to, 0, v * v), q2 = arcPoint(f, to, 0, Math.max(0, v - .22) ** 2); g.globalAlpha = .7; g.strokeStyle = '#f4efe4'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(q2.x, q2.y); g.lineTo(p2.x, p2.y); g.stroke(); glow(g, p2.x, p2.y, 6 * k, '255,190,100', .9); } blast(g, to.x, to.y, 5.4 * k, s - fly - j * .16, seed + j, 'drone'); }
      continue;
    }
    if (u > 0 && u < stop) { const p = at(u), q = at(u - .015); if (kind === 'drone_hunter') { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#4fd8f5'; g.lineCap = 'round'; for (let j = 0; j < 5; j++) { const c = at(u - j * .018), d = at(u - (j + 1) * .018); g.globalAlpha = .5 * (1 - j / 5); g.lineWidth = (2 - j * .3) * k; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(d.x, d.y); g.stroke(); } g.restore(); } droneCraft(g, kind, p.x, p.y, Math.atan2(p.y - q.y, p.x - q.x), k * 1.1, s, i); }
    const boom = s - wait - stop * (fly - .1);
    if (boom >= 0) { if (lost) { const p = at(stop); blast(g, p.x, p.y, 3 * k, boom, seed + i, 'air'); } else blast(g, end.x, end.y, (n > 3 ? 3.8 : 4.6) * k, boom, seed + i, kind === 'drone_hunter' ? 'plasma' : 'drone'); }
  }
}
function mushroom(g, x, y, k, s, seed, W, H) {        // s: seconds since the warhead went off
  const grow = 1 - Math.exp(-s * .95), R = 38 * k * grow, top = y - 74 * k * grow - 2.6 * k * s, a = clamp((NUKE - s) / 3), hot = clamp(1 - s / 3.6);
  if (s < 1.1 && W) { g.globalAlpha = .55 * Math.pow(1 - s / 1.1, 2); g.fillStyle = '#fff6df'; g.fillRect(0, 0, W, H); }
  glow(g, x, y - 12 * k, 230 * k * (.6 + .4 * grow), '255,214,140', Math.pow(clamp(1 - s / 1.7), 1.2));
  for (const [t0, n] of [[0, 1], [.25, .6]]) { const v = (s - t0) / 2.6; if (v > 0 && v < 1) { g.globalAlpha = (1 - v) * .75 * n; g.strokeStyle = '#ffe8bd'; g.lineWidth = (5 - 4 * v) * k; g.beginPath(); g.ellipse(x, y, 130 * k * Math.sqrt(v), 54 * k * Math.sqrt(v), 0, 0, TAU); g.stroke(); } }
  g.globalAlpha = a * .55; g.fillStyle = '#17110d'; g.beginPath(); g.ellipse(x, y + 2 * k, 46 * k * grow, 19 * k * grow, 0, 0, TAU); g.fill();
  for (let i = 0; i < 18; i++) { const t = i / 18 * TAU, d = (26 + 34 * grow) * k * (.8 + .35 * rnd(seed, i)); g.globalAlpha = a * .5 * clamp(1.5 - s / 5); g.fillStyle = i % 2 ? '#8a7360' : '#6f5c4d'; g.beginPath(); g.ellipse(x + Math.cos(t) * d * grow, y + Math.sin(t) * d * .36 * grow, 11 * k * grow, 7 * k * grow, 0, 0, TAU); g.fill(); }
  g.globalAlpha = a * .95; const col = g.createLinearGradient ? g.createLinearGradient(0, top, 0, y) : '#7d6654'; col.addColorStop?.(0, '#8d6f58'); col.addColorStop?.(.5, '#6b5546'); col.addColorStop?.(1, '#8b7461'); g.fillStyle = col;
  g.beginPath(); g.moveTo(x - R * .56, y + 2 * k); g.quadraticCurveTo(x - R * .12, y - (y - top) * .3, x - R * .3, top); g.lineTo(x + R * .3, top); g.quadraticCurveTo(x + R * .12, y - (y - top) * .3, x + R * .56, y + 2 * k); g.fill();
  for (let i = 0; i < 7; i++) { const v = (i / 7 + s * .16) % 1; g.globalAlpha = a * .5; g.fillStyle = i % 2 ? '#9a7d66' : '#5e4a3d'; g.beginPath(); g.arc(x + Math.sin(i * 2.3 + s) * R * .15, y - (y - top) * v, R * (.17 + .09 * Math.sin(i)), 0, TAU); g.fill(); }
  for (const [ring, dark, light, size] of [[1, '#57453a', '#765e4e', .44], [.7, '#7a6050', '#a08169', .42], [.34, '#a2846c', '#c5a68a', .4]]) for (let i = 0; i < 11; i++) {   // the cap rolls outwards
    const t = i / 11 * TAU + s * .3 * (ring > .6 ? 1 : -1), b = Math.cos(t), c = Math.sin(t);
    g.globalAlpha = a * .92; g.fillStyle = c < 0 ? light : dark; g.beginPath(); g.arc(x + b * R * .86 * ring, top + c * R * .27 * ring - R * .3 * (1 - ring), R * size * (.85 + .2 * rnd(seed, i + 50)), 0, TAU); g.fill();
  }
  glow(g, x, top + R * .1, R * 1.7, '255,120,40', hot * .95); glow(g, x, y - (y - top) * .4, R * 1.1, '255,130,50', hot * .8); glow(g, x, y, 52 * k, '255,110,40', clamp(1 - s / 6) * .7);
  sparks(g, x, y, 14 * k, s * .7, seed, 20, '255,206,130');
}

/**
 * Draw one shot. shot: { kind, seed, a: {x,y}, b: {x,y}, k, jet, age, down, wide, thinned, W, H }, s: its age in
 * seconds; age: the era it is fired in (0–7); W, H: the canvas, for the flash of a warhead. Returns false once it is over.
 */
export function drawShot(g, shot, s) {
  const { kind, a, k, seed } = shot, fly = FLIGHT[kind] || 1.5, age = shot.age ?? (shot.jet ? 6 : 5);
  if (s < 0) return true; if (s > shotLife(kind)) return false;
  const off = shot.wide ? 34 * k : 0, side = rnd(seed, 77) * TAU, b = off ? { x: shot.b.x + Math.cos(side) * off, y: shot.b.y + Math.sin(side) * off * .6 } : shot.b;
  g.save(); g.lineCap = 'round';
  const lift = liftOf(kind, a, b), r = 5.5 * k, small = kind === 'drone_loitering' || shot.wide;
  if (!shot.down && kind !== 'nuclear') { const first = impactAt(kind) + .15; aftermath(g, b.x, b.y, r * (small ? .85 : 1.35), (s - first) / (SMOKE - .3), seed); if (['air', 'ship', 'medium', 'icbm', 'drone_swarm', 'drone_hunter'].includes(kind)) { aftermath(g, b.x - 13 * k, b.y + 5 * k, r * .8, (s - first - .3) / (SMOKE - .6), seed + 3); aftermath(g, b.x + 12 * k, b.y - 4 * k, r * .7, (s - first - .45) / (SMOKE - .9), seed + 5); } }
  if (kind === 'guns' || kind === 'ship') {
    const ship = kind === 'ship', turn = Math.atan2(b.y - a.y - lift * 2, b.x - a.x), beam = age >= 7;
    for (let i = 0; i < (ship ? 6 : age <= 4 ? 4 : 6); i++) {
      const wait = ship ? (i % 3) * .07 + (i > 2 ? .55 : 0) : i * (age <= 4 ? .27 : .17), u = (s - wait) / fly, from = { x: a.x + (rnd(seed, i) - .5) * 16 * k, y: a.y + (rnd(seed, i + 5) - .5) * 6 * k }, to = { x: b.x + (rnd(seed, i + 9) - .5) * 26 * k, y: b.y + (rnd(seed, i + 14) - .5) * 15 * k };
      muzzle(g, from.x, from.y - 2 * k, k, s - wait, turn, ship);
      if (u > 0 && u < 1) {
        const p = arcPoint(from, to, lift, u);
        for (let j = 5; j > 0; j--) { const c = arcPoint(from, to, lift, Math.max(0, u - .024 * j)), d = arcPoint(from, to, lift, Math.max(0, u - .024 * (j - 1))); g.globalAlpha = (age <= 4 ? .4 : .85) * (1 - j / 6); g.strokeStyle = age <= 4 ? '#e8e1d2' : beam ? '#7fe0ff' : '#ffb95c'; g.lineWidth = (2.6 - j * .3) * k; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(d.x, d.y); g.stroke(); }
        if (age > 4) glow(g, p.x, p.y, 6.5 * k, beam ? '120,215,255' : '255,200,110', .9);
        g.globalAlpha = 1; g.fillStyle = age <= 4 ? '#1c1916' : '#fff3d2'; g.beginPath(); g.arc(p.x, p.y, (age <= 4 ? 2.1 : 1.4) * k, 0, TAU); g.fill();
      }
      blast(g, to.x, to.y, r * (ship ? 1.1 : .95), s - wait - fly, seed + i, beam ? 'plasma' : 'shell');
    }
  } else if (kind === 'air') {
    const h = Math.atan2(b.y - a.y, b.x - a.x), d = Math.hypot(b.x - a.x, b.y - a.y), over = d / .72;
    for (let i = 0; i < 3; i++) {
      const shift = (i - 1) * 17 * k, back = Math.abs(i - 1) * 15 * k, u = s / fly, at = u * over - back, x = a.x + Math.cos(h) * at - Math.sin(h) * shift, y = a.y + Math.sin(h) * at + Math.cos(h) * shift - 24 * k * Math.sin(Math.min(1, u * .75) * Math.PI);
      for (let j = 0; j < 3; j++) { const t = (d + (j - 1) * 14 * k + back) / over * fly, w = s - t, bx = b.x + Math.cos(h) * (j - 1) * 14 * k - Math.sin(h) * shift, by = b.y + Math.sin(h) * (j - 1) * 14 * k + Math.cos(h) * shift; if (w > -.45 && w < 0) { g.globalAlpha = 1; g.fillStyle = '#1f1d1a'; g.beginPath(); g.ellipse(bx + Math.cos(h) * w * 26 * k, by + w * 60 * k, 1.4 * k, 3 * k, 0, 0, TAU); g.fill(); } blast(g, bx, by, r * .95, w, seed + i * 3 + j, 'bomb'); }
      if (u < 1.5 && at > 0) { g.globalAlpha = clamp((1.5 - u) * 4); plane(g, x, y, h, k, shot.jet, s); }
    }
  } else if (isDrone(kind)) droneRaid(g, shot, s, fly, b);
  else {
    const end = shot.down ? .8 : 1, long = { rocket: 7, tactical: 8, cruise: 8, medium: 11, icbm: 14, nuclear: 14 }[kind] || 8;
    if (kind === 'nuclear' && !shot.down && s > fly) mushroom(g, b.x, b.y, k, s - fly, seed, shot.W, shot.H);
    rocketFlight(g, kind, a, b, lift, s, fly, end, k, long, seed);
    if (shot.down) { const p = arcPoint(a, b, lift, kind === 'cruise' ? end : ease(end)); blast(g, p.x, p.y, r * 1.4, s - fly * end, seed, 'air'); for (let i = 0; i < 4; i++) { const t = s - fly * end; if (t > 0 && t < 1.3) { g.globalAlpha = 1 - t / 1.3; g.fillStyle = '#4a443c'; g.beginPath(); g.arc(p.x + (rnd(seed, i) - .5) * 40 * k * t, p.y + (18 + 30 * rnd(seed, i + 4)) * k * t * t, 1.6 * k, 0, TAU); g.fill(); } } }
    else if (kind !== 'nuclear') { const big = { rocket: 1.5, tactical: 1.7, cruise: 1.8, medium: 2.3, icbm: 2.8 }[kind] || 1.6; blast(g, b.x, b.y, r * big, s - fly, seed, 'missile'); if (big > 2) { blast(g, b.x - 12 * k, b.y + 4 * k, r * 1.2, s - fly - .14, seed + 1, 'bomb'); blast(g, b.x + 13 * k, b.y - 3 * k, r * 1.2, s - fly - .24, seed + 2, 'missile'); } }
  }
  g.restore();
  return true;
}
/**
 * What a shot sounds like: [seconds after launch, sound, loudness, speed]. Names starting with ~ are made on the spot
 * (sfx.js), the rest are the BC-06 recordings. A slower speed is a deeper sound.
 */
export function shotCues({ kind, down = false, age = 5, thinned = 0 }) {
  const fly = FLIGHT[kind] || 1.5, hit = impactAt(kind), out = [];
  const boom = (t, v = 1, sp = 1) => out.push([t, 'ground_impact', v, sp], [t, '~boom', v * .8, sp]);
  if (kind === 'guns') { if (age <= 4) for (const t of [0, .27, .54]) out.push([t, 'horse_artillery_1760', .8, .85 + t * .3]); else if (age >= 7) out.push([0, 'energy_salvo', .8, .8], [.35, 'energy_salvo', .7, .95]); else out.push([0, 'artillery_fire', .9, 1], [.34, 'artillery_fire', .7, 1.1], [fly - .75, 'shell_whistle', .55, 1]); boom(hit, .8, 1); boom(hit + .4, .7, 1.12); }
  else if (kind === 'ship') { out.push([0, age <= 4 ? 'sail_cannon' : 'naval_salvo', 1, 1], [.55, age <= 4 ? 'sail_cannon' : 'artillery_fire', .8, .85], [fly - .6, 'shell_whistle', .5, .9]); boom(hit, .9, .9); boom(hit + .55, .8, 1); }
  else if (kind === 'air') { out.push([0, age >= 6 ? 'jet_flyby' : 'bomber_rumble', .9, 1], [hit - .7, 'shell_whistle', .5, .8]); boom(hit, .85, 1); boom(hit + .22, .75, 1.1); boom(hit + .45, .6, .92); }
  else if (isDrone(kind)) { out.push([0, kind === 'drone_hunter' ? '~hunters' : kind === 'drone_armed' ? '~turboprop' : '~drones', kind === 'drone_swarm' ? 1 : .75, fly]); if (kind === 'drone_armed' && !down) out.push([fly * .74, 'air_missile', .7, 1.1]); if (down || thinned > .1) out.push([fly * .62, 'flak_burst', .7, 1]); if (down) out.push([fly * .75, 'aircraft_hit', .6, 1.25]); else { const n = { drone_loitering: 2, drone_armed: 2, drone_swarm: 4, drone_hunter: 5 }[kind]; for (let i = 0; i < n; i++) boom(hit + i * .17, .55, 1.25 - i * .06); } }
  else {
    const heavy = kind === 'icbm' || kind === 'nuclear' || kind === 'medium';
    if (kind === 'nuclear') out.push([0, 'warning', .7, .8]);
    out.push([0, 'air_missile', .9, heavy ? .7 : 1], [0, '~roar', heavy ? 1 : .6, heavy ? 2.6 : 1.3]);
    if (down) out.push([fly * .7, 'air_missile', .6, 1.3], [fly * .8, 'aircraft_hit', 1, .85]);
    else if (kind === 'nuclear') out.push([fly + .05, 'orbital_explosion', 1, .55], [fly + .05, '~nuke', 1, 6]);
    else { out.push([fly - .6, 'shell_whistle', .6, heavy ? .7 : 1]); boom(hit, 1, heavy ? .7 : .9); if (heavy) { out.push([hit + .1, 'ship_explosion', .9, .75]); boom(hit + .24, .8, .85); } }
  }
  return out.filter(c => c[0] >= 0).sort((x, y) => x[0] - y[0]);
}
/** The see-through range of what is about to fire: a disc round it, on the map itself. s: map scale. */
export function drawRangeDisc(ctx, { x, y, radius }, s) {
  if (!(radius > 0) || radius === Infinity) return;
  const gr = ctx.createRadialGradient(x, y, radius * .2, x, y, radius);
  gr.addColorStop(0, 'rgba(255,120,70,.05)'); gr.addColorStop(1, 'rgba(255,120,70,.2)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,140,.95)'; ctx.lineWidth = 2 / s; ctx.setLineDash([9 / s, 6 / s]); ctx.stroke(); ctx.setLineDash([]);
}
