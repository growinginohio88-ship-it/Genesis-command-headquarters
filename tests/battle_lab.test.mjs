
import test from 'node:test';
import assert from 'node:assert/strict';
import {ERAS,ERA_BY_ID,TECH_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {createBattleLab,stepBattleLab,fullTech,domainAvailable,DOMAINS} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
for(const era of ERAS)for(const domain of DOMAINS.filter(d=>domainAvailable(era.id,d)))test(era.id+' '+domain,()=>{
 const lab=createBattleLab({era:era.id,domain,seed:104});
 assert.equal(Object.keys(lab.state.civilizations).length,2);
 for(const R of Object.values(lab.state.research)){assert.deepEqual(R.known,fullTech(era.id));assert.ok(R.known.every(id=>ERA_BY_ID[TECH_BY_ID[id].era].index<=era.index));}
 stepBattleLab(lab);
 assert.equal(lab.state.turn,1);
 if(['land','naval','trench'].includes(domain))assert.ok(lab.state.activeEngagements[lab.key]?.rounds===1||lab.state.battleReports.length>0);
 if(domain==='air')assert.ok(lab.state.airBattleReports.length>0,'air contact required');
 if(domain==='orbital')assert.ok(lab.state.orbitalBattleReports.length>0,'orbital report required');
 if(domain==='siege')assert.ok(lab.state.cities[lab.target].siege||lab.state.battleReports.length);
});

import {blueRedReport} from '../honor-of-empires/web/src/lab/battle_lab_results.js';
test('air report aligns Blue and Red by actual owner',()=>{
 const r=blueRedReport({attackerId:'red',defenderId:'blue',attackerPower:10,defenderPower:20,attackerLost:8,defenderLost:2},'blue');
 assert.equal(r.attackerId,'blue');assert.equal(r.attackerPower,20);assert.equal(r.attackerLost,2);
});
for(const [era,domain] of [['industrial','air'],['modern','air'],['future','air'],['future','orbital']])test(domain+' '+era+' resolves within operation window and preserves actual losses',()=>{
 const lab=createBattleLab({era,domain,seed:104});
 const max=domain==='air'?6:8;
 for(let n=0;n<max&&!lab.outcome;n++)stepBattleLab(lab);
 assert.ok(lab.outcome);assert.ok(lab.state.turn<=max);
 assert.equal(lab.roundHistory.length,lab.state.turn);
 for(const h of lab.roundHistory)for(const side of ['blue','red']){
  assert.ok(Number.isFinite(h.losses[side].round));assert.ok(h.losses[side].round>=0);
  assert.ok(h.losses[side].total>=h.losses[side].round);
 }
 const turn=lab.state.turn;stepBattleLab(lab);assert.equal(lab.state.turn,turn);
});

test('bomber-only air operations terminate without invented fighter victory',()=>{
 const lab=createBattleLab({era:'modern',domain:'air',attacker:{strategic_bomber:2},defender:{strategic_bomber:2}});
 stepBattleLab(lab);assert.ok(lab.outcome);assert.equal(lab.outcome.winnerId,null);
});
test('orbital operational end never deletes surviving forces just to declare completion',()=>{
 const lab=createBattleLab({era:'future',domain:'orbital',seed:104});
 for(let i=0;i<8&&!lab.outcome;i++)stepBattleLab(lab);
 assert.ok(lab.outcome);assert.ok(lab.roundHistory.at(-1).losses.blue.remaining+lab.roundHistory.at(-1).losses.red.remaining>0);
});

import {fieldOrders,renderOverheadField,maneuverKind} from '../honor-of-empires/web/src/lab/battle_overhead.js';
test('overhead previews only known orders and records both resolved commanders',()=>{
 const lab=createBattleLab({era:'industrial',domain:'land',seed:104});
 lab.state.armies['lab-blue'].tactic='flank';
 const planned=fieldOrders(lab);
 assert.equal(planned.blue.kind,'flank');assert.equal(planned.red.kind,'unknown');
 assert.match(renderOverheadField(lab),/data-kind="flank"/);
 stepBattleLab(lab);const resolved=fieldOrders(lab,{resolved:true});
 assert.equal(resolved.blue.tactic,'flank');assert.ok(resolved.red.confirmed);
 assert.match(renderOverheadField(lab,{resolved:true}),/LAST RESOLVED ORDERS/);
});
test('two legal tactics under the same seed change actual resolved combat strength',()=>{
 const a=createBattleLab({era:'industrial',domain:'land',seed:104}),b=createBattleLab({era:'industrial',domain:'land',seed:104});
 a.state.armies['lab-blue'].tactic='charge';b.state.armies['lab-blue'].tactic='flank';
 stepBattleLab(a);stepBattleLab(b);
 assert.notEqual(a.roundHistory[0].power.blue,b.roundHistory[0].power.blue);
 assert.equal(a.roundHistory[0].trace.attackerTactics[0],'charge');
 assert.equal(b.roundHistory[0].trace.attackerTactics[0],'flank');
});
test('every domain renders a real overhead field and orders',()=>{
 for(const [era,domain] of [['industrial','land'],['industrial','naval'],['industrial','trench'],['modern','air'],['future','orbital'],['industrial','siege']]){
  const lab=createBattleLab({era,domain});
  const h=renderOverheadField(lab);assert.match(h,/Overhead tactical schematic/);assert.match(h,/ov-formation blue/);assert.match(h,/ov-formation red/);
  stepBattleLab(lab);assert.match(renderOverheadField(lab,{resolved:true,animate:true}),/LAST RESOLVED ORDERS/);
 }
});

import {formationGroups} from '../honor-of-empires/web/src/lab/battle_overhead.js';
test('V5 display detachments preserve engine counts before and after',()=>{
 const lab=createBattleLab({era:'industrial',domain:'land',seed:104});stepBattleLab(lab);
 const row=lab.roundHistory[0];for(const side of ['blue','red']){
  const before=row.formations.before[side].units,after=row.formations.after[side].units;
  const groups=formationGroups(lab.initialFormations[side].units,before,after,lab.domain);
  for(const id of new Set([...Object.keys(before),...Object.keys(after)])){
   const g=groups.filter(x=>x.id===id);assert.equal(g.reduce((n,x)=>n+x.before,0),before[id]||0);assert.equal(g.reduce((n,x)=>n+x.after,0),after[id]||0);
  }
 }
 assert.match(renderOverheadField(lab,{mode:'regiments',resolved:true,animate:true}),/data-mode="regiments"/);
 assert.match(renderOverheadField(lab,{mode:'symbols',resolved:true}),/data-mode="symbols"/);
});

test('precision air sorties reduce actual aircraft and power without deleting entire healthy wings',()=>{
 const lab=createBattleLab({era:'industrial',domain:'air',seed:104});
 const start=lab.initialMetrics.blue.aircraft+lab.initialMetrics.red.aircraft;
 stepBattleLab(lab);const first=lab.roundHistory[0];assert.ok(first.losses.blue.round+first.losses.red.round>0);
 let last=start;for(let i=0;i<6&&!lab.outcome;i++){stepBattleLab(lab);const row=lab.roundHistory.at(-1),next=row.losses.blue.remaining+row.losses.red.remaining;assert.ok(next<=last);last=next;}
 assert.ok(lab.outcome);assert.ok(last<start);
 for(const h of lab.roundHistory){assert.equal(h.report.attackerLost,h.losses.blue.round);assert.equal(h.report.defenderLost,h.losses.red.round);}
});

test('WO031: independently fitted modern forces use real campaign combat strength and orbital presence',()=>{
 const settings={era:'modern',domain:'land',seed:31031,attacker:{main_battle_tank:6},defender:{main_battle_tank:6}};
 const standard=createBattleLab(settings);
 const improved=createBattleLab({...settings,attackerRefits:'all'});
 assert.ok(improved.state.civilizations[improved.playerId].modernization.includes('armor_radio'));
 assert.ok(improved.state.civilizations[improved.playerId].modernization.includes('orb_satellites'));
 assert.equal(improved.state.civilizations[improved.enemyId].modernization?.length||0,0);
 stepBattleLab(standard);stepBattleLab(improved);
 const a=standard.roundHistory.at(-1).trace,b=improved.roundHistory.at(-1).trace;
 assert.ok(a&&b);assert.ok(b.attackerStrength>a.attackerStrength);
 assert.ok(b.attackerOrbitalPower>0);assert.ok(b.attackerOrbit>1&&b.defenderOrbit<1);
});
test('WO031: the lab cannot fit later technology or skip refit prerequisites',()=>{
 const ancient=createBattleLab({era:'ancient',domain:'land',attackerRefits:'all'});
 assert.equal(ancient.state.civilizations[ancient.playerId].modernization?.length||0,0);
 assert.throws(()=>createBattleLab({era:'ancient',domain:'land',attackerRefits:['armor_radio']}),/unavailable/);
 assert.throws(()=>createBattleLab({era:'modern',domain:'land',attackerRefits:['armor_sloped']}),/unavailable/);
});
