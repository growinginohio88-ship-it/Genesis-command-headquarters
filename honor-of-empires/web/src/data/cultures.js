/**
 * Culture regions for AI nations, tribes and Great People names in the Ancient start.
 * First pass by the Chief Engineer; flagged for Gemini's historical review.
 * Regions are matched by a territory's longitude/latitude (lon = x/5-180, lat = 90-y/5).
 * Nation names are period-appropriate peoples, not modern states.
 */
export const CULTURES = [
  { id: 'nile', name: 'Nilotic', hue: 42, test: (lo, la) => lo >= 24 && lo <= 38 && la >= 4 && la <= 32,
    nations: ['Upper Egypt', 'Lower Egypt', 'Kush', 'Nubia', 'Punt', 'Kerma', 'Wawat', 'Medjay'],
    people: ['Imhotep', 'Narmer', 'Meritneith', 'Hemiunu', 'Nefermaat', 'Khasekhem', 'Merneith', 'Weni', 'Harkhuf', 'Ptahhotep', 'Khufu', 'Hatshepsut', 'Thutmose III', 'Ramesses II', 'Nefertiti', 'Akhenaten', 'Amenhotep III', 'Seti I', 'Piye', 'Taharqa', 'Amanirenas', 'Cleopatra VII', 'Ptolemy I', 'Hypatia', 'Euclid', 'Heron', 'Saladin', 'Baibars', 'Muhammad Ali', 'Huda Sha\'arawi', 'Ahmed Zewail', 'Naguib Mahfouz', 'Taha Hussein', 'Sameera Moussa'] },
  { id: 'mesopotamian', name: 'Mesopotamian', hue: 28, test: (lo, la) => lo >= 38 && lo <= 50 && la >= 28 && la <= 38,
    nations: ['Sumer', 'Akkad', 'Elam', 'Ur', 'Uruk', 'Lagash', 'Kish', 'Mari', 'Assur', 'Ebla'],
    people: ['Sargon', 'Enheduanna', 'Gilgamesh', 'Ur-Nammu', 'Gudea', 'Kubaba', 'Lugalzagesi', 'Shulgi', 'Naram-Sin', 'Eannatum', 'Hammurabi', 'Nebuchadnezzar II', 'Ashurbanipal', 'Tiglath-Pileser', 'Semiramis', 'Nabonidus', 'Al-Khwarizmi', 'Al-Kindi', 'Al-Mansur', 'Harun al-Rashid', 'Al-Ma\'mun', 'Al-Jahiz', 'Al-Razi', 'Ibn al-Haytham', 'Zaha Hadid', 'Badr Shakir', 'Nazik al-Malaika', 'Faisal I', 'Sennacherib', 'Esarhaddon', 'Shamshi-Adad', 'Puzur-Inshushinak'] },
  { id: 'levantine', name: 'Levantine', hue: 300, test: (lo, la) => lo >= 33 && lo < 38 && la >= 29 && la <= 37.5,
    nations: ['Canaan', 'Byblos', 'Ugarit', 'Tyre', 'Sidon', 'Amurru', 'Jericho'],
    people: ['Ahiram', 'Abi-Milku', 'Ammurapi', 'Yarim-Lim', 'Rib-Hadda', 'Zimri-Lim', 'Hiram I', 'Dido of Tyre', 'Hanno the Navigator', 'Himilco', 'Mago', 'Hannibal Barca', 'Hasdrubal', 'Zenobia', 'Julia Domna', 'Apollodorus', 'Philo of Byblos', 'Porphyry', 'John of Damascus', 'Khalil Gibran', 'Fairuz', 'Fakhr al-Din', 'Bessarion', 'Eshmunazar', 'Ittobaal', 'Pygmalion', 'Jezebel', 'Sanchuniathon'] },
  { id: 'anatolian', name: 'Anatolian', hue: 12, test: (lo, la) => lo >= 26 && lo <= 45 && la > 37.5 && la <= 42.5,
    nations: ['Hatti', 'Hittites', 'Luwia', 'Troy', 'Arzawa', 'Kizzuwatna', 'Phrygia', 'Urartu'],
    people: ['Anitta', 'Hattusili', 'Pithana', 'Puduhepa', 'Telipinu', 'Muwatalli', 'Suppiluliuma I', 'Mursili II', 'Croesus', 'Midas', 'Mausolus', 'Artemisia I', 'Thales of Miletus', 'Heraclitus', 'Strabo', 'Galen', 'Justinian I', 'Theodora', 'Belisarius', 'Mehmed II', 'Suleiman I', 'Mimar Sinan', 'Piri Reis', 'Barbarossa', 'Mustafa Kemal', 'Halide Edib', 'Orhan Pamuk', 'Cahit Arf'] },
  { id: 'aegean', name: 'Aegean', hue: 205, test: (lo, la) => lo >= 19 && lo < 30 && la >= 34 && la <= 42,
    nations: ['Minoans', 'Mycenae', 'Cyclades', 'Achaea', 'Thebes', 'Pylos', 'Argos', 'Athens'],
    people: ['Minos', 'Daedalus', 'Nestor', 'Theseus', 'Ariadne', 'Atreus', 'Perseus', 'Cadmus', 'Pericles', 'Themistocles', 'Leonidas', 'Socrates', 'Plato', 'Aristotle', 'Archimedes', 'Pythagoras', 'Hippocrates', 'Herodotus', 'Thucydides', 'Solon', 'Cleisthenes', 'Alexander III', 'Philip II', 'Epaminondas', 'Sappho', 'Aspasia', 'Phidias', 'Eratosthenes', 'Eleftherios Venizelos', 'Laskarina Bouboulina', 'Odysseas Elytis'] },
  { id: 'italic', name: 'Italic', hue: 350, test: (lo, la) => lo >= 6 && lo < 19 && la >= 36 && la <= 47,
    nations: ['Etruscans', 'Latins', 'Samnites', 'Umbrians', 'Sicels', 'Nuragic', 'Villanovans', 'Osci'],
    people: ['Romulus', 'Numa', 'Porsenna', 'Tanaquil', 'Larth', 'Velthur', 'Arruns', 'Mastarna', 'Scipio Africanus', 'Julius Caesar', 'Augustus', 'Cicero', 'Trajan', 'Hadrian', 'Marcus Aurelius', 'Constantine I', 'Livia Drusilla', 'Vitruvius', 'Virgil', 'Leonardo da Vinci', 'Michelangelo', 'Galileo Galilei', 'Niccolo Machiavelli', 'Lorenzo de\' Medici', 'Enrico Dandolo', 'Marco Polo', 'Giuseppe Garibaldi', 'Camillo di Cavour', 'Enrico Fermi', 'Rita Levi-Montalcini', 'Maria Montessori'] },
  { id: 'iberian', name: 'Iberian', hue: 25, test: (lo, la) => lo >= -10 && lo < 4 && la >= 35 && la <= 44,
    nations: ['Tartessos', 'Iberians', 'Lusitanians', 'Celtiberians', 'Turdetani', 'Vascones', 'Los Millares'],
    people: ['Arganthonios', 'Viriathus', 'Indibilis', 'Mandonius', 'Istolatios', 'Caucaenus', 'Trajan of Italica', 'Seneca', 'Averroes', 'Maimonides', 'El Cid', 'Alfonso X', 'Isabella I', 'Ferdinand II', 'Henry the Navigator', 'Vasco da Gama', 'Ferdinand Magellan', 'Afonso de Albuquerque', 'Gonzalo de Cordoba', 'Miguel de Cervantes', 'Diego Velazquez', 'Blas de Lezo', 'Francisco Goya', 'Santiago Ramon y Cajal', 'Severo Ochoa', 'Clara Campoamor', 'Luis de Camoes', 'Bartolomeu Dias'] },
  { id: 'berber', name: 'Berber', hue: 36, test: (lo, la) => lo >= -18 && lo < 24 && la >= 15 && la < 37,
    nations: ['Garamantes', 'Libu', 'Numidians', 'Mauri', 'Gaetuli', 'Tehenu', 'Meshwesh'],
    people: ['Masinissa', 'Syphax', 'Tin Hinan', 'Iarbas', 'Gaia', 'Siga', 'Jugurtha', 'Juba II', 'Septimius Severus', 'Augustine of Hippo', 'Tariq ibn Ziyad', 'Yusuf ibn Tashfin', 'Ibn Battuta', 'Ibn Khaldun', 'Al-Idrisi', 'Fatima al-Fihri', 'Dihya al-Kahina', 'Abd al-Mu\'min', 'Ahmad al-Mansur', 'Abdelkader', 'Lalla Fatma N\'Soumer', 'Abd el-Krim', 'Sayyida al-Hurra', 'Abbas ibn Firnas', 'Ziri ibn Manad', 'Koceila'] },
  { id: 'celtic', name: 'Celtic', hue: 140, test: (lo, la) => lo >= -11 && lo < 16 && la > 44 && la <= 60,
    nations: ['Gauls', 'Britons', 'Belgae', 'Helvetii', 'Boii', 'Picts', 'Gaels', 'Beaker Folk', 'Armoricans'],
    people: ['Brennus', 'Boudica', 'Ambiorix', 'Cassivellaunus', 'Divitiacus', 'Orgetorix', 'Cartimandua', 'Dumnorix', 'Vercingetorix', 'Caratacus', 'Calgacus', 'Brian Boru', 'William Wallace', 'Robert the Bruce', 'Owain Glyndwr', 'Llywelyn the Great', 'Grace O\'Malley', 'Columba', 'Johannes Scotus', 'James Watt', 'Adam Smith', 'David Hume', 'James Clerk Maxwell', 'Alexander Fleming', 'Mary Somerville', 'Michael Collins', 'W.B. Yeats', 'Ada Lovelace', 'Isambard Brunel', 'Alan Turing'] },
  { id: 'germanic', name: 'Germanic', hue: 95, test: (lo, la) => lo >= 4 && lo < 30 && la > 50 && la <= 72,
    nations: ['Cimbri', 'Teutons', 'Suebi', 'Goths', 'Saxons', 'Jutes', 'Svear', 'Nordic Bronze Folk'],
    people: ['Arminius', 'Ariovistus', 'Maroboduus', 'Boiorix', 'Thusnelda', 'Segestes', 'Alaric I', 'Theodoric', 'Charlemagne', 'Alfred the Great', 'Ragnar Lodbrok', 'Harald Fairhair', 'Leif Erikson', 'Cnut the Great', 'Frederick Barbarossa', 'Hildegard of Bingen', 'Johannes Gutenberg', 'Martin Luther', 'Gustavus Adolphus', 'Frederick the Great', 'Otto von Bismarck', 'Carl von Clausewitz', 'Carl Friedrich Gauss', 'Albert Einstein', 'Emmy Noether', 'Niels Bohr', 'Marie Curie', 'Werner Heisenberg'] },
  { id: 'balkan', name: 'Thraco-Illyrian', hue: 330, test: (lo, la) => lo >= 13 && lo < 30 && la > 42 && la <= 50,
    nations: ['Thracians', 'Dacians', 'Illyrians', 'Getae', 'Paeonians', 'Vinca', 'Cucuteni'],
    people: ['Sitalces', 'Burebista', 'Teuta', 'Bardylis', 'Dromichaetes', 'Rhesus', 'Decebalus', 'Spartacus', 'Philip II of Macedon', 'Pyrrhus of Epirus', 'Skanderbeg', 'Stefan Dusan', 'Simeon I', 'Samuel of Bulgaria', 'Vlad III', 'Stephen the Great', 'Michael the Brave', 'John Hunyadi', 'Nikola Tesla', 'Milutin Milankovic', 'Mihajlo Pupin', 'Ivo Andric', 'Henri Coanda', 'Vasil Levski', 'Eugenio of Savoy', 'Ioannis Kapodistrias'] },
  { id: 'steppe', name: 'Steppe', hue: 60, test: (lo, la) => lo >= 30 && lo <= 90 && la > 42 && la <= 56,
    nations: ['Yamnaya', 'Scythians', 'Sarmatians', 'Cimmerians', 'Botai', 'Andronovo', 'Massagetae', 'Saka'],
    people: ['Tomyris', 'Ateas', 'Scylas', 'Madyes', 'Idanthyrsus', 'Partatua', 'Attila', 'Bumin Qaghan', 'Bilge Qaghan', 'Tonyukuk', 'Alp Arslan', 'Genghis Khan', 'Subutai', 'Kublai Khan', 'Batu Khan', 'Ogedei', 'Mandukhai', 'Timur', 'Ulugh Beg', 'Babur', 'Al-Farabi', 'Ibn Sina', 'Al-Biruni', 'Baybars', 'Kenesary Kasymov', 'Chokan Valikhanov', 'Abai Qunanbaiuly', 'Kurmangazy'] },
  { id: 'iranian', name: 'Iranian', hue: 18, test: (lo, la) => lo > 45 && lo <= 66 && la >= 24 && la <= 42,
    nations: ['Elam', 'Medes', 'Persians', 'Jiroft', 'Bactria', 'Parthava', 'Aratta', 'Margiana'],
    people: ['Cyrus', 'Deioces', 'Cyaxares', 'Humban', 'Kutik-Inshushinak', 'Zarathustra', 'Darius I', 'Xerxes I', 'Cyrus the Younger', 'Ardashir I', 'Shapur I', 'Khosrow I', 'Rostam Farrokhzad', 'Ferdowsi', 'Omar Khayyam', 'Rumi', 'Hafez', 'Nizam al-Mulk', 'Shah Ismail I', 'Shah Abbas I', 'Nader Shah', 'Karim Khan', 'Amir Kabir', 'Maryam Mirzakhani', 'Parvin E\'tesami', 'Kamal-ol-Molk', 'Atossa', 'Boran'] },
  { id: 'indic', name: 'Indic', hue: 48, test: (lo, la) => lo > 60 && lo <= 98 && la >= 5 && la < 36,
    nations: ['Harappa', 'Mohenjo-daro', 'Kuru', 'Panchala', 'Magadha', 'Kosala', 'Gandhara', 'Vanga', 'Kalinga'],
    people: ['Vishvamitra', 'Vasishtha', 'Gargi', 'Maitreyi', 'Janaka', 'Divodasa', 'Sudas', 'Bharata', 'Chandragupta Maurya', 'Chanakya', 'Ashoka', 'Samudragupta', 'Aryabhata', 'Brahmagupta', 'Kalidasa', 'Rajaraja Chola', 'Rajendra Chola', 'Krishnadevaraya', 'Akbar', 'Shivaji', 'Rani Lakshmibai', 'Tipu Sultan', 'Ranjit Singh', 'Rabindranath Tagore', 'Srinivasa Ramanujan', 'C.V. Raman', 'Homi Bhabha', 'Vikram Sarabhai', 'A.P.J. Abdul Kalam', 'Savitribai Phule'] },
  { id: 'sinitic', name: 'Sinitic', hue: 0, test: (lo, la) => lo > 98 && lo <= 125 && la >= 18 && la <= 42,
    nations: ['Xia', 'Shang', 'Zhou', 'Yangshao', 'Longshan', 'Liangzhu', 'Shu', 'Ba', 'Chu', 'Qi'],
    people: ['Yu the Great', 'Fu Hao', 'Yi Yin', 'Jiang Ziya', 'Pan Geng', 'Wu Ding', 'Hou Ji', 'Zhou Gong', 'Qin Shi Huang', 'Sun Tzu', 'Confucius', 'Laozi', 'Emperor Wu of Han', 'Zhuge Liang', 'Cai Lun', 'Zhang Heng', 'Emperor Taizong', 'Wu Zetian', 'Li Bai', 'Du Fu', 'Shen Kuo', 'Yue Fei', 'Zheng He', 'Yongle Emperor', 'Wang Yangming', 'Kangxi Emperor', 'Sun Yat-sen', 'Tu Youyou', 'Qian Xuesen', 'Wu Jianxiong'] },
  { id: 'east_asian', name: 'East Asian', hue: 220, test: (lo, la) => lo > 120 && lo <= 150 && la > 30 && la <= 50,
    nations: ['Jomon', 'Gojoseon', 'Yayoi', 'Jin', 'Buyeo', 'Okhotsk'],
    people: ['Dangun', 'Himiko', 'Jimmu', 'Wiman', 'Haemosu', 'Yamato', 'Shotoku Taishi', 'Murasaki Shikibu', 'Minamoto no Yoritomo', 'Oda Nobunaga', 'Toyotomi Hideyoshi', 'Tokugawa Ieyasu', 'Miyamoto Musashi', 'Sejong the Great', 'Yi Sun-sin', 'Gwanggaeto', 'Seondeok', 'Trung Trac', 'Tran Hung Dao', 'Le Loi', 'Emperor Meiji', 'Togo Heihachiro', 'Hideki Yukawa', 'Akira Kurosawa', 'Shinichi Mochizuki', 'Chien-Shiung Wu'] },
  { id: 'austronesian', name: 'Austronesian', hue: 170, test: (lo, la) => lo > 95 && la < 18 && la > -12,
    nations: ['Dong Son', 'Sa Huynh', 'Ban Chiang', 'Lapita', 'Funan', 'Srivijaya', 'Tagalog', 'Kalanay'],
    people: ['Kaundinya', 'Soma', 'Lac Long Quan', 'Au Co', 'Hung Vuong', 'Dapunta', 'Jayavarman VII', 'Suryavarman II', 'Gajah Mada', 'Hayam Wuruk', 'Raden Wijaya', 'Sultan Agung', 'Sultan Kudarat', 'Lapulapu', 'Jose Rizal', 'Andres Bonifacio', 'Rama I', 'Chulalongkorn', 'Naresuan', 'Anawrahta', 'Bayinnaung', 'Kartini', 'Sukarno', 'Lee Kuan Yew', 'Tuanku Imam Bonjol', 'Hang Tuah'] },
  { id: 'bantu', name: 'Sub-Saharan', hue: 78, test: (lo, la) => la < 15 && lo >= -18 && lo <= 52,
    nations: ['Nok', 'Aksum', 'Bantu', 'Kongo', 'Sao', 'Tichitt', 'Swahili', 'Zimbabwe', 'Daamat'],
    people: ['Ezana', 'Makeda', 'Sundiata', 'Nzinga', 'Mutota', 'Lalibela', 'Mansa Musa', 'Askia Mohammad', 'Sonni Ali', 'Amina of Zazzau', 'Idris Alooma', 'Shaka Zulu', 'Cetshwayo', 'Menelik II', 'Taytu Betul', 'Yaa Asantewaa', 'Osei Tutu', 'Afonso I of Kongo', 'Nzinga Mbande', 'Ranavalona I', 'Samori Ture', 'Kwame Nkrumah', 'Nelson Mandela', 'Wangari Maathai', 'Wole Soyinka', 'Cheikh Anta Diop'] },
  { id: 'mesoamerican', name: 'Mesoamerican', hue: 120, test: (lo, la) => lo >= -110 && lo <= -77 && la >= 7 && la <= 26,
    nations: ['Olmec', 'Zapotec', 'Maya', 'Mixtec', 'Teotihuacan', 'Izapa', 'Totonac'],
    people: ['Pakal', 'Yax Nuun', 'Ix Kanal', 'Kukulkan', 'Itzamna', 'Yax Ehb Xook', 'K\'inich Janaab Pakal', 'Lady Six Sky', 'Jasaw Chan K\'awiil', 'Nezahualcoyotl', 'Itzcoatl', 'Moctezuma I', 'Tlacaelel', 'Cuauhtemoc', 'Cuitlahuac', 'Malintzin', 'Sor Juana Ines', 'Miguel Hidalgo', 'Jose Maria Morelos', 'Benito Juarez', 'Emiliano Zapata', 'Frida Kahlo', 'Octavio Paz', 'Mario Molina', 'Guillermo Gonzalez', 'Eight Deer Jaguar Claw'] },
  { id: 'andean', name: 'Andean', hue: 270, test: (lo, la) => lo >= -82 && lo <= -60 && la >= -40 && la < 7,
    nations: ['Caral', 'Chavin', 'Paracas', 'Moche', 'Tiwanaku', 'Nazca', 'Valdivia', 'Wari'],
    people: ['Ai Apaec', 'Pachacamac', 'Viracocha', 'Naylamp', 'Manco', 'Tunupa', 'Pachacuti', 'Tupac Inca Yupanqui', 'Huayna Capac', 'Atahualpa', 'Manco Inca', 'Tupac Amaru II', 'Micaela Bastidas', 'Bartolina Sisa', 'Simon Bolivar', 'Antonio Jose de Sucre', 'Jose de San Martin', 'Bernardo O\'Higgins', 'Manuela Saenz', 'Miguel Grau', 'Andres Bello', 'Gabriela Mistral', 'Pablo Neruda', 'Mario Vargas Llosa', 'Cesar Vallejo', 'Pedro Paulet'] },
  { id: 'american', name: 'First Nations', hue: 160, test: (lo, la) => lo < -50,
    nations: ['Adena', 'Hopewell', 'Poverty Point', 'Thule', 'Dorset', 'Mogollon', 'Hohokam', 'Woodland Folk', 'Tupi', 'Marajoara', 'Mapuche', 'Taino'],
    people: ['Deganawidah', 'Hiawatha', 'Tecumtha', 'Sky Woman', 'Glooscap', 'Wovoka', 'Sitting Bull', 'Crazy Horse', 'Geronimo', 'Chief Joseph', 'Red Cloud', 'Sacagawea', 'Sequoyah', 'Pontiac', 'Metacomet', 'Powhatan', 'Lautaro', 'Caupolican', 'George Washington', 'Benjamin Franklin', 'Abraham Lincoln', 'Harriet Tubman', 'Ulysses S. Grant', 'Katherine Johnson', 'Grace Hopper', 'Nikola Tesla', 'Richard Feynman', 'Neil Armstrong'] },
  { id: 'arctic', name: 'Circumpolar', hue: 190, test: (lo, la) => la > 56,
    nations: ['Sami', 'Nenets', 'Yakut', 'Evenks', 'Chukchi', 'Komi', 'Khanty', 'Yukaghir'],
    people: ['Ulgen', 'Num', 'Ajy', 'Torum', 'Nga', 'Kaltash', 'Vitus Bering', 'Fridtjof Nansen', 'Roald Amundsen', 'Knud Rasmussen', 'Semyon Dezhnev', 'Mikhail Lomonosov', 'Alexander Nevsky', 'Ivan III', 'Peter the Great', 'Catherine the Great', 'Alexander Suvorov', 'Mikhail Kutuzov', 'Dmitri Mendeleev', 'Sofia Kovalevskaya', 'Sergei Korolev', 'Yuri Gagarin', 'Andrei Sakharov', 'Leo Tolstoy', 'Tchaikovsky', 'Matilda Kschessinska'] },
  { id: 'oceanian', name: 'Oceanian', hue: 240, test: () => true,
    nations: ['Lapita', 'Aboriginal Nations', 'Maori', 'Polynesians', 'Papuans', 'Melanesians'],
    people: ['Kupe', 'Hawaiki', 'Maui', 'Tangaroa', 'Rangi', 'Toi', 'Kamehameha I', 'Ka\'ahumanu', 'Lili\'uokalani', 'Tupaia', 'Hongi Hika', 'Hone Heke', 'Te Rauparaha', 'Te Whiti', 'Pemulwuy', 'Yagan', 'Truganini', 'Ernest Rutherford', 'Kate Sheppard', 'Edmund Hillary', 'Howard Florey', 'Elizabeth Blackburn', 'John Monash', 'Charles Kingsford Smith', 'Douglas Mawson', 'Peter Snell'] },
];
export const CULTURE_BY_ID = Object.fromEntries(CULTURES.map(c => [c.id, c]));

export function cultureFor(lon, lat) {
  return CULTURES.find(c => c.test(lon, lat)) ?? CULTURES[CULTURES.length - 1];
}

export const GREAT_PERSON_TRAITS = [
  { id: 'administrator', name: 'Administrator', governor: { buildSpeed: 20, goldPct: 10 }, general: {}, leader: { stability: 5 } },
  { id: 'agrarian', name: 'Agrarian', governor: { foodPct: 20, growth: 0.1 }, general: {}, leader: { growthPct: 10 } },
  { id: 'builder', name: 'Builder', governor: { buildSpeed: 35 }, general: { siege: 25 }, leader: {} },
  { id: 'merchant', name: 'Merchant', governor: { goldPct: 25 }, general: {}, leader: { goldPct: 10 } },
  { id: 'tactician', name: 'Tactician', governor: {}, general: { attackPct: 20 }, leader: { attackPct: 5 } },
  { id: 'defender', name: 'Steadfast', governor: { walls: 1 }, general: { defensePct: 25 }, leader: {} },
  { id: 'scholar', name: 'Scholar', governor: { research: 0.5 }, general: {}, leader: { researchPct: 10 } },
  { id: 'zealot', name: 'Zealot', governor: { stability: 10, influence: 0.3 }, general: { attackPct: 10 }, leader: { influence: 0.5, warExhaustionPct: -15 } },
  { id: 'horselord', name: 'Horselord', governor: {}, general: { mountedPct: 30, speed: 1 }, leader: { manpowerPct: 10 } },
  { id: 'unifier', name: 'Unifier', governor: { integration: 3 }, general: {}, leader: { stability: 8, warExhaustionPct: -15 } },
  { id: 'admiral', name: 'Master Admiral', governor: { goldPct: 15 }, general: { attackPct: 15, speed: 1 }, leader: { navalPct: 20, tradePct: 15 } },
  { id: 'engineer', name: 'Chief Engineer', governor: { buildSpeed: 30, stonePct: 15 }, general: { siege: 30, defensePct: 10 }, leader: { buildSpeed: 15 } },
  { id: 'diplomat', name: 'Grand Diplomat', governor: { influence: 0.5, stability: 6 }, general: {}, leader: { influence: 0.8, tradePct: 15 } },
  { id: 'conqueror', name: 'Conqueror', governor: {}, general: { attackPct: 28, siege: 15 }, leader: { attackPct: 10, manpowerPct: 10, warExhaustionPct: -10 } },
  { id: 'philosopher', name: 'Philosopher', governor: { research: 0.6, stability: 6 }, general: {}, leader: { researchPct: 12, stability: 6 } },
  { id: 'industrialist', name: 'Industrialist', governor: { goldPct: 20, buildSpeed: 25 }, general: {}, leader: { goldPct: 12, stonePct: 15 } },
  { id: 'spymaster', name: 'Spymaster', governor: { stability: 8 }, general: { defensePct: 15, speed: 1 }, leader: { influence: 0.6, defensePct: 8 } },
  { id: 'visionary', name: 'Visionary', governor: { research: 0.8, buildSpeed: 20 }, general: {}, leader: { researchPct: 15, spacePct: 20 } },
  // R02: clergy are their own people, not only zealots; their pastoral work keeps provinces calm and integrates converts
  { id: 'cleric', name: 'Cleric', governor: { stability: 8, integration: 2 }, general: { defensePct: 8 }, leader: { stability: 6, influence: 0.4 } },
];
export const TRAIT_BY_ID = Object.fromEntries(GREAT_PERSON_TRAITS.map(t => [t.id, t]));


/** ENG-021 — era-aware civilian titles for the Great Person roster. */
export const CIVILIAN_GP_TITLES = {
 administrator:{ancient:'Steward',medieval:'High Steward',modern:'Administrator',future:'Systems Administrator'},
 agrarian:{ancient:'Land Warden',medieval:'Master of the Fields',modern:'Agricultural Director',future:'Biosphere Steward'},
 builder:{ancient:'Master Builder',medieval:'Royal Architect',modern:'Chief Engineer',future:'Megastructure Architect'},
 merchant:{ancient:'Caravan Master',medieval:'Merchant Prince',modern:'Trade Magnate',future:'Exchange Director'},
 scholar:{ancient:'Scribe',medieval:'Scholar',modern:'Scientist',future:'Research Director'},
 zealot:{ancient:'High Priest',medieval:'Grand Theologian',modern:'Spiritual Advisor',future:'Ideology Architect'},
 unifier:{ancient:'Peace Speaker',medieval:'Chancellor',modern:'Interior Minister',future:'Integration Director'},
 engineer:{ancient:'Artificer',medieval:'Master Engineer',modern:'Chief Engineer',future:'Systems Architect'},
 diplomat:{ancient:'Envoy',medieval:'Ambassador',modern:'Foreign Minister',future:'Envoy Plenipotentiary'},
 philosopher:{ancient:'Sage',medieval:'Philosopher',modern:'Public Intellectual',future:'Ethics Director'},
 industrialist:{ancient:'Craft Master',medieval:'Guild Master',modern:'Industrialist',future:'Production Director'},
 spymaster:{ancient:'Whisperer',medieval:'Spymaster',modern:'Intelligence Director',future:'Signal Master'},
 visionary:{ancient:'Seer',medieval:'Visionary',modern:'Futurist',future:'Singularity Advocate'},
 tactician:{ancient:'War Advisor',medieval:'Marshal-Counsel',modern:'Defence Advisor',future:'Strategy Analyst'},
 defender:{ancient:'Wall Warden',medieval:'Castellan',modern:'Home Defence Director',future:'Shield Architect'},
 horselord:{ancient:'Horse Master',medieval:'Stable Lord',modern:'Cavalry Inspector',future:'Mobility Director'},
 admiral:{ancient:'Harbour Master',medieval:'Admiral of the Coast',modern:'Naval Director',future:'Fleet Systems Lead'},
 conqueror:{ancient:'War Chief',medieval:'Warlord',modern:'Campaign Director',future:'Theatre Commander'},
 cleric:{ancient:'Priest',medieval:'Bishop',modern:'Chaplain General',future:'Spiritual Director'},
};
const CIVILIAN_TITLE_ERA={ancient:'ancient',bronze:'ancient',iron:'ancient',medieval:'medieval',renaissance:'medieval',industrial:'modern',modern:'modern',future:'future'};
export function civilianTitleFor(traitId,eraId='ancient'){
 const row=CIVILIAN_GP_TITLES[traitId]; if(!row)return 'Notable';
 return row[CIVILIAN_TITLE_ERA[eraId]||'ancient']||row.ancient||'Notable';
}

/** Roster label: generals retain their military trait identity; other roles use era-aware civilian titles. */
const GOVERNMENT_TITLE_PREFIX = {
  tribal_council: 'Clan', tribal_despotism: "Warlord's", tribal_horde: "Khagan's",
  chiefdom: 'Paramount', theocracy: 'Temple', city_state: 'Civic',
  despotic_empire: 'Imperial', monarchy: 'Royal', republic: 'Civic',
  absolute_monarchy: 'Royal', constitutional_monarchy: 'Royal',
  democratic_republic: 'Civic', vanguard_state: 'State', military_junta: 'Command',
  corporate_directorate: 'Corporate', planetary_hegemony: 'Planetary',
  synth_collective: 'Collective', feudal_monarchy: 'Court',
};
/** Titles reflect the Great Person's role, current era, and the nation's government. */
export function greatPersonRosterTitle(traitId, eraId='ancient', role='none', governmentId=null) {
  const traitName = TRAIT_BY_ID[traitId]?.name || 'Great Person';
  const roleTitle = role === 'general' ? traitName : civilianTitleFor(traitId, eraId) + ' (' + traitName + ')';
  const prefix = GOVERNMENT_TITLE_PREFIX[governmentId];
  return prefix ? prefix + ' ' + roleTitle : roleTitle;
}
