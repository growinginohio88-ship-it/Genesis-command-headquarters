import test from 'node:test';
import assert from 'node:assert/strict';

import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { ERAS, TECH_BY_ID, UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import {
  MAP,
  createInitialState,
  eligibleStarts,
  generateWorld,
  historicalNationAnchor,
  terr,
} from '../honor-of-empires/web/src/sim/world.js';

const EXPECTED_START_UNITS = {
  bronze: ['composite_archers', 'hoplites', 'chariots'],
  iron: ['legionaries', 'horse_archers', 'catapult'],
  medieval: ['men_at_arms', 'longbowmen', 'knights', 'trebuchet'],
  renaissance: ['musketeers', 'cuirassiers', 'field_artillery'],
  // tanks belong to Mechanised Warfare, which an 1871 start still has to research
  industrial: ['rifle_division', 'cavalry_division', 'artillery_corps'],
  modern: ['motorised_infantry', 'main_battle_tank', 'fighter_wing', 'artillery_corps'],
  future: ['powered_armour', 'hover_tank', 'assault_walker', 'starfighter_wing', 'plasma_artillery'],
};

function distanceDegrees(a, b) {
  let dLon = Math.abs(a[0] - b[0]) % 360;
  if (dLon > 180) dLon = 360 - dLon;
  dLon *= Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180);
  return Math.hypot(dLon, a[1] - b[1]);
}

test('the complete historical roster has unique identities and valid homeland anchors', () => {
  assert.equal(ROSTER.length, 335, 'the combined roster must retain 255 source nations plus 80 approved additions');
  const ids = ROSTER.map(n => n.id);
  assert.equal(new Set(ids).size, ids.length, 'roster nation IDs must be unique');

  for (const era of ERAS) {
    const entries = ROSTER.filter(n => n.era === era.id);
    assert.ok(entries.length > 0, `missing playable roster for ${era.id}`);
    for (const nation of entries) {
      const anchor = historicalNationAnchor(nation);
      assert.ok(Array.isArray(anchor) && anchor.length === 2, `${nation.id} needs a longitude/latitude anchor`);
      assert.ok(Number.isFinite(anchor[0]) && anchor[0] >= -180 && anchor[0] <= 180, `${nation.id} longitude is invalid`);
      assert.ok(Number.isFinite(anchor[1]) && anchor[1] >= -90 && anchor[1] <= 90, `${nation.id} latitude is invalid`);
    }
  }
});

for (const era of ERAS) {
  test(`${era.id}: selected nation, AI roster, homeland, capital, forces and technology are era-correct`, () => {
    const nation = ROSTER.find(n => n.era === era.id);
    assert.ok(nation, `no representative nation for ${era.id}`);

    const seed = 20261201 + era.index;
    const settings = {
      seed,
      startEra: era.id,
      selectedNationId: nation.id,
      aiDensity: 'Low',
      difficulty: 'Classic',
      startingResources: 'Normal',
    };
    const world = generateWorld({
      seed,
      startEra: era.id,
      selectedNationId: nation.id,
      aiDensity: settings.aiDensity,
      difficulty: settings.difficulty,
    });

    const aiNations = Object.values(world.civs);
    assert.ok(aiNations.length > 0, 'scenario must populate AI civilizations');
    for (const ai of aiNations) {
      if (era.id === 'ancient') {
        assert.equal(ai.nationId, null, 'Ancient AI continues to use the six founding-culture generation model');
      } else {
        const rosterNation = ROSTER.find(n => n.id === ai.nationId);
        assert.ok(rosterNation, `${ai.displayName} must resolve to a roster nation`);
        assert.equal(rosterNation.era, era.id, `${ai.displayName} must come from the selected era`);
        assert.notEqual(ai.nationId, nation.id, 'the selected player nation must not also be assigned to AI');
      }
      assert.equal(world.owners.get(ai.capitalId), ai.id, 'AI capital territory must be owned by its civilization');
    }

    const starts = eligibleStarts(world.owners, nation.people, nation.id);
    assert.ok(starts.length > 0, `${nation.name} needs at least one eligible homeland`);
    const homelandId = starts[0];
    const anchor = historicalNationAnchor(nation);
    const homeland = terr(homelandId);
    assert.ok(homeland, 'selected homeland must exist on the frozen map');
    assert.ok(distanceDegrees(anchor, [homeland.lon, homeland.lat]) <= 40,
      `${nation.name} homeland should remain near its historical anchor`);

    const state = createInitialState({
      seed,
      settings,
      playerName: nation.name,
      people: nation.people,
      homelandId,
      world,
    });
    const player = state.civilizations['civ-player'];
    assert.equal(player.nationId, nation.id);
    assert.equal(player.eraId, era.id);
    assert.equal(player.capitalId, homelandId);
    assert.equal(state.calendar.eraId, era.id);
    assert.equal(state.territories[homelandId].owner, player.id);
    assert.ok(state.cities[homelandId], 'player capital must have a city');
    assert.ok(state.cities[homelandId].garrison, 'player capital must have a garrison');
    assert.equal(Object.keys(state.territories).length, MAP.ids.length, 'scenario must preserve every canonical map territory');

    for (const civ of Object.values(state.civilizations)) {
      assert.ok(civ.capitalId && state.territories[civ.capitalId], `${civ.displayName} must have a valid capital territory`);
      assert.equal(state.territories[civ.capitalId].owner, civ.id, `${civ.displayName} must own its capital`);
      assert.ok(state.cities[civ.capitalId], `${civ.displayName} capital must have a city`);
      assert.ok(state.cities[civ.capitalId].garrison, `${civ.displayName} capital must have a garrison`);
      const resources = state.resources[civ.id];
      for (const key of ['food', 'wood', 'stone', 'gold', 'influence', 'manpower']) {
        assert.ok(Number.isFinite(resources[key]) && resources[key] > 0, `${civ.displayName} needs positive ${key}`);
      }
      assert.ok(state.research[civ.id], `${civ.displayName} needs a research state`);
    }

    const playerArmy = Object.values(state.armies).find(a => a.owner === player.id && a.territoryId === homelandId);
    assert.ok(playerArmy, 'player capital must have a starting army');
    for (const unitId of EXPECTED_START_UNITS[era.id] || []) {
      assert.ok(UNIT_BY_ID[unitId], `configured ${era.id} starting unit ${unitId} must exist in the unit registry`);
      assert.ok(playerArmy.units[unitId] >= 1, `player must start with ${unitId} in ${era.id}`);
    }
    for (const system of era.systems || []) {
      if (system.tech && TECH_BY_ID[system.tech]) {
        if(TECH_BY_ID[system.tech].repeatable){assert.ok(!state.research[player.id].known.includes(system.tech),'repeatable research starts uncompleted');continue;}
        // a system marked `arrives` is one the age still has to discover (trenches, fronts, Total War, oil)
        if(system.arrives){assert.ok(!state.research[player.id].known.includes(system.tech),`${system.name} must still be ahead of a ${era.id} start`);continue;}
        assert.ok(state.research[player.id].known.includes(system.tech),
          `the established ${era.id} system ${system.name} must be available at start`);
      }
    }
  });
}

test('a nation from the wrong era cannot be silently used for a later-era start', () => {
  const ancient = ROSTER.find(n => n.era === 'ancient');
  assert.ok(ancient);
  assert.throws(() => generateWorld({
    seed: 20261231,
    startEra: 'modern',
    selectedNationId: ancient.id,
    aiDensity: 'Low',
  }), /does not belong to the selected start era/i);
});
