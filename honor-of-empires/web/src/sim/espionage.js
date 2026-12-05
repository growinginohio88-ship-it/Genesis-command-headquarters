import { learnTech, canLearn } from './tech.js';
/**
 * Honor of Empires — Build 1.7 Active Espionage & Covert Operations.
 * Leverages Fog of War, Spymaster Great People, and State Council Intelligence bonuses.
 */
import { TECH_BY_ID } from '../data/rules.js';
import { hashString } from './util.js';
import { sponsorPrivateersOn } from './piracy.js';
import { addStabilityModifier } from './administration.js';

export const COVERT_OPS = [
  {
    id: 'recon',
    name: 'Spy Network (Lift Fog)',
    icon: '👁',
    cost: { gold: 45, influence: 8 },
    baseSuccess: 0.85,
    detectRisk: 0.18,
    text: 'Reveals all target territories and enemy army movements for 6 turns.',
  },
  {
    id: 'steal_tech',
    name: 'Steal Technology',
    icon: '📜',
    cost: { gold: 80, influence: 14 },
    baseSuccess: 0.65,
    detectRisk: 0.35,
    text: 'Steals an unresearched tech from the target (or boosts current research +40%).',
  },
  {
    id: 'sabotage',
    name: 'Sabotage Walls & Industry',
    icon: '💣',
    cost: { gold: 65, influence: 12 },
    baseSuccess: 0.72,
    detectRisk: 0.30,
    text: 'Damages enemy fortress walls (−40% HP), slows production, and adds devastation.',
  },
  {
    id: 'incite_rebels',
    name: 'Fund Insurgents',
    icon: '🔥',
    cost: { gold: 75, influence: 15 },
    baseSuccess: 0.68,
    detectRisk: 0.38,
    text: 'Drops target stability by −12, drains 20% manpower, and sparks unrest.',
  },
  {
    id: 'sponsor_privateers',
    name: 'Sponsor Privateers',
    icon: '🏴‍☠️',
    cost: { gold: 95, influence: 10 },
    baseSuccess: 0.72,
    detectRisk: 0.25,
    text: 'Secretly fund era-specific pirates & raiders to plunder the target nation’s trade lanes.',
  }
];

export const COVERT_OP_BY_ID = Object.fromEntries(COVERT_OPS.map(o => [o.id, o]));

/** Compute espionage bonus from living Spymaster Great People or Intelligence Council seat. */
export function spyBonus(state, civId) {
  let bonus = 0;
  for (const gp of Object.values(state.greatPeople || {})) {
    if (gp.civId === civId && gp.alive && gp.trait === 'spymaster') bonus += 0.14;
  }
  const council = state.councils?.[civId] || {};
  const diplomacyMinister = state.greatPeople?.[council.diplomacy];
  if (diplomacyMinister?.alive && diplomacyMinister.civId === civId) bonus += 0.10;
  return Math.min(0.30, bonus);
}

export function covertOpCost(state, civId, opId) {
  const op = COVERT_OP_BY_ID[opId];
  if (!op) return { gold: 999, influence: 999 };
  const disc = spyBonus(state, civId) > 0 ? 0.78 : 1;
  return {
    gold: Math.round((op.cost.gold || 0) * disc),
    influence: Math.round((op.cost.influence || 0) * disc),
  };
}

/** Execute a Covert Operation immediately from `civId` against `targetId`. */
export function executeCovertOp(state, civId, targetId, opId, newsFn, costAlreadyPaid = false) {
  const op = COVERT_OP_BY_ID[opId];
  if (!op) return { ok: false, reason: 'Unknown covert operation.' };
  if (!state.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (targetId === civId) return { ok: false, reason: 'Covert operations must target another civilization.' };
  if (!state.research?.[civId]?.known?.includes('statecraft')) return { ok: false, reason: 'Requires technology: Statecraft.' };
  const target = state.civilizations?.[targetId];
  if (!target?.alive) return { ok: false, reason: 'Target nation is no longer active.' };
  const res = state.resources?.[civId];
  const cost = covertOpCost(state, civId, opId);
  if (!res || (!costAlreadyPaid && ((res.gold || 0) < cost.gold || (res.influence || 0) < cost.influence))) {
    return { ok: false, reason: `Need ${cost.gold} Gold and ${cost.influence} Influence.` };
  }

  // Cooldown: max 1 op per target per turn
  state.espionageCooldown ??= {};
  const cdKey = `${civId}>${targetId}`;
  if ((state.espionageCooldown[cdKey] || -1) >= state.turn) {
    return { ok: false, reason: 'Already ran a covert operation against this nation this turn.' };
  }
  // One technology theft per turn in total, so thefts cannot be stacked across every rival at once.
  const stealKey = `${civId}>steal_tech`;
  if (opId === 'steal_tech' && (state.espionageCooldown[stealKey] ?? -1) >= state.turn) {
    return { ok: false, reason: 'Your agents can attempt one technology theft per turn.' };
  }

  // Deduct cost
  if (!costAlreadyPaid) { res.gold -= cost.gold; res.influence -= cost.influence; }
  state.espionageCooldown[cdKey] = state.turn;
  if (opId === 'steal_tech') state.espionageCooldown[stealKey] = state.turn;

  const bonus = spyBonus(state, civId);
  const successChance = Math.min(0.95, op.baseSuccess + bonus);
  const detectChance = Math.max(0.05, op.detectRisk - bonus * 0.5);
  // Deterministic-ish roll seeded from turn + strings
  // Seeded from the full ids and the campaign RNG state, so each target and operation rolls separately.
  const seed = hashString(`${state.rngState}|${state.turn || 1}|${civId}|${targetId}|${opId}`) >>> 0;
  const roll1 = ((seed % 1000) / 1000);
  const roll2 = ((((seed * 1664525 + 1013904223) >>> 0) % 1000) / 1000);

  const success = roll1 < successChance;
  const detected = roll2 < detectChance || (!success && roll2 < 0.55);

  let summary = '';
  if (success) {
    if (opId === 'recon') {
      state.spyReveals ??= {};
      state.spyReveals[civId] ??= {};
      state.spyReveals[civId][targetId] = (state.turn || 0) + 6;
      summary = `Spy network established in ${target.displayName}: Fog of War lifted for 6 turns.`;
    } else if (opId === 'steal_tech') {
      const myKnown = state.research?.[civId]?.known || [];
      const theirKnown = state.research?.[targetId]?.known || [];
      // only what we could research next: a stolen tech must stand on our own prerequisites, so no era is ever skipped
      const stealable = theirKnown.filter(t => canLearn(state, civId, t) && !TECH_BY_ID[t].repeatable).sort();
      if (stealable.length) {
        const picked = stealable[seed % stealable.length];
        const era = learnTech(state, civId, picked, newsFn);
        summary = `Agents stole ${TECH_BY_ID[picked].name} from ${target.displayName}!${era ? ' A new age begins.' : ''}`;
      } else {
        const R = state.research?.[civId];
        if (R) R.progress = (R.progress || 0) + 180;
        summary = `Agents stole research notes from ${target.displayName} (+180 Research progress).`;
      }
    } else if (opId === 'sabotage') {
      const cities = Object.values(state.cities || {}).filter(c => state.territories?.[c.territoryId]?.owner === targetId && !c.ruins);
      cities.sort((a, b) => (b.walls || 0) - (a.walls || 0) || (b.level || 1) - (a.level || 1));
      const c = cities[0];
      if (c) {
        c.wallHp = Math.max(0, (c.wallHp ?? 100) - 40);
        c.damage = Math.min(85, (c.damage || 0) + 18);
        const t = state.territories[c.territoryId];
        if (t) t.devastation = Math.min(80, (t.devastation || 0) + 20);
        summary = `Saboteurs struck ${c.name} (${target.displayName}): walls damaged −40%, +20 devastation.`;
        // Build 1.1: saboteurs also set back a Megaproject under way (a road to Galactic Hegemony)
        const proj = state.space?.[targetId]?.project;
        if (proj) { proj.turnsLeft += 2; summary += ` Their Megaproject is set back 2 turns.`; }
      } else {
        summary = `Sabotage cells disrupted ${target.displayName}'s supply lines.`;
      }
    } else if (opId === 'sponsor_privateers') {
      const result = sponsorPrivateersOn(state, targetId, newsFn);
      summary = result?.summary || `Privateers funded against ${target.displayName}: piracy pressure increased.`;
    } else if (opId === 'incite_rebels') {
      target.stability = Math.max(0, (target.stability ?? 70) - 12);
      addStabilityModifier(state, targetId, { id: `incite_rebels:${civId}`, label: 'Foreign-funded insurgents', amount: -12, turns: 6, fade: true }); // R06: lasts past the next recalculation
      const tRes = state.resources?.[targetId];
      if (tRes) tRes.manpower = Number(((tRes.manpower || 0) * 0.8).toFixed(3));
      const lands = Object.values(state.territories || {}).filter(t => t.owner === targetId).slice(0, 2);
      for (const l of lands) l.devastation = Math.min(80, (l.devastation || 0) + 18);
      summary = `Insurgents funded in ${target.displayName}: −12 Stability, −20% Manpower, unrest sparked.`;
    }
  } else {
    summary = `Covert operation (${op.name}) against ${target.displayName} failed.`;
  }

  if (detected) {
    const key = [civId, targetId].sort().join('|');
    const rel = state.diplomacy?.[key];
    if (rel) rel.opinion = Math.max(-100, (rel.opinion || 0) - 18);
    summary += ' Agents were detected (−18 Opinion)!';
  }

  if (newsFn) {
    newsFn({
      kind: 'intelligence',
      text: summary,
      civIds: detected ? [civId, targetId] : [civId],
      importance: 2,
    });
  }

  return { ok: true, success, detected, summary };
}

/** Return active spy-revealed target civ IDs for `civId` on the current turn. */
export function activeSpyTargets(state, civId) {
  const map = state.spyReveals?.[civId];
  if (!map) return [];
  return Object.entries(map).filter(([, until]) => until > (state.turn || 0)).map(([tid]) => tid);
}
