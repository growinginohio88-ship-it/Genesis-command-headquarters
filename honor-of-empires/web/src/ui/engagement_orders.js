import { BATTLE_PLANS } from '../sim/war_depth.js';
import { withdrawalTerms } from '../sim/battle_command.js';
import { withdrawalPreview } from '../sim/systems.js';
import { validateOrder, friendlyPort } from '../sim/orders.js';
import { isFleet } from '../sim/effects.js';
import { terr } from '../sim/world.js';
import { fleetNeighbors } from '../sim/sea.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function battlePlansHtml(s,pid,army){
 if(isFleet(army))return '';
 return '<details class="eng-plan"><summary>TACTICAL PLAN</summary><div class="acts">'+Object.values(BATTLE_PLANS).map(plan=>{
 const locked=plan.requires&&!s.research?.[pid]?.known?.includes(plan.requires);
 return '<button class="act sm'+(army.battlePlan===plan.id?' on':'')+'" data-engage-plan="'+esc(army.id)+'" data-plan="'+esc(plan.id)+'"'+(locked?' disabled':'')+'>'+esc(plan.name)+(locked?' · requires '+esc(plan.requires.replaceAll('_',' ')):'')+'</button>';
 }).join('')+'</div><p class="note">A plan changes the next round. It does not advance a battle phase.</p></details>';
}
export function withdrawalChoices(s,pid,army){
 const ids=isFleet(army)?fleetNeighbors(s,pid,army.territoryId,friendlyPort(s,pid)):(terr(army.territoryId)?.adj||[]);
 const terms=withdrawalTerms(s,army);
 return ids.flatMap(target=>{
 const preview=withdrawalPreview(s,army,target,terms);
 if(!preview.ok||preview.target!==target)return [];
 const legal=validateOrder({type:'army_move',civId:pid,armyId:army.id,stance:'retreat',targetId:target},s,[]);
 return legal===true?[{...preview,name:s.cities?.[target]?.name||terr(target)?.name||target}]:[];
 });
}
export function withdrawalHtml(s,pid,army){
 const choices=withdrawalChoices(s,pid,army);
 return '<details class="eng-withdraw"><summary>WITHDRAW · '+esc(army.name)+'</summary><p class="note">Confirm a route below. This withdraws this force immediately; other armies and the campaign turn do not advance.</p><div class="acts">'+(choices.map(x=>'<button class="act danger sm" data-engage-retreat="'+esc(army.id)+'" data-target="'+esc(x.target)+'">CONFIRM WITHDRAW TO '+esc(x.name.toUpperCase())+' · about '+x.men.toLocaleString()+' losses ('+Math.round(x.loss*100)+'%)'+(x.pursued?' · pursuit':'')+'</button>').join('')||'<p class="note">No safe adjacent withdrawal route.</p>')+'</div></details>';
}
