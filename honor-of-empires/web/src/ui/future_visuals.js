/** Painted scenes of the Future era and the pictures of space and the colonies. */
import { wo026Scene } from './wo026_cinematics.js';
import { ART_ON_ORDER } from '../data/art_on_order.js';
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
export function futureSceneHtml(kind,prefs,reduced=false){
 if(prefs?.cinematics===false||!FUTURE_SCENE_IDS.includes(kind))return '';
 if(kind==='turbolaser_barrage'){
  const poster='src/assets/cinematics/orbital_strike.webp',video='src/assets/cinematics/orbital_strike.mp4';
  return '<figure class="wo025-scene"><img class="wo025-still" src="'+poster+'" alt="" aria-hidden="true">'+(!prefs?.motion&&!reduced?'<video src="'+video+'" poster="'+poster+'" autoplay muted playsinline preload="metadata" onerror="this.remove()" aria-hidden="true"></video>':'')+'<figcaption>'+labels[kind]+' · representative scene</figcaption></figure>';
 }
 return wo026Scene(kind,prefs,reduced,labels[kind]);
}

const ASSETS='./src/assets/',still=name=>'cinematics/wo026/'+name+'.webp';
/** Worlds and projects whose painting is finished; the others are delivered as space/<name>.webp (work order ART-WO-033). */
const PAINTED={moon:still('cin-013-lunar-colonization'),mars:still('cin-014-planetary-colonization'),asteroids:still('cin-015-asteroid-mining'),space_elevator:still('cin-017-space-elevator'),orbital_ring:still('cin-018-orbital-ring'),dyson_swarm:still('cin-020-dyson-swarm'),global_mind:still('cin-021-global-mind')};
const WORLDS=['orbit','moon','mars','asteroids','venus','outer_moons','proxima','barnard','tau_ceti','trappist','kepler','mercury','triton'],PROJECTS=['space_elevator','orbital_ring','generation_ark','global_mind','dyson_swarm','deep_space_relay','restoration_grid'];
const CITY={orbit:'world_orbit_city',moon:'world_moon_city',mars:'world_mars_city',venus:'world_venus_city',asteroids:'world_belt_city',outer_moons:'world_outer_city'};
export const SPACE_ART_IDS=Object.freeze([...WORLDS,...PROJECTS]);
const file=name=>ASSETS+(ART_ON_ORDER.space[name]||'space/'+name+'.webp');
/** The picture of a world or a great project. A full-grown colony shows its city. */
export function spaceArt(id,grown=false){
 if(!SPACE_ART_IDS.includes(id))return '';
 if(grown&&CITY[id])return file(CITY[id]);
 return PAINTED[id]?ASSETS+PAINTED[id]:file((WORLDS.includes(id)?'world_':'mega_')+id);
}
/** An overseas colony in the look of its owner's age. */
export const colonyArt=era=>file(['modern','future'].includes(era)?'colony_modern':era==='industrial'?'colony_steam':'colony_sail');
/** The four desks of the Frontier Council. */
export const deskArt=desk=>file('frontier_'+({outposts:'space_command',projects:'megaprojects'}[desk]||desk));
export const artThumb=src=>src?'<img class="space-thumb" src="'+src+'" alt="" loading="lazy">':'';
export const spaceArtThumb=(id,grown=false)=>artThumb(spaceArt(id,grown));
