/**
 * Culture-appropriate hero banners (UI polish V6, approved item 2).
 * Faith and Great People pages pick art that matches the player's art culture
 * and era band, using art already in the game. When no culture match exists,
 * the era banner is kept.
 */
const ERA_BAND = { ancient: 0, bronze: 0, iron: 0, medieval: 1, renaissance: 1, industrial: 2, world_wars: 2, modern: 2, future: 3 };
const C = n => 'culture/' + n;          // cropped strips in assets/phase102/culture
const H = (era, k) => 'heroes/' + era + '/' + k; // existing era banners reused across eras
// culture → [early (ancient–iron), middle (medieval–renaissance), late (industrial–modern)]
const FAITH = {
  greco_roman: [C('temple_of_artemis'), C('hagia_sophia'), H('industrial', 'faith')],
  european: [C('stonehenge'), C('cathedral_masons'), H('industrial', 'faith')],
  nordic: [C('nordic_thing'), C('cathedral_masons'), H('industrial', 'faith')],
  slavic: [C('sacred_grove'), H('industrial', 'faith'), H('industrial', 'faith')],
  middle_eastern: [C('great_pyramid'), C('house_of_wisdom'), C('house_of_wisdom')],
  east_asian: [C('porcelain_tower'), H('medieval', 'faith'), H('modern', 'faith')],
  south_asian: [H('iron', 'faith'), H('iron', 'faith'), H('iron', 'faith')],
  mesoamerican: [C('mesoamerican_calendar'), C('mesoamerican_calendar'), null],
  andean: [C('machu_picchu'), C('machu_picchu'), null],
};
const PEOPLE = {
  greco_roman: [C('philosopher_school'), C('great_library'), H('industrial', 'people')],
  european: [C('nordic_thing'), C('golden_patronage'), H('industrial', 'people')],
  nordic: [C('nordic_thing'), H('renaissance', 'people'), H('industrial', 'people')],
  slavic: [C('sacred_grove'), H('renaissance', 'people'), H('industrial', 'people')],
  middle_eastern: [C('great_library'), C('house_of_wisdom'), C('desert_caravanserai')],
  east_asian: [H('bronze', 'people'), C('east_asian_exam'), C('forbidden_palace')],
  sub_saharan: [H('ancient', 'people'), H('medieval', 'people'), H('modern', 'people')],
  steppe: [C('steppe_kurultai'), C('steppe_kurultai'), null],
  mesoamerican: [C('mesoamerican_calendar'), C('mesoamerican_calendar'), null],
  andean: [C('machu_picchu'), C('machu_picchu'), null],
};
const TABLE = { faith: FAITH, people: PEOPLE };

/** Asset path (relative to assets/phase102, no extension) for a culture banner, or null to keep the era banner. */
export function cultureBannerKey(kind, era, culture) {
  const band = ERA_BAND[era];
  if (band == null || band > 2) return null; // Future keeps its shared era art
  return TABLE[kind]?.[culture]?.[band] || null;
}
export const CULTURE_BANNER_KINDS = Object.keys(TABLE);
