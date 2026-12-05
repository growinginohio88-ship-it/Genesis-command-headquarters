/**
 * Honor of Empires — Build 2.1 Skill-Based State Council Automation.
 * Any system that requires ongoing effort can be handed to an appointed Council Minister
 * via a 1-tap AUTO toggle. Effectiveness scales with the Great Person's level and trait match.
 */
import { TECHS, TECH_BY_ID, UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { COUNCIL_SEAT_BY_ID } from '../data/council.js';
import { councilOf, gpLevel, isSeatUnlocked } from './council.js';
import { canLearn } from './tech.js';
import { setResearch } from './research.js';
import { executeCovertOp } from './espionage.js';
import { cityEquipTier } from './military_xp.js';
import { shiftFaith } from './faith_shares.js';
import { opinionOf, addOpinion } from './opinion.js';

export const COUNCIL_AUTO_DESC = {
  steward:        'Auto-converts unconverted provinces & boosts integration in newly conquered lands.',
  war:            'Auto-upgrades outdated army regiments & rearms armies parked in Smithy/Armorer/Foundry cities.',
  treasury:       'Auto-proposes profitable trade routes with peaceful neighbours & optimizes surplus gold.',
  science:        'Auto-selects the next optimal technology (prioritizing Era Breakthroughs) whenever research is idle.',
  infrastructure: 'Auto-repairs city damage & speeds construction in your busiest province.',
  diplomacy:      'Auto-runs Spy Networks on wartime enemies & warms relations with friendly powers.',
  logistics:      'Auto-reinforces & supplies front-line armies, reducing attrition and devastation.',
  space:          'Auto-accelerates Space Colony growth & orbital power readiness.',
};

export function isCouncilAuto(state, civId, seatId) {
  return !!state.councilAuto?.[civId]?.[seatId];
}

export function toggleCouncilAuto(state, civId, seatId) {
  if (!state?.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  const seat = COUNCIL_SEAT_BY_ID[seatId];
  if (!seat || !isSeatUnlocked(state, civId, seat)) return { ok: false, reason: 'This Council seat is not unlocked yet.' };
  if (!state?.research?.[civId]?.known?.includes('code_of_laws')) return { ok: false, reason: 'Requires technology: Code of Laws.' };
  state.councilAuto ??= {};
  state.councilAuto[civId] ??= {};
  const seats = councilOf(state, civId);
  if (!seats[seatId]) return { ok: false, reason: 'Appoint a Great Person to this Council seat first.' };
  const next = !state.councilAuto[civId][seatId];
  state.councilAuto[civId][seatId] = next;
  return { ok: true, enabled: next, summary: `${COUNCIL_SEAT_BY_ID[seatId]?.area || seatId}: Auto-management ${next ? 'ENABLED' : 'PAUSED'}.` };
}

/** Run automated actions each turn for every staffed Council seat with AUTO enabled. */
export function runCouncilAutomation(state, newsFn) {
  const pid = state.playerCivilizationId;
  const civ = state.civilizations?.[pid];
  if (!civ?.alive) return;
  const seats = councilOf(state, pid);
  const res = state.resources?.[pid];
  if (!res) return;

  const skillOf = (seatId) => {
    const gpId = seats[seatId];
    const gp = gpId ? state.greatPeople?.[gpId] : null;
    if (!gp || !gp.alive) return 0;
    const seat = COUNCIL_SEAT_BY_ID[seatId];
    if (!seat || !isSeatUnlocked(state, pid, seat)) return 0;
    const match = seat?.preferredTraits?.includes(gp.trait) ? 1.3 : 1.0;
    return Math.max(1, gpLevel(gp, state, pid) || 1) * match;
  };

  // 1. SCIENCE MINISTER: Auto-queue next optimal technology when idle
  if (isCouncilAuto(state, pid, 'science') && skillOf('science') > 0) {
    const R = state.research?.[pid];
    if (R && !R.current) {
      const avail = TECHS.filter(t => canLearn(state, pid, t.id));
      if (avail.length) {
        avail.sort((a, b) => (b.breakthrough ? 1 : 0) - (a.breakthrough ? 1 : 0) || (b.gate ? 1 : 0) - (a.gate ? 1 : 0) || (a.cost || 0) - (b.cost || 0));
        setResearch(R, avail[0].id);
      }
    }
  }

  // 2. WAR MINISTER: Auto-upgrade & rearm field armies when gold surplus permits
  if (isCouncilAuto(state, pid, 'war') && skillOf('war') > 0) {
    for (const a of Object.values(state.armies || {})) {
      if (a.owner !== pid) continue;
      // Rearm in cities with higher equipment tier
      const tier = cityEquipTier(state, pid, a.territoryId);
      if (tier > (a.equip?.w || 0) && state.territories?.[a.territoryId]?.owner === pid && (res.gold || 0) >= 80) {
        res.gold -= 35;
        a.equip = { w: tier, a: tier };
        break;
      }
      // Upgrade 1 outdated unit stack per turn if tech known & gold affordable
      for (const [uid, cnt] of Object.entries(a.units || {})) {
        const d = UNIT_BY_ID[uid];
        if (!d?.upgradesTo || cnt <= 0) continue;
        const next = UNIT_BY_ID[d.upgradesTo];
        if (!next) continue;
        const currentEra = ERA_BY_ID[civ.eraId]?.index ?? 0;
        const nextEra = ERA_BY_ID[next.era]?.index ?? 0;
        if (nextEra > currentEra) continue;
        const requirements = Array.isArray(next.requires) ? next.requires : next.requires ? [next.requires] : [];
        if (!requirements.every(req => state.research?.[pid]?.known?.includes(req))) continue;
        const cost = Math.max(15, Math.round(((next.cost?.gold || 30) - (d.cost?.gold || 10)) * 0.6 * cnt));
        if ((res.gold || 0) >= cost + 60) {
          res.gold -= cost;
          delete a.units[uid];
          a.units[next.id] = (a.units[next.id] || 0) + cnt;
          if (a.hp?.[uid] != null) { a.hp[next.id] = a.hp[uid]; delete a.hp[uid]; }
          if (a.xp?.[uid] != null) { a.xp[next.id] = a.xp[uid]; delete a.xp[uid]; }
          break;
        }
      }
    }
  }

  // 3. STEWARD: Auto-integrate conquered lands & spread state faith (if established)
  if (isCouncilAuto(state, pid, 'steward') && skillOf('steward') > 0) {
    const sk = skillOf('steward');
    const unconq = Object.values(state.territories || {}).filter(t => t.owner === pid && (t.integration ?? 100) < 100);
    if (unconq[0]) unconq[0].integration = Math.min(100, (unconq[0].integration || 50) + Math.round(4 + sk * 2));
    if (civ.faith) {
      const unconv = Object.values(state.territories || {}).find(t => t.owner === pid && t.faith !== civ.faith);
      if (unconv && (state.turn % Math.max(2, Math.round(5 - sk)) === 0)) shiftFaith(unconv, civ.faith, 0.35); // R07: gradual
    }
  }

  // 4. DIPLOMACY MINISTER: Auto-maintain Spy Networks on wartime enemies & warm relations with allies
  if (isCouncilAuto(state, pid, 'diplomacy') && skillOf('diplomacy') > 0) {
    for (const [k, rel] of Object.entries(state.diplomacy || {})) {
      if (!k.split('|').includes(pid)) continue;
      const other = k.split('|').find(x => x !== pid);
      if (rel.status === 'war' && (res.gold || 0) >= 120 && (res.influence || 0) >= 35) {
        const revealedUntil = state.spyReveals?.[pid]?.[other] || 0;
        if (revealedUntil <= state.turn) {
          executeCovertOp(state, pid, other, 'recon', newsFn);
          break;
        }
      } else if (rel.status === 'peace') {
        const theirs = opinionOf(state, other, pid); // envoys warm the other court's view of us
        if (theirs > -10 && theirs < 60) addOpinion(state, other, pid, 'envoys', Math.min(1.5, 60 - theirs));
      }
    }
  }

  // 5. INFRASTRUCTURE MINISTER: Auto-repair city damage & clear devastation
  if (isCouncilAuto(state, pid, 'infrastructure') && skillOf('infrastructure') > 0) {
    for (const c of Object.values(state.cities || {})) {
      if (state.territories?.[c.territoryId]?.owner !== pid) continue;
      if ((c.damage || 0) > 0) c.damage = Math.max(0, c.damage - 8);
      const t = state.territories[c.territoryId];
      if ((t.devastation || 0) > 0) t.devastation = Math.max(0, t.devastation - 6);
    }
  }

  // 6. TREASURY MINISTER: Auto-open trade with friendly neighbours when peaceful
  if (isCouncilAuto(state, pid, 'treasury') && skillOf('treasury') > 0 && state.research?.[pid]?.known?.includes('currency')) {
    for (const [k, rel] of Object.entries(state.diplomacy || {})) {
      if (!k.split('|').includes(pid) || rel.status === 'war' || rel.trade) continue;
      if ((rel.opinion || 0) >= 15) { rel.trade = true; break; }
    }
  }

  // 7. LOGISTICS MINISTER: Auto-heal slight field attrition on armies
  if (isCouncilAuto(state, pid, 'logistics') && skillOf('logistics') > 0) {
    for (const a of Object.values(state.armies || {})) {
      if (a.owner !== pid || !a.hp) continue;
      for (const u of Object.keys(a.hp)) {
        if (a.hp[u] < 1) a.hp[u] = Math.min(1, Number((a.hp[u] + 0.05).toFixed(3)));
      }
    }
  }

  // 8. SPACE MINISTER: Auto-accelerate active off-world colony arrivals
  if (isCouncilAuto(state, pid, 'space') && skillOf('space') > 0 && state.space?.[pid]?.colonies) {
    for (const col of state.space[pid].colonies) {
      if (col.arriveTurn > state.turn + 1 && state.turn % 2 === 0) col.arriveTurn -= 1;
    }
  }
}
