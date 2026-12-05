/**
 * Honor of Empires — Build 1.6 Rome: Total War Battle Reports, Casualty Accounting,
 * Prisoner Disposition & Legendary Battle Map Monuments.
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { addStabilityModifier } from './administration.js';
import { addOpinion } from './opinion.js';

const ERA_LEGENDARY_MEN = {
  ancient: 2000,
  bronze: 2500,
  iron: 3500,
  medieval: 4500,
  renaissance: 7500,
  industrial: 25000,
  modern: 30000,
  future: 20000,
};

export const VICTORY_RANKS = {
  heroic:  { label: 'Heroic Victory',  short: 'HEROIC',   color: '#f7d560', legendary: true },
  decisive:{ label: 'Decisive Victory',short: 'DECISIVE', color: '#7ee787', legendary: false },
  great:   { label: 'Great Victory',   short: 'GREAT',    color: '#58c98a', legendary: false },
  clear:   { label: 'Clear Victory',   short: 'CLEAR',    color: '#79c0ff', legendary: false },
  close:   { label: 'Close Victory',   short: 'CLOSE',    color: '#e3b341', legendary: false },
  pyrrhic: { label: 'Pyrrhic Victory', short: 'PYRRHIC',  color: '#f0883e', legendary: false },
};

export const DEFEAT_RANKS = {
  close_defeat:        { label: 'Close Defeat',        short: 'CLOSE DEFEAT',  color: '#d29922' },
  clear_defeat:        { label: 'Clear Defeat',        short: 'DEFEAT',        color: '#f85149' },
  crushing_defeat:     { label: 'Crushing Defeat',     short: 'CRUSHING LOSS', color: '#da3633' },
  catastrophic_defeat: { label: 'Catastrophic Defeat', short: 'ROUTED',        color: '#b62324' },
};

export function menPerUnitEst(unitId) {
  const u = UNIT_BY_ID[unitId];
  return u?.men || Math.round((u?.manpower || 0.5) * 1000);
}

/** Total living soldiers across a list of armies, factoring in unit soldier-health (hp). */
export function countArmiesMen(armies) {
  let total = 0;
  for (const a of armies || []) {
    for (const [u, n] of Object.entries(a.units || {})) {
      if (n <= 0) continue;
      const hp = a.hp?.[u] ?? 1;
      total += Math.round(n * menPerUnitEst(u) * Math.max(0, Math.min(1, hp)));
    }
  }
  return total;
}

/** Count total living soldiers in a raw unit map (e.g., city garrison). */
export function countUnitsMen(units) {
  let total = 0;
  for (const [u, n] of Object.entries(units || {})) {
    if (n <= 0) continue;
    total += Math.round(n * menPerUnitEst(u));
  }
  return total;
}

/**
 * Split raw losses into Killed (KIA), Wounded (WIA), and Captured (POW).
 * Medical support increases WIA share (saving lives); encirclement & pursuit increase POW share.
 */
export function breakdownCasualties({ deployed, remaining, isWinner, medSavePct = 0, encircled = false, pursuitShare = 0, decisive = false }) {
  const lost = Math.max(0, deployed - remaining);
  if (lost === 0) return { deployed, remaining, lost: 0, killed: 0, wounded: 0, captured: 0, recovered: 0 };

  // Wounded share: base 34% (winner) or 28% (loser), lifted by field surgeons / medics
  const medBoost = Math.max(0, Math.min(0.24, Math.abs(medSavePct || 0) / 150));
  const woundFrac = Math.min(0.62, (isWinner ? 0.36 : 0.28) + medBoost);

  // Captured share: losers suffer captures from pursuit, encirclement, and decisive routs
  let capFrac = isWinner ? 0.02 : (0.14 + Math.min(0.14, pursuitShare * 0.22) + (encircled ? 0.22 : 0) + (decisive ? 0.08 : 0));
  capFrac = Math.min(0.55, capFrac);

  const captured = Math.min(lost, Math.round(lost * capFrac));
  const afterCap = Math.max(0, lost - captured);
  const wounded = Math.min(afterCap, Math.round(lost * woundFrac));
  const killed = Math.max(0, lost - captured - wounded);
  // Victor's medical teams recover ~45% of wounded back into the manpower pool
  const recovered = isWinner ? Math.round(wounded * 0.45) : Math.round(wounded * 0.15);

  return { deployed, remaining, lost, killed, wounded, captured, recovered };
}

/** Classify victory & defeat ranks in classic Rome: Total War style. */
export function classifyBattle({ winStats, loseStats, ratio, eraId, encircled = false }) {
  const wDep = Math.max(1, winStats.deployed);
  const lDep = Math.max(1, loseStats.deployed);
  const wLossPct = winStats.lost / wDep;
  const lLossPct = loseStats.lost / lDep;
  const killRatio = loseStats.lost / Math.max(1, winStats.lost);
  const outnumbered = lDep / wDep;
  const totalMen = wDep + lDep;
  const legFloor = ERA_LEGENDARY_MEN[eraId] || 3000;

  let winRank = 'clear';
  if ((outnumbered >= 1.35 && wLossPct <= 0.42) || (killRatio >= 3.2 && wLossPct <= 0.20 && totalMen >= legFloor * 0.75)) {
    winRank = 'heroic';
  } else if (wLossPct > 0.52 || (winStats.lost > loseStats.lost * 1.15 && wLossPct > 0.28)) {
    winRank = 'pyrrhic';
  } else if (wLossPct <= 0.16 && lLossPct >= 0.35) {
    winRank = 'decisive';
  } else if (wLossPct <= 0.28 && lLossPct >= 0.28) {
    winRank = 'great';
  } else if (wLossPct >= 0.38 || ratio >= 0.76) {
    winRank = 'close';
  } else {
    winRank = 'clear';
  }

  let loseRank = 'clear_defeat';
  if (lLossPct >= 0.72 || encircled) loseRank = 'catastrophic_defeat';
  else if (lLossPct >= 0.48 || winRank === 'heroic' || winRank === 'decisive') loseRank = 'crushing_defeat';
  else if (lLossPct <= 0.28 && wLossPct >= 0.28) loseRank = 'close_defeat';

  const isLegendary =
    winRank === 'heroic' ||
    ((winRank === 'decisive' || winRank === 'great') && totalMen >= legFloor) ||
    (totalMen >= legFloor * 1.8 && (winRank === 'close' || winRank === 'pyrrhic'));

  let highlight = '';
  if (outnumbered >= 1.35) highlight = `Outnumbered ${outnumbered.toFixed(1)}:1`;
  else if (encircled) highlight = 'Enemy Encircled';
  else if (killRatio >= 3.0) highlight = `${killRatio.toFixed(1)}:1 Casualty Ratio`;
  else if (winRank === 'pyrrhic') highlight = 'Costly Hard-Won Field';
  else if (winRank === 'decisive') highlight = 'Shattering Rout';

  return { winRank, loseRank, isLegendary, highlight };
}

function formatYear(cal) {
  if (!cal) return '';
  const y = Math.round(cal.year ?? 0);
  return y < 0 ? `${Math.abs(y)} BC` : `${y} AD`;
}

/**
 * Record a resolved battle, heal recovered wounded into manpower, queue player Battle Report,
 * and stamp a permanent map monument if the battle is Legendary / Heroic.
 */
export function recordBattleReport(state, {
  territoryId,
  placeName,
  naval = false,
  siege = false,
  attackerId,
  defenderId,
  attackerWins,
  attStats,
  defStats,
  ratio,
  attGeneral = null,
  defGeneral = null,
  tacticText = '',
  encircled = false,
  durationTurns = 1,
  durationYears = 0,
  combatRounds = [],
}) {
  state.battleReports ??= [];
  state.pendingBattleReports ??= [];
  state.historicBattles ??= [];

  const winnerId = attackerWins ? attackerId : defenderId;
  const loserId = attackerWins ? defenderId : attackerId;
  const winStats = attackerWins ? attStats : defStats;
  const loseStats = attackerWins ? defStats : attStats;
  const winCiv = state.civilizations?.[winnerId];
  const loseCiv = state.civilizations?.[loserId];
  const eraId = winCiv?.eraId || state.calendar?.eraId || 'ancient';

  // Return recovered wounded soldiers back to national manpower pools
  if (winStats.recovered > 0 && state.resources?.[winnerId]) {
    state.resources[winnerId].manpower = Number(((state.resources[winnerId].manpower || 0) + winStats.recovered / 1000).toFixed(3));
  }
  if (loseStats.recovered > 0 && state.resources?.[loserId]) {
    state.resources[loserId].manpower = Number(((state.resources[loserId].manpower || 0) + loseStats.recovered / 1000).toFixed(3));
  }

  const cls = classifyBattle({ winStats, loseStats, ratio, eraId, encircled });
  // Build 2.1: Award Influence for notable battlefield victories
  const battleInfGain = cls.winRank === 'heroic' ? 10 : (cls.winRank === 'decisive' || cls.winRank === 'great') ? 4 : 1;
  if (state.resources?.[winnerId]) state.resources[winnerId].influence = (state.resources[winnerId].influence || 0) + battleInfGain;

  const prefix = naval ? 'Sea Battle off' : siege ? 'Storming of' : 'Battle of';
  const seq = state.meta?.nextIds ? (state.meta.nextIds.battle = (state.meta.nextIds.battle || 0) + 1) : state.battleReports.length + (state.historicBattles?.length || 0);
  const id = `bat_${state.turn}_${territoryId}_${seq}`; // unique even after old reports are trimmed
  const yr = formatYear(state.calendar);

  const report = {
    id,
    name: `${prefix} ${placeName}`,
    territoryId,
    placeName,
    turn: state.turn,
    durationTurns: Math.max(1, Math.round(durationTurns || 1)),
    durationYears: Math.max(0, Number(durationYears || 0)),
    combatRounds: combatRounds.slice(-24).map(round => ({ ...round })),
    year: yr,
    eraId,
    naval,
    siege,
    attackerId,
    defenderId,
    attackerName: state.civilizations?.[attackerId]?.displayName || attackerId,
    defenderName: state.civilizations?.[defenderId]?.displayName || defenderId,
    attackerWins,
    winnerId,
    loserId,
    winnerName: winCiv?.displayName || winnerId,
    loserName: loseCiv?.displayName || loserId,
    winnerGeneral: attackerWins ? attGeneral : defGeneral,
    loserGeneral: attackerWins ? defGeneral : attGeneral,
    att: attStats,
    def: defStats,
    winRank: cls.winRank,
    winRankLabel: VICTORY_RANKS[cls.winRank]?.label || 'Victory',
    loseRank: cls.loseRank,
    loseRankLabel: DEFEAT_RANKS[cls.loseRank]?.label || 'Defeat',
    isLegendary: cls.isLegendary,
    highlight: cls.highlight,
    tacticText: tacticText || '',
    captives: loseStats.captured || 0,
    captiveFate: null, // 'ransom' | 'release' | 'conscript' | 'execute'
  };

  const involvesPlayer = attackerId === state.playerCivilizationId || defenderId === state.playerCivilizationId;
  if (involvesPlayer) {
    state.battleReports.unshift(report);
    if (state.battleReports.length > 40) state.battleReports.length = 40;
    state.pendingBattleReports.push(id);
  }

  // Stamp permanent Rome: Total War crossed-swords monument on the map for Legendary / Heroic victories
  if (cls.isLegendary && !naval) {
    // Avoid stacking duplicates on the exact same territory & turn
    const dup = state.historicBattles.some(b => b.territoryId === territoryId && b.turn === state.turn);
    if (!dup) {
      state.historicBattles.push({
        id,
        name: report.name,
        territoryId,
        placeName,
        turn: state.turn,
        year: yr,
        eraId,
        winRank: report.winRank,
        winRankLabel: report.winRankLabel,
        winnerId,
        winnerName: report.winnerName,
        loserId,
        loserName: report.loserName,
        winnerGeneral: report.winnerGeneral,
        loserGeneral: report.loserGeneral,
        winnerDeployed: winStats.deployed,
        winnerKilled: winStats.killed,
        winnerWounded: winStats.wounded,
        loserDeployed: loseStats.deployed,
        loserKilled: loseStats.killed,
        loserWounded: loseStats.wounded,
        captives: report.captives,
        captiveFate: null,
        highlight: report.highlight,
        tacticText: report.tacticText,
      });
      // Keep map uncluttered: retain up to 60 most historic monuments
      if (state.historicBattles.length > 60) state.historicBattles.shift();
    }
  }

  return report;
}

/**
 * Apply the player's post-battle prisoner disposition choice (Ransom / Release / Conscript / Execute).
 * Returns a concise summary string for the toast & updates both battleReports and historicBattles.
 */
export function resolveCaptiveDisposition(state, civId, battleId, action) {
  const rep = (state.battleReports || []).find(b => b.id === battleId);
  if (!rep) return { ok: false, reason: 'Battle report not found.' };
  if (rep.winnerId !== civId) return { ok: false, reason: 'Only the victor decides the fate of captives.' };
  if (rep.captiveFate) return { ok: false, reason: `Captives already ${rep.captiveFate}.` };
  const caps = rep.captives || 0;
  if (caps <= 0) return { ok: false, reason: 'No captives to dispose of.' };

  const res = state.resources?.[civId];
  const enemyRes = state.resources?.[rep.loserId];
  const dipKey = [civId, rep.loserId].sort().join('|');
  const dip = state.diplomacy?.[dipKey];
  const civ = state.civilizations?.[civId];
  let summary = '';

  if (action === 'ransom') {
    const gold = Math.max(15, Math.round(caps * 0.045));
    if (res) res.gold = (res.gold || 0) + gold;
    if (enemyRes) enemyRes.manpower = Number(((enemyRes.manpower || 0) + (caps * 0.5) / 1000).toFixed(3));
    if (dip) addOpinion(state, rep.loserId, civId, 'captives_ransomed', 6);
    rep.captiveFate = `Ransomed (+${gold} Gold)`;
    summary = `Ransomed ${caps.toLocaleString()} captives for +${gold} Gold.`;
  } else if (action === 'release') {
    const inf = Math.max(4, Math.min(30, Math.round(caps / 250)));
    if (res) res.influence = (res.influence || 0) + inf;
    if (enemyRes) enemyRes.manpower = Number(((enemyRes.manpower || 0) + (caps * 0.7) / 1000).toFixed(3));
    if (dip) addOpinion(state, rep.loserId, civId, 'captives_released', 12);
    if (civ) { civ.stability = Math.min(100, (civ.stability ?? 70) + 2); addStabilityModifier(state, civ.id, { id: 'captives_released', label: 'Captives released with honour', amount: 2, turns: 5 }); }
    rep.captiveFate = `Released (+${inf} Influence)`;
    summary = `Released ${caps.toLocaleString()} captives with honour (+${inf} Influence, +12 Opinion).`;
  } else if (action === 'conscript') {
    const mp = Number(((caps * 0.6) / 1000).toFixed(3));
    if (res) res.manpower = Number(((res.manpower || 0) + mp).toFixed(3));
    if (civ) { civ.stability = Math.max(0, (civ.stability ?? 70) - 2); addStabilityModifier(state, civ.id, { id: 'captives_conscripted', label: 'Captives pressed into service', amount: -2, turns: 5 }); }
    rep.captiveFate = `Conscripted (+${Math.round(caps * 0.6).toLocaleString()} Manpower)`;
    summary = `Conscripted ${Math.round(caps * 0.6).toLocaleString()} captives into your Manpower pool (−2 Stability).`;
  } else if (action === 'execute') {
    if (dip) addOpinion(state, rep.loserId, civId, 'captives_executed', -15);
    // Dread shock: reduce XP slightly on nearby enemy armies
    for (const a of Object.values(state.armies || {})) {
      if (a.owner === rep.loserId && a.xp) {
        for (const u of Object.keys(a.xp)) a.xp[u] = Math.max(0, Number((a.xp[u] - 0.5).toFixed(2)));
      }
    }
    if (res) res.influence = (res.influence || 0) + 3;
    rep.captiveFate = 'Executed (Dread Shock)';
    summary = `Executed ${caps.toLocaleString()} captives — enemy armies shaken (−15 Opinion).`;
  } else {
    return { ok: false, reason: 'Unknown captive action.' };
  }

  // Sync fate onto permanent map monument if this was a Legendary Battle
  const mon = (state.historicBattles || []).find(b => b.id === battleId);
  if (mon) mon.captiveFate = rep.captiveFate;

  // Clear from pending queue
  if (Array.isArray(state.pendingBattleReports)) {
    state.pendingBattleReports = state.pendingBattleReports.filter(x => x !== battleId);
  }

  return { ok: true, summary, fate: rep.captiveFate };
}
