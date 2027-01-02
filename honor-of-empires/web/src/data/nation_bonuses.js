/* Core Build 0.32: national abilities.
 * Every nation gets one named ability from its history (Civilization's civ abilities, Europa Universalis' national
 * ideas). Each modifier has a point cost and every ability is scaled to the same budget for its era, so no choice
 * is dead weight and none outclasses its peers. Unique units (+15% on the unit they replace) come on top. */

/** Points per unit of each modifier: +10% gold = 1 point; +10% attack = 1.2; +20% to one unit type = 1.2. */
export const COST = {
  goldPct: 0.1, foodPct: 0.1, researchPct: 0.12, tradePct: 0.05, woodPct: 0.04, stonePct: 0.04, stability: 0.2,
  attackPct: 0.12, defensePct: 0.08, manpowerPct: 0.06, integration: 0.35, influence: 3, mountedCostPct: -0.05,
  navalPct: 0.05, siegePct: 0.05, airPct: 0.05, buildSpeed: 0.06, growthPct: 0.07, colonialPct: 0.03, upkeepPct: -0.06,
  leviesPct: 0.03, spacePct: 0.04, conversion: 50, tolerance: 1,
  role_inf: 0.06, role_cav: 0.06, role_lightcav: 0.06, role_ranged: 0.06, role_spear: 0.06, role_siege: 0.05,
  role_art: 0.06, role_armor: 0.06, role_elephant: 0.06,
};
/** Budget by tier: a gentle rise, so each new age is worth reaching. */
export const BUDGET = [2.0, 2.4, 2.7, 3.0, 3.2, 3.4, 3.6, 3.8];

/** Abilities: name, why (one line), and the SHAPE of the bonus (relative weights; scaled to the budget). */
export const ABILITIES = {
  river_granary: ['Gift of the River', 'Floodplain farming feeds great cities.', { foodPct: 2, growthPct: 1 }],
  monument_builders: ['Monument Builders', 'Organized labor raises pyramids, walls and temples.', { buildSpeed: 2, stonePct: 1.5, stability: 0.5 }],
  mandate: ['Mandate of Heaven', 'A scholar-officialdom holds a vast realm together.', { stability: 1, integration: 1, researchPct: 0.6 }],
  bureaucracy: ['Imperial Bureaucracy', 'Standard laws, roads and taxes bind new lands quickly.', { integration: 1.2, goldPct: 1 }],
  scholars: ['House of Wisdom', 'Libraries, observatories and translators draw learning from everywhere.', { researchPct: 2, influence: 0.4 }],
  dharma: ['Dharma', 'Faith and royal patronage keep the people loyal and the realm admired.', { stability: 1, influence: 0.8, researchPct: 0.5 }],
  merchant_republic: ['Merchant Republic', 'Trading houses and banks turn sea lanes into gold.', { tradePct: 2.5, goldPct: 1 }],
  caravan: ['Caravan Kings', 'Oasis cities tax the long-distance trade that must pass through them.', { tradePct: 2, goldPct: 1, mountedCostPct: -0.5 }],
  silk_road: ['Silk Road', 'Middlemen of East and West grow rich and learned.', { tradePct: 2, researchPct: 1 }],
  gold_salt: ['Gold and Salt', 'Mines and caravans make the richest courts of their age.', { goldPct: 2, tradePct: 1 }],
  thalassocracy: ['Thalassocracy', 'Rule of the sea brings trade and reach.', { navalPct: 2, tradePct: 1.5 }],
  colonial: ['Age of Sail', 'Ocean fleets and charter companies found overseas empires.', { colonialPct: 2, navalPct: 1.2, goldPct: 0.5 }],
  wayfinders: ['Wayfinders', 'Star-guided voyagers settle every island they find.', { navalPct: 1, growthPct: 1, foodPct: 1 }],
  forest_harvest: ['Children of the Forest', 'Timber, game and hidden villages.', { woodPct: 2, foodPct: 1, defensePct: 0.6 }],
  rainforest: ['Rainforest Kingdom', 'Cleared gardens and canopy forts feed and shelter the realm.', { foodPct: 1, defensePct: 1, stability: 0.6 }],
  temple_builders: ['Temple Mountains', 'Sacred cities draw pilgrims and labor from afar.', { influence: 1, buildSpeed: 1, stability: 0.5 }],
  terraces: ['Terrace Farmers', 'Stone terraces turn mountainsides into fields.', { foodPct: 1.2, stonePct: 1.5, stability: 0.5 }],
  mountain_silver: ['Silver of the Mountains', 'Mines of silver, gold and iron fill the treasury.', { goldPct: 1.5, stonePct: 1.5 }],
  fortress: ['Mountain Fortresses', 'Every pass has a fort and every valley a refuge.', { defensePct: 2, stonePct: 1 }],
  neutrality: ['Armed Neutrality', 'Too costly to attack, too useful to lose.', { defensePct: 1, stability: 1, goldPct: 1 }],
  welfare: ['Social Contract', 'A trusted state and a healthy people.', { stability: 1.5, growthPct: 1, researchPct: 0.5 }],
  industry: ['Workshop of the World', 'Coal, steam and factories outbuild every rival.', { buildSpeed: 1.5, goldPct: 1 }],
  superpower: ['Superpower', 'Laboratories, carriers and air fleets project power worldwide.', { researchPct: 1, airPct: 1, attackPct: 0.5 }],
  space_race: ['Space Race', 'Rockets, satellites and the first steps beyond Earth.', { spacePct: 2, researchPct: 1 }],
  technocracy: ['Technocracy', 'Engineers govern and the future is built faster.', { researchPct: 2, buildSpeed: 1 }],
  revolution: ['Levée en Masse', 'A nation in arms: citizens fight for the republic.', { manpowerPct: 2, attackPct: 0.6, influence: 0.4 }],
  winter: ['General Winter', 'Endless land and bitter cold swallow invaders.', { defensePct: 1.5, manpowerPct: 1.5 }],
  tolerance: ['Tolerant Empire', 'Many peoples and faiths live under one law.', { tolerance: 1, integration: 1, stability: 0.5 }],
  faith: ['Defenders of the Faith', 'A crusading creed unites the realm and wins converts.', { conversion: 1, stability: 1, influence: 0.5 }],
  legions: ['Legions', 'Drilled heavy infantry and military colonies hold every conquest.', { role_inf: 2, integration: 1 }],
  phalanx: ['Phalanx', 'Shield walls and pikes that cavalry cannot break.', { role_spear: 2, defensePct: 1 }],
  hammer_anvil: ['Hammer and Anvil', 'Pike phalanx pins the enemy; companion cavalry strikes.', { role_spear: 1, role_cav: 1.2, attackPct: 0.5 }],
  horse_lords: ['Horse Lords', 'Born in the saddle: cheap, strong cavalry.', { role_cav: 1.5, mountedCostPct: -1, manpowerPct: 0.5 }],
  horse_archers: ['Horse Archers', 'Mounted bowmen strike and are gone.', { role_lightcav: 2, role_ranged: 1 }],
  chariots: ['Chariot Lords', 'The war chariot rules the open field.', { role_cav: 2, attackPct: 0.5 }],
  archers: ['Master Archers', 'Bows outrange every rival.', { role_ranged: 2, defensePct: 0.6 }],
  siege: ['Siege Masters', 'Engineers, rams and sappers take any city.', { siegePct: 2, role_siege: 1 }],
  gunpowder: ['Gunpowder Empire', 'Great guns break walls and armies alike.', { role_art: 1.5, role_siege: 1, siegePct: 1 }],
  drill: ['Drill and Discipline', 'Drilled regiments fire faster and cost less.', { role_inf: 1, attackPct: 0.8, upkeepPct: -1 }],
  tercios: ['Tercios and Treasure Fleets', 'Pike-and-shot squares and silver from across the ocean.', { role_spear: 1, colonialPct: 1.5, goldPct: 0.5 }],
  elephants: ['War Elephants', 'Armored elephants break any line.', { role_elephant: 2, attackPct: 0.5 }],
  sea_raiders: ['Raiders of the Sea', 'Longships strike any coast or river.', { navalPct: 1, attackPct: 1, manpowerPct: 0.5 }],
  warrior_code: ['Way of the Warrior', 'A warrior class bound by honor and loyalty.', { role_inf: 1.5, stability: 1 }],
  flower_wars: ['Flower Wars', 'Captives, tribute and terror build an empire.', { attackPct: 1, influence: 0.8, manpowerPct: 0.5 }],
  ambush: ['Ambush in the Woods', 'The forest fights for those who know it.', { defensePct: 1.5, role_ranged: 0.6, manpowerPct: 1 }],
  desert_raiders: ['Sons of the Desert', 'Camel and horse raiders strike across the sands.', { attackPct: 1, mountedCostPct: -1, manpowerPct: 0.5 }],
  light_horse: ['Light Horse', 'Skirmishing riders harry every march.', { role_lightcav: 2, attackPct: 0.5 }],
  slave_soldiers: ['Mamluk Corps', 'Elite soldier-slaves trained from boyhood.', { role_cav: 2, stability: 0.5 }],
  knights: ['Knightly Orders', 'Armored nobility on great horses.', { role_cav: 2, stability: 0.5 }],
  reconquista: ['Reconquista', 'Centuries of frontier war forge a crusading people.', { attackPct: 1, conversion: 1, manpowerPct: 0.5 }],
  diplomacy: ['Byzantine Diplomacy', 'Gold, marriages and envoys win what armies cannot.', { influence: 1.2, integration: 1, goldPct: 0.5 }],
  marriages: ['Royal Marriages', 'Bella gerant alii: let others wage war, while marriages win crowns and allies.', { influence: 1.2, stability: 1 }],
  holy_empire: ['Holy Roman Empire', 'Princes, bishops and free cities under one crown.', { stability: 1, influence: 1, defensePct: 0.6 }],
  tribute: ['Tributary Empire', 'Conquered cities pay to stay unburned.', { goldPct: 1, influence: 1, integration: 0.5 }],
  hansa: ['Hanseatic Trade', 'A league of merchant towns controls the northern seas.', { tradePct: 2.5, navalPct: 0.8 }],
  fur_trade: ['Fur Trade', 'Pelts and river routes link the north to the world.', { tradePct: 1.5, manpowerPct: 0.8, foodPct: 0.6 }],
  ice: ['Masters of Ice', 'Survival skills no southerner can match.', { foodPct: 1, manpowerPct: 1, defensePct: 0.6 }],
  sound_toll: ['Sound Toll', 'Every ship into the Baltic pays at the straits.', { goldPct: 1, tradePct: 1, navalPct: 1 }],
  union_crowns: ['Union of Crowns', 'Several kingdoms under one ruler.', { integration: 1, influence: 1, stability: 0.5 }],
  civic_virtue: ['Civic Virtue', 'Citizens who debate, vote and invent.', { stability: 0.8, researchPct: 1.2, influence: 0.4 }],
  frontier: ['Frontier Spirit', 'Open land, settlers and railways westward.', { growthPct: 1.5, foodPct: 1, manpowerPct: 0.5 }],
  breadbasket: ['Breadbasket', 'Black earth and endless wheat feed half a continent.', { foodPct: 2, tradePct: 0.8 }],
  petro_state: ['Petro-State', 'Oil and gas revenues fill the treasury and build modern cities.', { goldPct: 2, stability: 0.5 }],
  miracle: ['Economic Miracle', 'Export industries and schools turn a poor land rich.', { researchPct: 1, buildSpeed: 1, tradePct: 1 }],
  nonaligned: ['Non-Aligned', 'A great nation that answers to no bloc.', { influence: 1, stability: 1, growthPct: 0.5 }],
  peoples_war: ["People's War", 'No invader can hold a nation that will not yield.', { defensePct: 1.5, manpowerPct: 1, stability: 0.5 }],
  modernizers: ['Rich Country, Strong Army', 'Reform from above to catch the industrial powers.', { researchPct: 1, buildSpeed: 1, manpowerPct: 0.6 }],
  isolation: ['Sakoku', 'Closed borders and two centuries of peace and craft.', { stability: 2, researchPct: 0.5 }],
  steppe_empire: ['Yasa of the Great Khan', 'One law for the conquered, the post-road and the horse.', { role_lightcav: 2.5, integration: 0.8, tolerance: 0.5 }],
  mound_builders: ['Mound Builders', 'Earthwork cities and trade along the great rivers.', { influence: 0.8, tradePct: 1, foodPct: 0.5 }],
  cattle: ['Wealth of the Herds', 'Great herds of cattle, horses or reindeer are food, wealth and bride-price.', { foodPct: 1.2, manpowerPct: 1 }],
  impi: ['Buffalo Horns', 'Disciplined regiments encircle and destroy.', { role_inf: 1.5, attackPct: 1 }], // R08: infantry, so the bonus still works with rifles
  sea_power: ['Rule the Waves', 'The strongest navy guards the trade of an empire.', { navalPct: 2, colonialPct: 1, goldPct: 0.5 }],
  canals: ['Polders and Canals', 'Engineers win land from the sea and ship it to the world.', { tradePct: 1.5, buildSpeed: 1, foodPct: 0.5 }],
  clans: ['Clans and Oaths', 'Kin-bound war-bands rally to every call.', { manpowerPct: 2, defensePct: 0.8 }],
  druids: ['Druids and Bards', 'Sacred groves and oral law bind the tribes.', { stability: 0.8, influence: 0.6, woodPct: 1 }],
  sun_king: ['The Sun King', 'Versailles, the largest army in Europe and the language of every court.', { influence: 1, manpowerPct: 1, buildSpeed: 0.6 }],
  // R08 (2026-12-05): abilities that give nations of the same people and era their own identity
  fishers: ['Fisher-Folk', 'Weirs, nets and shell mounds feed villages that never need to farm.', { foodPct: 1.6, stability: 0.6, navalPct: 0.6 }],
  first_villages: ['First Villages', 'Foragers settle in year-round villages and store the harvest.', { growthPct: 1.5, stability: 0.8, foodPct: 0.5 }],
  big_game: ['Mammoth Hunters', 'Spears and the great communal hunt feed the band through the Ice Age.', { attackPct: 0.8, foodPct: 1, manpowerPct: 0.8 }],
  pioneers: ['Polar Pioneers', 'Small bands settle lands where no one has lived before.', { growthPct: 1.2, integration: 0.8, defensePct: 0.5 }],
  whalers: ['Whale Hunters', 'Harpoons and skin boats, later steam catchers, bring home the great whales.', { navalPct: 1.2, foodPct: 1, goldPct: 0.6 }],
  amber_road: ['Amber Road', 'Northern amber buys bronze and tin from the far south.', { tradePct: 1.6, stability: 0.6, goldPct: 0.6 }],
  varangian: ['The Varangian Way', "River routes east bring silver from the Caliphate and service in the Emperor's guard.", { tradePct: 1.2, goldPct: 0.8, attackPct: 0.6 }],
  monsoon_trade: ['Monsoon Trade', 'Dhows ride the seasonal winds between Africa, Arabia and India.', { tradePct: 1.5, navalPct: 1, influence: 0.3 }],
  spice_islands: ['Spice Islands', 'Cloves, nutmeg and cinnamon draw traders from every shore.', { goldPct: 1.2, tradePct: 1, foodPct: 0.6 }],
  entrepot: ['Entrepôt', 'Goods of every nation are landed, traded and shipped on, and every flag is welcome.', { tradePct: 2, influence: 0.6 }],
  clean_energy: ['Clean Power', "Wind, sun, water and the earth's heat power every city.", { buildSpeed: 1.2, growthPct: 0.8, stability: 0.6 }],
  tourism: ['Sun and Heritage', "Beaches, monuments and festivals draw the world's travelers.", { goldPct: 1.2, influence: 0.6, stability: 0.4 }],
  planned_cities: ['Planned Cities', 'Grid streets, drains and standard weights in every town.', { growthPct: 1.2, stability: 0.8, tradePct: 0.8 }],
  law_code: ['Code of Laws', 'Written law, the same for every subject, keeps order in old lands and new.', { stability: 1, integration: 1, goldPct: 0.4 }],
  artisans: ['Master Artisans', 'Jade, bronze and beadwork from royal workshops are prized far and wide.', { goldPct: 1, influence: 0.6, tradePct: 0.8 }],
  highlanders: ['Born to the Heights', 'Highlanders thrive in thin air and wear down any lowland army.', { defensePct: 1.2, manpowerPct: 1, growthPct: 0.5 }],
  paper_money: ['Paper Money', 'Printed notes backed by the state carry trade and taxes across the empire.', { tradePct: 1.5, goldPct: 1, integration: 0.4 }],
  ironworks: ['Iron Smelters', 'Furnaces burning day and night turn ore into tools and blades.', { attackPct: 0.6, buildSpeed: 1, woodPct: 0.8 }],
};

/** Who gets which ability. Names are tree names (hand-made or roster). Anything unlisted takes its people's default. */
const ASSIGN = {
  river_granary: ['Badarian Nile Folk', 'Chimú Kingdom', 'Sumerians', 'Yangshao Forest-Farmers', 'Bengal Sultanate', 'Linearbandkeramik (LBK)', 'Yayoi Japan', 'Chola Kingdom (Early)', 'Islamic Republic of Pakistan', 'Kingdom of Thailand'],
  monument_builders: ['Egyptians', 'New Kingdom of Egypt', 'Norte Chico (Caral-Supe)', 'Olmec', 'Moche / Nazca', 'Great Zimbabwe', 'Arab Republic of Egypt', 'Timurid Empire', 'Vijayanagara Empire'],
  mandate: ['Zhou', 'Qing Dynasty (Early)', 'Joseon', 'Goryeo', 'Yuan Dynasty', 'Celestial Sino-Steppe Mandate'],
  bureaucracy: ['Qin', 'Akkadian Empire', 'Republic of China / Beiyang', 'British Raj (India)', 'Han Dynasty', 'Kingdom of Buganda'],
  scholars: ['Arab Caliphate (Rashidun / Abbasid)', 'Classic Maya Kingdoms', 'Maya', 'Ptolemaic Egypt', 'Zapotec Civilization', 'First Bulgarian Empire'],
  dharma: ['Vedic Clans', 'Magadha', 'Anuradhapura (Sri Lanka)', 'Tibetan Ganden Phodrang', 'Himalayan Monastery-Order', 'Kingdom of Nepal / Himalayas', 'Gupta Empire', 'Zhangzhung', 'Pagan Kingdom (Burma)'],
  merchant_republic: ['Phoenicians', 'Republic of Venice', 'Carthage', 'Dutch Republic', 'Aksum'],
  caravan: ['Nabataeans', 'Garamantes', 'Qadira Spice Compact', 'Ghana Empire (Wagadu)', 'Sultanate of Rum / Seljuk'],
  silk_road: ['Parthia (Arsacid)', 'Chagatai Khanate', 'Palmyrene Empire'],
  gold_salt: ['Mali Empire', 'Songhai Empire', 'Kushites', 'Kingdom of Kush (Kerma)', 'Ashanti Empire'],
  thalassocracy: ['Minoans', 'Minoan Crete', 'Srivijaya', 'Chola Empire (Imperial)', 'Cycladic Island Clans'],
  colonial: ['Portuguese Maritime Empire', 'Kingdom of Portugal & Overseas', 'Hudson / Arctic Trappers', 'Iberian-Atlantic Star-Armada'],
  wayfinders: ['Proto-Austronesian (Dapenkeng)', 'Lapita Seafarers', 'Tuʻi Tonga Empire', 'Māori (Aotearoa)', 'Kingdom of Hawaii', 'Pacifica Oceania Coalition'],
  forest_harvest: ['Early Slavs', 'Proto-Bantu (Nok Ancestors)', 'Cascadia-Elderwood Grove Syndicate', 'Woodland / Cascadia Bio-Bloc', 'Proto-Uralic (Kunda)', 'Finnic Forest-Tundra'],
  rainforest: ['Kingdom of Kongo', 'Amazonia Bio-Sovereignty', 'Empire of Brazil', 'Federative Republic of Brazil'],
  temple_builders: ['Khmer Empire', 'Chavín', 'Chavín Highlanders', 'Tiwanaku', 'Mississippian', 'Anatolian Highlanders (Çatalhöyük)', 'Champa', 'Proto-Sumerian (Ubaid)', 'Kingdom of Israel & Judah', 'Adena Mound-Builders'],
  terraces: ['Inca Empire', 'Inca Neo-State (Vilcabamba)', 'Dʿmt', 'Andean Sky-Tether Empire'],
  mountain_silver: ['Hatti', 'Dacia', 'Kingdom of Bohemia', 'Republic of Peru / Andes', 'Republic of Peru', 'Proto-Caucasian (Shulaveri)', 'New Spain / Viceroyalty', 'Union of South Africa', 'Mongolia'],
  fortress: ['Urartu', 'Georgian Kingdom', 'Picts', 'Alpine Citadel Directorate', 'Gallic-Roman Realm', 'Ming Dynasty'],
  neutrality: ['Swiss Neutral Republic', 'Swiss Confederation', 'Republic of Ireland'],
  welfare: ['Kingdom of Sweden (Nordic Welfare State)', 'Netherlands (Delta Technocracy)'],
  industry: ['Industrial Kingdom of Sweden', 'British Empire', 'German Empire / German Reich', 'Kingdom of Belgium', "People's Republic of China"],
  superpower: ['United States', 'Russian Empire / Soviet Union'],
  space_race: ['Russian Federation', 'Polar Space-Elevator Consortium', 'Bharat Star-Republic', 'Sol Concordance (Americas)', 'Anatolian Star-Portal Republic'],
  technocracy: ['Cryo-Vault Technocracy', 'Central European Machine-Union', 'Neo-Edo Cyber-Shogunate', 'Neo-Joseon Cyber-Republic', 'Gulf Quantum-Emirate', 'Vistula-Slavic Cyber-Commonwealth'],
  revolution: ['French Third Republic', 'French Republic', 'Republic of Haiti', 'Mexican Republic', 'Republic of the Philippines'],
  winter: ['Tsardom of Russia', 'Finnish Republic (Winter War)', 'Hyperborean Imperial Hegemony', 'Siberian Khanate'],
  tolerance: ['Achaemenid Persia', 'Mughal Empire', 'Polish-Lithuanian Commonwealth', 'Sikh Empire', 'Canada', 'Caliphate of Córdoba', 'Zagros-Persis Star-Empire', 'Khazar Khaganate', 'Grand Duchy of Lithuania'],
  faith: ['Franks', 'Kingdom of Abyssinia (Ethiopia)', 'Safavid Empire', 'Islamic Republic of Iran', 'Kingdom of Norway', 'Fatimid Caliphate', 'Kingdom of Armenia'],
  legions: ['Latins', 'Roman Republic', 'Roman Empire', 'Kingdom of Italy (Risorgimento)'],
  phalanx: ['Old Swiss Confederacy', 'Scots', 'Etruscans'],
  hammer_anvil: ['Kingdom of Macedon'],
  horse_lords: ['Botai Horse-Tamers', 'Magyar / Kingdom of Hungary', 'Comanche / Plains Confederacy', 'Lakota Nation', 'Sarmatians', 'Shoshone', 'Sakha', 'Kanem-Bornu Empire', 'Karasuk Steppe Clans'],
  horse_archers: ['Scythians', 'Xiongnu Confederacy', 'Göktürk Khaganate', 'Dzungar Khanate', 'Later Jin (Manchu)'],
  steppe_empire: ['Mongol Empire', 'Neo-Mongol Void-Horde'],
  chariots: ['Sintashta Charioteers', 'Hyksos Steppe-Lords', 'Hittite Empire', 'Medes'],
  archers: ['Kingdom of England', 'Elam', 'Median Empire'],
  siege: ['Assyria (Old/Middle)', 'Babylon', 'Ilkhanate'],
  gunpowder: ['Ottoman Empire', 'Ayutthaya Kingdom (Siam)', 'Moroccan Sultanate (Saadi/Alaouite)'],
  drill: ['Kingdom of Prussia', 'Swedish Empire'],
  tercios: ['Spanish Empire'],
  elephants: ['Mauryan Empire'],
  sea_raiders: ['Vikings', 'Duchy of Normandy', 'Vendel Proto-Norse', 'Chukchi-Bering Sea Folk', 'Saxons', 'Sea Peoples', 'Mycenaeans', 'Kingdom of Croatia'],
  warrior_code: ['Yamato', 'Kamakura / Ashikaga Japan', 'Federal Democratic Republic of Nepal'],
  flower_wars: ['Aztec Empire (Mexica)', 'Toltec Empire'],
  ambush: ['Arverni Confederacy', 'Mapuche (Araucanía)', 'Shawnee Confederacy', 'Đại Việt', 'Socialist Republic of Vietnam', 'Germanic Tribes'],
  desert_raiders: ['Numidia', 'Apache & Navajo (Diné)', 'Kingdom of Hejaz & Nejd (Saudi)', 'Amorites', 'Almoravid / Almohad Caliphate'],
  slave_soldiers: ['Mamluk Sultanate'],
  knights: ['Kingdom of France', 'Serbian Empire'],
  sun_king: ['Kingdom of France (Bourbon)'],
  reconquista: ['Crown of Castile'],
  diplomacy: ['Byzantine Empire', 'Kingdom of Piedmont-Sardinia'],
  marriages: ['Archduchy of Austria (Habsburg)', 'Austria-Hungary', 'Empire of Trebizond', 'Ostrogothic Kingdom'],
  holy_empire: ['Holy Roman Empire', 'Duchy of Bavaria'],
  tribute: ['Kingdom of Dahomey', 'Maratha Empire', 'Hunnic Empire', 'Golden Horde', 'Oyo Empire'],
  hansa: ['Hanseatic League', 'Novgorod Republic'],
  fur_trade: ['Cree Nation (Nehiyawak)', 'Sámi', 'Permians (Bjarmaland)'],
  ice: ['Paleoeskimo (Saqqaq)', 'Dorset Arctic Clans', 'Inuit-Thule Ice-World Clan'],
  sound_toll: ['Lusophone Atlantic Syndicate', 'Kingdom of Denmark-Norway'],
  union_crowns: ['Kalmar Union', 'United Kingdoms of Sweden & Norway', 'Great Britain', 'North Sea Empire (Cnut)', 'Crown of Aragon', 'Kingdom of Alba', 'North German Confederation', 'Carolingian / Neo-Frankish Union'],
  civic_virtue: ['Thirteen Colonies', 'Kingdom of Greece', 'Icelandic Commonwealth', 'Republic of Finland', 'Hellenic Poleis', 'Cherokee Nation', 'Republic of Poland'],
  frontier: ['Commonwealth of Australia', 'Australia', 'Dominion of Canada', 'United States of America'],
  breadbasket: ['Ukraine', 'Pampas Agro-Bio Republic'],
  petro_state: ['Kingdom of Saudi Arabia', 'Qajar / Pahlavi Iran', 'Nordic Council / Norway', 'Republic of Kazakhstan', 'Federal Republic of Nigeria'],
  miracle: ['Japan', 'Republic of Korea', 'Italian Republic', 'State of Israel', 'State of Israel (2050)', 'Federal Republic of Germany'],
  nonaligned: ['Republic of India', 'Federal Democratic Republic of Ethiopia', 'Republic of Indonesia'],
  peoples_war: ['Socialist China (PRC Foundation)', 'Republic of Turkey', 'Kingdom of Spain'],
  modernizers: ['Kingdom of Egypt (Modernizing)', 'Korean Empire', 'United Mexican States', 'Empire of Japan'],
  isolation: ['Tokugawa Shogunate'],
  mound_builders: ['Hopewell', 'Hohokam', 'Eastern Woodland (Poverty Point)'],
  cattle: ['Samoyedic Reindeer Clans', 'Tassili Saharan Pastoralists', 'Yamnaya Ancestors (Sredny Stog)', 'Argentine Republic (Pampas)', 'Argentine Republic'],
  impi: ['Zulu Kingdom'],
  sea_power: ['United Kingdom', 'Republic of Chile'],
  canals: ['Kingdom of the Netherlands', 'Dutch Sea-Wall Technocracy'],
  clans: ['High Kingship of Ireland', 'Kingdom of Scotland', 'Durrani Empire', 'Gauls', 'Goths', 'Iroquois Confederacy (Haudenosaunee)', 'Haudenosaunee Woodland League'],
  druids: ['Hallstatt Proto-Celts', 'Proto-Celtic (Urnfield Ancestors)'],
  big_game: ["Proto-Siberian (Mal'ta-Buret')", 'Great Plains Clovis'],
  fishers: ['Proto-Norse (Fosna-Hensbacka)', 'Ertebølle Baltic Fishers', 'Jōmon', 'Proto-Andean (Chinchorro)'],
  pioneers: ['Pre-Dorset (Independence I)', 'Inuit / Thule Expansion'],
  whalers: ['Thule', 'Kingdom of Norway (1905)'],
  amber_road: ['Nordic Bronze Kingdom', 'Nordic Seafarers', 'Únětice Bronze Clans'],
  varangian: ['Svear (Uppsala Kings)', 'Kievan Rus'],
  clean_energy: ['Republic of Iceland', 'Boreal Super-Grid Union', 'Solar-Caliphate of New Cairo', 'Abyssinian Orbital Rift-Lords', 'Nordic Bio-Timber Collective'],
  first_villages: ['Jōmon Sea-Foragers', 'Natufian Oasis Clans', 'Zagros Highlanders (Jarmo)'],
  spice_islands: ['Austronesian Voyagers', 'Majapahit Empire'],
  monsoon_trade: ['Swahili Coast (Kilwa)', 'Omani Empire'],
  entrepot: ['Rajahnate of Tondo (Philippines)', 'Ryukyu Kingdom', 'United Arab Emirates / Gulf Bloc'],
  light_horse: ['Gran Colombia', 'Cossack Hetmanate', 'Second Polish Republic'],
  tourism: ['Spain (Atlantic / EU Power)', 'Kingdom of Morocco'],
  artisans: ['Mehrgarh Indus Pioneers', 'Proto-Mongolic (Hongshan)', 'Shang', 'Kingdom of Benin'],
  planned_cities: ['Indus Valley (Harappa)', 'Cucuteni-Trypillia'],
  law_code: ['Old Babylonian Kingdom', 'Visigothic Kingdom'],
  ironworks: ['Kingdom of Meroë', 'Forest Kingdoms'],
  highlanders: ['Maghreb / Atlas Protectorate', 'Proto-Tibetan (Karuo)', 'Qiang Highland Clans', 'Tibetan Empire'],
  paper_money: ['Tang / Song Dynasty'],
};
/** People's default when a nation has no entry. */
const DEFAULT = { 'Arctic People': 'ice', 'Mountain People': 'fortress', 'Plains People': 'horse_lords', 'Desert People': 'caravan', 'Coastal People': 'thalassocracy', 'Woodland People': 'forest_harvest' };

const BY_NAME = new Map();
for (const [k, names] of Object.entries(ASSIGN)) for (const n of names) BY_NAME.set(n.replace(/\*$/, ''), k);

const NICE = (k, v) => {
  if (k === 'stability') return Math.max(1, Math.round(v));
  if (k === 'integration') return Math.max(1, Math.round(v));
  if (k === 'influence') return Math.max(0.1, Math.round(v * 10) / 10);
  if (k === 'conversion') return Math.max(0.005, Math.round(v * 200) / 200);
  if (k === 'tolerance') return 1;
  const r = Math.round(v / 5) * 5;
  return r === 0 ? Math.sign(v) * 5 : r;
};
/** Scale an ability's shape to a tier's budget; numbers rounded to the steps players read easily. */
export function scaleAbility(shape, tier) {
  const budget = BUDGET[Math.max(0, Math.min(7, tier))];
  // a unit of weight = 10% for percentage keys; stability unit = 5; integration = 3; influence = 0.3; conversion = 0.02
  const UNIT = { stability: 5, integration: 3, influence: 0.3, conversion: 0.02, tolerance: 1 };
  const base = Object.fromEntries(Object.entries(shape).map(([k, w]) => [k, w * (UNIT[k] ?? (k === 'mountedCostPct' || k === 'upkeepPct' ? -10 : 10))]).map(([k, v]) => [k, k === 'mountedCostPct' || k === 'upkeepPct' ? -Math.abs(v) : v]));
  const fixed = base.tolerance ? COST.tolerance : 0;
  const cost = Object.entries(base).filter(([k]) => k !== 'tolerance').reduce((s, [k, v]) => s + Math.abs(v * COST[k]), 0);
  const f0 = cost ? Math.max(0.2, (budget - fixed) / cost) : 1;
  const make = (f) => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, k === 'tolerance' ? 1 : NICE(k, v * f)]));
  // rounding to readable steps can drift off budget: try nearby scales and keep the closest
  let best = make(f0), err = Math.abs(abilityCost(best) - budget);
  for (let i = -12; i <= 12; i++) { const c = make(f0 * (1 + i * 0.04)), e = Math.abs(abilityCost(c) - budget); if (e < err - 1e-9) { best = c; err = e; } }
  // then nudge single modifiers one readable step at a time while that brings the total closer
  const STEP = { stability: 1, integration: 1, influence: 0.1, conversion: 0.005 };
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (const k of Object.keys(best)) {
      if (k === 'tolerance') continue;
      const st = STEP[k] ?? 5;
      for (const d of [st, -st]) {
        const v = Math.round((best[k] + Math.sign(best[k] || 1) * d) * 1000) / 1000;
        if (Math.abs(v) < st - 1e-9) continue;
        const c = { ...best, [k]: v }, e = Math.abs(abilityCost(c) - budget);
        if (e < err - 1e-9) { best = c; err = e; moved = true; }
      }
    }
    if (!moved) break;
  }
  return best;
}
export function abilityCost(fx) { return Object.entries(fx).reduce((s, [k, v]) => s + (k === 'tolerance' ? COST.tolerance : Math.abs(v * (COST[k] ?? 0))), 0); }

/** The ability for a nation: { key, name, why, effects }. */
export function abilityFor(name, people, tier) {
  const key = BY_NAME.get(name) ?? DEFAULT[people] ?? 'fortress';
  const [title, why, shape] = ABILITIES[key];
  return { key, name: title, why, effects: scaleAbility(shape, tier) };
}
export const assignedNames = () => [...BY_NAME.keys()];
