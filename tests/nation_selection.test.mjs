import test from 'node:test';
import assert from 'node:assert/strict';
import {ROSTER} from '../honor-of-empires/web/src/data/roster.js';
import {ERAS} from '../honor-of-empires/web/src/data/rules.js';
import {FOUNDING_PEOPLES,eraNations,featuredNations,nationOptionsHtml,nationDossierHtml,featuredCardHtml} from '../honor-of-empires/web/src/ui/nation_selection.js';
test('all roster nations are selectable and featured nations are exactly six per later era',()=>{
 assert.equal(FOUNDING_PEOPLES.length,6);
 for(const e of ERAS){
  const roster=eraNations(e.id),featured=featuredNations(e.id),html=nationOptionsHtml(e.id);
  assert.equal(roster.length,ROSTER.filter(n=>n.era===e.id).length);
  for(const n of roster){assert.match(html,new RegExp('value="'+n.id+'"'));assert.match(nationDossierHtml(n),/nation-dossier/);}
  if(e.id==='ancient'){assert.equal(featured.length,0);for(const p of FOUNDING_PEOPLES)assert.ok(html.includes('people:'+p));}
  else{assert.equal(featured.length,6);assert.equal(new Set(featured.map(n=>n.id)).size,6);for(const n of featured){assert.equal(n.era,e.id);assert.ok(featuredCardHtml(n).includes(n.id));}}
 }
});
