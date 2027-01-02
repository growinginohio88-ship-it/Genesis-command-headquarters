/**
 * The War for the Isles: the tutorial campaign. The British Isles in 1297: Wallace rises in Scotland, and Edward I's own earls refuse to follow him.
 * Borders are drawn at the scale of the 55 provinces of isles_map.js. R and M rows follow historical_realms.js.
 */
const R = (id, cap, land, power, o = {}) => ({ roster: id, cap: String(cap), land, power, ...o });
const M = (name, cap, land, power, o = {}) => ({ name, cap: String(cap), land, power, ...o });

const COAST = 'Coastal People', HILL = 'Mountain People', WOOD = 'Woodland People';
const ENGLAND = 'nat_medieval_116';
export const ISLES_ERA = Object.freeze({ year: 1297, label: 'in 1297', realms: [
  // Edward I also holds Edinburgh and Berwick, taken in 1296
  R(ENGLAND, 5013, '5001|5008|5009|5010|5012|5013|5014|5015|5016|5017|5018|5019|5020|5021|5030|5031', 4, { as: 'Kingdom of England', city: 'London' }),
  // The quarrel of 1297 come to blows: the northern earls hold the land between London and the Scottish war (CEO, 2 January 2027)
  M('House of Lancaster', 5003, '5002|5003|5004|5005|5006|5007', 3, { war: ENGLAND, city: 'York', people: WOOD, color: '#8f2f3a' }),
  R('nat_medieval_094', 5037, '5032|5033|5034|5035|5036|5037|5038|5039|5040|5042|5043', 3, { as: 'Kingdom of Scotland', city: 'Perth', people: HILL }),
  M('Principality of Wales', 5024, '5024|5027', 1, { of: ENGLAND, city: 'Caernarfon', people: HILL, color: '#4b8a4f' }),
  M('Marcher Lordships', 5022, '5022|5025|5029', 2, { of: ENGLAND, city: 'Shrewsbury', people: WOOD, color: '#a8773a' }),
  M('Kingdom of Man', 5049, '5049', 1, { of: ENGLAND, city: 'Castletown', people: COAST, color: '#a83c3c' }),
  M('Lordship of the Isles', 5045, '5041|5044|5045|5046', 2, { city: 'Finlaggan', people: COAST, color: '#2f7f8c' }),
  M('Earldom of Orkney', 5047, '5047', 1, { city: 'Kirkwall', people: COAST, color: '#6d5aa6' }),
  M('Lordship of Ireland', 5056, '5055|5056|5057|5059', 2, { of: ENGLAND, city: 'Dublin', people: COAST, color: '#3f6fb0' }),
  M('Earldom of Ulster', 5050, '5050', 1, { of: ENGLAND, city: 'Carrickfergus', people: COAST, color: '#c4a23a' }),
  M('Tír Eoghain', 5051, '5051', 1, { city: 'Dungannon', people: WOOD, color: '#b5532f', rule: 'chiefdom' }),
  M('Tír Chonaill', 5052, '5052', 1, { city: 'Donegal', people: HILL, color: '#7c8f3a', rule: 'chiefdom' }),
  M('Kingdom of Connacht', 5053, '5053|5054', 2, { city: 'Galway', people: WOOD, color: '#1f8a6a' }),
  M('Kingdom of Thomond', 5058, '5058', 1, { city: 'Limerick', people: WOOD, color: '#94618e', rule: 'chiefdom' }),
  M('Kingdom of Desmond', 5060, '5060', 1, { city: 'Killarney', people: HILL, color: '#c47a63', rule: 'chiefdom' }),
] });
/** People in millions, about 1297. */
export const ISLES_POPULATION = { 'Kingdom of England': 3.0, 'House of Lancaster': 1.2, 'Kingdom of Scotland': 0.9, 'Principality of Wales': 0.15, 'Marcher Lordships': 0.4, 'Kingdom of Man': 0.015, 'Lordship of the Isles': 0.12, 'Earldom of Orkney': 0.03,
  'Lordship of Ireland': 0.7, 'Earldom of Ulster': 0.1, 'Tír Eoghain': 0.12, 'Tír Chonaill': 0.08, 'Kingdom of Connacht': 0.25, 'Kingdom of Thomond': 0.12, 'Kingdom of Desmond': 0.12 };
export const ISLES_WONDERS = { stonehenge: { tid: '5017', from: -2500 } };
export const ISLES_LANDMARKS = [
  { id: 'giants_causeway', type: 'ancient_ruins', name: "Giant's Causeway", tid: '5050', la: 55.12, lo: -6.45, text: 'Forty thousand columns of basalt stepping into the sea; in legend, the road Finn McCool built to Scotland.' },
  { id: 'ben_nevis', type: 'sacred_mountain_peak', name: 'Ben Nevis', tid: '5041', la: 56.80, lo: -4.85, text: 'The highest mountain of the Isles, 1,345 m, its summit in cloud most days of the year.' },
  { id: 'sherwood', type: 'giant_tree_grove', name: 'Sherwood Forest', tid: '5006', la: 53.15, lo: -1.10, text: 'The royal hunting forest of Nottingham, and in the ballads the home of Robin Hood.' },
  { id: 'bath_springs', type: 'geothermal_hot_springs', name: 'Hot Springs of Bath', tid: '5019', la: 51.36, lo: -2.40, text: 'Hot springs bathed in since the Romans built their temple here.' },
];
/** Share of all provinces that wins the campaign outright. */
export const ISLES_GOAL = 0.75;
export const ISLES_TITLE = 'The War for the Isles';
/** Nations offered on the tutorial page, first the one the guide is written for. */
export const ISLES_CHOICES = [
  { id: 'nat_medieval_094', name: 'Kingdom of Scotland', leader: 'Sir William Wallace', flag: true, level: 'RECOMMENDED', text: 'The sheriff says you may not marry, and Edward I holds Edinburgh. Raise the spears, win at Stirling Bridge, then carry the war south.' },
  { id: ENGLAND, name: 'Kingdom of England', leader: 'King Edward I', level: 'STRONGEST START', text: 'The richest crown of the Isles, and half of it will not obey. Win the war with your own earls first, then finish what Edward began.' },
  { id: 'realm_medieval_principality_of_wales', name: 'Principality of Wales', leader: 'Gruffydd Llwyd', level: 'STANDARD', text: 'Light the beacons, win over Powys with a song, and bring all of Wales under one banner. Then return Edward’s visits.' },
  { id: 'realm_medieval_lordship_of_the_isles', name: 'Lordship of the Isles', leader: 'Clan Donald', level: 'HARD', text: 'Island chiefs with ships and hills to hide in. Strike along the coast and choose your wars with care.' },
  { id: 'realm_medieval_kingdom_of_connacht', name: 'Kingdom of Connacht', leader: 'The O’Connors', level: 'STANDARD', text: 'Steal a bull, hire the gallowglass, and five kings of Ireland will stand behind one harp. Then Dublin, and the water beyond.' },
];
/** What the choice of rivals gives the player, on top of the usual difficulty. Shown on the tutorial page. */
export const ISLES_SUPPORT = { Story: { goldPct: 150, manpowerPct: 60, attackPct: 30, defensePct: 25, stability: 8 }, Classic: { goldPct: 80, manpowerPct: 30, attackPct: 12, defensePct: 10, stability: 4 } };
/** Years of truce after a peace: short, on a small map with a war to win. */
export const ISLES_TRUCE = 5;
/** The whole war is meant to be won inside fifty turns: every realm earns, learns and grows faster than on the great map. */
export const ISLES_PACE = { goldPct: 110, researchPct: 90, manpowerPct: 25, integration: 3 };
/** Until the quarrel of its earls is settled, or this turn is reached, England starts no other war of its own will.
 *  Neither side is ever cut below `keeps` provinces by the other, so the player always meets a divided England. */
export const ISLES_CIVIL_WAR = { realms: ['Kingdom of England', 'House of Lancaster'], until: 14, keeps: 7 };
/** What homage costs, against the great map: a small king kneels sooner, a crown with half an island does not kneel until it is truly beaten. */
export const islesHomage = lands => 0.65 + 0.35 * Math.max(0, lands - 2);
/** Who ruled in 1297, their age, and the heirs who stood nearest. */
export const ISLES_RULERS = {
  'Kingdom of England': ['Edward I', 58, 'Edward of Caernarfon', 13, 'Edmund of Cornwall', 47], 'Kingdom of Scotland': ['John Balliol', 48, 'Edward Balliol', 14, 'Henry Balliol', 11],
  'Principality of Wales': ['Gruffydd Llwyd', 37, 'Ieuan ap Gruffydd', 13, 'Maredudd ap Gruffydd', 9], 'Marcher Lordships': ['Humphrey de Bohun', 21, 'Edmund Mortimer', 37, 'Roger Mortimer', 10],
  'House of Lancaster': ['Thomas of Lancaster', 19, 'Henry of Lancaster', 16, 'Roger Bigod', 52],
  'Kingdom of Man': ['Antony Bek', 52, 'Henry de Beaumont', 18, 'William de Montacute', 12], 'Lordship of the Isles': ['Alexander Og MacDonald', 42, 'Angus Og MacDonald', 27, 'John MacDonald', 9],
  'Earldom of Orkney': ['Jon Magnusson', 38, 'Magnus Jonsson', 7, 'Harald Magnusson', 17], 'Lordship of Ireland': ['John Wogan', 42, 'Theobald Butler', 28, 'Edmund Butler', 27], 'Earldom of Ulster': ['Richard de Burgh', 38, 'John de Burgh', 11, 'Edmond de Burgh', 6],
  'Tír Eoghain': ['Domhnall O Neill', 37, 'Aodh O Neill', 11, 'Brian O Neill', 7], 'Tír Chonaill': ['Aodh O Domhnaill', 42, 'Conchobar O Domhnaill', 15, 'Niall O Domhnaill', 10], 'Kingdom of Connacht': ['Aodh O Conchobair', 42, 'Feidhlim O Conchobair', 7, 'Cathal O Conchobair', 21],
  'Kingdom of Thomond': ['Toirdhealbhach O Briain', 47, 'Donnchadh O Briain', 19, 'Muircheartach O Briain', 15], 'Kingdom of Desmond': ['Domhnall Mac Carthaigh', 57, 'Domhnall Og Mac Carthaigh', 29, 'Diarmait Mac Carthaigh', 25],
};
/** Historical captains who already serve when the campaign opens. */
export const ISLES_CAPTAINS = { nat_medieval_094: ['William Wallace', 'Robert the Bruce'] };
/** Real people who take the ordinary seats of the first court: realm, then the talent each of them is known for. */
export const ISLES_COURT = { nat_medieval_094: { administrator: 'John Comyn', cleric: 'William Lamberton', defender: 'Edward Bruce' }, [ENGLAND]: { defender: 'Aymer de Valence' } };
