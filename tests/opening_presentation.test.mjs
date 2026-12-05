import test from 'node:test';
import assert from 'node:assert/strict';
import {openingProfile,openingIntro} from '../honor-of-empires/web/src/ui/opening_presentation.js';
import {ERAS} from '../honor-of-empires/web/src/data/rules.js';
test('all eight era introductions are distinct, readable and reflect real starting assets',()=>{
 const titles=new Set();
 for(const era of ERAS){
  const p=openingProfile(era.id);assert.ok(p.art);assert.ok(p.guidance);titles.add(p.title);
  const state={playerCivilizationId:'p',civilizations:{p:{id:'p',displayName:'Realm & <test>',eraId:era.id,government:'tribal_council',alive:true},a:{id:'a',alive:true}},territories:{a:{owner:'p'},b:{owner:'p'},c:{owner:'a'}}};
  const intro=openingIntro(state,'Capital & Port');
  assert.match(intro.html,/Realm &amp; &lt;test&gt;/);
  assert.match(intro.html,/Capital &amp; Port/);
  assert.match(intro.html,/<dt>Territories<\/dt><dd>2<\/dd>/);
  assert.match(intro.html,/TURN 0 · PAUSED/);
  if(era.id==='ancient')assert.equal(intro.title,'THE FOUNDING REALM');
  else assert.notEqual(intro.title,'THE FIRST SETTLEMENT');
 }
 assert.equal(titles.size,8);
});
