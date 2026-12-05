import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CLIP_IDS,battleClipId,cityClipId,clipMedia,videoAllowed} from '../honor-of-empires/web/src/ui/wo025_cinematics.js';
test('all approved cinematic clips and exact posters exist offline, with unique content',()=>{
 const hashes=new Set();
 for(const id of CLIP_IDS){ const {video,poster}=clipMedia(id); const v=readFileSync('honor-of-empires/web/'+video), p=readFileSync('honor-of-empires/web/'+poster); assert.equal(v.toString('ascii',4,8),'ftyp'); assert.equal(p.toString('ascii',8,12),'WEBP'); for(const data of [v,p])hashes.add(createHash('sha256').update(data).digest('hex')); }
 assert.equal(hashes.size,20);
});
test('cinematic selectors never use wrong domain or era',()=>{
 for(const eraId of CLIP_IDS.slice(0,7))assert.equal(battleClipId({eraId}),eraId);
 assert.equal(battleClipId({eraId:'world_wars'}),'industrial');
 assert.equal(battleClipId({eraId:'future'}),null);
 assert.equal(battleClipId({eraId:'medieval',naval:true}),'naval');
 assert.equal(battleClipId({eraId:'modern',naval:true}),null);
 assert.equal(battleClipId({eraId:'ancient',siege:true}),null);
 assert.equal(battleClipId({eraId:'modern',air:true}),null);
 assert.equal(cityClipId({kind:'upgrade'},'medieval',true),'city_development');
 assert.equal(cityClipId({kind:'conquest',text:'Realm captures city'},'medieval',true),null);
 assert.equal(cityClipId({kind:'conquest',text:'Realm sacks city'},'medieval',true),'city_capture');
 assert.equal(cityClipId({kind:'upgrade'},'modern',true),null);
 assert.equal(cityClipId({kind:'built'},'medieval',false),null);
 assert.equal(videoAllowed({},false),true);assert.equal(videoAllowed({motion:true},false),false);assert.equal(videoAllowed({},true),false);assert.equal(videoAllowed({cinematics:false},false),false);
});
