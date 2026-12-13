
import {UNIT_BY_ID,TACTICS} from '../data/rules.js';
import {BATTLE_PLANS} from '../sim/war_depth.js';
import {AIR_MISSIONS} from '../sim/warfare_24.js';
import {GALACTIC_DOCTRINES} from '../sim/galactic_war.js';
import {tacticOf} from '../sim/systems.js';
import {engagementControlOf} from '../sim/battle_command.js';
import {terr} from '../sim/world.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const C={blue:'#85c4f5',red:'#f69b8d'};
const DEFENSE=new Set(['hold','hold_line','loose_formation','spear_wall','shield_wall','trench_defense','escort_screen']);
const FLANK=new Set(['flank','flank_encircle','dispersed_cells']);
const FIRE=new Set(['skirmish','volley_fire','standoff_fire','bombing']);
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
   else if(side==='blue'&&a&&engagementControlOf(s,a)!=='delegate'){tactic=tacticOf(s,a,a.units);plan=a.battlePlan||'standard';}
   // An enemy or delegated commander has not selected the coming phase's order yet.
   if(side==='red'&&!['air','orbital','siege'].includes(domain))tactic=null;
  }
  const label=tactic?nameOf(tactic,plan)+(plan!=='standard'&&BATTLE_PLANS[plan]?' / '+BATTLE_PLANS[plan].name:''):resolved?'No recorded order':side==='red'?'Enemy order unknown':'Commander decides';
  out[side]={tactic,plan,kind:maneuverKind(tactic,plan),label,confirmed};
 }
 return out;
}
function role(u){
 if(!u)return 'line';
 if(u.naval)return 'ship';
 if(u.air)return /bomber|gunship/.test(u.id)?'bomber':'air';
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
function formationGroups(units,domain){
 const groups={};
 for(const [id,n] of Object.entries(units||{})){if(n<=0||!UNIT_BY_ID[id])continue;const r=domain==='orbital'?'orbital':role(UNIT_BY_ID[id]);const g=groups[r]??={role:r,count:0,names:[]};g.count+=n;g.names.push(UNIT_BY_ID[id].name);}
 return Object.values(groups).sort((a,b)=>b.count-a.count).slice(0,6);
}
function formation(units,side,domain,front,order,animate){
 const dir=side==='blue'?1:-1,color=C[side],groups=formationGroups(units,domain);
 const base=side==='blue'?front-108:front+108;
 return groups.map((g,i)=>{
  const row=i%3,col=Math.floor(i/3),x=clamp(base-dir*col*57,48,592),y=88+row*43+(col?8:0);
  const icon=SHAPES[g.role]||SHAPES.line;
  return '<g class="ov-formation '+side+'" data-role="'+g.role+'" transform="translate('+x+' '+y+')"><title>'+esc(g.names.join(', ')+' · '+g.count+' formations')+'</title><g class="'+(animate?'ov-moving':'')+'" style="--move:'+dir*(order.kind==='hold'?0:order.kind==='withdraw'?-12:9)+'px"><g transform="scale('+dir+' 1)" fill="'+color+'" fill-opacity=".82" stroke="#102333" stroke-width="1.4">'+icon+'</g><text x="0" y="20" class="ov-count" fill="'+color+'">'+g.count+'</text></g></g>';
 }).join('');
}
function backdrop(domain,terrain,wall,trenches){
 const land=!['air','orbital','naval'].includes(domain);
 const palette=domain==='naval'?['#123847','#1e5663']:domain==='air'?['#263c58','#395774']:domain==='orbital'?['#101827','#26324c']:terrain==='desert'?['#5c4f39','#82704e']:terrain==='arctic'?['#405660','#76888e']:['#354638','#627052'];
 let h='<rect width="640" height="260" fill="url(#ov-ground)"/><rect width="640" height="260" fill="url(#ov-grid)" opacity=".23"/>';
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
 if(domain==='trench'){
  for(let i=0;i<Math.max(1,trenches||1);i++)h+='<path d="M'+(407+i*24)+' 41l-10 18 10 18-10 18 10 18-10 18 10 18-10 18 10 18-10 18 10 18" stroke="#292921" stroke-width="10" fill="none"/><path d="M'+(407+i*24)+' 41l-10 18 10 18-10 18 10 18-10 18 10 18-10 18 10 18-10 18 10 18" stroke="#c2ac83" stroke-width="2" fill="none"/>';
 }
 if(domain==='siege'){
  const breached=wall<=0;
  h+='<rect x="434" y="55" width="158" height="154" rx="5" fill="#332d24" stroke="#b9aa83" stroke-width="2"/><g stroke="#776a51" fill="#91836a">';
  for(const x of [455,495,535,575])for(const y of [78,113,148,183])h+='<rect x="'+(x-10)+'" y="'+(y-8)+'" width="20" height="16" rx="2"/>';
  h+='</g><path d="M434 55H592V209H434V'+(breached?150:137)+'M434 '+(breached?110:137)+'V55" fill="none" stroke="#d4c2a0" stroke-width="8"/><path d="M429 115H441V145H429" fill="none" stroke="'+(breached?'#f08d66':'#5e412e')+'" stroke-width="5"/>';
 }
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
 return '<g class="ov-maneuver '+side+' '+(active?'ov-active':'')+'" data-side="'+side+'" data-kind="'+kind+'">'+bar+paths.map(path=>'<path class="ov-arrow" d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+(kind==='assault'?5:3.5)+'" stroke-dasharray="'+dash+'" stroke-linecap="round" marker-end="url(#ov-'+side+')" opacity=".95"/>').join('')+'</g>';
}
export function renderOverheadField(lab,{resolved=false,animate=false,share=50,done=false}={}){
 const s=lab.state,d=lab.domain,last=lab.roundHistory.at(-1),orders=fieldOrders(lab,{resolved}),city=s.cities[lab.target],meta=terr(lab.target);
 const blue=s.armies['lab-blue'],red=d==='siege'?{units:s.territories[lab.target]?.owner===lab.enemyId?city?.garrison:{}}:s.armies['lab-red'];
 const front=clamp(320+(share-50)*1.3,260,380);
 const terrain=backdrop(d,meta?.terrain,city?.wallHp??100,s.territories[lab.target]?.fieldWorks?.trenches);
 const color=terrain.palette;
 const lastLoss=last?.losses;
 const impacts=animate&&resolved?['blue','red'].map(side=>{
  const loss=lastLoss?.[side]?.round||0,damage=lastLoss?.[side]?.effectiveDamage||0;
  if(!loss&&!damage)return '';
  const x=side==='blue'?front-30:front+30;
  return '<g class="ov-impact" transform="translate('+x+' 132)"><circle r="13" fill="none" stroke="#ffdaa0" stroke-width="2"/><path d="M-19 0H19M0 -19V19" stroke="#f7bc80" stroke-width="1.5"/><text y="-21" fill="#fff0cc" class="ov-losslabel">'+(loss?'−'+Math.round(loss).toLocaleString():'DAMAGED')+'</text></g>';
 }).join(''):'';
 const label=resolved?'LAST RESOLVED ORDERS':'NEXT ORDERS';
 const ordersStrip='<div class="ov-orders-strip"><div class="blue"><b>BLUE</b> '+esc(orders.blue.label)+'</div><div class="red"><b>RED</b> '+esc(orders.red.label)+'</div></div>';
 return '<div class="ov-map" data-view="'+(resolved?'resolved':'planned')+'">'+ordersStrip+'<svg viewBox="0 32 640 205" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overhead tactical schematic. '+esc(label)+'. Blue '+esc(orders.blue.label)+'. Red '+esc(orders.red.label)+'"><defs><linearGradient id="ov-ground" x2="0" y2="1"><stop stop-color="'+color[0]+'"/><stop offset="1" stop-color="'+color[1]+'"/></linearGradient><pattern id="ov-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#d1d8cc" stroke-width=".7"/></pattern>'+['blue','red'].map(side=>'<marker id="ov-'+side+'" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="'+C[side]+'"/></marker>').join('')+'</defs>'+terrain.h+
 '<path d="M'+front+' 42V220" stroke="#f2ddab" stroke-width="1.4" stroke-dasharray="5 6" opacity=".65"/>'+
 formation(blue?.units,'blue',d,front,orders.blue,animate)+formation(red?.units,'red',d,front,orders.red,animate)+
 arrow('blue',orders.blue.kind,front,d,animate)+arrow('red',orders.red.kind,front,d,animate)+impacts+
 '<rect y="0" width="640" height="32" fill="#091724" opacity=".91"/><text x="12" y="13" class="ov-label" fill="'+C.blue+'">BLUE</text><text x="12" y="26" class="ov-order" fill="'+C.blue+'">'+esc(orders.blue.label.slice(0,35))+'</text><text x="628" y="13" text-anchor="end" class="ov-label" fill="'+C.red+'">RED</text><text x="628" y="26" text-anchor="end" class="ov-order" fill="'+C.red+'">'+esc(orders.red.label.slice(0,35))+'</text>'+
 '<rect y="237" width="640" height="23" fill="#091724" opacity=".85"/><text x="320" y="252" text-anchor="middle" class="ov-caption" fill="#e8e3cb">'+label+' · TACTICAL SCHEMATIC</text></svg></div>';
}
