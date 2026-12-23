/**
 * R03 — Government-specific councils (Claude, 5 Dec 2026). Data: data/government_councils.js.
 *
 * The 8 function seats (steward … space) exist under every government and keep their appointee through a change of
 * government; only their title and functionBonus change. Each government's unique seats live in the same council
 * record under 'g:<id>'. On a change of government, unique-seat holders move to a fitting unique seat of the new
 * government when one is free, otherwise they return to the reserve. Saves need no migration: a council without
 * 'g:' entries is simply a council with its unique seats empty.
 */
import { GOVERNMENT_COUNCILS, GOV_SEAT_PREFIX } from '../data/government_councils.js';
import { OFFICE_COVER } from '../data/council_duties.js';
import { COUNCIL_SEAT_BY_ID, COUNCIL_NAMES, seatTitleForEra } from '../data/council.js';
import { ERA_BY_ID } from '../data/rules.js';
import { eraBand } from '../data/great_people.js';

const govOf = (state, civId) => state.civilizations?.[civId]?.government || null;
export const councilDefFor = (govId) => GOVERNMENT_COUNCILS[govId] || null;
const pickTitle = (t, eraId) => (t && typeof t === 'object' ? (t[eraBand(eraId)] || t.ancient) : t);

/** Unique seats of a government, as seat objects shaped like COUNCIL_SEATS (id carries the 'g:' prefix). */
export function governmentSeats(govId) {
  const def = councilDefFor(govId);
  return (def?.seats || []).map(s => ({ ...s, id: GOV_SEAT_PREFIX + s.id, baseEffects: s.effects, unique: true, government: govId }));
}

/** Whether this government has the office at all, or gives its work to another seat. */
export const governmentHasOffice = (govId, seatId) => !OFFICE_COVER[govId]?.[seatId];

/** Resolve any seat id (function or unique) for a nation under its current government. */
export function seatDef(state, civId, seatId) {
  if (!seatId) return null;
  if (COUNCIL_SEAT_BY_ID[seatId]) return COUNCIL_SEAT_BY_ID[seatId];
  if (String(seatId).startsWith(GOV_SEAT_PREFIX)) return governmentSeats(govOf(state, civId)).find(s => s.id === seatId) || null;
  return null;
}

export function councilNameFor(state, civId) {
  const civ = state.civilizations?.[civId];
  return councilDefFor(civ?.government)?.name || COUNCIL_NAMES[civ?.eraId] || COUNCIL_NAMES.ancient;
}

/** The title a seat carries under this nation's government and era (falls back to the era title). */
export function councilSeatTitle(state, civId, seatId) {
  const civ = state.civilizations?.[civId];
  if (seatId === 'leader') return 'The ruler';
  const seat = seatDef(state, civId, seatId);
  if (!seat) return seatId;
  if (seat.unique) return pickTitle(seat.title, civ?.eraId);
  const t = councilDefFor(civ?.government)?.titles?.[seatId];
  return t ? pickTitle(t, civ?.eraId) : seatTitleForEra(seat, civ?.eraId);
}

export function isGovSeatUnlocked(state, civId, seat) {
  const civ = state.civilizations?.[civId];
  if (!seat || !civ) return false;
  if (seat.unlockTech) return !!state.research?.[civId]?.known?.includes(seat.unlockTech);
  return (ERA_BY_ID[civ.eraId]?.index ?? 0) >= (ERA_BY_ID[seat.unlockEra]?.index ?? 0);
}

/** Unlocked unique seats for the nation's current government. */
export function unlockedGovernmentSeats(state, civId) {
  return governmentSeats(govOf(state, civId)).filter(s => isGovSeatUnlocked(state, civId, s));
}

/**
 * Effects of the government's council: functionBonus for each filled function seat and the effects of each filled
 * unique seat. `scale(gp, seat)` is the same level / trait / career multiplier the function seats already use.
 */
export function governmentCouncilEffects(state, civId, scale) {
  const out = {};
  const civ = state.civilizations?.[civId];
  const def = councilDefFor(civ?.government);
  if (!def) return out;
  const seats = state.councils?.[civId] || {};
  const add = (eff, k) => { for (const [key, v] of Object.entries(eff || {})) if (typeof v === 'number') out[key] = (out[key] || 0) + Math.round(v * k * 100) / 100; };
  for (const [seatId, bonus] of Object.entries(def.functionBonus || {})) {
    const gp = state.greatPeople?.[seats[seatId]];
    if (gp?.alive && gp.civId === civId) add(bonus, scale(gp, COUNCIL_SEAT_BY_ID[seatId]));
  }
  for (const seat of unlockedGovernmentSeats(state, civId)) {
    const gp = state.greatPeople?.[seats[seat.id]];
    if (gp?.alive && gp.civId === civId) add(seat.effects, scale(gp, seat));
  }
  return out;
}

/** Move unique-seat holders when the government changes. Returns [{ gpId, from, to }] for news and the UI. */
export function remapCouncilOnGovernmentChange(state, civId, oldGov, newGov) {
  const council = state.councils?.[civId];
  if (!council || oldGov === newGov) return [];
  const moved = [];
  const nextSeats = governmentSeats(newGov).filter(s => isGovSeatUnlocked(state, civId, s));
  for (const [seatId, gpId] of Object.entries(council)) {
    const covered = OFFICE_COVER[newGov]?.[seatId]; // an office the new government gives to another seat
    if (!String(seatId).startsWith(GOV_SEAT_PREFIX) && !covered) continue;
    delete council[seatId];
    const gp = state.greatPeople?.[gpId];
    if (!gp?.alive) continue;
    const fit = nextSeats.find(s => !council[s.id] && s.id === covered) || nextSeats.find(s => !council[s.id] && (s.preferredTraits || []).includes(gp.trait));
    if (fit) { council[fit.id] = gpId; gp.role = 'council'; gp.assignment = fit.id; moved.push({ gpId, from: seatId, to: fit.id }); }
    else { gp.role = 'none'; gp.assignment = null; moved.push({ gpId, from: seatId, to: null }); }
  }
  return moved;
}
