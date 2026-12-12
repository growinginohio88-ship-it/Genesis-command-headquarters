import { EVENT_BY_ID } from '../data/events.js';
import { RETURN_EVENT_TITLES } from '../data/return_to_earth.js';
import { eraBannerArt } from './art.js';

// ART-WO-028: every registered event uses its dedicated local illustration.
export function eventStillSrc(eventId, era = 'ancient') {
  if (typeof eventId !== 'string' || (!Object.hasOwn(EVENT_BY_ID,eventId)&&!Object.hasOwn(RETURN_EVENT_TITLES,eventId))) return eraBannerArt(era);
  return `./src/assets/events/${eventId}.webp`;
}
