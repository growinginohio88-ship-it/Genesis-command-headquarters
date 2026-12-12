import test from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, CITY_LEVELS, BUILDING_BY_ID, buildingSlotCount, UNIT_BY_ID, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { STRATEGIC } from '../honor-of-empires/web/src/data/resources.js';
import { ERA_START_PROFILES } from '../honor-of-empires/web/src/data/era_start_profiles.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { generateWorld, eligibleStarts, createInitialState, eraStartConfig, terr } from '../honor-of-empires/web/src/sim/world.js';

for (const era of ERAS) test(era.id+' has consistent era-specific campaign infrastructure',()=>{
 const nation=era.id==='ancient'?null:ROSTER.find(n=>n.era===era.id);
 const people=nation?.people||'Plains People';
 const seed=92342+era.index;
 const settings={seed,startEra:era.id,selectedNationId:nation?.id??null,aiDensity:'Low',difficulty:'Classic',startingResources:'Standard'};
 const world=generateWorld(settings);
 const homelandId=eligibleStarts(world.owners,people,nation?.id)[0];
 assert.ok(homelandId);
 const state=createInitialState({seed,settings,playerName:nation?.name||'Founders',people,homelandId,world});
 const profile=ERA_START_PROFILES[era.id];
 const config=eraStartConfig(era.id);
 const player=state.civilizations['civ-player'];
 const city=state.cities[player.capitalId];
 assert.equal(state.calendar.eraId,era.id);
 if(!profile){
   assert.equal(city.level,1);assert.equal(city.buildings.length,0);assert.equal(state.territories[homelandId].roads,0);
   assert.deepEqual(Object.values(state.armies).find(a=>a.owner===player.id).units,{warriors:3});
   return;
 }
 assert.equal(city.level,profile.capitalLevel);
 assert.equal(state.territories[homelandId].roads,profile.roads);
 assert.ok(city.buildings.includes(profile.capital[0]));
 for(const civ of Object.values(state.civilizations)){
   const known=state.research[civ.id].known;
   const capital=state.cities[civ.capitalId];
   assert.equal(capital.level,profile.capitalLevel);
   const army=Object.values(state.armies).find(a=>a.owner===civ.id);
   assert.ok(!('warriors' in army.units));
   assert.ok(army.units[profile.garrison]>0);
   for(const [id,count] of Object.entries(config.units))assert.ok(army.units[id]>=count);
   for(const [id,amount] of Object.entries(profile.stocks)){
     const resource=STRATEGIC.find(r=>r.id===id);
     if(known.includes(resource.reveal))assert.equal(state.resources[civ.id][id],amount);
   }
   for(const [id,count] of Object.entries(army.units)){assert.ok(count>0);const u=UNIT_BY_ID[id];assert.ok(u);if(u.requires)assert.ok(known.includes(u.requires),id+' prerequisite');}
   for(const c of Object.values(state.cities).filter(c=>state.territories[c.territoryId].owner===civ.id)){
     const level=CITY_LEVELS.find(l=>l.level===c.level);
     assert.ok(state.territories[c.territoryId].pop>=level.minPop);
     assert.ok(buildingSlotCount(c.buildings)<=level.slots,'ordinary buildings fit; defenses occupy their separate slots');
     assert.equal(new Set(c.buildings).size,c.buildings.length);
     assert.equal(c.walls,Math.max(0,...c.buildings.map(id=>BUILDING_BY_ID[id].effects?.walls||0)));
     assert.ok(c.garrison[profile.garrison]>0);
     for(const id of c.buildings){const b=BUILDING_BY_ID[id];if(b.requires)assert.ok(known.includes(b.requires),id+' technology');if(b.coastal)assert.ok(terr(c.territoryId).coastal);if(b.replaces)assert.ok(!c.buildings.includes(b.replaces));}
   }
   const next=Object.values(TECH_BY_ID).find(t=>t.breakthrough&&t.era===era.id&&t.advancesTo!==era.id);
   if(next)assert.ok(!known.includes(next.id),'next era must remain researchable');
 }
});
