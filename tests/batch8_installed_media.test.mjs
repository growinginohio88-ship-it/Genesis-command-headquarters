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
