/**
 * The War for the Isles: the tutorial campaign. The British Isles in 1300, between the wars of Edward I and William Wallace's Scotland.
 * Borders are drawn at the scale of the 55 provinces of isles_map.js. R and M rows follow historical_realms.js.
 */
const R = (id, cap, land, power, o = {}) => ({ roster: id, cap: String(cap), land, power, ...o });
const M = (name, cap, land, power, o = {}) => ({ name, cap: String(cap), land, power, ...o });

const COAST = 'Coastal People', HILL = 'Mountain People', WOOD = 'Woodland People';
const ENGLAND = 'nat_medieval_116';
export const ISLES_ERA = Object.freeze({ year: 1300, label: 'in 1300', realms: [
  // Edward I also holds Edinburgh and Berwick, taken in 1296
  R(ENGLAND, 5013, '5001|5002|5003|5004|5005|5006|5007|5008|5009|5010|5012|5013|5014|5015|5016|5017|5018|5019|5020|5021|5030|5031', 4, { as: 'Kingdom of England', city: 'London' }),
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
/** People in millions, about 1300. */
export const ISLES_POPULATION = { 'Kingdom of England': 4.2, 'Kingdom of Scotland': 0.9, 'Principality of Wales': 0.15, 'Marcher Lordships': 0.4, 'Kingdom of Man': 0.015, 'Lordship of the Isles': 0.12, 'Earldom of Orkney': 0.03,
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
  { id: 'nat_medieval_094', name: 'Kingdom of Scotland', leader: 'Sir William Wallace', flag: true, level: 'RECOMMENDED', text: 'Edward I holds Edinburgh and Berwick. Rebuild the army, take them back, then carry the war south.' },
  { id: ENGLAND, name: 'Kingdom of England', leader: 'King Edward I', level: 'STRONGEST START', text: 'The richest crown of the Isles, with Wales, Man and much of Ireland already bound to it. Finish what Edward began.' },
  { id: 'realm_medieval_lordship_of_the_isles', name: 'Lordship of the Isles', leader: 'Clan Donald', level: 'HARD', text: 'Island chiefs with ships and hills to hide in. Strike along the coast and choose your wars with care.' },
  { id: 'realm_medieval_kingdom_of_connacht', name: 'Kingdom of Connacht', leader: 'The O’Connors', level: 'HARD', text: 'Two provinces and an old royal name. Unite Ireland first, then cross the water.' },
];
/** What the choice of rivals gives the player, on top of the usual difficulty. Shown on the tutorial page. */
export const ISLES_SUPPORT = { Story: { goldPct: 60, manpowerPct: 50, attackPct: 15, defensePct: 15, stability: 8 }, Classic: { goldPct: 25, manpowerPct: 20, stability: 4 } };
/** Years of truce after a peace: short, on a small map with a war to win. */
export const ISLES_TRUCE = 5;
/** Homage costs a beaten rival less than elsewhere: small kings knelt sooner, and one way to win is to have them all kneel. */
export const ISLES_HOMAGE = 0.65;
/** Who ruled in 1300, their age, and the heirs who stood nearest. */
export const ISLES_RULERS = {
  'Kingdom of England': ['Edward I', 61, 'Edward of Caernarfon', 16, 'Thomas of Brotherton', 1], 'Kingdom of Scotland': ['John Balliol', 51, 'Edward Balliol', 17, 'Henry Balliol', 14],
  'Principality of Wales': ['Gruffydd Llwyd', 40, 'Ieuan ap Gruffydd', 16, 'Maredudd ap Gruffydd', 12], 'Marcher Lordships': ['Humphrey de Bohun', 24, 'Edmund Mortimer', 40, 'Roger Mortimer', 13],
  'Kingdom of Man': ['Antony Bek', 55, 'Henry de Beaumont', 21, 'William de Montacute', 15], 'Lordship of the Isles': ['Alexander Og MacDonald', 45, 'Angus Og MacDonald', 30, 'John MacDonald', 12],
  'Earldom of Orkney': ['Jon Magnusson', 41, 'Magnus Jonsson', 10, 'Harald Magnusson', 20], 'Lordship of Ireland': ['John Wogan', 45, 'Theobald Butler', 31, 'Edmund Butler', 30], 'Earldom of Ulster': ['Richard de Burgh', 41, 'John de Burgh', 14, 'Edmond de Burgh', 9],
  'Tír Eoghain': ['Domhnall O Neill', 40, 'Aodh O Neill', 14, 'Brian O Neill', 10], 'Tír Chonaill': ['Aodh O Domhnaill', 45, 'Conchobar O Domhnaill', 18, 'Niall O Domhnaill', 13], 'Kingdom of Connacht': ['Aodh O Conchobair', 45, 'Feidhlim O Conchobair', 10, 'Cathal O Conchobair', 24],
  'Kingdom of Thomond': ['Toirdhealbhach O Briain', 50, 'Donnchadh O Briain', 22, 'Muircheartach O Briain', 18], 'Kingdom of Desmond': ['Domhnall Mac Carthaigh', 60, 'Domhnall Og Mac Carthaigh', 32, 'Diarmait Mac Carthaigh', 28],
};
/** Historical captains who already serve when the campaign opens. */
export const ISLES_CAPTAINS = { nat_medieval_094: ['William Wallace', 'Robert the Bruce'] };
