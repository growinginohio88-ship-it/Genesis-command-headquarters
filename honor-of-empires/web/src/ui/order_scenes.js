/**
 * What an order looks like the moment it is given (CEO, 24 December 2026): short scenes on the map's effects layer.
 *
 * One scene per kind of order, in the materials of the age: stakes and a shield wall when an army digs in, torches for a
 * raid, a column marching in for a levy, a rider with a dove or a brand for an envoy, seals and trumpets for a law.
 * Each scene is a pure function of its own age (u from 0 to 1), so nothing accumulates and nothing is saved.
 * Ambient life (camp fires, smithies, ships on station) is drawn here too: it costs one small path each.
 */
const TAU = Math.PI * 2, clamp = x => Math.max(0, Math.min(1, x)), ease = u => 1 - (1 - u) ** 3, rnd = (s, n) => { const v = Math.sin(s * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); };
export const SCENE_LIFE = { dig: 2.4, muster: 2.8, build: 2.6, raid: 2.4, decree: 2.8, coin: 2.2, envoy: 2.8, war: 3.2, horn: 1.8, sail: 2.6, scan: 2.6, peace: 3 };
const GLOW = ['#ffb45c', '#ffc062', '#ffcf7a', '#ffd98c', '#ffe09a', '#ffd488', '#dfeaf2', '#7fe6ff'];

function banner(g, x, y, h, color, wave) {
  g.strokeStyle = '#1d140a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); g.strokeStyle = '#d9b46a'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = color; g.strokeStyle = 'rgba(10,6,2,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - h); g.quadraticCurveTo(x + h * .3, y - h - wave * 3, x + h * .62, y - h + 2 + wave * 2); g.lineTo(x + h * .5, y - h * .78 + wave * 2); g.lineTo(x + h * .62, y - h * .58 + wave * 2); g.quadraticCurveTo(x + h * .3, y - h * .62 - wave * 3, x, y - h * .56); g.closePath(); g.fill(); g.stroke();
}
function soldier(g, x, y, k, age, lift) {
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + .5, 3 * k, 1 * k, 0, 0, TAU); g.fill();
  g.fillStyle = age >= 5 ? '#4b5640' : ['#7a4a26', '#8a5a2a', '#8c2f26', '#5b6270', '#3b4d78'][age] || '#7a4a26'; g.beginPath(); g.roundRect(x - 1.8 * k, y - 6 * k - lift, 3.6 * k, 6 * k, 1.2 * k); g.fill();
  g.fillStyle = '#e3b78f'; g.beginPath(); g.arc(x, y - 7.4 * k - lift, 1.6 * k, 0, TAU); g.fill();
  g.strokeStyle = age >= 4 ? '#2a231b' : '#caa977'; g.lineWidth = .9 * k; g.beginPath(); g.moveTo(x + 2 * k, y - lift); g.lineTo(x + 2.7 * k, y - (age >= 4 ? 8.5 : 12) * k - lift); g.stroke();
  if (age < 4) { g.fillStyle = '#e9e2cf'; g.beginPath(); g.moveTo(x + 2.7 * k, y - 14 * k - lift); g.lineTo(x + 3.6 * k, y - 11.6 * k - lift); g.lineTo(x + 1.8 * k, y - 11.6 * k - lift); g.fill(); }
}
function ring(g, x, y, r, color, a, w = 2) { g.globalAlpha = clamp(a); g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * .5, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }

const DRAW = {
  // shields and stakes go up round the camp, one after another
  dig(g, s, t, u) {
    const n = 11, R = 21 * s.k;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + .3, up = ease(clamp((u * 3 - i / n * 1.4))), x = s.x + Math.cos(a) * R, y = s.y + Math.sin(a) * R * .5; if (up <= 0) continue;
      if (s.age >= 5) { g.fillStyle = '#a58a5c'; g.strokeStyle = '#3c2f1c'; g.lineWidth = 1; g.beginPath(); g.roundRect(x - 4 * s.k, y - 4 * s.k * up, 8 * s.k, 4.4 * s.k, 2); g.fill(); g.stroke(); }
      else { g.fillStyle = s.age >= 2 ? s.color : '#8b5a2c'; g.strokeStyle = '#241509'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y - 5 * s.k * up, 3.6 * s.k, 4.8 * s.k * up, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#e7c77f'; g.beginPath(); g.arc(x, y - 5 * s.k * up, 1.2 * s.k, 0, TAU); g.fill(); }
    }
    ring(g, s.x, s.y, R * (1 + ease(u) * .6), '#9fd0ff', 1 - u);
  },
  // the levy comes in from the country and forms up under its banner
  muster(g, s, t, u) {
    const n = 9;
    for (let i = 0; i < n; i++) { const go = ease(clamp(u * 1.9 - i * .05)), side = i % 2 ? 1 : -1, x0 = s.x + side * (46 + rnd(s.seed, i) * 24) * s.k, y0 = s.y + (rnd(s.seed, i + 9) * 26 - 4) * s.k, x1 = s.x + ((i % 3) - 1) * 8 * s.k, y1 = s.y + (4 + Math.floor(i / 3) * 5) * s.k; soldier(g, x0 + (x1 - x0) * go, y0 + (y1 - y0) * go, s.k * .85, s.age, go < 1 ? Math.abs(Math.sin(t * 11 + i)) * 1.6 : 0); }
    if (u > .25) banner(g, s.x - 1, s.y + 2, 24 * s.k * ease(clamp((u - .25) * 4)), s.color, Math.sin(t * 6));
  },
  // scaffold rises, sparks fall
  build(g, s, t, u) {
    const h = 24 * s.k * ease(clamp(u * 1.8)), w = 15 * s.k; g.strokeStyle = s.age >= 6 ? '#e0a33a' : '#b98a4e'; g.lineWidth = 2;
    g.beginPath(); for (const x of [-w, 0, w]) { g.moveTo(s.x + x, s.y); g.lineTo(s.x + x, s.y - h); } for (let y = 0; y < h; y += 8 * s.k) { g.moveTo(s.x - w, s.y - y); g.lineTo(s.x + w, s.y - y); } g.stroke();
    if (s.age >= 5) { const a = Math.sin(t * 1.4) * .5; g.lineWidth = 2.4; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x, s.y - h * 1.5); g.moveTo(s.x - 6 * s.k, s.y - h * 1.5); g.lineTo(s.x + 24 * s.k * Math.cos(a), s.y - h * 1.5); g.stroke(); }
    for (let i = 0; i < 10; i++) { const v = (t * 1.7 + rnd(s.seed, i)) % 1; g.globalAlpha = (1 - v) * (1 - u * .4); g.fillStyle = GLOW[s.age]; g.beginPath(); g.arc(s.x + (rnd(s.seed, i + 5) - .5) * w * 2.4, s.y - h * rnd(s.seed, i + 20) + v * v * 14, 1.5, 0, TAU); g.fill(); } g.globalAlpha = 1;
  },
  // torches fan out over the land
  raid(g, s, t, u) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + rnd(s.seed, i), r = ease(clamp(u * 1.5)) * (18 + rnd(s.seed, i + 3) * 18) * s.k; flame(g, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * .55, (4 + rnd(s.seed, i + 6) * 3) * s.k, t + i, 1 - clamp((u - .7) / .3)); }
  },
  // rays and a trumpet call from the capital
  decree(g, s, t, u) {
    g.save(); g.translate(s.x, s.y - 12 * s.k); g.globalAlpha = Math.sin(u * Math.PI) * .75; g.fillStyle = GLOW[s.age];
    for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(-2, -10 * s.k); g.lineTo(0, -(26 + 8 * Math.sin(t * 3 + i)) * s.k); g.lineTo(2, -10 * s.k); g.fill(); } g.restore(); g.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { const v = clamp(u * 1.7 - i * .22); if (v > 0 && v < 1) ring(g, s.x, s.y, v * 74 * s.k, GLOW[s.age], 1 - v, 2.4); }
    banner(g, s.x + 6 * s.k, s.y - 2, 22 * s.k * ease(clamp(u * 4)), s.color, Math.sin(t * 6));
  },
  coin(g, s, t, u) {
    for (let i = 0; i < 12; i++) { const v = clamp(u * 1.6 - i * .045); if (v <= 0 || v >= 1) continue; const side = i % 2 ? 1 : -1, x = s.x + side * (1 - v) * (26 + rnd(s.seed, i) * 26) * s.k, y = s.y - Math.sin(v * Math.PI) * 34 * s.k, w = Math.abs(Math.cos(t * 9 + i)); g.fillStyle = '#f1c75c'; g.strokeStyle = '#6b4310'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, Math.max(.8, 3.6 * w) * s.k, 3.6 * s.k, 0, 0, TAU); g.fill(); g.stroke(); }
  },
  // a rider, a courier or a signal goes from one court to the other
  envoy(g, s, t, u) {
    if (!s.b) return; const a = s, b = s.b, bow = Math.min(70, Math.hypot(b.x - a.x, b.y - a.y) * .22), at = v => ({ x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v - Math.sin(v * Math.PI) * bow }), go = ease(clamp(u * 1.25)), n = 26, col = s.tone === 'war' ? '#ff6a52' : s.tone === 'gold' ? '#ffd46a' : '#cfe8ff';
    g.strokeStyle = 'rgba(12,8,4,.65)'; g.lineWidth = 4; g.setLineDash([2, 6]); g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= n * go; i++) { const p = at(i / n); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } g.stroke(); g.strokeStyle = col; g.lineWidth = 2.2; g.stroke(); g.setLineDash([]);
    const p = at(go); g.fillStyle = col; g.strokeStyle = '#1c1208'; g.lineWidth = 1.4;
    if (s.tone === 'war') flame(g, p.x, p.y + 6, 9 * s.k, t, 1);
    else if (s.tone === 'gold') { g.beginPath(); g.arc(p.x, p.y, 5.4 * s.k, 0, TAU); g.fill(); g.stroke(); }
    else { g.beginPath(); g.roundRect(p.x - 7 * s.k, p.y - 4.6 * s.k, 14 * s.k, 9.2 * s.k, 1.6); g.fill(); g.stroke(); g.beginPath(); g.moveTo(p.x - 7 * s.k, p.y - 4 * s.k); g.lineTo(p.x, p.y + 1); g.lineTo(p.x + 7 * s.k, p.y - 4 * s.k); g.stroke(); }
    if (go >= 1) ring(g, b.x, b.y, 34 * s.k * ease(clamp((u - .8) * 5)), col, 1 - clamp((u - .8) * 5), 3);
  },
  war(g, s, t, u) { DRAW.envoy(g, { ...s, tone: 'war' }, t, u); const e = s.b || s; for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - .45 - i * .16); if (v > 0 && v < 1) ring(g, e.x, e.y, v * 90 * s.k, '#ff4b36', 1 - v, 4); } if (u > .55) for (let i = 0; i < 6; i++) flame(g, e.x + (i - 2.5) * 9 * s.k, e.y + 4 + (i % 2) * 4, 8 * s.k, t + i, 1 - clamp((u - .85) / .15)); },
  horn(g, s, t, u) { for (let i = 0; i < 3; i++) { const v = clamp(u * 1.6 - i * .25); if (v > 0 && v < 1) ring(g, s.x, s.y, 10 + v * 40 * s.k, s.tone === 'red' ? '#ff8a6c' : '#ffe3a0', 1 - v, 2.6); } },
  sail(g, s, t, u) { for (let i = 0; i < 4; i++) { const v = clamp(u * 1.5 - i * .16); if (v > 0 && v < 1) ring(g, s.x, s.y + 3, 8 + v * 46 * s.k, '#d8f0fb', (1 - v) * .9, 2); } },
  scan(g, s, t, u) { const R = 62 * s.k * ease(clamp(u * 1.6)); g.save(); g.translate(s.x, s.y); g.scale(1, .5); g.globalAlpha = (1 - u) * .8; g.fillStyle = s.age >= 7 ? 'rgba(60,220,255,.35)' : 'rgba(200,235,210,.3)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, t * 3, t * 3 + 1); g.closePath(); g.fill(); g.strokeStyle = s.age >= 7 ? '#6ce9ff' : '#cfeecb'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.restore(); },
  peace(g, s, t, u) { for (let i = 0; i < 9; i++) { const v = clamp(u * 1.4 - i * .05); if (v <= 0) continue; const x = s.x + (i - 4) * 12 * s.k * v + Math.sin(t * 2 + i) * 3, y = s.y - v * (34 + rnd(s.seed, i) * 26) * s.k, f = Math.sin(t * 12 + i) * 3.4 * s.k; g.globalAlpha = 1 - clamp((u - .7) / .3); g.strokeStyle = '#17120a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x - 6 * s.k, y - f); g.quadraticCurveTo(x - 2, y - 2, x, y); g.quadraticCurveTo(x + 2, y - 2, x + 6 * s.k, y - f); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.stroke(); } g.globalAlpha = 1; },
};
function flame(g, x, y, h, t, a = 1) {
  const s = Math.sin(t * 9) * h * .12; g.globalAlpha = clamp(a); const glow = g.createRadialGradient(x, y - h * .4, 0, x, y - h * .4, h * 1.5); glow.addColorStop(0, 'rgba(255,170,60,.42)'); glow.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = glow; g.beginPath(); g.arc(x, y - h * .4, h * 1.5, 0, TAU); g.fill();
  for (const [f, c] of [[1, '#e2521b'], [.68, '#ff9a2e'], [.38, '#ffe58a']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - h * .34 * f, y); g.quadraticCurveTo(x - h * .42 * f, y - h * .5 * f, x + s * f, y - h * f * (1 + .1 * Math.sin(t * 13))); g.quadraticCurveTo(x + h * .42 * f, y - h * .5 * f, x + h * .34 * f, y); g.closePath(); g.fill(); } g.globalAlpha = 1;
}
/** Draw one scene; false once it is over. */
export function drawScene(g, s, now) {
  const t = now - s.t0, u = t / (SCENE_LIFE[s.kind] || 2); if (u >= 1) return false; if (u < 0) return true;
  g.save(); g.lineCap = 'round'; const out = clamp((1 - u) * 6); if (out < 1) g.globalAlpha = out; (DRAW[s.kind] || DRAW.horn)(g, s, t, u); g.restore(); return true;
}

/* ---------- life between the orders ---------- */
/** Ambient spots: { kind: 'camp' | 'forge' | 'smoke' | 'station', x, y, k, age, seed }. */
export function drawAmbient(g, spots, t) {
  g.save();
  for (const s of spots) {
    if (s.kind === 'camp') { // tents and a fire beside an army at rest
      g.fillStyle = s.age <= 1 ? '#a27a4c' : '#cbbb95'; g.strokeStyle = '#2a1c0e'; g.lineWidth = 1;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(s.x + side * 9 * s.k - 5 * s.k, s.y + 2); g.lineTo(s.x + side * 9 * s.k, s.y - 6 * s.k); g.lineTo(s.x + side * 9 * s.k + 5 * s.k, s.y + 2); g.closePath(); g.fill(); g.stroke(); }
      flame(g, s.x, s.y + 3 * s.k, 5 * s.k, t + s.seed, .95);
    } else if (s.kind === 'forge') { for (let i = 0; i < 4; i++) { const v = (t * .45 + i * .25 + s.seed) % 1; g.globalAlpha = (1 - v) * .85; g.fillStyle = '#ffba57'; g.beginPath(); g.arc(s.x + Math.sin(i * 7 + s.seed * 9 + v * 3) * 5 * s.k, s.y - v * 15 * s.k, 1.1 * s.k, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    else if (s.kind === 'smoke') { for (let i = 0; i < 4; i++) { const v = (t * .16 + i * .25 + s.seed) % 1; g.globalAlpha = (1 - v) * .38; g.fillStyle = s.age >= 5 ? '#4d4a48' : '#cfc8bb'; g.beginPath(); g.arc(s.x + v * 9 * s.k, s.y - v * 24 * s.k, (1.6 + v * 5) * s.k, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    else if (s.kind === 'station') { const v = (t * .22 + s.seed) % 1; ring(g, s.x, s.y, (9 + v * 17) * s.k, '#dff3fb', (1 - v) * .55, 1.4); }
  }
  g.restore();
}
