// Keep context only when refreshing the same view. New destinations start at the top.
function detailKeys(root){const counts=new Map();return [...root.querySelectorAll('details')].map(d=>{const summary=d.querySelector(':scope > summary');const label=d.dataset.historyGroup!=null?'history:'+d.dataset.historyGroup:d.dataset.br?'branch:'+d.dataset.br:summary?.textContent.trim().replace(/\s+/g,' ')||'details';const n=counts.get(label)||0;counts.set(label,n+1);return [label+':'+n,d];});}
export function panelState(root){return {top:root.scrollTop,details:new Map(detailKeys(root).map(([key,d])=>[key,d.open]))};}
export function replacePanel(root,html,previous){
 root.innerHTML=html;
 if(previous){for(const [key,d] of detailKeys(root))if(previous.details.has(key))d.open=previous.details.get(key);root.scrollTop=previous.top;}else root.scrollTop=0;
 // Disabled actions with a reason must have a tap target on phones; tooltip alone is insufficient.
 // Existing inline explanations remain; add a small adjacent control, never a nested button.
 for(const b of root.querySelectorAll('button[disabled][data-o],button[disabled][title]')){
   if(b.closest('.row')?.querySelector('.why')||b.querySelector('.why')||b.nextElementSibling?.matches('.option-help,[data-order-why]'))continue;
   if(!b.dataset.o&&!b.title)continue;
   const q=document.createElement('button');q.type='button';q.className='option-help disabled-why';q.dataset.orderWhy='';q.setAttribute('aria-label','Why unavailable: '+(b.textContent.trim().replace(/\s+/g,' ').slice(0,70)||'action'));q.textContent='?';b.after(q);
 }
}
const words=s=>String(s||'').replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
export function orderTitle(o,{state,unit,building,tech,government,law,decision,wonder,territory}){
 const target=state.civilizations?.[o.targetCivId]?.displayName, army=state.armies?.[o.armyId]?.name, city=state.cities?.[o.territoryId]?.name||(o.territoryId&&territory(o.territoryId)), destination=o.toTerritoryId||o.destinationId||o.targetTerritoryId||(['army_move','fleet_move','move'].includes(o.type)?o.targetId:null)||o.to;
 const names={build:building[o.buildingId]?.name,recruit:unit[o.unitId]?.name,research:tech[o.techId]?.name,set_government:government[o.govId||o.governmentId||o.government]?.name,pass_law:law[o.lawId]?.name,toggle_law:law[o.lawId]?.name,decision:decision.find(d=>d.id===o.decisionId)?.name,enact_decision:decision.find(d=>d.id===o.decisionId)?.name,build_wonder:wonder[o.wonderId]?.name};
 let title=words(o.type==='diplomacy'?o.action:o.type==='army_move'?o.stance||'move army':o.type);
 if(names[o.type])title+=' '+(o.type==='recruit'?(o.count||1)+' × ':'')+names[o.type];
 if(army)title+=' · '+army;if(city)title+=' · '+city;if(target)title+=' · '+target;
 if(destination&&typeof destination==='string')title+=' → '+(state.cities?.[destination]?.name||territory(destination)||destination);
 return title;
}

export function filterList(root,query){const q=query.trim().toLocaleLowerCase();let count=0;for(const el of root.querySelectorAll('[data-list-item]')){el.hidden=!el.dataset.listItem.toLocaleLowerCase().includes(q);if(!el.hidden)count++;}const counter=root.querySelector('[data-list-count]');if(counter)counter.textContent=count+' shown';const empty=root.querySelector('[data-list-empty]');if(empty)empty.hidden=count!==0;}
