import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { GP_BALANCE } from '../honor-of-empires/web/src/data/great_people.js';
import { candidateFee, candidateOf, candidateSupplyFloor, listCandidates, recruitCost, activePeopleCap, postsOf, ensureTalentSupply, growTalent, autoAppoint, aiRecruit, vacantServicePosts, bestCandidate, canGainGreatPerson, releaseFromPost } from '../honor-of-empires/web/src/sim/great_people.js';
import { maxJuniorCommanders } from '../honor-of-empires/web/src/sim/command_structure.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { greatPeoplePageHtml, candidatesForPost, emptyPosts } from '../honor-of-empires/web/src/ui/great_people_page.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { readFileSync } from 'node:fs';

const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const alive=(s,id)=>Object.values(s.greatPeople||{}).filter(g=>g.alive&&g.civId===id);
function make(era='ancient',length='long',seed=142){
 const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customTraits:[],startEra:era,selectedNationId:null,people:'Woodland People',seed,gameLength:length};
 const p=previewWorld(settings),s=Session.newGame({settings,people:settings.people,playerName:'RC04 Realm',homelandId:p.eligible[0],seed:p.seed,world:p.world});
 s.instant=true;return s;
}
const floor=(state,id)=>assert.ok(state.talent[id].pool.length>=activePeopleCap(state,id)+20,'candidate floor');
test('RC04 proposed fee curve: ordinary tiers I and II free, exceptional and legendary progressively costly',()=>{
 assert.deepEqual([1,2,3,4,5].map(tier=>candidateFee({tier})),[0,0,40,100,250]);
 assert.equal(candidateFee({tier:5,historical:true}),300);
 assert.equal(GP_BALANCE.candidateBuffer,20);
});
for(const era of eras)for(const length of ['short','long'])test('RC04 '+era+' '+length+': opening supply, zero-influence hire, no duplicate, correct fee and role',()=>{
 const s=make(era,length),id=s.playerId;
 for(const c of Object.values(s.state.civilizations).filter(c=>c.alive&&!c.isTribe))floor(s.state,c.id);
 s.commitImmediate(d=>{d.resources[id].influence=0;d.civilizations[id].gpAutomation=true;return {ok:true};});
 const candidates=listCandidates(s.state,id);
 assert.ok(candidates.filter(c=>candidateFee(c)===0).length>=20);
 assert.ok(candidates.filter(c=>!c.historical&&c.tier===1).length>=10);
 const army=Object.values(s.state.armies).find(a=>a.owner===id);
 const jr=army&&maxJuniorCommanders(s.state,id)>0;
 const appointment=army?{kind:jr?'junior_commander':'general',id:army.id}:{kind:'leader',id};
 const c=candidates.find(c=>candidateFee(c)===0),before=new Set(alive(s.state,id).map(g=>g.id));
 assert.equal(recruitCost(s.state,id,c.serial),0);
 const r=s.order({type:'seek_great_person',candidate:c.serial,appointment});
 assert.equal(r.accepted,true,r.reason);
 const g=alive(s.state,id).find(g=>!before.has(g.id));assert.ok(g);
 assert.equal(g.role,appointment.kind);assert.equal(g.assignment,appointment.id);
 assert.equal(s.state.resources[id].influence,0);
 if(jr)assert.ok(s.state.armies[army.id].juniorIds.includes(g.id));
 else if(army)assert.equal(s.state.armies[army.id].generalId,g.id);
 assert.equal(s.order({type:'seek_great_person',candidate:c.serial,appointment}).accepted,false);
 floor(s.state,id);assert.ok(!s.state.talent[id].pool.includes(c.serial));
});
test('RC04 large military: all formations and subordinate slots count, refill remains weak, automation fills without influence',()=>{
 const s=make('future'),d=structuredClone(s.state),id=s.playerId;
 const template=Object.values(d.armies).find(a=>a.owner===id);
 assert.ok(template);
 for(let i=0;i<24;i++)d.armies['rc04-'+i]={...structuredClone(template),id:'rc04-'+i,generalId:null,juniorIds:[]};
 const armies=Object.values(d.armies).filter(a=>a.owner===id).length;
 const rows=Object.fromEntries(postsOf(d,id).rows.map(r=>[r.id,r.value]));
 assert.equal(rows.generals,armies);assert.equal(rows.juniors,armies*maxJuniorCommanders(d,id));
 d.resources[id].influence=0;
 const T=d.talent[id];T.pool=[];T.legends={};ensureTalentSupply(d,id);floor(d,id);
 assert.ok(listCandidates(d,id).every(c=>c.tier===1&&!c.historical));
 autoAppoint(d,id);let count=0;
 while(vacantServicePosts(d,id)>0&&canGainGreatPerson(d,id)){
   const gp=aiRecruit(d,id);assert.ok(gp,'no artificial recruitment bottleneck');assert.equal(candidateFee(gp),0);
   assert.ok(autoAppoint(d,id)>0,'new person receives a vacant position');count++;
   assert.ok(count<=activePeopleCap(d,id));floor(d,id);
 }
 assert.ok(count>20);assert.equal(vacantServicePosts(d,id),0);assert.equal(d.resources[id].influence,0);
 const officers=Object.values(d.armies).filter(a=>a.owner===id).flatMap(a=>[a.generalId,...a.juniorIds]);
 assert.ok(officers.every(Boolean));assert.equal(new Set(officers).size,officers.length);
 for(const a of Object.values(d.armies).filter(a=>a.owner===id))for(const gpId of a.juniorIds){const g=d.greatPeople[gpId];assert.equal(g.role,'junior_commander');assert.equal(g.assignment,a.id);}
});
test('RC04 exceptional candidate is charged exactly once; insufficient balance and foreign/full commands are rejected',()=>{
 const s=make('future'),id=s.playerId;
 let serial,cost;
 s.commitImmediate(d=>{
   const T=d.talent[id];
   for(let i=0;i<10000;i++){const n=T.next++,c=candidateOf(d,id,n);if(candidateFee(c)>0){serial=n;cost=candidateFee(c);T.pool.push(n);break;}}
   d.resources[id].influence=cost-1;return {ok:true};
 });
 assert.ok(serial&&cost>0);
 assert.equal(s.order({type:'seek_great_person',candidate:serial}).accepted,false);
 assert.equal(s.state.resources[id].influence,cost-1);
 s.commitImmediate(d=>{d.resources[id].influence=cost;return {ok:true};});
 assert.equal(s.order({type:'seek_great_person',candidate:serial}).accepted,true);
 assert.equal(s.state.resources[id].influence,0);
 assert.equal(s.order({type:'seek_great_person',candidate:serial}).accepted,false);
 const free=listCandidates(s.state,id).find(c=>candidateFee(c)===0);
 const foreign=Object.values(s.state.armies).find(a=>a.owner!==id);
 if(foreign)assert.equal(s.order({type:'seek_great_person',candidate:free.serial,appointment:{kind:'junior_commander',id:foreign.id}}).accepted,false);
 assert.ok(s.state.talent[id].pool.includes(free.serial));
});
test('RC04 old saved candidate serials survive migration and both recruitment interfaces share free options',()=>{
 const s=make('iron'),id=s.playerId,env=structuredClone(s.envelope()),T=env.committedState.talent[id],kept=T.pool.slice(0,2),next=T.next;
 T.pool=kept.slice();T.legends=Object.fromEntries(Object.entries(T.legends||{}).filter(([serial])=>kept.includes(Number(serial))));
 const {session}=Session.fromEnvelope(env);assert.ok(session);floor(session.state,id);
 assert.ok(kept.every(serial=>session.state.talent[id].pool.includes(serial)));
 assert.ok(session.state.talent[id].next>=next);
 const d=structuredClone(session.state);d.resources[id].influence=0;
 const a=Object.values(d.armies).find(a=>a.owner===id);assert.ok(a);
 const html=candidatesForPost(d,id,'junior_commander',a.id);
 assert.match(html,/CALL AND APPOINT · FREE/);assert.match(html,/ALL \d+ CANDIDATES/);
 assert.match(greatPeoplePageHtml(d,id,{view:'pool'}),/No influence cost/);
 assert.match(greatPeoplePageHtml(d,id,{view:'posts'}),/COURT RECRUITMENT/);
 const src=readFileSync(new URL('../honor-of-empires/web/src/ui/game_ui.js',import.meta.url),'utf8');
 assert.doesNotMatch(src,/<select id="roster-junior"/);
 assert.match(src,/openJuniorPicker\(armyId\)/);assert.match(src,/appointment:\{kind,id\}/);
 const ui=Object.assign(Object.create(GameUI.prototype),{s:session,tab:{army:'cmd'},openPanel(k){this.panel=k;},toast(){}});
 ui.openJuniorPicker(a.id);
 if(maxJuniorCommanders(session.state,id)>0){assert.equal(ui.panel,'realm');assert.equal(ui.pickLeader.kind,'junior');assert.equal(ui.pickLeader.returnArmy,'cmd');}
});

for(const length of ['short','long'])test('RC04 actual '+length+' turn fills delegated vacancies without recruiting into reserve only',async()=>{
 const s=make('iron',length,147),id=s.playerId;
 s.commitImmediate(d=>{
   for(const g of alive(d,id)){releaseFromPost(d,g);g.alive=false;}
   d.resources[id].influence=0;d.civilizations[id].gpAutomation=true;
   return {ok:true};
 });
 assert.ok(vacantServicePosts(s.state,id)>0);
 const result=await s.endTurn();assert.equal(result.advanced,true);
 const staff=alive(s.state,id);
 assert.ok(staff.length>0,'the actual turn pipeline hired people');
 assert.ok(staff.some(g=>g.role!=='none'&&g.assignment!=null),'the court actually staffed a post');
 assert.ok(s.state.resources[id].influence>=0);floor(s.state,id);
});
