import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const web=path.join(dir,'../honor-of-empires/web');
const code=fs.readFileSync(path.join(web,'src/ui/town_art.js'),'utf8');
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const seen=new Set();
for(const era of m.TOWN_ERAS)for(const culture of m.TOWN_CULTURES)for(let tier=1;tier<=3;tier++){
 const p=m.townSpritePath(era,culture,tier), file=path.basename(p);seen.add(file);
 assert.ok(fs.existsSync(path.join(web,'src/assets/map_sprites/towns',file)));const [x,y,w,h]=m.townCrop(p);assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=256&&y+h<=256);
}
assert.equal(seen.size,144);
for(const focus of Object.keys(m.FOCUS_ART)){const p=m.townBadgePath(focus);assert.ok(fs.existsSync(path.join(web,'src/assets/map_sprites/towns',path.basename(p))));seen.add(path.basename(p));}
for(const status of ['under_construction','burned_ruined'])for(const tier of [1,2,3])for(const med of [false,true]){const p=m.townOverlayPath(status,tier,med);assert.ok(fs.existsSync(path.join(web,'src/assets/map_sprites/towns',path.basename(p))));seen.add(path.basename(p));}
assert.equal(seen.size,159);assert.equal(m.townEra('world_wars'),'industrial');assert.equal(m.townEra('space'),'future');assert.equal(m.townCulture('slavic','woodland'),'woodland');assert.equal(m.townBadgePath('invalid'),null);
for(const z of [2.4,3.2,4.2,6,10])for(const parent of [16,24,40,70]){let w=[1,2,3].map(t=>m.townWidth(z,t,parent));assert.ok(w[0]<=w[1]&&w[1]<=w[2]&&w[2]<parent&&w[2]<=40);}
const source=fs.readFileSync(path.join(web,'src/ui/map_view.js'),'utf8');
const draw=source.slice(source.indexOf('  drawTowns(ctx, vis, s) {'),source.indexOf('  drawRoads(ctx, vis) {'));
const spriteCalls=[];const draws=[];const hits=[];
const townSites=()=>[{x:10,y:20,n:'A'},{x:70,y:80,n:'B'},{x:130,y:140,n:'C'},{x:190,y:200,n:'D'}];
const townArtImages=(owner,id,t,status,distant)=>{spriteCalls.push({owner,id,t,status,distant});return {base:{spriteKey:m.townSpritePath(owner?.eraId,'woodland',t.level)},badge:{},overlay:status?{}:null};};
const { isPhase8Sprite, townFootprint, SPRITE_STANDARDS } = await import('../honor-of-empires/web/src/ui/phase8_sprite_manifest.js');
const {spriteZoomFactor}=await import('../honor-of-empires/web/src/ui/city_visuals.js');
const make=Function('townSites','townArtImages','townWidth','townCrop','hsl','isPhase8Sprite','townFootprint','SPRITE_STANDARDS','spriteZoomFactor','cropSprite','drawDepthSprite','drawFooting','plainName',`return ({${draw}}).drawTowns;`);
const fn=make(townSites,townArtImages,m.townWidth,m.townCrop,x=>x,isPhase8Sprite,townFootprint,SPRITE_STANDARDS,spriteZoomFactor,()=>null,(c,...a)=>c.drawImage(...a),()=>{},x=>String(x||'').toLowerCase());
const ctx=new Proxy({drawImage(...a){draws.push(a)}},{get(t,k){return k in t?t[k]:()=>{};}});
const view={state:{playerCivilizationId:'a',territories:{one:{owner:'a'}},civilizations:{a:{eraId:'iron',color:'red'}},cities:{one:{level:4}},towns:{one:[{site:0,level:2,focus:'research'}]},townArtRuins:{one:{2:{level:1,ownerId:'a'}}}},pending:[{type:'found_town',territoryId:'one',site:1,focus:'farming'}],cam:{z:5},mode:'political',CW:400,CH:400,isVisible:()=>true,toScreenFlat:(x,y)=>({x,y}),cityWidth:()=>40,cityIconR:()=>15,hit:(...args)=>hits.push(args),queueLabel:()=>{}};
fn.call(view,ctx,[{id:'one'}],1);assert.equal(hits.length,4);assert.equal(spriteCalls.length,3);assert.deepEqual(spriteCalls.map(x=>x.status),[null,'under_construction','burned_ruined']);assert.ok(draws.some(x=>x.length===9));
view.isVisible=()=>false;fn.call(view,ctx,[{id:'one'}],1);assert.equal(hits.length,4);view.isVisible=()=>true;view.cam.z=1;fn.call(view,ctx,[{id:'one'}],1);assert.equal(hits.length,4);
// Exercise the packed Phase 8 route as well as the legacy fallback above.
const packedImage={spriteKey:'./src/assets/map_sprites/phase8/towns/iron_woodland_2.webp',naturalWidth:256,naturalHeight:192};
const packedDraw=make(townSites,()=>({base:packedImage,badge:null,overlay:null}),m.townWidth,m.townCrop,x=>x,isPhase8Sprite,townFootprint,SPRITE_STANDARDS,spriteZoomFactor,()=>null,(c,...a)=>c.drawImage(...a),()=>{},x=>String(x||'').toLowerCase());
view.cam.z=5;draws.length=0;hits.length=0;packedDraw.call(view,ctx,[{id:'one'}],1);
assert.equal(hits.length,4);assert.equal(draws.length,3);
const first=draws[0], expectedWidth=40*townFootprint(2), expectedHeight=expectedWidth*192/256;
assert.equal(first[0],packedImage);assert.deepEqual(first.slice(1,5),[0,0,256,192]);
assert.ok(Math.abs(first[5]-(10-expectedWidth/2))<1e-8);
assert.ok(Math.abs(first[6]-(20-expectedHeight*SPRITE_STANDARDS.anchorY))<1e-8);
assert.ok(Math.abs(first[7]-expectedWidth)<1e-8);
assert.ok(Math.abs(first[8]-expectedHeight)<1e-8);
console.log('PASS: 144 town paths, 15 badge/overlay paths, aliases, crop bounds, sizing, live/queued/ruined/open markers and fog/zoom guards.');
