/**
 * map_vfx.js — Honor of Empires (Core Build 0.35, from the VFX & Polish package's mapVFX.js; flow lines and an
 * `active` check added so the map only animates while something is moving)
 * Strictly LOD-gated, viewport-culled, fixed-pool Canvas VFX engine.
 */
import { frame, glow, sparks } from './bombard_fx.js';

const MAX_PARTICLES = 80, TAU = Math.PI * 2, POPUP_FONT = '700 14px "HOE Display", "HOE Serif", Georgia, serif';
const MAX_POPUPS = 24;

function normalizeEra(era) {
  const key = String(era || 'ancient').toLowerCase().replace(/[^a-z]/g, '');
  if (key.includes('ww2') || key.includes('indust') || key.includes('worldwar')) return 'industrial';
  if (['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'].includes(key)) return key;
  return 'ancient';
}
function inBounds(x, y, vp, pad = 40) {
  return x >= vp.minX - pad && x <= vp.maxX + pad && y >= vp.minY - pad && y <= vp.maxY + pad;
}

/** Pick a small deterministic set of visible effects; selected/active battles take priority. */
export function selectWarfareEffects(sites, viewport, lodTier='mid', limit=6) {
  if(lodTier==='strategic') return [];
  const cx=(viewport.minX+viewport.maxX)/2, cy=(viewport.minY+viewport.maxY)/2;
  return sites.filter(s=>inBounds(s.x,s.y,viewport,20)).sort((a,b)=>(b.priority||0)-(a.priority||0)||Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy)||String(a.id).localeCompare(String(b.id))).slice(0,limit);
}
export class MapVFXEngine {
  constructor() {
    this.perfMode = 'full';
    this.timeSec = 0;
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false, kind: 'spark', x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0,
      age: 0, life: 1, size: 2, color: '#ffd27d', alpha: 1,
    }));
    this.particleCursor = 0;
    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false, x: 0, y: 0, text: '', color: '#f5e6c4', age: 0, life: 1.35,
    }));
    this.popupCursor = 0;
  }
  setPerfMode(mode) {
    this.perfMode = mode === 'minimal' ? 'minimal' : 'full';
    if (this.perfMode === 'minimal') for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
  }
  _allocParticle() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const idx = (this.particleCursor + i) % MAX_PARTICLES;
      if (!this.particles[idx].active) { this.particleCursor = (idx + 1) % MAX_PARTICLES; return this.particles[idx]; }
    }
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    return p;
  }
  // A travel effect is separate from its impact. Only an actual target receives impact VFX.
  spawnCombatBurst(ax, ay, bx, by, era, viewport, lodTier = 'tactical') {
    if (this.perfMode === 'minimal' || lodTier !== 'tactical') return;
    if (![ax, ay, bx, by].every(Number.isFinite) || Math.hypot(bx-ax, by-ay) < 3) return;
    if (!inBounds(ax, ay, viewport, 60) && !inBounds(bx, by, viewport, 60)) return;
    const e = normalizeEra(era), early = ['ancient','bronze','iron','medieval'].includes(e);
    const p = this._allocParticle();
    Object.assign(p, {active:true, kind:early?'arrow':'bolt', x:ax,y:ay,tx:bx,ty:by,
      age:0,life:early?0.46:e==='future'?0.24:0.3,size:early?1.6:1.8,
      color:early?'#e8d8b0':e==='future'?'#81d8ef':'#f5c17d',alpha:0.9,
      impactEra:e});
  }
  // Symbolic contact effect for a battle marker when the game has no real projectile coordinates.
  spawnClash(x,y,era,viewport,lodTier='tactical') {
    if(this.perfMode==='minimal'||lodTier!=='tactical'||!inBounds(x,y,viewport,40))return;
    const e=normalizeEra(era), early=['ancient','bronze','iron','medieval'].includes(e);
    const p=this._allocParticle();
    Object.assign(p,{active:true,early,kind:e==='future'?'future_contact':'impact',x,y,age:0,life:e==='future'?0.65:0.5,size:early?4:6,
      color:e==='future'?'#81d8ef':early?'#d7bb88':'#e8b875',alpha:0.65});
    if(!early&&e!=='future'){
      const s=this._allocParticle();
      Object.assign(s,{active:true,kind:'smoke',x,y,vx:0.8,vy:-6,age:0,life:0.95,size:3.5,color:'#77716a',alpha:0.32});
    }
  }
  // Compact city-growth effect; no fabricated building geometry or change to city sprite.
  spawnDevelopment(x,y,viewport,lodTier='mid') {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,40))return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:'development',x,y,age:0,life:1.05,size:13,color:'#e2c081',alpha:0.72});
  }
  // Event markers are symbolic, not invented flight paths or fabricated damage.
  spawnCampaignEvent(x,y,kind,viewport,lodTier='mid') {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,40))return;
    if(!['capture','air','naval'].includes(kind))return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:'campaign_event',eventKind:kind,x,y,age:0,life:1.1,size:14,
      color:kind==='capture'?'#e2c081':kind==='air'?'#b8daef':'#81b9d2',alpha:0.8});
  }
  spawnFutureOperation(x,y,operation,viewport,lodTier='tactical',art=null) {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,60))return;
    if(!['orbital_drop','turbolaser_barrage','ion_cannon','orbital_blockade'].includes(operation))return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:'future_operation',operation,x,y,age:0,art,life:operation==='orbital_drop'&&art?2.4:1.65,size:18,
      color:operation==='turbolaser_barrage'?'#e3b18a':operation==='orbital_blockade'?'#e0c68c':'#88dedf',alpha:0.8});
  }
  /** Aircraft pass above the actual supported sector, not across arbitrary map territory. */
  spawnAirPass(x,y,viewport,lodTier='mid',{direction=1,color='#d9e7ec',strike=false,unmanned=false,art=null}={}) {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,40)) return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:unmanned?'drone':'aircraft',x:x-55*direction,y:y-27,tx:x+55*direction,ty:y-15,age:0,life:1.65,size:unmanned?6:10,color,alpha:1,strike,art});
  }
  spawnCombatCue(x,y,viewport,lodTier='tactical',kind='artillery') {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,40))return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:kind==='electronic'?'network':kind==='naval'?'wake':'impact',early:false,x,y,age:0,life:.65,size:kind==='naval'?15:12,color:kind==='electronic'?'#83d1df':kind==='naval'?'#a7d8f2':'#eeb263',alpha:.8});
  }
  spawnOrbitalStrike(x, y, viewport, lodTier = 'tactical', color = '#3ce6ff') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !inBounds(x, y, viewport, 80)) return;
    const b = this._allocParticle();
    b.active = true; b.kind = 'beam'; b.x = x; b.y = y; b.age = 0; b.life = 0.55; b.size = 7; b.color = color; b.alpha = 0.9;
  }
  spawnHexShieldPulse(x, y, viewport, lodTier = 'tactical') {
    if (this.perfMode === 'minimal' || lodTier !== 'tactical' || !inBounds(x, y, viewport, 50)) return;
    const s = this._allocParticle();
    s.active = true; s.kind = 'shield'; s.x = x; s.y = y; s.age = 0; s.life = 0.45; s.size = 18; s.color = '#3ce6ff'; s.alpha = 0.75;
  }
  spawnSiegeSmoke(x, y, viewport, lodTier = 'mid') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !inBounds(x, y, viewport, 40)) return;
    const sm = this._allocParticle();
    sm.active = true; sm.kind = 'smoke'; sm.x = x + (Math.random() - 0.5) * 8; sm.y = y - 4;
    sm.vx = (Math.random() - 0.5) * 4; sm.vy = -7 - Math.random() * 5;
    sm.age = 0; sm.life = 1.25; sm.size = 4.5; sm.color = '#3b3530'; sm.alpha = 0.36;
  }
  spawnPopup(x, y, text, color = '#f5e6c4', viewport = null) {
    if (!text || (viewport && !inBounds(x, y, viewport, 40))) return;
    // two notes at one place stand one above the other, and the same note is written once
    const near = this.popups.filter(q => q.active && q.age < q.life * .6 && Math.abs(q.x - x) < 95);
    if (near.some(q => q.text === text && Math.abs(q.y - y) < 60)) return;
    for (let n = 0; n < 5 && near.some(q => Math.abs(q.y - y) < 15); n++) y -= 16;
    const p = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    p.active = true; p.x = x; p.y = y; p.text = text; p.color = color; p.age = 0; p.life = 1.3;
  }
  /** True while particles or pop-ups are alive (the map keeps animating only then). */
  get active() {
    for (let i = 0; i < MAX_POPUPS; i++) if (this.popups[i].active) return true;
    if (this.perfMode === 'minimal') return false;
    for (let i = 0; i < MAX_PARTICLES; i++) if (this.particles[i].active) return true;
    return false;
  }
  /** Marching dashes along an order's route, flowing toward its target (Full mode only). */
  drawFlow(ctx, pts, color, width) {
    if (this.perfMode === 'minimal' || !pts || pts.length < 2) return;
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.globalAlpha = 0.9;
    ctx.setLineDash([3, 11]); ctx.lineDashOffset = -(this.timeSec * 26);
    // the same smoothing as the order arrow beneath (through the midpoints)
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); ctx.stroke();
    ctx.restore();
  }
  /** Caravans and ships along a whole trade route: a few dots, spaced along its length. */
  drawRouteDots(ctx, pts, era, viewport, lodTier, seed = 0) {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !pts || pts.length < 2) return;
    const e = normalizeEra(era), rgb = e === 'future' ? '60,230,255' : e === 'modern' ? '82,214,160' : '255,208,110';
    let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); L += d; }
    if (L < 20) return;
    const n = Math.max(1, Math.min(6, Math.round(L / 90))), speed = 28;
    ctx.save(); ctx.fillStyle = `rgb(${rgb})`; ctx.strokeStyle = 'rgba(20,14,4,.75)'; ctx.lineWidth = 1;
    for (let k = 0; k < n; k++) {
      let d = ((this.timeSec * speed + seed * 37 + k * L / n) % L), i = 0;
      while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const t = seg[i] ? d / seg[i] : 0, x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, y = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
      if (!inBounds(x, y, viewport, 10)) continue;
      glow(ctx, x, y, 8, rgb, .55);
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(x - 1.2, y - 1.3, 1.3, 1.1); ctx.fillStyle = `rgb(${rgb})`;
    }
    ctx.restore();
  }
  updateAndDraw(ctx, dtSec, viewport, lodTier = 'tactical') {
    const dt = Math.max(0, Math.min(Number.isFinite(dtSec) ? dtSec : 0, 0.05));
    if (lodTier === 'strategic') for (const p of this.particles) p.active = false;
    this.timeSec += dt;
    if (this.perfMode === 'full' && lodTier !== 'strategic') {
      ctx.save();
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          if (p.kind === 'arrow' || p.kind === 'bolt') { const {tx,ty,impactEra}=p; p.active=false; this.spawnClash(tx,ty,impactEra,viewport,lodTier); }
          else p.active=false;
          continue;
        }
        const t = p.age / p.life, fade = 1 - t;
        PAINT[p.kind]?.(ctx, p, t, fade, dt);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.font = POPUP_FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5;
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.age += dt;
      if (pop.age >= pop.life) { pop.active = false; continue; }
      if (!inBounds(pop.x, pop.y, viewport, 50)) continue;
      const t = pop.age / pop.life, py = pop.y - (1 - (1 - t) ** 2) * 22;
      ctx.globalAlpha = Math.min(1, t * 9, (1 - t) * 2.2);
      ctx.strokeStyle = 'rgba(18,12,6,.88)'; ctx.strokeText(pop.text, pop.x, py + .8);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, py);
    }
    ctx.restore();
  }
}

/* ---------- how each effect looks ----------
 * Painted sheets (bombard_fx.js) over soft light. p: the particle, t: 0–1 over its life, fade: 1 − t. */
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
const seedOf = p => p.x * .37 + p.y * .61;
const ring = (g, x, y, r, color, width, alpha, flat = .55) => { g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.ellipse(x, y, r, r * flat, 0, 0, TAU); g.stroke(); };
const streak = (g, x1, y1, x2, y2, color, width, alpha) => { g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = width * 2.6; g.globalAlpha = alpha * .3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.lineWidth = width; g.globalAlpha = alpha; g.stroke(); };
/** A bolt or beam coming down from the sky. */
function column(g, x, y, height, width, rgb, a) {
  glow(g, x, y - height / 2, width * 2.2, rgb, a * .8, height * .62); g.save(); g.globalCompositeOperation = 'lighter';
  g.fillStyle = `rgb(${rgb})`; g.globalAlpha = a * .55; g.fillRect(x - width * .5, y - height, width, height); g.fillStyle = '#fff'; g.globalAlpha = a * .9; g.fillRect(x - width * .18, y - height, width * .36, height); g.restore();
}
const OPERATION = {
  orbital_drop(g, p, t) {
    if (p.art) { // dropships come in low out of the north-west and set down one after another
      for (let j = 0; j < 3; j++) {
        const u = Math.min(1, Math.max(0, (t - j * .09) / .5)), k = 1 - (1 - u) ** 2, tx = p.x + [0, -25, 24][j], ty = p.y + [-3, 7, 9][j], x = tx - 150 * (1 - k), y = ty - 92 * (1 - k), w = 34 - 10 * k, h = w * p.art.height / p.art.width; if (t < j * .09) continue;
        g.globalAlpha = .3 * k; g.fillStyle = '#0a0d12'; g.beginPath(); g.ellipse(x + 30 * (1 - k), ty + 8, w * .4, w * .13, 0, 0, TAU); g.fill();
        if (u < 1) glow(g, x - w * .36, y - h * .1, 9 + 5 * (1 - k), '255,176,96', .9);
        g.globalAlpha = Math.min(1, u * 6, (1 - t) * 5); g.drawImage(p.art, x - w / 2, y - h / 2, w, h);
        if (u >= 1) { const v = Math.min(1, (t - j * .09 - .5) / .3); glow(g, x, ty + 6, 24, '214,196,160', .7 * (1 - v)); }
      }
      return;
    }
    for (let j = 0; j < 3; j++) {
      const u = (t - j * .1) / .5, x = p.x + (j - 1) * 17, y = p.y + (j % 2 ? -3 : 4); if (u < 0) continue;
      if (u < 1) { const h = 90 * (1 - u * u); streak(g, x, y - h - 26, x, y - h, 'rgb(255,170,90)', 2.4, .8); glow(g, x, y - h, 11, '255,190,120', .9); g.globalAlpha = 1; g.fillStyle = '#39434b'; g.strokeStyle = '#d8e6ea'; g.lineWidth = .9; g.beginPath(); g.moveTo(x, y - h + 6); g.lineTo(x + 4, y - h - 1); g.lineTo(x + 2.600, y - h - 7); g.lineTo(x - 2.600, y - h - 7); g.lineTo(x - 4, y - h - 1); g.closePath(); g.fill(); g.stroke(); }
      else { const v = Math.min(1, (u - 1) / .8); glow(g, x, y, 20, '255,180,100', 1 - v * 2); frame(g, 'arrow_impact', v * 6, x, y, 42, { low: .78, alpha: .9 }); }
    }
  },
  turbolaser_barrage(g, p, t) {
    for (let j = 0; j < 4; j++) {
      const u = (t - j * .16) / .36; if (u < 0 || u > 1.4) continue; const x = p.x + (rndOf(seedOf(p), j) - .5) * 46, y = p.y + (rndOf(seedOf(p), j + 9) - .5) * 22;
      if (u < .3) { const h = 110 * (1 - u / .3); streak(g, x + h * .35, y - h - 34, x + h * .35 - 11, y - h, 'rgb(255,120,80)', 3, .95); }
      else { const v = (u - .3) / 1.1; glow(g, x, y, 26, '255,130,70', 1 - v * 2); frame(g, 'trench_shellburst', v * 6, x, y, 46, { low: .84 }); }
    }
  },
  ion_cannon(g, p, t, fade) {
    const a = Math.min(1, t * 10) * fade; column(g, p.x, p.y, 170, 13 * (.6 + .4 * Math.sin(t * 60) ** 2), '110,215,255', a); glow(g, p.x, p.y, 46, '110,215,255', a, 24);
    ring(g, p.x, p.y, 12 + t * 44, '#c9f1ff', 2.4 * fade, a); frame(g, 'plasma_hit', t * 6, p.x, p.y, 74, { alpha: .95 });
  },
  orbital_blockade(g, p, t, fade) {
    const a = Math.min(1, t * 6, fade * 2); if (p.art) { const w = 46, h = w * p.art.height / p.art.width; g.globalAlpha = a; g.drawImage(p.art, p.x - w / 2, p.y - 46 - h / 2 - (1 - Math.min(1, t * 3)) * 30, w, h); } glow(g, p.x, p.y, 48, '224,198,140', a * .4, 26); ring(g, p.x, p.y, 34, p.color, 1.6, a);
    for (let j = 0; j < 5; j++) { const q = j / 5 * TAU + t * 3, x = p.x + Math.cos(q) * 34, y = p.y + Math.sin(q) * 34 * .55; glow(g, x, y, 9, '255,224,160', a); g.globalAlpha = a; g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); }
  },
};
const rndOf = (seed, n) => { const v = Math.sin(seed * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); };
const fly = (g, p, t) => {
  const x = p.x + (p.tx - p.x) * t, y = p.y + (p.ty - p.y) * t, dir = Math.sign(p.tx - p.x) || 1, a = Math.min(1, t * 7, (1 - t) * 7), z = p.size;
  g.globalAlpha = a * .25; g.fillStyle = '#10131a'; g.beginPath(); g.ellipse(x + 3, y + 24, z * 1.1, z * .32, 0, 0, TAU); g.fill();
  streak(g, x - dir * (z + 20), y, x - dir * z, y, 'rgba(235,242,246,.6)', 1.3, a * .5);
  const im = p.kind === 'aircraft' && p.art;
  if (im) { g.globalAlpha = a; g.save(); g.translate(x, y); g.scale(dir, 1); const w = z * 3.4; g.drawImage(im, -w / 2, -w * im.height / im.width / 2, w, w * im.height / im.width); g.restore(); }
  else { g.save(); g.translate(x, y); g.scale(dir, 1); g.globalAlpha = a; g.fillStyle = p.color; g.strokeStyle = 'rgba(20,24,29,.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(z, 0); g.lineTo(-z, -z * .65); g.lineTo(-z * .4, 0); g.lineTo(-z, z * .65); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  if (p.strike && t > .42 && t < .7) { const d = t - .42; streak(g, x + dir * d * 20, y + 6 + d * 30, x + dir * (4 + d * 24), y + 14 + d * 44, 'rgb(255,190,110)', 1.5, .95); }
};
const PAINT = {
  smoke(g, p, t, fade, dt) { p.x += p.vx * dt; p.y += p.vy * dt; if (!frame(g, 'ship_damage_smoke', 2 + t * 3.9, p.x, p.y, p.size * (5 + t * 3), { alpha: Math.min(1, p.alpha * 1.7) * Math.min(1, t * 6, fade * 1.6), low: .8 })) { g.globalAlpha = p.alpha * fade; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size * (1 + t * 1.4), 0, TAU); g.fill(); } },
  impact(g, p, t, fade) {
    const s = seedOf(p), r = p.size;
    glow(g, p.x, p.y, r * (p.early ? 3 : 4.2), p.early ? '255,232,180' : '255,180,90', p.alpha * 1.3 * Math.max(0, 1 - t * 1.9));
    if (p.early) { frame(g, 'arrow_impact', t * 6, p.x, p.y + r, r * 6, { low: .7, alpha: .75, flip: rndOf(s, 1) > .5 }); sparks(g, p.x, p.y, 2.2, t * .6, s, 7, '255,238,200'); }
    else { frame(g, 'trench_shellburst', t * 6, p.x, p.y + r * .5, r * 6, { low: .84, flip: rndOf(s, 1) > .5 }); sparks(g, p.x, p.y, 2.4, t * .8, s, 6, '255,196,110'); }
  },
  future_contact(g, p, t, fade) { glow(g, p.x, p.y, 26, '120,205,255', fade); ring(g, p.x, p.y, 5 + t * 22, '#c9f1ff', 2 * fade, p.alpha * fade); frame(g, 'plasma_hit', t * 6, p.x, p.y, 48); sparks(g, p.x, p.y, 2.2, t * .8, seedOf(p), 7, '170,230,255'); },
  future_operation(g, p, t, fade) { OPERATION[p.operation](g, p, t, fade); },
  development(g, p, t, fade) {
    glow(g, p.x, p.y, 30, '255,214,120', fade * .55, 18); ring(g, p.x, p.y, p.size * (.5 + t * 1.3), '#ffe3a0', 2.2 * fade, p.alpha * fade);
    for (let j = 0; j < 7; j++) { const s = seedOf(p), v = Math.min(1, t * (1 + rndOf(s, j) * .5)), x = p.x + (rndOf(s, j + 20) - .5) * 34, y = p.y + 5 - v * (22 + rndOf(s, j + 40) * 16); glow(g, x, y, 4.500, '255,226,150', (1 - v) * 1.2); }
  },
  campaign_event(g, p, t, fade) {
    const a = Math.min(1, t * 8, fade * 2), r = p.size;
    if (p.eventKind === 'naval') { frame(g, 'water_column', t * 6, p.x, p.y + 6, 46, { low: .9, alpha: a }); ring(g, p.x, p.y + 6, r * (.6 + t * 1.4), '#dff3ff', 1.8 * fade, a * .8, .4); return; }
    if (p.eventKind === 'air') { glow(g, p.x, p.y - 4, 24, '184,218,239', a * .6); for (let j = -1; j < 2; j++) { const u = t * 46 - 18, x = p.x + j * 11 + u * .5, y = p.y - u * .6 + Math.abs(j) * 7; streak(g, x - 9, y + 11, x, y, 'rgb(225,240,248)', 1.7, a); } return; }
    // a captured place: the new flag goes up
    const top = p.y - 30, h = Math.min(1, t * 3); glow(g, p.x, p.y - 8, 32, '255,214,120', a * .6); ring(g, p.x, p.y + 7, r * (.6 + t * 1.2), '#ffe3a0', 2 * fade, a * .8);
    g.globalAlpha = a; g.lineCap = 'round'; g.strokeStyle = '#1d1811'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x - 6, p.y + 8); g.lineTo(p.x - 6, top); g.stroke(); g.strokeStyle = '#d9bd78'; g.lineWidth = 1.3; g.stroke();
    const y = p.y - 2 - h * 27, w = j => Math.sin(t * 16 - j * 1.2) * 1.6; g.fillStyle = '#c23a2b'; g.strokeStyle = 'rgba(25,14,8,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x - 5, y); g.quadraticCurveTo(p.x + 2, y + w(1), p.x + 14, y + 1 + w(2)); g.lineTo(p.x + 10, y + 6 + w(2)); g.lineTo(p.x + 14, y + 11 + w(2)); g.quadraticCurveTo(p.x + 2, y + 10 + w(1), p.x - 5, y + 11); g.closePath(); g.fill(); g.stroke();
  },
  arrow(g, p, t) {
    for (let j = 0; j < 4; j++) {
      const u = Math.min(1, Math.max(0, t * 1.15 - j * .05)), ox = (rndOf(seedOf(p), j) - .5) * 9, oy = (rndOf(seedOf(p), j + 7) - .5) * 7, at = v => ({ x: p.x + ox + (p.tx - p.x) * v, y: p.y + oy + (p.ty - p.y) * v - Math.sin(v * Math.PI) * 16 }); if (!u || u >= 1) continue;
      const a = at(u), b = at(Math.max(0, u - .07)), n = Math.hypot(a.x - b.x, a.y - b.y) || 1, x = a.x - (a.x - b.x) / n * 9, y = a.y - (a.y - b.y) / n * 9;
      g.globalAlpha = .25; g.strokeStyle = '#000'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, p.y + oy + (p.ty - p.y) * u + 3); g.lineTo(a.x, p.y + oy + (p.ty - p.y) * u + 3); g.stroke();
      g.globalAlpha = p.alpha; g.strokeStyle = '#3a2a18'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(a.x, a.y); g.stroke(); g.strokeStyle = p.color; g.lineWidth = 1.1; g.stroke();
    }
  },
  bolt(g, p, t) { const b = Math.max(0, t - .22), x = p.x + (p.tx - p.x) * t, y = p.y + (p.ty - p.y) * t; if (t < .4) glow(g, p.x, p.y, 13, rgbOf(p.color), 1 - t / .4); streak(g, p.x + (p.tx - p.x) * b, p.y + (p.ty - p.y) * b, x, y, p.color, p.size, p.alpha); glow(g, x, y, 7, rgbOf(p.color), .9); },
  aircraft: fly, drone: fly,
  network(g, p, t, fade) { glow(g, p.x, p.y, 22, '131,209,223', fade * .5); for (let j = 0; j < 3; j++) { const u = (t + j / 3) % 1; ring(g, p.x, p.y, p.size * (.3 + u * 1.3), p.color, 1.5, p.alpha * (1 - u) * Math.min(1, fade * 2)); } },
  wake(g, p, t, fade) { ring(g, p.x, p.y, p.size * (.5 + t), '#dff3ff', 1.8 * fade, p.alpha * fade, .32); frame(g, 'water_column', t * 6, p.x, p.y + 3, p.size * 2.4, { low: .9, alpha: .9 }); },
  beam(g, p, t, fade) { column(g, p.x, p.y, 170, p.size * 2 * (.4 + fade * .6), rgbOf(p.color), fade); glow(g, p.x, p.y, 42, rgbOf(p.color), fade, 22); ring(g, p.x, p.y, 8 + t * 40, '#e6fbff', 2.6 * fade, fade); frame(g, 'plasma_hit', t * 6, p.x, p.y, 66); },
  shield(g, p, t, fade) {
    const a = p.alpha * Math.min(1, t * 8) * fade, r = p.size * (.85 + t * .25); glow(g, p.x, p.y, r * 1.5, '60,230,255', a * .5);
    g.beginPath(); for (let s = 0; s < 6; s++) { const q = s * Math.PI / 3, x = p.x + Math.cos(q) * r, y = p.y + Math.sin(q) * r; s ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath();
    g.globalAlpha = a * .22; g.fillStyle = p.color; g.fill(); g.strokeStyle = p.color; g.lineWidth = 4; g.globalAlpha = a * .35; g.stroke(); g.strokeStyle = '#dffaff'; g.lineWidth = 1.3; g.globalAlpha = a; g.stroke();
  },
};
