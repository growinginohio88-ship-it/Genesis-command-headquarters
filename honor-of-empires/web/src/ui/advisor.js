import { defringeAdvisor } from './phase101_art.js';
import { openingBriefing } from './standing.js';
import { strategicIncome } from '../sim/effects.js';
import { STRATEGIC } from '../data/resources.js';
/** Presentation-only national advisor. All gameplay uses ordinary UI/order validation. */
export const ADVISOR_LEVELS=['full','milestones','off'];
export const ADVISOR_LABELS={full:'FULL GUIDANCE',milestones:'ADVANCED ONLY',off:'OFF'};
export const advisorLevel=v=>ADVISOR_LEVELS.includes(v)?v:'full';
// Approved original v2 assets: 48 distinct culture/era characters, each with two views.
export const ADVISOR_CULTURES=['woodland','mountain','plains','coastal','desert','arctic'];
export const advisorCulture=civ=>{const people=String(civ?.people||'').toLowerCase().trim().replace(/ people$/,'');const culture=String(civ?.cultureId||'').toLowerCase();return ADVISOR_CULTURES.includes(people)?people:ADVISOR_CULTURES.includes(culture)?culture:'woodland';};
export const ADVISOR_ART={
 ancient:['gp_ancient_woodland_f01','#d4b277'],bronze:['gp_bronze_desert_f01','#c79a53'],iron:['gp_iron_coastal_f01','#d2aa76'],
 medieval:['gp_medieval_woodland_f01','#bfa16e'],renaissance:['gp_renaissance_coastal_f01','#d0aa72'],industrial:['gp_industrial_coastal_f01','#c7ab77'],
 modern:['gp_modern_arctic_f01','#a6c4d4'],future:['gp_future_woodland_f01','#8bdce7']
};
export const DEDICATED_ADVISOR_ART=new Set(ADVISOR_CULTURES.flatMap(c=>Object.keys(ADVISOR_ART).map(e=>c+'_'+e)));
export function advisorAsset(civ,view='face'){const era=Object.prototype.hasOwnProperty.call(ADVISOR_ART,civ?.eraId)?civ.eraId:'ancient';const stem=advisorCulture(civ)+'_'+era;return './src/assets/advisors/'+(view==='body'?'body':'face')+'/'+stem+'.webp';}
export const FOUNDING_LESSONS=[
 {id:'government',title:'Establish government',panel:'realm',tab:'gov',message:'Choose the order of our state. The people will then need a leader.',orders:['set_government']},
 {id:'faith',title:'Choose our faith',panel:'realm',tab:'faith',message:'Choose a faith if available, or retain our present beliefs. Unity and tolerance matter.',orders:['set_faith']},
 {id:'cities',title:'Develop the capital',panel:'cities',message:'Open the capital and choose an affordable building. Food and income sustain our people.',orders:['build']},
 {id:'council',title:'Appoint leadership',panel:'realm',tab:'council',message:'Appoint an available councillor. Their abilities strengthen the realm.',orders:['assign_council']},
 {id:'governor',title:'Organize the cities',panel:'cities',message:'Choose a governor. The governor can run the city for you, or you keep doing it yourself.',orders:['assign_gp','set_automation']},
 {id:'research',title:'Choose research',panel:'research',message:'Select a technology within our era and queue its research. Invest in what the realm needs.',orders:['research']},
 {id:'military',title:'Organize our forces',panel:'military',message:'Review our army, appoint a commander or recruit what we can afford.',orders:['form_army','recruit','assign_gp']},
 {id:'diplomacy',title:'Meet our neighbors',panel:'diplomacy',message:'Select a known nation. A peaceful agreement or envoy can strengthen our position.',orders:['diplomacy']},
 {id:'turn',title:'Begin your reign',panel:null,message:'Orders take effect when you give them. Press play to let time pass.',orders:[]}
];
export const MILESTONE_LESSONS=[
 {id:'war',title:'Our first war',panel:'military',message:'Look at the table: our forces, theirs, and the arrows of the plan. Then give the word.',orders:['army_move','move']},
 {id:'battle',title:'Command an engagement',panel:'military',message:'Open the active battle. Choose a tactic suited to the terrain and your forces.',orders:[]},
 {id:'siege',title:'Siege warfare',panel:'military',message:'Select the besieging army. Inspect walls, supplies and readiness before assaulting.',orders:['assault']},
 {id:'naval',title:'Command the seas',panel:'military',tab:'fleet',message:'Review the fleet and available ports. Naval routes support trade and military transport.',orders:['form_army','recruit']},
 {id:'revolt',title:'Restore stability',panel:'realm',tab:'stability',message:'Review unrest and its causes before choosing a remedy.',orders:[]},
 {id:'shortage',title:'Restore supplies',panel:'economy',tab:'market',message:'A store is running out. Buy what we lack, or sell what we can spare.',orders:[]},
 {id:'front',title:'Organize a front',panel:'military',message:'Review the front and available forces. Prepare defenses and keep supply routes open.',orders:['set_front']},
 {id:'air',title:'Air power',panel:'military',tab:'air',message:'Open an air group and choose a mission that supports your campaign.',orders:[]},
 {id:'nuclear',title:'Strategic deterrence',panel:'realm',tab:'overview',message:'Review strategic resources and your era’s available weapons. Their use has global consequences.',orders:[]},
 {id:'space',title:'Beyond Earth',panel:'realm',tab:'colonies',message:'Review available space infrastructure, resources and launch options.',orders:[]}
];
/** A nation that already exists is first described to its ruler: what it has, what is strong and what needs care. */
export const BRIEFING={id:'briefing',title:'The state of the nation',panel:'realm',tab:'overview',orders:[],look:true,message:(st,pid)=>openingBriefing(st,pid,strategicNet(st,pid))};
const strategicNet=(st,pid)=>{const si=strategicIncome(st,pid);return Object.fromEntries(STRATEGIC.filter(r=>si.revealed.includes(r.id)).map(r=>[r.name.toLowerCase(),(si.income[r.id]||0)-(si.burn[r.id]||0)]));};
/** An old nation has its state, its faith and its ruler already: the counsel is to know them, not to found them. */
/** A young nation starts with a story, not with a form: a wrong, a choice, a battle, a city. The rest of the state can wait a few turns. */
const atWarNow=(st,pid)=>Object.entries(st.diplomacy||{}).some(([k,r])=>r.status==='war'&&k.split('|').includes(pid));
export const OPENING_LESSONS=[
 {id:'first_day',title:'Your first day',panel:null,message:'You rule a valley, a city and a handful of spears. End the turn. Something is about to happen at the border.',orders:[],check:st=>st.friction?.opening!=null,skip:st=>st.friction?.opening!=null||st.turn>6},
 {id:'first_march',title:'Lead them to the fight',panel:'military',message:'Tap your army, then ATTACK, then the enemy city on the map.',orders:['army_move'],skip:(st,pid)=>!atWarNow(st,pid)},
 {id:'first_city',title:'Take their city',panel:null,message:'End the turn and let them fight. If the city still stands, attack again.',orders:[],gain:1,since:4,skip:(st,pid)=>!atWarNow(st,pid)}
];
const LATER_LESSONS=[BRIEFING,
 {id:'government',title:'Know your government',panel:'realm',tab:'gov',look:true,message:'This is how we are ruled, and who rules. A change is possible, but it costs influence and unsettles the country for a while.',orders:['set_government']},
 ...FOUNDING_LESSONS.filter(l=>!['government','faith'].includes(l.id))];
export const lessonsFor=st=>(st?.startEra??st?.settings?.startEra??'ancient')==='ancient'?[...OPENING_LESSONS,...FOUNDING_LESSONS]:LATER_LESSONS;
export function normalizeAdvisor(v,lessons=FOUNDING_LESSONS){
 const x=v&&typeof v==='object'?v:{};
 return {step:Number.isInteger(x.step)?Math.max(0,Math.min(lessons.length,x.step)):0,
 finished:x.finished===true,seen:[...new Set(Array.isArray(x.seen)?x.seen.filter(id=>MILESTONE_LESSONS.some(l=>l.id===id)):[])]};
}
export function milestoneFor(st,pid,seen=[]){
 const civ=st.civilizations?.[pid];if(!civ?.alive)return null;
 const known=new Set(st.research?.[pid]?.known||[]);
 const war=Object.entries(st.diplomacy||{}).some(([k,r])=>k.split('|').includes(pid)&&r.status==='war');
 const flags={war,battle:Object.values(st.activeEngagements||{}).some(e=>e.attackerId===pid||e.defenderId===pid),siege:Object.values(st.cities||{}).some(c=>c.siege&&(c.siege.by===pid||st.territories?.[c.territoryId]?.owner===pid)),naval:known.has('sailing'),revolt:Object.values(st.territories||{}).some(t=>t.owner===pid&&t.revolt),shortage:Object.keys(civ.shortages||{}).length>0||st.resources?.[pid]?.food===0||st.resources?.[pid]?.gold===0,front:known.has('total_war')&&war,air:known.has('aviation'),nuclear:known.has('nuclear_fission'),space:known.has('orbital_mechanics')};
 return MILESTONE_LESSONS.find(l=>flags[l.id]&&!seen.includes(l.id))||null;
}
export function matchesAdvisorOrder(lesson,o){
 if(!lesson?.orders.includes(o?.type))return false;
 if(o.type==='assign_council')return !!o.gpId;
 if(o.type==='assign_gp')return lesson.id==='governor'?o.role==='governor':lesson.id==='military'&&o.role==='general';
 if(o.type==='set_automation')return o.enabled===true;
 if(o.type==='diplomacy'&&lesson.id==='diplomacy')return !['declare_war','denounce'].includes(o.action);
 return true;
}

const CSS=`
.hoe-advisor-target{outline:3px solid #f2c66e!important;outline-offset:2px;box-shadow:0 0 10px #e6b95c!important}
.hoe-advisor{position:absolute;z-index:46;left:8px;bottom:66px;width:min(285px,calc(100% - 16px));box-sizing:border-box;display:grid;grid-template-columns:64px 1fr;gap:6px;padding:6px;border:1px solid var(--advisor-accent);border-radius:9px;background:linear-gradient(145deg,rgba(41,40,36,.95),rgba(20,27,32,.95));color:#f8f1e3;box-shadow:0 4px 20px #0009;font:inherit;pointer-events:auto}
.hoe-advisor img{width:64px;height:86px;object-fit:contain;border:0;align-self:end;pointer-events:none}
.hoe-advisor h3{font-size:17px;font-weight:700;line-height:1.2;margin:1px 0 3px;color:var(--advisor-accent)}
.hoe-advisor p{font-size:14px;line-height:1.3;margin:2px 0}
.hoe-advisor small{display:block;font-size:11px;line-height:1.2;letter-spacing:.03em;color:#e4d3b0}
.hoe-advisor-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:5px}
.hoe-advisor-actions[data-n="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}.hoe-advisor-actions button{min-height:40px;padding:4px 5px;font-size:12px;line-height:1.2;white-space:normal}
.hoe-advisor-choice{display:flow-root;min-height:145px}.hoe-advisor-choice img{width:112px;height:195px;max-height:42vh;object-fit:contain;object-position:bottom;float:left;margin:0 12px 0 0;border:0;pointer-events:none}
@media(max-height:420px){.hoe-advisor{grid-template-columns:47px 1fr;width:min(260px,calc(100% - 16px));padding:6px;gap:6px}.hoe-advisor img{width:47px;height:65px}.hoe-advisor p{font-size:13px}.hoe-advisor-actions button{min-height:40px}}
`;
export class NationalAdvisor {
 constructor(ui){
  this.ui=ui;this.root=ui.root;this.progress=normalizeAdvisor(ui.s.advisorProgress,lessonsFor(ui.st));ui.s.advisorProgress=this.progress;
  this.lesson=null;this.done=false;this.kind=null;
  this.style=document.createElement('style');this.style.textContent=CSS;this.root.append(this.style);
  this.click=()=>this.refresh();this.root.addEventListener('click',this.click,true);
 }
 get lessons(){return lessonsFor(this.ui.st);}
 get level(){return advisorLevel(this.ui.prefs.advisorLevel);}
 art(){const era=this.ui.player()?.eraId;const [fallback,accent]=ADVISOR_ART[era]||ADVISOR_ART.ancient;return {era:ADVISOR_ART[era]?era:'ancient',fallback,accent};}
 portrait(view='face'){const civ=this.ui.player();const {era}=this.art();const src=advisorAsset(civ,view);return '<img src="'+src+'" data-advisor-source="'+src+'" alt="National advisor" data-advisor-fallback="./src/assets/great_people/gp_'+era+'_'+advisorCulture(civ)+'_f01.webp">';}
 async cleanPortrait(img) {
  if (img.dataset.cleaned || !img.naturalWidth || img.dataset.failed) return;
  img.dataset.cleaned = '1';
  const key = img.getAttribute('src');
  img.dataset.source = key;
  this.portraitCache ||= new Map();
  try {
   if (!this.portraitCache.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const changed = defringeAdvisor(pixels.data, canvas.width, canvas.height);
    if (changed) ctx.putImageData(pixels, 0, 0);
    this.portraitCache.set(key, changed ? canvas.toDataURL('image/png') : null);
   }
   const cleaned = this.portraitCache.get(key);
   if (!cleaned) return;
   // Keep the loaded portrait visible while its transparent-edge replacement decodes.
   const replacement = img.cloneNode(false);
   replacement.src = cleaned;
   await replacement.decode();
   if (img.isConnected && img.getAttribute('src') === key) img.replaceWith(replacement);
  } catch { /* Keep the original when canvas access or image decoding is unavailable. */ }
 }
 bindPortrait(host){const img=host.querySelector('[data-advisor-fallback]');if(img){img.addEventListener('load',()=>this.cleanPortrait(img));if(img.complete&&img.naturalWidth)this.cleanPortrait(img);img.addEventListener('error',()=>{if(!img.dataset.failed){img.dataset.failed='1';img.src=img.dataset.advisorFallback;}else img.hidden=true;});if(img.complete&&!img.naturalWidth){if(img.getAttribute('src')===img.dataset.advisorFallback)img.hidden=true;else {img.dataset.failed='1';img.src=img.dataset.advisorFallback;}}}}
 persist(){this.ui.s.advisorProgress=this.progress;}
 setLevel(v){this.ui.prefs.advisorLevel=advisorLevel(v);this.ui.prefs.save?.();if(v==='off'||v==='milestones'&&this.kind==='founding')this.close();}
 choose(){
  this.close();this.ui.setPlay(0);
  const m=this.ui.modal('YOUR NATIONAL ADVISOR','Choose your level of guidance','<div class="hoe-advisor-choice">'+this.portrait('body')+'<p>My ruler, I can guide our first steps and offer counsel as new opportunities arise.</p><p class="note">Full guidance walks you through setup. Advanced only offers advice when new mechanics arise. Off leaves every decision to you.</p></div>',[
   ['OFF',()=>this.setLevel('off')],['ADVANCED ONLY',()=>{this.setLevel('milestones');this.onTurn();}],['FULL GUIDANCE',()=>{this.setLevel('full');this.start();}]
  ]);this.bindPortrait(m);
 }
 resume(){if(this.level==='full'&&!this.progress.finished)this.start();else if(this.level!=='off')this.onTurn();}
 start(reset=false){
  if(this.level==='off')return;
  if(reset)this.progress={...this.progress,step:0,finished:false};
  if(this.progress.finished||this.progress.step>=this.lessons.length){this.progress.step=0;this.progress.finished=false;}
  while(this.lessons[this.progress.step]?.skip?.(this.ui.st,this.ui.s.playerId))this.progress.step++;
  this.persist();this.kind='founding';this.lesson=this.lessons[this.progress.step];this.done=false;this.began={turn:this.ui.st.turn,lands:this.lands()};this.navigate();
 }
 navigate(){
  const l=this.lesson;if(!l)return;
  this.ui.setPlay(0);
  if(l.panel==='realm'){this.ui.tab.realm=l.tab||'overview';this.ui.openPanel('realm');}
  else if(l.panel){if(l.tab)this.ui.tab[l.panel]=l.tab;if(l.panel==='diplomacy')this.ui.selCiv=null;this.ui.openPanel(l.panel);}
  else this.ui.closeSheet();
  this.render();this.refresh();
 }
 lands(){return Object.values(this.ui.st.territories).filter(t=>t.owner===this.ui.s.playerId).length;}
 /** Some lessons are done by what happens in the realm rather than by one order. */
 achieved(){const l=this.lesson,b=this.began;if(this.kind!=='founding'||!l||!b)return false;return !!(l.check?.(this.ui.st,this.ui.s.playerId)||l.since&&this.ui.st.turn>=b.turn+l.since||l.gain&&this.lands()>=b.lands+l.gain);}
 clearTarget(){this.root.querySelectorAll('.hoe-advisor-target').forEach(x=>x.classList.remove('hoe-advisor-target'));}
 close(){this.clearTarget();this.card?.remove();this.card=null;this.lesson=null;this.kind=null;this.done=false;}
 finishStep(){
  if(this.kind==='milestone'){this.close();return;}
  if(this.kind!=='founding')return;
  this.progress.step++;while(this.lessons[this.progress.step]?.skip?.(this.ui.st,this.ui.s.playerId))this.progress.step++;if(this.progress.step>=this.lessons.length){this.progress.finished=true;this.persist();this.close();return;}
  this.persist();this.lesson=this.lessons[this.progress.step];this.done=false;this.began={turn:this.ui.st.turn,lands:this.lands()};this.navigate();
 }
 skipAll(){if(this.kind==='founding'){this.progress.finished=true;this.persist();}this.close();}
 onOrder(o,accepted){if(accepted&&matchesAdvisorOrder(this.lesson,o)){this.done=true;this.render();}}
 onTurn(){
  if(this.kind==='founding'&&!this.done&&this.level!=='off'){if(this.achieved())this.done=true;this.render();this.refresh();}
  if(this.level==='off'||this.lesson||this.ui.st.campaignRetired)return;
  if(this.level==='full'&&!this.progress.finished&&this.ui.st.turn===0)return;
  const l=milestoneFor(this.ui.st,this.ui.s.playerId,this.progress.seen);if(!l)return;
  this.progress.seen.push(l.id);this.persist();this.kind='milestone';this.lesson=l;this.done=false;
  // Do not interrupt reports or change the player's current page automatically.
  this.render();this.refresh();
 }
 target(){
  const l=this.lesson;if(!l)return null;
  if(!l.panel)return this.root.querySelector('#t-play');
  const scope=this.root.querySelector('#sheet-b');
  const visible=e=>e&&!e.disabled&&e.getClientRects().length>0;
  const buttons=[...this.root.querySelectorAll('[data-o]')].filter(visible);
  const matched=buttons.find(e=>{try{const o=JSON.parse(e.dataset.o);return matchesAdvisorOrder(l,o)&&this.ui.probe(o)===true;}catch{return false;}});
  if(matched)return matched;
  const selectors={cities:'[data-a="city-manage-quick"]',governor:'[data-a="choose-governor"]',military:'[data-a="choose-commander"],[data-a="form-menu"],[data-a="army"]',research:'[data-a="tech"],.tc.open',diplomacy:'[data-a="nation"]',war:'[data-a="army"],[data-a="target"]',battle:'[data-a="open-engagement"]',siege:'[data-a="army"],[data-a="target"]',naval:'[data-tab="fleet"]',air:'[data-tab="air"]',shortage:'[data-a="open-ledger"]',front:'[data-a="army"]'};
  // the button may sit on another part of the page: turn to it first
  const away=!!selectors[l.id]&&!!scope&&[...scope.querySelectorAll(selectors[l.id])].find(e=>!e.disabled);if(away&&!visible(away))this.ui.fit?.reveal(away);
  const specific=selectors[l.id]&&[...this.root.querySelectorAll(selectors[l.id])].find(visible);
  return specific||[...this.root.querySelectorAll('[data-nav="'+l.panel+'"]')].find(visible)||scope;
 }
 refresh(){
  if(!this.lesson||this.scheduled)return;
  this.scheduled=true;requestAnimationFrame(()=>{this.scheduled=false;if(!this.lesson||!this.card)return;
   this.clearTarget();if(this.done)return;const el=this.target();if(!el)return;
   el.classList.add('hoe-advisor-target');
   const r=this.root.getBoundingClientRect(),b=el.getBoundingClientRect(),h=this.card.offsetHeight;
   this.card.style.top=b.bottom-r.top>r.height-66-h-8&&b.top-r.top<r.height-66?Math.max(8,Math.min(75,r.height-h-8))+'px':'auto';
   this.card.style.bottom=this.card.style.top==='auto'?'66px':'auto';
   this.card.style.left=b.left-r.left<r.width/2?'auto':'8px';this.card.style.right=this.card.style.left==='auto'?(r.width>r.height?'58px':'8px'):'auto';
  });
 }
 render(){
  if(!this.lesson)return;
  if(!this.card){this.card=document.createElement('aside');this.card.className='hoe-advisor';this.card.setAttribute('aria-label','National advisor');this.card.setAttribute('aria-live','polite');this.root.append(this.card);
   this.card.addEventListener('click',e=>{const k=e.target.closest('[data-advisor]')?.dataset.advisor;if(k==='open')this.navigate();else if(k==='next'||k==='skip')this.finishStep();else if(k==='end')this.skipAll();});
  }
  const {accent}=this.art();this.card.style.setProperty('--advisor-accent',accent);
  this.card.dataset.kind=this.kind;const l=this.lesson,progress=this.kind==='founding'?'STEP '+(this.progress.step+1)+' / '+this.lessons.length:'NEW OPPORTUNITY';
  this.card.innerHTML=this.portrait()+'<div><small>'+progress+'</small><h3></h3><p></p><div class="hoe-advisor-actions">'+(l.panel?'<button class="act" data-advisor="open">SHOW ME</button>':'')+(this.done||l.look||!l.orders.length||this.kind!=='founding'?'<button class="act primary" data-advisor="next">'+(this.kind==='founding'?'CONTINUE':'GOT IT')+'</button>':'')+(this.kind==='founding'?'<button class="act" data-advisor="skip">SKIP</button>':'')+'<button class="act" data-advisor="end">END GUIDE</button></div></div>';
  const acts=this.card.querySelector('.hoe-advisor-actions');if(acts)acts.dataset.n=acts.children.length;this.card.querySelector('h3').textContent=l.title;this.card.querySelector('p').textContent=this.done?(l.orders.length&&!this.achieved()?'Your order is given. Continue when you are ready.':'Well done. Continue when you are ready.'):typeof l.message==='function'?l.message(this.ui.st,this.ui.s.playerId):l.message;
  this.bindPortrait(this.card);
 }
 destroy(){this.close();this.root.removeEventListener('click',this.click,true);this.style.remove();}
}
