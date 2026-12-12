import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { NATIONAL_EQUIPMENT, nationalEquipmentFor } from '../honor-of-empires/web/src/data/cultural_uniques.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { unitCardArt } from '../honor-of-empires/web/src/ui/art.js';
import { NATIONAL_CARD_PATHS } from '../honor-of-empires/web/src/ui/national_card_manifest.js';
const disk = p => existsSync(new URL('../honor-of-empires/web/'+p.replace(/^\.\//,''),import.meta.url));
test('MC12 exact national equipment art routes and generic fallback',()=>{
 let count=0;
 for(const [nationId,models] of Object.entries(NATIONAL_EQUIPMENT))for(const v of models){
  count++;const u=UNIT_BY_ID[v.replaces],civ={nationId};
  const state={civilizations:{x:civ},research:{x:{known:v.gate?[v.gate]:[]}}};
  const expected='./src/assets/cards/national/'+nationId+'/'+u.id+'.webp';
  assert.equal(unitCardArt(u,civ,nationalEquipmentFor(state,'x',u.id)),expected);
  assert.equal(unitCardArt(u,{rosterId:nationId.toUpperCase()},v),expected);
  assert.ok(disk(expected),expected);
  assert.notEqual(unitCardArt(u,civ,null),expected);
  assert.notEqual(unitCardArt(u,{nationId:'unknown'},v),expected);
  if(v.gate){state.research.x.known=[];assert.notEqual(unitCardArt(u,civ,nationalEquipmentFor(state,'x',u.id)),expected);}
 }
 assert.equal(count,41);assert.equal(NATIONAL_CARD_PATHS.size,41);
 const convoy=unitCardArt(UNIT_BY_ID.troopship_convoy,{},null);
 assert.equal(convoy,'./src/assets/cards/ships/troopship_convoy.webp');assert.ok(disk(convoy));
});
