import { EVENT_BY_ID } from '../data/events.js';
import { eraBannerArt } from './art.js';

// Provisional approved stills for the 11 new chains; no broken file URLs.
// These are thematic substitutes, not newly commissioned original art.
export const CHAIN_STILL_FALLBACK = Object.freeze({
  chain_unrest_petition: 'evt_nordic_thing',
  chain_unrest_reform: 'evt_labor_reform',
  chain_unrest_defiance: 'evt_sea_peoples',
  chain_faith_dispute: 'evt_ancient_sacred_grove',
  chain_faith_council: 'evt_philosopher_school',
  chain_spy_scandal: 'evt_iron_legion_drill',
  chain_spy_trial: 'evt_east_asian_exam',
  chain_debt_crisis: 'evt_iron_coinage',
  chain_debt_settlement: 'evt_renaissance_banking',
  chain_wonder_rivalry: 'evt_wonder_fever',
  chain_wonder_workers: 'evt_medieval_cathedral_masons',
});
export function eventStillSrc(eventId, era = 'ancient') {
  if (typeof eventId !== 'string' || !Object.prototype.hasOwnProperty.call(EVENT_BY_ID, eventId)) return eraBannerArt(era);
  return `./src/assets/events/${CHAIN_STILL_FALLBACK[eventId] || eventId}.webp`;
}
