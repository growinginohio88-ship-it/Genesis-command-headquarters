import test from 'node:test';
import assert from 'node:assert/strict';
import { DECISION_BY_ID, UNIT_BY_ID, BUILDING_BY_ID, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { validateOrder, orderCost, applyOrder, upgradeTarget } from '../honor-of-empires/web/src/sim/orders.js';
import { runCouncilAutomation, councilAutomationSkill } from '../honor-of-empires/web/src/sim/council_auto.js';
import { reinforceArmiesFromManpower } from '../honor-of-empires/web/src/sim/military_xp.js';
import { applyR04DecisionSpecial } from '../honor-of-empires/web/src/sim/laws.js';
import { futureCost } from '../honor-of-empires/web/src/sim/future.js';
import { unitManpower } from '../honor-of-empires/web/src/sim/effects.js';
function state() {
 return {turn:20,playerCivilizationId:'c',civilizations:{c:{id:'c',alive:true,isPlayer:true,eraId:'modern',government:'monarchy',capitalId:'home',displayName:'Realm',warExhaustion:55},e:{id:'e',alive:true,eraId:'modern',displayName:'Rival'}},research:{c:{known:['agriculture','code_of_laws','nuclear_fission','fusion_warheads','construction','industrialization']},e:{known:[]}},resources:{c:{gold:10000,influence:300,food:1000,wood:1000,stone:1000,manpower:10,uranium:50,helium3:50}},territories:{home:{id:'home',owner:'c',integration:100,devastation:50},siege:{id:'siege',owner:'c',integration:100,devastation:50}},cities:{home:{territoryId:'home',damage:50,buildings:[],garrison:{}},siege:{territoryId:'siege',damage:50,siege:{by:'e'},buildings:[],garrison:{}}},armies:{},diplomacy:{'c|e':{status:'peace'}},lawsAndDecisions:{c:{laws:[]}},councils:{c:{logistics:'g'}},councilAuto:{c:{logistics:true}},greatPeople:{g:{id:'g',alive:true,civId:'c',level:3,trait:'engineer',role:'council'}},space:{}};
}
test('optional national investments reference real technologies; relief pays exact cost and respects cooldown',()=>{
 for(const id of ['realm_assembly','homefront_relief','veteran_welfare','prestige_patronage','national_renewal','industrial_investment','scientific_endowment','international_congress'])assert.ok(TECH_BY_ID[DECISION_BY_ID[id].requires],id);
 const s=state(),o={type:'decision',civId:'c',decisionId:'homefront_relief',orderId:'d',expectedTurn:s.turn};assert.equal(validateOrder(o,s),true);const cost=orderCost(s,o);const inf=s.resources.c.influence,food=s.resources.c.food;applyOrder(s,o,{news:()=>{}});assert.equal(s.resources.c.influence,inf-cost.influence);assert.equal(s.resources.c.food,food-cost.food);assert.equal(s.civilizations.c.warExhaustion,43);assert.notEqual(validateOrder(o,s),true);
});
test('reconstruction benefits peaceful cities but cannot repair active sieges',()=>{const s=state();applyR04DecisionSpecial(s,'c',DECISION_BY_ID.rebuild_lands,()=>{});assert.equal(s.cities.home.damage,25);assert.equal(s.territories.home.devastation,10);assert.equal(s.cities.siege.damage,50);});
test('logistics delegates reinforcement through manpower; no free soldier health',()=>{const s=state();s.armies.a={id:'a',owner:'c',territoryId:'home',units:{rifle_division:1},hp:{rifle_division:0.5},xp:{rifle_division:3}};s.resources.c.manpower=0;runCouncilAutomation(s,()=>{});assert.equal(s.armies.a.hp.rifle_division,0.5);assert.ok(councilAutomationSkill(s,'c','logistics')>0);reinforceArmiesFromManpower(s,()=>1000,()=>0.1);assert.equal(s.armies.a.hp.rifle_division,0.5);s.resources.c.manpower=1;reinforceArmiesFromManpower(s,()=>1000,()=>0.1);assert.ok(s.armies.a.hp.rifle_division>0.5);assert.ok(s.resources.c.manpower<1);});
test('advanced fuel consumption and aggressive diplomacy are meaningful but not compulsory',()=>{const s=state();assert.ok(UNIT_BY_ID.nuclear_sub.fuel.uranium>0);assert.ok(UNIT_BY_ID.supercarrier.cost.uranium>0);assert.ok(BUILDING_BY_ID.nuclear_plant.fuel.uranium>0);assert.ok(BUILDING_BY_ID.antimatter_reactor.fuel.helium3>0);assert.equal(futureCost(s,{type:'wmd_strike',civId:'c'}).uranium,8);const base={type:'diplomacy',action:'declare_war',civId:'c',targetCivId:'e'};assert.ok(orderCost(s,{...base,warGoal:'conquest'}).influence>orderCost(s,{...base,warGoal:'retaliation'}).influence);assert.equal(orderCost(s,{...base,action:'propose_trade'}).influence,undefined);});
test('upgrading to a larger formation requires additional manpower',()=>{const s=state();s.research.c.known=Object.keys(TECH_BY_ID);const from=Object.values(UNIT_BY_ID).find(u=>{const to=upgradeTarget(s,'c',u.id);return to&&unitManpower(to.id)>unitManpower(u.id)});assert.ok(from);const to=upgradeTarget(s,'c',from.id);s.armies.a={id:'a',owner:'c',units:{[from.id]:2}};const o={type:'upgrade_units',civId:'c',armyId:'a',unitId:from.id};assert.ok(Math.abs(orderCost(s,o).manpower-2*(unitManpower(to.id)-unitManpower(from.id)))<0.001);});

test('default war goal pricing cannot bypass the conquest price',()=>{const s=state(); const o={type:'diplomacy',action:'declare_war',civId:'c',targetCivId:'e'}; assert.equal(orderCost(s,o).influence,orderCost(s,{...o,warGoal:'conquest'}).influence);});

import { strategicPriorities, strategicResearchWeight, strategicLandManpowerTarget } from '../honor-of-empires/web/src/sim/ai.js';
import { aiValueOfEffects } from '../honor-of-empires/web/src/sim/laws.js';
import { authorizeAutomationOrder, automationRequests, resolveAutomationRequest, cancelSeatAutomationRequests } from '../honor-of-empires/web/src/sim/automation_approval.js';

test('F02: national strategic weights are reproducible, distinct, bounded and respond to shortages',()=>{
 const c={id:'realm',cultureId:'woodland',ai:{expansion:.7,aggression:.7},stability:75};
 const militarist=strategicPriorities({...c,aiArchetype:'militaristic'},{seed:73});
 const scientist=strategicPriorities({...c,aiArchetype:'scientific'},{seed:73});
 const commercial=strategicPriorities({...c,aiArchetype:'economic'},{seed:73});
 assert.deepEqual(militarist,strategicPriorities({...c,aiArchetype:'militaristic'},{seed:73}));
 assert.ok(militarist.militarist>scientist.militarist);
 assert.ok(strategicResearchWeight('science',scientist)<strategicResearchWeight('science',militarist));
 assert.ok(strategicResearchWeight('economy',commercial)<strategicResearchWeight('economy',militarist));
 const stressed=strategicPriorities({...c,aiArchetype:'militaristic',warExhaustion:60},{seed:73,foodStress:true,financialStress:true,overextended:true});
 assert.ok(stressed.expansionist<militarist.expansionist && stressed.isolationist>militarist.isolationist);
 assert.ok(Object.values(stressed).every(v=>Number.isFinite(v)&&v>=.55&&v<=1.85));
});
test('F03: law and decision values immediately recognize corruption and diplomatic changes',()=>{
 const s={turn:9,civilizations:{c:{aiArchetype:'balanced',stability:70,corruption:{level:0}}},diplomacy:{'c|e':{status:'peace'}}};
 const effects={attackPct:10,corruptionResistance:10};
 const before=aiValueOfEffects(s,'c',effects);
 s.civilizations.c.corruption.level=50;
 const corrupt=aiValueOfEffects(s,'c',effects);
 assert.ok(corrupt>before);
 s.diplomacy['c|e'].status='war';
 assert.ok(aiValueOfEffects(s,'c',effects)>corrupt);
});
test('F04: paused council and lost governor sources cannot retain or execute outstanding automation approvals',()=>{
 const s={turn:5,playerCivilizationId:'c',resources:{c:{gold:1000}},councilAuto:{c:{war:true}},territories:{home:{owner:'c',automation:true}},armies:{a:{owner:'c',auto:true}}};
 const war={type:'diplomacy',action:'declare_war',targetCivId:'e'};
 assert.equal(authorizeAutomationOrder(s,'c',war,{},'war'),false);
 const id=automationRequests(s,'c')[0].id;
 s.councilAuto.c.war=false;
 assert.equal(automationRequests(s,'c').length,0);
 assert.equal(resolveAutomationRequest(s,'c',id,true).ok,false);
 cancelSeatAutomationRequests(s,'c','war');
 s.councilAuto.c.war=true;
 assert.equal(automationRequests(s,'c').length,0);
 const build={type:'build',territoryId:'home',buildingId:'market'};
 assert.equal(authorizeAutomationOrder(s,'c',build,{gold:1000},null,'home'),false);
 const bid=automationRequests(s,'c')[0].id;
 s.territories.home.owner='e';
 assert.equal(resolveAutomationRequest(s,'c',bid,true).ok,false);
 assert.equal(s.resources.c.gold,1000);
});

test('F02: land recruitment budgets distinguish peacetime national priorities without sacrificing wartime defense',()=>{
 const m={militarist:1.7,isolationist:.7},i={militarist:.75,isolationist:1.7},n={militarist:1,isolationist:1};
 const target=p=>strategicLandManpowerTarget(100,20000,false,p);
 assert.ok(target(m)>target(n)&&target(n)>target(i));
 assert.ok(strategicLandManpowerTarget(100,20000,false,m,true)<target(m));
 assert.equal(strategicLandManpowerTarget(100,20000,true,i,true),48000);
 assert.ok(strategicLandManpowerTarget(100,20000,true,m)>=48000);
 assert.equal(strategicLandManpowerTarget(0,0,false,n),0);
});

test('F04: deceased governor cannot authorize stale spending before policy refresh',()=>{
 const s={turn:9,playerCivilizationId:'c',resources:{c:{gold:1000}},territories:{home:{owner:'c',automation:true,governorId:'g'}},greatPeople:{g:{id:'g',civId:'c',alive:true}}};
 const build={type:'build',territoryId:'home',buildingId:'market'};
 assert.equal(authorizeAutomationOrder(s,'c',build,{gold:1000},null,'home'),false);
 const id=automationRequests(s,'c')[0].id;
 s.greatPeople.g.alive=false;
 assert.equal(s.territories.home.automation,true);
 assert.equal(automationRequests(s,'c').length,0);
 assert.equal(resolveAutomationRequest(s,'c',id,true).ok,false);
 assert.equal(authorizeAutomationOrder(s,'c',build,{gold:20},null,'home'),false);
 assert.equal(s.resources.c.gold,1000);
});
