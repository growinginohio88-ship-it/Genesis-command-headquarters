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
  monument_builders: ['Monument Builders', 'Organised labour raises pyramids, walls and temples.', { buildSpeed: 2, stonePct: 1.5, stability: 0.5 }],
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
  temple_builders: ['Temple Mountains', 'Sacred cities draw pilgrims and labour from afar.', { influence: 1, buildSpeed: 1, stability: 0.5 }],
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
  elephants: ['War Elephants', 'Armoured elephants break any line.', { role_elephant: 2, attackPct: 0.5 }],
  sea_raiders: ['Raiders of the Sea', 'Longships strike any coast or river.', { navalPct: 1, attackPct: 1, manpowerPct: 0.5 }],
  warrior_code: ['Way of the Warrior', 'A warrior class bound by honour and loyalty.', { role_inf: 1.5, stability: 1 }],
  flower_wars: ['Flower Wars', 'Captives, tribute and terror build an empire.', { attackPct: 1, influence: 0.8, manpowerPct: 0.5 }],
  ambush: ['Ambush in the Woods', 'The forest fights for those who know it.', { defensePct: 1.5, role_ranged: 0.6, manpowerPct: 1 }],
  desert_raiders: ['Sons of the Desert', 'Camel and horse raiders strike across the sands.', { attackPct: 1, mountedCostPct: -1, manpowerPct: 0.5 }],
  light_horse: ['Light Horse', 'Skirmishing riders harry every march.', { role_lightcav: 2, attackPct: 0.5 }],
  slave_soldiers: ['Mamluk Corps', 'Elite soldier-slaves trained from boyhood.', { role_cav: 2, stability: 0.5 }],
  knights: ['Knightly Orders', 'Armoured nobility on great horses.', { role_cav: 2, stability: 0.5 }],
  reconquista: ['Reconquista', 'Centuries of frontier war forge a crusading people.', { attackPct: 1, conversion: 1, manpowerPct: 0.5 }],
  diplomacy: ['Byzantine Diplomacy', 'Gold, marriages and envoys win what armies cannot.', { influence: 1.2, integration: 1, goldPct: 0.5 }],
  marriages: ['Bella gerant alii', 'Let others wage war: dynastic marriages gather crowns.', { influence: 1.2, stability: 1 }],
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
  petro_state: ['Petro-State', 'Oil wealth funds palaces, armies and cities.', { goldPct: 2, stability: 0.5 }],
  miracle: ['Economic Miracle', 'Export industries and schools turn a poor land rich.', { researchPct: 1, buildSpeed: 1, tradePct: 1 }],
  nonaligned: ['Non-Aligned', 'A great nation that answers to no bloc.', { influence: 1, stability: 1, growthPct: 0.5 }],
  peoples_war: ["People's War", 'No invader can hold a nation that will not yield.', { defensePct: 1.5, manpowerPct: 1, stability: 0.5 }],
  modernizers: ['Rich Country, Strong Army', 'Reform from above to catch the industrial powers.', { researchPct: 1, buildSpeed: 1, manpowerPct: 0.6 }],
  isolation: ['Sakoku', 'Closed borders and two centuries of peace and craft.', { stability: 2, researchPct: 0.5 }],
  steppe_empire: ['Yasa of the Great Khan', 'One law for the conquered, the post-road and the horse.', { role_lightcav: 2.5, integration: 0.8, tolerance: 0.5 }],
  mound_builders: ['Mound Builders', 'Earthwork cities and trade along the great rivers.', { influence: 0.8, tradePct: 1, foodPct: 0.5 }],
  cattle: ['Cattle Wealth', 'Great herds are wealth, food and bride-price.', { foodPct: 1.2, manpowerPct: 1 }],
  impi: ['Buffalo Horns', 'Disciplined regiments encircle and destroy.', { role_spear: 1.5, attackPct: 1 }],
  sea_power: ['Rule the Waves', 'The strongest navy guards the trade of an empire.', { navalPct: 2, colonialPct: 1, goldPct: 0.5 }],
  canals: ['Polders and Canals', 'Engineers win land from the sea and ship it to the world.', { tradePct: 1.5, buildSpeed: 1, foodPct: 0.5 }],
  clans: ['Clans and Oaths', 'Kin-bound war-bands rally to every call.', { manpowerPct: 2, defensePct: 0.8 }],
  druids: ['Druids and Bards', 'Sacred groves and oral law bind the tribes.', { stability: 0.8, influence: 0.6, woodPct: 1 }],
  sun_king: ['The Sun King', 'Versailles, the largest army in Europe and the language of every court.', { influence: 1, manpowerPct: 1, buildSpeed: 0.6 }],
};

/** Who gets which ability. Names are tree names (hand-made or roster). Anything unlisted takes its people's default. */
const ASSIGN = {
  river_granary: ['Badarian Nile Folk', 'Ertebølle Baltic Fishers', 'Chimú Kingdom', 'Proto-Sumerian (Ubaid)', 'Mehrgarh Indus Pioneers', 'Sumerians', 'Indus Valley (Harappa)', 'Natufian Oasis Clans', 'Cucuteni-Trypillia', 'Yangshao Forest-Farmers', 'Hohokam', 'Bengal Sultanate', 'Linearbandkeramik (LBK)'],
  monument_builders: ['Egyptians', 'New Kingdom of Egypt', 'Norte Chico (Caral-Supe)', 'Olmec', 'Moche / Nazca', 'Great Zimbabwe'],
  mandate: ['Zhou', 'Han Dynasty', 'Tang / Song Dynasty', 'Ming Dynasty', 'Qing Dynasty (Early)', 'Joseon', 'Goryeo'],
  bureaucracy: ['Qin', 'Akkadian Empire', 'Mauryan Empire', 'Republic of China / Beiyang', 'British Raj (India)', 'Visigothic Kingdom'],
  scholars: ['Arab Caliphate (Rashidun / Abbasid)', 'Old Babylonian Kingdom', 'Classic Maya Kingdoms', 'Maya', 'Gupta Empire', 'Caliphate of Córdoba', 'Fatimid Caliphate', 'Hellenic Poleis', 'Ptolemaic Egypt'],
  dharma: ['Vedic Clans', 'Magadha', 'Anuradhapura (Sri Lanka)', 'Tibetan Ganden Phodrang', 'Himalayan Monastery-Order', 'Kingdom of Nepal / Himalayas'],
  merchant_republic: ['Phoenicians', 'Republic of Venice', 'Carthage', 'Dutch Republic', 'Aksum', 'Swahili Coast (Kilwa)', 'Rajahnate of Tondo (Philippines)', 'Ryukyu Kingdom', 'Champa'],
  caravan: ['Nabataeans', 'Palmyrene Empire', 'Garamantes', 'Amorites', 'Kanem-Bornu Empire', 'Omani Empire', 'Qadira Spice Compact', 'Kingdom of Israel & Judah'],
  silk_road: ['Parthia (Arsacid)', 'Timurid Empire', 'Khazar Khaganate', 'Chagatai Khanate', 'Sakha'],
  gold_salt: ['Mali Empire', 'Songhai Empire', 'Ghana Empire (Wagadu)', 'Kushites', 'Kingdom of Meroë', 'Kingdom of Kush (Kerma)', 'Ashanti Empire'],
  thalassocracy: ['Minoans', 'Minoan Crete', 'Srivijaya', 'Majapahit Empire', 'Chola Kingdom (Early)', 'Chola Empire (Imperial)', 'Mycenaeans', 'Cycladic Island Clans', 'Crown of Aragon', 'Empire of Trebizond'],
  colonial: ['Portuguese Maritime Empire', 'Kingdom of Portugal & Overseas', 'Hudson / Arctic Trappers', 'New Spain / Viceroyalty', 'Iberian-Atlantic Star-Armada'],
  wayfinders: ['Austronesian Voyagers', 'Proto-Austronesian (Dapenkeng)', 'Lapita Seafarers', 'Tuʻi Tonga Empire', 'Māori (Aotearoa)', 'Kingdom of Hawaii', 'Pacifica Oceania Coalition', 'Jōmon Sea-Foragers', 'Jōmon'],
  forest_harvest: ['Eastern Woodland (Poverty Point)', 'Early Slavs', 'Germanic Tribes', 'Forest Kingdoms', 'Únětice Bronze Clans', 'Proto-Bantu (Nok Ancestors)', 'Nordic Bio-Timber Collective', 'Cascadia-Elderwood Grove Syndicate', 'Woodland / Cascadia Bio-Bloc'],
  rainforest: ['Kingdom of Kongo', 'Kingdom of Benin', 'Kingdom of Buganda', 'Amazonia Bio-Sovereignty', 'Empire of Brazil', 'Federative Republic of Brazil', 'Federal Republic of Nigeria'],
  temple_builders: ['Khmer Empire', 'Pagan Kingdom (Burma)', 'Chavín', 'Chavín Highlanders', 'Tiwanaku', 'Mississippian', 'Zapotec Civilization', 'Anatolian Highlanders (Çatalhöyük)', 'Proto-Tibetan (Karuo)'],
  terraces: ['Inca Empire', 'Inca Neo-State (Vilcabamba)', 'Proto-Andean (Chinchorro)', 'Qiang Highland Clans', 'Zhangzhung', 'Dʿmt', 'Andean Sky-Tether Empire'],
  mountain_silver: ['Hatti', 'Dacia', 'Kingdom of Bohemia', 'Republic of Peru / Andes', 'Republic of Peru', 'Republic of Chile', 'Proto-Caucasian (Shulaveri)', 'Zagros Highlanders (Jarmo)'],
  fortress: ['Urartu', 'Kingdom of Armenia', 'Georgian Kingdom', 'Picts', 'Tibetan Empire', 'Kingdom of Croatia', 'Alpine Citadel Directorate'],
  neutrality: ['Swiss Neutral Republic', 'Swiss Confederation', 'Republic of Ireland', 'Republic of Iceland'],
  welfare: ['Kingdom of Sweden (Nordic Welfare State)', 'Nordic Council / Norway', 'Republic of Finland', 'Canada', 'Kingdom of Norway (1905)', 'Netherlands (Delta Technocracy)'],
  industry: ['British Empire', 'German Empire / German Reich', 'Kingdom of Belgium', 'North German Confederation', 'United States of America'],
  superpower: ['United States', 'Russian Empire / Soviet Union', "People's Republic of China"],
  space_race: ['Russian Federation', 'Polar Space-Elevator Consortium', 'Bharat Star-Republic', 'Sol Concordance (Americas)', 'Solar-Caliphate of New Cairo', 'Zagros-Persis Star-Empire', 'Abyssinian Orbital Rift-Lords', 'Anatolian Star-Portal Republic'],
  technocracy: ['Boreal Super-Grid Union', 'Cryo-Vault Technocracy', 'Central European Machine-Union', 'Neo-Edo Cyber-Shogunate', 'Neo-Joseon Cyber-Republic', 'Dutch Sea-Wall Technocracy', 'Gulf Quantum-Emirate', 'Vistula-Slavic Cyber-Commonwealth', 'Celestial Sino-Steppe Mandate', 'Carolingian / Neo-Frankish Union'],
  revolution: ['French Third Republic', 'French Republic', 'Republic of Haiti', 'Gran Colombia', 'Mexican Republic'],
  winter: ['Kievan Rus', 'Tsardom of Russia', 'Finnish Republic (Winter War)', 'Hyperborean Imperial Hegemony', 'Siberian Khanate'],
  tolerance: ['Achaemenid Persia', 'Mughal Empire', 'Polish-Lithuanian Commonwealth', 'Sikh Empire', 'Ilkhanate'],
  faith: ['Franks', 'Kingdom of Abyssinia (Ethiopia)', 'Almoravid / Almohad Caliphate', 'Safavid Empire', 'Islamic Republic of Iran', 'Grand Duchy of Lithuania'],
  legions: ['Latins', 'Roman Republic', 'Roman Empire', 'Gallic-Roman Realm', 'Kingdom of Italy (Risorgimento)'],
  phalanx: ['Old Swiss Confederacy', 'Scots', 'Kingdom of Scotland', 'Etruscans', 'Sea Peoples'],
  hammer_anvil: ['Kingdom of Macedon'],
  horse_lords: ['Botai Horse-Tamers', 'Yamnaya Ancestors (Sredny Stog)', 'Magyar / Kingdom of Hungary', 'Comanche / Plains Confederacy', 'Lakota Nation', 'Cossack Hetmanate', 'Sarmatians', 'Hunnic Empire', 'Oyo Empire', 'Shoshone', 'Second Polish Republic'],
  horse_archers: ['Scythians', 'Xiongnu Confederacy', 'Göktürk Khaganate', 'Golden Horde', 'Dzungar Khanate', 'Karasuk Steppe Clans', 'First Bulgarian Empire', 'Later Jin (Manchu)', 'Proto-Mongolic (Hongshan)', 'Neo-Mongol Void-Horde'],
  steppe_empire: ['Mongol Empire', 'Yuan Dynasty'],
  chariots: ['Shang', 'Sintashta Charioteers', 'Hyksos Steppe-Lords', 'Hittite Empire', 'Medes'],
  archers: ['Kingdom of England', 'Elam', 'Yayoi Japan', 'Median Empire'],
  siege: ['Assyria (Old/Middle)', 'Babylon', 'Ostrogothic Kingdom'],
  gunpowder: ['Ottoman Empire', 'Durrani Empire', 'Maratha Empire', 'Ayutthaya Kingdom (Siam)'],
  drill: ['Kingdom of Prussia', 'Swedish Empire', 'Empire of Japan', 'Federal Republic of Germany'],
  tercios: ['Spanish Empire', 'Kingdom of Spain'],
  elephants: ['Vijayanagara Empire', 'Kingdom of Thailand'],
  sea_raiders: ['Vikings', 'Svear (Uppsala Kings)', 'Nordic Bronze Kingdom', 'Nordic Seafarers', 'Duchy of Normandy', 'Vendel Proto-Norse', 'Proto-Norse (Fosna-Hensbacka)', 'Chukchi-Bering Sea Folk', 'North Sea Empire (Cnut)', 'Icelandic Commonwealth', 'Saxons'],
  warrior_code: ['Yamato', 'Kamakura / Ashikaga Japan'],
  flower_wars: ['Aztec Empire (Mexica)', 'Toltec Empire'],
  ambush: ['Goths', 'Arverni Confederacy', 'Iroquois Confederacy (Haudenosaunee)', 'Haudenosaunee Woodland League', 'Mapuche (Araucanía)', 'Shawnee Confederacy', 'Đại Việt', 'Socialist Republic of Vietnam', 'Cherokee Nation', 'Gauls'],
  desert_raiders: ['Numidia', 'Tassili Saharan Pastoralists', 'Apache & Navajo (Diné)', 'Moroccan Sultanate (Saadi/Alaouite)', 'Kingdom of Hejaz & Nejd (Saudi)'],
  slave_soldiers: ['Mamluk Sultanate'],
  knights: ['Kingdom of France', 'Serbian Empire'],
  sun_king: ['Kingdom of France (Bourbon)'],
  reconquista: ['Crown of Castile'],
  diplomacy: ['Byzantine Empire', 'Kingdom of Piedmont-Sardinia'],
  marriages: ['Archduchy of Austria (Habsburg)', 'Austria-Hungary'],
  holy_empire: ['Holy Roman Empire', 'Duchy of Bavaria'],
  tribute: ['Kingdom of Dahomey', 'Sultanate of Rum / Seljuk'],
  hansa: ['Hanseatic League', 'Novgorod Republic', 'Permians (Bjarmaland)'],
  fur_trade: ['Cree Nation (Nehiyawak)', 'Samoyedic Reindeer Clans', 'Proto-Siberian (Mal\'ta-Buret\')', 'Dominion of Canada'],
  ice: ['Paleoeskimo (Saqqaq)', 'Pre-Dorset (Independence I)', 'Dorset Arctic Clans', 'Thule', 'Inuit / Thule Expansion', 'Inuit-Thule Ice-World Clan', 'Sámi', 'Proto-Uralic (Kunda)', 'Finnic Forest-Tundra'],
  sound_toll: ['Kingdom of Denmark-Norway'],
  union_crowns: ['Kalmar Union', 'United Kingdoms of Sweden & Norway', 'Great Britain', 'Kingdom of Norway'],
  civic_virtue: ['Thirteen Colonies', 'Kingdom of Greece'],
  frontier: ['Argentine Republic (Pampas)', 'Commonwealth of Australia', 'Australia', 'Union of South Africa'],
  breadbasket: ['Argentine Republic', 'Ukraine', 'Pampas Agro-Bio Republic', 'Republic of Poland', 'Republic of Kazakhstan'],
  petro_state: ['Kingdom of Saudi Arabia', 'United Arab Emirates / Gulf Bloc', 'Qajar / Pahlavi Iran', 'Maghreb / Atlas Protectorate'],
  miracle: ['Japan', 'Republic of Korea', 'Italian Republic', 'Republic of Indonesia', 'Republic of the Philippines', 'Spain (Atlantic / EU Power)', 'Kingdom of Morocco', 'State of Israel', 'Islamic Republic of Pakistan', 'Mongolia'],
  nonaligned: ['Republic of India', 'Arab Republic of Egypt', 'Federal Democratic Republic of Ethiopia', 'Federal Democratic Republic of Nepal'],
  peoples_war: ['Socialist China (PRC Foundation)', 'Republic of Turkey'],
  modernizers: ['Kingdom of Egypt (Modernizing)', 'Korean Empire', 'United Mexican States'],
  isolation: ['Tokugawa Shogunate'],
  mound_builders: ['Hopewell', 'Adena Mound-Builders', 'Great Plains Clovis'],
  cattle: [],
  impi: ['Zulu Kingdom'],
  sea_power: ['United Kingdom'],
  canals: ['Kingdom of the Netherlands'],
  clans: ['Kingdom of Alba', 'High Kingship of Ireland'],
  druids: ['Hallstatt Proto-Celts', 'Proto-Celtic (Urnfield Ancestors)'],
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
