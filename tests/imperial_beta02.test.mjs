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
 assert.ok(s.includes('esc(plainCost(batchC))'));
 assert.ok(s.includes('data-recruit-slider'));
 assert.ok(s.includes('phase5-recruit-tabs'));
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

test('Beta 05: unit branches, support size, obsolete validation and first-turn constitution',async()=>{
 const {Session,previewWorld}=await import('../honor-of-empires/web/src/sim/session.js');
 const {UNIT_BY_ID}=await import('../honor-of-empires/web/src/data/rules.js');
 const {unitManpower,menPerUnit,modernUnitTarget,unitObsolete,availableUnits,supportOf}=await import('../honor-of-empires/web/src/sim/effects.js');
 const {validateOrder}=await import('../honor-of-empires/web/src/sim/orders.js');
 const opts={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:'ancient',selectedNationId:null,people:'Woodland People',seed:4242};
 const pv=previewWorld(opts),session=Session.newGame({settings:opts,people:opts.people,playerName:'Beta 05 Realm',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
 const pid=session.playerId,tid=session.state.civilizations[pid].capitalId;
 const snapshot=structuredClone(session.state);snapshot.research[pid].known.push('iron_working');
 // The cultural special case is allowed; a standard club formation has an unlocked later generation.
 assert.ok(modernUnitTarget(snapshot,pid,'clubmen'));
 if(unitObsolete(snapshot,pid,'clubmen')){
  assert.ok(!availableUnits(snapshot,pid).some(u=>u.id==='clubmen'));
  assert.match(validateOrder({type:'recruit',civId:pid,territoryId:tid,unitId:'clubmen',count:1,orderId:'probe',expectedTurn:0},snapshot,[]),/Obsolete/);
 }
 assert.equal(unitManpower('rifle_division')*1000,menPerUnit('rifle_division'));
 assert.ok(menPerUnit('tribal_healers')<menPerUnit('clubmen'));
 assert.equal(supportOf({tribal_healers:1}).casualtyPct,0);
 assert.ok(supportOf({clubmen:4,tribal_healers:1}).casualtyPct<0);
 const gov=session.state.civilizations[pid].government==='chiefdom'?'tribal_despotism':'chiefdom';
 const influence=session.state.resources[pid].influence;
 assert.equal(session.order({type:'set_government',govId:gov}).accepted,true);
 assert.equal(session.state.civilizations[pid].government,gov);
 assert.equal(session.state.resources[pid].influence,influence);
 assert.equal(session.state.turn,0);
 assert.equal(session.pending.length,0);
});
