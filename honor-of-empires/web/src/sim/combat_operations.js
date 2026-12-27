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
import { navalRole } from './military_industry.js';
import { modernizationEffects, platformClassOf } from './modernization.js';
import { isVisibleToCiv } from './intelligence.js';
import { GREAT_PERSON_TRAITS } from '../data/cultures.js';
import { OP_STANCES } from '../data/sandbox_traits.js';
import { deedMorale, deedRest } from './deeds.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const knownTechs = (state, civId) => new Set(state?.research?.[civId]?.known || []);

/** Capability gates intentionally reference existing technology IDs. */
export const COMBAT_CAPABILITIES = Object.freeze({
  land_tactics: { requires: ['chivalry'], label: 'Commanded battle tactics' },
  army_fronts: { requires: ['mechanized_warfare'], label: 'Defensive army groups and coordinated fronts' },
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
 * R10: the four battle stages (TACTICAL-WO-001). Every era and domain uses the same stages and rules;
 * research decides which named phases a battle has (combatProfile, PHASE_STAGE maps them to stages).
 * Before Chivalry a battle is a single repeated `engagement` phase. Commands are given between phases,
 * so they take effect in the next one. Casualties per phase come from engagementPhaseIntensity.
 * - weights: role multipliers for the stage (roles not listed fight at 1).
 * - withdrawLoss: scale of the retreat losses for breaking off right after this stage.
 * - tactics / plans: choices that suit the stage (+% strength), shown to the player and used by generals.
 * - commander: share of the general's command skill added as a strength bonus in this stage.
 * BATTLE_PHASES (below) holds these stage rules under every named phase too, so any phase id looks up
 * its stage's rules with its own name and description.
 */
const STAGE_RULES = Object.freeze({
  engagement: {
    id: 'engagement', name: 'Engagement', order: 0, withdrawLoss: 1, weights: {}, tactics: [], plans: {}, commander: 0,
    commands: ['tactic', 'withdraw'],
    text: 'The lines meet and fight it out. Change tactics or withdraw between rounds.',
  },
  opening: {
    id: 'opening', name: 'Opening', order: 1, withdrawLoss: 0.5, commander: 0,
    weights: { ranged: 1.25, art: 1.3, siege: 1.1, gunship: 1.2, aa: 1.1, lightcav: 1.1, inf: 0.9, spear: 0.9, cav: 0.85, elephant: 0.9, armor: 0.95 },
    tactics: ['skirmish', 'loose_formation', 'volley_fire', 'standoff_fire'], plans: { hold_line: 5 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'Missiles, guns and aircraft open the battle as the lines close. Ranged troops and artillery count most, losses are light, and breaking off now is cheap.',
  },
  main_engagement: {
    id: 'main_engagement', name: 'Main Engagement', order: 2, withdrawLoss: 1.5, commander: 0,
    weights: { inf: 1.2, spear: 1.15, armor: 1.15, elephant: 1.15, at: 1.1, siege: 0.8, lightcav: 0.9 },
    tactics: ['hold', 'charge', 'spear_wall', 'shield_wall', 'trench_defense', 'boarding'], plans: { shock_assault: 5 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'The main lines lock together. Infantry, pikes and armor carry the day, losses are heaviest, and withdrawing is costly.',
  },
  maneuver: {
    id: 'maneuver', name: 'Maneuver', order: 3, withdrawLoss: 1, commander: 0.6,
    weights: { cav: 1.3, lightcav: 1.3, armor: 1.25, gunship: 1.2, elephant: 1.05, art: 0.85, siege: 0.7 },
    tactics: ['flank', 'feigned_retreat', 'armored_breakthrough', 'dispersed_cells', 'escort_screen'], plans: { flank_encircle: 6 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'Commanders look for a flank. Cavalry, armor and the general\'s skill decide it.',
  },
  assessment: {
    id: 'assessment', name: 'Assessment', order: 4, withdrawLoss: 0.75, commander: 0.4,
    weights: { cav: 1.2, lightcav: 1.25, armor: 1.2, gunship: 1.1 },
    tactics: ['charge', 'armored_breakthrough', 'escort_screen'], plans: { shock_assault: 4, hold_line: 4 },
    commands: ['plan', 'tactic', 'withdraw'],
    text: 'Commanders take stock: a side ahead tries a decisive breakthrough, a side behind covers its withdrawal. A side whose morale has given way falls back; if both forces hold, fighting returns to the main engagement. Breaking off is cheaper now.',
  },
});

/**
 * R10: era-specific battle length. mainRounds: how many rounds the main engagement lasts on land in each
 * cycle. simpleRounds: rounds in each cycle of a single-phase battle. roundDays: how much fighting one
 * round represents, for reports (a campaign turn still passes per round; the calendar is unchanged).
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

/** Resolve the tactical stage of a round from researched depth and era tempo. The opening is fought once;
 *  an undecided battle then cycles through its main engagement (the tempo's mainRounds), the maneuver
 *  and, with four phases, the assessment. See battleRound for the named phases of each profile. */
export function engagementPhaseForRound(round, phaseDepth, tempo = DEFAULT_TEMPO) {
  if (phaseDepth <= 1) return 'engagement';
  const main = Math.max(1, tempo?.mainRounds ?? 1);
  const r = Math.max(1, Math.floor(Number(round) || 1));
  if (r === 1) return 'opening';
  // The opening is fought once. An undecided battle returns to its sustained cycle.
  const cycle = [...Array(main).fill('main_engagement'), 'maneuver', ...(phaseDepth >= 4 ? ['assessment'] : [])];
  return cycle[(r - 2) % cycle.length];
}

/** Phase intensity applies to the existing casualty resolver, never a second engine. */
export function engagementPhaseIntensity(phase) {
  return ({ opening: 0.8, main_engagement: 1.15, maneuver: 1.0, assessment: 0.75, naval_contact:.7,naval_exchange:1.2,naval_position:1,naval_reorganize:.75,preparation:.8,offensive:1.2,exploitation:1.05,consolidation:.7,network_contest:.75,precision_strike:1.2,multi_domain_maneuver:1.05,systems_recovery:.7,orbital_detection:.65,orbital_contest:1,orbital_strike:1.2,orbital_recovery:.7 })[phase] ?? 1;
}

/** Command execution scales with existing commander competence; unled forces still attempt orders. */
export function tacticalCommandExecution(state, army) {
  return 0.65 + commanderBonus(state, army) / 16 * 0.35;
}

/** Where an army stands in its current battle: whether it defends, and its side's pressure (100 = even). */
function engagementContextOf(state, army) {
  for (const engagement of Object.values(state?.activeEngagements || {})) {
    const defending = (engagement.defenderArmyIds || []).includes(army?.id);
    if (!defending && !(engagement.attackerArmyIds || []).includes(army?.id)) continue;
    const pressure = Number(engagement.attackerPressure) || 100;
    return { defending, pressure: defending ? 10000 / Math.max(1, pressure) : pressure };
  }
  return { defending: false, pressure: 100 };
}

/**
 * Stable, research-gated plan choice for delegated and AI armies, from the same plans used by direct
 * commands. Strained or losing armies hold the line, as does a defender receiving the opening barrage;
 * the main engagement brings Total War assaults, the maneuver stage brings flanking, and at the
 * assessment only a side clearly ahead presses on. `context` ({ defending, pressure }) is read from the
 * army's current battle when not given, so previews match what the general will order.
 */
export function delegatedBattlePlan(state, army, phase = 'engagement', context = null) {
  const known = knownTechs(state, army?.owner);
  if (!army || !known.has('chivalry')) return 'standard';
  const { defending = false, pressure = 100 } = context || engagementContextOf(state, army);
  const stage = phaseStage(phase);
  const morale = army.morale ?? 70;
  const ahead = pressure >= 115, behind = pressure <= 85;
  if (army.lowSupply || morale < 45 || (army.fatigue ?? 0) > 65 || behind || (stage === 'opening' && defending)) return 'hold_line';
  if (stage === 'assessment') {
    if (ahead && morale >= 70 && known.has('total_war')) return 'shock_assault';
    if (ahead && mobileShare(army.units) >= 0.25) return 'flank_encircle';
    return 'hold_line';
  }
  if (stage === 'main_engagement' && known.has('total_war') && morale >= 70) return 'shock_assault';
  if (stage === 'maneuver') return 'flank_encircle';
  return 'standard';
}
const mobileShare = (units) => {
  let all = 0, mobile = 0;
  for (const [id, count] of Object.entries(units || {})) {
    const unit = UNIT_BY_ID[id]; const n = Math.max(0, Number(count) || 0);
    if (!unit || !n) continue;
    all += n;
    if (unit.mounted || unit.role === 'armor') mobile += n;
  }
  return all ? mobile / all : 0;
};

/** Domain-specific phases share the same persistent combat resolver. No era/date grants capability. */
export const COMBAT_PHASE_LABELS = Object.freeze({
  engagement:'Engagement',opening:'Opening',main_engagement:'Main engagement',maneuver:'Maneuver',assessment:'Assessment',resolution:'Resolution',
  naval_contact:'Contact',naval_exchange:'Exchange',naval_position:'Position',naval_reorganize:'Reorganize',
  preparation:'Preparation',offensive:'Offensive',exploitation:'Exploitation',consolidation:'Consolidation',
  network_contest:'Network contest',precision_strike:'Precision strike',multi_domain_maneuver:'Multi-domain maneuver',systems_recovery:'Systems recovery',
  air_detection:'Detection',air_interception:'Interception',air_engagement:'Engagement',air_recovery:'Return to base',
  orbital_detection:'Tracking',orbital_contest:'Supremacy contest',orbital_strike:'Fleet exchange',orbital_recovery:'Recovery'
});

/**
 * R10: every named phase belongs to one of the stages of TACTICAL-WO-001 (see BATTLE_PHASES), so
 * industrial, networked and naval battles use the same stage rules as a medieval field battle.
 */
export const PHASE_STAGE = Object.freeze({
  engagement: 'engagement',
  opening: 'opening', preparation: 'opening', network_contest: 'opening', naval_contact: 'opening', air_detection: 'opening', orbital_detection: 'opening',
  main_engagement: 'main_engagement', offensive: 'main_engagement', precision_strike: 'main_engagement', naval_exchange: 'main_engagement', air_interception: 'main_engagement', orbital_contest: 'main_engagement',
  maneuver: 'maneuver', exploitation: 'maneuver', multi_domain_maneuver: 'maneuver', naval_position: 'maneuver', air_engagement: 'maneuver', orbital_strike: 'maneuver',
  assessment: 'assessment', consolidation: 'assessment', systems_recovery: 'assessment', naval_reorganize: 'assessment', air_recovery: 'assessment', orbital_recovery: 'assessment',
  resolution: 'assessment', // the final round of saves made before battles ran in cycles
});
export const phaseStage = (phase) => PHASE_STAGE[phase] || 'engagement';

const PHASE_TEXT = Object.freeze({
  preparation: 'Guns and scouts prepare the attack. Artillery counts most, losses are light, and breaking off now is cheap.',
  offensive: 'The infantry goes over the top with armor in support. Losses are heaviest, and withdrawing is costly.',
  exploitation: 'Armor and motorized troops push through any gap. Mobile troops and the general\'s skill decide it.',
  consolidation: 'Both sides dig in, bring up supplies and take stock. A side whose morale has given way falls back; if both hold, the next offensive begins. Breaking off is cheaper now.',
  network_contest: 'Sensors, jammers and drones fight to see the battlefield first. Breaking off now is cheap.',
  precision_strike: 'Precision fire and the main forces strike together. Losses are heaviest, and withdrawing is costly.',
  multi_domain_maneuver: 'Forces move by land, air and network at once to turn a flank. Mobile troops and the general\'s skill decide it.',
  systems_recovery: 'Units rearm, repair and reconnect while commanders take stock. A side whose morale has given way falls back; if both hold, the strikes resume.',
  naval_contact: 'Scouts and screening ships find the enemy fleet. Escorts count most, and breaking off now is cheap.',
  naval_exchange: 'The battle lines trade fire. Losses are heaviest, and withdrawing is costly.',
  naval_position: 'Captains maneuver for position and submarines strike from below. The admiral\'s skill decides it.',
  naval_reorganize: 'The fleets regroup, repair and take stock. A fleet whose crews have lost heart withdraws; if both hold, the battle lines close again.',
  air_detection: 'Radar and scouts find the enemy formations.',
  air_interception: 'Fighters climb to intercept.',
  air_engagement: 'Aircraft fight for the sky and strike their targets.',
  air_recovery: 'Squadrons return to base to rearm.',
  orbital_detection: 'Sensors track the enemy fleet in orbit.',
  orbital_contest: 'The fleets contest orbital supremacy.',
  orbital_strike: 'The fleets exchange fire.',
  orbital_recovery: 'Ships pull back to repair and rearm.',
  resolution: 'The battle is settled and one side holds the field.',
});
/** Stage rules for every phase id: the four stages and `engagement` as defined, and each named phase
 *  with its stage's rules under its own id, name and description. */
export const BATTLE_PHASES = Object.freeze(Object.fromEntries([
  ...Object.entries(STAGE_RULES).map(([id, rules]) => [id, Object.freeze({ ...rules, stage: id })]),
  ...Object.entries(PHASE_STAGE).filter(([id]) => !STAGE_RULES[id]).map(([id, stage]) =>
    [id, Object.freeze({ ...STAGE_RULES[stage], id, stage, name: COMBAT_PHASE_LABELS[id] || id, text: PHASE_TEXT[id] || STAGE_RULES[stage].text })]),
]));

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

/**
 * R10: one cycle of a battle's phases with the era's tempo applied. On land the main-engagement phase
 * repeats `mainRounds` times (the long offensives of the industrial age); a single-phase battle runs
 * `simpleRounds` rounds. The opening is fought once: `{ sustained: true }` gives the cycle a battle still
 * undecided after its first cycle returns to, which starts at the main engagement. At the end of each
 * cycle the commanders assess the field (assessEngagement). Without a tempo the cycle is the profile's
 * phase list.
 */
export function phaseCycle(profile, tempo = null, domain = 'land', { sustained = false } = {}) {
  const phases = combatPhases(profile);
  if (phases.length === 1) return Array(Math.max(1, tempo?.simpleRounds ?? 1)).fill(phases[0]);
  const main = domain === 'land' ? Math.max(1, tempo?.mainRounds ?? 1) : 1;
  return phases.filter(id => !sustained || phaseStage(id) !== 'opening')
    .flatMap(id => phaseStage(id) === 'main_engagement' ? Array(main).fill(id) : [id]);
}
/**
 * Where a round falls in its battle: its phase, the cycle it belongs to (the first cycle has the opening,
 * later ones do not), whether the commanders assess the field at its end, the phase the next orders are
 * for, and the round of the next assessment.
 */
export function battleRound(profile, round, tempo = null, domain = 'land') {
  const first = phaseCycle(profile, tempo, domain), later = phaseCycle(profile, tempo, domain, { sustained: true });
  const r = Math.max(1, Math.floor(Number(round) || 1));
  const cycle = r <= first.length ? 1 : 2 + Math.floor((r - first.length - 1) / later.length);
  const phases = cycle === 1 ? first : later;
  const cycleEnd = first.length + (cycle - 1) * later.length;
  const position = phases.length - (cycleEnd - r); // 1-based within the cycle
  const endsCycle = r === cycleEnd;
  return {
    phase: phases[position - 1], cycle, position, cycleLength: phases.length, endsCycle,
    nextPhase: endsCycle ? later[0] : phases[position],
    nextAssessmentRound: endsCycle ? r + later.length : cycleEnd,
  };
}
export function domainPhase(profile, round, tempo = null, domain = 'land') {
  return battleRound(profile, round, tempo, domain).phase;
}

/**
 * R10: at the end of each phase cycle the commanders assess the field. Forces that still hold fight on
 * into another cycle, however the fight is going: no victor is forced at a cycle boundary. A side whose
 * morale has given way falls back and the other holds the field. If both have given way, a clear edge
 * over the cycle (average pressure, weighted by both sides' resolve) decides who holds it; without one
 * the attack stalls with no victor ('stalemate'). Returns 'attacker' or 'defender' (the side that holds
 * the field), 'stalemate', or null (fight on).
 */
export const MORALE_BREAK = 35;
export function assessEngagement({ pressure = 100, attackerResolve = 50, defenderResolve = 50, attackerMorale = 70, defenderMorale = 70, margin = 1.15 } = {}) {
  const attackerSpent = Number(attackerMorale) < MORALE_BREAK, defenderSpent = Number(defenderMorale) < MORALE_BREAK;
  if (!attackerSpent && !defenderSpent) return null;
  if (attackerSpent !== defenderSpent) return attackerSpent ? 'defender' : 'attacker';
  const edge = Math.max(0, Number(pressure) || 0) / 100 *
    (0.6 + clamp(Number(attackerResolve), 0, 100) / 250) / (0.6 + clamp(Number(defenderResolve), 0, 100) / 250);
  if (edge >= margin) return 'attacker';
  if (edge <= 1 / margin) return 'defender';
  return 'stalemate';
}
export function sharedCombatProfile(state, a, b, domain) {
  const x=combatProfile(state,a,domain), y=combatProfile(state,b,domain);
  const rank=['simple','commanded','industrial','networked','naval_ocean','naval_advanced','air','orbital'];
  return rank.indexOf(x)>=rank.indexOf(y)?x:y;
}
/** Only actually fielded, research-legal equipment contributes to the specialized phase modifier. */
export function domainForceProfile(state, civId, units = {}) {
  const known=knownTechs(state,civId);
  const result={ total:0,armor:0,artillery:0,refitArmor:0,refitArtillery:0,screen:0,subsurface:0,carrier:0,standoff:0,unmanned:0,network:0 };
  for (const [id,count] of Object.entries(units)) {
    const u=UNIT_BY_ID[id]; const n=Math.max(0,Number(count)||0);
    if (!u || !n || (u.requires && !known.has(u.requires))) continue;
    const power=n*Math.max(1, (Number(u.attack)||0)+(Number(u.defense)||0));
    result.total+=power;
    const cls=platformClassOf(u);if(cls==='armor')result.refitArmor+=power;if(cls==='artillery')result.refitArtillery+=power;
    if (/tank|armou?red|armor|walker|mech_infantry|hover/.test(id) || u.role==='armor') result.armor+=power;
    if (u.role==='art' || u.role==='arty' || /artillery|howitzer|rocket_battery/.test(id)) result.artillery+=power;
    // Fleet roles follow the shared naval classification, so U-boat wolfpacks, nuclear and cloaked
    // submarines count as submarines and every carrier and escort counts in its phase.
    const fleetRole=navalRole(u);
    if (fleetRole==='screen') result.screen+=power;
    if (fleetRole==='submarine') result.subsurface+=power;
    if (fleetRole==='carrier') result.carrier+=power;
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
  // Machine refits that pay off in one stage of the battle (tank radios in the maneuver, fire direction
  // centres in the opening barrage), weighted by the share of the force they equip.
  const refits=modernizationEffects(state,civId), stage=phaseStage(phase);
  if(domain!=='naval'){
    bonus+=n(refits.armor?.phasePct?.[stage])/100*n(a.refitArmor??a.armor);
    bonus+=n(refits.artillery?.phasePct?.[stage])/100*n(a.refitArtillery??a.artillery);
  }
  if(options.lowSupply) bonus*=.45;
  return 1+clamp(bonus,0,.25);
}

/** Mounted, armoured and wheeled troops lose half of a phase's edge on broken ground. */
const ROUGH_GROUND_ROLES = new Set(['cav', 'lightcav', 'elephant', 'armor', 'art']);
/** Strength-weighted role multiplier of a force in a phase (support troops fight at 1). Named domain
 *  phases use their stage's weights. `rough` is the battlefield's roughness (0 open ground, 1 forest,
 *  jungle or mountains). */
export function phaseRoleFactor(units, phaseId, rough = 0) {
  const weights = BATTLE_PHASES[phaseStage(phaseId)]?.weights;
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
        const st = OP_STANCES[army.opStance], twice = st?.recover || 1;
        army.fatigue = Math.round(clamp(Number(army.fatigue ?? 0) - 8 * twice - deedRest(state, army) + (army.order ? st?.fatigue || 0 : 0) * 2, 0, 100));
        army.morale = Math.round(clamp(Number(army.morale ?? 70) + 2 * twice + deedMorale(state, army), 0, 100));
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
