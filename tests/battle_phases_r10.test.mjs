import test from 'node:test';
import assert from 'node:assert/strict';

import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { createSystems, tacticMult, marchOrder } from '../honor-of-empires/web/src/sim/systems.js';
import { TACTICS, tacticBeats } from '../honor-of-empires/web/src/data/rules.js';
import {
  BATTLE_PHASES, BATTLE_TEMPO, battleTempo, engagementPhaseForRound, phaseRoleFactor, battleDurationLabel,
  phaseCycle, battleRound, domainPhase, phaseStage, combatPhases, assessEngagement,
} from '../honor-of-empires/web/src/sim/combat_operations.js';
import {
  setEngagementControl, engagementControlOf, chooseBattleCommand, phaseArmyMultiplier, withdrawalTerms,
} from '../honor-of-empires/web/src/sim/battle_command.js';

test('R10: research sets the phases, era tempo sets their length, and phases run in cycles after one opening', () => {
  const industrial = BATTLE_TEMPO.industrial;
  assert.deepEqual([1, 2, 3, 4, 5].map(r => engagementPhaseForRound(r, 4)), ['opening', 'main_engagement', 'maneuver', 'assessment', 'main_engagement']);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(r => engagementPhaseForRound(r, 4, industrial)),
    ['opening', 'main_engagement', 'main_engagement', 'main_engagement', 'maneuver', 'assessment', 'main_engagement']);
  assert.equal(engagementPhaseForRound(2, 1, BATTLE_TEMPO.ancient), 'engagement');
  assert.deepEqual([7, 8, 9, 10, 11, 12].map(r => engagementPhaseForRound(r, 4, industrial)),
    ['main_engagement', 'main_engagement', 'main_engagement', 'maneuver', 'assessment', 'main_engagement']);
  assert.equal(engagementPhaseForRound(4, 3, BATTLE_TEMPO.medieval), 'main_engagement');
  assert.equal(engagementPhaseForRound(20, 1, BATTLE_TEMPO.ancient), 'engagement');
  assert.equal(battleDurationLabel(750), '2 years 1 month');
  assert.deepEqual(phaseCycle('simple', BATTLE_TEMPO.ancient), ['engagement', 'engagement', 'engagement']);
  assert.deepEqual(phaseCycle('commanded', BATTLE_TEMPO.medieval), ['opening', 'main_engagement', 'maneuver']);
  assert.deepEqual(phaseCycle('industrial', industrial), ['preparation', 'offensive', 'offensive', 'offensive', 'exploitation', 'consolidation']);
  assert.deepEqual(phaseCycle('industrial', industrial, 'land', { sustained: true }), ['offensive', 'offensive', 'offensive', 'exploitation', 'consolidation']);
  assert.equal(phaseCycle('industrial', BATTLE_TEMPO.modern).length, 4);
  assert.equal(phaseCycle('naval_advanced', industrial, 'naval').length, 4, 'the long main engagement is a land rule');
  assert.equal(domainPhase('industrial', 7, industrial), 'offensive', 'the opening is fought once; an undecided battle returns to its main engagement');
  assert.deepEqual([6, 11, 16].map(r => battleRound('industrial', r, industrial).endsCycle), [true, true, true], 'the commanders assess the field at the end of every cycle');
  assert.deepEqual(battleRound('industrial', 6, industrial), { phase: 'consolidation', cycle: 1, position: 6, cycleLength: 6, endsCycle: true, nextPhase: 'offensive', nextAssessmentRound: 11 });
  assert.equal(domainPhase('simple', 20, BATTLE_TEMPO.ancient), 'engagement');
  for (const profile of ['simple', 'commanded', 'industrial', 'networked', 'naval_ocean', 'naval_advanced']) {
    const stages = combatPhases(profile).map(phaseStage);
    assert.ok(stages.every(stage => BATTLE_PHASES[stage]), `${profile} phases use the shared stage rules`);
    if (stages.length > 1) assert.deepEqual(stages.slice(0, 3), ['opening', 'main_engagement', 'maneuver'], `${profile} follows the stage order`);
  }
  assert.equal(battleTempo('ancient', 'industrial'), industrial, 'the more advanced side sets the tempo');
  assert.equal(battleDurationLabel(3 * BATTLE_TEMPO.ancient.roundDays), '3 days');
  assert.equal(battleDurationLabel(6 * industrial.roundDays), '4 months');
  for (const phase of Object.values(BATTLE_PHASES)) assert.ok(phase.text && phase.commands.includes('withdraw'), `${phase.id} lists its commands`);
  assert.equal(assessEngagement({ pressure: 130, attackerResolve: 60, defenderResolve: 60 }), null, 'forces that still hold fight on, even when one side is ahead');
  assert.equal(assessEngagement({ pressure: 105, attackerResolve: 60, defenderResolve: 60 }), null, 'an even fight between willing armies goes on');
  assert.equal(assessEngagement({ pressure: 105, attackerResolve: 60, defenderResolve: 60, defenderMorale: 20 }), 'attacker', 'a side whose morale has given way falls back');
  assert.equal(assessEngagement({ pressure: 140, attackerMorale: 30 }), 'defender', 'strength does not hold troops whose morale has given way');
  assert.equal(assessEngagement({ pressure: 100, attackerResolve: 30, defenderResolve: 90, attackerMorale: 20, defenderMorale: 25 }), 'defender', 'when both have given way, resolve counts with strength');
  assert.equal(assessEngagement({ pressure: 100, attackerMorale: 20, defenderMorale: 25 }), 'stalemate', 'when both sides are spent and neither has the edge, the attack stalls');
});

test('R10: each phase favors different troops, suited plans, the general and supply', () => {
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
  assert.equal(phaseRoleFactor({ armored_division: 5 }, 'exploitation'), phaseRoleFactor({ armored_division: 5 }, 'maneuver'), 'named phases use their stage');
  assert.ok(phaseArmyMultiplier(state, led, 'consolidation') > phaseArmyMultiplier(state, army, 'consolidation'));
});

test('R10: generals command delegated armies and the player can command, delegate or observe', () => {
  const state = {
    civilizations: { c: { eraId: 'medieval', isPlayer: true }, e: { eraId: 'medieval' } },
    research: { c: { known: ['chivalry'] }, e: { known: [] } }, greatPeople: { g: { alive: true } },
    armies: {}, activeEngagements: {},
  };
  const knights = { id: 'k', owner: 'c', units: { knights: 10 }, generalId: 'g' };
  const read = chooseBattleCommand(state, knights, { phaseId: 'main_engagement', enemyTactics: ['hold'], tacticMult });
  assert.ok(tacticBeats(read.tactic, 'hold'), 'a general answers the tactic the enemy used last round');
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

test('R10: a telegraph-era battle runs its phases in cycles, logs them, keeps standing orders and prices withdrawal by phase', () => {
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
  assert.equal(engagement.combatProfile, 'industrial');
  assert.equal(engagement.phase, 'preparation');
  assert.equal(engagement.nextPhase, 'offensive');
  assert.equal(engagement.cycleLength, 6);
  assert.equal(engagement.nextAssessmentRound, 6);
  assert.equal(state.armies.mine.battlePlan, 'standard', 'a general\'s choices never overwrite standing orders');
  assert.equal(state.armies.mine.battleCommand, undefined);

  // Breaking off after the opening barrage costs a third of breaking off from the locked main lines.
  assert.equal(withdrawalTerms(state, state.armies.mine).lossScale, BATTLE_PHASES.opening.withdrawLoss);
  const costAfter = (phase) => {
    const copy = structuredClone(state);
    copy.activeEngagements[engagement.key].phase = phase;
    copy.turn = 2;
    copy.armies.mine.order = { stance: 'retreat', targetId: border.friendly };
    systems.militaryUpdates(copy);
    assert.equal(copy.armies.mine.territoryId, border.friendly);
    const report = copy.battleReports.find(b => b.attackerId === pid && b.defenderId === eid);
    assert.equal(report.decidedBy, 'withdrawal');
    const withdrawal = report.phases.find(r => r.phase === 'withdrawal');
    assert.equal(withdrawal.fromPhase, phase, 'the battle log records the phase the army broke off from');
    return withdrawal.lossPct;
  };
  const open = costAfter('preparation'), locked = costAfter('offensive');
  assert.ok(open > 0 && locked > open * 2.5, `withdrawal after the opening ${open}% vs main lines ${locked}%`);

  // Two fit forces are kept fresh through the first cycle and into the second: at the assessment the
  // commanders fight on, and the battle returns to its offensive instead of a new preparation.
  for (let turn = 2; turn <= 7; turn++) {
    for (const id of ['mine', 'theirs']) {
      assert.ok(state.armies[id], 'force remains on the field before the next phase');
      Object.assign(state.armies[id], { morale: 100, fatigue: 0, organization: 100, combatResolve: 100,
        units: id === 'mine' ? { rifle_division: 40, armored_division: 10 } : { rifle_division: 45, field_artillery: 10 },
        hp: { rifle_division: 1, armored_division: 1, field_artillery: 1 } });
    }
    state.turn = turn; systems.militaryUpdates(state);
    assert.ok(state.activeEngagements[engagement.key], 'fit contested forces are not forced to withdraw at the cycle boundary');
    assert.equal(engagement.phase, domainPhase('industrial', turn, BATTLE_TEMPO.industrial));
  }
  assert.equal(engagement.rounds, 7);
  assert.equal(engagement.cycle, 2);
  assert.equal(engagement.phase, 'offensive', 'the preparation is fought once');
  assert.equal(engagement.log.find(r => r.round === 6)?.assessment, 'continue', 'the commanders assessed the field and fought on');
  // Exhaust the opposing force: broken morale ends the battle, whatever technology or commander it has.
  Object.assign(state.armies.theirs, { morale: 0, fatigue: 100 });
  state.turn = 8; systems.militaryUpdates(state);
  assert.equal(state.activeEngagements[engagement.key], undefined);
  const report = state.battleReports.find(b => b.attackerId === pid && b.defenderId === eid);
  assert.ok(report && ['collapse', 'morale', 'withdrawal'].includes(report.decidedBy));
  // The report keeps the battle log the battle screen shows (the last 12 entries).
  const rounds = report.phases.filter(r => r.phase !== 'withdrawal');
  assert.ok(rounds.length > 0 && rounds.length <= 12);
  assert.ok(rounds.every(r => r.phase === domainPhase('industrial', r.round, BATTLE_TEMPO.industrial)), 'phases are fought in order, cycle after cycle');
  assert.ok(rounds.every(r => BATTLE_PHASES[r.phase]?.name && Number.isFinite(r.pressure)), 'every logged phase has a name and the pressure for the battle screen');
  assert.ok(rounds.every(r => r.attackerDelegated && r.attackerPlans.length && r.attackerTactics.length), 'the delegated army was commanded by its general');
  for (const r of rounds) if (battleRound('industrial', r.round, BATTLE_TEMPO.industrial).endsCycle) assert.ok(r.assessment, 'commanders assess the field at the end of each cycle');
  assert.equal(report.battleDays, report.durationTurns * BATTLE_TEMPO.industrial.roundDays);
});

test('CEO-SEQ-001: armies march defender first, then by initiative (command skill plus speed), then by id', () => {
  const army = (id, owner, units, order, generalId = null) => ({ id, owner, units, order, generalId });
  const state = {
    civilizations: { x: {}, y: {} },
    greatPeople: { g: { id: 'g', alive: true, commanderRank: 3, attributes: { command: 50 } } },
    armies: {
      a1: army('a1', 'x', { horsemen: 4 }, { stance: 'attack', targetId: 't' }),
      b2: army('b2', 'y', { warriors: 4 }, { stance: 'move', targetId: 't' }),
      b1: army('b1', 'y', { warriors: 4 }, { stance: 'defend', targetId: 't' }),
      c1: army('c1', 'y', { horsemen: 4 }, null),
      a2: army('a2', 'x', { warriors: 4 }, { stance: 'raid', targetId: 't' }, 'g'),
    },
  };
  // Not attacking first: the faster c1, then b1 and b2 by id. Then the attackers: a2 has a general
  // (command 7) and outranks the faster but unled a1.
  assert.deepEqual(marchOrder(state).map(a => a.id), ['c1', 'b1', 'b2', 'a2', 'a1']);
});
