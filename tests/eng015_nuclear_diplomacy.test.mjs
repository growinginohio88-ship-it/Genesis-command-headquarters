import test from 'node:test';
import assert from 'node:assert/strict';

import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';

function diplomacyState(overrides = {}) {
  return {
    turn: 40,
    civilizations: {
      attacker: { id: 'attacker', alive: true, displayName: 'Attacker', nuclear: false },
      nuclear: { id: 'nuclear', alive: true, displayName: 'Nuclear Power', nuclear: true },
    },
    diplomacy: { 'attacker|nuclear': { status: 'peace', opinion: 0 } },
    resources: { attacker: { influence: 20 }, nuclear: { influence: 20 } },
    territories: {},
    armies: {},
    cities: {},
    ...overrides,
  };
}

test('ENG-015: nuclear deterrence does not make a nation immune to conventional war declarations', () => {
  const state = diplomacyState();
  const result = validateOrder({
    type: 'diplomacy',
    action: 'declare_war',
    civId: 'attacker',
    targetCivId: 'nuclear',
    orderId: 'war-1',
    expectedTurn: state.turn,
  }, state, []);
  assert.equal(result, true);
});

test('ENG-015: ordinary alliance and truce restrictions still apply against nuclear powers', () => {
  const allied = diplomacyState({ diplomacy: { 'attacker|nuclear': { status: 'alliance' } } });
  assert.match(validateOrder({
    type: 'diplomacy', action: 'declare_war', civId: 'attacker',
    targetCivId: 'nuclear', orderId: 'war-alliance', expectedTurn: allied.turn,
  }, allied, []), /Break the alliance first/);

  const truce = diplomacyState({ diplomacy: { 'attacker|nuclear': { status: 'peace', truceUntil: 45 } } });
  assert.match(validateOrder({
    type: 'diplomacy', action: 'declare_war', civId: 'attacker',
    targetCivId: 'nuclear', orderId: 'war-truce', expectedTurn: truce.turn,
  }, truce, []), /Truce until turn 45/);
});
