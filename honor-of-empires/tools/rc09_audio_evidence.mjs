import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {victoryWav} from './rc09_victory_synth.mjs';
import assert from 'node:assert/strict';
const path=new URL('../web/src/assets/combat/bc06/sfx/rc09_victory.wav',import.meta.url);
const wav=readFileSync(path),recreated=Buffer.from(victoryWav());
assert.deepEqual(wav,recreated);
let peak=0,sq=0,clipped=0,n=(wav.length-44)/2;
for(let i=0;i<n;i++){const x=wav.readInt16LE(44+2*i)/32768;peak=Math.max(peak,Math.abs(x));sq+=x*x;if(Math.abs(x)>=.9999)clipped++;}
const evidence={durationSeconds:n/wav.readUInt32LE(24),bytes:wav.length,deflateBytes:deflateRawSync(wav).length,peakDbFS:20*Math.log10(peak),rmsDbFS:10*Math.log10(sq/n),clippedSamples:clipped,subjectiveAudition:'pending'};
assert.equal(clipped,0);assert.ok(peak<=.75&&peak>.5);
mkdirSync('rc09-evidence',{recursive:true});writeFileSync('rc09-evidence/rc09-victory.wav',wav);writeFileSync('rc09-evidence/audio.json',JSON.stringify(evidence,null,2));console.log(evidence);
