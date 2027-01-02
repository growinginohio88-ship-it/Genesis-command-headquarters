import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { ZONES } from '../honor-of-empires/web/src/sim/sea.js';
import { validateOrder, applyOrder, findPath } from '../honor-of-empires/web/src/sim/orders.js';
import { planFronts, plannedFronts, frontCoverage } from '../honor-of-empires/web/src/sim/front_ops.js';
import { reconcileEngagement } from '../honor-of-empires/web/src/sim/engagement_roster.js';
import { isArmyInSupply, refreshArmySupply } from '../honor-of-empires/web/src/sim/war_depth.js';
import { isEncircled } from '../honor-of-empires/web/src/sim/military_xp.js';
import { countArmiesMen } from '../honor-of-empires/web/src/sim/battle_reports.js';
import * as SY from '../honor-of-empires/web/src/sim/systems.js';
const techs=['trench_warfare','mechanized_warfare','total_war'];
function fixture(mode='long',era='medieval'){
 const settings={startEra:era,gameLength:mode,difficulty:'Classic',aiDensity:'Low',people:'Woodland People',seed:107};
 const p=previewWorld(settings),session=Session.newGame({settings,people:settings.people,playerName:'U05 QA',homelandId:p.eligible[0],seed:p.seed,world:p.world});
 const s=structuredClone(session.state),me=session.playerId,foe=Object.values(s.civilizations).find(c=>c.alive&&!c.isTribe&&c.id!==me).id,third=Object.keys(s.civilizations).find(id=>id!==me&&id!==foe);s.armies={};s.fronts={};s.activeEngagements={};s.turn=5;
 const war=[me,foe].sort().join('|');(s.diplomacy[war]??={}).status='war';
 const free=id=>!s.cities[id]&&!s.territories[id].owner;
 let home,cross,goal,flank;
 outer:for(const x of MAP.ids.filter(free))for(const y of terr(x).adj.filter(free))for(const z of terr(y).adj.filter(free))if(z!==x&&!terr(x).adj.includes(z)){const f=terr(x).adj.find(n=>n!==y&&free(n)&&terr(n).adj.includes(z));if(f){[home,cross,goal,flank]=[x,y,z,f];break outer;}}
 assert.ok(home,'find four-province land diamond');
 for(const tile of Object.values(s.territories))if(!tile.owner)tile.owner=third;
 for(const [id,owner] of [[home,me],[cross,foe],[goal,foe],[flank,me]])s.territories[id].owner=owner;
 const add=(id,owner,territoryId,units={spearmen:30})=>s.armies[id]={id,owner,territoryId,name:id,units,hp:{},xp:{},morale:90,organization:90,fatigue:0,juniorIds:[],generalId:null,order:null};
 const order=(armyId,targetId,stance='move')=>({type:'army_move',civId:me,armyId,targetId,stance,expectedTurn:s.turn,orderId:'order-'+armyId});
 const apply=o=>{assert.equal(validateOrder(o,s),true);applyOrder(s,o,SY.orderContext(s,()=>{}));};
 return {s,session,me,foe,war,home,cross,goal,flank,add,order,apply};
}
test('enemy crossing cannot be bypassed; open flank remains legal in Long and Short',()=>{
 for(const mode of ['long','short']){
  const {s,me,foe,home,cross,goal,flank,add,order,apply}=fixture(mode);s.territories[flank].owner=foe;
  const a=add('A',me,home);add('B',foe,cross);assert.equal(findPath(s,me,home,goal,'move'),null);
  // Force the route through the defended edge rather than the alternative hostile edge.
  s.territories[flank].owner=Object.keys(s.civilizations).find(id=>id!==me&&id!==foe);const o=order(a.id,goal,'attack');assert.deepEqual(findPath(s,me,home,goal,'attack'),[home,cross,goal]);apply(o);
  assert.ok(SY.marchNow(s,a.id));assert.equal(a.territoryId,cross);assert.equal(a.order.targetId,cross);assert.equal(a.order.routeTargetId,goal);s.turn++;assert.equal(SY.marchNow(s,a.id),false);
  s.territories[flank].owner=me;const c=add('C',me,home);apply(order(c.id,flank));assert.ok(SY.marchNow(s,c.id));assert.equal(c.territoryId,flank);
 }
});
test('undefended hostile crossing is captured before the next objective is resumed',()=>{
 const {s,me,foe,home,cross,goal,flank,add,order,apply}=fixture();s.territories[flank].owner=Object.keys(s.civilizations).find(id=>id!==me&&id!==foe);const a=add('A',me,home);apply(order('A',goal,'attack'));assert.ok(SY.marchNow(s,'A'));assert.equal(a.territoryId,cross);assert.equal(a.order.targetId,cross);SY.createSystems().militaryUpdates(s);assert.equal(s.territories[cross].owner,me);assert.equal(a.order.targetId,goal);assert.equal(a.territoryId,cross);
});
test('front gates, conflicting queued orders and manual override share the same validator',()=>{
 const {s,me,foe,home,cross,flank,add,order,apply}=fixture('short','ancient');const a=add('A',me,home),b=add('B',me,home);const front={type:'create_front',civId:me,enemyCivId:foe,armyIds:['A'],stance:'hold',orderId:'front'};
 assert.notEqual(validateOrder(front,s),true);assert.equal(validateOrder(order('A',flank),s),true);s.research[me].known.push(techs[0]);assert.equal(validateOrder(front,s),true);assert.notEqual(validateOrder({...front,stance:'fallback'},s),true);assert.notEqual(validateOrder({...front,stance:'advance'},s),true);s.research[me].known.push(techs[1]);assert.equal(validateOrder({...front,stance:'fallback'},s),true);assert.notEqual(validateOrder({...front,stance:'advance'},s),true);s.research[me].known.push(techs[2]);
 for(const isPlayer of [true,false]){s.civilizations[me].isPlayer=isPlayer;assert.equal(validateOrder({...front,stance:'advance'},s),true);assert.notEqual(validateOrder(front,s,[order('A',flank)]),true);assert.notEqual(validateOrder(order('A',flank),s,[front]),true);}
 s.civilizations[me].isPlayer=true;apply(front);const f=Object.values(s.fronts)[0];planFronts(s);assert.equal(a.order.frontId,f.id);assert.equal(a.order.stance,'defend');assert.equal(plannedFronts(s,me,[order('A',flank)])[0].armies.includes('A'),false);apply(order('A',flank));assert.equal(a.automationOverride,false);assert.equal(f.armies.includes('A'),false);planFronts(s);assert.equal(a.order.targetId,flank);assert.equal(a.order.frontId,undefined);
});
test('coverage distinguishes actual troops, trenches and genuine gaps',()=>{
 const {s,me,foe,home,cross,flank,add}=fixture();const a=add('A',me,home),f={owner:me,enemy:foe,armies:['A']};s.territories[flank].fieldWorks={trenches:3};const [covered,gap]=frontCoverage(s,f,[home,flank]);assert.equal(covered.covered,true);assert.deepEqual(covered.assigned,['A']);assert.equal(gap.covered,false);assert.equal(gap.trenches,3);a.order={stance:'retreat',targetId:flank};assert.equal(frontCoverage(s,f,[home])[0].covered,false);add('B',foe,home);assert.equal(frontCoverage(s,f,[home])[0].contested,true);
});
for(const mode of ['long','short'])for(const naval of [false,true])test(`${mode}: ${naval?'naval':'land'} arrivals before and after a phase reconcile without an extra phase or world turn`,()=>{
 const {s,me,foe,home,cross,add,order,apply}=fixture(mode);let here=cross,base=home;const units=naval?{galley:30}:{spearmen:30};if(naval){const z=[...ZONES.values()].find(z=>z.kind==='coastal'&&z.nb.some(n=>ZONES.get(n)?.kind==='coastal'));here=z.id;base=z.nb.find(n=>ZONES.get(n)?.kind==='coastal');}const a=add('A',me,here,units),b=add('B',foe,here,units);a.order={stance:'attack',targetId:here};const key=SY.initializeBattleLabEngagement(s,a,b,naval),e=s.activeEngagements[key],turn=s.turn,cal=JSON.stringify(s.calendar);const c=add('C',me,base,units);apply(order('C',here,'attack'));const initial=e.deployedAttacker;assert.ok(SY.marchNow(s,'C'));assert.ok(e.attackerArmyIds.includes('C'));assert.equal(e.deployedAttacker,initial+countArmiesMen([c]));assert.equal(e.rounds,0);assert.deepEqual(reconcileEngagement(s,e),[]);assert.equal(SY.fightBattleRound(s,me,key).ok,true);assert.ok(s.activeEngagements[key]);const rounds=e.rounds,deployed=e.deployedAttacker;const d=add('D',me,base,units);apply(order('D',here,'attack'));assert.ok(SY.marchNow(s,'D'));assert.equal(e.deployedAttacker,deployed+countArmiesMen([d]));assert.equal(e.rounds,rounds);assert.equal(s.turn,turn);assert.equal(JSON.stringify(s.calendar),cal);assert.ok(e.reinforcementPressure>0);
});
test('cut supply is not a magic wall; supply drains once per turn and restores on relief',()=>{
 const {s,me,foe,home,cross,add}=fixture();const cap=s.civilizations[me].capitalId;s.civilizations[me].capitalId=home;s.cities[home]={...s.cities[cap],territoryId:home,ruins:false};const a=add('A',me,home);assert.ok(isArmyInSupply(s,a));a.territoryId=cross;for(const id of terr(cross).adj)s.territories[id].owner=foe;assert.equal(isArmyInSupply(s,a),false);assert.equal(isEncircled(s,a,terr),true);refreshArmySupply(s,a);refreshArmySupply(s,a);assert.equal(a.supplyCutTurns,1);s.turn++;refreshArmySupply(s,a);assert.equal(a.supplyCutTurns,2);s.territories[home].owner=me;assert.ok(isArmyInSupply(s,a));refreshArmySupply(s,a);assert.equal(a.supplyCutTurns,0);
});
test('withdrawal rejects occupied exit and cannot earn another march',()=>{
 const {s,me,foe,home,cross,add,order,apply}=fixture();const a=add('A',me,cross),b=add('B',foe,cross);a.order={stance:'attack',targetId:cross};SY.initializeBattleLabEngagement(s,a,b);add('block',foe,home);assert.notEqual(validateOrder(order('A',home,'retreat'),s),true);delete s.armies.block;apply(order('A',home,'retreat'));assert.ok(SY.withdrawNow(s,me,'A'));assert.equal(a.territoryId,home);assert.equal(a.marchedTurn,s.turn);
});
test('simultaneous front-driven relief joins active battle before next phase',()=>{
 const {s,me,foe,home,cross,goal,flank,add}=fixture('short');s.territories[cross].owner=me;s.territories[flank].owner=Object.keys(s.civilizations).find(id=>id!==me&&id!==foe);s.research[me].known.push(...techs);const a=add('A',foe,cross,{spearmen:90}),b=add('B',me,cross,{spearmen:90}),c=add('C',me,home),d=add('D',me,home);a.order={stance:'attack',targetId:cross};const key=SY.initializeBattleLabEngagement(s,a,b),e=s.activeEngagements[key];assert.ok(SY.fightBattleRound(s,me,key).ok);const rounds=e.rounds,turn=s.turn;s.fronts.f={id:'f',owner:me,enemy:foe,armies:['C','D'],stance:'hold',sectorAnchor:cross};planFronts(s);assert.equal(c.order.targetId,cross);assert.equal(d.order.targetId,cross);assert.equal(c.order.frontId,'f');const initial=e.deployedDefender;SY.createSystems().militaryUpdates(s);assert.equal(c.territoryId,cross);assert.equal(d.territoryId,cross);assert.ok(e.defenderArmyIds.includes('C')&&e.defenderArmyIds.includes('D'));assert.equal(e.deployedDefender,initial+countArmiesMen([c,d]));assert.equal(e.rounds,rounds);assert.equal(s.turn,turn);
});
test('separate engagements cannot take the same physical trench twice in one turn',async()=>{
 const {s,me,foe,cross}=fixture();const {fieldWorkDefensePct}=await import('../honor-of-empires/web/src/sim/field_works.js');s.territories[cross].fieldWorks={trenches:3};const pure=fieldWorkDefensePct(s,cross);s.territories[cross].fieldWorks.watchtower=true;const combined=fieldWorkDefensePct(s,cross);s.territories[cross].fieldWorks={watchtower:true};assert.equal(combined,Math.max(pure,fieldWorkDefensePct(s,cross)));s.territories[cross].fieldWorks={trenches:3};const a={territoryId:cross,attackerId:me,defenderId:foe,phase:'decisive'},b={...a};assert.equal(SY.fightForTrenches(s,a,3,true),'taken');assert.equal(SY.fightForTrenches(s,b,2,true),null);assert.equal(s.territories[cross].fieldWorks.trenches,2);s.turn++;assert.equal(SY.fightForTrenches(s,b,2,true),'taken');assert.equal(s.territories[cross].fieldWorks.trenches,1);
});
test('terrain and road modifiers remain active and a road does not bypass an enemy crossing',async()=>{
 const {s,me,foe,home,cross,goal,flank,add,order,apply}=fixture('short');const {stepCost}=await import('../honor-of-empires/web/src/sim/effects.js');const mountain=MAP.ids.find(id=>terr(id).terrain==='mountains'&&terr(id).adj.length);const origin=terr(mountain).adj[0];s.territories[origin].roads=0;s.territories[mountain].roads=0;s.civilizations[me].people='Woodland People';const ordinary=stepCost(s,me,origin,mountain);s.civilizations[me].people='Mountain People';assert.ok(stepCost(s,me,origin,mountain)<ordinary);s.territories[origin].roads=s.territories[mountain].roads=1;assert.ok(stepCost(s,me,origin,mountain)<ordinary*.85);s.territories[home].roads=s.territories[cross].roads=s.territories[goal].roads=2;s.territories[flank].owner=Object.keys(s.civilizations).find(id=>id!==me&&id!==foe);const a=add('A',me,home);add('B',foe,cross);apply(order('A',goal,'attack'));assert.ok(SY.marchNow(s,'A'));assert.equal(a.territoryId,cross);assert.equal(a.order.routeTargetId,goal);
});
test('order provenance and active reinforcements persist through a real save reload',async()=>{
 const {s,me,foe,home,cross,goal,flank,add,order,apply}=fixture('short');const {createSaveEnvelope}=await import('../honor-of-empires/web/src/core/game_core_shell.js');s.territories[flank].owner=Object.keys(s.civilizations).find(id=>id!==me&&id!==foe);const a=add('A',me,home),b=add('B',foe,cross);apply(order('A',goal,'attack'));assert.ok(SY.marchNow(s,'A'));const key=SY.initializeBattleLabEngagement(s,a,b),e=s.activeEngagements[key];add('C',me,home);apply(order('C',cross,'attack'));assert.ok(SY.marchNow(s,'C'));s.research[me].known.push(...techs);const d=add('D',me,home);s.fronts.f={id:'f',owner:me,enemy:foe,armies:['D'],stance:'hold',sectorAnchor:home};planFronts(s);assert.equal(d.order.frontId,'f');s.meta.lastCommittedTurn=s.turn;const restored=Session.fromEnvelope(createSaveEnvelope(s));assert.ok(restored.session,restored.error);const state=restored.session.state;assert.equal(state.armies.A.order.routeTargetId,goal);assert.equal(state.armies.D.order.frontId,'f');assert.deepEqual(state.activeEngagements[key].attackerArmyIds,e.attackerArmyIds);assert.equal(state.activeEngagements[key].deployedAttacker,e.deployedAttacker);assert.equal(state.turn,s.turn);assert.equal(state.settings.gameLength,'short');
});
