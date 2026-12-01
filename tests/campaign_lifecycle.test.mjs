/**
 * CODE-WO-023 — Phase 1 campaign and order-lifecycle regression coverage.
 * Uses production world generation, Session, GameCore, and compareOrders.
 */
import { strict as assert } from 'node:assert';
import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { GameCore, createCampaignState } from '../honor-of-empires/web/src/core/game_core_shell.js';
import { compareOrders } from '../honor-of-empires/web/src/sim/orders.js';

let passed=0, failed=0;
async function test(name,fn) {
  try { await fn(); console.log('  PASS  '+name); passed++; }
  catch(e) { console.error('  FAIL  '+name+'\n         '+(e.stack||e.message)); failed++; }
}
function settings(eraId,seed) {
  return {
    difficulty:'Classic', aiDensity:'Low', aiMix:'Balanced Mix',
    naturalDisasters:true, wondersEnabled:true, pace:'Standard',
    eventsMode:'Standard', startingResources:'Standard',
    customCapitalName:'', customColorHex:'', customFlagMotif:'',
    customTraits:[], startEra:eraId, selectedNationId:null,
    people:'Woodland People', seed,
  };
}
console.log('=== CODE-WO-023 Campaign and Order Lifecycle ===\n');

await test('New campaigns initialize correctly in every supported starting era',()=>{
  assert.ok(ERAS.length>=8,'expected all supported campaign eras');
  for (const [index,era] of ERAS.entries()) {
    const opts=settings(era.id,20261210+index);
    const preview=previewWorld(opts);
    assert.ok(preview.eligible.length>0,era.id+' has no eligible player start');
    const session=Session.newGame({
      settings:opts, people:opts.people, playerName:'Era Regression Realm',
      homelandId:preview.eligible[0], seed:preview.seed, world:preview.world,
    });
    const state=session.state;
    assert.equal(state.turn,0,era.id+' must begin paused at turn zero');
    assert.equal(state.meta.lastCommittedTurn,0);
    assert.equal(state.calendar.eraId,era.id);
    assert.equal(state.meta.settings.startEra,era.id);
    assert.ok(state.civilizations[state.playerCivilizationId]);
    assert.equal(Object.keys(state.territories).length,807);
    assert.ok(state.civilizations[state.playerCivilizationId].capitalId);
    assert.ok(state.cities[state.civilizations[state.playerCivilizationId].capitalId]);
    console.log('    ERA '+era.id+': eligible='+preview.eligible.length+', nations='+Object.keys(state.civilizations).length);
  }
});

await test('Order dispatch, duplicate rejection, cancellation, stale-turn rejection, and diagnostics',async()=>{
  const initialState=createCampaignState({campaignId:'wo023-order-lifecycle'});
  const resolved=[];
  const core=new GameCore({
    initialState, compareOrders,
    systems:{resolveOrders:(_working,orders)=>{resolved.push(...orders.map(o=>o.orderId));}},
  });
  const first=core.dispatchOrder({orderId:'order-first',expectedTurn:0,civId:'civ-a',type:'rename'});
  assert.equal(first.accepted,true,first.reason);
  const duplicate=core.dispatchOrder({orderId:'order-first',expectedTurn:0,civId:'civ-a',type:'rename'});
  assert.equal(duplicate.accepted,false);
  assert.match(duplicate.reason,/Duplicate/);
  const cancelled=core.dispatchOrder({orderId:'order-cancel',expectedTurn:0,civId:'civ-a',type:'rename'});
  assert.equal(cancelled.accepted,true);
  assert.equal(core.cancelOrder('order-cancel').cancelled,true);
  assert.equal(core.cancelOrder('order-cancel').cancelled,false);
  const stale=core.dispatchOrder({orderId:'order-stale',expectedTurn:-1,civId:'civ-a',type:'rename'});
  assert.equal(stale.accepted,false);
  assert.match(stale.reason,/expectedTurn/);
  assert.equal(core.getSnapshot().pendingOrders.length,1);
  const result=await core.advanceTurn();
  assert.equal(result.advanced,true,result.reason);
  assert.equal(result.turn,1);
  assert.equal(core.getSnapshot().state.meta.lastCommittedTurn,1);
  assert.deepEqual(resolved,['order-first']);
  const staleAfterCommit=core.dispatchOrder({orderId:'order-after-turn',expectedTurn:0,civId:'civ-a',type:'rename'});
  assert.equal(staleAfterCommit.accepted,false);
  assert.match(staleAfterCommit.reason,/expectedTurn/);
  assert.ok(core.getDiagnostics().length>=4);
  assert.equal(Object.hasOwn(core.getSnapshot().state,'diagnostics'),false);
});

console.log('\n'+passed+' passed, '+failed+' failed');
process.exit(failed?1:0);
