/**
 * Honor of Empires 1.1 — technology-gated combat operations foundation.
 *
 * The campaign remains turn-driven. This module provides shared army condition,
 * withdrawal assessment, technology capability checks, tactical phase progression,
 * collapse thresholds and persistent front-operation state. Domain-specific combat
 * resolution remains in the simulation layer; map data is not changed.
 *
 * All non-baseline capabilities are unlocked by researched technology IDs.
 */

import { ERA_BY_ID, UNIT_BY_ID } from '../data/rules.js';
import { GREAT_PERSON_TRAITS } from '../data/cultures.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const knownTechs = (state, civId) => new Set(state?.research?.[civId]?.known || []);

/** Capability gates intentionally reference existing technology IDs. */
export const COMBAT_CAPABILITIES = Object.freeze({
  land_tactics: { requires: ['chivalry'], label: 'Commanded battle tactics' },
  army_fronts: { requires: ['telegraph'], label: 'Persistent fronts and army groups' },
  naval_fleets: { requires: ['sailing'], label: 'Naval fleets and sea engagements' },
  deep_ocean_operations: { requires: ['ocean_navigation'], label: 'Deep-ocean naval operations' },
  air_wings: { requires: ['aviation'], label: 'Air wings and air missions' },
  jet_air_power: { requires: ['jet_engines'], label: 'Jet aircraft and advanced air superiority' },
  strategic_bombing: { requires: ['strategic_bombing'], label: 'Strategic bombing' },
  radar_defense: { requires: ['radar'], label: 'Radar detection and advanced air defense' },
  electronic_warfare: { requires: ['computers'], label: 'Electronic warfare and unmanned reconnaissance' },
  orbital_operations: { requires: ['orbital_mechanics'], label: 'Orbital operations and space infrastructure' },
  autonomous_drone_warfare: { requires: ['drone_warfare'], label: 'Autonomous drone warfare' },
  powered_infantry: { requires: ['powered_armour'], label: 'Powered infantry' },
  railgun_weapons: { requires: ['railguns'], label: 'Railgun weapons' },
  directed_energy: { requires: ['laser_weapons'], label: 'Directed-energy weapons' },
  starfighters: { requires: ['starfighters'], label: 'Space fighter operations' },
  advanced_walker_units: { requires: ['war_walkers'], label: 'Advanced walker units' },
  orbital_logistics: { requires: ['orbital_mechanics', 'orbital_logistics'], label: 'Orbital logistics' },
});

export function combatCapabilityUnlocked(state, civId, capabilityId) {
  const capability = COMBAT_CAPABILITIES[capabilityId];
  if (!capability || !civId) return false;
  const known = knownTechs(state, civId);
  return capability.requires.every(id => known.has(id));
}

export function availableCombatCapabilities(state, civId) {
  return Object.keys(COMBAT_CAPABILITIES).filter(id => combatCapabilityUnlocked(state, civId, id));
}

/** Resolve the visible tactical phase from round count and researched depth. */
export function engagementPhaseForRound(round, phaseDepth) {
  if (phaseDepth <= 1) return 'engagement';
  const phases = phaseDepth >= 4
    ? ['opening', 'main_engagement', 'maneuver', 'assessment']
    : ['opening', 'main_engagement', 'maneuver'];
  return phases[(Math.max(1, Math.floor(Number(round) || 1)) - 1) % phases.length];
}

/** Phase intensity applies to the existing casualty resolver, never a second engine. */
export function engagementPhaseIntensity(phase) {
  return ({ opening: 0.8, main_engagement: 1.15, maneuver: 1.0, assessment: 0.75 })[phase] ?? 1;
}

/** Command execution scales with existing commander competence; unled forces still attempt orders. */
export function tacticalCommandExecution(state, army) {
  return 0.65 + commanderBonus(state, army) / 16 * 0.35;
}

/** Stable, research-gated AI plan choice from the same plans used by direct commands. */
export function delegatedBattlePlan(state, army, phase = 'engagement') {
  const known = knownTechs(state, army?.owner);
  if (!known.has('chivalry')) return 'standard';
  if (army.lowSupply || (army.morale ?? 70) < 45 || (army.fatigue ?? 0) > 65 || phase === 'assessment') return 'hold_line';
  if (phase === 'main_engagement' && known.has('total_war') && (army.morale ?? 70) >= 70) return 'shock_assault';
  if (phase === 'maneuver') return 'flank_encircle';
  return 'standard';
}

/** Early-collapse rule shared by land and naval engagements. */
export function engagementShouldCollapse({ remaining, deployed, resolve, minimumResolve = 18, minimumRemainingPct } = {}) {
  const live = Math.max(0, Number(remaining) || 0);
  const initial = Math.max(0, Number(deployed) || 0);
  const stamina = clamp(Number(resolve) || 0, 0, 100);
  // Strong, disciplined forces can continue at lower strength; exhausted forces break sooner.
  const resolveAdjustedPct = minimumRemainingPct ?? (0.04 + (100 - stamina) * 0.0016);
  return live <= 0 || stamina <= minimumResolve || (initial > 0 && live <= Math.max(1, initial * resolveAdjustedPct));
}

/** Tactical depth grows with research; Ancient armies retain a simple engagement model. */
export function tacticalPhaseDepth(state, civId) {
  const known = knownTechs(state, civId);
  if (known.has('computers')) return 4;
  if (known.has('telegraph')) return 4;
  if (known.has('chivalry')) return 3;
  return 1;
}

/** Estimate average surviving unit condition without changing the canonical unit roster. */
function survivingCondition(army) {
  const units = army?.units || {};
  const hp = army?.hp || {};
  let total = 0, weighted = 0;
  for (const [id, count] of Object.entries(units)) {
    const n = Math.max(0, Number(count) || 0);
    if (!n) continue;
    total += n;
    weighted += n * clamp(Number(hp[id] ?? 1), 0.12, 1);
  }
  return total ? weighted / total : 0;
}

function commanderBonus(state, army) {
  const gp = state?.greatPeople?.[army?.generalId];
  if (!gp || !gp.alive) return 0;
  const rank = clamp(Number(gp.commanderRank || gp.rank || 1), 1, 10);
  const traits = gp.attributes || gp.stats || {};
  const command = clamp(Number(traits.command ?? traits.leadership ?? 0), 0, 100);
  const generalTrait = GREAT_PERSON_TRAITS.find(trait => trait.id === gp.trait)?.general || {};
  const traitCommand = Math.max(0, Number(generalTrait.attackPct || 0), Number(generalTrait.defensePct || 0), Number(generalTrait.siege || 0) * 0.5);
  return clamp((rank - 1) * 1.5 + command * 0.08 + traitCommand * 0.12, 0, 16);
}

/** Combat Resolve: willingness and ability to sustain combat, separate from troop strength. */
export function combatResolveForArmy(state, army) {
  if (!army) return 0;
  const morale = clamp(Number(army.morale ?? 70), 0, 100);
  const fatigue = clamp(Number(army.fatigue ?? 0), 0, 100);
  const supply = army.lowSupply ? 38 : 100;
  const organization = clamp(Number(army.organization ?? 70), 0, 100);
  const condition = survivingCondition(army);
  const conditionScore = condition ? condition * 100 : 0;
  const known = knownTechs(state, army.owner);
  const technology = (known.has('chivalry') ? 2 : 0) + (known.has('telegraph') ? 2 : 0) +
    (known.has('computers') ? 2 : 0) + (known.has('neural_command') ? 3 : 0);
  const roles = new Set(Object.entries(army.units || {}).filter(([, count]) => Number(count) > 0)
    .map(([id]) => {
      const unit = UNIT_BY_ID[id] || {};
      return unit.role || (unit.air ? 'air' : unit.naval ? 'naval' : unit.mounted ? 'mounted' : unit.ranged ? 'ranged' : unit.siege ? 'siege' : unit.artillery ? 'artillery' : 'general');
    }));
  const composition = Math.min(6, Math.max(0, roles.size - 1) * 1.5);
  return Math.round(clamp(
    morale * 0.34 + (100 - fatigue) * 0.18 + supply * 0.18 +
    organization * 0.14 + conditionScore * 0.16 + commanderBonus(state, army) +
    technology + composition,
    0, 100
  ));
}

/** Ability to disengage safely; mobility, command, supply and encirclement all matter. */
export function withdrawalCapabilityForArmy(state, army, options = {}) {
  if (!army) return 0;
  const mobility = clamp(Number(options.mobility ?? army.mobility ?? army.speedRating ?? 50), 0, 100);
  const morale = clamp(Number(army.morale ?? 70), 0, 100);
  const known = knownTechs(state, army.owner);
  const mobilityTechBonus = (known.has('the_wheel') ? 3 : 0) + (known.has('railways') ? 5 : 0) + (known.has('combustion') ? 5 : 0);
  const commandTechBonus = (known.has('telegraph') ? 4 : 0) + (known.has('computers') ? 5 : 0) + (known.has('neural_command') ? 4 : 0);
  const supplyBonus = army.lowSupply ? -12 : 5;
  const encirclementPenalty = options.encircled || army.encircled ? 45 : 0;
  const routePenalty = options.routeBlocked || army.withdrawalRouteBlocked ? 35 : 0;
  return Math.round(clamp(
    mobility * 0.38 + morale * 0.18 + commanderBonus(state, army) * 1.5 +
    mobilityTechBonus + commandTechBonus + supplyBonus - encirclementPenalty - routePenalty,
    0, 100
  ));
}

/** Apply a battle's consequences to morale and fatigue; orders remain unlimited. */
export function applyCombatOutcome(state, army, options = {}) {
  if (!army) return null;
  const casualtyShare = clamp(Number(options.casualtyShare || 0), 0, 1);
  const won = !!options.won;
  const moraleLoss = casualtyShare * 48 + (won ? -5 : 9);
  army.morale = Math.round(clamp(Number(army.morale ?? 70) - moraleLoss, 0, 100));
  army.fatigue = Math.round(clamp(Number(army.fatigue ?? 0) + 9 + casualtyShare * 58, 0, 100));
  army.lastCombatTurn = Number(state?.turn || 0);
  army.combatResolve = combatResolveForArmy(state, army);
  army.withdrawalCapability = withdrawalCapabilityForArmy(state, army, options);
  return { morale: army.morale, fatigue: army.fatigue, combatResolve: army.combatResolve, withdrawalCapability: army.withdrawalCapability };
}

/** Recovery and supply strain are applied once per campaign turn, never per UI refresh. */
export function advanceCombatReadiness(state) {
  let changed = 0;
  for (const army of Object.values(state?.armies || {})) {
    if (!army || !army.units) continue;
    if (army.lastReadinessTurn === state.turn) continue;
    if (army.lastCombatTurn !== state.turn) {
      if (army.lowSupply) {
        army.fatigue = Math.round(clamp(Number(army.fatigue ?? 0) + 2, 0, 100));
        army.morale = Math.round(clamp(Number(army.morale ?? 70) - 1, 0, 100));
      } else {
        army.fatigue = Math.round(clamp(Number(army.fatigue ?? 0) - 8, 0, 100));
        army.morale = Math.round(clamp(Number(army.morale ?? 70) + 2, 0, 100));
      }
    }
    army.combatResolve = combatResolveForArmy(state, army);
    army.withdrawalCapability = withdrawalCapabilityForArmy(state, army);
    army.lastReadinessTurn = state.turn;
    changed++;
  }
  return changed;
}

/** A small, save-compatible campaign record attached to existing Telegraph-gated fronts. */
export function advanceFrontOperations(state) {
  let advanced = 0;
  for (const front of Object.values(state?.fronts || {})) {
    if (!combatCapabilityUnlocked(state, front.owner, 'army_fronts')) continue;
    const armies = (front.armies || []).map(id => state.armies?.[id]).filter(Boolean);
    front.operation ||= {
      kind: 'front_operation',
      startedTurn: state.turn,
      turnsActive: 0,
      elapsedYears: 0,
      status: 'active',
      phase: 'engagement',
    };
    const op = front.operation;
    if (op.lastAdvancedTurn === state.turn) continue;
    if (op.status === 'concluded' && state.diplomacy?.[[front.owner, front.enemy].sort().join('|')]?.status !== 'war') continue;
    op.turnsActive = Math.max(0, Number(op.turnsActive || 0)) + 1;
    op.elapsedYears = Number(op.elapsedYears || 0) + (ERA_BY_ID[state.calendar?.eraId || state.civilizations?.[front.owner]?.eraId]?.yearsPerTurn ?? 10);
    op.lastAdvancedTurn = state.turn;
    op.domain = 'land';
    op.sectorCount = (front.line || []).length;
    op.combatResolve = armies.length
      ? Math.round(armies.reduce((sum, army) => sum + combatResolveForArmy(state, army), 0) / armies.length)
      : 0;
    op.supplyReady = armies.filter(army => !army.lowSupply).length;
    op.supplyReadinessPct = armies.length ? Math.round(op.supplyReady / armies.length * 100) : 0;
    op.armyCount = armies.length;
    op.phaseDepth = tacticalPhaseDepth(state, front.owner);
    const friendlyMass = armies.reduce((sum, army) => sum + Object.values(army.units || {}).reduce((n, count) => n + Math.max(0, Number(count) || 0), 0), 0);
    const enemyTerritories = new Set(front.enemyLine || []);
    const enemyArmies = Object.values(state.armies || {}).filter(army => army.owner === front.enemy && enemyTerritories.has(army.territoryId));
    const enemyMass = enemyArmies.reduce((sum, army) => sum + Object.values(army.units || {}).reduce((n, count) => n + Math.max(0, Number(count) || 0), 0), 0);
    op.friendlyMass = friendlyMass;
    op.enemyMassKnown = enemyMass;
    op.relativePressure = Math.round((friendlyMass / Math.max(1, enemyMass)) * 100);
    const atWar = state.diplomacy?.[[front.owner, front.enemy].sort().join('|')]?.status === 'war';
    op.status = !atWar ? 'concluded' : armies.length ? 'active' : 'awaiting_forces';
    if (!atWar) op.phase = 'resolution';
    else if (!armies.length) op.phase = 'awaiting_forces';
    else if (op.turnsActive <= 1) op.phase = 'opening';
    else if (op.phaseDepth < 3) op.phase = 'main_engagement';
    else op.phase = (op.turnsActive % 2) ? 'main_engagement' : 'maneuver';
    advanced++;
  }
  return advanced;
}

/** Relative fighter losses for a contested airspace; stronger cover reduces losses. */
export function airCombatLossShare(ownPower, enemyPower, baseLoss = 0.06) {
  const own = Math.max(0, Number(ownPower) || 0);
  const enemy = Math.max(0, Number(enemyPower) || 0);
  if (!own || !enemy) return 0;
  return clamp(baseLoss * enemy / (own + enemy + 1), 0, 0.14);
}

/** Combat strength modifier is deliberately bounded; composition and terrain remain decisive. */
export function combatReadinessMultiplier(state, armies) {
  const list = (armies || []).filter(Boolean);
  if (!list.length) return 1;
  const average = list.reduce((sum, army) => sum + combatResolveForArmy(state, army), 0) / list.length;
  return 0.80 + average * 0.002;
}
