import { standard, fieldWorks, citadel, bayPosition } from '../ui/battle_scene.js';

import {UNIT_BY_ID,TACTICS} from '../data/rules.js';
import {combatBackground} from '../ui/tactical_visual.js';
import {token,symbol} from './bc06_assets.js';
import {TECH_BY_ID} from '../data/rules.js';
import {BATTLE_PLANS} from '../sim/war_depth.js';
import {AIR_MISSIONS} from '../sim/warfare_24.js';
import {GALACTIC_DOCTRINES} from '../sim/galactic_war.js';
import {tacticOf} from '../sim/systems.js';
import {engagementControlOf} from '../sim/battle_command.js';
import {terr} from '../sim/world.js';
import {builtTrenchLevel} from '../sim/tactics.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const C={blue:'#85c4f5',red:'#f69b8d'};
const DEFENSE=new Set(['hold','hold_line','loose_formation','spear_wall','shield_wall','trench_defense','escort_screen','asw_hunt']);
const FLANK=new Set(['flank','flank_encircle','dispersed_cells','wolfpack']);
const FIRE=new Set(['skirmish','volley_fire','standoff_fire','bombing','carrier_strike','missile_salvo']);
export function maneuverKind(tactic,plan='standard'){
 if(tactic==='withdraw'||tactic==='retreat'||tactic==='feigned_retreat')return 'withdraw';
 if(FLANK.has(tactic)||plan==='flank_encircle')return 'flank';
 if(DEFENSE.has(tactic)||plan==='hold_line')return 'hold';
 if(FIRE.has(tactic))return 'fire';
 if(tactic==='cas'||tactic==='assault'||tactic==='armored_breakthrough'||tactic==='charge'||tactic==='boarding'||plan==='shock_assault')return 'assault';
 if(tactic==='superiority')return 'intercept';
 if(tactic==='orbital_default'||tactic==='imperial_armada'||tactic==='rebel_alliance'||tactic==='grand_republic')return 'orbital';
 if(tactic==='siege_wait')return 'siege';
 return tactic?'advance':'unknown';
}
const nameOf=(id,plan)=>TACTICS[id]?.name||AIR_MISSIONS[id]?.name||GALACTIC_DOCTRINES[id]?.name||BATTLE_PLANS[id]?.name||({withdraw:'Withdraw',assault:'Assault',siege_wait:'Maintain siege',standard:'Standing formation',orbital_default:'Standard fleet doctrine'}[id])||BATTLE_PLANS[plan]?.name||'Awaiting orders';
export function fieldOrders(lab,{resolved=false}={}){
 const s=lab.state,domain=lab.domain,last=lab.roundHistory.at(-1),trace=last?.trace,blue=s.armies['lab-blue'],red=s.armies['lab-red'];
 const out={};
 for(const side of ['blue','red']){
  const a=side==='blue'?blue:red,id=side==='blue'?lab.playerId:lab.enemyId,sideName=side==='blue'?'attacker':'defender';
  let tactic=null,plan='standard',confirmed=false;
  if(resolved&&last){
   const r=last.report;
   if(['land','naval','trench'].includes(domain)&&trace){
    tactic=trace[sideName+'Tactics']?.[0]||null;plan=trace[sideName+'Plans']?.[0]||'standard';confirmed=!!tactic;
    if(trace[sideName+'Withdrawn']){tactic='withdraw';confirmed=true;}
   }else if(['land','naval','trench'].includes(domain)&&last.withdrawn?.[side]){tactic='withdraw';confirmed=true;}else if(domain==='air'&&r){tactic=r[sideName+'Mission'];confirmed=!!tactic;}
   else if(domain==='orbital'&&r){tactic=last.orders?.[side]?.tactic||'orbital_default';confirmed=true;}
   else if(domain==='siege'&&last.orders){tactic=last.orders[side]?.tactic;confirmed=!!tactic;}
  }
  if(!resolved){
   if(domain==='air')tactic=s.civilizations[id]?.airMission||'superiority';
   else if(domain==='orbital')tactic=s.civilizations[id]?.galacticDoctrine||'orbital_default';
   else if(domain==='siege')tactic=side==='blue'?(a?.order?.assault?'assault':'siege_wait'):'hold';
   else if(a?.order?.stance==='retreat')tactic='withdraw';
   else if(id===(lab.viewPlayerId||lab.playerId)&&a&&engagementControlOf(s,a)!=='delegate'){tactic=tacticOf(s,a,a.units);plan=a.battlePlan||'standard';}
   // An enemy or delegated commander has not selected the coming phase's order yet.
   if(id!==(lab.viewPlayerId||lab.playerId)&&!['air','orbital','siege'].includes(domain))tactic=null;
  }
  const label=tactic?nameOf(tactic,plan)+(plan!=='standard'&&BATTLE_PLANS[plan]?' / '+BATTLE_PLANS[plan].name:''):resolved?'No recorded order':id!==(lab.viewPlayerId||lab.playerId)?'Enemy order unknown':'Commander decides';
  out[side]={tactic,plan,kind:maneuverKind(tactic,plan),label,confirmed};
 }
 return out;
}
function role(u){
 if(!u)return 'line';
 if(u.naval)return 'ship';
 if(u.air)return /bomber|gunship/.test(u.id)?'bomber':'air';
 if(/anti_tank|railway_.*gun|railgun_at/.test(u.id))return 'artillery';
 if(/tank|armor|armour|walker|mech_infantry|hover/.test(u.id)||u.role==='armor')return 'armor';
 if(/artillery|catapult|trebuchet|cannon|howitzer|rocket_battery/.test(u.id)||u.role==='art')return 'artillery';
 if(u.mounted)return 'cavalry';
 if(u.role==='support'||/medic|supply|engineer/.test(u.id))return 'support';
 if(u.ranged)return 'ranged';
 return 'line';
}
const SHAPES={
 line:'<rect x="-16" y="-8" width="32" height="16" rx="2"/><path d="M-11 -5L11 5M-11 5L11 -5" fill="none"/>',
 ranged:'<rect x="-16" y="-8" width="32" height="16" rx="2"/><path d="M-9 5Q1 -9 11 5M1 -6V6" fill="none"/>',
 cavalry:'<rect x="-16" y="-8" width="32" height="16" rx="2"/><path d="M-9 5L9 -5" fill="none"/>',
 armor:'<rect x="-16" y="-9" width="32" height="18" rx="3"/><ellipse rx="10" ry="5" fill="none"/><path d="M0 0H14" fill="none"/>',
 artillery:'<rect x="-16" y="-8" width="32" height="16" rx="2"/><circle r="4" fill="none"/><path d="M4 0H13" fill="none"/>',
 support:'<rect x="-15" y="-8" width="30" height="16" rx="2"/><path d="M-5 0H5M0 -5V5" fill="none"/>',
 ship:'<path d="M-27 -7H12L27 0 12 7H-27L-22 0Z"/><path d="M-13 -3H10V3H-13ZM-19 0H-14M10 0H21" fill="none"/>',
 air:'<path d="M22 0L6 -3 -4 -16 -10 -16 -5 -3 -18 -3 -23 -8 -26 -8 -23 0 -26 8 -23 8 -18 3 -5 3 -10 16 -4 16 6 3Z"/>',
 bomber:'<path d="M23 0L7 -4 -7 -18 -15 -18 -9 -4 -22 -3 -26 -7 -28 -7 -25 0 -28 7 -26 7 -22 3 -9 4 -15 18 -7 18 7 4Z"/><path d="M-12 -8V-15M-12 8V15" fill="none"/>',
 orbital:'<path d="M29 0L13 -6 2 -6 -5 -14 -13 -14 -9 -6 -23 -9 -28 -4 -24 0 -28 4 -23 9 -9 6 -13 14 -5 14 2 6 13 6Z"/><path d="M-15 -2H16M-15 2H16" fill="none"/>'
};
// Stable display detachments preserve exact engine stack totals; no invented per-regiment combat state.
export function formationGroups(initial,before,after,domain,maxSlots=24){
 const ids=[...new Set([...Object.keys(initial||{}),...Object.keys(before||{}),...Object.keys(after||{})])].filter(id=>UNIT_BY_ID[id]&&Math.max(initial?.[id]||0,before?.[id]||0,after?.[id]||0)>0);
 const counts=ids.map(id=>Math.max(initial?.[id]||0,before?.[id]||0,after?.[id]||0)),slots=counts.map(()=>1);
 for(let left=Math.max(maxSlots,ids.length)-ids.length;left>0;left--){let best=-1,ratio=1;for(let i=0;i<ids.length;i++)if(counts[i]/slots[i]>ratio){best=i;ratio=counts[i]/slots[i];}if(best<0)break;slots[best]++;}
 const groups=[];
 for(let i=0;i<ids.length;i++){const id=ids[i],cap=counts[i],n=slots[i],u=UNIT_BY_ID[id];let offset=0;
  for(let j=0;j<n;j++){const capacity=Math.floor(cap/n)+(j<cap%n?1:0),portion=total=>Math.min(capacity,Math.max(0,(total||0)-offset));
   groups.push({id,role:domain==='orbital'?'orbital':role(u),index:j+1,capacity,before:portion(before?.[id]),after:portion(after?.[id]),name:u.name});offset+=capacity;}
 }return groups;
}
function miniature(r,era,id){
 const early=['ancient','bronze','iron','medieval'].includes(era);
 if(['air','bomber','orbital'].includes(r))return '<g transform="scale(.25)">'+SHAPES[r]+'</g>';
 if(r==='ship'){
  if(/submarine|sub_/.test(id))return '<ellipse rx="9" ry="3"/><rect x="-2" y="-1.5" width="4" height="3" fill="#c1c5bc"/>';
  if(early||era==='renaissance')return '<path d="M-9 -3H3L10 0 3 3H-9L-6 0Z"/><path d="M-4 -5V5M1 -5V5M-4 -5Q2 -4 1 0Q2 4 -4 5Z" fill="#e7d5a7" stroke="#6f6047"/>';
  return '<path d="M-10 -3H4L11 0 4 3H-10L-7 0Z"/><rect x="-4" y="-2" width="6" height="4" fill="#c3c3b8"/><path d="M-6 0H-3M3 0H8" stroke-width="1.5"/>';
 }
 if(r==='armor')return '<rect x="-5" y="-3" width="10" height="6" rx="1"/><ellipse rx="3" ry="2" fill="#cabd9b"/><path d="M1 0H8" stroke-width="1.5"/>';
 if(r==='artillery')return '<circle cx="-3" cy="-2" r="1.6"/><circle cx="-3" cy="2" r="1.6"/><path d="M-4 0H6" stroke-width="2"/>';
 if(r==='cavalry')return '<ellipse rx="4" ry="2"/><path d="M1 -1L4 -4 6 -2 4 0M-2 1L-4 4M2 1L4 4" fill="none" stroke-width="1"/><circle cx="-1" cy="-1" r="1.5" fill="#e4d3ae"/>';
 return '<ellipse rx="2.1" ry="2.8"/><circle cx="1" cy="-1.3" r="1.3" fill="#e4d3ae"/>'+(early?'<path d="M0 0H5" stroke="#d8c7a0" stroke-width=".8"/><ellipse cx="-1" cy="1" rx="1.6" ry="2"/>':'<path d="M0 0L4 -1" stroke="#ded0b0" stroke-width="1"/>');
}
function formation(initial,before,after,side,domain,era,front,order,animate,mode,hp,priorHp,position='',level=0){
 const dir=side==='blue'?1:-1,color=C[side],sea=domain==='naval',detail=mode!=='symbols';
 // Fewer, larger detachments in the painted view. The symbol view retains the full breakdown.
 const dugIn=position==='holding', advancing=position==='outside';
 const groups=formationGroups(initial,before,after,domain,dugIn?4*level:advancing?4:detail?(sea?6:9):24);
 const infantry=g=>['line','ranged'].includes(g.role)&&!/artillery|siege|rocket_battery/.test(g.id);
 const inLine=dugIn?groups.filter(infantry).slice(0,level*4):[];
 const reserve=dugIn?groups.filter(g=>!inLine.includes(g)):[];
 const rows=Math.min(groups.length>12?5:3,Math.max(1,groups.length)),cols=Math.ceil(groups.length/rows);
 const base=domain==='siege'?(dir===1?341:460):domain==='trench'?(dir===1?260:406):front-dir*(sea?66:detail?34:50);
 const room=dir===1?base-46:594-base;
 const scale=detail?Math.min(1,room/Math.max(1,cols-1)/(sea?76:60)):1;
 return groups.map((g,i)=>{
  if(!g.after&&(!animate||!g.before))return '';
  const row=i%rows,col=Math.floor(i/rows),inColumn=Math.min(rows,groups.length-col*rows);
  const stagger=sea&&detail&&cols<4?(row-1)*dir*13:0;
  let x=base-dir*col*Math.min(detail?(sea?110:94):48,room/Math.max(1,cols-1))+stagger;
  let y=134+(row-(inColumn-1)/2)*Math.min(56,180/rows)+(sea&&detail?(col%2)*10-5:0);
  const slot=inLine.indexOf(g), sheltered=slot>=0;
  if(sheltered){
    const line=slot%level, rank=Math.floor(slot/level);
    const ranks=Math.ceil((inLine.length-line)/level);
    ({x,y}=bayPosition(line,Math.floor((rank+.5)*4/ranks)));
  }else if(dugIn){
    // Tanks and guns support the infantry from behind the works.
    const k=reserve.indexOf(g),cols=Math.ceil(reserve.length/4);
    const start=403+(level-1)*42+58;
    x=start+Math.floor(k/4)*(600-start)/Math.max(1,cols-1);
    y=134+(k%4-(Math.min(4,reserve.length-4*Math.floor(k/4))-1)/2)*46;
  }else if(advancing){
    x=333+Math.floor(i/4)*Math.min(28,36/Math.max(1,Math.ceil(groups.length/4)-1));
    y=134+(i%4-(Math.min(4,groups.length-4*Math.floor(i/4))-1)/2)*46;
  }
  const pieces=sheltered&&detail?3:mode==='symbols'?Math.min(8,Math.max(1,g.capacity)):g.role==='ship'?1:['air','bomber','orbital'].includes(g.role)?Math.min(6,Math.max(3,g.capacity)):['armor','artillery','cavalry'].includes(g.role)?6:12;
  const beforeReady=Math.max(0,Math.min(1,priorHp?.[g.id]??1)),afterReady=Math.max(0,Math.min(1,hp?.[g.id]??1));
  const count=(n,ready)=>n>0?Math.max(1,Math.ceil(pieces*n/g.capacity*ready)):0,beforeN=count(g.before,beforeReady),afterN=count(g.after,afterReady);let sprites='';
  const flying=['air','orbital'].includes(domain),seafaring=domain==='naval';
  for(let k=0;k<Math.max(beforeN,afterN);k++){const lost=k>=afterN;if(lost&&!animate)continue;const px=sheltered&&detail?0:!detail?(k%4-1.5)*7:seafaring?0:flying?-Math.floor(k/2)*9:pieces===6?(k%3-1)*17:(k%4-1.5)*12;
   const py=sheltered&&detail?(k-1)*12:!detail?(Math.floor(k/4)-.5)*6:seafaring?0:flying?(k%2?1:-1)*Math.floor((k+1)/2)*4:pieces===6?(Math.floor(k/3)-.5)*15:(Math.floor(k/4)-1)*12;
   const zoom=sheltered?1.65:seafaring?3.25:pieces===6?1.9:1.45;
   sprites+='<g class="'+(lost?'ov-casualty':'ov-survivor')+'" style="--delay:'+(1.4+k*.12)+'s" transform="translate('+px+' '+py+') scale('+(detail?zoom:0.55)+')">'+(mode==='symbols'?'<rect x="-2.5" y="-1.6" width="5" height="3.2" rx=".5"/>':token(domain,TECH_BY_ID[UNIT_BY_ID[g.id]?.requires]?.era||UNIT_BY_ID[g.id]?.era||era,g.role,g.id))+'</g>';}
  const travel=domain==='siege'||dugIn?0:advancing?24:['hold','unknown'].includes(order.kind)?0:order.kind==='withdraw'?28:['fire','siege'].includes(order.kind)?7:28;
  const dx=dir*(order.kind==='withdraw'?-travel:travel)*(flying?1.8:seafaring?.8:1),dy=dugIn||advancing?0:order.kind==='flank'?(row<rows/2?-17:17):flying?(row%2?22:-22):seafaring?(row%2?8:-8):0;
  const wake=sea?'<path d="M-14 -5Q-30 -13 -57 -10L-21 0 -57 10Q-30 13 -14 5" fill="#efffff" fill-opacity=".3" stroke="#fff" stroke-opacity=".7"/>':'';
  const band=sea?'<path d="M-17 9H15" stroke="'+color+'" stroke-width="3"/>':'';
  const size=dugIn||advancing?Math.min(.78,4/Math.max(4,Math.ceil((dugIn?reserve.length:groups.length)/4))):scale;
  const painted=sheltered?
    '<g transform="scale(-1 1)"><rect x="-16" y="-20" width="32" height="40" fill="transparent" stroke="none"/>'+
    sprites+'<path d="M-8 -17V17" stroke="#e65b44" stroke-width="2"/>'+
    '<path d="M10 -17V17" stroke="#e2c698" stroke-width="5" stroke-dasharray="6 1"/>'+
    '<g transform="translate(-1 0) scale(.72)">'+standard(side)+'</g></g>':
    '<g transform="scale('+dir*size+' '+size+') rotate('+(sea?(row-1)*16:0)+')">'+
    '<rect x="-29" y="-20" width="58" height="40" fill="transparent" stroke="none"/>'+wake+
    '<ellipse rx="24" ry="'+(sea?8:16)+'" cy="4" fill="#15100d" opacity=".24" stroke="none"/>'+
    sprites+band+standard(side,sea)+'</g>';
  const readiness=Math.max(0,Math.min(1,hp?.[g.id]??1)),width=30*g.after/g.capacity*readiness;
  return '<g class="ov-formation '+side+'" '+(g.after?'tabindex="0" role="button"':'aria-hidden="true" pointer-events="none"')+
    ' data-position="'+(sheltered?'trench':dugIn?'reserve':advancing?'exposed':'field')+'" aria-label="'+esc(g.name+' '+g.after+'/'+g.capacity+' stacks')+'" data-role="'+g.role+'" data-unit="'+esc(g.id)+'" data-before="'+g.before+'" data-after="'+g.after+'" data-name="'+esc(g.name)+'" data-readiness="'+Math.round(afterReady*100)+'" transform="translate('+x+' '+y+')"><title>'+esc(g.name+' • detachment '+g.index+' • '+g.after+'/'+g.capacity+' stacks')+'</title><g class="'+(animate&&!dugIn?'ov-marching':'')+'" style="--dx:'+dx+'px;--dy:'+dy+'px;--stagger:'+(i%5*.10)+'s"><g fill="'+color+'" stroke="#14202a" stroke-width=".65">'+(mode==='symbols'?'<rect x="-15" y="-10" width="30" height="19" rx="2" fill="#102032" stroke="'+color+'"/>'+symbol(g.role,g.id,domain)+'<g transform="translate(0 5)">'+sprites+'</g>':painted)+'</g><g class="field-measure"><rect x="-15" y="-12" width="30" height="2.5" rx="1" fill="#18212a"/><rect class="'+(animate?'ov-depleting':'')+'" style="--strength-before:'+30*g.before/g.capacity*beforeReady+'px;--strength-after:'+width+'px" x="-15" y="-12" width="'+width+'" height="2.5" rx="1" fill="'+color+'"/><text y="13" class="ov-count" fill="'+color+'">'+g.after+(g.capacity>1?'/'+g.capacity:'')+'</text></g></g></g>';
 }).join('');
}
function backdrop(domain,terrain,wall,trenches,era){
 const land=!['air','orbital','naval'].includes(domain);
 const palette=domain==='naval'?['#123847','#1e5663']:domain==='air'?['#263c58','#395774']:domain==='orbital'?['#101827','#26324c']:terrain==='desert'?['#5c4f39','#82704e']:terrain==='arctic'?['#405660','#76888e']:['#354638','#627052'];
 let h='<rect width="640" height="260" fill="url(#ov-ground)"/><image href="'+combatBackground(domain==='trench'||domain==='siege'?'land':domain,era,terrain,false)+'" width="640" height="260" preserveAspectRatio="xMidYMid slice" opacity=".97"/><rect width="640" height="260" fill="url(#ov-grid)" opacity=".12"/>';
 if(land){
  h+='<g fill="none" stroke="#d8d4a5" stroke-opacity=".12" stroke-width="1.5">';
  for(let i=0;i<7;i++)h+='<path d="M-20 '+(35+i*34)+'Q120 '+(4+i*36)+' 260 '+(40+i*31)+'T660 '+(22+i*34)+'"/>';
  h+='</g><path d="M0 210Q155 175 285 215T640 193" stroke="#c3af79" stroke-width="7" opacity=".12" fill="none"/>';
 }else if(domain==='naval'){
  for(let i=0;i<8;i++)h+='<path d="M0 '+(35+i*29)+'Q160 '+(27+i*29)+' 320 '+(35+i*29)+'T640 '+(35+i*29)+'" fill="none" stroke="#b4e0e0" opacity=".13"/>';
 }else if(domain==='air'){
  for(const x of [95,320,545])h+='<circle cx="'+x+'" cy="132" r="92" fill="none" stroke="#d3e7fb" stroke-dasharray="4 9" opacity=".13"/>';
 }else if(domain==='orbital'){
  h+='<ellipse cx="320" cy="132" rx="260" ry="104" fill="none" stroke="#a8b2ed" stroke-dasharray="6 10" opacity=".3"/><ellipse cx="320" cy="132" rx="210" ry="72" fill="none" stroke="#a8b2ed" opacity=".18"/>';
  for(let i=0;i<35;i++)h+='<circle cx="'+((i*97+17)%640)+'" cy="'+((i*53+13)%260)+'" r="'+(i%4===0?1.4:.65)+'" fill="#dce5ff" opacity=".45"/>';
 }
 if(domain==='trench'||domain==='land'||domain==='siege') h+=fieldWorks(trenches);
 if(domain==='siege') h+=citadel(wall,era);
 return {h,palette};
}
function arrow(side,kind,front,domain,active){
 if(kind==='unknown')return '';
 const d=side==='blue'?1:-1,color=C[side],start=front-d*70,end=front+d*28;
 let paths=[],bar='';
 if(kind==='hold'){bar='<path d="M'+(front-d*37)+' 73V187" stroke="'+color+'" stroke-width="5" stroke-dasharray="8 4" opacity=".9"/>';paths=[];}
 else if(kind==='flank')paths=['M'+start+' 88 Q'+(front-d*4)+' 35 '+end+' 65 T'+(front+d*65)+' 109','M'+start+' 174 Q'+(front-d*3)+' 225 '+end+' 195'];
 else if(kind==='withdraw')paths=['M'+(front-d*20)+' 131 Q'+(front-d*65)+' 102 '+(front-d*130)+' 131'];
 else if(kind==='fire'||kind==='siege')paths=['M'+start+' 85 Q'+front+' 27 '+end+' 109','M'+start+' 171 Q'+front+' 235 '+end+' 155'];
 else if(kind==='intercept')paths=['M'+start+' 75 Q'+front+' 55 '+end+' 144','M'+start+' 185 Q'+front+' 207 '+end+' 114'];
 else if(kind==='orbital')paths=['M'+start+' 94 Q'+front+' 55 '+end+' 132','M'+start+' 169 L'+end+' 142'];
 else paths=['M'+start+' 100 L'+end+' 120','M'+start+' 163 L'+end+' 142'];
 const dash=kind==='fire'||kind==='siege'||kind==='withdraw'?'7 5':'none';
 return '<g pointer-events="none" class="ov-maneuver '+side+' '+(active?'ov-active':'')+'" data-side="'+side+'" data-kind="'+kind+'">'+bar+paths.map(path=>'<path class="ov-arrow" d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+(kind==='assault'?5:3.5)+'" stroke-dasharray="'+dash+'" stroke-linecap="round" marker-end="url(#ov-'+side+')" opacity=".95"/>').join('')+'</g>';
}
export function renderOverheadField(lab,{resolved=false,animate=false,share=50,done=false,mode='regiments'}={}){
 const s=lab.state,d=lab.domain,last=lab.roundHistory.at(-1),orders=fieldOrders(lab,{resolved}),city=s.cities[lab.target],meta=terr(lab.target);
 const blue=s.armies['lab-blue'],red=d==='siege'?{units:s.territories[lab.target]?.owner===lab.enemyId?city?.garrison:{},hp:city?.garrisonHp}:s.armies['lab-red'];
 const front=d==='siege'?401:d==='trench'?330:clamp(320+(share-50)*1.3,272,368);
 const trenches=d==='trench'&&resolved&&lab.trenchRecord?lab.trenchRecord.level:
   (d==='naval'||d==='orbital')?0:builtTrenchLevel(s,lab.target,lab.enemyId);
 const terrain=backdrop(d,meta?.terrain,d==='siege'&&!city?.walls?null:(city?.wallHp??100),trenches,lab.era);
 const activeFronts=d==='naval'||d==='orbital'?[]:Object.values(s.fronts||{}).filter(f=>[lab.playerId,lab.enemyId].includes(f.owner)&&(f.line||[]).includes(lab.target));
 const frontOverlay=activeFronts.length?'<g class="ov-assigned-front" aria-label="Assigned campaign front"><path d="M'+(front-9)+' 42l12 20 -12 20 12 20 -12 20 12 20 -12 20 12 20 -12 18" stroke="#201916" stroke-width="7" fill="none"/><path d="M'+(front-9)+' 42l12 20 -12 20 12 20 -12 20 12 20 -12 20 12 20 -12 18" stroke="#f2c870" stroke-width="3" fill="none" stroke-dasharray="7 3"/><text x="'+front+'" y="46" text-anchor="middle" fill="#fff4d0" font-size="10" font-weight="bold" paint-order="stroke" stroke="#151515" stroke-width="2">ASSIGNED FRONT</text></g>':'';
 const color=terrain.palette;
 const lastLoss=last?.losses;
 const line=d==='trench'&&trenches?(resolved?lab.trenchRecord?.after:lab.trenchPlan):null;
 const outside=line&&Object.values(line.outside.units).some(n=>n>0);
 if(outside){
   orders.red.label=Object.values(line.holding.units).some(n=>n>0)?'Split force · Some in cover':'Counterattack · No cover';
 }else if(d==='trench'&&line&&orders.red.kind==='unknown'&&resolved){
   orders.red.label='Holding trenches';
 }
 const form=side=>{
   const current=side==='blue'?blue:red;
   if(d==='trench'&&side==='red'&&trenches){
     const split=line||{holding:current,outside:{units:{}}};
     return ['holding','outside'].map(position=>{
       const after=split[position], before=(resolved&&lab.trenchRecord?.before?.[position])||after;
       return formation(before.units,before.units,after.units,side,d,lab.era,front,orders[side],animate,mode,
         after.hp||{},before.hp||{},position,trenches);
     }).join('');
   }
   const after=current?.units||{}, before=resolved?last?.formations?.before?.[side]:null;
   return formation(lab.initialFormations?.[side]?.units||after,before?.units||after,after,side,d,lab.era,front,
     orders[side],animate,mode,current?.hp||{},before?.hp||current?.hp||{});
 };
 const impacts=animate&&resolved?['blue','red'].map(side=>{
  const loss=lastLoss?.[side]?.round||0,damage=lastLoss?.[side]?.effectiveDamage||0;
  if(!loss&&!damage)return '';
  const offset=d==='trench'?72:d==='naval'?66:34;
  const x=side==='blue'?front-offset:outside?333:front+offset;
  const effect=d==='naval'?'fx_naval_broadside':d==='air'?'fx_aircraft_hit':d==='orbital'?'fx_orbital_hull_hit':d==='trench'?'fx_trench_shellburst':d==='siege'?'fx_ground_explosion':['ancient','bronze','iron','medieval'].includes(lab.era)?'fx_arrow_impact':lab.era==='renaissance'?'fx_musket_volley':'fx_gun_smoke';const fxRoot=['fx_naval_broadside','fx_aircraft_hit','fx_orbital_hull_hit','fx_trench_shellburst','fx_arrow_impact','fx_musket_volley'].includes(effect)?'bc06/effects/':'effects/';
  const wakeHit=d==='naval'?'<path d="M-24 8Q-15 1 -21 -13L-7 -5 0 -27 7 -6 24 -15 16 1 27 9Q0 16 -24 8" fill="#d5f5ff" opacity=".76"/>':'';
  const blast=d==='trench'?'<path d="M-19 8L-31 -19 -12 -7 -6 -32 4 -12 19 -26 14 -3 32 4Z" fill="#b57334" opacity=".78"/>':'';
  return '<g class="ov-impact" pointer-events="none" transform="translate('+x+' 132)">'+wakeHit+blast+'<svg x="-26" y="-26" width="52" height="52" class="bc06-fx" viewBox="0 0 128 128" overflow="hidden"><image href="./src/assets/combat/'+fxRoot+effect+'.webp" width="384" height="256"/></svg><circle r="13" fill="none" stroke="#ffdaa0" stroke-width="1" opacity=".5"/><text y="-23" fill="#fff0cc" class="ov-losslabel">'+(loss?'−'+Math.round(loss).toLocaleString():'DAMAGED')+'</text></g>';
 }).join(''):'';
 const label=resolved?'LAST RESOLVED ORDERS':'NEXT ORDERS';
 const ordersStrip='<div class="ov-orders-strip"><div class="blue"><b>BLUE</b> '+esc(orders.blue.label)+'</div><div class="red"><b>RED</b> '+esc(orders.red.label)+'</div></div>';
 return '<div class="ov-map" data-theater="'+d+'" data-mode="'+mode+'" data-view="'+(resolved?'resolved':'planned')+'">'+ordersStrip+'<svg viewBox="0 32 640 205" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overhead tactical schematic. '+esc(label)+'. Blue '+esc(orders.blue.label)+'. Red '+esc(orders.red.label)+'"><defs><linearGradient id="ov-ground" x2="0" y2="1"><stop stop-color="'+color[0]+'"/><stop offset="1" stop-color="'+color[1]+'"/></linearGradient><pattern id="ov-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#d1d8cc" stroke-width=".7"/></pattern>'+['blue','red'].map(side=>'<marker id="ov-'+side+'" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="'+C[side]+'"/></marker>').join('')+'</defs>'+terrain.h+frontOverlay+
 (d==='air'||d==='orbital'?'<ellipse cx="320" cy="132" rx="70" ry="76" fill="none" stroke="#d4e6ed" stroke-dasharray="5 9" opacity=".45"/>':d==='naval'?'<path d="M240 206Q320 126 400 58" stroke="#c9e4de" stroke-width="1.4" stroke-dasharray="7 8" fill="none" opacity=".55"/>':'<path d="M'+front+' 42V220" stroke="#f2ddab" stroke-width="1.4" stroke-dasharray="5 6" opacity=".65"/>')+
 form('blue')+form('red')+
 arrow('blue',orders.blue.kind,front,d,animate)+(d==='trench'?(outside?arrow('red','assault',front,d,animate):''):arrow('red',orders.red.kind,front,d,animate))+impacts+
 '</svg></div>';
}
