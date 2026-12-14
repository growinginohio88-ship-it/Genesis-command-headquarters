import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { PLAYLISTS, MENU_TRACK } from '../honor-of-empires/web/src/ui/music.js';
const root=new URL('../honor-of-empires/web/src/audio/',import.meta.url);
test('production music directory contains only the approved runtime tracks',()=>{
 const active=new Set(Object.values(PLAYLISTS).flatMap(p=>[...p.peace,...p.war]).map(t=>t.file.replace(/^music\//,'')));
 const files=readdirSync(new URL('music/',root)).filter(n=>n.endsWith('.webm'));
 assert.equal(active.size,24);
 assert.deepEqual(new Set(files),active);
 assert.ok(existsSync(new URL(MENU_TRACK.file,root)));
});
