/**
 * CODE-WO-021 — Production comparator regression and fairness baseline.
 * Imports production orders.js and GameCore. CEO Decision 1 (2026-12-03)
 * explicitly retains the current comparator and submitted-order policy.
 */
import { strict as assert } from 'node:assert';
import { compareOrders } from '../honor-of-empires/web/src/sim/orders.js';
import { GameCore, createCampaignState } from '../honor-of-empires/web/src/core/game_core_shell.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { const r = fn(); if (r?.then) return r.then(() => { console.log('  PASS  ' + name); passed++; }).catch(e => { console.error('  FAIL  ' + name + '\n         ' + (e.stack || e.message)); failed++; }); console.log('  PASS  ' + name); passed++; }
  catch (e) { console.error('  FAIL  ' + name + '\n         ' + (e.stack || e.message)); failed++; }
}
console.log('=== CEO-SEQ-001 Production Sequencing Regression ===\n');

await test('Production comparator preserves phase precedence', () => {
  const orders = [
    { civId:'A', expectedTurn:0, type:'army_move', submittedSequence:1, orderId:'m' },
    { civId:'A', expectedTurn:0, type:'recruit', submittedSequence:1, orderId:'r' },
    { civId:'B', expectedTurn:0, type:'research', submittedSequence:1, orderId:'s' },
    { civId:'B', expectedTurn:0, type:'diplomacy', submittedSequence:1, orderId:'d' },
  ];
  orders.sort(compareOrders);
  assert.deepEqual(orders.map(o => o.type), ['diplomacy','research','recruit','army_move']);
});
await test('Production comparator is deterministic for independent order batches', () => {
  const source = [
    { civId:'Rome', expectedTurn:17, type:'recruit', submittedSequence:2, orderId:'r2' },
    { civId:'Carthage', expectedTurn:17, type:'recruit', submittedSequence:1, orderId:'c1' },
    { civId:'Rome', expectedTurn:17, type:'recruit', submittedSequence:1, orderId:'r1' },
    { civId:'Egypt', expectedTurn:17, type:'army_move', submittedSequence:1, orderId:'e1' },
  ];
  const a = structuredClone(source), b = structuredClone(source);
  a.sort(compareOrders); b.sort(compareOrders);
  assert.deepEqual(a,b);
  assert.deepEqual(a.filter(o => o.civId === 'Rome').map(o => o.orderId), ['r1','r2']);
});
await test('Current production fairness baseline is measured for 6/8/12/20 nations', () => {
  for (const n of [6,8,12,20]) {
    const ids = Array.from({length:n}, (_,i) => 'CIV-' + String(i+1).padStart(2,'0'));
    const counts = Object.fromEntries(ids.map(id => [id,0]));
    const turns = 200;
    for (let turn=0; turn<turns; turn++) {
      const orders = ids.map((civId,i) => ({ civId, expectedTurn:turn, type:'recruit', submittedSequence:i, orderId:turn + '-' + i }));
      orders.sort(compareOrders);
      counts[orders[0].civId]++;
    }
    assert.equal(Object.values(counts).reduce((a,b)=>a+b,0), turns);
    assert.equal(Object.keys(counts).length,n);
    const values=Object.values(counts);
    console.log('    FAIRNESS BASELINE n=' + n + ': min=' + Math.min(...values) + ', max=' + Math.max(...values) + ', counts=' + values.join(','));
  }
  console.log('    POLICY HOLD: measurements are evidence for the CEO vote, not approval to change the comparator.');
});
await test('GameCore.advanceTurn resolves orders through the production comparator', async () => {
  const initialState=createCampaignState({campaignId:'wo021-production-e2e',playerCivilizationId:'P'});
  initialState.civilizations={
    P:{id:'P',alive:true,isTribe:false,isPlayer:true},
    A:{id:'A',alive:true,isTribe:false,isPlayer:false},
  };
  const resolved=[];
  const core=new GameCore({
    initialState, compareOrders,
    systems:{
      planAI:()=>[{orderId:'ai-move',expectedTurn:0,civId:'A',type:'army_move'}],
      resolveOrders:(_working,combined)=>{ resolved.push(...combined.map(o=>o.orderId)); return undefined; },
    },
  });
  assert.equal(core.dispatchOrder({orderId:'p-move',expectedTurn:0,civId:'P',type:'army_move'}).accepted,true);
  assert.equal(core.dispatchOrder({orderId:'p-recruit',expectedTurn:0,civId:'P',type:'recruit'}).accepted,true);
  assert.equal(core.dispatchOrder({orderId:'p-dip',expectedTurn:0,civId:'P',type:'diplomacy'}).accepted,true);
  const result=await core.advanceTurn();
  assert.equal(result.advanced,true,result.reason);
  assert.deepEqual(resolved.map(id=>id==='p-dip'?'diplomacy':id==='p-recruit'?'recruit':'army_move'),['diplomacy','recruit','army_move','army_move']);
});
console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
