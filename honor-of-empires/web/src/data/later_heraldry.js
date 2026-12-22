/**
 * Painted flags and shields of the later ages (Bronze to Future), delivered by nation id:
 *   assets/flags/<era>/<nation id>.webp and assets/emblems/<era>/<nation id>.webp
 * Ancient nations keep their own tables in art_asset_paths.js. A nation without a painting here keeps the exact
 * vector flag of its time, or the heraldic generator.
 *
 * Not used on purpose:
 *  - the flags and shields of Saudi Arabia and the Hejaz: the painting shows scrambled lines where the real flag
 *    carries a religious text;
 *  - the shield of the Russian Empire: it shows a hammer and sickle, which is wrong for the 1871 start.
 */
const span = (prefix, from, to) => Array.from({ length: to - from + 1 }, (_, i) => prefix + String(from + i).padStart(3, '0'));
const offshoot = (...n) => n.map(i => 'offshoot_' + String(i).padStart(3, '0'));
const LATER = [
  ...span('nat_bronze_', 31, 60).map(id => ['bronze', id]),
  ...span('nat_iron_', 61, 90).map(id => ['iron', id]),
  ...[...span('nat_medieval_', 91, 120), ...offshoot(1, 2, 3, 4, 10, 11, 12)].map(id => ['medieval', id]),
  ...[...span('nat_renaissance_', 121, 150), ...offshoot(5, 6, 7, 8, 13, 15)].map(id => ['renaissance', id]),
  ...span('nat_future_', 211, 240).map(id => ['future', id]),
];
const table = (kind, rows) => Object.freeze(Object.fromEntries(rows.map(([era, id]) => [id, `${kind}/${era}/${id}.webp`])));
const ONLY_SHIELDS = [
  ...[...span('nat_industrial_', 152, 180), ...offshoot(9, 14)].map(id => ['industrial', id]),
  ...span('nat_modern_', 181, 210).map(id => ['modern', id]),
].filter(([, id]) => !['nat_industrial_168', 'nat_modern_197'].includes(id));

export const LATER_FLAG_PATH_BY_NATION_ID = table('flags', [...LATER, ['industrial', 'nat_industrial_169'], ['industrial', 'nat_industrial_170']]);
export const LATER_EMBLEM_PATH_BY_NATION_ID = table('emblems', [...LATER, ...ONLY_SHIELDS]);
