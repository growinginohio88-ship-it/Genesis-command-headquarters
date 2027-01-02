import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { MENU_TRACK, PLAYLISTS } from '../web/src/ui/music.js';
const audit=JSON.parse(readFileSync('rc-evidence/rc02-music-audit.json','utf8'));
const active=new Map([MENU_TRACK,...Object.values(PLAYLISTS).flatMap(p=>[...p.peace,...p.war])].map(t=>['honor-of-empires/web/src/audio/'+t.file,t]));
for(const r of audit.tracks){
 const t=active.get(r.path);
 r.in_active_playlist=!!t;
 if(t&&r.peak_dbfs!=null){
  r.track_level=t.level??1;
  r.after_track_trim_dbfs=Math.round((r.peak_dbfs+20*Math.log10(r.track_level))*10000)/10000;
  // Existing runtime ceiling at slider 100: two decks linearly crossfade.
  r.at_slider_max_dbfs=Math.round((r.after_track_trim_dbfs+20*Math.log10(.55))*10000)/10000;
 }
}
const near=audit.tracks.filter(r=>r.near_full_scale);
audit.runtime_scope='Existing per-track trims plus runtime 0.55 ceiling. Sample peak estimate, not listening or Android output evidence.';
writeFileSync('rc-evidence/rc02-music-runtime-audit.json',JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify({activeTracks:active.size,rawNearFullScale:near},null,2));
for(const r of near.filter(r=>r.in_active_playlist))assert.ok(r.after_track_trim_dbfs<=-1,r.path+' lacks track headroom');
