import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { closeoutSpritePath } from '../honor-of-empires/web/src/ui/map_sprites.js';
import { unitCardArt } from '../honor-of-empires/web/src/ui/art.js';
import { battleClipId, clipMedia } from '../honor-of-empires/web/src/ui/wo025_cinematics.js';
import { futureSceneHtml } from '../honor-of-empires/web/src/ui/future_visuals.js';
const root=new URL('../honor-of-empires/web/',import.meta.url);
function asset(p){const f=new URL(p,root);assert.ok(existsSync(f),p);assert.ok(statSync(f).size>0,p);return p;}
test('all 48 approved missing-art map sprite paths are reachable and era-specific',()=>{
 const paths=new Set();
 for(const c of ['woodland','mountain','plains','coastal','desert','arctic']){
  for(const [type,era,stem] of [['naval_modern_future','modern','era_07_modern_ship_late'],['naval_modern_future','future','era_08_future_ship_late'],['research_future','future','era_08_future_research_hub'],['lumber_late','industrial','era_06_industrial_ww2_lumber_mill']]){
   const p=closeoutSpritePath(c,type,era);assert.ok(p.endsWith('/'+stem+'.webp'),p);paths.add(asset(p));
  }
  assert.equal(closeoutSpritePath(c,'naval_modern_future','industrial'),null);
  assert.equal(closeoutSpritePath(c,'research_future','modern'),null);
  assert.equal(closeoutSpritePath(c,'lumber_late','iron'),null);
 }
 for(const c of ['sub_saharan','south_asian','slavic','steppe','austronesian_pacific','first_nations','circumpolar','andean']){
  for(const [type,era,stem] of [['naval_ww2','industrial','exp_04_naval_units_ship_ww2'],['naval_modern_future','future','exp_04_naval_units_ship_future'],['lumber_late','industrial','exp_02_improvements_late_lumber_mill']]){
   const p=closeoutSpritePath(c,type,era);assert.ok(p.endsWith('/'+stem+'.webp'),p);paths.add(asset(p));
  }
  assert.equal(closeoutSpritePath(c,'naval_modern_future','modern'),null);
 }
 assert.equal(paths.size,48);
 assert.equal(unitCardArt({id:'med_pod_dropship'},{}),'./src/assets/cards/units/med_pod_dropship.webp');
 asset(unitCardArt({id:'med_pod_dropship'},{}));asset('src/assets/keyart/holy_war.webp');asset('src/assets/keyart/peace_treaty.webp');
});
test('six replacement land clips preserve precise era and exclude other battle domains',()=>{
 for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial']){
  assert.equal(battleClipId({eraId:era}),era);
  const media=clipMedia(era);asset(media.video);asset(media.poster);
  assert.notEqual(battleClipId({eraId:era,air:true}),era);
  assert.notEqual(battleClipId({eraId:era,naval:true}),era);
  assert.notEqual(battleClipId({eraId:era,siege:true}),era);
 }
});
test('all original replacement moments have offline stills and playable container headers',()=>{
 for(const id of ['era_advance','heroic_victory','orbital_strike','victory_exodus','war_declared','wonder_built']){
  const path=asset('src/assets/cinematics/'+id+'.mp4');
  assert.equal(readFileSync(new URL(path,root)).toString('ascii',4,8),'ftyp');
  asset('src/assets/cinematics/'+id+'.webp');
 }
 assert.equal(futureSceneHtml('turbolaser_barrage',{cinematics:false}), '');
 assert.ok(futureSceneHtml('turbolaser_barrage',{},false).includes('orbital_strike.mp4'));
 assert.ok(!futureSceneHtml('turbolaser_barrage',{},true).includes('<video'));
});

// Alpha 1.1 manifest and runtime routing checks run with the existing media gate.
import './alpha11_art_audit.test.mjs';
