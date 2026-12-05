import test from 'node:test';
import assert from 'node:assert/strict';

import { TECHS, TECH_BY_ID, ERA_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { WONDERS } from '../honor-of-empires/web/src/sim/wonders.js';
import { techEraAvailable, researchPath, nextFromQueue, knownInEra, breakthroughNeed } from '../honor-of-empires/web/src/sim/research.js';
import { canLearn, learnTech } from '../honor-of-empires/web/src/sim/tech.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { validateWonderOrder } from '../honor-of-empires/web/src/sim/wonders.js';
import { faithAvailable } from '../honor-of-empires/web/src/sim/effects.js';

function addPrerequisites(id, into = new Set()) {
  for (const req of TECH_BY_ID[id]?.requires || []) {
    if (into.has(req)) continue;
    into.add(req);
    addPrerequisites(req, into);
  }
  return into;
}
function baseState(eraId = 'ancient', known = []) {
  return {
    turn: 1,
    civilizations: { c: { id: 'c', alive: true, isPlayer: true, eraId, ideology: null, faith: null } },
    research: { c: { known: [...known], current: null, queue: [], progress: 0, partial: {} } },
    resources: { c: { gold: 10000, stone: 10000, influence: 1000 } },
    territories: {},
    cities: {},
    diplomacy: {},
    lawsAndDecisions: { c: { active: [] } },
  };
}

test('shared era rule rejects future tech and allows current-era tech', () => {
  const current = TECHS.find(t => t.era === 'ancient' && !t.locked && !t.repeatable);
  const future = TECHS.find(t => ERA_BY_ID[t.era]?.index > 0 && !t.locked && !t.repeatable);
  assert.ok(current && future);
  const state = baseState('ancient', [...addPrerequisites(current.id)]);
  assert.equal(techEraAvailable(state, 'c', current.id), true);
  assert.equal(techEraAvailable(state, 'c', future.id), false);
  assert.equal(canLearn(state, 'c', current.id), true);
  state.research.c.known.push(...addPrerequisites(future.id));
  assert.equal(canLearn(state, 'c', future.id), false);
  assert.equal(learnTech(state, 'c', future.id), null);
  assert.equal(state.research.c.known.includes(future.id), false);
});

test('future technology is visible as a locked preview but cannot be ordered or queued', () => {
  const future = TECHS.find(t => ERA_BY_ID[t.era]?.index > 0 && !t.locked && !t.repeatable);
  assert.ok(future);
  const state = baseState('ancient', [...addPrerequisites(future.id)]);
  assert.equal(researchPath(state, 'c', future.id).at(-1), future.id,
    'path calculation remains descriptive; order validation is the authority that prevents queueing');
  const error = validateOrder({ type: 'research', civId: 'c', techId: future.id }, state, []);
  assert.match(error, /unlocks in the/);
});

test('legacy future-era queue items are dropped while eligible current-era queue items continue', () => {
  const future = TECHS.find(t => ERA_BY_ID[t.era]?.index > 0 && !t.locked && !t.repeatable);
  const current = TECHS.find(t => t.era === 'ancient' && !t.locked && !t.repeatable);
  assert.ok(future && current);
  const known = new Set([...addPrerequisites(current.id)]);
  const state = baseState('ancient', [...known]);
  const R = state.research.c;
  R.queue = [future.id, current.id];
  const started = nextFromQueue(R, state, 'c');
  assert.equal(started, current.id);
  assert.equal(R.current, current.id);
  assert.deepEqual(R.queue, []);
});

test('wonder requires both its designated era and its technology', () => {
  const wonder = WONDERS.find(w => (ERA_BY_ID[w.era]?.index ?? 0) > 0);
  assert.ok(wonder);
  const state = baseState('ancient', wonder.requires ? [wonder.requires] : []);
  state.territories.t = { id: 't', owner: 'c' };
  state.cities.t = { territoryId: 't', ruins: false, buildings: [] };
  state.wonders = { built: {}, inProgress: {} };
  assert.match(validateWonderOrder(state, 'c', 't', wonder.id), /unlocks in the/);
});

test('faith and ideology availability use technology gates, not descriptive era labels', () => {
  const state = baseState('ancient', ['democracy', 'mass_media']);
  assert.equal(faithAvailable(state, 'c', 'REL_SECULAR'), true,
    'Industrial-era descriptive metadata must not override the technology prerequisite');
  assert.equal(validateOrder({ type: 'set_ideology', civId: 'c', ideologyId: 'IDEO_LIBERALISM' }, state, []), true,
    'an ideology is governed by its technology requirements, not a separate era check');
});

test('era research totals count distinct non-repeatable technologies only', () => {
  const ordinary = TECHS.find(t => t.era === 'ancient' && !t.repeatable);
  assert.ok(ordinary);
  const state = baseState('ancient', [ordinary.id, ordinary.id, 'missing_legacy_tech']);
  assert.equal(knownInEra(state, 'c', 'ancient'), 1);
  const repeatable = TECHS.find(t => t.repeatable);
  if (repeatable) {
    const repeatState = baseState(repeatable.era, [repeatable.id, repeatable.id]);
    assert.equal(knownInEra(repeatState, 'c', repeatable.era), 0);
  }
});

test('research path satisfies the era breadth requirement without bypassing prerequisites', () => {
  const bt = TECHS.find(t => t.era === 'ancient' && t.breakthrough);
  assert.ok(bt);
  const state = baseState('ancient');
  const path = researchPath(state, 'c', bt.id);
  assert.equal(path.at(-1), bt.id);
  const seen = new Set();
  for (const id of path) {
    assert.ok(!seen.has(id), 'a plan must not repeat technologies');
    assert.ok(TECH_BY_ID[id].requires.every(req => seen.has(req)), id + ' prerequisites must precede it');
    seen.add(id);
  }
  assert.ok(path.slice(0, -1).filter(id => TECH_BY_ID[id].era === bt.era && !TECH_BY_ID[id].repeatable).length >= breakthroughNeed(bt.era));
  assert.equal(validateOrder({ type: 'research', civId: 'c', techId: bt.id, path: true }, state, []), true);
});

test('duplicate legacy entries do not change the cost charged for research', async () => {
  const { techCost } = await import('../honor-of-empires/web/src/sim/future.js');
  const tech = TECHS.find(t => t.breakthrough && t.era === 'ancient');
  assert.equal(techCost(baseState('ancient', ['pottery','pottery']), 'c', tech),
    techCost(baseState('ancient', ['pottery']), 'c', tech));
});
