import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {advanceSelectedEngagement,createSystems} from '../../honor-of-empires/web/src/sim/systems.js';
import {GameCore} from '../../honor-of-empires/web/src/core/game_core_shell.js';
import {Session} from '../../honor-of-empires/web/src/sim/session.js';
import {compareOrders} from '../../honor-of-empires/web/src/sim/orders.js';

// Isolated fixture uses real campaign-state schema and real production resolver,
// not stepBattleLab. Separate live campaign/browser acceptance remains required.
for(const domain of ['land','naval','trench'])test(domain+' selected rounds do not advance the campaign',()=>{
  const lab=createBattleLab({era:'industrial',domain,seed:214});
  const s=lab.state;
  const e=s.activeEngagements[lab.key];
  const unrelated={...structuredClone(s.armies['lab-blue']),id:'unrelated-test-army',generalId:null,territoryId:lab.home};
  s.armies[unrelated.id]=unrelated;
  const before=structuredClone({turn:s.turn,calendar:s.calendar,research:s.research,production:s.production,army:unrelated});
  const first=advanceSelectedEngagement(s,lab.playerId,lab.key,0);
  assert.equal(first.ok,true,first.reason);
  assert.equal(first.round,1);
  assert.equal(s.turn,before.turn);
  assert.deepEqual(s.calendar,before.calendar);
  assert.deepEqual(s.research,before.research);
  assert.deepEqual(s.production,before.production);
  assert.deepEqual(s.armies[unrelated.id],before.army);
  const staleBefore=structuredClone(s);
  assert.equal(advanceSelectedEngagement(s,lab.playerId,lab.key,0).ok,false);
  assert.deepEqual(s,staleBefore);
  if(!first.resolved){
    const second=advanceSelectedEngagement(s,lab.playerId,lab.key,1);
    assert.equal(second.ok,true,second.reason);
    assert.equal(second.round,2);
    assert.equal(s.turn,before.turn);
    assert.deepEqual(s.calendar,before.calendar);
  }
});
test('opponent cannot advance player engagement through the command API',()=>{
  const lab=createBattleLab({era:'industrial',domain:'land',seed:214});
  const before=structuredClone(lab.state);
  assert.equal(advanceSelectedEngagement(lab.state,lab.enemyId,lab.key,0).ok,false);
  assert.deepEqual(lab.state,before);
});
test('session transaction preserves world turn and queued orders',()=>{
  const lab=createBattleLab({era:'industrial',domain:'land',seed:214});
  const session=new Session(new GameCore({initialState:lab.state,systems:createSystems(),compareOrders}));
  const turn=session.state.turn,calendar=structuredClone(session.state.calendar),pending=structuredClone(session.pending);
  const result=session.advanceEngagementRound(lab.key,0);
  assert.equal(result.ok,true,result.reason);
  assert.equal(result.round,1);
  assert.equal(session.state.turn,turn);
  assert.deepEqual(session.state.calendar,calendar);
  assert.deepEqual(session.pending,pending);
});
