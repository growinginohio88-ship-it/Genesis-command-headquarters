import { EVENT_BY_ID } from '../data/events.js';
import { RETURN_EVENT_TITLES } from '../data/return_to_earth.js';
import { eraBannerArt } from './art.js';

/** Every registered event has a painting of its own (ART-WO-028, ART-WO-031): assets/events/<event id>.webp. */
export function eventStillSrc(eventId, era = 'ancient') {
  if (typeof eventId !== 'string' || (!Object.hasOwn(EVENT_BY_ID,eventId)&&!Object.hasOwn(RETURN_EVENT_TITLES,eventId))) return eraBannerArt(era);
  return `./src/assets/events/${EVENT_BY_ID[eventId]?.art || eventId}.webp`;
}
