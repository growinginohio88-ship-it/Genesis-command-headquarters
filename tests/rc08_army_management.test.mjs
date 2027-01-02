import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { commandGroups, maxJuniorCommanders } from '../honor-of-empires/web/src/sim/command_structure.js';
import { routePage, scrollsWhole } from '../honor-of-empires/web/src/ui/ui_map.js';
import { releaseGeneral } from '../honor-of-empires/web/src/sim/util.js';
function make(era='modern',length='long'){
 const settings={seed:8801,startEra:era,gameLength:length,people:'Woodland People',selectedNationId:null,aiDensity:'Low',aiMix:'Balanced Mix',difficulty:'Classic',pace:'Standard',startingResources:'Standard',naturalDisasters:false,wondersEnabled:true,eventsMode:'Standard',customTraits:[]};
 const p=previewWorld(settings),s=Session.newGame({settings,people:settings.people,playerName:'Command Realm',homelandId:p.eligible[0],seed:p.seed,world:p.world});s.instant=true;return s;
}
test('RC08 legacy management and all-order routes now resolve to one vertically scrolling Command page',()=>{
 assert.deepEqual(routePage('army','cmd'),['army','roster']);assert.deepEqual(routePage('army','orders'),['army','roster']);assert.ok(scrollsWhole('army','roster'));
});
for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'])test('RC08 '+era+' actual command staff stays visible and accounts for each formation once',()=>{
 const s=make(era),id=s.playerId,army=Object.values(s.state.armies).find(a=>a.owner===id);assert.ok(army,'opening requires an army');
 const ui=Object.assign(Object.create(GameUI.prototype),{s,tab:{army:'roster'},selArmy:army.id});
 const groups=commandGroups(s.state,army),html=ui.commandOrganizationHtml(army);
 assert.match(html,/COMMAND ORGANIZATION/);assert.doesNotMatch(html,/<details/);assert.equal((html.match(/class="rc08-command-post /g)||[]).length,groups.length);
 const counted={};for(const g of groups)for(const [u,n] of Object.entries(g.units))counted[u]=(counted[u]||0)+n;
 assert.deepEqual(counted,Object.fromEntries(Object.entries(army.units).filter(([,n])=>n>0)));
 assert.equal(new Set(groups.map(g=>g.officerId).filter(Boolean)).size,groups.filter(g=>g.officerId).length);
 s.commitImmediate(d=>{const a=d.armies[army.id];releaseGeneral(d,a);a.generalId=null;a.juniorIds=[];return {ok:true};});
 const vacant=ui.commandOrganizationHtml(s.state.armies[army.id]);assert.match(vacant,/VACANT/);assert.match(vacant,/data-a="choose-commander"/);
 if(maxJuniorCommanders(s.state,id)>0)assert.match(vacant,/data-a="hire-officer"/);
});
test('RC08 rename and disband use stable IDs, release officers and remove membership without a ghost formation',()=>{
 const s=make(),id=s.playerId,a=Object.values(s.state.armies).find(a=>a.owner===id);assert.ok(a);
 const old=a.name;assert.equal(s.order({type:'rename',kind:'army',id:a.id,name:'   '}).accepted,false);assert.equal(s.state.armies[a.id].name,old);
 const name='Northern Guard Legion';assert.equal(s.order({type:'rename',kind:'army',id:a.id,name}).accepted,true);
 const loaded=Session.fromEnvelope(s.envelope()).session;assert.ok(loaded);loaded.instant=true;assert.equal(loaded.state.armies[a.id].name,name);
 const linked=[loaded.state.armies[a.id].generalId,...(loaded.state.armies[a.id].juniorIds||[])].filter(Boolean);
 assert.equal(loaded.order({type:'disband',armyId:a.id}).accepted,true);
 assert.equal(loaded.state.armies[a.id],undefined);assert.ok(Object.values(loaded.state.fronts||{}).every(f=>!f.armies.includes(a.id)));
 for(const gp of linked)assert.notEqual(loaded.state.greatPeople[gp]?.assignment,a.id);
 assert.equal(loaded.order({type:'disband',armyId:a.id}).accepted,false);
});
test('RC08 map review confirmation is single-use and refuses a changed turn',()=>{
 let called=0,confirmed,stopped=0,turn=5;
 const st={turn,territories:{}};
 const ui=Object.assign(Object.create(GameUI.prototype),{s:{get state(){return st;}},targeting:null,map:{isExplored:()=>true},cancelTargeting(){this.targeting=null;},dismissSelectionControls(){},setPlay(){stopped++;},closeSheet(){},showBanner(label,cancel,action){confirmed=action[1];},toast(){}});
 ui.reviewWarOrder('Review orders',()=>called++,[]);assert.equal(called,0);assert.equal(stopped,1);confirmed();confirmed();assert.equal(called,1);
 ui.reviewWarOrder('Review orders',()=>called++,[]);st.turn++;confirmed();assert.equal(called,1);
 ui.reviewWarOrder('Review orders',()=>called++,[]);ui.cancelTargeting();confirmed();assert.equal(called,1);
});
