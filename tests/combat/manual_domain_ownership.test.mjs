import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab,stepBattleLab} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {advanceSelectedDomainRound,advanceBattleLab,createSystems} from '../../honor-of-empires/web/src/sim/systems.js';
import {manualDomainOperation,visibleDomainReports,releaseDomainOperation,domainConflict} from '../../honor-of-empires/web/src/sim/domain_battle_control.js';
import {GameCore,createSaveEnvelope,validateSaveEnvelope} from '../../honor-of-empires/web/src/core/game_core_shell.js';
import {Session} from '../../honor-of-empires/web/src/sim/session.js';
import {compareOrders} from '../../honor-of-empires/web/src/sim/orders.js';

for(const [domain,era] of [['air','industrial'],['orbital','future']])test(domain+' manual command persists across world turns and report eviction',()=>{
  const lab=createBattleLab({era,domain,seed:214});
  stepBattleLab(lab);
  const s=lab.state,key=domain==='air'?'airBattleReports':'orbitalBattleReports';
  const first=structuredClone(s[key].at(-1));
  const r=advanceSelectedDomainRound(s,lab.playerId,domain,first);
  assert.equal(r.ok,true,r.reason);
  assert.ok(manualDomainOperation(s,domain,r.report));
  const turn=s.turn,calendar=structuredClone(s.calendar),count=s[key].length;
  advanceBattleLab(s,domain); // existing automatic combat stage on a later world turn
  assert.equal(s.turn,turn+1);
  assert.equal(s[key].length,count,'held operation must not auto-resolve');
  assert.ok(manualDomainOperation(s,domain,r.report));
  s[key]=[]; // bounded history may evict the report; command ownership must survive
  assert.deepEqual(visibleDomainReports(s,domain,lab.playerId)[0],r.report);
  const next=advanceSelectedDomainRound(s,lab.playerId,domain,r.report);
  assert.equal(next.ok,true,next.reason);
  assert.equal(next.round,r.round+1);
  assert.equal(s.turn,turn+1);
  assert.deepEqual(s.calendar,calendar);
  assert.ok(domainConflict(s,domain,{...next.report,defenderId:'third-nation'}));
  assert.equal(releaseDomainOperation(s,lab.playerId,domain,r.report).ok,false);
  const saved=validateSaveEnvelope(JSON.parse(JSON.stringify(createSaveEnvelope(s))));
  assert.equal(saved.valid,true,saved.reason);
  assert.ok(manualDomainOperation(saved.state,domain,next.report));
  assert.equal(releaseDomainOperation(s,lab.playerId,domain,next.report).ok,true);
  assert.equal(manualDomainOperation(s,domain,next.report),null);
  assert.equal(s.turn,turn+1);
});
