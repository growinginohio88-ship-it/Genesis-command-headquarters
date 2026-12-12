import test from 'node:test';
import assert from 'node:assert/strict';
test('music starts once before gesture, unlocks on gesture, survives scene races and mutes pending playback',async()=>{
 const players=[],listeners=new Map(),jobs=[];
 const saved={document:globalThis.document,window:globalThis.window,Audio:globalThis.Audio,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,requestAnimationFrame:globalThis.requestAnimationFrame};
 globalThis.document={hidden:false,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:(k,f)=>{if(listeners.get(k)===f)listeners.delete(k);}};
 globalThis.window={addEventListener:()=>{}};
 globalThis.setTimeout=(f,delay)=>{const job={f,delay};jobs.push(job);return job;};
 globalThis.clearTimeout=job=>{if(job)job.cancelled=true;};
 globalThis.requestAnimationFrame=()=>{};
 globalThis.Audio=class{
  constructor(){players.push(this);this.paused=true;this.volume=0;this.requests=[];this.events={};}
  addEventListener(k,f){this.events[k]=f;}
  play(){this.paused=false;return new Promise((resolve,reject)=>this.requests.push({resolve,reject}));}
  pause(){this.paused=true;}
 };
 const flush=async()=>{await Promise.resolve();await Promise.resolve();};
 const drain=()=>{for(const j of jobs.splice(0))if(!j.cancelled)j.f();};
 try{
  const m=await import('../honor-of-empires/web/src/ui/music.js?phase9race');
  m.menuMusic();m.menuMusic();
  assert.equal(players.length,1);assert.equal(players[0].requests.length,1);
  players[0].requests[0].reject(Object.assign(Error('gesture required'),{name:'NotAllowedError'}));await flush();
  assert.ok(listeners.has('pointerdown'));listeners.get('pointerdown')();
  players[0].requests[1].resolve();await flush();
  assert.equal(m.nowPlaying().file,m.MENU_TRACK.file);
  m.eraMusic('iron',false);m.eraMusic('iron',false);
  assert.equal(players[1].requests.length,1);
  m.eraMusic('iron',true);assert.equal(players[1].requests.length,2);
  players[1].requests[0].resolve();await flush();assert.equal(players[1].paused,false,'superseded promise must not pause reused deck');
  players[1].requests[1].resolve();await flush();
  assert.ok(m.PLAYLISTS.iron.war.some(t=>t.file===m.nowPlaying().file));
  m.eraMusic('modern',false);
  const current=players[0].requests.at(-1);
  m.applyMusicPrefs({music:false,musicVol:25});current.resolve();await flush();drain();
  assert.ok(players.every(p=>p.paused));
  m.applyMusicPrefs({music:true,musicVol:25});
  players[0].requests.at(-1).resolve();await flush();
  assert.ok(m.PLAYLISTS.modern.peace.some(t=>t.file===m.nowPlaying().file));
  m.setMusicBackgrounded(true);drain();assert.ok(players.every(p=>p.paused));
  m.setMusicBackgrounded(false);players[0].requests.at(-1).resolve();await flush();
  assert.equal(players[0].paused,false);
  m.stopMusic(0);drain();assert.ok(players.every(p=>p.paused));
 }finally{for(const [k,v] of Object.entries(saved)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});
