import test from 'node:test';
import assert from 'node:assert/strict';

import { Session } from '../honor-of-empires/web/src/sim/session.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { generateWorld, eligibleStarts } from '../honor-of-empires/web/src/sim/world.js';
import { ORDER_TYPES, orderCost, validateOrder, applyOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { executeCovertOp } from '../honor-of-empires/web/src/sim/espionage.js';
import { planAI } from '../honor-of-empires/web/src/sim/ai.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { hashString, pairKey } from '../honor-of-empires/web/src/sim/util.js';

function campaign(eraId = 'industrial', seed = 20261280) {
  const nation = ROSTER.find(n => n.era === eraId);
  const world = generateWorld({ seed, startEra: eraId, selectedNationId: nation.id, aiDensity: 'Low', difficulty: 'Classic' });
  const homelandId = eligibleStarts(world.owners, nation.people, nation.id)[0];
  return Session.newGame({
    settings: { seed, startEra: eraId, selectedNationId: nation.id, aiDensity: 'Low', difficulty: 'Classic' },
    people: nation.people, playerName: nation.name, homelandId, seed, world,
  });
}

test('ENG-016 covert operations are shared, legal, costed orders and charge exactly once', () => {
  assert.ok(ORDER_TYPES.includes('covert_op'));
  const state = structuredClone(campaign().state);
  const actor = Object.values(state.civilizations).find(c => c.alive && !c.isPlayer && !c.isTribe);
  const target = Object.values(state.civilizations).find(c => c.alive && c.id !== actor.id && !c.isTribe);
  assert.ok(actor && target);
  state.research[actor.id].known.push('statecraft');
  state.resources[actor.id].gold = 1000;
  state.resources[actor.id].influence = 100;
  const order = {
    type: 'covert_op', opId: 'recon', civId: actor.id, targetCivId: target.id,
    orderId: 'eng016-covert-1', expectedTurn: state.turn,
  };
  assert.equal(validateOrder(order, state, []), true);
  const cost = orderCost(state, order);
  const before = { ...state.resources[actor.id] };
  applyOrder(state, order, { covertOp: o => {
    const result = executeCovertOp(state, o.civId, o.targetCivId, o.opId, null, true);
    assert.equal(result.ok, true);
  } });
  assert.equal(state.resources[actor.id].gold, before.gold - cost.gold);
  assert.equal(state.resources[actor.id].influence, before.influence - cost.influence);

  state.espionageCooldown ??= {};
  state.espionageCooldown[`${actor.id}>${target.id}`] = state.turn;
  assert.match(validateOrder({ ...order, orderId: 'eng016-covert-2' }, state, []), /Already ran a covert operation/);
});

test('ENG-016 AI can emit legal covert operations and diplomatic gifts from one deterministic snapshot', () => {
  // Pick an AI civ that actually borders another living non-tribal civ. In a sparse random world there may be none,
  // so take the first seed that has one (the placement follows from the number of lands on the map).
  let state, ai, neighboursFor;
  for (let seed = 20261281; !ai && seed < 20261301; seed++) {
    state = structuredClone(campaign('industrial', seed).state);
    neighboursFor = civId => [...new Set(Object.values(state.territories)
      .filter(t => t.owner === civId)
      .flatMap(t => terr(t.id).adj.map(id => state.territories[id]?.owner)
        .filter(owner => owner && owner !== civId && state.civilizations[owner]?.alive && !state.civilizations[owner]?.isTribe)))];
    ai = Object.values(state.civilizations).filter(c => c.alive && !c.isPlayer && !c.isTribe).find(c => neighboursFor(c.id).length > 0);
  }
  assert.ok(ai, 'generated campaign needs an AI nation bordering a living diplomatic neighbour');
  const neighbours = neighboursFor(ai.id);
  state.research[ai.id].known.push('statecraft');
  state.resources[ai.id].gold = 10000;
  state.resources[ai.id].influence = 500;
  for (const other of neighbours) state.diplomacy[pairKey(ai.id, other)] = { status: 'peace', opinion: 0 };

  let selectedTurn = null;
  for (let turn = 1; turn < 10000; turn++) {
    const covertRoll = (hashString(`${ai.id}:${turn}:covert-operation`) % 1000) / 1000;
    const giftRoll = (hashString(`${ai.id}:${turn}:diplomatic-gift`) % 1000) / 1000;
    if (covertRoll < 0.22 && giftRoll < 0.12) { selectedTurn = turn; break; }
  }
  assert.ok(selectedTurn, 'find a deterministic turn for both diplomacy decisions');
  state.turn = selectedTurn;
  const orders = planAI(state, selectedTurn);
  const covert = orders.find(o => o.civId === ai.id && o.type === 'covert_op');
  const gift = orders.find(o => o.civId === ai.id && o.type === 'diplomacy' && o.action === 'gift_gold');
  assert.ok(covert, 'AI should submit a covert operation when Statecraft and funds are available');
  assert.ok(gift, 'AI should use a legal gold gift to repair a neighbour relationship');
  assert.equal(validateOrder(covert, state, orders.slice(0, orders.indexOf(covert))), true);
  assert.equal(validateOrder(gift, state, orders.slice(0, orders.indexOf(gift))), true);
});