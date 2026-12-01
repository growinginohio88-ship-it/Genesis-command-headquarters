/**
 * State Council & Growing Great People Pool Simulation (Build 1.4).
 * Handles era-gated council seat unlocks, minister bonuses scaled by Great Person level & trait match,
 * era-expanding Great People pool caps, and battlefield officer promotions from veteran armies.
 */
import { COUNCIL_SEATS, COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra } from '../data/council.js';
import { ERA_BY_ID } from '../data/rules.js';
import { armyAvgRank } from './military_xp.js';

export function councilOf(state, civId) {
  return state.councils?.[civId] || {};
}

export function ensureCouncil(state, civId) {
  if (!state.councils) state.councils = {};
  if (!state.councils[civId]) state.councils[civId] = {};
  return state.councils[civId];
}

/** Whether a council seat is unlocked for civId (by reaching the era OR researching the unlock tech). */
export function isSeatUnlocked(state, civId, seat) {
  if (!seat) return false;
  const civ = state.civilizations?.[civId];
  if (!civ) return false;
  const curIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const reqIdx = ERA_BY_ID[seat.unlockEra]?.index ?? 0;
  if (curIdx >= reqIdx) return true;
  if (seat.unlockTech && state.research?.[civId]?.known?.includes(seat.unlockTech)) return true;
  return false;
}

/** Max active Great People pool size scales up across eras as the realm & council grow. */
export function maxGreatPeopleCap(state, civId) {
  const civ = state.civilizations?.[civId];
  const idx = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  return 12 + idx * 6; // 300% expanded pool: 12 Ancient -> 18 Bronze -> 24 Iron -> 30 Medieval -> 36 Ren -> 42 Ind -> 48 Mod -> 54 Future
}

/** Great Person tier/level (1..3): grows with era, techs, or battlefield promotion. */
export function gpLevel(gp, state, civId) {
  if (gp?.level) return Math.max(1, Math.min(3, gp.level));
  const civ = state.civilizations?.[civId];
  const idx = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  return idx >= 5 ? 3 : idx >= 2 ? 2 : 1;
}

/** Aggregate all empire-wide modifiers from appointed State Council ministers. */
export function councilEffects(state, civId) {
  const seats = councilOf(state, civId);
  const out = {};
  for (const [seatId, gpId] of Object.entries(seats)) {
    if (!gpId) continue;
    const gp = state.greatPeople?.[gpId];
    if (!gp || !gp.alive || gp.civId !== civId) continue;
    const seat = COUNCIL_SEAT_BY_ID[seatId];
    if (!seat || !isSeatUnlocked(state, civId, seat)) continue;
    const lv = gpLevel(gp, state, civId);
    const traitMatch = seat.preferredTraits?.includes(gp.trait) ? 1.3 : 1.0;
    const mult = (1 + (lv - 1) * 0.25) * traitMatch;
    for (const [k, v] of Object.entries(seat.baseEffects || {})) {
      if (typeof v === 'number') out[k] = (out[k] || 0) + Math.round(v * mult);
    }
  }
  return out;
}

/** Assign or relieve a Great Person from a State Council seat. */
export function assignCouncilSeat(state, civId, seatId, gpId) {
  if (!state.civilizations?.[civId]?.alive || !COUNCIL_SEAT_BY_ID[seatId]) return false;
  const c = ensureCouncil(state, civId);
  if (!gpId) {
    const oldId = c[seatId];
    if (oldId && state.greatPeople?.[oldId]?.role === 'council') {
      state.greatPeople[oldId].role = 'none';
      state.greatPeople[oldId].assignment = null;
    }
    delete c[seatId];
    return true;
  }
  if (!isSeatUnlocked(state, civId, COUNCIL_SEAT_BY_ID[seatId])) return false;
  const gp = state.greatPeople?.[gpId];
  if (!gp || !gp.alive || gp.civId !== civId) return false;
  // Clear previous seat if this GP held one
  for (const [sid, cur] of Object.entries(c)) {
    if (cur === gpId) delete c[sid];
  }
  // Clear previous occupant of target seat
  if (c[seatId] && state.greatPeople?.[c[seatId]]) {
    state.greatPeople[c[seatId]].role = 'none';
    state.greatPeople[c[seatId]].assignment = null;
  }
  // Clear prior field/governor role if reassigned to council
  if (gp.role === 'governor' && state.territories?.[gp.assignment]?.governorId === gp.id) state.territories[gp.assignment].governorId = null;
  if (gp.role === 'general' && state.armies?.[gp.assignment]?.generalId === gp.id) state.armies[gp.assignment].generalId = null;
  if (gp.role === 'leader' && state.civilizations?.[civId]?.leaderGpId === gp.id) state.civilizations[civId].leaderGpId = null;
  gp.role = 'council';
  gp.assignment = seatId;
  c[seatId] = gpId;
  return true;
}

const OFFICER_FIRST = ['Marcus', 'Valerius', 'Tariq', 'Kenji', 'Freya', 'Amina', 'Diego', 'Soren', 'Mei', 'Viktor', 'Nadia', 'Kofi', 'Helena', 'Arjun', 'Rohan', 'Camille'];
const OFFICER_TITLE = ['the Steadfast', 'Ironhand', 'of the Vanguard', 'Stormbreaker', 'the Bold', 'Shieldbearer', 'the Undaunted', 'of the Line'];

/** Promote a veteran officer directly from an experienced army into a Great General. */
export function promoteVeteranFromArmy(state, civId, armyId, addNews) {
  const army = state.armies?.[armyId];
  const civ = state.civilizations?.[civId];
  if (!army || !civ?.alive || army.owner !== civId) return null;
  state.greatPeople ??= {};
  const rk = armyAvgRank(army);
  let nextId = Number(state.meta?.nextIds?.gp);
  if (!Number.isSafeInteger(nextId) || nextId < 1) nextId = Object.keys(state.greatPeople).length + 1;
  while (state.greatPeople[`gp-${String(nextId).padStart(4, '0')}`]) nextId++;
  if (state.meta?.nextIds) state.meta.nextIds.gp = nextId + 1;
  const id = `gp-${String(nextId).padStart(4, '0')}`;
  const seed = (nextId * 37 + state.turn * 13) % 997;
  const name = `${OFFICER_FIRST[seed % OFFICER_FIRST.length]} ${OFFICER_TITLE[(seed >> 2) % OFFICER_TITLE.length]}`;
  const level = rk >= 7 ? 3 : rk >= 4 ? 2 : 1;
  const gp = {
    id,
    civId,
    name,
    trait: rk >= 5 ? 'conqueror' : 'tactician',
    role: army.generalId ? 'none' : 'general',
    assignment: army.generalId ? null : army.id,
    alive: true,
    historical: false,
    promoted: true,
    level,
    era: civ.eraId,
    bornTurn: state.turn,
    turnsServed: 0,
    lifespanTurns: 45 + level * 10,
  };
  state.greatPeople[id] = gp;
  if (!army.generalId) army.generalId = id;
  if (addNews) {
    addNews('great_person', `${name} (Tier ${level} General) rose through the ranks of ${army.name}!`, [civId], civ.isPlayer ? 2 : 0);
  }
  return gp;
}

export { COUNCIL_SEATS, COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra };
