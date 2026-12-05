import { EVENT_BY_ID } from '../data/events.js';
import { eraBannerArt } from './art.js';

// ART-WO-028: every registered event uses its dedicated local illustration.
export function eventStillSrc(eventId, era = 'ancient') {
  if (typeof eventId !== 'string' || !Object.prototype.hasOwnProperty.call(EVENT_BY_ID, eventId)) return eraBannerArt(era);
  return `./src/assets/events/${eventId}.webp`;
}
