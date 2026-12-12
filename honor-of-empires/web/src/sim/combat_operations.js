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

import { ERA_BY_ID, UNIT_BY_ID, PEOPLES } from '../data/rules.js';
import { terr } from './world.js';
import { isVisibleToCiv } from './intelligence.js';
import { GREAT_PERSON_TRAITS } from '../data/cultures.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const knownTechs = (state, civId) => new Set(state?.research?.[civId]?.known || []);

/** Capability gates intentionally reference existing technology IDs. */
export const COMBAT_CAPABILITIES = Object.freeze({
  land_tactics: { requires: ['chivalry'], label: 'Commanded battle tactics' },
  army_fronts: { requires: ['telegraph'], label: 'Defensive army groups and coordinated fronts' },
  total_defense: { requires: ['trench_warfare'], label: 'Total defense: trench lines, bunkers and defensive doctrine' },
  total_war: { requires: ['total_war'], label: 'Total war: sustained offensive frontline operations' },
  mechanized_breakthrough: { requires: ['total_war','mechanized_warfare'], label: 'Mechanized spearhead and breakthrough operations' },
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

/**
 * R10: the four battle phases (TACTICAL-WO-001). Every era uses the same phases and rules; research
 * decides how many phases a battle has (see tacticalPhaseDepth). Before Chivalry a battle is a single
 * repeated `engagement` phase. Commands are given between phases, so they take effect in the next one.
 * - weights: role multipliers for the phase (roles not listed fight at 1).
 * - loss: casualty scale for the phase. withdrawLoss: cost of breaking off before the next phase.
 * - tactics / plans: choices that suit the phase (+% strength), shown to the player and used by generals.
 * - commander: share of the general's command skill added as a strength bonus in this phase.
 */
export const BATTLE_PHASES = Object.freeze({
  engagement: {
    id: 'engagement', name: 'Engagement', order: 0, loss: 1, withdrawLoss: 1, weights: {}, tactics: [], plans: {}, commander: 0,
    commands: ['tactic', 'withdraw'],
    text: 'The lines meet and fight it out. Change tactics or withdraw between rounds.',
  },
  opening: {
    id: 'opening', name: 'Opening', order: 1, loss: 0.6, withdrawLoss: 0.5, commander: 0,
    weights: { ranged: 1.25, art: 1.3, siege: 1.1, gunship: 1.2, aa: 1.1, lightcav: 1.1, inf: 0.9, spear: 0.9, cav: 0.85, elephant: 0.9, armor: 0.95 },
    tactics: ['skirmish', 'loose_formation', 'volley_fire', 'standoff_fire'], plans: { hold_line: 5 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'Missiles, guns and aircraft open the battle as the lines close. Ranged troops and artillery count most, losses are light, and breaking off now is cheap.',
  },
  main_engagement: {
    id: 'main_engagement', name: 'Main Engagement', order: 2, loss: 1.25, withdrawLoss: 1.5, commander: 0,
    weights: { inf: 1.2, spear: 1.15, armor: 1.15, elephant: 1.15, at: 1.1, siege: 0.8, lightcav: 0.9 },
    tactics: ['hold', 'charge', 'spear_wall', 'shield_wall', 'trench_defense', 'boarding'], plans: { shock_assault: 5 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'The main lines lock together. Infantry, pikes and armour carry the day, losses are heaviest, and withdrawing is costly.',
  },
  maneuver: {
    id: 'maneuver', name: 'Maneuver', order: 3, loss: 0.9, withdrawLoss: 1, commander: 0.6,
    weights: { cav: 1.3, lightcav: 1.3, armor: 1.25, gunship: 1.2, elephant: 1.05, art: 0.85, siege: 0.7 },
    tactics: ['flank', 'feigned_retreat', 'armored_breakthrough', 'dispersed_cells', 'escort_screen'], plans: { flank_encircle: 6 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'Commanders look for a flank. Cavalry, armour and the general\'s skill decide it.',
  },
  resolution: {
    id: 'resolution', name: 'Resolution', order: 4, loss: 1.1, withdrawLoss: 1.25, commander: 0.4,
    weights: { cav: 1.2, lightcav: 1.25, armor: 1.2, gunship: 1.1 },
    tactics: ['charge', 'armored_breakthrough', 'escort_screen'], plans: { shock_assault: 4, hold_line: 4 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'Commanders attempt a decisive breakthrough or cover a withdrawal. If both forces hold, fighting returns to the main engagement.',
  },
});

/**
 * R10: era-specific battle length. mainRounds: how long the main engagement lasts. simpleRounds: rounds
 * in the initial single-phase cycle. roundDays: how much fighting one round represents, for reports
 * (a campaign turn still passes per round; the calendar is unchanged).
 */
export const BATTLE_TEMPO = Object.freeze({
  ancient: { mainRounds: 1, simpleRounds: 3, roundDays: 1 },
  bronze: { mainRounds: 1, simpleRounds: 3, roundDays: 1 },
  iron: { mainRounds: 1, simpleRounds: 3, roundDays: 1 },
  medieval: { mainRounds: 1, simpleRounds: 3, roundDays: 1 },
  renaissance: { mainRounds: 1, simpleRounds: 3, roundDays: 2 },
  industrial: { mainRounds: 3, simpleRounds: 3, roundDays: 21 },
  modern: { mainRounds: 1, simpleRounds: 3, roundDays: 7 },
  future: { mainRounds: 1, simpleRounds: 3, roundDays: 1 },
});
const DEFAULT_TEMPO = BATTLE_TEMPO.medieval;

/** The tempo of the more advanced side sets the battle's length. */
export function battleTempo(...eraIds) {
  const era = eraIds.filter(id => ERA_BY_ID[id]).sort((a, b) => ERA_BY_ID[b].index - ERA_BY_ID[a].index)[0];
  return BATTLE_TEMPO[era] || DEFAULT_TEMPO;
}

/** Resolve the tactical phase of a round from researched depth and era tempo. */
export function engagementPhaseForRound(round, phaseDepth, tempo = DEFAULT_TEMPO) {
  if (phaseDepth <= 1) return 'engagement';
  const main = Math.max(1, tempo?.mainRounds ?? 1);
  if (round <= 1) return 'opening';
  // Opening happens once. A contested operation returns to its sustained fighting cycle.
  const cycleLength = main + 1 + (phaseDepth >= 4 ? 1 : 0);
  const phaseRound = (Math.max(2, round) - 2) % cycleLength;
  if (phaseRound < main) return 'main_engagement';
  if (phaseRound === main || phaseDepth < 4) return 'maneuver';
  return 'resolution';
}

/** The end of the initial phase cycle, not a forced end to the battle. */
export function engagementFinalRound(phaseDepth, tempo = DEFAULT_TEMPO) {
  if (phaseDepth <= 1) return Math.max(2, tempo?.simpleRounds ?? 3);
  return 2 + Math.max(1, tempo?.mainRounds ?? 1) + (phaseDepth >= 4 ? 1 : 0);
}

/** Mounted, armoured and wheeled troops lose half of a phase's edge on broken ground. */
const ROUGH_GROUND_ROLES = new Set(['cav', 'lightcav', 'elephant', 'armor', 'art']);
/** Strength-weighted role multiplier of a force in a phase (support troops fight at 1).
 *  `rough` is the battlefield's roughness (0 open ground, 1 forest, jungle or mountains). */
export function phaseRoleFactor(units, phaseId, rough = 0) {
  const weights = BATTLE_PHASES[phaseId]?.weights;
  if (!weights || !Object.keys(weights).length) return 1;
  const damp = 1 - 0.5 * clamp(Number(rough) || 0, 0, 1);
  let total = 0, weighted = 0;
  for (const [id, count] of Object.entries(units || {})) {
    const unit = UNIT_BY_ID[id];
    const n = Math.max(0, Number(count) || 0);
    if (!unit || !n) continue;
    const power = n * Math.max(1, (unit.attack || 0) + (unit.defense || 0));
    let weight = weights[unit.role] ?? 1;
    if (weight > 1 && ROUGH_GROUND_ROLES.has(unit.role)) weight = 1 + (weight - 1) * damp;
    total += power;
    weighted += power * weight;
  }
  return total ? weighted / total : 1;
}

/** Plain-language length of a battle for reports: "3 days", "5 weeks", "4 months". */
export function battleDurationLabel(days) {
  const d = Math.max(1, Math.round(Number(days) || 1));
  if (d < 14) return `${d} ${d === 1 ? 'day' : 'days'}`;
  if (d < 70) return `${Math.round(d / 7)} weeks`;
  const months = Math.round(d / 30);
  if (months >= 24) {
    const years = Math.floor(months / 12), rest = months % 12;
    return `${years} years${rest ? ` ${rest} ${rest === 1 ? 'month' : 'months'}` : ''}`;
  }
  return `${months} ${months === 1 ? 'month' : 'months'}`;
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
/** R10: a general's command skill (0-16); 0 without a living general. */
export const commanderSkill = (state, army) => commanderBonus(state, army);

/** Combat Resolve: willingness and ability to sustain combat, separate from troop strength. */
export function combatResolveForArmy(state, army) {
  if (!army) return 0;
  const morale = clamp(Number(army.morale ?? 70), 0, 100);
  const fatigue = clamp(Number(army.fatigue ?? 0), 0, 100);
  const supply = army.lowSupply ? 100-62*Math.min(1,Math.max(0.33,(army.supplyCutTurns??3)/3)) : 100;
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
        const terrain = terr(army.territoryId)?.terrain;
        const relief = PEOPLES[state.civilizations?.[army.owner]?.people]?.effects?.attritionTerrain?.[terrain] || 0;
        army.fatigue = Math.round(clamp(Number(army.fatigue ?? 0) + 2 * (1 - relief), 0, 100));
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
    const enemyArmies = Object.values(state.armies || {}).filter(army => army.owner === front.enemy && enemyTerritories.has(army.territoryId) && isVisibleToCiv(state,front.owner,army.territoryId));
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
  let sum=0,weight=0;
  for(const army of list){
    const power=Object.entries(army.units||{}).reduce((n,[id,count])=>{
      const u=UNIT_BY_ID[id];return n+(u?Math.max(0,count||0)*Math.max(0,Math.min(1,army.hp?.[id]??1))*Math.max(1,(u.attack||0)+(u.defense||0)):0);
    },0);
    sum+=power*combatResolveForArmy(state,army);weight+=power;
  }
  return weight?0.80+(sum/weight)*0.002:1;
}

export const COMBAT_PHASE_LABELS = Object.freeze({engagement:'Engagement',opening:'Opening',main_engagement:'Main engagement',maneuver:'Maneuver',resolution:'Resolution',air_detection:'Detection',air_interception:'Interception',air_engagement:'Engagement',air_recovery:'Return to base',orbital_detection:'Tracking',orbital_contest:'Supremacy contest',orbital_strike:'Fleet exchange',orbital_recovery:'Recovery'});

export function combatProfile(state, civId, domain = 'land') {
  const k = knownTechs(state,civId);
  if (domain === 'naval') {
    if (k.has('guided_missiles') || k.has('radar') || k.has('railguns')) return 'naval_advanced';
    if (k.has('ocean_navigation')) return 'naval_ocean';
    return 'simple';
  }
  if (domain === 'air') return k.has('aviation') ? 'air' : 'simple';
  if (domain === 'orbital') return k.has('orbital_mechanics') ? 'orbital' : 'simple';
  if (k.has('neural_networks') || k.has('drone_warfare')) return 'networked';
  if (k.has('telegraph') || k.has('combined_arms') || k.has('mechanized_warfare')) return 'industrial';
  if (k.has('chivalry')) return 'commanded';
  return 'simple';
}
const PROFILE_PHASES = {
  simple:['engagement'],commanded:['opening','main_engagement','maneuver'],
  industrial:['preparation','offensive','exploitation','consolidation'],
  networked:['network_contest','precision_strike','multi_domain_maneuver','systems_recovery'],
  naval_ocean:['naval_contact','naval_exchange','naval_position'],
  naval_advanced:['naval_contact','naval_exchange','naval_position','naval_reorganize'],
  air:['air_detection','air_interception','air_engagement','air_recovery'],
  orbital:['orbital_detection','orbital_contest','orbital_strike','orbital_recovery']
};
export function combatPhases(profile) { return (PROFILE_PHASES[profile] || PROFILE_PHASES.simple).slice(); }
export function domainPhase(profile, round) {
  const phases = combatPhases(profile);
  return phases[(Math.max(1,Math.floor(Number(round)||1))-1)%phases.length];
}
export function sharedCombatProfile(state, a, b, domain) {
  const x=combatProfile(state,a,domain), y=combatProfile(state,b,domain);
  const rank=['simple','commanded','industrial','networked','naval_ocean','naval_advanced','air','orbital'];
  return rank.indexOf(x)>=rank.indexOf(y)?x:y;
}
/** Only actually fielded, research-legal equipment contributes to the specialized phase modifier. */
export function domainForceProfile(state, civId, units = {}) {
  const known=knownTechs(state,civId);
  const result={ total:0,armor:0,artillery:0,screen:0,subsurface:0,carrier:0,standoff:0,unmanned:0,network:0 };
  for (const [id,count] of Object.entries(units)) {
    const u=UNIT_BY_ID[id]; const n=Math.max(0,Number(count)||0);
    if (!u || !n || (u.requires && !known.has(u.requires))) continue;
    const power=n*Math.max(1, (Number(u.attack)||0)+(Number(u.defense)||0));
    result.total+=power;
    if (/tank|armou?red|armor|walker|mech_infantry|hover/.test(id) || u.role==='armor') result.armor+=power;
    if (u.role==='art' || u.role==='arty' || /artillery|howitzer|rocket_battery/.test(id)) result.artillery+=power;
    if (u.naval && /destroyer|frigate|corvette|escort/.test(id)) result.screen+=power;
    if (u.naval && /submarine|submersible/.test(id)) result.subsurface+=power;
    if (u.naval && /carrier/.test(id)) result.carrier+=power;
    if (u.naval && /missile|railgun|laser|battleship|dreadnought/.test(id)) result.standoff+=power;
    if (/drone|ucav/.test(id)) result.unmanned+=power;
    if (/ew_battalion|ai_command_node/.test(id)) result.network+=power;
  }
  for (const key of Object.keys(result)) if(key!=='total') result[key]/=Math.max(1,result.total);
  return result;
}
export function domainPhaseModifier(state,civId,own,enemy,phase,domain='land',options={}) {
  const k=knownTechs(state,civId), a=own||{}, b=enemy||{};
  const n=(v)=>Number(v)||0; let bonus=0;
  if(domain==='naval'){
    if(k.has('ocean_navigation') && phase==='naval_contact') bonus+=.12*n(a.screen);
    if(k.has('submarines') && phase==='naval_position') bonus+=.22*n(a.subsurface)*(1-n(b.screen));
    if(k.has('guided_missiles') && phase==='naval_exchange') bonus+=.14*n(a.standoff);
    if(k.has('radar')) bonus+=.12*n(a.screen)*n(b.subsurface);
  }else{
    if(k.has('field_artillery') && ['preparation','offensive'].includes(phase)) bonus+=.18*n(a.artillery);
    if(k.has('mechanized_warfare') && phase==='exploitation') bonus+=.2*n(a.armor);
    if(k.has('combined_arms') && ['offensive','exploitation','multi_domain_maneuver'].includes(phase)) bonus+=.16*Math.min(1,2*Math.min(n(a.armor),n(a.artillery)));
    if(k.has('computers') && phase==='network_contest') bonus+=.18*Math.min(1,n(a.network)*3)*n(b.unmanned);
    if(k.has('neural_networks') && ['precision_strike','multi_domain_maneuver'].includes(phase)) bonus+=.14*Math.min(1,n(a.network)*3);
  }
  if(options.lowSupply) bonus*=.45;
  return 1+clamp(bonus,0,.25);
}


export function engagementPhaseIntensity(phase) {
  return ({ opening: 0.8, main_engagement: 1.15, maneuver: 1.0, assessment: 0.75, naval_contact:.7,naval_exchange:1.2,naval_position:1,naval_reorganize:.75,preparation:.8,offensive:1.2,exploitation:1.05,consolidation:.7,network_contest:.75,precision_strike:1.2,multi_domain_maneuver:1.05,systems_recovery:.7,orbital_detection:.65,orbital_contest:1,orbital_strike:1.2,orbital_recovery:.7 })[phase] ?? 1;
}
