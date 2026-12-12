import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enterExile,viableColonies,validateReturn,returnCost,applyReturn,advanceExiles,restoreFromExile,returnTargets,RETURN_EVENT_TITLES} from '../honor-of-empires/web/src/sim/exile.js';
import {UNIT_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {eventStillSrc} from '../honor-of-empires/web/src/ui/event_art.js';
import {applyOrder,validateOrder} from '../honor-of-empires/web/src/sim/orders.js';
import {MAP} from '../honor-of-empires/web/src/sim/world.js';
import {Session,previewWorld,encodeSession} from '../honor-of-empires/web/src/sim/session.js';
import {decodeStoredSave} from '../honor-of-empires/web/src/sim/save_codec.js';
import {capture} from '../honor-of-empires/web/src/sim/systems.js';
import {realmYield,manpowerFactorForCiv} from '../honor-of-empires/web/src/sim/effects.js';
import {BALANCE} from '../honor-of-empires/web/src/data/rules.js';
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

test('real campaign final territorial capture preserves the exiled player, save/load and turn progression',async()=>{
 const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Off',startingResources:'Standard',startEra:'future',people:'Woodland People',seed:97528};
 const pv=previewWorld(settings);let session=Session.newGame({settings,people:settings.people,playerName:'Return acceptance',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
 const id=session.playerId;
 // Controlled fixture: create the lost-Earth state through the production capture handler,
 // not an artificial grant of terrestrial ownership or a claim of a played campaign.
 const result=session.commitImmediate(s=>{
   const rival=Object.values(s.civilizations).find(c=>c.alive&&!c.isPlayer&&!c.isTribe);
   assert.ok(rival);
   s.space??={};s.space[id]={colonies:[{body:'moon',level:3,arriveTurn:0,launchTurn:0,units:{}}],done:[]};
   s.diplomacy[[id,rival.id].sort().join('|')]={status:'war',opinion:-70,since:s.turn};
   for(const t of Object.values(s.territories).filter(t=>t.owner===id))capture(s,t,rival.id,'occupy');
   return {ok:true};
 });
 assert.equal(result.ok,true);
 assert.equal(session.state.civilizations[id].alive,true);
 assert.equal(session.state.civilizations[id].capitalId,null);
 assert.equal(session.state.civilizations[id].exile.capitalBody,'moon');
 assert.equal(Object.values(session.state.territories).filter(t=>t.owner===id).length,0);
 const y=realmYield(session.state,id);assert.ok(y.pop>0&&y.manpower>0);
 assert.ok(y.manpowerPop*BALANCE.manpowerCapShare*manpowerFactorForCiv(session.state,id)>=3,'colony can accumulate manpower for real ODST unit');
 const loaded=Session.fromEnvelope(decodeStoredSave(encodeSession(session).text));assert.ok(loaded.session,loaded.error);session=loaded.session;
 assert.equal(session.state.civilizations[id].exile.capitalBody,'moon');
 const advanced=await session.endTurn();assert.equal(advanced.advanced,true,advanced.reason);
 assert.equal(session.state.civilizations[id].alive,true);
 assert.equal(session.state.civilizations[id].exile.capitalBody,'moon');
});

test('return list retains homeland and surfaces accessible landings beyond the original twelve',()=>{
 const s=fixture();
 const ids=MAP.ids.filter(id=>id!==tid).slice(0,16).sort((a,b)=>String(a).localeCompare(String(b)));
 s.civilizations.w={id:'w',alive:true,eraId:'future'};
 s.diplomacy['c|w']={status:'war'};
 s.research.e.known=['orbital_mechanics','starfighters'];
 s.space.e={colonies:[{body:'moon',level:3,arriveTurn:0,units:{starfighter_wing:100}}],done:[]};
 s.claims={c:{}};
 for(const [i,id] of ids.entries()){
   s.territories[id]={id,owner:i===ids.length-1?'w':'e',pop:1};
   s.claims.c[id]={since:1};
 }
 assert.equal(enterExile(s,pid,tid),true);
 const targets=returnTargets(s,pid);
 assert.equal(targets[0].id,tid);
 assert.equal(targets[1].id,ids.at(-1));
 assert.equal(targets.length,12);
});

test('exile AI continues legal research after losing its final Earth territory',async()=>{
 const {planExileOrders}=await import('../honor-of-empires/web/src/sim/ai.js');
 const s=fixture();s.research.c.known=s.research.c.known.filter(t=>t!=='orbital_logistics');
 s.research.c.current=null;
 assert.equal(enterExile(s,pid,tid),true);
 const orders=planExileOrders(s,pid,s.turn,[]);
 const research=orders.find(o=>o.type==='research');
 assert.equal(research?.techId,'orbital_logistics');
 assert.equal(validateOrder(research,s,[]),true);
 assert.ok(!orders.some(o=>o.type==='rte_authorize'));
});

test('landing against intact walls begins a siege rather than a forced storm',()=>{
 const s=fixture();s.cities[tid].walls=3;s.cities[tid].wallHp=100;
 enterExile(s,pid,tid);const ex=s.civilizations.c.exile;
 Object.assign(ex,{stage:'transit',originBody:'moon',targetId:tid,targetOwner:'e',arriveTurn:s.turn+1,units:{odst_troopers:2},hp:{odst_troopers:1},xp:{}});
 tick(s);
 assert.equal(s.civilizations.c.exile.stage,'landed');
 assert.equal(s.armies.expedition.order.stance,'attack');
 assert.equal(s.armies.expedition.order.assault,false);
 assert.equal(s.territories[tid].owner,'e','normal combat is still required');
});
test('idle landed AI expedition proposes a legal evacuation instead of remaining stuck',async()=>{
 const {planExileOrders}=await import('../honor-of-empires/web/src/sim/ai.js');
 const s=fixture();s.civilizations.c.isPlayer=false;enterExile(s,pid,tid);
 const ex=s.civilizations.c.exile;Object.assign(ex,{stage:'landed',targetId:tid,targetOwner:'e',originBody:'moon',armyId:'expedition'});
 s.armies.expedition={id:'expedition',owner:pid,territoryId:tid,units:{odst_troopers:2},hp:{odst_troopers:1},order:null};
 const orders=planExileOrders(s,pid,s.turn,[]);
 const withdrawal=orders.find(o=>o.type==='rte_withdraw');
 assert.ok(withdrawal);assert.equal(validateOrder(withdrawal,s,[]),true);
});
