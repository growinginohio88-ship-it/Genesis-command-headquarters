/**
 * The field of a battle scene (27 Dec 2026): regiments, not single men. Each block stands for a regiment (or for several,
 * in a great army) with its own banner, drawn up in the formation of the tactic it fights with (ui/field_formation.js):
 * shield walls lock, wings ride round, spears come down, thin lines fire by volley. The losses are those of the report.
 */
import { UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { assetFor, batch8Foot, batch8Fallen, batch8FrameRect, batch8Pose, batch8Vehicle } from '../lab/bc06_assets.js';
import { deploy, formationOf, blocksFor } from './field_formation.js';
import { tileImage, signOf, SHARDS, TILE_RATIO } from './military_tile.js';

const roleOf = u => !u ? 'line' : u.role === 'art' || u.role === 'siege' ? 'artillery' : u.mounted || ['cav', 'lightcav', 'elephant'].includes(u.role) ? 'cavalry' : u.role === 'armor' ? 'armor' : u.ranged ? 'ranged' : 'line';
const EARLY = new Set(['ancient', 'bronze', 'iron', 'medieval']);
const images = new Map(), image = src => { if (!src) return null; let i = images.get(src); if (!i) { i = new Image(); i.src = src; images.set(src, i); } return i; };
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
/** A regiment by what it is: [files, ranks, size of one figure, distance in file, distance in rank], in units of S. */
const BLOCK = { horse: [4, 7, .78, .3, .2], guns: [2, 3, .92, .5, .42], armor: [2, 3, 1.05, .62, .4], ship: [1, 1, 2.3, 0, 0] }, MAN = .62;

/** side: { units, tactic, color, lost (0..1), era }. The first side stands on the left. */
/** A nation's own flag as a picture for the banners: its painted flag, or its drawn one. Null while it loads. */
export function flagPicture(html) {
  if (!html) return null; const box = document.createElement('div'); box.innerHTML = html; const svg = box.querySelector('svg'), img = box.querySelector('img'), inner = [...box.querySelectorAll('image')]; let src = img?.getAttribute('src');
  if (!src && inner.length) src = inner[0].getAttribute('href') || inner[0].getAttribute('xlink:href');
  if (!src && svg) { svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); const v = (svg.getAttribute('viewBox') || '0 0 36 24').split(/\s+/); svg.setAttribute('width', 144); svg.setAttribute('height', Math.round(144 * v[3] / v[2])); src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)); }
  return src ? image(src) : null;
}
export function makeField(canvas, { sides, winner, naval = false, tiles = false }) {
  const most = Math.max(...sides.map(s => blocksFor(s.units))), scale = Math.sqrt(10 / Math.max(10, most)), crowd = most > 13; // greater armies, smaller figures
  const armies = sides.map((side, s) => {
    const form = formationOf(side.tactic), blocks = deploy(side.units, side.tactic, naval ? Math.min(12, most) : Math.max(9, blocksFor(side.units))), men = [];
    blocks.forEach((b, k) => {
      const u = UNIT_BY_ID[b.id], src = image(assetFor(naval ? 'naval' : 'land', u?.era || TECH_BY_ID[u?.requires]?.era || side.era, roleOf(u), b.id, { unitRole: u?.role })), down = image(batch8Fallen(src.src)), loose = form.shape === 'swarm', thin = form.files < 3, fig = BLOCK[b.kind] || (loose ? [6, 6, MAN, .3, .26] : thin ? [form.files * 2, 11, MAN, .2, .14] : form.gap < .9 ? [5, 9, MAN, .18, .155] : [5, 8, MAN, .22, .18]); let [files, ranks, size, fx, ry] = fig;
      if (crowd && !BLOCK[b.kind]) ranks = Math.max(7, ranks - 2); if (crowd && b.kind === 'armor') { files = 3; ranks = 4; ry = .32; fx = .5; } if (crowd && b.kind === 'guns') { files = 2; ranks = 4; ry = .34; }
      b.lost = side.lost; const swarm = loose && !BLOCK[b.kind];
      for (let f = 0; f < files; f++) for (let r = 0; r < ranks; r++) { const n = s * 5000 + k * 97 + f * 13.7 + r * 1.31, jit = swarm ? .3 : .045;
        men.push({ b, src, down, size, dx: (f + (r % 2) * .35) * fx + (rnd(n) - .5) * jit, dy: (r - (ranks - 1) / 2) * ry + (rnd(n + 1) - .5) * jit * .8, step: Math.floor(rnd(n + 2) * 5), dies: rnd(n + 3) < side.lost ? .5 + rnd(n + 4) * 2.9 : Infinity, front: f === 0 && r % 2 === 0, n: f * ranks + r }); }
      b.phase = rnd(k + s * 31); b.sign = signOf(b.kind, u);
    });
    // As tiles: as many break as regiments were lost, the ones in front first; the rest carry the cracks of what remains.
    const broken = Math.round(side.lost * blocks.length * .85); blocks.slice().sort((p, q) => p.x - q.x || rnd(p.phase * 99) - rnd(q.phase * 99)).forEach((b, i) => { b.breaks = i < broken ? .9 + i * .3 + b.phase * .2 : Infinity; b.harm = i < broken ? 1 : Math.min(.85, side.lost * (.8 + b.phase * .9)); });
    return { ...side, flag: flagPicture(side.flagHtml), form, blocks, men, dir: s ? -1 : 1, won: winner === s };
  });
  // whoever presses forward crosses the ground that is left, so that the two front ranks really meet
  const reach = f => ({ charge: 1.15, feign: 1, flank: .5, advance: .5, barrage: .6 })[f.move] || 0, pressing = armies.reduce((n, a) => n + reach(a.form), 0), open = Math.max(0, 2.9 - pressing - .35);
  for (const a of armies) a.extra = naval || !pressing ? 0 : open * reach(a.form) / pressing;
  const ctx = canvas.getContext('2d'); let W = 0, H = 0, S = 0, dpr = 1, raf = 0, thin = 1, slow = 0, last = 0, began = 0, metAt = null, doneAt = null, dead = false;
  const size = () => { dpr = Math.min(2, globalThis.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); S = Math.max(24, Math.min(66, H * .105 + W * .012)) * scale; sheets.clear(); };
  /** One figure at the size it is drawn, facing its enemy, with its shadow: hundreds of men are then cheap to draw. */
  const sheets = new Map(), sheet = (src,d,dir) => {
    const px=Math.max(1,Math.ceil(d*dpr)),key=src.src+'|'+px+'|'+dir;
    let c=sheets.get(key);if(c||!src.complete||!batch8FrameRect(src))return c;
    c=document.createElement('canvas');c.width=px*4;c.height=px;
    const g=c.getContext('2d');g.imageSmoothingQuality='high';
    for(let i=0;i<4;i++){g.save();g.translate(px*i+px/2,0);g.scale(dir,1);
      g.drawImage(src,...batch8FrameRect(src,i),-px/2,0,px,px);g.restore();}
    c.px=px;sheets.set(key,c);return c;
  };
  const lying = (src,d,dir) => {
    if(!src?.complete||!src.naturalWidth)return null; const px=Math.max(1,Math.ceil(d*dpr)),key=src.src+'|'+px+'|'+dir; let c=sheets.get(key); if(c)return c;
    c=document.createElement('canvas');c.width=c.height=px; const g=c.getContext('2d');g.imageSmoothingQuality='high';g.translate(px/2,0);g.scale(dir,1);g.drawImage(src,-px/2,0,px,px); sheets.set(key,c);return c;
  };
  /** Where a regiment stands `t` seconds after the lines set out: its place in the line, then what its tactic does. */
  const spot = (a, b, now, met, end) => {
    const half = W / 2, deep = Math.min(half * .6, S * 5 / scale ** 1.6), span = H * .3, midY = H * .5, front = S * .55, come = ease(now / .52);
    let x = mix(-half - S * 2, -front - S * .9, come) - b.x * deep, y = midY + b.y * span; const m = a.form.move, k = ease(met / .5);
    if (met > 0) {
      if (m === 'charge') x += S * 1.15 * k * (b.kind === 'guns' || b.kind === 'shot' ? 0 : 1);
      else if (m === 'flank' && b.wing) { const go = ease(met / 1.15); x += go * (half * .62 + b.x * deep * .4); y = mix(y, midY + Math.sign(b.y) * span * mix(1.12, .28, ease((go - .55) / .45)), go); }
      else if (m === 'feign') x += (met < .55 ? -S * 1.5 * ease(met / .55) : -S * 1.5 + S * 2.5 * ease((met - .55) / .4)) * (b.kind === 'guns' ? .2 : 1);
      else if (m === 'skirmish') x += Math.sin(met * 5 + b.phase * 6) * S * .22 - S * .25 * k;
      else if (m === 'advance' || m === 'flank') x += S * .5 * k; else if (m === 'barrage') x += (b.kind === 'guns' ? 0 : S * .6 * ease((met - .5) / .5)); else x += S * .12 * k;
      x += S * (a.extra || 0) * ease((met - .1) / .7) * (b.kind === 'guns' || b.kind === 'shot' ? .25 : 1);
      x += Math.sin(met * 17 + b.phase * 9) * S * .035; // the press of the lines
    }
    if (end > 0) x += a.won ? S * 1.5 * ease(end / .9) : -half * 1.5 * ease(end / 1.15) * (.7 + b.phase * .6);
    return [half + a.dir * x, y];
  };
  const puff = (x, y, r, rgb, alpha) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${alpha})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  /** The banner of a regiment: the nation's flag on a pole with a gilded tip, moving in the wind. */
  const flag = (x, y, a, h, k) => {
    const w = S * .72, fh = S * .46, top = y - h, dir = a.dir, now = performance.now() / 1000; ctx.strokeStyle = '#1d1208'; ctx.lineWidth = Math.max(1.4, S * .06); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top - S * .06); ctx.stroke(); ctx.fillStyle = '#f0cf7c'; ctx.beginPath(); ctx.arc(x, top - S * .1, S * .055, 0, 7); ctx.fill();
    const f = a.flag, ok = f?.complete && f.naturalWidth, n = 7;
    for (let i = 0; i < n; i++) { const lift = Math.sin(now * 6 + i * .9 + k) * S * .035 * (i / n), X = x - dir * w * (i + (dir > 0 ? 1 : 0)) / n; if (ok) ctx.drawImage(f, f.naturalWidth * (dir > 0 ? n - 1 - i : i) / n, 0, f.naturalWidth / n, f.naturalHeight, X, top + lift, w / n + .6, fh); else { ctx.fillStyle = a.color; ctx.fillRect(X, top + lift, w / n + .6, fh); } if (i % 3 === 1) { ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(X, top + lift, w / n + .6, fh); } }
    ctx.strokeStyle = a.color; ctx.lineWidth = 1.2; ctx.strokeRect(dir > 0 ? x - w : x, top, w, fh);
  };
  /** The same regiment as a military tile. It cracks while it bleeds and flies to pieces when it is gone. */
  const tile = (a, b, met, end) => {
    const w = Math.min(74, S * 1.95), h = w * TILE_RATIO, [x, y] = b.fell || b.at, gone = met > b.breaks; if (gone && !b.fell) b.fell = [x, y];
    const hurt = gone ? 1 : b.harm * ease(met / Math.min(3.2, b.breaks)), damage = met <= 0 ? 0 : Math.min(3, Math.floor(hurt * 4)), img = tileImage(b.sign, a.color, { damage, count: b.stands, era: a.era }); if (!img) return;
    const lost = end > 0 && !a.won, X = x - w / 2, Y = y - h / 2 - S * .15;
    if (gone) {
      const t = (met - b.breaks) / .9; if (t < .16) puff(x, Y + h / 2, w * .8, '255,226,170', .8 * (1 - t / .16)); if (t >= 1) { ctx.globalAlpha = .38; } else ctx.globalAlpha = 1 - t * .62;
      SHARDS.forEach((s, i) => { const cx = s.reduce((n, p) => n + p[0], 0) / s.length, cy = s.reduce((n, p) => n + p[1], 0) / s.length, k = 1 - (1 - Math.min(1, t)) ** 2.4, dx = (cx - .5) * w * 1.15 * k, dy = (cy - .5) * h * .9 * k - Math.sin(Math.min(1, t) * Math.PI) * h * (.28 + rnd(i + b.phase * 50) * .4) + h * .22 * k;
        ctx.save(); ctx.translate(X + cx * w + dx, Y + cy * h + dy); ctx.rotate((rnd(i * 7 + b.phase * 90) - .5) * 1.5 * k); ctx.beginPath(); s.forEach(([px, py], n) => ctx[n ? 'lineTo' : 'moveTo']((px - cx) * w, (py - cy) * h)); ctx.closePath(); ctx.clip(); ctx.drawImage(img, -cx * w, -cy * h, w, h); ctx.restore(); });
      ctx.globalAlpha = 1; return;
    }
    const hit = met > 0 && !end ? Math.sin(met * 34 + b.phase * 20) * hurt * w * .012 : 0; ctx.globalAlpha = lost ? Math.max(0, 1 - end * .8) : 1; ctx.drawImage(img, X + hit, Y, w, h);
    const bx = X + w * .125 + hit, by = Y + h * .705, bw = w * .75, bh = Math.max(3, h * .1), left = 1 - hurt * .9; ctx.fillStyle = 'rgba(13,9,5,.8)'; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = left > .6 ? '#8fdc74' : left > .3 ? '#f3c552' : '#f0735a'; ctx.fillRect(bx + 1, by + 1, (bw - 2) * left, bh - 2); ctx.globalAlpha = 1;
  };
  const draw = ms => {
    if (last && !tiles) { const dt = Math.min(90, ms - last); slow = slow ? slow * .93 + dt * .07 : 16; if (ms - began > 900 && slow > 46 && thin < 3) { thin++; slow = 16; } } last = ms;
    if (dead) return; if (!began) began = ms; const now = (ms - began) / 1000, met = metAt == null ? 0 : Math.max(0, (ms - metAt) / 1000), end = doneAt == null ? 0 : Math.max(0, (ms - doneAt) / 1000);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const list = [];
    for (const a of armies) {
      for (const b of a.blocks) b.at = spot(a, b, now, met, end);
      for (const m of a.men) { const gone = met > m.dies, [bx, by] = m.b.at; if (gone && !m.fell) { const r = rnd(m.n * 3.1 + m.b.phase * 77); m.fell = [bx - a.dir * (r - .2) * S * .5, by + (rnd(r * 91) - .5) * S * .3]; m.lie = (r - .5) * .7; const q = rnd(r * 57 + 3); m.strewn = [(q - .5) * 1.5, (rnd(q * 71) - .5) * S * .42, (rnd(q * 23) - .5) * S * .34, q > .5 ? 1 : -1]; } const [x, y] = m.fell || m.b.at; list.push({ a, m, x: x - a.dir * m.dx * S, y: y + m.dy * S, gone }); }
      if (a.form.wear === 'trench') { ctx.strokeStyle = 'rgba(58,40,22,.75)'; ctx.lineWidth = S * .3; ctx.beginPath(); a.blocks.filter(b => b.x < .3).sort((p, q) => p.y - q.y).forEach((b, i) => ctx.lineTo(b.at[0] + a.dir * S * (.3 + (i % 2) * .22), b.at[1] + S * .25)); ctx.stroke(); }
    }
    list.sort((p, q) => (q.gone - p.gone) || p.y - q.y);
    if (tiles) { armies.flatMap(a => a.blocks.map(b => [a, b])).sort((p, q) => (met > q[1].breaks) - (met > p[1].breaks) || p[1].at[1] - q[1].at[1]).forEach(([a, b]) => tile(a, b, met, end)); if (met > 0 && !end) shots(met); raf = requestAnimationFrame(draw); return; }
    for (const { a, m, x, y, gone } of list) {
      if (thin > 1 && m.n % thin && !BLOCK[m.b.kind]) continue; // a slow phone shows fewer men, not a slower battle
      const d = S * m.size * (thin > 1 && !BLOCK[m.b.kind] ? 1.15 : 1), back = end > 0 && !a.won ? -1 : 1, c = sheet(m.src, d, a.dir * back); if (!c) continue;
      const foot=batch8Foot(m.src.src),vehicle=batch8Vehicle(m.src.src);
      if (gone) {ctx.save();ctx.translate(x,y);ctx.globalAlpha=naval?Math.max(0,1-(met-m.dies)*.7):.58;
        // a man struck down goes over backwards and lies where he fell
        if(!vehicle){const t=Math.min(1,(met-m.dies)/.34);ctx.globalAlpha=mix(1,.72,t);ctx.translate(0,-Math.sin(t*Math.PI)*d*.1);ctx.rotate(a.dir*(-1.42+m.lie)*t*t);}
        // then the painted body lies there; horses and machines go down a moment after they are struck
        const body=met-m.dies>=(vehicle?.18:.34)&&lying(m.down,d,m.strewn[3]);
        if(body){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=.95;ctx.translate(x+m.strewn[1],y+m.strewn[2]);ctx.rotate(m.strewn[0]);ctx.drawImage(body,-d*.45,-d*.67,d*.9,d*.9);ctx.restore();continue;}
        const pose=vehicle?3:0;ctx.drawImage(c,pose*c.px,0,c.px,c.px,-d/2,-d*foot,d,d);ctx.restore();continue;}
      const fr=batch8Pose({contact:met>0&&!end,seconds:met,offset:m.step});
      if(naval){ctx.fillStyle='rgba(211,235,239,.25)';ctx.beginPath();ctx.ellipse(x-a.dir*d*.14,y+d*.03,d*.42,d*.055,0,0,7);ctx.fill();}
      else {ctx.fillStyle='rgba(0,0,0,.16)';ctx.beginPath();ctx.ellipse(x,y,d*.22,d*.045,0,0,7);ctx.fill();}
      ctx.drawImage(c,fr*c.px,0,c.px,c.px,x-d/2,y-d*foot,d,d);
      if (end > 0 || !m.front || m.b.kind !== 'foot') continue;
      if (a.form.wear === 'shields') { const sx = x + a.dir * d * .2, sy = y - d * .3; ctx.fillStyle = a.color; ctx.strokeStyle = '#ead6a4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sx, sy, d * .11, d * .19, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ead6a4'; ctx.beginPath(); ctx.arc(sx + a.dir * d * .03, sy, d * .035, 0, 7); ctx.fill(); }
      if (a.form.wear === 'spears') { ctx.strokeStyle = '#ead6a4'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y - d * .34); ctx.lineTo(x + a.dir * d * 1.25, y - d * .42); ctx.stroke(); }
    }
    for (const a of armies) for (const b of a.blocks) if (!(end > 0 && !a.won)) flag(b.at[0] - a.dir * S * .42, b.at[1] - S * .3, a, S * 1.05, b.phase * 9);
    if (met > 0 && !end) shots(met);
    raf = requestAnimationFrame(draw);
  };
  /** Arrows fly, muzzles flash, guns throw: whoever can shoot, shoots at the men in front of him. */
  const shots = met => {
    for (const a of armies) { const foe = armies[armies.indexOf(a) ? 0 : 1], far = foe.blocks.filter(b => b.x < .5); if (!far.length) continue;
      a.blocks.forEach((b, i) => {
        const u = UNIT_BY_ID[b.id], heavy = b.kind === 'guns' || b.kind === 'armor' || b.kind === 'ship'; if (!heavy && !u?.ranged) return;
        const early = EARLY.has(u?.era || TECH_BY_ID[u?.requires]?.era || a.era), wait = a.form.move === 'volley' ? 0 : b.phase * .5, t = ((met + wait) % .8) / .8, goal = far[(i * 3 + Math.floor((met + wait) / .8)) % far.length], [x, y] = b.at, [gx, gy] = goal.at, mx = x + a.dir * S * .5, my = y - S * .45;
        if (early || b.kind === 'guns') { ctx.strokeStyle = b.kind === 'guns' ? (early ? '#f0c06a' : '#3b3a38') : '#efe2bd'; ctx.lineWidth = b.kind === 'guns' ? 3 : 1.2; for (let n = 0; n < (b.kind === 'guns' ? 1 : 5); n++) { const q = Math.min(1, t * 1.15 - n * .03); if (q <= 0) continue; const p = z => [mix(mx, gx, z), mix(my, gy, z) + (n - 2) * 5 - Math.sin(z * Math.PI) * S * 1.5]; const [x1, y1] = p(Math.max(0, q - .05)), [x2, y2] = p(q); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); } }
        if (!early) { if (t < .14) for (let n = heavy ? 0 : -2; n < (heavy ? 1 : 3); n++) puff(mx, my + n * S * .22, S * (heavy ? .42 : .17), '255,214,120', 1); puff(mx + a.dir * S * .5 * t, my - S * .35 * t, S * (.45 + t), '226,220,208', .62 * (1 - t)); }
        if (b.kind === 'guns' && t > .85) { puff(gx, gy, S * 1.1, '120,96,70', .8); puff(gx, gy, S * .6 * (t - .8) * 5, early ? '214,190,150' : '255,176,80', .95); }
      }); }
    // dust and sparks where the lines press together
    const contact = armies.some(a => ['charge', 'advance', 'flank', 'feign'].includes(a.form.move)); if (contact) for (let i = 0; i < 9; i++) { const q = (met * 1.7 + rnd(i)) % 1; puff(W / 2 + (rnd(i + 9) - .5) * S * 1.6, H * .5 + (rnd(i + 20) - .5) * H * .5, S * (.4 + q * .9), naval ? '236,240,244' : '214,190,150', .34 * (1 - q)); }
  };
  if (tiles) for (const a of armies) for (const b of a.blocks) for (let d = 0; d < 4; d++) tileImage(b.sign, a.color, { damage: d, count: b.stands, era: a.era });
  size(); raf = requestAnimationFrame(draw); const turned = () => size(); globalThis.addEventListener?.('resize', turned);
  return { meet: () => { metAt ??= performance.now(); }, end: () => { doneAt ??= performance.now(); }, stop: () => { dead = true; cancelAnimationFrame(raf); globalThis.removeEventListener?.('resize', turned); }, armies };
}
