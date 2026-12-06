import { createCinematicSfx } from './sfx.js';
import { setCinematicMusicDuck } from './music.js';

// Scene-relative cue palettes, not invented frame-by-frame impact timings.
// Space exterior sounds are cinematic score-like impressions, not literal sound in vacuum.
const profiles={
 land:[[0,'war'],[.21,'battle'],[.55,'battle_impact'],[.77,'battle']],
 naval:[[0,'sea'],[.22,'battle'],[.55,'sea'],[.76,'battle']],
 air:[[0,'air'],[.30,'air'],[.68,'battle_impact']],
 siege:[[0,'wind'],[.19,'wood'],[.45,'battle'],[.74,'battle_impact']],
 space:[[0,'space'],[.25,'engine'],[.53,'space'],[.79,'research']],
 orbital:[[0,'space'],[.20,'orbital'],[.52,'space'],[.74,'orbital']],
 develop:[[0,'wind'],[.23,'build'],[.49,'build'],[.79,'triumph']],
 capture:[[0,'wind'],[.30,'battle'],[.69,'battle_impact']],
 launch:[[0,'engine'],[.23,'engine'],[.51,'engine'],[.79,'space']],
 peaceful:[[0,'wind'],[.28,'research'],[.68,'triumph']],
 era:[[0,'space'],[.26,'research'],[.67,'triumph']],
 wonder:[[0,'build'],[.38,'research'],[.70,'triumph']],
 peace:[[0,'wind'],[.25,'decree'],[.70,'triumph']]
};
const numbered=[
 ['land'],['air'],['naval'],['orbital','future'],['launch','future'],['orbital','future'],['orbital','future'],['space','future'],['develop','future'],['capture','future'],['siege','future'],['launch','future'],['space','future'],['space','future'],['space','future'],['launch','future'],['launch','future'],['space','future'],['launch','future'],['space','future'],['era','future'],['naval','ancient'],['siege','medieval'],['naval','renaissance'],['land','industrial'],['naval','industrial'],['air','industrial'],['land','modern'],['naval','modern'],['air','modern']
];
const eras=new Set(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']);
export function cinematicCuePlan(url, era='ancient', report=null) {
 const name=String(url||'').split(/[?#]/)[0].split('/').pop()||'';
 era=era==='world_wars'?'industrial':eras.has(era)?era:'ancient';
 const n=/^cin-(\d{3})-.*\.mp4$/i.exec(name);
 let key, fixed;
 if(n) [key,fixed]=numbered[Number(n[1])-1]||[];
 else if(name==='naval.mp4'){key='naval';fixed='medieval';}
 else if(name==='city_development.mp4')key='develop';
 else if(name==='city_capture.mp4')key='capture';
 else if(name==='war_declared.mp4')key='land';
 else if(name==='peace_treaty.mp4')key='peace';
 else if(name==='wonder_built.mp4')key='wonder';
 else if(name==='era_advance.mp4')key='era';
 else if(name==='victory_exodus.mp4'){key='space';fixed='future';}
 else if(eras.has(name.replace('.mp4',''))){key='land';fixed=name.replace('.mp4','');}
 if(!profiles[key])return null;
 const cueEra=fixed||era;
 return {era:cueEra,extra:{...report,naval:key==='naval',siege:key==='siege'},cues:profiles[key]};
}

let active=null;
/** Only actual playing video in a modal gets a soundscape. Nothing plays for a poster or background panel. */
export function attachCinematicAudio(modal,{era='ancient',report=null,enabled=()=>true}={}) {
 const video=modal.querySelector('video');
 if(!video)return false;
 const plan=cinematicCuePlan(video.getAttribute('src'),era,report);
 if(!plan)return false;
 let scope=null,frame=0,next=0,closed=false,last=0,started=false;
 const duration=()=>Number.isFinite(video.duration)&&video.duration>0?Math.min(video.duration,12):5;
 function silence(){
   cancelAnimationFrame(frame);frame=0;scope?.stop();scope=null;
   if(active===close){active=null;setCinematicMusicDuck(false);}
 }
 function close(){
   if(closed)return;closed=true;silence();observer.disconnect();
   for(const [event,fn] of listeners)video.removeEventListener(event,fn);
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',close);
 }
 function tick(){
   frame=0;
   if(closed||!modal.isConnected||!video.isConnected){close();return;}
   if(document.hidden||video.paused||video.ended||!enabled()){silence();return;}
   const t=video.currentTime;
   // Loop or seek backwards: never repeat an entire score indefinitely.
   if(started&&t+0.20<last){close();return;}
   last=t;started=true;
   while(next<plan.cues.length&&plan.cues[next][0]*duration()<=t+.035){
     const [when,kind]=plan.cues[next++];
     if(t-when*duration()<.40)scope?.cue(kind,plan.era,plan.extra);
   }
   if(t>=duration()-.03||next>=plan.cues.length&&t>plan.cues.at(-1)[0]*duration()+1.25){close();return;}
   frame=requestAnimationFrame(tick);
 }
 function begin(){
   if(closed||scope||document.hidden||!enabled()||video.paused||video.ended)return;
   active?.();scope=createCinematicSfx();if(!scope)return;
   active=close;setCinematicMusicDuck(true);tick();
 }
 function visibility(){if(document.hidden)silence();else begin();}
 const listeners=[['playing',begin],['pause',silence],['waiting',silence],['seeking',silence],['seeked',begin],['ended',close],['error',close],['emptied',close]];
 for(const [event,fn] of listeners)video.addEventListener(event,fn);
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',close);
 const observer=new MutationObserver(()=>{if(!modal.isConnected||!video.isConnected)close();});
 observer.observe(document.body,{childList:true,subtree:true});
 if(!video.paused&&video.readyState>=2)begin();
 return true;
}
