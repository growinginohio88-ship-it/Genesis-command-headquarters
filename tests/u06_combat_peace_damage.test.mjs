import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import {fightBattleRound,createSystems,advanceSiege,orderContext,makePeace,capture} from '../honor-of-empires/web/src/sim/systems.js';
import {strikeTarget,forecastStrikeDamage} from '../honor-of-empires/web/src/sim/bombardment.js';
import {strikeSnapshot,strikeDamage,damageText} from '../honor-of-empires/web/src/sim/strike_damage.js';
import {phaseCost,payPhaseCost,phasePower} from '../honor-of-empires/web/src/sim/combat_cost.js';
import {evaluatePeaceDeal,executePeaceDeal,peaceBudget} from '../honor-of-empires/web/src/sim/peace.js';
import {countArmiesMen} from '../honor-of-empires/web/src/sim/battle_reports.js';
const pair=(a,b)=>[a,b].sort().join('|');
for(const mode of ['long','short'])for(const domain of ['land','naval'])test(`${mode} ${domain}: a manual and automatic phase have identical losses and expense on the same seed`,()=>{
 const l=createBattleLab({era:'medieval',domain,seed:104,attacker:domain==='land'?{men_at_arms:30}:{galley:30},defender:domain==='land'?{men_at_arms:30}:{galley:30}}),a=l.state; a.settings.gameLength=mode;a.turn=1;a.civilizations[l.enemyId].isPlayer=true;
 const b=structuredClone(a),pid=l.playerId,foe=l.enemyId;const e=a.activeEngagements[l.key],other=b.activeEngagements[l.key];
 assert.ok(fightBattleRound(a,pid,l.key).ok);createSystems().militaryUpdates(b);
 assert.equal(e.rounds,1);assert.equal(other.rounds,1);assert.deepEqual(e.combatCosts,other.combatCosts);assert.deepEqual(e.casualtyLedger,other.casualtyLedger);
 assert.equal(a.turn,1);assert.equal(b.turn,1);const cost=structuredClone(e.combatCosts);createSystems().militaryUpdates(a);assert.deepEqual(e.combatCosts,cost);assert.equal(e.rounds,1);
 assert.ok(e.casualtyLedger.attacker+e.casualtyLedger.defender>0);assert.ok(e.combatCosts[pid].gold>0);assert.ok(e.combatCosts[foe].gold>0);
});
test('local shortage consumes available supplies only, preserves unrelated stock, and reduces power',()=>{
 const l=createBattleLab({era:'modern',domain:'land'}),s=l.state,id=l.playerId;const required=phaseCost([s.armies['lab-blue']]);assert.ok(required.gold>0);s.resources[id].gold=required.gold/2;const other=s.resources[id].wood;
 const estimate=phasePower(s,id,required),bill=payPhaseCost(s,id,required);assert.equal(bill.power,estimate);assert.ok(bill.power<1);assert.equal(s.resources[id].gold,0);assert.equal(bill.paid.gold,required.gold/2);assert.equal(s.resources[id].wood,other);
});
test('bombardment forecast is pure and actual impact names measured losses and damage without a damage percentage',()=>{
 const l=createBattleLab({era:'modern',domain:'land',seed:3}),s=l.state,me=l.playerId,foe=l.enemyId,t=l.target,a=s.armies['lab-blue'],d=s.armies['lab-red'];a.territoryId=l.home;a.units={sp_howitzer:20};a.hp={};d.units={mech_infantry:20};d.hp={};Object.assign(s.cities[t],{walls:2,wallHp:100,garrison:{mech_infantry:20},damage:0});s.territories[t].fieldWorks={aa_nest:1};
 const src={kind:'guns',id:a.id},frozen=JSON.stringify(s),prediction=forecastStrikeDamage(s,me,src,t);assert.equal(JSON.stringify(s),frozen);const before=strikeSnapshot(s,t,foe),r=strikeTarget(s,me,src,t);assert.ok(r.ok,r.reason);const actual=strikeDamage(before,strikeSnapshot(s,t,foe));assert.deepEqual(r.damage,actual);assert.deepEqual(prediction,actual);assert.deepEqual(s.bombardFire.at(-1).damage,actual);assert.ok(actual.troopsLost+actual.garrisonLost>0);assert.ok(actual.wallDamage>0);assert.match(r.summary,/troops lost/);assert.doesNotMatch(r.summary,/%/);console.log('Measured bombardment:',damageText(actual));
});
test('city surrender captures living garrison without fictitious deaths or another campaign turn',()=>{
 const l=createBattleLab({era:'medieval',domain:'siege',seed:104}),s=l.state,t=l.target,me=l.playerId,foe=l.enemyId;const city=s.cities[t];city.siege={by:me,turns:1,walled:true};city.foodStore=.01;city.wallHp=100;const men=countArmiesMen([{units:city.garrison,hp:{}}]);const turn=s.turn;const r=advanceSiege(s,me,t);assert.ok(r.ok,r.reason);assert.ok(r.over&&r.taken);assert.equal(s.turn,turn);const report=s.battleReports.at(-1);assert.equal(report.def.killed,0);assert.equal(report.def.captured,men);assert.equal(s.civilizations[foe].stats.kiaSuffered,0);assert.equal(advanceSiege(s,me,t).ok,false);
});
test('peace demands have the same budget for AI and player; consent cannot authorize stale or excessive demands',()=>{
 const l=createBattleLab({era:'medieval',domain:'land'}),s=l.state,a=l.playerId,b=l.enemyId,k=pair(a,b),rel=s.diplomacy[k];s.turn=12;rel.since=1;rel.warScore={[a]:100,[b]:0};const deal={annex:[l.target]};const first=evaluatePeaceDeal(s,a,b,deal);assert.equal(first.willAccept,true);s.civilizations[a].isPlayer=false;s.civilizations[b].isPlayer=true;assert.deepEqual(evaluatePeaceDeal(s,a,b,deal),first);rel.warScore={[a]:0,[b]:0};const stale=executePeaceDeal(s,a,b,deal,makePeace,()=>{},capture,{agreed:true});assert.equal(stale.ok,false);assert.equal(s.territories[l.target].owner,b);rel.warScore={[a]:100,[b]:0};const result=executePeaceDeal(s,a,b,deal,makePeace,()=>{},capture,{agreed:true});assert.ok(result.ok,result.reason);assert.equal(s.territories[l.target].owner,a);
});
