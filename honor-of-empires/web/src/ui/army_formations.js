/* Honor of Empires: RTK13-inspired massed army art, 8 eras × 6 peoples × 3 tiers.
 * One transparent WebP atlas of original four-soldier squads; cache complete formations.
 * Atlas columns: ancient, bronze, iron, medieval, renaissance, industrial, modern, future.
 * Atlas rows: woodland, mountain, plains, coastal, desert, arctic. Cell: 256 × 256. */
export const ARMY_ERAS = Object.freeze(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']);
export const ARMY_CULTURES = Object.freeze(['woodland','mountain','plains','coastal','desert','arctic']);
export const ARMY_ATLAS_PATH = './src/assets/map_armies/hoe-army-culture-atlas.webp';
const CELL = 256;
const layouts = [
  { width: 232, height: 232, squad: 216, rows: [1], stepX: 0, stepY: 0 },
  { width: 364, height: 248, squad: 208, rows: [2], stepX: 140, stepY: 0 },
  { width: 392, height: 328, squad: 204, rows: [1,2], stepX: 164, stepY: 100 }
];
/** On-screen width of an army or fleet at 7x zoom, by strength. A small town is 22 wide and a capital 31, so troops always
 *  read as smaller than the place they stand beside; both grow together as the map is brought closer. */
export const ARMY_WIDTHS = Object.freeze([17, 20, 23]), FLEET_WIDTHS = Object.freeze([19, 22, 25]);
export function armyMarkerWidth(tier, zoom, landRadiusPx = Infinity, naval = false) {
  const base = (naval ? FLEET_WIDTHS : ARMY_WIDTHS)[tier === 2 ? 2 : tier === 1 ? 1 : 0] * Math.max(1, (Number(zoom) || 1) / 7);
  return naval ? base : Math.min(base, Math.max(10, landRadiusPx * 0.6));
}
export function formationPlan(era, culture, tier) {
  const e = ARMY_ERAS.indexOf(era === 'world_wars' ? 'industrial' : era);
  const c = ARMY_CULTURES.indexOf(culture);
  const t = tier === 2 ? 2 : tier === 1 ? 1 : 0;
  const l = layouts[t], positions = [];
  const startY = l.height - 8 - l.squad - (l.rows.length - 1) * l.stepY;
  l.rows.forEach((count, row) => {
    const startX = (l.width - l.squad - (count - 1) * l.stepX) / 2;
    for (let col = 0; col < count; col++) positions.push([startX + col*l.stepX, startY+row*l.stepY]);
  });
  return { ...l, tier:t, sx:Math.max(0,e)*CELL, sy:(c<0?2:c)*CELL, positions };
}
const cache = new Map();
export function composeArmyFormation(atlas, era, culture, tier, relation = 'friendly') {
  if (!atlas || (atlas.naturalWidth || atlas.width) !== 8*CELL || (atlas.naturalHeight || atlas.height) !== 6*CELL) return null;
  const plan = formationPlan(era,culture,tier);
  const enemy = relation === 'enemy';
  const key = `mass-formation|${plan.sx}|${plan.sy}|${plan.tier}|${enemy?'enemy':'friendly'}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width=plan.width; canvas.height=plan.height;
  const ctx=canvas.getContext('2d'); if (!ctx) return null;
  ctx.imageSmoothingQuality='high';
  // Paint rows from back to front. The nation's own flag is added by the map, so the men carry no invented banner.
  // figures this small need more light and contrast than the full-size paintings
  ctx.filter='brightness(1.4) contrast(1.12) saturate(1.25)';
  for (const [x,y] of plan.positions) ctx.drawImage(atlas,plan.sx,plan.sy,CELL,CELL,x,y,plan.squad,plan.squad);
  ctx.filter='none';
  if('globalCompositeOperation' in ctx){ctx.globalCompositeOperation='source-atop';ctx.fillStyle='rgba(255,232,190,.17)';ctx.fillRect(0,0,plan.width,plan.height);ctx.globalCompositeOperation='source-over';}
  canvas.spriteKey=key;canvas.isRTK13Army=true;
  if(cache.size>=48) cache.delete(cache.keys().next().value);
  cache.set(key,canvas);return canvas;
}
