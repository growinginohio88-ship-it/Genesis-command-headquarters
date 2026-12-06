import test from 'node:test';
import assert from 'node:assert/strict';
import { forgedPortraitFor } from '../honor-of-empires/web/src/ui/portrait_forge.js';
import { readFileSync,existsSync } from 'node:fs';
const root='honor-of-empires/web/';
test('Roman portrait routing uses reviewed classical paintings and is stable when appointed',()=>{
 const c={cultureId:'italic',people:'Mountain People',eraId:'iron'};
 const male=new Set(['mountain_01','mountain_10','coastal_01','wo002_coastal','wo002_mountain']);
 for(let i=0;i<50;i++){
  const g={id:'gp-'+i,name:'Marcus Fabius',cultureId:'italic',portraitEra:'iron',role:'none'};
  const a=forgedPortraitFor(g,c).src;
  assert.ok(male.has(a.split('/').pop().replace('.webp','')));
  assert.equal(a,forgedPortraitFor({...g,role:'general'},c).src);
  assert.ok(existsSync(root+a.replace(/^\.\//,'')));
 }
 const female=forgedPortraitFor({name:'Julia Fabius',cultureId:'italic',portraitEra:'ancient'},c).src;
 assert.match(female,/coastal_09\.webp$/);
});
test('core UI uses only three army tabs, explicit menu and plain recruitment cost',()=>{
 const s=readFileSync(root+'src/ui/game_ui.js','utf8');
 assert.ok(s.includes("[['roster','Roster'],['orders','Orders'],['manage','Manage']]"));
 assert.ok(s.includes('Settings and saves">Menu'));
 assert.ok(s.includes('esc(plainCost(orderCost'));
 assert.ok(s.includes('data-rec-branch'));
});
