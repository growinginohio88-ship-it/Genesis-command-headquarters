/**
 * The military tile (27 Dec 2026): one raised counter for cards, battle scenes and the live field. The nation's color,
 * an ivory plate with the sign staffs draw on maps, three strokes for a regiment, a strength bar. It cracks as the
 * regiment loses men and breaks apart when nothing is left of it.
 */
const INK = '#21180d';
/** The signs, drawn inside the plate (0 0 36 22). */
const SIGN = {
  foot: '<path d="M0 0L36 22M0 22L36 0" stroke-width="2.3"/>',
  horse: '<path d="M0 22L36 0" stroke-width="2.6"/>',
  armor: '<rect x="7" y="5.500" width="22" height="11" rx="5.500" stroke-width="2.4"/>',
  guns: '<circle cx="18" cy="11" r="4.600" fill="#21180d" stroke="none"/><path d="M18 1.500V4.500M18 17.500V20.500" stroke-width="2"/>',
  shot: '<path d="M12 2.500Q23 11 12 19.500" stroke-width="2.2"/><path d="M12 2.500V19.500" stroke-width=".9"/><path d="M8 11H28M24.200 7.800L28.600 11L24.200 14.200" stroke-width="1.8"/>',
  gunship: '<path d="M18 11L6 5.500V16.500L18 11L30 5.500V16.500Z" fill="#21180d" stroke-width="1.4"/>',
  ship: '<path d="M18 5.200V18.800M12.500 8.200H23.500M9.500 12.800Q11 18.800 18 18.900Q25 18.800 26.500 12.800" stroke-width="2.1"/><circle cx="18" cy="3.600" r="1.900" stroke-width="1.5"/>',
};
const GUNPOWDER = new Set(['renaissance', 'industrial', 'modern', 'future']);
/** The sign for one unit: a bow only while men carried bows; riflemen are infantry, helicopters have their own. */
export const signOf = (kind, unit) => unit?.role === 'gunship' ? 'gunship' : kind === 'shot' && GUNPOWDER.has(unit?.era) ? 'foot' : kind;
/** What the armies of an age called the block: one word for one, one for many. The marks on the tile follow it. */
export const BODY = { ancient: ['warband', 'warbands'], bronze: ['warband', 'warbands'], iron: ['cohort', 'cohorts'], medieval: ['banner', 'banners'], renaissance: ['regiment', 'regiments'], industrial: ['division', 'divisions'], modern: ['division', 'divisions'], future: ['division', 'divisions'] };
const isDivision = era => BODY[era]?.[0] === 'division';
const CRACK = ['M40 2L36 10L41 16L35 23L38 31L33 39', 'M2 14L11 17L16 13L24 20L30 18L35 23L46 21L52 27L62 24', 'M20 39L23 31L19 25L24 20M46 21L49 12L45 7L48 2M36 10L27 6L25 2'];
/** damage: 0 whole, 1 to 3 more and more cracked. left: 0..1 strength, or null for no bar. */
export function tileInner(kind, color, { damage = 0, left = 1, count = 1, era = 'medieval' } = {}) {
  const bar = left == null ? '' : `<rect x="8" y="32" width="48" height="4.400" rx="2.200" fill="#0d0905" opacity=".72"/><rect x="8.700" y="32.700" width="${(46.6 * Math.max(0, Math.min(1, left))).toFixed(1)}" height="3" rx="1.500" fill="${left > .6 ? '#8fdc74' : left > .3 ? '#f3c552' : '#f0735a'}"/>`;
  return `<rect x="3" y="7" width="60" height="38" rx="6" fill="#000" opacity=".3"/><rect x="2" y="5" width="60" height="38" rx="6" fill="${color}"/><rect x="2" y="5" width="60" height="38" rx="6" fill="#000" opacity=".5"/>`
    + `<rect x="2" y="2" width="60" height="37.500" rx="6" fill="${color}"/><path d="M8 2H56A6 6 0 0 1 62 8V13Q32 18 2 13V8A6 6 0 0 1 8 2Z" fill="#fff" opacity=".17"/><path d="M2 27Q32 23 62 27V33.500A6 6 0 0 1 56 39.500H8A6 6 0 0 1 2 33.500Z" fill="#000" opacity=".17"/>`
    + `<rect x="2.600" y="2.600" width="58.800" height="36.300" rx="5.400" fill="none" stroke="#140d06" stroke-width="1.200"/><rect x="4.300" y="4.300" width="55.400" height="32.900" rx="4" fill="none" stroke="#ffe9b8" stroke-width=".9" opacity=".62"/>`
    + `<path d="${isDivision(era) ? 'M27.500 4.700L30.800 8M30.800 4.700L27.500 8M33.200 4.700L36.500 8M36.500 4.700L33.200 8' : 'M29 4.600V8M32 4.600V8M35 4.600V8'}" stroke="#fff3d4" stroke-width="1.500" stroke-linecap="round"/>`
    + `<rect x="13.400" y="8.900" width="37.200" height="21.600" rx="2" fill="#1b130a" opacity=".55"/><rect x="14" y="8.800" width="36" height="21" rx="1.600" fill="#f4ead0"/><path d="M14 10.400A1.600 1.600 0 0 1 15.600 8.800H48.400A1.600 1.600 0 0 1 50 10.400V11.600H14Z" fill="#9c8558" opacity=".4"/>`
    + `<svg x="14" y="8.800" width="36" height="21" viewBox="0 0 36 22" preserveAspectRatio="none" overflow="hidden" fill="none" stroke="${INK}" stroke-linecap="butt" stroke-linejoin="round">${SIGN[kind] || SIGN.foot}</svg><rect x="14" y="8.800" width="36" height="21" rx="1.600" fill="none" stroke="${INK}" stroke-width="1.100"/>`
    + bar + (count > 1 ? `<text x="57.600" y="22.500" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="9" fill="#fff6df" stroke="#1b1208" stroke-width="1.800" paint-order="stroke">${count}</text>` : '')
    + (damage ? CRACK.slice(0, damage).map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.300" opacity=".3" transform="translate(.7 .8)"/><path d="${d}" fill="none" stroke="#0f0a05" stroke-width="1.700" stroke-linejoin="bevel"/>`).join('') : '');
}
export const TILE_RATIO = 46 / 64;
/** Inline, centered on x, y. */
export const tileSvg = (kind, color, x, y, w, options) => `<svg x="${(x - w / 2).toFixed(1)}" y="${(y - w * TILE_RATIO / 2).toFixed(1)}" width="${w}" height="${(w * TILE_RATIO).toFixed(1)}" viewBox="0 0 64 46">${tileInner(kind, color, options)}</svg>`;
/** The same tile as a picture for a canvas. */
const pictures = new Map();
export function tileImage(kind, color, options) {
  const key = [kind, color, options.damage || 0, options.count || 1, isDivision(options.era)].join('|'); let img = pictures.get(key);
  if (!img) { if (pictures.size > 160) pictures.clear(); img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="184" viewBox="0 0 64 46">${tileInner(kind, color, { ...options, left: null })}</svg>`); pictures.set(key, img); }
  return img.complete && img.naturalWidth ? img : null;
}
/** Pieces of a broken tile, as shares of its face; together they are the whole tile. */
export const SHARDS = [[[0, 0], [.62, 0], [.56, .25], [.42, .3], [0, .34]], [[.62, 0], [1, 0], [1, .52], [.74, .46], [.56, .5], [.56, .25]], [[0, .34], [.42, .3], [.56, .25], [.56, .5], [.38, .44], [.25, .3], [.18, .56], [0, .52]], [[0, .52], [.18, .56], [.25, .3], [.38, .44], [.36, .68], [.31, 1], [0, 1]], [[.38, .44], [.56, .5], [.6, .68], [.52, 1], [.31, 1], [.36, .68]], [[.56, .5], [.74, .46], [1, .52], [1, 1], [.52, 1], [.6, .68]]];
