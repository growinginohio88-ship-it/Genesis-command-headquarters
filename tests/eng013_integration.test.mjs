import test from 'node:test';
import assert from 'node:assert/strict';

import { MARKET_PRICES } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { spyBonus } from '../honor-of-empires/web/src/sim/espionage.js';
import { intelTierFor } from '../honor-of-empires/web/src/sim/command_structure.js';
import { ROLE_OF } from '../honor-of-empires/web/src/data/combat.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { advancePiracy } from '../honor-of-empires/web/src/sim/piracy.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
// Build 1.1: pirates only trouble nations with a coast
const [COAST_1, COAST_2] = MAP.ids.filter(id => terr(id)?.coastal);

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

test('piracy recognizes uppercase sea-zone IDs through the canonical isZone helper', () => {
  const naval = Object.values(UNIT_BY_ID).find(unit => unit.naval);
  assert.ok(naval, 'test requires at least one registered naval unit');
  const state = {
    turn: 1,
    calendar: { eraId: 'ancient' },
    civilizations: {
      c1: { id: 'c1', alive: true, isPlayer: true, stability: 70, warExhaustion: 0 },
      c2: { id: 'c2', alive: true, isPlayer: false, stability: 70, warExhaustion: 0 },
    },
    research: {
      c1: { known: ['sailing'] },
      c2: { known: ['sailing'] },
    },
    armies: {
      fleet1: { id: 'fleet1', owner: 'c1', territoryId: 'Z0001', units: { [naval.id]: 1 } },
    },
    resources: { c1: { gold: 1000, influence: 0 }, c2: { gold: 1000, influence: 0 } },
    territories: { [COAST_1]: { id: COAST_1, owner: 'c1', pop: 5 }, [COAST_2]: { id: COAST_2, owner: 'c2', pop: 5 } },
    piracy: { active: true, globalLevel: 20, byCiv: { c1: 20, c2: 20 }, charteredUntil: {} },
  };
  advancePiracy(state, () => {});
  // Build 1.1: piracy drifts a fifth of the way toward the level its pressure sets each turn
  assert.equal(state.piracy.byCiv.c1, 16, 'a fleet in uppercase Z sea zone pulls piracy down toward zero');
  assert.ok(state.piracy.byCiv.c2 > 20, 'a nation without a fleet faces rising pressure on unpatrolled lanes');
});
