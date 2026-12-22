/**
 * The world as it was at each historical start (CEO, 22 Dec 2026: "Adjust historical starts to be realistic").
 * What nations know, believe, enact, own and how many they are, on the opening date. Figures are rounded estimates
 * from general history; borders and names live in historical_realms.js, governments in historical_governments.js.
 */
const split = (s) => s.split('|');
const table = (rows) => Object.fromEntries(Object.entries(rows).flatMap(([value, keys]) => split(keys).map(k => [k, value])));

/* ---------- knowledge ---------- */
/** A technology without a year of its own is taken to spread through its age: first tiers early, later tiers late. */
export const UNDATED_SHARE = { 1: 0.12, 2: 0.45, 3: 0.75 };
/** An opening never knows more than this share of what the next age asks for, so every start still has its age to play. */
export const OPENING_KNOWLEDGE_CAP = 0.75;
/** How much of the age's learning reaches a nation: great powers all of it, clans and small chiefdoms part of it. */
export const LEARNING = { tribal_council: 0.35, tribal_despotism: 0.35, chiefdom: 0.45, tribal_horde: 0.55, ahead: 1, ordinary: 0.85, behind: 0.6 };
/** Nations that led their age, and nations the age had hardly reached. Everyone else is in between. */
export const LEARNING_RANK = {
  bronze: { ahead: 'New Kingdom of Egypt|Shang Dynasty|Babylon|Hittite Empire|Mitanni|Minoan Crete|Mycenaean Greece|Assyria|Elam|Phoenicia' },
  iron: { ahead: 'Mauryan Empire|Han Dynasty|Roman Republic|Seleucid Empire|Ptolemaic Egypt|Carthage|Kingdom of Macedon|Athens and Sparta|Pergamon|Massalia|Greco-Bactria' },
  medieval: { ahead: 'Song Dynasty|Jin Dynasty|Byzantine Empire|Ayyubid Sultanate|Abbasid Caliphate|Khwarazmian Empire|Almohad Caliphate|Kingdom of Sicily|Republic of Venice|Republic of Pisa|Goryeo|Holy Roman Empire|Kingdom of France|Kingdom of England' },
  renaissance: { ahead: 'Ming Dynasty|Ottoman Empire|Mughal Empire|Spanish Empire|Portuguese Empire|Kingdom of France|Great Britain|Dutch Republic|Republic of Venice|Republic of Genoa|Grand Duchy of Tuscany|Papal States|Habsburg Austria|Tokugawa Shogunate|Safavid Empire|Electorate of Saxony|Swiss Confederacy|Poland-Lithuania|Joseon|Hanseatic League' },
  industrial: { ahead: 'British Empire|German Empire|United States of America|French Third Republic|Kingdom of Belgium|Swiss Neutral Republic|Kingdom of the Netherlands|Austria-Hungary|Sweden-Norway|Kingdom of Denmark|Kingdom of Italy|Dominion of Canada|Australian Colonies',
    behind: 'Sokoto Caliphate|Bornu|Wadai|Darfur|Toucouleur Empire|Ashanti|Luba|Lunda|Kingdom of Dahomey|Kingdom of Buganda|Zulu Kingdom|Ethiopian Empire|Merina Kingdom|Emirate of Nejd|Hadhramaut|Qatar|Sultanate of Sulu|Aceh Sultanate|Brunei|Bhutan|Kingdom of Fiji|Emirate of Afghanistan|Emirate of Bukhara|Khanate of Khiva|Joseon|Kingdom of Nepal' },
  modern: { ahead: 'United States|Japan|Federal Republic of Germany|United Kingdom|French Republic|Canada|Commonwealth of Australia|Italian Republic|Republic of Korea|Taiwan|State of Israel|Swiss Confederation|Kingdom of Sweden|Kingdom of Norway|Denmark|Republic of Finland|Kingdom of the Netherlands|Belgium|Austria|Luxembourg|Russian Federation|Kingdom of Spain|Republic of Ireland|New Zealand|Republic of Iceland|Czech Republic',
    behind: "DR Congo|Sudan|Somalia|Afghanistan|Central African Republic|Chad|Niger|Mali|Burkina Faso|Guinea|Liberia|Malawi|Mozambique|Madagascar|Tanzania|Uganda|Eritrea|Federal Democratic Republic of Ethiopia|Yemen|Laos|Papua New Guinea|Solomon Islands|Vanuatu|Djibouti|Benin|Mauritania|Bhutan|Zambia|Angola|Kingdom of Nepal|Myanmar|Cambodia" },
};

/* ---------- people ---------- */
/** Millions of people on the opening date, by the name shown. */
export const REAL_POPULATION = {
  bronze: { 'New Kingdom of Egypt': 3, 'Shang Dynasty': 5, Babylon: 1.2, 'Indus Valley': 2.5, 'Hittite Empire': 1.2, 'Vedic Kuru': 2.5, 'Zhou Dynasty': 1, 'Sintashta Charioteers': 0.15, 'Chavín Highlanders': 0.5, Mitanni: 0.8,
    'Karasuk Steppe Clans': 0.1, 'Qiang Highland Clans': 0.3, Elam: 0.6, 'Mycenaean Greece': 0.8, 'Minoan Crete': 0.35, Assyria: 0.4, 'Nordic Bronze Kingdom': 0.4, 'Kingdom of Kush': 0.4 },
  iron: { 'Mauryan Empire': 50, 'Han Dynasty': 30, 'Roman Republic': 5, 'Seleucid Empire': 15, 'Xiongnu Confederacy': 1, 'Ptolemaic Egypt': 5, Carthage: 3.5, Nanyue: 2, Gaul: 6, Kangju: 0.6, Sarmatians: 0.6, Germania: 2.5,
    'Greco-Bactria': 2.5, Parthia: 1.5, 'Kingdom of Macedon': 2, 'Athens and Sparta': 2, Massagetae: 0.4, Illyria: 0.9, Celtiberians: 2, 'Meroë': 0.8, Yuezhi: 0.5, 'Scythian Empire': 0.5, 'Sámi Reindeer Clans': 0.03, Satavahana: 6, 'Early Cholas': 3 },
  medieval: { 'Song Dynasty': 65, 'Jin Dynasty': 50, 'Mongol Empire': 1, 'Ayyubid Sultanate': 7, 'Ghurid Sultanate': 30, 'Holy Roman Empire': 16, 'Almohad Caliphate': 9, 'Khwarazmian Empire': 6, 'Byzantine Empire': 8, 'Kingdom of England': 4,
    'Kingdom of France': 14, 'Qara Khitai': 1.5, 'Novgorod Republic': 0.8, 'Abbasid Caliphate': 3, 'Mali Empire': 3, 'Kievan Rus': 4, 'Sultanate of Rum': 4, 'Pagan Kingdom': 2.5, 'Bulgarian Empire': 2, 'Khmer Empire': 3, 'Kingdom of Hungary': 2,
    'Kamakura Shogunate': 7, 'Sena Bengal': 14, 'Cuman Confederation': 0.6, 'Crown of Castile': 3, 'Western Xia': 3, 'Kingdom of Sicily': 2.5, 'Chola Empire': 8, 'Rajput Kingdoms': 8, Goryeo: 4, Gahadavalas: 10, 'Thule Inuit': 0.02, Abyssinia: 2 },
  renaissance: { 'Ming Dynasty': 150, 'Ottoman Empire': 25, 'Mughal Empire': 100, 'Spanish Empire': 12, 'Tsardom of Russia': 12, 'Portuguese Empire': 3, 'Safavid Empire': 7, 'Kingdom of France': 19, 'Poland-Lithuania': 9, 'Viceroyalty of Peru': 2,
    'New Spain': 3, 'Great Britain': 5.5, 'Tokugawa Shogunate': 14, 'Siberian Khanate': 0.2, 'Kazakh Khanate': 0.8, 'Cree Nation': 0.05, 'Swedish Empire': 1.3, 'Khalkha Mongols': 0.5, 'Toungoo Burma': 4, 'Jianzhou Jurchens': 0.6, 'Denmark-Norway': 1.4,
    'Nogai Horde': 0.4, 'Chahar Mongols': 0.6, Joseon: 9, 'Vijayanagara Empire': 14, 'Plains Nations': 0.3, 'Habsburg Austria': 4, 'Songhai Empire': 3, 'Dutch Republic': 1.6, Shoshone: 0.05, 'Hudson Bay Peoples': 0.03, 'Golconda Sultanate': 7, 'Bijapur Sultanate': 7 },
  industrial: { 'Qing Empire': 360, 'Russian Empire': 85, 'United States of America': 40, 'British Raj': 240, 'British Empire': 34, 'German Empire': 41, 'Ottoman Empire': 30, 'French Third Republic': 40, 'Empire of Brazil': 10, 'Dominion of Canada': 4,
    'Austria-Hungary': 36, 'Empire of Japan': 35, 'Kingdom of Spain': 24, 'Argentine Republic': 2, 'Kingdom of the Netherlands': 28, 'Australian Colonies': 2, 'Khedivate of Egypt': 8, 'Kingdom of Italy': 27, 'Sweden-Norway': 6, 'Mexican Republic': 9,
    'Kingdom of Denmark': 2, 'Kingdom of Portugal': 9, 'Qajar Iran': 7, 'Republic of Peru': 2.7, Joseon: 14, 'Kingdom of Siam': 6, 'Nguyễn Vietnam': 10, 'Sokoto Caliphate': 9, 'Ethiopian Empire': 6, 'Cape Colony': 0.8, 'Republic of Chile': 2 },
  modern: { "People's Republic of China": 1265, 'United States': 282, 'Republic of India': 1050, 'Russian Federation': 146, 'Federative Republic of Brazil': 175, Canada: 31, 'French Republic': 60, Japan: 127, 'United Kingdom': 59, 'Federal Republic of Germany': 82,
    'Commonwealth of Australia': 19, 'Republic of Indonesia': 212, 'Kingdom of Spain': 40, Turkey: 64, 'Argentine Republic': 37, 'Italian Republic': 57, 'Arab Republic of Egypt': 69, 'Islamic Republic of Iran': 66, 'United Mexican States': 99,
    'Islamic Republic of Pakistan': 142, 'DR Congo': 47, 'Republic of Kazakhstan': 15, 'South Africa': 45, 'Kingdom of Saudi Arabia': 21, Sudan: 27, 'Republic of Korea': 47, Iraq: 24, 'Federal Republic of Nigeria': 122, Tanzania: 34, Ukraine: 49,
    'Republic of Peru': 26, Chile: 15, Algeria: 31, Myanmar: 46, Colombia: 39, 'Republic of Poland': 38, 'Socialist Republic of Vietnam': 79, Mongolia: 2.4, 'Kingdom of Thailand': 63, Bangladesh: 128, 'Republic of the Philippines': 78, Denmark: 5.3,
    'Federal Democratic Republic of Ethiopia': 66, Libya: 5, 'Papua New Guinea': 5.5, 'New Zealand': 3.9, 'Republic of Finland': 5.2 },
};
/** Real weight is met part of the way: land feeds only so many, and a great power is more than its headcount. */
export const POPULATION_RULES = { exponent: 0.55, min: 0.5, max: 2, greatPowerMin: 0.9 };

/* ---------- faith ---------- */
const CATHOLIC_WEST = 'Spain|Portugal|France|Italy|Austria|Poland|Ireland|Hungary|Croatia|Slovakia|Czech Republic|Belgium|Luxembourg';
const LATIN_AMERICA = 'Argentina|Brazil|Chile|Bolivia|Uruguay|Paraguay|Peru|Ecuador|Colombia|Venezuela|Mexico|Guatemala|Honduras|Nicaragua|Costa Rica|Cuba|Dominican Republic|Puerto Rico|Caribbean Netherlands';
const NORDIC_NORTH = 'Germany|Netherlands|Denmark|Norway|Sweden|Finland|Iceland|Aland|Faroe Islands|Switzerland|England|Scotland|Wales|Northern Ireland|Estonia|Latvia';
const ORTHODOX = 'Ukraine|Belarus|Romania|Moldova|Bulgaria|Republic of Serbia|North Macedonia|Greece|Cyprus|Georgia|Armenia|Ethiopia|Eritrea';
const SUNNI = 'Turkey|Syria|Lebanon|Jordan|Egypt|Libya|Tunisia|Algeria|Morocco|Mauritania|Mali|Niger|Chad|Sudan|Senegal|Guinea|Somalia|Somaliland|Djibouti|Saudi Arabia|Yemen|Kuwait|Qatar|United Arab Emirates|Oman|Uzbekistan|Turkmenistan|Tajikistan|Afghanistan|Pakistan';
const BUDDHIST = 'Bhutan|Thailand|Laos|Cambodia|Myanmar|Sri Lanka|Vietnam|South Korea|North Korea';
const SOUTHERN_AFRICA = 'Malawi|Kenya|United Republic of Tanzania|Republic of the Congo|Democratic Republic of the Congo|Central African Republic|Cameroon|Gabon|Angola|Zambia|Zimbabwe|Botswana|Namibia|Mozambique|Uganda|Ghana|Ivory Coast|Benin|Burkina Faso|Nigeria|S. Sudan|South Africa|Liberia|Sao Tome and Principe';
/** What the people of each present-day country believed. Countries not listed keep the old ways of their region. */
export const COUNTRY_FAITH = {
  bronze: table({ REL_SOLAR: 'Egypt|Sudan', REL_MESOPOTAMIAN: 'Iraq|Syria|Lebanon|Israel|Jordan|Kuwait', REL_VEDIC: 'India|Pakistan', REL_HELLENIC: 'Greece', REL_MESOAMERICAN: 'Guatemala|Honduras' }),
  iron: table({ REL_SOLAR: 'Egypt|Sudan|Ethiopia|Eritrea', REL_MESOPOTAMIAN: 'Iraq|Syria|Lebanon|Jordan|Kuwait|Tunisia|Saudi Arabia|Yemen', REL_JUDAISM: 'Israel', REL_HELLENIC: 'Greece|Italy|Turkey|North Macedonia|Albania|Cyprus', REL_ZOROASTRIAN: 'Iran|Turkmenistan|Uzbekistan|Tajikistan|Afghanistan|Azerbaijan|Armenia|Georgia',
    REL_HINDUISM: 'India|Bangladesh|Nepal', REL_BUDDHISM: 'Pakistan|Sri Lanka', REL_CONFUCIAN: 'China', REL_SHINTO: 'Japan', REL_DRUIDIC: 'France|England|Wales|Scotland|Ireland|Northern Ireland|Belgium|Luxembourg|Switzerland|Austria|Czech Republic|Spain|Portugal',
    REL_NORSE: 'Germany|Denmark|Norway|Sweden|Netherlands|Aland', REL_MESOAMERICAN: 'Guatemala|Honduras|Nicaragua', REL_ANDEAN: 'Peru|Bolivia|Ecuador' }),
  medieval: table({ REL_CATHOLIC: `${CATHOLIC_WEST}|Germany|Netherlands|Denmark|Norway|Sweden|Iceland|Aland|Faroe Islands|Switzerland|England|Scotland|Wales|Northern Ireland`, REL_ORTHODOX: `${ORTHODOX}|Sudan`, REL_SUNNI: SUNNI.replace('|Sudan', '') + '|Iran|Iraq|Azerbaijan|Israel',
    REL_HINDUISM: 'India|Bangladesh|Nepal|Indonesia', REL_BUDDHISM: `${BUDDHIST}|Malaysia`, REL_CONFUCIAN: 'China|Taiwan', REL_SHINTO: 'Japan', REL_MESOAMERICAN: 'Guatemala|Honduras|Nicaragua', REL_ANDEAN: 'Peru|Bolivia|Ecuador', REL_AFRICAN: SOUTHERN_AFRICA }),
  renaissance: table({ REL_CATHOLIC: `${CATHOLIC_WEST}|Lithuania|Mexico|Peru|Cuba|Dominican Republic|Puerto Rico|Guatemala|Honduras|Nicaragua|Costa Rica|Philippines|Northern Ireland`, REL_PROTESTANT: NORDIC_NORTH.replace('|Northern Ireland', ''), REL_ORTHODOX: ORTHODOX, REL_SUNNI: `${SUNNI}|Israel|Kazakhstan|Kyrgyzstan|Bangladesh|Malaysia|Indonesia|Albania|Bosnia and Herzegovina`, REL_SHIA: 'Iran|Iraq|Azerbaijan',
    REL_HINDUISM: 'India|Nepal', REL_BUDDHISM: `${BUDDHIST}|Mongolia`, REL_CONFUCIAN: 'China|Taiwan', REL_SHINTO: 'Japan', REL_AFRICAN: SOUTHERN_AFRICA }),
  industrial: table({ REL_CATHOLIC: `${CATHOLIC_WEST}|${LATIN_AMERICA}|Lithuania|Philippines|Guam|Northern Ireland`, REL_PROTESTANT: `${NORDIC_NORTH.replace('|Northern Ireland', '')}|United States of America|Canada|Greenland|Australia|New Zealand|South Africa|Jamaica|The Bahamas|Liberia|Madagascar|Fiji|Falkland Islands|South Georgia and the Islands`, REL_ORTHODOX: `${ORTHODOX}|Russia`,
    REL_SUNNI: `${SUNNI}|Israel|Kazakhstan|Kyrgyzstan|Bangladesh|Malaysia|Indonesia|Albania|Bosnia and Herzegovina`, REL_SHIA: 'Iran|Iraq|Azerbaijan', REL_HINDUISM: 'India|Nepal|Mauritius|Guyana', REL_BUDDHISM: `${BUDDHIST}|Mongolia`, REL_CONFUCIAN: 'China|Taiwan', REL_SHINTO: 'Japan', REL_AFRICAN: SOUTHERN_AFRICA.replace('|South Africa|Liberia', '') }),
  modern: table({ REL_CATHOLIC: `${CATHOLIC_WEST.replace('|Czech Republic', '')}|${LATIN_AMERICA}|Lithuania|Philippines|Guam|Federated States of Micronesia|Democratic Republic of the Congo|Republic of the Congo|Angola|Gabon|Central African Republic|Sao Tome and Principe|Uganda|Mozambique|S. Sudan|New Caledonia`,
    REL_PROTESTANT: `${NORDIC_NORTH.replace('|Estonia', '')}|United States of America|Canada|Greenland|Australia|New Zealand|South Africa|Namibia|Botswana|Zimbabwe|Zambia|Malawi|Ghana|Liberia|Kenya|Cameroon|United Republic of Tanzania|Madagascar|Jamaica|The Bahamas|Papua New Guinea|Fiji|Solomon Islands|Vanuatu|Falkland Islands|South Georgia and the Islands`, REL_ORTHODOX: `${ORTHODOX}|Russia`,
    REL_SUNNI: `${SUNNI}|Kazakhstan|Kyrgyzstan|Bangladesh|Malaysia|Indonesia|Albania|Bosnia and Herzegovina|Nigeria|Burkina Faso|Ivory Coast`, REL_SHIA: 'Iran|Iraq|Azerbaijan', REL_JUDAISM: 'Israel', REL_HINDUISM: 'India|Nepal|Mauritius', REL_BUDDHISM: `${BUDDHIST.replace('|North Korea', '')}|Mongolia`, REL_TAOISM: 'Taiwan', REL_CONFUCIAN: 'China', REL_SHINTO: 'Japan',
    REL_SECULAR: 'North Korea|Czech Republic|Estonia|Uruguay', REL_AFRICAN: 'Benin' }),
};
COUNTRY_FAITH.future = COUNTRY_FAITH.modern;
/** Faith of a state where it is not that of most of its land; `*` in front: its own people held it too. */
export const STATE_FAITH = {
  bronze: table({ '*REL_SKY_FATHER': 'Shang Dynasty|Zhou Dynasty|Shu (Sanxingdui)' }),
  iron: table({ REL_BUDDHISM: 'Mauryan Empire', REL_HELLENIC: 'Seleucid Empire|Ptolemaic Egypt|Greco-Bactria', '*REL_HELLENIC': 'Massalia', '*REL_DRUIDIC': 'Galatia', REL_MESOPOTAMIAN: 'Carthage', '*REL_SKY_FATHER': 'Yuezhi|Qiang|Tarim Kingdoms|Buyeo', '*REL_ANIMISM': 'Dian|Yelang|Minyue' }),
  medieval: table({ '*REL_CATHOLIC': 'Crown of Castile|Kingdom of León|Kingdom of Portugal|Crown of Aragon|Kingdom of Hungary|Kingdom of Sicily|Livonian Order|Icelandic Commonwealth', REL_CATHOLIC: 'Kingdom of Jerusalem|Kingdom of Cyprus|Banate of Bosnia', '*REL_ORTHODOX': 'Byzantine Empire|Armenian Cilicia|Vladimir-Suzdal|Novgorod Republic|Kievan Rus|Galicia-Volhynia|Principality of Serbia|Makuria|Abyssinia',
    '*REL_SUNNI': 'Almohad Caliphate|Sultanate of Rum|Volga Bulgaria|Kilwa Sultanate|Sultanate of Mogadishu|Kanem-Bornu Empire|Artuqids|Zengid Mosul|Gao', REL_SUNNI: 'Ghurid Sultanate|Mali Empire|Hausa Kingdoms', REL_SHIA: 'Uyunid Emirate', REL_BUDDHISM: 'Qara Khitai|Srivijaya|Kamakura Shogunate', '*REL_BUDDHISM': 'Western Xia|Phagmodru Tibet|Dali Kingdom', '*REL_HINDUISM': 'Champa|Khmer Empire',
    '*REL_SKY_FATHER': 'Mongol Empire|Cuman Confederation|Old Prussians', '*REL_MESOAMERICAN': 'Toltec Empire|Tarascans|Mixtec Kingdoms|Mayapán' }),
  renaissance: table({ '*REL_CATHOLIC': 'Spanish Empire|Portuguese Empire|New Spain|Viceroyalty of Peru|Duchy of Bavaria|Archbishopric of Cologne|Duchy of Lorraine|Habsburg Austria|Papal States|Kingdom of Bohemia|Duchy of Savoy', REL_CATHOLIC: 'Poland-Lithuania|Kingdom of Kongo', REL_PROTESTANT: 'Transylvania|Great Britain', '*REL_PROTESTANT': 'Dutch Republic', REL_ORTHODOX: 'Tsardom of Russia', '*REL_ORTHODOX': 'Don Cossacks|Ethiopian Empire',
    '*REL_SUNNI': 'Crimean Khanate|Nogai Horde|Siberian Khanate|Kazakh Khanate|Khanate of Bukhara|Khanate of Khiva|Yarkent Khanate|Shamkhalate|Swahili City-States|Ajuran Sultanate|Adal Sultanate|Funj Sultanate|Bornu|Hausa Kingdoms|Mali|Songhai Empire|Maguindanao|Brunei Sultanate', REL_SUNNI: 'Ottoman Empire|Mughal Empire', '*REL_SHIA': 'Safavid Empire', REL_SHIA: 'Golconda Sultanate|Bijapur Sultanate|Ahmadnagar Sultanate',
    '*REL_BUDDHISM': 'Khalkha Mongols|Chahar Mongols|Oirat Confederation|Tibetan Ganden Phodrang|Ladakh|Lan Xang', REL_BUDDHISM: 'Tokugawa Shogunate|Arakan', '*REL_CONFUCIAN': 'Joseon|Ryukyu Kingdom', '*REL_HINDUISM': 'Vijayanagara Empire|Ahom Kingdom', '*REL_ANDEAN': 'Inca Neo-State', '*REL_SKY_FATHER': 'Jianzhou Jurchens' }),
  industrial: table({ REL_CATHOLIC: 'Austria-Hungary|Kingdom of Spain|Kingdom of Portugal|French Third Republic|Kingdom of Belgium', REL_PROTESTANT: 'Kingdom of the Netherlands|British Empire|German Empire', REL_ORTHODOX: 'Russian Empire', REL_SUNNI: 'Ottoman Empire|Emirate of Bukhara|Khanate of Khiva',
    '*REL_SUNNI': 'Sultanate of Zanzibar|Sokoto Caliphate|Bornu|Wadai|Darfur|Toucouleur Empire|Sultanate of Sulu|Emirate of Nejd', '*REL_CONFUCIAN': 'Joseon', '*REL_PROTESTANT': 'Kingdom of Hawaii|Orange Free State|South African Republic', '*REL_AFRICAN': 'Zulu Kingdom|Kingdom of Buganda|Kingdom of Dahomey|Ashanti', REL_AFRICAN: 'Republic of Haiti' }),
  modern: table({ REL_SECULAR: "People's Republic of China|French Republic|Socialist Republic of Vietnam|Laos", REL_SUNNI: 'Iraq' }),
  future: {},
};
/** Regions the culture map files under a far neighbour: the people who really lived there. */
export const REGION_FIX = { Mongolia: 'steppe', Oman: 'mesopotamian', Yemen: 'mesopotamian', 'Saudi Arabia': 'mesopotamian', Tajikistan: 'iranian', Qatar: 'mesopotamian', 'United Arab Emirates': 'mesopotamian' };

/* ---------- laws ---------- */
/** First laws in order of importance; a nation takes those it knows, keeping one place free. */
const L = split;
export const OPENING_LAWS = {
  bronze: { default: L('temple_economy|royal_scribal_archive|land_grants|irrigation_edicts'), chiefdom: L('sacred_kingship|chiefly_redistribution|communal_granaries'), tribal_horde: L('horse_culture|warrior_code|clan_assemblies'), tribal_council: L('clan_assemblies|kinship_arbitration'), city_state: L('open_markets|sea_charter|fishing_rights'), theocracy: L('temple_economy|imperial_census|irrigation_edicts|tithes') },
  iron: { default: L('imperial_census|standardised_coinage|conscription|satrapy_system'), republic: L('conscription|term_limits|open_markets|merchant_patricians'), despotic_empire: L('imperial_census|standardised_coinage|satrapy_system|royal_roads|merit_appointments'), chiefdom: L('warrior_code|clan_assemblies|land_grants'), tribal_horde: L('horse_culture|tumen_system|warrior_code'), tribal_council: L('clan_assemblies|communal_granaries'), city_state: L('open_markets|sea_charter|merchant_patricians'), theocracy: L('temple_economy|sacred_kingship|tithes') },
  medieval: { default: L('serfdom|primogeniture|vassal_levies|tithes'), feudal_monarchy: L('serfdom|primogeniture|vassal_levies|canon_law_courts|martial_honour'), despotic_empire: L('imperial_census|provincial_administration|standardised_coinage|professional_army|merit_appointments'), monarchy: L('provincial_administration|holy_law|open_markets|professional_army'), republic: L('open_markets|merchant_patricians|term_limits|chartered_banks'), theocracy: L('holy_law|tithes|monastic_orders|state_orthodoxy'), tribal_horde: L('horse_culture|tumen_system|warrior_code|religious_tolerance'), city_state: L('open_markets|sea_charter|merchant_patricians'), chiefdom: L('clan_assemblies|warrior_code|sacred_kingship'), tribal_council: L('clan_assemblies|communal_granaries') },
  renaissance: { default: L('standing_army|divine_right|mercantile_charter|provincial_administration'), absolute_monarchy: L('divine_right|standing_army|mercantile_charter|centralisation|state_orthodoxy'), constitutional_monarchy: L('bill_of_rights|standing_army|mercantile_charter|naval_act'), feudal_monarchy: L('serfdom|primogeniture|vassal_levies|standing_army'), despotic_empire: L('imperial_census|provincial_administration|standing_army|merit_appointments|religious_tolerance'), republic: L('chartered_banks|merchant_patricians|open_markets|press_freedom|elective_monarchy'), theocracy: L('holy_law|state_orthodoxy|tithes|censorship'), tribal_horde: L('horse_culture|tumen_system|warrior_code'), city_state: L('open_markets|sea_charter|merchant_patricians'), chiefdom: L('clan_assemblies|warrior_code|sacred_kingship'), tribal_council: L('clan_assemblies|communal_granaries') },
  industrial: { default: L('selective_service|free_market_charter|compulsory_schooling|provincial_administration'), constitutional_monarchy: L('bill_of_rights|free_market_charter|compulsory_schooling|selective_service|press_freedom|chartered_banks'), democratic_republic: L('press_freedom|federal_charter|laissez_faire|compulsory_schooling|land_reform|volunteer_army'), absolute_monarchy: L('divine_right|censorship|centralisation|standing_army|provincial_administration|state_orthodoxy'), chiefdom: L('clan_assemblies|warrior_code|sacred_kingship'), republic: L('press_freedom|federal_charter|free_trade|land_reform') },
  modern: { default: L('compulsory_schooling|central_bank|universal_healthcare|press_freedom|volunteer_army|mixed_economy'), democratic_republic: L('press_freedom|compulsory_schooling|central_bank|volunteer_army|global_trade_accord|universal_healthcare|farm_subsidies'), constitutional_monarchy: L('press_freedom|compulsory_schooling|universal_healthcare|civic_welfare_compact|central_bank|volunteer_army'), vanguard_state: L('party_cadres|censorship|compulsory_schooling|selective_service|five_year_plans|state_propaganda'), military_junta: L('martial_law|censorship|selective_service|state_propaganda'), absolute_monarchy: L('divine_right|holy_law|centralisation|central_bank|state_propaganda'), theocracy: L('holy_law|state_orthodoxy|censorship|selective_service') },
  future: { default: L('global_trade_accord|compulsory_schooling|universal_healthcare|automated_logistics|central_bank|open_universities|space_programme_act') },
};

/* ---------- wonders ---------- */
/** Where each wonder stood: territory, year finished and, for those that did not survive, the year it was lost. */
export const WONDER_SITES = {
  great_pyramid: { tid: '1197', from: -2560 }, stonehenge: { tid: '1477', from: -2500 }, labyrinth_hawara: { tid: '1197', from: -1800, to: 300 }, hanging_gardens: { tid: '1540', from: -580, to: -100 },
  temple_of_artemis: { tid: '1515', from: -550, to: 262 }, statue_of_zeus: { tid: '1503', from: -435, to: 475 }, colossus: { tid: '587', from: -280, to: -226 }, mausoleum_halicarnassus: { tid: '1519', from: -350, to: 1400 },
  lighthouse_alexandria: { tid: '1198', from: -280, to: 1320 }, great_library: { tid: '1198', from: -280, to: 270 }, colosseum: { tid: '1411', from: 80 }, hagia_sophia: { tid: '1512', from: 537 }, house_of_wisdom: { tid: '1540', from: 825, to: 1258 },
  machu_picchu: { tid: '631', from: 1450 }, porcelain_tower: { tid: '178', from: 1431, to: 1856 }, grand_observatory: { tid: '1275', from: 1675 }, forbidden_palace: { tid: '185', from: 1420 }, amber_room: { tid: '426', from: 1716, to: 1945 },
  eiffel_tower: { tid: '766', from: 1889 }, world_assembly_hall: { tid: '1060', from: 1952 },
};
