import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleLab, stepBattleLab } from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import { advanceSelectedDomainRound } from '../../honor-of-empires/web/src/sim/systems.js';

for(const [domain,era] of [['air','industrial'],['orbital','future']]) {
  test(domain+' report-driven round leaves world time and unrelated ground units unchanged',()=>{
    const lab=createBattleLab({era,domain,seed:214});
    stepBattleLab(lab);
    const s=lab.state, key=domain==='air'?'airBattleReports':'orbitalBattleReports';
    const prior=structuredClone(s[key].at(-1));
    assert.ok(prior,'production resolver must generate the initial report');
    const unrelated={...structuredClone(s.armies['lab-blue']),id:'unrelated-ground-test',generalId:null,units:{militia:2},hp:{},xp:{},territoryId:lab.home};
    s.armies[unrelated.id]=unrelated;
    const before=structuredClone({turn:s.turn,calendar:s.calendar,research:s.research,production:s.production,army:unrelated});
    const result=advanceSelectedDomainRound(s,lab.playerId,domain,prior);
    assert.equal(result.ok,true,result.reason);
    assert.equal(result.round,(prior.round||1)+1);
    assert.equal(s.turn,before.turn);
    assert.deepEqual(s.calendar,before.calendar);
    assert.deepEqual(s.research,before.research);
    assert.deepEqual(s.production,before.production);
    assert.deepEqual(s.armies[unrelated.id],before.army);
    assert.equal(s[key].at(-1).manualRound,true);
    const frozen=structuredClone(s);
    assert.equal(advanceSelectedDomainRound(s,lab.playerId,domain,prior).ok,false);
    assert.deepEqual(s,frozen);
  });
}
