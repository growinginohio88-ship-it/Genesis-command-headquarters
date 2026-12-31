import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {installedBatch8Sounds} from '../honor-of-empires/web/src/lab/batch8_sound_manifest.js';
import {BATCH8_SOUND_SPEC,makeSoundPicker} from '../honor-of-empires/web/src/lab/batch8_sound_variants.js';
const dir=new URL('../honor-of-empires/web/src/assets/combat/bc06/sfx/',import.meta.url);
test('installed versions resolve to Ogg binaries and excluded slots retain fallbacks',()=>{
 let count=0,bytes=0;
 for(const [name,nums] of Object.entries(installedBatch8Sounds)){
  assert.ok(BATCH8_SOUND_SPEC[name]);assert.equal(new Set(nums).size,nums.length);
  for(const v of nums){assert.ok(v>=1&&v<=BATCH8_SOUND_SPEC[name].versions);const b=readFileSync(new URL('sfx_'+name+'_'+v+'.ogg',dir));assert.equal(b.subarray(0,4).toString(),'OggS');count++;bytes+=b.length;}
 }
 assert.equal(count,84);assert.ok(bytes<=4500000);
 const pick=makeSoundPicker();for(const [name,versions] of Object.entries(installedBatch8Sounds)){const a=pick(name),b=pick(name);assert.ok(existsSync(new URL(a.url.split('/').at(-1),dir)));if(versions.length>1)assert.notEqual(a.version,b.version);}
 for(const name of ['aircraft_hit','energy_beam','warning'])assert.ok(existsSync(new URL(pick(name).url.split('/').at(-1),dir)));
});

test('all seventeen original rejected versions are absent from the installed manifest',()=>{
 const excluded=['arrow_volley_1','arrow_volley_3','nuclear_blast_1','energy_salvo_3','field_cannon_3','naval_salvo_3','trench_bombardment_2','war_cry_1','war_cry_2','ui_defeat_1','air_raid_siren_1','aircraft_hit_1','aircraft_hit_2','energy_beam_1','energy_beam_2','ui_new_age_1','ui_victory_1'];
 for(const slot of excluded){
  const i=slot.lastIndexOf('_'),name=slot.slice(0,i),v=Number(slot.slice(i+1));
  assert.ok(!(installedBatch8Sounds[name]||[]).includes(v),slot);
  assert.ok(!existsSync(new URL('sfx_'+slot+'.ogg',dir)),slot);
 }
});
