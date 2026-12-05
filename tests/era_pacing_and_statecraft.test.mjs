import test from 'node:test';
import assert from 'node:assert/strict';

import { TECHS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { ERA_BASE_COST } from '../honor-of-empires/web/src/data/tech_tree.js';
import { canLearn } from '../honor-of-empires/web/src/sim/tech.js';
import { breakthroughNeed, breakthroughShortfall, eraTechCount, BREAKTHROUGH_SHARE } from '../honor-of-empires/web/src/sim/research.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { techCost, researchCostFactor, DIFFUSION_DISCOUNT } from '../honor-of-empires/web/src/sim/future.js';
import { runReligiousAction } from '../honor-of-empires/web/src/sim/religion.js';
import { runGovernanceAction, governanceEffects } from '../honor-of-empires/web/src/sim/governance.js';
import { declareWar, aiAcceptsPeace } from '../honor-of-empires/web/src/sim/systems.js';
import { medianEraOf } from '../honor-of-empires/web/src/sim/util.js';

const ancient = TECHS.filter(t => t.era === 'ancient' && !t.repeatable);
const closure = (id, out = new Set()) => { const t = TECH_BY_ID[id]; if (!t || out.has(id)) return out; out.add(id); t.requires.forEach(r => closure(r, out)); return out; };

function civState(known = [], extra = {}) {
  return {
    turn: 10, playerCivilizationId: 'c',
    civilizations: { c: { id: 'c', alive: true, eraId: 'ancient', displayName: 'C' }, ...extra.civs },
    research: { c: { known: [...known], current: null, progress: 0 }, ...extra.research },
    resources: { c: { food: 100, wood: 100, stone: 100, gold: 1000, influence: 500, manpower: 10 } },
    territories: extra.territories || {}, cities: {}, armies: {}, diplomacy: {}, organisations: {},
    lawsAndDecisions: { c: { laws: [] } },
  };
}

test('era tech costs rise through the ages', () => {
  const order = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
  for (let i = 1; i < order.length; i++) assert.ok(ERA_BASE_COST[order[i]] > ERA_BASE_COST[order[i - 1]], order[i]);
});

test('a breakthrough needs most of its era known, not just its prerequisites', () => {
  const bt = ancient.find(t => t.breakthrough);
  const prereqs = [...closure(bt.id)].filter(id => id !== bt.id);
  const state = civState(prereqs);
  assert.ok(breakthroughNeed('ancient') === Math.ceil(BREAKTHROUGH_SHARE * (eraTechCount('ancient') - 1)));
  if (prereqs.length < breakthroughNeed('ancient')) {
    assert.ok(breakthroughShortfall(state, 'c', bt.id) > 0);
    assert.equal(canLearn(state, 'c', bt.id), false);
    assert.match(validateOrder({ type: 'research', civId: 'c', techId: bt.id, orderId: 'x', expectedTurn: 10 }, state, []), /more technolog/);
  }
  const filler = ancient.filter(t => !t.breakthrough && !prereqs.includes(t.id)).map(t => t.id);
  state.research.c.known = [...prereqs, ...filler].slice(0, Math.max(prereqs.length, breakthroughNeed('ancient')));
  for (const id of prereqs) if (!state.research.c.known.includes(id)) state.research.c.known.push(id);
  assert.equal(breakthroughShortfall(state, 'c', bt.id), 0);
  assert.equal(canLearn(state, 'c', bt.id), true);
});

test('technology known abroad is cheaper; the pioneer pays full price', () => {
  const t = ancient.find(x => x.cost > 0 && x.requires.length === 0);
  const civs = Object.fromEntries(['a', 'b', 'd'].map(id => [id, { id, alive: true, eraId: 'ancient' }]));
  const pioneer = civState([], { civs, research: { a: { known: [] }, b: { known: [] }, d: { known: [] } } });
  const follower = civState([], { civs, research: { a: { known: [t.id] }, b: { known: [t.id] }, d: { known: [t.id] } } });
  assert.equal(researchCostFactor(pioneer, 'c', t.id), 1);
  assert.ok(Math.abs(researchCostFactor(follower, 'c', t.id) - (1 - DIFFUSION_DISCOUNT)) < 1e-9);
  assert.ok(techCost(follower, 'c', t) < techCost(pioneer, 'c', t));
});

function faithState() {
  const s = civState([], { civs: { t: { id: 't', alive: true, displayName: 'T', faith: 'REL_B' }, ally: { id: 'ally', alive: true, displayName: 'Ally' } } });
  s.civilizations.c.faith = 'REL_A';
  s.resources.t = { influence: 50, gold: 0 }; s.resources.ally = { influence: 50, gold: 0 };
  s.religion = { c: { fervor: 70, stance: 'balanced', holyWarTarget: null, holyWarUntil: 0, sanctuaryTid: null } };
  return s;
}

test('a Holy War obeys alliances and truces and starts like any other war', () => {
  const allied = faithState(); allied.diplomacy['c|t'] = { status: 'alliance', opinion: 50 };
  assert.match(runReligiousAction(allied, 'c', 'call_holy_war', { targetId: 't' }).reason, /alliance/i);
  const truce = faithState(); truce.diplomacy['c|t'] = { status: 'peace', truceUntil: 20 };
  assert.match(runReligiousAction(truce, 'c', 'call_holy_war', { targetId: 't' }).reason, /truce/i);
  const war = faithState(); war.diplomacy['c|t'] = { status: 'peace', trade: true, intelligenceSharing: true }; war.diplomacy['ally|t'] = { status: 'alliance' };
  const res = runReligiousAction(war, 'c', 'call_holy_war', { targetId: 't' }, () => {}, { declareWar });
  assert.equal(res.ok, true);
  assert.equal(war.diplomacy['c|t'].status, 'war');
  assert.equal(war.diplomacy['c|t'].trade, false, 'trade ends at war');
  assert.equal(war.diplomacy['c|t'].intelligenceSharing, false);
  assert.equal(war.diplomacy['ally|c'].status, 'war', "the target's defensive ally joins");
});

test('instant actions have cooldowns', () => {
  const s = faithState(); s.civilizations.c.government = 'monarchy';
  assert.equal(runGovernanceAction(s, 'c', 'royal_tournament').ok, true);
  const again = runGovernanceAction(s, 'c', 'royal_tournament');
  assert.equal(again.ok, false); assert.match(again.reason, /Available again/);
  s.turn += 6;
  assert.equal(runGovernanceAction(s, 'c', 'royal_tournament').ok, true);
  s.territories = { a: { id: 'a', owner: 'c', faith: 'REL_X' }, b: { id: 'b', owner: 'c', faith: 'REL_X' }, d: { id: 'd', owner: 'c', faith: 'REL_X' } };
  assert.equal(runReligiousAction(s, 'c', 'send_inquisitors').ok, true);
  assert.equal(runReligiousAction(s, 'c', 'send_inquisitors').ok, false);
});

test('governance stability boosts last for their stated turns', () => {
  const s = civState(); s.civilizations.c.government = 'chiefdom';
  assert.equal(runGovernanceAction(s, 'c', 'clan_assembly').ok, true);
  const base = (st) => governanceEffects(st, 'c').stability || 0;
  const boosted = base(s);
  s.turn += 1; assert.equal(base(s), boosted, 'boost still active next turn');
  s.turn += 5; assert.equal(base(s), boosted - 6, 'boost expires');
});

test('the AI no longer accepts peace just because a war passed 12 turns', () => {
  const s = civState([], { civs: { e: { id: 'e', alive: true, displayName: 'E' } } });
  s.turn = 30;
  s.diplomacy['c|e'] = { status: 'war', since: 17, warScore: { c: 12, e: 2 } };
  assert.equal(aiAcceptsPeace(s, 'c', 'e'), false, 'a winning AI keeps fighting at 13 turns');
  s.diplomacy['c|e'].since = -15;
  assert.equal(aiAcceptsPeace(s, 'c', 'e'), true, 'very long wars still end');
});

test('world clock follows the population-weighted median era', () => {
  const s = civState([], { civs: { big: { id: 'big', alive: true, eraId: 'iron' }, s1: { id: 's1', alive: true, eraId: 'ancient' }, s2: { id: 's2', alive: true, eraId: 'ancient' } } });
  s.territories = { a: { id: 'a', owner: 'big', pop: 100 }, b: { id: 'b', owner: 's1', pop: 5 }, d: { id: 'd', owner: 's2', pop: 5 }, e: { id: 'e', owner: 'c', pop: 5 } };
  assert.equal(medianEraOf(s), 'iron');
});
