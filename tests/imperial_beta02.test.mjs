import test from 'node:test';
import assert from 'node:assert/strict';
import { forgedPortraitFor } from '../honor-of-empires/web/src/ui/portrait_forge.js';
import { readFileSync,existsSync } from 'node:fs';
const root='honor-of-empires/web/';
test('Roman portrait routing uses reviewed classical paintings and is stable when appointed',()=>{
 const c={cultureId:'italic',people:'Mountain People',eraId:'iron'};
 const male=new Set(['mountain_01','mountain_10','coastal_01','wo002_coastal','wo002_mountain']);
 for(let i=0;i<50;i++){
  const g={id:'gp-'+i,name:'Marcus Fabius',cultureId:'italic',portraitEra:'iron',role:'none'};
  const a=forgedPortraitFor(g,c).src;
  assert.ok(male.has(a.split('/').pop().replace('.webp','')));
  assert.equal(a,forgedPortraitFor({...g,role:'general'},c).src);
  assert.ok(existsSync(root+a.replace(/^\.\//,'')));
 }
 const female=forgedPortraitFor({name:'Julia Fabius',cultureId:'italic',portraitEra:'ancient'},c).src;
 assert.match(female,/coastal_09\.webp$/);
});
test('core UI uses only three army tabs, explicit menu and plain recruitment cost',()=>{
 const s=readFileSync(root+'src/ui/game_ui.js','utf8');
 assert.ok(s.includes("[['roster','Roster'],['orders','Orders'],['manage','Manage']]"));
 assert.ok(s.includes('id="imperial-settings" aria-label="Menu"'));
 assert.ok(s.includes('esc(plainCost(orderCost'));
 assert.ok(s.includes('data-rec-branch'));
});

test('Beta 03 exposes floating utilities, city navigation, and explicit destructive confirmation',()=>{
 const ui=readFileSync(root+'src/ui/game_ui.js','utf8');
 const session=readFileSync(root+'src/sim/session.js','utf8');
 assert.ok(ui.includes('imperial-menu-flyout'));
 assert.ok(ui.includes("navIcon('news')"));
 assert.ok(ui.includes('World history time-lapse'));
 assert.ok(ui.includes('phase3-city-card'));
 assert.ok(ui.includes('data-a="city-section"'));
 assert.ok(ui.includes('data-a="relieve-leader"'));
 assert.ok(ui.includes("o.type==='disband'"));
 assert.ok(ui.includes("this.confirmAction('Relieve officer?'"));
 assert.ok(!ui.includes('data-ltab="intel"'));
 assert.ok(session.includes("['assign_gp','assign_council','rename','create_front','set_front'"));
 assert.ok(session.includes('applyOrder(draft, order, {})'));
});

test('Beta 03 appointments, replacement, relief and city rename take effect without advancing a turn',async()=>{
 const {Session,previewWorld}=await import('../honor-of-empires/web/src/sim/session.js');
 const opts={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:'ancient',selectedNationId:null,people:'Woodland People',seed:4242};
 const pv=previewWorld(opts);
 const session=Session.newGame({settings:opts,people:opts.people,playerName:'Beta 03 Realm',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
 const pid=session.playerId,turn=session.state.turn,tid=session.state.civilizations[pid].capitalId;
 const [g1,g2]=Object.values(session.state.greatPeople).filter(g=>g.civId===pid&&g.alive&&g.role==='none');
 assert.ok(g1&&g2);
 assert.equal(session.order({type:'assign_gp',gpId:g1.id,role:'governor',targetId:tid}).accepted,true);
 assert.equal(session.state.territories[tid].governorId,g1.id);
 assert.equal(session.order({type:'assign_gp',gpId:g2.id,role:'governor',targetId:tid}).accepted,true);
 assert.equal(session.state.greatPeople[g1.id].role,'none');
 assert.equal(session.state.greatPeople[g1.id].assignment,null);
 assert.equal(session.order({type:'assign_gp',gpId:g2.id,role:'none'}).accepted,true);
 assert.equal(session.state.territories[tid].governorId,null);
 assert.equal(session.state.greatPeople[g2.id].role,'none');
 assert.equal(session.order({type:'rename',kind:'city',id:tid,name:'New Capital'}).accepted,true);
 assert.equal(session.state.cities[tid].name,'New Capital');
 assert.equal(session.state.turn,turn);
 assert.equal(session.pending.length,0);
});

test('Beta 04 menu, tech branch organization, HQ triage and victory rules',()=>{
 const ui=readFileSync(root+'src/ui/game_ui.js','utf8');
 const victory=readFileSync(root+'src/sim/victory.js','utf8');
 const map=readFileSync(root+'src/ui/map_view.js','utf8');
 assert.ok(ui.includes('phase4-folder-tabs'));
 assert.ok(ui.includes('id="imperial-era-map"'));
 assert.ok(ui.includes('id="imperial-victory"'));
 assert.ok(ui.includes('NOT READY'));
 assert.ok(!ui.includes('VICTORY PATHS · GRADE'));
 assert.ok(!ui.includes('READY TO RESEARCH <small>'));
 assert.ok(!victory.includes('minPeacefulTurns'));
 assert.ok(!victory.includes('state.turn > 5'));
 assert.ok(!victory.includes('state.turn > 10'));
 assert.ok(map.includes('z>=1.65'));
});
