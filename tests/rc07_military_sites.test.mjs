import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { missilesOf, seriesOffer } from '../honor-of-empires/web/src/sim/bombardment.js';
import { arsenalOf } from '../honor-of-empires/web/src/sim/real_powers.js';
import { quoteFieldWork, buildFieldWork } from '../honor-of-empires/web/src/sim/field_works.js';
import { instantReason } from '../honor-of-empires/web/src/sim/instant_orders.js';
import { routePage } from '../honor-of-empires/web/src/ui/ui_map.js';
function make(){
 const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',startEra:'future',people:'Woodland People',seed:71};
 const p=previewWorld(settings),s=Session.newGame({settings,people:settings.people,playerName:'RC07',homelandId:p.eligible[0],seed:p.seed,world:p.world});s.instant=true;return s;
}
test('RC07 missile series charge once per owned site and remain limited after save/load',()=>{
 const s=make(),id=s.playerId;let ids=[];
 s.commitImmediate(d=>{
  ids=Object.values(d.territories).filter(t=>t.owner===id).slice(0,2).map(t=>t.id);
  if(ids.length<2){const t=Object.values(d.territories).find(t=>!t.owner);assert.ok(t,'neutral fixture territory');t.owner=id;t.integration=100;ids.push(t.id);}
  assert.equal(ids.length,2);
  for(const tid of ids)d.territories[tid].fieldWorks={missile_site:1};
  d.resources[id].gold=100000;return {ok:true};
 });
 const kind=missilesOf(s.state,id)[0].id,q=seriesOffer(s.state,id,kind),stock=arsenalOf(s.state,id)[kind]||0,before=s.state.resources[id].gold;
 const buy=tid=>s.order({type:'build_missiles',kind,territoryId:tid});
 assert.equal(buy(ids[0]).accepted,true);
 assert.equal(s.state.resources[id].gold,before-q.cost.gold);
 assert.equal(arsenalOf(s.state,id)[kind],stock+q.count);
 assert.equal(buy(ids[0]).accepted,false);
 const other=Object.values(s.state.territories).find(t=>t.owner!==id);
 assert.equal(buy(other.id).accepted,false);
 const restored=Session.fromEnvelope(s.envelope()).session;assert.ok(restored);restored.instant=true;
 assert.equal(restored.order({type:'build_missiles',kind,territoryId:ids[0]}).accepted,false);
 assert.equal(restored.order({type:'build_missiles',kind,territoryId:ids[1]}).accepted,true);
 assert.equal(restored.state.resources[id].gold,before-2*q.cost.gold);
 assert.equal(arsenalOf(restored.state,id)[kind],stock+2*q.count);
});
test('RC07 old strategy routes to Information; owned territory selector uses live construction and purchase eligibility',()=>{
 assert.deepEqual(routePage('military','strategy'),['military','command']);
 const s=make(),id=s.playerId,tid=s.state.civilizations[id].capitalId;
 s.commitImmediate(d=>{d.territories[tid].fieldWorks={};Object.assign(d.resources[id],{gold:100000,stone:100000,wood:100000});return {ok:true};});
 const ui=Object.assign(Object.create(GameUI.prototype),{s}),rows=ui.missileSiteOptions('site',null),row=rows.find(r=>r.id===tid),q=quoteFieldWork(s.state,id,tid,'missile_site');
 assert.equal(row.ok,q.ok);assert.deepEqual(row.cost,q.cost||{});
 assert.ok(rows.every(r=>s.state.territories[r.id].owner===id));
 if(q.ok){
  const before={...s.state.resources[id]},r=s.commitImmediate(d=>buildFieldWork(d,id,tid,'missile_site'));assert.equal(r.ok,true);
  for(const [k,v] of Object.entries(q.cost))assert.equal(s.state.resources[id][k],before[k]-v);
  const kind=missilesOf(s.state,id)[0].id;assert.ok(ui.missileSiteOptions('series',kind).some(r=>r.id===tid));
 }
});
test('RC07 army and group rename use owned IDs and survive save round trip',()=>{
 const s=make(),id=s.playerId,a=Object.values(s.state.armies).find(a=>a.owner===id);assert.ok(a);
 assert.equal(s.order({type:'rename',kind:'army',id:a.id,name:'First Guard'}).accepted,true);
 const f=Object.values(s.state.fronts||{}).find(f=>f.owner===id);
 if(f)assert.equal(s.order({type:'rename',kind:'front',id:f.id,name:'Northern Group'}).accepted,true);
 const loaded=Session.fromEnvelope(s.envelope()).session;assert.ok(loaded);assert.equal(loaded.state.armies[a.id].name,'First Guard');if(f)assert.equal(loaded.state.fronts[f.id].name,'Northern Group');
});
