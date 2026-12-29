import { attributeFactor, seatAttribute } from './person_attributes.js';
import { cancelSeatAutomationRequests, cancelTerritoryAutomationRequests, cancelArmyAutomationRequests } from './automation_approval.js';
/**
 * State Council & Growing Great People Pool Simulation (Build 1.4).
 * Handles era-gated council seat unlocks, minister bonuses scaled by Great Person level & trait match,
 * era-expanding Great People pool caps, and battlefield officer promotions from veteran armies.
 */
import { COUNCIL_SEATS, COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra } from '../data/council.js';
import { ERA_BY_ID } from '../data/rules.js';
import { assignPortrait } from '../data/portrait_library.js';
import { armyAvgRank } from './military_xp.js';
import { generatedPersonIdentity } from '../data/person_identity.js';
import { activePeopleCap, tierMultiplier, cultureOfGpCiv, nationOf } from './great_people.js';
import { governmentCouncilEffects, seatDef, isGovSeatUnlocked, governmentHasOffice } from './government_councils.js';

export function councilOf(state, civId) {
  return state.councils?.[civId] || {};
}

export function ensureCouncil(state, civId) {
  if (!state.councils) state.councils = {};
  if (!state.councils[civId]) state.councils[civId] = {};
  return state.councils[civId];
}

/** A named unlock technology is required; era is the fallback for seats without an explicit tech. */
export function isSeatUnlocked(state, civId, seat) {
  if (!seat) return false;
  if (seat.unique) return isGovSeatUnlocked(state, civId, seat);
  const civ = state.civilizations?.[civId];
  if (!civ || !governmentHasOffice(civ.government, seat.id)) return false;
  const curIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const reqIdx = ERA_BY_ID[seat.unlockEra]?.index ?? 0;
  if (seat.unlockTech) return !!state.research?.[civId]?.known?.includes(seat.unlockTech);
  return curIdx >= reqIdx;
}

/**
 * R02: the one cap on Great People in service, shared by natural rise, Seek Great Person and battlefield promotion.
 * It is tied to real posts (ruler, council seats, governors, commands, clergy, reserve); the much larger talent pool
 * to choose from lives in sim/great_people.js (20 Ancient ... 200 Future).
 */
export function maxGreatPeopleCap(state, civId) {
  return activePeopleCap(state, civId);
}

/** Great Person tier/level (1..3): grows with era, techs, or battlefield promotion. */
export function gpLevel(gp, state, civId) {
  if (gp?.level) return Math.max(1, Math.min(3, gp.level));
  const civ = state.civilizations?.[civId];
  const idx = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  return idx >= 5 ? 3 : idx >= 2 ? 2 : 1;
}

export function councilSeatScale(gp,state,civId,seat){
  return (1+(gpLevel(gp,state,civId)-1)*0.25)*(seat?.preferredTraits?.includes(gp.trait)?1.3:1)*tierMultiplier(gp)*attributeFactor(gp,seatAttribute(seat));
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
    if (!seat || !isSeatUnlocked(state, civId, seat)) continue; // unique government seats are counted below
    const lv = gpLevel(gp, state, civId);
    const traitMatch = seat.preferredTraits?.includes(gp.trait) ? 1.3 : 1.0;
    const mult = councilSeatScale(gp,state,civId,seat);
    for (const [k, v] of Object.entries(seat.baseEffects || {})) {
      if (typeof v === 'number') out[k] = (out[k] || 0) + Math.round(v * mult);
    }
  }
  // R03: what each office does under this government, and the government's own seats
  const scale = (gp, seat) => councilSeatScale(gp,state,civId,seat);
  for (const [k, v] of Object.entries(governmentCouncilEffects(state, civId, scale))) out[k] = (out[k] || 0) + v;
  return out;
}

/** Assign or relieve a Great Person from a State Council seat. */
export function assignCouncilSeat(state, civId, seatId, gpId) {
  if (!state.civilizations?.[civId]?.alive || !seatDef(state, civId, seatId)) return false;
  const c = ensureCouncil(state, civId);
  if (!gpId) {
    const oldId = c[seatId];
    if (oldId && state.greatPeople?.[oldId]?.role === 'council') {
      state.greatPeople[oldId].role = 'none';
      state.greatPeople[oldId].assignment = null;
    }
    delete c[seatId];
    cancelSeatAutomationRequests(state,civId,seatId);
    return true;
  }
  if (!isSeatUnlocked(state, civId, seatDef(state, civId, seatId))) return false;
  const gp = state.greatPeople?.[gpId];
  if (!gp || !gp.alive || gp.civId !== civId) return false;
  // Clear previous seat if this GP held one
  for (const [sid, cur] of Object.entries(c)) {
    if (cur === gpId && sid!==seatId) {delete c[sid];cancelSeatAutomationRequests(state,civId,sid);}
  }
  // Outstanding proposals belong to the previous appointment.
  if(c[seatId]!==gpId)cancelSeatAutomationRequests(state,civId,seatId);
  if (c[seatId] && c[seatId]!==gpId && state.greatPeople?.[c[seatId]]) {
    state.greatPeople[c[seatId]].role = 'none';
    state.greatPeople[c[seatId]].assignment = null;
  }
  // Clear prior field/governor role if reassigned to council
  if (gp.role === 'governor' && state.territories?.[gp.assignment]?.governorId === gp.id) { const old = state.territories[gp.assignment]; old.governorId = null; if (state.civilizations[old.owner]?.isPlayer) {old.automation = false;cancelTerritoryAutomationRequests(state,old.owner,old.id);} }
  if (gp.role === 'general' && state.armies?.[gp.assignment]?.generalId === gp.id) { const old=state.armies[gp.assignment]; old.generalId=null; if(state.civilizations[old.owner]?.isPlayer){old.auto=false;cancelArmyAutomationRequests(state,old.owner,old.id);old.battleControl='command';if(old.order?.delegatedCommand&&old.order.stance!=='retreat')old.order=null;for(const f of Object.values(state.fronts||{}))if(f.delegated&&f.owner===old.owner&&f.armies.includes(old.id)){f.armies=f.armies.filter(id=>id!==old.id);if(old.order?.stance!=='retreat')old.order=null;}} }
  if (gp.role === 'leader' && state.civilizations?.[civId]?.leaderGpId === gp.id) state.civilizations[civId].leaderGpId = null;
  gp.role = 'council';
  gp.assignment = seatId;
  c[seatId] = gpId;
  return true;
}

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
  const seed = (nextId * 2654435761 + state.turn * 40503 + (state.meta?.seed ?? 0)) >>> 0;
  const cultureId=cultureOfGpCiv(state,civId)?.id;
  const identity=generatedPersonIdentity(cultureId,seed,null,nationOf(state,civId)),name=identity.name;
  const level = rk >= 7 ? 3 : rk >= 4 ? 2 : 1;
  const gp = {
    id,
    civId,
    name, cultureId, portraitEra:civ.eraId, portraitName:name, portraitPresentation:identity.portraitPresentation, ...(identity.folk?{folk:identity.folk}:{}),
    trait: rk >= 5 ? 'conqueror' : 'tactician',
    role: army.generalId ? 'none' : 'general',
    assignment: army.generalId ? null : army.id,
    alive: true,
    historical: false,
    promoted: true,
    level,
    track: 'military',
    tier: Math.min(5, level + 1),
    careerXp: [0, 10, 25, 45, 75][Math.min(4, level)],
    era: civ.eraId,
    bornTurn: state.turn,
    turnsServed: 0,
    lifespanTurns: 45 + level * 10,
  };
  assignPortrait(gp, civ, Object.values(state.greatPeople).filter(g => g.civId === civId && g.alive)); // his face from the first day, and for life
  state.greatPeople[id] = gp;
  if (!army.generalId) army.generalId = id;
  if (addNews) {
    addNews('great_person', `${name} (Tier ${level} General) rose through the ranks of ${army.name}!`, [civId], civ.isPlayer ? 2 : 0);
  }
  return gp;
}

export { COUNCIL_SEATS, COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra };
