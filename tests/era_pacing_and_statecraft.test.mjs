import test from 'node:test';
import { ERA_REQUIRED_NODES } from '../honor-of-empires/web/src/data/tech_tiers.js';
import assert from 'node:assert/strict';

import { TECHS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { ERA_BASE_COST } from '../honor-of-empires/web/src/data/tech_tree.js';
import { canLearn } from '../honor-of-empires/web/src/sim/tech.js';
import { breakthroughNeed, breakthroughShortfall, eraTechCount, BREAKTHROUGH_SHARE, BREAKTHROUGH_SHARE_BY_ERA, researchPath, validateResearchPlan } from '../honor-of-empires/web/src/sim/research.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { runReligiousAction } from '../honor-of-empires/web/src/sim/religion.js';
import { evaluatePeaceDeal } from '../honor-of-empires/web/src/sim/peace.js';
import { declareWar } from '../honor-of-empires/web/src/sim/systems.js';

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
  assert.equal(breakthroughNeed('ancient'), ERA_REQUIRED_NODES.ancient); // tech tiers: each era names its required nodes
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

test('religious actions have cooldowns', () => {
  const s = faithState();
  s.territories = { a: { id: 'a', owner: 'c', faith: 'REL_X' }, b: { id: 'b', owner: 'c', faith: 'REL_X' }, d: { id: 'd', owner: 'c', faith: 'REL_X' } };
  assert.equal(runReligiousAction(s, 'c', 'send_inquisitors').ok, true);
  const again = runReligiousAction(s, 'c', 'send_inquisitors');
  assert.equal(again.ok, false); assert.match(again.reason, /Available again/);
  s.turn += 4;
  assert.equal(runReligiousAction(s, 'c', 'send_inquisitors').ok, true);
});

test('the AI no longer accepts peace just because a war passed 12 turns', () => {
  const s = civState([], { civs: { e: { id: 'e', alive: true, displayName: 'E' } } });
  s.turn = 30;
  s.diplomacy['c|e'] = { status: 'war', since: 17, warScore: { c: 12, e: 2 } };
  assert.equal(evaluatePeaceDeal(s, 'e', 'c', {}).willAccept, false, 'a winning AI keeps fighting at 13 turns');
  s.civilizations.c.warExhaustion = 80;
  assert.equal(evaluatePeaceDeal(s, 'e', 'c', {}).willAccept, true, 'an exhausted nation makes peace');
});


test('master refinement: demographic transition is gradual, save-compatible and consistent with manpower', async () => {
  const { beginDemographicTransition, populationScaleForCiv, manpowerFactorForCiv, manpowerFactor, popScale, peopleOf } = await import('../honor-of-empires/web/src/sim/effects.js');
  const state = { turn: 120, civilizations: { n: { eraId: 'renaissance' } }, territories: { t: { owner: 'n', pop: 12 } } };
  const oldPop = populationScaleForCiv(state, 'n'), oldManpower = manpowerFactorForCiv(state, 'n');
  beginDemographicTransition(state, 'n', 'industrial');
  state.civilizations.n.eraId = 'industrial';
  assert.equal(populationScaleForCiv(state, 'n'), oldPop);
  assert.equal(manpowerFactorForCiv(state, 'n'), oldManpower);
  let previous = oldPop;
  for (let i = 1; i <= state.civilizations.n.demographicTransition.turns; i++) {
    state.turn++;
    const value = populationScaleForCiv(state, 'n');
    assert.ok(value >= previous && value <= previous * 1.25 + 1e-9);
    assert.equal(peopleOf(state, 'n'), 12 * value);
    assert.equal(populationScaleForCiv(JSON.parse(JSON.stringify(state)), 'n'), value);
    previous = value;
  }
  assert.equal(previous, popScale('industrial'));
  assert.equal(manpowerFactorForCiv(state, 'n'), manpowerFactor('industrial'));
  const historical = { turn: 1, civilizations: { n: { eraId: 'modern' } } };
  assert.equal(populationScaleForCiv(historical, 'n'), popScale('modern'));
});

test('calibrated breakthrough requirements are reachable through a legal research path in every era', () => {
  for(const bt of TECHS.filter(t=>t.breakthrough&&t.advancesTo&&!t.locked)){
    const idx=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].indexOf(bt.era);
    const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
    const known=TECHS.filter(t=>eras.indexOf(t.era)<idx&&!t.repeatable&&!t.locked).map(t=>t.id);
    const s=civState(known);
    s.civilizations.c.eraId=bt.era;
    assert.equal(breakthroughNeed(bt.era), ERA_REQUIRED_NODES[bt.era]);
    const plan=researchPath(s,'c',bt.id);
    assert.ok(validateResearchPlan(s,'c',bt.id,plan),bt.era+' breakthrough is unreachable');
  }
});
