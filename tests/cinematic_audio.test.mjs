import assert from 'node:assert/strict';
import { cinematicCuePlan } from '../honor-of-empires/web/src/ui/cinematic_audio.js';
import { WO026_MEDIA } from '../honor-of-empires/web/src/ui/wo026_media_manifest.js';
import { CLIP_IDS,clipMedia } from '../honor-of-empires/web/src/ui/wo025_cinematics.js';
assert.equal(Object.keys(WO026_MEDIA).length,30);
for(const [id,media] of Object.entries(WO026_MEDIA)){
 const p=cinematicCuePlan(media.clip,'future');
 assert.ok(p?.cues.length,id);
 assert.ok(p.cues.every(([t,k],i)=>t>=0&&t<1&&k&&(!i||t>=p.cues[i-1][0])),id);
}
for(const id of CLIP_IDS)assert.ok(cinematicCuePlan(clipMedia(id).video),id);
for(const id of ['war_declared','peace_treaty','wonder_built','era_advance','victory_exodus'])assert.ok(cinematicCuePlan(id+'.mp4'));
assert.equal(cinematicCuePlan('cin-022-ancient-naval-warfare.mp4','modern').era,'ancient');
assert.equal(cinematicCuePlan('cin-029-modern-naval-warfare.mp4','ancient').extra.naval,true);
assert.equal(cinematicCuePlan('cin-023-medieval-siege.mp4','future').extra.siege,true);
assert.equal(cinematicCuePlan('unknown.mp4'),null);
console.log('45 registered cinematic cue plans verified; audio playback still requires phone acceptance.');
