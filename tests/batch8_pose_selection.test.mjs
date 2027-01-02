import test from 'node:test';
import assert from 'node:assert/strict';
import {batch8Foot,batch8PoseViews} from '../honor-of-empires/web/src/lab/bc06_assets.js';
test('damaged vehicle pose cannot appear until loss is reported',()=>{
 for(const url of ['/miniatures/land/land_modern_armor.webp','/miniatures/naval/naval_battleship.webp','/miniatures/air/air_prop_fighter.webp','/miniatures/orbital/orbital_cruiser.webp']){
  assert.ok(!batch8PoseViews(url,false).includes('768'));assert.ok(batch8PoseViews(url,true).includes('768'));
 }
 assert.equal(batch8Foot('/miniatures/land/land_ancient_spear.webp'),243/256);
 assert.equal(batch8Foot('/miniatures/air/air_prop_fighter.webp'),.5);
});

test('every soldier with a painted fallen pose has the picture, and machines without one keep their own', async () => {
  const { batch8Fallen } = await import('../honor-of-empires/web/src/lab/bc06_assets.js'), { readdirSync, existsSync } = await import('node:fs');
  const dir = 'honor-of-empires/web/src/assets/combat/bc06/miniatures/', painted = readdirSync(dir + 'fallen');
  assert.equal(painted.length, 28);
  for (const file of painted) { assert.ok(existsSync(dir + 'land/' + file), file); assert.ok(batch8Fallen('x/miniatures/land/' + file)?.endsWith('/fallen/' + file), file); }
  assert.equal(batch8Fallen('x/miniatures/land/land_modern_armor.webp'), null);
  assert.equal(batch8Fallen('x/miniatures/naval/naval_cruiser.webp'), null);
});
