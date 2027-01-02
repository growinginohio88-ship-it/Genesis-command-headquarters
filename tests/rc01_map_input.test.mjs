import test from 'node:test';
import assert from 'node:assert/strict';
import {MapView,geometry} from '../honor-of-empires/web/src/ui/map_view.js';
import {MAP_WIDTH} from '../honor-of-empires/web/src/data/active_map.js';
import {bindMapInput} from '../honor-of-empires/web/src/ui/map_input.js';
function fixture() {
 const handlers=new Map();let layouts=0,schedules=0,changes=0,taps=0,settles=0;
 const map={canvas:{style:{},setPointerCapture(){},addEventListener:(n,f)=>handlers.set(n,f),removeEventListener:(n,f)=>{if(handlers.get(n)===f)handlers.delete(n);}},
 host:{getBoundingClientRect:()=>{layouts++;return {left:10,top:20};}},cam:{x:100,y:200,z:1},
 scale:()=>2,tilt:()=>0,clamp(){},moveByHand(){changes++;},scheduleFrame(){schedules++;},settle(){settles++;},handleTap(){taps++;},
 zoomAround(x,y,z){changes++;this.anchor={x,y};this.cam.z=z;}};
 const input=bindMapInput(map);
 const event=(type,id,x,y)=>handlers.get(type)?.({pointerId:id,clientX:x,clientY:y,preventDefault(){},deltaY:-10});
 return {map,input,event,handlers,counts:()=>({layouts,schedules,changes,taps,settles})};
}
test('200 drag events become one camera update with the exact final position',()=>{
 const f=fixture();f.event('pointerdown',1,40,60);
 for(let i=1;i<=200;i++)f.event('pointermove',1,40+i,60+i/2);
 assert.equal(f.counts().changes,0);assert.equal(f.counts().schedules,1);
 f.input.flush();assert.deepEqual(f.map.cam,{x:0,y:150,z:1});
 assert.equal(f.counts().changes,1);assert.equal(f.counts().layouts,0);
});
test('pinch bursts perform one layout read and one anchored zoom before each paint',()=>{
 const f=fixture();f.event('pointerdown',1,100,100);f.event('pointerdown',2,300,100);
 for(let i=1;i<=200;i++){f.event('pointermove',1,100-i/10,100);f.event('pointermove',2,300+i/10,100);}
 f.input.flush();assert.equal(f.map.cam.z,1.2);assert.deepEqual(f.map.anchor,{x:190,y:80});
 assert.equal(f.counts().layouts,1);assert.equal(f.counts().changes,1);
});
test('release flushes movement before deciding taps and keeps a return-to-origin drag from clicking',()=>{
 const f=fixture();f.event('pointerdown',1,100,100);f.event('pointermove',1,140,100);f.event('pointerup',1,150,100);
 assert.equal(f.map.cam.x,75);assert.equal(f.counts().taps,0);
 f.input.flush();assert.equal(f.counts().changes,1);
 f.event('pointerdown',1,100,100);f.event('pointermove',1,120,100);f.event('pointermove',1,100,100);f.event('pointerup',1,100,100);
 assert.equal(f.counts().taps,0);
 f.event('pointerdown',1,100,100);f.event('pointerup',1,101,100);assert.equal(f.counts().taps,1);
});
test('lifting one finger after a pinch permits continuous drag without a camera jump',()=>{
 const f=fixture();f.event('pointerdown',1,100,100);f.event('pointerdown',2,300,100);
 f.event('pointermove',2,340,100);f.event('pointerup',2,340,100);assert.equal(f.map.cam.z,1.2);
 f.event('pointermove',1,120,100);f.input.flush();assert.equal(f.map.cam.x,90);
 f.event('pointerup',1,120,100);assert.equal(f.counts().taps,0);
});
test('pointer cancellation and lost capture never create a tap or leave frozen input',()=>{
 for(const kind of ['pointercancel','lostpointercapture']){
  const f=fixture();f.event('pointerdown',1,100,100);f.event('pointerdown',2,300,100);f.event(kind,2,300,100);
  f.event('pointermove',1,120,100);f.input.flush();assert.equal(f.map.cam.x,90);
  f.event('pointerup',1,120,100);assert.equal(f.counts().taps,0);
  f.event('pointerdown',3,100,100);f.event('pointerup',3,100,100);assert.equal(f.counts().taps,1);
 }
});
test('destroy removes every handler and drops queued work',()=>{
 const f=fixture();f.event('pointerdown',1,100,100);f.event('pointermove',1,160,100);
 f.input.destroy();f.input.flush();assert.equal(f.handlers.size,0);
 assert.deepEqual(f.map.cam,{x:100,y:200,z:1});assert.equal(f.counts().changes,0);
});

function armyView(){
 const v=Object.create(MapView.prototype),tid=geometry.list[0].id;
 const st={turn:0,playerCivilizationId:'p',civilizations:{p:{isPlayer:true},q:{}},territories:{[tid]:{owner:'p'},enemy:{owner:'q'}},cities:{},
  armies:{a:{id:'a',owner:'p',territoryId:tid,units:{militia:2}},b:{id:'b',owner:'p',territoryId:tid,units:{militia:3}},c:{id:'c',owner:'q',territoryId:'enemy',units:{militia:4}}}};
 Object.assign(v,{state:st,visSet:null,flagCache:new Map(),lastTurn:0,fxOn:()=>false,takeShots(){},bornPlans(){},invalidate(){}});
 return {v,st,tid};
}
test('army grouping and totals are reused across camera frames and refreshed by same-object state updates',()=>{
 const {v,st,tid}=armyView(),first=v.armyGroups();
 assert.equal(first.totals.get('a'),2);assert.equal(first.places.get(tid).values().next().value.list.length,2);
 for(let i=0;i<100;i++)assert.equal(v.armyGroups(),first);
 assert.equal(v.armyGroupBuilds,1);
 st.armies.a.units.militia=5;v.setState(st);const next=v.armyGroups();
 assert.notEqual(next,first);assert.equal(next.totals.get('a'),5);assert.equal(v.armyGroupBuilds,2);
});
test('fog and marching membership invalidate grouping while marching positions remain live',()=>{
 const {v,tid}=armyView();assert.equal(v.armyGroups().totals.has('c'),true);
 v.setIntelligence({visible:[],explored:[]});assert.equal(v.armyGroups().totals.has('c'),false);
 v.marchAnimations=new Map([['a',{}]]);let groups=v.armyGroups();
 assert.equal(groups.places.get(tid).size,2);
 const moving=groups.places.get(tid).get('m|a');assert.equal(moving.marchingId,'a');
 v.marchAnimations.delete('a');groups=v.armyGroups();assert.equal(groups.places.get(tid).size,1);
});
test('unit camera uses rendered stacked sprite coordinates, map wrap, and the dimensions of the painted frame',()=>{
 const {v,tid}=armyView();
 v.marchPosition=()=>null;v.W=915;v.H=412;
 v.drawn={x:MAP_WIDTH-2,y:100,s:2,W:800,H:400,ox:20,oy:30};
 v.badges=[{armyId:'b',stack:['b','a'],territoryId:tid,x:430,y:250}];
 assert.deepEqual(v.armyMapPoint('a'),{x:3,y:110});
 v.marchPosition=()=>({x:55,y:66});assert.deepEqual(v.armyMapPoint('a'),{x:55,y:66});
 assert.equal(v.armyMapPoint('missing'),null);
 v.marchPosition=()=>null;v.badges[0].territoryId='stale';
 const g=geometry.byId.get(tid);assert.deepEqual(v.armyMapPoint('a'),{x:g.lx,y:g.ly});
});
test('unit lookup finishes at its sprite and camera cancellation stops queued animation callbacks',()=>{
 const priorDocument=globalThis.document,priorRAF=globalThis.requestAnimationFrame;
 const callbacks=[];
 globalThis.document={body:{classList:{contains:()=>false}}};
 globalThis.requestAnimationFrame=fn=>{callbacks.push(fn);return callbacks.length;};
 try{
  const {v,tid}=armyView();v.cam={x:900,y:300,z:5};v.W=100;v.H=100;v.dead=false;v.marchPosition=()=>null;v.clamp=()=>{};
  v.drawn={x:900,y:300,s:2,W:100,H:100,ox:0,oy:0};v.badges=[{armyId:'a',territoryId:tid,x:90,y:70}];
  v.invalidate=()=>{v.drawn={...v.drawn,x:v.cam.x,y:v.cam.y};v.badges[0].x=50+(920-v.cam.x)*2;v.badges[0].y=50+(310-v.cam.y)*2;};
  v.animateToArmy('a',6,10);
  let calls=0;while(callbacks.length){callbacks.shift()(performance.now()+1000);assert.ok(++calls<8);}
  assert.deepEqual(v.cam,{x:920,y:310,z:6});
  const before={...v.cam};v.animateToArmy('a',10,10);v.cancelCameraAnimation();
  while(callbacks.length)callbacks.shift()(performance.now()+1000);
  assert.deepEqual(v.cam,before);
  v.animateToArmy('a',10,10);v.dead=true;
  while(callbacks.length)callbacks.shift()(performance.now()+1000);
  assert.deepEqual(v.cam,before);
 }finally{
  if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
  if(priorRAF===undefined)delete globalThis.requestAnimationFrame;else globalThis.requestAnimationFrame=priorRAF;
 }
});

test('land clipping reuses identical geometry and allocates transforms only for nonzero world wraps',()=>{
 const previousPath=globalThis.Path2D,previousMatrix=globalThis.DOMMatrix;
 let matrices=0,paths=0;
 globalThis.Path2D=class{constructor(){paths++;this.parts=[];}addPath(path,transform){this.parts.push({path,offset:transform?.offset??0});}};
 globalThis.DOMMatrix=class{constructor(){matrices++;}translate(x){this.offset=x;return this;}};
 try{
  const v=Object.create(MapView.prototype),a={path:'a'},b={path:'b'},vis=[a,b];
  const first=v.landInView(vis,[0]);assert.equal(paths,1);assert.equal(matrices,0);
  assert.deepEqual(first.parts,[{path:'a',offset:0},{path:'b',offset:0}]);
  for(let i=0;i<100;i++)assert.equal(v.landInView([a,b],[0]),first);
  assert.equal(paths,1);assert.equal(v.landPathBuilds,1);
  const wrapped=v.landInView(vis,[0,MAP_WIDTH]);assert.notEqual(wrapped,first);assert.equal(matrices,1);
  assert.deepEqual(wrapped.parts,[{path:'a',offset:0},{path:'a',offset:MAP_WIDTH},{path:'b',offset:0},{path:'b',offset:MAP_WIDTH}]);
  const changed=v.landInView([a],[0,MAP_WIDTH]);assert.notEqual(changed,wrapped);
  assert.equal(v.landPathCache.vis.length,1);assert.equal(v.landPathBuilds,3);
 }finally{
  if(previousPath===undefined)delete globalThis.Path2D;else globalThis.Path2D=previousPath;
  if(previousMatrix===undefined)delete globalThis.DOMMatrix;else globalThis.DOMMatrix=previousMatrix;
 }
});

import {terrainGestureScale,paintedPickPoint,flatScreenPoint} from '../honor-of-empires/web/src/ui/map_view.js';
test('slow gestures alone budget terrain pixels; settled map resolution is unchanged',()=>{
 for(const [w,h] of [[915,412],[1100,600],[1600,900],[412,915]]){
  for(const base of [.6,1,1.5]){const r=terrainGestureScale(base,w,h,true);assert.ok(r<=base&&r<=.5);assert.ok(w*h*r*r<=140001);assert.equal(terrainGestureScale(base,w,h,false),base);}
 }
});
test('pick coordinates follow displayed gliding map rather than newer unpainted target camera',()=>{
 const d={x:900,y:300,s:2,W:800,H:400,ox:80,oy:70,tilt:0},glide={dx:30,dy:-24,k:1.25};
 const p=paintedPickPoint(d,glide,400+30+1.25*50,200-24+1.25*20);
 assert.deepEqual(p.flat,{x:530,y:290});assert.deepEqual(p.world,{x:925,y:310});assert.equal(p.scale,2.5);
 assert.deepEqual(paintedPickPoint(d,null,450,220).world,p.world);
});
test('fog and occupation geometry is bounded and invalidated on knowledge updates',()=>{
 const prev=globalThis.Path2D;globalThis.Path2D=class{constructor(){this.parts=[];}addPath(p){this.parts.push(p)}};
 try{const {v,st}=armyView();const vis=[{id:'enemy',path:'e'}];v.setIntelligence({visible:[],explored:[]});let paths=v.fogPaths(vis,[0]);assert.deepEqual(paths.dark.parts,['e']);assert.equal(v.fogPaths(vis,[0]),paths);v.setIntelligence({visible:[],explored:['enemy']});paths=v.fogPaths(vis,[0]);assert.equal(paths.dark,null);assert.deepEqual(paths.dim.parts,['e']);st.diplomacy={'p|q':{status:'war'}};st.armies.a.territoryId='enemy';v.setState(st);const occupied=v.occupiedTerritories();assert.equal(occupied.get('enemy'),'p');assert.equal(v.occupiedTerritories(),occupied);st.diplomacy['p|q'].status='peace';v.setState(st);assert.equal(v.occupiedTerritories().size,0);}finally{if(prev===undefined)delete globalThis.Path2D;else globalThis.Path2D=prev;}
});
