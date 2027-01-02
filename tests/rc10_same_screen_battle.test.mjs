import test from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, TACTICS } from '../honor-of-empires/web/src/data/rules.js';
import { createBattleLab,DOMAINS,domainAvailable,stepBattleLab } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { tacticEligibility,tacticsFor } from '../honor-of-empires/web/src/sim/tactics.js';
import { fightBattleRound,tacticOf } from '../honor-of-empires/web/src/sim/systems.js';
import { campaignBattleView,renderCampaignBattle } from '../honor-of-empires/web/src/ui/campaign_battle_view.js';
import { combatFormationOptions,combatPlanOptions,nextDomainOrderPicture } from '../honor-of-empires/web/src/ui/battle_options.js';
import { setArmyBattlePlan } from '../honor-of-empires/web/src/sim/war_depth.js';
import { setEngagementControl } from '../honor-of-empires/web/src/sim/battle_command.js';
import { fieldOrders } from '../honor-of-empires/web/src/lab/battle_overhead.js';
import { setAirMission,AIR_MISSIONS } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { setGalacticDoctrine,GALACTIC_DOCTRINES } from '../honor-of-empires/web/src/sim/galactic_war.js';
for(const {id:era} of ERAS)for(const domain of DOMAINS.filter(d=>domainAvailable(era,d)))test('RC10 '+era+' '+domain+' domain controls and phase invariants',()=>{
 const lab=createBattleLab({era,domain,seed:104}),s=lab.state,a=s.armies['lab-blue'],turn=s.turn,calendar=JSON.stringify(s.calendar),pid=lab.playerId;
 if(['land','naval','trench'].includes(domain)){
  const e=s.activeEngagements[lab.key],d=s.armies['lab-red'],phase=e.rounds;
  const eligible=tacticsFor(s,a).filter(([id])=>tacticEligibility(s,a,id,{defending:false})===true);
  const html=combatFormationOptions(s,a,{defending:false});
  for(const [id] of eligible)assert.ok(html.includes('data-tactic="'+id+'"'));
  const view=()=>campaignBattleView(s,e,[a],[d],pid);
  const initial=JSON.stringify(e.log||[]),before=JSON.stringify(a.units);
  for(const [id] of eligible.slice(0,3)){
   a.auto=true;a.battleControl='command';a.tactic=id;delete a.battlePlan;
   assert.equal(tacticOf(s,a,a.units,{defending:false}),id);
   assert.equal(fieldOrders(view().lab,{resolved:false}).blue.tactic,id);
   assert.match(renderCampaignBattle(view(),{resolved:false,mode:'symbols'}),/data-mode="symbols"/);
   assert.equal(JSON.stringify(a.units),before);assert.equal(e.rounds,phase);assert.equal(s.turn,turn);assert.equal(JSON.stringify(e.log||[]),initial);
  }
  assert.equal(setEngagementControl(s,pid,lab.key,'delegate').ok,true);assert.equal(setEngagementControl(s,pid,lab.key,'command').ok,true);
  if(domain==='naval')assert.doesNotMatch(combatPlanOptions(s,a),/data-engage-plan/);
  else{assert.match(combatPlanOptions(s,a),/data-engage-plan/);assert.equal(setArmyBattlePlan(s,pid,a.id,'standard').ok,true);}
  const clone=JSON.parse(JSON.stringify(s));assert.equal(clone.armies[a.id].tactic,a.tactic);assert.equal(clone.activeEngagements[lab.key].rounds,phase);
  assert.equal(s.turn,turn);assert.equal(JSON.stringify(s.calendar),calendar);
  const r=fightBattleRound(s,pid,lab.key);assert.equal(r.ok,true,r.reason);assert.equal(s.turn,turn);assert.equal(JSON.stringify(s.calendar),calendar);
 }else if(domain==='air'||domain==='orbital'){
  stepBattleLab(lab);const t=s.turn,report=domain==='air'?s.airBattleReports:s.orbitalBattleReports,history=JSON.stringify(report);
  const defs=domain==='air'?AIR_MISSIONS:GALACTIC_DOCTRINES,fn=domain==='air'?setAirMission:setGalacticDoctrine;
  for(const [id,x] of Object.entries(defs)){const r=fn(s,pid,id);if(r.ok)assert.ok(nextDomainOrderPicture(domain,id,x.name).includes(x.name));}
  assert.equal(JSON.stringify(report),history);assert.equal(s.turn,t);
 }else{stepBattleLab(lab);assert.ok(s.cities[lab.target].siege||s.battleReports.length);}
});

import {createSaveEnvelope} from '../honor-of-empires/web/src/core/game_core_shell.js';
import {Session} from '../honor-of-empires/web/src/sim/session.js';
test('RC10 actual save envelope and Session restore preserve selected formation, plan and ongoing engagement',()=>{
 const lab=createBattleLab({era:'modern',domain:'land',seed:104}),s=lab.state,a=s.armies['lab-blue'],pid=lab.playerId;
 const id=tacticsFor(s,a).find(([id])=>tacticEligibility(s,a,id,{defending:false})===true)?.[0];assert.ok(id);
 a.tactic=id;a.battleControl='command';a.battlePlan='standard';
 const phase=fightBattleRound(s,pid,lab.key);assert.equal(phase.ok,true,phase.reason);assert.ok(s.activeEngagements[lab.key]);
 const envelope=JSON.parse(JSON.stringify(createSaveEnvelope(s))),r=Session.fromEnvelope(envelope);assert.ok(r.session,r.error);
 const loaded=r.session.state;assert.equal(loaded.turn,s.turn);assert.deepEqual(loaded.calendar,s.calendar);assert.equal(loaded.armies[a.id].tactic,id);assert.equal(loaded.armies[a.id].battleControl,'command');assert.equal(loaded.armies[a.id].battlePlan,'standard');assert.equal(loaded.activeEngagements[lab.key].rounds,s.activeEngagements[lab.key].rounds);
});
