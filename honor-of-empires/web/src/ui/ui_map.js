/**
 * The one map of the interface: every section on the bottom bar and every page inside it.
 *
 * RULES (CEO, 24 December 2026)
 * - The map is the game board. The bottom bar opens a section, the rail on the side opens its pages.
 * - One subject, one page. Money lives in ECONOMY, the state in REALM, the world in DIPLOMACY.
 * - A page never scrolls down. page_fit.js splits it into named parts and turns its leaves.
 *   Exceptions: a list the player opened himself, the ledger, and the pages that are one large picture or
 *   tree (SCROLL_PAGES). The CEO likes those as they were: they keep their own layout and scroll.
 * - Old addresses keep working: routePage() sends them to the page's new home.
 */
import { engraved } from './emblems.js';
export const SECTIONS = Object.freeze([
  { id: 'realm', label: 'REALM', pages: ['overview', 'gov', 'stability', 'council', 'laws', 'people', 'faith', 'colonies'] },
  { id: 'economy', label: 'ECONOMY', pages: ['balance', 'market', 'taxes', 'spending', 'trade'] },
  { id: 'military', label: 'MILITARY', pages: ['operations', 'command', 'army', 'fleet', 'air', 'drones', 'garrisons', 'fronts'] },
  { id: 'cities', label: 'CITIES', pages: [] },
  { id: 'research', label: 'TECH', pages: [] },
  { id: 'diplomacy', label: 'DIPLOMACY', pages: ['all', 'war', 'trade', 'espionage', 'orgs', 'offers', 'doomsday'] },
]);

/** Where a page lives now, for every address used before the reorganisation. */
const MOVED = Object.freeze({
  'military:strategy':['military','command'], 'army:cmd':['army','roster'], 'army:orders':['army','roster'],
  'realm:doomsday': ['diplomacy', 'doomsday'], 'realm:space': ['realm', 'colonies'], 'realm:ideology': ['realm', 'faith'],
  'realm:decisions': ['realm', 'laws'], 'realm:victory': ['victory', null], 'realm:chronicle': ['history', null], 'realm:ages': ['era-map', null],
});
export function routePage(panel, tab) { return MOVED[panel + ':' + tab] || [panel, tab ?? null]; }

/** Panels that float over the map as a small window; every other panel is a full page. */
export const POPUP_PANELS = new Set(['territory']);
/** Pages drawn to fill the window by their own design; page_fit.js leaves them whole. */
export const FILL_PAGES = new Set(['realm:gov', 'military:operations', 'economy:market', 'economy:balance', 'realm:overview', 'systems']);
/** One large picture or tree: shown whole, as it was drawn, and scrolled (CEO, 24 December 2026). */
export const SCROLL_PAGES = new Set(['research', 'army:roster', 'realm:council', 'realm:people', 'realm:path', 'realm:faith', 'realm:monasteries', 'realm:colonies', 'economy:spending', 'economy:taxes', 'diplomacy:espionage', 'military:command', 'military:garrisons', 'military:fronts', 'era-map', 'news']);
export const pageKey = (panel, tab) => panel && tab ? panel + ':' + tab : panel || '';
export const scrollsWhole = (panel, tab) => SCROLL_PAGES.has(panel) || SCROLL_PAGES.has(pageKey(panel, tab));
export const fillsWindow = (panel, tab) => FILL_PAGES.has(panel) || FILL_PAGES.has(pageKey(panel, tab));

const P = {
  overview: '<path d="M3 11 12 4l9 7M6 10v9h12v-9M10 19v-5h4v5"/>', gov: '<path d="M4 9h16L12 4zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16"/>',
  stability: '<path d="M12 4v16M6 20h12M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z"/>', council: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M7 19c0-4 2-6 5-6s5 2 5 6M2 17c0-2 1-3 3-3M22 17c0-2-1-3-3-3"/>',
  laws: '<path d="M6 3h11v15a3 3 0 0 1-3 3H6zM9 8h5M9 12h5M17 18h4"/>', people: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>',
  faith: '<path d="M10 3h4v5h5v4h-5v9h-4v-9H5V8h5z"/>', colonies: '<circle cx="12" cy="12" r="5"/><path d="M3 16c3 2 16-3 18-8"/>',
  balance: '<path d="M4 20V10M10 20V4M16 20v-8M3 20h18"/>', market: '<path d="M4 9h16l-2-5H6zM5 9v11h14V9M9 20v-6h6v6"/>', taxes: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="16" r="3"/><path d="M19 5 5 19"/>',
  spending: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M15 9c-1-1-6-1.500-6 1s6 1.500 6 4-5 2-6 .5"/>', trade: '<path d="M3 8h14l-4-4M21 16H7l4 4"/>',
  command: '<circle cx="12" cy="12" r="9"/><path d="M12 10v7M12 6v1"/>' , espionage: '<path d="M3 12c4-7 14-7 18 0-4 7-14 7-18 0z"/><circle cx="12" cy="12" r="3"/>', army: '<path d="M12 3 4 6v6c0 5 3 8 8 9 5-1 8-4 8-9V6z"/>', fleet: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 13c0 5 3 8 7 8s7-3 7-8M8 11h8"/>',
  air: '<path d="M12 3v18M12 9l9 5M12 9l-9 5M12 18l4 3M12 18l-4 3"/>', drones: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="m8 8 8 8M16 8l-8 8"/>',
  strategy: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>', all: '<path d="M5 21V4M5 5h13l-3 4 3 4H5"/>', orgs: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c4 5 4 13 0 18M12 3c-4 5-4 13 0 18"/>',
  war: '<path d="M4 4l13 13M20 4 7 17M14 20l6-6M4 14l6 6"/>', offers: '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>', doomsday: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>', front: '<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"/>', battles: '<path d="m4 4 16 16M20 4 4 20"/>', mine: '<path d="M5 21V4h13l-3 4 3 4H5"/>', world: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/>',
  formation: '<path d="M4 5h5v5H4zM4 14h5v5H4zM12 9.500h5v5h-5zM19 6v12"/>', roster: '<path d="M4 6h16M4 12h16M4 18h16"/>', cmd: '<path d="M12 4v5M5 20v-5h14v5M12 9v6"/><circle cx="12" cy="4" r="2"/>', orders: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};
/** The engraved emblem of each page (emblems.js); the thin sign is only a stand-in. */
const RAIL = { formation: 'shield', overview: 'crown', gov: 'seal', stability: 'scales', council: 'people', laws: 'scroll', people: 'medal', faith: 'faith', colonies: 'globe', balance: 'coins', market: 'stall', taxes: 'purse', spending: 'chest', trade: 'ship', command: 'scroll', army: 'helmet', fleet: 'anchor', air: 'plane', drones: 'drones', strategy: 'target', all: 'standard', orgs: 'hands', offers: 'letter', doomsday: 'atom', front: 'shield', battles: 'swords', roster: 'helmet', cmd: 'medal', orders: 'move', mine: 'crown' };
const eraNow = () => globalThis.__ui?.player?.()?.eraId || 'iron';
export const railIcon = id => RAIL[id] ? engraved(RAIL[id], eraNow()).replace('class="em ', 'class="rail-ic em ') : P[id] ? `<svg class="rail-ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[id]}</svg>` : '';
/** The mark of a section on the bottom bar that has no painted emblem. */
export const ECONOMY_MARK = '<svg class="navi" viewBox="0 0 32 32" aria-hidden="true"><g stroke="#3a2608" stroke-width="1.1"><ellipse cx="12" cy="24" rx="8.500" ry="3.500" fill="#b9862c"/><path d="M3.500 20.500v3.500M20.500 20.500v3.500" fill="none"/><ellipse cx="12" cy="20.500" rx="8.500" ry="3.500" fill="#d9a441"/><ellipse cx="12" cy="17" rx="8.500" ry="3.500" fill="#f0c763"/><circle cx="21" cy="11" r="7.500" fill="#f4d27a"/><circle cx="21" cy="11" r="5.200" fill="none" stroke="#a8741f"/></g><path d="M21 7.200v7.600M23.300 8.800c-1-1-4.500-1.100-4.500.900s4.700 1.200 4.700 3-3.500 1.900-4.900.7" fill="none" stroke="#7b520f" stroke-width="1.300" stroke-linecap="round"/></svg>';
