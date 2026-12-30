/**
 * The siege scene (CEO, 22 Dec 2026: "an integrated war mode like our battle system, but unique for sieges").
 * One painted view of the whole siege: the city behind its walls, the besiegers' camp below it and every siege work
 * standing where it does its job. Pure drawing: it is given what is true and returns SVG. No rules live here.
 *
 * The scene is SCENE_H units high and as wide as the screen needs, so the same layout serves a phone and a monitor.
 */
import { assetFor, batch8Foot, batch8Vehicle } from '../lab/bc06_assets.js';

export const SCENE_H = 600;
const CA = './src/assets/combat/', ERAS = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const GROUND = { desert: 'desert', mountains: 'mountain', arctic: 'snow', woodland: 'woodland', jungle: 'woodland' };
const eraNo = (id) => Math.max(0, ERAS.indexOf(id === 'world_wars' ? 'industrial' : id));
const n1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Where everything stands. `top` is the share of the picture that lies under the two banners when they span it (an upright phone),
 *  `sides` the share they cover in the two corners of a wide one, `low` a picture so low that the city must leave more room below. */
export function siegeLayout(aspect, city, { top = 0, sides = 0, low = false } = {}) {
  const H = SCENE_H, W = Math.round(H * clamp(aspect || 1.6, 0.5, 3.2)), ratio = (city?.h || 340) / (city?.w || 446);
  const y0 = H * top + 16, tall = H * ((low ? 0.53 : 0.6) - top * 0.4), cw = Math.min(W * (top ? 0.72 : 0.64), tall / ratio, 560), ch = cw * ratio;
  const cx = W / 2, x0 = cx - cw / 2, foot = (u) => y0 + ch * (city?.foot?.[Math.round(clamp(u, 0, 1) * 40)] ?? (0.98 - 1.25 * (u - 0.5) ** 2));
  const L = { x: x0 + cw * 0.24, y: foot(0.24) }, R = { x: x0 + cw * 0.76, y: foot(0.76) }, G = { x: cx, y: foot(0.5) };
  const edge = Math.max(52, W * 0.07), wide = clamp((W / cw - 1.6) / 1.2, 0, 1), left = (k) => Math.max(edge, cx - cw * k), right = (k) => Math.min(W - edge, cx + cw * k);
  const breach = { x: left(0.47 + 0.17 * wide), y: Math.min(H - 150, L.y + ch * 0.22) }, storm = { x: right(0.45 + 0.19 * wide), y: Math.min(H - 150, R.y + ch * 0.25) };
  const clear = sides * H + 26, fire = { x: left(0.7 + 0.2 * wide), y: Math.max(clear + 34, y0 + ch * (0.46 - 0.06 * wide)) }, ring = { x: right(0.67 + 0.17 * wide), y: Math.max(clear - 20, y0 + ch * 0.4) };
  return { W, H, cx, x0, y0, cw, ch, foot, L, R, G, breach, storm, fire, ring, gate: { x: cx, y: G.y + 6 }, repair: { x: L.x, y: L.y }, sally: { x: cx, y: G.y + 6 },
    camp: { x: cx, y: H - 70 }, roofs: { x: cx, y: y0 + ch * 0.5 } };
}

/* ---------- pieces ---------- */
/** A picture standing on x,y (the middle of its foot). */
const pic = (href, x, y, w, h, extra = '') => `<image href="${href}" x="${n1(x - w / 2)}" y="${n1(y - h)}" width="${n1(w)}" height="${n1(h)}" ${extra}/>`;
const shade = (x, y, rx, ry = rx * 0.3, o = 0.5) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="url(#sg-shade)" opacity="${o}"/>`;
const art = (a, x, y, w, extra = '') => a ? shade(x, y - w * 0.04, w * 0.56, w * 0.17) + pic(a.href, x, y, w, w * a.h / a.w, extra) : '';
const field = (id, w, h) => ({ href: `${CA}fieldworks/${id}.webp`, w, h });
const FW = { sand: field('fw_sandbag_wall', 256, 108), bunker: field('fw_bunker', 256, 187), breach: field('fw_stone_breach', 256, 198), wire: field('fw_barbed_wire', 256, 106), palisade: field('fw_palisade', 256, 166), crater: field('fw_crater', 256, 200), trench: field('fw_trench_reinforced', 256, 126) };
const TOWER = { href: `${CA}siege/siege_tower.webp`, w: 153, h: 300 };
/** The row (of 96) on which each miniature stands, where it is not the usual 91: without it guns and tanks would float above their shadow. */
const STANDS = { ancient_chariot: 75, ancient_siege: 83, ancient_spear: 83, bronze_chariot: 79, bronze_siege: 76, future_drone: 69, future_energy_artillery: 72, future_hover_tank: 65, future_infantry: 87, future_mech: 83, future_powered_infantry: 88, industrial_armor: 71, industrial_artillery: 70, industrial_landship: 68, industrial_machinegun: 77, industrial_rail_gun: 71, industrial_rifle: 72, industrial_support: 86, industrial_trench_infantry: 83, iron_cavalry: 79, iron_siege: 85, iron_spear: 76, medieval_cavalry: 84, medieval_siege: 77, modern_armor: 71, modern_artillery: 84, modern_dug_in: 82, modern_mechanized: 75, modern_rifle: 86, modern_special_infantry: 85, modern_support: 79, renaissance_cannon: 74, renaissance_cavalry: 80, renaissance_skirmisher: 83 };
/** One miniature from a four-frame sheet. It faces right unless flipped; `loop` seconds plays its frames. */
function mini(url, x, y, size, { flip = false, loop = 0, begin = 0, shadow = true } = {}) {
  const frames = loop ? `<animate attributeName="viewBox" values="0 0 96 96;0 0 96 96;0 0 96 96;96 0 96 96;192 0 96 96;${batch8Vehicle(url)?0:288} 0 96 96" calcMode="discrete" dur="${loop}s" begin="${begin}s" repeatCount="indefinite"/>` : '';
  const s = `<svg x="${n1(-size / 2)}" y="${n1(-size * (batch8Foot(url) - 0.02))}" width="${size}" height="${size}" viewBox="0 0 96 96" overflow="hidden">${frames}<image href="${url}" width="384" height="96"/></svg>`;
  return `<g transform="translate(${n1(x)} ${n1(y)})${flip ? ' scale(-1 1)' : ''}">${shadow ? `<ellipse rx="${n1(size * 0.36)}" ry="${n1(size * 0.1)}" fill="#0c0a05" opacity=".34"/>` : ''}${s}</g>`;
}
const man = (era, role, id = '') => assetFor('land', era, 'line', id, { unitRole: role });
const engineArt = (era, id = '') => assetFor('land', era, 'artillery', id, { unitRole: 'siege' });
const BC06_FX = new Set(['fx_masonry_hit', 'fx_ship_damage_smoke', 'fx_missile_hit', 'fx_plasma_hit', 'fx_arrow_impact', 'fx_blast_panel_hit', 'fx_trench_shellburst']);
/** A painted effect (six frames). In a moving scene it plays from t0 to t1 of every cycle, else it stands still. */
function fx(id, x, y, w, ctx, { cycle = 4, t0 = 0.4, t1 = 0.75, still = 2, begin = 0 } = {}) {
  if (ctx.ghost) return '';
  const src = `${CA}${BC06_FX.has(id) ? 'bc06/effects' : 'effects'}/${id}.webp`, at = (f) => `${f % 3 * 128} ${Math.floor(f / 3) * 128} 128 128`, off = '-900 0 128 128';
  let anim = '', view = at(still);
  if (ctx.animate) {
    const vals = [off], keys = [0]; for (let f = 0; f < 6; f++) { vals.push(at(f)); keys.push(n3(t0 + (t1 - t0) * f / 6)); } vals.push(off); keys.push(n3(t1));
    if (t0 === 0) { vals.shift(); keys.shift(); }
    view = off; anim = `<animate attributeName="viewBox" values="${vals.join(';')}" keyTimes="${keys.join(';')}" calcMode="discrete" dur="${cycle}s" begin="${begin}s" repeatCount="indefinite"/>`;
  }
  return `<svg x="${n1(x - w / 2)}" y="${n1(y - w)}" width="${n1(w)}" height="${n1(w)}" viewBox="${view}" overflow="hidden">${anim}<image href="${src}" width="384" height="256"/></svg>`;
}
const n3 = (v) => Math.round(v * 1000) / 1000;
/** Something thrown along an arc from a to b. */
function shot(a, b, ctx, { cycle = 4, t0 = 0.12, t1 = 0.4, rise = 90, r = 4, fill = '#4d4235', glow = '', begin = 0 } = {}) {
  if (!ctx.animate) return '';
  const d = `M${n1(a.x)} ${n1(a.y)}Q${n1((a.x + b.x) / 2)} ${n1(Math.min(a.y, b.y) - rise)} ${n1(b.x)} ${n1(b.y)}`, k = `0;${t0};${t1};1`, common = `dur="${cycle}s" begin="${begin}s" repeatCount="indefinite"`;
  return `<g opacity="0"><animate attributeName="opacity" values="0;1;0;0" keyTimes="${k}" calcMode="discrete" ${common}/><animateMotion path="${d}" keyPoints="0;0;1;1" keyTimes="${k}" calcMode="linear" ${common}/>${glow ? `<circle r="${r * 2.4}" fill="${glow}" opacity=".45"/>` : ''}<circle r="${r}" fill="${fill}" stroke="#1b150c" stroke-width=".8"/></g>`;
}
const beam = (a, b, ctx, { cycle = 4, t0 = 0.2, t1 = 0.34, begin = 0 } = {}) => {
  const line = (w, c) => `<path d="M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  return `<g ${ctx.animate ? 'opacity="0"' : 'opacity=".5"'}>${ctx.animate ? `<animate attributeName="opacity" values="0;1;.6;0" keyTimes="0;${t0};${n3((t0 + t1) / 2)};${t1}" calcMode="discrete" dur="${cycle}s" begin="${begin}s" repeatCount="indefinite"/>` : ''}${line(9, '#3fc7ff55')}${line(3, '#c9f4ff')}</g>`;
};
/** The ring round the city: its far half is drawn behind the walls, its near half in front. */
function ringPath(g, near, k = 1) { const rx = Math.min(g.cw * 0.64, g.W / 2 - 14) * k, ry = g.ch * 0.57 * k, cy = g.y0 + g.ch * 0.56; return `M${n1(g.cx - rx)} ${n1(cy)}A${n1(rx)} ${n1(ry)} 0 0 ${near ? 0 : 1} ${n1(g.cx + rx)} ${n1(cy)}`; }
const ringPoint = (g, deg, k = 1) => { const rx = Math.min(g.cw * 0.64, g.W / 2 - 14) * k, ry = g.ch * 0.57 * k, r = deg * Math.PI / 180; return { x: g.cx + Math.cos(r) * rx, y: g.y0 + g.ch * 0.56 + Math.sin(r) * ry }; };
const bank = (d, snow) => `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="#1d150b" stroke-width="15" opacity=".42" transform="translate(0 4)"/><path d="${d}" stroke="${snow ? '#8d98a3' : '#6f5433'}" stroke-width="11"/><path d="${d}" stroke="${snow ? '#dfe7ee' : '#ab8956'}" stroke-width="4" transform="translate(0 -3)"/><path d="${d}" stroke="#2c1f10" stroke-width="3" stroke-dasharray="2 9" transform="translate(0 2)" opacity=".7"/></g>`;

/* ---------- the works ---------- */
/** Each line of siege work, drawn by its age. Returns pieces with the depth they stand at. */
const WORK = {
  breach(tier, g, ctx) {
    const { breach: P, L } = g, u = g.cw / 340, out = [], add = (y, s) => out.push({ y, s });
    if (tier === 1) {
      add(L.y + 1, `<path d="M${n1(L.x - 62 * u)} ${n1(L.y + 58 * u)}Q${n1(L.x - 34 * u)} ${n1(L.y + 20 * u)} ${n1(L.x - 12 * u)} ${n1(L.y - 12 * u)}L${n1(L.x + 20 * u)} ${n1(L.y - 2 * u)}Q${n1(L.x + 8 * u)} ${n1(L.y + 40 * u)} ${n1(L.x - 16 * u)} ${n1(L.y + 72 * u)}Z" fill="#7a5c37" stroke="#3b2a16" stroke-width="2"/><path d="M${n1(L.x - 40 * u)} ${n1(L.y + 62 * u)}Q${n1(L.x - 14 * u)} ${n1(L.y + 24 * u)} ${n1(L.x + 4 * u)} ${n1(L.y - 6 * u)}" stroke="#a78654" stroke-width="${5 * u}" fill="none" stroke-dasharray="3 6" opacity=".8"/>`);
      add(L.y + 44 * u, mini(man('iron', 'siege'), L.x - 24 * u, L.y + 40 * u, 74 * u, { loop: ctx.animate ? 2.4 : 0 }));
      add(L.y + 60 * u, mini(man('iron', 'siege'), L.x + 34 * u, L.y + 58 * u, 70 * u, { loop: ctx.animate ? 2.8 : 0, begin: -1 }));
      add(L.y + 80 * u, fx('fx_masonry_hit', L.x + 10 * u, L.y + 16 * u, 54 * u, ctx, { cycle: 2.4, t0: 0.66, t1: 0.98, still: 1 }));
    } else if (tier === 2) {
      add(P.y - 6, `<path d="M${n1(P.x + 26 * u)} ${n1(P.y - 16 * u)}Q${n1((P.x + L.x) / 2)} ${n1(P.y - 22 * u)} ${n1(L.x + 4 * u)} ${n1(L.y - 2)}" fill="none" stroke="#140d06" stroke-width="${15 * u}" opacity=".38" stroke-linecap="round"/><path d="M${n1(P.x + 26 * u)} ${n1(P.y - 16 * u)}Q${n1((P.x + L.x) / 2)} ${n1(P.y - 22 * u)} ${n1(L.x + 4 * u)} ${n1(L.y - 2)}" fill="none" stroke="#e7b45c" stroke-width="${2.6 * u}" stroke-dasharray="7 7" class="sg-dig"/>`);
      add(P.y, art(ctx.art.mine, P.x, P.y + 8 * u, 112 * u));
      add(P.y + 14 * u, mini(man('medieval', 'support'), P.x + 46 * u, P.y + 12 * u, 38 * u, { loop: ctx.animate ? 1.6 : 0 }) + mini(man('medieval', 'support'), P.x - 40 * u, P.y + 18 * u, 38 * u, { flip: true, loop: ctx.animate ? 1.9 : 0 }));
      add(L.y + 60, fx('fx_dust', L.x, L.y + 12 * u, 62 * u, ctx, { cycle: 5, t0: 0.5, t1: 0.9, still: 1 }));
    } else if (tier === 3 || tier === 4) {
      const gun = tier === 3 ? man('renaissance', 'siege') : man('industrial', 'art'), rise = tier === 3 ? 26 : 120;
      for (let i = 0; i < 3; i++) {
        const x = P.x + (i - 1) * 44 * u, y = P.y + (i - 1) * 22 * u, c = 3.6 + i * 0.7;
        add(y, mini(gun, x, y, 62 * u, { loop: ctx.animate ? c : 0 })); add(y + 3, pic(FW.sand.href, x + 12 * u, y + 11 * u, 52 * u, 22 * u));
        add(y + 90, shot({ x: x + 26 * u, y: y - 26 * u }, { x: L.x + (i - 1) * 16 * u, y: L.y - 14 * u }, ctx, { cycle: c, t0: 0.66, t1: 0.78, rise, r: 3.4 * u }) + fx(tier === 3 ? 'fx_cannon_smoke' : 'fx_muzzle_flash', x + 34 * u, y - 10 * u, 40 * u, ctx, { cycle: c, t0: 0.64, t1: 0.92, still: 1 })
          + fx(tier === 3 ? 'fx_masonry_hit' : 'fx_ground_explosion', L.x + (i - 1) * 16 * u, L.y + 8 * u, 56 * u, ctx, { cycle: c, t0: 0.78, t1: 0.99, still: i ? 5 : 2 }));
      }
    } else if (tier === 5) {
      const jet = './src/assets/combat/bc06/miniatures/air/air_strategic_bomber.webp', fly = `M${n1(-60)} ${n1(g.y0 + g.ch * 0.2)}L${n1(g.W + 80)} ${n1(g.y0 + g.ch * 0.06)}`;
      add(P.y, mini(man('modern', 'ranged'), P.x, P.y, 46 * u) + mini(man('modern', 'ranged'), P.x - 30 * u, P.y + 16 * u, 46 * u));
      add(P.y - 1, `<path d="M${n1(P.x + 18 * u)} ${n1(P.y - 20 * u)}L${n1(L.x)} ${n1(L.y - 14 * u)}" stroke="#ff5140" stroke-width="1.6" stroke-dasharray="4 5" opacity=".8"/>`);
      add(2000, (ctx.animate ? `<g><animateMotion path="${fly}" dur="9s" repeatCount="indefinite"/>${mini(jet, 0, 0, 84 * u, { shadow: false })}</g>` : mini(jet, L.x + 60 * u, g.y0 + 30, 84 * u, { shadow: false }))
        + fx('fx_missile_hit', L.x, L.y + 14 * u, 78 * u, ctx, { cycle: 9, t0: 0.4, t1: 0.54, still: 1 }) + fx('fx_ground_explosion', L.x + 26 * u, L.y + 20 * u, 70 * u, ctx, { cycle: 9, t0: 0.45, t1: 0.6, still: 4 }));
    } else {
      for (let i = 0; i < 2; i++) { const x = P.x + (i - 0.5) * 62 * u, y = P.y + (i - 0.5) * 26 * u, c = 4 + i; add(y, mini(engineArt('future'), x, y, 72 * u, { loop: ctx.animate ? c : 0 })); add(2000, beam({ x: x + 30 * u, y: y - 30 * u }, { x: L.x + i * 14, y: L.y - 14 * u }, ctx, { cycle: c, t0: 0.66, t1: 0.8 }) + fx('fx_plasma_hit', L.x + i * 14, L.y + 14 * u, 60 * u, ctx, { cycle: c, t0: 0.72, t1: 0.98 })); }
    }
    return out;
  },
  storm(tier, g, ctx) {
    const { storm: P, R } = g, u = g.cw / 340, out = [], add = (y, s) => out.push({ y, s });
    const ladder = (x, y, h, lean) => `<g stroke="#5c4120" stroke-width="${2.2 * u}" stroke-linecap="round"><path d="M${n1(x)} ${n1(y)}l${n1(lean)} ${n1(-h)}M${n1(x + 9 * u)} ${n1(y)}l${n1(lean)} ${n1(-h)}"/>${[0.15, 0.35, 0.55, 0.75, 0.92].map(k => `<path d="M${n1(x + lean * k)} ${n1(y - h * k)}h${n1(9 * u)}" stroke="#8a6535"/>`).join('')}</g>`;
    if (tier <= 2) {
      const h = (tier === 1 ? 118 : 128) * u, w = h * TOWER.w / TOWER.h, roll = ctx.animate ? 'class="sg-creep"' : '';
      add(P.y, `<g ${roll}>${shade(P.x - 14 * u, P.y, w * 0.8)}${pic(TOWER.href, P.x - 14 * u, P.y + 4 * u, w, h, `transform="matrix(-1 0 0 1 ${n1(2 * (P.x - 14 * u))} 0)"`)}</g>`);
      if (tier === 2) add(P.y + 24 * u, `<g ${roll}>${shade(P.x + 42 * u, P.y + 24 * u, w * 0.8)}${pic(TOWER.href, P.x + 42 * u, P.y + 28 * u, w * 0.94, h * 0.94)}</g>`);
      add(R.y + 26 * u, ladder(R.x + 4 * u, R.y + 22 * u, 42 * u, -9 * u) + ladder(R.x - 30 * u, R.y + 32 * u, 42 * u, -7 * u));
      add(P.y + 20 * u, mini(man(tier === 1 ? 'iron' : 'medieval', 'inf'), P.x - 48 * u, P.y + 14 * u, 38 * u, { flip: true }) + mini(man(tier === 1 ? 'iron' : 'medieval', 'inf'), P.x - 70 * u, P.y + 2 * u, 38 * u, { flip: true }));
    } else if (tier === 3 || tier === 4) {
      const who = tier === 3 ? man('renaissance', 'inf') : man('industrial', 'inf', 'stormtroopers');
      for (let i = 0; i < 5; i++) { const x = P.x + (i % 3 - 1) * 34 * u + (i > 2 ? 16 * u : 0), y = P.y - 14 * u + Math.floor(i / 3) * 22 * u + i % 3 * 5 * u; add(y, mini(who, x, y, 42 * u, { flip: true, loop: ctx.animate ? 3 + i * 0.3 : 0 })); }
      add(P.y + 24 * u, tier === 3 ? ladder(P.x - 78 * u, P.y + 8 * u, 40 * u, -30 * u) : pic(FW.sand.href, P.x - 10 * u, P.y + 30 * u, 84 * u, 35 * u) + fx('fx_gun_smoke', R.x + 8 * u, R.y + 26 * u, 90 * u, ctx, { cycle: 6, t0: 0, t1: 0.9, still: 3 }));
    } else {
      const a = tier === 5 ? man('modern', 'armor') : man('future', 'armor'), b = tier === 5 ? man('modern', 'inf') : man('future', 'inf', 'powered_armour'), s = tier === 5 ? 70 : 82;
      add(P.y - 4 * u, mini(a, P.x - 26 * u, P.y - 6 * u, s * u, { flip: true, loop: ctx.animate ? 3.4 : 0 })); add(P.y + 20 * u, mini(a, P.x + 32 * u, P.y + 18 * u, s * u, { flip: true, loop: ctx.animate ? 4 : 0, begin: -2 }));
      for (let i = 0; i < 3; i++) add(P.y + 24 * u + i, mini(b, P.x - (62 - i * 26) * u, P.y + (22 + i * 9) * u, 38 * u, { flip: true }));
    }
    return out;
  },
  ring(tier, g, ctx) {
    const u = g.cw / 340, out = [], add = (y, s) => out.push({ y, s }), near = ringPath(g, true), far = ringPath(g, false), at = (d, k) => ringPoint(g, d, k);
    if (tier <= 4 && tier !== 3) { add(-100, bank(far, ctx.snow)); add(g.G.y + 8, bank(near, ctx.snow)); }
    if (tier === 1) for (const d of [168, 142, 118, 62, 38, 12]) { const p = at(d); add(p.y + 2, pic(FW.palisade.href, p.x, p.y + 2, 34 * u, 22 * u)); }
    if (tier === 2) for (const [d, s] of [[176, 78], [4, 78], [232, 54], [308, 54]]) { const p = at(d); add(d > 180 ? -90 : p.y + 6, art(ctx.art.fort, p.x, p.y + 10 * u, s * u)); }
    if (tier === 3) {
      const zig = (x, y, tx, ty, n) => { let d = `M${n1(x)} ${n1(y)}`; for (let i = 1; i <= n; i++) { const k = i / n, w = (i % 2 ? 1 : -1) * 30 * u * (1 - k * 0.5); d += `L${n1(x + (tx - x) * k + w)} ${n1(y + (ty - y) * k)}`; } return d; };
      add(-100, bank(ringPath(g, false), ctx.snow)); add(g.G.y + 8, bank(near, ctx.snow));
      for (const s of [-1, 1]) add(g.G.y + 9, bank(zig(g.cx + s * g.cw * 0.36, g.H - 120, g.cx + s * g.cw * 0.13, g.G.y + 26 * u, 5), ctx.snow));
    }
    if (tier === 4) for (const d of [160, 128, 52, 20]) { const p = at(d, 1.02); add(p.y + 3, pic(FW.wire.href, p.x, p.y + 14 * u, 62 * u, 26 * u)); }
    if (tier === 5) {
      add(-100, `<path d="${far}" fill="none" stroke="#e8b04a" stroke-width="3" stroke-dasharray="10 9" opacity=".75"/>`); add(g.G.y + 8, `<path d="${near}" fill="none" stroke="#e8b04a" stroke-width="3" stroke-dasharray="10 9" opacity=".75"/>`);
      for (const [d, f] of [[176, 0], [4, 1], [142, 0], [38, 1]]) { const p = at(d); add(p.y, mini(man('modern', 'support'), p.x, p.y + 10 * u, 50 * u, { flip: !!f }) + pic(FW.sand.href, p.x + (f ? -14 : 14) * u, p.y + 18 * u, 40 * u, 17 * u)); }
    }
    if (tier === 6) {
      add(-100, `<path d="${far}" fill="none" stroke="#4fd6ff" stroke-width="2.5" stroke-dasharray="3 8" opacity=".85"/>`); add(g.G.y + 8, `<path d="${near}" fill="none" stroke="#4fd6ff" stroke-width="2.5" stroke-dasharray="3 8" opacity=".85"/>`);
      [178, 145, 35, 2, 225, 315].forEach((d, i) => { const p = at(d); add(d > 180 ? -80 : 1500, `<g ${ctx.animate ? `class="sg-hover" style="--d:${-i * 0.7}s"` : ''}>${mini(man('future', 'inf', 'swarm_flak'), p.x, p.y - 26 * u, 44 * u, { shadow: false, flip: d < 90 || d > 270 })}</g>`); });
    }
    return out;
  },
  fire(tier, g, ctx) {
    const { fire: P, roofs: T } = g, u = g.cw / 340, out = [], add = (y, s) => out.push({ y, s });
    const hits = [{ x: T.x - g.cw * 0.16, y: T.y - g.ch * 0.02 }, { x: T.x + g.cw * 0.1, y: T.y + g.ch * 0.1 }, { x: T.x + g.cw * 0.02, y: T.y - g.ch * 0.14 }];
    const gun = tier <= 2 ? man('medieval', 'siege') : tier === 3 ? man('renaissance', 'siege') : tier === 4 ? man('industrial', 'art') : tier === 5 ? man('modern', 'art') : engineArt('future');
    for (let i = 0; i < 2; i++) {
      const x = P.x + (i ? 26 : -8) * u, y = P.y + (i ? 34 : 4) * u, c = 4.2 + i * 1.1; add(y, mini(gun, x, y, 58 * u, { loop: ctx.animate ? c : 0 }));
      if (tier === 6) add(2000, beam({ x: x + 24 * u, y: y - 26 * u }, hits[i], ctx, { cycle: c, t0: 0.66, t1: 0.8 }));
      else add(2000, shot({ x: x + 20 * u, y: y - 30 * u }, hits[i], ctx, { cycle: c, t0: 0.66, t1: 0.9, rise: tier === 5 ? 60 : 120, r: 3.6 * u, fill: tier === 4 ? '#c9c27a' : '#ff9a3c', glow: tier === 4 ? '' : '#ff6a1f' }));
    }
    if (tier === 4) add(2001, hits.map((p, i) => `<g opacity=".72" ${ctx.animate ? `class="sg-drift" style="--d:${-i * 2}s"` : ''}><ellipse cx="${n1(p.x)}" cy="${n1(p.y)}" rx="${n1(52 * u)}" ry="${n1(20 * u)}" fill="url(#sg-gas)"/></g>`).join(''));
    hits.forEach((p, i) => add(2001, fx('fx_ground_explosion', p.x, p.y + 10 * u, 34 * u, ctx, { cycle: 4.2 + (i % 2) * 1.1, t0: 0.9, t1: 0.999, still: 0 }) + fx('fx_ship_damage_smoke', p.x, p.y + 6 * u, 58 * u, ctx, { cycle: 5 + i, t0: 0, t1: 0.98, still: 2, begin: -i * 1.6 })));
    return out;
  },
  gate(tier, g, ctx) {
    const { G } = g, u = g.cw / 340, who = tier <= 2 ? man('medieval', 'support') : tier === 3 ? man('renaissance', 'inf') : tier === 4 ? man('industrial', 'inf') : tier === 5 ? man('modern', 'ranged') : man('future', 'inf');
    const glow = tier === 6 ? '#54d8ff' : '#ffd36b';
    return [{ y: G.y + 12, s: `<g ${ctx.animate ? 'class="sg-lantern"' : ''}><circle cx="${n1(G.x)}" cy="${n1(G.y - 12 * u)}" r="${n1(26 * u)}" fill="${glow}" opacity=".32"/><circle cx="${n1(G.x)}" cy="${n1(G.y - 12 * u)}" r="${n1(5 * u)}" fill="${glow}" opacity=".95"/></g>` + mini(who, G.x + 20 * u, G.y + 16 * u, 34 * u, { flip: true }) + (tier >= 4 ? mini(who, G.x - 20 * u, G.y + 18 * u, 34 * u) : '') }];
  },
  repair(tier, g, ctx) {
    const { L } = g, u = g.cw / 340, wood = tier <= 3 ? '#7b5a2e' : tier === 4 ? '#8b8f90' : '#6fd7ff', w = 62 * u, h = 44 * u, x = L.x - w / 2, y = L.y + 4;
    const frame = tier === 5 ? `<rect x="${n1(x)}" y="${n1(y - h)}" width="${n1(w)}" height="${n1(h)}" rx="6" fill="#58cfff" opacity=".28" stroke="#b9f1ff" stroke-width="2"/>`
      : `<g stroke="${wood}" stroke-width="${3 * u}" stroke-linecap="round">${[0, 0.33, 0.66, 1].map(k => `<path d="M${n1(x + w * k)} ${n1(y)}v${n1(-h)}"/>`).join('')}${[0.35, 0.7, 1].map(k => `<path d="M${n1(x - 3)} ${n1(y - h * k)}h${n1(w + 6)}"/>`).join('')}<path d="M${n1(x)} ${n1(y)}l${n1(w * 0.33)} ${n1(-h * 0.35)}M${n1(x + w)} ${n1(y)}l${n1(-w * 0.33)} ${n1(-h * 0.35)}" stroke-width="${1.6 * u}"/></g>`;
    const era = ['iron', 'medieval', 'renaissance', 'industrial', 'future'][tier - 1];
    return [{ y: L.y + 5, s: `<g>${frame}</g>` + mini(man(era, 'support'), L.x - 14 * u, y - h * 0.34, 28 * u, { shadow: false, loop: ctx.animate ? 1.8 : 0 }) + mini(man(era, 'support'), L.x + 18 * u, y - h * 0.7, 28 * u, { shadow: false, flip: true, loop: ctx.animate ? 2.2 : 0 }) }];
  },
  sally(tier, g, ctx) {
    const { G, breach: P } = g, u = g.cw / 340, era = ['medieval', 'medieval', 'industrial', 'modern', 'future'][tier - 1], id = tier === 5 ? 'swarm_flak' : '', out = [];
    for (let i = 0; i < 4; i++) { const x = G.x - (6 + i * 22) * u, y = G.y + (18 + i % 2 * 11 + i * 3) * u; out.push({ y, s: mini(man(era, tier === 4 ? 'ranged' : 'inf', id), x, y, 36 * u, { flip: true, loop: ctx.animate ? 2 + i * 0.2 : 0 }) }); }
    out.push({ y: G.y + 10, s: arrow({ x: G.x - 20 * u, y: G.y + 18 * u }, { x: P.x + 40 * u, y: P.y - 6 * u }, '#ffd36b', 26 * u) });
    return out;
  },
};
const arrow = (a, b, color, dip = 0) => { const mx = (a.x + b.x) / 2, my = Math.max(a.y, b.y) + dip, ang = Math.atan2(b.y - my, b.x - mx) * 180 / Math.PI; return `<g class="sg-arrow"><path d="M${n1(a.x)} ${n1(a.y)}Q${n1(mx)} ${n1(my)} ${n1(b.x)} ${n1(b.y)}" fill="none" stroke="#1a130a" stroke-width="8" stroke-linecap="round" opacity=".5"/><path d="M${n1(a.x)} ${n1(a.y)}Q${n1(mx)} ${n1(my)} ${n1(b.x)} ${n1(b.y)}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="14 8"/><path d="M0 0l-13 -8l4 8l-4 8z" fill="${color}" stroke="#1a130a" stroke-width="1.4" transform="translate(${n1(b.x)} ${n1(b.y)}) rotate(${n1(ang)})"/></g>`; };

/* ---------- the scene ---------- */
/** scene = { terrain, era, defenderEra, wall (0-100, null without walls), opened, works: [{ id, tier, state }], engines: [unit ids],
 *            troops: [{ id, role }], garrison: [{ id, role }], storming, selected, art: { city, camp, mine, fort }, animate } */
export function siegeSceneSvg(scene, g) {
  const { W, H, cx, x0, y0, cw, ch, foot, L } = g, u = cw / 340, no = eraNo(scene.defenderEra), ctx = { animate: !!scene.animate, art: scene.art || {}, snow: scene.terrain === 'arctic' };
  const items = [], add = (y, s) => items.push({ y, s }), city = scene.art?.city, wall = scene.wall, built = new Map(scene.works.filter(w => w.state === 'built').map(w => [w.id, w.tier]));
  // the city, its fortifications and what the bombardment has done to them
  add(0, `<ellipse cx="${n1(cx)}" cy="${n1(y0 + ch * 0.6)}" rx="${n1(cw * 0.6)}" ry="${n1(ch * 0.5)}" fill="url(#sg-shade)" opacity=".6"/>` + (city ? `<image href="${city.href}" x="${n1(x0)}" y="${n1(y0)}" width="${n1(cw)}" height="${n1(ch)}" preserveAspectRatio="none" mask="url(#sg-feather)"/>` : ''));
  if (wall != null && no >= 5) {   // cities of the later ages have no ring wall: a belt of posts guards the edge of town
    for (let i = 0; i <= 12; i++) { const k = 0.05 + i * 0.075, y = foot(k) + 7 * u; add(y, pic(FW.sand.href, x0 + cw * k, y + 4 * u, 46 * u, 19 * u, k > 0.5 ? `transform="matrix(-1 0 0 1 ${n1(2 * (x0 + cw * k))} 0)"` : '')); }
    for (const k of [0.1, 0.24, 0.5, 0.76, 0.9]) if (!(k === 0.24 && wall <= 0)) { const y = foot(k) + 12 * u; add(y + 1, art(FW.bunker, x0 + cw * k, y + 4 * u, 50 * u)); }
  }
  if (wall != null && no === 7 && wall > 0) add(900, `<ellipse cx="${n1(cx)}" cy="${n1(y0 + ch * 0.56)}" rx="${n1(cw * 0.57)}" ry="${n1(ch * 0.6)}" fill="url(#sg-dome)" stroke="#8fe9ff" stroke-width="1.6" opacity="${n1(0.25 + wall / 160)}"/>`);
  if (wall != null && wall < 100) {
    const gone = wall <= 0 && !scene.opened, size = (gone ? 92 : wall < 25 ? 64 : wall < 50 ? 50 : wall < 80 ? 36 : 24) * u;
    if (scene.opened) add(foot(0.5) + 2, `<circle cx="${n1(cx)}" cy="${n1(foot(0.5) - 10 * u)}" r="${n1(24 * u)}" fill="#ffd36b" opacity=".45"/>`);
    else { add(L.y + 2, `<ellipse cx="${n1(L.x)}" cy="${n1(L.y - size * 0.24)}" rx="${n1(size * 0.62)}" ry="${n1(size * 0.4)}" fill="#120d07" opacity="${gone ? 0.55 : 0.36}"/>` + pic(no >= 5 ? FW.crater.href : FW.breach.href, L.x, L.y + size * 0.26, size, size * 0.775)); }
    if (wall < 60 && !scene.opened) add(880, fx('fx_ship_damage_smoke', L.x - 6 * u, L.y - 4 * u, (gone ? 84 : 58) * u, ctx, { cycle: 5.4, t0: 0, t1: 0.98, still: 2 }));
  }
  // the garrison on the wall walk
  scene.garrison.slice(0, 6).forEach((q, i, all) => { const k = 0.36 + (all.length > 1 ? i / (all.length - 1) : 0.5) * 0.5; if (wall === 0 && Math.abs(k - 0.24) < 0.08) return; add(foot(k) + 1, mini(assetFor('land', scene.defenderEra, 'line', q.id, { unitRole: q.role }), x0 + cw * k, foot(k) - (no >= 5 ? -2 : 13) * u, 24 * u, { shadow: false, flip: k < 0.5 })); });
  // engines the besieging army brought with it
  if (!((built.get('breach') || 0) >= 3)) scene.engines.slice(0, 3).forEach((id, i) => {
    const x = g.breach.x + (i * 42 - 6) * u + (built.has('breach') ? 6 * u : 0), y = Math.min(H - 96, g.breach.y + (built.has('breach') ? 62 : 30) * u + i * 12 * u), c = 4.6 + i * 0.9; add(y, mini(assetFor('land', scene.era, 'artillery', id, { unitRole: 'siege' }), x, y, 60 * u, { loop: ctx.animate ? c : 0 }));
    if (wall > 0) add(1990, shot({ x: x + 18 * u, y: y - 34 * u }, { x: L.x + (i - 1) * 20 * u, y: L.y - 16 * u }, ctx, { cycle: c, t0: 0.66, t1: 0.86, rise: 110 }) + fx(no >= 5 ? 'fx_ground_explosion' : 'fx_masonry_hit', L.x + (i - 1) * 20 * u, L.y + 8 * u, 44 * u, ctx, { cycle: c, t0: 0.86, t1: 0.999, still: i ? 5 : 1 }));
  });
  // the works, ordered works and open sites
  for (const w of scene.works) {
    const pieces = WORK[w.id]?.(w.tier, g, { ...ctx, animate: ctx.animate && w.state === 'built', ghost: w.state !== 'built' }) || [], cls = w.state === 'built' ? '' : w.state === 'ordered' ? 'sg-rising' : `sg-ghost${scene.selected === w.id ? ' on' : ''}`;
    for (const p of pieces) add(p.y, cls ? `<g class="${cls}">${p.s}</g>` : p.s);
    if (w.state !== 'built') { const p = g[w.id], ring = w.id === 'ring' ? '' : `<ellipse cx="${n1(p.x)}" cy="${n1(p.y)}" rx="${n1(48 * u)}" ry="${n1(17 * u)}" fill="none" stroke="${w.state === 'ordered' ? '#ffd36b' : '#fff2cf'}" stroke-width="2" stroke-dasharray="6 6" opacity=".8"/>`; add(p.y - 60, ring); }
  }
  // the camp and the men drawn up before it
  const campW = Math.min(176, W * 0.32), C = g.camp; add(C.y, art(scene.art?.camp, C.x, C.y + 30, campW));
  const men = scene.troops.slice(0, 5), room = (W / 2 - campW / 2 - 12) / 2, step = clamp(room / 2.2, 24, 46);
  men.forEach((q, i) => { const side = i % 2 ? 1 : -1, slot = Math.floor(i / 2), bx = C.x + side * (campW / 2 + step * 0.8 + slot * step * 1.75), url = assetFor('land', scene.era, 'line', q.id, { unitRole: q.role }), up = scene.storming ? -26 : 0;
    if (bx > 14 && bx < W - 14) for (let j = 0; j < 4; j++) { const x = bx + (j % 2) * step * 0.62 - 8, y = C.y - 16 + Math.floor(j / 2) * 24 + j % 2 * 8 + up; add(y, mini(url, x, y, 40, { flip: side > 0 })); } });
  if (scene.storming) { const to = wall > 0 ? [g.R, g.G] : [scene.opened ? g.G : L]; to.forEach((p, i) => add(1995, arrow({ x: C.x + (i ? -1 : 1) * (wall > 0 ? 60 : 0), y: C.y - 60 }, { x: p.x, y: p.y + 18 }, '#ff7b5c', -20))); }
  const sel = scene.selected && g[scene.selected], ring = sel && scene.selected !== 'ring' ? `<ellipse cx="${n1(sel.x)}" cy="${n1(sel.y)}" rx="${n1(58 * u)}" ry="${n1(21 * u)}" fill="none" stroke="#ffe08a" stroke-width="3" class="sg-pick"/>` : '';
  items.sort((a, b) => a.y - b.y);
  return `<svg class="sg-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs>
<radialGradient id="sg-shade"><stop offset="0" stop-color="#0b0904" stop-opacity=".8"/><stop offset=".6" stop-color="#0b0904" stop-opacity=".45"/><stop offset="1" stop-color="#0b0904" stop-opacity="0"/></radialGradient>
<radialGradient id="sg-gas"><stop offset="0" stop-color="#d8d47e" stop-opacity=".9"/><stop offset="1" stop-color="#8f9a4a" stop-opacity="0"/></radialGradient>
<radialGradient id="sg-dome" cx=".5" cy=".42"><stop offset=".55" stop-color="#58cfff" stop-opacity=".05"/><stop offset=".9" stop-color="#58cfff" stop-opacity=".3"/><stop offset="1" stop-color="#a9f0ff" stop-opacity=".55"/></radialGradient>
<radialGradient id="sg-vignette" cy=".45" r=".75"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#050402" stop-opacity=".62"/></radialGradient>
<filter id="sg-soft"><feGaussianBlur stdDeviation="${n1(cw * 0.012)}"/></filter>
<mask id="sg-feather"><rect x="${n1(x0 + cw * 0.018)}" y="${n1(y0 - 4)}" width="${n1(cw * 0.964)}" height="${n1(ch * 0.985)}" rx="${n1(cw * 0.05)}" fill="#fff" filter="url(#sg-soft)"/></mask></defs>
<rect width="${W}" height="${H}" fill="#5d6a3c"/><image href="${CA}backgrounds/bg_terrain_${GROUND[scene.terrain] || 'plains'}.webp" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
${no >= 5 ? `<rect width="${W}" height="${H}" fill="#2c2a22" opacity=".22"/>` : ''}${ring}${items.map(i => i.s).join('')}<rect width="${W}" height="${H}" fill="url(#sg-vignette)" pointer-events="none"/></svg>`;
}
