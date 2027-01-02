import test from 'node:test';
import assert from 'node:assert/strict';
import { Session,previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { availableUnits,unitManpower,peopleOf,unitCount } from '../honor-of-empires/web/src/sim/effects.js';
import { validateOrder,orderCost,applyOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { recruitmentPopulation } from '../honor-of-empires/web/src/sim/recruitment.js';
import { assignJuniorCommander,removeJuniorCommander } from '../honor-of-empires/web/src/sim/command_structure.js';
import { createSystems,orderContext } from '../honor-of-empires/web/src/sim/systems.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { countArmiesMen } from '../honor-of-empires/web/src/sim/battle_reports.js';
import { usedLiftPersonnel } from '../honor-of-empires/web/src/sim/sea.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',people:'Woodland People',seed:107};
const make=(startEra='medieval',gameLength='long')=>{const opts={...settings,startEra,gameLength},pv=previewWorld(opts);return Session.newGame({settings:opts,people:opts.people,playerName:'U04 QA',homelandId:pv.eligible[0],seed:pv.seed,world:structuredClone(pv.world)});};
const rich=(session)=>session.commitImmediate(s=>{for(const k of Object.keys(s.resources[session.playerId]))s.resources[session.playerId][k]=100000;return {ok:true};});
const pick=(s,pid)=>availableUnits(s,pid).find(u=>!u.naval&&!u.air&&!u.levy&&u.years>0&&validateOrder({type:'recruit',civId:pid,territoryId:s.civilizations[pid].capitalId,unitId:u.id,count:1,orderId:'probe'},s)===true);
const order=(s,id,patch)=>({civId:id,expectedTurn:s.turn,orderId:'probe',...patch});
const army=(id,owner,tid,units,extra={})=>({id,name:id,owner,territoryId:tid,units:{...units},hp:{},xp:{},generalId:null,juniorIds:[],order:null,...extra});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const ctx=s=>orderContext(s,()=>{});

test('repeated instant recruiting, larger than 20, pays exact costs, persists and returns reserved manpower on cancellation in both modes',()=>{
 for(const mode of ['long','short']){
  let session=make('medieval',mode);assert.ok(rich(session).ok);session.instant=true;const id=session.playerId,tid=session.state.civilizations[id].capitalId,u=pick(session.state,id);assert.ok(u);
  const initial=structuredClone(session.state.resources[id]),pop=peopleOf(session.state,id),before=recruitmentPopulation(session.state,id);
  const o={type:'recruit',territoryId:tid,unitId:u.id,count:27};const cost=orderCost(session.state,{...o,civId:id});
  assert.ok(session.order(o).accepted);assert.ok(session.order(o).accepted);assert.equal(session.state.turn,0);assert.equal(peopleOf(session.state,id),pop);
  const queue=session.state.production[tid].queue.filter(q=>q.kind==='unit'&&q.id===u.id);assert.equal(queue.length,2);assert.deepEqual(queue[0].paidCost,cost);
  for(const [k,v] of Object.entries(cost))near(session.state.resources[id][k],initial[k]-2*v);
  near(recruitmentPopulation(session.state,id).available,before.available-54*unitManpower(u.id));
  session=Session.fromEnvelope(session.envelope()).session;session.instant=true;assert.ok(session);assert.deepEqual(session.state.production[tid].queue.filter(q=>q.kind==='unit'&&q.id===u.id)[0].paidCost,cost);
  assert.ok(session.order({type:'cancel_queue',territoryId:tid,qid:queue[0].qid}).accepted);
  for(const [k,v] of Object.entries(cost))near(session.state.resources[id][k],initial[k]-2*v+(k==='manpower'?v:Math.floor(v*.5)));
  assert.equal(session.order({type:'cancel_queue',territoryId:tid,qid:queue[0].qid}).accepted,false);
  near(recruitmentPopulation(session.state,id).available,before.available-27*unitManpower(u.id));
 }
});

test('queued recruitment reserves manpower and population across cities, cancellation releases reservations and save restores queued orders',()=>{
 let session=make('ancient');const id=session.playerId,tid=session.state.civilizations[id].capitalId;
 session.commitImmediate(s=>{for(const k of Object.keys(s.resources[id]))s.resources[id][k]=1000;s.resources[id].manpower=1.0;return {ok:true};});
 const o={type:'recruit',territoryId:tid,unitId:'militia',count:1};const initial=session.state.resources[id].manpower;
 assert.ok(session.order(o).accepted);assert.ok(session.order(o).accepted);assert.equal(session.order(o).accepted,false);
 near(session.state.resources[id].manpower,initial);near(recruitmentPopulation(session.state,id,session.pending).reserved,1);
 const save=session.envelope(),loaded=Session.fromEnvelope(save);assert.equal(loaded.restoredOrders,2);session=loaded.session;
 session.cancel(session.pending[0].orderId);assert.equal(session.pending.length,1);assert.ok(session.order(o).accepted);assert.equal(session.pending.length,2);
});

test('physical population and equipment/manpower constraints are identical for AI and player; training is counted in every city',()=>{
 const session=make('ancient'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId;
 for(const k of Object.keys(s.resources[id]))s.resources[id][k]=10000;
 const p=recruitmentPopulation(s,id),u='militia';const n=Math.floor(p.available/unitManpower(u));assert.ok(n>=1);
 const first=order(s,id,{type:'recruit',territoryId:tid,unitId:u,count:n,orderId:'first'}),last=order(s,id,{type:'recruit',territoryId:tid,unitId:u,count:1,orderId:'last'});
 // A second city has the same national pool; move an unused territory into this fixture.
 const second=Object.keys(s.territories).find(x=>!s.territories[x].owner&&!s.cities[x]);s.territories[second].owner=id;s.territories[second].pop=0;s.cities[second]={...structuredClone(s.cities[tid]),territoryId:second,garrison:{}};s.production[second]={queue:[]};
 for(const isPlayer of [true,false]){s.civilizations[id].isPlayer=isPlayer;assert.equal(validateOrder(first,s),true);assert.match(String(validateOrder({...last,territoryId:second},s,[first])),/Population too low/);}
 s.civilizations[id].isPlayer=true;applyOrder(s,first,ctx(s));assert.match(String(validateOrder({...last,territoryId:second},s)),/Population too low/);
});

test('paid training moves from reservation into garrison, never charges manpower twice',()=>{
 const session=make('medieval'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId;
 for(const k of Object.keys(s.resources[id]))s.resources[id][k]=1000;
 const u=pick(s,id),o=order(s,id,{type:'recruit',territoryId:tid,unitId:u.id,count:3});const before=recruitmentPopulation(s,id),oldMp=s.resources[id].manpower;const oldCount=s.cities[tid].garrison[u.id]||0;
 assert.equal(validateOrder(o,s),true);applyOrder(s,o,ctx(s));let q=s.production[tid].queue.find(q=>q.kind==='unit'&&q.id===u.id);assert.ok(q);q.yearsLeft=.01;s.territories[tid].automation=false;
 const paid=s.resources[id].manpower;near(oldMp-paid,3*unitManpower(u.id));createSystems().productionAndConstruction(s);
 assert.equal(s.cities[tid].garrison[u.id],oldCount+3);near(s.resources[id].manpower,paid);near(recruitmentPopulation(s,id).available,before.available-3*unitManpower(u.id));
});

test('large optional merges in all eight eras, both lengths, conserve personnel, history and selected receiving ID',()=>{
 for(const mode of ['long','short'])for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){
  const session=make(era,mode),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId;
  s.armies.A=army('A',id,tid,{spearmen:27},{hp:{spearmen:.5},xp:{spearmen:4},morale:40,fatigue:70,marchedTurn:s.turn,lastBarrageTurn:s.turn,supplyCutTurns:2,lowSupply:true,stats:{wins:2}});
  s.armies.B=army('B',id,tid,{spearmen:25},{hp:{spearmen:.8},xp:{spearmen:2},morale:80,fatigue:10,stats:{wins:3},order:{stance:'move',targetId:tid}});
  const before=countArmiesMen([s.armies.A,s.armies.B]),o=order(s,id,{type:'merge_armies',armyId:'A',intoArmyId:'B'});assert.equal(validateOrder(o,s),true,era);applyOrder(s,o,ctx(s));
  const b=s.armies.B;assert.ok(!s.armies.A);assert.equal(b.units.spearmen,52);assert.ok(Math.abs(countArmiesMen([b])-before)<=1);near(b.xp.spearmen,(27*4+25*2)/52);near(b.morale,(27*.5*40+25*.8*80)/(27*.5+25*.8));assert.equal(b.marchedTurn,s.turn);assert.equal(b.lastBarrageTurn,s.turn);assert.equal(b.supplyCutTurns,2);assert.equal(b.stats.wins,5);assert.equal(b.order.targetId,tid);assert.equal(s.turn,0);
 }
});

test('competing commanders, junior reserve, training destination, and front assignment are reconciled without disappearing people',()=>{
 const session=make('medieval'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId;
 const officers=['g1','g2','g3','g4','g5'];for(const [i,gp] of officers.entries())s.greatPeople[gp]={id:gp,name:gp,civId:id,alive:true,role:i===0||i===2?'general':'junior_commander',assignment:i<2?'B':'A'};
 s.armies.A=army('A',id,tid,{spearmen:3},{generalId:'g3',juniorIds:['g4','g5'],order:{stance:'move',targetId:tid}});s.armies.B=army('B',id,tid,{spearmen:2},{generalId:'g1',juniorIds:['g2']});
 s.fronts={f:{id:'f',owner:id,armies:['A','B']}};s.production[tid].queue.push({kind:'unit',id:'spearmen',count:1,toArmyId:'A',recruitOwner:id});
 applyOrder(s,order(s,id,{type:'merge_armies',armyId:'A',intoArmyId:'B'}),ctx(s));assert.equal(s.armies.B.generalId,'g1');assert.deepEqual(s.armies.B.juniorIds,['g2','g3']);assert.equal(s.greatPeople.g3.role,'junior_commander');assert.equal(s.greatPeople.g4.role,'none');assert.equal(s.greatPeople.g5.assignment,null);assert.deepEqual(s.fronts.f.armies,['B']);assert.equal(s.production[tid].queue.at(-1).toArmyId,'B');assert.deepEqual(s.armies.B.order,{stance:'move',targetId:tid});
 assert.ok(removeJuniorCommander(s,id,'B','g3').ok);assert.equal(s.greatPeople.g3.role,'none');assert.ok(assignJuniorCommander(s,id,'B','g3').ok);assert.equal(s.greatPeople.g3.assignment,'B');assert.equal(s.armies.B.juniorIds.filter(x=>x==='g3').length,1);
});

test('same-domain air, drone and fleet joins; carrier losses and used transport preserved; no mixed-domain or foreign merge',()=>{
 const session=make('future'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId,other=Object.keys(s.civilizations).find(x=>x!==id),carrier=Object.values(UNIT_BY_ID).find(u=>u.carrierAir),ship=Object.values(UNIT_BY_ID).find(u=>u.naval&&u.transportPersonnel>0);assert.ok(carrier&&ship);
 const pairs=[['stealth_fighter','stealth_fighter'],['combat_ucav','loitering_drones'],[carrier.id,carrier.id]];
 for(const [x,y] of pairs){s.armies.A=army('A',id,tid,{[x]:2},{carrierAirLoss:.5});s.armies.B=army('B',id,tid,{[y]:1},{carrierAirLoss:.2});const o=order(s,id,{type:'merge_armies',armyId:'A',intoArmyId:'B'});assert.equal(validateOrder(o,s),true);applyOrder(s,o,ctx(s));assert.equal(unitCount(s.armies.B.units),3);if(x===carrier.id)near(s.armies.B.carrierAirLoss,.4);}
 s.armies.A=army('A',id,tid,{[ship.id]:2},{transportUsedTurn:s.turn,transportUsedPersonnel:500,transportUsed:1});s.armies.B=army('B',id,tid,{[ship.id]:3},{transportUsedTurn:s.turn,transportUsedPersonnel:900,transportUsed:2});applyOrder(s,order(s,id,{type:'merge_armies',armyId:'A',intoArmyId:'B'}),ctx(s));assert.equal(usedLiftPersonnel(s.armies.B,s.turn),1400);
 s.armies.A=army('A',id,tid,{combat_ucav:1});assert.notEqual(validateOrder(order(s,id,{type:'merge_armies',armyId:'A',intoArmyId:'B'}),s),true);s.armies.A=army('A',other,tid,{[ship.id]:1});assert.notEqual(validateOrder(order(s,id,{type:'merge_armies',armyId:'A',intoArmyId:'B'}),s),true);
});

test('explicit reinforcement joins the existing engagement once, not an army merger or campaign tick',()=>{
 const session=make('medieval'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId,other=Object.keys(s.civilizations).find(x=>x!==id);s.armies={};s.armies.A=army('A',id,tid,{spearmen:2});s.armies.B=army('B',id,tid,{spearmen:3});s.armies.E=army('E',other,tid,{spearmen:4});
 (s.diplomacy[[id,other].sort().join('|')]??={}).status='war';
 const e=s.activeEngagements={x:{key:'x',territoryId:tid,attackerId:other,defenderId:id,attackerArmyIds:['E'],defenderArmyIds:['B'],deployedDefender:1500,unitStacksDefender:3,rounds:2,phase:'opening'}};
 const o=order(s,id,{type:'reinforce_engagement',armyId:'A',intoArmyId:'B'});assert.equal(validateOrder(o,s),true);assert.notEqual(validateOrder({...o,type:'merge_armies'},s),true);applyOrder(s,o,ctx(s));assert.deepEqual(e.x.defenderArmyIds,['B','A']);assert.equal(e.x.deployedDefender,1500+countArmiesMen([s.armies.A]));assert.equal(e.x.unitStacksDefender,5);assert.equal(e.x.rounds,2);assert.equal(s.turn,0);assert.notEqual(validateOrder(o,s),true);assert.equal(unitCount(s.armies.A.units)+unitCount(s.armies.B.units),5);
});

test('same-turn arrival can merge immediately and cannot earn a second march',()=>{
 let session=make('medieval');const id=session.playerId,tid=session.state.civilizations[id].capitalId,next=terr(tid).adj[0];assert.ok(next);
 session.commitImmediate(s=>{s.territories[next].owner=id;s.armies.A=army('A',id,next,{spearmen:1});s.armies.B=army('B',id,tid,{spearmen:1});return {ok:true};});session.instant=true;
 assert.ok(session.order({type:'army_move',armyId:'A',stance:'move',targetId:tid}).accepted);assert.equal(session.state.armies.A.territoryId,tid);assert.equal(session.state.armies.A.marchedTurn,session.state.turn);
 assert.ok(session.order({type:'merge_armies',armyId:'A',intoArmyId:'B'}).accepted);assert.ok(session.order({type:'army_move',armyId:'B',stance:'move',targetId:next}).accepted);assert.equal(session.state.armies.B.territoryId,tid);assert.equal(session.state.turn,0);
});

test('organizer renders after officer remove/reassign; recruit and merge buttons remain on selected army',()=>{
 const session=make('medieval'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId;
 const gp=Object.values(s.greatPeople).find(p=>p.civId===id&&p.alive);assert.ok(gp);gp.role='none';gp.assignment=null;
 s.armies.A=army('A',id,tid,{spearmen:2});s.armies.B=army('B',id,tid,{spearmen:1});
 const ui=Object.assign(Object.create(GameUI.prototype),{s:{state:s,playerId:id,pending:[]},selArmy:'A',panel:'army',tab:{army:'cmd'},prefs:{}});
 for(const assigned of [true,false,true]){if(assigned)assert.ok(assignJuniorCommander(s,id,'A',gp.id).ok);else assert.ok(removeJuniorCommander(s,id,'A',gp.id).ok);const html=ui.armyRosterHtml(s.armies.A,true);assert.match(html,/RECRUIT TROOPS/);assert.match(html,/MERGE B/);assert.equal(ui.selArmy,'A');if(!assigned)assert.match(html,/data-a="(?:hire-officer|roster-junior)"/);}
});

test('multiple same-city musters reserve distinct trained soldiers without duplicate counts',()=>{
 const session=make('medieval'),s=structuredClone(session.state),id=session.playerId,tid=s.civilizations[id].capitalId;
 s.cities[tid].garrison.spearmen=4;
 const o=order(s,id,{type:'form_army',territoryId:tid,units:{spearmen:2},orderId:'first'}),p={...o,orderId:'second'};
 assert.equal(validateOrder(o,s),true);assert.equal(validateOrder(p,s,[o]),true);assert.match(String(validateOrder({...p,orderId:'third'},s,[o,p])),/Not enough unreserved/);
 const before=Object.values(s.armies).filter(a=>a.owner===id).reduce((n,a)=>n+(a.units.spearmen||0),0);applyOrder(s,o,ctx(s));applyOrder(s,p,ctx(s));assert.equal(s.cities[tid].garrison.spearmen||0,0);assert.equal(Object.values(s.armies).filter(a=>a.owner===id).reduce((n,a)=>n+(a.units.spearmen||0),0),before+4);
});
