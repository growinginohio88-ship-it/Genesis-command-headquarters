import test from 'node:test';
import assert from 'node:assert/strict';

import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { createSystems, tacticMult } from '../honor-of-empires/web/src/sim/systems.js';
import { TACTICS } from '../honor-of-empires/web/src/data/rules.js';
import {
  BATTLE_PHASES, BATTLE_TEMPO, battleTempo, engagementPhaseForRound, engagementFinalRound, phaseRoleFactor, battleDurationLabel,
} from '../honor-of-empires/web/src/sim/combat_operations.js';
import {
  setEngagementControl, engagementControlOf, chooseBattleCommand, phaseArmyMultiplier, engagedArmies, applyDisengagementLosses,
} from '../honor-of-empires/web/src/sim/battle_command.js';

test('R10: research depth and era tempo set the phases and length of a battle', () => {
  const industrial = BATTLE_TEMPO.industrial;
  assert.deepEqual([1, 2, 3, 4].map(r => engagementPhaseForRound(r, 4)), ['opening', 'main_engagement', 'maneuver', 'resolution']);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(r => engagementPhaseForRound(r, 4, industrial)),
    ['opening', 'main_engagement', 'main_engagement', 'main_engagement', 'maneuver', 'resolution']);
  assert.equal(engagementPhaseForRound(2, 1, BATTLE_TEMPO.ancient), 'engagement');
  assert.deepEqual([7, 8, 9, 10, 11, 12].map(r => engagementPhaseForRound(r, 4, industrial)),
    ['main_engagement', 'main_engagement', 'main_engagement', 'maneuver', 'resolution', 'main_engagement']);
  assert.equal(engagementPhaseForRound(4, 3, BATTLE_TEMPO.medieval), 'main_engagement');
  assert.equal(engagementPhaseForRound(20, 1, BATTLE_TEMPO.ancient), 'engagement');
  assert.equal(battleDurationLabel(750), '2 years 1 month');
  assert.equal(engagementFinalRound(1, BATTLE_TEMPO.ancient), 3);
  assert.equal(engagementFinalRound(3, BATTLE_TEMPO.medieval), 3);
  assert.equal(engagementFinalRound(4, BATTLE_TEMPO.modern), 4);
  assert.equal(engagementFinalRound(4, industrial), 6);
  assert.equal(battleTempo('ancient', 'industrial'), industrial, 'the more advanced side sets the tempo');
  assert.equal(battleDurationLabel(3 * BATTLE_TEMPO.ancient.roundDays), '3 days');
  assert.equal(battleDurationLabel(6 * industrial.roundDays), '4 months');
  for (const phase of Object.values(BATTLE_PHASES)) assert.ok(phase.text && phase.commands.includes('withdraw'), `${phase.id} lists its commands`);
});

test('R10: each phase favours different troops, suited plans, the general and supply', () => {
  assert.ok(phaseRoleFactor({ archers: 10 }, 'opening') > phaseRoleFactor({ horsemen: 10 }, 'opening'));
  assert.ok(phaseRoleFactor({ horsemen: 10 }, 'maneuver') > phaseRoleFactor({ archers: 10 }, 'maneuver'));
  assert.ok(phaseRoleFactor({ swordsmen: 10 }, 'main_engagement') > 1);
  const forest = phaseRoleFactor({ horsemen: 10 }, 'maneuver', 1);
  assert.ok(forest > 1 && forest < phaseRoleFactor({ horsemen: 10 }, 'maneuver', 0), 'broken ground blunts the cavalry edge');
  const state = { civilizations: { c: {} }, research: { c: { known: [] } }, greatPeople: { g: { alive: true, commanderRank: 7 } } };
  const army = { owner: 'c', units: { swordsmen: 10 }, generalId: null, lowSupply: false };
  const led = { ...army, generalId: 'g' }, hungry = { ...army, lowSupply: true };
  assert.ok(phaseArmyMultiplier(state, led, 'maneuver') > phaseArmyMultiplier(state, army, 'maneuver'), 'a general counts in the maneuver phase');
  assert.equal(phaseArmyMultiplier(state, led, 'opening'), phaseArmyMultiplier(state, army, 'opening'));
  assert.ok(phaseArmyMultiplier(state, army, 'maneuver', { plan: 'flank_encircle' }) > phaseArmyMultiplier(state, army, 'maneuver', { plan: 'standard' }));
  assert.equal(phaseArmyMultiplier(state, hungry, 'opening'), phaseArmyMultiplier(state, army, 'opening'), 'supply matters once fighting is sustained');
  assert.ok(phaseArmyMultiplier(state, hungry, 'main_engagement') < phaseArmyMultiplier(state, army, 'main_engagement'));
  assert.equal(phaseArmyMultiplier(state, hungry, 'engagement'), 1, 'single-phase battles keep the simple baseline');
});

test('R10: generals command delegated armies and the player can command, delegate or observe', () => {
  const state = {
    civilizations: { c: { eraId: 'medieval', isPlayer: true }, e: { eraId: 'medieval' } },
    research: { c: { known: ['chivalry'] }, e: { known: [] } }, greatPeople: { g: { alive: true } },
    armies: {}, activeEngagements: {},
  };
  const knights = { id: 'k', owner: 'c', units: { knights: 10 }, generalId: 'g' };
  const read = chooseBattleCommand(state, knights, { phaseId: 'main_engagement', enemyTactics: ['hold'], tacticMult });
  assert.equal(TACTICS[read.tactic].beats, 'hold', 'a general answers the tactic the enemy used last round');
  const drilled = chooseBattleCommand(state, { ...knights, generalId: null }, { phaseId: 'main_engagement', enemyTactics: ['hold'], tacticMult });
  assert.equal(drilled.tactic, 'charge', 'without a general, an army picks by its own troops');
  assert.equal(chooseBattleCommand(state, knights, { phaseId: 'maneuver', tacticMult }).plan, 'flank_encircle');
  assert.equal(chooseBattleCommand(state, knights, { phaseId: 'main_engagement', pressure: 70, tacticMult }).plan, 'hold_line');

  state.armies = { k: knights, x: { id: 'x', owner: 'e', units: { spearmen: 5 } } };
  assert.equal(engagementControlOf(state, state.armies.x), 'delegate', 'AI realms always delegate');
  assert.equal(engagementControlOf(state, knights), 'command');
  assert.equal(engagementControlOf(state, { ...knights, auto: true }), 'delegate', 'the older automation switch still delegates');
  assert.equal(setEngagementControl(state, 'c', 'missing', 'delegate').ok, false);
  state.activeEngagements.b = { key: 'b', attackerArmyIds: ['k'], defenderArmyIds: ['x'] };
  assert.equal(setEngagementControl(state, 'c', 'b', 'retreat').ok, false);
  for (const mode of ['delegate', 'observe', 'command']) {
    assert.equal(setEngagementControl(state, 'c', 'b', mode).ok, true);
    assert.equal(engagementControlOf(state, knights), mode);
    assert.equal(state.activeEngagements.b.control.c, mode);
  }
});

test('R10: a telegraph-era battle runs its phases, logs them, keeps standing orders and prices withdrawal by phase', () => {
  const opts = {
    difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard',
    eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '',
    customTraits: [], startEra: 'ancient', selectedNationId: null, people: 'Woodland People', seed: 20261210,
  };
  const preview = previewWorld(opts);
  const session = Session.newGame({ settings: opts, people: opts.people, playerName: 'R10 Battle Test', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
  const state = structuredClone(session.state);
  const pid = state.playerCivilizationId;
  const eid = Object.keys(state.civilizations).find(id => id !== pid && state.civilizations[id]?.alive);
  let border = null;
  for (const id of MAP.ids) {
    if (state.cities?.[id]) continue;
    const adjacent = (terr(id).adj || []).find(adj => !state.cities?.[adj] && !Object.values(state.armies).some(a => a.territoryId === id || a.territoryId === adj));
    if (adjacent) { border = { friendly: id, enemy: adjacent }; break; }
  }
  assert.ok(border);
  state.territories[border.friendly].owner = pid;
  state.territories[border.enemy].owner = eid;
  const key = [pid, eid].sort().join('|');
  state.diplomacy[key] ||= {};
  state.diplomacy[key].status = 'war';
  for (const id of [pid, eid]) { state.research[id].known.push('chivalry', 'telegraph', 'total_war'); state.civilizations[id].eraId = 'industrial'; }
  state.turn = 1;
  const army = (id, owner, units) => ({
    id, owner, name: id, territoryId: border.enemy, units, hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])), xp: {},
    morale: 100, fatigue: 0, organization: 100, lowSupply: false, generalId: null, order: null, auto: false, battlePlan: 'standard',
  });
  state.armies.mine = { ...army('mine', pid, { rifle_division: 40, armored_division: 10 }), battleControl: 'delegate' };
  state.armies.theirs = army('theirs', eid, { rifle_division: 45, field_artillery: 10 });
  const systems = createSystems();

  systems.militaryUpdates(state);
  const engagement = Object.values(state.activeEngagements).find(e => e.attackerArmyIds.includes('mine'));
  assert.ok(engagement);
  assert.equal(engagement.phase, 'opening');
  assert.equal(engagement.nextPhase, 'main_engagement');
  assert.equal(engagement.finalRound, 6);
  assert.equal(state.armies.mine.battlePlan, 'standard', 'a general\'s choices never overwrite standing orders');
  assert.equal(state.armies.mine.battleCommand, undefined);

  // Breaking off after the opening costs a third of breaking off from the locked main lines.
  const costAfter = (phase) => {
    const copy = structuredClone(state);
    Object.values(copy.activeEngagements)[0].phase = phase;
    const before = engagedArmies(copy);
    copy.armies.mine.territoryId = border.friendly;
    return applyDisengagementLosses(copy, before)[0]?.loss;
  };
  const open = costAfter('opening'), locked = costAfter('main_engagement');
  assert.ok(open > 0 && locked > open);
  assert.ok(Math.abs(locked - Math.min(0.2, open * 3)) < 1e-9);

  // Preserve two fit forces through the first cycle to exercise a deliberately contested operation.
  for (let turn = 2; turn <= 7; turn++) {
    for (const id of ['mine', 'theirs']) {
      assert.ok(state.armies[id], 'force remains on the field before the next phase');
      Object.assign(state.armies[id], { morale: 100, fatigue: 0, organization: 100, combatResolve: 100,
        units: id === 'mine' ? { rifle_division: 40, armored_division: 10 } : { rifle_division: 45, field_artillery: 10 },
        hp: { rifle_division: 1, armored_division: 1, field_artillery: 1 } });
    }
    state.turn = turn; systems.militaryUpdates(state);
    assert.ok(state.activeEngagements[engagement.key], 'fit contested forces are not forced to withdraw at the cycle boundary');
    assert.equal(engagement.phase, engagementPhaseForRound(turn, 4, BATTLE_TEMPO.industrial));
  }
  assert.equal(engagement.rounds, 7);
  assert.equal(engagement.phase, 'main_engagement');
  // Exhaust the opposing force; even a technology or commander bonus cannot prevent morale failure.
  Object.assign(state.armies.theirs, { morale: 0, fatigue: 100 });
  state.turn = 8; systems.militaryUpdates(state);
  assert.equal(state.activeEngagements[engagement.key], undefined);
  const report = state.battleReports.find(b => b.attackerId === pid && b.defenderId === eid);
  assert.ok(report && ['collapse', 'morale', 'withdrawal'].includes(report.decidedBy));
  for (const p of report.phases.filter(p => p.phase !== 'withdrawal')) {
    assert.equal(p.phase, engagementPhaseForRound(p.round, 4, BATTLE_TEMPO.industrial));
    assert.ok(p.attackerDelegated);
  }
});
