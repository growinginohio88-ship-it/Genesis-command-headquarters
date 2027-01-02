import { TACTICS, TECH_BY_ID } from '../data/rules.js';
import { tacticsFor, tacticEligibility } from '../sim/tactics.js';
import { tacticOf } from '../sim/systems.js';
import { formationPicture, SAY } from './field_formation.js';
import { BATTLE_PLANS } from '../sim/war_depth.js';
import { isFleet,isAirGroup } from '../sim/effects.js';
import { engagementControlOf } from '../sim/battle_command.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function combatFormationOptions(st,army,{defending}={}){
 const era=st.civilizations[army.owner]?.eraId,now=tacticOf(st,army,army.units);
 const rows=tacticsFor(st,army).map(([id,t])=>{const why=tacticEligibility(st,army,id,{defending}),current=now===id&&engagementControlOf(st,army)!=='delegate';
 return '<button type="button" class="rc10-choice" aria-pressed="'+current+'" data-engage-tactic="'+esc(army.id)+'" data-tactic="'+esc(id)+'" '+(why===true?'':'disabled')+'>'+formationPicture(army.units,id,era,true,{chart:true})+'<span><b>'+esc(t.name)+(current?' · CURRENT':'')+'</b><small>'+esc(why===true?(SAY[id]||t.text||'Ready for next phase'):why)+'</small>'+(why===true&&t.text&&SAY[id]?'<small>'+esc(t.text)+'</small>':'')+'</span></button>';}).join('');
 return '<div class="rc10-choices">'+(rows||'<p class="note">No formations available for this force.</p>')+'</div>';
}
export function combatPlanOptions(st,army){
 if(isFleet(army)||isAirGroup(army))return '<p class="note">Land plans do not apply to this domain. Use its formation or mission.</p>';
 const rows=Object.values(BATTLE_PLANS).map(p=>{const current=(army.battlePlan||'standard')===p.id,locked=p.requires&&!st.research[army.owner]?.known?.includes(p.requires);
 return '<button type="button" class="rc10-choice" data-engage-plan="'+esc(army.id)+'" data-plan="'+esc(p.id)+'" aria-pressed="'+current+'" '+(locked?'disabled':'')+'><span><b>'+esc(p.name)+(current?' · CURRENT':'')+'</b><small>'+esc(locked?'Requires '+(TECH_BY_ID[p.requires]?.name||p.requires):p.desc)+'</small></span></button>';}).join('');
 return '<div class="rc10-choices">'+rows+'</div>';
}
// A popover is subordinate to its battle deck. Outside presses dismiss only,
// never select a unit, close the battle or execute a phase through the popup.
export function battlePopover(modal,drawer,{onClose=()=>{}}={}){
 let trigger=null;
 const deck=drawer.closest('.hoe-combat-deck');
 const close=(focus=true)=>{if(drawer.hidden)return false;drawer.hidden=true;deck.dataset.openPane='';if(trigger)trigger.setAttribute('aria-expanded','false');if(focus&&trigger?.isConnected)trigger.focus({preventScroll:true});trigger=null;onClose();return true;};
 const show=(key,button)=>{if(!drawer.hidden&&deck.dataset.openPane===key){close();return false;}if(trigger)trigger.setAttribute('aria-expanded','false');trigger=button||null;drawer.hidden=false;deck.dataset.openPane=key;drawer.classList.add('rc10-popover');if(trigger){trigger.setAttribute('aria-expanded','true');const d=deck.getBoundingClientRect(),b=trigger.getBoundingClientRect();drawer.style.setProperty('--rc10-left',Math.max(4,Math.min(d.width-290,b.left-d.left))+'px');}drawer.querySelector('button:not(:disabled)')?.focus({preventScroll:true});return true;};
 modal.addEventListener('click',e=>{if(drawer.hidden||drawer.contains(e.target)||e.target.closest('[data-deck-panel],[data-report-orders]'))return; e.preventDefault();e.stopImmediatePropagation();close();},true);
 modal.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();e.stopPropagation();close();}},true);
 return {show,close};
}
const detachmentKey=n=>(n.classList.contains('blue')?'blue':'red')+':'+n.dataset.unit+':'+n.dataset.detachment;
export const captureFormationPositions=host=>new Map([...host.querySelectorAll('.ov-formation')].map(n=>[detachmentKey(n),n.getAttribute('transform')]));
export function formationFeedback(host,before,{motion=true}={}){
 if(!host)return;const nodes=[...host.querySelectorAll('.ov-formation')];
 // Animate only changed positions. Keep casualties, turns and recorded phases untouched.
 nodes.forEach(node=>{const old=before.get(detachmentKey(node)),now=node.getAttribute('transform');if(motion&&old&&now&&old!==now){const a=document.createElementNS('http://www.w3.org/2000/svg','animateTransform'),from=/translate\(([^)]+)\)/.exec(old)?.[1],to=/translate\(([^)]+)\)/.exec(now)?.[1];if(!from||!to)return;
 // Preserve scale by animating a wrapping group rather than replacing its transform.
 const group=document.createElementNS('http://www.w3.org/2000/svg','g'),xy=from.split(/\s+/).map(Number),end=to.split(/\s+/).map(Number);if(xy.length!==2||end.length!==2||!xy.concat(end).every(Number.isFinite))return;
 node.parentNode.insertBefore(group,node);group.append(node);a.setAttribute('attributeName','transform');a.setAttribute('type','translate');a.setAttribute('from',(xy[0]-end[0])+' '+(xy[1]-end[1]));a.setAttribute('to','0 0');a.setAttribute('dur','.42s');a.setAttribute('fill','freeze');group.append(a);a.beginElement?.();
 }});
}
