/**
 * The action buttons round a chosen army, fleet, air group or city on the map (CEO, 27 December 2026).
 *
 * One set for the whole game. They do not change with the age: the same plate, the same line weight, the same size and
 * the same colour everywhere, so that a player learns them once. Orders that mean fighting carry a red plate.
 */
const i = (d, x = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${x}</svg>`;
const PLANE = 'M12 3.2c.9 0 1.4 1 1.4 2.4v4l6.8 4.2v1.9l-6.800-2v3.700l2.100 1.600v1.500L12 19.600l-3.500.900v-1.500l2.100-1.600v-3.700l-6.800 2v-1.900l6.800-4.200v-4c0-1.400.5-2.400 1.400-2.400Z';
const SHIELD = 'M12 3.500 19 6v5.600c0 4.300-2.800 7.300-7 8.900-4.200-1.600-7-4.600-7-8.900V6Z';
const ICONS = {
  move: i('M4 12h15M13 6l6 6-6 6'),
  attack: i('M4.500 4.500 15 15M19.500 4.500 9 15M12.800 17.200l4.400-4.400M6.800 12.800l4.400 4.400M16 16l3.500 3.500M8 16l-3.500 3.500'),
  defend: i(SHIELD), hold: i(SHIELD + 'M10 9v5.500M14 9v5.500'), guard: i(SHIELD + 'M8.800 11.800l2.300 2.300 4.200-4.300'),
  raid: i('M12 3.500c.6 3.200 4.800 5 4.800 9.700a4.800 4.800 0 0 1-9.600 0c0-1.900.9-3 1.900-4 .3 1.300.9 2 1.700 2.300-.3-3 .1-5.600 1.200-8ZM5 20.500h14'),
  front: i('M4 17.500c2.500-3 4.500 2 8-1s5 1 8-1.500M7 13V6.500M12 11.500V4M17 11V6M5 8.500l2-2 2 2M10 6l2-2 2 2M15 8l2-2 2 2'),
  bombard: i('M5 15.500 16.500 7l2.300 3.200L8 17.500', '<circle cx="8.500" cy="16.800" r="3.200"/><path d="M19.500 5.500l1.500-1M20.800 8h1.400M18 4l.3-1.500"/>'),
  drones: i('M8.500 8.500l7 7M15.500 8.500l-7 7M10 12h4', '<circle cx="6.500" cy="6.500" r="2.600"/><circle cx="17.500" cy="6.500" r="2.600"/><circle cx="6.500" cy="17.500" r="2.600"/><circle cx="17.500" cy="17.500" r="2.600"/>'),
  airstrike: i('M3.500 9.500l5-1 5-5 1.800.4-2 5.200 4.500 1.200 1.700-1.300 1 .5-1.500 3.800-9 .2-4.300-1.800ZM8 17v3.500M12 17.500V21M16 17v3.500'),
  superiority: i(PLANE), cas: i('M12 3v3.500M12 17.500V21M3 12h3.500M17.500 12H21', '<circle cx="12" cy="12" r="5.500"/><circle cx="12" cy="12" r="1"/>'),
  bombing: i('M12 21c-2.600 0-4.200-2-4.200-4.800 0-3 1.700-6 4.200-8.200 2.500 2.200 4.200 5.200 4.200 8.200C16.200 19 14.600 21 12 21ZM8.500 3.500 12 6l3.500-2.500M12 8V5.500'),
  scout: i('M2.800 12C5 8 8.300 6 12 6s7 2 9.200 6c-2.200 4-5.500 6-9.200 6s-7-2-9.200-6Z', '<circle cx="12" cy="12" r="2.800"/>'),
  rebase: i('M4 20h16M7 16.500h10M12 13V4M8 7.500 12 3.500l4 4'),
  blockade: i('M12 8v12.500M5 13.500c.4 4 3.200 7 7 7s6.600-3 7-7M3.500 15.500l1.500-2 2 1.600M20.500 15.500l-1.500-2-2 1.600M8.500 11h7', '<circle cx="12" cy="5.500" r="2.300"/>'),
  missile: i('M12 2.800c2 1.800 3 4.200 3 7v6.700H9V9.800c0-2.800 1-5.200 3-7ZM9 12.500l-3 3v3.500l3-2M15 12.500l3 3v3.500l-3-2M10.500 19.500 12 22l1.500-2.500'),
  build: i('M13.500 5.500l5 5M11.500 7.500 15 4l5 5-3.500 3.500M13 9l-8.500 8.500a1.800 1.800 0 0 0 2.500 2.500L15.500 11.500'),
  recruit: i('M12 12.500c-3.600 0-6 2.300-6 6V20h7M17.500 14v6M14.500 17h6', '<circle cx="11.500" cy="7.500" r="3.500"/>'),
  expand: i('M5 20.500V11l7-6 7 6v9.500ZM12 17.500V11M9.300 13.500 12 10.800l2.700 2.700'),
  govern: i('M4 8.500l4 3.500 4-7 4 7 4-3.500-1.600 9H5.600ZM5.800 20.500h12.400'),
  manage: i('M4.500 6.500h9M17.500 6.500h2M4.500 12h3M11.500 12h8M4.500 17.500h8M16.500 17.500h3', '<circle cx="15.500" cy="6.500" r="2"/><circle cx="9.500" cy="12" r="2"/><circle cx="14.500" cy="17.500" r="2"/>'),
  war: i('M5 20.500V4M5 5c4-2.200 7 2.200 14 0v8.500c-7 2.200-10-2.200-14 0'),
};
const HOSTILE = new Set(['attack', 'raid', 'bombard', 'airstrike', 'bombing', 'cas', 'missile', 'blockade', 'drones', 'war']);
const key = a => String(a || '').replace(/^fly:/, '');
export const mapActionIcon = action => ICONS[key(action)] || ICONS.manage;
export const isHostileAction = action => HOSTILE.has(key(action));
export const MAP_ACTIONS = Object.freeze(Object.keys(ICONS));
/** One button: plate, line drawing and its name. */
export function mapActionButton(action, label, disabled, esc, why = '') {
  return `<button type="button" class="ma-btn${isHostileAction(action) ? ' ma-hostile' : ''}" data-mc="${esc(action)}" aria-label="${esc(label)}" title="${esc(disabled && why ? why : label)}" ${disabled ? 'disabled' : ''}><span class="ma-plate">${mapActionIcon(action)}</span><small>${esc(label)}</small></button>`;
}
