import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FUTURE_OPERATION_IDS,FUTURE_SCENE_IDS,futureBattleKind,futureCityKind,futureSceneSvg,futureSceneHtml,SPACE_ART_IDS,spaceArtThumb} from '../honor-of-empires/web/src/ui/future_visuals.js';
import {MapVFXEngine} from '../honor-of-empires/web/src/ui/map_vfx.js';
import {SPACE_BODIES,MEGAPROJECTS} from '../honor-of-empires/web/src/data/future.js';
import {GALACTIC_OPS} from '../honor-of-empires/web/src/sim/galactic_war.js';
test('all ten future scenes have unique offline artwork and optional finite animation',()=>{
 assert.equal(FUTURE_SCENE_IDS.length,10);
 const stills=new Set();
 for(const id of FUTURE_SCENE_IDS){
  const still=futureSceneSvg(id),moving=futureSceneSvg(id,true);
  assert.match(still,/viewBox="0 0 960 540"/);
  assert.doesNotMatch(still,/<animate/);
  assert.match(moving,/<animate/);
  assert.doesNotMatch(moving,/repeatCount="indefinite"|https?:\/\/(?!www.w3.org)/);
  assert.doesNotMatch(futureSceneHtml(id,{motion:true}),/<animate/);
  assert.doesNotMatch(futureSceneHtml(id,{},true),/<animate/);
  assert.equal(futureSceneHtml(id,{cinematics:false}),'');
  stills.add(still);
 }
 assert.equal(stills.size,10);
 assert.deepEqual([...FUTURE_OPERATION_IDS].sort(),GALACTIC_OPS.map(o=>o.id).sort());
 assert.equal(futureSceneSvg('unknown',true),'');
});
test('future theater selection is era and event gated',()=>{
 assert.equal(futureBattleKind({eraId:'future'}),'land');
 for(const domain of ['orbital','air','naval'])assert.equal(futureBattleKind({eraId:'future',[domain]:true}),domain);
 assert.equal(futureBattleKind({eraId:'modern'}),null);
 assert.equal(futureBattleKind({eraId:'future',siege:true}),null);
 for(const kind of ['built','settle','upgrade'])assert.equal(futureCityKind({kind},'future',true),'development');
 assert.equal(futureCityKind({kind:'conquest'},'future',true),'capture');
 assert.equal(futureCityKind({kind:'built'},'future',false),null);
 assert.equal(futureCityKind({kind:'built'},'modern',true),null);
});
test('operation VFX use fixed pools and are suppressed by minimal mode or strategic zoom',()=>{
 const v=new MapVFXEngine(),vp={minX:0,minY:0,maxX:100,maxY:100};
 for(const id of FUTURE_OPERATION_IDS)v.spawnFutureOperation(50,50,id,vp,'tactical');
 assert.deepEqual(v.particles.filter(p=>p.active).map(p=>p.operation),FUTURE_OPERATION_IDS);
 v.spawnFutureOperation(500,500,'orbital_drop',vp,'tactical');
 v.spawnFutureOperation(50,50,'bad',vp,'tactical');
 v.spawnFutureOperation(50,50,'orbital_drop',vp,'strategic');
 assert.equal(v.particles.filter(p=>p.active).length,4);
 v.setPerfMode('minimal');
 v.spawnFutureOperation(50,50,'ion_cannon',vp);
 assert.equal(v.particles.filter(p=>p.active).length,0);
 v.setPerfMode('full');v.spawnClash(50,50,'future',vp,'tactical');
 assert.equal(v.particles.find(p=>p.active).kind,'future_contact');
});
test('Galactic operation dispatch has one handler and displays the corresponding visual only on success',()=>{
 const ui=readFileSync('honor-of-empires/web/src/ui/game_ui.js','utf8');
 assert.equal([...ui.matchAll(/if \(a === 'galactic-op'\)/g)].length,1);
 assert.match(ui,/this\.map\.triggerEffect\(opId, tid\)/);
 assert.match(ui,/futureSceneHtml\(opId, this\.prefs, reducedMotion\(\)\)/);
});

test('all space destinations and megaprojects have distinct static thumbnails',()=>{
 assert.deepEqual([...SPACE_ART_IDS].sort(),[...SPACE_BODIES,...MEGAPROJECTS].map(x=>x.id).sort());
 const thumbs=SPACE_ART_IDS.map(spaceArtThumb);
 assert.equal(new Set(thumbs).size,20);assert.ok(!thumbs.includes(spaceArtThumb('overseas')));assert.match(spaceArtThumb('overseas'),/viewBox="0 0 160 120"/);
 for(const thumb of thumbs){assert.match(thumb,/viewBox="0 0 160 120"/);assert.doesNotMatch(thumb,/<animate/);}
 assert.equal(spaceArtThumb('invalid'),'');
});
