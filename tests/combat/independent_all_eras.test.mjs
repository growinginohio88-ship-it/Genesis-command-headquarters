import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab,stepBattleLab,domainAvailable,DOMAINS} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {createSystems} from '../../honor-of-empires/web/src/sim/systems.js';
import {GameCore,validateSaveEnvelope} from '../../honor-of-empires/web/src/core/game_core_shell.js';
import {Session} from '../../honor-of-empires/web/src/sim/session.js';
import {compareOrders} from '../../honor-of-empires/web/src/sim/orders.js';

// Explicit design matrix, independent of the implementation's availability predicate.
// All rows assume the player has researched every legal technology through that era.
const matrix={
 ancient:['land','naval','siege'],
 bronze:['land','naval','siege'],
 iron:['land','naval','siege'],
 medieval:['land','naval','siege'],
 renaissance:['land','naval','siege'],
 industrial:['land','naval','siege','air','trench'],
 modern:['land','naval','siege','air','trench'],
 future:['land','naval','siege','air','trench','orbital'],
};

test('all eight eras have the expected six-domain unlock schedule',()=>{
 for(const [era,allowed] of Object.entries(matrix)){
  for(const domain of DOMAINS)assert.equal(domainAvailable(era,domain),allowed.includes(domain),era+' '+domain);
 }
});

for(const [era,domains] of Object.entries(matrix))for(const domain of domains)test(era+' '+domain+' real session manual advancement',()=>{
 const lab=createBattleLab({era,domain,seed:214});
 const s=lab.state;
 let initialReport=null;
 if(domain==='air'||domain==='orbital'){
  stepBattleLab(lab);
  initialReport=structuredClone((domain==='air'?s.airBattleReports:s.orbitalBattleReports).at(-1));
  assert.ok(initialReport,'a real initial engagement is required');
  // The isolated fixture runs a military stage directly. Restore commit metadata
  // before treating the result as an actual committed Session, not as a new world turn.
  s.meta.lastCommittedTurn=s.turn;
 }else if(domain==='siege'){
  s.cities[lab.target].siege={by:lab.playerId,turns:0,walled:true};
  s.cities[lab.target].wallHp=100;
  s.cities[lab.target].foodStore=100;
 }
 const session=new Session(new GameCore({initialState:s,systems:createSystems(),compareOrders}));
 const before=structuredClone({turn:session.state.turn,calendar:session.state.calendar,research:session.state.research,pending:session.pending});
 const result=initialReport?session.advanceDomainRound(domain,initialReport):domain==='siege'?session.advanceSiegeRound(lab.target,lab.playerId,0):session.advanceEngagementRound(lab.key,0);
 assert.equal(result.ok,true,result.reason);
 assert.equal(result.round,initialReport?(initialReport.round||1)+1:1);
 assert.equal(session.state.turn,before.turn);
 assert.equal(session.state.meta.lastCommittedTurn,before.turn);
 assert.deepEqual(session.state.calendar,before.calendar);
 assert.deepEqual(session.state.research,before.research);
 assert.deepEqual(session.pending,before.pending);
 const save=validateSaveEnvelope(JSON.parse(JSON.stringify(session.envelope())));
 assert.equal(save.valid,true,save.reason);
 assert.equal(save.state.turn,before.turn);
});
