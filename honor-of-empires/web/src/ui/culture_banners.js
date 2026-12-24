/**
 * Culture-appropriate hero banners (UI polish V6, approved item 2).
 * Faith and Great People pages pick art that matches the player's art culture
 * and era band, using art already in the game. When no culture match exists,
 * the era banner is kept.
 */
const ERA_BAND = { ancient: 0, bronze: 0, iron: 0, medieval: 1, renaissance: 1, industrial: 2, world_wars: 2, modern: 2, future: 3 };
const C = n => 'culture/' + n;          // cropped strips in assets/phase102/culture
// Eleven cultures have a painted strip for each page and age: culture/<culture>_<page>_<early|middle|late>.
// Rome and Greece keep the three landmark scenes chosen for them earlier.
const BANDS = ['early', 'middle', 'late'];
const PAINTED = ['andean', 'east_asian', 'european', 'greco_roman', 'mesoamerican', 'middle_eastern', 'nordic', 'slavic', 'south_asian', 'steppe', 'sub_saharan'];
const paint = (page, own = {}) => Object.fromEntries(PAINTED.map(c => [c, BANDS.map((b, i) => own[c]?.[i] || C(`${c}_${page}_${b}`))]));
const FAITH = paint('faith', { greco_roman: [C('temple_of_artemis'), C('hagia_sophia')] });
const PEOPLE = paint('people', { greco_roman: [C('philosopher_school')] });
const TABLE = { faith: FAITH, people: PEOPLE };
// The 'late' strips show the 19th century. In the Modern Era the people of a nation meet in a room of their own time.
const MODERN_PEOPLE = { sub_saharan: 'heroes/modern/people', east_asian: 'heroes/modern/council-corporate_directorate', south_asian: 'heroes/modern/auto-realm', middle_eastern: 'heroes/modern/missions' };

/** Asset path (relative to assets/phase102, no extension) for a culture banner, or null to keep the era banner. */
export function cultureBannerKey(kind, era, culture) {
  const band = ERA_BAND[era];
  if (band == null || band > 2) return null; // Future keeps its shared era art
  if (era === 'modern' && kind === 'people' && culture && culture !== 'woodland') return MODERN_PEOPLE[culture] || 'heroes/modern/auto-research';
  return TABLE[kind]?.[culture]?.[band] || null;
}
export const CULTURE_BANNER_KINDS = Object.keys(TABLE);
