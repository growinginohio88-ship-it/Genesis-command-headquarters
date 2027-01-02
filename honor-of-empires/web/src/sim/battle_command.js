/**
 * Honor of Empires R10 — battle command between phases (TACTICAL-WO-001).
 *
 * There is one battle engine for every era and domain (systems.js fieldBattle). A battle fights one round when
 * a turn passes, or as many as its commander orders on the spot (fightBattleRound). This module covers what happens between its rounds:
 * - who gives the orders: the player, or each army's general;
 * - what a general orders for the coming phase;
 * - how the phase weighs each army;
 * - what breaking off a battle costs.
 * The rules are the same in every control mode; only who chooses differs.
 */
import { TACTICS, UNIT_BY_ID, difficultyOf } from '../data/rules.js';
import { hashString } from './util.js';
import { breachShare, tacticsFor, tacticEligibility } from './tactics.js';
import { isFleet, unitCount } from './effects.js';
import { BATTLE_PHASES, MORALE_BREAK, commanderSkill, phaseRoleFactor, phaseStage, delegatedBattlePlan } from './combat_operations.js';

const shareOf = (units, pred) => {
  let n = 0, k = 0;
  for (const [id, c] of Object.entries(units || {})) { const u = UNIT_BY_ID[id]; if (!u || !(c > 0)) continue; n += c; if (pred(u)) k += c; }
  return n ? k / n : 0;
};
const isPursuer = (u) => u.mounted || u.role === 'armor' || u.role === 'lightcav';

export const ENGAGEMENT_CONTROL = Object.freeze({
  command: { id: 'command', name: 'Take Command', text: 'You choose the plan and tactic before each phase.' },
  delegate: { id: 'delegate', name: 'Delegate to Generals', text: 'Each army\'s commander chooses its plan and tactic before every phase, and breaks off a lost battle before it becomes a rout.' },
  observe: { id: 'observe', name: 'Observe', text: 'Your standing orders stay in force and the battle plays out without prompts.' },
});

/** Who gives this army's battle orders. AI realms always delegate. A player army set to automation
 *  (army.auto, the older Delegate switch) also delegates until the player picks a mode for the battle. */
export function engagementControlOf(state, army) {
  if (!army) return 'command';
  if (!state.civilizations?.[army.owner]?.isPlayer) return 'delegate';
  if (ENGAGEMENT_CONTROL[army.battleControl]) return army.battleControl;
  return army.auto ? 'delegate' : 'command';
}

/** UI hook: set how a realm's armies in one engagement are commanded ('command' | 'delegate' | 'observe'). */
export function setEngagementControl(state, civId, key, mode) {
  const engagement = state.activeEngagements?.[key];
  if (!engagement) return { ok: false, reason: 'That engagement has already concluded.' };
  if (!ENGAGEMENT_CONTROL[mode]) return { ok: false, reason: 'Unknown battle control mode.' };
  let count = 0;
  for (const id of [...(engagement.attackerArmyIds || []), ...(engagement.defenderArmyIds || [])]) {
    const army = state.armies?.[id];
    if (army?.owner === civId && unitCount(army.units) > 0) { army.battleControl = mode; count++; }
  }
  if (!count) return { ok: false, reason: 'None of your armies is fighting in this engagement.' };
  engagement.control = { ...(engagement.control || {}), [civId]: mode };
  const armies = count === 1 ? 'your army' : `your ${count} armies`;
  const summary = mode === 'delegate' ? `Your generals now command ${armies} in this battle.`
    : mode === 'observe' ? `${armies[0].toUpperCase() + armies.slice(1)} keep their standing orders. The battle plays out without prompts.`
      : `You command ${armies} in this battle. New orders take effect in the next phase.`;
  return { ok: true, summary };
}

/**
 * What a general orders for the coming phase. A general reads the tactic the enemy used last round
 * and answers it; an army without a general relies on drill and picks by its own troops. The plan
 * comes from delegatedBattlePlan (the same rule the UI previews): hold when behind, strained or
 * receiving the opening, assault or flank when the stage and the fight favour it.
 * `tacticMult(mine, theirs, units, defending)` is the battle engine's own tactic rule.
 */
export function chooseBattleCommand(state, army, { phaseId, defending = false, enemyTactics = [], pressure = 100, tacticMult }) {
  const phase = BATTLE_PHASES[phaseStage(phaseId)] || BATTLE_PHASES.engagement;
  const units = army.units || {};
  // On lower difficulties a computer general sometimes misses what the enemy did last round.
  const slip = !state.civilizations?.[army.owner]?.isPlayer && hashString(`read:${army.id}:${state.turn}`) % 100 / 100 >= Math.min(1, (difficultyOf(state).wit ?? 1) + .2);
  const read = state.greatPeople?.[army.generalId]?.alive && !slip ? enemyTactics.filter(Boolean) : [];
  let tactic = null, best = -Infinity;
  for (const [id] of tacticsFor(state, army)) {
    if (tacticEligibility(state, army, id,{defending}) !== true) continue;
    let score = read.length
      ? read.reduce((sum, theirs) => sum + tacticMult(id, theirs, units, defending), 0) / read.length
      : tacticMult(id, null, units, defending);
    if (phase.tactics.includes(id)) score += 0.06;
    if (!defending) score += breachShare(TACTICS[id], units) * 0.4;
    if (score > best + 1e-9) { tactic = id; best = score; }
  }
  if (isFleet(army)) return { plan: 'standard', tactic }; // battle plans are land orders
  return { plan: delegatedBattlePlan(state, army, phaseId, { defending, pressure }), tactic };
}

/**
 * Before a round, generals of delegated armies set this phase's plan and tactic. The choice is kept
 * on army.battleCommand for this round only, so standing orders are never overwritten. Returns the
 * armies that received commands (pass them to clearBattleRound after the round).
 */
export function prepareBattleRound(state, engagement, attackers, defenders, phaseId, tacticMult) {
  const last = engagement.log?.filter(e => e.phase !== 'withdrawal').at(-1);
  const attackerPressure = Number(engagement.attackerPressure) || 100;
  const sides = [
    [attackers, false, last?.defenderTactics || [], attackerPressure],
    [defenders, true, last?.attackerTactics || [], 10000 / Math.max(1, attackerPressure)],
  ];
  const commanded = [];
  for (const [armies, defending, enemyTactics, pressure] of sides) for (const army of armies) {
    if (engagementControlOf(state, army) !== 'delegate') continue;
    if (army.drill?.length) { // a battle of the tutorial: the enemy forms what history says he formed, round after round
      const n = engagement.rounds || 0; army.battleCommand = { plan: 'standard', tactic: army.drill[n % army.drill.length] }; army.tactic = army.drill[(n + 1) % army.drill.length]; commanded.push(army); continue;
    }
    army.battleCommand = chooseBattleCommand(state, army, { phaseId, defending, enemyTactics, pressure, tacticMult });
    commanded.push(army);
  }
  return commanded;
}
export function clearBattleRound(armies) { for (const army of armies || []) delete army.battleCommand; }

/** How a phase weighs one army: its troop roles (blunted for horse and armour on broken ground), a plan
 *  or tactic suited to the phase's stage, the general's skill in the maneuver and assessment stages, and
 *  supply once the fighting is sustained. The single-phase `engagement` keeps the simple baseline (1). */
export function phaseArmyMultiplier(state, army, phaseId, { plan = null, tactic = null, rough = 0 } = {}) {
  const stage = phaseStage(phaseId);
  const phase = BATTLE_PHASES[stage];
  if (!phase || stage === 'engagement') return 1;
  // Fleets fight by ships and admirals: troop roles, land plans and land tactics do not apply at sea.
  const naval = isFleet(army);
  let mult = naval ? 1 : phaseRoleFactor(army.units, phaseId, rough);
  if (!naval) {
    mult *= 1 + (phase.plans[plan] || 0) / 100;
    if (tactic && phase.tactics.includes(tactic)) mult *= 1.06;
  }
  if (phase.commander) mult *= 1 + commanderSkill(state, army) * phase.commander / 100;
  if (army.lowSupply && stage !== 'opening') mult *= 0.93;
  return mult;
}

/** A side's generals break off a lost battle before it becomes a rout: they are being pushed back
 *  (pressure 75 or less) and their troops are worn out (resolve 30 or less) or their morale has broken. */
export function generalsWithdraw(state, armies, resolve, pressure) {
  if (!armies.length || !armies.every(a => engagementControlOf(state, a) === 'delegate') || pressure > 75) return false;
  return resolve <= 30 || averageMorale(armies) < MORALE_BREAK;
}
export const averageMorale = (armies) => armies.length ? armies.reduce((sum, a) => sum + (Number(a.morale ?? 70) || 0), 0) / armies.length : 0;

/** The active battle an army is fighting in (with the enemy still on the field), or null. */
export function engagementOfArmy(state, army) {
  if (!army) return null;
  for (const engagement of Object.values(state.activeEngagements || {})) {
    if (engagement.status !== 'active' || army.territoryId !== engagement.territoryId) continue;
    const side = (engagement.attackerArmyIds || []).includes(army.id) ? 'attacker'
      : (engagement.defenderArmyIds || []).includes(army.id) ? 'defender' : null;
    if (!side) continue;
    const enemies = ((side === 'attacker' ? engagement.defenderArmyIds : engagement.attackerArmyIds) || [])
      .map(id => state.armies?.[id]).filter(e => e && e.territoryId === engagement.territoryId && unitCount(e.units) > 0);
    if (enemies.length) return { engagement, side, enemies };
  }
  return null;
}

/**
 * Breaking off a battle (a retreat order) costs more or less depending on the phase just fought: cheap
 * after the opening or at the assessment, heavy while the main lines are locked. An enemy with
 * cavalry, armour or ships on the field pursues. Several things reduce the cost (see the retreat rule):
 * speed, a skilled general, supply, an open route, and mobility and command technology.
 */
export function withdrawalTerms(state, army) {
  const found = engagementOfArmy(state, army);
  if (!found) return { lossScale: 1, pursued: false, engagement: null, side: null };
  const fleet = isFleet(army);
  const pursued = found.enemies.some(e => fleet ? isFleet(e) : shareOf(e.units, isPursuer) > 0);
  const lossScale = BATTLE_PHASES[phaseStage(found.engagement.phase)]?.withdrawLoss ?? 1;
  return { lossScale, pursued, engagement: found.engagement, side: found.side };
}

/** Per-round battle log kept on the engagement (the battle screen shows it) and copied into the battle
 *  report as `phases`. Bounded so long battles do not grow saves. */
export function logBattleRound(engagement, entry) {
  engagement.log ??= [];
  engagement.log.push(entry);
  if (engagement.log.length > 12) engagement.log.splice(0, engagement.log.length - 12);
}

/** A withdrawal goes into the same log as a 'withdrawal' entry; `fromPhase` is the phase it broke off from. */
export function recordWithdrawal(engagement, entry) {
  logBattleRound(engagement, { ...entry, phase: 'withdrawal' });
}
