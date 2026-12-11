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
  const cost=quoteFieldWork(s,pid,tid,'trenches').cost;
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
