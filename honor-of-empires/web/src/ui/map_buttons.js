/**
 * The action buttons round a chosen army, fleet, air group or city on the map (CEO, 27 December 2026).
 *
 * One set for the whole game. They do not change with the age: the same plate, the same solid style, the same size and
 * the same colour everywhere, so that a player learns them once. Orders that mean fighting carry a red plate.
 */
/* Solid shapes on a 24 x 24 grid. Every one is centred on the plate, and its left half mirrors its right; only the
 * arrow of March points somewhere. Gaps are cut out of the shape, so the plate shows through. */
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${inner}</svg>`;
const solid = (d, x = '') => svg(`<path d="${d}"/>${x}`);
const line = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** The same drawing leaning left and right across the middle. */
const crossed = (d) => `<path transform="rotate(45 12 12)" d="${d}"/><path transform="rotate(-45 12 12)" d="${d}"/>`;
const PLANE = 'M12 2.2c1 0 1.6 1.3 1.6 2.9v4l7.4 4.5v2.3l-7.4-2.2v3.8l2.3 1.7v1.9L12 20.2l-3.9.9v-1.9l2.3-1.7v-3.8L3 15.9v-2.3l7.4-4.5v-4C10.4 3.5 11 2.2 12 2.2Z';
const SHIELD = 'M12 2.3 20 5.2v6.4c0 5-3.2 8.4-8 10.2-4.8-1.8-8-5.2-8-10.2V5.2Z';
const bar = (y) => `M4 ${y}h16v2.2H4Z`;
const ICONS = {
  move: solid('M3 9.3h9.5V4.6L21.5 12l-9 7.4v-4.7H3Z'),
  attack: svg(crossed('M12-1.6 13.5.8V16h3v1.9h-3.4v3.3h.5v2.6h-3.2v-2.6h.5v-3.3H7.5V16h3V.8Z')),
  defend: solid(SHIELD + 'M12 4.5 18 6.7v4.9c0 3.9-2.3 6.6-6 8.1-3.7-1.5-6-4.2-6-8.1V6.7Z' + 'M12 6.5 16.2 8v3.7c0 2.9-1.5 4.8-4.2 6.1-2.7-1.3-4.2-3.2-4.2-6.1V8Z'),
  hold: solid(SHIELD + 'M8.3 7.6h2.5v7.8H8.3ZM13.2 7.6h2.5v7.8h-2.5Z'),
  guard: solid(SHIELD + 'M12.00 7.30L13.03 10.18L16.09 10.27L13.66 12.14L14.53 15.08L12.00 13.35L9.47 15.08L10.34 12.14L7.91 10.27L10.97 10.18Z'),
  raid: solid('M12 1.8c.5 3 6 5.6 6 10.7a6 6 0 0 1-12 0c0-5.1 5.5-7.7 6-10.7ZM12 10.3c-.4 1.7-2.5 2.6-2.5 4.5a2.5 2.5 0 0 0 5 0c0-1.9-2.1-2.8-2.5-4.5Z' + bar(20)),
  drop: solid('M12 1.6c2 1.3 3 3.3 3 5.6l6.5 3.3v3.1L15 12.4v2.4l2 1.5v2l-3.6-.9h-2.8L7 18.3v-2l2-1.5v-2.4l-6.500 1.200v-3.100L9 7.200c0-2.300 1-4.300 3-5.600ZM7.400 19.600h2v2.800h-2ZM14.600 19.600h2v2.800h-2ZM11 19h2v3.800h-2Z'),
  front: solid('M12 2.2 16 7.3h-2.5v9h-3v-9H8ZM5.5 6.7 9 11.2H6.9v5.1H4.1v-5.1H2ZM18.5 6.7 22 11.2h-2.1v5.1h-2.8v-5.1H15Z' + bar(18.6)),
  bombard: solid('M12.00 1.00L13.09 6.51L15.06 4.61L15.11 7.34L19.78 4.22L16.66 8.89L19.39 8.94L17.49 10.91L23.00 12.00L17.49 13.09L19.39 15.06L16.66 15.11L19.78 19.78L15.11 16.66L15.06 19.39L13.09 17.49L12.00 23.00L10.91 17.49L8.94 19.39L8.89 16.66L4.22 19.78L7.34 15.11L4.61 15.06L6.51 13.09L1.00 12.00L6.51 10.91L4.61 8.94L7.34 8.89L4.22 4.22L8.89 7.34L8.94 4.61L10.91 6.51ZM12.00 8.60L12.73 10.24L14.40 9.60L13.76 11.27L15.40 12.00L13.76 12.73L14.40 14.40L12.73 13.76L12.00 15.40L11.27 13.76L9.60 14.40L10.24 12.73L8.60 12.00L10.24 11.27L9.60 9.60L11.27 10.24Z'),
  drones: svg(line('M7.8 7.8 16.2 16.2M16.2 7.8 7.8 16.2', 2) + '<rect x="8.7" y="8.7" width="6.6" height="6.6" rx="1.8"/>' + [[5.4, 5.4], [18.6, 5.4], [5.4, 18.6], [18.6, 18.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/>`).join('')),
  airstrike: svg(`<path transform="translate(2.9 -.6) scale(.76)" d="${PLANE}"/>` + '<path d="M12 16.5c1 1 1.5 2.1 1.5 3.3 0 1.6-.7 2.7-1.5 2.7s-1.5-1.1-1.5-2.7c0-1.2.5-2.3 1.5-3.3ZM5.8 13.8c1 1 1.5 2.1 1.5 3.3 0 1.6-.7 2.7-1.5 2.7s-1.5-1.1-1.5-2.7c0-1.2.5-2.3 1.5-3.3ZM18.2 13.8c1 1 1.5 2.1 1.5 3.3 0 1.6-.7 2.7-1.5 2.7s-1.5-1.1-1.5-2.7c0-1.2.5-2.3 1.5-3.3Z"/>'),
  superiority: solid(PLANE),
  cas: svg(line('M12 1.8v5M12 17.2v5M1.8 12h5M17.2 12h5', 2.2) + '<circle cx="12" cy="12" r="6.7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2"/>'),
  bombing: solid('M7.2 1.5 10.2 3.2h3.6l3-1.7v5l-2.6 2C16.3 10.1 17 12 17 14.2c0 3.6-2.3 6.3-5 8.3-2.7-2-5-4.7-5-8.3 0-2.2.7-4.1 2.8-5.7l-2.6-2ZM8.6 12.7v1.7h6.8v-1.7Z'),
  scout: solid('M12 4.8c4.7 0 8.4 2.7 10.5 7.2-2.1 4.5-5.8 7.2-10.5 7.2S3.6 16.5 1.5 12C3.6 7.5 7.3 4.8 12 4.8ZM12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6ZM12 9.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2Z'),
  rebase: solid('M12 1.8a6.5 6.5 0 0 1 6.5 6.5c0 4.3-3.9 7.4-6.5 10.7-2.6-3.3-6.5-6.4-6.5-10.7A6.5 6.5 0 0 1 12 1.8ZM12 5.7a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Z' + bar(20)),
  blockade: svg(line('M12 7.2v13.5M8 10.3h8M4.3 13.4c.5 4.4 3.6 7.4 7.7 7.4s7.2-3 7.7-7.4', 2.2) + '<circle cx="12" cy="4.6" r="2.3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.3 10.8 7.1 15.6H1.5ZM19.7 10.8l2.8 4.8h-5.6Z"/>'),
  missile: solid('M12 1.3c2.2 2 3.3 4.7 3.3 7.7v2.8l3.7 3.5v4.4l-3.7-1.9H8.7L5 19.7v-4.4l3.7-3.5V9c0-3 1.1-5.7 3.3-7.7ZM12 7a1.7 1.7 0 1 0 0 3.4A1.7 1.7 0 0 0 12 7ZM9.9 19.3h4.2L12 23Z'),
  build: solid('M5.2 2.5h13.6l2.2 2v4.4l-2.2 2H5.2l-2.2-2V4.5ZM10.3 12h3.4l.5 8.4c.1 1.2-.9 2-2.2 2s-2.3-.8-2.2-2Z'),
  recruit: solid('M12 1.8c3.2 0 5.2 2 5.3 5.2h1.2v1.9h-2.3c-.3 2.5-2 4.3-4.2 4.3S8.1 11.4 7.8 8.9H5.5V7h1.2c.1-3.2 2.1-5.2 5.3-5.2ZM3.8 22.2v-2.6c0-3 2.6-5 5.6-5.2L12 15.5l2.6-1.1c3 .2 5.6 2.2 5.6 5.2v2.6ZM12 17 8.8 19v1.7l3.2-2 3.2 2V19Z'),
  expand: solid('M12 2.3 21.7 10.6H19.4V21.5H4.6V10.6H2.3ZM12 9 7.9 13.6h2.5v5h3.2v-5h2.5Z'),
  govern: solid('M2.5 7.3 7.3 11 12 3.8 16.7 11l4.8-3.7-1.8 9.5H4.3ZM4.5 18.3h15v2.6h-15Z', '<circle cx="12" cy="3.5" r="1.5"/><circle cx="2.7" cy="6.7" r="1.4"/><circle cx="21.3" cy="6.7" r="1.4"/>'),
  manage: solid('M10.34 4.79L10.44 2.12L13.56 2.12L13.66 4.79L15.92 5.72L17.88 3.91L20.09 6.12L18.28 8.08L19.21 10.34L21.88 10.44L21.88 13.56L19.21 13.66L18.28 15.92L20.09 17.88L17.88 20.09L15.92 18.28L13.66 19.21L13.56 21.88L10.44 21.88L10.34 19.21L8.08 18.28L6.12 20.09L3.91 17.88L5.72 15.92L4.79 13.66L2.12 13.56L2.12 10.44L4.79 10.34L5.72 8.08L3.91 6.12L6.12 3.91L8.08 5.72ZM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z'),
  war: svg('<path transform="translate(0 1.6)" d="M11 .9h2v1.7h7v2H18.3V20L12 16.2 5.7 20V4.6H4V2.6h7ZM12.00 5.90L12.94 8.51L15.71 8.59L13.52 10.29L14.29 12.96L12.00 11.40L9.71 12.96L10.48 10.29L8.29 8.59L11.06 8.51Z"/>'),
};
const HOSTILE = new Set(['attack', 'drop', 'raid', 'bombard', 'airstrike', 'bombing', 'cas', 'missile', 'blockade', 'drones', 'war']);
const key = a => String(a || '').replace(/^fly:/, '');
export const mapActionIcon = action => ICONS[key(action)] || ICONS.manage;
export const isHostileAction = action => HOSTILE.has(key(action));
export const MAP_ACTIONS = Object.freeze(Object.keys(ICONS));
/** One button: plate, line drawing and its name. */
export function mapActionButton(action, label, disabled, esc, why = '') {
  return `<button type="button" class="ma-btn${isHostileAction(action) ? ' ma-hostile' : ''}" data-mc="${esc(action)}" aria-label="${esc(label)}" title="${esc(disabled && why ? why : label)}" ${disabled ? 'disabled' : ''}><span class="ma-plate">${mapActionIcon(action)}</span><small>${esc(label)}</small></button>`;
}
