import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, UNIT_BY_ID, completedBuildingList, buildingSlotCount } from '../honor-of-empires/web/src/data/rules.js';
import { availableBuildings, buildingReplaces, requiresIndustrialProduction, hasIndustrialProduction, industrialProductionReady } from '../honor-of-empires/web/src/sim/effects.js';
import { MAP } from '../honor-of-empires/web/src/sim/world.js';
import { quoteFieldWork, buildFieldWork } from '../honor-of-empires/web/src/sim/field_works.js';
import { automationCategory, authorizeAutomationOrder, automationRequests, resolveAutomationRequest } from '../honor-of-empires/web/src/sim/automation_approval.js';

const tid=MAP.ids[0], pid='player';
function fixture(buildings=[], queue=[]) {
  return { turn:1, playerCivilizationId:pid, civilizations:{[pid]:{id:pid,alive:true,isPlayer:true}}, territories:{[tid]:{id:tid,owner:pid}},
    cities:{[tid]:{level:1,name:'Test city',buildings,ruins:false}}, production:{[tid]:{queue}},
    research:{[pid]:{known:[...new Set([...BUILDINGS.map(b=>b.requires).filter(Boolean),'trench_warfare'])]}},
    resources:{[pid]:{gold:240,stone:160}} };
}
const ids=(state,pending=[])=>availableBuildings(state,tid,pending).map(x=>x.id);
test('queued replacement retains the existing slot; no simultaneous predecessor or descendant construction',()=>{
  const s=fixture(['smithy'],[{kind:'building',id:'armory'}]);
  assert.ok(ids(s).includes('market'));
  assert.ok(!ids(s).includes('smithy'));
  assert.ok(!ids(s).includes('armory'));
  assert.ok(!ids(s).includes('war_foundry'));
});
test('pending order reserves capacity while same-slot upgrade remains possible',()=>{
  const s=fixture(['smithy']);
  const pending=[{type:'build',territoryId:tid,civId:pid,buildingId:'market'}];
  assert.ok(!ids(s,pending).includes('barracks'));
  assert.ok(ids(s,pending).includes('armory'));
});
test('advanced existing chain blocks obsolete rebuilding even without saved predecessor',()=>{
  const s=fixture(['war_foundry']);
  assert.ok(buildingReplaces('war_foundry','smithy'));
  assert.ok(!ids(s).includes('smithy'));
  assert.ok(!ids(s).includes('armory'));
});
test('field work quotes are pure, tech-gated, and construction charges exactly once',()=>{
  const s=fixture();
  const snapshot=structuredClone(s);
  assert.deepEqual(quoteFieldWork(s,pid,tid,'trenches').cost,{gold:80,stone:40});
  assert.deepEqual(s,snapshot);
  assert.ok(buildFieldWork(s,pid,tid,'trenches').ok);
  assert.equal(s.resources[pid].gold,160);
  assert.equal(s.resources[pid].stone,120);
  assert.equal(s.territories[tid].fieldWorks.trenches,1);
  assert.equal(quoteFieldWork(s,pid,tid,'trenches').cost.gold,116);
  s.research[pid].known=[];
  assert.equal(buildFieldWork(s,pid,tid,'trenches').ok,false);
  assert.equal(s.resources[pid].gold,160);
});
test('large delegated construction requests deduplicate, spend nothing, and retain category permission',()=>{
  const s=fixture(), order={type:'build_field_work',armyId:'army',territoryId:tid,workId:'trenches',level:0};
  const cost={gold:160,stone:40};
  assert.equal(automationCategory(order,cost,s.resources[pid]),'spending:build_field_work');
  assert.equal(authorizeAutomationOrder(s,pid,order,cost),false);
  assert.equal(authorizeAutomationOrder(s,pid,order,cost),false);
  assert.equal(automationRequests(s,pid).length,1);
  assert.equal(s.resources[pid].gold,240);
  assert.ok(resolveAutomationRequest(s,pid,automationRequests(s,pid)[0].id,true,true).ok);
  assert.equal(authorizeAutomationOrder(s,pid,order,cost),true);
});

test('ordinary weapons do not require industry while advanced fuel-dependent equipment does',()=>{
  const s=fixture();
  assert.equal(requiresIndustrialProduction(UNIT_BY_ID.rifle_division),false);
  assert.equal(requiresIndustrialProduction(UNIT_BY_ID.armored_division),true);
  assert.equal(requiresIndustrialProduction(UNIT_BY_ID.main_battle_tank),true);
  assert.equal(industrialProductionReady(s,pid,UNIT_BY_ID.rifle_division),true);
  assert.equal(industrialProductionReady(s,pid,UNIT_BY_ID.armored_division),false);
});
test('national industry is shared, ownership-sensitive, and disabled by siege or ruin',()=>{
  const s=fixture(['factory']);
  assert.equal(hasIndustrialProduction(s,pid),true);
  assert.equal(industrialProductionReady(s,pid,UNIT_BY_ID.armored_division),true);
  assert.equal(hasIndustrialProduction(s,'enemy'),false);
  s.cities[tid].siege={};
  assert.equal(hasIndustrialProduction(s,pid),false);
  s.cities[tid].siege=null;
  s.cities[tid].ruins=true;
  assert.equal(hasIndustrialProduction(s,pid),false);
  s.cities[tid].ruins=false;
  s.cities[tid].buildings=['nanoforge'];
  assert.equal(hasIndustrialProduction(s,pid),true);
  s.territories[tid].owner='enemy';
  assert.equal(hasIndustrialProduction(s,pid),false);
});

test('industrial modernization replaces workshops in full cities, with no mandatory earlier factory',()=>{
  const s=fixture(['workshop','market']);
  assert.ok(ids(s).includes('factory'));
  assert.ok(ids(s).includes('nanoforge'));
  assert.ok(!ids(s).includes('barracks'));
  assert.deepEqual(completedBuildingList(s.cities[tid].buildings,'factory'),['market','factory']);
  assert.equal(buildingSlotCount(completedBuildingList(s.cities[tid].buildings,'factory')),2);
  assert.deepEqual(completedBuildingList(['workshop','factory','market'],'nanoforge'),['market','nanoforge']);
  assert.ok(!ids(fixture(['market','barracks'])).includes('factory'));
  assert.ok(ids(fixture(['market'])).includes('factory'));
});
test('education and finance modernization preserve capacity and cannot be reversed',()=>{
  assert.deepEqual(completedBuildingList(['library','market'],'research_lab'),['market','research_lab']);
  assert.deepEqual(completedBuildingList(['market','research_lab'],'stock_exchange'),['research_lab','stock_exchange']);
  assert.deepEqual(completedBuildingList(['quantum_vault'],'library'),['quantum_vault']);
  const s=fixture(['library','market']);
  assert.ok(ids(s).includes('research_lab'));
  assert.ok(!ids(s,[{type:'build',territoryId:tid,civId:pid,buildingId:'university'}]).includes('research_lab'));
});

import { occupationIntegration, occupationRecoveryMultiplier, unrestTurn, applyAdminDecisionSpecial } from '../honor-of-empires/web/src/sim/administration.js';
import { advanceGovernance, ensureGovernance } from '../honor-of-empires/web/src/sim/governance.js';
function unrestFixture(stability=20) {
  const [cap,province,otherCap]=MAP.ids;
  return {cap,province,state:{turn:0,meta:{seed:99,nextIds:{army:1,civ:1}},playerCivilizationId:'player',
    civilizations:{player:{id:'player',displayName:'Test Realm',capitalId:cap,cultureId:'player',faith:'a',stability,alive:true,isPlayer:true,eraId:'ancient',government:'chiefdom'},other:{id:'other',displayName:'Other Realm',capitalId:otherCap,cultureId:'other',faith:'b',stability:80,alive:true,eraId:'ancient',government:'chiefdom'}},
    territories:{[cap]:{id:cap,owner:'player',cultureId:'player',integration:100},[province]:{id:province,owner:'player',cultureId:'other',faith:'b',integration:65,pop:10},[otherCap]:{id:otherCap,owner:'other',cultureId:'other',integration:100}},
    armies:{},cities:{[cap]:{garrison:{}},[province]:{name:'Province',garrison:{}},[otherCap]:{garrison:{}}},greatPeople:{},resources:{player:{},other:{}},research:{player:{known:[]},other:{known:[]}},lawsAndDecisions:{},diplomacy:{}}};
}
test('occupation starts with bounded affinity and prior loyalty, not universal half productivity',()=>{
 const {state,province}=unrestFixture(80);const t=state.territories[province];
 const same=occupationIntegration(state,t,'other');
 t.cultureId='different';t.faith='a';
 assert.ok(occupationIntegration(state,t,'other')<same);
 const peaceful=occupationIntegration(state,t,'other');
 assert.ok(occupationIntegration(state,t,'other','sack')<peaceful);
 assert.ok(occupationIntegration(state,t,'other','raze')>=45);
 const recovery=occupationRecoveryMultiplier(state,t);
 state.civilizations.player.stability=10;
 assert.ok(occupationRecoveryMultiplier(state,t)<recovery);
});
test('persistent severe unrest warns before revolt, then raises real forces within six eligible turns',()=>{
 const {state,province}=unrestFixture();const messages=[];
 for(let n=1;n<=6;n++){state.turn=n;unrestTurn(state,{say:x=>messages.push(x)});if(state.territories[province].revolt)break;}
 const t=state.territories[province];
 assert.ok(messages.some(x=>x.text.includes('Unrest is rising')));
 assert.ok(t.revolt);assert.ok(t.revolt.since>=3&&t.revolt.since<=6);
 assert.ok(state.armies[t.revolt.armyId]);
 const faction=state.armies[t.revolt.armyId].owner;
 delete state.armies[t.revolt.armyId];state.turn++;unrestTurn(state);
 assert.equal(t.revolt,undefined);assert.equal(state.civilizations[faction].alive,false);
});
test('recovery clears persistent risk and stable provinces do not revolt',()=>{
 const {state,province}=unrestFixture();
 for(let n=1;n<=2;n++){state.turn=n;unrestTurn(state);}
 assert.equal(state.territories[province].revoltRisk.turns,2);
 state.civilizations.player.stability=85;
 for(let n=3;n<=10;n++){state.turn=n;unrestTurn(state);}
 assert.equal(state.territories[province].revoltRisk,undefined);
 assert.equal(state.territories[province].revolt,undefined);
});
test('autonomous elections resolve through actual approval and reset campaign momentum',()=>{
 const {state}=unrestFixture(80);state.civilizations.other.government='republic';
 const g=ensureGovernance(state,'other');g.nextElectionTurn=1;g.campaignBoost=12;
 state.turn=1;advanceGovernance(state);
 assert.equal(g.nextElectionTurn,9);assert.equal(g.electionDue,false);assert.equal(g.campaignBoost,0);
 assert.ok(g.approval>=55);assert.ok(g.partyId);
});

test('preventive autonomy resolves warned unrest without waiting for rebellion',()=>{
 const {state,province}=unrestFixture();
 for(let n=1;n<=2;n++){state.turn=n;unrestTurn(state);}
 const t=state.territories[province];assert.equal(t.revoltRisk.turns,2);
 assert.ok(applyAdminDecisionSpecial(state,'player',{special:'regional_autonomy'}));
 assert.equal(t.revoltRisk,undefined);assert.equal(t.autonomyUntil,22);
 for(let n=3;n<=10;n++){state.turn=n;unrestTurn(state);}
 assert.equal(t.revolt,undefined);assert.equal(t.revoltRisk,undefined);
});

import { quoteReligiousMission, runReligiousAction, religionPressure } from '../honor-of-empires/web/src/sim/religion.js';
import { shareOf } from '../honor-of-empires/web/src/sim/faith_shares.js';
function missionFixture(){
 const {state,province,cap}=unrestFixture(80);
 state.civilizations.player.faith='REL_CATHOLIC';
 state.resources.player={gold:120,influence:50};
 state.territories[province].faith='REL_ORTHODOX';
 state.territories[cap].faith='REL_CATHOLIC';
 return {state,province,cap};
}
test('routine delegated domestic mission quote is pure and executes at its normal cost',()=>{
 const {state,province}=missionFixture();
 const before=structuredClone(state);
 const quote=quoteReligiousMission(state,'player',province);
 assert.ok(quote.ok);assert.deepEqual(quote.cost,{influence:15,gold:40});
 assert.deepEqual(state,before);
 const order={type:'religious_mission',targetId:province,foreign:false};
 assert.equal(automationCategory(order,quote.cost,state.resources.player),null);
 assert.equal(authorizeAutomationOrder(state,'player',order,quote.cost),true);
 assert.equal(automationRequests(state,'player').length,0);
 assert.deepEqual(state.resources.player,before.resources.player);
 assert.ok(runReligiousAction(state,'player','send_mission',{targetId:province}).ok);
 assert.deepEqual(state.resources.player,{gold:80,influence:35});
 assert.equal(runReligiousAction(state,'player','send_mission',{targetId:province}).ok,false);
 assert.deepEqual(state.resources.player,{gold:80,influence:35});
 state.turn++;
 religionPressure(state);
 assert.ok(shareOf(state.territories[province],'REL_CATHOLIC')>0);
});
test('foreign missions always need separate permission and cannot operate at declaration time during war',()=>{
 const {state,province}=missionFixture();
 state.territories[province].owner='other';
 state.territories[province].faiths={REL_ORTHODOX:0.9,REL_CATHOLIC:0.1};
 state.resources.player={gold:1000,influence:1000};
 const quote=quoteReligiousMission(state,'player',province);assert.ok(quote.ok);
 const order={type:'religious_mission',targetId:province,foreign:true};
 assert.equal(automationCategory(order,quote.cost,state.resources.player),'faith:foreign_mission');
 assert.equal(authorizeAutomationOrder(state,'player',order,quote.cost),false);
 state.diplomacy['other|player']={status:'war'};
 const snapshot=structuredClone(state);
 assert.equal(quoteReligiousMission(state,'player',province).ok,false);
 assert.deepEqual(state,snapshot);
 assert.equal(runReligiousAction(state,'player','send_mission',{targetId:province}).ok,false);
 assert.deepEqual(state.resources.player,snapshot.resources.player);
});
test('mission rejects an already converted province and insufficient treasury',()=>{
 const {state,province,cap}=missionFixture();
 assert.equal(quoteReligiousMission(state,'player',cap).ok,false);
 state.resources.player.gold=39;
 const snapshot=structuredClone(state);
 assert.equal(quoteReligiousMission(state,'player',province).ok,false);
 assert.deepEqual(state,snapshot);
});

import { runCouncilAutomation } from '../honor-of-empires/web/src/sim/council_auto.js';
test('steward gives domestic conversion priority and proposes foreign missions without spending',()=>{
 const {state,province,cap}=missionFixture();
 const foreign=Object.values(state.territories).find(t=>t.owner==='other');
 foreign.faith='REL_ORTHODOX';foreign.faiths={REL_ORTHODOX:0.9,REL_CATHOLIC:0.1};
 state.territories[province].integration=100;
 state.resources.player={gold:1000,influence:1000};
 state.research.player.known=['code_of_laws'];
 state.greatPeople.steward={id:'steward',civId:'player',alive:true,role:'council',assignment:'steward',trait:'administrator',level:1};
 state.councils={player:{steward:'steward'}};
 state.diplomacy['other|player']={status:'peace'};
 runCouncilAutomation(state);
 assert.ok(state.territories[province].mission);
 assert.equal(foreign.mission,undefined);
 assert.equal(automationRequests(state,'player').length,0);
 state.turn+=3;
 state.territories[province].faith='REL_CATHOLIC';
 delete state.territories[province].faiths;
 delete state.territories[province].mission;
 const before=structuredClone(state.resources.player);
 runCouncilAutomation(state);
 const requests=automationRequests(state,'player');
 assert.equal(requests.length,1);
 assert.equal(requests[0].category,'faith:foreign_mission');
 assert.equal(requests[0].payload.targetId,foreign.id);
 assert.deepEqual(state.resources.player,before);
 assert.equal(foreign.mission,undefined);
 state.councilAuto={player:{steward:false}};
 // Pausing the source invalidates its proposal before any decision can be executed.
 assert.equal(automationRequests(state,'player').length,0);
 assert.equal(resolveAutomationRequest(state,'player',requests[0].id,true).ok,false);
 assert.equal(resolveAutomationRequest(state,'player',requests[0].id,false).ok,false);
 state.turn+=6;
 runCouncilAutomation(state);
 assert.equal(automationRequests(state,'player').length,0);
 assert.deepEqual(state.resources.player,before);
});

import { applyOrder, validateOrder, delegatedCommandActive, reclaimArmyCommand, assignGreatPerson } from '../honor-of-empires/web/src/sim/orders.js';
function commandFixture(){
 const {state,cap}=unrestFixture(80);
 const army={id:'army',name:'Army',owner:'player',territoryId:cap,auto:true,battleControl:'delegate',generalId:'general',units:{},order:null};
 state.armies.army=army;
 state.greatPeople.general={id:'general',civId:'player',alive:true,role:'general',assignment:'army'};
 const order={orderId:'auto-1',expectedTurn:state.turn,civId:'player',type:'army_move',armyId:'army',targetId:cap,stance:'move',delegatedCommand:true};
 return {state,army,order};
}
test('delegated moves keep commander active; a direct move reclaims manual control',()=>{
 const {state,army,order}=commandFixture();
 assert.ok(delegatedCommandActive(state,army));
 assert.equal(validateOrder(order,state,[]),true);
 applyOrder(state,order,{});
 assert.equal(army.auto,true);assert.equal(army.battleControl,'delegate');
 assert.equal(army.order.delegatedCommand,true);
 applyOrder(state,{...order,delegatedCommand:false,orderId:'manual'},{});
 assert.equal(army.auto,false);assert.equal(army.battleControl,'command');
 assert.equal(army.order.delegatedCommand,undefined);
 assert.notEqual(validateOrder(order,state,[]),true);
});
test('pending manual stop, pause and commander relief supersede autonomous movement',()=>{
 const {state,army,order}=commandFixture();
 for(const pending of [{type:'army_stop',armyId:'army'},{type:'set_army_auto',armyId:'army',enabled:false},{type:'assign_gp',gpId:'general',role:'none'}]){
   assert.notEqual(validateOrder(order,state,[{...pending,orderId:'manual',civId:'player'}]),true);
 }
 applyOrder(state,order,{});
 assignGreatPerson(state,{gpId:'general',role:'none'});
 assert.equal(army.auto,false);assert.equal(army.order,null);
 assert.notEqual(validateOrder(order,state,[]),true);
});
test('manual reclaim cancels delegated movement but preserves an existing retreat',()=>{
 const {state,army,order}=commandFixture();
 applyOrder(state,order,{});reclaimArmyCommand(state,army);
 assert.equal(army.order,null);
 army.order={stance:'retreat',targetId:order.targetId,delegatedCommand:true};
 reclaimArmyCommand(state,army);assert.equal(army.order.stance,'retreat');
});

import { planDelegatedFleetOrder } from '../honor-of-empires/web/src/sim/ai.js';
import { ZONES } from '../honor-of-empires/web/src/sim/sea.js';
function fleetFixture(){
 const {state,army}=commandFixture();
 const zone=[...ZONES.values()].find(z=>z.kind==='coastal'&&z.land.length>=2);
 assert.ok(zone);
 const [home,enemy]=zone.land;
 state.territories[home]={id:home,owner:'player'};
 state.territories[enemy]={id:enemy,owner:'other'};
 state.cities[home]={name:'Home port',buildings:['harbor']};
 state.cities[enemy]={name:'Enemy port',buildings:['harbor']};
 state.research.player.known=['sailing'];
 state.diplomacy['other|player']={status:'war'};
 army.territoryId=home;army.units={galley:2};
 return {state,army,zone,home,enemy,ports:[state.territories[home]],enemies:[state.territories[enemy]]};
}
test('appointed fleet commander stays manual until explicitly automated, then uses naval movement validator',()=>{
 const {state,army,zone,ports,enemies}=fleetFixture();
 army.auto=false;
 assignGreatPerson(state,{gpId:'general',role:'general',targetId:'army'});
 assert.equal(delegatedCommandActive(state,army),false,'appointment must not implicitly automate');
 const toggle={type:'set_army_auto',civId:'player',armyId:army.id,enabled:true,orderId:'auto-toggle',expectedTurn:state.turn};
 assert.equal(validateOrder(toggle,state,[]),true);applyOrder(state,toggle,{});
 assert.ok(delegatedCommandActive(state,army));
 const o=planDelegatedFleetOrder(state,army,enemies,ports);
 assert.equal(o.stance,'attack');assert.ok(ZONES.has(o.targetId));
 const order={...o,civId:'player',orderId:'auto-fleet',delegatedCommand:true};
 assert.equal(validateOrder(order,state,[]),true);applyOrder(state,order,{});
 assert.equal(army.auto,true);assert.equal(army.order.delegatedCommand,true);
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
});
test('delegated fleets preserve dedicated lift, never attack peaceful ports and return when low on supply',()=>{
 const {state,army,zone,home,ports,enemies}=fleetFixture();
 army.units={cog:1};
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
 army.units={galley:2};state.diplomacy['other|player'].status='peace';
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
 army.territoryId=zone.id;army.lowSupply=true;
 assert.deepEqual(planDelegatedFleetOrder(state,army,enemies,ports),{type:'army_move',armyId:army.id,targetId:home,stance:'move'});
 state.greatPeople.general.alive=false;
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
});

test('delegated blockade can recover at a safe port, preserving manual orders and transport availability',()=>{
 const {state,army,zone,home,ports,enemies}=fleetFixture();
 army.territoryId=zone.id;army.lowSupply=true;
 army.order={stance:'attack',targetId:zone.id,delegatedCommand:true};
 const result=planDelegatedFleetOrder(state,army,enemies,ports);
 assert.equal(result.targetId,home);
 assert.equal(validateOrder({...result,civId:'player',orderId:'recover',delegatedCommand:true},state,[]),true);
 army.order.delegatedCommand=false;
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
 army.order=null;army.units={cog:1};
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports).targetId,home);
 state.territories[home].blockadedBy='other';
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
 delete state.territories[home].blockadedBy;
 state.cities[home].siege={by:'other'};
 assert.equal(planDelegatedFleetOrder(state,army,enemies,ports),null);
});

import { isAirGroup, airGroupRange, canRebaseAirGroup } from '../honor-of-empires/web/src/sim/effects.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
function airFixture(){
 const {state,army,order}=commandFixture();
 const home=army.territoryId,p=terr(home);
 const near=MAP.ids.filter(id=>id!==home&&Math.hypot(terr(id).lx-p.lx,terr(id).ly-p.ly)<=50)[0];
 assert.ok(near);
 state.territories[near]={id:near,owner:'player'};
 state.cities[near]={territoryId:near,name:'Air base',buildings:[],garrison:{}};
 state.cities[home]={territoryId:home,name:'Home',buildings:[],garrison:{fighter_wing:2},level:1};
 state.research.player.known=['aviation','jet_engines','telegraph','mechanized_warfare'];
 army.units={fighter_wing:1,jet_fighter:1};
 return {state,army,home,near,order:{...order,targetId:near}};
}
test('national air group range is limited by its shortest researched wing and operational friendly bases',()=>{
 const {state,army,near,order}=airFixture();
 assert.ok(isAirGroup(army));assert.equal(airGroupRange(state,army),50);
 assert.ok(canRebaseAirGroup(state,army,near));assert.equal(validateOrder(order,state,[]),true);
 assert.notEqual(validateOrder({...order,stance:'attack'},state,[]),true);
 state.cities[near].siege={};assert.equal(canRebaseAirGroup(state,army,near),false);
 state.cities[near].siege=null;state.territories[near].owner='other';
 assert.notEqual(validateOrder(order,state,[]),true);
 state.research.player.known=['aviation'];assert.equal(airGroupRange(state,army),0);
});
test('air formations cannot join ground fronts or mix with new land formations',()=>{
 const {state,army,home}=airFixture();
 state.cities[home].garrison.militia=2;
 const form={type:'form_army',civId:'player',territoryId:home,orderId:'air-form',units:{fighter_wing:1,militia:1}};
 assert.notEqual(validateOrder(form,state,[]),true);
 assert.equal(validateOrder({...form,units:{fighter_wing:1}},state,[]),true);
 assert.notEqual(validateOrder({type:'create_front',civId:'player',enemyCivId:'other',armyIds:[army.id],stance:'hold',orderId:'front'},state,[]),true);
 assert.notEqual(validateOrder({type:'reinforce_army',civId:'player',armyId:army.id,unitId:'militia',count:1,orderId:'mix'},state,[]),true);
});

import { airBases, recoverDisplacedAirGroups } from '../honor-of-empires/web/src/sim/systems.js';
test('air groups project nationally from operational bases and evacuate lost bases without teleporting',()=>{
 const {state,army,home,near}=airFixture();
 assert.ok(airBases(state).get('player').some(b=>b.sourceArmyId===army.id));
 state.territories[home].owner='other';
 assert.ok(!(airBases(state).get('player')||[]).some(b=>b.sourceArmyId===army.id));
 recoverDisplacedAirGroups(state);
 assert.equal(army.territoryId,near);
 assert.ok(airBases(state).get('player').some(b=>b.sourceArmyId===army.id));
 state.cities[near].ruins=true;
 recoverDisplacedAirGroups(state);
 assert.equal(army.territoryId,near);
 assert.ok(!(airBases(state).get('player')||[]).some(b=>b.sourceArmyId===army.id));
});

import { planDelegatedAirOrder } from '../honor-of-empires/web/src/sim/ai.js';
test('operational air attachment retains national ownership and does not create land front units',()=>{
 const {state,army}=airFixture();
 state.fronts={front:{id:'front',owner:'player',enemy:'other',armies:['ground'],name:'First Army Group'}};
 const o={type:'attach_air_group',civId:'player',armyId:army.id,frontId:'front',orderId:'support'};
 assert.notEqual(validateOrder(o,state,[]),true);
 state.research.player.known.push('total_war');
 assert.equal(validateOrder(o,state,[]),true);
 const before=structuredClone(army.units);
 applyOrder(state,o,{});
 assert.equal(army.supportFrontId,'front');assert.equal(army.owner,'player');
 assert.deepEqual(army.units,before);assert.deepEqual(state.fronts.front.armies,['ground']);
 applyOrder(state,{...o,frontId:null},{});
 assert.equal(army.supportFrontId,undefined);
});
test('delegated air support improves real front coverage without moving beyond operational range',()=>{
 const {state,army,home}=airFixture();
 army.units={fighter_wing:1};
 state.research.player.known.push('total_war');
 state.diplomacy['other|player']={status:'war'};
 const distance=(a,b)=>Math.hypot(terr(a).lx-terr(b).lx,terr(a).ly-terr(b).ly);
 const base=MAP.ids.find(id=>id!==home&&distance(home,id)<=50&&MAP.ids.some(t=>distance(home,t)>50&&distance(id,t)<=50));
 assert.ok(base);
 const target=MAP.ids.find(t=>distance(home,t)>50&&distance(base,t)<=50);
 state.territories[base]={id:base,owner:'player'};state.cities[base]={territoryId:base,name:'Forward base',buildings:[],garrison:{}};
 state.fronts={front:{id:'front',owner:'player',enemy:'other',armies:['ground'],line:[target]}};
 army.supportFrontId='front';
 const o=planDelegatedAirOrder(state,army);
 assert.ok(o);assert.equal(o.stance,'move');assert.ok(canRebaseAirGroup(state,army,o.targetId));
 assert.ok(distance(o.targetId,target)<=50);
 army.auto=false;assert.equal(planDelegatedAirOrder(state,army),null);
});

import { planNationalAirOrders } from '../honor-of-empires/web/src/sim/ai.js';
import { futureCost, spaceProgramme, naturalColonyGrowthTurn } from '../honor-of-empires/web/src/sim/future.js';
import { orbitalPower } from '../honor-of-empires/web/src/sim/galactic_war.js';
test('AI national air planner forms and attaches actual trained wings through ordinary validation',()=>{
 const {state,army,home}=airFixture();
 state.research.player.known.push('total_war');
 state.diplomacy['other|player']={status:'war'};
 state.fronts={front:{id:'front',owner:'player',enemy:'other',armies:['ground'],line:[home]}};
 const orders=[];
 const emit=p=>{const o={...p,civId:'player',orderId:'ai-air-'+orders.length};if(validateOrder(o,state,orders)!==true)return false;orders.push(o);return true;};
 planNationalAirOrders(state,'player',[state.territories[home]],[],emit);
 assert.equal(orders.length,1);assert.equal(orders[0].type,'form_army');
 assert.deepEqual(orders[0].units,{fighter_wing:2});
 orders.length=0;
 planNationalAirOrders(state,'player',[state.territories[home]],[army],emit);
 assert.equal(orders.length,1);assert.equal(orders[0].type,'attach_air_group');
 assert.equal(army.supportFrontId,undefined);
 applyOrder(state,orders[0],{});
 assert.equal(army.supportFrontId,'front');
 assert.deepEqual(state.fronts.front.armies,['ground']);
});
function spaceFixture(){
 const {state}=unrestFixture(80);
 state.turn=10;
 state.civilizations.player.eraId='future';
 state.research.player.known=['orbital_mechanics','lunar_industry','code_of_laws'];
 state.resources.player={gold:5000,stone:1000};
 state.space={player:{colonies:[{body:'moon',level:1,arriveTurn:10}],done:[],project:null}};
 return {state,col:state.space.player.colonies[0],order:{type:'develop_colony',civId:'player',bodyId:'moon',expectedLevel:1,orderId:'develop'}};
}
test('satellite development pays exactly once, completes after four turns and does not double grow',()=>{
 const {state,col,order}=spaceFixture();
 assert.deepEqual(futureCost(state,order),{gold:360,stone:80});
 assert.equal(validateOrder(order,state,[]),true);
 applyOrder(state,order,{news:()=>{}});
 assert.deepEqual(state.resources.player,{gold:4640,stone:920});
 assert.equal(col.level,1);assert.equal(col.development.completeTurn,14);
 assert.notEqual(validateOrder(order,state,[]),true);
 for(let t=10;t<13;t++){state.turn=t;spaceProgramme(state,()=>{});assert.equal(col.level,1);}
 state.turn=13;spaceProgramme(state,()=>{});assert.equal(col.level,2);assert.equal(col.development,undefined);
 assert.notEqual(validateOrder(order,state,[]),true);
 assert.ok(naturalColonyGrowthTurn(col)>14);
 state.turn=naturalColonyGrowthTurn(col)-1;spaceProgramme(state,()=>{});assert.equal(col.level,3);
 assert.notEqual(validateOrder({...order,expectedLevel:3},state,[]),true);
});
test('space official proposes a costed project without spending and cannot develop unarrived outposts',()=>{
 const {state,col,order}=spaceFixture();
 state.greatPeople.space={id:'space',civId:'player',alive:true,role:'council',assignment:'space',trait:'scholar',level:1};
 state.councils={player:{space:'space'}};
 const before=structuredClone(state.resources.player);
 runCouncilAutomation(state);
 const req=automationRequests(state,'player');
 assert.equal(req.length,1);assert.equal(req[0].category,'order:develop_colony');
 assert.deepEqual(state.resources.player,before);assert.equal(col.development,undefined);
 assert.ok(resolveAutomationRequest(state,'player',req[0].id,true,true).ok);
 runCouncilAutomation(state);
 assert.equal(col.development.targetLevel,2);
 assert.equal(state.resources.player.gold,4640);
 const later=spaceFixture();later.col.arriveTurn=20;
 assert.notEqual(validateOrder(later.order,later.state,[]),true);
 assert.equal(orbitalPower(later.state,'player'),0);
 later.state.turn=20;assert.equal(orbitalPower(later.state,'player'),40);
});

import { orbitalFleetPower, resolveOrbitalEngagements } from '../honor-of-empires/web/src/sim/galactic_war.js';
import { colonyCapacity } from '../honor-of-empires/web/src/sim/future.js';
test('satellite defenses and local craft use paid timed projects and shared capacity',()=>{
 const {state,col}=spaceFixture();
 state.resources.player.manpower=20;
 state.nationTransformations={};
 state.research.player.known.push('planetary_shield','starfighters','orbital_battlestations','void_dreadnoughts');
 const shield={type:'fortify_colony',civId:'player',bodyId:'moon',expectedDefense:0,orderId:'shield'};
 const craft={type:'recruit_colony',civId:'player',bodyId:'moon',unitId:'starfighter_wing',orderId:'wing'};
 assert.notEqual(validateOrder(shield,state,[]),true);
 col.level=2;
 assert.equal(validateOrder(shield,state,[]),true);
 assert.notEqual(validateOrder(craft,state,[shield]),true);
 const gold=state.resources.player.gold,stone=state.resources.player.stone;
 applyOrder(state,shield,{news:()=>{}});
 assert.equal(state.resources.player.gold,gold-350);assert.equal(state.resources.player.stone,stone-100);
 assert.equal(col.defenseLevel,undefined);
 assert.notEqual(validateOrder(craft,state,[]),true);
 state.turn=12;spaceProgramme(state,()=>{});assert.equal(col.defenseLevel,1);
 state.turn=13;
 assert.notEqual(validateOrder(shield,state,[]),true);
 assert.notEqual(validateOrder({...craft,unitId:'void_dreadnought'},state,[]),true);
 const quote=futureCost(state,craft);
 assert.ok(quote.helium3>0,'orbital recruitment must require helium-3');
 assert.match(String(validateOrder(craft,state,[])),/helium3/);
 state.resources.player.helium3=quote.helium3;
 assert.equal(validateOrder(craft,state,[]),true);
 const before=structuredClone(state.resources.player);
 applyOrder(state,craft,{news:()=>{}});
 for(const [k,v] of Object.entries(quote))assert.equal(state.resources.player[k],before[k]-v);
 assert.equal(orbitalFleetPower(state,'player'),0);
 state.turn=14;spaceProgramme(state,()=>{});state.turn=15;
 assert.equal(col.units.starfighter_wing,1);
 assert.ok(orbitalFleetPower(state,'player')>0);
 col.units.starfighter_wing=colonyCapacity(col);
 assert.notEqual(validateOrder(craft,state,[]),true);
});
test('satellite orbital forces participate in wartime combat and shields reduce their losses',()=>{
 const {state,col}=spaceFixture();
 state.research.player.known.push('starfighters','planetary_shield');
 state.research.other.known=['orbital_mechanics','starfighters','lunar_industry'];
 col.level=2;col.defenseLevel=1;col.units={starfighter_wing:4};
 state.space.other={colonies:[{body:'moon',level:2,arriveTurn:10,units:{starfighter_wing:4}}],done:[]};
 state.diplomacy['other|player']={status:'war'};
 assert.equal(orbitalFleetPower(state,'player'),orbitalFleetPower(state,'other'));
 assert.equal(resolveOrbitalEngagements(state),1);
 const enemy=state.space.other.colonies[0];
 const remaining=c=>(c.units.starfighter_wing||0)*(c.hp?.starfighter_wing??1);
 assert.ok(remaining(col)<4);assert.ok(remaining(col)>remaining(enemy));
 assert.equal(resolveOrbitalEngagements(state),0);
});

import { reinforceArmiesFromManpower } from '../honor-of-empires/web/src/sim/military_xp.js';
test('satellite forces recover through the same finite national manpower pool',()=>{
 const {state,col}=spaceFixture();
 state.research.player.known.push('starfighters');
 col.level=2;col.units={starfighter_wing:1};col.hp={starfighter_wing:0.5};col.xp={starfighter_wing:3};
 state.resources.player.manpower=0;
 reinforceArmiesFromManpower(state,()=>1000);
 assert.equal(col.hp.starfighter_wing,0.5);
 state.resources.player.manpower=1;
 reinforceArmiesFromManpower(state,()=>1000);
 assert.equal(col.hp.starfighter_wing,0.72);
 assert.equal(state.resources.player.manpower,0.78);
 assert.ok(col.xp.starfighter_wing<3);
 col.arriveTurn=state.turn+1;
 reinforceArmiesFromManpower(state,()=>1000);
 assert.equal(col.hp.starfighter_wing,0.72);
});


test('directorate leadership changes apply the same bounded loyalty consequences to player and AI',()=>{
 const {state}=unrestFixture(80);
 for(const id of ['player','other']){
  state.civilizations[id].government='military_junta';
  const g=ensureGovernance(state,id);
  g.ruler.age=76;g.blocLoyalty=id==='player'?20:90;
 }
 const prior=Object.fromEntries(Object.entries(state.governance).map(([id,g])=>[id,g.ruler.id]));
 const messages=[];state.turn=10;advanceGovernance(state,x=>messages.push(x));
 const p=state.governance.player,o=state.governance.other;
 assert.notEqual(p.ruler.id,prior.player);assert.notEqual(o.ruler.id,prior.other);
 assert.ok(p.ruler.age<68);assert.ok(o.ruler.age<68);
 assert.deepEqual(p.mods.find(m=>m.id==='directorate_contest'),{id:'directorate_contest',until:16,effects:{stability:-8}});
 assert.deepEqual(o.mods.find(m=>m.id==='directorate_mandate'),{id:'directorate_mandate',until:14,effects:{stability:4}});
 assert.equal(messages.filter(m=>m.kind==='politics'&&m.public).length,2);
 const next=p.ruler.id;state.turn=11;advanceGovernance(state);
 assert.equal(p.ruler.id,next);
});
test('foreign dynastic successions enter the public history and neural rulers are not human dynasties',()=>{
 const {state}=unrestFixture(80);
 state.civilizations.player.government='synth_collective';
 state.civilizations.other.government='monarchy';
 const p=ensureGovernance(state,'player'),o=ensureGovernance(state,'other');
 p.ruler.age=o.ruler.age=76;const id=p.ruler.id,heir=o.designatedHeirId;
 const messages=[];state.turn=10;advanceGovernance(state,m=>messages.push(m));
 assert.equal(p.ruler.id,id);assert.equal(o.ruler.id,heir);
 assert.ok(messages.some(m=>m.public&&m.civIds.includes('other')&&m.kind==='politics'));
});


test('sustained instability can reach a political crisis and good governance can recover it',()=>{
 const {state}=unrestFixture(5);
 state.civilizations.player.government='military_junta';
 const g=ensureGovernance(state,'player');g.ruler.age=18;g.blocLoyalty=50;
 for(let t=1;t<=9;t++){state.turn=t;const before=g.blocLoyalty;advanceGovernance(state);assert.ok(before-g.blocLoyalty<=2);}
 assert.ok(g.blocLoyalty<40);
 state.civilizations.player.stability=85;
 for(let t=10;t<=16;t++){state.turn=t;advanceGovernance(state);}
 assert.ok(g.blocLoyalty>=40);
});


import { quoteGovernanceAutomation, runGovernanceAction } from '../honor-of-empires/web/src/sim/governance.js';
test('steward proposes political support without spending, obeys permissions, cooldown and pause',()=>{
 const {state,province}=unrestFixture(25);
 state.civilizations.player.faith=null;state.territories[province].integration=100;
 state.resources.player={gold:1000,influence:100};
 state.research.player.known=['code_of_laws'];
 state.greatPeople.steward={id:'steward',civId:'player',alive:true,role:'council',assignment:'steward',trait:'administrator',level:1};
 state.councils={player:{steward:'steward'}};
 const g=ensureGovernance(state,'player');g.unity=30;
 const snapshot=structuredClone(state);
 const q=quoteGovernanceAutomation(state,'player','clan_assembly','clan');assert.equal(q.ok,true);assert.deepEqual(q.cost,{influence:10});assert.match(q.summary,/Clan Assembly/);
 assert.deepEqual(state,snapshot);
 runCouncilAutomation(state);
 const requests=automationRequests(state,'player');assert.equal(requests.length,1);
 assert.equal(requests[0].category,'governance:clan_assembly');assert.equal(state.resources.player.influence,100);assert.equal(g.unity,30);
 assert.ok(resolveAutomationRequest(state,'player',requests[0].id,true,true).ok);
 runCouncilAutomation(state);
 assert.equal(state.resources.player.influence,90);assert.equal(g.unity,45);
 runCouncilAutomation(state);assert.equal(state.resources.player.influence,90);
 state.turn=7;state.councilAuto={player:{steward:false}};runCouncilAutomation(state);assert.equal(state.resources.player.influence,90);
 state.civilizations.player.stability=90;g.unity=90;
 assert.equal(quoteGovernanceAutomation(state,'player','clan_assembly','clan').ok,false);
 state.civilizations.player.government='monarchy';
 assert.equal(quoteGovernanceAutomation(state,'player','clan_assembly','clan').ok,false);
});
test('declined or unaffordable political support never executes and dangerous actions have separate permissions',()=>{
 const {state,province}=unrestFixture(20);
 state.civilizations.player.faith=null;state.territories[province].integration=100;
 state.civilizations.player.government='military_junta';
 state.resources.player={gold:500,influence:100};
 state.research.player.known=['code_of_laws'];
 state.greatPeople.steward={id:'steward',civId:'player',alive:true,role:'council',assignment:'steward',trait:'administrator',level:1};
 state.councils={player:{steward:'steward'}};
 const g=ensureGovernance(state,'player');g.blocLoyalty=30;
 runCouncilAutomation(state);const req=automationRequests(state,'player')[0];
 assert.equal(req.category,'governance:party_purge');
 assert.ok(resolveAutomationRequest(state,'player',req.id,false).ok);
 runCouncilAutomation(state);assert.equal(automationRequests(state,'player').length,0);
 assert.equal(state.resources.player.influence,100);assert.equal(g.purgePenaltyUntil,undefined);
 state.turn=7;state.resources.player.influence=25;runCouncilAutomation(state);
 assert.equal(automationRequests(state,'player').length,0);
 assert.equal(state.resources.player.influence,25);
 assert.equal(quoteGovernanceAutomation(state,'player','set_directive','regime').ok,false);
});

test('persistent severe local damage can cause unrest despite national stability, with practical counters',()=>{
 const {state,province}=unrestFixture(75);const t=state.territories[province];
 t.integration=20;t.devastation=70;
 const calm=structuredClone(state);
 calm.territories[province].integration=100;calm.territories[province].devastation=0;
 for(let n=1;n<=6;n++){state.turn=n;unrestTurn(state);if(t.revolt)break;}
 assert.ok(t.revolt?.local);
 for(let n=1;n<=12;n++){calm.turn=n;unrestTurn(calm);}
 assert.equal(calm.territories[province].revolt,undefined,'peaceful diversity alone does not cause rebellion');
 assert.ok(applyAdminDecisionSpecial(state,'player',{special:'regional_autonomy'}));
 assert.equal(t.revolt,undefined);
});

test('piracy emergence does not repeat each peaceful turn after suppression',async()=>{
 const {advancePiracy}=await import('../honor-of-empires/web/src/sim/piracy.js');
 const state={turn:20,civilizations:{a:{id:'a',alive:true},b:{id:'b',alive:true}},research:{a:{known:['sailing']},b:{known:['sailing']}},territories:{},armies:{},piracy:{active:true,globalLevel:0,byCiv:{},charteredUntil:{}}};
 const events=[];
 for(let n=0;n<10;n++){state.turn++;advancePiracy(state,x=>events.push(x));}
 assert.equal(state.piracy.active,false);assert.equal(events.length,0);
});

// MC-11: real validated orders, not just geometric sector partitioning.
test('independent same-enemy fronts can be queued but a formation cannot serve twice',()=>{
 const {state,army}=commandFixture();state.research.player.known=['mechanized_warfare'];
 const other={...army,id:'mc11-second',units:{...army.units}};state.armies[other.id]=other;
 const first={type:'create_front',civId:'player',enemyCivId:'other',armyIds:[army.id],stance:'hold',orderId:'mc11-first'};
 const second={...first,armyIds:[other.id],orderId:'mc11-second-order'};
 assert.equal(validateOrder(first,state,[]),true);assert.equal(validateOrder(second,state,[first]),true);
 assert.notEqual(validateOrder({...second,armyIds:[army.id]},state,[first]),true);
 assert.notEqual(validateOrder({...second,armyIds:[other.id,other.id]},state,[first]),true);
});
