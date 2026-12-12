/**
 * Honor of Empires R10 — battle command between phases (TACTICAL-WO-001).
 *
 * There is one battle engine for every era (systems.js fieldBattle, one round per campaign turn).
 * This module covers what happens between its rounds:
 * - who gives the orders: the player, or each army's general;
 * - what a general orders for the coming phase;
 * - how the phase weighs each army;
 * - what breaking off a battle costs.
 * The rules are the same in every control mode; only who chooses differs.
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { BATTLE_PLANS } from './war_depth.js';
import { tacticsFor, tacticEligibility } from './tactics.js';
import { knows, isFleet, unitCount, armySpeed } from './effects.js';
import { BATTLE_PHASES, commanderSkill, phaseRoleFactor, withdrawalCapabilityForArmy } from './combat_operations.js';
import { applyArmyCasualties, isEncircled } from './military_xp.js';
import { terr } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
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
 * and answers it; an army without a general relies on drill and picks by its own troops. Plans
 * follow the phase and the state of the fight: hold when behind or short of supply, flank with
 * cavalry or armour in the maneuver phase, press the assault when clearly ahead.
 * `tacticMult(mine, theirs, units, defending)` is the battle engine's own tactic rule.
 */
export function chooseBattleCommand(state, army, { phaseId, defending = false, enemyTactics = [], pressure = 100, tacticMult }) {
  const phase = BATTLE_PHASES[phaseId] || BATTLE_PHASES.engagement;
  const units = army.units || {};
  const read = state.greatPeople?.[army.generalId]?.alive ? enemyTactics.filter(Boolean) : [];
  let tactic = null, best = -Infinity;
  for (const [id] of tacticsFor(state, army)) {
    if (tacticEligibility(state, army, id) !== true) continue;
    let score = read.length
      ? read.reduce((sum, theirs) => sum + tacticMult(id, theirs, units, defending), 0) / read.length
      : tacticMult(id, null, units, defending);
    if (phase.tactics.includes(id)) score += 0.06;
    if (score > best + 1e-9) { tactic = id; best = score; }
  }
  if(isFleet(army))return {plan:'standard',tactic};
  const can = (id) => { const p = BATTLE_PLANS[id]; return !!p && (!p.requires || knows(state, army.owner, p.requires)); };
  const mobile = shareOf(units, u => u.mounted || u.role === 'armor');
  const ahead = pressure >= 115, behind = pressure <= 85;
  let plan = 'standard';
  if (phaseId === 'maneuver' && mobile >= 0.25 && can('flank_encircle')) plan = 'flank_encircle';
  else if ((behind || army.lowSupply || (phaseId === 'opening' && defending)) && can('hold_line')) plan = 'hold_line';
  else if (ahead && (phaseId === 'main_engagement' || phaseId === 'resolution') && can('shock_assault')) plan = 'shock_assault';
  else if (ahead && phaseId === 'resolution' && mobile >= 0.25 && can('flank_encircle')) plan = 'flank_encircle';
  return { plan, tactic };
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
    army.battleCommand = chooseBattleCommand(state, army, { phaseId, defending, enemyTactics, pressure, tacticMult });
    commanded.push(army);
  }
  return commanded;
}
export function clearBattleRound(armies) { for (const army of armies || []) delete army.battleCommand; }

/** How a phase weighs one army: its troop roles (blunted for horse and armour on broken ground), a plan
 *  or tactic suited to the phase, the general's skill in the maneuver and resolution phases, and supply
 *  once the fighting is sustained.
 *  The single-phase `engagement` keeps the simple baseline (1). */
export function phaseArmyMultiplier(state, army, phaseId, { plan = null, tactic = null, rough = 0 } = {}) {
  const phase = BATTLE_PHASES[phaseId];
  if (!phase || phaseId === 'engagement') return 1;
  const naval=isFleet(army);
  let mult = naval?1:phaseRoleFactor(army.units, phaseId, rough);
  if(!naval){mult *= 1 + (phase.plans[plan] || 0) / 100;
  if (tactic && phase.tactics.includes(tactic)) mult *= 1.06;}
  if (phase.commander) mult *= 1 + commanderSkill(state, army) * phase.commander / 100;
  if (army.lowSupply && phaseId !== 'opening') mult *= 0.93;
  return mult;
}

/** A side's generals break off a lost battle before it becomes a rout. */
export function generalsWithdraw(state, armies, resolve, pressure) {
  return armies.length > 0 && armies.every(a => engagementControlOf(state, a) === 'delegate') && resolve <= 30 && pressure <= 75;
}

/** Armies standing in an active battle with the enemy on the field, taken before this turn's movement. */
export function engagedArmies(state) {
  const out = new Map();
  for (const engagement of Object.values(state.activeEngagements || {})) {
    if (engagement.status !== 'active') continue;
    const here = (id) => { const a = state.armies?.[id]; return !!a && a.territoryId === engagement.territoryId && unitCount(a.units) > 0; };
    const att = (engagement.attackerArmyIds || []).filter(here), def = (engagement.defenderArmyIds || []).filter(here);
    if (!att.length || !def.length) continue;
    for (const id of att) out.set(id, { engagement, side: 'attacker', enemyIds: def });
    for (const id of def) out.set(id, { engagement, side: 'defender', enemyIds: att });
  }
  return out;
}

/**
 * After movement, an army that left a battle with the enemy still on the field pays for breaking off
 * (at most 20%). The cost depends on the phase just fought: cheap after the opening, heavy while the
 * main lines are locked. Several things reduce it: speed, a skilled general, supply, an open route,
 * mobility and command technology, and an enemy without cavalry, armour or ships to pursue.
 */
export function applyDisengagementLosses(state, engagedBefore) {
  const out = [];
  for (const [armyId, { engagement, side, enemyIds }] of engagedBefore) {
    const army = state.armies?.[armyId];
    if (!army || army.territoryId === engagement.territoryId || !unitCount(army.units)) continue;
    const enemies = enemyIds.map(id => state.armies?.[id])
      .filter(e => e && e.territoryId === engagement.territoryId && unitCount(e.units) > 0);
    if (!enemies.length) continue;
    const fleet = isFleet(army);
    const atBattle = { ...army, territoryId: engagement.territoryId };
    const withdrawal = withdrawalCapabilityForArmy(state, army, {
      encircled: !fleet && isEncircled(state, atBattle, terr),
      mobility: clamp(armySpeed(state, army) * 20, 0, 100),
    });
    const pursued = enemies.some(e => fleet ? isFleet(e) : shareOf(e.units, isPursuer) > 0);
    const phase = BATTLE_PHASES[engagement.phase] || BATTLE_PHASES.engagement;
    const loss = clamp(((62 - withdrawal) / 360 + (pursued ? 0.06 : 0)) * phase.withdrawLoss, 0, 0.2);
    if (loss > 0) applyArmyCasualties(army, loss);
    army.lastWithdrawalTurn = state.turn;
    army.withdrawalCapability = withdrawal;
    engagement.decidedBy = 'withdrawal';
    logBattleRound(engagement, { round: engagement.rounds || 0, phase: 'withdrawal', side, armyId, army: army.name, lossPct: Math.round(loss * 100), pursued });
    out.push({ armyId, loss });
  }
  return out;
}

/** Per-phase battle log kept on the engagement and copied into the battle report. */
export function logBattleRound(engagement, entry) {
  engagement.log ??= [];
  engagement.log.push(entry);
  if (engagement.log.length > 12) engagement.log.splice(0, engagement.log.length - 12);
}
