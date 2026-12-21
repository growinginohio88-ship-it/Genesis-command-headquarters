import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleLab, stepBattleLab } from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import { advanceSelectedSiege, setSelectedSiegeAssault } from '../../honor-of-empires/web/src/sim/systems.js';

function fixture() {
  const lab=createBattleLab({era:'medieval',domain:'siege',seed:214});
  const s=lab.state,tid=lab.target,city=s.cities[tid];
  // The lab starts with real siege armies and city data. Establish the same
  // active siege metadata the production resolver creates.
  city.siege={by:lab.playerId,turns:0,walled:true};
  city.wallHp=100;
  city.foodStore=100;
  return {lab,s,tid,city};
}

test('selected siege round leaves world time, research and unrelated armies unchanged',()=>{
  const {lab,s,tid,city}=fixture();
  const unrelated={...structuredClone(s.armies['lab-blue']),id:'unrelated-siege-test',generalId:null,territoryId:lab.home};
  s.armies[unrelated.id]=unrelated;
  const before=structuredClone({turn:s.turn,calendar:s.calendar,research:s.research,army:unrelated,wall:city.wallHp,food:city.foodStore});
  const result=advanceSelectedSiege(s,lab.playerId,tid,lab.playerId,0);
  assert.equal(result.ok,true,result.reason);
  assert.equal(result.round,1);
  assert.equal(s.turn,before.turn);
  assert.deepEqual(s.calendar,before.calendar);
  assert.deepEqual(s.research,before.research);
  assert.deepEqual(s.armies[unrelated.id],before.army);
  if(!result.resolved){
    assert.ok(city.wallHp<before.wall);
    assert.ok(city.foodStore<before.food);
    const stale=structuredClone(s);
    assert.equal(advanceSelectedSiege(s,lab.playerId,tid,lab.playerId,0).ok,false);
    assert.deepEqual(s,stale);
    const second=advanceSelectedSiege(s,lab.playerId,tid,lab.playerId,1);
    assert.equal(second.ok,true,second.reason);
    assert.equal(second.round,2);
    assert.equal(s.turn,before.turn);
  }
});
test('siege assault is an immediate validated order, not a world turn',()=>{
  const {lab,s,tid}=fixture();
  const turn=s.turn;
  const result=setSelectedSiegeAssault(s,lab.playerId,tid,'lab-blue',lab.playerId,0,[]);
  assert.equal(result.ok,true,result.reason);
  assert.equal(s.armies['lab-blue'].order.assault,true);
  assert.equal(s.turn,turn);
  const round=advanceSelectedSiege(s,lab.playerId,tid,lab.playerId,0);
  assert.equal(round.ok,true,round.reason);
  assert.equal(s.turn,turn);
  assert.ok(round.reportId);
});
test('a non-player siege request does not mutate the state',()=>{
  const {lab,s,tid}=fixture();
  const before=structuredClone(s);
  assert.equal(advanceSelectedSiege(s,lab.enemyId,tid,lab.playerId,0).ok,false);
  assert.deepEqual(s,before);
});
