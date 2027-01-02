// Default registry deliberately empty until the approved media pack is installed.
import { WO026_MEDIA } from './wo026_media_manifest.js';
const ids = {land:'CIN-001',air:'CIN-002',naval:'CIN-003',orbital:'CIN-004',orbital_drop:'CIN-005',turbolaser_barrage:'CIN-006',ion_cannon:'CIN-007',orbital_blockade:'CIN-008',development:'CIN-009',capture:'CIN-010',siege:'CIN-011',launch:'CIN-012',moon:'CIN-013',planet:'CIN-014',asteroids:'CIN-015',hyperspace:'CIN-016',space_elevator:'CIN-017',orbital_ring:'CIN-018',generation_ark:'CIN-019',dyson_swarm:'CIN-020',global_mind:'CIN-021'};
const root='src/assets/cinematics/wo026/';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function wo026Clip(id,prefs,reduced=false,label='Campaign illustration') {
  if(prefs?.cinematics===false)return '';
  const m=WO026_MEDIA[id]; if(!m)return '';
  const poster=root+m.poster,video=root+m.clip;
  return '<figure class="wo025-scene"><img class="wo025-still" src="'+poster+'" alt="" aria-hidden="true">'+(!prefs?.motion&&!reduced?'<video src="'+video+'" poster="'+poster+'" autoplay muted playsinline preload="metadata" onerror="this.remove()" aria-hidden="true"></video>':'')+'<figcaption>'+esc(label)+' · representative scene</figcaption></figure>';
}
export function wo026Scene(kind,prefs,reduced,label){return wo026Clip(ids[kind],prefs,reduced,label);}
export function wo026BattleScene(rep,prefs,reduced) {
 if(!rep)return '';
 const e=(rep.sceneEraId||rep.eraId)==='world_wars'?'industrial':(rep.sceneEraId||rep.eraId);
 const orbital=rep.orbital||rep.domain==='orbital',air=rep.air||rep.domain==='air',naval=rep.naval||rep.domain==='naval',siege=rep.siege||rep.domain==='siege';
 if(e==='future'){const kind=orbital?'orbital':air?'air':naval?'naval':siege?'siege':'land';return wo026Scene(kind,prefs,reduced,'Future '+({orbital:'orbital engagement',air:'air engagement',naval:'naval engagement',siege:'siege',land:'ground engagement'}[kind]));}
 if(orbital)return '';
 let id=null;
 if(naval)id= ['ancient','bronze','iron'].includes(e)?'CIN-022':e==='renaissance'?'CIN-024':e==='industrial'?'CIN-026':e==='modern'?'CIN-029':null;
 else if(air)id=e==='industrial'?'CIN-027':e==='modern'?'CIN-030':null;
 else if(siege&&e==='medieval')id='CIN-023';
 else if(!siege&&e==='industrial')id='CIN-025';
 else if(!siege&&e==='modern')id='CIN-028';
 return wo026Clip(id,prefs,reduced,naval?'Naval engagement':air?'Air engagement':siege?'Siege':'Battlefield');
}

// Only structured completed/accepted space news is eligible; old saves remain safe.
export function wo026SpaceScene(event,prefs,reduced){
 if(event?.kind!=='space'||!event.cinematic)return '';
 return wo026Scene(event.cinematic,prefs,reduced,'Space program');
}
