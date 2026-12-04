import test from 'node:test';
import assert from 'node:assert/strict';

import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { strikeWeapon, trackHolders, clockDrift } from '../honor-of-empires/web/src/sim/future.js';
import {
  ratifyArmsReduction, ratifyDisarmament, endArmsReduction, withdrawDisarmament,
  releaseDisarmamentOnElimination,
} from '../honor-of-empires/web/src/sim/systems.js';

function state() {
  return {
    turn: 60,
    civilizations: {
      a: { id: 'a', displayName: 'Aster', alive: true, nuclear: true },
      b: { id: 'b', displayName: 'Boreal', alive: true, nuclear: true },
      c: { id: 'c', displayName: 'Cyrene', alive: true, nuclear: true },
    },
    research: {
      a: { known: ['fusion_warheads'] },
      b: { known: ['fusion_warheads'] },
      c: { known: ['fusion_warheads'] },
    },
    resources: {
      a: { gold: 100, influence: 100 },
      b: { gold: 100, influence: 100 },
      c: { gold: 100, influence: 100 },
    },
    diplomacy: {
      'a|b': { status: 'peace', opinion: 60 },
      'a|c': { status: 'peace', opinion: 60 },
    },
    territories: {}, armies: {}, cities: {}, space: {},
    doomsday: { clock: 50, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {} },
    newsLog: [],
    meta: {},
  };
}

function order(action, civId = 'a', targetCivId = 'b') {
  return { type: 'diplomacy', action, civId, targetCivId, orderId: action + '-' + civId + '-' + targetCivId, expectedTurn: 60 };
}

test('ENG-015 arms-control proposals require two living nuclear powers at peace', () => {
  const s = state();
  assert.equal(validateOrder(order('propose_arms_reduction'), s, []), true);
  assert.equal(validateOrder(order('propose_disarmament'), s, []), true);
  s.diplomacy['a|b'].disarmament = true;
  s.diplomacy['a|b'].status = 'war';
  assert.match(validateOrder(order('withdraw_disarmament'), s, []), /requires peace/i);
  s.diplomacy['a|b'].status = 'peace';
  delete s.diplomacy['a|b'].disarmament;
  s.diplomacy['a|b'].status = 'war';
  assert.match(validateOrder(order('propose_arms_reduction'), s, []), /requires peace/i);
  s.diplomacy['a|b'].status = 'peace';
  s.research.b.known = [];
  assert.match(validateOrder(order('propose_disarmament'), s, []), /Both nations must possess Fusion Warheads/);
  s.research.b.known = ['fusion_warheads'];
  s.civilizations.a.nuclearDisarmed = true;
  assert.match(validateOrder(order('propose_arms_reduction'), s, []), /stood down its nuclear arsenal/i);
  assert.equal(ratifyArmsReduction(s, 'a', 'b'), false);
});

test('ENG-015 arms-reduction treaties lower global tension and can be ended without changing arsenals', () => {
  const s = state();
  const before = clockDrift(s);
  assert.equal(ratifyArmsReduction(s, 'a', 'b'), true);
  assert.equal(s.diplomacy['a|b'].armsReduction, true);
  assert.ok(s.doomsday.clock < 50);
  assert.ok(clockDrift(s).fall > before.fall);
  assert.equal(s.civilizations.a.nuclearDisarmed, undefined);
  assert.equal(strikeWeapon(s, 'a'), 'fusion_warheads');
  assert.equal(endArmsReduction(s, 'a', 'b'), true);
  assert.equal(s.diplomacy['a|b'].armsReduction, false);
});

test('ENG-015 disarmament stands down both arsenals, removes WMD pressure and can be jointly withdrawn', () => {
  const s = state();
  assert.equal(ratifyDisarmament(s, 'a', 'b'), true);
  assert.equal(s.diplomacy['a|b'].disarmament, true);
  assert.equal(s.civilizations.a.nuclearDisarmed, true);
  assert.equal(s.civilizations.b.nuclearDisarmed, true);
  assert.equal(strikeWeapon(s, 'a'), null);
  assert.equal(strikeWeapon(s, 'b'), null);
  assert.deepEqual(trackHolders(s, 'wmd').holders, ['c']);
  assert.equal(ratifyDisarmament(s, 'a', 'c'), false, 'a nation cannot enter overlapping disarmament treaties');
  assert.equal(withdrawDisarmament(s, 'a', 'b'), true);
  assert.equal(s.civilizations.a.nuclearDisarmed, false);
  assert.equal(s.civilizations.b.nuclearDisarmed, false);
  assert.equal(strikeWeapon(s, 'a'), 'fusion_warheads');
  assert.deepEqual(trackHolders(s, 'wmd').holders.sort(), ['a', 'b', 'c']);
});

test('ENG-015 treaty ratification is idempotent and does not grant duplicate clock relief', () => {
  const s = state();
  assert.equal(ratifyArmsReduction(s, 'a', 'b'), true);
  const afterFirst = s.doomsday.clock;
  assert.equal(ratifyArmsReduction(s, 'a', 'b'), false);
  assert.equal(s.doomsday.clock, afterFirst);
  assert.equal(ratifyDisarmament(s, 'a', 'b'), true);
  const afterDisarm = s.doomsday.clock;
  assert.equal(ratifyDisarmament(s, 'a', 'b'), false);
  assert.equal(s.doomsday.clock, afterDisarm);
});

test('ENG-015: eliminating one signatory releases the surviving nation from disarmament', () => {
  const s = state();
  s.diplomacy['a|b'].disarmament = true;
  s.civilizations.a.nuclearDisarmed = true;
  s.civilizations.a.nuclear = false;
  s.civilizations.b.alive = false;
  assert.equal(releaseDisarmamentOnElimination(s, 'a', 'b', s.diplomacy['a|b']), true);
  assert.equal(s.civilizations.a.nuclearDisarmed, false);
  assert.equal(s.civilizations.a.nuclear, true, 'the surviving nation regains the deterrent from its retained technology');
  assert.equal(s.diplomacy['a|b'].disarmament, false);
  assert.equal(releaseDisarmamentOnElimination(s, 'a', 'b', s.diplomacy['a|b']), false);
});
