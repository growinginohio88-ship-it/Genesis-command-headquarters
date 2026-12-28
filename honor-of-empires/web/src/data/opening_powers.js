/**
 * What every nation could really pay for and had under arms on the opening date (CEO, 27 Dec 2026: "Every nation, in
 * every start should begin with roughly what it would look like at the start of that time period in real life").
 * data/real_powers.js holds the great powers of 1871 and 2026 in detail. This file adds the four older openings,
 * and the smaller states of the two later ones.
 *
 * All figures are rounded estimates from general history, meant for a fair relation between nations, not for citation.
 *  wealth  output and state income per head, against an ordinary realm of the age (1). A nation's economy is its people
 *          (historical_opening.js) times this.
 *  army    men who could take the field, in thousands. Town garrisons come on top. Where none is given, the usual share
 *          of the people for that kind of state applies.
 *  fleet   squadrons of warships on the map.
 */
const pairs = text => Object.fromEntries(text.trim().split(/\s*;\s*/).filter(Boolean).map(r => { const cut = r.lastIndexOf(' '); return [r.slice(0, cut).trim(), Number(r.slice(cut + 1))]; }));

export const EARLY_POWERS = {
  '-1500': { era: 'bronze', share: 0.012,
    wealth: pairs(`New Kingdom of Egypt 1.8; Babylon 1.6; Hittite Empire 1.3; Mitanni 1.2; Assyria 1.2; Minoan Crete 2; Mycenaean Greece 1.3; Phoenicia 2; Elam 1.2; Alashiya 1.8; Dilmun 1.8; Qatna 1.4; Wilusa (Troy) 1.4; Shang Dynasty 1.1; Oxus Civilization 1.1;
      Indus Valley 0.8; Vedic Kuru 0.7; Zhou Dynasty 0.8; Lapita Seafarers 0.5; Dorset Arctic Clans 0.4; Chukchi-Bering Sea Folk 0.4; Samoyedic Reindeer Clans 0.4; Finnic Forest-Tundra 0.4; Adena Mound-Builders 0.5; Poverty Point 0.5; Yayoi Japan 0.6; Srubnaya Clans 0.6; Karasuk Steppe Clans 0.6; Sintashta Charioteers 0.8`),
    army: pairs(`New Kingdom of Egypt 25; Hittite Empire 20; Shang Dynasty 13; Babylon 12; Mitanni 12; Assyria 8; Mycenaean Greece 8; Vedic Kuru 12; Elam 8; Indus Valley 4; Minoan Crete 2; Phoenicia 2; Zhou Dynasty 5; Arzawa 6; Kingdom of Kush 5; Sintashta Charioteers 5`),
    fleet: pairs(`New Kingdom of Egypt 6; Minoan Crete 9; Phoenicia 7; Mycenaean Greece 5; Alashiya 2; Hittite Empire 0; Mitanni 0; Babylon 1; Assyria 0; Shang Dynasty 0; Zhou Dynasty 0; Elam 1; Dilmun 2; Lapita Seafarers 2; Wilusa (Troy) 1; Indus Valley 1; Punt 1`) },
  '-200': { era: 'iron', share: 0.012,
    wealth: pairs(`Roman Republic 2.5; Carthage 1.8; Ptolemaic Egypt 1.9; Seleucid Empire 1.4; Athens and Sparta 1.6; Kingdom of Macedon 1.3; Pergamon 1.8; Massalia 2; Nabataean Kingdom 1.8; Saba 1.6; Greco-Bactria 1.3; Han Dynasty 0.9; Mauryan Empire 0.9; Characene 1.6; Anuradhapura 1.1; Satavahana 0.9; Early Cholas 1; Chera 1.1;
      Gaul 0.7; Germania 0.4; Early Slavs 0.35; Britons 0.5; Hibernia 0.4; Caledonia 0.35; Dacia 0.6; Celtiberians 0.7; Lusitanians 0.5; Gutones 0.35; Aesti 0.35; Lugii 0.4; Svear 0.35; Vendel Proto-Norse 0.35; Xiongnu Confederacy 5; Sarmatians 0.6; Scythian Empire 0.8; Nanyue 0.7; Dian 0.6; Yelang 0.4; Samhan 0.6; Buyeo 0.6; Hopewell 0.35; Thule Inuit 0.3; Sámi Reindeer Clans 0.3; Permians 0.3; Classic Maya 0.7; Garamantes 0.8`),
    army: pairs(`Mauryan Empire 160; Han Dynasty 150; Roman Republic 90; Xiongnu Confederacy 100; Seleucid Empire 72; Ptolemaic Egypt 60; Gaul 60; Kingdom of Macedon 28; Carthage 18; Athens and Sparta 22; Satavahana 40; Greco-Bactria 30; Parthia 20; Nanyue 30; Celtiberians 25; Germania 40; Sarmatians 25; Yuezhi 45; Numidia 20; Early Cholas 20; Chera 12; Britons 15; Dacia 15; Odrysian Thrace 14; Illyria 12; Pergamon 10; Kingdom of Armenia 12; Kangju 25; Massagetae 20; Scythian Empire 15; Buyeo 10; Galatia 8; Cappadocia 8; Yamato Japan 5; Classic Maya 8; Teotihuacan 3`),
    fleet: pairs(`Roman Republic 18; Carthage 2; Ptolemaic Egypt 12; Seleucid Empire 6; Kingdom of Macedon 4; Athens and Sparta 6; Pergamon 4; Massalia 3; Illyria 3; Mauryan Empire 3; Han Dynasty 2; Nanyue 2; Gaul 1; Early Cholas 2; Saba 1; Xiongnu Confederacy 0; Germania 0; Satavahana 1; Greco-Bactria 0; Parthia 0`) },
  1200: { era: 'medieval', share: 0.006,
    wealth: pairs(`Song Dynasty 1.7; Jin Dynasty 1.1; Republic of Venice 3; Republic of Pisa 2.4; Kingdom of Sicily 1.9; Byzantine Empire 1.6; Ayyubid Sultanate 1.7; Abbasid Caliphate 1.5; Almohad Caliphate 1.3; Khwarazmian Empire 1.3; Kingdom of England 1.4; Kingdom of France 1.25; Papal States 1.5; Kingdom of Cyprus 1.7; Kingdom of Jerusalem 1.6; Armenian Cilicia 1.4; Kilwa Sultanate 1.7; Srivijaya 1.4; Holy Roman Empire 1; Goryeo 0.9; Kamakura Shogunate 0.9; Khmer Empire 1; Chola Empire 1.1; Pandya Kingdom 1.1; Sultanate of Rum 1.2; Novgorod Republic 1.4; Mali Empire 0.9; Crown of Aragon 1.3; Crown of Castile 1.1; Kingdom of Hungary 1.1;
      Mongol Empire 9; Cuman Confederation 0.7; Old Prussians 0.4; Estonians 0.4; Grand Duchy of Lithuania 0.5; Kingdom of Sweden 0.6; Kingdom of Norway 0.7; Icelandic Commonwealth 0.6; Kingdom of Scotland 0.7; High Kingship of Ireland 0.6; Vladimir-Suzdal 0.7; Kievan Rus 0.8; Thule Inuit 0.3; Ancestral Puebloans 0.4; Cahokia 0.4; Kingdom of Cusco 0.5; Tondo 0.7; Tuʻi Tonga Empire 0.5; Sena Bengal 0.8; Gahadavalas 0.8; Rajput Kingdoms 0.8; Ghurid Sultanate 0.75; Phagmodru Tibet 0.5`),
    army: pairs(`Song Dynasty 220; Jin Dynasty 200; Mongol Empire 75; Ghurid Sultanate 70; Khwarazmian Empire 70; Almohad Caliphate 45; Holy Roman Empire 45; Ayyubid Sultanate 30; Byzantine Empire 24; Kingdom of France 22; Kingdom of England 18; Western Xia 60; Qara Khitai 45; Sultanate of Rum 22; Cuman Confederation 35; Kamakura Shogunate 35; Goryeo 40; Khmer Empire 30; Pagan Kingdom 20; Chola Empire 35; Kingdom of Hungary 16; Bulgarian Empire 15; Crown of Castile 14; Georgian Kingdom 18; Kievan Rus 14; Novgorod Republic 8; Mali Empire 20; Dali Kingdom 18; Sena Bengal 35; Gahadavalas 35; Rajput Kingdoms 40; Kakatiya Kingdom 25; Hoysala Kingdom 20; Seuna Yadavas 25; Republic of Venice 7; Kingdom of Sicily 12; Papal States 5; Livonian Order 2; Kingdom of Jerusalem 4; Abbasid Caliphate 15; Đại Việt 25; Toltec Empire 12; Icelandic Commonwealth 0.5`),
    fleet: pairs(`Republic of Venice 12; Republic of Pisa 6; Kingdom of Sicily 5; Song Dynasty 14; Byzantine Empire 4; Kingdom of England 5; Kingdom of France 3; Almohad Caliphate 6; Ayyubid Sultanate 3; Chola Empire 5; Srivijaya 5; Kingdom of Denmark 5; Kingdom of Norway 4; Kingdom of Kediri 2; Kilwa Sultanate 2; Goryeo 3; Crown of Aragon 3; Kamakura Shogunate 2; Khmer Empire 1; Jin Dynasty 1; Holy Roman Empire 2; Champa 2; Mongol Empire 0; Ghurid Sultanate 0; Khwarazmian Empire 0; Kingdom of Hungary 0; Kievan Rus 0; Sultanate of Rum 1; Mali Empire 0; Polonnaruwa 1; Tuʻi Tonga Empire 1`) },
  1600: { era: 'renaissance', share: 0.008,
    wealth: pairs(`Dutch Republic 3.4; Republic of Venice 2.6; Republic of Genoa 2.6; Grand Duchy of Tuscany 2; Papal States 1.7; Duchy of Parma 1.7; Great Britain 1.9; Spanish Empire 2.6; Portuguese Empire 2.4; Kingdom of France 1.6; Habsburg Austria 1.5; Kingdom of Bohemia 1.5; Electorate of Saxony 1.6; Hanseatic League 2.2; Swiss Confederacy 1.4; Duchy of Savoy 1.4; Ottoman Empire 1.35; Denmark-Norway 1.5; Swedish Empire 1.3; New Spain 1.8; Viceroyalty of Peru 2; Safavid Empire 1.2; Poland-Lithuania 1.1; Tsardom of Russia 0.9; Tokugawa Shogunate 1.05; Joseon 0.8; Ming Dynasty 0.75; Mughal Empire 0.75; Golconda Sultanate 0.9; Bijapur Sultanate 0.8; Vijayanagara Empire 0.7; Regency of Algiers 1.3; Ryukyu Kingdom 1.5; Aceh Sultanate 1.4; Johor Sultanate 1.3; Banten Sultanate 1.3; Omani Empire 1.2; Saadi Morocco 1.2; Ayutthaya 1.2;
      Siberian Khanate 0.4; Mapuche 0.4; Plains Nations 0.35; Cree Nation 0.3; Shoshone 0.3; Hudson Bay Peoples 0.3; Iroquois Confederacy 0.4; Apache and Navajo 0.3; Māori 0.35; Inca Neo-State 0.5; Khalkha Mongols 0.5; Oirat Confederation 0.5; Chahar Mongols 0.6; Kazakh Khanate 0.5; Nogai Horde 0.5; Jianzhou Jurchens 0.8; Luba 0.4; Ladakh 0.5; Bhutan 0.5; Tibetan Ganden Phodrang 0.6`),
    army: pairs(`Ming Dynasty 350; Mughal Empire 280; Ottoman Empire 160; Spanish Empire 130; Tokugawa Shogunate 170; Tsardom of Russia 100; Safavid Empire 75; Kingdom of France 45; Poland-Lithuania 40; Dutch Republic 32; Habsburg Austria 40; Great Britain 24; Swedish Empire 20; Denmark-Norway 14; Portuguese Empire 18; Republic of Venice 16; Joseon 50; Toungoo Burma 60; Ayutthaya 40; Vijayanagara Empire 80; Bijapur Sultanate 60; Golconda Sultanate 50; Ahmadnagar Sultanate 45; Jianzhou Jurchens 25; Khanate of Bukhara 45; Crimean Khanate 40; Kazakh Khanate 40; Đại Việt (Trịnh) 60; Saadi Morocco 30; Songhai Empire 20; Ethiopian Empire 30; New Spain 4; Viceroyalty of Peru 4; Regency of Algiers 15; Don Cossacks 10; Nogai Horde 30; Khalkha Mongols 35; Chahar Mongols 40; Oirat Confederation 35; Swiss Confederacy 12; Transylvania 15; Wallachia 14; Mataram Sultanate 25; Iroquois Confederacy 2; Mapuche 8; Hudson Bay Peoples 1; Cree Nation 1; Shoshone 1; Apache and Navajo 1`),
    fleet: pairs(`Spanish Empire 16; Portuguese Empire 10; Dutch Republic 10; Great Britain 10; Ottoman Empire 12; Republic of Venice 8; Kingdom of France 3; Denmark-Norway 6; Swedish Empire 5; Joseon 6; Ming Dynasty 6; Tokugawa Shogunate 3; Regency of Algiers 5; Republic of Genoa 3; Papal States 1; Grand Duchy of Tuscany 1; Aceh Sultanate 4; Hanseatic League 3; Safavid Empire 0; Mughal Empire 1; Tsardom of Russia 0; Poland-Lithuania 1; Omani Empire 2; Saadi Morocco 1; New Spain 1; Viceroyalty of Peru 1; Habsburg Austria 0; Đại Việt (Trịnh) 2; Johor Sultanate 1; Zamorin of Calicut 2; Tunis 2; Tripoli 1`) },
};

/** Smaller states of 1871: economic weight (Britain 87), field soldiers in thousands. */
const SMALL_1871 = `Cape Colony 1.6 4; Grand Duchy of Finland 1.8 5; Principality of Romania 4.2 30; Principality of Serbia 1.2 15; Beylik of Tunis .8 5; Kingdom of Greece 1.9 12; Joseon 5.5 20; Qajar Iran 4 40; Emirate of Nejd .2 6; Kingdom of Nepal 1.2 20; Bhutan .1 2; Emirate of Afghanistan 1.6 30; Emirate of Bukhara 1.1 12; Khanate of Khiva .3 5; Kingdom of Siam 3 12; Konbaung Burma 1.8 20; Nguyễn Vietnam 3.6 40;
Johor .2 1; Brunei .05 1; Sultanate of Sulu .1 2; Aceh Sultanate .4 8; Republic of Chile 1.9 5; Republic of Peru 1.9 8; Bolivia .8 4; Paraguay .1 1; Uruguay .8 3; Ecuador .5 2; United States of Colombia 1.3 3; Venezuela .9 5; Guatemala .5 3; Honduras .15 1; Nicaragua .15 1; Costa Rica .15 1; Republic of Haiti .5 5; Kingdom of Hawaii .1 .3; Sultanate of Morocco 1.8 15; Ethiopian Empire 1.8 40;
Sokoto Caliphate 2.6 25; Bornu .6 7; Wadai .3 7; Darfur .5 10; Toucouleur Empire .5 15; Ashanti .7 30; Liberia .2 1; Kingdom of Dahomey .3 8; Kingdom of Buganda .5 12; Sultanate of Zanzibar .6 2; Merina Kingdom .9 15; Luba .3 3; Lunda .3 3; Zulu Kingdom .1 30; South African Republic .2 5; Orange Free State .1 3; Sultanate of Oman .3 3; Qatar .01 .5; Hadhramaut .1 2; Kingdom of Fiji .1 1`;
/** Smaller states of 2026: people (millions), economy in billions of dollars, land soldiers (thousands), battle tanks, combat aircraft, major escorts. */
const SMALL_2026 = `Mongolia 3.5 26 9 420 6 0; Federal Democratic Republic of Nepal 30 47 95 0 0 0; Republic of Ireland 5.4 750 6 0 0 0; Republic of Iceland .4 39 0 0 0 0; Austria 9.2 570 14 56 15 0; Portugal 10.7 350 12 37 28 5; Myanmar 55 75 150 190 90 5; Colombia 53 460 185 0 22 4; Venezuela 28 90 60 390 30 1; Chile 20 370 40 245 46 8; Cuba 9.7 50 38 400 20 0; Bangladesh 176 480 160 320 44 7; Romania 19 440 58 380 40 3; Hungary 9.6 250 25 80 14 0; Czech Republic 10.9 390 18 50 14 0; Serbia 6.6 100 28 240 30 0; Belarus 9 80 30 540 60 0;
Libya 7.5 48 30 200 15 0; New Zealand 5.3 270 4.5 0 0 2; Sudan 52 36 180 200 60 0; South Sudan 12 6 53 80 0 0; Somalia 20 13 20 0 0 0; Yemen 42 20 60 200 20 0; Oman 5.5 110 25 117 35 0; Kenya 58 140 20 78 17 0; Tanzania 71 90 23 45 14 0; DR Congo 113 82 130 120 4 0; Republic of the Congo 6.5 16 8 40 0 0; Gabon 2.6 21 4 0 6 0; Angola 39 120 100 300 70 0; Jordan 11.5 58 86 180 45 0; North Macedonia 1.8 19 7 0 0 0; Ivory Coast 33 100 23 0 0 0; Croatia 3.8 105 12 76 12 0; Bosnia and Herzegovina 3.1 33 10 45 0 0;
Micronesia .11 .5 0 0 0 0; Bolivia 12.6 57 25 0 0 0; Cyprus 1.4 43 12 130 0 0; Bhutan .8 3.5 7 0 0 0; Malawi 22 14 10 0 0 0; Djibouti 1.2 4.7 8 0 0 0; Uruguay 3.4 87 14 15 0 1; Suriname .64 5 1.4 0 0 0; Guyana .84 29 3 0 0 0; Nicaragua 7 22 10 60 0 0; Namibia 3.1 15 9 0 5 0; Mozambique 36 25 10 60 0 0; Zimbabwe 17 53 25 30 10 0; Botswana 2.6 20 8 0 13 0; Tajikistan 10.8 18 7 37 0 0; Lithuania 2.9 98 16 0 0 0; Georgia 3.8 42 19 140 2 0; Slovakia 5.4 160 10 30 8 0; Latvia 1.8 50 7 0 0 0; Cambodia 17.9 53 75 200 0 0; Bulgaria 6.6 130 17 90 20 3;
Azerbaijan 10.4 80 58 500 35 0; Armenia 3 28 40 100 4 0; Laos 7.9 18 25 25 4 0; Kyrgyzstan 7.3 22 9 150 0 0; Tunisia 12.4 60 27 84 14 0; Zambia 22 32 13 30 20 0; Guinea 15 30 9 38 0 0; Liberia 5.7 5.5 2 0 0 0; Central African Republic 5.5 3.2 9 0 0 0; Eritrea 3.6 2.5 150 270 10 0; Mali 25 29 20 0 6 0; Senegal 19 40 12 0 4 0; Benin 14.8 27 8 0 0 0; Albania 2.8 32 6 0 0 0; Dominican Republic 11.5 135 29 0 8 0; Chad 21 22 32 60 9 0; Honduras 11 41 8 0 9 0; Guatemala 18.6 128 16 0 0 0; Ecuador 18.3 138 25 0 0 1; Paraguay 7 52 9 0 6 0; Moldova 2.4 21 5 0 0 0;
Uzbekistan 37 150 24 340 45 0; Turkmenistan 7.6 75 33 650 55 0; Afghanistan 44 18 170 40 0 0; Cameroon 30 62 25 0 10 0; Niger 28 24 25 0 2 0; Ghana 35 115 12 0 0 0; Burkina Faso 24 29 25 0 3 0; Costa Rica 5.2 108 0 0 0 0; Papua New Guinea 10.8 34 3.3 0 0 0; Mauritania 5.3 13 16 35 0 0; Uganda 51 70 45 240 14 0; Madagascar 33 20 13 0 0 0; Sri Lanka 23 100 150 62 5 0; Jamaica 2.8 23 5 0 0 0; The Bahamas .4 17 0 0 0 0; Mauritius 1.3 16 0 0 0 0; Sao Tome and Principe .24 1 .3 0 0 0; Estonia 1.3 48 7 0 0 0; Fiji .93 6.5 4 0 0 0;
Solomon Islands .84 1.9 0 0 0 0; Vanuatu .34 1.3 0 0 0 0; Qatar 3.1 240 12 62 90 0; Luxembourg .68 105 1 0 0 0; Lebanon 5.8 32 60 330 0 0; Kuwait 5 160 12 290 66 0`;
const small = (text) => Object.fromEntries(text.trim().split(/\s*;\s*/).map(r => { const w = r.trim().split(/\s+/); let i = w.length; while (/^\d*\.?\d+$/.test(w[i - 1])) i--; return [w.slice(0, i).join(' '), w.slice(i).map(Number)]; }));
export const SMALL_STATES = {
  1871: Object.fromEntries(Object.entries(small(SMALL_1871)).map(([n, [w, men]]) => [n, [w, men, 0]])),
  2026: Object.fromEntries(Object.entries(small(SMALL_2026)).map(([n, [people, gdp, men, tanks, jets, escorts]]) => { const ppp = gdp * Math.max(1, Math.min(3.2, 4.2 - Math.log10(gdp / people * 1000) * 0.72)); return [n, [gdp, ppp, gdp * 0.02, men, tanks, jets, 0, 0, escorts, 0, 0, 0, 0, 0, 0, 0]]; })),
};
/** Millions of people in the smaller states of 2026, by the name shown. */
export const SMALL_PEOPLE_2026 = Object.fromEntries(Object.entries(small(SMALL_2026)).map(([n, r]) => [n, r[0]]));

/**
 * economy: income of the leading nation of each older opening; the others follow (their output / the leader's) ^ power.
 *   floor: [least income, share of what the land alone would give] so that a village realm can still be played.
 * upkeep: most of its income a nation may spend on its forces at the opening, by what kind of state it is.
 * treasury: turns of income in the chest on the opening day, over a share of the old flat purse of the age.
 */
export const OPENING_ECONOMY = {
  '-1500': { leader: 46, power: 0.62, floor: [3, 0.25] }, '-200': { leader: 150, power: 0.62, floor: [5, 0.25] },
  1200: { leader: 190, power: 0.6, floor: [7, 0.25] }, 1600: { leader: 330, power: 0.6, floor: [12, 0.2] }, 2050: { leader: 6000, power: 0.8, floor: [250, 0.15] },
};
export const OPENING_ARMS_SHARE = { ordinary: 0.55, horde: 0.75, martial: 0.75 };
/** States that lived for war on their opening date. */
export const MARTIAL = new Set(['Roman Republic', 'Assyria', 'Hittite Empire', 'Kingdom of Macedon', 'Mongol Empire', 'Khwarazmian Empire', 'Jianzhou Jurchens', 'Swedish Empire', 'Ottoman Empire', 'Tokugawa Shogunate']);
export const OPENING_TREASURY = { flat: 0.3, turns: { bronze: 14, iron: 12, medieval: 12, renaissance: 9, industrial: 4, modern: 3, future: 3 }, food: 5 };
/** Riders of the steppe bring out one in twelve of their people; settled states far fewer. */
export const HORDE_SHARE = 0.07;

/** Who fights in each age: [the troops in order of preference, share of the field army]. */
export const FIELD_ARMY = {
  bronze: [[['hoplites', 'bronze_axemen', 'spearmen'], 0.45], [['composite_archers', 'archers'], 0.33], [['chariots'], 0.14], [['swordsmen', 'warriors'], 0.08]],
  iron: [[['legionaries', 'swordsmen'], 0.5], [['composite_archers', 'archers'], 0.24], [['cavalry', 'horse_archers'], 0.2], [['catapult'], 0.06]],
  medieval: [[['men_at_arms'], 0.34], [['pikemen', 'men_at_arms', 'spearmen'], 0.18], [['crossbowmen', 'longbowmen', 'composite_archers'], 0.24], [['knights', 'cavalry'], 0.18], [['trebuchet', 'catapult'], 0.06]],
  renaissance: [[['musketeers', 'crossbowmen'], 0.42], [['pike_and_shot', 'pikemen'], 0.24], [['cuirassiers', 'knights'], 0.18], [['field_artillery', 'cannon'], 0.16]],
};
export const HORDE_ARMY = {
  bronze: [[['chariots'], 0.6], [['composite_archers', 'archers'], 0.4]], iron: [[['horse_archers', 'cavalry'], 0.85], [['swordsmen'], 0.15]],
  medieval: [[['horse_archers'], 0.6], [['knights', 'cavalry'], 0.32], [['trebuchet', 'catapult'], 0.08]], renaissance: [[['horse_archers', 'dragoons'], 0.6], [['cuirassiers', 'knights', 'cavalry'], 0.32], [['musketeers'], 0.08]],
};
/** Peoples without horses, iron or gunpowder fight on foot with spear and bow. */
export const FOOT_ARMY = [[['spearmen', 'warriors'], 0.55], [['archers', 'warriors'], 0.45]];
export const FOOT_CULTURES = new Set(['american', 'mesoamerican', 'andean', 'oceanian', 'arctic']);
export const NOT_FOOT = new Set(['New Spain', 'Viceroyalty of Peru', 'Tokugawa Shogunate']);
/** War elephants of India and the successor kingdoms: share of the field army. */
export const ELEPHANTS = { 'Mauryan Empire': 0.12, 'Seleucid Empire': 0.05, 'Greco-Bactria': 0.05, Satavahana: 0.1, Chera: 0.08, 'Early Cholas': 0.1, Anuradhapura: 0.08, Carthage: 0.05, 'Ptolemaic Egypt': 0.03, 'Chola Empire': 0.1, 'Khmer Empire': 0.1, 'Pagan Kingdom': 0.08, 'Sena Bengal': 0.1, Champa: 0.06 };
/** No nation opens with more field units than its staff can handle: beyond the first `full`, half of the rest count. */
export const FIELD_SCALE = { full: 40, beyond: 0.45 };

/** Nations that were out for conquest on the opening date. They are led that way instead of by a random temperament.
 *  The Modern and Future openings name nobody: there every nation's temper is drawn the same way. */
import { INTERWAR_CONQUERORS } from './interwar.js';
export const CONQUERORS = Object.fromEntries(Object.entries({
  interwar: [...INTERWAR_CONQUERORS].join('|'),
  bronze: 'New Kingdom of Egypt|Hittite Empire|Mitanni|Assyria|Shang Dynasty|Mycenaean Greece|Vedic Kuru|Elam',
  iron: 'Roman Republic|Han Dynasty|Xiongnu Confederacy|Seleucid Empire|Kingdom of Macedon|Parthia|Greco-Bactria|Yuezhi|Satavahana|Numidia|Nanyue|Yamato Japan',
  medieval: 'Mongol Empire|Khwarazmian Empire|Ghurid Sultanate|Ayyubid Sultanate|Kingdom of France|Crown of Castile|Sultanate of Rum|Georgian Kingdom|Mali Empire|Đại Việt|Toltec Empire|Chimú Kingdom|Livonian Order|Bulgarian Empire',
  renaissance: 'Ottoman Empire|Mughal Empire|Spanish Empire|Tsardom of Russia|Jianzhou Jurchens|Safavid Empire|Swedish Empire|Toungoo Burma|Habsburg Austria|Kingdom of France|Saadi Morocco|Mataram Sultanate',
  industrial: 'German Empire|Russian Empire|British Empire|French Third Republic|Empire of Japan|United States of America|Kingdom of Italy|Khedivate of Egypt|Ethiopian Empire|Merina Kingdom',
}).map(([era, l]) => [era, new Set(l.split('|'))]));
