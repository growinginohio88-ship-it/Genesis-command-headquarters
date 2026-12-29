/**
 * Honor of Empires — Build 3.5 Era-Evolving Piracy & Raiders
 * Awakens once the world unlocks Sailing, evolves across eras, ties into Trade,
 * Low Stability, War Exhaustion, and Espionage (Sponsor Privateers), and can be
 * suppressed by naval patrols or an Anti-Piracy Charter (re-emerging if order collapses).
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { isZone } from './sea.js';
import { terr } from './world.js';
import { civMods } from './effects.js';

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

export function pirateEraInfo(eraId = 'ancient', year = null) {
  if (eraId === 'modern' && year != null && year < 1990) return { name: 'Smugglers & Gunrunners', icon: '⚓' };
  return PIRATE_ERAS[eraId] || PIRATE_ERAS.ancient;
}

/** Per-turn global piracy update: awakens when >= 2 nations know Sailing; rises with low stability / war exhaustion. */
export function advancePiracy(state, newsFn) {
  const living = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe);
  const sailors = living.filter(c => state.research?.[c.id]?.known?.includes('sailing')).length;
  state.piracy ??= { active: false, globalLevel: 0, byCiv: {}, charteredUntil: {} };
  if (sailors < 2 && !state.piracy.active) return;

  const era = (state.calendar?.worldEra ?? state.calendar?.eraId) || 'ancient';
  const info = pirateEraInfo(era, state.calendar?.year);
  const wasActive=!!state.piracy.active;
  // Sailing unlocks potential piracy, but does not mean pirates actually emerged.

  const fleetsByCiv = new Map();
  for (const a of Object.values(state.armies || {})) {
    const active = Object.entries(a.units || {}).filter(([, n]) => n > 0);
    if (isZone(a.territoryId) && active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval)) {
      fleetsByCiv.set(a.owner, (fleetsByCiv.get(a.owner) || 0) + 1);
    }
  }
  let globalSum = 0, peakLocal = 0;
  const coastOf = new Map();
  for (const t of Object.values(state.territories || {})) if (t.owner && terr(t.id)?.coastal) { if (!coastOf.has(t.owner)) coastOf.set(t.owner, []); coastOf.get(t.owner).push(t); }
  const seaRoutes = new Map();
  for (const r of Object.values(state.trade?.routes || {})) if (r.kind === 'sea' && !r.cut) for (const c of [r.a, r.b]) seaRoutes.set(c, (seaRoutes.get(c) || 0) + 1);
  const marque = state.piracy.marque || {};
  const allied = (a, b) => state.diplomacy?.[a < b ? `${a}|${b}` : `${b}|${a}`]?.status === 'alliance';
  for (const civ of living) {
    const id = civ.id;
    let chartered = (state.piracy.charteredUntil?.[id] || 0) > (state.turn || 0);
    const hasArsenal = civ.people === 'Coastal People';
    const fleets = fleetsByCiv.get(id) || 0;
    const stab = civ.stability ?? 70;
    const we = civ.warExhaustion || 0;
    let lv = state.piracy.byCiv[id] || 0;

    // Build 1.1: pirates need a coast to raid and grow with the prey: sea trade, many ports, unpatrolled waters
    const coast = coastOf.get(id) || [];
    if (!coast.length) { state.piracy.byCiv[id] = Math.max(0, lv - 5); continue; }
    // Pressure sets the level pirates drift toward (a fifth of the gap each turn), so piracy rises and falls
    // with your choices instead of piling up: unrest, war-weariness, sea trade and open coast feed it.
    let pressure = 0;
    if (stab < 45) pressure += 25;
    if (we > 50) pressure += 20;
    if (fleets === 0 && state.research?.[id]?.known?.includes('sailing')) pressure += 20;
    pressure += Math.min(25, (seaRoutes.get(id) || 0) * 5) + Math.min(10, coast.length / 2);
    // rivals' privateers (Letters of Marque) raid your shipping
    for (const [cid, until] of Object.entries(marque)) if (cid !== id && until > (state.turn || 0) && !allied(cid, id)) pressure += 10;
    // laws, techs and leaders that guard the coast (piracyPct)
    const cm = state.lawsAndDecisions ? civMods(state, id) : {};
    pressure *= Math.max(0.2, 1 + (cm.piracyPct || 0) / 100);
    // fleets at sea, ports, a recent hunt, the Coastal Grand Arsenal, an Anti-Piracy Charter or your own privateers
    const harbors = coast.filter(t => state.cities?.[t.id]?.buildings?.includes('harbor')).length;
    const hunted = (state.piracy.huntedUntil?.[id] || 0) > (state.turn || 0);
    const privateer = (marque[id] || 0) > (state.turn || 0);
    pressure -= fleets * 15 + Math.min(15, harbors * 3) + (hunted ? 30 : 0) + (hasArsenal ? 20 : 0) + (chartered ? 60 : 0) + (privateer ? 25 : 0);
    const target = Math.max(0, Math.min(100, pressure));
    const gap = target - lv;
    const delta = Math.sign(gap) * Math.min(Math.abs(gap), Math.max(1, Math.abs(gap) * 0.2));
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
    // AI admiralties hunt pirates once they bite
    if (!civ.isPlayer && lv >= 40 && (state.resources?.[id]?.gold || 0) > 200 && (state.piracy.huntedUntil?.[id] || 0) < (state.turn || 0) - 5) {
      state.piracy.byCiv[id] = lv = Math.max(0, lv - (fleets ? 40 : 20)); state.piracy.huntedUntil ??= {}; state.piracy.huntedUntil[id] = (state.turn || 0) + 5;
    }
    globalSum += lv;
    peakLocal = Math.max(peakLocal, lv);
    // privateers bring home prize money while their letters run
    if (privateer && state.resources?.[id]) state.resources[id].gold += Math.round((3 + fleets * 4) * (1 + (eraIdxOf(civ) * 0.5)));
    // a strong pirate presence raids the coast itself
    if (lv >= 60 && state.resources?.[id]) {
      const roll = hash01(`${state.meta?.seed ?? ''}|raid|${id}|${state.turn}`);
      if (roll < (lv - 40) / 100) {
        const t = coast[Math.floor(hash01(`${id}|${state.turn}|where`) * coast.length)];
        const res = state.resources[id]; const loot = Math.min(res.gold || 0, Math.round(15 + lv * 0.5));
        res.gold -= loot; t.devastation = Math.min(60, (t.devastation || 0) + 15); t.pop = Math.max(0.3, t.pop * 0.985);
        if (civ.isPlayer) newsFn?.({ kind: 'navy', text: `${info.icon} ${info.name} raid ${terr(t.id).name}: ${loot} gold carried off and the coast burned. Hunt the Pirates (Realm › Decisions), patrol with fleets or enact a Coastal Watch.`, civIds: [id], territoryId: t.id, importance: 3 });
      }
    }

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
  // Hysteresis: a real threat must build before announcing emergence.
  // Local hotspots remain active even when the global average is diluted by inland nations.
  state.piracy.active=wasActive
    ? state.piracy.globalLevel>2||peakLocal>=15
    : state.piracy.globalLevel>=5||peakLocal>=25;
  if(!wasActive&&state.piracy.active)newsFn?.({kind:'event',text:`${info.icon} ${info.name} have emerged along the world's sea lanes as maritime trade expands!`,civIds:living.map(c=>c.id),importance:2});
}

const ERA_IDX = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, modern: 6, future: 7 };
const eraIdxOf = (civ) => ERA_IDX[civ?.eraId] ?? 0;
function hash01(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }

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
  const info = pirateEraInfo((state.calendar?.worldEra ?? state.calendar?.eraId), state.calendar?.year);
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
  const info = pirateEraInfo((state.calendar?.worldEra ?? state.calendar?.eraId), state.calendar?.year);
  const summary = `${info.name} have surged along ${target.displayName}'s trade routes.`;
  newsFn?.({ kind: 'event', text: `${info.icon} Covertly funded ${summary}`, civIds: [targetCivId], importance: 2 });
  return { ok: true, summary };
}
