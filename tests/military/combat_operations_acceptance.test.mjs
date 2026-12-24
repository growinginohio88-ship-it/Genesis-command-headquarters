import test from 'node:test';
import assert from 'node:assert/strict';

import { setAirMission } from '../../honor-of-empires/web/src/sim/warfare_24.js';
import { orbitalFleetPower, resolveOrbitalEngagements } from '../../honor-of-empires/web/src/sim/galactic_war.js';
import { TECH_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { GREAT_PERSON_TRAITS } from '../../honor-of-empires/web/src/data/cultures.js';

import {
  COMBAT_CAPABILITIES,
  combatCapabilityUnlocked,
  availableCombatCapabilities,
  tacticalPhaseDepth,
  combatResolveForArmy,
  withdrawalCapabilityForArmy,
  applyCombatOutcome,
  advanceCombatReadiness,
  advanceFrontOperations,
  combatReadinessMultiplier,
  engagementPhaseForRound,
  engagementPhaseIntensity,
  tacticalCommandExecution,
  delegatedBattlePlan,
  combatProfile, combatPhases, domainPhase, domainForceProfile, domainPhaseModifier, sharedCombatProfile,
  engagementShouldCollapse,
  airCombatLossShare,
} from '../../honor-of-empires/web/src/sim/combat_operations.js';

function state(known = []) {
  return {
    turn: 4,
    research: { c: { known } },
    civilizations: { c: { id: 'c', alive: true } },
    greatPeople: { g: { id: 'g', alive: true, commanderRank: 5, attributes: { command: 70 } } },
    armies: {},
    fronts: {},
  };
}

test('new military capabilities are unlocked only by their researched prerequisites', () => {
  const s = state([]);
  assert.equal(combatCapabilityUnlocked(s, 'c', 'air_wings'), false);
  assert.equal(combatCapabilityUnlocked(s, 'c', 'orbital_operations'), false);
  assert.equal(combatCapabilityUnlocked(s, 'c', 'directed_energy'), false);
  s.research.c.known.push('aviation', 'orbital_mechanics', 'laser_weapons');
  assert.equal(combatCapabilityUnlocked(s, 'c', 'air_wings'), true);
  assert.equal(combatCapabilityUnlocked(s, 'c', 'orbital_operations'), true);
  assert.equal(combatCapabilityUnlocked(s, 'c', 'directed_energy'), true);
  assert.ok(availableCombatCapabilities(s, 'c').includes('air_wings'));
  assert.deepEqual(COMBAT_CAPABILITIES.air_wings.requires, ['aviation']);
});

test('every combat capability is gated by valid existing research technology IDs', () => {
  for (const [id, capability] of Object.entries(COMBAT_CAPABILITIES)) {
    assert.ok(capability.label, `${id} needs a player-facing label`);
    assert.ok(Array.isArray(capability.requires) && capability.requires.length > 0, `${id} needs at least one research prerequisite`);
    for (const techId of capability.requires) {
      assert.ok(TECH_BY_ID[techId], `${id} references missing technology ${techId}`);
    }
  }
  const s = state(['orbital_mechanics']);
  assert.equal(combatCapabilityUnlocked(s, 'c', 'orbital_logistics'), false);
  s.research.c.known.push('orbital_logistics');
  assert.equal(combatCapabilityUnlocked(s, 'c', 'orbital_logistics'), true);
});

test('tactical depth grows through technology rather than campaign date', () => {
  const s = state([]);
  assert.equal(tacticalPhaseDepth(s, 'c'), 1);
  s.research.c.known.push('chivalry');
  assert.equal(tacticalPhaseDepth(s, 'c'), 3);
  s.research.c.known.push('telegraph');
  assert.equal(tacticalPhaseDepth(s, 'c'), 4);
});

test('Combat Resolve is distinct from troop count and responds to morale, fatigue and supply', () => {
  const s = state([]);
  const army = { owner: 'c', generalId: 'g', units: { spearmen: 10 }, hp: { spearmen: 1 }, morale: 90, fatigue: 5, organization: 90 };
  const strong = combatResolveForArmy(s, army);
  army.morale = 25;
  army.fatigue = 80;
  army.lowSupply = true;
  assert.ok(combatResolveForArmy(s, army) < strong);
  assert.ok(combatReadinessMultiplier(s, [army]) < combatReadinessMultiplier(s, [{ ...army, morale: 95, fatigue: 0, lowSupply: false }]));
});

test('Combat Resolve benefits from combined-arms composition and researched command doctrine', () => {
  const s = state([]);
  const single = { owner: 'c', units: { spearmen: 10 }, hp: { spearmen: 1 }, morale: 80, fatigue: 10, organization: 80 };
  const combined = { ...single, units: { spearmen: 5, archers: 5 }, hp: { spearmen: 1, archers: 1 } };
  const baseline = combatResolveForArmy(s, single);
  assert.ok(combatResolveForArmy(s, combined) > baseline);
  s.research.c.known.push('chivalry', 'telegraph', 'computers', 'neural_command');
  assert.ok(combatResolveForArmy(s, single) > baseline);
  const generalTrait = GREAT_PERSON_TRAITS.find(trait => trait.general && (trait.general.attackPct || trait.general.defensePct || trait.general.siege));
  assert.ok(generalTrait, 'Great Person registry must include commander traits');
  s.greatPeople.g.trait = generalTrait.id;
  const commanded = { ...single, generalId: 'g' };
  assert.ok(combatResolveForArmy(s, commanded) > combatResolveForArmy(s, { ...commanded, generalId: null }));
});

test('battle outcomes reduce morale and increase fatigue; readiness recovers once per turn', () => {
  const s = state([]);
  const army = { id: 'a', owner: 'c', generalId: 'g', units: { spearmen: 10 }, hp: { spearmen: 1 }, morale: 75, fatigue: 10 };
  s.armies.a = army;
  const result = applyCombatOutcome(s, army, { casualtyShare: 0.3, won: false });
  assert.ok(result.morale < 75);
  assert.ok(result.fatigue > 10);
  const tired = army.fatigue;
  s.turn += 1;
  advanceCombatReadiness(s);
  assert.ok(army.fatigue < tired);
  const once = army.fatigue;
  advanceCombatReadiness(s);
  assert.equal(army.fatigue, once);
});

test('researched mobility and command technologies improve withdrawal capability', () => {
  const base = state([]);
  const army = { owner: 'c', units: { cavalry: 8 }, morale: 80, mobility: 65 };
  const before = withdrawalCapabilityForArmy(base, army);
  base.research.c.known.push('the_wheel', 'railways', 'combustion', 'telegraph', 'computers', 'neural_command');
  const after = withdrawalCapabilityForArmy(base, army);
  assert.ok(after > before);
});

test('withdrawal capability responds to encirclement and blocked routes', () => {
  const s = state([]);
  const army = { owner: 'c', generalId: 'g', units: { cavalry: 8 }, morale: 90, mobility: 90 };
  const open = withdrawalCapabilityForArmy(s, army);
  const trapped = withdrawalCapabilityForArmy(s, army, { encircled: true, routeBlocked: true });
  assert.ok(open > trapped);
});

test('Mechanised Warfare fronts receive persistent campaign operation records without requiring save migration', () => {
  const s = state(['mechanized_warfare']);
  s.armies.a = { id: 'a', owner: 'c', units: { rifle_division: 2 }, morale: 70 };
  s.fronts.f = { id: 'f', owner: 'c', enemy: 'enemy', armies: ['a'], line: ['t1', 't2'] };
  assert.equal(advanceFrontOperations(s), 1);
  assert.equal(s.fronts.f.operation.kind, 'front_operation');
  assert.equal(s.fronts.f.operation.sectorCount, 2);
  assert.equal(advanceFrontOperations(s), 0);
});

test('strategic bombing mission stays locked until its own technology is researched', () => {
  const s = state(['aviation']);
  assert.equal(setAirMission(s, 'c', 'superiority').ok, true);
  const locked = setAirMission(s, 'c', 'bombing');
  assert.equal(locked.ok, false);
  assert.match(locked.reason, /Strategic Bombing/);
  s.research.c.known.push('strategic_bombing');
  assert.equal(setAirMission(s, 'c', 'bombing').ok, true);
});

test('future orbital fleets fight at war and damage only orbital unit stacks', () => {
  const s = state(['orbital_mechanics', 'starfighters']);
  s.civilizations.c.eraId = 'future';
  s.civilizations.enemy = { id: 'enemy', alive: true, eraId: 'future', displayName: 'Rival Empire' };
  s.research.enemy = { known: ['orbital_mechanics', 'starfighters'] };
  s.diplomacy ??= {};
  s.diplomacy['c|enemy'] = { status: 'war' };
  s.armies = {
    own: {
      id: 'own', owner: 'c', units: { starfighter_wing: 5, rifle_division: 4 },
      hp: { starfighter_wing: 1, rifle_division: 1 }, xp: { starfighter_wing: 2 },
    },
    rival: {
      id: 'rival', owner: 'enemy', units: { starfighter_wing: 3, rifle_division: 4 },
      hp: { starfighter_wing: 1, rifle_division: 1 }, xp: { starfighter_wing: 1 },
    },
  };
  const ownPower = orbitalFleetPower(s, 'c');
  assert.ok(ownPower > 0);
  const messages = [];
  assert.equal(resolveOrbitalEngagements(s, message => messages.push(message)), 1);
  assert.equal(resolveOrbitalEngagements(s, message => messages.push(message)), 0,
    'orbital combat must resolve at most once per campaign turn');
  assert.equal(s.armies.own.units.rifle_division, 4);
  assert.equal(s.armies.rival.units.rifle_division, 4);
  assert.ok(s.armies.own.hp.starfighter_wing < 1);
  assert.ok(s.armies.rival.hp.starfighter_wing < 1);
  assert.equal(s.orbitalBattleReports.length, 1);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].kind, 'battle');
});

test('orbital fleet combat requires unit research and declared war, not an era label', () => {
  const s = state(['orbital_mechanics']);
  s.civilizations.c.eraId = 'modern';
  s.civilizations.enemy = { id: 'enemy', alive: true, eraId: 'future', displayName: 'Rival Empire' };
  s.research.enemy = { known: ['orbital_mechanics', 'starfighters'] };
  s.diplomacy ??= {};
  s.armies = {
    own: { id: 'own', owner: 'c', units: { starfighter_wing: 2 } },
    rival: { id: 'rival', owner: 'enemy', units: { starfighter_wing: 2 } },
  };
  assert.equal(orbitalFleetPower(s, 'c'), 0);
  assert.equal(resolveOrbitalEngagements(s, () => {}), 0);
  s.research.c.known.push('starfighters');
  assert.ok(orbitalFleetPower(s, 'c') > 0);
  s.diplomacy['c|enemy'] = { status: 'peace' };
  s.turn += 1;
  assert.equal(resolveOrbitalEngagements(s, () => {}), 0);
});

test('persistent engagements progress through technology-enabled phases and resolve early on collapse', () => {
  assert.equal(engagementPhaseForRound(1, 1), 'engagement');
  assert.equal(engagementPhaseForRound(1, 4), 'opening');
  assert.equal(engagementPhaseForRound(2, 4), 'main_engagement');
  assert.equal(engagementPhaseForRound(3, 4), 'maneuver');
  assert.equal(engagementShouldCollapse({ remaining: 0, deployed: 100, resolve: 80 }), true);
  assert.equal(engagementShouldCollapse({ remaining: 10, deployed: 100, resolve: 60 }), true);
  assert.equal(engagementShouldCollapse({ remaining: 8, deployed: 100, resolve: 95 }), false);
  assert.equal(engagementShouldCollapse({ remaining: 80, deployed: 100, resolve: 12 }), true);
  assert.equal(engagementShouldCollapse({ remaining: 80, deployed: 100, resolve: 60 }), false);
});

test('air interception attrition reflects relative fighter strength', () => {
  assert.equal(airCombatLossShare(100, 0), 0);
  assert.ok(airCombatLossShare(100, 100) > 0);
  assert.ok(airCombatLossShare(200, 100) < airCombatLossShare(100, 100));
  assert.ok(airCombatLossShare(10, 100) <= 0.14);
});


test('advanced phases repeat without forcing a victor; lower-tech battles retain their depth', () => {
  assert.deepEqual(Array.from({length: 8}, (_, i) => engagementPhaseForRound(i + 1, 4)), ['opening', 'main_engagement', 'maneuver', 'assessment', 'main_engagement', 'maneuver', 'assessment', 'main_engagement']);
  assert.equal(engagementPhaseForRound(4, 3), 'main_engagement');
  assert.equal(engagementPhaseIntensity('engagement'), 1);
  assert.ok(engagementPhaseIntensity('main_engagement') > engagementPhaseIntensity('assessment'));
});

test('delegated plans respect research and condition; direct command always has positive execution', () => {
  const s = state([]);
  const army = { owner: 'c', morale: 80, fatigue: 10, units: { spearmen: 5 } };
  assert.equal(delegatedBattlePlan(s, army, 'maneuver'), 'standard');
  s.research.c.known.push('chivalry');
  assert.equal(delegatedBattlePlan(s, army, 'maneuver'), 'flank_encircle');
  assert.equal(delegatedBattlePlan(s, army, 'main_engagement'), 'standard');
  s.research.c.known.push('total_war');
  assert.equal(delegatedBattlePlan(s, army, 'main_engagement'), 'shock_assault');
  assert.equal(delegatedBattlePlan(s, {...army, lowSupply: true}, 'main_engagement'), 'hold_line');
  assert.equal(delegatedBattlePlan(s, army, 'assessment'), 'hold_line');
  assert.ok(tacticalCommandExecution(s, army) > 0);
  assert.ok(tacticalCommandExecution(s, {...army, generalId: 'g'}) > tacticalCommandExecution(s, army));
});


test('domain phases and specialized equipment are gated by research, not the era label',()=>{
  const s=state([]);s.civilizations.c.eraId='future';
  assert.equal(combatProfile(s,'c','land'),'simple');
  assert.equal(combatProfile(s,'c','naval'),'simple');
  assert.equal(domainPhase('simple',12),'engagement');
  s.research.c.known.push('telegraph','mechanized_warfare','field_artillery','ocean_navigation');
  assert.equal(combatProfile(s,'c','land'),'industrial');
  assert.deepEqual(combatPhases('industrial'),['preparation','offensive','exploitation','consolidation']);
  assert.equal(combatProfile(s,'c','naval'),'naval_ocean');
  const armor=domainForceProfile(s,'c',{armored_division:3});
  assert.ok(domainPhaseModifier(s,'c',armor,{},'exploitation')>1);
  assert.equal(domainPhaseModifier(s,'c',armor,{},'preparation'),1);
  assert.ok(domainPhaseModifier(s,'c',armor,{},'exploitation','land',{lowSupply:true})<domainPhaseModifier(s,'c',armor,{},'exploitation'));
  assert.equal(domainForceProfile(s,'c',{starfighter_wing:10}).total,0);
  assert.equal(combatCapabilityUnlocked(s,'c','total_defense'),false);
  assert.equal(combatCapabilityUnlocked(s,'c','total_war'),false);
  s.research.c.known.push('trench_warfare','total_war');
  assert.equal(combatCapabilityUnlocked(s,'c','total_defense'),true);
  assert.equal(combatCapabilityUnlocked(s,'c','total_war'),true);
  assert.equal(combatCapabilityUnlocked(s,'c','mechanized_breakthrough'),true);
});
