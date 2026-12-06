import test from 'node:test';
import assert from 'node:assert/strict';
import {MAP,terr,generateWorld,createInitialState,historicalNationAnchor,datedScenarioNations} from '../honor-of-empires/web/src/sim/world.js';
import {previewWorld,Session} from '../honor-of-empires/web/src/sim/session.js';
import {ROSTER} from '../honor-of-empires/web/src/data/roster.js';
import {ROSTER_HOMELANDS} from '../honor-of-empires/web/src/data/roster_homelands.js';
import {DATED_CROSSWALK} from '../honor-of-empires/web/src/data/dated_crosswalk.js';
import {ERAS,AI_DENSITY} from '../honor-of-empires/web/src/data/rules.js';
import {advanceConfiguredDisasters} from '../honor-of-empires/web/src/sim/statecraft.js';
import {advanceHistoricalEvents} from '../honor-of-empires/web/src/sim/events.js';
import {validateWonderOrder} from '../honor-of-empires/web/src/sim/wonders.js';
import {paceMult,toSigned} from '../honor-of-empires/web/src/sim/util.js';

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

test('dated snapshots preserve source assigned territory ownership and leave gaps neutral',()=>{
 for(const era of ['bronze','iron','medieval','renaissance','industrial','modern']){
  const roster=datedScenarioNations(era),source=DATED_CROSSWALK[era];
  assert.ok(roster.length>0);
  const all=roster.flatMap(n=>n.territories);
  assert.equal(all.length,new Set(all).size);
  assert.equal(all.length,source.assigned);
  for(const n of roster){assert.ok(n.territories.includes(n.capitalId));assert.ok(n.territories.every(id=>MAP.byId.has(id)));}
  for(const n of [roster[0],roster.at(-1)]){
   const settings={seed:301,aiDensity:'Low',nationSize:'Single',placement:'Dated',startEra:era,selectedNationId:n.id,people:n.people,difficulty:'Classic'};
   const p=previewWorld(settings);
   assert.deepEqual(p.world.playerTerritories,n.territories);
   assert.equal(p.world.owners.size+n.territories.length,source.assigned);
   assert.deepEqual(p.eligible,[n.capitalId]);
   const s=createInitialState({seed:p.seed,settings,playerName:n.name,people:n.people,homelandId:n.capitalId,world:p.world});
   assert.equal(Object.values(s.territories).filter(t=>t.owner==='civ-player').length,n.territories.length);
   assert.equal(Object.values(s.territories).filter(t=>t.owner).length,source.assigned);
   assert.equal(s.civilizations['civ-player'].historicalSourceYear,source.year);
   assert.equal(toSigned(s.calendar),source.year);
   assert.ok(Object.values(s.civilizations).every(c=>c.capitalId&&s.territories[c.capitalId].owner===c.id));
  }
 }
 for(const era of ['ancient','future'])assert.equal(datedScenarioNations(era).length,0);
});
test('starting resources and difficulty change actual opening stocks; custom nation choices persist',()=>{
 const base={seed:18,aiDensity:'Low',nationSize:'Multiple',placement:'Historical',startEra:'iron',selectedNationId:'nat_iron_081',people:'Coastal People',difficulty:'Classic',startingResources:'Standard',customColorHex:'#abcdef',customCapitalName:'Nova Roma',customFlagMotif:'Golden eagle',customTraits:['test-trait'],naturalDisasters:false,wondersEnabled:false,eventsMode:'Off',pace:'Slow'};
 function make(overrides){const settings={...base,...overrides};const p=previewWorld(settings);return createInitialState({seed:p.seed,settings,playerName:'Nova Rome',people:settings.people,homelandId:p.eligible[0],world:p.world});}
 const standard=make({}),modest=make({startingResources:'Modest'}),rich=make({startingResources:'Abundant'}),sandbox=make({startingResources:'Sandbox'}),story=make({difficulty:'Story'}),grand=make({difficulty:'Grandmaster'});
 const gold=s=>s.resources['civ-player'].gold;
 assert.ok(gold(modest)<gold(standard)&&gold(standard)<gold(rich)&&gold(rich)<gold(sandbox));
 assert.ok(gold(story)>gold(standard));
 const aiGold=s=>s.resources[Object.keys(s.civilizations).find(id=>id!=='civ-player')].gold;
 assert.ok(aiGold(grand)>aiGold(standard));
 const c=standard.civilizations['civ-player'];assert.equal(c.displayName,'Nova Rome');assert.equal(c.flagDescription,'Golden eagle');
 assert.equal(standard.cities[c.capitalId].name,'Nova Roma');
 for(const k of ['naturalDisasters','wondersEnabled','eventsMode','pace'])assert.equal(standard.meta.settings[k],base[k]);
});

test('natural disasters toggle gates actual disaster mutation, and rich events trigger more often',()=>{
 const settings={seed:12,aiDensity:'Low',nationSize:'Multiple',placement:'Random',startEra:'ancient',people:'Plains People',difficulty:'Classic',naturalDisasters:false};
 const p=previewWorld(settings);
 const base=createInitialState({seed:p.seed,settings,playerName:'Founders',people:settings.people,homelandId:p.eligible[0],world:p.world});
 const off=structuredClone(base),on=structuredClone(base);
 on.settings.naturalDisasters=true;on.meta.settings.naturalDisasters=true;
 const rng=Object.assign(()=>0,{chance:()=>true,pick:a=>a[0]});
 let count=0;
 advanceConfiguredDisasters(off,rng,()=>1,()=>count++);
 assert.equal(count,0);assert.equal(off.disasterLosses,undefined);
 advanceConfiguredDisasters(on,rng,()=>1,()=>count++);
 assert.ok(count>0);assert.ok(Object.values(on.territories).some(t=>t.disaster));
 const normal=structuredClone(base),rich=structuredClone(base);normal.turn=rich.turn=12;
 normal.settings.eventsMode='Standard';rich.settings.eventsMode='Rich';
 advanceHistoricalEvents(normal,()=>.35,()=>{});advanceHistoricalEvents(rich,()=>.35,()=>{});
 assert.equal(normal.histEvents.pending['civ-player'],undefined);assert.ok(rich.histEvents.pending['civ-player']);
});
for(const [era,placement] of [['ancient','Random'],['bronze','Dated'],['iron','Dated'],['medieval','Historical'],['renaissance','Dated'],['industrial','Historical'],['modern','Dated'],['future','Historical']]){
 test('live first turn '+era+' '+placement,async()=>{
  const n=placement==='Dated'?datedScenarioNations(era)[0]:ROSTER.find(x=>x.era===era);
  const settings={seed:602,aiDensity:'Low',nationSize:'Multiple',placement,startEra:era,selectedNationId:era==='ancient'?null:n.id,people:n.people,difficulty:'Classic',startingResources:'Standard',naturalDisasters:false,wondersEnabled:false,eventsMode:'Off',pace:'Standard'};
  const p=previewWorld(settings);const session=Session.newGame({settings,people:n.people,playerName:n.name,homelandId:p.eligible[0],seed:p.seed,world:p.world});
  const result=await session.endTurn();assert.equal(result.advanced,true,JSON.stringify(result));assert.equal(session.state.turn,1);
 });
}

test('full-map single-territory campaign commits a real first turn', {timeout:120000}, async()=>{
 const n=ROSTER.find(x=>x.id==='nat_modern_191');
 const settings={seed:731,aiDensity:'Full',nationSize:'Single',placement:'Historical',startEra:'modern',selectedNationId:n.id,people:n.people,difficulty:'Classic',startingResources:'Standard',naturalDisasters:false,wondersEnabled:false,eventsMode:'Off',pace:'Standard'};
 const p=previewWorld(settings);
 assert.equal(p.world.owners.size,MAP.ids.length-1);
 const start=Date.now();
 const session=Session.newGame({settings,people:n.people,playerName:n.name,homelandId:p.eligible[0],seed:p.seed,world:p.world});
 const result=await session.endTurn();
 assert.equal(result.advanced,true,JSON.stringify(result));
 assert.equal(session.state.turn,1);
 console.log('FULL_SINGLE_SMOKE '+JSON.stringify({territories:MAP.ids.length,civs:Object.keys(session.state.civilizations).length,desktopRunnerMilliseconds:Date.now()-start}));
});

test('representative dates and source polities match the established era kits',()=>{
 const expected={bronze:[-1500,'Shang Dynasty'],iron:[-200,'Roman Republic'],industrial:[1936,'Union of Soviet Socialist Republics'],modern:[2000,'Russian Federation']};
 for(const [era,[year,name]] of Object.entries(expected)){
  assert.equal(DATED_CROSSWALK[era].year,year);
  assert.ok(datedScenarioNations(era).some(n=>n.name===name));
 }
 assert.ok(datedScenarioNations('iron').some(n=>n.name==='Han Dynasty'));
});
