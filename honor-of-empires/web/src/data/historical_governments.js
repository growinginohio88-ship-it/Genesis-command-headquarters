/**
 * How the states of each historical start were ruled on the opening date, where that differs from the usual form of
 * the age or from the roster (whose Germany, Russia, China or Turkey may describe a later regime of the same era).
 * Keys are government ids of rules.js; realms are named by roster id, or by the last part of `realm_<era>_<name>`.
 */
const TABLE = {
  iron: {
    monarchy: 'pergamon pontus cappadocia bithynia odrysian_thrace caucasian_iberia caucasian_albania atropatene meroe numidia mauretania saba characene gojoseon minyue dian illyria',
    despotic_empire: 'seleucid_empire nanyue greco_bactria satavahana',
    tribal_horde: 'yuezhi kangju massagetae',
    republic: 'massalia',
    city_state: 'tarim_kingdoms',
    theocracy: 'teotihuacan',
  },
  medieval: {
    republic: 'republic_of_pisa',
    theocracy: 'abbasid_caliphate papal_states livonian_order phagmodru_tibet',
    despotic_empire: 'jin_dynasty khwarazmian_empire ghurid_sultanate western_xia dali_kingdom qara_khitai gao tarascans',
    tribal_horde: 'cuman_confederation',
    city_state: 'srivijaya sultanate_of_mogadishu hausa_kingdoms ife mayapa_n k_iche_maya mixtec_kingdoms',
    chiefdom: 'old_prussians estonians kingdom_of_cusco cahokia ancestral_puebloans',
  },
  renaissance: {
    republic: 'republic_of_venice republic_of_genoa swiss_confederacy',
    theocracy: 'papal_states archbishopric_of_cologne',
    feudal_monarchy: 'electorate_of_saxony palatinate hesse duchy_of_lorraine transylvania wallachia moldavia kingdom_of_kartli shamkhalate ethiopian_empire kingdom_of_kongo nguye_n_lords',
    tribal_horde: 'crimean_khanate don_cossacks nogai_horde kazakh_khanate oirat_confederation khalkha_mongols chahar_mongols',
    city_state: 'swahili_city_states hausa_kingdoms',
    chiefdom: 'luba maguindanao',
  },
  industrial: {
    absolute_monarchy: 'nat_industrial_151 kingdom_of_siam konbaung_burma nguye_n_vietnam bhutan emirate_of_afghanistan emirate_of_bukhara khanate_of_khiva johor brunei sultanate_of_sulu aceh_sultanate beylik_of_tunis ethiopian_empire sokoto_caliphate bornu wadai darfur toucouleur_empire ashanti sultanate_of_zanzibar merina_kingdom sultanate_of_oman qatar hadhramaut',
    chiefdom: 'luba lunda',
    democratic_republic: 'bolivia paraguay uruguay ecuador united_states_of_colombia venezuela guatemala honduras nicaragua costa_rica liberia south_african_republic orange_free_state',
  },
  modern: {
    constitutional_monarchy: 'nat_modern_183 denmark belgium luxembourg jordan malaysia cambodia new_zealand papua_new_guinea solomon_islands jamaica the_bahamas',
    absolute_monarchy: 'oman qatar kuwait bhutan',
    vanguard_state: 'laos turkmenistan eritrea',
    military_junta: 'sudan ivory_coast dr_congo somalia',
    theocracy: 'afghanistan',
  },
};
/** By the name shown on that date, because roster ids of these are shared with other centuries. */
const BY_NAME = {
  industrial: { 'German Empire': 'constitutional_monarchy', 'Ottoman Empire': 'absolute_monarchy', 'Qing Empire': 'absolute_monarchy', 'Empire of Japan': 'absolute_monarchy', Joseon: 'absolute_monarchy',
    'Kingdom of Portugal': 'constitutional_monarchy', 'Khedivate of Egypt': 'absolute_monarchy', 'Kingdom of Nepal': 'absolute_monarchy', 'Sultanate of Morocco': 'absolute_monarchy', 'Grand Duchy of Finland': 'constitutional_monarchy' },
  modern: { 'Kingdom of Nepal': 'constitutional_monarchy', 'Islamic Republic of Pakistan': 'military_junta' },
};
const LOOKUP = new Map(Object.entries(TABLE).flatMap(([era, forms]) => Object.entries(forms).flatMap(([form, names]) => names.split(' ').map(n => [/^nat_/.test(n) ? n : `realm_${era}_${n}`, form]))));
export const historicalGovernment = (era, id, name) => BY_NAME[era]?.[name] || LOOKUP.get(id) || null;
export const HISTORICAL_GOVERNMENT_IDS = Object.freeze([...LOOKUP.keys()]);
export const HISTORICAL_GOVERNMENT_NAMES = Object.freeze(BY_NAME);
