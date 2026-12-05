// Original offline vector theatre art. Illustrative silhouettes, not a replay of
// simulated unit counts or trajectories. Every animation is finite and optional.
export const FUTURE_OPERATION_IDS = Object.freeze(['orbital_drop','turbolaser_barrage','ion_cannon','orbital_blockade']);
export const FUTURE_SCENE_IDS = Object.freeze(['land','air','naval','orbital','development','capture',...FUTURE_OPERATION_IDS]);
const labels = {land:'Future ground engagement',air:'Future air engagement',naval:'Future naval engagement',orbital:'Orbital fleet engagement',development:'Future city development',capture:'Future transfer of control',orbital_drop:'Orbital drop deployment',turbolaser_barrage:'Orbital plasma barrage',ion_cannon:'Ion disruption',orbital_blockade:'Orbital sector blockade'};
export function futureBattleKind(rep) {
  if(rep?.eraId !== 'future') return null;
  return rep.orbital ? 'orbital' : rep.air ? 'air' : rep.naval ? 'naval' : rep.siege ? null : 'land';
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
export function futureSceneHtml(kind,prefs,reduced=false){
 if(prefs?.cinematics===false||!FUTURE_SCENE_IDS.includes(kind))return '';
 return '<figure class="wo025-scene future-theatre">'+futureSceneSvg(kind,!prefs?.motion&&!reduced)+'<figcaption>'+labels[kind]+' · schematic illustration, not a tactical replay</figcaption></figure>';
}
