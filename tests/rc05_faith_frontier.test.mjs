import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { SPACE_BODY_BY_ID, MEGAPROJECT_BY_ID, SPACE_BODIES, MEGAPROJECTS } from '../honor-of-empires/web/src/data/future.js';
import { TECH_BY_ID, COLONY } from '../honor-of-empires/web/src/data/rules.js';
import { spaceOf, spaceProgramme } from '../honor-of-empires/web/src/sim/future.js';
import { spaceYield, civMods, realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { orderCost, validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { shortDuration } from '../honor-of-empires/web/src/sim/util.js';
import { runReligiousAction } from '../honor-of-empires/web/src/sim/religion.js';
import { shiftFaith, setFaithWhole } from '../honor-of-empires/web/src/sim/faith_shares.js';
import { religionPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { terr, createCity } from '../honor-of-empires/web/src/sim/world.js';
import { spaceArtThumb } from '../honor-of-empires/web/src/ui/future_visuals.js';
const newBodies=['mercury','triton'],newProjects=['deep_space_relay','restoration_grid'];
function game(era='future',length='long'){
 const opts={seed:5101,startEra:era,gameLength:length,people:'Woodland People',selectedNationId:null,aiDensity:'Low',aiMix:'Balanced Mix',difficulty:'Classic',pace:'Standard',startingResources:'Standard',naturalDisasters:true,wondersEnabled:true,eventsMode:'Standard',customTraits:[]};
 const p=previewWorld(opts),s=Session.newGame({settings:opts,people:opts.people,playerName:'Frontier Realm',homelandId:p.eligible[0],seed:p.seed,world:p.world});
 s.instant=true;return s;
}
const uiFor=s=>Object.assign(Object.create(GameUI.prototype),{s,tab:{realm:'faith'},frontierDesk:'destinations'});
const order=(s,o)=>({...o,civId:s.playerId,orderId:'rc05-probe',expectedTurn:s.state.turn});
test('RC05 added choices have stable unique IDs, valid technology gates and distinct offline art',()=>{
 const all=[...SPACE_BODIES,...MEGAPROJECTS];assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 assert.equal(new Set(all.map(x=>spaceArtThumb(x.id))).size,all.length);
 for(const id of newBodies){const b=SPACE_BODY_BY_ID[id];assert.ok(TECH_BY_ID[b.requires]);assert.ok(b.voyage>0&&b.cost.gold>0);assert.ok(Object.values(b.yield).every(v=>v>0));}
 for(const id of newProjects){const p=MEGAPROJECT_BY_ID[id];assert.ok(p.requires.every(k=>TECH_BY_ID[k]));assert.ok(p.turns>0&&p.cost.gold>0);}
});
for(const length of ['long','short'])test('RC05 '+length+' paid space launches, duplicate and tech gates, arrival yields, project completion and save continuity',()=>{
 const s=game('future',length),id=s.playerId;
 // Focused eligibility fixture. Production commands and programme tick, not fake rewards.
 s.commitImmediate(d=>{
   const cap=d.civilizations[id].capitalId;d.cities[cap].buildings=d.cities[cap].buildings.filter(b=>b!=='launch_complex');
   d.research[id].known=d.research[id].known.filter(k=>!newBodies.some(b=>SPACE_BODY_BY_ID[b].requires===k));
   Object.assign(d.resources[id],{gold:50000,stone:10000,manpower:100,influence:1000});
   return {ok:true};
 });
 assert.match(String(validateOrder(order(s,{type:'launch_colony',bodyId:'mercury'}),s.state,[])),/Requires/);
 s.commitImmediate(d=>{
   const cap=d.civilizations[id].capitalId;d.cities[cap].buildings.push('launch_complex');
   d.research[id].known=[...new Set([...d.research[id].known,'orbital_mechanics',...newBodies.map(b=>SPACE_BODY_BY_ID[b].requires),...newProjects.flatMap(p=>MEGAPROJECT_BY_ID[p].requires)])];
   d.space??={};d.space[id]={colonies:[],done:[],project:null,expeditions:[]};return {ok:true};
 });
 assert.match(String(validateOrder(order(s,{type:'launch_colony',bodyId:'mercury'}),s.state,[])),/Low Orbit/);
 s.commitImmediate(d=>{d.space[id].colonies.push({body:'orbit',level:1,launchTurn:0,arriveTurn:0});return {ok:true};});
 for(const bodyId of newBodies){
   const o={type:'launch_colony',bodyId},cost=orderCost(s.state,order(s,o)),before={...s.state.resources[id]};
   const res=s.order(o);assert.equal(res.accepted,true,res.reason);
   for(const [k,v] of Object.entries(cost))assert.equal(s.state.resources[id][k],before[k]-v);
   const col=spaceOf(s.state,id).colonies.find(c=>c.body===bodyId);assert.equal(col.arriveTurn,s.state.turn+shortDuration(s.state,SPACE_BODY_BY_ID[bodyId].voyage));
   assert.equal(s.order(o).accepted,false);
 }
 const baseline=spaceYield(s.state,id);
 assert.equal(baseline.colonies,1,'outposts en route do not yield');
 const first={type:'build_megaproject',projectId:newProjects[0]},before={...s.state.resources[id]},cost=orderCost(s.state,order(s,first));
 assert.equal(s.order(first).accepted,true);
 for(const [k,v] of Object.entries(cost))assert.equal(s.state.resources[id][k],before[k]-v);
 assert.equal(s.order({type:'build_megaproject',projectId:newProjects[1]}).accepted,false);
 const restored=Session.fromEnvelope(s.envelope()).session;assert.ok(restored);
 assert.deepEqual(spaceOf(restored.state,id),spaceOf(s.state,id));
 const d=structuredClone(restored.state),beforeMods=civMods(d,id),duration=spaceOf(d,id).project.turnsLeft,news=[];
 for(let i=0;i<duration;i++){spaceProgramme(d,n=>news.push(n));d.turn++;}
 assert.ok(spaceOf(d,id).done.includes(newProjects[0]));
 assert.equal((civMods(d,id).spacePct||0)-(beforeMods.spacePct||0),10);
 assert.equal((civMods(d,id).researchPct||0)-(beforeMods.researchPct||0),8);
 assert.ok(spaceYield(d,id).colonies>=3);
 assert.ok(spaceYield(d,id).research>baseline.research);
 // Run the actual second project start and completion on the same production state.
 const second={type:'build_megaproject',projectId:newProjects[1],civId:id,orderId:'second',expectedTurn:d.turn};
 assert.equal(validateOrder(second,d,[]),true);
 const modBefore=civMods(d,id);
 // use normal Session order path on the persisted continuation rather than mutate reward fields.
 // Programme-only fixture: preserve the save envelope's committed-turn invariant.
 d.meta.lastCommittedTurn=d.turn;const env=structuredClone(s.envelope());env.committedState=d;
 const continued=Session.fromEnvelope(env).session;assert.ok(continued);
 continued.instant=true;assert.equal(continued.order({type:second.type,projectId:second.projectId}).accepted,true);
 const next=structuredClone(continued.state),n=spaceOf(next,id).project.turnsLeft;
 for(let i=0;i<n;i++){spaceProgramme(next,()=>{});next.turn++;}
 assert.ok(spaceOf(next,id).done.includes(newProjects[1]));
 assert.equal((civMods(next,id).foodPct||0)-(modBefore.foodPct||0),8);
});
test('RC05 faith status, ideology, world list ordered; convert and institution panels retain actions without duplicates',()=>{
 const s=game('medieval'),id=s.playerId;
 s.commitImmediate(d=>{
   const cap=d.civilizations[id].capitalId;d.civilizations[id].faith='REL_CATHOLIC';
   const t=d.territories[cap];setFaithWhole(t,'REL_CATHOLIC');shiftFaith(t,'REL_SUNNI',0.35);
   delete t.faithInstitution;delete t.mission;
   Object.assign(d.resources[id],{gold:2000,influence:500,stone:500});return {ok:true};
 });
 const cap=s.state.civilizations[id].capitalId,ui=uiFor(s),h=ui.vFaith(),conv=religionPanelHtml(s.state,id,'convert'),institutions=religionPanelHtml(s.state,id,'institutions');
 assert.ok(h.indexOf('FAITH STATUS')<h.indexOf('IDEOLOGY INFORMATION')&&h.indexOf('IDEOLOGY INFORMATION')<h.indexOf('FAITHS OF THE WORLD'));
 assert.match(h,/data-a="faith-convert"/);assert.match(h,/data-sub="monasteries"/);
 assert.doesNotMatch(h,/PROVINCES OF MANY FAITHS|data-ract="found_institution"/);
 assert.match(conv,/PROVINCES OF MANY FAITHS/);assert.match(conv,/REL|SUNNI|Sunni/);assert.match(conv,/data-ract="send_mission"/);
 assert.match(institutions,/data-ract="found_institution"/);assert.match(institutions,/data-ract="pilgrimage"/);
 assert.doesNotMatch(institutions,/FAITHS OF THE WORLD|CHANGE FAITH|PROVINCES OF MANY FAITHS/);
 const before={...s.state.resources[id]};
 const r=s.commitImmediate(d=>runReligiousAction(d,id,'send_mission',{targetId:cap}));
 assert.equal(r.ok,true,r.reason);assert.equal(s.state.resources[id].gold,before.gold-40);assert.equal(s.state.resources[id].influence,before.influence-15);
 const b={...s.state.resources[id]},f=s.commitImmediate(d=>runReligiousAction(d,id,'found_institution',{targetId:cap}));
 assert.equal(f.ok,true,f.reason);assert.equal(s.state.resources[id].gold,b.gold-120);assert.equal(s.state.resources[id].influence,b.influence-20);assert.equal(s.state.resources[id].stone,b.stone-40);
 const loaded=Session.fromEnvelope(s.envelope()).session;assert.ok(loaded);assert.ok(loaded.state.territories[cap].faithInstitution);assert.ok(loaded.state.territories[cap].mission);
});
test('RC05 frontier exposes distinct desk choices and actual colony ownership, action quotes and charter effects',()=>{
 const s=game('renaissance'),id=s.playerId;
 let cluster=[];
 s.commitImmediate(d=>{
   // Choose six connected neutral territories without changing other nations' capitals.
   const free=new Set(Object.values(d.territories).filter(t=>!t.owner).map(t=>t.id));
   for(const start of free){
     const seen=new Set([start]),q=[start];while(q.length&&seen.size<COLONY.charterSize){for(const n of terr(q.shift()).adj)if(free.has(n)&&!seen.has(n)){seen.add(n);q.push(n);if(seen.size===COLONY.charterSize)break;}}
     if(seen.size>=COLONY.charterSize){cluster=[...seen];break;}
   }
   assert.equal(cluster.length,COLONY.charterSize);
   for(const tid of cluster){const t=d.territories[tid];t.owner=id;t.colony=id;t.integration=100;if(!d.cities[tid])createCity(d,tid);}
   return {ok:true};
 });
 const ui=uiFor(s);ui.frontierDesk='overseas';const html=ui.vFrontier(true,false);
 assert.match(html,/FRONTIER COUNCIL/);assert.match(html,/OVERSEAS COLONIES/);assert.match(html,/CHARTER NATION/);assert.match(html,/MANAGE CITY/);
 const y=realmYield(s.state,id).colonial;assert.ok(y>0);
 const r=s.order({type:'charter_colony',territoryId:cluster[0]});assert.equal(r.accepted,true,r.reason);
 const colony=Object.values(s.state.civilizations).find(c=>c.colonialOf===id);assert.ok(colony);
 assert.ok(cluster.every(t=>s.state.territories[t].owner===colony.id&&!s.state.territories[t].colony));
 assert.equal(s.state.diplomacy[[id,colony.id].sort().join('|')].overlord,id);
 assert.ok(realmYield(s.state,id).colonial<y);
 const loaded=Session.fromEnvelope(s.envelope()).session;assert.ok(loaded);
 assert.ok(cluster.every(t=>loaded.state.territories[t].owner===colony.id));
});
