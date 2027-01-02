import { LEGEND_MANIFEST } from './legend_manifest.js';
/**
 * R02 — Great People talent pool, careers and identity data (Claude, 5 Dec 2026).
 *
 * - POOL_TARGETS: how many candidates a nation can keep in its talent pool per era (CEO targets 20/30/45/60/80/110/150/200).
 *   The pool is the list to choose from; the number of people actually serving is tied to real posts (see sim/great_people.js).
 * - CAREER_TRACKS: five-tier, experience-based careers per track, titled by era band and (where history gives us
 *   distinct ranks) by culture.
 * - HISTORICAL_TRAITS: the true specialty of every historical / roster Great Person, so a legend arrives as what they were.
 * - CULTURE_NAMES: curated given and family names, so generated people read as their culture, not as fantasy syllables.
 */

export const GP_BALANCE = {
  poolTargets: { ancient: 20, bronze: 30, iron: 45, medieval: 60, renaissance: 80, industrial: 110, modern: 150, future: 200 },
  // the player's own pool: a larger choice from the first turn, and more again for a large nation
  playerPoolTargets: { ancient: 40, bronze: 55, iron: 75, medieval: 95, renaissance: 120, industrial: 150, modern: 190, future: 240 },
  playerStartingPool: 40, // or half of what the age allows, if that is more
   poolPerCity: 1, poolFreeCities: 10, poolCityMax: 60,
  startingPool: 12,            // candidates waiting at the start of a campaign
  startingPeople: [5, 8],      // basic people already in service at the start (min, max)
  reserveSlots: 3,             // unassigned people a nation may keep beyond its posts
  reservePerCities: 5,         // and one more in reserve for every five cities
  // every city counts as a governor's post: a large nation may fill them all
  maxGeneralPosts: 20,
  // RC-04: ordinary tiers I–II are free; only exceptional talent costs influence.
  candidateBuffer: 20, freeTier: 2, recruitTierCosts: [0, 0, 0, 40, 100, 250], recruitLegendary: 300,
  recruitBase: 0, recruitPerLiving: 0, recruitLivingMax: 20, recruitPerTier: 0,
  xpPerTurn: 1, xpTraitMatch: 0.5, xpReserve: 0.25,
  tierXp: [0, 12, 30, 55, 90],  // career tier thresholds (tier 1..5)
  tierEffect: 0.12,             // each tier above 1 adds 12% to a person's trait and seat effects
  tierLifespan: 4,              // turns of extra service per tier gained
  legendaryChance: 0.035,       // chance a new candidate is a real historical figure (if any remain)
  rosterLegendaryShare: 0.5,    // of those, the share drawn from the nation's own roster list first
};

/** Which career track a trait follows. */
export const TRACK_OF_TRAIT = {
  tactician: 'military', defender: 'military', horselord: 'military', conqueror: 'military', admiral: 'naval',
  administrator: 'civil', unifier: 'civil', diplomat: 'civil', spymaster: 'civil',
  scholar: 'scholar', philosopher: 'scholar', visionary: 'scholar',
  merchant: 'commerce', industrialist: 'commerce', agrarian: 'commerce', builder: 'commerce', engineer: 'commerce',
  cleric: 'clergy', zealot: 'clergy',
};

/** Which post suits a trait best: used for XP bonus and for automatic appointment. */
export const PREFERRED_POST = {
  tactician: 'general', defender: 'general', horselord: 'general', conqueror: 'general', admiral: 'general',
  administrator: 'council', unifier: 'governor', diplomat: 'council', spymaster: 'council',
  scholar: 'council', philosopher: 'council', visionary: 'council',
  merchant: 'governor', industrialist: 'governor', agrarian: 'governor', builder: 'governor', engineer: 'governor',
  cleric: 'clergy', zealot: 'governor',
};

const BAND = { ancient: 'ancient', bronze: 'ancient', iron: 'ancient', medieval: 'medieval', renaissance: 'medieval', industrial: 'modern', modern: 'modern', future: 'future' };
export const eraBand = (eraId) => BAND[eraId] || 'ancient';

export const CAREER_TRACKS = {
  military: { name: 'Military', ranks: {
    ancient: ['Spear-Captain', 'Warband Leader', 'Commander', 'War Chief', 'Lord of Hosts'],
    medieval: ['Sergeant-at-Arms', 'Captain', 'Commander', 'General', 'Marshal'],
    modern: ['Officer', 'Colonel', 'Commander', 'General', 'Field Marshal'],
    future: ['Lieutenant', 'Commander', 'Theater Captain', 'General', 'Supreme Commander'] } },
  naval: { name: 'Naval', ranks: {
    ancient: ['Helmsman', 'Ship Captain', 'Squadron Leader', 'Navarch', 'Lord of the Seas'],
    medieval: ['Mate', 'Captain', 'Commodore', 'Admiral', 'Grand Admiral'],
    modern: ['Lieutenant', 'Captain', 'Commodore', 'Admiral', 'Fleet Admiral'],
    future: ['Pilot', 'Captain', 'Commodore', 'Admiral', 'Grand Admiral of the Void'] } },
  civil: { name: 'Civil Service', ranks: {
    ancient: ['Scribe', 'Overseer', 'Magistrate', 'Vizier', 'Grand Vizier'],
    medieval: ['Clerk', 'Official', 'Administrator', 'Governor', 'Chancellor'],
    modern: ['Clerk', 'Official', 'Administrator', 'Secretary of State', 'Chancellor'],
    future: ['Analyst', 'Coordinator', 'Administrator', 'Director', 'Prime Coordinator'] } },
  scholar: { name: 'Scholarship', ranks: {
    ancient: ['Apprentice', 'Learned Scribe', 'Sage', 'Master Sage', 'Luminary'],
    medieval: ['Student', 'Scholar', 'Master', 'Doctor', 'Luminary'],
    modern: ['Researcher', 'Scientist', 'Professor', 'Laureate', 'Luminary'],
    future: ['Researcher', 'Scientist', 'Principal', 'Director of Science', 'Luminary'] } },
  commerce: { name: 'Commerce & Works', ranks: {
    ancient: ['Trader', 'Merchant', 'Caravan Master', 'Master of Stores', 'Magnate'],
    medieval: ['Apprentice', 'Journeyman', 'Master', 'Guild Master', 'Merchant Prince'],
    modern: ['Manager', 'Entrepreneur', 'Director', 'Magnate', 'Tycoon'],
    future: ['Operator', 'Entrepreneur', 'Director', 'Magnate', 'Exchange Lord'] } },
  clergy: { name: 'Clergy', ranks: {
    ancient: ['Acolyte', 'Priest', 'High Priest', 'Hierophant', 'Prophet'],
    medieval: ['Novice', 'Priest', 'Bishop', 'Archbishop', 'Patriarch'],
    modern: ['Deacon', 'Minister', 'Bishop', 'Archbishop', 'Primate'],
    future: ['Initiate', 'Minister', 'Elder', 'Hierarch', 'Primate'] } },
};

/** Culture-specific rank ladders where history gives distinct ranks: [culture][track][band] -> five titles. */
export const CULTURE_RANKS = {
  italic: { military: { ancient: ['Optio', 'Centurion', 'Tribune', 'Legate', 'Imperator'] }, civil: { ancient: ['Scriba', 'Quaestor', 'Praetor', 'Consul', 'Princeps Senatus'] } },
  aegean: { military: { ancient: ['Lochagos', 'Taxiarch', 'Strategos', 'Polemarch', 'Hegemon'] }, civil: { ancient: ['Grammateus', 'Agoranomos', 'Archon', 'Eponymous Archon', 'Prostates'] } },
  sinitic: { civil: { ancient: ['Shi', 'Daifu', 'Qing', 'Chancellor', 'Grand Chancellor'], medieval: ['Xiucai', 'Juren', 'Jinshi', 'Minister', 'Grand Secretary'] }, military: { medieval: ['Squad Leader', 'Captain', 'Commandant', 'General', 'Grand Marshal'] } },
  east_asian: { military: { medieval: ['Ashigaru Captain', 'Samurai', 'Hatamoto', 'Daimyo', 'Shogun'] }, civil: { medieval: ['Clerk', 'Bugyo', 'Karo', 'Roju', 'Tairo'] } },
  steppe: { military: { ancient: ['Arban Leader', 'Jaghun Leader', 'Mingghan Leader', 'Tumen Leader', 'Khan of Hosts'], medieval: ['Arban Leader', 'Jaghun Leader', 'Mingghan Leader', 'Noyan', 'Orlok'] } },
  iranian: { civil: { ancient: ['Dibir', 'Ganzabara', 'Satrap', 'Hazarapat', 'Wuzurg Framadar'], medieval: ['Dabir', 'Mustawfi', 'Amir', 'Vizier', 'Grand Vizier'] }, military: { ancient: ['Dathapatish', 'Hazarapatish', 'Spahbed', 'Eran Spahbed', 'Shahanshah\'s Spear'] } },
  indic: { civil: { ancient: ['Lekhaka', 'Adhyaksha', 'Amatya', 'Mantri', 'Mahamantri'] }, military: { ancient: ['Nayaka', 'Gaulmika', 'Senapati', 'Mahasenapati', 'Mahadandanayaka'] } },
  germanic: { military: { ancient: ['Drengr', 'Huscarl', 'Hersir', 'Jarl', 'Konungr\'s Marshal'], medieval: ['Housecarl', 'Thegn', 'Hersir', 'Jarl', 'Marshal'] } },
  celtic: { military: { ancient: ['Champion', 'Warband Chief', 'Battle Chief', 'Vergobret', 'High King\'s Champion'] }, clergy: { ancient: ['Ovate', 'Bard', 'Druid', 'Arch-Druid', 'Chief Druid'] } },
  mesoamerican: { military: { ancient: ['Telpochcalli Warrior', 'Jaguar Warrior', 'Eagle Warrior', 'Tlacateccatl', 'Tlacochcalcatl'], medieval: ['Telpochcalli Warrior', 'Jaguar Warrior', 'Eagle Warrior', 'Tlacateccatl', 'Tlacochcalcatl'] } },
  andean: { civil: { ancient: ['Kamayuq', 'Kuraka', 'Tokrikoq', 'Apu', 'Suyuyoc Apu'], medieval: ['Kamayuq', 'Kuraka', 'Tokrikoq', 'Apu', 'Suyuyoc Apu'] } },
  nile: { civil: { ancient: ['Scribe', 'Overseer', 'Nomarch', 'Vizier', 'Great Vizier'] }, clergy: { ancient: ['Wab Priest', 'Lector Priest', 'Hem-Netjer', 'Second Prophet', 'First Prophet'] } },
  mesopotamian: { civil: { ancient: ['Dubsar', 'Shatammu', 'Ensi', 'Sukkal', 'Sukkalmah'] }, clergy: { ancient: ['Gudu Priest', 'Mashmashu', 'Sanga', 'En Priest', 'High En'] } },
  arctic: { clergy: { ancient: ['Apprentice Seer', 'Drummer', 'Shaman', 'Great Shaman', 'Spirit Elder'] } },
  american: { clergy: { ancient: ['Helper', 'Medicine Keeper', 'Medicine Person', 'Holy Elder', 'Great Visionary'] } },
};

/**
 * True specialties of historical and roster figures. Names are matched without accents or case.
 * Figures not listed here (mostly mythic or settlement names) receive a stable, non-random civil or economic trait.
 */
const T = {
  conqueror: 'Cyrus the Younger|Atahualpa|Hongi Hika|Jaya Indravarman|Teuta|Thutmose III|Sargon|Lugalzagesi|Naram-Sin|Eannatum|Tiglath-Pileser|Tiglath-Pileser I|Sennacherib|Esarhaddon|Shamshi-Adad|Anitta|Suppiluliuma I|Suppiluliuma|Mursili II|Mehmed II|Alexander III|Alexander the Great|Julius Caesar|Trajan|Trajan of Italica|Genghis Khan|Timur|Timur (Tamerlane)|Babur|Cyrus|Cyrus the Great|Cyaxares|Xerxes I|Shapur I|Nader Shah|Chandragupta Maurya|Chandragupta|Samudragupta|Rajendra Chola|Rajendra I|Rajaraja Chola|Rajaraja I|Qin Shi Huang|Gwanggaeto|Oda Nobunaga|Toyotomi Hideyoshi|Bayinnaung|Anawrahta|Sonni Ali|Shaka Zulu|Shaka|Itzcoatl|Pachacuti|Tupac Inca Yupanqui|Huayna Capac|Alaric I|Cnut the Great|Charlemagne|Brennus|Ragnar Lodbrok|Ragnar Lothbrok|Sweyn Forkbeard|William the Conqueror|Robert Guiscard|James I the Conqueror|Tigranes the Great|Mithridates I|Modu Chanyu|Basil II|Richard the Lionheart|Hernan Cortes|Charles XII|Hulagu Khan|Agamemnon|Achilles|Kublai Khan|Ogedei|Bumin Qaghan|Sitalces|Burebista|Stefan Dusan|Simeon I|Simeon the Great|Krum|Sudas|Divodasa|Bharata|Krishnadevaraya|Wu Ding|Emperor Wu of Han|Emperor Wu|Jimmu|Yamato Takeru|Raden Wijaya|Askia Mohammad|Askia the Great|Idris Alooma|Dunama Dabbalemi|Moctezuma I|Ahmad Shah Durrani|Nurhaci|Hong Taiji|Ewuare the Great|Agaja|Ghezo|Te Rauparaha|Piye|Ramesses II|Seti I|Ardashir I|Ivan the Terrible|Otto I|Vytautas the Great|Eight Deer Jaguar Claw|Shutruk|Mixcoatl|Yermak|Ottar Vendelkraka|Boiorix|Ariovistus|Maroboduus|Damdin Sukhbaatar|Abd al-Mu\'min|Septimius Severus|Masinissa|Syphax|Kuchum Khan|Darius-Prime|Void-Khan Temujin|Khasekhem|Shulgi|Pyrrhus of Epirus|Tomyris',
  tactician: 'Hannibal Barca|Hasdrubal|Hamilcar|Mago|Belisarius|Themistocles|Epaminondas|Philip II|Philip II of Macedon|Scipio Africanus|Gonzalo de Cordoba|Gustavus Adolphus|Frederick the Great|Carl von Clausewitz|Sun Tzu|Zhuge Liang|Yue Fei|Qi Jiguang|Subutai|Subutai-AI|Tonyukuk|Baibars|Baybars|Saladin|Qutuz|Rostam Farrokhzad|Fu Hao|Vo Nguyen Giap|Alexander Suvorov|Georgy Zhukov|Helmuth von Moltke|Heinz Guderian|Ferdinand Foch|Eugenio of Savoy|Prince Eugene|Tilly|Michael the Brave|Vercingetorix|Arminius|Viriathus|Spartacus|Jugurtha|Tariq ibn Ziyad|El Cid|Geronimo|Tecumtha|Tecumseh|Lautaro|Caupolican|Ulysses S. Grant|Dwight D. Eisenhower|John Monash|Arthur Currie|Duke of Caxias|Antonio Jose de Sucre|Jose de San Martin|Shivaji|Shivaji Maharaj|Baji Rao I|Hari Singh Nalwa|Miyamoto Musashi|Le Loi|Samori Ture|Cetshwayo|Muwatalli|Rhesus|Cassivellaunus|Caratacus|Calgacus|Dumnorix|Ambiorix|Zhu De|Spargapises|Bardylis|Dromichaetes|Commander Demir|Marshal Kowalski|Jan III Sobieski|Abd el-Krim|Abdelkader|Dihya al-Kahina|Koceila|Tupac Amaru II|Tupac Amaru I|Manco Inca|Manco|Emiliano Zapata|Jose Maria Morelos|Pontiac|Metacomet|Red Cloud|Boudica|William Wallace|Robert the Bruce|Owain Glyndwr|Henry V|Toussaint Louverture|Jean-Jacques Dessalines|Theodoros Kolokotronis|Idia|Amina of Zazzau|Sonni Baru|Jiang Ziya|Antonio de Spinola|Ateas|Indibilis|Mandonius|Iarbas|Gaia|Jawhar al-Siqilli|Gang Gam-chan|Kyansittha|Odaenathus|Zenobia',
  defender: 'Leonidas|Skanderbeg|Vlad III|Stephen the Great|Decebalus|Amanirenas|Taytu Betul|Winston Churchill|Charles de Gaulle|William of Orange|Simo Hayha|Carl Gustaf Mannerheim|Henri Guisan|King Albert I|Arnold von Winkelried|William Tell|Rani Lakshmibai|Tipu Sultan|Yaa Asantewaa|Manuelito|Cuauhtemoc|Cuitlahuac|Lapulapu|Hone Heke|Pemulwuy|Yagan|Trung Trac|Tran Hung Dao|John Hunyadi|Alexander Nevsky|Mikhail Kutuzov|Lalla Fatma N\'Soumer|Crazy Horse|Sitting Bull|Amirani|Ismet Inonu|Isoroku Yamamoto|Samuel of Bulgaria|Mikael Koskinen|Warden Rowan',
  horselord: 'Scylas|Madyes|Partatua|Idanthyrsus|Alp Arslan|Batu Khan|Mandukhai|Kenesary Kasymov|Bleda|Attila|Arpad|Galdan Boshugtu|Tsewang Rabtan|Bayan|Botai-Khan|Karasuk-Beg|Surena|Quanah Parker|Iron Jacket|Bohdan Khmelnytsky|Ivan Mazepa|Uzbeg Khan|Qaidu|Chagatai Khan|Amage|Bilge Qaghan|Tagar|Arkaim|Tatanka',
  admiral: 'Hanno the Navigator|Himilco|Zheng He|Yi Sun-sin|Togo Heihachiro|Heihachiro Togo|Piri Reis|Barbarossa|Blas de Lezo|Vasco da Gama|Ferdinand Magellan|Bartolomeu Dias|Afonso de Albuquerque|Leif Erikson|Kupe|Tupaia|Hang Tuah|Michiel de Ruyter|Roger de Lauria|Miguel Grau|Arturo Prat|Grace O\'Malley|Sayyida al-Hurra|Laskarina Bouboulina|Artemisia I|Admiral Marcus Vance|Admiral Kai|Admiral Mateo Silva|Grand Admiral Volkov|Navigator Zayd|Vitus Bering|Semyon Dezhnev|Henry Hudson|Sultan bin Saif|Che Bong Nga|Naddodd|Maui|Maui-Tiki|Toi|Lapita|Hawaiki|John Ross',
  administrator: 'Suleiman I|Suleiman the Magnificent|Karim Khan|Constantine I|Ramon Castilla|Date Masamune|Artaxias|Ranavalona I|Weni|Ptolemy I|Ur-Nammu|Hammurabi|Darius I|Khosrow I|Nizam al-Mulk|Amir Kabir|Augustus|Hadrian|Justinian I|Kangxi Emperor|Emperor Taizong|Wu Zetian|Zhou Gong|Duke of Zhou|Yi Yin|Pan Geng|Tokugawa Ieyasu|Minamoto no Yoritomo|Chulalongkorn|Rama I|Hayam Wuruk|Lee Kuan Yew|Ogedei Khan|Louis XIV|Catherine the Great|Frederick Barbarossa|Charles V|Maximilian I|Charles IV|Alexios I Komnenos|Reza Shah|Theodoric|Theodoric the Great|Cassiodorus|Leovigild|Syagrius|Benito Juarez|Mohammad Hatta|Sukarno|Jawaharlal Nehru|David Ben-Gurion|Golda Meir|Muhammad Ali Jinnah|Angela Merkel|Paul Keating|Chiang Kai-shek|Sheikh Khalid|Chancellor Keller|Director Vance|Director Weber|Director Park|Premier Chen|President Moreau|Alcide De Gasperi|Gojong|Jan Smuts|Louis Botha|Leopold I|Franz Joseph|Eric of Pomerania|Yaroslav the Wise|Victor Amadeus II|Maximilian I of Bavaria|Hohenzollern|Bir Shamsher|Timur Shah|Tomislav|Petar Kresimir IV|Sho Shin|Ramathibodi I|Harihara I|Alauddin Husain Shah|Ilyas Shah|Lakandula|Sulayman|Abd al-Rahman III|al-Muizz|Minchancaman|Taycanamo|Takalaua|Abiodun|Nyatsimba Mutapa|Mutota|Yekuno Amlak|Antonio de Mendoza|Tlacaelel|Meritneith|Merneith|Kubaba|Pericles|Solon|Cleisthenes|Deioces|Humban|Kutik-Inshushinak|Puzur-Inshushinak|Yarim-Lim|Zimri-Lim|Ammurapi|Hattusili|Telipinu|Pithana|Numa|Porsenna|Tanaquil|Larth|Velthur|Arruns|Mastarna|Lars Porsena|Tarquin|Istolatios|Caucaenus|Juba II|Divitiacus|Orgetorix|Cartimandua|Segestes|Janaka|Ashurbanipal|Nabonidus|Al-Mansur|Harun al-Rashid|Al-Ma\'mun|Fakhr al-Din|Ziri ibn Manad|Ahmad al-Mansur|Gojoseon|Wiman|Yamato|Seondeok|Dapunta|Sultan Agung|Sultan Kudarat|Kaundinya|Hung Vuong|Taharqa|Mursili|Ivan III|Kamal-ol-Molk-Admin|Klara-09|Aino-AI Core|Cyrus-IX|Isabela-IX|Pharaoh-Regent Tariq|Shogun Kenji Sato|Negus Dawit|Sapa-Inca Mateo|Qiang-Fu|Mohammed V|Abdulaziz Al Saud|Faisal I',
  unifier: 'Llywelyn the Great|Bernardo O\'Higgins|Micaela Bastidas|Bartolina Sisa|Narmer|Narmer-Ra|Kamehameha I|Akbar|Akbar the Great|Ashoka|Brian Boru|Alfred the Great|Harald Fairhair|Dangun|Tin Hinan|Tin-Hinan|Gajah Mada|Sundiata|Sundiata Keita|Simon Bolivar|George Washington|Abraham Lincoln|Giuseppe Garibaldi|Mustafa Kemal|Mustafa Kemal Ataturk|Sun Yat-sen|Mahatma Gandhi|Nelson Mandela|Kwame Nkrumah|Deganawidah|Deganawida|Wang Geon|Sho Hashi|Prithvi Narayan Shah|Ranjit Singh|Menelik II|Isabella I|Kintu|Osei Tutu|Romulus|Vasil Levski|Jozef Pilsudski|Ka\'ahumanu|Ahoʻeitu|Aho\'eitu|Margaret I|Stephen I|Theseus|Kate Sheppard|Clara Campoamor|Huda Sha\'arawi|Savitribai Phule|Ho Chi Minh|Nnamdi Azikiwe|Mao Zedong|Dutugemunu|James VI/I|Queen Tamar|Andres Bonifacio|Jose Rizal|Naresuan|Lac Long Quan|Au Co|Mansa Uli|Kim Yu-na|Peter Snell|Abebe Bikila|Hicham El Guerrouj|Vigdis Finnbogadottir|Bhumibol|Pakal|Yax Nuun|Ix Kanal|Lady Six Sky|Hiram-Unifier|Atreus|Perseus|Cadmus|Minos|Nestor|Ezana-Unifier|Bridei|Sarduri I|Argishti|Songtsen Gampo|Trisong Detsen|Endubis|Samo|Enmerkar|Alulim|Lullu|Nyatri|Karuo|Manu|Bulan-Unifier|Mansa|Aiyana|Valeria Quispe|Selamawit|Seo-Yeon|Talia Qamaniq',
  diplomat: 'Ariadne|Manuela Saenz|Powhatan|Harkhuf|Rib-Hadda|Abi-Milku|Amenhotep III|Puduhepa|Theodora|Aspasia|Cicero|Ferdinand II|Benjamin Franklin|Otto von Bismarck|Camillo di Cavour|Camillo Cavour|Ioannis Kapodistrias|Zhang Qian|Ibn Battuta|Ibn Battuta (guest)|Malintzin|Sacagawea|Hiawatha|Chief Joseph|Joseph Brant|Ely S. Parker|Deskaheh|Big Bear|Poundmaker|Washakie|Nzinga|Nzinga Mbande|Afonso I of Kongo|Mutesa I|Lili\'uokalani|Liliʻuokalani|Jens Stoltenberg|Gediminas|Julia Domna|Atossa|Boran|Cleopatra VII|Makeda|Truganini|Empress Elisabeth|Eleftherios Venizelos|Hiram I|Hiram|Ahiram|Eshmunazar|Dido of Tyre|Elena Rostova|Kira Morozova|Aylin Kaya|Eva De Vries|Priya Nair',
  spymaster: 'Chanakya|Niccolo Machiavelli|Cardinal Richelieu|Livia Drusilla|Michael Collins|Lawrence-Ally|Harriet Tubman|Jezebel|Semiramis|Thusnelda|An Jung-geun|Marfa Boretskaya-Spy|Elizabeth Spy',
  scholar: 'Cahit Arf|Fatima al-Fihri|Hypatia|Euclid|Ahmed Zewail|Sameera Moussa|Al-Khwarizmi|Al-Razi|Ibn al-Haytham|Al-Jahiz|Pythagoras|Hippocrates|Herodotus|Thucydides|Eratosthenes|Strabo|Galen|Galileo Galilei|Enrico Fermi|Rita Levi-Montalcini|Santiago Ramon y Cajal|Severo Ochoa|Alexander Fleming|Mary Somerville|James Clerk Maxwell|Carl Friedrich Gauss|Albert Einstein|Emmy Noether|Niels Bohr|Marie Curie|Werner Heisenberg|Milutin Milankovic|Ibn Sina|Al-Biruni|Ulugh Beg|Omar Khayyam|Maryam Mirzakhani|Aryabhata|Brahmagupta|Srinivasa Ramanujan|C.V. Raman|Homi Bhabha|Zhang Heng|Shen Kuo|Tu Youyou|Wu Jianxiong|Chien-Shiung Wu|Hideki Yukawa|Shinichi Mochizuki|Mario Molina|Guillermo Gonzalez|Dmitri Mendeleev|Sofia Kovalevskaya|Mikhail Lomonosov|Andrei Sakharov|Ernest Rutherford|Howard Florey|Elizabeth Blackburn|Isaac Newton|Tycho Brahe|Nicolaus Copernicus|Hendrik Lorentz|Johannes van der Waals|Anders Celsius|Egas Moniz|Cesar Milstein|Rene Favaloro|Carlos Chagas|Magdi Yacoub|Omar Yaghi|Rachid Yazami|Akira Yoshino|Gerard \'t Hooft|Michelle Simmons|Alain Aspect|Anne L\'Huillier|Andrzej Udalski|Donna Strickland|May-Britt Moser|Fabiola Gianotti|Albert Hofmann|Mahmoud Hessabi|Richard Feynman|Katherine Johnson|Guo Shoujing|Al-Idrisi|Rashid al-Din|Cheikh Anta Diop|Chokan Valikhanov|Sequoyah|Alfonso X|Sejong the Great|Dr. Soren Lindqvist|Dr. Lin Wei|Dr. Sofia Alvarez|Dr. Nadia Mansour|Dr. Haruka Tanaka|Dr. Maya Patel|Dr. Gabriel Costa|Dr. Camille Laurent|Dr. Astrid Holm|Dr. Zofia Nowak|Dr. Luca Bernasconi|Dr. Elena Vance|Chandragupta II|Bengt Holmstrom|Mellaart',
  philosopher: 'Ptahhotep|Socrates|Plato|Aristotle|Heraclitus|Thales of Miletus|Confucius|Laozi|Wang Yangming|Seneca|Marcus Aurelius|Averroes|Maimonides|Al-Farabi|Al-Kindi|Ibn Khaldun|David Hume|Johannes Scotus|Porphyry|Philo of Byblos|Sanchuniathon|Thiruvalluvar|Hafez|Ferdowsi|Kalidasa|Rabindranath Tagore|Li Bai|Du Fu|Murasaki Shikibu|Virgil|Sappho|Miguel de Cervantes|Luis de Camoes|Leo Tolstoy|Tchaikovsky|Matilda Kschessinska|Khalil Gibran|Fairuz|Naguib Mahfouz|Taha Hussein|Badr Shakir|Nazik al-Malaika|Halide Edib|Orhan Pamuk|Odysseas Elytis|W.B. Yeats|W. B. Yeats|Ivo Andric|Abai Qunanbaiuly|Abai Kunanbayuly|Kurmangazy|Parvin E\'tesami|Kamal-ol-Molk|Wole Soyinka|Chinua Achebe|Octavio Paz|Gabriela Mistral|Pablo Neruda|Mario Vargas Llosa|Cesar Vallejo|Andres Bello|Sor Juana Ines|Sor Juana|Frida Kahlo|Akira Kurosawa|Francisco Goya|Diego Velazquez|Snorri Sturluson|Halldor Laxness|Taras Shevchenko|Miguel de Unamuno|Maria Montessori|Sidonius Apollinaris|Allama Iqbal|Kartini|Vyasa|Gargi|Maitreyi|Nezahualcoyotl|Domingo Sarmiento|Beowulf|Rolf Kraki|Vainamoinen|Kullervo|Lemminkainen|Ingjald|Mateo Rossi|Lukas Berg|Jan van Dijk',
  visionary: 'Leonardo da Vinci|Ada Lovelace|Grace Hopper|Alan Turing|Tim Berners-Lee|Neil Armstrong|Yuri Gagarin|Yang Liwei|Rakesh Sharma|Toktar Aubakirov|Chris Hadfield|Koichi Wakata|Marcos Pontes|Thomas Pesquet|Andre Kuipers|Christer Fuglesang|Miroslaw Hermaszewski|Sultan Al Neyadi|Sultan bin Salman|Yi So-yeon|Sara Garcia Alonso|Henry the Navigator|Prince Henry|Fridtjof Nansen|Roald Amundsen|Ernest Shackleton|Knud Rasmussen|Edmund Hillary|Tenzing Norgay|Pasang Lhamu|Douglas Mawson|Vil Stefansson|Charles Kingsford Smith|Fatima Al Kaabi|Astra-AI|Nanuq-Prime|Yara-Prime|Dr. Vikram Sarabhai-II|Marco Polo|Abbas ibn Firnas|Santos-Dumont|Kallihirua|Aputik|Qilaluk',
  engineer: 'Heron|Archimedes|Daedalus|Vitruvius|Apollodorus|Isambard Brunel|Nikola Tesla|Mihajlo Pupin|Henri Coanda|Sergei Korolev|Pedro Paulet|Konrad Zuse|Qian Xuesen|Vikram Sarabhai|A.P.J. Abdul Kalam|A. P. J. Abdul Kalam|Linus Torvalds|Yu the Great|Karikala Chola|Ilmarinen|Wuyi|Hemiunu|Imhotep|Mohenjo-Builder',
  builder: 'Khufu|Nefermaat|Gudea|Nebuchadnezzar II|Mimar Sinan|Phidias|Michelangelo|Mausolus|Lalibela|Suryavarman II|Jayavarman VII|Shah Abbas I|Abbas the Great|Yongle Emperor|K\'inich Janaab Pakal|Pacal the Great|Yax Ehb Xook|Jasaw Chan K\'awiil|Zaha Hadid|Untash-Napirisha|Christian IV|David IV|Solomon|David|Hatshepsut|Caral|Supe|Niuheliang|Nebelivka|Bylany|San Lorenzo|La Venta|Grave Creek|Scioto|Keros|Cahuachi|Lord of Sipan|Kerma|Jarma|Chavin-Huantar|Naylamp|Uelen|Tybrind|Trundholm|Buret|Angara|Bayou|Arica|Kura|Sannai|Mehrgarh|Ain-Mallaha|Meluhha-Builder|Gilgamesh|Midas-Builder|Zaachila|Raden Patah',
  merchant: 'Croesus|Midas|Ittobaal|Pygmalion|Enrico Dandolo|Lorenzo de\' Medici|Mansa Musa|Kaya Maghan Cisse|Tunka Manin|Arganthonios|Ali ibn al-Hassan|Sayyid Said|Hinrich Castorp|Lubeck-Syndic|Marfa Boretskaya|Adam Smith|Aretas IV|Obodas|Matelmas|Meluhha|Talaat Harb|Muhammad Ali|Jakob Fugger|Hamilcar Merchant|Leizu|Askia Merchant',
  industrialist: 'James Watt|Johannes Gutenberg|Cai Lun|Alfred Nobel|Muhammad Ali Pasha|Louis Chevrolet|Peter the Great|Emperor Meiji|Hallstatt-Lord|Unetice|Nok|Lazaro Cardenas|Santos Industrial',
  agrarian: 'Anzick|Laoshang|Siga|Hou Ji|Shennong|Joseph|Gebisa Ejeta|Wangari Maathai|Rachel Carson|Niuheliang-Farm|Ain Mallaha|Tuniit|Tuniit-Elder|Qulliq|Qajaa|Nanook|Kiviuq|Komi-Elder|Jomali|Polynesian Farmer|Hamaguri',
  cleric: 'Akhenaten|Nefertiti|Enheduanna|Zarathustra|Zoroaster-Elder|Columba|Saint Patrick|Saint Sava|Augustine of Hippo|Hildegard of Bingen|Martin Luther|John of Damascus|Bessarion|Vasishtha|Vishvamitra|Shotoku Taishi|Prince Shotoku|5th Dalai Lama|Lobsang Gyatso|Zanabazar|Grand Master Tenzin|Bodhi-Seer|Marduk-Priests|Perun-Priest|Cocijo-Priest|Noaidi|Sedna-Shaman|Sila-Inuk|Nebra-Seer|Tenskwatawa|Wovoka|Itzamna|Kukulkan|Topiltzin Quetzalcoatl|Pachacamac|Viracocha|Tunupa|Ai Apaec|Lanzon|Apu-Kuntur|Ulgen|Num|Num-Torum|Ajy|Torum|Nga|Kaltash|Tengri-Boke|Dyeus|Odin-Wanderer|Njord|Skadi|Esus|Lugus|Velleda|Silvanus|Shango|Ogun|Kutkh|Tangaroa|Rangi|Wadatsumi|Glooscap|Nanabozho|Sky Woman|Berehynia|Beaivi|Sarasvati|Isis-Nefret|Qadesh|Haemosu|Soma|Te Whiti|Miguel Hidalgo|Rumi|Ezana|Devanampiya Tissa|Bulan|Olaf II|Vladimir the Great|Himiko|Himiko-Ancestor|Piye-Ancestor|Enki-Du|Amazigh|Thalassa|Esus-Priest|Muad\'Dib-Al-Rashid|Ishtar',
  zealot: 'Yusuf ibn Tashfin|Tuanku Imam Bonjol|Joan of Arc|Shah Ismail I|Ismail I|Ismail Ibn Sharif|Jan Zizka|Saladin-Zealot|Khyan|Apepi|Qutb|Mahdi',
};

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ʻ’]/g, "'").replace(/[łŁ]/g, 'l').replace(/[đĐ]/g, 'd').replace(/[øØ]/g, 'o').replace(/æ/g, 'ae').replace(/ß/g, 'ss').toLowerCase().trim();
export const HISTORICAL_TRAIT_BY_NAME = (() => {
  const out = new Map();
  for (const [trait, list] of Object.entries(T)) for (const n of list.split('|')) if (n && !out.has(norm(n))) out.set(norm(n), trait);
  for(const row of LEGEND_MANIFEST){
    const key=norm(row.name);
    if(row.trait&&(row.traitBasis.startsWith('editorial')||!out.has(key)))out.set(key,row.trait);
  }
  return out;
})();
export const normalizeFigureName = norm;

/** Stable fallback for figures with no recorded specialty (mostly mythic founders): a civil or economic trait chosen by name. */
const FALLBACK_TRAITS = ['administrator', 'builder', 'agrarian', 'merchant', 'diplomat', 'unifier'];
export function historicalTraitFor(name) {
  const k = norm(name);
  const hit = HISTORICAL_TRAIT_BY_NAME.get(k);
  if (hit) return hit;
  let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return FALLBACK_TRAITS[h % FALLBACK_TRAITS.length];
}

/**
 * Curated culture name lists for generated people. order: 'gf' = Given Family, 'fg' = Family Given,
 * 'gp' = Given + patronymic/epithet from the second list.
 */
export const CULTURE_NAMES = {
  nile: { order: 'gp', given: ['Ankhu', 'Bakenmut', 'Djedi', 'Henuttawy', 'Iuput', 'Kawab', 'Meryre', 'Nakht', 'Nebet', 'Paser', 'Rekhmire', 'Sennedjem', 'Tiy', 'Userhat', 'Wenamun', 'Mutnofret', 'Hori', 'Khaemwaset'], family: ['son of Amenemhat', 'daughter of Ahmose', 'of Thebes', 'of Memphis', 'son of Senusret', 'of Abydos', 'of Hermopolis', 'son of Intef', 'of Elephantine', 'of Sais'] },
  mesopotamian: { order: 'gp', given: ['Abi-eshuh', 'Belshunu', 'Enmetena', 'Gimil-Sin', 'Ilum-bani', 'Kudur', 'Ludlul', 'Mannum', 'Nidaba-ama', 'Puzur-Ashur', 'Shu-Ilishu', 'Tabni', 'Ubar-Tutu', 'Ninshatapada', 'Iltani', 'Ea-nasir', 'Sin-leqi', 'Ashur-uballit'], family: ['of Ur', 'of Nippur', 'of Uruk', 'of Lagash', 'son of Ilum', 'of Sippar', 'of Kish', 'of Larsa', 'of Babylon', 'of Assur'] },
  levantine: { order: 'gp', given: ['Abibaal', 'Bodashtart', 'Elissa', 'Gerashtart', 'Hanno', 'Himilk', 'Ithobaal', 'Mattan', 'Abdmelqart', 'Bostar', 'Tabnit', 'Batnoam', 'Yehawmilk', 'Shipitbaal', 'Arish', 'Adonibaal'], family: ['of Tyre', 'of Sidon', 'of Byblos', 'of Ugarit', 'son of Abibaal', 'of Arwad', 'son of Hiram', 'of Carthage', 'of Gades', 'of Kition'] },
  anatolian: { order: 'gp', given: ['Arnuwanda', 'Hantili', 'Kantuzili', 'Kurunta', 'Mashuiluwa', 'Pijamaradu', 'Tawananna', 'Tudhaliya', 'Ura-Tarhunta', 'Zidanta', 'Arma-Tarhunta', 'Gassulawiya', 'Ashmunikal', 'Halpasulupi', 'Piyassili'], family: ['of Hattusa', 'of Kanesh', 'of Tarhuntassa', 'of Carchemish', 'of Arzawa', 'of Nerik', 'of Sapinuwa', 'of Kussara'] },
  aegean: { order: 'gp', given: ['Agesilaos', 'Kallias', 'Demetrios', 'Eudoxos', 'Hermippos', 'Ismene', 'Kleobule', 'Lysandros', 'Melissa', 'Nikias', 'Phaidra', 'Theron', 'Xanthippe', 'Aristeides', 'Diotima', 'Kimon', 'Phokion', 'Praxagora'], family: ['of Athens', 'of Corinth', 'of Argos', 'of Thebes', 'son of Nikomachos', 'of Miletos', 'of Rhodes', 'of Syracuse', 'daughter of Kleon', 'of Delphi'] },
  italic: { order: 'gf', given: ['Aulus', 'Gaius', 'Lucius', 'Marcus', 'Publius', 'Quintus', 'Sextus', 'Tiberius', 'Titus', 'Gnaeus', 'Cornelia', 'Julia', 'Aemilia', 'Claudia', 'Valeria', 'Octavia', 'Servius', 'Decimus'], family: ['Fabius', 'Valerius', 'Cornelius', 'Aemilius', 'Claudius', 'Sempronius', 'Licinius', 'Junius', 'Fulvius', 'Postumius', 'Manlius', 'Servilius', 'Sulpicius', 'Calpurnius'] },
  iberian: { order: 'gf', given: ['Alonso', 'Beatriz', 'Diego', 'Elvira', 'Fernan', 'Gonzalo', 'Ines', 'Jimena', 'Lope', 'Mencia', 'Nuno', 'Pedro', 'Rodrigo', 'Sancha', 'Teresa', 'Urraca', 'Vasco', 'Ximeno'], family: ['de Lara', 'de Castro', 'de Haro', 'Fernandes', 'Mendoza', 'de Guzman', 'Pacheco', 'Ponce', 'Osorio', 'de Silva', 'Coutinho', 'de Acuna', 'Manrique', 'Enriquez'] },
  berber: { order: 'gp', given: ['Amastan', 'Aksil', 'Dihya', 'Gwafa', 'Idir', 'Itto', 'Masin', 'Tanirt', 'Tiziri', 'Yuba', 'Ziri', 'Massiva', 'Tamazight', 'Menna', 'Yidir', 'Tafsut'], family: ['ag Amastan', 'n At Yenni', 'of the Zenata', 'of the Sanhaja', 'of the Masmuda', 'ag Ahaggar', 'of Tahert', 'of Sijilmasa', 'of Kairouan', 'of Fes'] },
  celtic: { order: 'gp', given: ['Aedan', 'Brigid', 'Cathal', 'Deirdre', 'Eoghan', 'Fionn', 'Gwen', 'Lugaid', 'Maedoc', 'Niamh', 'Oisin', 'Rhiannon', 'Seisyll', 'Tadhg', 'Una', 'Cadfael', 'Maelgwn', 'Branwen'], family: ['mac Conaill', 'ap Rhys', 'ni Bhriain', 'mac Lugdach', 'ap Gruffudd', 'of the Arverni', 'of the Iceni', 'mac Niall', 'ap Owain', 'of Dal Riata'] },
  germanic: { order: 'gp', given: ['Adalbert', 'Brunhild', 'Eadric', 'Gisela', 'Hrolf', 'Ingrid', 'Leofric', 'Mathilde', 'Odo', 'Ragnhild', 'Sigurd', 'Thorkel', 'Ulfhild', 'Wulfstan', 'Hedwig', 'Gunther', 'Astrid', 'Ekkehard'], family: ['Sigurdsson', 'Eriksdottir', 'von Hessen', 'of Wessex', 'Haraldsson', 'von Bayern', 'Thorsdottir', 'of Mercia', 'von Sachsen', 'Olafsson'] },
  balkan: { order: 'gf', given: ['Bogdan', 'Desislava', 'Dragomir', 'Jelena', 'Kaloyan', 'Milica', 'Nemanja', 'Radoslav', 'Stanislava', 'Teodora', 'Vuk', 'Zoran', 'Petar', 'Ivanko', 'Mircea', 'Ilinca'], family: ['Asen', 'Brankovic', 'Hrebeljanovic', 'Basarab', 'Musat', 'Kotromanic', 'Shishman', 'Lazarevic', 'Draculesti', 'Balsic'] },
  steppe: { order: 'gp', given: ['Arslan', 'Batu', 'Chagan', 'Khutulun', 'Jochi', 'Kokochu', 'Mergen', 'Oghul', 'Qasar', 'Sorghaghtani', 'Tarkhan', 'Toghrul', 'Yesui', 'Boroqul', 'Ilchi', 'Kara'], family: ['son of Yesugei', 'of the Kereit', 'of the Naiman', 'of the Merkit', 'of the Kipchak', 'Bahadur', 'Noyan', 'of the Onggirat', 'Tegin', 'of the Ashina'] },
  iranian: { order: 'gp', given: ['Ardavan', 'Bahram', 'Farrokh', 'Gordiya', 'Hormizd', 'Kaveh', 'Mehrdad', 'Narseh', 'Parisa', 'Roshanak', 'Shirin', 'Tirdad', 'Vahram', 'Zarir', 'Azarmidokht', 'Peroz'], family: ['Suren', 'Karen', 'Mihran', 'Spandiyad', 'Ispahbudhan', 'of Ctesiphon', 'of Persepolis', 'of Nishapur', 'of Rayy', 'of Merv'] },
  indic: { order: 'gf', given: ['Aditya', 'Bhavani', 'Chandra', 'Devika', 'Govinda', 'Indra', 'Kamala', 'Lalita', 'Madhava', 'Nalini', 'Pradyumna', 'Radha', 'Sanjaya', 'Uma', 'Vikrama', 'Yashoda', 'Harsha', 'Kavya'], family: ['Varma', 'Gupta', 'Sharma', 'Chola', 'Rao', 'Pandya', 'Deva', 'Iyer', 'Nair', 'Shastri', 'Chauhan', 'Rathore'] },
  sinitic: { order: 'fg', given: ['Anshi', 'Boyu', 'Chunhua', 'Deming', 'Guang', 'Huiyin', 'Jingyi', 'Kai', 'Lianhua', 'Mingde', 'Qingzhao', 'Ruoxi', 'Shouyi', 'Wenbo', 'Xiaoling', 'Zhiyuan', 'Yanshu', 'Tianyou'], family: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Xu', 'Sun', 'Ma', 'Han'] },
  east_asian: { order: 'fg', given: ['Haruki', 'Kaede', 'Masanori', 'Sachiko', 'Takeshi', 'Yoshiko', 'Minho', 'Seoyeon', 'Jiwoo', 'Hyejin', 'Thanh', 'Lan', 'Kenshin', 'Tomoe', 'Dohyun', 'Yuna'], family: ['Fujiwara', 'Taira', 'Hojo', 'Ashikaga', 'Kim', 'Park', 'Choe', 'Jeong', 'Nguyen', 'Tran', 'Sanada', 'Takeda'] },
  austronesian: { order: 'gp', given: ['Arjuna', 'Dewi', 'Gusti', 'Kertanegara', 'Lestari', 'Mpu', 'Nyai', 'Putri', 'Sri', 'Wira', 'Bunga', 'Datu', 'Lakan', 'Malaya', 'Tala', 'Rajah'], family: ['of Majapahit', 'of Srivijaya', 'of Tondo', 'of Mataram', 'of Malacca', 'of Champa', 'of Ayutthaya', 'of Sulu', 'of Brunei', 'of Pagan'] },
  bantu: { order: 'gp', given: ['Abena', 'Chiamaka', 'Dumisani', 'Ekow', 'Folasade', 'Kofi', 'Lindiwe', 'Mandla', 'Nkechi', 'Olufemi', 'Sekou', 'Thandiwe', 'Zawadi', 'Kwabena', 'Amara', 'Jabari', 'Nandi', 'Tendai'], family: ['of Mali', 'of Kongo', 'of Great Zimbabwe', 'of Oyo', 'of Benin', 'of Aksum', 'of Kilwa', 'of Kanem', 'of Asante', 'of Songhai'] },
  mesoamerican: { order: 'gp', given: ['Acamapichtli', 'Chimalpopoca', 'Huitzil', 'Itzel', 'Kan Balam', 'Mazatl', 'Nochtli', 'Ocelotl', 'Quiahuitl', 'Tecuani', 'Xochitl', 'Yaotl', 'Ix Chel', 'Tlaloc-ehua', 'Citlali', 'Cuetlachtli'], family: ['of Tenochtitlan', 'of Texcoco', 'of Tikal', 'of Palenque', 'of Calakmul', 'of Copan', 'of Tula', 'of Monte Alban', 'of Tlaxcala', 'of Mayapan'] },
  andean: { order: 'gp', given: ['Amaru', 'Chaska', 'Huaman', 'Illa', 'Kusi', 'Mama Ocllo', 'Nina', 'Pachakamaq', 'Qori', 'Sinchi', 'Titu', 'Uturunku', 'Waman', 'Yupanqui', 'Killa', 'Rumi'], family: ['of Cusco', 'of Chan Chan', 'of Tiwanaku', 'of Quito', 'of Cajamarca', 'of Vilcabamba', 'of Huari', 'of Pachacamac', 'Inca', 'of Collasuyu'] },
  american: { order: 'gp', given: ['Ahanu', 'Chenoa', 'Dyani', 'Elan', 'Halona', 'Kanuna', 'Nayeli', 'Onida', 'Sakima', 'Tala', 'Wapi', 'Yuma', 'Kitchi', 'Aponi', 'Nashoba', 'Takoda'], family: ['of the Haudenosaunee', 'of the Lakota', 'of the Cherokee', 'of the Shawnee', 'of the Cree', 'of the Mapuche', 'of the Tupi', 'of the Muscogee', 'of the Ojibwe', 'of the Pueblo'] },
  arctic: { order: 'gp', given: ['Aklak', 'Anuri', 'Ivalu', 'Kallik', 'Miki', 'Nuka', 'Pana', 'Siku', 'Tulugaq', 'Uki', 'Aino', 'Saara', 'Ilmari', 'Vasilisa', 'Yaroslav', 'Olavi'], family: ['of the Sami', 'of the Nenets', 'of the Sakha', 'of the Evenks', 'of the Inuit', 'of Novgorod', 'of Pomorye', 'of Karelia', 'of the Komi', 'of Kamchatka'] },
  oceanian: { order: 'gp', given: ['Aperahama', 'Hine', 'Kahu', 'Kiri', 'Manaia', 'Nalu', 'Pania', 'Rewi', 'Tama', 'Wiremu', 'Keola', 'Leilani', 'Mahina', 'Pita', 'Ariki', 'Moana'], family: ['of Ngapuhi', 'of Tainui', 'of Hawaii', 'of Tonga', 'of Samoa', 'of Tahiti', 'of Rapa Nui', 'of Fiji', 'of the Eora', 'of Arnhem'] },
};
