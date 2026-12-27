/**
 * Which painting suits whose people (CEO, 27 Dec 2026: no portrait of the wrong culture).
 * The paintings were delivered in six groups by LANDSCAPE (woodland, desert…), and each group shows people from all over
 * the world. Every one of the 1,296 invented faces was looked at and marked once, by hand, for casting:
 *   E Europe · M Mediterranean, Middle East and North Africa · S South Asia · A East and Southeast Asia ·
 *   K Africa south of the Sahara · B the Americas, the Pacific and other brown-skinned peoples · X weathered reliefs that suit many
 * One letter a painting: men 01-22, a space, women 01-05.
 */
export const PORTRAIT_LOOK = Object.freeze({
  ancient: { woodland: 'XXXXXXXXXXXEXXXXAMEKBM XXXXM', mountain: 'XXXXXXEXXXXEXXXXBEKAKK XXXXB', plains: 'XXXXXXXXXXEXXXXXKBBBBK XXXXM', coastal: 'XBBEMXXXXXEEXXXXBBKEMB XXXXK', desert: 'XXXXMXXXXXEXXXXXAMEMEM XXXXM', arctic: 'XXXXXXEXXXXXXXXXMEKAME XXXXA' },
  bronze: { woodland: 'MBBMBKESBEKEBEEMMMKEMM MBEMK', mountain: 'EMABMKKMMEBMMKBMAAEEEM SMMMM', plains: 'AMMEMBEMMMMEMEESMMKAAM MSKMM', coastal: 'MMMEMKEMKMMKKBEBKSMKMM MMKMB', desert: 'KMMMMMMMKMMMMMMMMMKMKM MKSKS', arctic: 'EEKMEAEMKBKMMMEBBAMMEB BKEBM' },
  iron: { woodland: 'BEEEEMMKEEEEEEEEKSEKAE EEEEM', mountain: 'EEMEMMMEMMEMEEEEMAKEKE EEEEB', plains: 'EEEMEEMMBMAMEEEEAEEMEK EEEES', coastal: 'BEMMMEMMEMMMEEEEMEKMMM MEMEB', desert: 'MMMMMMMMMMMMMMMMKSMSMM MMMMM', arctic: 'EEEEEEEEEEEEEEEEBAKBBE EEEEB' },
  medieval: { woodland: 'EMEMEEMEEMEEEEEEEEKMBE EEMEE', mountain: 'MEMMMEMEEMEBEEEEKSMBEM MSEEE', plains: 'MEBEMEMEEAEMEEEESABSSE BESEK', coastal: 'BEEAMEMEEMEMEEEEAEEKBS AMEEB', desert: 'MMMMSMMMMMMSMMMMMMKBKS MMMMM', arctic: 'EEAEEEMEEMEBEEEEKBEMBK EEEEB' },
  renaissance: { woodland: 'BKEMKAEKKEKKEEEEAMEKKM EEMKM', mountain: 'AEEEEKMEEEMMEEEEMEKAKK KMEEA', plains: 'KEEMEEBEEKMEKEMKKMMSMK KMMKE', coastal: 'EKEEEKEEMMEEEBKEMAKEMM MKEBK', desert: 'MKBMKSKMMKMMMMMSAMEMEM EMEBS', arctic: 'EEEKEMEEKMEMEEEEEEKEEE KKMEE' },
  industrial: { woodland: 'EEBBEMMMEEMEEEBESSKEMA KBEKK', mountain: 'KMEEKMEEKMKEMEKEAEEEEM EKKKS', plains: 'BMBMMKMKEEKMKEEEMEKAAE KMBEE', coastal: 'BMAEKEKMEEBKEEMEKSMKAE EKEEM', desert: 'MMMMMSMMMKMKMMSMSAKEKA EKKKK', arctic: 'EEEKEBBEEKMEMEEEMEEMEK EKEEB' },
  modern: { woodland: 'KKMBEKKMMBEKEEKMKSEKAE KEEEM', mountain: 'MKKBEEMEKEMKEEMEMAKEKA KMEEK', plains: 'ABEEKKKAMEEKESSMAMEMEK MBKBK', coastal: 'KKKBBMEKBKEKEEKBMEMMME KEKBA', desert: 'KMMMMKKMMMKKMMKMKMMBMM MKBBM', arctic: 'KMMKBMAEAAKEEKKEMAKKSE MBBEK' },
  future: { woodland: 'MKAKEMMKEMMMMKEEMEKMME KEBEM', mountain: 'MBMKEEKMKMBEEEMMKSMBME KMMKM', plains: 'MEBEEMKMKMMEMEKMSBKKBM KMEEK', coastal: 'MBKEKKKKMBKMEEKEAAEKKK KKBEB', desert: 'KKMMKKEMKMKEMKMMMEKAKK MKMKA', arctic: 'MKMEEBMKKEEMKMKEKBMMAK KBEEM' },
});
/** The look of one painting (portrait_manifest.js id, such as gp_modern_plains_m10). */
export function lookOf(id) {
  const m = /^gp_([a-z]+)_([a-z]+)_([mf])(\d\d)$/.exec(id || ''); if (!m) return null;
  return PORTRAIT_LOOK[m[1]]?.[m[2]]?.[(m[3] === 'f' ? 22 : -1) + Number(m[4])] ?? null;
}
/** Casting for each people: the first letters are preferred. Keys are the name lists of nation_names.js … */
const PEOPLE = {
  english: 'E', scottish: 'E', irish: 'E', welsh: 'E', norse_isles: 'E', french: 'E', german: 'E', dutch: 'E', nordic: 'E', icelandic: 'E', polish: 'E', czech: 'E', hungarian: 'E', russian: 'E', ukrainian: 'E', baltic: 'E', finnic: 'E',
  romanian: 'EM', south_slavic: 'EM', albanian: 'EM', italian: 'EM', spanish: 'EM', portuguese: 'EM', greek: 'EM', hebrew: 'EM', georgian: 'EM', armenian: 'M', turkish: 'M', arabic: 'M', maghrebi: 'M', persian: 'M', turkic: 'AM', mongol: 'A',
  south_asian_muslim: 'SM', indian: 'SB', sinhala: 'SB', himalayan: 'AS', burmese: 'AS', japanese: 'A', korean: 'A', vietnamese: 'A', thai: 'AB', malay: 'AB', filipino: 'AB',
  west_african: 'K', east_african: 'K', southern_african: 'K', ethiopian: 'K', malagasy: 'KB', caribbean: 'K', haitian: 'K', american_us: 'EKBMSA', canadian: 'EKSAM', latin: 'EMB', brazilian: 'EMBK', south_african: 'KE',
  // … and the older culture lists
  nile: 'MB', mesopotamian: 'M', levantine: 'M', anatolian: 'M', aegean: 'ME', italic: 'EM', iberian: 'EM', berber: 'M', celtic: 'E', germanic: 'E', balkan: 'EM', steppe: 'AM', iranian: 'M', indic: 'SB', sinitic: 'A', east_asian: 'A', austronesian: 'AB', bantu: 'K',
  mesoamerican: 'B', andean: 'B', american: 'B', arctic: 'AB', oceanian: 'BK',
};
const DESERT_DRESS = new Set(['arabic', 'maghrebi', 'persian', 'turkic', 'turkish', 'south_asian_muslim', 'nile', 'mesopotamian', 'levantine', 'berber', 'iranian', 'west_african', 'east_african', 'ethiopian', 'indic', 'indian', 'anatolian']);
const FUR_DRESS = new Set(['nordic', 'icelandic', 'finnic', 'russian', 'ukrainian', 'baltic', 'polish', 'arctic', 'mongol', 'turkic', 'himalayan', 'steppe', 'germanic', 'canadian', 'norse_isles', 'scottish']);
export const looksOf = (people) => PEOPLE[people] || null;
/** Does this people wear what the paintings of a landscape show? */
export const dressSuits = (people, group) => group === 'desert' ? DESERT_DRESS.has(people) : group === 'arctic' ? FUR_DRESS.has(people) : true;
/** What a people is called on the pages of the game. */
export const PEOPLE_LABEL = { english: 'English', scottish: 'Scottish', irish: 'Irish', welsh: 'Welsh', norse_isles: 'Norse', french: 'French', german: 'German', dutch: 'Dutch', nordic: 'Nordic', icelandic: 'Icelandic', polish: 'Polish', czech: 'Czech and Slovak', hungarian: 'Hungarian', russian: 'Russian', ukrainian: 'Ukrainian', baltic: 'Baltic', finnic: 'Finnic', romanian: 'Romanian', south_slavic: 'South Slavic', albanian: 'Albanian', italian: 'Italian', spanish: 'Spanish', portuguese: 'Portuguese', greek: 'Greek', hebrew: 'Hebrew', georgian: 'Georgian', armenian: 'Armenian', turkish: 'Turkish', arabic: 'Arab', maghrebi: 'Maghrebi', persian: 'Persian', turkic: 'Turkic', mongol: 'Mongol', south_asian_muslim: 'South Asian', indian: 'Indian', sinhala: 'Sinhalese', himalayan: 'Himalayan', burmese: 'Burmese', japanese: 'Japanese', korean: 'Korean', vietnamese: 'Vietnamese', thai: 'Tai and Khmer', malay: 'Malay', filipino: 'Filipino', west_african: 'West African', east_african: 'East African', southern_african: 'Southern African', ethiopian: 'Ethiopian', malagasy: 'Malagasy', caribbean: 'Caribbean', haitian: 'Haitian', american_us: 'American', canadian: 'Canadian', latin: 'Latin American', brazilian: 'Brazilian', south_african: 'South African' };
