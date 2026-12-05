import { learnTech, canLearn } from './tech.js';
/**
 * Honor of Empires — Build 1.7 Active Espionage & Covert Operations.
 * Leverages Fog of War, Spymaster Great People, and State Council Intelligence bonuses.
 */
import { TECH_BY_ID } from '../data/rules.js';
import { hashString } from './util.js';
import { sponsorPrivateersOn } from './piracy.js';
import { addStabilityModifier } from './administration.js';
import { addOpinion, opinionOf } from './opinion.js';
import { NETWORK, COVERT_OPS_R } from '../data/espionage.js';
import { restlessness, restlessnessCauses } from './administration.js';
import { releaseFromPost, recordLegacy } from './great_people.js';
import { pairKey } from './util.js';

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
].map(o => ({ requires: 'statecraft', minNetwork: 0, ...o })).concat(COVERT_OPS_R);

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

/* ---------- spy networks (espionage refinement) ---------- */
const knowsT = (state, civId, t) => !!state.research?.[civId]?.known?.includes(t);
const techSum = (state, civId, table) => Object.entries(table).reduce((a, [t, v]) => a + (knowsT(state, civId, t) ? v : 0), 0);
const hasSpymaster = (state, civId) => Object.values(state.greatPeople || {}).some(gp => gp.civId === civId && gp.alive && gp.trait === 'spymaster');
const hasDiplomacySeat = (state, civId) => { const gp = state.greatPeople?.[state.councils?.[civId]?.diplomacy]; return !!(gp?.alive && gp.civId === civId); };
function roll(state, ...parts) { return (hashString([state.meta?.seed ?? 0, state.turn || 0, ...parts].join('|')) >>> 0) / 4294967296; }

/** How deep `civId`'s spy network in `targetId` runs (0–100). */
export function networkLevel(state, civId, targetId) { return state.spyNetworks?.[civId]?.[targetId]?.level || 0; }
/** All of a nation's networks: [{ targetId, level }]. */
export function networksOf(state, civId) { return Object.entries(state.spyNetworks?.[civId] || {}).filter(([t]) => state.civilizations?.[t]?.alive).map(([targetId, n]) => ({ targetId, level: Math.round(n.level) })); }
/** How many nations a spy service can work in at once. */
export function networkSlots(state, civId) { return NETWORK.baseSlots + techSum(state, civId, NETWORK.slotTechs) + (hasSpymaster(state, civId) ? 1 : 0); }
/** Tradecraft: how well a nation's agents work. */
export function tradecraft(state, civId) { return techSum(state, civId, NETWORK.tradecraftTechs) + (hasSpymaster(state, civId) ? NETWORK.spymaster : 0) + (hasDiplomacySeat(state, civId) ? NETWORK.council : 0); }
/** Counter-intelligence: how well a nation keeps foreign agents out. */
export function counterIntel(state, civId) { return techSum(state, civId, NETWORK.counterTechs) + (hasSpymaster(state, civId) ? NETWORK.spymaster : 0) + (hasDiplomacySeat(state, civId) ? NETWORK.council : 0); }
/** Growth per turn of a network, and the reasons. */
export function networkGrowth(state, civId, targetId) {
  const cover = state.diplomacy?.[pairKey(civId, targetId)]?.trade ? NETWORK.tradeCover : 0;
  const v = NETWORK.baseGrowth + tradecraft(state, civId) + cover - counterIntel(state, targetId) / 2;
  return Math.round(Math.max(NETWORK.minGrowth, v) * 10) / 10;
}
function setNetwork(state, civId, targetId, level) {
  state.spyNetworks ??= {}; state.spyNetworks[civId] ??= {};
  if (level <= 0) { delete state.spyNetworks[civId][targetId]; return 0; }
  const n = (state.spyNetworks[civId][targetId] ??= { level: 0, since: state.turn || 0 });
  n.level = Math.round(Math.min(NETWORK.cap, level) * 10) / 10;
  return n.level;
}
/** Each turn: networks grow, and a network facing stronger counter-intelligence may be uncovered. */
export function espionageTurn(state, say) {
  for (const [civId, map] of Object.entries(state.spyNetworks || {})) {
    if (!state.civilizations?.[civId]?.alive) { delete state.spyNetworks[civId]; continue; }
    for (const [targetId, n] of Object.entries(map)) {
      const target = state.civilizations?.[targetId];
      if (!target?.alive) { delete map[targetId]; continue; }
      n.level = Math.min(NETWORK.cap, n.level + networkGrowth(state, civId, targetId));
      const chance = Math.min(NETWORK.exposeMax, NETWORK.exposeBase + Math.max(0, counterIntel(state, targetId) - tradecraft(state, civId)) * NETWORK.exposePerPoint);
      if (roll(state, 'expose', civId, targetId) < chance) {
        n.level = Math.round(n.level * (1 - NETWORK.exposedLoss) * 10) / 10;
        addOpinion(state, targetId, civId, 'spies', NETWORK.exposeOpinion);
        const civ = state.civilizations[civId];
        if (civ.isPlayer || target.isPlayer) say?.({ kind: 'intelligence', text: civ.isPlayer ? `Your spy network in ${target.displayName} is uncovered and loses half its agents.` : `Agents of ${civ.displayName} are uncovered in your lands; their network is broken up.`, civIds: [civId, targetId], importance: 2 });
      }
      n.level = Math.round(n.level * 10) / 10;
    }
    if (!Object.keys(map).length) delete state.spyNetworks[civId];
  }
}
/** Can this operation be run now? true, or the reason it cannot (orders.js and the one-tap path both use it). */
export function covertOpReady(state, civId, targetId, opId) {
  const op = COVERT_OP_BY_ID[opId];
  if (!op) return 'Unknown covert operation';
  const target = state.civilizations?.[targetId];
  if (!target?.alive || targetId === civId) return 'Choose a living foreign nation';
  if (op.requires && !knowsT(state, civId, op.requires)) return `Requires technology: ${TECH_BY_ID[op.requires]?.name ?? op.requires}`;
  const lvl = networkLevel(state, civId, targetId);
  if (op.minNetwork && lvl < op.minNetwork) return `Needs a spy network of ${op.minNetwork} in ${target.displayName} (now ${Math.round(lvl)})`;
  if (opId === 'plant_network' && !lvl && networksOf(state, civId).length >= networkSlots(state, civId)) return `All ${networkSlots(state, civId)} of your spy networks are in use`;
  if (opId === 'plant_network' && lvl >= NETWORK.cap) return 'Your network there cannot grow deeper';
  if (opId === 'arm_separatists' && (target.stability ?? 70) >= 50) return `${target.displayName} are too stable (separatists need stability below 50)`;
  return true;
}

/** Chance an operation succeeds and chance its agents are caught: network depth helps, the target's
 *  counter-intelligence hinders, a Spymaster or the council helps (spyBonus). */
export function covertOdds(state, civId, targetId, opId) {
  const op = COVERT_OP_BY_ID[opId]; if (!op) return { success: 0, detect: 1 };
  const bonus = spyBonus(state, civId);
  const net = networkLevel(state, civId, targetId), ci = op.defensive ? 0 : counterIntel(state, targetId);
  return {
    success: op.baseSuccess >= 1 ? 1 : Math.max(0.05, Math.min(0.95, op.baseSuccess + bonus + net * NETWORK.successPerLevel - ci * NETWORK.counterSuccess)),
    detect: op.detectRisk <= 0 ? 0 : Math.max(0.03, op.detectRisk - bonus * 0.5 - net * NETWORK.detectCutPerLevel + ci * NETWORK.counterDetect),
  };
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
  const target = state.civilizations?.[targetId];
  if (!target?.alive) return { ok: false, reason: 'Target nation is no longer active.' };
  const ready = covertOpReady(state, civId, targetId, opId); if (ready !== true) return { ok: false, reason: `${ready}.` };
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

  const net = networkLevel(state, civId, targetId);
  const { success: successChance, detect: detectChance } = covertOdds(state, civId, targetId, opId);
  // Deterministic-ish roll seeded from turn + strings
  // Seeded from the full ids and the campaign RNG state, so each target and operation rolls separately.
  const seed = hashString(`${state.rngState}|${state.turn || 1}|${civId}|${targetId}|${opId}`) >>> 0;
  const roll1 = ((seed % 1000) / 1000);
  const roll2 = ((((seed * 1664525 + 1013904223) >>> 0) % 1000) / 1000);

  const success = roll1 < successChance;
  const detected = detectChance > 0 && (roll2 < detectChance || (!success && roll2 < 0.55));

  let summary = '';
  if (success) {
    if (opId === 'recon') {
      state.spyReveals ??= {};
      state.spyReveals[civId] ??= {};
      state.spyReveals[civId][targetId] = (state.turn || 0) + 6;
      if (net) setNetwork(state, civId, targetId, net + NETWORK.reconGain);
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
    } else {
      summary = runRefinedOp(state, civId, targetId, op, newsFn, seed);
    }
    if (op.burn) setNetwork(state, civId, targetId, networkLevel(state, civId, targetId) - op.burn); // operations spend the network (a bribe deepens it)
  } else {
    summary = `Covert operation (${op.name}) against ${target.displayName} failed.`;
  }

  if (detected) {
    addOpinion(state, targetId, civId, 'spies', -18, { create: false }); // the victim remembers
    if (opId === 'assassinate') addOpinion(state, targetId, civId, 'spies', -12);
    const lvl = networkLevel(state, civId, targetId); if (lvl) setNetwork(state, civId, targetId, lvl * (1 - NETWORK.caughtLoss));
    summary += ` Agents were detected (−${opId === 'assassinate' ? 30 : 18} Opinion)!`;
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
  const map = state.spyReveals?.[civId] || {};
  const out = new Set(Object.entries(map).filter(([, until]) => until > (state.turn || 0)).map(([tid]) => tid));
  for (const [tid, n] of Object.entries(state.spyNetworks?.[civId] || {})) if (n.level >= NETWORK.revealAt && state.civilizations?.[tid]?.alive) out.add(tid); // a deep network keeps their lands in view
  return [...out];
}

/** AI: plant and deepen networks where it trusts least, answer caught spies with counter-intelligence, and use a
 *  deep network. Returns { targetId, opId } or null; the caller validates it as an order. */
export function aiSpyChoice(state, civId) {
  const civ = state.civilizations[civId]; if (!civ?.alive || !knowsT(state, civId, 'envoys')) return null;
  const others = Object.keys(state.diplomacy || {}).filter(k => k.split('|').includes(civId)).map(k => k.split('|').find(x => x !== civId)).filter(o => state.civilizations[o]?.alive && !state.civilizations[o].isTribe).sort();
  const caught = others.find(o => (state.diplomacy[pairKey(civId, o)]?.views?.[civId]?.spies || 0) <= -5 && networkLevel(state, o, civId) > 0);
  if (caught) return { targetId: caught, opId: 'root_out_spies' };
  const target = others.slice().sort((a, b) => opinionOf(state, civId, a) - opinionOf(state, civId, b) || (a < b ? -1 : 1))[0];
  if (!target) return null;
  const lvl = networkLevel(state, civId, target);
  const war = state.diplomacy?.[pairKey(civId, target)]?.status === 'war';
  for (const opId of [lvl < 40 ? 'plant_network' : null, war ? 'propaganda' : null, 'embezzle', 'bribe_officials']) if (opId && covertOpReady(state, civId, target, opId) === true) return { targetId: target, opId };
  return null;
}

/** Effects of the operations added by the espionage refinement. Returns the summary line. */
function runRefinedOp(state, civId, targetId, op, newsFn, seed) {
  const target = state.civilizations[targetId], civ = state.civilizations[civId];
  const res = state.resources?.[civId] || {}, tRes = state.resources?.[targetId] || {};
  const ei = Math.max(0, ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'].indexOf(civ.eraId));
  const eraScale = 1 + ei * 0.5;
  const nameOf = (tid) => state.cities?.[tid]?.name ?? tid;
  switch (op.id) {
    case 'plant_network': {
      const lvl = setNetwork(state, civId, targetId, networkLevel(state, civId, targetId) + NETWORK.plant);
      return `Agents settle into ${target.displayName}: your spy network there now runs ${Math.round(lvl)} deep (+${networkGrowth(state, civId, targetId)} a turn).`;
    }
    case 'root_out_spies': {
      const theirs = networkLevel(state, targetId, civId);
      if (!theirs) return `Your counter-intelligence finds no agents of ${target.displayName}.`;
      setNetwork(state, targetId, civId, theirs - NETWORK.rootOut);
      addOpinion(state, civId, targetId, 'spies', NETWORK.rootOutOpinion);
      return `Your counter-intelligence breaks up ${target.displayName}'s spy network in your lands (${Math.round(theirs)} → ${Math.round(Math.max(0, theirs - NETWORK.rootOut))}).`;
    }
    case 'embezzle': {
      const take = Math.max(0, Math.round(Math.min((tRes.gold || 0) * 0.12, 60 * eraScale)));
      tRes.gold = Math.max(0, (tRes.gold || 0) - take); res.gold = (res.gold || 0) + take;
      return `Agents skim ${take} gold from ${target.displayName}'s treasury.`;
    }
    case 'bribe_officials': {
      const take = Math.max(0, Math.round(Math.min((tRes.influence || 0) * 0.25, 40 * eraScale)));
      tRes.influence = Math.max(0, (tRes.influence || 0) - take);
      return `Bribed officials in ${target.displayName} squander ${take} influence; your network there deepens.`;
    }
    case 'sow_discord': {
      let best = null, bestOp = -Infinity;
      for (const k of Object.keys(state.diplomacy || {})) {
        const [a, b] = k.split('|'); if (a !== targetId && b !== targetId) continue;
        const o = a === targetId ? b : a; if (o === civId || !state.civilizations[o]?.alive) continue;
        const v = opinionOf(state, targetId, o); if (v > bestOp) { bestOp = v; best = o; }
      }
      if (!best) return `Your agents find no friendship in ${target.displayName} to poison.`;
      addOpinion(state, targetId, best, 'discord', -20); addOpinion(state, best, targetId, 'discord', -10);
      return `Forged letters turn ${target.displayName} against ${state.civilizations[best].displayName} (−20 opinion).`;
    }
    case 'propaganda': {
      addStabilityModifier(state, targetId, { id: `propaganda:${civId}`, label: 'Foreign propaganda', amount: -6, turns: 6, fade: true });
      const war = state.diplomacy?.[pairKey(civId, targetId)]?.status === 'war';
      if (war) target.warExhaustion = Math.min(100, (target.warExhaustion || 0) + 10);
      return `Pamphlets and broadsheets spread unrest in ${target.displayName} (−6 stability${war ? ', +10 war exhaustion' : ''}).`;
    }
    case 'assassinate': {
      const pool = Object.values(state.greatPeople || {}).filter(gp => gp.civId === targetId && gp.alive && ['council', 'general', 'governor', 'clergy'].includes(gp.role))
        .sort((a, b) => (b.tier || 0) - (a.tier || 0) || (a.id < b.id ? -1 : 1));
      const gp = pool[0];
      if (!gp) return `Your assassins find no great person of ${target.displayName} in office.`;
      gp.alive = false; recordLegacy?.(state, gp); releaseFromPost(state, gp);
      return `${gp.name} of ${target.displayName} is assassinated.`;
    }
    case 'sabotage_railways': {
      const rails = Object.values(state.territories || {}).filter(t => t.owner === targetId && (t.roads || 0) >= 2).sort((a, b) => (b.pop || 0) - (a.pop || 0) || (a.id < b.id ? -1 : 1)).slice(0, 2);
      for (const t of rails) t.roads = 1;
      return rails.length ? `Saboteurs tear up the railway in ${rails.map(t => nameOf(t.id)).join(' and ')} (${target.displayName}).` : `${target.displayName} have no railway to sabotage.`;
    }
    case 'arm_separatists': {
      const t = Object.values(state.territories || {}).filter(x => x.owner === targetId && !x.revolt && x.id !== target.capitalId)
        .map(x => ({ x, v: restlessness(state, x, target) })).sort((a, b) => b.v - a.v || (a.x.id < b.x.id ? -1 : 1))[0]?.x;
      if (!t) return `No province of ${target.displayName} will rise.`;
      t.revolt = { civId: targetId, since: state.turn || 0, turns: 0, progress: 0, idle: 0, causes: ['Separatists armed from abroad', ...restlessnessCauses(state, t, target).map(r => r.label)] };
      return `Separatists armed by your agents rise in ${nameOf(t.id)} (${target.displayName}).`;
    }
    case 'satellite_recon': {
      state.spyReveals ??= {}; state.spyReveals[civId] ??= {};
      state.spyReveals[civId][targetId] = (state.turn || 0) + 12;
      return `Reconnaissance satellites map all of ${target.displayName} for 12 turns.`;
    }
    case 'double_agents': {
      const theirs = networkLevel(state, targetId, civId);
      if (!theirs) return `There are no agents of ${target.displayName} in your lands to turn.`;
      setNetwork(state, targetId, civId, 0);
      setNetwork(state, civId, targetId, networkLevel(state, civId, targetId) + 25);
      return `${target.displayName}'s agents now work for you: their network is gone and yours there grows by 25.`;
    }
  }
  return `Covert operation (${op.name}) completed.`;
}
