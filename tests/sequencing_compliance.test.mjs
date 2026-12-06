/**
 * CODE-WO-021 — Production comparator regression.
 * Imports production orders.js and GameCore. CEO-SEQ-001 was decided by the CEO on 2026-12-05: orders in
 * the same step resolve defender first, then by the higher initiative (a nation's stability), then in each
 * nation's own order of submission. No chance is involved.
 */
import { strict as assert } from 'node:assert';
import { compareOrders, sequenceOrders, orderActsAgainstNation } from '../honor-of-empires/web/src/sim/orders.js';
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
await test('CEO-SEQ-001: defender first within each step', () => {
  const orders = [
    { civId:'A', expectedTurn:3, type:'army_move', stance:'attack', submittedSequence:1, orderId:'a-attack' },
    { civId:'B', expectedTurn:3, type:'army_move', stance:'defend', submittedSequence:1, orderId:'b-defend' },
    { civId:'A', expectedTurn:3, type:'diplomacy', action:'declare_war', submittedSequence:2, orderId:'a-war' },
    { civId:'B', expectedTurn:3, type:'diplomacy', action:'propose_alliance', submittedSequence:2, orderId:'b-ally' },
    { civId:'A', expectedTurn:3, type:'covert_op', submittedSequence:3, orderId:'a-spy' },
  ];
  orders.sort(compareOrders);
  assert.deepEqual(orders.map(o => o.orderId), ['b-ally','a-war','a-spy','b-defend','a-attack']);
  assert.equal(orderActsAgainstNation({ type:'army_move', stance:'raid' }), true);
  assert.equal(orderActsAgainstNation({ type:'army_move', stance:'move' }), false);
  assert.equal(orderActsAgainstNation({ type:'recruit' }), false);
});
await test('CEO-SEQ-001: the higher initiative goes first, and each nation keeps its own order', () => {
  const initiative = { Rome: 55, Carthage: 80, Egypt: 80 };
  const orders = [
    { civId:'Rome', expectedTurn:5, type:'settle', submittedSequence:1, orderId:'r1' },
    { civId:'Carthage', expectedTurn:5, type:'settle', submittedSequence:2, orderId:'c2' },
    { civId:'Egypt', expectedTurn:5, type:'settle', submittedSequence:1, orderId:'e1' },
    { civId:'Carthage', expectedTurn:5, type:'settle', submittedSequence:1, orderId:'c1' },
    { civId:'Rome', expectedTurn:5, type:'diplomacy', action:'denounce', submittedSequence:2, orderId:'r-denounce' },
  ];
  const sequenced = sequenceOrders({}, orders, (_, civId) => initiative[civId]);
  // Diplomacy is an earlier step; then the settlers: Carthage and Egypt (80) before Rome (55), the tie
  // between Carthage and Egypt broken by their fixed ids, and Carthage's own orders kept in its order.
  assert.deepEqual(sequenced.map(o => o.orderId), ['r-denounce','c1','c2','e1','r1']);
  assert.deepEqual(orders.map(o => o.orderId), ['r1','c2','e1','c1','r-denounce'], 'the input list is not reordered in place');
  const again = sequenceOrders({}, structuredClone(orders).reverse(), (_, civId) => initiative[civId]);
  assert.deepEqual(again.map(o => o.orderId), sequenced.map(o => o.orderId), 'the result never depends on arrival order');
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
