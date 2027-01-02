import { ART_ON_ORDER } from '../data/art_on_order.js';
import { renderSortieField } from '../lab/battle_overhead.js';

const COMBAT_ART='./src/assets/combat/';
const ERA_ORDER=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const canonEra=e=>e==='world_wars'?'industrial':ERA_ORDER.includes(e)?e:'ancient';
const VARIANTS=new Set(['ancient_desert','bronze_desert','medieval_woodland','medieval_mountain','industrial_snow','industrial_woodland','modern_desert','modern_snow','modern_woodland','future_desert','future_snow','future_woodland']);
const terrainKey=t=>({forest:'woodland',woods:'woodland',woodland:'woodland',mountains:'mountain',mountain:'mountain',hills:'mountain',desert:'desert',plains:'plains',grassland:'plains',steppe:'plains',tundra:'snow',arctic:'snow',snow:'snow',coastal:'coastal'}[String(t||'').toLowerCase()]);
/** The ground a battle of the story was fought on (data/isles_story.js), or null where any field of the age will do. */
const STORY_FIELDS={stirling_bridge:'stirling_bridge',falkirk:'falkirk',falkirk_e:'falkirk',bannockburn:'bannockburn',bannockburn_e:'bannockburn',boroughbridge:'boroughbridge',snowdon_pass:'snowdon_pass',irish_bog:'irish_bog'};
export function storyFieldArt(id){const f=STORY_FIELDS[id];return f?'./src/assets/'+(ART_ON_ORDER.fields[f]||'combat/backgrounds/field_'+f+'.webp'):null;}
export function combatBackground(domain,era,terrain,port=false){
 era=canonEra(era);const t=terrainKey(terrain);
 let id=domain==='trench'?(era==='future'?'bg_trench_future':era==='modern'?'bg_trench_modern':'bg_trench_mud'):domain==='siege'?(era==='future'?'bg_siege_future':'bg_siege_approach'):domain==='naval'?(port?'bg_naval_harbor':t==='coastal'?'bg_naval_coastal':'bg_naval_open_sea'):domain==='air'?(ERA_ORDER.indexOf(era)>=6?'bg_air_modern':'bg_air_industrial'):domain==='orbital'?'bg_orbital_earth':VARIANTS.has(era+'_'+t)?'bg_land_'+era+'_'+t:t&&t!=='plains'?'bg_terrain_'+t:'bg_land_'+era;
 return COMBAT_ART+'backgrounds/'+id+'.webp';
}

function terrain(domain,trench=0){
 if(domain==='orbital')return '<rect width="640" height="210" fill="#141f30"/><path d="M0 180Q320 75 640 180V210H0Z" fill="#385569"/><path d="M0 180Q320 75 640 180" stroke="#83b8c4" stroke-width="2" fill="none"/>'+Array.from({length:22},(_,i)=>'<circle cx="'+((i*79+17)%640)+'" cy="'+((i*31+13)%130)+'" r="'+(i%3===0?1.3:.6)+'" fill="#b6ccd5" opacity=".55"/>').join('');
 if(domain==='naval')return '<rect width="640" height="210" fill="#263b43"/>'+Array.from({length:11},(_,i)=>'<path d="M0 '+(45+i*16)+'Q160 '+(40+i*16)+' 320 '+(45+i*16)+'T640 '+(45+i*16)+'" fill="none" stroke="#64818b" opacity=".32"/>').join('');
 if(domain==='air')return '<rect width="640" height="210" fill="#293e51"/><path d="M0 160Q100 120 210 160T440 155T640 160V210H0Z" fill="#53666b" opacity=".8"/><path d="M0 189Q155 141 315 190T640 184V210H0Z" fill="#384845"/>';
 return '<rect width="640" height="210" fill="#39474c"/><path d="M0 75L65 45 140 72 210 42 260 80 375 40 455 64 550 31 640 68V210H0Z" fill="#475249"/><path d="M0 106Q170 81 320 102T640 98V210H0Z" fill="#65614c"/><path d="M0 168Q220 125 640 154V210H0Z" fill="#827556"/>'+Array.from({length:Math.min(3,trench)},(_,i)=>'<path d="M'+(430+i*15)+' 94l-8 14 8 14-8 14 8 14-8 14 8 14-8 14" stroke="#342a21" stroke-width="12" stroke-linejoin="round" fill="none"/><path d="M'+(430+i*15)+' 94l-8 14 8 14-8 14 8 14-8 14 8 14-8 14" stroke="#c1a777" stroke-width="2" fill="none"/>').join('');
}
/** Air and orbital battles use the same battlefield as every other battle screen. */
export function renderDomainReportVisual(report,domain,motion=true,options={}){
 return ['air','orbital'].includes(domain)?renderSortieField(report,domain,{...options,animate:motion}):'';
}
