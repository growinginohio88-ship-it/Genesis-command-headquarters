import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLES } from '../honor-of-empires/web/src/data/rules.js';
import { CULTURAL_PILLARS } from '../honor-of-empires/web/src/data/cultural_pillars.js';
import { GREAT_PERSON_TRAITS, TRAIT_BY_ID, CIVILIAN_GP_TITLES, civilianTitleFor, greatPersonRosterTitle } from '../honor-of-empires/web/src/data/cultures.js';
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
});
