/**
 * Approved battle film selection is conservative: the film is atmospheric,
 * not a record of simulation events. No calendar/era alone unlocks a film.
 */
import { UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
const base='src/assets/cinematics/battle/';
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
export const BATTLE_MEDIA=Object.freeze(Object.fromEntries(['land_ancient','land_bronze','land_skirmish','land_medieval','land_renaissance','land_industrial','land_modern','naval','city_capture','city_development'].map(id=>[id,{id,video:base+id+'.mp4',poster:base+id+'.webp'}])));
const known=(state,owner,id)=>!id || (state.research?.[owner]?.known||[]).includes(id);
export function legalFieldUnits(state,armies,naval=false){
  const result=[];
  for(const a of armies||[]) for(const [id,n] of Object.entries(a.units||{})){
    const u=UNIT_BY_ID[id];if(!u||n<=0||!!u.naval!==naval||u.air||u.role==='support'||!known(state,a.owner,u.requires))continue;
    result.push({id,owner:a.owner,era:TECH_BY_ID[u.requires]?.era||'ancient',count:n});
  }
  return result;
}
export function chooseBattleMedia(state,engagement,attackers,defenders){
  const a=legalFieldUnits(state,attackers,!!engagement.naval),d=legalFieldUnits(state,defenders,!!engagement.naval);
  if(!a.length||!d.length)return null;
  const units=a.concat(d),cue=engagement.visualCues||{},phase=engagement.phase;
  if(cue.energy||cue.trenches||cue.electronic||cue.unmanned)return null;
  if(engagement.naval){
    // The approved clip specifically shows oared sailing vessels, not gunpowder fleets.
    return units.every(u=>/^(galley|trireme|bireme|quinquereme)$/.test(u.id))?BATTLE_MEDIA.naval:null;
  }
  const min=Math.min(...units.map(u=>eras.indexOf(u.era))),max=Math.max(...units.map(u=>eras.indexOf(u.era)));
  if(min<0||max-min>1||max>=7)return null;
  const has=rx=>units.some(u=>rx.test(u.id));
  if(max===6)return has(/tank|armou?red_division|mech_infantry/)&&!cue.energy?BATTLE_MEDIA.land_modern:null;
  if(max===5){
    // Supplied industrial footage portrays early massed volley formations, not world-war trenches.
    return units.every(u=>/musket|pike_and_shot|grenadier|cannon|field_artillery|dragoon|rifleman/.test(u.id))?BATTLE_MEDIA.land_industrial:null;
  }
  if(max===4)return ['opening','preparation','maneuver'].includes(phase)?BATTLE_MEDIA.land_renaissance:null;
  if(max===3)return BATTLE_MEDIA.land_medieval;
  if(max===2)return BATTLE_MEDIA.land_skirmish;
  if(max===1)return BATTLE_MEDIA.land_bronze;
  return has(/spear|sling|archer|militia/)?BATTLE_MEDIA.land_ancient:null;
}
export function chooseCityMedia(state,newsItem){
  if(!newsItem||!state.cities?.[newsItem.territoryId])return null;
  const owner=state.territories?.[newsItem.territoryId]?.owner;
  // The supplied city visuals depict medieval stone fortifications.
  if(!owner||!known(state,owner,'feudalism')||state.civilizations?.[owner]?.eraId!=='medieval')return null;
  return newsItem.kind==='city'?BATTLE_MEDIA.city_development:newsItem.kind==='conquest'?BATTLE_MEDIA.city_capture:null;
}
export function battleMediaHtml(media,{motion=true,enabled=true}={}){
  if(!media||!enabled)return '';
  const still='<img class="eng-film-still" src="'+media.poster+'" alt="Illustrative battlefield artwork" loading="lazy">';
  return '<div class="eng-film">'+(motion?'<video class="eng-film-video" src="'+media.video+'" poster="'+media.poster+'" muted autoplay playsinline preload="metadata" aria-label="Illustrative historical animation"></video>'+still:still)+'</div>';
}
export function bindBattleMedia(container){
  const video=container?.querySelector?.('.eng-film-video');if(!video)return;
  const still=container.querySelector('.eng-film-still');if(still)still.hidden=true;
  const finish=()=>{video.hidden=true;video.pause();if(still)still.hidden=false;};
  video.addEventListener('error',finish,{once:true});video.addEventListener('ended',finish,{once:true});
  video.play()?.catch(finish);
}
