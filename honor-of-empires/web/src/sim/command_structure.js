/**
 * Honor of Empires — Build 3.2 Command Structure, Junior Commanders,
 * Tech-Driven Army Capacity, 5-Stage Visual Army Size, & Unified War Stats.
 */
import { TRAIT_BY_ID } from '../data/cultures.js';
import { UNIT_BY_ID } from '../data/rules.js';

/** Max Junior Commander slots unlocked by technology:
 *  0 in Ancient/Bronze -> 2 in Iron Age (iron_working) -> 4 in Industrial/WW2 (telegraph). */
export function maxJuniorCommanders(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('telegraph') || known.includes('combined_arms')) return 4;
  if (known.includes('iron_working') || known.includes('statecraft')) return 2;
  return 0;
}

/** Max combat unit stacks an army can hold, expanding strictly with military organization tech. */
export function maxArmyUnits(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('neural_command') || known.includes('orbital_mechanics')) return { cap: 48, label: 'Theatre Force', unitWord: 'divisions' };
  if (known.includes('combined_arms')) return { cap: 36, label: 'Army Group', unitWord: 'divisions' };
  if (known.includes('telegraph') || known.includes('conscription')) return { cap: 28, label: 'Army Corps', unitWord: 'divisions' };
  if (known.includes('military_drill')) return { cap: 20, label: 'Regimental Army', unitWord: 'regiments' };
  if (known.includes('feudalism')) return { cap: 16, label: 'Feudal Host', unitWord: 'banners' };
  if (known.includes('iron_working')) return { cap: 12, label: 'Classical Legion', unitWord: 'cohorts' };
  if (known.includes('bronze_working')) return { cap: 8, label: 'Bronze Warhost', unitWord: 'warbands' };
  return { cap: 6, label: 'Tribal Warband', unitWord: 'warbands' };
}

/** Dedicated Support Unit attachment slots per army, kept outside combat stack limits once unlocked by tech. */
export function maxSupportUnits(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('neural_command') || known.includes('orbital_mechanics')) return 5;
  if (known.includes('combined_arms')) return 4;
  if (known.includes('telegraph') || known.includes('conscription')) return 3;
  if (known.includes('military_drill') || known.includes('feudalism')) return 2;
  if (known.includes('totems') || known.includes('burial_rites') || known.includes('the_wheel') || known.includes('brick_kilns') || known.includes('temple_rites') || known.includes('iron_working')) return 1;
  return 0;
}

/** Tech-driven army organization capabilities for the evolving Command & Army Group UI. */
export function organizationCapabilities(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  const { cap, label, unitWord } = maxArmyUnits(state, civId);
  const supportCap = maxSupportUnits(state, civId);
  const jrCap = maxJuniorCommanders(state, civId);
  const hasWings = known.includes('iron_working') || known.includes('feudalism') || known.includes('statecraft');
  const hasRegiments = known.includes('military_drill');
  const hasDivisions = known.includes('telegraph') || known.includes('conscription');
  const hasSquads = known.includes('combined_arms') || known.includes('neural_command') || known.includes('orbital_mechanics');
  const tier = hasSquads ? 4 : hasDivisions ? 3 : hasRegiments ? 2 : hasWings ? 1 : 0;
  return {
    tier, cap, label, unitWord, supportCap, jrCap,
    canSplitHalf: true,
    canDetachWing: hasWings || hasRegiments || hasDivisions || hasSquads,
    canSplitRegiments: hasRegiments || hasDivisions || hasSquads,
    canGroupOOB: hasRegiments || hasDivisions || hasSquads,
    canSplitDivisions: hasDivisions || hasSquads,
    canDetachSquad: hasDivisions || hasSquads,
    canAssignFront: known.includes('telegraph'),
  };
}

/** 5-Stage visual army size tier (1..5) based on combat units relative to tech-driven army cap (excludes separate support slots). */
export function armySizeTier(state, army) {
  if (!army?.units) return 1;
  const cnt = Object.entries(army.units).reduce((a, [u, b]) => a + (UNIT_BY_ID[u]?.role === 'support' ? 0 : (b || 0)), 0);
  if (cnt <= 1) return 1;
  const { cap } = maxArmyUnits(state, army.owner);
  const ratio = cnt / Math.max(4, cap);
  if (ratio >= 0.80) return 5;
  if (ratio >= 0.58) return 4;
  if (ratio >= 0.36) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

/** Assign a Great Person as an off-map Junior Commander (commands 1/3 share of troops & bonuses). */
export function assignJuniorCommander(state, civId, armyId, gpId) {
  const cap = maxJuniorCommanders(state, civId);
  if (cap <= 0) return { ok: false, reason: 'Requires Iron Working (Iron Age) to unlock Junior Commanders.' };
  const army = state.armies?.[armyId];
  const gp = state.greatPeople?.[gpId];
  if (!army || army.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!gp || gp.civId !== civId || !gp.alive) return { ok: false, reason: 'Commander not available.' };
  if (army.generalId === gpId) return { ok: false, reason: 'Already commanding this army as Main General.' };
  army.juniorIds = (army.juniorIds || []).filter(id => state.greatPeople?.[id]?.alive);
  if (army.juniorIds.includes(gpId)) return { ok: false, reason: 'Already assigned as a Junior Commander here.' };
  if (army.juniorIds.length >= cap) return { ok: false, reason: `Maximum ${cap} Junior Commanders reached (${cap === 2 ? 'research Telegraph for 4' : 'cap reached'}).` };

  // Release from any prior assignment, including nonmilitary posts.
  if(gp.role==='governor'&&state.territories[gp.assignment]?.governorId===gpId){state.territories[gp.assignment].governorId=null;state.territories[gp.assignment].automation=false;}
  if(gp.role==='leader'&&state.civilizations[civId].leaderGpId===gpId)state.civilizations[civId].leaderGpId=null;
  if(gp.role==='council'&&state.councils?.[civId]?.[gp.assignment]===gpId)delete state.councils[civId][gp.assignment];
  for (const other of Object.values(state.armies || {})) {
    if (other.generalId === gpId) {other.generalId = null;other.auto=false;}
    if (other.juniorIds?.includes(gpId)) other.juniorIds = other.juniorIds.filter(x => x !== gpId);
  }
  gp.role = 'junior_commander';
  gp.assignment = armyId;
  army.juniorIds.push(gpId);
  return { ok: true, summary: `${gp.name} assigned as Junior Commander of ${army.name} (commands 1/3 force share).` };
}

/** Remove a Junior Commander from an army. */
export function removeJuniorCommander(state, civId, armyId, gpId) {
  const army = state.armies?.[armyId];
  if (!army || army.owner !== civId) return { ok: false, reason: 'Army not found.' };
  army.juniorIds = (army.juniorIds || []).filter(x => x !== gpId);
  const gp = state.greatPeople?.[gpId];
  if (gp && gp.role === 'junior_commander' && gp.assignment === armyId) { gp.role = 'none'; gp.assignment = null; }
  return { ok: true, summary: 'Junior Commander reassigned to reserve.' };
}

/** Aggregate combat bonus % from attached Junior Commanders (each contributes 1/3 of their trait & rank bonus). */
export function juniorCommandersBonusPct(state, army, { attacking = false, siege = false } = {}) {
  if (!army?.juniorIds?.length) return 0;
  let total = 0;
  for (const gpId of army.juniorIds) {
    const gp = state.greatPeople?.[gpId];
    if (!gp || !gp.alive) continue;
    const g = TRAIT_BY_ID[gp.trait]?.general || {};
    const cRank = Math.max(1, Math.min(10, gp.commanderRank || (1 + Math.floor((gp.xp || 0) / 2))));
    const raw = (cRank - 1) * 3 + (attacking ? (g.attackPct || 0) : (g.defensePct || 0)) + (siege ? (g.siege || 0) : 0);
    total += raw / 3; // Commands 1/3 of the troops
  }
  return Math.round(total);
}

/** Auto-promote highest-ranked Junior Commander if the Main General dies or is missing. */
export function promoteJuniorIfGeneralLost(state, army, newsFn) {
  if (!army?.juniorIds?.length) return;
  const cur = army.generalId ? state.greatPeople?.[army.generalId] : null;
  if (cur && cur.alive) return;
  const aliveJrs = army.juniorIds.map(id => state.greatPeople?.[id]).filter(g => g && g.alive);
  if (!aliveJrs.length) { army.juniorIds = []; return; }
  aliveJrs.sort((a, b) => (b.commanderRank || 1) - (a.commanderRank || 1) || (b.xp || 0) - (a.xp || 0));
  const heir = aliveJrs[0];
  army.juniorIds = army.juniorIds.filter(id => id !== heir.id);
  army.generalId = heir.id;
  heir.role = 'general';
  heir.assignment = army.id;
  newsFn?.({ kind: 'military', text: `${heir.name} steps up from Junior Command to lead ${army.name}!`, civIds: [army.owner], importance: 2 });
}

/** Record battle wins, defeats, KIA inflicted/suffered & captives on Nation, Army, General & Junior Commanders. */
export function recordBattleStats(state, { attArmies, defArmies, attackerWins, attKia, defKia, captives }) {
  const bump = (obj, won, kiaInflicted, kiaSuffered, caps) => {
    if (!obj) return;
    obj.stats ??= { wins: 0, defeats: 0, kiaInflicted: 0, kiaSuffered: 0, captives: 0 };
    if (won) obj.stats.wins++;
    else obj.stats.defeats++;
    obj.stats.kiaInflicted += Math.round(kiaInflicted || 0);
    obj.stats.kiaSuffered += Math.round(kiaSuffered || 0);
    obj.stats.captives += Math.round(caps || 0);
  };
  const attCivs = new Set(attArmies.map(a => a.owner));
  const defCivs = new Set(defArmies.map(a => a.owner));
  for (const cid of attCivs) bump(state.civilizations?.[cid], attackerWins, defKia, attKia, attackerWins ? captives : 0);
  for (const cid of defCivs) bump(state.civilizations?.[cid], !attackerWins, attKia, defKia, !attackerWins ? captives : 0);

  const shareA = Math.max(1, attArmies.length);
  const shareD = Math.max(1, defArmies.length);
  for (const a of attArmies) {
    bump(a, attackerWins, defKia / shareA, attKia / shareA, attackerWins ? captives / shareA : 0);
    if (a.generalId) bump(state.greatPeople?.[a.generalId], attackerWins, defKia / shareA, attKia / shareA, attackerWins ? captives / shareA : 0);
    for (const jid of a.juniorIds || []) {
      const j = state.greatPeople?.[jid];
      if (j && j.alive) {
        bump(j, attackerWins, (defKia / shareA) / 3, (attKia / shareA) / 3, 0);
        j.xp = (j.xp || 0) + (attackerWins ? 1.0 : 0.4);
        j.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(j.xp / 2)));
      }
    }
  }
  for (const d of defArmies) {
    bump(d, !attackerWins, attKia / shareD, defKia / shareD, !attackerWins ? captives / shareD : 0);
    if (d.generalId) bump(state.greatPeople?.[d.generalId], !attackerWins, attKia / shareD, defKia / shareD, !attackerWins ? captives / shareD : 0);
    for (const jid of d.juniorIds || []) {
      const j = state.greatPeople?.[jid];
      if (j && j.alive) {
        bump(j, !attackerWins, (attKia / shareD) / 3, (defKia / shareD) / 3, 0);
        j.xp = (j.xp || 0) + (!attackerWins ? 1.0 : 0.4);
        j.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(j.xp / 2)));
      }
    }
  }
}

/** Determine Intelligence Tier (1..3) that player has on a foreign nation for the Known Nations Stats tab. */
export function intelTierFor(state, playerId, targetId) {
  if (playerId === targetId) return 3;
  const key = [playerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  const spyUntil = state.spyReveals?.[playerId]?.[targetId];
  const spyOn = spyUntil != null && spyUntil > (state.turn || 0);
  const known = state.research?.[playerId]?.known || [];
  if (spyOn || rel?.intelligenceSharing || rel?.status === 'alliance' || known.includes('satellite_recon') || known.includes('orbital_mechanics')) return 3;
  if (rel?.trade || known.includes('radar') || known.includes('statecraft')) return 2;
  return 1;
}
