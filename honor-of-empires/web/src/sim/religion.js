import { shortDuration, isShortGame } from './util.js';
import { attributeFactor, personAttributes } from './person_attributes.js';
import { dutyActor } from './duties.js';
import { corruptionEffects } from './corruption.js';
/**
 * Honor of Empires — Build 2.1 Living Religion System.
 * Adds Fervor (0–100%), Faith-Named Great Holy Wars (Crusade, Jihad, Sacred Dharmic War, Great Holy War),
 * Religious Military Orders, Grand Sanctuary Monuments, Inquisitors/Missionaries,
 * and Orthodoxy vs. Tolerance tradeoffs (easy stability & zealot power vs. slower research & diplomatic friction).
 */
import { FAITH_BY_ID } from '../data/faiths.js';
import { tooEarlyFor } from '../data/interwar.js';
import { UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { actionCooldownReason, markActionUsed } from './action_limits.js';
import { shiftFaith, shareOf, faithUnityShares, faithShares, otherFaithWeight } from './faith_shares.js';
import { CLERGY_LADDERS, FAITH_HEADS, HEAD_POWERS, MISSIONARY_FAITHS, SHARES, INSTITUTIONS, REL_ACTIONS } from '../data/religion_r07.js';
import { terr } from './world.js';
import { addToGarrison } from './military_xp.js';
import { addStabilityModifier } from './administration.js';
import { addOpinion, boundOpinion } from './opinion.js';
import { claimsOf } from './claims.js';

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
  return faithUnityShares(state, civId); // R07: the share of the realm's people who follow the state faith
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

  // R07: holding the office of a head of faith
  for (const [k, v] of Object.entries(headEffects(state, civId))) out[k] = (out[k] || 0) + v;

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
/**
 * Religious soldiers never vanish altogether (CEO, 28 Dec 2026). From the Industrial Era on it takes a theocracy, or an
 * enforced faith that burns, and they march with the rifles of their own time instead of a knight's sword.
 */
export const lateFaith = civ => (ERA_BY_ID[civ?.eraId]?.index ?? 0) >= ERA_BY_ID.industrial.index;
export const FAITH_ARMS_RULE = 'In this age only a theocracy, or Enforced Orthodoxy with 80% Fervor, still takes up arms for its faith.';
export function takesUpArms(state, civ) { const r = state.religion?.[civ?.id]; return !lateFaith(civ) || civ.government === 'theocracy' || (r?.stance === 'orthodoxy' && r.fervor >= 80); }
/** Who answers the call, how many, and for how much gold. */
export function faithfulInArms(state, civ) {
  if (!lateFaith(civ)) { const o = holyOrderUnitFor(civ.faith); return { id: o.id, name: o.name, count: 3, gold: 60 }; }
  const known = state.research?.[civ.id]?.known || [], id = known.includes('combined_arms') && !tooEarlyFor(state, 'mech_infantry') ? 'mech_infantry' : 'rifle_division';
  return { id, name: 'Volunteers of the Faith', count: 2, gold: Math.round((UNIT_BY_ID[id].cost.gold || 0) * 1.5) };
}
function religiousAction(state, civId, action, payload = {}, newsFn = null, opts = {}) {
  const civ = state.civilizations?.[civId];
  const res = state.resources?.[civId];
  if (!civ?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (!civ.faith || !res) return { ok: false, reason: 'Establish a State Faith first.' };
  const r = ensureReligionState(state, civId);
  if ((action === 'raise_holy_order' || action === 'call_holy_war') && !takesUpArms(state, civ)) return { ok: false, reason: FAITH_ARMS_RULE };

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
    const unconverted = Object.values(state.territories || {}).filter(t => t.owner === civId && shareOf(t, civ.faith) < 0.98).sort((a, b) => shareOf(b, civ.faith) - shareOf(a, civ.faith));
    if (!unconverted.length) return { ok: false, reason: 'All your provinces already follow your state faith!' };
    res.influence -= 10;
    const picked = unconverted.slice(0, 2);
    for (const t of picked) {
      shiftFaith(t, civ.faith, 0.5); // R07: half the people at once, never all
      t.devastation = Math.min(60, (t.devastation || 0) + 6);
    }
    r.fervor = Math.min(100, r.fervor + 6);
    r.lastInquisitionTurn = state.turn || 0;
    return { ok: true, summary: `Inquisitors won over half the people of ${picked.length} province(s) to ${FAITH_BY_ID[civ.faith]?.name}.` };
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
    const ord = faithfulInArms(state, civ);
    if ((res.influence || 0) < 15 || (res.gold || 0) < ord.gold) return { ok: false, reason: `Need 15 Influence and ${ord.gold} Gold.` };
    const capCity = state.cities?.[civ.capitalId];
    if (!civ.capitalId || state.territories?.[civ.capitalId]?.owner !== civId || !capCity || capCity.ruins) return { ok: false, reason: 'Capital city unavailable.' };
    const unit = UNIT_BY_ID[ord.id];
    if (!unit) return { ok: false, reason: 'This faith has no registered Holy Order unit in the current unit roster.' };
    const unitEra = ERA_BY_ID[unit.era]?.index ?? 0;
    const civEra = ERA_BY_ID[civ.eraId]?.index ?? 0;
    if (unitEra > civEra) return { ok: false, reason: 'Your civilization has not reached the era required for this Holy Order.' };
    res.influence -= 15; res.gold -= ord.gold;
    addToGarrison(capCity, ord.id, ord.count);
    return { ok: true, summary: `Mustered ${ord.count}× ${ord.name} in ${capCity.name}!` };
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
      const site = claimsOf(state, civId, { holder: targetId }).find(c => c.kind === 'holy')?.tid ?? null; // a holy site of ours they hold is the prize
      opts.declareWar(state, civId, targetId, newsFn || (() => {}), { id: 'holy_war', target: site });
      boundOpinion(state, targetId, civId, 'holy_war', { atMost: -80 }); boundOpinion(state, civId, targetId, 'holy_war', { atMost: -80 });
    } else {
      // no war pipeline available (isolated tests): at least end trade and shared intelligence
      state.diplomacy[key] = { ...(state.diplomacy[key] || {}), status: 'war', since: state.turn, opinion: -80, warScore: {}, trade: false, intelligenceSharing: false };
    }
    // Diplomatic fault: nations of the target's faith lose opinion
    for (const o of Object.values(state.civilizations || {})) {
      if (o.alive && o.id !== civId && o.id !== targetId && o.faith && o.faith === target.faith) {
        addOpinion(state, o.id, civId, 'holy_war_faith', -20, { create: false });
      }
    }
    const hwName = holyWarTitle(civ.faith);
    if (newsFn) newsFn({ kind: 'war', text: `${civ.displayName} proclaimed a ${hwName} against ${target.displayName}! Zealous volunteers rally (+18% attack, +3k Manpower).`, civIds: [civId, targetId], importance: 3, public: true });
    return { ok: true, summary: `${hwName} proclaimed against ${target.displayName} (+18% attack for 10 turns, +3,000 zealous volunteers)!` };
  }

  const r07 = religiousActionR07(state, civId, action, payload, newsFn); // R07: missions, institutions, pilgrimages, heads of faith
  if (r07) return r07;
  return { ok: false, reason: 'Unknown religious action.' };
}

/* ======================= R07: clergy ladders, heads of faith, missions, institutions, pilgrimages ======================= */

/** Five faith-appropriate clergy ranks for a faith (never one generic hierarchy for all). */
export function clergyLadder(faithId) {
  const f = FAITH_BY_ID[faithId];
  return CLERGY_LADDERS[faithId] || (f?.parent && CLERGY_LADDERS[f.parent]) || (f?.folk ? CLERGY_LADDERS.folk : null) || CLERGY_LADDERS[f?.family] || CLERGY_LADDERS.pagan;
}
export const isMissionaryFaith = (faithId) => MISSIONARY_FAITHS.includes(faithId) || !!FAITH_BY_ID[faithId]?.missionary;
/** The institution a faith founds (monastery, madrasa, yeshiva…). */
export function institutionKindFor(faithId) {
  const fam = faithFamilyOf(faithId);
  if (fam === 'christian' || fam === 'islamic' || fam === 'dharmic' || fam === 'east_asian') return fam;
  const f = FAITH_BY_ID[faithId];
  if (f?.folk) return 'folk';
  return INSTITUTIONS[f?.family] ? f.family : 'pagan';
}

/* ---------- heads of faith ---------- */
export const faithHeadOf = (state, faithId) => state.faithHeads?.[faithId]?.civId || null;
export const headTitle = (faithId) => FAITH_HEADS[faithId]?.title || null;
/** Faiths whose head this nation is. */
export const headedFaiths = (state, civId) => Object.entries(state.faithHeads || {}).filter(([, h]) => h.civId === civId).map(([f]) => f);
function followersOf(state, civId, faithId) {
  let n = 0; for (const t of Object.values(state.territories || {})) if (t.owner === civId) n += (t.pop || 0) * (faithShares(t)[faithId] || 0);
  return n;
}
/** Each turn: the nation of a faith holding one of its seats heads it; otherwise the one with the most followers. */
export function updateFaithHeads(state, say) {
  state.faithHeads ??= {};
  const seatsByName = new Map(); for (const t of Object.values(state.territories || {})) { const nm = terr(t.id)?.name; if (nm) seatsByName.set(nm, t); }
  for (const [fid, H] of Object.entries(FAITH_HEADS)) {
    const nations = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && c.faith === fid);
    let holder = null;
    if (nations.length) {
      for (const nm of H.seats || []) { const t = seatsByName.get(nm); const c = t?.owner && state.civilizations[t.owner]; if (c?.alive && c.faith === fid) { holder = c.id; break; } }
      if (!holder) holder = nations.map(c => ({ id: c.id, n: followersOf(state, c.id, fid) })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1))[0].id;
    }
    const was = state.faithHeads[fid]?.civId || null;
    if (holder === was) continue;
    if (holder) state.faithHeads[fid] = { civId: holder, since: state.turn || 0 }; else delete state.faithHeads[fid];
    if (holder) say?.({ kind: 'faith', text: `${state.civilizations[holder].displayName} now hold${state.civilizations[holder].isPlayer ? '' : 's'} ${H.office}: its ruler names the ${H.title} of ${FAITH_BY_ID[fid].name}.`, civIds: [holder], importance: state.civilizations[holder].isPlayer ? 3 : 1, public: true });
  }
}
/** Effects of holding an office (added by religionEffects). */
export function headEffects(state, civId) {
  const out = {};
  for (const f of headedFaiths(state, civId)) for (const [k, v] of Object.entries(FAITH_HEADS[f]?.effects || {})) out[k] = (out[k] || 0) + v;
  return out;
}

/* ---------- missions, clergy and institutions: the steady pull, every turn ---------- */
export function religionPressure(state, say) {
  const now = state.turn || 0;
  for (const t of Object.values(state.territories || {})) {
    if (t.mission) {
      if (t.mission.until <= now) { delete t.mission; }
      else shiftFaith(t, t.mission.faith, SHARES.missionStep*(t.mission.stepMultiplier || 1)*(1-corruptionEffects(state,t.mission.civId||t.owner).faith));
    }
    if (t.faithInstitution && (faithShares(t)[t.faithInstitution.faith] || 0) < 1) {
      if (t.owner && state.civilizations[t.owner]?.faith !== t.faithInstitution.faith && t.faithInstitution.civId !== t.owner) { /* a foreign institution under hostile rule still teaches, more slowly */ shiftFaith(t, t.faithInstitution.faith, SHARES.institutionStep / 2*(1-corruptionEffects(state,t.faithInstitution.civId||t.owner).faith)); }
      else shiftFaith(t, t.faithInstitution.faith, SHARES.institutionStep*(1-corruptionEffects(state,t.faithInstitution.civId||t.owner).faith));
    }
  }
  // clergy Great People preach where they are posted (R02 clergy posts; foreign provinces only for missionary faiths)
  for (const gp of Object.values(state.greatPeople || {})) {
    if (!gp.alive || gp.role !== 'clergy' || !gp.assignment) continue;
    const civ = state.civilizations[gp.civId]; const t = state.territories[gp.assignment];
    if (!civ?.faith || !t) continue;
    if (t.owner !== gp.civId) {
      if (!isMissionaryFaith(civ.faith)) continue;
      if (t.owner && state.diplomacy?.[[gp.civId,t.owner].sort().join('|')]?.status === 'war') continue;
    }
    shiftFaith(t, civ.faith, SHARES.clergyStep * attributeFactor(gp,'faith') * (1 + 0.25 * (Math.max(1,Math.min(5,Number(gp.tier)||1)) - 1))*(1-corruptionEffects(state,gp.civId).faith));
  }
}

/** Can a mission go to this province? */
export function missionTargetOk(state, civId, tid) {
  const civ = state.civilizations[civId]; const t = state.territories[tid];
  if (!civ?.faith || !t) return 'Unknown province';
  if ((faithShares(t)[civ.faith] || 0) >= 0.98) return 'This province already follows your faith';
  if (t.mission && t.mission.until > (state.turn || 0)) return 'Missionaries are already at work there';
  if (t.owner === civId) return true;
  if (!isMissionaryFaith(civ.faith)) return `${FAITH_BY_ID[civ.faith]?.name} does not seek converts abroad: send missions to your own provinces`;
  const near = (terr(tid)?.adj || []).some(n => state.territories[n]?.owner === civId) || (faithShares(t)[civ.faith] || 0) > 0;
  if (!near) return 'Missionaries need a border or a community of the faith to work from';
  const key = [civId, t.owner].sort().join('|');
  if (t.owner && state.diplomacy?.[key]?.status === 'war') return 'Not while at war with its ruler';
  return true;
}

/** Pure quote for the shared manual and delegated mission action. */
export function quoteReligiousMission(state,civId,tid) {
  const civ=state.civilizations?.[civId],res=state.resources?.[civId];
  if(!civ?.alive||!civ.faith||!res)return {ok:false,reason:'Establish a State Faith first.'};
  const wait=actionCooldownReason(state,civId,'send_mission');
  if(wait)return {ok:false,reason:wait};
  const legal=missionTargetOk(state,civId,tid);
  if(legal!==true)return {ok:false,reason:legal};
  const cost={influence:REL_ACTIONS.send_mission.influence,gold:REL_ACTIONS.send_mission.gold};
  for(const [k,n] of Object.entries(cost))if((res[k]||0)<n)return {ok:false,reason:`Need ${n} ${k}.`,cost};
  return {ok:true,cost};
}
/** R07 actions, called from religiousAction for ids it does not know. */
export function religiousActionR07(state, civId, action, payload = {}, newsFn = null) {
  const civ = state.civilizations?.[civId]; const res = state.resources?.[civId]; const r = ensureReligionState(state, civId);
  const C = REL_ACTIONS[action]; if (!C) return null;
  const pay = (cost) => { for (const k of ['influence', 'gold', 'stone']) if ((res[k] || 0) < (cost[k] || 0)) return `Need ${cost[k]} ${k[0].toUpperCase() + k.slice(1)}.`; for (const k of ['influence', 'gold', 'stone']) if(cost[k])res[k]=(res[k]||0)-cost[k]; return true; };
  const tname = (tid) => state.cities?.[tid]?.name ?? terr(tid)?.name ?? tid;
  if (action === 'send_mission') {
    const tid=payload.targetId,quote=quoteReligiousMission(state,civId,tid);if(!quote.ok)return quote;
    const p=pay(quote.cost);if(p!==true)return {ok:false,reason:p};
    const duration = shortDuration(state, C.turns);
    state.territories[tid].mission = { faith: civ.faith, civId, until: (state.turn || 0) + duration, ...(isShortGame(state) ? {stepMultiplier:C.turns/duration} : {}) };
    const owner = state.territories[tid].owner;
    if (owner && owner !== civId) {  if (state.civilizations[owner]?.faith && state.civilizations[owner].faith !== civ.faith) addOpinion(state, owner, civId, 'missionaries', -5, { create: false }); }
    return { ok: true, summary: `Missionaries of ${FAITH_BY_ID[civ.faith]?.name} set out for ${tname(tid)} (${duration} turns).` };
  }
  if (action === 'found_institution') {
    const tid = payload.targetId || civ.capitalId; const t = state.territories[tid];
    if (!t || t.owner !== civId) return { ok: false, reason: 'Found institutions in your own provinces.' };
    if (t.faithInstitution) return { ok: false, reason: `${tname(tid)} already has a ${INSTITUTIONS[t.faithInstitution.kind]?.name}.` };
    const p = pay(C); if (p !== true) return { ok: false, reason: p };
    const kind = institutionKindFor(civ.faith);
    t.faithInstitution = { faith: civ.faith, kind, civId, since: state.turn || 0 };
    r.fervor = Math.min(100, (r.fervor ?? 45) + 3);
    return { ok: true, summary: `A ${INSTITUTIONS[kind].name} of ${FAITH_BY_ID[civ.faith]?.name} is founded in ${tname(tid)}.` };
  }
  if (action === 'pilgrimage') {
    const site = Object.values(state.territories || {}).find(t => t.holy && (t.holy === civ.faith || t.holy === FAITH_BY_ID[civ.faith]?.parent));
    if (!site) return { ok: false, reason: 'Your faith has no holy site yet.' };
    const p = pay(C); if (p !== true) return { ok: false, reason: p };
    r.fervor = Math.min(100, (r.fervor ?? 45) + C.fervor);
    addStabilityModifier(state, civId, { id: 'pilgrimage', label: 'Pilgrims return home', amount: C.stability, turns: C.turns });
    if (site.owner && site.owner !== civId && state.resources[site.owner]) state.resources[site.owner].gold = (state.resources[site.owner].gold || 0) + C.gold;
    return { ok: true, summary: `Pilgrims travel to ${tname(site.id)}: +${C.fervor} fervor, +${C.stability} stability for ${C.turns} turns.` };
  }
  if (action === 'head_blessing' || action === 'head_censure' || action === 'excommunicate') {
    const P = HEAD_POWERS[action === 'head_blessing' ? 'blessing' : action === 'head_censure' ? 'censure' : 'excommunicate'];
    const faith = civ.faith;
    if (faithHeadOf(state, faith) !== civId) return { ok: false, reason: `Only the ${headTitle(faith) || 'head of your faith'} can do this.` };
    if (P.only && faith !== P.only) return { ok: false, reason: 'Only the Pope can excommunicate.' };
    const target = state.civilizations?.[payload.targetId];
    if (!target?.alive || target.id === civId || target.faith !== faith) return { ok: false, reason: 'Choose another nation of your faith.' };
    const p = pay({ influence: P.influence }); if (p !== true) return { ok: false, reason: p };
    addStabilityModifier(state, target.id, { id: `head_${action}:${civId}`, label: action === 'head_blessing' ? `Blessing of the ${headTitle(faith)}` : action === 'excommunicate' ? 'Excommunicated' : `Censure of the ${headTitle(faith)}`, amount: P.stability, turns: P.turns, fade: P.stability < 0 });
    addOpinion(state, target.id, civId, action === 'excommunicate' ? 'excommunication' : 'faith_head', P.opinion);
    if (action === 'excommunicate') for (const o of Object.values(state.civilizations)) if (o.alive && o.faith === faith && o.id !== target.id && o.id !== civId) addOpinion(state, o.id, target.id, 'excommunication', -15, { create: false });
    newsFn?.({ kind: 'faith', text: `The ${headTitle(faith)} ${action === 'head_blessing' ? 'blesses' : action === 'excommunicate' ? 'excommunicates' : 'censures'} ${target.displayName}.`, civIds: [civId, target.id], importance: 2, public: true });
    return { ok: true, summary: `${target.displayName}: ${P.stability > 0 ? '+' : ''}${P.stability} stability for ${P.turns} turns.` };
  }
  return null;
}

/** AI: what a nation does with its faith this turn (missions, institutions, pilgrimages, blessings). */
export function aiReligionR07(state, civ, say) {
  const id = civ.id; const res = state.resources[id] || {}; if (!civ.faith) return;
  const inf = () => res.influence || 0, gold = () => res.gold || 0;
  const mine = Object.values(state.territories).filter(t => t.owner === id);
  if (inf() >= 40 && gold() >= 80) {
    const home = mine.filter(t => missionTargetOk(state, id, t.id) === true).sort((a, b) => (faithShares(a)[civ.faith] || 0) - (faithShares(b)[civ.faith] || 0) || (a.id < b.id ? -1 : 1))[0];
    let target = home?.id;
    if (!target && isMissionaryFaith(civ.faith) && inf() >= 60) {
      const border = new Set(); for (const t of mine) for (const n of terr(t.id)?.adj || []) { const nt = state.territories[n]; if (nt?.owner && nt.owner !== id) border.add(n); }
      target = [...border].sort().find(n => missionTargetOk(state, id, n) === true);
    }
    if (target) runReligiousAction(state, id, 'send_mission', { targetId: target }, say);
  }
  if (inf() >= 60 && gold() >= 250 && (res.stone || 0) >= 80) {
    const t = mine.filter(x => !x.faithInstitution && state.cities[x.id]).sort((a, b) => (b.pop || 0) - (a.pop || 0) || (a.id < b.id ? -1 : 1))[0];
    if (t) runReligiousAction(state, id, 'found_institution', { targetId: t.id }, say);
  }
  const r = ensureReligionState(state, id);
  if ((r.fervor ?? 45) < 40 && gold() >= 150) runReligiousAction(state, id, 'pilgrimage', {}, say);
  if (faithHeadOf(state, civ.faith) === id && inf() >= 80) {
    const ally = Object.entries(state.diplomacy || {}).filter(([k, rel]) => k.split('|').includes(id) && rel.status === 'alliance').map(([k]) => k.split('|').find(x => x !== id)).find(x => state.civilizations[x]?.faith === civ.faith);
    if (ally) runReligiousAction(state, id, 'head_blessing', { targetId: ally }, say);
  }
}

/**
 * What religion does to the peace of the realm (CEO, 2 January 2027: it must really matter). One shared faith holds a
 * nation together; many faiths under one state church pull it apart; empty temples and zealots each do harm. A learned
 * religious leader calms the quarrels, and with the Missions duty in hand mends them without being told.
 */
export const FAITH_PEACE = { shared: 10, sharedFrom: 0.6, strife: 30, late: 0.6, none: -6, empty: -5, zeal: -8, leader: 6, soothe: 0.4 };
const faithMind = gp => personAttributes(gp).faith ?? 50;
/** The best religious mind in office: a cleric at a post, or whoever holds the council's seat of faith. */
export function religiousLeader(state, civId) {
  let best = null; const seat = dutyActor(state, civId, 'faith')?.gp;
  for (const gp of Object.values(state.greatPeople || {})) if (gp.alive && gp.civId === civId && (gp.role === 'clergy' || gp.id === seat?.id) && (!best || faithMind(gp) > faithMind(best))) best = gp;
  return best;
}
/** Rows for the stability breakdown: [label, value]. */
export function faithStanding(state, civId, cm = {}) {
  const civ = state.civilizations?.[civId], rows = []; if (!civ || civ.isTribe) return rows;
  const lands = Object.values(state.territories || {}).filter(t => t.owner === civId); if (!lands.length) return rows;
  const late = lateFaith(civ), k = late ? FAITH_PEACE.late : 1, index = ERA_BY_ID[civ.eraId]?.index ?? 0;
  if (!civ.faith) { if (index >= 1 && index <= 4) rows.push(['No faith binds the realm together', FAITH_PEACE.none]); return rows; }
  const other = Math.min(1, lands.reduce((n, t) => n + otherFaithWeight(t, civ.faith), 0) / lands.length), unity = religiousUnity(state, civId) / 100;
  const r = state.religion?.[civId] || {}, tolerant = !!cm.tolerance || r.stance === 'tolerance', lead = religiousLeader(state, civId), skill = lead ? Math.max(0, Math.min(1, (faithMind(lead) - 40) / 50)) : 0;
  const strife = FAITH_PEACE.strife * other * k * (tolerant ? 0.5 : 1);
  if (strife > 0.1) rows.push([tolerant ? 'Many faiths, under tolerance' : 'Provinces of another faith', -strife]);
  if (strife * skill > 0.5) rows.push([`${lead.name} calms the quarrels of the faiths`, strife * skill * FAITH_PEACE.soothe]);
  if (unity > FAITH_PEACE.sharedFrom) rows.push(['One faith shared by the people', FAITH_PEACE.shared * k * (unity - FAITH_PEACE.sharedFrom) / (1 - FAITH_PEACE.sharedFrom)]);
  if (skill > 0) rows.push([`${lead.name}, a respected religious leader`, FAITH_PEACE.leader * k * skill]);
  if (!late && !tolerant && (r.fervor ?? 45) < 25) rows.push(['The temples stand empty', FAITH_PEACE.empty]);
  if ((r.fervor ?? 45) >= 78 && !tolerant && other > 0.15) rows.push(['Zealots persecute the other faiths', FAITH_PEACE.zeal * k]);
  return rows;
}
/** The stance that suits this realm best, as a wise religious leader would choose it. */
export function wiseStance(state, civId) {
  const civ = state.civilizations?.[civId]; if (!civ?.faith) return null; const unity = religiousUnity(state, civId);
  return civ.government === 'theocracy' ? 'orthodoxy' : unity < 60 ? 'tolerance' : unity >= 85 && !lateFaith(civ) ? 'orthodoxy' : 'balanced';
}
