import test from 'node:test';
import assert from 'node:assert/strict';
import {BATCH8_SOUND_SPEC,makeSoundPicker,oldSoundUrl} from '../honor-of-empires/web/src/lab/batch8_sound_variants.js';
test('delivery table enumerates all fifty sound types and 101 versions',()=>{
  assert.equal(Object.keys(BATCH8_SOUND_SPEC).length,50);
  assert.equal(Object.values(BATCH8_SOUND_SPEC).reduce((n,s)=>n+s.versions,0),101);
});
test('uninstalled, incomplete and bad manifest entries preserve legacy audio',()=>{
  const pick=makeSoundPicker({missile_launch:[0,4,1.5], rifle_burst:[]},()=>0);
  assert.equal(pick('air_missile').url,oldSoundUrl('air_missile'));
  assert.equal(pick('rifle_burst').url,oldSoundUrl('rifle_burst'));
  assert.equal(pick('~boom').url,null);
  assert.match(pick('horse_artillery_1760').url,/\/horse_artillery_1760\.ogg$/);
});
test('selects only accepted versions and never repeats where alternatives exist',()=>{
  const pick=makeSoundPicker({missile_launch:[1,2,3],melee_clash:[2,3],sea_ambience:[1]},()=>0);
  const selected=Array.from({length:10},()=>pick('air_missile'));
  assert.ok(selected.every(x=>x.name==='missile_launch'&&x.fallback===oldSoundUrl('air_missile')));
  for(let i=1;i<selected.length;i++)assert.notEqual(selected[i].version,selected[i-1].version);
  assert.equal(pick('melee_clash').version,2);
  assert.equal(pick('melee_clash').version,3);
  assert.equal(pick('hull_creak').loop,true);
  assert.equal(pick('hull_creak').version,1);
});
