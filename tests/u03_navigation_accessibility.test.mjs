import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { SECTIONS } from '../honor-of-empires/web/src/ui/ui_map.js';
import { mattersOf,councilGuidanceHtml } from '../honor-of-empires/web/src/ui/needs.js';
import { tacticsFor,tacticEligibility } from '../honor-of-empires/web/src/sim/tactics.js';
import { FAITHS } from '../honor-of-empires/web/src/data/faiths.js';
import { writeFileSync } from 'node:fs';
const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',startEra:'medieval',people:'Woodland People',seed:107};
export function fixture(era='medieval',gameLength='short'){
 const opts={...settings,startEra:era,gameLength},pv=previewWorld(opts),s=Session.newGame({settings:opts,people:opts.people,playerName:'Navigation QA',homelandId:pv.eligible[0],seed:pv.seed,world:structuredClone(pv.world)});
 const strip={innerHTML:'',dataset:{},classList:{toggle(){}},insertAdjacentHTML(pos,html){this.innerHTML+=html;}};
 const picker={innerHTML:''};
 const st=structuredClone(s.state),pid=s.playerId,rivals=Object.values(st.civilizations).filter(c=>c.alive&&c.id!==pid),known=rivals.find(c=>!c.isTribe)||rivals[0];
 const ui=Object.assign(Object.create(GameUI.prototype),{s:{state:st,playerId:pid,pending:[]},tab:{},prefs:{},peopleView:'pool',map:{knownTerritory:id=>[pid,known.id].includes(st.territories[id]?.owner)?st.territories[id]:null,isVisible:id=>st.territories[id]?.owner===pid,selected:null,invalidate(){},hideInfo(){},clearCityFocus(){}},$:id=>id==='sheet-page'?picker:strip,openPanel(panel){this.panel=panel;},renderSheet(){},renderHud(){},setPlay(){},toast(){},playCue(){},root:{querySelectorAll:()=>[],querySelector:()=>null}});
 return {ui,s,st,pid,known,rivals,strip,picker};
}
const click=(ui,dataset)=>ui.onSheetClick({target:{closest:()=>({dataset})}});
const render=(ui,panel,tab)=>{ui.panel=panel;ui.tab[panel]=tab;return ui['v'+({realm:'Realm',military:'Military',diplomacy:'Diplomacy',economy:'Economy',research:'Research',cities:'Cities',army:'Army'}[panel])]();};
test('six established sections remain; new labels and accessible page selector',()=>{
 assert.deepEqual(SECTIONS.map(s=>s.id),['realm','economy','military','cities','research','diplomacy']);const {ui,strip,picker}=fixture();const [title,body]=render(ui,'realm','overview');assert.ok(title);assert.match(strip.innerHTML,/GREAT PEOPLE/);assert.match(strip.innerHTML,/LAWS &amp; DECREES/);assert.match(picker.innerHTML,/<option value="people"[^>]*>Great People/);assert.match(body,/NATIONAL PATH/);assert.match(body,/VICTORY \/ LEGACY/);
});
test('military information is read-only and preserves operational orders',()=>{
 const {ui,st,strip}=fixture();const before=JSON.stringify(st);const [title,body]=render(ui,'military','command');assert.equal(title,'Information');assert.match(strip.innerHTML,/INFORMATION/);assert.match(body,/OPERATIONAL ORDERS/);assert.doesNotMatch(body,/data-a="(?:order|war-[^"]+)"/);click(ui,{a:'ui-go',panel:'military',tab:'operations'});assert.equal(ui.tab.military,'operations');const [t,h]=render(ui,'military','operations');assert.equal(t,'Operational Orders');assert.match(h,/data-command-room/);assert.equal(JSON.stringify(st),before);
});
test('direct espionage route, known targets only, mission requirements remain',()=>{
 const {ui,known,rivals,strip,st,pid}=fixture();const before=JSON.stringify(st);const [,list]=render(ui,'diplomacy','espionage');assert.match(strip.innerHTML,/ESPIONAGE/);assert.ok(list.includes(`data-c="${known.id}"`));const unknown=rivals.find(x=>x.id!==known.id&&!Object.keys(st.diplomacy||{}).some(k=>k.split('|').includes(pid)&&k.split('|').includes(x.id)&&st.diplomacy[k].status!=='peace'));if(unknown)assert.ok(!list.includes(`data-c="${unknown.id}"`));click(ui,{a:'spy-open',c:known.id});assert.equal(ui.selCiv,known.id);const [title,body]=render(ui,'diplomacy','espionage');assert.match(title,/Espionage/);assert.match(body,/CHOOSE RIVAL/);assert.match(body,/NETWORK|Network/);click(ui,{a:'spy-back'});assert.equal(ui.selCiv,null);if(unknown){ui.selCiv=unknown.id;assert.equal(render(ui,'diplomacy','espionage')[0],'Espionage');}assert.equal(JSON.stringify(st),before);
});
test('council deduplicates urgent advice and review does not execute duties',()=>{
 const {ui,st}=fixture();ui.turnReview=()=>({crit:[{text:'Food reserves exhausted. Review the Ledger.',go:'realm'},{text:'Food reserves exhausted. Review the Ledger.',go:'realm'}],info:[{text:'Research is idle.',go:'research'},{text:'Research is idle.',go:'research'},{text:'A city is idle.',go:'cities'}]});const before=JSON.stringify(st),items=mattersOf(ui);assert.equal(items.filter(x=>x.id==='food').length,1);assert.equal(items.filter(x=>x.id==='research').length,1);assert.equal(items[0].level,3);assert.equal(items[0].go.go,'economy');assert.ok(items.every(x=>x.why&&x.next&&x.consequence));assert.match(councilGuidanceHtml(items),/REVIEW DELEGATION/);ui.onNeeds('council');assert.equal(ui.panel,'realm');assert.equal(ui.tab.realm,'council');click(ui,{a:'council-matter',id:'food'});assert.equal(ui.panel,'economy');assert.equal(ui.tab.economy,'balance');assert.equal(JSON.stringify(st),before);
});
test('officer hiring opens the appointment picker and returns to same organizer',()=>{
 const {ui,st,pid}=fixture();const a=Object.values(st.armies).find(a=>a.owner===pid);assert.ok(a);ui.panel='army';ui.tab.army='cmd';ui.selArmy=a.id;click(ui,{a:'hire-officer',id:a.id});assert.equal(ui.panel,'realm');assert.equal(ui.tab.realm,'people');assert.equal(ui.pickLeader.kind,'junior');assert.equal(ui.pickLeader.id,a.id);assert.match(render(ui,'realm','people')[1],/JUNIOR OFFICER OF[\s\S]*data-a="pick-cancel"/);click(ui,{a:'pick-cancel'});assert.equal(ui.panel,'army');assert.equal(ui.selArmy,a.id);assert.equal(ui.tab.army,'cmd');assert.equal(ui.pickLeader,null);
});
test('formation chooser exposes legal tactics and does not issue order until choice',()=>{
 const {ui,st,pid}=fixture();const a=Object.values(st.armies).find(a=>a.owner===pid);let choices,choose,order;ui.chooserList=(title,items,fn)=>{choices=items;choose=fn;};ui.order=o=>{order=o;return {accepted:true}};click(ui,{a:'formation-choice',id:a.id});assert.deepEqual(choices,tacticsFor(st,a).filter(([id])=>tacticEligibility(st,a,id)===true).map(([id,t])=>[id,t.name]));assert.equal(order,undefined);choose(choices[0][0]);assert.deepEqual(order,{type:'set_tactic',armyId:a.id,tactic:choices[0][0]});
});
test('outside tap never accepts mandatory event or form, consumes first map tap',()=>{
 const {ui}=fixture();let actions=0;const make=(event=false,form=false)=>({classList:{contains:()=>event},querySelector:()=>form?{}:null,dismissOutside:()=>actions++});assert.equal(ui.dismissModalOutside(make(true)),false);assert.equal(ui.dismissModalOutside(make(false,true)),false);assert.equal(actions,0);assert.equal(ui.dismissModalOutside(make()),true);assert.equal(actions,1);ui.root.querySelectorAll=()=>[make(true)];assert.equal(ui.dismissMapOverlays(),true);assert.equal(actions,1);
});
test('faith status, effects, policy, traditions, explicit confirmation',()=>{
 const {ui,st,pid}=fixture();const c=st.civilizations[pid];c.faith=FAITHS.find(f=>f.id==='REL_CATHOLIC')?.id||FAITHS[0].id;const html=ui.vFaith();assert.match(html,/FAITH STATUS/);assert.match(html,/Effects on your realm/);assert.match(html,/RELIGIOUS POLICY/);assert.match(html,/RELIGIOUS ACTIONS &amp; TRADITIONS/);assert.match(html,/u03-faith-banner/);let modal,ordered=false;ui.probe=()=>true;ui.modal=(...args)=>modal=args;ui.order=()=>ordered=true;click(ui,{a:'faith-choice',faith:FAITHS.find(f=>f.id!==c.faith).id});assert.match(modal[0],/STATE FAITH/);assert.equal(ordered,false);modal[3][0][1]?.();assert.equal(ordered,false);
});
if(process.env.HOE_U03_FIXTURES){const pages=[];for(const era of ['ancient','medieval','future']){const {ui,known,strip}=fixture(era);for(const [panel,tab] of [['realm','overview'],['realm','council'],['realm','faith'],['realm','people'],['military','command'],['military','operations'],['diplomacy','all'],['diplomacy','espionage'],['diplomacy','trade'],['diplomacy','war']]){ui.selCiv=null;if(tab==='faith'&&(era==='medieval'||!ui.player().faith))ui.player().faith=FAITHS.find(f=>f.id==='REL_CATHOLIC')?.id||FAITHS[0].id;const [title,body]=render(ui,panel,tab);pages.push({era,panel,tab,title,body,rail:strip.innerHTML,count:strip.dataset.tabCount});if(tab==='espionage'){ui.selCiv=known.id;const [t,b]=render(ui,panel,tab);pages.push({era,panel,tab,detail:true,title:t,body:b,rail:strip.innerHTML,count:strip.dataset.tabCount});}}}writeFileSync(process.env.HOE_U03_FIXTURES,JSON.stringify(pages));}
test('core city, research, war/peace and trade routes render in both game lengths across all eight eras',t=>{
 globalThis.Image=class { constructor(){this.complete=false;this.naturalWidth=0;} };t.after(()=>delete globalThis.Image);
 for(const mode of ['long','short'])for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){
  const {ui,st,pid,known}=fixture(era,mode),tid=st.civilizations[pid].capitalId;
  assert.match(ui.vCities()[1],/data-a="city-manage-quick"|data-a="city"/);
  assert.match(ui.vCity(tid),/data-a="recruit-menu"/);assert.match(ui.vRecruit(tid),/RECRUIT/);
  assert.ok(render(ui,'research',era)[1].length>100);
  ui.selCiv=null;assert.match(render(ui,'diplomacy','war')[1],/YOUR WARS/);
  assert.ok(render(ui,'diplomacy','trade')[1].length>30);
  assert.match(render(ui,'military','command')[1],/WAR &amp; PEACE/);
 }
});
