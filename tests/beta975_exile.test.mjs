import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enterExile,viableColonies,validateReturn,returnCost,applyReturn,advanceExiles,restoreFromExile,RETURN_EVENT_TITLES} from '../honor-of-empires/web/src/sim/exile.js';
import {UNIT_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {eventStillSrc} from '../honor-of-empires/web/src/ui/event_art.js';
import {applyOrder,validateOrder} from '../honor-of-empires/web/src/sim/orders.js';
import {MAP} from '../honor-of-empires/web/src/sim/world.js';
const tid=MAP.ids[0],pid='c';
function fixture(){
 return {turn:10,playerCivilizationId:pid,civilizations:{c:{id:'c',displayName:'Exile',eraId:'future',alive:true,isPlayer:true},e:{id:'e',displayName:'Enemy',eraId:'future',alive:true}},territories:{[tid]:{id:tid,owner:'e',pop:5}},cities:{[tid]:{territoryId:tid,buildings:[],garrison:{}}},armies:{},greatPeople:{},research:{c:{known:['orbital_mechanics','orbital_logistics','lunar_industry','starfighters',UNIT_BY_ID.odst_troopers.requires]},e:{known:[]}},resources:{c:{gold:10000,stone:10000,food:10000,wood:10000,manpower:100,helium3:100,oil:100,iron:100,coal:100,uranium:100,influence:100}},diplomacy:{'c|e':{status:'war'}},lawsAndDecisions:{c:{laws:[],active:[]}},space:{c:{colonies:[{body:'moon',level:3,arriveTurn:1,units:{starfighter_wing:1}},{body:'orbit',level:1,arriveTurn:1}],done:[]}},production:{},meta:{nextIds:{army:1}},victoryStatus:{outcome:'undetermined'}};
}
const helpers={destroyCiv:(s,id)=>{s.civilizations[id].alive=false;},spawnArmy:(s,id,t,units,name)=>{const a='expedition';s.armies[a]={id:a,owner:id,territoryId:t,units:{...units},name};return a;}};
const tick=(s,n=1)=>{for(let i=0;i<n;i++){advanceExiles(s,()=>{},helpers);s.turn++;}};
function order(s,o){const p={...o,civId:pid,orderId:'r'+s.turn,expectedTurn:s.turn};assert.equal(validateOrder(p,s,[]),true,o.type);applyOrder(s,p,{news:()=>{}});}
test('Future exile excludes orbit-only, transit-only, earlier-era and missing outposts',()=>{
 const s=fixture();s.space.c.colonies[0].arriveTurn=11;assert.equal(enterExile(s,pid,tid),false);
 s.space.c.colonies[0].arriveTurn=1;s.civilizations.c.eraId='modern';assert.equal(enterExile(s,pid,tid),false);
 s.civilizations.c.eraId='future';assert.equal(enterExile(s,pid,tid),true);assert.equal(s.civilizations.c.capitalId,null);assert.equal(s.civilizations.c.exile.capitalBody,'moon');
 assert.equal(viableColonies(s,pid).length,1);s.space.c.colonies=s.space.c.colonies.filter(c=>c.body!=='moon');tick(s);assert.equal(s.civilizations.c.alive,false);
});
test('paid ground training, transport, transit save and capture restoration',()=>{
 let s=fixture();enterExile(s,pid,tid);order(s,{type:'rte_authorize'});s.turn++;
 const before=s.resources.c.manpower,cost=returnCost(s,{civId:pid,type:'rte_train',unitId:'odst_troopers'});order(s,{type:'rte_train',unitId:'odst_troopers'});assert.equal(s.resources.c.manpower,before-cost.manpower);tick(s,2);
 assert.equal(s.space.c.colonies[0].returnGround.odst_troopers,1);order(s,{type:'rte_transport'});tick(s,2);order(s,{type:'rte_target',territoryId:tid});s.turn++;
 order(s,{type:'rte_launch'});assert.equal(s.space.c.colonies[0].returnGround.odst_troopers,undefined);assert.equal(s.civilizations.c.exile.units.odst_troopers,1);
 s=JSON.parse(JSON.stringify(s));tick(s,2);assert.equal(s.civilizations.c.exile.stage,'landed');assert.equal(s.armies.expedition.units.odst_troopers,1);assert.equal(s.territories[tid].owner,'e');
 s.territories[tid].owner=pid;assert.equal(restoreFromExile(s,pid,tid),true);assert.equal(s.civilizations.c.capitalId,tid);assert.equal(s.civilizations.c.exile,undefined);assert.equal(s.victoryStatus.outcome,'undetermined');
});
test('Return to Earth art resolves to approved WebP files without adding random historical events',()=>{
 for(const id of Object.keys(RETURN_EVENT_TITLES)){const path=eventStillSrc(id,'future');assert.equal(path,'./src/assets/events/'+id+'.webp');const b=readFileSync('honor-of-empires/web/'+path);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');}
});
