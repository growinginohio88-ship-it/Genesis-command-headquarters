/**
 * Honor of Empires — Build 3.5 Era-Evolving Piracy & Raiders
 * Awakens once the world unlocks Sailing, evolves across eras, ties into Trade,
 * Low Stability, War Exhaustion, and Espionage (Sponsor Privateers), and can be
 * suppressed by naval patrols or an Anti-Piracy Charter (re-emerging if order collapses).
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { isZone } from './sea.js';

const PIRATE_ERAS = {
  ancient:     { name: 'Coastal Sea Raiders',    icon: '🏴‍☠️' },
  bronze:      { name: 'Bronze Sea Peoples',     icon: '🏴‍☠️' },
  iron:        { name: 'Cilician Sea Pirates',   icon: '🏴‍☠️' },
  medieval:    { name: 'Barbary Corsairs',       icon: '🏴‍☠️' },
  renaissance: { name: 'Privateers & Buccaneers',icon: '🏴‍☠️' },
  industrial:  { name: 'Commerce Raiders',       icon: '⚓' },
  modern:      { name: 'Cartel & Cyber-Pirates', icon: '⚠' },
  future:      { name: 'Orbital Void Buccaneers',icon: '🛰' },
};

export function pirateEraInfo(eraId = 'ancient') {
  return PIRATE_ERAS[eraId] || PIRATE_ERAS.ancient;
}

/** Per-turn global piracy update: awakens when >= 2 nations know Sailing; rises with low stability / war exhaustion. */
export function advancePiracy(state, newsFn) {
  const living = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe);
  const sailors = living.filter(c => state.research?.[c.id]?.known?.includes('sailing')).length;
  state.piracy ??= { active: false, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  if (sailors < 2 && !state.piracy.active) return;

  const era = (state.calendar?.worldEra ?? state.calendar?.eraId) || 'ancient';
  const info = pirateEraInfo(era);
  if (!state.piracy.active) {
    state.piracy.active = true;
    newsFn?.({ kind: 'event', text: `${info.icon} ${info.name} have emerged along the world's sea lanes as maritime trade expands!`, civIds: living.map(c => c.id), importance: 2 });
  }

  const fleetsByCiv = new Map();
  for (const a of Object.values(state.armies || {})) {
    const active = Object.entries(a.units || {}).filter(([, n]) => n > 0);
    if (isZone(a.territoryId) && active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval)) {
      fleetsByCiv.set(a.owner, (fleetsByCiv.get(a.owner) || 0) + 1);
    }
  }
  let globalSum = 0;
  for (const civ of living) {
    const id = civ.id;
    let chartered = (state.piracy.charteredUntil?.[id] || 0) > (state.turn || 0);
    const hasArsenal = civ.people === 'Coastal People';
    const fleets = fleetsByCiv.get(id) || 0;
    const stab = civ.stability ?? 70;
    const we = civ.warExhaustion || 0;
    let lv = state.piracy.byCiv[id] || 0;

    // Pressure increases from low stability, high war exhaustion, or unpatrolled waters
    let delta = 0;
    if (stab < 45) delta += 6;
    if (we > 50) delta += 5;
    if (fleets === 0 && state.research?.[id]?.known?.includes('sailing')) delta += 3;
    // Suppressed by fleets, Coastal Grand Arsenal, or Anti-Piracy Charter
    delta -= fleets * 4 + (hasArsenal ? 5 : 0) + (chartered ? 12 : 0);

    lv = Math.max(0, Math.min(100, lv + delta));
    // Build 3.7: Wealthy AI nations actively enact Anti-Piracy Charters when piracy pressures their lanes
    if (!civ.isPlayer && !chartered && lv >= 28 && state.resources?.[id]) {
      const r = state.resources[id];
      const econOrDip = civ.aiArchetype === 'economic' || civ.aiArchetype === 'diplomatic';
      if ((r.gold || 0) >= (econOrDip ? 1200 : 2800) && (r.influence || 0) >= 15) {
        enactAntiPiracyCharter(state, id, null);
        lv = state.piracy.byCiv[id] || 0;
      }
    }
    state.piracy.byCiv[id] = Math.round(lv);
    globalSum += lv;

    // Skim gold from piracy if active (> 25)
    if (lv >= 25 && state.resources?.[id]) {
      const loss = Math.min(state.resources[id].gold || 0, Math.round(lv * 0.35));
      if (loss > 0) state.resources[id].gold = Math.round((state.resources[id].gold - loss) * 10) / 10;
      if (civ.isPlayer && lv >= 45 && (state.turn || 0) % 5 === 0) {
        newsFn?.({ kind: 'economy', text: `${info.icon} ${info.name} plundered ${loss} gold from your trade lanes! Patrol sea zones or enact an Anti-Piracy Charter.`, civIds: [id], importance: 2 });
      }
    }
  }
  state.piracy.globalLevel = living.length ? Math.round(globalSum / living.length) : 0;
  // Build 3.7: Piracy subsides when world naval patrols & charters suppress global pressure to near-zero
  if (state.piracy.active && state.piracy.globalLevel <= 2 && (state.turn || 0) > 10) {
    state.piracy.active = false;
  }
}

/** 1-tap Anti-Piracy Charter (suppresses piracy for 15 turns via commitImmediate). */
export function enactAntiPiracyCharter(state, civId, newsFn) {
  const res = state.resources?.[civId];
  if (!state.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (!res || (res.gold || 0) < 90 || (res.influence || 0) < 12) {
    return { ok: false, reason: 'Need 90 Gold and 12 Influence to enact an Anti-Piracy Charter.' };
  }
  res.gold -= 90;
  res.influence -= 12;
  state.piracy ??= { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  state.piracy.charteredUntil[civId] = (state.turn || 0) + 15;
  state.piracy.byCiv[civId] = Math.max(0, (state.piracy.byCiv[civId] || 0) - 45);
  const info = pirateEraInfo((state.calendar?.worldEra ?? state.calendar?.eraId));
  newsFn?.({ kind: 'diplomacy', text: `${state.civilizations[civId]?.displayName} enacted an Anti-Piracy Charter, sweeping ${info.name} from their waters for 15 turns.`, civIds: [civId], importance: 2, public: true });
  return { ok: true, summary: `Anti-Piracy Charter enacted: ${info.name} suppressed for 15 turns.` };
}

/** Covert Op hook: Sponsor Privateers against a rival nation. */
export function sponsorPrivateersOn(state, targetCivId, newsFn) {
  const target = state.civilizations?.[targetCivId];
  if (!target?.alive) return { ok: false, reason: 'Target nation is no longer active.' };
  state.piracy ??= { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  state.piracy.active = true;
  state.piracy.byCiv[targetCivId] = Math.min(100, (state.piracy.byCiv[targetCivId] || 0) + 38);
  const info = pirateEraInfo((state.calendar?.worldEra ?? state.calendar?.eraId));
  const summary = `${info.name} have surged along ${target.displayName}'s trade routes.`;
  newsFn?.({ kind: 'event', text: `${info.icon} Covertly funded ${summary}`, civIds: [targetCivId], importance: 2 });
  return { ok: true, summary };
}
