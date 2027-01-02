/**
 * Culture lines (CEO decision, 2026-12-30): a nation evolves along its own culture, and its choices pick the branch.
 * China cannot become Rome; the Picts can become Scotland, and Scotland the Scottish Empire or Great Britain.
 * Where a nation lies on the map still decides nothing.
 *
 * L(label, from, nations)
 *   nations  every nation of the culture, by name, through all ages. One nation may belong to several cultures.
 *   from     cultures that can grow into this one, with the ages in which that step is open: 'norse@3' or 'norse@3,4'.
 * A nation of the next age is open when it shares a culture with yours, or when its culture grows out of yours in that age.
 * What-if nations without a culture are open to all of their people, and a nation that takes one keeps its culture.
 */
const L = (label, from, nations) => ({ label, nations: nations.split('|').map(s => s.trim()),
  from: from ? from.split(' ').map(s => { const [id, ages] = s.split('@'); return { id, ages: ages.split(',').map(Number) }; }) : [] });

export const CULTURE_LINES = {
  // ── the first peoples of Europe and the steppe: they open many roads ──
  old_european: L('Old European', '', 'Linearbandkeramik (LBK)|Cucuteni-Trypillia'),
  steppe_ancestors: L('Steppe ancestors', '', 'Yamnaya Ancestors (Sredny Stog)'),

  // ── the British Isles ──
  celtic: L('Celtic', 'old_european@1 steppe_ancestors@1', 'Proto-Celtic (Urnfield Ancestors)|Hallstatt Proto-Celts|Gauls|Arverni Confederacy|Britons'),
  scottish: L('Scottish', 'celtic@1,2,3', 'Picts|Scots|Kingdom of Alba|Kingdom of Scotland|Scottish Empire|Caledonian Commonwealth|Scottish Overseas Dominion|Republic of Scotland|Northern Isles Tidal Union'),
  irish: L('Irish', 'celtic@2,3 scottish@3', 'Gaels|High Kingship of Ireland|Confederate Ireland|Irish Free State|Republic of Ireland|Atlantic Gaelic League'),
  welsh: L('Welsh', 'celtic@3', 'Britons|Principality of Wales|Kingdom of Cambria|Cambrian Coal Republic|Republic of Wales|Atlantic Gaelic League'),
  english: L('English', 'norman@4', 'Saxons|Kingdom of England|North Sea Empire (Cnut)|Commonwealth of England'),
  british: L('British', 'english@4,5 norman@4 scottish@4 welsh@4', 'Great Britain|British Empire|United Kingdom|Albion Commonwealth'),

  // ── the lands Britain and France settled ──
  american: L('American', '', 'Thirteen Colonies|United States of America|Republic of Texas|United States|Woodland / Cascadia Bio-Bloc|Sol Concordance (Americas)|Cascadia-Elderwood Grove Syndicate'),
  canadian: L('Canadian', 'british@5', 'New France|Dominion of Canada|Canada|Woodland / Cascadia Bio-Bloc|Boreal Super-Grid Union|Sol Concordance (Americas)|Cascadia-Elderwood Grove Syndicate'),
  australasian: L('Australian and New Zealand', 'british@5', 'Commonwealth of Australia|Dominion of New Zealand|Australia|New Zealand|Pacifica Oceania Coalition'),

  // ── the north ──
  norse: L('Norse', 'steppe_ancestors@1', 'Proto-Norse (Fosna-Hensbacka)|Nordic Bronze Kingdom|Nordic Seafarers|Vendel Proto-Norse|Svear (Uppsala Kings)|Vikings|Kingdom of Norway|Icelandic Commonwealth|North Sea Empire (Cnut)|Kingdom of Denmark-Norway|Swedish Empire|Kalmar Union|United Kingdoms of Sweden & Norway|Industrial Kingdom of Sweden|Kingdom of Norway (1905)|Kingdom of Denmark|Nordic Council / Norway|Kingdom of Sweden (Nordic Welfare State)|Republic of Iceland|Boreal Super-Grid Union|Hyperborean Imperial Hegemony|Polar Space-Elevator Consortium|Nordic Bio-Timber Collective'),
  norman: L('Norman', 'norse@3', 'Duchy of Normandy'),
  finnic: L('Finnic', '', 'Proto-Uralic (Kunda)|Sámi|Finnic Forest-Tundra|Samoyedic Reindeer Clans|Permians (Bjarmaland)|Kvenland|Grand Duchy of Finland|Finnish Republic (Winter War)|Republic of Estonia|Republic of Finland|Estonia|Cryo-Vault Technocracy|Polar Space-Elevator Consortium|Boreal Super-Grid Union'),

  // ── the Germanic lands and the Low Countries ──
  gothic: L('Gothic', '', 'Goths|Visigothic Kingdom|Ostrogothic Kingdom'),
  germanic: L('Germanic', 'old_european@1 steppe_ancestors@1', 'Ertebølle Baltic Fishers|Únětice Bronze Clans|Germanic Tribes|Goths|Saxons|Franks|Holy Roman Empire|Kingdom of Prussia|Hanseatic League|Duchy of Bavaria|North German Confederation|German Empire / German Reich|Federal Republic of Germany|Central European Machine-Union'),
  austrian: L('Austrian', '', 'Archduchy of Austria (Habsburg)|Austria-Hungary|Republic of Austria|Alpine Citadel Directorate|Central European Machine-Union'),
  swiss: L('Swiss', 'germanic@3 celtic@3', 'Old Swiss Confederacy|Thirteen Cantons|Swiss Neutral Republic|Swiss Confederation|Alpine Citadel Directorate'),
  burgundian: L('Burgundian', 'germanic@3 celtic@3', 'Duchy of Burgundy'),
  dutch: L('Low Countries', 'burgundian@4 germanic@4', 'Dutch Republic|Kingdom of the Netherlands|Kingdom of Belgium|Netherlands (Delta Technocracy)|Belgian Federation|Dutch Sea-Wall Technocracy'),

  // ── the Latin west ──
  french: L('French', 'celtic@3 germanic@3 norman@4 burgundian@4', 'Gallic-Roman Realm|Franks|Kingdom of France|Kingdom of France (Bourbon)|French Empire (Napoleonic)|French Third Republic|French Republic|Carolingian / Neo-Frankish Union'),
  roman: L('Roman', 'italic@2', 'Latins|Roman Republic|Roman Empire|Restored Roman Empire|Roman Industrial Empire|Roman Federation|Imperium of the Stars'),
  italic: L('Italian', 'old_european@1 steppe_ancestors@1 roman@3,4,5,6', 'Latins|Etruscans|Etruscan League|Republic of Venice|Ostrogothic Kingdom|Papal States|Grand Duchy of Tuscany|Kingdom of Piedmont-Sardinia|Kingdom of Italy (Risorgimento)|Italian Republic|Mediterranean League'),
  iberian: L('Iberian', '', 'Tartessos|Celtiberians|Visigothic Kingdom|Crown of Castile|Crown of Aragon|Kingdom of Portugal|Iberian Union'),
  spanish: L('Spanish', 'iberian@4', 'Crown of Castile|Crown of Aragon|Spanish Empire|Iberian Union|Kingdom of Spain|Spain (Atlantic / EU Power)|Iberian-Atlantic Star-Armada'),
  portuguese: L('Portuguese', 'iberian@4', 'Kingdom of Portugal|Portuguese Maritime Empire|Lusophone Atlantic Syndicate|Iberian Union|Kingdom of Portugal & Overseas|Portuguese Republic|Iberian-Atlantic Star-Armada'),

  // ── Latin America and the Caribbean ──
  latin_american: L('Latin American', 'spanish@5', 'New Spain / Viceroyalty|Gran Colombia|Argentine Republic (Pampas)|Republic of Chile|Mexican Republic|Republic of Peru / Andes|Argentine Republic|Republic of Colombia|Chile|Cuba|United Mexican States|Republic of Peru|Pampas Agro-Bio Republic|Andean Sky-Tether Empire|Amazonia Bio-Sovereignty|Sol Concordance (Americas)'),
  brazilian: L('Brazilian', 'portuguese@5', 'Empire of Brazil|Federative Republic of Brazil|Amazonia Bio-Sovereignty'),
  caribbean: L('Caribbean', 'french@5 west_african@5 british@6 spanish@6', 'Republic of Haiti|West Indies Federation|Cuba|Caribbean Sea Republic'),

  // ── the Greek world and the Balkans ──
  greek: L('Greek', 'old_european@1 steppe_ancestors@1 roman@3 anatolian@3,4', 'Cycladic Island Clans|Minoans|Sea Peoples|Mycenaeans|Hellenic Poleis|Kingdom of Macedon|Byzantine Empire|Empire of Trebizond|Byzantine Restoration|Kingdom of Greece|Hellenic Republic|Mediterranean League'),
  thracian: L('Thracian and Dacian', 'old_european@1 steppe_ancestors@1', 'Thracians|Dacia'),
  romanian: L('Romanian', 'thracian@3', 'Principality of Wallachia|United Principalities|Kingdom of Romania|Romania|Danube Commonwealth'),
  south_slavic: L('South Slavic', 'slavic@3 thracian@3 turkic@3', 'Serbian Empire|Kingdom of Croatia|First Bulgarian Empire|Republic of Ragusa|Balkan Uskok League|Kingdom of Serbia|Tsardom of Bulgaria|Kingdom of Yugoslavia|Serbia|Croatia|Bulgaria|Danube Commonwealth|Mediterranean League'),
  albanian: L('Albanian', 'thracian@3', 'Principality of Arbër|League of Lezhë|Principality of Albania|Republic of Albania|Mediterranean League'),
  hungarian: L('Hungarian', 'finnic@3 turkic@3', 'Magyar / Kingdom of Hungary|Principality of Transylvania|Austria-Hungary|Kingdom of Hungary (Regency)|Republic of Hungary|Danube Commonwealth'),

  // ── the Slavs and the Balts ──
  slavic: L('Early Slavic', 'old_european@1 steppe_ancestors@1', 'Early Slavs|Antes Confederacy|Únětice Bronze Clans'),
  russian: L('Russian', 'slavic@3', 'Kievan Rus|Novgorod Republic|Tsardom of Russia|Russian Empire / Soviet Union|Russian Federation|Hyperborean Imperial Hegemony'),
  ukrainian: L('Ukrainian', 'slavic@3', "Kievan Rus|Cossack Hetmanate|Ukrainian People's Republic|Ukraine|Vistula-Slavic Cyber-Commonwealth"),
  belarusian: L('Belarusian', 'slavic@3', 'Grand Duchy of Lithuania|Polish-Lithuanian Commonwealth|Republic of Belarus|Vistula-Slavic Cyber-Commonwealth'),
  polish: L('Polish', 'slavic@3', 'Kingdom of Poland|Polish-Lithuanian Commonwealth|Second Polish Republic|Republic of Poland|Vistula-Slavic Cyber-Commonwealth'),
  czech: L('Czech and Slovak', 'slavic@3', 'Great Moravia|Kingdom of Bohemia|Czechoslovakia|Czech Republic|Danube Commonwealth'),
  baltic: L('Baltic', 'slavic@3', 'Grand Duchy of Lithuania|Polish-Lithuanian Commonwealth|Republic of Lithuania|Baltic Assembly|Vistula-Slavic Cyber-Commonwealth'),

  // ── the steppe ──
  scythian: L('Steppe Iranian', 'steppe_ancestors@1', 'Scythians|Sintashta Charioteers|Sarmatians|Parthia (Arsacid)|Kingdom of Alania'),
  turkic: L('Turkic', 'scythian@3,4', 'Botai Horse-Tamers|Karasuk Steppe Clans|Xiongnu Confederacy|Hunnic Empire|Göktürk Khaganate|Khazar Khaganate|Golden Horde|Timurid Empire|Chagatai Khanate|Kazakh Khanate|Siberian Khanate|Khanate of Khiva|Alash Autonomy|Republic of Kazakhstan|Republic of Uzbekistan|Neo-Mongol Void-Horde'),
  turkish: L('Turkish', 'turkic@3,4 anatolian@3,4', 'Sultanate of Rum / Seljuk|Ottoman Empire|Ottoman Constitutional Empire|Republic of Turkey|Türkiye|Anatolian Star-Portal Republic'),
  mongol: L('Mongol', '', "Proto-Mongolic (Hongshan)|Slab Grave Clans|Xiongnu Confederacy|Mongol Empire|Golden Horde|Ilkhanate|Chagatai Khanate|Yuan Dynasty|Dzungar Khanate|Northern Yuan|Bogd Khanate|Mongolia|Neo-Mongol Void-Horde"),
  manchu: L('Manchu', 'mongol@3', 'Jurchen Jin Dynasty|Later Jin (Manchu)|Qing Dynasty (Early)|Reformed Qing Empire'),
  siberian: L('Siberian', '', "Proto-Siberian (Mal'ta-Buret')|Sakha|Chukchi-Bering Sea Folk|Samoyedic Reindeer Clans|Lena River Horse Clans|Kurykan Confederacy|Siberian Khanate|Siberian Republic|Siberian Federation|Hyperborean Imperial Hegemony"),

  // ── East Asia ──
  chinese: L('Chinese', '', "Yangshao Forest-Farmers|Shang|Zhou|Han Dynasty|Qin|Tang / Song Dynasty|Yuan Dynasty|Ming Dynasty|Qing Dynasty (Early)|Reformed Qing Empire|Republic of China / Beiyang|Socialist China (PRC Foundation)|People's Republic of China|Constitutional Empire of the Great River|Celestial Sino-Steppe Mandate"),
  korean: L('Korean', 'mongol@1', 'Gojoseon|Goguryeo|Goryeo|Joseon|Korean Empire|Republic of Korea|Neo-Joseon Cyber-Republic'),
  japanese: L('Japanese', '', 'Jōmon Sea-Foragers|Jōmon|Yayoi Japan|Yamato|Kamakura / Ashikaga Japan|Tokugawa Shogunate|Ryukyu Kingdom|Empire of Japan|Japan|Neo-Edo Cyber-Shogunate'),
  himalayan: L('Himalayan', '', 'Proto-Tibetan (Karuo)|Zhangzhung|Qiang Highland Clans|Tibetan Empire|Kingdom of Guge|Tibetan Ganden Phodrang|Kingdom of Nepal / Himalayas|Kingdom of Bhutan|Federal Democratic Republic of Nepal|Himalayan Monastery-Order'),

  // ── South-east Asia and the Pacific ──
  vietnamese: L('Vietnamese', '', 'Văn Lang|Âu Lạc|Đại Việt|Later Lê Dynasty|Nguyễn Vietnam|Socialist Republic of Vietnam|ASEAN Federation'),
  mainland_asia: L('Mekong and Irrawaddy', '', 'Ban Chiang Villages|Funan|Pyu City-States'),
  khmer: L('Khmer', 'mainland_asia@3', 'Khmer Empire|Kingdom of Cambodia|Free Khmer Kingdom|Cambodia|ASEAN Federation'),
  burmese: L('Burmese', 'mainland_asia@3', 'Pagan Kingdom (Burma)|Toungoo Burma|Konbaung Burma|Myanmar|ASEAN Federation'),
  tai: L('Tai', 'mainland_asia@3', 'Sukhothai Kingdom|Ayutthaya Kingdom (Siam)|Kingdom of Siam|Kingdom of Thailand|ASEAN Federation'),
  malay: L('Malay and Indonesian', '', 'Proto-Austronesian (Dapenkeng)|Austronesian Voyagers|Srivijaya|Majapahit Empire|Champa|Rajahnate of Tondo (Philippines)|Mataram Sultanate|Aceh Sultanate|First Philippine Republic|Republic of Indonesia|Malaysia|Republic of the Philippines|ASEAN Federation|Pacifica Oceania Coalition'),
  polynesian: L('Oceanian', '', 'Proto-Austronesian (Dapenkeng)|Lapita Seafarers|Samoan Chiefdoms|Tuʻi Tonga Empire|Māori (Aotearoa)|Kingdom of Hawaii|New Zealand|Federation of the Pacific Isles|Pacifica Oceania Coalition'),

  // ── South Asia ──
  indian: L('Indian', 'steppe_ancestors@1 dravidian@2,3,4,5 mughal@5', 'Mehrgarh Indus Pioneers|Indus Valley (Harappa)|Vedic Clans|Magadha|Mauryan Empire|Gupta Empire|Maratha Empire|Bengal Sultanate|Sikh Empire|British Raj (India)|Republic of India|Bharat Star-Republic'),
  dravidian: L('South Indian', '', 'Mehrgarh Indus Pioneers|Indus Valley (Harappa)|Chola Kingdom (Early)|Chola Empire (Imperial)|Vijayanagara Empire|Kingdom of Mysore|British Raj (India)|Republic of India|Bharat Star-Republic'),
  mughal: L('Indo-Persian', 'turkic@4 indian@4', 'Delhi Sultanate|Mughal Empire'),
  south_asian_muslim: L('Pakistani and Bengali', 'mughal@4,5 indian@4,6', 'Delhi Sultanate|Bengal Sultanate|Nizamate of Hyderabad|Islamic Republic of Pakistan|Bangladesh|Bay of Bengal Compact'),
  sinhala: L('Sinhala', 'indian@2 dravidian@2', 'Anuradhapura (Sri Lanka)|Polonnaruwa|Kingdom of Kandy|Dominion of Ceylon|Sri Lanka|Bay of Bengal Compact'),

  // ── the Caucasus, Iran and Anatolia ──
  georgian: L('Georgian', '', 'Proto-Caucasian (Shulaveri)|Colchis|Caucasian Iberia|Georgian Kingdom|Kingdom of Kartli-Kakheti|Democratic Republic of Georgia|Georgia|Caucasus Summit Union'),
  armenian: L('Armenian', 'anatolian@2,3,4 georgian@2', 'Urartu|Kingdom of Armenia|Bagratid Armenia|Five Melikdoms|First Republic of Armenia|Armenia|Caucasus Summit Union'),
  anatolian: L('Anatolian', '', 'Anatolian Highlanders (Çatalhöyük)|Hatti|Hittite Empire|Urartu|Neo-Hittite League'),
  iranian: L('Iranian', 'steppe_ancestors@1 scythian@2,3', 'Zagros Highlanders (Jarmo)|Elam|Medes|Median Empire|Achaemenid Persia|Parthia (Arsacid)|Sasanian Empire|Ilkhanate|Safavid Empire|Qajar / Pahlavi Iran|Islamic Republic of Iran|Zagros-Persis Star-Empire'),
  afghan: L('Afghan', 'iranian@3,4', 'Ghurid Sultanate|Durrani Empire|Emirate of Afghanistan|Afghanistan|Zagros-Persis Star-Empire'),

  // ── the Near East and the Nile ──
  mesopotamian: L('Mesopotamian', '', 'Proto-Sumerian (Ubaid)|Sumerians|Assyria (Old/Middle)|Akkadian Empire|Old Babylonian Kingdom|Neo-Babylonian Empire'),
  levantine: L('Levantine', '', 'Natufian Oasis Clans|Amorites|Phoenicians|Hyksos Steppe-Lords|Old Babylonian Kingdom|Palmyrene Empire|Nabataeans'),
  phoenician: L('Phoenician and Punic', '', 'Phoenicians|Carthage|Punic Sea Empire|Republic of New Carthage|Carthaginian Commonwealth|Lebanon|Tunisia|Mediterranean League'),
  hebrew: L('Hebrew', 'levantine@2', 'Kingdom of Israel & Judah|Restored Kingdom of Judah|Principality of Tiberias|Republic of Galilee|State of Israel|State of Israel (2050)|Mediterranean League'),
  arab: L('Arab', 'levantine@3 mesopotamian@3 phoenician@3 egyptian@3', 'Nabataeans|Palmyrene Empire|Kingdom of Saba|Arab Caliphate (Rashidun / Abbasid)|Fatimid Caliphate|Mamluk Sultanate|Caliphate of Córdoba|Omani Empire|Kingdom of Hejaz & Nejd (Saudi)|Hashemite Kingdom of Iraq|Kingdom of Saudi Arabia|United Arab Emirates / Gulf Bloc|Republic of Iraq|Qadira Spice Compact|Gulf Quantum-Emirate'),
  egyptian: L('Egyptian', '', 'Badarian Nile Folk|Egyptians|New Kingdom of Egypt|Ptolemaic Egypt|Fatimid Caliphate|Mamluk Sultanate|Sultanate of the Two Seas|Kingdom of Egypt (Modernizing)|Arab Republic of Egypt|Solar-Caliphate of New Cairo'),
  nubian: L('Nubian and Sudanese', 'egyptian@1', 'Kushites|Kingdom of Meroë|Kingdom of Makuria|Funj Sultanate|Mahdist State|Sudan|Upper Nile Solar Union'),
  ethiopian: L('Ethiopian', 'nubian@2,3', 'Dʿmt|Aksum|Kingdom of Abyssinia (Ethiopia)|Solomonic Empire of Gondar|Ethiopian Empire|Federal Democratic Republic of Ethiopia|Abyssinian Orbital Rift-Lords'),
  somali: L('Somali', '', 'Sultanate of Mogadishu|Ajuran Sultanate|Majeerteen Sultanate|Somalia|Abyssinian Orbital Rift-Lords'),

  // ── the Maghreb and Africa south of the Sahara ──
  berber: L('Berber and Maghrebi', 'phoenician@3', 'Tassili Saharan Pastoralists|Garamantes|Numidia|Almoravid / Almohad Caliphate|Caliphate of Córdoba|Moroccan Sultanate (Saadi/Alaouite)|Regency of Algiers|Maghreb / Atlas Protectorate|Kingdom of Morocco|Algeria|Tunisia|Qadira Spice Compact'),
  west_african: L('West African', 'berber@3', 'Proto-Bantu (Nok Ancestors)|Forest Kingdoms|Nok|Djenné-Djenno|Ghana Empire (Wagadu)|Mali Empire|Kanem-Bornu Empire|Kingdom of Benin|Songhai Empire|Oyo Empire|Ashanti Empire|Kingdom of Dahomey|Sokoto Caliphate|Federal Republic of Nigeria|Ghana|West African Union'),
  bantu: L('Bantu', '', 'Proto-Bantu (Nok Ancestors)|Forest Kingdoms|Kingdom of Kongo|Great Zimbabwe|Swahili Coast (Kilwa)|Mutapa|Kingdom of Luba|Zulu Kingdom|Kingdom of Buganda|Sultanate of Zanzibar|South Africa|Kenya|DR Congo|Congo Basin Union|Southern African Federation'),
  south_african: L('South African', 'british@5 dutch@5', 'Union of South Africa|South Africa|Southern African Federation'),
  malagasy: L('Malagasy', 'malay@3', 'Vazimba Chiefdoms|Kingdom of Imerina|Merina Kingdom|Madagascar|Southern African Federation'),

  // ── the first nations of the Americas and the ice ──
  first_nations: L('First Nations', '', 'Great Plains Clovis|Eastern Woodland (Poverty Point)|Hopewell|Adena Mound-Builders|Hohokam|Mississippian|Mogollon Pueblos|Cahokia|Ancestral Puebloans|Iroquois Confederacy (Haudenosaunee)|Cree Nation (Nehiyawak)|Comanche / Plains Confederacy|Shoshone|Apache & Navajo (Diné)|Haudenosaunee Woodland League|Cherokee Nation|Shawnee Confederacy|Lakota Nation|United First Nations|Woodland / Cascadia Bio-Bloc|Turtle Island Confederation|Cascadia-Elderwood Grove Syndicate'),
  mesoamerican: L('Mesoamerican', '', 'Great Plains Clovis|Olmec|Maya|Classic Maya Kingdoms|Zapotec Civilization|Teotihuacan|Toltec Empire|Aztec Empire (Mexica)|League of Mayapán|Itza Kingdom|Aztec Restoration|Mexican Republic|United Mexican States|Guatemala|Fifth Sun Republic'),
  andean: L('Andean', '', 'Proto-Andean (Chinchorro)|Norte Chico (Caral-Supe)|Chavín|Tiwanaku|Moche / Nazca|Inca Empire|Chimú Kingdom|Inca Neo-State (Vilcabamba)|Tawantinsuyu Restored|Republic of Peru / Andes|Republic of Peru|Plurinational State of Bolivia|Andean Sky-Tether Empire'),
  mapuche: L('Mapuche', 'andean@4', 'Mapuche (Araucanía)|Wallmapu Republic|Republic of Chile|Chile|Andean Sky-Tether Empire'),
  inuit: L('Inuit', '', 'Paleoeskimo (Saqqaq)|Pre-Dorset (Independence I)|Thule|Dorset Arctic Clans|Old Bering Sea Whalers|Inuit / Thule Expansion|Hudson / Arctic Trappers|Inuit Whaling Confederacy|Nunavut Commonwealth|Inuit-Thule Ice-World Clan'),
};

/** What-if nations of nation_lines and fictional_nations.js that only certain cultures would found. The others are open to all of their people. */
const STEPPE = ['scythian', 'turkic', 'mongol', 'manchu', 'hungarian'];
const CRESCENT = ['arab', 'berber', 'egyptian', 'turkish', 'iranian', 'afghan', 'mughal', 'south_asian_muslim', 'west_african', 'mesopotamian', 'levantine', 'nubian', 'somali', 'turkic'];
export const WHAT_IF_CULTURES = {
  'Great Steppe Horde': STEPPE, 'Grand Steppe Empire': STEPPE, 'Reformed Khanate': STEPPE,
  'Free Horsemen’s Host': [...STEPPE, 'russian', 'ukrainian', 'polish', 'belarusian'],
  'Federated Emirates': CRESCENT, 'Sultanate of the Arts': CRESCENT, 'Gunpowder Emirate': CRESCENT, 'Constitutional Emirates': CRESCENT,
};

/**
 * Forks where the choice should say what kind of nation you mean to be. Every other nation of the roster asks for its own
 * historical government (transformations.js), so two branches of one culture usually part there already.
 */
const law = (...laws) => ({ laws }), rule = (government, ...laws) => ({ government, laws }), act = (decision, ...laws) => ({ decisions: [decision], laws });
export const FORK_GOALS = {
  'Great Britain': rule('constitutional_monarchy', 'resident_embassies'), 'Kingdom of England': rule('feudal_monarchy', 'primogeniture'), 'North Sea Empire (Cnut)': act('royal_shipyards'),
  'Britons': law('kinship_arbitration'), 'Gaels': law('clan_assemblies'),
  'Holy Roman Empire': rule('feudal_monarchy', 'elective_monarchy'), 'Franks': act('church_council'), 'Kingdom of France': rule('feudal_monarchy', 'primogeniture'),
  'Qing Dynasty (Early)': rule('despotic_empire', 'standing_army'), 'Ming Dynasty': rule('despotic_empire', 'merit_bureaucracy'),
  'Republic of China / Beiyang': rule('republic'), 'Han Dynasty': rule('despotic_empire', 'merit_appointments'),
};

/* ── New nations, so that no culture runs out of road. N: a nation of history. W: a what-if nation of one culture. ── */
const P = { A: 'Arctic People', C: 'Coastal People', D: 'Desert People', M: 'Mountain People', P: 'Plains People', W: 'Woodland People' };
const N = (tier, name, people, ability, requires, flag, color, story, fictional = false) => ({ tier, name, people: P[people], ability, requires, flag, color, story, fictional });
const W = (...a) => N(...a, true);
const CM = 'constitutional_monarchy', DR = 'democratic_republic', FM = 'feudal_monarchy', AM = 'absolute_monarchy', VS = 'vanguard_state';

export const LINE_NATIONS = [
  // British Isles
  N(2, 'Britons', 'C', 'chariots', null, 'Green field with a white horse', '#4f7f4a', 'Celtic kingdoms of southern Britain, famous for their war chariots.'),
  N(2, 'Gaels', 'W', 'cattle', null, 'Green field with a gold harp', '#3f8a55', 'Cattle lords and poets of Ireland, whose kin also settled the coast of Scotland.'),
  N(3, 'Principality of Wales', 'M', 'archers', rule(FM, 'martial_honour'), 'Green field with a red dragon', '#a83a33', 'The princes of Gwynedd unite the Welsh valleys and hold them with castles and longbows.'),
  W(4, 'Scottish Empire', 'M', 'highlanders', act('expedition', 'royal_roads'), 'Blue field with a white saltire and a gold crown', '#1f4f94', 'Scotland refuses the union, finds its own colonies, and the thistle flies on three oceans.'),
  W(4, 'Kingdom of Cambria', 'M', 'archers', rule(AM), 'White field with a red dragon and a gold crown', '#b5453a', 'Owain Glyndŵr’s rising succeeds, with its own parliament, church and universities.'),
  N(4, 'Commonwealth of England', 'C', 'drill', rule('republic', 'press_freedom'), 'White field with a red cross and a gold harp', '#8d2f3a', 'Parliament tries its king, abolishes the crown and governs by itself, with a new army behind it.'),
  N(4, 'Confederate Ireland', 'W', 'faith', act('realm_assembly', 'resident_embassies'), 'Green field with a gold harp', '#2f7f4f', 'An Irish assembly at Kilkenny governs most of the island and sends envoys to the courts of Europe.'),
  W(5, 'Caledonian Commonwealth', 'M', 'ironworks', act('industrial_expo', 'compulsory_schooling'), 'Blue field with a white saltire and a black wheel', '#2a5c9a', 'Clyde shipyards and village schools make an independent Scotland the engineer of the world.'),
  W(5, 'Scottish Overseas Dominion', 'M', 'colonial', rule(CM, 'naval_act'), 'Blue field with a white saltire and a gold ship', '#234a86', 'The Darien colony takes root after all, and Edinburgh governs harbors from Panama to Nova Scotia.'),
  W(5, 'Cambrian Coal Republic', 'M', 'welfare', rule(DR, 'factory_acts'), 'Black field with a red dragon', '#4a3b3b', 'The valleys that fuel the world’s ships decide to keep the profit, and the vote.'),
  N(5, 'Irish Free State', 'W', 'civic_virtue', rule(CM, 'land_reform'), 'Tricolour green, white and orange with a gold harp', '#2f8f5b', 'After a war of independence Ireland governs itself, and the tenants own their farms.'),
  W(6, 'Republic of Scotland', 'M', 'clean_energy', rule(DR, 'mixed_economy'), 'Blue field with a white saltire', '#2166b0', 'Oil first and wind after it pay for a republic of its own.'),
  W(6, 'Republic of Wales', 'M', 'welfare', rule(DR, 'universal_healthcare'), 'White and green field with a red dragon', '#3c8f55', 'A small country with its own language, its own parliament and the best hospitals in the west.'),
  W(7, 'Albion Commonwealth', 'C', 'sea_power', rule(CM, 'colonial_charter_offworld'), 'Blue field with a white cross and a gold crown', '#2b4a86', 'The isles bind their old dominions together again, this time by satellite and free consent.'),
  W(7, 'Northern Isles Tidal Union', 'M', 'sea_power', act('sea_walls'), 'Blue field with a white wave and a gold thistle', '#2e6f9f', 'Tides and deep water power a union of every northern isle, governed from Edinburgh.'),
  W(7, 'Atlantic Gaelic League', 'W', 'pioneers', act('launch_campaign'), 'Green field with a gold star and a white wave', '#2f9460', 'The Celtic shores of the Atlantic share one language of law and one launch site.'),
  // settled lands
  N(4, 'New France', 'W', 'fur_trade', act('trading_company', 'land_grants'), 'Blue field with a gold lily and a white cross', '#4a6fb0', 'Trappers, farmers and missionaries build a French country along the Saint Lawrence.'),
  N(5, 'Republic of Texas', 'P', 'neutrality', rule('republic', 'selective_service'), 'Blue field with a white star', '#2d4f8f', 'Settlers break away from Mexico and govern themselves for nine years under a single star.'),
  N(5, 'Dominion of New Zealand', 'C', 'welfare', rule(CM, 'land_reform'), 'Blue field with four red stars', '#1f3f7f', 'Far from every rival, it is the first country where women vote in national elections.'),
  N(6, 'New Zealand', 'C', 'neutrality', rule(CM, 'universal_healthcare'), 'Blue field with four red stars', '#24508f', 'Two peoples and one treaty, on islands that keep nuclear weapons out.'),
  // the north
  N(5, 'Kingdom of Denmark', 'A', 'sound_toll', rule(CM, 'compulsory_schooling'), 'Red field with a white cross', '#b3313a', 'A kingdom that lost its empire turns to schools, co-operatives and trade.'),
  N(3, 'Kvenland', 'A', 'fur_trade', rule('chiefdom'), 'White field with a blue bear', '#6f93b5', 'The sagas tell of a northern people beside the Bothnian gulf who traded furs and fought the Norse.'),
  N(4, 'Grand Duchy of Finland', 'A', 'fortress', rule(FM, 'provincial_administration'), 'Red field with a gold lion', '#a33a3f', 'A duchy with a proud title, its own castles and a frontier that never sleeps.'),
  N(5, 'Republic of Estonia', 'A', 'civic_virtue', rule(DR, 'land_reform'), 'Tricolour blue, black and white', '#3b6ea5', 'A singing nation wins its independence between two collapsing empires.'),
  N(6, 'Estonia', 'A', 'technocracy', rule(DR, 'automated_logistics'), 'Tricolour blue, black and white with a gold star', '#3f7fbf', 'A state that moved its offices, its taxes and its elections online.'),
  // Germanic lands
  N(6, 'Republic of Austria', 'M', 'civic_virtue', rule(DR, 'universal_healthcare'), 'Tricolour red, white and red', '#c23b42', 'The small heart of an old empire lives well as a neutral host to the world.'),
  N(4, 'Thirteen Cantons', 'M', 'drill', rule('republic', 'local_autonomy'), 'Red field with a white cross and a gold ring', '#b5323a', 'Thirteen small states without a king hire out the best infantry in Europe.'),
  N(3, 'Duchy of Burgundy', 'W', 'merchant_republic', act('patronage', 'primogeniture'), 'Blue and gold field with a red cross', '#7a3550', 'Dukes richer than kings gather lands from the Alps to the North Sea.'),
  N(6, 'Belgian Federation', 'P', 'diplomacy', rule(CM, 'open_borders'), 'Tricolour black, gold and red', '#c9a02f', 'Two languages, one king, and the meeting rooms of a whole continent.'),
  // Latin west
  N(5, 'French Empire (Napoleonic)', 'W', 'legions', rule('military_junta', 'mass_mobilisation'), 'Tricolour blue, white and red with a gold eagle', '#2a3f8f', 'A general of the Revolution crowns himself and redraws every border in Europe.'),
  N(2, 'Etruscan League', 'P', 'artisans', rule('city_state'), 'Red field with a gold winged horse', '#a5543a', 'Twelve cities share their gods and their goldsmiths, but never quite one army.'),
  N(3, 'Papal States', 'C', 'faith', rule('theocracy'), 'White and gold field with crossed keys', '#d3b04a', 'The bishop of Rome governs the middle of Italy as well as the souls of the west.'),
  N(4, 'Grand Duchy of Tuscany', 'C', 'artisans', act('talent_search', 'royal_arts_patronage'), 'Gold field with red balls and a blue lily', '#b8763a', 'Florentine bankers become dukes, and their painters outlive them.'),
  W(4, 'Restored Roman Empire', 'P', 'legions', rule('despotic_empire', 'standing_army'), 'Red field with a gold eagle', '#9a2434', 'Rome never fell: the legions learned gunpowder, and the Senate still argues on the Forum.'),
  W(5, 'Roman Industrial Empire', 'P', 'monument_builders', act('railway_network', 'selective_service'), 'Crimson field with a gold eagle and a black wheel', '#86202f', 'All railways lead to Rome, and the legions travel by timetable.'),
  W(6, 'Roman Federation', 'P', 'legions', rule(DR, 'federal_charter'), 'Crimson field with a gold wreath and white stars', '#a8323c', 'Citizenship is offered to every province once more, and this time each of them has a vote.'),
  W(7, 'Imperium of the Stars', 'P', 'legions', rule('planetary_hegemony'), 'Purple field with a gold eagle and a white star', '#6d2a5a', 'The eagle standards are planted on other worlds, and roads are drawn between them.'),
  W(7, 'Mediterranean League', 'C', 'merchant_republic', act('sea_walls'), 'Blue field with a ring of white stars and a gold trident', '#2b7fa8', 'The shores of the old sea share its water, its sunlight and its government.'),
  N(1, 'Tartessos', 'C', 'mountain_silver', law('open_markets'), 'Blue field with a gold bull', '#b9883a', 'Phoenician and Greek captains spoke of a silver kingdom beyond the Pillars of Hercules.'),
  N(2, 'Celtiberians', 'P', 'ambush', law('warrior_code'), 'Red field with a gold bull', '#9b4f33', 'Hill towns of Spain whose short swords and raids wore down army after army.'),
  N(3, 'Kingdom of Portugal', 'C', 'reconquista', rule(FM, 'fishing_rights'), 'White field with five blue shields', '#3a6fa0', 'A county on the Atlantic makes itself a kingdom and turns its face to the ocean.'),
  N(4, 'Iberian Union', 'C', 'marriages', act('grand_embassy', 'regional_capitals'), 'White field with a red saltire and a gold crown', '#b3872f', 'One king wears the crowns of Spain and Portugal, and both their empires.'),
  N(6, 'Portuguese Republic', 'C', 'thalassocracy', rule(DR, 'open_borders'), 'Green and red field with a gold sphere', '#3a8550', 'Soldiers with carnations in their rifles end a dictatorship and an empire in one spring.'),
  // Latin America and the Caribbean
  N(6, 'Republic of Colombia', 'M', 'light_horse', rule(DR, 'farm_subsidies'), 'Tricolour gold, blue and red', '#d3a92f', 'Three mountain chains, two oceans and coffee on every slope between them.'),
  N(6, 'Chile', 'M', 'thalassocracy', rule(DR, 'free_market_charter'), 'White and red field with a white star on blue', '#b8403d', 'Copper, wine and the clearest night skies on Earth, in the longest country of all.'),
  N(6, 'Cuba', 'C', 'peoples_war', rule(VS), 'Blue and white stripes with a white star on red', '#2f62a8', 'A revolution on a sugar island outlasts ten presidents of its neighbor.'),
  N(6, 'West Indies Federation', 'C', 'union_crowns', rule(CM, 'open_borders'), 'Blue field with white waves and a gold sun', '#2f8fb5', 'Ten island colonies join in one federation on their way to independence.'),
  W(7, 'Caribbean Sea Republic', 'C', 'tourism', act('sea_walls'), 'Blue field with a gold sun and a green palm', '#2fa39a', 'The islands stop fighting the hurricanes and begin to harvest them.'),
  // Greeks and Balkans
  W(4, 'Byzantine Restoration', 'C', 'diplomacy', act('star_fortresses', 'royal_academy'), 'Gold field with a black double eagle', '#7f3a7a', 'The walls hold in 1453, and the city spends the next century buying cannon and friends.'),
  N(6, 'Hellenic Republic', 'C', 'civic_virtue', rule(DR, 'open_borders'), 'Blue and white stripes with a white cross', '#2f74b8', 'Democracy comes home, with the largest merchant fleet in the world.'),
  N(1, 'Thracians', 'M', 'light_horse', law('warrior_code'), 'Red field with a white horse', '#8f5a36', 'Horsemen and goldsmiths of the Balkan hills, as many as the stars according to Herodotus.'),
  N(3, 'Principality of Wallachia', 'P', 'ambush', rule(FM, 'fortress_doctrine'), 'Blue field with a gold eagle', '#c09a35', 'Princes between two empires survive by tribute, night attacks and nerve.'),
  N(4, 'United Principalities', 'P', 'union_crowns', act('war_council', 'standing_army'), 'Tricolour red, gold and blue with a gold eagle', '#c2a13a', 'In 1600 one prince holds Wallachia, Moldavia and Transylvania together for a few months.'),
  N(5, 'Kingdom of Romania', 'P', 'breadbasket', rule(CM, 'land_reform'), 'Tricolour blue, gold and red with a gold crown', '#d0ab38', 'Two principalities choose the same prince on purpose, and become a kingdom.'),
  N(6, 'Romania', 'P', 'forest_harvest', rule(DR, 'farm_subsidies'), 'Tricolour blue, gold and red', '#cfa92f', 'The Danube, the Carpathians and a Latin tongue among Slavic neighbors.'),
  N(4, 'Republic of Ragusa', 'C', 'hansa', rule('republic', 'mercantile_charter'), 'White field with a red bend and a gold saint', '#a9443f', 'A walled city of merchants stays free for centuries by never offending anybody powerful.'),
  W(4, 'Balkan Uskok League', 'M', 'ambush', act('letters_of_marque', 'local_autonomy'), 'Red field with a black falcon', '#7a3f34', 'Refugees, pirates and mountain captains find that together they are a state.'),
  N(5, 'Kingdom of Serbia', 'M', 'highlanders', rule(CM, 'selective_service'), 'Tricolour red, blue and white with a white eagle', '#a93b44', 'Pig farmers rise against an empire twice, and the second time they keep what they won.'),
  N(5, 'Tsardom of Bulgaria', 'P', 'drill', rule(CM, 'military_academies'), 'Tricolour white, green and red with a gold lion', '#4c8a5a', 'A nation reborn after five centuries takes back the title of its medieval emperors.'),
  N(5, 'Kingdom of Yugoslavia', 'M', 'union_crowns', rule(AM, 'provincial_administration'), 'Tricolour blue, white and red with a white eagle', '#35559a', 'The South Slavs share one kingdom for the first time, and argue about it from the first day.'),
  N(6, 'Serbia', 'M', 'highlanders', rule(DR, 'reserve_forces'), 'Tricolour red, blue and white with a white double eagle', '#b0434b', 'At the crossing of the Danube and every road through the Balkans.'),
  N(6, 'Croatia', 'C', 'fishers', rule(DR, 'open_borders'), 'Red and white chequered field', '#c4454b', 'A thousand islands, and a crown older than most of its neighbors.'),
  N(6, 'Bulgaria', 'P', 'scholars', rule(DR, 'open_universities'), 'Tricolour white, green and red', '#4b9462', 'The land that gave the Slavs their alphabet still trains more engineers than it can keep.'),
  N(3, 'Principality of Arbër', 'M', 'light_horse', rule(FM), 'Red field with a black eagle and a white star', '#a23232', 'The first Albanian state, on the road from the Adriatic to the Balkans.'),
  N(4, 'League of Lezhë', 'M', 'peoples_war', act('war_council', 'martial_honour'), 'Red field with a black double eagle', '#b02a2f', 'Skanderbeg swears the mountain lords together and holds off sultans for twenty-five years.'),
  N(5, 'Principality of Albania', 'M', 'cattle', rule(CM, 'local_autonomy'), 'Red field with a black double eagle and a gold crown', '#a4262c', 'The last nation of the Balkans to raise its own flag.'),
  N(6, 'Republic of Albania', 'M', 'clans', rule(DR, 'reserve_forces'), 'Red field with a black double eagle and a gold ring', '#c0333a', 'A country that built bunkers by the hundred thousand, and now grows mushrooms in them.'),
  N(4, 'Principality of Transylvania', 'M', 'tolerance', act('church_council', 'religious_tolerance'), 'Blue field with a black eagle and seven red towers', '#6b5a9a', 'Four faiths are protected by law here while the rest of Europe burns for one.'),
  N(5, 'Kingdom of Hungary (Regency)', 'P', 'warrior_code', rule('military_junta'), 'Tricolour red, white and green with a gold crown', '#5a8a52', 'A kingdom without a king, governed by an admiral without a sea.'),
  N(6, 'Republic of Hungary', 'P', 'neutrality', rule(DR, 'open_universities'), 'Tricolour red, white and green', '#4f9458', 'It opens its border fence for a picnic, and an iron curtain comes down behind it.'),
  W(7, 'Danube Commonwealth', 'P', 'river_granary', act('citizens_dividend'), 'Blue field with a white wave and gold stars', '#3f73a8', 'Ten countries on one river finally agree to share one government as well.'),
  // Slavs and Balts
  N(5, "Ukrainian People's Republic", 'P', 'revolution', rule(DR, 'land_reform'), 'Blue and gold field with a gold trident', '#4a86c5', 'Kyiv declares independence in the ruins of the Russian Empire.'),
  N(6, 'Republic of Belarus', 'W', 'frontier', rule(AM), 'Red and green field with a white ornament', '#5a9a50', 'Forest, marsh and factory towns on the main road between Warsaw and Moscow.'),
  N(3, 'Kingdom of Poland', 'P', 'knights', rule(FM, 'elective_monarchy'), 'Red field with a white eagle', '#b23a45', 'The people of the fields take baptism, a crown and a fortress in every town.'),
  N(3, 'Great Moravia', 'W', 'scholars', act('missionaries'), 'Blue field with a white cross', '#5a78b0', 'The first great Slavic state asks for teachers, and receives an alphabet.'),
  N(5, 'Czechoslovakia', 'W', 'modernizers', rule(DR, 'factory_acts'), 'White and red field with a blue triangle', '#3f5fa0', 'The workshops of a fallen empire become a stubborn democracy.'),
  N(6, 'Czech Republic', 'W', 'artisans', rule(DR, 'free_market_charter'), 'White and red field with a blue wedge', '#4670b5', 'Playwrights lead a revolution without breaking a window.'),
  N(5, 'Republic of Lithuania', 'W', 'forest_harvest', rule(DR, 'compulsory_schooling'), 'Tricolour gold, green and red', '#b89b35', 'The last pagans of Europe return to the map as a republic.'),
  N(6, 'Baltic Assembly', 'W', 'civic_virtue', rule(DR, 'federal_charter'), 'White field with a blue wave and three gold stars', '#5f8fae', 'Two million people join hands across three countries, and their parliaments begin to meet.'),
  // the steppe
  N(3, 'Kingdom of Alania', 'M', 'horse_lords', rule(FM), 'Red field with a gold leopard', '#a0693a', 'Heirs of the Sarmatians guard the passes of the Caucasus and hire out their cavalry.'),
  N(4, 'Kazakh Khanate', 'P', 'steppe_empire', rule('tribal_horde'), 'Blue field with a gold eagle', '#3f9fb5', 'Two brothers lead their clans away from a harsh khan, and the free riders become a people.'),
  N(5, 'Khanate of Khiva', 'D', 'caravan', rule(AM), 'Green field with a white crescent', '#4a8a78', 'An oasis behind two deserts, where the caravan roads end and the melons are famous.'),
  N(5, 'Alash Autonomy', 'P', 'civic_virtue', rule(DR, 'compulsory_schooling'), 'Green field with a white crescent and star', '#3f8f6a', 'Kazakh writers and lawyers found a government of their own in the storm of 1917.'),
  N(6, 'Republic of Uzbekistan', 'D', 'silk_road', rule(DR, 'global_trade_accord'), 'Tricolour blue, white and green with a white crescent', '#3a9bbf', 'Samarkand and Bukhara have been selling to strangers for two thousand years.'),
  N(5, 'Ottoman Constitutional Empire', 'M', 'tolerance', rule(CM, 'bill_of_rights'), 'Red field with a white crescent and star', '#b33a34', 'A sultan opens a parliament and promises every subject the same law.'),
  N(6, 'Türkiye', 'M', 'entrepot', rule(DR, 'military_academies'), 'Red field with a white crescent and star and a gold ring', '#c8373b', 'Two continents, two seas, and a bridge between them that everyone needs.'),
  N(1, 'Slab Grave Clans', 'P', 'warrior_code', law('horse_culture'), 'Gray field with a black horse', '#7d8a7a', 'Herders of the eastern steppe mark their dead with great stone slabs.'),
  N(4, 'Northern Yuan', 'P', 'warrior_code', rule('tribal_horde', 'tributary_system'), 'Blue field with a white falcon', '#4f7fae', 'Driven from China, the heirs of Kublai rule the steppe and never give up the title.'),
  N(5, 'Bogd Khanate', 'P', 'faith', rule(AM, 'state_orthodoxy'), 'Gold field with a red soyombo', '#c99a35', 'A living Buddha becomes khan of an independent Mongolia.'),
  N(3, 'Jurchen Jin Dynasty', 'W', 'horse_lords', rule('despotic_empire'), 'Gold field with a black falcon', '#a88535', 'Forest horsemen of Manchuria take the northern half of China and its ways.'),
  W(5, 'Reformed Qing Empire', 'P', 'mandate', rule(CM, 'compulsory_schooling'), 'Gold field with a blue dragon', '#d0a02f', 'The reforms of 1898 last more than a hundred days, and the dragon throne gains a parliament.'),
  W(6, 'Constitutional Empire of the Great River', 'P', 'mandate', rule(CM), 'Gold field with a red sun and a blue dragon', '#c78f2f', 'An emperor who only signs, a parliament that only argues, and factories that never close.'),
  W(2, 'Lena River Horse Clans', 'A', 'horse_lords', law('horse_culture'), 'White field with a gold horse', '#8a98a8', 'Riders carry their horses’ grain north until the horses learn to dig for grass under the snow.'),
  N(3, 'Kurykan Confederacy', 'A', 'cattle', rule('tribal_horde'), 'Blue field with a white horse and rider', '#5f86a8', 'Horse breeders and smiths beside Lake Baikal, whose rock drawings still show their riders.'),
  N(5, 'Siberian Republic', 'A', 'pioneers', rule(DR, 'volunteer_army'), 'White and green field with a black pine', '#6fa37a', 'For one summer in 1918 Siberia has a government, an army and a flag of its own.'),
  W(6, 'Siberian Federation', 'A', 'gold_salt', rule(DR, 'federal_charter'), 'White and green field with a gold sun', '#7bb08a', 'Diamonds, gas and rivers as wide as seas belong at last to the people who live beside them.'),
  // East Asia
  N(1, 'Gojoseon', 'M', 'warrior_code', law('sacred_kingship'), 'White field with a black bear', '#6a7fa5', 'The first Korean kingdom, founded in legend by the son of a bear.'),
  N(2, 'Goguryeo', 'M', 'peoples_war', rule('monarchy'), 'Red field with a black three-legged crow', '#a03f35', 'Mountain fortresses and armored horsemen defeat the largest armies China can send.'),
  N(3, 'Kingdom of Guge', 'M', 'dharma', rule('theocracy'), 'White field with a gold wheel', '#b88b3f', 'Exiled Tibetan princes carve a kingdom, and hundreds of temples, into the cliffs of the far west.'),
  N(5, 'Kingdom of Bhutan', 'M', 'temple_builders', rule(AM), 'Gold and orange field with a white dragon', '#d08a30', 'The land of the thunder dragon chooses its first king and locks its gates.'),
  // South-east Asia and the Pacific
  N(1, 'Văn Lang', 'C', 'artisans', law('irrigation_edicts'), 'Gold field with a black bird', '#c08f3a', 'Rice farmers of the Red River and their great bronze drums.'),
  N(2, 'Âu Lạc', 'C', 'fortress', rule('monarchy'), 'Red field with a gold spiral', '#a8482f', 'A king builds a spiral citadel and arms it, so the story goes, with a magic crossbow.'),
  N(4, 'Later Lê Dynasty', 'C', 'bureaucracy', rule(FM, 'merit_bureaucracy'), 'Gold field with a red dragon', '#c4632f', 'A landowner drives out the Ming and writes a code of laws that lasts for centuries.'),
  N(5, 'Nguyễn Vietnam', 'C', 'mandate', rule(AM), 'Gold field with a red ring', '#cf8a2f', 'From the citadel of Huế one family governs the whole coast for the first time.'),
  N(1, 'Ban Chiang Villages', 'W', 'artisans', law('communal_granaries'), 'White field with a red spiral', '#b5634a', 'Farmers of the Mekong plateau cast bronze and paint red spirals on their pots.'),
  N(2, 'Funan', 'W', 'canals', law('open_markets'), 'Blue field with a gold serpent', '#5f8f6a', 'Canals join the delta to a port where Roman coins have been found.'),
  N(2, 'Pyu City-States', 'W', 'dharma', rule('city_state'), 'Gold field with a white stupa', '#c29a4a', 'Walled round cities on the Irrawaddy, so gentle that their silk was cotton, to spare the worms.'),
  N(4, 'Kingdom of Cambodia', 'W', 'temple_builders', rule(FM, 'state_orthodoxy'), 'Red field with a white temple', '#a8503f', 'The court leaves Angkor for the river, and the forest closes over the old capital.'),
  W(5, 'Free Khmer Kingdom', 'W', 'temple_builders', rule(CM), 'Blue and red field with a white temple', '#3f5a9a', 'Cambodia plays its neighbors and the French against each other, and keeps its throne.'),
  N(6, 'Cambodia', 'W', 'tourism', rule(CM, 'farm_subsidies'), 'Blue and red field with a white temple and gold star', '#4766aa', 'A people that survived the worst of its century guards the largest temple on Earth.'),
  N(4, 'Toungoo Burma', 'W', 'warrior_code', rule(FM, 'standing_army'), 'White field with a gold peacock', '#b98a3a', 'Elephants and Portuguese guns build the largest empire South-east Asia has seen.'),
  N(5, 'Konbaung Burma', 'W', 'warrior_code', rule(AM), 'White field with a green peacock', '#5f9a5a', 'A village chief founds the last dynasty of Burma, and it fights China to a standstill.'),
  N(6, 'Myanmar', 'W', 'mountain_silver', rule('military_junta'), 'Tricolour gold, green and red with a white star', '#c9a437', 'Teak, jade and rubies, in a country whose generals seldom go back to barracks.'),
  N(3, 'Sukhothai Kingdom', 'P', 'dharma', rule(FM), 'Red field with a gold elephant', '#c0733a', 'A king hangs a bell at his gate, so that anyone with a grievance may ring it.'),
  N(5, 'Kingdom of Siam', 'P', 'diplomacy', rule(AM), 'Red field with a white elephant', '#b5424a', 'Clever kings give up provinces instead of freedom, and are never colonized.'),
  N(4, 'Mataram Sultanate', 'C', 'spice_islands', rule(AM), 'Red field with a gold crescent', '#a55a3a', 'Sultan Agung unites most of Java and twice besieges the Dutch in Batavia.'),
  N(5, 'Aceh Sultanate', 'C', 'spice_islands', rule(AM, 'state_orthodoxy'), 'Red field with a white crescent and sword', '#b03f36', 'The pepper ports of northern Sumatra fight for their freedom for thirty years.'),
  N(5, 'First Philippine Republic', 'C', 'tolerance', rule(DR), 'Blue and red field with a gold sun on white', '#3f62b0', 'The first constitutional republic in Asia is proclaimed from a window in Cavite.'),
  N(6, 'Malaysia', 'C', 'entrepot', rule(CM, 'free_market_charter'), 'Red and white stripes with a gold crescent on blue', '#3a5faa', 'Nine sultans take turns at being king, over the busiest strait in the world.'),
  N(2, 'Samoan Chiefdoms', 'C', 'wayfinders', law('fishing_rights'), 'Blue field with a white canoe', '#3f8fb0', 'Chiefs speak in council, and their canoes sail on to every island of the east.'),
  N(6, 'Federation of the Pacific Isles', 'C', 'wayfinders', rule(DR, 'fishing_rights'), 'Blue field with a ring of white stars', '#3b8fc0', 'Small island states vote together and fish an ocean larger than any continent.'),
  W(7, 'ASEAN Federation', 'C', 'spice_islands', act('citizens_dividend'), 'Blue field with a gold rice sheaf on red', '#3560a8', 'Ten nations that agreed on nothing but trade discover that trade was enough.'),
  // South Asia
  N(3, 'Delhi Sultanate', 'D', 'tribute', rule('despotic_empire'), 'Green field with a white crescent', '#5a8a4a', 'Five dynasties hold Delhi, keep out the Mongols and strike coins for half of India.'),
  N(5, 'Kingdom of Mysore', 'M', 'gunpowder', rule(AM, 'military_academies'), 'Red field with a gold tiger', '#b0572f', 'The Tiger of Mysore answers the East India Company with iron rockets.'),
  N(5, 'Nizamate of Hyderabad', 'D', 'gold_salt', rule(AM), 'Gold field with a white disc and green edge', '#c4a03a', 'The diamond mines of Golconda make its Nizam the richest man alive.'),
  N(6, 'Bangladesh', 'P', 'canals', rule(DR, 'farm_subsidies'), 'Green field with a red disc', '#2f8a5a', 'A nation born of its language, on the most generous and dangerous delta in the world.'),
  N(3, 'Polonnaruwa', 'C', 'river_granary', rule(FM, 'irrigation_edicts'), 'Red field with a gold lion and a blue wave', '#a5623a', 'Not one drop of rain should reach the sea without serving the people, says its king.'),
  N(4, 'Kingdom of Kandy', 'M', 'fortress', act('fortify_frontier', 'forestry_rights'), 'Red field with a gold lion and sword', '#a0402f', 'A highland kingdom keeps its roads bad on purpose, and three empires get lost on them.'),
  N(5, 'Dominion of Ceylon', 'C', 'monsoon_trade', rule(CM, 'compulsory_schooling'), 'Red field with a gold lion and green edge', '#b8733a', 'Tea hills, railways and one of the first votes for everybody in Asia.'),
  N(6, 'Sri Lanka', 'C', 'dharma', rule(DR, 'universal_healthcare'), 'Maroon field with a gold lion and green and orange bands', '#9a4a3a', 'It elects the first woman in the world to lead a government.'),
  W(7, 'Bay of Bengal Compact', 'C', 'river_granary', act('sea_walls'), 'Green field with a red sun over a white wave', '#2f9478', 'Those with the most to lose from the rising sea learn to live on top of it, and teach the rest.'),
  // Caucasus, Iran, Anatolia
  N(1, 'Colchis', 'M', 'gold_salt', law('forestry_rights'), 'Green field with a gold ram', '#4f8f6a', 'Rivers so rich that fleeces laid in the water came out golden.'),
  N(2, 'Caucasian Iberia', 'M', 'tribute', rule('monarchy'), 'White field with a red cross and a gold gate', '#a5524a', 'The keeper of the Caucasus gates, courted by Rome and Persia alike.'),
  N(4, 'Kingdom of Kartli-Kakheti', 'M', 'light_horse', rule(FM), 'Red field with a white horseman', '#a8403f', 'King Erekle fights beside his peasants on every border at once.'),
  N(5, 'Democratic Republic of Georgia', 'M', 'scholars', rule(DR, 'land_reform'), 'Dark red field with a black and white corner', '#7a2f3a', 'Three years of freedom, with elections, land reform and a parliament of poets.'),
  N(6, 'Georgia', 'M', 'tourism', rule(DR, 'free_market_charter'), 'White field with five red crosses', '#c23f45', 'Eight thousand harvests of wine, and a new bridge from the Caspian to the Black Sea.'),
  N(3, 'Bagratid Armenia', 'M', 'temple_builders', rule(FM), 'Red field with a gold lion and cross', '#b0503f', 'Ani, city of a thousand and one churches, stands on the road between empires.'),
  N(4, 'Five Melikdoms', 'M', 'warrior_code', act('war_council', 'local_autonomy'), 'Red field with a gold eagle and five towers', '#9f4f45', 'Five Armenian princes keep their own swords and laws in the mountains of Karabakh.'),
  N(5, 'First Republic of Armenia', 'M', 'faith', rule(DR, 'volunteer_army'), 'Tricolour red, blue and orange', '#c0693a', 'Priests ring the bells for a week, and an army of refugees saves what is left of the country.'),
  N(6, 'Armenia', 'M', 'scholars', rule(DR, 'open_universities'), 'Tricolour red, blue and orange with a gold mountain', '#c8743a', 'More Armenians live abroad than at home, and all of them send something back.'),
  W(7, 'Caucasus Summit Union', 'M', 'highlanders', act('launch_campaign'), 'White field with a red mountain and a gold star', '#b0584f', 'The peoples of the passes close the gates behind them and open a road to orbit.'),
  W(3, 'Neo-Hittite League', 'M', 'ironworks', rule(FM, 'deep_mining_charter'), 'Red field with a gold double eagle', '#8f5a3f', 'The small kingdoms that outlived Hattusa keep its script, its lions and its iron, and unite again.'),
  N(3, 'Sasanian Empire', 'M', 'silk_road', rule('despotic_empire'), 'Purple field with a gold falcon', '#7f4a8a', 'Armored horsemen, sacred fires and a royal academy, and Rome’s equal for four centuries.'),
  N(3, 'Ghurid Sultanate', 'M', 'highlanders', rule('despotic_empire', 'martial_honour'), 'Black field with a white minaret', '#5a6a5a', 'Mountain chiefs from one hidden valley conquer from Persia to the Ganges.'),
  N(5, 'Emirate of Afghanistan', 'M', 'ambush', rule(AM), 'Black field with a white fortress', '#4a5a50', 'Two empires want it as a buffer, and neither can hold it.'),
  N(6, 'Afghanistan', 'M', 'ambush', act('realm_assembly', 'reserve_forces'), 'Tricolour black, red and green', '#5a7a55', 'The valleys choose their own leaders, and strangers never stay.'),
  // Near East and Nile
  N(2, 'Neo-Babylonian Empire', 'D', 'planned_cities', rule('monarchy', 'temple_economy'), 'Blue field with a gold dragon', '#3a5fa8', 'Blue gates, a great tower and astronomers who can predict an eclipse.'),
  W(3, 'Restored Kingdom of Judah', 'D', 'fortress', rule('monarchy', 'scribal_schools'), 'Blue field with a gold lampstand', '#4a78b5', 'The revolt against Rome succeeds, and the Temple is rebuilt within a generation.'),
  W(4, 'Principality of Tiberias', 'D', 'artisans', act('talent_search', 'chartered_banks'), 'White field with a blue wave and a gold lion', '#5a8ac0', 'A banker leases a ruined town by the lake, and the exiles of Spain and Portugal build a state around it.'),
  W(5, 'Republic of Galilee', 'D', 'artisans', rule(DR, 'land_reform'), 'White field with a blue river and a gold star', '#5f94c8', 'Orchards, printing presses and village councils grow into a republic between the lake and the sea.'),
  W(3, 'Punic Sea Empire', 'C', 'sea_power', act('royal_shipyards', 'open_markets'), 'Purple field with a white crescent and a gold palm', '#7a3f8a', 'Hannibal’s reinforcements arrive in time, and the western sea speaks Punic.'),
  W(4, 'Republic of New Carthage', 'C', 'thalassocracy', act('expedition', 'mercantile_charter'), 'Purple field with a gold horse', '#6a3f94', 'Punic captains cross the ocean first, and name the far shore after home.'),
  W(5, 'Carthaginian Commonwealth', 'C', 'thalassocracy', rule(CM, 'naval_act'), 'Purple field with a gold ship and a white crescent', '#7f4fa0', 'Two judges, one assembly and a canal to the Red Sea.'),
  N(6, 'Lebanon', 'M', 'merchant_republic', rule(DR, 'free_market_charter'), 'Red and white field with a green cedar', '#b8474a', 'Bankers and poets of eighteen faiths, on the coast where the alphabet was born.'),
  N(6, 'Tunisia', 'C', 'scholars', rule(DR, 'open_universities'), 'Red field with a white disc and red crescent', '#c0403f', 'A small country in the middle of the sea begins a spring of revolutions.'),
  N(2, 'Kingdom of Saba', 'D', 'gold_salt', rule('theocracy'), 'Gold field with a white crescent and disc', '#c08a3f', 'Frankincense, a great dam and a queen who visits Solomon.'),
  N(5, 'Hashemite Kingdom of Iraq', 'D', 'river_granary', rule(CM), 'Tricolour black, white and green with a red wedge', '#7a8a4a', 'A prince of the Arab Revolt is given the land between the rivers.'),
  N(6, 'Republic of Iraq', 'D', 'gold_salt', rule('military_junta'), 'Tricolour red, white and black with green stars', '#8a5a3f', 'Oil under the oldest fields in the world, and an officer behind every president.'),
  W(4, 'Sultanate of the Two Seas', 'D', 'entrepot', act('canal_project', 'mercantile_charter'), 'Gold field with a red eagle and two blue waves', '#b8863a', 'The Mamluks learn to use cannon in time, and tax every spice between India and Venice.'),
  N(3, 'Kingdom of Makuria', 'D', 'archers', rule(FM), 'Gold field with a black cross and bow', '#9a7a3f', 'Christian Nubia’s archers aim for the eyes, and win a peace that lasts six hundred years.'),
  N(4, 'Funj Sultanate', 'D', 'cattle', rule(FM, 'royal_roads'), 'Black field with a gold crescent', '#6f6a45', 'The Black Sultanate rules the Blue Nile from Sennar with cavalry in quilted armor.'),
  N(5, 'Mahdist State', 'D', 'faith', act('charity_drive', 'state_orthodoxy'), 'White field with a black spear and crescent', '#5f7a55', 'A preacher raises the Sudan, takes Khartoum and rules it for thirteen years.'),
  N(6, 'Sudan', 'D', 'cattle', rule('military_junta', 'farm_subsidies'), 'Tricolour red, white and black with a green wedge', '#a0503f', 'Two Niles meet here, and so do Africa and Arabia.'),
  W(7, 'Upper Nile Solar Union', 'D', 'river_granary', act('orbital_solar'), 'Gold field with a blue river and a white pyramid', '#d0a03a', 'More pyramids than Egypt, more sunlight than anyone, and mirrors to catch all of it.'),
  N(4, 'Solomonic Empire of Gondar', 'M', 'monument_builders', rule(FM), 'Green field with a gold lion and crown', '#4f8a4a', 'Emperors who lived in tents settle at last and build castles in the highlands.'),
  N(5, 'Ethiopian Empire', 'M', 'warrior_code', rule(AM), 'Tricolour green, gold and red with a gold lion', '#5a9a45', 'At Adwa the whole country marches with its emperor, and an invasion ends in a day.'),
  N(3, 'Sultanate of Mogadishu', 'C', 'silk_road', rule(FM, 'open_markets'), 'Blue field with a white crescent and ship', '#3f86a8', 'Its own coins, its own cloth, and harbor pilots who row out to every ship.'),
  N(4, 'Ajuran Sultanate', 'D', 'fortress', act('grand_harbour', 'fortress_doctrine'), 'White field with a blue well', '#4a8fae', 'Wells, dams and stone forts make a state out of the Horn, and keep the Portuguese off it.'),
  N(5, 'Majeerteen Sultanate', 'D', 'entrepot', rule(AM), 'Blue field with a white lighthouse', '#4f94b8', 'Frankincense ports on the cape every steamer must pass.'),
  N(6, 'Somalia', 'D', 'fishers', rule(DR, 'fishing_rights'), 'Blue field with a white star', '#4f9ad0', 'A nation of poets with the longest coast on the African mainland.'),
  // Maghreb and Africa
  N(4, 'Regency of Algiers', 'D', 'sea_raiders', act('letters_of_marque', 'fortress_doctrine'), 'Red field with a white crescent and sword', '#a8443a', 'Corsair captains elect their ruler, and the navies of Europe pay for safe passage.'),
  N(6, 'Algeria', 'D', 'peoples_war', act('general_mobilisation', 'land_reform'), 'Green and white field with a red crescent and star', '#3f8f5f', 'Eight years of war win back the largest country in Africa.'),
  N(2, 'Nok', 'W', 'ironworks', law('kinship_arbitration'), 'Orange field with a black mask', '#a8663a', 'Iron smelters and sculptors whose clay faces still look back at us.'),
  N(2, 'Djenné-Djenno', 'D', 'artisans', law('open_markets'), 'Brown field with a gold gate', '#a5834a', 'One of the oldest cities south of the Sahara grows rich without a palace or a king.'),
  N(5, 'Sokoto Caliphate', 'D', 'scholars', rule('tribal_council', 'state_orthodoxy'), 'White field with a green crescent', '#4f8a5a', 'A scholar’s reform movement founds the largest state in nineteenth-century Africa.'),
  N(6, 'Ghana', 'W', 'gold_salt', rule(DR, 'compulsory_schooling'), 'Tricolour red, gold and green with a black star', '#c9a13a', 'The first colony of tropical Africa to win its freedom takes the name of an ancient empire.'),
  W(7, 'West African Union', 'P', 'gold_salt', act('citizens_dividend'), 'Green field with a gold star and black shield', '#4f9450', 'One currency, one railway and the youngest population on Earth.'),
  N(4, 'Mutapa', 'P', 'gold_salt', rule('chiefdom'), 'Brown field with a gold bird', '#a5763a', 'The master of the mines sells gold to every ship that reaches Sofala.'),
  N(4, 'Kingdom of Luba', 'W', 'mandate', rule(FM, 'local_autonomy'), 'Red field with a white heron', '#8f4a3a', 'Memory-keepers read the law of the kingdom from boards of beads and shells.'),
  N(5, 'Sultanate of Zanzibar', 'C', 'gold_salt', rule(AM), 'Red field with a gold clove', '#b84a3f', 'When someone plays the flute in Zanzibar, they dance at the great lakes.'),
  N(6, 'South Africa', 'P', 'gold_salt', rule(DR, 'compulsory_schooling'), 'Green, gold and black field with red and blue bands', '#3f8f5a', 'Eleven official languages, and a prisoner who becomes president.'),
  N(6, 'Kenya', 'P', 'tourism', rule(DR, 'open_borders'), 'Black, red and green field with a white-edged shield', '#a04a3a', 'Highland farms, great herds, and money that travels by telephone.'),
  N(6, 'DR Congo', 'W', 'ironworks', act('industrial_investment', 'mixed_economy'), 'Blue field with a red band and a gold star', '#3f8fc5', 'The forest hides the metals that every machine on Earth is made with.'),
  W(7, 'Congo Basin Union', 'W', 'river_granary', act('citizens_dividend'), 'Green field with a blue river and a gold star', '#3f8f5f', 'The lungs of a continent are held in common, and the world pays to keep them breathing.'),
  W(7, 'Southern African Federation', 'P', 'mountain_silver', act('launch_campaign'), 'Gold field with a black sun and green edge', '#c08f3a', 'Diamonds, platinum and clear skies build the largest telescopes, and then the ships to follow them.'),
  N(3, 'Vazimba Chiefdoms', 'M', 'wayfinders', rule('chiefdom'), 'Green field with a white zebu', '#7a9a55', 'Sailors from across the Indian Ocean settle the high plateau of Madagascar.'),
  N(4, 'Kingdom of Imerina', 'M', 'canals', rule(FM, 'irrigation_edicts'), 'White field with a red palace', '#b0504a', 'Twelve sacred hills and a marsh turned into rice fields become one kingdom.'),
  N(5, 'Merina Kingdom', 'M', 'terraces', rule(AM, 'compulsory_schooling'), 'White and red field with a gold crown', '#c0504a', 'Queens and prime ministers open schools and foundries, and rule nearly all of the island.'),
  N(6, 'Madagascar', 'M', 'rainforest', rule(DR, 'forestry_rights'), 'White, red and green field', '#5a9a5a', 'Nearly everything that lives here lives nowhere else.'),
  // the Americas and the ice
  N(2, 'Mogollon Pueblos', 'D', 'clans', law('communal_granaries'), 'White field with a black spiral', '#b0704a', 'Mountain and desert farmers paint black and white bowls with animals nobody has yet named.'),
  N(3, 'Cahokia', 'W', 'monument_builders', rule('chiefdom'), 'Red field with a gold falcon', '#a5553a', 'A city of mounds on the Mississippi, as large as the London of its day.'),
  N(3, 'Ancestral Puebloans', 'D', 'planned_cities', law('solar_festivals'), 'Orange field with a black spiral sun', '#b5653a', 'Great houses in the canyons, aligned to the sun and joined by roads.'),
  W(6, 'United First Nations', 'P', 'clans', rule(DR, 'federal_charter'), 'White field with a gold sun and four feathers', '#b87a3a', 'The treaties are honored at last, and the nations that signed them sit in one parliament.'),
  W(7, 'Turtle Island Confederation', 'W', 'tolerance', act('citizens_dividend'), 'Green field with a white turtle', '#4f8f6a', 'The continent takes back its oldest name, and its oldest kind of council.'),
  N(2, 'Teotihuacan', 'M', 'planned_cities', rule('theocracy'), 'Red field with a gold pyramid', '#a5453f', 'Its builders laid out avenues and pyramids so great that the Aztecs thought gods had made them.'),
  N(3, 'League of Mayapán', 'W', 'law_code', rule('city_state'), 'Green field with a white serpent', '#4f8a6a', 'The great families of Yucatán govern together from one walled city.'),
  N(4, 'Itza Kingdom', 'W', 'rainforest', act('fortify_frontier', 'sacred_kingship'), 'Green field with a gold jaguar', '#3f7f55', 'An island city in the forest stays free of Spain until 1697.'),
  W(4, 'Aztec Restoration', 'M', 'flower_wars', rule(FM, 'standing_army'), 'Red field with a gold eagle on a green cactus', '#a03a3f', 'Tenochtitlan survives the plague and the siege, and its smiths learn to cast cannon.'),
  N(6, 'Guatemala', 'W', 'terraces', rule(DR, 'land_reform'), 'Blue and white field with a green quetzal', '#4a90c5', 'More than twenty Maya languages are spoken under its volcanoes.'),
  W(7, 'Fifth Sun Republic', 'M', 'monument_builders', act('orbital_solar'), 'Red field with a gold sun and a green serpent', '#c0523a', 'The old calendar promised another sun, and its heirs build one in orbit.'),
  W(5, 'Tawantinsuyu Restored', 'M', 'bureaucracy', rule(CM, 'communal_granaries'), 'Rainbow field with a gold sun', '#d09a3a', 'The rising of Túpac Amaru succeeds, and the four quarters have an Inca and a parliament.'),
  N(6, 'Plurinational State of Bolivia', 'M', 'terraces', rule(DR, 'mixed_economy'), 'Tricolour red, gold and green with a rainbow edge', '#b88f3a', 'Thirty-six nations write one constitution above the largest salt lake in the world.'),
  W(5, 'Wallmapu Republic', 'W', 'frontier', rule('republic', 'local_autonomy'), 'Blue, green and red field with a gold drum', '#4f86b0', 'The people whom neither the Inca nor Spain could conquer draw their own border at the Biobío.'),
  N(2, 'Old Bering Sea Whalers', 'A', 'whalers', law('fishing_rights'), 'White field with a black whale', '#6f8fa8', 'Hunters on both sides of the strait carve ivory and learn to take the great whales.'),
  W(5, 'Inuit Whaling Confederacy', 'A', 'big_game', act('disaster_relief', 'fishing_rights'), 'White field with a red whale', '#7f9fb5', 'Hunters along the northern passage sell to the whaling fleets on terms of their own.'),
  W(6, 'Nunavut Commonwealth', 'A', 'ice', rule(DR, 'fishing_rights'), 'White and gold field with a red stone figure', '#c0a04a', 'From Alaska to Greenland the people of the ice share one assembly.'),
];

const BY_NATION = new Map();
for (const [id, line] of Object.entries(CULTURE_LINES)) for (const name of line.nations) BY_NATION.set(name, [...(BY_NATION.get(name) || []), id]);
/** The cultures of a nation, by its name; null for a nation without a culture of its own. */
export const culturesOfNation = (name) => BY_NATION.get(name) || null;

/** Does a nation of these cultures lead to this nation of the next age? */
export function cultureLeads(cultures, node) {
  if (!cultures || !node.cultureLines) return true;
  if (node.cultureLines.some(id => cultures.includes(id))) return true;
  return !node.fictional && node.cultureLines.some(id => CULTURE_LINES[id].from.some(f => cultures.includes(f.id) && f.ages.includes(node.tier)));
}
export const cultureLabel = (ids) => (ids || []).map(id => CULTURE_LINES[id]?.label).filter(Boolean).join(' and ');

/* Realms of the dated starts that are not in the roster, by name. First match wins. */
const REALMS = [
  [/volga bulgaria/i, 'turkic'], [/caucasian albania/i, ['georgian', 'armenian']], [/indochina/i, 'vietnamese'], [/orange free state|south african republic/i, ['south_african', 'dutch']], [/cusco/i, 'andean'], [/wilusa/i, 'anatolian'],
  [/t[ií]r eoghain|t[ií]r chonaill|connacht|thomond|desmond|hibernia|^ireland|^mac carth|leinster|munster/i, 'irish'], [/wales|gwynedd|powys|deheubarth/i, 'welsh'], [/lordship of the isles|kingdom of man|scotland/i, 'scottish'], [/orkney|kalmar/i, 'norse'],
  [/lordship of ireland|earldom of ulster|marcher|england|united kingdom|albion/i, 'english'], [/britons|wessex chiefdoms|noricum|\bboii\b|galatia/i, 'celtic'],
  [/new zealand/i, 'australasian'], [/denmark|kingdom of sweden|iceland|norway/i, 'norse'], [/estonia|finland/i, 'finnic'], [/latvia|lithuania|old prussians|aesti/i, 'baltic'],
  [/saxony|palatinate|hesse|cologne|pomerania|livonian|teutonic|lugii|gutones|germany/i, 'germanic'], [/austria/i, 'austrian'], [/swiss|switzerland/i, 'swiss'], [/lorraine|kingdom of jerusalem|kingdom of cyprus|cyprus \(lusignan/i, 'french'], [/luxembourg|belgium|netherlands/i, 'dutch'],
  [/papal|tuscany|genoa|parma|pisa|sicily|nuragic|terramare|milan|naples/i, 'italic'], [/massalia/i, 'greek'], [/portugal|lusitanians|atlantic syndicate/i, 'portuguese'], [/celtiberians|el argar/i, 'iberian'], [/le[oó]n|navarre|spain/i, 'spanish'],
  [/viceroyalty|colombia|venezuela|uruguay|paraguay|argentin|costa rica|honduras|nicaragua|el salvador|panama|chile/i, 'latin_american'], [/ecuador|bolivia|peru/i, ['andean', 'latin_american']], [/guatemala|k.iche|mayap|mixtec|tarascan|teotihuacan|mexic|tlaxcala/i, 'mesoamerican'],
  [/cuba|dominican|jamaica|bahamas|haiti|guyana|suriname|belize|trinidad|puerto rico/i, 'caribbean'], [/cahokia|puebl|poverty point/i, 'first_nations'],
  [/alashiya|bithynia|pergamon|cappadocia|pontus|seleucid|greco-bactria|nicaea|epirus|greece|^cyprus/i, 'greek'], [/arzawa|mitanni/i, 'anatolian'], [/thrac|otomani|pannonians|illyria/i, 'thracian'],
  [/wallachia|moldavia|moldova|romania/i, 'romanian'], [/bosnia|serbia|bulgaria|croatia|yugoslavia|macedonia|montenegro|slovenia|kosovo/i, 'south_slavic'], [/albania/i, 'albanian'], [/hungary|transylvania/i, 'hungarian'],
  [/czech|slovakia|bohemia/i, 'czech'], [/vladimir|muscovy|russia|don cossacks/i, 'russian'], [/galicia-volhynia|ukrain/i, 'ukrainian'], [/belarus/i, 'belarusian'], [/poland/i, 'polish'],
  [/cuman|nogai|crimean|kazakh|khiva|bukhara|yarkent|shamkhalate|qara khitai|khwarazm|xinjiang|uzbek|turkmen|kyrgyz|zengid|artuqid|eldiguzid/i, 'turkic'], [/azerbaijan|^turkey/i, 'turkish'],
  [/srubnaya|yuezhi|kangju|massagetae|tarim|oxus/i, 'scythian'], [/khalkha|chahar|oirat|mongol/i, 'mongol'], [/^jin dynasty|jianzhou|jurchen|manchu/i, 'manchu'],
  [/sanxingdui|nanyue|minyue|\bdian\b|yelang|dali kingdom|western xia|taiwan|china/i, 'chinese'], [/gojoseon|samhan|buyeo|korea/i, 'korean'], [/tibet|ladakh|bhutan|nepal|qiang|kashmir/i, 'himalayan'],
  [/vi[eệ]t|nguy[eễ]n/i, 'vietnamese'], [/cambodia|khmer/i, 'khmer'], [/lan xang|laos|siam|thailand|ahom/i, 'tai'], [/burma|arakan|myanmar/i, 'burmese'],
  [/kediri|johor|aceh|mataram|banten|brunei|gowa|maguindanao|sulu|malaysia|singapore|nusantara|indonesia|timor|philippines/i, 'malay'], [/fiji|solomon|vanuatu|micronesia|papua|samoa|tonga|tahiti/i, 'polynesian'], [/asean/i, ['khmer', 'burmese', 'tai', 'malay', 'vietnamese']],
  [/polonnaruwa|sri lanka|ceylon/i, 'sinhala'], [/pandya|hoysala|kakatiya|chera|satavahana|calicut/i, 'dravidian'], [/bijapur|golconda|ahmadnagar|bangladesh|maldives/i, 'south_asian_muslim'],
  [/yadava|chaulukya|paramara|rajput|gahadavala|sena bengal|gangas|kalachuri|kamarupa|orissa/i, 'indian'],
  [/caucasian iberia|kart?li|georgia|colchis/i, 'georgian'], [/armenia/i, 'armenian'], [/atropatene|salghurid|tajikistan|\biran\b|persia/i, 'iranian'], [/ghurid|afghan/i, 'afghan'],
  [/qatna/i, 'levantine'], [/^babylon/i, 'mesopotamian'], [/dilmun|magan|saba|characene|abbasid|oman|uyunid|yemen|qatar|hadhramaut|iraq|syria|jordan|kuwait|bahrain|emirates|saudi|palestin/i, 'arab'], [/lebanon/i, ['phoenician', 'arab']], [/egypt/i, 'egyptian'], [/israel/i, 'hebrew'],
  [/makuria|funj|sudan|dar ?fur|mero[eë]|wadai/i, 'nubian'], [/punt|ethiopia|adal|eritrea/i, 'ethiopian'], [/mogadishu|ajuran|somali|djibouti/i, 'somali'],
  [/mauretania|algiers|algeria|tunis|tripoli|libya|mauritania|morocco|western sahara/i, 'berber'],
  [/^gao$|hausa|^ife$|^mali$|bornu|sokoto|toucouleur|ashanti|liberia|ivory coast|guinea|central african|senegal|benin|chad|cameroon|niger|ghana|burkina|sierra leone|gambia|togo|west african/i, 'west_african'],
  [/^luba|lunda|mutapa|swahili|zanzibar|kenya|tanzania|congo|gabon|angola|malawi|namibia|mozambique|zimbabwe|botswana|zambia|uganda|sao tome|rwanda|burundi|lesotho|swazi|mauritius/i, 'bantu'], [/south africa|southern african/i, ['bantu', 'south_african']], [/merina|madagascar/i, 'malagasy'],
  [/mediterranean league/i, ['italic', 'greek']],
];
export function culturesOfRealm(name) { const hit = REALMS.find(([re]) => re.test(name || '')); return hit ? [].concat(hit[1]) : null; }
