import { EVENT_BY_ID } from '../data/events.js';
import { RETURN_EVENT_TITLES } from '../data/return_to_earth.js';
import { eraBannerArt } from './art.js';

/**
 * Story events have no paintings of their own yet. Each shows the approved scene of its age that fits the story best
 * (assets/phase102/heroes/<era>/<scene>.webp): riders, a council, a fleet, a workshop… Keys are event ids without
 * "tree_"; a family key ("h_tin") covers all its chapters, and a list gives start, outcome and special in that order.
 */
const SCENE = {
  horse_riders: 'era-map', horse_herds: 'auto-realm', horse_raiders: 'military', horse_kingdom: 'auto-diplomacy',
  kadesh_battle: 'military', kadesh_envoy: 'auto-diplomacy', kadesh_longwar: 'army-orders', kadesh_sea: 'navy',
  successor_death: 'people', successor_wars: 'military', successor_regent: 'laws', successor_council: 'auto-military', successor_library: 'history',
  khan_envoys: 'notification', khan_horde: 'military', khan_caravans: 'era-map', khan_tribute: 'auto-diplomacy', khan_dead: 'people',
  navigator_petition: 'missions', navigator_landfall: 'navy', navigator_silver: 'navy', navigator_exchange: 'auto-diplomacy', navigator_rival: 'people',
  greatwar_sarajevo: 'notification', greatwar_conference: 'auto-diplomacy', greatwar_neutral: 'armory', greatwar_august: 'military', greatwar_trenches: 'army-orders', greatwar_peace: 'laws',
  ww2_munich: 'auto-diplomacy', ww2_republic: 'laws', ww2_plot: 'auto-military', ww2_coup: 'people', ww2_sides: 'army-orders', ww2_uranium: 'auto-research', ww2_bomb: 'history', ww2_cuba: 'navy',
  warp_test: 'era-map', warp_visitors: 'auto-diplomacy', warp_primitive: 'missions', warp_retaliation: 'military',
  slab_found: 'missions', slab_signal: 'history', slab_mind: 'notification', grid_online: 'auto-military', grid_judgment: 'auto-military',
  records_tablets: 'history', records_access: 'handbook', monuments: 'auto-cities', print_pamphlets: 'history', print_debate: 'handbook',
  border_envoys: 'notification', border_pact: 'auto-diplomacy', charter: 'laws', frontier_petition: 'people', frontier_council: 'laws',
  modern_reconstruction: 'auto-cities', modern_peace: 'auto-diplomacy', modern_rivalry: 'laws', scholars_patron: 'handbook', scholars_exchange: 'history',
  engineers_foundry: 'armory', engineers_training: 'handbook', coalition_mobilization: 'military', coalition_homefront: 'armory',
  archive_found: 'history', archive_dispute: 'laws', solar_crown_assembly: 'laws', solar_crown_resistance: 'notification', solar_crown_guardians: 'military',
  wandering_convoy_signal: 'history', wandering_convoy_divided: 'people', wandering_convoy_home: 'era-map', red_sands_water: 'missions', red_sands_compact: 'auto-diplomacy', red_sands_storm: 'auto-cities',
  belt_charter_strike: 'people', belt_charter_routes: 'navy', belt_charter_council: 'laws', long_forecast: 'auto-research', long_forecast_repository: 'history',
  silent_relay_relay: 'history', silent_relay_reply: 'auto-research', silent_relay_watch: 'auto-military', hollow_moon_survey: 'navy', hollow_moon_chamber: 'history', hollow_moon_custody: 'auto-diplomacy',
  quarantine: 'auto-research', quarantine_archive: 'history', neutral_station: 'auto-diplomacy', neutral_station_charter: 'laws', training_academy_cadets: 'handbook', training_academy_trial: 'navy',
  digital_citizens_petition: 'notification', digital_citizens_council: 'laws',
  h_obsidian: ['people', 'armory', 'auto-realm'], h_river: ['auto-realm', 'auto-cities'], h_festival: ['faith', 'victory'], h_seal: ['auto-realm', 'laws'], h_stonecircle: ['faith', 'auto-research'],
  h_tin: ['navy', 'missions', 'armory'], h_puntexpedition: ['navy', 'victory'], h_ash: ['faith', 'auto-cities'], h_chariotgames: ['victory', 'people'], h_lawtablet: ['laws', 'auto-diplomacy'],
  h_games: ['notification', 'victory', 'auto-diplomacy'], h_royalroad: ['era-map', 'notification'], h_elephants: ['military', 'army-orders'], h_edicts: ['faith', 'laws'], h_library: ['history', 'handbook'],
  h_goldpilgrim: ['era-map', 'auto-diplomacy', 'handbook'], h_sea_league: ['navy', 'auto-diplomacy'], h_tournament: ['notification', 'victory'], h_wintercouncil: ['laws', 'people'], h_silkroad: ['era-map', 'handbook'],
  h_tulip: ['auto-diplomacy', 'people', 'laws'], h_coffeehouse: ['people', 'handbook'], h_galleon: ['navy', 'era-map'], h_sky: ['auto-research', 'handbook'], h_clock: ['missions', 'auto-research'],
  h_exhibition: ['victory', 'auto-research', 'armory'], h_cable: ['navy', 'auto-diplomacy'], h_railtime: ['era-map', 'victory'], h_flight: ['auto-research', 'victory'], h_reform: ['handbook', 'missions'],
  h_airlift: ['army-orders', 'era-map'], h_moonrace: ['auto-research', 'victory', 'history'], h_vaccines: ['auto-research', 'victory'], h_container: ['navy', 'auto-cities'], h_network: ['auto-realm', 'notification'],
  h2_lost_herd: ['era-map', 'auto-realm'], h2_clay_fire: ['armory', 'auto-realm'], h2_lost_ship: ['navy', 'history'], h2_wheelwright: ['victory', 'armory'], h2_waterworks: ['auto-cities', 'auto-realm'],
  h2_siege_engineer: ['army-orders', 'auto-military'], h2_market_fraud: ['auto-diplomacy', 'laws'], h2_clocktower: ['auto-cities', 'victory'], h2_winter_stores: ['auto-realm', 'auto-cities'], h2_charter_town: ['people', 'laws'],
  h2_printer_error: ['history', 'handbook'], h2_portrait: ['people', 'victory'], h2_parliament_petition: ['laws', 'auto-diplomacy'], h2_factory_fire: ['armory', 'people'], h2_sports_world: ['auto-diplomacy', 'victory'],
  h2_energy_crisis: ['auto-realm', 'auto-research'], h2_media_satellite: ['notification', 'history'], h2_peace_mission: ['auto-diplomacy', 'laws'],
};
const CHAPTER = { start: 0, outcome: 1, special: 2 };
/** The scene that illustrates a story event, or null when the story has none (then the era banner stays). */
export function eventScene(eventId) {
  const key = String(eventId).replace(/^tree_/, ''), cut = key.lastIndexOf('_'), family = key.slice(0, cut), chapter = CHAPTER[key.slice(cut + 1)] ?? 0;
  const s = Object.hasOwn(SCENE, key) ? SCENE[key] : Object.hasOwn(SCENE, family) ? SCENE[family] : null;
  return Array.isArray(s) ? s[Math.min(chapter, s.length - 1)] : s;
}

// ART-WO-028: every registered event uses its dedicated local illustration.
export function eventStillSrc(eventId, era = 'ancient') {
  if (typeof eventId !== 'string' || (!Object.hasOwn(EVENT_BY_ID,eventId)&&!Object.hasOwn(RETURN_EVENT_TITLES,eventId))) return eraBannerArt(era);
  const event = EVENT_BY_ID[eventId];
  if (event?.art) return `./src/assets/${event.art}.webp`;   // a story that shares a picture the game already has
  if (event?.tree) {
    const scene = eventScene(eventId);
    return scene ? `./src/assets/phase102/heroes/${event.era || era}/${scene}.webp` : eraBannerArt(event.era || era);
  }
  return `./src/assets/events/${eventId}.webp`;
}
