/**
 * The world of 1930 (CEO, 27 Dec 2026): the Modern Era opens between the wars, so that a player lives through the road to
 * the Second World War. The world of 2026 stays as a second opening of the same age (`startYear` 2026).
 *
 * Borders, names, rulers, people, economies, forces and friendships on 1 January 1930, as far as 814 territories allow.
 * All figures are rounded estimates from general history, meant for a fair relation between nations, not for citation.
 *
 * Known simplifications: one territory (671) holds both Lower Silesia, which was German, and Posen, which was Polish. It is
 * German here, so that Germany hangs together. The whole coast from Stettin to Danzig is Polish, so that East Prussia is cut
 * off as it was. Danzig is drawn with Poland, Vilnius with Lithuania, Istria and Rhodes with Italy. The Chinese
 * governors who obeyed Nanjing in name are shown as the Republic; Xinjiang and Tibet ruled themselves.
 */
export const INTERWAR = 'interwar', INTERWAR_YEAR = 1930;
const R = (id, cap, land, power, o = {}) => ({ roster: id, cap: String(cap), land, power, ...o });
const M = (name, cap, land, power = 1, o = {}) => ({ name, cap: String(cap), land, power, ...o });
const UK = 'nat_industrial_152', FR = 'nat_industrial_176', US = 'nat_modern_191', SU = 'nat_industrial_151';

export const INTERWAR_REALMS = { year: INTERWAR_YEAR, label: '1930', realms: [
  R(US, 1083, 'United States of America|Puerto Rico|Guam', 5, { city: 'Washington, D.C.', pop: 1.4 }),
  R('nat_add_063', 1333, 'Philippines', 1, { of: US, as: 'Philippine Islands', city: 'Manila', pop: 1.2 }),
  R(UK, 1275, 'England|Wales|Scotland|Northern Ireland|1039|Jamaica|The Bahamas|Guyana|Sri Lanka|Malaysia|Cyprus|Israel|Jordan|Kuwait|1204|1206|1394|1395|Sudan|S. Sudan|254|Kenya|Uganda|United Republic of Tanzania|Zambia|Malawi|Zimbabwe|Botswana|Nigeria|Ghana|Mauritius|Fiji|Solomon Islands|Vanuatu|Falkland Islands|South Georgia and the Islands', 5, { city: 'London', pop: 1.9 }),
  R('nat_industrial_169', 124, 'India|Pakistan|Bangladesh|Myanmar', 3, { of: UK, city: 'New Delhi', pop: 1.6 }),
  R('nat_industrial_154', 999, 'Canada|-1039', 3, { of: UK, city: 'Ottawa', pop: 0.6 }),
  R('nat_industrial_175', 1313, 'Australia|Papua New Guinea', 2, { of: UK, as: 'Commonwealth of Australia', city: 'Canberra', pop: 0.6 }),
  M('Dominion of New Zealand', 1385, 'New Zealand', 1, { of: UK, city: 'Wellington', people: 'Coastal People' }),
  R('nat_add_036', 386, 'South Africa|Namibia', 2, { of: UK, city: 'Pretoria' }),
  R('nat_industrial_167', 1197, 'Egypt', 2, { of: UK, as: 'Kingdom of Egypt', city: 'Cairo', pop: 1.2 }),
  M('Kingdom of Iraq', 1540, 'Iraq|-1548', 1, { of: UK, city: 'Baghdad', people: 'Desert People' }),
  R('nat_add_080', 640, 'Ireland', 1, { as: 'Irish Free State', city: 'Dublin' }),
  R(SU, 539, 'Russia|-427|363|369|374|375|360|Georgia|Armenia|Azerbaijan|Kazakhstan|Kyrgyzstan|Uzbekistan|Turkmenistan|Tajikistan', 4, { as: 'Soviet Union', city: 'Moscow', pop: 0.9 }),
  R('nat_add_040', 902, 'Mongolia', 1, { of: SU, as: "Mongolian People's Republic", city: 'Ulaanbaatar', pop: 0.3 }),
  R('nat_modern_192', 623, 'Germany|427|671', 4, { as: 'German Reich', city: 'Berlin', pop: 1.9 }),
  R(FR, 766, 'France|Algeria|Tunisia|Senegal|Mali|Niger|Burkina Faso|Guinea|Ivory Coast|Benin|Mauritania|Chad|Central African Republic|Republic of the Congo|Gabon|Cameroon|Madagascar|Djibouti|Syria|Lebanon|New Caledonia', 4, { city: 'Paris', pop: 1.7 }),
  M('French Indochina', 574, 'Vietnam|Laos|Cambodia', 1, { of: FR, city: 'Hanoi', people: 'Coastal People', pop: 1.2 }),
  R('nat_industrial_170', 607, '607', 1, { of: FR, as: 'Morocco', city: 'Rabat' }),
  R('nat_industrial_156', 1411, 'Italy|824|587|Libya|Eritrea|Somalia', 3, { city: 'Rome', pop: 1.5 }),
  R('nat_industrial_171', 1343, 'Japan|South Korea|North Korea|Taiwan|159|Federated States of Micronesia', 4, { city: 'Tokyo', pop: 1.9 }),
  R('nat_industrial_163', 178, 'China|-129|-130|-204|-135|-138|-159|-169|-208', 3, { as: 'Republic of China', city: 'Nanjing', pop: 1.6 }),
  R('nat_industrial_177', 208, '208', 1, { as: 'Chinese Communists', city: 'Ruijin' }),
  M('Xinjiang', 129, '129|130|204', 1, { city: 'Dihua', people: 'Desert People' }), M('Tibet', 138, '135|138', 1, { city: 'Lhasa', people: 'Mountain People' }),
  R('nat_industrial_164', 669, 'Poland|-671|364|365|359', 3, { as: 'Republic of Poland', city: 'Warsaw', pop: 1.2 }),
  M('Czechoslovakia', 558, 'Czech Republic|Slovakia', 2, { city: 'Prague', pop: 1.5, people: 'Mountain People' }),
  M('Kingdom of Yugoslavia', 776, 'Republic of Serbia|Bosnia and Herzegovina|827|North Macedonia', 2, { city: 'Belgrade', people: 'Mountain People' }),
  M('Kingdom of Romania', 890, 'Romania|Moldova|367', 2, { city: 'Bucharest', people: 'Plains People' }),
  M('Kingdom of Hungary', 637, 'Hungary', 1, { city: 'Budapest', people: 'Plains People' }), M('Republic of Austria', 665, 'Austria', 1, { city: 'Vienna', people: 'Mountain People' }),
  M('Kingdom of Bulgaria', 583, 'Bulgaria', 1, { city: 'Sofia', people: 'Mountain People' }), M('Kingdom of Albania', 828, 'Albania', 1, { city: 'Tirana', people: 'Mountain People' }),
  R('nat_add_062', 1503, 'Greece|-587', 2, { as: 'Hellenic Republic', city: 'Athens' }),
  R('nat_industrial_166', 603, 'Turkey', 2, { as: 'Republic of Turkey', city: 'Ankara' }),
  M('Estonia', 1381, 'Estonia', 1, { city: 'Tallinn' }), M('Latvia', 561, 'Latvia', 1, { city: 'Riga' }), M('Lithuania', 411, 'Lithuania', 1, { city: 'Kaunas' }),
  R('nat_modern_185', 572, 'Finland|Aland', 1, { city: 'Helsinki' }),
  R('nat_industrial_179', 567, 'Sweden', 2, { as: 'Kingdom of Sweden', city: 'Stockholm', pop: 1.2 }), R('nat_add_007', 563, 'Norway', 1, { as: 'Kingdom of Norway', city: 'Oslo' }),
  M('Kingdom of Denmark', 1495, 'Denmark|Greenland|Faroe Islands', 1, { city: 'Copenhagen', people: 'Coastal People' }), R('nat_add_008', 1353, 'Iceland', 1, { of: 'realm_interwar_kingdom_of_denmark', as: 'Kingdom of Iceland', city: 'Reykjavík' }),
  R('nat_industrial_174', 1369, 'Netherlands|Caribbean Netherlands|Suriname|Indonesia', 3, { city: 'Amsterdam', pop: 1.4 }),
  R('nat_add_035', 1480, 'Belgium|Democratic Republic of the Congo', 2, { city: 'Brussels', pop: 1.8 }), M('Luxembourg', 1487, 'Luxembourg', 1, { people: 'Woodland People' }),
  R('nat_industrial_157', 688, 'Switzerland', 2, { as: 'Swiss Confederation', city: 'Bern', pop: 2 }),
  R('nat_industrial_172', 1270, 'Spain|608', 3, { city: 'Madrid', pop: 1.2 }), R('nat_industrial_173', 887, 'Portugal|Angola|Mozambique|Sao Tome and Principe|169', 2, { as: 'Portuguese Republic', city: 'Lisbon' }),
  R('nat_industrial_159', 916, 'Iran', 2, { as: 'Imperial State of Persia', city: 'Tehran' }), R('nat_industrial_168', 830, 'Saudi Arabia', 1, { as: 'Kingdom of Hejaz and Nejd', city: 'Riyadh' }),
  M('Kingdom of Yemen', 1203, '1203', 1, { city: 'Sana’a', people: 'Mountain People' }), M('Muscat and Oman', 395, 'Oman', 1, { city: 'Muscat', people: 'Coastal People' }),
  M('Kingdom of Afghanistan', 910, 'Afghanistan', 1, { city: 'Kabul', people: 'Mountain People' }), R('nat_industrial_160', 924, 'Nepal', 1, { city: 'Kathmandu' }), M('Bhutan', 66, 'Bhutan', 1, { city: 'Punakha' }),
  R('nat_add_038', 841, 'Thailand', 2, { as: 'Kingdom of Siam', city: 'Bangkok', pop: 1.2 }),
  M('Ethiopian Empire', 230, 'Ethiopia', 1, { city: 'Addis Ababa', people: 'Mountain People', pop: 1.1 }), M('Liberia', 652, 'Liberia', 1, { city: 'Monrovia' }),
  R('nat_modern_207', 275, 'Brazil', 3, { as: 'Republic of Brazil', city: 'Rio de Janeiro', pop: 0.8 }), R('nat_industrial_165', 23, 'Argentina', 3, { as: 'Argentine Republic', city: 'Buenos Aires', pop: 0.8 }),
  R('nat_add_020', 52, 'Chile', 2, { city: 'Santiago', pop: 1.1 }), R('nat_industrial_158', 635, 'Peru', 2, { city: 'Lima' }), R('nat_add_022', 1114, 'Mexico', 2, { city: 'Mexico City' }),
  M('Bolivia', 61, 'Bolivia', 1, { city: 'La Paz' }), M('Paraguay', 883, 'Paraguay', 1, { city: 'Asunción' }), M('Uruguay', 255, 'Uruguay', 1, { city: 'Montevideo' }), M('Ecuador', 880, 'Ecuador', 1, { city: 'Quito' }), M('Republic of Colombia', 1128, 'Colombia', 2, { city: 'Bogotá' }), M('Venezuela', 1133, 'Venezuela', 1, { city: 'Caracas' }),
  M('Cuba', 878, 'Cuba', 1, { city: 'Havana' }), M('Dominican Republic', 846, 'Dominican Republic', 1, { city: 'Santo Domingo' }), M('Guatemala', 854, 'Guatemala', 1), M('Honduras', 852, 'Honduras', 1), M('Nicaragua', 339, 'Nicaragua', 1), M('Costa Rica', 1113, 'Costa Rica', 1),
] };
export const INTERWAR_FEATURED = ['nat_modern_191', 'nat_modern_192', 'nat_industrial_152', 'nat_industrial_151', 'nat_industrial_171', 'nat_industrial_176', 'nat_industrial_156', 'nat_industrial_163', 'nat_industrial_164'];

/** How they were ruled, by the name shown. */
export const INTERWAR_GOVERNMENTS = {
  'United States': 'democratic_republic', 'Philippine Islands': 'democratic_republic', 'British Empire': 'constitutional_monarchy', 'British Raj': 'constitutional_monarchy', 'Dominion of Canada': 'constitutional_monarchy', 'Commonwealth of Australia': 'constitutional_monarchy', 'Dominion of New Zealand': 'constitutional_monarchy', 'Union of South Africa': 'constitutional_monarchy', 'Irish Free State': 'constitutional_monarchy',
  'Kingdom of Egypt': 'constitutional_monarchy', 'Kingdom of Iraq': 'constitutional_monarchy', 'Soviet Union': 'vanguard_state', "Mongolian People's Republic": 'vanguard_state', 'German Reich': 'democratic_republic', 'French Third Republic': 'democratic_republic', 'French Indochina': 'democratic_republic', Morocco: 'absolute_monarchy',
  'Kingdom of Italy': 'military_junta', 'Empire of Japan': 'constitutional_monarchy', 'Republic of China': 'military_junta', 'Chinese Communists': 'vanguard_state', Xinjiang: 'military_junta', Tibet: 'theocracy', 'Republic of Poland': 'military_junta', Czechoslovakia: 'democratic_republic', 'Kingdom of Yugoslavia': 'absolute_monarchy', 'Kingdom of Romania': 'constitutional_monarchy',
  'Kingdom of Hungary': 'constitutional_monarchy', 'Republic of Austria': 'democratic_republic', 'Kingdom of Bulgaria': 'constitutional_monarchy', 'Kingdom of Albania': 'absolute_monarchy', 'Hellenic Republic': 'democratic_republic', 'Republic of Turkey': 'democratic_republic', Estonia: 'democratic_republic', Latvia: 'democratic_republic', Lithuania: 'military_junta', 'Republic of Finland': 'democratic_republic',
  'Kingdom of Sweden': 'constitutional_monarchy', 'Kingdom of Norway': 'constitutional_monarchy', 'Kingdom of Denmark': 'constitutional_monarchy', 'Kingdom of Iceland': 'constitutional_monarchy', 'Kingdom of the Netherlands': 'constitutional_monarchy', 'Kingdom of Belgium': 'constitutional_monarchy', Luxembourg: 'constitutional_monarchy', 'Swiss Confederation': 'democratic_republic', 'Kingdom of Spain': 'constitutional_monarchy', 'Portuguese Republic': 'military_junta',
  'Imperial State of Persia': 'absolute_monarchy', 'Kingdom of Hejaz and Nejd': 'absolute_monarchy', 'Kingdom of Yemen': 'absolute_monarchy', 'Muscat and Oman': 'absolute_monarchy', 'Kingdom of Afghanistan': 'absolute_monarchy', 'Kingdom of Nepal': 'absolute_monarchy', Bhutan: 'absolute_monarchy', 'Kingdom of Siam': 'absolute_monarchy', 'Ethiopian Empire': 'absolute_monarchy', Liberia: 'democratic_republic', 'Republic of Chile': 'democratic_republic',
};
/** Governing ideas. */
export const INTERWAR_IDEAS = { 'Soviet Union': 'IDEO_SOCIALISM', "Mongolian People's Republic": 'IDEO_SOCIALISM', 'Chinese Communists': 'IDEO_SOCIALISM', 'Kingdom of Italy': 'IDEO_NATIONALISM', 'Empire of Japan': 'IDEO_NATIONALISM', 'Republic of China': 'IDEO_NATIONALISM', 'Kingdom of Hungary': 'IDEO_NATIONALISM', 'Portuguese Republic': 'IDEO_NATIONALISM', 'Republic of Turkey': 'IDEO_NATIONALISM',
  ...Object.fromEntries('United States|British Empire|Dominion of Canada|Commonwealth of Australia|Dominion of New Zealand|French Third Republic|German Reich|Czechoslovakia|Kingdom of Belgium|Kingdom of the Netherlands|Kingdom of Sweden|Kingdom of Norway|Kingdom of Denmark|Republic of Finland|Swiss Confederation|Irish Free State'.split('|').map(n => [n, 'IDEO_LIBERALISM'])) };

/** Who led the technology of the day, and whom it had hardly reached. */
export const INTERWAR_LEARNING = { ahead: 'United States|British Empire|German Reich|French Third Republic|Empire of Japan|Kingdom of Italy|Soviet Union|Czechoslovakia|Kingdom of Sweden|Kingdom of the Netherlands|Kingdom of Belgium|Swiss Confederation|Dominion of Canada|Commonwealth of Australia|Kingdom of Denmark|Kingdom of Norway|Republic of Austria',
  behind: "Ethiopian Empire|Tibet|Xinjiang|Bhutan|Kingdom of Yemen|Kingdom of Nepal|Kingdom of Afghanistan|Kingdom of Hejaz and Nejd|Muscat and Oman|Liberia|Mongolian People's Republic|Chinese Communists|French Indochina" };

const rows = text => Object.fromEntries(text.trim().split('\n').map(l => { const [name, nums] = l.split(':'); return [name.trim(), nums.trim().split(/\s+/).map(Number)]; }));
/** name: people (millions), economic weight (United States 100), land soldiers (thousands), tanks, aircraft, battleships, carriers, cruisers and destroyers, submarines */
const TABLE = rows(`
United States: 123 100 190 900 1800 15 3 200 75
Philippine Islands: 13 1.6 7 0 0 0 0 0 0
British Empire: 128 46 230 400 1100 16 6 170 55
British Raj: 353 24 230 20 60 0 0 1 0
Dominion of Canada: 10 6.5 12 0 80 0 0 4 0
Commonwealth of Australia: 7 4 28 0 70 0 0 8 2
Dominion of New Zealand: 1.5 1 6 0 10 0 0 1 0
Union of South Africa: 9 2 12 0 30 0 0 0 0
Kingdom of Egypt: 14 1.6 13 0 0 0 0 0 0
Kingdom of Iraq: 3 .4 8 0 0 0 0 0 0
Irish Free State: 3 1 7 0 10 0 0 0 0
Soviet Union: 157 33 620 100 1000 3 0 25 15
Mongolian People's Republic: .7 .1 10 0 0 0 0 0 0
German Reich: 65 34 100 0 0 4 0 25 0
French Third Republic: 98 28 560 2800 2300 9 1 85 60
French Indochina: 21 2 28 0 20 0 0 1 0
Morocco: 5.5 .8 45 0 40 0 0 0 0
Kingdom of Italy: 44 17 380 120 1000 4 0 90 45
Empire of Japan: 92 20 240 60 1200 10 3 125 65
Republic of China: 470 13 850 20 100 0 0 9 0
Chinese Communists: 8 .3 65 0 0 0 0 0 0
Xinjiang: 4 .2 10 0 0 0 0 0 0
Tibet: 2 .1 8 0 0 0 0 0 0
Republic of Poland: 31 8 270 150 450 0 0 3 3
Czechoslovakia: 14 6 130 60 450 0 0 0 0
Kingdom of Yugoslavia: 14 2.4 130 20 300 0 0 3 3
Kingdom of Romania: 18 3 190 70 250 0 0 5 1
Kingdom of Hungary: 8.7 2.7 35 0 20 0 0 0 0
Republic of Austria: 6.7 3.2 22 0 10 0 0 0 0
Kingdom of Bulgaria: 6 1.2 25 0 10 0 0 0 0
Kingdom of Albania: 1 .15 10 0 0 0 0 0 0
Hellenic Republic: 6.4 2 65 0 120 1 0 13 6
Republic of Turkey: 14.5 2.4 140 0 200 1 0 7 2
Estonia: 1.1 .4 15 5 40 0 0 2 0
Latvia: 1.9 .8 20 10 60 0 0 0 2
Lithuania: 2.4 .7 20 5 40 0 0 0 0
Republic of Finland: 3.5 1.3 30 30 70 0 0 1 3
Kingdom of Sweden: 6.1 3.4 35 10 180 3 0 18 14
Kingdom of Norway: 2.8 1.5 10 0 60 0 0 6 6
Kingdom of Denmark: 3.6 2.6 10 0 50 0 0 6 10
Kingdom of Iceland: .1 .05 0 0 0 0 0 0 0
Kingdom of the Netherlands: 69 10 85 0 280 0 0 20 24
Kingdom of Belgium: 18 5.8 75 40 200 0 0 0 0
Luxembourg: .3 .3 1 0 0 0 0 0 0
Swiss Confederation: 4 3.6 45 5 150 0 0 0 0
Kingdom of Spain: 23.5 7.5 190 10 350 2 0 22 12
Portuguese Republic: 14.5 1.8 45 0 60 0 0 9 3
Imperial State of Persia: 12 1.4 80 5 40 0 0 0 0
Kingdom of Hejaz and Nejd: 3 .2 30 0 0 0 0 0 0
Kingdom of Yemen: 3 .15 20 0 0 0 0 0 0
Muscat and Oman: .5 .05 2 0 0 0 0 0 0
Kingdom of Afghanistan: 7 .5 50 0 10 0 0 0 0
Kingdom of Nepal: 5.6 .3 35 0 0 0 0 0 0
Bhutan: .3 .02 2 0 0 0 0 0 0
Kingdom of Siam: 12.5 1.5 28 10 130 0 0 3 0
Ethiopian Empire: 13 .6 120 0 5 0 0 0 0
Liberia: 1.4 .08 2 0 0 0 0 0 0
Republic of Brazil: 33 5.5 45 12 80 2 0 13 4
Argentine Republic: 11.9 6.5 35 5 100 2 0 18 0
Republic of Chile: 4.4 1.7 25 0 80 1 0 14 9
Republic of Peru: 5.6 1 12 0 40 0 0 2 4
United Mexican States: 16.5 3.4 60 0 50 0 0 2 0
Bolivia: 2.4 .4 12 3 30 0 0 0 0
Paraguay: .9 .15 8 0 10 0 0 1 0
Uruguay: 1.9 1 8 0 20 0 0 1 0
Ecuador: 2 .3 6 0 0 0 0 0 0
Republic of Colombia: 7.4 1.6 8 0 10 0 0 0 0
Venezuela: 3 1.5 8 0 5 0 0 0 0
Cuba: 3.8 1 11 0 5 0 0 1 0
Dominican Republic: 1.3 .2 2 0 0 0 0 0 0
Guatemala: 1.8 .3 5 0 0 0 0 0 0
Honduras: .95 .15 2 0 0 0 0 0 0
Nicaragua: .7 .1 2 0 0 0 0 0 0
Costa Rica: .5 .15 1 0 0 0 0 0 0`);
export const INTERWAR_POPULATION = Object.fromEntries(Object.entries(TABLE).map(([n, r]) => [n, r[0]]));
/** Without the people: [weight, soldiers, tanks, aircraft, battleships, carriers, cruisers and destroyers, submarines] */
export const INTERWAR_POWERS = Object.fromEntries(Object.entries(TABLE).map(([n, r]) => [n, r.slice(1)]));

export const INTERWAR_CONQUERORS = new Set(['Empire of Japan', 'Kingdom of Italy', 'German Reich', 'Soviet Union']);
export const INTERWAR_TIES = {
  pacts: [
    { kind: 'defence', name: 'Little Entente', members: 'Czechoslovakia|Kingdom of Yugoslavia|Kingdom of Romania' },
    { kind: 'world', name: 'League of Nations', members: '*', except: "United States|Soviet Union|Mongolian People's Republic|Republic of Turkey|Republic of Brazil|United Mexican States|Kingdom of Hejaz and Nejd|Kingdom of Yemen|Kingdom of Afghanistan|Kingdom of Egypt|Kingdom of Iraq|Argentine Republic|Costa Rica|Ecuador|Chinese Communists|Tibet|Xinjiang|Kingdom of Nepal|Bhutan|Muscat and Oman|Philippine Islands|French Indochina|Morocco|Kingdom of Iceland" },
  ],
  allies: 'French Third Republic+Republic of Poland|French Third Republic+Kingdom of Belgium|French Third Republic+Czechoslovakia|Kingdom of Italy+Kingdom of Albania|British Empire+Portuguese Republic',
  hostile: 'French Third Republic+German Reich -55|German Reich+Republic of Poland -60|Soviet Union+Republic of Poland -60|Soviet Union+Kingdom of Romania -45|Soviet Union+Empire of Japan -45|Soviet Union+Republic of Finland -35|Empire of Japan+Republic of China -65|Republic of China+Chinese Communists -95|Republic of China+Soviet Union -40|Kingdom of Hungary+Czechoslovakia -55|Kingdom of Hungary+Kingdom of Romania -55|Kingdom of Hungary+Kingdom of Yugoslavia -50|Kingdom of Bulgaria+Kingdom of Yugoslavia -40|Kingdom of Bulgaria+Hellenic Republic -35|Republic of Turkey+Hellenic Republic -10|Kingdom of Italy+Kingdom of Yugoslavia -45|Kingdom of Italy+Ethiopian Empire -50|Kingdom of Italy+French Third Republic -30|Lithuania+Republic of Poland -60|Bolivia+Paraguay -70|Republic of China+Tibet -40|United States+Empire of Japan -20|Republic of Colombia+Republic of Peru -25|Kingdom of Hejaz and Nejd+Kingdom of Yemen -30|German Reich+Kingdom of Italy 5|British Empire+Soviet Union -35|German Reich+Soviet Union 10',
};
/** Faith of a state where it is not that of most of its land. */
export const INTERWAR_FAITH = { 'Soviet Union': 'REL_SECULAR', "Mongolian People's Republic": 'REL_BUDDHISM', 'British Empire': 'REL_PROTESTANT', 'French Third Republic': 'REL_CATHOLIC', 'British Raj': 'REL_HINDUISM', 'Kingdom of Italy': 'REL_CATHOLIC', 'Kingdom of the Netherlands': 'REL_PROTESTANT', 'Kingdom of Belgium': 'REL_CATHOLIC', 'Portuguese Republic': 'REL_CATHOLIC', 'Empire of Japan': 'REL_SHINTO', 'Chinese Communists': 'REL_SECULAR', Czechoslovakia: 'REL_CATHOLIC' };

/** What the age already knows on that day, and what stands in its cities. No jet, no radar, no atom. */
export const INTERWAR_START = { techs: ['mass_media', 'international_law'], units: { rifle_division: 1, cavalry_division: 1, artillery_corps: 1 },
  profile: { capitalLevel: 5, regionalLevel: 4, capital: ['factory', 'market', 'war_foundry', 'war_college', 'hospital', 'harbor'], regional: ['granary', 'market', 'factory'], roads: 2, garrison: 'rifle_division', stocks: { iron: 25, coal: 24, oil: 15, horses: 4 } } };
export const isInterwar = (era, year) => era === 'modern' && Number(year) === INTERWAR_YEAR;
/** The key of the historical tables: one for each opening, not one for each age. */
export const openingKey = (era, year) => isInterwar(era, year) ? INTERWAR : era;
export const openingOf = s => openingKey(s.settings?.startEra ?? s.meta?.settings?.startEra ?? 'ancient', s.settings?.startYear ?? s.meta?.settings?.startYear);
/** The year a weapon of the Modern Era first served. In a campaign from 1930 nobody drives a tank of 1980 into the war of 1940. */
export const FIRST_SERVED = {
  jet_fighter: 1944, mech_infantry: 1942, main_battle_tank: 1946, missile_cruiser: 1955, loitering_drones: 2000, ew_battalion: 1952, logistics_battalion: 1941, attack_helicopter: 1964,
  sp_artillery: 1942, atgm_team: 1956, sam_battery: 1955, special_forces: 1942, recon_battalion: 1940, air_assault_inf: 1962, airborne_rangers: 1941, marine_meu: 1942, mountain_commando: 1940,
  urban_warfare_sq: 1942, ifv_brigade: 1966, stealth_tank: 1980, light_recon_veh: 1938, mlrs_battery: 1963, cruise_missile_bat: 1980, heavy_mortar_m: 1941, spaag_unit: 1955, long_range_sam: 1958,
  counter_battery: 1942, stealth_fighter: 1983, multirole_jet: 1965, cas_wing: 1972, stealth_bomber: 1989, combat_ucav: 2001, awacs_wing: 1954, nuclear_sub: 1955, aegis_destroyer: 1983,
  supercarrier: 1955, amphib_assault_ship: 1943, littoral_ship: 1995, cyber_warfare_unit: 1995, sas_tier1: 1970, heavy_sniper_m: 1982, manpads_team: 1968, sat_uplink_corps: 1965,
  combat_engineers_m: 1942, aegis_cruiser: 1983, interceptor_jet: 1954, gunship_ac130: 1967, sp_howitzer: 1955, manpads_ad_team: 1968, electronic_jammer: 1942,
};
/** 0, or the year before which this weapon cannot be built in this campaign. */
export const tooEarlyFor = (state, unitId) => { const y = FIRST_SERVED[unitId]; return y && state.calendar?.year < y && state.calendar?.suffix !== 'BC' && openingOf(state) === INTERWAR ? y : 0; };
/** What the maps of 1930 called these cities. */
export const INTERWAR_CITIES = {
  Kaliningrad: 'Königsberg', Poznan: 'Breslau', Lodz: 'Łódź', Gdansk: 'Danzig', Lviv: 'Lwów', Vilnius: 'Wilno', Thessaloniki: 'Salonika',
  'Saint Petersburg': 'Leningrad', Volgograd: 'Stalingrad', Donetsk: 'Stalino', Dushanbe: 'Stalinabad', Bishkek: 'Frunze', Almaty: 'Alma-Ata', Astana: 'Akmolinsk', Ulaanbaatar: 'Ulan Bator',
  Beijing: 'Peiping', Nanjing: 'Nanking', Guangzhou: 'Canton', Chongqing: 'Chungking', Qingdao: 'Tsingtao', Dalian: 'Dairen', Taipei: 'Taihoku', Urumqi: 'Tihwa',
  Jakarta: 'Batavia', Yangon: 'Rangoon', Mumbai: 'Bombay', Chennai: 'Madras', Kolkata: 'Calcutta', Dhaka: 'Dacca',
  Kinshasa: 'Léopoldville', Lubumbashi: 'Élisabethville', Kisangani: 'Stanleyville', Mbandaka: 'Coquilhatville', Harare: 'Salisbury', Maputo: 'Lourenço Marques', Antananarivo: 'Tananarive',
};
/** The smaller towns that a map of 1930 called otherwise. */
export const INTERWAR_TOWNS = { 'Wrocław': 'Glogau', 'Poznań': 'Schneidemühl', 'Zielona Góra': 'Grünberg', Lubin: 'Lüben', 'Gdańsk': 'Gdynia', Chernyakhovsk: 'Insterburg', Sovetsk: 'Tilsit', Strasbourg: 'Freiburg' };
export const townNameIn = (state, name) => (openingOf(state) === INTERWAR && INTERWAR_TOWNS[name]) || name;
