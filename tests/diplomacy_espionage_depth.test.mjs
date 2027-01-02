import test from 'node:test';
import assert from 'node:assert/strict';
import { espionageTurn, covertOpEligibility, executeCovertOp, spyNetwork } from '../honor-of-empires/web/src/sim/espionage.js';
import { addOpinion } from '../honor-of-empires/web/src/sim/opinion.js';
import { availableWarGoals, diplomaticView } from '../honor-of-empires/web/src/sim/diplomacy_depth.js';

const state = () => ({
  turn: 10, rngState: 'depth', meta: { seed: 1, nextIds: {} },
  civilizations: {
    a: { id: 'a', alive: true, displayName: 'A', capitalId: 'ta' },
    b: { id: 'b', alive: true, displayName: 'B', capitalId: 'tb' },
  },
  territories: { ta: { id: 'ta', owner: 'a' }, tb: { id: 'tb', owner: 'b' } },
  cities: { ta: { name: 'A City' }, tb: { name: 'B City' } },
  research: { a: { known: ['statecraft', 'cartography', 'banking', 'scholasticism'] }, b: { known: [] } },
  resources: { a: { gold: 1000, influence: 100 }, b: { gold: 500, influence: 50 } },
  diplomacy: { 'a|b': { status: 'peace', opinion: 5, trade: false, since: 1 } },
  greatPeople: {}, councils: {}, armies: {}, lawsAndDecisions: { a: { laws: [] }, b: { laws: [] } },
});

test('spy networks grow and unlock individual operations', () => {
  const s = state();
  assert.equal(covertOpEligibility(s, 'a', 'b', 'steal_maps'), 'Needs a network of 15. Yours is 0.');
  const established = executeCovertOp(s, 'a', 'b', 'recon');
  assert.ok(established.ok);
  assert.equal(spyNetwork(s, 'a', 'b').strength, 20);
  espionageTurn(s);
  assert.ok(spyNetwork(s, 'a', 'b').strength > 20);
  assert.equal(covertOpEligibility(s, 'a', 'b', 'steal_maps'), true);
});

test('directional opinions keep reasons and fabricated claims unlock a claim war goal', () => {
  const s = state();
  addOpinion(s, 'b', 'a', 'gift', 12, { create: false });
  assert.equal(diplomaticView(s, 'b', 'a').opinion, 17);
  assert.equal(diplomaticView(s, 'a', 'b').opinion, 5);
  s.claims = { a: { tb: { targetId: 'b', source: 'espionage' } } };
  assert.ok(availableWarGoals(s, 'a', 'b').some(goal => goal.id === 'claim' && goal.territoryId === 'tb'));
});
