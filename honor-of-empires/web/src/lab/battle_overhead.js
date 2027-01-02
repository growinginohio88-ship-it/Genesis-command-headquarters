
import {arrange,FORMATION} from '../ui/field_formation.js';
import {tileSvg,signOf} from '../ui/military_tile.js';
import {UNIT_BY_ID,TACTICS} from '../data/rules.js';
import {combatBackground,storyFieldArt} from '../ui/tactical_visual.js';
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
   else if(id===(lab.viewPlayerId||lab.playerId)&&a&&engagementControlOf(s,a)!=='delegate'){tactic=tacticOf(s,a,a.units,{defending:side==='red'});plan=a.battlePlan||'standard';}
   // An enemy or delegated commander has not selected the coming phase's order yet.
   if(id!==(lab.viewPlayerId||lab.playerId)&&!['air','orbital','siege'].includes(domain))tactic=null;
  }
  const label=tactic?nameOf(tactic,plan)+(plan!=='standard'&&BATTLE_PLANS[plan]?' / '+BATTLE_PLANS[plan].name:''):resolved?'No recorded order':id!==(lab.viewPlayerId||lab.playerId)?'Enemy order unknown':'Commander decides';
  out[side]={tactic,plan,kind:maneuverKind(tactic,plan),label,confirmed};
 }
 return out;
}
/** What a unit does on the field. The unit's own role decides; names only settle the few that carry several. */
function role(u){
 if(!u)return 'line';
 if(u.naval)return 'ship';
 if(u.air)return /bomber|gunship/.test(u.id)?'bomber':'air';
 if(u.role==='gunship')return 'gunship';
 if(['siege','art'].includes(u.role)&&!/mech|walker/.test(u.id))return 'artillery';
 if(u.role==='armor'||/walker|siege_mech|tank_destroyer|armored_car|light_recon_veh|armored_train|aa_halftrack/.test(u.id))return 'armor';
 if(['aa','at'].includes(u.role))return /team|manpads|infantry/.test(u.id)?'ranged':'artillery';
 if(['cav','lightcav','elephant'].includes(u.role))return /war_hounds|exo_scouts/.test(u.id)?'line':'cavalry';
 if(u.role==='support')return 'support';
 return u.role==='ranged'?'ranged':'line';
}
/** Where each kind of troop stands, from the front rank to the rear. */
const DUG_DEPTH={line:0,ranged:0,support:1,artillery:2,armor:2,cavalry:3,gunship:3};   // behind built trenches the infantry holds the front line
const DEPTH={line:0,armor:0,cavalry:1,gunship:1,ranged:2,support:3,artillery:4,ship:0,air:0,bomber:1,orbital:0};
// Stable display detachments preserve exact engine stack totals; no invented per-regiment combat state.
export function formationGroups(initial,before,after,domain,maxSlots=24){
 const ids=[...new Set([...Object.keys(initial||{}),...Object.keys(before||{}),...Object.keys(after||{})])].filter(id=>UNIT_BY_ID[id]&&Math.max(initial?.[id]||0,before?.[id]||0,after?.[id]||0)>0);
 const counts=ids.map(id=>Math.max(initial?.[id]||0,before?.[id]||0,after?.[id]||0)),slots=counts.map(()=>1);
 for(let left=Math.max(maxSlots,ids.length)-ids.length;left>0;left--){let best=-1,ratio=1;for(let i=0;i<ids.length;i++)if(counts[i]/slots[i]>ratio){best=i;ratio=counts[i]/slots[i];}if(best<0)break;slots[best]++;}
 const groups=[];
 for(let i=0;i<ids.length;i++){const id=ids[i],cap=counts[i],n=slots[i],u=UNIT_BY_ID[id];let offset=0;
  for(let j=0;j<n;j++){const capacity=Math.floor(cap/n)+(j<cap%n?1:0),portion=total=>Math.min(capacity,Math.max(0,(total||0)-offset));
   groups.push({id,role:domain==='orbital'?'orbital':role(u),unitRole:u.role,index:j+1,capacity,before:portion(before?.[id]),after:portion(after?.[id]),name:u.name});offset+=capacity;}
 }return groups;
}
/** The field keeps one area and takes the shape of the space it is shown in, so a phone held upright is filled too. */
export function fieldShape(aspect){
 const r=clamp(Number(aspect)||((globalThis.innerWidth||0)<(globalThis.innerHeight||0)?1.05:3.05),.85,3.4),area=540*186,W=Math.round(Math.sqrt(area*r)),H=Math.round(area/W);
 return {W,H,top:26,rows:Math.max(3,Math.min(6,Math.round((H-30)/52)))};
}
// How many figures a detachment shows, how large, and where each stands. The first is the last to fall.
// The men of a detachment in ranks, from the middle outwards, so that the edges thin out first.
const ranks=(files,rows,dx,dy)=>{const out=[];for(let r=0;r<rows;r++)for(let f=0;f<files;f++)out.push([+((f-(files-1)/2)*dx+(r%2)*dx*.35).toFixed(1),+((r-(rows-1)/2)*dy+1).toFixed(1)]);return out.sort((a,b)=>Math.abs(a[0])+Math.abs(a[1])-Math.abs(b[0])-Math.abs(b[1]));};
const FIGURES={
 line:{size:19,spots:ranks(5,5,7,4)},ranged:{size:19,spots:ranks(5,4,8,5)},support:{size:22,spots:ranks(3,2,14,8)},
 cavalry:{size:25,spots:ranks(4,3,11,6)},armor:{size:29,spots:ranks(2,3,19,8)},artillery:{size:27,spots:ranks(2,2,20,11)},gunship:{size:42,spots:[[6,2],[-10,-10]]},
 ship:{size:66,spots:[[0,5]]},air:{size:35,spots:[[14,2],[-7,-11],[-7,15]]},bomber:{size:43,spots:[[6,2],[-12,-10]]},orbital:{size:46,spots:[[4,2],[-14,-13]]}
};
const STAND={line:.93,ranged:.93,support:.93,cavalry:.88,armor:.74,artillery:.78,gunship:.5,ship:.64,air:.5,bomber:.5,orbital:.5};
function figure(domain,era,g,x,y,size,animate,dug,damaged=false){
 const foot=STAND[g.role]??.9,flying=['air','bomber','orbital','gunship'].includes(g.role);
 let under='';
 if(g.role==='ship')under='<path d="M'+(-size*.62)+' '+(size*.03)+'Q'+(-size*.3)+' '+(-size*.02)+' '+(size*.42)+' '+(size*.02)+'Q'+(-size*.2)+' '+(size*.17)+' '+(-size*.62)+' '+(size*.2)+'Z" fill="#cfeef0" opacity=".32"/><ellipse cx="'+(size*.02)+'" cy="'+(size*.02)+'" rx="'+(size*.4)+'" ry="'+(size*.07)+'" fill="#03141d" opacity=".25"/>';
 else if(domain==='air'||g.role==='gunship')under='<ellipse cx="'+(-size*.12)+'" cy="'+(size*.95)+'" rx="'+(size*.3)+'" ry="'+(size*.1)+'" fill="#06101a" opacity=".22"/>';
 else if(!flying)under='<ellipse cx="0" cy="'+(-size*.01)+'" rx="'+(size*(['line','ranged','support'].includes(g.role)?.25:.4))+'" ry="'+(size*(['line','ranged','support'].includes(g.role)?.075:.11))+'" fill="#0b0a06" opacity=".20"/>';
 return '<g transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+')">'+under+token(domain,era,g.role,g.id,{animate,size,foot,unitRole:g.unitRole,inFiringBay:dug,damaged})+'</g>';
}
/** Places every detachment: ranks behind the front, guns to the rear; a garrison behind its wall, men in their trenches. */
const FIELD_KIND={line:'foot',ranged:'shot',support:'shot',artillery:'guns',cavalry:'horse',armor:'armor',gunship:'armor'};
function placeForce(groups,side,domain,shape,front,works,tactic=null){
 // In the open field the detachments stand in the formation their commander chose (ui/field_formation.js).
 if((domain==='land'||domain==='naval'||domain==='trench'&&side==='blue')&&!(side==='red'&&works.trenchX.length)&&FORMATION[tactic]&&groups.length){
  const dir=side==='blue'?1:-1,{W,H,top}=shape,near=side==='blue'?front-36:front+36,far=side==='blue'?28:W-28,mid=(H+top)/2+6,span=(H-top)/2-24,k=clamp(Math.min(W/11,(H-top)/Math.min(6,groups.length))/40,.6,1.35);
  return arrange(groups.map(g=>({g,kind:domain==='naval'?'ship':FIELD_KIND[g.role]||'foot'})),tactic).map(b=>({g:b.g,k,col:9,row:b.y<0?0:shape.rows,wing:!!b.wing,x:near-dir*b.x*Math.min(Math.abs(near-far),W*.4),y:mid+b.y*span}));
 }
 const dir=side==='blue'?1:-1,{W,H,top,rows}=shape,n=groups.length;if(!n)return [];
 const cols=Math.max(1,Math.ceil(n/rows)),order=side==='red'&&works.trenchX.length?DUG_DEPTH:DEPTH,sorted=[...groups].sort((a,b)=>(order[a.role]??1)-(order[b.role]??1));
 const walled=domain==='siege'&&works.wallX,gap=domain==='naval'?40:['air','orbital'].includes(domain)?52:34;
 const near=side==='blue'?(walled?works.wallX-58:front-gap):walled?works.wallX+52:works.trenchX.length?works.trenchX[0]:front+gap,far=side==='blue'?30:W-(walled?W*.17:30),room=Math.max(30,Math.abs(near-far));
 const step=cols>1?Math.min(works.trenchX.length>1&&side==='red'?works.trenchX[1]-works.trenchX[0]:74,room/(cols-1)):0,rowH=(H-top-16)/rows,k=clamp(Math.min(rowH/50,cols>1?step/56:1.2),.55,1.2);
 return sorted.map((g,i)=>{
  const col=Math.floor(i/rows),row=i%rows,inCol=Math.min(rows,n-col*rows),lift=(rows-inCol)*rowH/2;
  return {g,k,col,row,x:near-dir*(step*col),y:top+lift+(row+.62)*rowH+(domain==='naval'||domain==='air'||domain==='orbital'?(col%2?rowH*.18:-rowH*.08):0)};
 });
}
function formation(initial,before,after,side,domain,era,shape,front,works,order,animate,mode,hp,priorHp){
 const dir=side==='blue'?1:-1,color=C[side],placed=placeForce(formationGroups(initial,before,after,domain,shape.rows*(shape.W>430&&!works.wallX?3:2)),side,domain,shape,front,works,order.tactic);
 return placed.sort((a,b)=>a.y-b.y).map(({g,k,x,y,row,col},i)=>{
  if(!g.after&&(!animate||!g.before))return '';
  const kit=FIGURES[g.role]||FIGURES.line,flying=['air','orbital'].includes(domain),seafaring=domain==='naval',spots=g.role==='ship'?kit.spots:kit.spots.slice(0,Math.max(1,kit.spots.length));
  const beforeReady=Math.max(0,Math.min(1,priorHp?.[g.id]??1)),afterReady=Math.max(0,Math.min(1,hp?.[g.id]??1));
  const count=(n,ready)=>n>0?Math.max(1,Math.ceil(spots.length*n/g.capacity*ready)):0,beforeN=count(g.before,beforeReady),afterN=count(g.after,afterReady),unitEra=TECH_BY_ID[UNIT_BY_ID[g.id]?.requires]?.era||UNIT_BY_ID[g.id]?.era||era;
  const dug=side==='red'&&works.trenchX[col]!==undefined;
  const drawn=spots.map((p,q)=>({p,q})).filter(({q})=>q<Math.max(beforeN,afterN)&&(q<afterN||animate)).sort((a,b)=>a.p[1]-b.p[1]).map(({p,q})=>'<g class="'+(q>=afterN?'ov-casualty':'ov-survivor')+'" style="--delay:'+(1.4+q*.03)+'s">'+figure(domain,unitEra,g,p[0],p[1],kit.size,animate,dug,q>=afterN||(q===afterN-1&&afterReady<beforeReady))+'</g>').join('');
  const travel=dug?0:['hold','unknown'].includes(order.kind)?0:order.kind==='withdraw'?26:['fire','siege'].includes(order.kind)?6:26;
  const dx=dir*(order.kind==='withdraw'?-travel:travel)*(seafaring?.7:1),dy=order.kind==='flank'?(row<shape.rows/2?-14:14):flying?(row%2?7:-7):seafaring?(row%2?5:-5):0;
  const wide=g.role==='ship'?44:36,width=wide*g.after/g.capacity*afterReady,barY=g.role==='ship'?15:flying?22:13;
  const base=seafaring||domain==='air'?'':domain==='orbital'?'<ellipse rx="30" ry="21" fill="#b9c8ff" fill-opacity=".13" stroke="'+color+'" stroke-opacity=".55"/>':'<ellipse cy="1" rx="27" ry="11" fill="'+color+'" fill-opacity=".3" stroke="'+color+'" stroke-opacity=".9" stroke-width="1.3"/>';
  const lip=dug&&!['artillery','armor','cavalry'].includes(g.role)?'<path d="M-29 8Q-15 1 0 3T29 6V12Q0 15-29 12Z" fill="'+(era==='future'?'#737b84':'#6a5636')+'" stroke="#241c10" stroke-width=".8"/>':'';
  const body=mode==='symbols'?(['air','orbital'].includes(domain)||!FIELD_KIND[g.role]&&g.role!=='ship'?'<rect x="-22" y="-20" width="44" height="29" rx="3" fill="#102032" stroke="'+color+'" stroke-width="1.6"/><g transform="translate(0 -4) scale(1.5)">'+symbol(g.role,g.id,domain)+'</g>':tileSvg(g.role==='ship'?'ship':signOf(FIELD_KIND[g.role],UNIT_BY_ID[g.id]),side==='blue'?'#2c5f9b':'#a5281c',0,-8,52,{left:null,era,count:g.after,damage:Math.min(3,Math.floor((1-g.after/Math.max(1,g.capacity)*afterReady)*5))})):base+'<g transform="scale('+dir+' 1)">'+drawn+'</g>'+lip;
  return '<g class="ov-formation '+side+'" tabindex="0" role="button" aria-label="'+esc(g.name+' '+g.after+'/'+g.capacity+' stacks')+'" data-role="'+g.role+'" data-unit="'+esc(g.id)+'" data-detachment="'+g.index+'" data-before="'+g.before+'" data-after="'+g.after+'" data-name="'+esc(g.name)+'" data-readiness="'+Math.round(afterReady*100)+'" transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+k.toFixed(3)+')"><title>'+esc(g.name+' • detachment '+g.index+' • '+g.after+'/'+g.capacity+' stacks')+'</title>'+
   '<g class="'+(animate?'ov-marching':'')+'" style="--dx:'+dx+'px;--dy:'+dy+'px;--stagger:'+(i%5*.10)+'s">'+body+
   '<rect x="'+(-wide/2+8)+'" y="'+barY+'" width="'+wide+'" height="4" rx="1.6" fill="#0d151c" stroke="#0d151c" stroke-width="1"/><rect class="'+(animate?'ov-depleting':'')+'" style="--strength-before:'+wide*g.before/g.capacity*beforeReady+'px;--strength-after:'+width+'px" x="'+(-wide/2+8)+'" y="'+barY+'" width="'+width+'" height="4" rx="1.6" fill="'+color+'"/>'+
   '<text x="'+(-wide/2+4)+'" y="'+(barY+5.4)+'" text-anchor="end" class="ov-count" fill="#fff6df">'+g.after+'</text></g></g>';
 }).join('');
}
const work=(id,x,y,w,h,extra='')=>'<image href="./src/assets/combat/bc06/works/'+id+'.webp" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" preserveAspectRatio="none" '+extra+'/>';
/** Part of a picture, by shares of its height: lengths of plain wall are cut from the approved gate piece. */
const slice=(id,x,y,w,h,from,to)=>'<svg x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" viewBox="0 '+(256*from)+' 256 '+(256*(to-from))+'" preserveAspectRatio="none" overflow="hidden"><image href="./src/assets/combat/bc06/works/'+id+'.webp" width="256" height="256"/></svg>';
function backdrop(domain,terrain,wall,era,port,shape,front,works,field){
 const land=!['air','orbital','naval'].includes(domain),{W,H,top}=shape;
 const palette=domain==='naval'?['#123847','#1e5663']:domain==='air'?['#263c58','#395774']:domain==='orbital'?['#101827','#26324c']:terrain==='desert'?['#5c4f39','#82704e']:terrain==='arctic'?['#405660','#76888e']:['#354638','#627052'];
 let h='<rect width="'+W+'" height="'+H+'" fill="url(#ov-ground)"/><image href="'+(storyFieldArt(field)||combatBackground(domain,era,terrain,port))+'" width="'+W+'" height="'+H+'" preserveAspectRatio="xMidYMid slice" opacity=".86"/>';
 if(domain==='orbital')h+='<ellipse cx="'+W/2+'" cy="'+H/2+'" rx="'+W*.42+'" ry="'+H*.42+'" fill="none" stroke="#a8b2ed" stroke-dasharray="6 10" opacity=".25"/>';
 // earthworks run the whole depth of the field, one line for each level built, in front of and under the men who hold them
 if(land&&works.trenchX.length){
  const art=era==='future'?'trench_future':era==='modern'?'trench_modern':'trench_zigzag',tile=92,w=78;
  for(let y=top+4;y<H-6;y+=52)h+=work('trench_crater',front-26+((y*7)%23),y,30,30,'opacity=".8"');
  if((works.level||0)>=3)for(let y=0;y<H;y+=70)h+=work('trench_wire',works.trenchX[0]-58,y,38,70);
  works.trenchX.forEach((x,i)=>{for(let y=-(i%2)*tile/2;y<H;y+=tile)h+=work(art,x-w/2,y,w,tile);});
  if(works.trenchX.length>=2&&!['modern','future'].includes(era))for(let y=0;y<H;y+=tile)h+=work('trench_revetment',works.trenchX[0]-w/2,y,w,tile);
 }
 if(land&&works.bank){ // ditch and bank: the ditch faces the attacker, the men stand behind the bank
  const x=front+20,line=k=>{let d='M'+(x+k)+' '+top;for(let y=top;y<H;y+=36)d+='q'+(y/36%2<1?7:-7)+' 18 0 36';return d;};
  h+='<path d="'+line(-13)+'" fill="none" stroke="#241a10" stroke-width="13" opacity=".62"/><path d="'+line(0)+'" fill="none" stroke="#6d5333" stroke-width="12"/><path d="'+line(-2)+'" fill="none" stroke="#a98755" stroke-width="4" opacity=".85"/>';
  for(let y=top+8;y<H-4;y+=12)h+='<path d="M'+(x-6)+' '+y+'l-9 3" stroke="#c9b083" stroke-width="1.6" opacity=".7"/>';
 }
 if(domain==='siege'){
  const x=works.wallX,town=[[.965,.16],[.975,.5],[.96,.84]];
  h+='<path d="M'+x+' 0H'+W+'V'+H+'H'+x+'Z" fill="#6b5a3f" opacity=".34"/>';
  for(const [tx,ty] of town){const s=clamp(H*.27,46,66);h+='<ellipse cx="'+(W*tx)+'" cy="'+(H*ty+s*.34)+'" rx="'+s*.42+'" ry="'+s*.12+'" fill="#0b0a06" opacity=".35"/>'+work('siege_town',W*tx-s/2,H*ty-s/2,s,s);}
  if(wall!==null){
   const breached=wall<=0,material=era==='future'?'future':['industrial','modern'].includes(era)?'concrete':['ancient','bronze'].includes(era)?'wood':'stone';
   const state=breached?'breach':Number(wall)<50&&['stone','future'].includes(material)?'damaged':'gate',w=96,gate=112,g0=(H-gate)/2,piece=46;
   h+='<rect class="ov-wall-shadow" x="'+(x+w*.12)+'" width="'+w*.3+'" height="'+H+'" fill="#0b0a06" opacity=".28"/>';
   for(let y=g0-piece;y>-piece;y-=piece)h+=slice('siege_'+material+'_gate',x-w/2,y,w,piece+1,.66,1);
   for(let y=g0+gate;y<H;y+=piece)h+=slice('siege_'+material+'_gate',x-w/2,y,w,piece+1,.02,.36);
   h+=work('siege_'+material+'_'+state,x-w/2,g0,w,gate);
  }
 }
 return {h,palette};
}
function arrow(side,kind,front,shape,active,works){
 if(kind==='unknown')return '';
 const d=side==='blue'?1:-1,color=C[side],{H,top}=shape,mid=(H+top)/2,a=(H-top)/2,start=front-d*22,end=front+d*(works.wallX&&side==='blue'?26:34),Y=v=>(mid+a*v).toFixed(1);
 let paths=[],bar='';
 if(kind==='hold'&&works.wallX&&side==='red')return '<g class="ov-maneuver red" data-side="red" data-kind="hold"></g>';
 if(kind==='hold')bar='<path d="M'+(front-d*12)+' '+Y(-.8)+'V'+Y(.8)+'" stroke="'+color+'" stroke-width="4" stroke-dasharray="9 6" opacity=".85"/>';
 else if(kind==='flank')paths=['M'+(front-d*70)+' '+Y(-.86)+' Q'+front+' '+Y(-1.12)+' '+(front+d*74)+' '+Y(-.7),'M'+(front-d*70)+' '+Y(.86)+' Q'+front+' '+Y(1.1)+' '+(front+d*74)+' '+Y(.74)];
 else if(kind==='withdraw')paths=['M'+start+' '+Y(0)+' Q'+(front-d*70)+' '+Y(-.3)+' '+(front-d*118)+' '+Y(0)];
 else if(kind==='fire'||kind==='siege')paths=['M'+start+' '+Y(-.45)+' Q'+front+' '+Y(-.95)+' '+end+' '+Y(-.35),'M'+start+' '+Y(.45)+' Q'+front+' '+Y(.9)+' '+end+' '+Y(.4)];
 else if(kind==='intercept')paths=['M'+start+' '+Y(-.6)+' Q'+front+' '+Y(-.75)+' '+end+' '+Y(-.1),'M'+start+' '+Y(.6)+' Q'+front+' '+Y(.75)+' '+end+' '+Y(.1)];
 else paths=['M'+start+' '+Y(-.32)+' L'+end+' '+Y(-.18),'M'+start+' '+Y(.32)+' L'+end+' '+Y(.18)];
 const dash=kind==='fire'||kind==='siege'||kind==='withdraw'?'7 5':'none';
 return '<g class="ov-maneuver '+side+' '+(active?'ov-active':'')+'" data-side="'+side+'" data-kind="'+kind+'">'+bar+paths.map(path=>'<path d="'+path+'" fill="none" stroke="#0d151c" stroke-width="'+(kind==='assault'?7.5:6)+'" stroke-linecap="round" opacity=".5"/><path class="ov-arrow" d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+(kind==='assault'?5:3.6)+'" stroke-dasharray="'+dash+'" stroke-linecap="round" marker-end="url(#ov-'+side+')" opacity=".95"/>').join('')+'</g>';
}
/** Fire between the lines, by the weapons that are really there: arrows, musketry and round shot, tracers and shells, missiles or beams.
 *  Each shot is one path that runs once; it lands as the hits on the other side appear. */
function volleys(domain,era,orders,armies,front,shape,works){
 if(domain==='siege')return '';
 const {H,top}=shape,early=['ancient','bronze','iron','medieval'].includes(era),mid=(H+top)/2,reach=(H-top)/2;let h='';
 for(const side of ['blue','red']){
  const dir=side==='blue'?1:-1,units=Object.entries(armies[side]||{}).filter(([id,n])=>n>0&&UNIT_BY_ID[id]).map(([id])=>UNIT_BY_ID[id]),roles=new Set(units.map(role));
  if(!units.length||orders[side].kind==='withdraw')continue;
  const bow=roles.has('ranged')||units.some(u=>u.ranged),guns=roles.has('artillery')||domain==='naval',beam=domain==='orbital'||era==='future',seen=side==='blue'?0:.18;
  const far=works.trenchX.length&&side==='blue'?works.trenchX[0]:front+dir*46;
  const shot=(cls,d,w,color,at,time)=>'<path class="ov-shot '+cls+'" pathLength="100" d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" style="--at:'+(at+seen).toFixed(2)+'s;--time:'+time+'s"/>';
  const flash=(x,y,r,color,at)=>'<circle class="ov-flash" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r+'" fill="'+color+'" style="--at:'+(at+seen).toFixed(2)+'s"/>';
  const row=v=>mid+reach*v;
  if(!early||bow||domain==='naval')for(let wave=0;wave<2;wave++)for(let i=0;i<5;i++){
   const v=-.78+i*.39+(wave?.09:0),x0=front-dir*(early?66:40),y0=row(v),y1=row(v*.86+(i%2?.1:-.08)),at=.45+wave*.95+i*.07;
   if(early)h+=shot('arrow','M'+x0+' '+y0+'Q'+front+' '+(Math.min(y0,y1)-34)+' '+far+' '+y1,1.7,'#f3e6c0',at,.6);
   else if(beam)h+=flash(x0,y0,4,'#eafcff',at)+shot('glow','M'+x0+' '+y0+'L'+far+' '+y1,5,side==='blue'?'#59c8ff':'#ff7a5c',at,.32)+shot('beam','M'+x0+' '+y0+'L'+far+' '+y1,1.9,'#f7ffff',at,.32);
   else if(domain!=='naval')h+=flash(x0,y0,era==='renaissance'?5:3.4,'#ffe3a0',at)+shot('tracer','M'+x0+' '+y0+'L'+far+' '+y1,era==='renaissance'?1.2:1.7,era==='renaissance'?'#f6e7c2':'#ffd777',at,.24);
  }
  if(!early&&guns&&!(beam&&domain==='orbital'))for(let i=0;i<4;i++){
   const v=-.6+i*.4,x0=front-dir*(domain==='naval'?70:128),x1=far+dir*(domain==='naval'?24:26),y0=row(v),y1=row(-v*.7),at=.3+i*.26,missile=era==='modern',lift=domain==='naval'?24:52;
   h+=flash(x0,y0,domain==='naval'?8:7,'#ffd08a',at)+shot(missile?'missile':'shell','M'+x0+' '+y0+'Q'+(x0+x1)/2+' '+(Math.min(y0,y1)-lift)+' '+x1+' '+y1,missile?2.6:3.2,missile?'#f4f1ea':era==='renaissance'?'#2d251c':beam?'#a9f0ff':'#ffb25a',at,.8);
  }
 }
 return '<g class="ov-volleys" aria-hidden="true">'+h+'</g>';
}
const ERA_LIST=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const markers=()=>['blue','red'].map(side=>'<marker id="ov-'+side+'" markerWidth="5" markerHeight="5" refX="3" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="'+C[side]+'"/></marker>').join('');
export function renderOverheadField(lab,{resolved=false,animate=false,share=50,done=false,mode='regiments',aspect}={}){
 const s=lab.state,d=lab.domain,last=lab.roundHistory.at(-1),orders=fieldOrders(lab,{resolved}),city=s.cities[lab.target],meta=terr(lab.target),shape=fieldShape(aspect),{W,H,top}=shape;
 const blue=s.armies['lab-blue'],red=d==='siege'?{units:s.territories[lab.target]?.owner===lab.enemyId?city?.garrison:{}}:s.armies['lab-red'];
 const sea=d==='naval'||d==='orbital'||d==='air',trenches=sea?0:clamp(Math.trunc(builtTrenchLevel(s,lab.target,lab.enemyId))||0,0,3);
 const narrow=W<430,front=d==='siege'?W*(narrow?.42:.47):clamp(W/2+(share-50)*W/500-(trenches?W*(narrow?.1:.06):0),W*.38,W*.6),lines=narrow?Math.min(2,trenches):trenches,lineStep=Math.min(76,(W-front-90)/(narrow?1.05:2.6));
 const works={wallX:d==='siege'&&city?.walls?W*(narrow?.5:.55):null,level:trenches,bank:!sea&&d!=='siege'&&!trenches&&s.territories?.[lab.target]?.owner===lab.enemyId&&!!s.territories[lab.target].fieldWorks?.earthworks,trenchX:d==='siege'?[]:Array.from({length:lines},(_,i)=>front+58+i*lineStep)};
 const terrain=backdrop(d,meta?.terrain,d==='siege'&&!city?.walls?null:(city?.wallHp??100),lab.era,!!(d==='naval'&&city?.buildings?.some?.(b=>/harbor|shipyard|dockyard/.test(b))),shape,front,works,lab.field);
 const activeFronts=sea?[]:Object.values(s.fronts||{}).filter(f=>[lab.playerId,lab.enemyId].includes(f.owner)&&(f.line||[]).includes(lab.target));
 const frontOverlay=activeFronts.length?'<g class="ov-assigned-front" aria-label="Assigned campaign front"><path d="M'+front+' '+top+'V'+(H-4)+'" stroke="#201916" stroke-width="6" opacity=".7"/><path d="M'+front+' '+top+'V'+(H-4)+'" stroke="#f2c870" stroke-width="2.6" stroke-dasharray="8 4"/></g>':'';
 const color=terrain.palette,lastLoss=last?.losses;
 const form=side=>{const current=(side==='blue'?blue:red),after=current?.units||{},before=resolved&&animate?(last?.formations?.before?.[side]?.units||after):after;return formation(lab.initialFormations?.[side]?.units||after,before,after,side,d,lab.era,shape,front,works,orders[side],animate,mode,current?.hp||{},resolved&&animate?(last?.formations?.before?.[side]?.hp||{}):current?.hp||{});};
 const early=['ancient','bronze','iron','medieval'].includes(lab.era);
 const impacts=animate&&resolved?['blue','red'].map(side=>{
  const loss=lastLoss?.[side]?.round||0,damage=lastLoss?.[side]?.effectiveDamage||0;if(!loss&&!damage)return '';
  const x=side==='blue'?front-26:front+(works.wallX?works.wallX-front:26),effect=d==='naval'?(loss?'fx_water_column':'fx_naval_broadside'):d==='air'?'fx_aircraft_hit':d==='orbital'?'fx_orbital_hull_hit':d==='trench'?'fx_trench_shellburst':d==='siege'?(lab.era==='future'?'fx_blast_panel_hit':'fx_masonry_hit'):early?'fx_arrow_impact':lab.era==='future'?'fx_plasma_hit':lab.era==='modern'?'fx_missile_hit':lab.era==='renaissance'?'fx_musket_volley':'fx_gun_smoke',root=effect==='fx_gun_smoke'?'effects/':'bc06/effects/';
  return [[-.42,0],[.4,.5],[-.02,.95],[.74,1.25]].map(([v,delay])=>'<g class="ov-impact" style="--hit-delay:'+(1.1+delay)+'s" transform="translate('+x+' '+((H+top)/2+(H-top)/2*v*(side==='blue'?1:-1))+')"><svg x="-35" y="-43" width="70" height="70" class="bc06-fx" viewBox="0 0 128 128" overflow="hidden"><image href="./src/assets/combat/'+root+effect+'.webp" width="384" height="256"/></svg></g>').join('');
 }).join(''):'';
 // losses stand clear of the troops, in the upper corner of each side
 const losses=resolved?['blue','red'].map(side=>{
  const loss=Math.round(lastLoss?.[side]?.round||0);if(!loss)return '';
  const text='−'+loss.toLocaleString()+(d==='air'?' aircraft':d==='orbital'?' craft':d==='naval'?' crew':' lost'),w=text.length*7.2+16,x=side==='blue'?8:W-8-w;
  return '<g class="ov-losses '+side+'"><rect x="'+x+'" y="5" width="'+w+'" height="19" rx="4" fill="#101820" opacity=".86" stroke="'+C[side]+'" stroke-width="1"/><text x="'+(x+w/2)+'" y="19" class="ov-losslabel" fill="#fff0cc">'+text+'</text></g>';
 }).join(''):'';
 const label=resolved?'LAST RESOLVED ORDERS':'NEXT ORDERS',view=lab.viewPlayerId;
 const party=(side,id)=>'<div class="'+side+'"><b>'+esc(id===view?'YOU':s.civilizations[id]?.displayName||s.civilizations[id]?.name||(side==='blue'?'Attacker':'Defender'))+'</b> '+esc(orders[side].label)+'</div>';
 const ordersStrip='<div class="ov-orders-strip" data-label="'+label+'">'+party('blue',lab.playerId)+'<small>'+(resolved?'LAST ROUND':'NEXT ORDERS')+'</small>'+party('red',lab.enemyId)+'</div>';
 return '<div class="ov-map" data-mode="'+mode+'" data-view="'+(resolved?'resolved':'planned')+'">'+ordersStrip+'<svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overhead tactical schematic. '+esc(label)+'. Blue '+esc(orders.blue.label)+'. Red '+esc(orders.red.label)+'"><defs><linearGradient id="ov-ground" x2="0" y2="1"><stop stop-color="'+color[0]+'"/><stop offset="1" stop-color="'+color[1]+'"/></linearGradient>'+markers()+'</defs>'+terrain.h+frontOverlay+
 (sea||works.wallX||activeFronts.length?'':'<path d="M'+front+' '+top+'V'+(H-4)+'" stroke="#f2ddab" stroke-width="1.4" stroke-dasharray="5 6" opacity=".6"/>')+
 form('blue')+form('red')+arrow('blue',orders.blue.kind,front,shape,animate,works)+arrow('red',orders.red.kind,front,shape,animate,works)+(animate&&resolved?volleys(d,lab.era,orders,{blue:last?.formations?.before?.blue?.units||blue?.units,red:last?.formations?.before?.red?.units||red?.units},front,shape,works):'')+impacts+losses+'</svg></div>';
}

const SORTIE_DEFAULT={industrial:'fighter_wing',modern:'jet_fighter',future:'stealth_fighter'};
/** Air and orbital battles on the same field as every other battle: the wings and craft that flew are drawn from the
 *  recorded forces; an old report without them shows one representative flight for each side. */
export function renderSortieField(report,domain,{animate=true,aspect,names=[],labels=[],view='',caption=''}={}){
 const orbital=domain==='orbital',shape=fieldShape(aspect),{W,H,top}=shape,front=W/2,works={wallX:null,trenchX:[]};
 const eraOf=[report.attackerEra,report.defenderEra,report.eraId].filter(e=>e&&e!=='world_wars').sort((a,b)=>ERA_LIST.indexOf(b)-ERA_LIST.indexOf(a))[0],era=orbital?'future':eraOf||(report.attackerEra||report.defenderEra?'industrial':'modern');
 const terrain=backdrop(domain,null,null,era,false,shape,front,works),color=terrain.palette;
 const sides=['blue','red'].map((side,i)=>{
  const key=i?'defender':'attacker',power=report[key+'Power']||0,stored=report[key+'Force'],unmanned=(report[key+'UnmannedPower']||report[key+'UnmannedLost'])>0;
  const force=stored&&Object.keys(stored).length?stored:power>0?{[orbital?'starfighter_wing':unmanned?'loitering_drones':SORTIE_DEFAULT[report[key+'Era']]||SORTIE_DEFAULT[era]||'fighter_wing']:1}:{};
  return {side,key,force,after:stored?report[key+'ForceAfter']||force:force,mission:report[key+'Mission'],lost:orbital?report[key+'LossShare']||0:report[key+'Lost']||0};
 });
 const kind=s=>orbital?'intercept':maneuverKind(s.mission||'superiority');
 const forces=sides.map(s=>formation(s.force,s.force,s.after,s.side,domain,era,shape,front,works,{kind:kind(s)==='hold'?'intercept':kind(s)},animate,'regiments',{},{})).join('');
 const plot=orbital?'<ellipse cx="'+W/2+'" cy="'+(H+top)/2+'" rx="'+W*.3+'" ry="'+H*.28+'" fill="none" stroke="#9caee8" stroke-width="1.2" stroke-dasharray="8 9" opacity=".5"/>':'<g stroke="#e6f1fa" fill="none" opacity=".4"><circle cx="'+W/2+'" cy="'+(H+top)/2+'" r="'+H*.24+'" stroke-dasharray="4 8"/><path d="M'+(W/2-7)+' '+(H+top)/2+'h14M'+W/2+' '+((H+top)/2-7)+'v14"/></g>';
 const hits=animate?sides.map((s,i)=>s.lost>0?'<g class="ov-impact" transform="translate('+(front+(i?1:-1)*W*.15)+' '+((H+top)/2+(i?1:-1)*H*.16)+')"><svg x="-26" y="-26" width="52" height="52" class="bc06-fx" viewBox="0 0 128 128" overflow="hidden"><image href="./src/assets/combat/bc06/effects/'+(orbital?'fx_orbital_hull_hit':'fx_aircraft_hit')+'.webp" width="384" height="256"/></svg></g>':'').join(''):'';
 const losses=sides.map((s,i)=>{if(!s.lost)return '';const text=orbital?'−'+Math.round(s.lost*100)+'% fleet':'−'+Math.round(s.lost).toLocaleString()+' aircraft',w=text.length*7.2+16,x=i?W-8-w:8;
  return '<g class="ov-losses '+s.side+'"><rect x="'+x+'" y="5" width="'+w+'" height="19" rx="4" fill="#101820" opacity=".86" stroke="'+C[s.side]+'"/><text x="'+(x+w/2)+'" y="19" class="ov-losslabel" font-size="13" text-anchor="middle" fill="#fff0cc">'+text+'</text></g>';}).join('');
 const strip='<div class="ov-orders-strip"><div class="blue"><b>'+esc(view==='defender'?names[0]||'Attacker':view==='attacker'?'YOU':names[0]||'Attacker')+'</b> '+esc(labels[0]||'')+'</div><small>'+esc(caption)+'</small><div class="red"><b>'+esc(view==='defender'?'YOU':names[1]||'Defender')+'</b> '+esc(labels[1]||'')+'</div></div>';
 return '<div class="hoe-tactical-visual ov-map" data-domain="'+domain+'">'+strip+'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+domain+' combat schematic"><defs><linearGradient id="ov-ground" x2="0" y2="1"><stop stop-color="'+color[0]+'"/><stop offset="1" stop-color="'+color[1]+'"/></linearGradient>'+markers()+'</defs>'+terrain.h+plot+forces+(animate?volleys(domain,era,{blue:{},red:{}},{blue:sides[0].force,red:sides[1].force},front,shape,works):'')+hits+losses+'</svg></div>';
}
