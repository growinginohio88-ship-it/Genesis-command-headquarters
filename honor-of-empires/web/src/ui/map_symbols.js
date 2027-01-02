/* Army, fleet and air symbols for the far map, where cities are dots and stars and no figure is drawn.
 * The frame says what it is (shield: army, disc: fleet, hexagon: aircraft), the metal says whose side it is on,
 * the field is the nation's colour, and the device inside belongs to the era. */
const RIMS = { player: ['#fff3c4', '#d9a93f', '#6f4c12'], ally: ['#d6ffe3', '#4fb87a', '#14502f'], enemy: ['#ffd0c8', '#e2473b', '#6d120f'], neutral: ['#f4f1ea', '#a8a79f', '#4a4a46'] };
const FRAMES = {
  land: 'M4 4.5 Q10 5.5 16 2.5 Q22 5.5 28 4.5 V15 C28 23 21.5 27.5 16 30 C10.5 27.5 4 23 4 15 Z',
  sea: 'M16 2.5 A13.5 13.5 0 1 1 15.99 2.5 Z',
  air: 'M16 2 L28.2 9 V23 L16 30 L3.8 23 V9 Z'
};
const SWORDS = 'M8 6.5 L10.6 7.2 L20.6 17.2 L22.2 15.6 L23.6 17 L21.8 18.8 L24.4 21.4 L22.9 22.9 L20.3 20.3 L18.5 22.1 L17.1 20.7 L18.7 19.1 L8.7 9.1 Z M24 6.5 L21.4 7.2 L11.4 17.2 L9.8 15.6 L8.4 17 L10.2 18.8 L7.6 21.4 L9.1 22.9 L11.7 20.3 L13.5 22.1 L14.9 20.7 L13.3 19.1 L23.3 9.1 Z';
const HELM = 'M9 12.5 C9 7 12 5.5 16 5.5 C20 5.5 23 7 23 12.5 V13.2 H17.1 V16 H23 V19.5 C21 22 18.5 23.4 16 24 C13.5 23.4 11 22 9 19.5 V16 H14.9 V13.2 H9 Z';
const GUN = 'M6.5 10.6 L22.6 6.6 L24 11 L15.4 13.9 A5 5 0 1 1 9 15.6 L7.6 15.6 Z M12.4 16.4 A1.9 1.9 0 1 0 12.5 16.4 Z M16.6 17.6 L24.5 20.8 L23.7 22.6 L16 20.4 Z';
const TANK = 'M11.5 9.5 H18.5 L19.4 11 H27 V12.7 H19.8 V14.4 H24.2 L26 17.2 L23.4 21.6 H8.6 L6 17.2 L7.8 14.4 H10.4 Z M10 17 A1.3 1.3 0 1 0 10.1 17 Z M14 17 A1.3 1.3 0 1 0 14.1 17 Z M18 17 A1.3 1.3 0 1 0 18.1 17 Z M22 17 A1.3 1.3 0 1 0 22.1 17 Z';
const WING = 'M16 5 L24.5 21.5 L16 17.4 L7.5 21.5 Z M16 19.6 L20 21.6 L16 25 L12 21.6 Z';
const GALLEY = 'M15.3 6 H16.7 V8 H22 Q24 12 22 16 H16.7 V17.6 H26 L23 23 H9.5 Q6.6 21 6 15.8 Q8 17.6 10 17.6 H15.3 V16 H10 Q12 12 10 8 H15.3 Z';
const SAILS = 'M15 6 V17 H7.5 Q13 13.5 15 6 Z M17 4.5 Q24.5 9.5 25 17 H17 Z M6 18.4 H26.4 Q25 22.6 22 24 H10.4 Q7 22.4 6 18.4 Z';
const WARSHIP = 'M14.6 6.5 H16.6 V9.4 H19 V12.6 H21.4 V14.4 H26 V15.8 H21.4 V17.4 H27.5 L24.4 22.6 H8 L4.8 17.4 H9.4 V15.4 H6 V14 H11.4 V12.6 H13 V9.4 H14.6 Z';
const ARK = 'M4.5 17.5 L12.5 14.6 L14.6 9.5 H18.4 L19.6 14 L27.6 16.4 L23.6 22.4 H9 Z';
const PLANE = 'M16 5 Q17.4 6.5 17.5 11.5 L26 17 V19 L17.5 16.6 L17.1 21 L19.8 23 V24.6 L16 23.6 L12.2 24.6 V23 L14.9 21 L14.5 16.6 L6 19 V17 L14.5 11.5 Q14.6 6.5 16 5 Z';
const LAND = [SWORDS, SWORDS, SWORDS, HELM, GUN, GUN, TANK, WING], SEA = [GALLEY, GALLEY, GALLEY, SAILS, SAILS, WARSHIP, WARSHIP, ARK];
/** The device on a symbol: its arm of service, drawn as that era knew it. */
export const symbolDevice = (kind, age) => kind === 'air' ? PLANE : (kind === 'sea' ? SEA : LAND)[Math.max(0, Math.min(7, age | 0))];
/** Width on screen: a little larger as the dots layer comes closer, always above a city's dot and below its name. */
export const symbolSize = zoom => Math.round(14 + Math.max(0, Math.min(4, (Number(zoom) || 0) - 3)));

export const MAX_SYMBOLS = 320;
const CACHE = new Map();
export const symbolCacheSize = () => CACHE.size;
function bake(kind, age, rel, field, size, dpr) {
  const key = [kind, age, rel, field[0], size, dpr].join('|'), hit = CACHE.get(key);
  if (hit) { CACHE.delete(key); CACHE.set(key, hit); return hit; }
  const c = document.createElement('canvas'), pad = 2, px = Math.ceil((size + pad * 2) * dpr); c.width = px; c.height = px;
  const g = c.getContext('2d'), frame = new Path2D(FRAMES[kind]), device = new Path2D(symbolDevice(kind, age)), rim = RIMS[rel] || RIMS.neutral;
  g.scale(px / (size + pad * 2), px / (size + pad * 2)); g.translate(pad, pad); g.scale(size / 32, size / 32); g.lineJoin = 'round';
  g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 2.2 * dpr; g.shadowOffsetY = 1.2 * dpr; g.strokeStyle = '#0d0a07'; g.lineWidth = 4.6; g.stroke(frame); g.restore();
  const body = g.createLinearGradient(7, 3, 24, 30); body.addColorStop(0, field[1]); body.addColorStop(.5, field[0]); body.addColorStop(1, field[2]);
  g.fillStyle = body; g.fill(frame);
  g.save(); g.clip(frame); const gloss = g.createLinearGradient(0, 2, 0, 17); gloss.addColorStop(0, 'rgba(255,255,255,.38)'); gloss.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gloss; g.beginPath(); g.ellipse(14, 4, 17, 12, -.2, 0, 7); g.fill(); g.restore();
  const metal = g.createLinearGradient(5, 2, 26, 30); rim.forEach((q, i) => metal.addColorStop(i / 2, q)); g.strokeStyle = metal; g.lineWidth = 2.6; g.stroke(frame);
  g.strokeStyle = 'rgba(12,9,6,.9)'; g.lineWidth = 2.6; g.stroke(device);
  const ivory = g.createLinearGradient(0, 6, 0, 24); ivory.addColorStop(0, '#fffdf4'); ivory.addColorStop(1, '#d9cba6'); g.fillStyle = ivory; g.fill(device, 'evenodd');
  CACHE.set(key, c); if (CACHE.size > MAX_SYMBOLS) CACHE.delete(CACHE.keys().next().value);
  return c;
}
/** One symbol centred on (x, y); `field` is the nation's colour as [plain, lit, shaded]. `count` shows several forces in one place. */
export function drawMapSymbol(ctx, x, y, { kind = 'land', age = 0, rel = 'neutral', field, size = 16, selected = false, count = 1 }) {
  const img = bake(kind, age, rel, field, size, Math.min(3, globalThis.devicePixelRatio || 1)), w = size + 4;
  ctx.save();
  if (selected) { ctx.shadowColor = '#fff0b0'; ctx.shadowBlur = 9; ctx.drawImage(img, x - w / 2, y - w / 2, w, w); }
  ctx.drawImage(img, x - w / 2, y - w / 2, w, w); ctx.shadowBlur = 0;
  if (count > 1) {
    const r = size * .27, cx = x + size * .42, cy = y + size * .36;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = '#15110c'; ctx.fill(); ctx.lineWidth = .9; ctx.strokeStyle = (RIMS[rel] || RIMS.neutral)[1]; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${(r * 1.6).toFixed(1)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(count > 9 ? '9+' : String(count), cx, cy + .3);
  }
  ctx.restore();
}
