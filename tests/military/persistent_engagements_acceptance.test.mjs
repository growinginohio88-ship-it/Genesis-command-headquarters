import test from 'node:test';
import assert from 'node:assert/strict';

import { MAP, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../../honor-of-empires/web/src/sim/session.js';
import { createSystems, armyGroupStrength, armyTacticMultiplier } from '../../honor-of-empires/web/src/sim/systems.js';
import { unitsStrength } from '../../honor-of-empires/web/src/sim/effects.js';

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
  attacker.order = { stance: 'move', targetId: border.friendly };
  systems.militaryUpdates(state);
  assert.equal(attacker.territoryId, border.enemy, 'ordinary movement cannot silently disengage a fighting army');
  assert.ok(state.activeEngagements[engagement.key]?.lastRound, 'combat telemetry persists with the engagement');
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
  const rounds = report.phases.filter(r => r.phase !== 'withdrawal');
  assert.equal(rounds.length, 2, 'completed report retains the actual combat chronology');
  assert.deepEqual(rounds.map(r => r.round), [1, 2]);
  assert.ok(attacker.lastWithdrawalTurn === state.turn, 'voluntary withdrawal uses the existing retreat resolver');
});

test('multi-army combat strength is independent of army ordering and preserves each army profile', () => {
  const opts = settings(20261204);
  const preview = previewWorld(opts);
  const session = Session.newGame({
    settings: opts, people: opts.people, playerName: 'Army Group Strength Test',
    homelandId: preview.eligible[0], seed: preview.seed, world: preview.world,
  });
  const state = structuredClone(session.state);
  const civId = state.playerCivilizationId;
  const territoryId = preview.eligible[0];
  const veteran = {
    id: 'veteran-stack', owner: civId, territoryId,
    units: { spearmen: 5 }, hp: { spearmen: 1 }, xp: { spearmen: 5 },
    equip: { w: 3, a: 2 }, morale: 90, fatigue: 5, lowSupply: false,
    generalId: null, juniorIds: [], battlePlan: 'standard',
  };
  const damaged = {
    id: 'damaged-stack', owner: civId, territoryId,
    units: { spearmen: 5 }, hp: { spearmen: 0.45 }, xp: { spearmen: 0 },
    equip: { w: 0, a: 0 }, morale: 55, fatigue: 35, lowSupply: true,
    generalId: null, juniorIds: [], battlePlan: 'standard',
  };
  const options = { attacking: true, vs: { archers: 8 }, battleTerrain: territoryId };
  const grouped = armyGroupStrength(state, civId, [veteran, damaged], options);
  const reversed = armyGroupStrength(state, civId, [damaged, veteran], options);
  const expected = unitsStrength(state, civId, veteran.units, { ...options, army: veteran }) +
    unitsStrength(state, civId, damaged.units, { ...options, army: damaged });
  const oldFirstArmyProfile = unitsStrength(state, civId, { spearmen: 10 }, { ...options, army: veteran });

  assert.ok(Math.abs(grouped - reversed) < 1e-8, 'reordering armies must not change total battle strength');
  assert.ok(Math.abs(grouped - expected) < 1e-8, 'each army must retain its own HP, XP, equipment and supply profile');
  assert.notEqual(grouped, oldFirstArmyProfile, 'one army profile must not be copied across the whole merged force');
});

test('army group tactics use all participating commanders and remain order-independent', () => {
  const opts = settings(20261205);
  const preview = previewWorld(opts);
  const session = Session.newGame({
    settings: opts, people: opts.people, playerName: 'Army Group Tactics Test',
    homelandId: preview.eligible[0], seed: preview.seed, world: preview.world,
  });
  const state = structuredClone(session.state);
  const civId = state.playerCivilizationId;
  state.research[civId].known.push('chivalry');
  const army = (id, units, tactic) => ({ id, owner: civId, units, tactic });
  const own = [army('charge-wing', { cavalry: 5 }, 'charge'), army('skirmish-wing', { archers: 5 }, 'skirmish')];
  const enemy = [army('hold-line', { spearmen: 5 }, 'hold'), army('enemy-flank', { cavalry: 5 }, 'flank')];
  const forward = armyTacticMultiplier(state, own[0], enemy, false);
  const reverse = armyTacticMultiplier(state, own[0], [...enemy].reverse(), false);
  assert.ok(Math.abs(forward - reverse) < 1e-8, 'opponent insertion order must not alter an army tactic result');
  assert.notEqual(armyTacticMultiplier(state, own[0], enemy, false), armyTacticMultiplier(state, own[1], enemy, false), 'different army orders should be evaluated from their own troop composition and command');
});
