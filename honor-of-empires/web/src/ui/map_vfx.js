/**
 * map_vfx.js — Honor of Empires (Core Build 0.35, from the VFX & Polish package's mapVFX.js; flow lines and an
 * `active` check added so the map only animates while something is moving)
 * Strictly LOD-gated, viewport-culled, fixed-pool Canvas VFX engine.
 */
const MAX_PARTICLES = 80;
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

const BARRAGE = {
  cannon: { salvo: 3, gap: 0.2, spread: 3, muzzle: 10, flash: '#ffd98a', smoke: 6, smokeColor: '#d8d2c6', flight: 0.5, perPx: 0.0012, arc: 0.18, size: 3.4, color: '#2b241d', blast: 13, spark: '#b79a6c', debris: 3 },
  heavy: { salvo: 6, gap: 0.16, spread: 6, muzzle: 14, flash: '#ffc766', smoke: 5, smokeColor: '#77716a', flight: 0.55, perPx: 0.0012, arc: 0.3, size: 3.2, color: '#ff9d47', blast: 21, spark: '#ffb35c', debris: 4 },
  guided: { salvo: 4, gap: 0.24, spread: 2, muzzle: 13, flash: '#fff0c4', smoke: 4, smokeColor: '#c9ccd0', flight: 0.7, perPx: 0.001, arc: 0.42, size: 3.6, color: '#ffe0a0', blast: 26, spark: '#ffdc8a', debris: 5 },
  kinetic: { salvo: 3, gap: 0.3, spread: 3, muzzle: 16, flash: '#e6fbff', smoke: 0, smokeColor: '', flight: 0.16, perPx: 0.0002, arc: 0, size: 4.4, color: '#7fe3ff', blast: 30, spark: '#bdf3ff', debris: 6 },
};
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
    Object.assign(p,{active:true,kind:e==='future'?'future_contact':'impact',x,y,age:0,life:e==='future'?0.65:0.42,size:early?4:6,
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
  spawnFutureOperation(x,y,operation,viewport,lodTier='tactical') {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,60))return;
    if(!['orbital_drop','turbolaser_barrage','ion_cannon','orbital_blockade'].includes(operation))return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:'future_operation',operation,x,y,age:0,life:1.65,size:18,
      color:operation==='turbolaser_barrage'?'#e3b18a':operation==='orbital_blockade'?'#e0c68c':'#88dedf',alpha:0.8});
  }
  /** Aircraft pass above the actual supported sector, not across arbitrary map territory. */
  spawnAirPass(x,y,viewport,lodTier='mid',{direction=1,color='#d9e7ec',strike=false,unmanned=false}={}) {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,40)) return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:unmanned?'drone':'aircraft',x:x-55*direction,y:y-27,tx:x+55*direction,ty:y-15,age:0,life:1.65,size:unmanned?6:10,color,alpha:1,strike});
  }
  spawnCombatCue(x,y,viewport,lodTier='tactical',kind='artillery') {
    if(this.perfMode==='minimal'||lodTier==='strategic'||!inBounds(x,y,viewport,40))return;
    const p=this._allocParticle();
    Object.assign(p,{active:true,kind:kind==='electronic'?'network':kind==='naval'?'wake':'impact',x,y,age:0,life:.65,size:kind==='naval'?15:12,color:kind==='electronic'?'#83d1df':kind==='naval'?'#a7d8f2':'#eeb263',alpha:.8});
  }
  /**
   * A bombardment, by the generation of its guns: round shot and powder smoke, a rolling barrage of high explosive,
   * rockets that curve in on their own smoke, or white-hot kinetic lances.
   */
  spawnBarrage(ax, ay, bx, by, gun, viewport, lodTier = 'tactical') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || (!inBounds(ax, ay, viewport, 60) && !inBounds(bx, by, viewport, 60))) return;
    const B = BARRAGE[gun] || BARRAGE.heavy, far = Math.hypot(bx - ax, by - ay);
    for (let i = 0; i < B.salvo; i++) {
      const wait = i * B.gap, a = i * 2.4, r = i ? 5 + (i % 3) * B.spread : 0;
      const m = this._allocParticle(); Object.assign(m, { active: true, kind: 'flash', x: ax + (i % 3 - 1) * 6, y: ay, age: -wait, life: 0.22, size: B.muzzle, color: B.flash, alpha: 0.9 });
      if (B.smoke) { const s = this._allocParticle(); Object.assign(s, { active: true, kind: 'smoke', x: ax + (i % 3 - 1) * 6, y: ay - 3, vx: (i % 2 ? 5 : -5), vy: -9, age: -wait, life: 1.5, size: B.smoke, color: B.smokeColor, alpha: 0.5 }); }
      const p = this._allocParticle(); Object.assign(p, { active: true, kind: 'shell', gun, x: ax + (i % 3 - 1) * 6, y: ay, tx: bx + Math.cos(a) * r, ty: by + Math.sin(a) * r * 0.7, age: -wait, life: B.flight + far * B.perPx, size: B.size, color: B.color, alpha: 1, arc: Math.min(90, 12 + far * B.arc) * (gun === 'guided' && i % 2 ? 0.45 : 1) });
    }
  }
  _shellLands(p, B) {
    const add = (o) => Object.assign(this._allocParticle(), { active: true, age: 0, x: p.tx, y: p.ty, vx: 0, vy: 0 }, o);
    add({ kind: 'flash', life: 0.2, size: B.blast * 0.8, color: B.flash, alpha: 0.95 });
    add({ kind: 'impact', life: 0.5, size: B.blast, color: B.color, alpha: 0.9 });
    if (B.smoke) add({ kind: 'smoke', life: 1.7, size: B.blast * 0.45, vy: -8, color: '#4a423a', alpha: 0.45 });
    if (p.gun === 'kinetic') add({ kind: 'future_contact', life: 0.7, color: '#9fe8ff', alpha: 0.9 });
    for (let i = 0; i < B.debris; i++) { const a = i * 2.1 + p.tx, v = 26 + (i % 3) * 14; add({ kind: 'spark', life: 0.5, size: 3, color: B.spark, alpha: 0.95, vx: Math.cos(a) * v, vy: -Math.abs(Math.sin(a)) * v }); }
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
    if (viewport && !inBounds(x, y, viewport, 40)) return;
    const p = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    p.active = true; p.x = x; p.y = y; p.text = text; p.color = color; p.age = 0; p.life = 1.3;
  }
  getIdleBobOffset(unitIdHash, lodTier) {
    if (this.perfMode === 'minimal' || lodTier !== 'tactical') return 0;
    return Math.sin(this.timeSec * 2.4 + unitIdHash) * 1.8;
  }
  drawOrderArrow(ctx, x1, y1, x2, y2, { isAttack = false, color = null } = {}) {
    const stroke = color || (isAttack ? '#e04238' : '#e0b85c');
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 6) return;
    const angle = Math.atan2(dy, dx);
    ctx.save(); ctx.strokeStyle = stroke; ctx.fillStyle = stroke;
    ctx.lineWidth = isAttack ? 3.2 : 2.4; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
    if (this.perfMode === 'full') { ctx.setLineDash([8, 6]); ctx.lineDashOffset = -(this.timeSec * 28); }
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(angle) * 8, y2 - Math.sin(angle) * 8); ctx.stroke();
    ctx.setLineDash([]); ctx.translate(x2, y2); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -5.5); ctx.lineTo(-7.5, 0); ctx.lineTo(-10, 5.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawTradeRouteDots(ctx, points, era, viewport, lodTier = 'mid') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !points || points.length < 2) return;
    const e = normalizeEra(era);
    const dotColor = e === 'future' ? '#3ce6ff' : e === 'modern' ? '#52d6a0' : '#e5c165';
    ctx.save(); ctx.fillStyle = dotColor; ctx.globalAlpha = 0.72;
    const phase = (this.timeSec * 0.22) % 1;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      if (!inBounds(a.x, a.y, viewport, 50) && !inBounds(b.x, b.y, viewport, 50)) continue;
      ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * phase, a.y + (b.y - a.y) * phase, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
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
    const e = normalizeEra(era), dotColor = e === 'future' ? '#3ce6ff' : e === 'modern' ? '#52d6a0' : '#ffe08a';
    let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); L += d; }
    if (L < 20) return;
    const n = Math.max(1, Math.min(6, Math.round(L / 90))), speed = 28;
    ctx.save(); ctx.fillStyle = dotColor; ctx.strokeStyle = 'rgba(20,14,4,.7)'; ctx.lineWidth = 1;
    for (let k = 0; k < n; k++) {
      let d = ((this.timeSec * speed + seed * 37 + k * L / n) % L), i = 0;
      while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const t = seg[i] ? d / seg[i] : 0, x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, y = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
      if (!inBounds(x, y, viewport, 10)) continue;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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
        if (p.age < 0) continue;   // a later shell of a salvo
        if (p.age >= p.life) {
          if (p.kind === 'shell') { p.active = false; this._shellLands(p, BARRAGE[p.gun] || BARRAGE.heavy); continue; }
          if (p.kind === 'arrow' || p.kind === 'bolt') { const {tx,ty,impactEra}=p; p.active=false; this.spawnClash(tx,ty,impactEra,viewport,lodTier); }
          else p.active=false;
          continue;
        }
        const t = p.age / p.life, fade = 1 - t;
        if (p.kind === 'spark') {
          p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = p.alpha * fade; ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        } else if (p.kind === 'smoke') {
          p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = p.alpha * fade; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + t * 1.4), 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'future_contact') {
          ctx.globalAlpha=p.alpha*fade;ctx.strokeStyle=p.color;ctx.lineWidth=1.5;
          for(let j=0;j<2;j++){const r=4+t*13+j*4;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();}
          for(let j=0;j<4;j++){const a=j*Math.PI/2;ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*5,p.y+Math.sin(a)*5);ctx.lineTo(p.x+Math.cos(a)*(9+t*9),p.y+Math.sin(a)*(9+t*9));ctx.stroke();}
        } else if (p.kind === 'future_operation') {
          ctx.globalAlpha=p.alpha*fade;ctx.strokeStyle=p.color;ctx.fillStyle=p.color;ctx.lineWidth=2;
          const r=10+t*16;
          if(p.operation==='orbital_drop'){
            const y=p.y-44*(1-t);ctx.beginPath();ctx.moveTo(p.x,y-8);ctx.lineTo(p.x+5,y+5);ctx.lineTo(p.x-5,y+5);ctx.closePath();ctx.fill();
            ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();
          }else if(p.operation==='turbolaser_barrage'){
            ctx.beginPath();ctx.moveTo(p.x,p.y-45);ctx.lineTo(p.x,p.y);ctx.stroke();
            ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();
          }else if(p.operation==='ion_cannon'){
            ctx.beginPath();for(let j=0;j<9;j++){const a=j*Math.PI/4,rr=j%2?r*.68:r;const x=p.x+Math.cos(a)*rr,y=p.y+Math.sin(a)*rr;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
          }else{
            ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,r+5,0,Math.PI*2);ctx.stroke();
            ctx.beginPath();ctx.moveTo(p.x-6,p.y);ctx.lineTo(p.x+6,p.y);ctx.stroke();
          }
        } else if (p.kind === 'impact' || p.kind === 'development') {
          ctx.globalAlpha=p.alpha*fade; ctx.strokeStyle=p.color; ctx.lineWidth=1.5;
          ctx.beginPath(); ctx.arc(p.x,p.y,p.size*(0.4+t),0,Math.PI*2); ctx.stroke();
          if(p.kind==='impact') { ctx.globalAlpha=p.alpha*fade*0.65;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*0.32*fade,0,Math.PI*2);ctx.fill(); }
          else {ctx.beginPath();ctx.moveTo(p.x-4,p.y-4-t*8);ctx.lineTo(p.x,p.y-8-t*8);ctx.lineTo(p.x+4,p.y-4-t*8);ctx.stroke();}
        } else if(p.kind === 'campaign_event') {
          ctx.globalAlpha=p.alpha*fade;ctx.strokeStyle=p.color;ctx.lineWidth=1.5;
          const r=p.size*(0.6+t*0.8);
          ctx.beginPath();
          if(p.eventKind==='air') {ctx.moveTo(p.x-r,p.y-4);ctx.lineTo(p.x,p.y-r);ctx.lineTo(p.x+r,p.y-4);ctx.moveTo(p.x,p.y-r);ctx.lineTo(p.x,p.y+3);}
          else if(p.eventKind==='naval') {for(let j=0;j<2;j++){ctx.moveTo(p.x-r,p.y+j*5);ctx.quadraticCurveTo(p.x-r/2,p.y-5+j*5,p.x,p.y+j*5);ctx.quadraticCurveTo(p.x+r/2,p.y+5+j*5,p.x+r,p.y+j*5);}}
          else {ctx.moveTo(p.x-4,p.y+8);ctx.lineTo(p.x-4,p.y-r);ctx.lineTo(p.x+9,p.y-r+4);ctx.lineTo(p.x-4,p.y-r+8);}
          ctx.stroke();
        } else if (p.kind === 'flash') {
          ctx.globalAlpha = p.alpha * fade; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + t * 0.8), 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'arrow') {
          const cx = p.x + (p.tx - p.x) * t, cy = p.y + (p.ty - p.y) * t - Math.sin(t * Math.PI) * 14;
          const pt = Math.max(0, t - 0.14);
          const px = p.x + (p.tx - p.x) * pt, py = p.y + (p.ty - p.y) * pt - Math.sin(pt * Math.PI) * 14;
          ctx.globalAlpha = p.alpha; ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke();
        } else if (p.kind === 'shell') {
          const at = (u) => [p.x + (p.tx - p.x) * u, p.y + (p.ty - p.y) * u - Math.sin(u * Math.PI) * p.arc];
          ctx.lineCap = 'round';
          if (p.gun === 'kinetic') {
            const [x0, y0] = at(Math.max(0, t - 0.6)), [x1, y1] = at(t);
            ctx.globalAlpha = 0.45; ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 2.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.globalAlpha = 1; ctx.strokeStyle = '#f4feff'; ctx.lineWidth = p.size * 0.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          } else {
            const tail = p.gun === 'guided' ? 0.34 : p.gun === 'heavy' ? 0.12 : 0;
            if (tail) { ctx.strokeStyle = p.gun === 'guided' ? '#d9dce0' : p.color; ctx.lineWidth = p.size * 0.8; for (let j = 0; j < 5; j++) { const u = t - tail * (j + 1) / 5; if (u <= 0) break; const [x0, y0] = at(u), [x1, y1] = at(t - tail * j / 5); ctx.globalAlpha = 0.6 * (1 - j / 5); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); } }
            const [x, y] = at(t); ctx.globalAlpha = 1; ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(255,240,210,.8)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill(); if (p.gun === 'cannon') ctx.stroke();
          }
        } else if (p.kind === 'bolt') {
          const cx = p.x + (p.tx - p.x) * t, cy = p.y + (p.ty - p.y) * t;
          const pt = Math.max(0, t - 0.22);
          ctx.globalAlpha = p.alpha; ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
          ctx.beginPath(); ctx.moveTo(p.x + (p.tx - p.x) * pt, p.y + (p.ty - p.y) * pt); ctx.lineTo(cx, cy); ctx.stroke();
        } else if(p.kind==='aircraft'||p.kind==='drone'){
          const x=p.x+(p.tx-p.x)*t,y=p.y+(p.ty-p.y)*t,dir=Math.sign(p.tx-p.x)||1;
          ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha=Math.min(1,t*7,(1-t)*7);ctx.fillStyle=p.color;ctx.strokeStyle='rgba(20,24,29,.9)';ctx.lineWidth=1;
          const z=p.size;
          ctx.beginPath();
          if(p.kind==='drone'){ctx.moveTo(z,0);ctx.lineTo(-z,-z*.65);ctx.lineTo(-z*.4,0);ctx.lineTo(-z,z*.65);}
          else{ctx.moveTo(z,0);ctx.lineTo(1,-2);ctx.lineTo(-4,-z*.65);ctx.lineTo(-6,-z*.65);ctx.lineTo(-3,-2);ctx.lineTo(-z,-2);ctx.lineTo(-z,-5);ctx.lineTo(-z-2,0);ctx.lineTo(-z,5);ctx.lineTo(-z,2);ctx.lineTo(-3,2);ctx.lineTo(-6,z*.65);ctx.lineTo(-4,z*.65);ctx.lineTo(1,2);}
          ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
          if(p.strike&&t>.42&&t<.7){ctx.globalAlpha=.85;ctx.strokeStyle='#eeb263';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,y+5);ctx.lineTo(x+dir*6,y+15+(t-.42)*38);ctx.stroke();}
        } else if(['network','wake','impact'].includes(p.kind)){
          ctx.globalAlpha=p.alpha*fade;ctx.strokeStyle=p.color;ctx.lineWidth=p.kind==='impact'?2:1.5;ctx.beginPath();
          if(p.kind==='wake')ctx.ellipse(p.x,p.y,p.size*(.5+t),p.size*(.15+t*.2),0,0,Math.PI*2);
          else ctx.arc(p.x,p.y,p.size*(.3+t),0,Math.PI*2);
          ctx.stroke();
        } else if (p.kind === 'beam') {
          ctx.globalAlpha = p.alpha * fade; ctx.strokeStyle = p.color; ctx.lineWidth = p.size * fade;
          ctx.beginPath(); ctx.moveTo(p.x, p.y - 140); ctx.lineTo(p.x, p.y); ctx.stroke();
        } else if (p.kind === 'shield') {
          ctx.globalAlpha = p.alpha * fade; ctx.strokeStyle = p.color; ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s * Math.PI) / 3;
            const hx = p.x + Math.cos(a) * p.size, hy = p.y + Math.sin(a) * p.size;
            if (s === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath(); ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.age += dt;
      if (pop.age >= pop.life) { pop.active = false; continue; }
      if (!inBounds(pop.x, pop.y, viewport, 50)) continue;
      const t = pop.age / pop.life, py = pop.y - t * 22;
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.4);
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(pop.text, pop.x + 1, py + 1);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, py);
    }
    ctx.restore();
  }
}
