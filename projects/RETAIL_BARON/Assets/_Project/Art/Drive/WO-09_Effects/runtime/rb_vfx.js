// Retail Baron VFX reference runtime (engine-neutral, WO-09).
// Reads spec/RB_VFX_Spec.json. All particle storage is preallocated per effect instance (typed arrays);
// trigger() and update() allocate nothing. The host engine draws from the returned live count + arrays.
"use strict";

const EASE = {
  linear: u => u,
  easeInQuad: u => u * u,
  easeOutQuad: u => 1 - (1 - u) * (1 - u),
  easeInCubic: u => u * u * u,
  easeOutCubic: u => 1 - Math.pow(1 - u, 3),
  easeInOutCubic: u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  easeInOutSine: u => 0.5 - 0.5 * Math.cos(Math.PI * u),
  easeOutBack: u => 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2),
};

function curve(c, t) {
  if (!c) return 1;
  const k = c.keys, e = EASE[c.ease || "linear"];
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const a = k[i - 1], b = k[i], u = (t - a[0]) / Math.max(1e-9, b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * e(u);
    }
  }
  return k[k.length - 1][1];
}

function pmap(v, params) {
  if (typeof v === "number") return v;
  const x = params[v.param] ?? 0, m = v.map;
  if (x <= m[0][0]) return m[0][1];
  for (let i = 1; i < m.length; i++) if (x <= m[i][0]) {
    const u = (x - m[i - 1][0]) / (m[i][0] - m[i - 1][0]);
    return m[i - 1][1] + (m[i][1] - m[i - 1][1]) * u;
  }
  return m[m.length - 1][1];
}

// Small deterministic RNG (mulberry32) so effects replay identically.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const F = 14; // floats per particle: x y vx vy t0 life size rot spin f0 fps tint alive spawnIdx
class EmitterPool {
  constructor(em) {
    this.em = em;
    this.cap = em.max_count;
    this.p = new Float32Array(this.cap * F);
    this.count = 0;
    this.spawned = 0;
    this.tints = (em.tint || ["#FFFFFF"]).map(h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]);
  }
}

class VFXInstance {
  constructor(fx) {
    this.fx = fx;
    this.pools = fx.emitters.map(em => new EmitterPool(em));
    this.active = false;
    // output buffer: per drawable [x, y, size, rot, alpha, frameOrU, r, g, b, w, h] (w,h=0 unless stretch)
    this.out = new Float32Array(fx.pool_size * 11);
    this.outEmitter = new Uint8Array(fx.pool_size);
  }
  trigger(t, ax, ay, params = {}, seed = 1) {
    this.t0 = t; this.ax = ax; this.ay = ay; this.params = params; this.rand = rng(seed); this.active = true;
    for (const pl of this.pools) { pl.count = Math.max(0, Math.min(pl.cap, Math.round(pmap(pl.em.count, params)))); pl.spawned = 0; pl.p.fill(0); }
  }
  setAnchor(ax, ay) { // for attach=true effects (VFX-05)
    if (this.fx.attach) for (const pl of this.pools) for (let i = 0; i < pl.cap; i++) { pl.p[i * F] += ax - this.ax; pl.p[i * F + 1] += ay - this.ay; }
    this.ax = ax; this.ay = ay;
  }
  _spawn(pl, i, tSpawn) {
    const em = pl.em, R = this.rand, o = i * F, p = pl.p, sp = em.spawn || { shape: "point" };
    let x = 0, y = 0;
    if (sp.shape === "circle") { const a = R() * 6.2832, r = sp.r * Math.sqrt(R()); x = Math.cos(a) * r; y = Math.sin(a) * r; }
    else if (sp.shape === "ring") { const a = R() * 6.2832; x = Math.cos(a) * sp.r; y = Math.sin(a) * sp.r; }
    else if (sp.shape === "rect") { x = (R() - 0.5) * sp.w; y = (R() - 0.5) * sp.h; }
    const ss = em.size_scale ? pmap(em.size_scale, this.params) : 1, vs = em.speed_scale ? pmap(em.speed_scale, this.params) : 1;
    let ang = em.angle[0] + (em.angle[1] - em.angle[0]) * R();
    if (em.even_angles && pl.count > 1) ang = em.angle[0] + (em.angle[1] - em.angle[0]) * (i / pl.count);
    if (em.radial && (x || y)) ang = Math.atan2(y, x) * 57.2958;
    const spd = (em.speed[0] + (em.speed[1] - em.speed[0]) * R()) * vs, rad = ang * 0.0174533;
    p[o] = this.ax + em.offset[0] + x; p[o + 1] = this.ay + em.offset[1] + y;
    p[o + 2] = Math.cos(rad) * spd; p[o + 3] = Math.sin(rad) * spd;
    p[o + 4] = tSpawn; p[o + 5] = em.life[0] + (em.life[1] - em.life[0]) * R();
    p[o + 6] = (em.size[0] + (em.size[1] - em.size[0]) * R()) * ss;
    p[o + 7] = em.rot[0] + (em.rot[1] - em.rot[0]) * R(); p[o + 8] = em.spin[0] + (em.spin[1] - em.spin[0]) * R();
    const an = em.anim || {}; p[o + 9] = an.random_start ? Math.floor(R() * 64) : 0;
    p[o + 10] = (an.fps || 0) * (1 + (an.fps_jitter || 0) * (2 * R() - 1));
    p[o + 11] = Math.floor(R() * pl.tints.length); p[o + 12] = 1; p[o + 13] = i;
  }
  // Advances the simulation; returns number of drawables written to this.out.
  update(t, dt, targets = {}) {
    if (!this.active) return 0;
    const local = t - this.t0, fx = this.fx;
    let n = 0;
    for (let e = 0; e < this.pools.length; e++) {
      const pl = this.pools[e], em = pl.em, p = pl.p;
      const cyc = fx.loop ? Math.floor(Math.max(0, local - em.delay) / fx.duration) : 0;
      const lt = local - em.delay - cyc * fx.duration;
      // spawn (spawn_window spreads spawns; loop effects respawn each cycle)
      for (let i = pl.spawned; i < pl.count + cyc * pl.count && pl.count > 0; i++) {
        const k = i % pl.count, c = Math.floor(i / pl.count);
        const ts = em.delay + c * fx.duration + (em.spawn_window ? em.spawn_window * k / pl.count : 0);
        if (local < ts) break;
        this._spawn(pl, k, this.t0 + ts); pl.spawned = i + 1;
      }
      const drag = Math.exp(-(em.drag || 0) * dt);
      for (let i = 0; i < pl.count; i++) {
        const o = i * F; if (!p[o + 12]) continue;
        const age = t - p[o + 4]; if (age >= p[o + 5]) { p[o + 12] = 0; continue; }
        const u = age / p[o + 5];
        p[o + 2] *= drag; p[o + 3] = p[o + 3] * drag + (em.gravity || 0) * dt;
        p[o] += p[o + 2] * dt; p[o + 1] += p[o + 3] * dt; p[o + 7] += p[o + 8] * dt;
        let x = p[o], y = p[o + 1], sm = curve(em.size_curve, u);
        const h = em.home;
        if (h && u >= h.start && targets[h.target]) {
          const q = EASE[h.ease]((u - h.start) / (1 - h.start)), tg = targets[h.target];
          x += (tg[0] - x) * q; y += (tg[1] - y) * q; sm *= 1 + (h.end_size_mul - 1) * q;
        }
        let rot = p[o + 7];
        if (em.align_to_velocity) rot = Math.atan2(p[o + 3], p[o + 2]) * 57.2958 - (em.sprite_angle || 0);
        const an = em.anim || {};
        const fr = an.mode === "loop" ? Math.floor(p[o + 9] + age * p[o + 10]) : an.mode === "life" ? -u : an.mode === "random" ? p[o + 9] : (an.frame || 0);
        const w = n * 11, c = pl.tints[p[o + 11]], out = this.out;
        out[w] = x; out[w + 1] = y; out[w + 2] = p[o + 6] * sm; out[w + 3] = rot; out[w + 4] = curve(em.alpha_curve, u);
        out[w + 5] = fr; out[w + 6] = c[0]; out[w + 7] = c[1]; out[w + 8] = c[2];
        out[w + 9] = em.stretch ? em.stretch[0] * sm : 0; out[w + 10] = em.stretch ? em.stretch[1] * sm : 0;
        this.outEmitter[n] = e; n++;
      }
    }
    if (!fx.loop && local > fx.duration + 0.05) this.active = false;
    return n;
  }
}

class VFXSystem {
  // spec: parsed RB_VFX_Spec.json. Preallocates max_concurrent_instances per effect.
  constructor(spec) {
    this.spec = spec; this.byId = {};
    for (const fx of spec.effects) {
      const n = spec.pooling.max_concurrent_instances[fx.id] || 1;
      this.byId[fx.id] = { fx, insts: Array.from({ length: n }, () => new VFXInstance(fx)), next: 0 };
    }
  }
  // Returns the instance used (oldest is recycled when all are busy).
  trigger(id, t, x, y, params, seed) {
    const s = this.byId[id]; let inst = s.insts.find(i => !i.active);
    if (!inst) { inst = s.insts[s.next]; s.next = (s.next + 1) % s.insts.length; }
    inst.trigger(t, x, y, params, seed); return inst;
  }
  stop(id) { for (const i of this.byId[id].insts) i.active = false; } // e.g. end of Rush Hour loop
}

module.exports = { VFXSystem, VFXInstance, EASE, curve, pmap };
