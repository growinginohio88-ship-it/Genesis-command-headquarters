import test from 'node:test';
import assert from 'node:assert/strict';

import { TECHS, TECH_BY_ID, ERA_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { FAITH_BY_ID } from '../../honor-of-empires/web/src/data/faiths.js';
import { COUNCIL_SEAT_BY_ID } from '../../honor-of-empires/web/src/data/council.js';
import { canLearn } from '../../honor-of-empires/web/src/sim/tech.js';
import { researchPath, nextFromQueue } from '../../honor-of-empires/web/src/sim/research.js';
import { runGovernanceAction } from '../../honor-of-empires/web/src/sim/governance.js';
import { runReligiousAction } from '../../honor-of-empires/web/src/sim/religion.js';
import { assignCouncilSeat, promoteVeteranFromArmy } from '../../honor-of-empires/web/src/sim/council.js';
import { toggleCouncilAuto } from '../../honor-of-empires/web/src/sim/council_auto.js';

test('technology prerequisites are complete and acyclic', () => {
  for (const tech of TECHS) {
    assert.ok(Array.isArray(tech.requires), `${tech.id} needs an explicit prerequisite list`);
    for (const prerequisite of tech.requires) {
      assert.ok(TECH_BY_ID[prerequisite], `${tech.id} references missing prerequisite ${prerequisite}`);
    }
  }
  const visiting = new Set();
  const visited = new Set();
  const visit = id => {
    if (visiting.has(id)) throw new Error(`technology prerequisite cycle at ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const prerequisite of TECH_BY_ID[id].requires) visit(prerequisite);
    visiting.delete(id);
    visited.add(id);
  };
  for (const tech of TECHS) visit(tech.id);
});


test('future-era research remains queued until the civilization reaches that era', () => {
  const futureTech = TECHS.find(t => !t.locked && !t.repeatable && (ERA_BY_ID[t.era]?.index ?? 0) >= 4);
  assert.ok(futureTech);
  const state = {
    civilizations: { c: { id: 'c', alive: true, eraId: 'ancient' } },
  };
  const research = { known: [...futureTech.requires], current: null, progress: 35, queue: [futureTech.id], partial: {} };
  assert.equal(nextFromQueue(research, state, 'c'), null);
  assert.deepEqual(research.queue, [futureTech.id], 'future research should remain in the queue');
  assert.equal(research.current, null);
  state.civilizations.c.eraId = futureTech.era;
  assert.equal(nextFromQueue(research, state, 'c'), futureTech.id);
  assert.equal(research.current, futureTech.id);
});

test('research paths list prerequisites before the requested technology', () => {
  for (const tech of TECHS) {
    const path = researchPath({ research: { c: { known: [] } } }, 'c', tech.id);
    assert.equal(path.at(-1), tech.id);
    const seen = new Set();
    for (const id of path) {
      for (const prerequisite of TECH_BY_ID[id].requires) {
        assert.ok(seen.has(prerequisite), `${prerequisite} must precede ${id} in the research path`);
      }
      seen.add(id);
    }
  }
});

test('research cannot bypass the civilization era even when prerequisites are injected', () => {
  const futureTech = TECHS.find(t => !t.locked && !t.repeatable && (ERA_BY_ID[t.era]?.index ?? 0) >= 4);
  assert.ok(futureTech, 'test needs a late-era technology');
  const state = {
    civilizations: { c: { id: 'c', alive: true, eraId: 'ancient' } },
    research: { c: { known: [...futureTech.requires] } },
  };
  assert.equal(canLearn(state, 'c', futureTech.id), false);
  state.civilizations.c.eraId = futureTech.era;
  assert.equal(canLearn(state, 'c', futureTech.id), true);
  state.civilizations.c.alive = false;
  assert.equal(canLearn(state, 'c', futureTech.id), false);
});

function governanceState(government = 'republic', alive = true) {
  return {
    turn: 8,
    civilizations: { c: { id: 'c', alive, displayName: 'Civ C', government, cultureId: 'roman', stability: 70 } },
    resources: { c: { gold: 500, influence: 100 } },
    greatPeople: { gp1: { id: 'gp1', civId: 'c', alive: true, name: 'A Scholar', trait: 'scholar', turnsServed: 4 } },
  };
}

test('government actions enforce the active political system and reject invalid selections without spending', () => {
  const state = governanceState('republic');
  const before = structuredClone(state.resources.c);
  assert.equal(runGovernanceAction(state, 'c', 'royal_match').ok, false,
    'a republic cannot use dynastic royal-match actions');
  assert.deepEqual(state.resources.c, before);

  const g = state.governance.c;
  assert.equal(runGovernanceAction(state, 'c', 'elect_candidate', { candId: 'missing' }).ok, false,
    'elections cannot be forced outside an active election');
  g.electionDue = true;
  g.candidates = [{ id: 'valid', name: 'Valid Candidate', partyId: 'reformers', traitId: 'scholar', age: 40 }];
  assert.equal(runGovernanceAction(state, 'c', 'elect_candidate', { candId: 'missing' }).ok, false,
    'an invalid candidate ID must not silently elect someone else');
  assert.equal(runGovernanceAction(state, 'c', 'nominate_gp', { gpId: 'missing' }).ok, false,
    'an invalid Great Person ID must not silently nominate another person');
  assert.deepEqual(state.resources.c, before);

  const regime = governanceState('military_junta');
  const regimeBefore = regime.resources.c.influence;
  assert.equal(runGovernanceAction(regime, 'c', 'five_year_plan', { plan: 'free_gold' }).ok, false);
  assert.equal(regime.resources.c.influence, regimeBefore, 'invalid plan must not consume influence');

  const dead = governanceState('monarchy', false);
  assert.equal(runGovernanceAction(dead, 'c', 'royal_match').ok, false);
  assert.equal(dead.resources.c.influence, 100);
});

test('religious actions reject dead rulers, missing capitals and already-active wars without charging', () => {
  const faiths = Object.keys(FAITH_BY_ID);
  const faith = faiths[0];
  const rivalFaith = faiths.find(id => id !== faith);
  assert.ok(faith && rivalFaith);
  const state = {
    turn: 12,
    civilizations: {
      c: { id: 'c', alive: true, displayName: 'Civ C', faith, government: 'monarchy', capitalId: 'missing' },
      enemy: { id: 'enemy', alive: true, displayName: 'Rival', faith: rivalFaith },
      dead: { id: 'dead', alive: false, faith },
    },
    resources: {
      c: { influence: 100, gold: 500, stone: 100, manpower: 10 },
      dead: { influence: 100, gold: 500, stone: 100 },
    },
    religion: { c: { fervor: 90, stance: 'balanced' } },
    territories: {}, cities: {},
    diplomacy: { 'c|enemy': { status: 'war', since: 3 } },
  };
  const before = structuredClone(state.resources.c);
  assert.equal(runReligiousAction(state, 'c', 'grand_sanctuary').ok, false,
    'sanctuary cannot be charged when no owned capital city exists');
  assert.equal(runReligiousAction(state, 'c', 'call_holy_war', { targetId: 'enemy' }).ok, false,
    'holy war cannot be charged when the target is already at war');
  assert.deepEqual(state.resources.c, before);
  assert.equal(runReligiousAction(state, 'dead', 'set_rel_stance', { stance: 'orthodoxy' }).ok, false);
  assert.equal(state.resources.dead.influence, 100);
});

test('council assignments respect era unlocks and veteran promotions allocate stable IDs', () => {
  const state = {
    turn: 4,
    civilizations: { c: { id: 'c', alive: true, eraId: 'ancient', displayName: 'Civ C' } },
    research: { c: { known: [] } },
    councils: {},
    greatPeople: { gp1: { id: 'gp1', civId: 'c', alive: true, role: 'none', trait: 'scholar' } },
    armies: { army1: { id: 'army1', owner: 'c', name: 'First Army', units: { spearmen: 10 }, xp: { spearmen: 4 } } },
    meta: { nextIds: {} },
  };
  assert.equal(assignCouncilSeat(state, 'c', 'space', 'gp1'), false,
    'future council seats must not be staffed in the Ancient Era');
  assert.equal(assignCouncilSeat(state, 'c', 'steward', 'gp1'), true);
  assert.equal(toggleCouncilAuto(state, 'c', 'steward').ok, false,
    'Council automation still requires Code of Laws');

  const promoted = promoteVeteranFromArmy(state, 'c', 'army1');
  assert.ok(promoted);
  assert.equal(promoted.id, 'gp-0002');
  assert.equal(state.meta.nextIds.gp, 3);
  assert.equal(state.armies.army1.generalId, promoted.id);
});
