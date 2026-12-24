/* Anchored semi-3D city miniatures and compact strategic dots. */
export const CITY_ATLAS_PATH = './src/assets/map_sprites/hoe-city-culture-atlas.webp';
export const CITY_ERAS = ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
export const CITY_CULTURES = ['woodland','mountain','plains','coastal','desert','arctic'];
export const CITY_CELL=128, CITY_DOT_ZOOM=3.2, CITY_MODEL_ZOOM=7, CITY_MIN_WIDTH=17, CITY_MAX_WIDTH=44;
export const CITY_ANCHOR_Y=.84;
/** Ground line for legacy miniature cast shadows. Phase 8 uses its own sprite anchor. */
export const CITY_SHADOW_GROUND=.80;
export { setSpriteDepthMode as setCityDepthMode, spriteDepthMode as cityDepthMode, setSpriteSun as setCitySun } from './sprite_depth.js';
const cuts=new Map();
export function cutCitySprite(atlas,era,culture) {
  if(!atlas || (atlas.naturalWidth||atlas.width)!==1024 || (atlas.naturalHeight||atlas.height)!==768) return null;
  const e=Math.max(0,CITY_ERAS.indexOf(era==='world_wars'?'industrial':era));
  const ci=CITY_CULTURES.indexOf(culture),c=ci<0?2:ci,key=`city-miniature|${e}|${c}`;
  if(cuts.has(key)) return cuts.get(key);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=CITY_CELL;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.drawImage(atlas,e*CITY_CELL,c*CITY_CELL,CITY_CELL,CITY_CELL,0,0,CITY_CELL,CITY_CELL);
  canvas.spriteKey=key;cuts.set(key,canvas);return canvas;
}
// Tilt begins at 7×. Beyond that point grow in map units rather than capping
// every sprite at the same screen-pixel footprint as the terrain expands.
export const TILT_START_ZOOM=7;
export const spriteZoomFactor=zoom=>Math.max(1,(Number(zoom)||1)/TILT_START_ZOOM);
export function cityMiniatureWidth(level,zoom,landRadiusPx) {
  const lv=Math.max(1,Math.min(5,Number(level)||1)),factor=spriteZoomFactor(zoom);
  const desired=(20+lv*2+Math.max(0,Math.min(zoom,TILT_START_ZOOM)-CITY_MODEL_ZOOM)*2)*factor;
  return Math.max(0,Math.min(CITY_MAX_WIDTH*factor,desired,landRadiusPx*.72));
}
/** City dots grow a little as the map comes closer, so a town always reads as larger than the army beside it. */
export function cityDotRadius(capital=false,zoom=CITY_DOT_ZOOM) {return (capital?4:2.8)+Math.max(0,Math.min(1.2,((Number(zoom)||0)-CITY_DOT_ZOOM)*.6));}
export const CITY_DOT_COLORS=Object.freeze({player:'#fff7e6',ally:'#5f9dff',enemy:'#f05b55',neutral:'#c6c0af'});
export function citySpriteBounds(x,y,w,h,anchorY=CITY_ANCHOR_Y) {return {left:x-w/2,right:x+w/2,top:y-h*anchorY,bottom:y+h*(1-anchorY)};}
const overlap=(a,b,pad=2)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
/* Never relocate markers to resolve a collision. Reserve every city's actual anchor, then
 * admit non-overlapping miniature footprints in deterministic capital/level priority. */
export function layoutCityMarkers(cities,zoom) {
  const result=new Map(),accepted=[];
  const order=[...cities].sort((a,b)=>Number(!!b.cap)-Number(!!a.cap)||(b.level||1)-(a.level||1)||String(a.id).localeCompare(String(b.id)));
  for(const c of order) {
    const dot=cityDotRadius(c.cap,zoom),w=c.width||0,h=c.height||0;
    const bounds=citySpriteBounds(c.x,c.y,w,h,c.anchorY);
    const clearAnchors=()=>!order.some(o=>o.id!==c.id&&overlap(bounds,{left:o.x-cityDotRadius(o.cap),right:o.x+cityDotRadius(o.cap),top:o.y-cityDotRadius(o.cap),bottom:o.y+cityDotRadius(o.cap)},2));
    const model=zoom>=CITY_MODEL_ZOOM&&c.hasArt&&w>=CITY_MIN_WIDTH&&h>0&&clearAnchors()&&!accepted.some(b=>overlap(bounds,b,3));
    const mode=zoom<CITY_DOT_ZOOM?'hidden':model?'sprite':'dot';
    if(model)accepted.push(bounds);
    result.set(c.id,{x:c.x,y:c.y,mode,w,h,r:dot,bounds});
  }
  return result;
}
