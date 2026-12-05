import test from 'node:test';
import assert from 'node:assert/strict';

import { Session } from '../../honor-of-empires/web/src/sim/session.js';
import { ROSTER } from '../../honor-of-empires/web/src/data/roster.js';
import { ERAS, UNIT_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { AI_ARCHETYPES } from '../../honor-of-empires/web/src/data/ai_profiles.js';
import { generateWorld, eligibleStarts } from '../../honor-of-empires/web/src/sim/world.js';
import { planAI, knownPower, knownEnemyTerritories, aiGovernmentPriority } from '../../honor-of-empires/web/src/sim/ai.js';
import { validateOrder } from '../../honor-of-empires/web/src/sim/orders.js';
import { isVisibleToCiv } from '../../honor-of-empires/web/src/sim/intelligence.js';

function newCampaign(eraId = 'ancient', seed = 20261204, aiDensity = 'Low') {
  const nation = ROSTER.find(n => n.era === eraId);
  assert.ok(nation, `no roster nation for ${eraId}`);
  const world = generateWorld({
    seed,
    startEra: eraId,
    selectedNationId: nation.id,
    aiDensity,
    difficulty: 'Classic',
  });
  const homelandId = eligibleStarts(world.owners, nation.people, nation.id)[0];
  assert.ok(homelandId, `${nation.name} has no eligible homeland`);
  return Session.newGame({
    settings: { seed, startEra: eraId, selectedNationId: nation.id, aiDensity, difficulty: 'Classic' },
    people: nation.people,
    playerName: nation.name,
    homelandId,
    seed,
    world,
  });
}

function plannedOrders(state) {
  const orders = planAI(state, state.turn);
  const ids = new Set();
  for (const [index, order] of orders.entries()) {
    assert.ok(order.orderId && typeof order.orderId === 'string', 'every AI order needs an ID');
    assert.ok(!ids.has(order.orderId), `duplicate AI order ID ${order.orderId}`);
    ids.add(order.orderId);
    assert.equal(order.expectedTurn, state.turn, 'AI order must target the current turn');
    assert.ok(state.civilizations[order.civId]?.alive, 'AI order must belong to a living civilization');
    if (order.civId === state.playerCivilizationId) {
      assert.match(order.orderId, /^auto-/, 'player automation orders use the auto namespace');
      assert.ok(['army_move', 'assault'].includes(order.type), 'player automation may only issue military orders');
    } else {
      assert.match(order.orderId, /^ai-/, 'AI civilization orders use the AI namespace');
    }
    assert.equal(validateOrder(order, state, orders.slice(0, index)), true,
      `planner emitted an invalid order: ${order.type} / ${order.orderId}`);
  }
  return orders;
}

test('fixed-seed AI planning produces valid, unique orders in all eight eras', () => {
  for (const [index, era] of ERAS.entries()) {
    const session = newCampaign(era.id, 20261240 + index, 'Low');
    const before = structuredClone(session.state);
    const first = plannedOrders(session.state);
    const second = plannedOrders(session.state);
    assert.deepEqual(second, first, `${era.id} AI planning must be deterministic for a fixed snapshot`);
    assert.deepEqual(session.state, before, 'AI planning must not mutate the campaign snapshot');
  }
});

test('AI archetype profiles have distinct strategic priorities in production planning', () => {
  const base = newCampaign('renaissance', 20261251, 'Low').state;
  const signatures = new Set();
  for (const [archetype, profile] of Object.entries(AI_ARCHETYPES)) {
    assert.ok(Number.isFinite(profile.warMult) && profile.warMult > 0, `${archetype} needs a war multiplier`);
    assert.ok(Number.isFinite(profile.allyBias), `${archetype} needs an alliance bias`);
    assert.ok(Number.isFinite(profile.wonderBias) && profile.wonderBias > 0, `${archetype} needs a wonder bias`);
    assert.ok(Number.isFinite(profile.spaceBias) && profile.spaceBias > 0, `${archetype} needs a space-program bias`);
    const state = structuredClone(base);
    for (const civ of Object.values(state.civilizations)) {
      if (!civ.alive || civ.isPlayer || civ.isTribe) continue;
      civ.aiArchetype = archetype;
      state.resources[civ.id].gold = 5000;
      state.resources[civ.id].stone = 2500;
      state.resources[civ.id].influence = 500;
      state.resources[civ.id].manpower = 500;
    }
    const orders = plannedOrders(state).filter(o => o.civId !== state.playerCivilizationId);
    signatures.add(orders.map(o => `${o.type}:${o.techId || o.action || o.govId || o.unitId || o.wonderId || ''}`).sort().join('|'));
  }
  assert.ok(signatures.size >= 3, 'AI archetypes should produce at least three distinct strategic order profiles');
});

test('AI knownPower ignores hidden enemy field armies and recognizes them when revealed', () => {
  const state = structuredClone(newCampaign('ancient', 20261261, 'Low').state);
  const observer = Object.values(state.civilizations).find(c => c.alive && !c.isPlayer);
  const enemy = Object.values(state.civilizations).find(c => c.alive && !c.isPlayer && c.id !== observer.id);
  assert.ok(observer && enemy, 'test campaign needs at least two AI civilizations');
  const hidden = Object.values(state.territories).find(t => t.owner === enemy.id && !isVisibleToCiv(state, observer.id, t.id));
  assert.ok(hidden, 'test needs an enemy territory outside the observer current sight');
  const before = knownPower(state, enemy.id, observer.id);
  state.armies['eng004-hidden-power-probe'] = {
    id: 'eng004-hidden-power-probe',
    owner: enemy.id,
    territoryId: hidden.id,
    units: { militia: 10000 },
    order: null,
  };
  const concealed = knownPower(state, enemy.id, observer.id);
  assert.equal(concealed, before, 'hidden field-army strength must not affect the observer estimate');
  const revealedState = structuredClone(state);
  const scoutUnit = Object.keys(UNIT_BY_ID).find(id => UNIT_BY_ID[id]?.mounted || UNIT_BY_ID[id]?.role === 'cav');
  assert.ok(scoutUnit, 'unit registry needs a reconnaissance-capable unit');
  revealedState.armies['eng004-recon-probe'] = {
    id: 'eng004-recon-probe', owner: observer.id, territoryId: hidden.id, units: { [scoutUnit]: 1 },
  };
  const revealed = knownPower(revealedState, enemy.id, observer.id);
  assert.ok(revealed > concealed, 'revealing the battlefield should expose the enemy field army strength');
});

test('a 30-turn multi-nation campaign completes without an AI-stalled turn', async () => {
  const session = newCampaign('ancient', 20261271, 'Medium');
  for (let i = 0; i < 30; i++) {
    const result = await session.endTurn();
    assert.equal(result.advanced, true, `AI campaign stalled at turn ${i}: ${result.reason || 'unknown error'}`);
    assert.equal(session.state.turn, i + 1);
  }
});


test('AI target selection only receives enemy territories visible under fog of war', () => {
  const state = structuredClone(newCampaign('ancient', 20261291, 'Low').state);
  const observer = Object.values(state.civilizations).find(c => c.alive && !c.isPlayer);
  assert.ok(observer, 'test campaign needs an AI observer');
  const enemy = Object.values(state.civilizations).find(c => c.alive && !c.isPlayer && c.id !== observer.id);
  assert.ok(enemy, 'test campaign needs two AI civilizations');
  const hidden = Object.values(state.territories).find(t => t.owner === enemy.id && !isVisibleToCiv(state, observer.id, t.id));
  assert.ok(hidden, 'test requires enemy territory outside current sight');
  const owned = new Map([[enemy.id, [hidden]]]);
  assert.deepEqual(knownEnemyTerritories(state, observer.id, [enemy.id], owned), [], 'unseen enemy territory must not enter the AI target list');
});


test('AI government priorities adapt to archetype, war pressure, prosperity, faith and stability', () => {
  const military = aiGovernmentPriority({ aiArchetype: 'militaristic', eraId: 'industrial' }, { manpower: 120, gold: 150, stability: 40 }, true);
  const economic = aiGovernmentPriority({ aiArchetype: 'economic', eraId: 'modern', stability: 70 }, { gold: 1200 }, false);
  const religious = aiGovernmentPriority({ aiArchetype: 'religious', eraId: 'medieval', stability: 75, faith: 'REL_CHRISTIAN' }, { influence: 220 }, false);
  const diplomatic = aiGovernmentPriority({ aiArchetype: 'diplomatic', eraId: 'modern' }, { gold: 300, stability: 85 }, false);
  assert.ok(military.indexOf('military_junta') < military.indexOf('republic'));
  assert.ok(economic.indexOf('corporate_directorate') < economic.indexOf('democratic_republic'));
  assert.ok(religious.indexOf('theocracy') < religious.indexOf('republic'));
  assert.ok(diplomatic.indexOf('democratic_republic') < diplomatic.indexOf('vanguard_state'));
});


test('Low, Medium and Full AI density produce ordered, deterministic starting footprints', () => {
  const footprints = ['Low', 'Medium', 'Full'].map((aiDensity) => {
    const first = generateWorld({
      seed: 20261204,
      startEra: 'ancient',
      selectedNationId: ROSTER.find(n => n.era === 'ancient').id,
      aiDensity,
      difficulty: 'Classic',
    });
    const second = generateWorld({
      seed: 20261204,
      startEra: 'ancient',
      selectedNationId: ROSTER.find(n => n.era === 'ancient').id,
      aiDensity,
      difficulty: 'Classic',
    });
    assert.deepEqual([...second.owners.entries()], [...first.owners.entries()],
      `${aiDensity} density must be deterministic for a fixed seed`);
    return {
      density: aiDensity,
      aiNations: Object.keys(first.civilizations).length,
      occupiedTerritories: first.owners.size,
    };
  });
  assert.ok(footprints[0].occupiedTerritories < footprints[1].occupiedTerritories,
    'Low density must begin with fewer occupied territories than Medium');
  assert.ok(footprints[1].occupiedTerritories < footprints[2].occupiedTerritories,
    'Medium density must begin with fewer occupied territories than Full');
  assert.ok(footprints[0].aiNations < footprints[1].aiNations,
    'Low density must begin with fewer AI nations than Medium');
  assert.ok(footprints[1].aiNations < footprints[2].aiNations,
    'Medium density must begin with fewer AI nations than Full');
});
