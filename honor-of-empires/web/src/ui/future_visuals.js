// Original offline vector theatre art. Illustrative silhouettes, not a replay of
// simulated unit counts or trajectories. Every animation is finite and optional.
export const FUTURE_OPERATION_IDS = Object.freeze(['orbital_drop','turbolaser_barrage','ion_cannon','orbital_blockade']);
export const FUTURE_SCENE_IDS = Object.freeze(['land','air','naval','orbital','development','capture',...FUTURE_OPERATION_IDS]);
const labels = {land:'Future ground engagement',air:'Future air engagement',naval:'Future naval engagement',orbital:'Orbital fleet engagement',development:'Future city development',capture:'Future transfer of control',orbital_drop:'Orbital drop deployment',turbolaser_barrage:'Orbital plasma barrage',ion_cannon:'Ion disruption',orbital_blockade:'Orbital sector blockade'};
export function futureBattleKind(rep) {
  if((rep?.sceneEraId||rep?.eraId) !== 'future') return null;
  return rep.orbital||rep.domain==='orbital' ? 'orbital' : rep.air||rep.domain==='air' ? 'air' : rep.naval||rep.domain==='naval' ? 'naval' : rep.siege||rep.domain==='siege' ? null : 'land';
}
export function futureCityKind(event, era, hasCity) {
  if(era !== 'future' || !hasCity) return null;
  return ['built','settle','upgrade'].includes(event?.kind) ? 'development' : event?.kind === 'conquest' ? 'capture' : null;
}
const stars = Array.from({length:48},(_,i)=>'<circle cx="'+((i*137+23)%960)+'" cy="'+((i*71+17)%270)+'" r="'+(i%6===0?1.7:.75)+'" fill="#dfebdc" opacity="'+(.25+(i%5)*.12)+'"/>').join('');
const ship=(x,y,s=1,flip=false)=>'<g transform="translate('+x+' '+y+') scale('+(flip?-s:s)+' '+s+')"><path d="M-80 12L-42-9-16-9 0-24 24-12 84 0 25 12 0 24-16 9-42 9Z" fill="#465b6c" stroke="#b5c2bd" stroke-width="2"/><path d="M-56 0H66L8-10-20-5Z" fill="#a3b0b4"/><path d="M-75-6l-17-4v20l17-4" fill="#65e3df"/><path d="M-20 4h30l18-4-18-4h-30Z" fill="#e1c58f"/></g>';
const fighter=(x,y,s=1,flip=false)=>'<g transform="translate('+x+' '+y+') scale('+(flip?-s:s)+' '+s+')"><path d="M-35 3L-19-8-29-26 0-12 34 0 0 12-29 26-19 8Z" fill="#859da7" stroke="#d3d7ca" stroke-width="1.5"/><path d="M-19 0H16L0-5Z" fill="#233d55"/><path d="M-35 0h-10" stroke="#80e7e1" stroke-width="4"/></g>';
const walker=(x,y,s=1,flip=false)=>'<g transform="translate('+x+' '+y+') scale('+(flip?-s:s)+' '+s+')"><path d="M-28 32L-43 58h-16m72-26 13 26h20" stroke="#485763" stroke-width="11" fill="none"/><path d="M-38 35L-23 7H18L34 35Z" fill="#687b7e" stroke="#b1b8aa" stroke-width="2"/><path d="M-25 7v-22h44l13 17-14 5Z" fill="#87949a" stroke="#233946" stroke-width="2"/><path d="M24-7h43" stroke="#95aba9" stroke-width="7"/><path d="M-9-10H12" stroke="#7fe0d5" stroke-width="4"/></g>';
const city=()=>Array.from({length:13},(_,i)=>{const x=45+i*68,h=40+((i*53)%135),w=43+(i%3)*7,y=421-h;return '<path d="M'+x+' 421V'+y+'l'+w/2+'-14 '+w/2+' 14V421Z" fill="'+(i%2?'#3b5362':'#60777d')+'" stroke="#9faca5" stroke-width="1.4"/>'+Array.from({length:Math.floor(h/17)},(_,j)=>'<path d="M'+(x+9)+' '+(y+15+j*17)+'h'+(w-18)+'" stroke="'+(i%3?'#a9d8cf':'#dfc18a')+'" stroke-width="2" opacity=".68"/>').join('');}).join('');
const moving=(body,axis,from,to,dur,motion)=>'<g>'+body+(motion?'<animateTransform attributeName="transform" type="translate" from="'+(axis==='x'?from+' 0':'0 '+from)+'" to="'+(axis==='x'?to+' 0':'0 '+to)+'" dur="'+dur+'s" fill="freeze"/>':'')+'</g>';
const reveal=(body,motion,dur=1.4)=>'<g opacity=".82">'+body+(motion?'<animate attributeName="opacity" values=".15;.9;.65" dur="'+dur+'s" fill="freeze"/>':'')+'</g>';
const ring=(x,y,r,color,motion)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+color+'" stroke-width="3" fill="none" opacity=".75">'+(motion?'<animate attributeName="r" from="'+r*.55+'" to="'+r*1.18+'" dur="1.6s" fill="freeze"/><animate attributeName="opacity" from=".75" to=".28" dur="1.6s" fill="freeze"/>':'')+'</circle>';
const beam=(x1,y1,x2,y2,color,motion)=>reveal('<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+color+'" stroke-width="9" opacity=".2"/><path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+color+'" stroke-width="2.5"/>',motion);
export function futureSceneSvg(kind, motion=false) {
 if(!FUTURE_SCENE_IDS.includes(kind))return '';
 const space=kind==='orbital'||kind==='orbital_blockade', sea=kind==='naval';
 let bg='<rect width="960" height="540" fill="#101e31"/>'+stars+'<path d="M0 330Q480 125 960 330V540H0Z" fill="#203b4c"/><path d="M0 354Q480 145 960 354" stroke="#91c8c7" fill="none" stroke-width="4" opacity=".7"/>';
 if(!space)bg+='<path d="M0 395L160 300 280 365 422 278 620 374 790 295 960 381V540H0Z" fill="#334b58"/><path d="M0 430L960 401V540H0Z" fill="'+(sea?'#294e62':'#555f58')+'"/>';
 let body='';
 switch(kind){
 case 'land':body=walker(210,376,1.3)+walker(740,370,1.3,true)+walker(113,415,.7)+walker(845,417,.7,true)+beam(296,367,655,361,'#a7e8d9',motion)+ring(655,361,24,'#dbbd83',motion);break;
 case 'air':body=moving(fighter(270,210,1.5)+fighter(185,262,.85),'x',-85,55,2.6,motion)+moving(fighter(680,225,1.3,true)+fighter(790,160,.85,true),'x',85,-55,2.6,motion)+ring(480,232,80,'#84b9ce',motion);break;
 case 'naval':body=ship(250,412,1.7)+ship(725,403,1.5,true)+beam(390,412,600,403,'#9be2d9',motion)+ring(600,403,34,'#dbbd83',motion)+'<path d="M40 455Q160 445 280 455T520 455T760 455T960 455" fill="none" stroke="#9bbdc1" opacity=".5"/>';break;
 case 'orbital':body=moving(ship(235,215,1.7)+fighter(155,290,.9),'x',-50,30,3,motion)+moving(ship(730,260,1.7,true)+fighter(820,176,.9,true),'x',50,-30,3,motion)+ring(480,245,92,'#98b4cf',motion);break;
 case 'development':body=city()+reveal('<path d="M446 420V230H510V420M440 230H516" stroke="#d5c399" stroke-width="4" fill="none"/><path d="M400 420H560M400 250H560M400 250V420M560 250V420" stroke="#89dfcb" stroke-width="2" stroke-dasharray="12 8" fill="none"/>',motion)+ring(480,429,95,'#d9c18e',motion);break;
 case 'capture':body=city()+reveal('<path d="M480 420V260L570 283 480 316" stroke="#e1c58e" stroke-width="5" fill="#a9956b"/><path d="M402 428H557" stroke="#e2d4a5" stroke-width="3"/>',motion);break;
 case 'orbital_drop':body=city()+moving('<g transform="translate(480 280)"><path d="M0-45L22-9 16 31H-16L-22-9Z" fill="#82959b" stroke="#d7d4ba" stroke-width="3"/><path d="M-14 31L0 65 14 31" fill="#88ded4" opacity=".75"/></g>','y',-155,69,2.3,motion)+ring(480,421,58,'#d8c58f',motion);break;
 case 'turbolaser_barrage':body=city()+ship(520,85,1.35,true)+beam(520,105,480,370,'#dba988',motion)+ring(480,370,59,'#e0b787',motion);break;
 case 'ion_cannon':body=city()+ship(520,100,1.15,true)+beam(520,116,480,342,'#9ee7e2',motion)+reveal('<path d="M362 420Q480 220 598 420M397 370l24-22 15 26 20-40 22 27 33-33 18 31 28-18" fill="none" stroke="#91d6e5" stroke-width="4"/>',motion);break;
 case 'orbital_blockade':body=ship(205,190,1.15)+ship(755,240,1.1,true)+ship(470,100,.85)+reveal('<ellipse cx="480" cy="350" rx="340" ry="107" stroke="#d6c58a" stroke-width="4" fill="none" stroke-dasharray="14 9"/><path d="M480 265l48 24v55l-48 31-48-31v-55Z" fill="#344b5d" stroke="#dfc68f" stroke-width="4"/><path d="M454 319H506" stroke="#dfc68f" stroke-width="7"/>',motion);break;
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="100%" style="display:block;max-height:240px;background:#101e31" role="img" aria-label="'+labels[kind]+'">'+bg+body+'<rect x="8" y="8" width="944" height="524" fill="none" stroke="#b09a6c" stroke-width="2" opacity=".55"/></svg>';
}
import { wo026Scene } from './wo026_cinematics.js';
export function futureSceneHtml(kind,prefs,reduced=false){
 if(prefs?.cinematics===false||!FUTURE_SCENE_IDS.includes(kind))return '';
 if(kind==='turbolaser_barrage'){
  const poster='src/assets/cinematics/orbital_strike.webp',video='src/assets/cinematics/orbital_strike.mp4';
  return '<figure class="wo025-scene"><img class="wo025-still" src="'+poster+'" alt="" aria-hidden="true">'+(!prefs?.motion&&!reduced?'<video src="'+video+'" poster="'+poster+'" autoplay muted playsinline preload="metadata" onerror="this.remove()" aria-hidden="true"></video>':'')+'<figcaption>'+labels[kind]+' · representative scene</figcaption></figure>';
 }
 const media=wo026Scene(kind,prefs,reduced,labels[kind]); if(media)return media;
 return '<figure class="wo025-scene future-theatre">'+futureSceneSvg(kind,!prefs?.motion&&!reduced)+'<figcaption>'+labels[kind]+' · schematic illustration, not a tactical replay</figcaption></figure>';
}

export const SPACE_ART_IDS = Object.freeze(['orbit','moon','mars','asteroids','venus','outer_moons','proxima','barnard','tau_ceti','trappist','kepler','space_elevator','orbital_ring','generation_ark','global_mind','dyson_swarm','mercury','triton','deep_space_relay','restoration_grid']);
const globe=(x,y,r,fill,detail='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="#a8b8b5" stroke-width="1.5"/>'+detail;
const station='<path d="M44 61h72m-36-21v42" stroke="#d4b984" stroke-width="4"/><rect x="23" y="46" width="27" height="30" fill="#375e82" stroke="#9bb4be"/><rect x="110" y="46" width="27" height="30" fill="#375e82" stroke="#9bb4be"/><rect x="66" y="51" width="28" height="20" rx="5" fill="#94a5ab" stroke="#e0d0a5"/><path d="M28 56h17m-17 10h17m70-10h17m-17 10h17" stroke="#b0b9a9"/>';
const base=(x=80,y=85)=>'<g transform="translate('+x+' '+y+')"><path d="M-27 0h54v12h-54z" fill="#738d96" stroke="#d0c39d"/><path d="M-19 0a12 12 0 0 1 24 0M10 0v-13h13V0" fill="#9eb5b8" stroke="#d3d3ba"/><path d="M-21 6h12m14 0h17" stroke="#d5b779" stroke-width="2"/></g>';
const worlds={
mercury:globe(80,64,43,'#857b6b','<path d="M38 77Q80 52 122 77" stroke="#b9ad92" stroke-width="5" fill="none"/><g fill="#565047"><circle cx="57" cy="48" r="10"/><circle cx="98" cy="56" r="8"/><circle cx="75" cy="88" r="9"/></g>')+base(80,94)+'<path d="M16 98l21-16 14 8-20 18zM111 90l20-13 14 9-20 14z" fill="#6ca0b7" stroke="#e3d4a8"/>',
triton:globe(119,27,25,'#365c9c','<path d="M96 22h46m-45 9h42" stroke="#6b92cb" stroke-width="3"/>')+globe(63,72,40,'#b8c8ce','<path d="M27 66l22-12 17 18 22-5 12 16-22 15-27-11z" fill="#748f9f"/>')+base(57,98)+'<path d="M83 98V78m-11-8 20 8-12 8z" stroke="#dccb9e" stroke-width="2" fill="#9ebbc9"/>',
deep_space_relay:'<path d="M80 98V54M54 100h52" stroke="#d2c5a4" stroke-width="5"/><path d="M36 31Q48 82 103 50L36 31Z" fill="#819cae" stroke="#e5d4a3" stroke-width="2"/><path d="M66 49L111 19" stroke="#e7d7b0" stroke-width="3"/><g fill="none" stroke="#76d5e4"><path d="M104 10q17 1 24 15M109 3q23 2 32 22M114 0q28 3 38 25"/></g>'+globe(28,96,14,'#397084'),
restoration_grid:globe(80,63,43,'#366e82','<path d="M45 50l24-20 16 8 15 23-20 13-21-5-10 18-13-13zm40 36 19-13 17 5-16 19-16 5z" fill="#83ad76"/><g stroke="#e3d5a3" fill="none" opacity=".9"><ellipse cx="80" cy="63" rx="29" ry="43"/><path d="M38 63h84M45 40h70M45 85h70"/></g>')+'<g fill="#d7c894">'+[[80,20],[38,63],[122,63],[80,106],[80,63]].map(([x,y])=>'<rect x="'+(x-3)+'" y="'+(y-3)+'" width="6" height="6"/>').join('')+'</g>',
overseas:'<rect width="160" height="120" fill="#315773"/><path d="M0 81Q32 63 58 82T115 80T160 80V120H0Z" fill="#1f425a"/><path d="M103 93l12-23 25-11 20 11v50h-57z" fill="#6c8b62"/><path d="M14 84h76l-12 12H30z" fill="#6b442c" stroke="#d2b682"/><path d="M51 83V19l30 54H55zM45 29L20 74h25z" fill="#ead8b0" stroke="#8a7255"/><path d="M51 19l23 7-23 7" fill="#b18b49"/><path d="M119 83V62h17v21M115 62l12-12 13 12" fill="#dfcba0" stroke="#65513c"/>',
orbit:globe(80,99,51,'#315b76','<path d="M29 89Q60 68 91 78T130 89" fill="none" stroke="#739e91" stroke-width="8"/>')+station,
moon:globe(80,65,40,'#7f8584','<g fill="#5c6265"><circle cx="58" cy="43" r="11"/><circle cx="90" cy="60" r="8"/><circle cx="68" cy="80" r="6"/></g>')+base(80,94),
mars:globe(80,58,39,'#ad674e','<path d="M45 45Q75 36 104 50M48 74Q85 53 111 65" stroke="#784a45" stroke-width="7" fill="none"/>')+base(80,91),
asteroids:'<path d="M20 55l17-22 28 8 6 25-17 18-31-7zM96 29l19 4 16 25-9 17-25-4-11-22zM83 82l22-9 20 13 3 19-31 7z" fill="#857c71" stroke="#c4b9a1" stroke-width="2"/><path d="M57 58L101 42" stroke="#d8be84" stroke-width="4"/><rect x="45" y="48" width="15" height="20" fill="#6b8994"/>',
venus:globe(80,58,40,'#c6a568','<path d="M43 40Q76 56 116 42M42 57Q75 76 118 57M49 78Q80 92 110 78" stroke="#e3cb94" fill="none" stroke-width="5"/>')+'<path d="M42 85h76l-12 11H54Z" fill="#9ba7a1" stroke="#e1d0ac"/><path d="M58 85a12 12 0 0 1 24 0m8 0a9 9 0 0 1 18 0" fill="#638997" stroke="#d1e2cf"/>',
outer_moons:globe(54,64,30,'#93acb5','<path d="M39 39l14 18-8 17 22 11M65 38l-8 19 15 9" fill="none" stroke="#cbd7cb" stroke-width="3"/>')+globe(113,49,22,'#a79a68')+base(55,94),
proxima:globe(116,26,16,'#bd644e')+globe(65,66,38,'#705d73','<path d="M65 28a38 38 0 0 0 0 76z" fill="#b88471"/><path d="M65 30V101" stroke="#dfbb92" stroke-width="3"/>'),
barnard:globe(119,25,11,'#be7d70')+globe(71,67,39,'#7c9eaf','<path d="M42 61l20-19 15 12 17-14 12 33-16 23-33-5z" fill="#c2d7d6"/><path d="M58 64l22-12 10 19-13 17z" fill="#667f91"/>'),
tau_ceti:globe(118,27,13,'#d6b97d')+globe(65,67,38,'#377f8a','<path d="M39 45l17-9 19 14-11 12-24-4zm34 35 20-10 10 14-14 17-18-9z" fill="#a4b18a"/>'),
trappist:'<circle cx="36" cy="57" r="17" fill="#c27256" stroke="#e1b281"/>'+Array.from({length:7},(_,i)=>'<circle cx="'+(58+i*14)+'" cy="'+(25+(i*17)%72)+'" r="'+(4+i%3)+'" fill="'+['#ad9578','#7099a6','#92a38d'][i%3]+'" stroke="#d2c9af"/>').join(''),
kepler:globe(121,25,10,'#d8bc80')+globe(68,65,39,'#3a7586','<path d="M43 43l25-13 20 19-8 13-22 8-20-12zm33 37 23-8 6 13-19 17-17-9z" fill="#779a68"/><path d="M43 53Q68 43 99 50" stroke="#bfccb7" stroke-width="3" fill="none"/>'),
space_elevator:globe(80,119,56,'#355d73')+'<path d="M80 76V18" stroke="#dcc58d" stroke-width="3"/><path d="M74 76L80 63 86 76" fill="#a5aeb1"/><rect x="67" y="12" width="26" height="13" fill="#718d9d" stroke="#d7cfad"/><rect x="75" y="45" width="10" height="13" fill="#d8c58e"/>',
orbital_ring:globe(80,63,34,'#3d7285','<path d="M53 55l22-15 14 17-8 13-27 3z" fill="#8ca58b"/>')+'<ellipse cx="80" cy="63" rx="61" ry="20" transform="rotate(-23 80 63)" stroke="#d6c28d" stroke-width="5" fill="none"/><rect x="26" y="77" width="13" height="8" transform="rotate(-23 26 77)" fill="#aec0bd"/>',
generation_ark:ship(80,62,.72)+'<g fill="#b7d6cf"><rect x="62" y="53" width="9" height="5"/><rect x="75" y="53" width="9" height="5"/><rect x="88" y="53" width="9" height="5"/></g><path d="M13 55L3 62 13 69" fill="#70c8c7"/>',
global_mind:'<g stroke="#a8bcae" stroke-width="1.8" fill="none"><path d="M80 18L38 44 41 85 80 105 119 85 122 44Z M38 44L80 62 122 44M41 85L80 62 119 85M80 18V105"/></g><g fill="#7ad6c5" stroke="#ded0a2">'+[[80,18],[38,44],[41,85],[80,105],[119,85],[122,44],[80,62]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="6"/>').join('')+'</g>',
dyson_swarm:'<circle cx="80" cy="62" r="24" fill="#d9ae5d" stroke="#f1dba0" stroke-width="3"/><g stroke="#9db6bd" fill="none"><ellipse cx="80" cy="62" rx="62" ry="24" transform="rotate(24 80 62)"/><ellipse cx="80" cy="62" rx="62" ry="24" transform="rotate(-48 80 62)"/></g>'+Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return '<rect x="'+(76+54*Math.cos(a)).toFixed(1)+'" y="'+(59+40*Math.sin(a)).toFixed(1)+'" width="8" height="6" fill="#7b9bb0" stroke="#e3d2a4"/>';}).join('')
};
export function spaceArtThumb(id){
 if(!SPACE_ART_IDS.includes(id)&&id!=='overseas')return '';
 return '<svg aria-hidden="true" viewBox="0 0 160 120" width="76" height="57" style="display:block;flex:0 0 76px;border:1px solid #8b7955;border-radius:5px;background:#101e31" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="120" fill="#14263a"/><g fill="#cbd9d0" opacity=".55"><circle cx="13" cy="15" r="1"/><circle cx="145" cy="17" r="1.5"/><circle cx="137" cy="98" r="1"/><circle cx="29" cy="105" r="1"/></g>'+worlds[id]+'</svg>';
}
