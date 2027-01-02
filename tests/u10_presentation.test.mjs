import test from 'node:test';
import assert from 'node:assert/strict';
import { batch8FrameRect,batch8FrameView,batch8Pose,batch8PoseViews,batch8Foot,token,cues } from '../honor-of-empires/web/src/lab/bc06_assets.js';
import { makeField } from '../honor-of-empires/web/src/ui/battle_field.js';
import { formationOf } from '../honor-of-empires/web/src/ui/field_formation.js';
import { outcomeSummary } from '../honor-of-empires/web/src/ui/battle_moments.js';
import { battleCueList } from '../honor-of-empires/web/src/ui/sfx.js';
import { PLAYLISTS } from '../honor-of-empires/web/src/ui/music.js';
test('four cells use native dimensions, including original 1024x256 and scaled legacy strips',()=>{
 for(const h of [96,128,256])for(let p=0;p<4;p++)assert.deepEqual(batch8FrameRect({naturalWidth:h*4,naturalHeight:h},p),[p*h,0,h,h]);
 assert.equal(batch8FrameRect({width:512,height:256}),null);
 assert.equal(batch8FrameView(3),'768 0 256 256');
});
test('production canvas actually crops whole source cells in land and naval fields',()=>{
 const old={Image:globalThis.Image,document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};let frame;const rects=[];
 globalThis.Image=class{constructor(){this.complete=true;this.naturalWidth=1024;this.naturalHeight=256;}};
 const ctx=new Proxy({drawImage(src,...args){if(src instanceof globalThis.Image&&args.length===8)rects.push(args.slice(0,4));},createRadialGradient(){return {addColorStop(){}}},measureText(){return {width:10}}},{get(o,k){return k in o?o[k]:()=>{};}});
 const canvas=()=>({clientWidth:800,clientHeight:320,getContext:()=>ctx});globalThis.document={createElement:canvas};globalThis.requestAnimationFrame=fn=>(frame=fn,1);globalThis.cancelAnimationFrame=()=>{};
 try{for(const naval of [false,true]){rects.length=0;const side={units:naval?{galley:4}:{warriors:4},tactic:'standard',color:'#998844',lost:0,era:'ancient'};const field=makeField(canvas(),{sides:[side,{...side}],winner:0,naval});frame(1000);field.stop();assert.ok(rects.length>=4);for(const r of rects)assert.ok([0,256,512,768].includes(r[0])&&r[1]===0&&r[2]===256&&r[3]===256,JSON.stringify(r));assert.equal(new Set(rects.map(r=>r[0])).size,4);}}
 finally{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});
test('healthy poses never show damage and no firing pose before contact',()=>{for(let i=0;i<200;i++){assert.equal(batch8Pose({seconds:i/30,offset:i%5}),0);assert.ok(batch8Pose({contact:true,seconds:i/30,offset:i%5})<3);}assert.equal(batch8Pose({damaged:true}),3);assert.doesNotMatch(batch8PoseViews('',false),/768/);assert.match(batch8PoseViews('',true),/768/);});
test('SVG follows shared coordinates and reduced motion preserves actual damage',()=>{const old=globalThis.matchMedia;try{globalThis.matchMedia=()=>({matches:true});const h=token('naval','ancient','ship','galley',{animate:true,damaged:true});assert.match(h,/viewBox="768 0 256 256"/);assert.doesNotMatch(h,/<animate|<set /);assert.match(h,/width="1024" height="256"/);}finally{if(old===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=old;}assert.notEqual(batch8Foot('/miniatures/naval/naval_galley.webp'),batch8Foot('/miniatures/naval/naval_ship_of_line.webp'));});
test('U08 formations use dedicated visual grammar',()=>{assert.equal(formationOf('chariot_charge').shape,'wedge');assert.equal(formationOf('combined_line').wear,'spears');assert.equal(formationOf('shield_screen').wear,'shields');});
test('actual outcomes keep zero and unknown casualties distinct',()=>{const r={attackerId:'a',defenderId:'b',winnerId:'a',att:{lost:0,killed:0},def:{deployed:100,remaining:82,captured:5}};const v=outcomeSummary(r,'a');assert.equal(v.title,'Victory');assert.equal(v.sides[0].lost,0);assert.equal(v.sides[1].lost,18);assert.equal(outcomeSummary({...r,def:{}},'b').sides[1].lost,null);assert.equal(outcomeSummary(r,'c').title,'Battle concluded');});
test('historical naval audio and zero-loss reports avoid inappropriate impact cues',()=>{assert.ok(cues('naval','ancient',false).some(x=>x[1]==='arrow_volley'));assert.ok(!cues('naval','ancient',false).some(x=>x[1]==='sail_cannon'));assert.ok(!battleCueList('modern',{domain:'air',att:{lost:0},def:{lost:0}}).some(x=>x[1]==='aircraft_hit'));assert.ok(battleCueList('modern',{domain:'air',att:{lost:0},def:{lost:1}}).some(x=>x[1]==='aircraft_hit'));});
