/* Honor of Empires: RTK13-inspired massed army art, 8 eras × 6 peoples × 3 tiers.
 * One transparent WebP atlas of original four-soldier squads; cache complete formations.
 * Atlas columns: ancient, bronze, iron, medieval, renaissance, industrial, modern, future.
 * Atlas rows: woodland, mountain, plains, coastal, desert, arctic. Cell: 112 × 112. */
export const ARMY_ERAS = Object.freeze(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']);
export const ARMY_CULTURES = Object.freeze(['woodland','mountain','plains','coastal','desert','arctic']);
export const ARMY_ATLAS_PATH = './src/assets/map_armies/hoe-army-culture-atlas.webp';
const CELL = 112;
const layouts = [
  { width: 144, height: 112, squad: 64, rows: [1,2], stepX: 55, stepY: 32 },
  { width: 184, height: 144, squad: 62, rows: [3,3], stepX: 50, stepY: 40 },
  { width: 224, height: 168, squad: 58, rows: [3,4,3], stepX: 48, stepY: 37 }
];
export function formationPlan(era, culture, tier) {
  const e = ARMY_ERAS.indexOf(era === 'world_wars' ? 'industrial' : era);
  const c = ARMY_CULTURES.indexOf(culture);
  const t = tier === 2 ? 2 : tier === 1 ? 1 : 0;
  const l = layouts[t], positions = [];
  const startY = l.height - 4 - l.squad - (l.rows.length - 1) * l.stepY;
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
  // Paint rows from back to front. More troops, not inflated individual soldiers.
  for (const [x,y] of plan.positions) ctx.drawImage(atlas,plan.sx,plan.sy,CELL,CELL,x,y,plan.squad,plan.squad);
  // A compact identification standard above the formation; relation ring/count are supplied by map_view.
  const x=plan.width*0.5-8, y=5, flagW=33, flagH=22;
  ctx.lineCap='round';ctx.strokeStyle='#382a1b';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(x,y+2);ctx.lineTo(x,y+flagH+23);ctx.stroke();
  ctx.strokeStyle='#c5a46b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-.6,y+2);ctx.lineTo(x-.6,y+flagH+23);ctx.stroke();
  ctx.beginPath();ctx.moveTo(x,y+3);ctx.lineTo(x+flagW,y+5);ctx.lineTo(x+flagW-6,y+14);
  ctx.lineTo(x+flagW,y+flagH);ctx.lineTo(x,y+flagH-1);ctx.closePath();
  ctx.fillStyle=enemy?'#a93232':'#315c99';ctx.fill();ctx.strokeStyle='#d5bb7e';ctx.lineWidth=1.25;ctx.stroke();
  ctx.fillStyle='#ead39a';ctx.beginPath();ctx.moveTo(x+13,y+9);ctx.lineTo(x+17,y+14);ctx.lineTo(x+13,y+19);ctx.lineTo(x+9,y+14);ctx.closePath();ctx.fill();
  canvas.spriteKey=key;canvas.isRTK13Army=true;
  if(cache.size>=144) cache.delete(cache.keys().next().value);
  cache.set(key,canvas);return canvas;
}
