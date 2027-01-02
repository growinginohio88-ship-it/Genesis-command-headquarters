import test from 'node:test';
import assert from 'node:assert/strict';
import {batch8Foot,batch8Vehicle,batch8PoseViews} from '../honor-of-empires/web/src/lab/bc06_assets.js';
test('damaged vehicle pose cannot appear until loss is reported',()=>{
 for(const url of ['/miniatures/land/land_modern_armor.webp','/miniatures/naval/naval_battleship.webp','/miniatures/air/air_prop_fighter.webp','/miniatures/orbital/orbital_cruiser.webp']){
  assert.ok(batch8Vehicle(url));assert.ok(!batch8PoseViews(url,false).includes('768'));assert.ok(batch8PoseViews(url,true).includes('768'));
 }
 assert.equal(batch8Foot('/miniatures/land/land_ancient_spear.webp'),243/256);
 assert.equal(batch8Foot('/miniatures/air/air_prop_fighter.webp'),.5);
});
