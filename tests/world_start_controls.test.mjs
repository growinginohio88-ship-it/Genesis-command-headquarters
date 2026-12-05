import test from 'node:test';
import assert from 'node:assert/strict';
import {MAP,terr,generateWorld,createInitialState,historicalNationAnchor} from '../honor-of-empires/web/src/sim/world.js';
import {previewWorld} from '../honor-of-empires/web/src/sim/session.js';
import {ROSTER} from '../honor-of-empires/web/src/data/roster.js';
import {ROSTER_HOMELANDS} from '../honor-of-empires/web/src/data/roster_homelands.js';
import {ERAS,AI_DENSITY} from '../honor-of-empires/web/src/data/rules.js';
import {advanceHistoricalEvents} from '../honor-of-empires/web/src/sim/events.js';
import {validateWonderOrder} from '../honor-of-empires/web/src/sim/wonders.js';
import {paceMult} from '../honor-of-empires/web/src/sim/util.js';

test('every roster nation has explicit coordinates; Carthage is in Tunisia, not Phoenicia',()=>{
 assert.equal(Object.keys(ROSTER_HOMELANDS).length,ROSTER.length);
 for(const n of ROSTER){assert.ok(ROSTER_HOMELANDS[n.id],n.id);const [lon,lat]=historicalNationAnchor(n);assert.ok(Math.abs(lon)<=180&&Math.abs(lat)<=90);}
 assert.deepEqual(ROSTER_HOMELANDS.nat_iron_082,[10,37]);
 assert.deepEqual(ROSTER_HOMELANDS.nat_bronze_053,[35,34]);
});
function connected(ids){
 const set=new Set(ids),seen=new Set([ids[0]]),q=[ids[0]];
 for(let i=0;i<q.length;i++)for(const a of terr(q[i]).adj)if(set.has(a)&&!seen.has(a)){seen.add(a);q.push(a);}
 return seen.size===set.size;
}
for(const era of ERAS)for(const aiDensity of ['Low','Medium','Full'])for(const nationSize of ['Single','Multiple','Historical'])for(const placement of ['Random','Historical']){
 test([era.id,aiDensity,nationSize,placement].join(' / '),()=>{
  const n=ROSTER.find(x=>x.era===era.id);
  const settings={seed:500+era.index,aiDensity,nationSize,placement,startEra:era.id,selectedNationId:era.id==='ancient'?null:n.id,people:n.people,difficulty:'Classic',startingResources:'Standard',pace:'Standard'};
  const w=generateWorld(settings);
  const reserved=w.playerTerritories;
  assert.ok(reserved.length>=1);
  assert.ok(connected(reserved));
  assert.equal(w.owners.size,w.generation.requestedAiTerritories);
  assert.equal(w.owners.size,w.generation.actualAiTerritories);
  if(aiDensity==='Full')assert.equal(w.owners.size+reserved.length,MAP.ids.length);
  else assert.ok(w.owners.size<=Math.round(MAP.ids.length*AI_DENSITY[aiDensity]));
  assert.ok(reserved.every(id=>!w.owners.has(id)));
  const byOwner=new Map();
  for(const [id,key] of w.owners){assert.ok(w.civs[key]);if(!byOwner.has(key))byOwner.set(key,[]);byOwner.get(key).push(id);}
  for(const c of Object.values(w.civs)){const owned=byOwner.get(c.id);assert.ok(owned.includes(c.capitalId));if(nationSize==='Single')assert.equal(owned.length,1);else assert.ok(connected(owned));if(c.nationId){assert.notEqual(c.nationId,settings.selectedNationId);assert.equal(ROSTER.find(x=>x.id===c.nationId).era,era.id);}}
  if(nationSize==='Single')assert.equal(reserved.length,1);
  assert.equal(new Set(Object.values(w.civs).map(c=>c.displayName)).size,Object.keys(w.civs).length);
  if(aiDensity==='Full'&&nationSize==='Single'&&placement==='Historical'&&(era.id==='ancient'||era.id==='modern')){
   const state=createInitialState({seed:settings.seed,settings,playerName:n.name,people:settings.people,homelandId:w.eligible[0],world:w});
   assert.equal(Object.values(state.territories).filter(t=>t.owner==='civ-player').length,1);
   assert.equal(Object.values(state.territories).filter(t=>!t.owner).length,0);
  }
 });
}
test('preview carries choices, reserve and player ownership; repeat seed is deterministic',()=>{
 const settings={seed:419,aiDensity:'Low',nationSize:'Multiple',placement:'Historical',startEra:'modern',selectedNationId:'nat_modern_191',people:'Plains People',difficulty:'Classic'};
 const p=previewWorld(settings),q=previewWorld(settings);
 assert.deepEqual([...p.world.owners],[...q.world.owners]);assert.deepEqual(p.eligible,q.eligible);
 const s=createInitialState({seed:p.seed,settings,playerName:'United States',people:settings.people,homelandId:p.eligible[0],world:p.world});
 assert.equal(Object.values(s.territories).filter(t=>t.owner==='civ-player').length,p.world.playerTerritories.length);
 assert.ok(!p.world.owners.has(p.eligible[0]));
});
test('events off, wonders off and pace values are respected',()=>{
 const state={settings:{eventsMode:'Off',wondersEnabled:false},meta:{settings:{pace:'Standard'}},playerCivilizationId:'civ-player',turn:100,civilizations:{'civ-player':{alive:true,eraId:'ancient'}},resources:{'civ-player':{gold:1000}}};
 advanceHistoricalEvents(state,()=>0,()=>{throw Error('event fired when disabled')});
 assert.equal(state.histEvents,undefined);
 assert.match(validateWonderOrder(state,'civ-player','missing','missing'),/disabled/i);
 function paced(pace){return {settings:{pace},meta:{settings:{pace}}};}
 assert.ok(paceMult(paced('Quick'))>paceMult(paced('Standard')));
 assert.ok(paceMult(paced('Slow'))<paceMult(paced('Standard')));
});
