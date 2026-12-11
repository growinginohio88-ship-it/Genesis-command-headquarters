import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld, encodeSession } from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave } from '../honor-of-empires/web/src/sim/save_codec.js';
import { validateOrder, applyOrder, orderCost } from '../honor-of-empires/web/src/sim/orders.js';
import { resolveColonyExpeditions, colonyExpeditionCandidates } from '../honor-of-empires/web/src/sim/future.js';
function fixture(){
 const settings={startEra:'future',difficulty:'Classic',aiDensity:'Low',placement:'Historical',nationSize:'Single',people:'Coastal People',seed:992};
 const p=previewWorld(settings),session=Session.newGame({settings,people:settings.people,playerName:'Space QA',homelandId:p.eligible[0],world:p.world,seed:p.seed});
 const s=structuredClone(session.state),id=session.playerId,enemy=Object.values(s.civilizations).find(c=>c.alive&&!c.isPlayer&&!c.isTribe).id;
 s.turn=10;s.resources[id].gold=20000;s.resources[id].stone=10000;
 s.research[id].known=[...new Set([...s.research[id].known,'orbital_mechanics','lunar_industry','fusion_drive','void_dreadnoughts','starfighters','terraforming','hyperspace_navigation'])];
 s.diplomacy[[id,enemy].sort().join('|')]={status:'war'};
 const col=(body,units={},level=3)=>({body,level,arriveTurn:1,units,hp:{void_dreadnought:.9},xp:{void_dreadnought:2}});
 s.space={[id]:{colonies:[col('moon',{void_dreadnought:3}),col('mars')],done:[]},[enemy]:{colonies:[col('venus',{},2)],done:[]}};
 return {s,id,enemy,session,from:s.space[id].colonies[0],to:s.space[id].colonies[1]};
}
const news=()=>{};
test('paid transfer removes real units, respects incoming capacity, arrives once, retains progression',()=>{
 const {s,id,from,to}=fixture();
 const o={orderId:'transfer',civId:id,type:'transfer_colony_force',bodyId:'moon',targetBodyId:'mars',targetCivId:id,unitId:'void_dreadnought',count:2};
 assert.equal(validateOrder(o,s,[]),true);
 assert.notEqual(validateOrder({...o,orderId:'duplicate'},s,[o]),true);
 const gold=s.resources[id].gold,cost=orderCost(s,o);applyOrder(s,o,{news});
 assert.equal(s.resources[id].gold,gold-cost.gold);assert.equal(from.units.void_dreadnought,1);assert.equal(to.units.void_dreadnought,undefined);
 const e=s.space[id].expeditions[0];assert.equal(e.count,2);
 assert.notEqual(validateOrder({...o,orderId:'again',count:1},s,[]),true);
 resolveColonyExpeditions(s,news);assert.equal(to.units.void_dreadnought,undefined);
 s.turn=e.arriveTurn-1;resolveColonyExpeditions(s,news);resolveColonyExpeditions(s,news);
 assert.equal(to.units.void_dreadnought,2);assert.equal(to.hp.void_dreadnought,.9);assert.equal(to.xp.void_dreadnought,2);assert.equal(s.space[id].expeditions.length,0);
});
test('actual war and arrived target required; capture transfers rather than duplicates ownership',()=>{
 const {s,id,enemy,from}=fixture();const o={orderId:'assault',civId:id,type:'assault_colony',bodyId:'moon',targetBodyId:'venus',targetCivId:enemy,unitId:'void_dreadnought',count:3};
 assert.ok(colonyExpeditionCandidates(s,id,from).some(p=>p.type==='assault_colony'));
 const rel=s.diplomacy[[id,enemy].sort().join('|')];rel.status='peace';assert.notEqual(validateOrder(o,s,[]),true);rel.status='war';
 assert.equal(validateOrder(o,s,[]),true);applyOrder(s,o,{news});
 assert.equal(from.units.void_dreadnought,undefined);
 const e=s.space[id].expeditions[0];s.turn=e.arriveTurn-1;resolveColonyExpeditions(s,news);
 assert.equal(s.space[enemy].colonies.some(c=>c.body==='venus'),false);
 const captured=s.space[id].colonies.find(c=>c.body==='venus');assert.ok(captured);assert.ok(captured.units.void_dreadnought<=3);assert.equal(captured.level,2);
 assert.equal(s.space[id].expeditions.length,0);
});
test('peace during flight safely returns craft without stealing a colony',()=>{
 const {s,id,enemy,from}=fixture();const o={orderId:'assault',civId:id,type:'assault_colony',bodyId:'moon',targetBodyId:'venus',targetCivId:enemy,unitId:'void_dreadnought',count:2};
 applyOrder(s,o,{news});const e=s.space[id].expeditions[0];s.diplomacy[[id,enemy].sort().join('|')].status='peace';
 s.turn=e.arriveTurn-1;resolveColonyExpeditions(s,news);assert.equal(e.returning,true);assert.ok(s.space[enemy].colonies.some(c=>c.body==='venus'));
 s.turn=e.arriveTurn-1;resolveColonyExpeditions(s,news);assert.equal(from.units.void_dreadnought,3);
});
test('strong shields defeat an underpowered raid without creating ownership',()=>{
 const {s,id,enemy}=fixture();s.space[enemy].colonies[0].defenseLevel=2;s.space[enemy].colonies[0].units={orbital_battlestation:2};
 const o={orderId:'assault',civId:id,type:'assault_colony',bodyId:'moon',targetBodyId:'venus',targetCivId:enemy,unitId:'void_dreadnought',count:1};
 assert.equal(validateOrder(o,s,[]),true);applyOrder(s,o,{news});s.turn=s.space[id].expeditions[0].arriveTurn-1;resolveColonyExpeditions(s,news);
 assert.ok(s.space[enemy].colonies.some(c=>c.body==='venus'));assert.equal(s.space[id].colonies.some(c=>c.body==='venus'),false);
 assert.equal(s.space[id].expeditions.length,0);
});
