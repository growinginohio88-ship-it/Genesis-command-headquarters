import assert from 'node:assert/strict';
import { SPRITE_STANDARDS, PHASE8_SPRITES, phase8SpritePath, cityFootprint, townFootprint, improvementFootprint } from '../../honor-of-empires/web/src/ui/phase8_sprite_manifest.js';
import { citySpriteBounds, layoutCityMarkers, CITY_MODEL_ZOOM, CITY_DOT_ZOOM } from '../../honor-of-empires/web/src/ui/city_visuals.js';
assert.equal(SPRITE_STANDARDS.anchorY,.90);
assert.equal(SPRITE_STANDARDS.anchorX,.50);
assert.deepEqual([1,2,3,4,5].map(n=>cityFootprint(n)),[1,1,1.15,1.30,1.50]);
assert.equal(cityFootprint(5,true),1.40);
assert.deepEqual([1,2,3].map(n=>townFootprint(n)),[.50,.55,.60]);
assert.equal(improvementFootprint('mine'),.35);
assert.equal(improvementFootprint('farm_early'),.45);
assert.equal(improvementFootprint('great_wonder'),1.625);
assert.equal(phase8SpritePath('city','ancient','woodland','missing'),null);
assert.deepEqual(citySpriteBounds(100,100,20,30,.90),{left:90,right:110,top:73,bottom:103});
const markers=layoutCityMarkers([{id:'a',x:100,y:100,width:20,height:30,hasArt:true,anchorY:.9,cap:true}],CITY_MODEL_ZOOM);
assert.equal(markers.get('a').mode,'sprite');
assert.equal(markers.get('a').bounds.top,73);
assert.equal(layoutCityMarkers([{id:'a',x:100,y:100,width:20,height:30,hasArt:true}],CITY_MODEL_ZOOM-.1).get('a').mode,'dot');
assert.equal(layoutCityMarkers([{id:'a',x:100,y:100,width:20,height:30,hasArt:true}],CITY_DOT_ZOOM-.1).get('a').mode,'hidden');
assert.equal(layoutCityMarkers([{id:'a',x:100,y:100,width:20,height:30,hasArt:true}],1).get('a').mode,'hidden');
console.log('Phase 8 sprite standards passed; registered assets:',Object.keys(PHASE8_SPRITES).length);

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PHASE8_PACKS,PHASE8_PACK_INDEX } from '../../honor-of-empires/web/src/ui/phase8_sprite_pack.js';
assert.equal(Object.keys(PHASE8_PACK_INDEX).length,415);
assert.equal(Object.keys(PHASE8_SPRITES).length,1248);
assert.equal(Object.keys(PHASE8_PACKS).length,7);
for(const path of Object.values(PHASE8_SPRITES))assert.ok(Object.hasOwn(PHASE8_PACK_INDEX,path),path);
for(const [pack,meta] of Object.entries(PHASE8_PACKS)){
 const bytes=readFileSync(new URL('../../honor-of-empires/web/src/assets/map_sprites/phase8/'+pack+'.bin',import.meta.url));
 assert.equal(bytes.length,meta.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256);
 let end=0;for(const [path,[p,offset,len]] of Object.entries(PHASE8_PACK_INDEX).filter(([,v])=>v[0]===pack).sort((a,b)=>a[1][1]-b[1][1])){
   assert.equal(offset,end,path);assert.equal(bytes.toString('ascii',offset,offset+4),'RIFF',path);assert.equal(bytes.toString('ascii',offset+8,offset+12),'WEBP',path);assert.equal(bytes.readUInt32LE(offset+4)+8,len,path);end=offset+len;
 }assert.equal(end,bytes.length);
}
for(const e of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'])for(const c of ['woodland','mountain','plains','coastal','desert','arctic']){
 for(const tier of [1,2,3,4,5,'capital'])assert.ok(phase8SpritePath('city',e,c,tier));
 for(const tier of [1,2,3])assert.ok(phase8SpritePath('town',e,c,tier));
}
console.log('All 415 packed WebPs and 1248 routes verified.');
