import { EVENT_BY_ID } from '../data/events.js';
import { eraBannerArt } from './art.js';

/** One event ID maps to its own optimized WebP. Unknown/future events fall back to the era banner. */
export function eventStillSrc(eventId, era = 'ancient') {
  if (typeof eventId !== 'string' || !Object.prototype.hasOwnProperty.call(EVENT_BY_ID, eventId)) return eraBannerArt(era);
  return `./src/assets/events/${eventId}.webp`;
}
