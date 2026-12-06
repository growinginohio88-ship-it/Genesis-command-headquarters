/** Imperial prototype: presentation only. Never changes an order or unlock rule.
 * Every group retains its original DOM, event attributes and available actions.
 */
export const PRIMARY_NAV = [['realm','Realm'],['military','Military'],['cities','Cities'],['research','Tech'],['diplomacy','Diplomacy']];
export function navContext(panel) {
  return panel==='army'?'military':panel==='territory'||panel==='cityview'?'cities':panel;
}
const commonGroups = /(^| )(ADVANCED|DOCTRINE|ORBITAL|GALACTIC|NUCLEAR|MODERN|SPACE|FRONTS|AIR FORCE|DRONE|ESPIONAGE|ORGANISATIONS|FEUDAL|CHRONICLE|TIMELAPSE|STRATEGIC RESOURCES|GARRISONS|LOGISTICS|FLEETS|REPORTS|COLONIES|SUPPORT|WAR GOALS)/i;
const cityGroups = /CONSTRUCT|TOWNS|SATELLITE|FORTIFICATION|INFRASTRUCTURE|GARRISON|AUTOMATION|ROADS|RAIL|WONDERS/i;
function nameOf(n) { return (n.textContent||'').trim().replace(/\s+/g,' '); }
function sectionPolicy(panel,title) {
  if (panel==='military') return !/^(ARMIES|FLEETS|ACTIVE ENGAGEMENTS)/i.test(title);
  if (panel==='cityview') return cityGroups.test(title);
  if (panel==='diplomacy') return commonGroups.test(title);
  if (panel==='army') return commonGroups.test(title);
  if (panel==='realm') return commonGroups.test(title);
  if (panel==='territory') return commonGroups.test(title);
  return false;
}
export function foldSections(html,panel,scope,opened={}) {
  const t=document.createElement('template');t.innerHTML=html;
  // Keep explanatory prose available at its section, without crowding the action list.
  // Warnings, empty-state instructions, current values, and notes containing actions stay visible.
  for(const note of t.content.querySelectorAll('p.note,span.note,div.note')){
    const message=nameOf(note);
    if(message.length<70||note.querySelector('button,input,select,a,details')||note.closest('.why,.warning,.modal')||/^(No |Not |You have no|Cannot |Locked |Requires |Warning|Nothing |Select |Choose |Advance a turn|Move to )/i.test(message))continue;
    const previous=note.previousElementSibling;
    const heading=(previous?.matches('.sec,summary,h3,h4,b')?nameOf(previous):null)||nameOf(note.closest('.main')?.querySelector('b')||{textContent:''})||'Details';
    const button=document.createElement('button');button.type='button';button.className='option-help';button.textContent='?';button.dataset.optionLabel=heading;button.dataset.optionDetails=message;button.setAttribute('aria-label','About '+heading);
    if(previous?.matches('.sec,summary,h3,h4,b')){previous.append(' ',button);note.remove();}else note.replaceWith(button);
  }
  const nodes=[...t.content.childNodes],intro=[],groups=[];
  let group=null;
  for (const n of nodes) {
    if(n.nodeType===1&&n.matches('.sec')) {
      group={heading:n,body:[],name:nameOf(n).replace(/\s*\?$/,'')};groups.push(group);
    } else if(group)group.body.push(n);else intro.push(n);
  }
  if (!groups.length)return t.innerHTML;
  const result=document.createElement('template');
  result.content.append(...intro);
  // Basic military forces are the first thing players see; no advanced domains take their place.
  if(panel==='military'){
    const rank=g=>/^ACTIVE ENGAGEMENTS/i.test(g.name)?0:/^ARMIES$/i.test(g.name)?1:/^FLEETS$/i.test(g.name)?2:3;
    groups.sort((a,b)=>rank(a)-rank(b));
  }
  for (let i=0;i<groups.length;i++) {
    const g=groups[i];
    if(!sectionPolicy(panel,g.name)){result.content.append(g.heading,...g.body);continue;}
    const d=document.createElement('details');d.className='imperial-disclosure';
    const key=scope+'|'+g.name.replace(/\s+\d.*$/,'')+'|'+i;
    d.dataset.imperialKey=key;
    // Construction is a main task; keep its options accessible immediately.
    d.open=opened[key]??(panel==='cityview'&&/^CONSTRUCT/i.test(g.name));
    const summary=document.createElement('summary');summary.append(g.heading);
    const body=document.createElement('div');body.className='imperial-disclosure-body';body.append(...g.body);
    d.append(summary,body);result.content.append(d);
  }
  return result.innerHTML;
}
/** A fixed, native select holds secondary pages. Its options are always the same
 * items the original renderer exposed. Unlocks never add new global navigation.
 */
export function compactTabs(list,current,key) {
  const text=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  if(key==='research'){
    return '<label class="imperial-tab-select"><span>Research era</span><select data-imperial-tab="'+text(key)+'">'+list.map(([id,label])=>'<option value="'+text(id)+'" '+(id===current?'selected':'')+'>'+text(label)+'</option>').join('')+'</select></label>';
  }
  const first=list.slice(0,3),rest=list.slice(3);
  if(list.length<=4)return list.map(([id,label])=>'<button data-tab="'+text(id)+'" aria-pressed="'+(id===current)+'">'+text(label)+'</button>').join('');
  return first.map(([id,label])=>'<button data-tab="'+text(id)+'" aria-pressed="'+(id===current)+'">'+text(label)+'</button>').join('')+'<select class="imperial-more" data-imperial-tab="'+text(key)+'" aria-label="More pages"><option value="" '+(!rest.some(([id])=>id===current)?'selected':'')+'>More…</option>'+rest.map(([id,label])=>'<option value="'+text(id)+'" '+(id===current?'selected':'')+'>'+text(label)+'</option>').join('')+'</select>';
}
