/**
 * Honor of Empires — Build 2.1 Living Religion System.
 * Adds Fervor (0–100%), Faith-Named Great Holy Wars (Crusade, Jihad, Sacred Dharmic War, Great Holy War),
 * Religious Military Orders, Grand Sanctuary Monuments, Inquisitors/Missionaries,
 * and Orthodoxy vs. Tolerance tradeoffs (easy stability & zealot power vs. slower research & diplomatic friction).
 */
import { FAITH_BY_ID } from '../data/faiths.js';
import { UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { actionCooldownReason, markActionUsed } from './action_limits.js';

export const RELIGIOUS_STANCES = {
  orthodoxy: {
    id: 'orthodoxy',
    name: 'Enforced Orthodoxy',
    icon: '✝',
    text: '+12 Stability, +0.8 Influence/yr, +15 Fervor cap, unlocks Holy Orders & Holy Wars. Fault: −12% Research & rival-faith friction.',
  },
  balanced: {
    id: 'balanced',
    name: 'Established Faith',
    icon: '⚖',
    text: 'Balanced religious institutions: steady Fervor, moderate stability, no research penalty.',
  },
  tolerance: {
    id: 'tolerance',
    name: 'Religious Tolerance',
    icon: '🕊',
    text: '+12% Research, +10% Trade, halves multi-faith unrest. Fault: caps Fervor at 45% (no Holy Wars or Holy Orders).',
  },
};

export function faithFamilyOf(faithId) {
  const f = FAITH_BY_ID[faithId];
  if (!f) return 'folk';
  const id = (f.id || '').toLowerCase();
  const nm = (f.name || '').toLowerCase();
  if (/christ|catholic|orthodox|protestant/.test(id + nm)) return 'christian';
  if (/islam|sunni|shia/.test(id + nm)) return 'islamic';
  if (/hindu|buddh|sikh|jain|vedic|dharm/.test(id + nm)) return 'dharmic';
  if (/confuc|tao|shinto/.test(id + nm)) return 'east_asian';
  return f.family || 'folk';
}

export function holyWarTitle(faithId) {
  const fam = faithFamilyOf(faithId);
  if (fam === 'christian') return 'Crusade';
  if (fam === 'islamic') return 'Jihad';
  if (fam === 'dharmic') return 'Sacred Dharmic War';
  if (fam === 'east_asian') return 'Heavenly Mandate War';
  return 'Great Holy War';
}

export function holyOrderUnitFor(faithId) {
  const fam = faithFamilyOf(faithId);
  if (fam === 'christian') return { id: 'templar_knights', name: 'Templar Crusader Order' };
  if (fam === 'islamic') return { id: 'ghazi_riders', name: 'Ghazi Mujahideen Order' };
  if (fam === 'dharmic' || fam === 'east_asian') return { id: 'warrior_monks', name: 'Saffron Warrior-Monks' };
  return { id: 'sacred_zealots', name: 'Sacred Temple Guard' };
}

export function ensureReligionState(state, civId) {
  state.religion ??= {};
  if (!state.religion[civId]) {
    state.religion[civId] = {
      fervor: 45,
      stance: 'balanced',
      holyWarTarget: null,
      holyWarUntil: 0,
      sanctuaryTid: null,
    };
  }
  return state.religion[civId];
}

/** Compute Religious Unity (0..100%) — share of owned territories following the state faith. */
export function religiousUnity(state, civId) {
  const faith = state.civilizations?.[civId]?.faith;
  if (!faith) return 0;
  const mine = Object.values(state.territories || {}).filter(t => t.owner === civId);
  if (!mine.length) return 100;
  const same = mine.filter(t => t.faith === faith).length;
  return Math.round((same / mine.length) * 100);
}

/** Nation-wide modifiers from Fervor, Stance, Grand Sanctuary, and Active Holy Wars (with real faults!). */
export function religionEffects(state, civId) {
  const civ = state.civilizations?.[civId];
  if (!civ?.faith) return {};
  const r = state.religion?.[civId];
  if (!r) return {};
  const out = {};
  const ferv = r.fervor ?? 45;

  if (r.stance === 'orthodoxy') {
    out.stability = (out.stability || 0) + 12;
    out.influence = (out.influence || 0) + 0.8;
    out.researchPct = (out.researchPct || 0) - 12;
  } else if (r.stance === 'tolerance') {
    out.researchPct = (out.researchPct || 0) + 12;
    out.tradePct = (out.tradePct || 0) + 10;
    out.tolerance = 1;
  }

  // Fervor tier effects (strengths AND zealotry fault)
  if (ferv >= 55) {
    out.stability = (out.stability || 0) + (ferv >= 80 ? 10 : 6);
    out.influence = (out.influence || 0) + (ferv >= 80 ? 0.8 : 0.4);
  }
  if (ferv >= 78 && r.stance !== 'tolerance') {
    // Zealotry fault: dogma slows scientific inquiry
    out.researchPct = (out.researchPct || 0) - 8;
  }

  // Grand Sanctuary Monument
  if (r.sanctuaryTid && state.territories?.[r.sanctuaryTid]?.owner === civId) {
    out.stability = (out.stability || 0) + 8;
    out.influence = (out.influence || 0) + 1.2;
  }

  // Active Holy War combat fervor
  if (r.holyWarTarget && (r.holyWarUntil || 0) > (state.turn || 0)) {
    out.attackPct = (out.attackPct || 0) + 18;
  }

  return out;
}

/** Update Fervor each turn based on Religious Unity, Temples/Cathedrals, Theocracy, and Stance. */
export function advanceReligion(state) {
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive || !civ.faith) continue;
    const r = ensureReligionState(state, civ.id);
    const unity = religiousUnity(state, civ.id);
    const sanctuaries = Object.values(state.cities || {}).filter(c =>
      state.territories?.[c.territoryId]?.owner === civ.id &&
      (c.buildings || []).some(b => ['temple', 'monastery', 'cathedral'].includes(b))
    ).length;

    let target = Math.round(25 + unity * 0.45 + Math.min(20, sanctuaries * 4) + (civ.government === 'theocracy' ? 18 : 0));
    if (r.stance === 'orthodoxy') target += 15;
    if (r.stance === 'tolerance') target = Math.min(45, target - 15);
    target = Math.max(10, Math.min(100, target));

    r.fervor = Math.round(r.fervor + (target - r.fervor) * 0.25);
    if (r.holyWarTarget && (r.holyWarUntil || 0) <= (state.turn || 0)) {
      r.holyWarTarget = null;
    }
  }
}

/** 1-Tap Religious Actions (executed via session.commitImmediate). */
/** 1-Tap Religious Actions. Each has a cooldown (sim/action_limits.js). `declareWar` (sim/systems.js) is passed in by the
 *  caller so a Holy War starts like any other war: allies, pacts, vassals and the World Assembly all respond. */
export function runReligiousAction(state, civId, action, payload = {}, newsFn = null, opts = {}) {
  const wait = actionCooldownReason(state, civId, action);
  if (wait) return { ok: false, reason: wait };
  const res = religiousAction(state, civId, action, payload, newsFn, opts);
  if (res?.ok) markActionUsed(state, civId, action);
  return res;
}
function religiousAction(state, civId, action, payload = {}, newsFn = null, opts = {}) {
  const civ = state.civilizations?.[civId];
  const res = state.resources?.[civId];
  if (!civ?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (!civ.faith || !res) return { ok: false, reason: 'Establish a State Faith first.' };
  const r = ensureReligionState(state, civId);

  if (action === 'set_rel_stance') {
    const st = RELIGIOUS_STANCES[payload.stance];
    if (!st) return { ok: false, reason: 'Unknown religious stance.' };
    if (r.stance === st.id) return { ok: false, reason: 'Already in this stance.' };
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    r.stance = st.id;
    if (st.id === 'tolerance') r.fervor = Math.min(45, r.fervor);
    return { ok: true, summary: `Religious policy shifted to ${st.name}.` };
  }

  if (action === 'send_inquisitors') {
    const wait = (r.lastInquisitionTurn ?? -99) + 3 - (state.turn || 0);
    if (wait > 0) return { ok: false, reason: `The inquisitors are still at work. Available again in ${wait} turn${wait === 1 ? '' : 's'}.` };
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    const unconverted = Object.values(state.territories || {}).filter(t => t.owner === civId && t.faith !== civ.faith);
    if (!unconverted.length) return { ok: false, reason: 'All your provinces already follow your state faith!' };
    res.influence -= 10;
    const picked = unconverted.slice(0, 2);
    for (const t of picked) {
      t.faith = civ.faith;
      t.devastation = Math.min(60, (t.devastation || 0) + 6);
    }
    r.fervor = Math.min(100, r.fervor + 6);
    r.lastInquisitionTurn = state.turn || 0;
    return { ok: true, summary: `Missionaries & Inquisitors converted ${picked.length} province(s) to ${FAITH_BY_ID[civ.faith]?.name}.` };
  }

  if (action === 'grand_sanctuary') {
    if (r.sanctuaryTid && state.territories?.[r.sanctuaryTid]?.owner === civId) return { ok: false, reason: 'You already built a Grand Sanctuary.' };
    const capital = state.cities?.[civ.capitalId];
    if (!civ.capitalId || state.territories?.[civ.capitalId]?.owner !== civId || !capital || capital.ruins) return { ok: false, reason: 'Your capital city is unavailable.' };
    if ((res.influence || 0) < 25 || (res.gold || 0) < 120 || (res.stone || 0) < 50) return { ok: false, reason: 'Need 25 Influence, 120 Gold, and 50 Stone.' };
    res.influence -= 25; res.gold -= 120; res.stone -= 50;
    r.sanctuaryTid = civ.capitalId;
    r.fervor = Math.min(100, r.fervor + 15);
    const capName = state.cities?.[civ.capitalId]?.name || 'your capital';
    if (newsFn) newsFn({ kind: 'faith', text: `${civ.displayName} consecrated a Grand Sanctuary of ${FAITH_BY_ID[civ.faith]?.name} in ${capName}!`, civIds: [civId], territoryId: civ.capitalId, importance: 3 });
    return { ok: true, summary: `Grand Sanctuary consecrated in ${capName} (+8 Stability, +1.2 Influence/yr, +15 Fervor)!` };
  }

  if (action === 'raise_holy_order') {
    if (r.stance === 'tolerance') return { ok: false, reason: 'Religious Tolerance disables Holy Orders.' };
    if (r.fervor < 55 && civ.government !== 'theocracy') return { ok: false, reason: 'Requires 55%+ Fervor (or Theocracy).' };
    if ((res.influence || 0) < 15 || (res.gold || 0) < 60) return { ok: false, reason: 'Need 15 Influence and 60 Gold.' };
    const capCity = state.cities?.[civ.capitalId];
    if (!civ.capitalId || state.territories?.[civ.capitalId]?.owner !== civId || !capCity || capCity.ruins) return { ok: false, reason: 'Capital city unavailable.' };
    const ord = holyOrderUnitFor(civ.faith);
    const unit = UNIT_BY_ID[ord.id];
    if (!unit) return { ok: false, reason: 'This faith has no registered Holy Order unit in the current unit roster.' };
    const unitEra = ERA_BY_ID[unit.era]?.index ?? 0;
    const civEra = ERA_BY_ID[civ.eraId]?.index ?? 0;
    if (unitEra > civEra) return { ok: false, reason: 'Your civilization has not reached the era required for this Holy Order.' };
    res.influence -= 15; res.gold -= 60;
    capCity.garrison ??= {};
    capCity.garrison[ord.id] = (capCity.garrison[ord.id] || 0) + 3;
    return { ok: true, summary: `Mustered 3× ${ord.name} in ${capCity.name}!` };
  }

  if (action === 'call_holy_war') {
    if (r.stance === 'tolerance') return { ok: false, reason: 'Religious Tolerance forbids Holy Wars.' };
    if (r.fervor < 50) return { ok: false, reason: 'Requires 50%+ Fervor to declare a Holy War.' };
    if ((res.influence || 0) < 25) return { ok: false, reason: 'Need 25 Influence.' };
    const targetId = payload.targetId;
    const target = state.civilizations?.[targetId];
    if (!target?.alive || targetId === civId) return { ok: false, reason: 'Invalid target.' };
    if (target.faith === civ.faith) return { ok: false, reason: 'Cannot call a Holy War against a nation of your own faith.' };
    const key = [civId, targetId].sort().join('|');
    const rel0 = state.diplomacy?.[key];
    if (rel0?.status === 'war') return { ok: false, reason: 'You are already at war with this nation.' };
    if (rel0?.status === 'alliance') return { ok: false, reason: 'Break the alliance first.' };
    if ((rel0?.truceUntil || 0) > (state.turn || 0)) return { ok: false, reason: `Truce until turn ${rel0.truceUntil}.` };
    if (rel0?.overlord) return { ok: false, reason: 'A vassal and its overlord cannot go to war this way.' };

    res.influence -= 25;
    res.manpower = Number(((res.manpower || 0) + 3.0).toFixed(2));
    r.holyWarTarget = targetId;
    r.holyWarUntil = (state.turn || 0) + 10;
    r.fervor = Math.min(100, r.fervor + 12);

    state.diplomacy ??= {};
    if (typeof opts.declareWar === 'function') {
      opts.declareWar(state, civId, targetId, newsFn || (() => {}));
      state.diplomacy[key].opinion = Math.min(state.diplomacy[key].opinion ?? 0, -80);
    } else {
      // no war pipeline available (isolated tests): at least end trade and shared intelligence
      state.diplomacy[key] = { ...(state.diplomacy[key] || {}), status: 'war', since: state.turn, opinion: -80, warScore: {}, trade: false, intelligenceSharing: false };
    }
    // Diplomatic fault: nations of the target's faith lose opinion
    for (const o of Object.values(state.civilizations || {})) {
      if (o.alive && o.id !== civId && o.id !== targetId && o.faith && o.faith === target.faith) {
        const k2 = [civId, o.id].sort().join('|');
        if (state.diplomacy[k2]) state.diplomacy[k2].opinion = Math.max(-100, (state.diplomacy[k2].opinion || 0) - 20);
      }
    }
    const hwName = holyWarTitle(civ.faith);
    if (newsFn) newsFn({ kind: 'war', text: `${civ.displayName} proclaimed a ${hwName} against ${target.displayName}! Zealous volunteers rally (+18% attack, +3k Manpower).`, civIds: [civId, targetId], importance: 3, public: true });
    return { ok: true, summary: `${hwName} proclaimed against ${target.displayName} (+18% attack for 10 turns, +3,000 zealous volunteers)!` };
  }

  return { ok: false, reason: 'Unknown religious action.' };
}
