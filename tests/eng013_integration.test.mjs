import test from 'node:test';
import assert from 'node:assert/strict';

import { MARKET_PRICES } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { spyBonus } from '../honor-of-empires/web/src/sim/espionage.js';
import { intelTierFor } from '../honor-of-empires/web/src/sim/command_structure.js';
import { ROLE_OF } from '../honor-of-empires/web/src/data/combat.js';

test('strategic resource market uses the registered Saltpetre resource id', () => {
  assert.equal(MARKET_PRICES.saltpetre, 18);
  assert.equal(Object.hasOwn(MARKET_PRICES, 'gunpowder'), false);
});

test('espionage bonus reads the occupied live diplomacy council seat', () => {
  const state = {
    councils: { c: { diplomacy: 'gp-diplomat' } },
    greatPeople: { 'gp-diplomat': { id: 'gp-diplomat', civId: 'c', alive: true, trait: 'diplomat' } },
  };
  assert.equal(spyBonus(state, 'c'), 0.10);
  state.greatPeople['gp-diplomat'].alive = false;
  assert.equal(spyBonus(state, 'c'), 0);
});

test('intelligence tier reads the same spy reveal state written by successful reconnaissance', () => {
  const state = {
    turn: 10,
    diplomacy: { 'a|b': { status: 'peace' } },
    research: { a: { known: [] } },
    spyReveals: { a: { b: 16 } },
  };
  assert.equal(intelTierFor(state, 'a', 'b'), 3);
  state.turn = 15;
  assert.equal(intelTierFor(state, 'a', 'b'), 3);
  state.turn = 16;
  assert.equal(intelTierFor(state, 'a', 'b'), 1, 'recon expires at the same boundary as activeSpyTargets');
});

test('expanded artillery units resolve to the canonical artillery combat role', () => {
  assert.equal(ROLE_OF.flying_horse_artillery, 'art');
  assert.equal(ROLE_OF.sp_howitzer, 'art');
});
