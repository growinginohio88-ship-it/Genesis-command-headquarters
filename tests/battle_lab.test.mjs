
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
 const lab=createBattleLab({era:'industrial',domain:'air',attacker:{strategic_bomber:2},defender:{strategic_bomber:2}});
 stepBattleLab(lab);assert.ok(lab.outcome);assert.equal(lab.outcome.winnerId,null);
});
test('orbital operational end never deletes surviving forces just to declare completion',()=>{
 const lab=createBattleLab({era:'future',domain:'orbital',seed:104});
 for(let i=0;i<8&&!lab.outcome;i++)stepBattleLab(lab);
 assert.ok(lab.outcome);assert.ok(lab.roundHistory.at(-1).losses.blue.remaining+lab.roundHistory.at(-1).losses.red.remaining>0);
});
