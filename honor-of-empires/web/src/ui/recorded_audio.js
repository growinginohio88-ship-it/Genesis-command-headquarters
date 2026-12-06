// CC0 recorded samples are bundled in base; no requests to external sites.
// Source and exact blob identities: audio/production/PROVENANCE.md.
const root='src/audio/production/';
const files={blade1:'blade1.ogg',blade2:'blade2.ogg',wood:'wood.ogg',armor:'armor.ogg',step1:'step1.ogg',step2:'step2.ogg',bell:'bell.ogg',splash:'splash.ogg',march:'march.ogg',siege:'siege.ogg',gun1:'gun1.mp3',gun2:'gun2.mp3'};
const buffers=new Map();let started=false,active=0,amb=null,ambEnabled=false;
export const chooseSample=keys=>keys[Math.floor(Math.random()*keys.length)];
export function prepareRecordedAudio(ac){
 if(started||typeof document==='undefined')return;started=true;
 for(const [id,file] of Object.entries(files)){fetch(root+file).then(r=>{if(!r.ok)throw Error('sample missing');return r.arrayBuffer();}).then(b=>ac.decodeAudioData(b)).then(b=>buffers.set(id,b)).catch(()=>{});}
}
export function sampleCue(ac,mix,id,delay=0,volume=.2,pitch=1,maxDuration=2.2){
 const b=buffers.get(id);if(!b||active>=14||document.hidden)return false;
 try{const src=ac.createBufferSource(),g=ac.createGain(),t=ac.currentTime+delay,rate=Math.max(.75,Math.min(1.25,pitch)),duration=Math.min(maxDuration,b.duration/rate);
 src.buffer=b;src.playbackRate.value=rate;g.gain.setValueAtTime(Math.max(0,Math.min(.4,volume)),t);g.gain.setValueAtTime(Math.max(0,Math.min(.4,volume)),t+Math.max(0,duration-.045));g.gain.linearRampToValueAtTime(0,t+duration);src.connect(g);g.connect(mix||ac.destination);active++;src.onended=()=>{active=Math.max(0,active-1);try{src.disconnect();g.disconnect();}catch{}};src.start(t);src.stop(t+duration);return true;
 }catch{return false;}
}
function syncAmbience(){if(!ambEnabled||document.hidden){amb?.pause();return;}if(!amb){amb=new Audio(root+'wind.ogg');amb.loop=true;amb.volume=.055;amb.preload='none';}if(amb.paused)amb.play().catch(()=>{});}
export function setMapAmbience(enabled){ambEnabled=!!enabled;if(typeof document!=='undefined')syncAmbience();}
if(typeof document!=='undefined'){document.addEventListener('visibilitychange',syncAmbience);document.addEventListener('pointerdown',()=>{if(ambEnabled)syncAmbience();},{passive:true});window.addEventListener('pagehide',()=>amb?.pause());window.addEventListener('pageshow',syncAmbience);}
