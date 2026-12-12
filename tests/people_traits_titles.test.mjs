import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLES } from '../honor-of-empires/web/src/data/rules.js';
import { CULTURAL_PILLARS } from '../honor-of-empires/web/src/data/cultural_pillars.js';
import { GREAT_PERSON_TRAITS, TRAIT_BY_ID, CIVILIAN_GP_TITLES, civilianTitleFor, greatPersonRosterTitle } from '../honor-of-empires/web/src/data/cultures.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { isArmyInSupply } from '../honor-of-empires/web/src/sim/war_depth.js';
const six=['Woodland People','Mountain People','Plains People','Coastal People','Desert People','Arctic People'];
test('six starting peoples retain both complete additive layers',()=>{
 assert.deepEqual(Object.keys(PEOPLES).sort(),[...six].sort());
 assert.deepEqual(Object.keys(CULTURAL_PILLARS).sort(),[...six].sort());
 for(const n of six){assert.ok(PEOPLES[n].effects);assert.ok(CULTURAL_PILLARS[n].effects);assert.ok(CULTURAL_PILLARS[n].uniqueBuild);assert.ok(CULTURAL_PILLARS[n].uniqueUnits);}
});
test('core and signature package values are preserved separately',()=>{
 assert.equal(PEOPLES['Woodland People'].effects.woodPct,20);
 assert.equal(PEOPLES['Mountain People'].effects.stonePct,20);
 assert.equal(PEOPLES['Plains People'].effects.foodPct,18);
 assert.equal(PEOPLES['Coastal People'].effects.coastalFoodPct,18);
 assert.equal(PEOPLES['Desert People'].effects.desertFertility,0.55);
 assert.equal(PEOPLES['Arctic People'].effects.goldPct,-8);
 assert.equal(CULTURAL_PILLARS['Woodland People'].effects.woodPct,10);
 assert.equal(CULTURAL_PILLARS['Mountain People'].effects.tradePct,12);
 assert.equal(CULTURAL_PILLARS['Plains People'].extraSupplyReach,1);
 assert.equal(CULTURAL_PILLARS['Coastal People'].effects.navalPct,12);
 assert.equal(CULTURAL_PILLARS['Desert People'].effects.goldPct,10);
 assert.equal(CULTURAL_PILLARS['Arctic People'].effects.buildSpeed,12);
});
test('every registered Great Person trait has all four era title tiers',()=>{
 assert.equal(Object.keys(CIVILIAN_GP_TITLES).length,GREAT_PERSON_TRAITS.length);
 for(const t of GREAT_PERSON_TRAITS){assert.ok(TRAIT_BY_ID[t.id]);for(const era of ['ancient','medieval','modern','future'])assert.ok(CIVILIAN_GP_TITLES[t.id]?.[era]);}
});
test('civilian titles map all eight game eras',()=>{
 assert.equal(civilianTitleFor('administrator','ancient'),'Steward');
 assert.equal(civilianTitleFor('administrator','bronze'),'Steward');
 assert.equal(civilianTitleFor('administrator','iron'),'Steward');
 assert.equal(civilianTitleFor('administrator','medieval'),'High Steward');
 assert.equal(civilianTitleFor('administrator','renaissance'),'High Steward');
 assert.equal(civilianTitleFor('administrator','industrial'),'Administrator');
 assert.equal(civilianTitleFor('administrator','modern'),'Administrator');
 assert.equal(civilianTitleFor('administrator','future'),'Systems Administrator');
 assert.equal(civilianTitleFor('missing','future'),'Notable');
 assert.equal(greatPersonRosterTitle('administrator','medieval','governor'),'High Steward (Administrator)');
 assert.equal(greatPersonRosterTitle('tactician','future','general'),'Tactician');
 assert.equal(greatPersonRosterTitle('administrator','medieval','governor','monarchy'),'Royal High Steward (Administrator)');
 assert.equal(greatPersonRosterTitle('tactician','future','general','military_junta'),'Command Tactician');
});

test('Plains relay package extends neutral-corridor supply reach by one territory',()=>{
 let pair=null;
 for(const start of MAP.ids){
  const distance=new Map([[start,0]]), queue=[start];
  for(let i=0;i<queue.length&&!pair;i++){
   const cur=queue[i], d=distance.get(cur);
   if(d===3){pair={start,destination:cur};break;}
   for(const nb of terr(cur)?.adj||[]) if(!distance.has(nb)){distance.set(nb,d+1);queue.push(nb);}
  }
  if(pair)break;
 }
 assert.ok(pair,'map must contain a three-edge land route');
 const territories=Object.fromEntries(MAP.ids.map(id=>[id,{owner:null,roads:0}]));
 territories[pair.destination].owner='c';
 const state={turn:1,territories,civilizations:{c:{people:'Plains People',capitalId:pair.destination}},cities:{[pair.destination]:{buildings:[]}},armies:{},diplomacy:{}};
 const army={owner:'c',territoryId:pair.start,units:{}};
 assert.equal(isArmyInSupply(state,army),true,'Plains relay reach covers the third neutral step');
 state.civilizations.c.people='Woodland People';
 assert.equal(isArmyInSupply(state,army),false,'other starting peoples retain the base two-step reach');
});