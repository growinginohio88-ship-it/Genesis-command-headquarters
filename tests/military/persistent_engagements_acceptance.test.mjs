import test from 'node:test';
import assert from 'node:assert/strict';

import { MAP, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../../honor-of-empires/web/src/sim/session.js';
import { createSystems } from '../../honor-of-empires/web/src/sim/systems.js';

function settings(seed) {
  return {
    difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix',
    naturalDisasters: true, wondersEnabled: true, pace: 'Standard',
    eventsMode: 'Standard', startingResources: 'Standard',
    customCapitalName: '', customColorHex: '', customFlagMotif: '',
    customTraits: [], startEra: 'ancient', selectedNationId: null,
    people: 'Woodland People', seed,
  };
}

test('land engagements persist across campaign turns and a player retreat resolves the battle', () => {
  const opts = settings(20261203);
  const preview = previewWorld(opts);
  assert.ok(preview.eligible.length, 'test world must contain a valid player start');
  const session = Session.newGame({
    settings: opts, people: opts.people, playerName: 'Combat Acceptance Realm',
    homelandId: preview.eligible[0], seed: preview.seed, world: preview.world,
  });
  const state = structuredClone(session.state);
  const playerId = state.playerCivilizationId;
  const enemyId = Object.keys(state.civilizations).find(id => id !== playerId && state.civilizations[id]?.alive);
  assert.ok(enemyId, 'test world must contain a rival civilization');
  let border = null;
  for (const id of MAP.ids) {
    if (state.cities?.[id]) continue;
    for (const adjacent of terr(id).adj || []) {
      if (state.cities?.[adjacent]) continue;
      const occupied = Object.values(state.armies || {}).some(a => a.territoryId === id || a.territoryId === adjacent);
      if (occupied) continue;
      border = { friendly: id, enemy: adjacent, enemyId };
      break;
    }
    if (border) break;
  }
  assert.ok(border, 'frozen map must contain an unoccupied adjacent territory pair');
  // Construct a temporary player/rival border in the test state; canonical map geometry is untouched.
  state.territories[border.friendly].owner = playerId;
  state.territories[border.enemy].owner = enemyId;
  const relationKey = [playerId, border.enemyId].sort().join('|');
  state.diplomacy[relationKey] ||= {};
  state.diplomacy[relationKey].status = 'war';
  state.turn = 1;

  const makeArmy = (id, owner) => ({
    id, owner, name: id, territoryId: border.enemy,
    units: { spearmen: 500 }, hp: { spearmen: 1 }, xp: { spearmen: 0 },
    morale: 100, fatigue: 0, organization: 100, lowSupply: false,
    generalId: null, order: null, auto: false,
  });
  const attacker = makeArmy('test_player_engagement_army', playerId);
  const defender = makeArmy('test_enemy_engagement_army', border.enemyId);
  state.armies[attacker.id] = attacker;
  state.armies[defender.id] = defender;

  const systems = createSystems();
  systems.militaryUpdates(state);
  const engagement = Object.values(state.activeEngagements || {}).find(e =>
    e.attackerArmyIds.includes(attacker.id) && e.defenderArmyIds.includes(defender.id)
  );
  assert.ok(engagement, 'first combat round must create a persistent engagement');
  assert.equal(engagement.rounds, 1);
  assert.equal(engagement.phase, 'engagement', 'Ancient battles retain the simple tactical baseline');

  state.turn += 1;
  systems.militaryUpdates(state);
  assert.equal(state.activeEngagements[engagement.key]?.rounds, 2,
    'the engagement must continue into the next campaign turn rather than resolve immediately');

  state.turn += 1;
  attacker.order = { stance: 'retreat', targetId: border.friendly };
  systems.militaryUpdates(state);
  assert.equal(state.activeEngagements[engagement.key], undefined,
    'a player-ordered withdrawal must close the active engagement');
  const report = (state.battleReports || []).find(b => b.attackerId === playerId && b.defenderId === border.enemyId);
  assert.ok(report, 'withdrawal must produce a battle report');
  assert.equal(report.attackerWins, false);
  assert.ok(report.durationTurns >= 2, 'battle report must retain its multi-turn duration');
  assert.ok(report.durationYears > 0, 'battle report must use the campaign calendar for elapsed time');
});
