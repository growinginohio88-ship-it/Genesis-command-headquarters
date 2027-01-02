import { TECH_BY_ID } from '../data/rules.js';
import { tacticsFor, tacticEligibility } from '../sim/tactics.js';
import { tacticOf } from '../sim/systems.js';
import { formationPicture, SAY } from './field_formation.js';
import { BATTLE_PLANS } from '../sim/war_depth.js';
import { isFleet,isAirGroup } from '../sim/effects.js';
import { engagementControlOf } from '../sim/battle_command.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/** Only what the formation adds: the sentence above it says what the men do. */
const bonusOf=t=>String(t.text||'').split(/(?<=\.) /).filter(x=>/\d|stronger/i.test(x)).join(' ');
export function combatFormationOptions(st,army,{defending}={}){
 const era=st.civilizations[army.owner]?.eraId,now=tacticOf(st,army,army.units,{defending});
 const rows=tacticsFor(st,army).map(([id,t])=>{const why=tacticEligibility(st,army,id,{defending}),current=now===id&&engagementControlOf(st,army)!=='delegate',unchanged=current&&army.tactic===id&&!army.battlePlan;
 return '<button type="button" class="rc10-choice" aria-pressed="'+current+'" data-engage-tactic="'+esc(army.id)+'" data-tactic="'+esc(id)+'" '+(why===true&&!unchanged?'':'disabled')+'>'+formationPicture(army.units,id,era,true,{chart:true})+'<span><b>'+esc(t.name)+(current?' · CURRENT':'')+'</b><small>'+esc(why===true?(unchanged?'Already selected':SAY[id]||t.text||'Ready for next phase'):why)+'</small>'+(why===true&&SAY[id]&&bonusOf(t)?'<small class="rc10-plus">'+esc(bonusOf(t))+'</small>':'')+'</span></button>';}).join('');
 return '<div class="rc10-choices">'+(rows||'<p class="note">No formations available for this force.</p>')+'</div>';
}
export function combatPlanOptions(st,army){
 if(isFleet(army)||isAirGroup(army))return '<p class="note">Land plans do not apply to this domain. Use its formation or mission.</p>';
 const rows=Object.values(BATTLE_PLANS).map(p=>{const current=(army.battlePlan||'standard')===p.id,locked=p.requires&&!st.research[army.owner]?.known?.includes(p.requires);
 return '<button type="button" class="rc10-choice" data-engage-plan="'+esc(army.id)+'" data-plan="'+esc(p.id)+'" aria-pressed="'+current+'" '+(locked||current&&engagementControlOf(st,army)==='command'?'disabled':'')+'><span><b>'+esc(p.name)+(current?' · CURRENT':'')+'</b><small>'+esc(locked?'Requires '+(TECH_BY_ID[p.requires]?.name||p.requires):p.desc)+'</small></span></button>';}).join('');
 return '<div class="rc10-choices">'+rows+'</div>';
}
// A popover is subordinate to its battle deck. Outside presses dismiss only,
// never select a unit, close the battle or execute a phase through the popup.
export function battlePopover(modal,drawer,{onClose=()=>{}}={}){
 let trigger=null;
 const deck=drawer.closest('.hoe-combat-deck');
 const close=(focus=true)=>{if(drawer.hidden)return false;drawer.hidden=true;deck.dataset.openPane='';if(trigger)trigger.setAttribute('aria-expanded','false');if(focus&&trigger?.isConnected)trigger.focus({preventScroll:true});trigger=null;onClose();return true;};
 const show=(key,button)=>{if(!drawer.hidden&&deck.dataset.openPane===key){close();return false;}if(trigger)trigger.setAttribute('aria-expanded','false');trigger=button||null;drawer.hidden=false;deck.dataset.openPane=key;drawer.classList.add('rc10-popover');if(trigger){trigger.setAttribute('aria-expanded','true');const d=deck.getBoundingClientRect(),b=trigger.getBoundingClientRect();drawer.style.setProperty('--rc10-left',Math.max(4,Math.min(d.width-290,b.left-d.left))+'px');const footer=deck.querySelector('.deck-footer')?.getBoundingClientRect();if(footer)drawer.style.setProperty('--rc10-bottom',Math.max(48,d.bottom-footer.top+5)+'px');drawer.querySelector('.deck-drawer-body')?.scrollTo?.(0,0);}drawer.querySelector('button:not(:disabled)')?.focus({preventScroll:true});return true;};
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

export function nextDomainOrderPicture(domain,id,name){
 const shapes={
 superiority:'<path d="M6 23 29 9 29 16 50 16M6 9 29 23 29 16" stroke="#8ed8fc" fill="none" stroke-width="2"/><path d="m43 11 8 5-8 5" fill="#8ed8fc"/>',
 cas:'<path d="M4 9Q26 8 40 24" fill="none" stroke="#8ed8fc" stroke-width="2"/><path d="m33 22 9 5-2-10" fill="#8ed8fc"/><path d="M31 29h25M36 26h14" stroke="#deb985" stroke-width="2"/>',
 bombing:'<path d="M5 7H33M18 8V25m12-17v17" stroke="#8ed8fc" stroke-width="2"/><path d="m14 19 4 7 4-7m4 0 4 7 4-7" fill="#8ed8fc"/><rect x="36" y="20" width="17" height="9" fill="#c4a77d"/>',
 imperial_armada:'<path d="M6 6 24 16 6 26Z M28 11 48 16 28 21Z" fill="#91b7e8" stroke="#d2e4fc"/><path d="M22 16h30" stroke="#f3cb87"/>',
 rebel_alliance:'<path d="m6 6 10 4-10 4zM6 22l10 4-10 4zM20 13l10 4-10 4z" fill="#91b7e8"/><path d="M16 10 49 4M16 26 49 29M30 17H53" stroke="#f3cb87" stroke-width="1.7"/>',
 grand_republic:'<path d="M4 6h13l7 5-7 5H4zM4 18h13l7 5-7 5H4z" fill="#91b7e8"/><path d="M25 11 42 16 25 23M41 16h13" fill="none" stroke="#f3cb87" stroke-width="2"/>'
 };
 return '<span class="rc10-domain-picture"><svg viewBox="0 0 58 34" aria-hidden="true">'+(shapes[id]||'<path d="M8 16h42" stroke="#8ed8fc" stroke-width="2"/>')+'</svg><span>Next '+(domain==='air'?'mission':'doctrine')+': '+esc(name)+'<small>Standing order · recorded battle unchanged</small></span></span>';
}
