import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab,stepBattleLab} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {createSystems,setSelectedSiegeAssault} from '../../honor-of-empires/web/src/sim/systems.js';
import {GameCore} from '../../honor-of-empires/web/src/core/game_core_shell.js';
import {Session} from '../../honor-of-empires/web/src/sim/session.js';
import {compareOrders} from '../../honor-of-empires/web/src/sim/orders.js';
for(const [era,domain] of [['industrial','land'],['medieval','siege'],['industrial','air'],['future','orbital']]){
 test(domain+' multi-army queued order prevents immediate combat mutation',()=>{
  const lab=createBattleLab({era,domain,seed:214}),s=lab.state;
  let report=null;
  if(domain==='air'||domain==='orbital'){stepBattleLab(lab);s.meta.lastCommittedTurn=s.turn;report=(domain==='air'?s.airBattleReports:s.orbitalBattleReports).at(-1);}
  if(domain==='siege')s.cities[lab.target].siege={by:lab.playerId,turns:0,walled:true};
  const session=new Session(new GameCore({initialState:s,systems:createSystems(),compareOrders}));
  // Inject a queue view for this guard unit test; order validators are separately tested.
  Object.defineProperty(session,'pending',{get:()=>[{type:'create_front',armyIds:['lab-blue']}]});
  const before=structuredClone(session.state);
  const r=report?session.advanceDomainRound(domain,report):domain==='siege'?session.advanceSiegeRound(lab.target,lab.playerId,0):session.advanceEngagementRound(lab.key,0);
  assert.equal(r.ok,false);assert.match(r.reason,/queued/);
  assert.deepEqual(session.state,before);
 });
}
test('direct siege assault reserves the next siege round for the player',()=>{
 const lab=createBattleLab({era:'medieval',domain:'siege',seed:214}),s=lab.state;
 s.cities[lab.target].siege={by:lab.playerId,turns:0,walled:true};
 const r=setSelectedSiegeAssault(s,lab.playerId,lab.target,'lab-blue',lab.playerId,0,[]);
 assert.equal(r.ok,true,r.reason);assert.equal(s.cities[lab.target].siege.manualRounds,true);assert.equal(s.turn,0);
});
