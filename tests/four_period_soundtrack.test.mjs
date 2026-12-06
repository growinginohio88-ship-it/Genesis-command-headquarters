import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { MUSIC_PERIODS, ERA_MUSIC_PERIOD, PLAYLISTS, MENU_TRACK, SOUNDTRACK_FILES, musicPeriod, pickMusicTrack } from '../honor-of-empires/web/src/ui/music.js';
const root=fileURLToPath(new URL('../honor-of-empires/web/src/audio/',import.meta.url));
assert.equal(Object.keys(MUSIC_PERIODS).length,4);
assert.equal(SOUNDTRACK_FILES.length,25);
assert.equal(new Set(SOUNDTRACK_FILES).size,25);
assert.equal(MENU_TRACK.file,'menu_valkyries.webm');
assert.deepEqual(ERA_MUSIC_PERIOD,{ancient:'civilization',bronze:'civilization',iron:'civilization',medieval:'kingdoms',renaissance:'kingdoms',industrial:'industry',world_wars:'industry',modern:'tomorrow',future:'tomorrow'});
for(const [era,period] of Object.entries(ERA_MUSIC_PERIOD)){
 assert.equal(musicPeriod(era),period);
 assert.equal(PLAYLISTS[era],MUSIC_PERIODS[period]);
}
for(const period of Object.values(MUSIC_PERIODS)){
 for(const mood of ['peace','war']){
  const list=period[mood], history=[];
  assert.equal(list.length,3);
  for(let i=0;i<30;i++){
   const chosen=pickMusicTrack(list,history,()=>0);
   assert.ok(!history.slice(-2).includes(chosen.file));
   history.push(chosen.file);
  }
 }
}
for(const name of SOUNDTRACK_FILES){
 const b=await readFile(path.join(root,name));
 assert.equal(b.subarray(0,4).toString('hex'),'1a45dfa3',name+' must remain a WebM recording');
}
console.log('Verified 25 approved recordings, 4 music periods, all era routes and nonrepeating rotation.');
