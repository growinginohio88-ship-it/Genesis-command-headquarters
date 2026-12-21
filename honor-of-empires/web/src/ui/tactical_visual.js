/**
 * Low-cost original vector battle diagrams. Drawn once on modal opening; only
 * a few SVG animations run, and never in reduced-motion mode. All marks depict
 * reported/deployed capabilities, not a fictional unit count or simulated footage.
 */
import { UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { MAP } from '../sim/world.js';
import { navalRole } from '../sim/military_industry.js';
import { assetFor } from '../lab/bc06_assets.js';
import { ARMY_ATLAS_PATH, ARMY_ERAS, ARMY_CULTURES } from './army_formations.js';
// Keep tactical diagrams independent from cinematic files and their asset routing.
function legalFieldUnits(state, armies, naval = false) {
  const result = [];
  for (const a of armies || []) for (const [id, n] of Object.entries(a.units || {})) {
    const u = UNIT_BY_ID[id];
    if (!u || n <= 0 || !!u.naval !== naval || u.air || u.role === 'support' || (u.requires && !(state.research?.[a.owner]?.known || []).includes(u.requires))) continue;
    result.push({ id, owner: a.owner, era: TECH_BY_ID[u.requires]?.era || 'ancient', count: n });
  }
  return result;
}

const COMBAT_ART='./src/assets/combat/';
const ERA_ORDER=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const canonEra=e=>e==='world_wars'?'industrial':ERA_ORDER.includes(e)?e:'ancient';
const VARIANTS=new Set(['ancient_desert','bronze_desert','medieval_woodland','medieval_mountain','industrial_snow','industrial_woodland','modern_desert','modern_snow','modern_woodland','future_desert','future_snow','future_woodland']);
const terrainKey=t=>({forest:'woodland',woods:'woodland',woodland:'woodland',mountains:'mountain',mountain:'mountain',hills:'mountain',desert:'desert',plains:'plains',grassland:'plains',steppe:'plains',tundra:'snow',arctic:'snow',snow:'snow',coastal:'coastal'}[String(t||'').toLowerCase()]);
export function combatBackground(domain,era,terrain,port=false){
 era=canonEra(era);const t=terrainKey(terrain);
 let id=domain==='trench'?(era==='future'?'bg_trench_future':era==='modern'?'bg_trench_modern':'bg_trench_mud'):domain==='siege'?(era==='future'?'bg_siege_future':'bg_siege_approach'):domain==='naval'?(port?'bg_naval_harbor':t==='coastal'?'bg_naval_coastal':'bg_naval_open_sea'):domain==='air'?(ERA_ORDER.indexOf(era)>=6?'bg_air_modern':'bg_air_industrial'):domain==='orbital'?'bg_orbital_earth':VARIANTS.has(era+'_'+t)?'bg_land_'+era+'_'+t:t?'bg_terrain_'+t:'bg_land_'+era;
 return COMBAT_ART+'backgrounds/'+id+'.webp';
}
const image=(url,x,y,w,h,extra='')=>'<image href="'+url+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid meet" '+extra+'/>';
const backdrop=(domain,era,t,port)=>'<image href="'+combatBackground(domain,era,t,port)+'" width="640" height="210" preserveAspectRatio="xMidYMid slice"/><rect width="640" height="210" fill="#15191d" opacity=".14"/>';
const work=(id,x,y,w=80,h=60)=>image(COMBAT_ART+'fieldworks/'+id+'.webp',x,y,w,h);
function effectsFrame(id,x,y,w=72,frame=2){
 const n=Math.max(0,Math.min(5,frame));return '<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+w+'" viewBox="'+(n%3*128)+' '+(Math.floor(n/3)*128)+' 128 128" overflow="hidden">'+image(COMBAT_ART+'effects/'+id+'.webp',0,0,384,256)+'</svg>';
}
function fortifications(cue){
 const level=Math.max(0,Math.min(3,Number(cue.trenches)||0));if(!level)return '';
 let out=work('fw_trench_straight',416,96,96,62)+work('fw_trench_end',491,127,72,55);
 if(level>=2)out+=work('fw_trench_reinforced',389,150,96,60)+work('fw_sandbag_wall',492,95,72,50);
 if(level>=3)out+=work('fw_bunker',525,150,80,60)+work('fw_barbed_wire',381,96,68,48);
 return out;
}

const safe=(x)=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS={
 infantry:'<path d="M-6 11L-5-1 -2-5 3-5 7 0 8 11 3 11 1 3 -1 11Z"/><circle cx="0" cy="-9" r="4"/><path d="M-7-2L-12 6 -9 8 -3 2M7-2L11 4 9 7 3 2" stroke-width="1.5"/>',
 spear:'<path d="M-5 11L-5-2 -2-5 3-5 6 0 7 11 2 11 0 3 -2 11Z"/><circle cy="-9" r="4"/><path d="M8 12L12-15" stroke-width="2"/><path d="M12-15L9-10 14-9Z"/><path d="M-8-2Q-15-3-14 6Q-10 10-6 6Z" fill="#8c734b"/>',
 bow:'<path d="M-5 11L-5-2 -2-5 3-5 6 0 7 11 2 11 0 3 -2 11Z"/><circle cy="-9" r="4"/><path d="M8-10Q19 0 8 10L8-10M3 0L16 0" fill="none" stroke-width="1.4"/>',
 rifle:'<path d="M-5 11L-5-2 -2-5 3-5 6 0 7 11 2 11 0 3 -2 11Z"/><circle cy="-9" r="4"/><path d="M-3 1L18-4" stroke-width="3"/><path d="M4 1L8 5" stroke-width="2"/>',
 cavalry:'<path d="M-18 0L-12-7 2-7 10-14 17-10 15-1 7 3 5 12 2 12 1 3 -8 4 -11 12 -15 12 -14 3Z"/><circle cx="-3" cy="-13" r="3"/><path d="M-7-10L3-11 6-4 -6-3Z"/><path d="M1-9L14-4" stroke-width="2"/>',
 armor:'<rect x="-19" y="0" width="38" height="10" rx="4" fill="#302d25"/><path d="M-15-2L-10-9 11-9 18-2 18 4 -18 4Z"/><path d="M-6-10L-2-15 9-15 13-10 22-10 22-7 8-7 -6-7Z"/><path d="M-12 5H12" stroke="#b2a381" stroke-width="2" stroke-dasharray="3 3"/>',
 artillery:'<circle cx="-9" cy="7" r="6" fill="#352e23"/><circle cx="8" cy="7" r="6" fill="#352e23"/><path d="M-10 0L5-5 20-11 22-7 7 0 -7 4Z"/><path d="M-9 0L-18 10" stroke-width="3"/>',
 walker:'<path d="M-15-10L-10-17 10-17 15-10 10-2 -10-2Z"/><path d="M-10-3L-15 5 -11 13 -17 16M10-3L15 5 11 13 17 16" fill="none" stroke-width="4"/><path d="M9-11H24" stroke-width="4"/><circle cy="-11" r="3" fill="#8fd8df"/>',
 galley:'<path d="M-31 3L-23 14H19L31 3 21 6 -25 6Z"/><path d="M-5 4V-22M-4-20Q19-20 14-4H-4Z" stroke-width="1.5"/><path d="M-20 9L-29 20M-11 9L-20 20M-2 9L-11 20M7 9L-2 20M16 9L7 20" stroke="#ad9b7b" stroke-width="1.4"/>',
 sail:'<path d="M-32 7L-23 17H22L34 5 20 9 -27 9Z"/><path d="M-14 7V-26M5 7V-34M21 7V-20" stroke-width="2"/><path d="M-13-24Q1-25-1-7H-13ZM6-32Q22-31 18-11H6ZM22-18Q33-17 30-3H22Z"/><path d="M-20 12H19" stroke="#252526" stroke-width="2" stroke-dasharray="3 4"/>',
 warship:'<path d="M-36 4L-28 13H23L37 3 24 6 -30 6Z"/><path d="M-19 3V-4H-10V3M-6 3V-13H8V3M-2-13V-20H5V-13M13 3V-5H24V3M-13-5L-27-8M19-6L31-9" stroke-width="2"/>',
 sub:'<path d="M-32 3Q-24-5 0-6Q25-5 32 3Q22 12 0 12Q-24 12-32 3Z"/><path d="M-8-6V-14H6V-6M0-14V-19H7" stroke-width="2"/>',
 aircraft:'<path d="M22 0L4-3 -5-17 -10-17 -5-3 -17-3 -22-8 -25-8 -23 0 -25 8 -22 8 -17 3 -5 3 -10 17 -5 17 4 3Z"/>',
 drone:'<path d="M22 0L-17-14 -11-2 -22 0 -11 2 -17 14Z"/><path d="M-11-2L-3 0 -11 2" fill="none" stroke="#8ed9df" stroke-width="1.4"/>',
 orbital:'<path d="M33 0L18-7 7-9 0-19 -10-19 -5-9 -23-11 -32-5 -28 0 -32 5 -23 11 -5 9 -10 19 0 19 7 9 18 7Z"/><path d="M-24-3H15M-24 3H15" stroke="#8bd4e3" stroke-width="1.6"/>'
};
const shape=(type,x,y,dir,fill,scale=1)=>'<g transform="translate('+x+' '+y+') scale('+dir*scale+' '+scale+')" fill="'+fill+'" stroke="#181b1b" stroke-width="1.1" stroke-linejoin="round">'+(ICONS[type]||ICONS.infantry)+'</g>';
function unitStyle(u,naval){
 const d=UNIT_BY_ID[u.id]||{},id=u.id;
 if(naval){if(navalRole(d)==='submarine'||/submersible/.test(id))return 'sub';if(/galley|trireme|bireme|quinquereme/.test(id))return 'galley';if(['ancient','bronze','iron','medieval','renaissance'].includes(u.era))return 'sail';return 'warship';}
 if(/walker|siege_mech/.test(id))return 'walker';if(/tank|armor|armou?red|mech_infantry|hover/.test(id))return 'armor';
 if(/artillery|cannon|howitzer|rocket_battery/.test(id)||d.role==='art')return 'artillery';
 if(d.mounted)return 'cavalry';if(/archer|bow|slinger/.test(id))return 'bow';
 if(['renaissance','industrial','modern','future'].includes(u.era)&&d.ranged)return 'rifle';
 if(/spear|pike|phalanx|hoplite/.test(id))return 'spear';return 'infantry';
}
const formation=(units,naval)=>[...new Set(units.map(u=>unitStyle(u,naval)))].slice(0,4);
function infantryArt(unit,state,x,y,dir,color){
 const civ=state.civilizations?.[unit.owner],era=unit.era;
 const e=ARMY_ERAS.indexOf(era),c=ARMY_CULTURES.indexOf(civ?.cultureId);
 if(e<0||c<0)return '';
 return '<g transform="translate('+x+' '+y+') scale('+dir+' 1)"><ellipse cy="17" rx="25" ry="5" fill="#111a18" opacity=".35"/><svg x="-31" y="-42" width="62" height="62" viewBox="'+(e*112)+' '+(c*112)+' 112 112" overflow="hidden"><image href="'+ARMY_ATLAS_PATH+'" width="896" height="672"/></svg><path d="M-13 20H13" stroke="'+color+'" stroke-width="3" stroke-linecap="round"/></g>';
}
function fieldPiece(type,units,state,x,y,dir,color,naval){
 const actual=units.find(u=>unitStyle(u,naval)===type);
 if(!naval&&actual&&['infantry','rifle','spear'].includes(type)){
  // Avoid illustrating guns in a pre-gunpowder unit, or vice versa.
  const late=ARMY_ERAS.indexOf(actual.era)>=4;
  if((late&&type==='rifle')||(!late&&['infantry','spear'].includes(type))){
   const art=infantryArt(actual,state,x,y,dir,color);if(art)return art;
  }
 }
 return shape(type,x,y,dir,color,naval?1.3:1.5);
}
const shot=(x,y,tx,ty,color,motion,delay,arc=false)=>{
 const path=arc?'M'+x+' '+y+' Q'+((x+tx)/2)+' '+(Math.min(y,ty)-45)+' '+tx+' '+ty:'M'+x+' '+y+' L'+tx+' '+ty;
 return motion?'<g><circle r="2.4" fill="'+color+'" visibility="hidden"><set attributeName="visibility" to="visible" begin="'+delay+'s" dur="3.2s"/><animateMotion path="'+path+'" begin="'+delay+'s" dur="1.6s" repeatCount="2"/></circle><circle cx="'+tx+'" cy="'+ty+'" r="4" fill="'+color+'" opacity="0"><animate attributeName="opacity" values="0;0;0.9;0" keyTimes="0;0.86;0.94;1" begin="'+delay+'s" dur="1.6s" repeatCount="2"/></circle></g>':'<path d="'+path+'" stroke="'+color+'" stroke-width="1.2" opacity=".35" stroke-dasharray="5 6" fill="none"/>';
};
const flight=(type,dir,y,color,motion)=>{
 const x=dir>0?75:565,dx=dir>0?485:-485;
 return '<g>'+(motion?'<animateTransform attributeName="transform" type="translate" from="0 0" to="'+dx+' 0" dur="4s" repeatCount="2"/>':'')+shape(type,x,y,dir,color,.62)+'</g>';
};
function terrain(domain,trench=0){
 if(domain==='orbital')return '<rect width="640" height="210" fill="#141f30"/><path d="M0 180Q320 75 640 180V210H0Z" fill="#385569"/><path d="M0 180Q320 75 640 180" stroke="#83b8c4" stroke-width="2" fill="none"/>'+Array.from({length:22},(_,i)=>'<circle cx="'+((i*79+17)%640)+'" cy="'+((i*31+13)%130)+'" r="'+(i%3===0?1.3:.6)+'" fill="#b6ccd5" opacity=".55"/>').join('');
 if(domain==='naval')return '<rect width="640" height="210" fill="#263b43"/>'+Array.from({length:11},(_,i)=>'<path d="M0 '+(45+i*16)+'Q160 '+(40+i*16)+' 320 '+(45+i*16)+'T640 '+(45+i*16)+'" fill="none" stroke="#64818b" opacity=".32"/>').join('');
 if(domain==='air')return '<rect width="640" height="210" fill="#293e51"/><path d="M0 160Q100 120 210 160T440 155T640 160V210H0Z" fill="#53666b" opacity=".8"/><path d="M0 189Q155 141 315 190T640 184V210H0Z" fill="#384845"/>';
 return '<rect width="640" height="210" fill="#39474c"/><path d="M0 75L65 45 140 72 210 42 260 80 375 40 455 64 550 31 640 68V210H0Z" fill="#475249"/><path d="M0 106Q170 81 320 102T640 98V210H0Z" fill="#65614c"/><path d="M0 168Q220 125 640 154V210H0Z" fill="#827556"/>'+Array.from({length:Math.min(3,trench)},(_,i)=>'<path d="M'+(430+i*15)+' 94l-8 14 8 14-8 14 8 14-8 14 8 14-8 14" stroke="#342a21" stroke-width="12" stroke-linejoin="round" fill="none"/><path d="M'+(430+i*15)+' 94l-8 14 8 14-8 14 8 14-8 14 8 14-8 14" stroke="#c1a777" stroke-width="2" fill="none"/>').join('');
}
function wrap(content,domain){
 return '<div class="hoe-tactical-visual" style="overflow:hidden;border:1px solid #8e7953;border-radius:8px;margin:10px 0;background:#222a2e"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 210" style="display:block;width:100%;height:auto;max-height:220px" role="img" aria-label="'+safe(domain)+' combat schematic">'+content+'<path d="M319 88V198" stroke="#dbc896" stroke-dasharray="4 7" opacity=".35"/><rect x="0" y="0" width="640" height="30" fill="#1b252c" opacity=".87"/><text x="18" y="20" fill="#dbcba6" font-size="12" font-family="system-ui" font-weight="bold">ATTACKER</text><text x="622" y="20" text-anchor="end" fill="#dbcba6" font-size="12" font-family="system-ui" font-weight="bold">DEFENDER</text></svg></div>';
}
export function renderTacticalVisual(state,engagement,attackers,defenders,motion=true){
 const naval=!!engagement.naval,domain=naval?'naval':'land',r=engagement.lastRound||{};
 const tile=state.territories?.[engagement.territoryId];
 const trenchLevel=!naval&&tile&&tile.owner===engagement.defenderId?Math.max(0,Math.min(3,Number(tile.fieldWorks?.trenches)||0)):0;
 const cue={...(engagement.visualCues||{}),trenches:trenchLevel};
 const aUnits=legalFieldUnits(state,attackers,naval),dUnits=legalFieldUnits(state,defenders,naval);
 const a=formation(aUnits,naval),d=formation(dUnits,naval);
 const colors=['#c5a66d','#b2c0c3'];const civs=state.civilizations||{};const eras=[civs[engagement.attackerId]?.eraId,civs[engagement.defenderId]?.eraId,...[...(attackers||[]),...(defenders||[])].map(a=>civs[a.owner]?.eraId)].filter(Boolean).map(canonEra);const era=eras.sort((a,b)=>ERA_ORDER.indexOf(b)-ERA_ORDER.indexOf(a))[0]||'ancient';const meta=engagement.territoryId?MAP.byId.get(engagement.territoryId):null;let content=terrain(domain,cue.trenches||0)+backdrop(domain,era,meta?.coastal?'coastal':meta?.terrain,!!(naval&&state.cities?.[engagement.territoryId]?.buildings?.some(b=>/harbor|shipyard|dockyard/.test(b))))+(!naval?fortifications(cue):'');
 // Render actual unit stacks rather than one symbol per unique weapon class.
 const displayed={1:[],'-1':[]};
 for(const [units,dir,color] of [[aUnits,1,colors[0]],[dUnits,-1,colors[1]]]){
   const total=units.reduce((sum,u)=>sum+u.count,0),limit=12;
   // Take one stack from each unit type in turn, so a large infantry contingent cannot hide the cavalry,
   // artillery or ships that the battle effects below refer to.
   const stacks=[],left=units.map(u=>u.count);
   while(stacks.length<limit&&left.some(n=>n>0))units.forEach((u,k)=>{if(left[k]>0&&stacks.length<limit){stacks.push(u);left[k]--;}});
   stacks.forEach((u,i)=>{
     const col=Math.floor(i/4),row=i%4,x=dir===1?64+col*76:576-col*76,y=57+row*39;
     const type=unitStyle(u,naval);
     displayed[dir].push({x,y,type});
     if(naval)content+='<path d="M'+(x-dir*24)+' '+(y+12)+'h'+(-dir*30)+'" stroke="#b9d5d6" stroke-width="1.5" opacity=".65"/>';
     const movement=motion&&r.phase?'<animateTransform attributeName="transform" type="translate" values="0 0;'+(dir*8)+' 0;0 0" keyTimes="0;.65;1" dur="2.8s" begin="'+(i*.09)+'s" repeatCount="1"/>':'';
     content+='<g>'+movement+'<title>'+safe(UNIT_BY_ID[u.id]?.name||u.id)+'</title><rect x="'+(x-31)+'" y="'+(y-17)+'" width="62" height="34" rx="4" fill="#142129" fill-opacity=".72" stroke="'+color+'" stroke-opacity=".7"/><g transform="translate('+x+' '+y+') scale(.65) translate('+(-x)+' '+(-y)+')">'+fieldPiece(type,[u],state,x,y,dir,color,naval)+'</g></g>';
   });
   if(total>limit)content+='<text x="'+(dir===1?18:622)+'" y="207" text-anchor="'+(dir===1?'start':'end')+'" fill="#fff" font-size="11">+'+(total-limit)+' reserve / additional stacks</text>';
 }
 if(a.length&&d.length){
   if(naval)content+=effectsFrame('fx_ship_wake',170,150,58,3)+effectsFrame('fx_ship_wake',468,150,58,3)+(r.phase?effectsFrame('fx_naval_fire',308,98,56,1):'');
   else if(r.phase){if(cue.energy)content+=effectsFrame('fx_energy_beam',285,94,70,2);else if(cue.artillery)content+=effectsFrame('fx_cannon_smoke',200,107,76,3)+effectsFrame('fx_ground_explosion',365,122,66,2);else if(a.includes('bow')||d.includes('bow'))content+=effectsFrame('fx_arrow_volley',287,92,70,2);else if(a.includes('rifle')||d.includes('rifle'))content+=effectsFrame('fx_muzzle_flash',213,116,56,1)+effectsFrame('fx_gun_smoke',354,112,65,3);else content+=effectsFrame('fx_melee_impact',289,130,54,1);}
   const ranged=new Set(['bow','rifle','artillery','armor','walker','warship']);
   const fire=(dir,color,delay)=>{
     const own=displayed[dir],enemy=displayed[-dir];
     const p=own.find(x=>ranged.has(x.type));if(!p||!enemy.length)return '';
     const target=enemy.reduce((closest,x)=>Math.abs(x.y-p.y)<Math.abs(closest.y-p.y)?x:closest,enemy[0]);
     const muzzle={bow:10,rifle:12,artillery:14,armor:14,walker:15,warship:20}[p.type]||10;
     return shot(p.x+dir*muzzle,p.y-4,target.x,target.y,color,motion,delay,['bow','artillery'].includes(p.type));
   };
   if(r.phase){
     content+=fire(1,cue.energy?'#83e8ff':'#edc17a',0);
     content+=fire(-1,cue.energy?'#a6d2ef':'#e0c795',.45);
   }
 }
 if(r.phase){
   const losses=[Number(r.attackerLost)||0,Number(r.defenderLost)||0];
   for(const [i,x] of [[0,105],[1,535]])if(losses[i]>0)content+='<g><rect x="'+(x-45)+'" y="32" width="90" height="22" rx="4" fill="#361d20" opacity=".92"/><text x="'+x+'" y="47" text-anchor="middle" fill="#ffd2c5" font-size="13" font-weight="bold">−'+losses[i].toLocaleString()+'</text>'+(motion?'<animate attributeName="opacity" values="0;1;1" dur="2.8s" fill="freeze"/>':'')+'</g>';
 }
 if(r.attackerAirPower>0)content+=flight(r.attackerUnmanned>0?'drone':'aircraft',1,48,colors[0],motion);
 if(r.defenderAirPower>0)content+=flight(r.defenderUnmanned>0?'drone':'aircraft',-1,70,colors[1],motion);
 return wrap(content,domain);
}
export function renderDomainReportVisual(report,domain,motion=true){
 if(!['air','orbital'].includes(domain))return '';
 const era=domain==='orbital'?'future':([report.attackerEra,report.defenderEra,report.eraId].filter(Boolean).map(canonEra).sort((a,b)=>ERA_ORDER.indexOf(b)-ERA_ORDER.indexOf(a))[0]||'modern');
 let content=terrain(domain)+backdrop(domain,era),a=domain==='orbital'?'orbital':(report.attackerUnmannedPower>0||report.attackerUnmannedLost>0)?'drone':'aircraft',d=domain==='orbital'?'orbital':(report.defenderUnmannedPower>0||report.defenderUnmannedLost>0)?'drone':'aircraft';
 const orbital=domain==='orbital',colors=['#85c4f5','#f69b8d'];
 // One representative marker per recorded side, not an invented squadron count.
 const marker=(type,x,y,dir,color)=>{
  const art=assetFor(domain,era,orbital?'orbital':'air',type==='drone'?'drone':orbital?'escort':'fighter');
  return '<g transform="translate('+x+' '+y+')"><g>'+(motion?'<animateTransform attributeName="transform" type="translate" values="0 0;'+dir*(orbital?42:76)+' '+(dir>0?-18:18)+';0 0" dur="4s" repeatCount="1"/>':'')+'<ellipse rx="35" ry="24" fill="#132333" fill-opacity=".5" stroke="'+color+'" stroke-dasharray="4 4"/><g transform="scale('+dir+' 1)"><svg x="-32" y="-32" width="64" height="64" viewBox="0 0 96 96" overflow="hidden"><image href="'+art+'" width="384" height="96"/></svg></g><path d="M-22 25H22" stroke="'+color+'" stroke-width="3"/></g></g>';
 };
 if(orbital)content+='<ellipse cx="320" cy="115" rx="235" ry="68" fill="none" stroke="#9caee8" stroke-width="1.5" stroke-dasharray="8 9" opacity=".65"/><ellipse cx="320" cy="115" rx="175" ry="50" fill="none" stroke="#758dbb" opacity=".5"/>';
 else content+='<g stroke="#bdd7ec" fill="none" opacity=".45"><path d="M90 135Q245 38 350 83M550 70Q395 175 290 130" stroke-dasharray="6 6"/><circle cx="320" cy="108" r="54" stroke-dasharray="4 8"/></g>';
 if(orbital)content+='<g fill="#b8caff" font-size="10" font-family="monospace" opacity=".85"><text x="320" y="43" text-anchor="middle">ORBITAL TRACK</text><path d="M320 48V61M313 54H327" stroke="#a9b9ff" fill="none"/><text x="320" y="197" text-anchor="middle">FLEET CONTACT PLOT</text></g>';
 else content+='<g fill="#d1e1eb" font-size="10" font-family="system-ui" opacity=".85"><text x="320" y="43" text-anchor="middle">'+(era==='industrial'?'FLIGHT PLOT':'AIRSPACE PLOT')+'</text><path d="M320 52V67M312 59H328" stroke="#c2d5e2" fill="none"/><text x="320" y="197" text-anchor="middle">RECORDED SORTIE</text></g>';
 if(report.attackerPower>0)content+=marker(a,175,95,1,colors[0]);
 if(report.defenderPower>0)content+=marker(d,465,125,-1,colors[1]);
 if(report.attackerPower>0&&report.defenderPower>0){content+=shot(210,95,430,125,orbital?'#83e8ff':'#edc17a',motion,0,!orbital);content+=shot(430,125,210,95,'#a6d2ef',motion,.6,!orbital);}
 const losses=orbital?[report.attackerLossShare,report.defenderLossShare]:[report.attackerLost,report.defenderLost];
 for(const [i,x] of [[0,175],[1,465]]){const n=Number(losses[i])||0;if(n<=0)continue;const label=orbital?Math.round(n*100)+'% fleet loss share':'−'+Math.round(n).toLocaleString()+' aircraft';const fx=orbital?'fx_orbital_hull_hit':'fx_aircraft_hit';content+='<g transform="translate('+x+' '+(i?125:95)+')">'+(motion?'<g opacity="0"><animate attributeName="opacity" values="0;0;1;0" dur="3.5s" fill="freeze"/><svg x="-28" y="-28" width="56" height="56" viewBox="0 0 128 128" overflow="hidden"><image href="./src/assets/combat/bc06/effects/'+fx+'.webp" width="384" height="256"/></svg></g>':'')+'<rect x="-63" y="32" width="126" height="20" rx="3" fill="#241e28" opacity=".9"/><text x="0" y="46" text-anchor="middle" fill="'+colors[i]+'" font-size="12" font-weight="bold">'+safe(label)+'</text></g>';}
 return wrap(content,domain);
}
