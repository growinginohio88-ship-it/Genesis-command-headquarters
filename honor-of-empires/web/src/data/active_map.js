/**
 * The map this page is playing on: the whole world, or the British Isles of the tutorial campaign.
 * The map index, the roads and the drawing code are built once from these tables, so a campaign on the other map opens
 * by reloading the page (see openCampaign in ui/main.js). Every module that needs the map imports it from here.
 */
import * as WORLD_LAND from './map_data.js';
import * as WORLD_SEA from './sea_zones.js';
import { ROADS as WORLD_ROADS } from './roads.js';
import { RIVERS as WORLD_RIVERS } from './rivers.js';
import { TOWN_SITES as WORLD_TOWNS } from './town_sites.js';
import * as ISLES from './isles_map.js';

/** Where the choice waits while the page reloads; ui/main.js reads what to open there, then clears it. */
export const CAMPAIGN_KEY = 'hoe_open_campaign';
function requested() {
  if (globalThis.__HOE_CAMPAIGN) return globalThis.__HOE_CAMPAIGN; // tests and tools
  try { return JSON.parse(sessionStorage.getItem(CAMPAIGN_KEY) || 'null')?.campaign; } catch { return null; }
}
export const CAMPAIGN = requested() === 'isles' ? 'isles' : 'world';
export const IS_ISLES = CAMPAIGN === 'isles';
/** The map a saved campaign belongs to. */
export const campaignOf = (state) => (state?.settings?.campaign) === 'isles' ? 'isles' : 'world';

const land = IS_ISLES ? ISLES : WORLD_LAND;
export const { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } = land;
export const { SEA_ZONES, TERRITORY_ZONES } = IS_ISLES ? ISLES : WORLD_SEA;
export const ZONE_ALIASES = IS_ISLES ? {} : WORLD_SEA.ZONE_ALIASES;
export const ROADS = IS_ISLES ? ISLES.ROADS : WORLD_ROADS;
export const RIVERS = IS_ISLES ? ISLES.RIVERS : WORLD_RIVERS;
export const TOWN_SITES = IS_ISLES ? ISLES.TOWN_SITES : WORLD_TOWNS;
/** Latitude of the map's top edge, and map units per degree: the painter needs them for snow and sea ice. */
export const LATITUDE = IS_ISLES ? ISLES.LATITUDE : [90, 5];
/** Land beyond the campaign, drawn but never played. */
export const SCENERY = IS_ISLES ? ISLES.SCENERY : '';
export const TERRAIN_FILES = IS_ISLES ? ['isles_terrain_shade.webp', 'isles_terrain_data.png'] : ['terrain_shade.webp', 'terrain_data.png'];
