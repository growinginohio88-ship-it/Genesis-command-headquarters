import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CITY_DOT_ZOOM,CITY_MODEL_ZOOM,CITY_MAX_WIDTH,spriteZoomFactor,CITY_ERAS,CITY_CULTURES,cityMiniatureWidth,layoutCityMarkers,citySpriteBounds,cityDotRadius} from '../../honor-of-empires/web/src/ui/city_visuals.js';
const c=(id,x,y,opts={})=>({id,x,y,width:30,height:30,hasArt:true,level:2,...opts});
test('all 48 city bases exist in a bounded WebP atlas',()=>{
 assert.equal(CITY_ERAS.length*CITY_CULTURES.length,48);
 const b=readFileSync(new URL('../../honor-of-empires/web/src/assets/map_sprites/hoe-city-culture-atlas.webp',import.meta.url));
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length<600000);
});
test('zoom never changes city anchor and width is capped',()=>{
 for(const level of [1,3,5])for(const z of [1,2,3.2,5,10,20]) {
   const w=cityMiniatureWidth(level,z,300);assert.ok(w<=CITY_MAX_WIDTH*spriteZoomFactor(z));assert.ok(w<=300*.72);
   const result=layoutCityMarkers([c('a',77,99,{width:w,height:w})],z).get('a');
   assert.equal(result.x,77);assert.equal(result.y,99);assert.equal(result.mode,z<CITY_DOT_ZOOM?'hidden':z<CITY_MODEL_ZOOM?'dot':'sprite');
 }
});
test('overcrowded or tiny cities switch to anchored dots instead of being moved or hidden',()=>{
 const a=c('a',50,50),b=c('b',54,50,{cap:true}),d=c('d',120,50,{width:10,height:10});
 const result=layoutCityMarkers([a,b,d],CITY_MODEL_ZOOM);
 for(const x of [a,b,d]){const m=result.get(x.id);assert.equal(m.mode,'dot');assert.equal(m.x,x.x);assert.equal(m.y,x.y);}
 assert.equal(layoutCityMarkers([a,c('b',100,50)],CITY_MODEL_ZOOM).get('a').mode,'sprite');
 assert.ok(cityDotRadius(true)>cityDotRadius(false));
});
test('footprints do not overlap and loading fallback is a dot',()=>{
 const a=c('a',50,50,{cap:true}),b=c('b',50,76),d=c('d',200,50,{hasArt:false});
 const r=layoutCityMarkers([a,b,d],CITY_MODEL_ZOOM);
 assert.equal(r.get('a').mode,'sprite');assert.equal(r.get('b').mode,'dot');assert.equal(r.get('d').mode,'dot');
 const bounds=citySpriteBounds(50,50,30,30);assert.equal(bounds.left,35);assert.equal(bounds.right,65);assert.ok(bounds.top<50&&bounds.bottom>50);
});
