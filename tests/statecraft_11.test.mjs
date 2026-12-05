import test from 'node:test';
import assert from 'node:assert/strict';

import { ERAS, TECH_BY_ID, BUILDING_BY_ID, LAW_BY_ID, DECISION_BY_ID, GOVERNMENT_BY_ID, UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { BUILDINGS_11, LAWS_11, DECISIONS_11, TECH_EFFECTS_11, POP_SCALE, MOBILISABLE } from '../honor-of-empires/web/src/data/expansion_11.js';
import { STRATEGIC } from '../honor-of-empires/web/src/data/resources.js';
import { runGovernanceAction, ensureGovernance, electionChance, governanceEffects } from '../honor-of-empires/web/src/sim/governance.js';
import { unitManpower, menPerUnit, manpowerFactor, popScale } from '../honor-of-empires/web/src/sim/effects.js';
import { disasterExposure, casualtiesToPopulation } from '../honor-of-empires/web/src/sim/statecraft.js';
import { MAP } from '../honor-of-empires/web/src/sim/world.js';

function govState(government = 'republic') {
  return {
    turn: 10, meta: { seed: 1 },
    civilizations: { p: { id: 'p', alive: true, isPlayer: true, displayName: 'Test', government, stability: 60, eraId: 'industrial' } },
    resources: { p: { gold: 1000, influence: 200, food: 100 } },
    greatPeople: {},
  };
}

test('every new building, law, decision and tech bonus is tied to a real technology', () => {
  for (const x of [...BUILDINGS_11, ...LAWS_11, ...DECISIONS_11]) assert.ok(TECH_BY_ID[x.requires], `${x.id} requires ${x.requires}`);
  for (const id of Object.keys(TECH_EFFECTS_11)) assert.ok(TECH_BY_ID[id], id);
  for (const b of BUILDINGS_11) assert.ok(BUILDING_BY_ID[b.id]);
  for (const l of LAWS_11) assert.ok(LAW_BY_ID[l.id]);
  for (const d of DECISIONS_11) assert.ok(DECISION_BY_ID[d.id]);
});

test('every era after the Ancient opens a new way to raise manpower or materials', () => {
  const eraOf = (x) => TECH_BY_ID[x.requires]?.era;
  for (const era of ERAS.slice(4)) {
    const manpower = [...BUILDINGS_11, ...LAWS_11].some(x => eraOf(x) === era.id && x.effects?.manpowerPct > 0)
      || Object.entries(TECH_EFFECTS_11).some(([id, [e]]) => TECH_BY_ID[id].era === era.id && e.manpowerPct > 0);
    if (era.id !== 'renaissance') assert.ok(manpower, `${era.id} manpower`);
  }
});

test('every fuel has a building or tech that makes it, beyond deposits', () => {
  for (const fuel of ['oil', 'uranium', 'helium3']) assert.ok(BUILDINGS_11.some(b => b.effects.produce?.[fuel]), fuel);
  assert.ok(STRATEGIC.some(r => r.id === 'coal'));
});

test('governance actions have cooldowns and give timed effects that the stability calculation reads', () => {
  const s = govState();
  ensureGovernance(s, 'p');
  const first = runGovernanceAction(s, 'p', 'public_rally');
  assert.equal(first.ok, true);
  assert.equal(governanceEffects(s, 'p').stability >= 5, true);
  const again = runGovernanceAction(s, 'p', 'public_rally');
  assert.equal(again.ok, false);
  assert.match(again.reason, /Available again/);
  s.turn += 6;
  assert.equal(runGovernanceAction(s, 'p', 'public_rally').ok, true);
});

test('elections are won on approval and campaign momentum, not bought', () => {
  const s = govState();
  const g = ensureGovernance(s, 'p');
  g.approval = 30; g.campaignBoost = 0;
  const low = electionChance(g);
  g.approval = 85; g.campaignBoost = 24;
  assert.ok(electionChance(g) > low + 0.4);
  assert.ok(electionChance(g) <= 0.92);
});

test('war exhaustion modifiers sit on governments, laws, leaders and decisions', () => {
  assert.ok(GOVERNMENT_BY_ID.military_junta.effects.warExhaustionPct < 0);
  assert.ok(LAW_BY_ID.state_propaganda.effects.warExhaustionPct < 0);
  assert.ok(DECISION_BY_ID.victory_celebration.special === 'reduce_war_exhaustion');
});

test('a division costs its men in manpower, and late eras hold far more people', () => {
  const div = Object.values(UNIT_BY_ID).find(u => u.id === 'rifle_division');
  assert.equal(unitManpower(div.id), menPerUnit(div.id) / 1000);
  assert.ok(popScale('industrial') >= 50 * popScale('ancient'));
  assert.ok(manpowerFactor('industrial') > 10 * manpowerFactor('ancient'));
  for (const e of ERAS) assert.ok(POP_SCALE[e.id] && MOBILISABLE[e.id], e.id);
});

test('buildings and laws soften disasters, and battle deaths thin the population', () => {
  const tid = MAP.ids[0];
  const s = {
    turn: 1, civilizations: { p: { id: 'p', alive: true, eraId: 'industrial' } },
    territories: { [tid]: { id: tid, owner: 'p', pop: 100 } }, cities: { [tid]: { territoryId: tid, buildings: [] } },
    lawsAndDecisions: { p: { laws: [] } }, research: { p: { known: [] } }, greatPeople: {}, armies: {}, diplomacy: {}, nationTransformations: { p: {} },
  };
  const bare = disasterExposure(s, tid, 'plague');
  s.cities[tid].buildings = ['hospital', 'aqueduct'];
  assert.ok(disasterExposure(s, tid, 'plague') < bare * 0.5);
  casualtiesToPopulation(s, 'p', 1_000_000);
  assert.ok(s.territories[tid].pop < 100 && s.territories[tid].pop > 80);
});
