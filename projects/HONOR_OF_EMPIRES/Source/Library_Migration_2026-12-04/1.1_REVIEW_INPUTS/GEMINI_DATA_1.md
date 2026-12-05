# Gemini Source Review — Data 1

Includes `src/data/` JavaScript files except `map_data.js`, `roads.js`, `sea_zones.js`, and `rivers.js`, which are intentionally excluded as large raw map-geometry datasets.

**Source snapshot:** Honor of Empires 1.1 readable source export.

**Important:** Files are reproduced verbatim inside fenced code blocks. Review the code as supplied; do not infer omitted files.

---

## FILE 01/12 — `src/data/combat.js`

```js
/** Combat roles, counters and the expanded unit roster (Chief Engineer, Core Build 0.10).
 *  CEO directive: plenty of units after the first eras, each with strengths and weaknesses
 *  (cavalry beats archers, spears beat cavalry…), eventual support units, and room for technology,
 *  generals, terrain and tactics to overturn a bad matchup. No imports: rules.mjs merges this in. */

export const ROLES = {
  inf: { name: 'Infantry', icon: '⚔', text: 'The line. Beats spears and siege; shot down by archers.' },
  spear: { name: 'Spear & Pike', icon: '⟰', text: 'Breaks cavalry charges; outfought by swordsmen and archers.' },
  ranged: { name: 'Ranged', icon: '➶', text: 'Shreds infantry and spears; ridden down by cavalry.' },
  cav: { name: 'Cavalry', icon: '♞', text: 'Rides down archers and siege; dies on spears. Weak in forests and mountains.' },
  lightcav: { name: 'Horse Archers', icon: '🏹', text: 'Harass infantry and spears from the saddle; outmatched by heavy cavalry.' },
  elephant: { name: 'Elephants', icon: '🐘', text: 'Trample infantry and frighten horses; panic under arrows and pikes.' },
  siege: { name: 'Siege', icon: '⛫', text: 'Breaks walls; helpless in the open field.' },
  art: { name: 'Artillery', icon: '✸', text: 'Pounds infantry and armour from afar; overrun by armour and cavalry up close.' },
  armor: { name: 'Armour', icon: '⛟', text: 'Crushes infantry and artillery; killed by anti-tank weapons.' },
  at: { name: 'Anti-Tank', icon: '⊥', text: 'Kills armour; weak against infantry.' },
  gunship: { name: 'Gunships', icon: '🚁', text: 'Hunt armour from the air; shot down by air defence.' },
  aa: { name: 'Air Defence', icon: '⌖', text: 'Guards the sky over the army and kills gunships; little use in the line.' },
  support: { name: 'Support', icon: '✚', text: 'Does not fight in the line; makes the whole army better.' },
};
/** COUNTER[mine][theirs]: bonus to my unit, scaled by the share of the enemy force in that role. */
export const COUNTER = {
  inf: { spear: 0.3, siege: 0.4, art: 0.2, at: 0.3, ranged: -0.15 },
  spear: { cav: 0.7, lightcav: 0.3, elephant: 0.4, inf: -0.25, ranged: -0.15 },
  ranged: { inf: 0.3, spear: 0.35, elephant: 0.5, cav: -0.4 },
  cav: { ranged: 0.55, siege: 0.6, art: 0.5, lightcav: 0.25, inf: 0.1, spear: -0.45, elephant: -0.3 },
  lightcav: { inf: 0.3, spear: 0.35, siege: 0.4, cav: -0.25, ranged: -0.1 },
  elephant: { inf: 0.45, cav: 0.4, lightcav: 0.2, ranged: -0.35, spear: -0.25 },
  siege: { inf: -0.3, cav: -0.4, ranged: -0.2 },
  art: { inf: 0.35, spear: 0.35, armor: 0.15, at: 0.3, cav: -0.4 },
  armor: { inf: 0.4, art: 0.45, at: -0.55, aa: 0.3, gunship: -0.35 },
  at: { armor: 0.9, inf: -0.3 },
  gunship: { armor: 0.55, inf: 0.2, art: 0.3, aa: -0.6 },
  aa: { gunship: 0.8 },
};
/** Mounted and mechanised troops struggle in forests, mountains and snow. */
export const ROUGH = { woodland: 1, jungle: 1, mountains: 1, arctic: 0.6 };
export const ROUGH_PENALTY = { cav: 0.25, lightcav: 0.2, elephant: 0.2, armor: 0.2, art: 0.1 };
/** Support units fight at a fraction of their strength; their effects reach `cover` line units each. */
export const SUPPORT = { combatShare: 0.3 };

/** Technology that brings new troops (eras: bronze → modern). */
export const COMBAT_TECHS = [
  { id: 'composite_bow', name: 'Composite Bow', era: 'bronze', branch: 'military', cost: 200, requires: ['archery', 'the_wheel'], text: 'Composite Archers.' },
  { id: 'phalanx', name: 'Phalanx', era: 'bronze', branch: 'military', cost: 210, requires: ['bronze_working', 'code_of_laws'], text: 'Hoplites.' },
  { id: 'horse_archery', name: 'Horse Archery', era: 'iron', branch: 'military', cost: 440, requires: ['iron_working', 'chariotry'], text: 'Horse Archers.' },
  { id: 'war_elephants', name: 'War Elephants', era: 'iron', branch: 'military', cost: 450, requires: ['iron_working', 'animal_husbandry'], text: 'War Elephants.' },
  { id: 'legions', name: 'Legions', era: 'iron', branch: 'military', cost: 470, requires: ['iron_working', 'statecraft'], text: 'Legionaries.' },
  { id: 'military_engineering', name: 'Military Engineering', era: 'iron', branch: 'military', cost: 480, requires: ['engineering', 'siege_craft'], text: 'SUPPORT: Siege Engineers.' },
  { id: 'pike_drill', name: 'Pike Drill', era: 'medieval', branch: 'military', cost: 540, requires: ['feudalism'], text: 'Pikemen.' },
  { id: 'longbow', name: 'Longbow', era: 'medieval', branch: 'military', cost: 540, requires: ['feudalism'], text: 'Longbowmen.' },
  { id: 'field_medicine', name: 'Field Medicine', era: 'medieval', branch: 'cultural', cost: 600, requires: ['scholasticism'], text: 'SUPPORT: Field Surgeons.' },
  { id: 'dragoons', name: 'Dragoons', era: 'renaissance', branch: 'military', cost: 740, requires: ['gunpowder'], text: 'Dragoons.' },
  { id: 'field_artillery', name: 'Field Artillery', era: 'renaissance', branch: 'military', cost: 760, requires: ['gunpowder', 'astronomy'], text: 'Field Artillery.' },
  { id: 'military_drill', name: 'Military Drill', era: 'renaissance', branch: 'military', cost: 720, requires: ['absolutism'], text: 'Grenadiers.' },
  { id: 'machine_guns', name: 'Machine Guns', era: 'industrial', branch: 'military', cost: 860, requires: ['rifling'], text: 'SUPPORT: Machine-Gun Companies.' },
  { id: 'combat_engineering', name: 'Combat Engineering', era: 'industrial', branch: 'military', cost: 860, requires: ['railways', 'rifling'], text: 'SUPPORT: Engineer Battalions.' },
  { id: 'military_medicine', name: 'Military Medicine', era: 'industrial', branch: 'cultural', cost: 860, requires: ['industrialization'], text: 'SUPPORT: Medical Corps.' },
  { id: 'motorisation', name: 'Motorisation', era: 'industrial', branch: 'military', cost: 900, requires: ['combustion'], text: 'Motorised Infantry.' },
  { id: 'anti_tank_weapons', name: 'Anti-Tank Weapons', era: 'industrial', branch: 'military', cost: 990, requires: ['mechanized_warfare'], text: 'Anti-Tank Battalions.' },
  { id: 'submarines', name: 'Submarines', era: 'industrial', branch: 'military', cost: 920, requires: ['combustion', 'dreadnoughts'], text: 'Submarines.' },
  { id: 'helicopters', name: 'Helicopters', era: 'modern', branch: 'military', cost: 960, requires: ['jet_engines'], text: 'Attack Helicopters.' },
  { id: 'special_operations', name: 'Special Operations', era: 'modern', branch: 'military', cost: 1000, requires: ['combined_arms'], text: 'Special Forces; SUPPORT: Recon Battalions.' },
];

/** Every unit's role. Units not listed (naval, air) keep their own rules. */
export const ROLE_OF = {
  militia: 'inf', warriors: 'inf', levy: 'inf', archers: 'ranged', horsemen: 'cav', spearmen: 'spear', chariots: 'cav', swordsmen: 'inf', catapult: 'siege',
  cavalry: 'cav', men_at_arms: 'inf', crossbowmen: 'ranged', knights: 'cav', trebuchet: 'siege', pike_and_shot: 'spear', musketeers: 'ranged', cuirassiers: 'cav',
  cannon: 'siege', rifle_division: 'inf', artillery_corps: 'art', armored_division: 'armor', mech_infantry: 'inf', main_battle_tank: 'armor',
  powered_armour: 'inf', hover_tank: 'armor', assault_walker: 'armor',
};
/** Revised upgrade lines: each family carries its role forward through the ages. */
export const UPGRADES = {
  warriors: 'swordsmen', swordsmen: 'legionaries', legionaries: 'men_at_arms', men_at_arms: 'grenadiers', grenadiers: 'rifle_division', rifle_division: 'motorised_infantry', motorised_infantry: 'mech_infantry',
  spearmen: 'hoplites', hoplites: 'pikemen', pikemen: 'pike_and_shot',
  archers: 'composite_archers', composite_archers: 'crossbowmen', crossbowmen: 'musketeers', longbowmen: 'musketeers',
  horsemen: 'cavalry', chariots: 'cavalry', cavalry: 'knights', knights: 'cuirassiers', cuirassiers: 'cavalry_division', cavalry_division: 'armored_division',
  horse_archers: 'dragoons', dragoons: 'cavalry_division', war_elephants: 'cuirassiers',
  catapult: 'trebuchet', trebuchet: 'cannon', cannon: 'field_artillery', field_artillery: 'artillery_corps', artillery_corps: 'sp_artillery', sp_artillery: 'plasma_artillery',
  anti_tank_battalion: 'atgm_team', atgm_team: 'railgun_at', aa_battery: 'sam_battery', sam_battery: 'point_defense',
  siege_engineers: 'engineer_battalion', field_surgeons: 'medical_corps', medical_corps: 'nanite_medics', recon_battalion: 'shield_projector',
};

const U = (id, name, requires, role, attack, defense, speed, cost, extra = {}) => ({ id, name, requires, role, attack, defense, speed, cost, manpower: 0.5, years: extra.years ?? 4, upkeep: extra.upkeep ?? { gold: Math.round((cost.gold || 0) / 90 * 100) / 100, food: 0.15 }, upgradesTo: null, ...extra });
export const NEW_UNITS = [
  // Bronze
  U('composite_archers', 'Composite Archers', 'composite_bow', 'ranged', 5, 5, 1, { gold: 32, wood: 18 }, { ranged: true, years: 8, text: 'Recurved bows of horn and sinew: archers with real reach.' }),
  U('hoplites', 'Hoplites', 'phalanx', 'spear', 6, 8, 1, { gold: 42, stone: 6 }, { years: 8, text: 'Bronze-armoured spearmen in a shield wall.' }),
  // Iron
  U('horse_archers', 'Horse Archers', 'horse_archery', 'lightcav', 8, 4, 2, { gold: 70 }, { mounted: true, ranged: true, years: 6, upkeep: { gold: 0.6, food: 0.25 }, text: 'Shoot and ride away. Bleed slow infantry dry.' }),
  U('war_elephants', 'War Elephants', 'war_elephants', 'elephant', 13, 10, 1, { gold: 120, food: 40 }, { mounted: true, years: 6, upkeep: { gold: 0.9, food: 0.6 }, text: 'Living siege towers. Terrify men and horses alike.' }),
  U('legionaries', 'Legionaries', 'legions', 'inf', 10, 9, 1, { gold: 62, stone: 12 }, { years: 5, text: 'Drilled professional heavy infantry.' }),
  U('siege_engineers', 'Siege Engineers', 'military_engineering', 'support', 1, 2, 1, { gold: 55, wood: 30 }, { years: 5, support: { siegePct: 40, defensePct: 5 }, cover: 6, text: 'Rams, ladders and mines: sieges go faster and storms succeed more often.' }),
  // Medieval
  U('pikemen', 'Pikemen', 'pike_drill', 'spear', 9, 13, 1, { gold: 55, wood: 15 }, { years: 4, text: 'Eighteen-foot pikes. No horse will charge them.' }),
  U('longbowmen', 'Longbowmen', 'longbow', 'ranged', 11, 7, 1, { gold: 55, wood: 25 }, { ranged: true, years: 4, text: 'Long range and a fast rate of fire.' }),
  U('field_surgeons', 'Field Surgeons', 'field_medicine', 'support', 0, 1, 1, { gold: 60 }, { years: 4, support: { casualtyPct: -25 }, cover: 8, text: 'Fewer of your soldiers die in every battle.' }),
  // Renaissance
  U('dragoons', 'Dragoons', 'dragoons', 'lightcav', 14, 11, 2, { gold: 95 }, { mounted: true, ranged: true, years: 3, upkeep: { gold: 0.8, food: 0.25 }, text: 'Mounted musketeers: ride to the fight, shoot on foot.' }),
  U('field_artillery', 'Field Artillery', 'field_artillery', 'art', 13, 6, 1, { gold: 115, stone: 25 }, { years: 3, siege: 4, support: { attackPct: 10 }, cover: 8, text: 'Light guns that move with the army.' }),
  U('grenadiers', 'Grenadiers', 'military_drill', 'inf', 16, 13, 1, { gold: 85, wood: 10 }, { years: 3, siege: 1.5, text: 'Elite assault infantry with hand grenades.' }),
  // Industrial
  U('machine_gun_company', 'Machine-Gun Company', 'machine_guns', 'support', 6, 16, 1, { gold: 120, stone: 20 }, { years: 2, support: { defensePct: 25 }, cover: 6, text: 'Turns any trench into a killing ground: +25% defence.' }),
  U('engineer_battalion', 'Engineer Battalion', 'combat_engineering', 'support', 6, 12, 1, { gold: 140, stone: 30 }, { years: 2, support: { siegePct: 60, defensePct: 10 }, cover: 8, text: 'Bridges, trenches and demolitions.' }),
  U('medical_corps', 'Medical Corps', 'military_medicine', 'support', 0, 4, 1, { gold: 120 }, { years: 2, support: { casualtyPct: -35 }, cover: 10, text: 'Field hospitals and ambulances.' }),
  U('motorised_infantry', 'Motorised Infantry', 'motorisation', 'inf', 24, 26, 2, { gold: 190, stone: 30 }, { years: 2, men: 10000, text: 'Riflemen in trucks: as fast as the tanks on good roads.' }),
  U('anti_tank_battalion', 'Anti-Tank Battalion', 'anti_tank_weapons', 'at', 26, 30, 1, { gold: 170, stone: 30 }, { years: 2, men: 5000, text: 'Guns that punch through armour.' }),
  U('aa_battery', 'Anti-Air Battery', 'aviation', 'aa', 8, 18, 1, { gold: 150, stone: 25 }, { years: 2, men: 2000, support: { airDefPct: 50 }, cover: 10, text: 'Flak: halves the enemy’s air superiority over this army.' }),
  U('cavalry_division', 'Cavalry Division', 'rifling', 'cav', 18, 13, 2, { gold: 150 }, { mounted: true, years: 2, men: 10000, upkeep: { gold: 1.1, food: 0.4 }, text: 'The last horsemen: fast, but helpless against machine guns.' }),
  U('submarine', 'Submarine', 'submarines', 'naval', 34, 14, 4, { gold: 260, stone: 80 }, { naval: true, needsHarbor: true, manpower: 0.25, years: 2, men: 500, upkeep: { gold: 1.6 }, text: 'Hunts warships and merchantmen unseen. Needs a Harbor.' }),
  // Modern
  U('attack_helicopter', 'Attack Helicopters', 'helicopters', 'gunship', 58, 30, 4, { gold: 420, stone: 60 }, { years: 2, men: 1000, upkeep: { gold: 2.8 }, text: 'Tank-killers that hover over the battlefield.' }),
  U('sp_artillery', 'Self-Propelled Artillery', 'combined_arms', 'art', 55, 28, 2, { gold: 380, stone: 90 }, { years: 2, men: 3000, siege: 4, support: { attackPct: 15 }, cover: 8, text: 'Armoured guns that keep pace with the tanks.' }),
  U('atgm_team', 'Missile Anti-Tank Battalion', 'guided_missiles', 'at', 50, 52, 2, { gold: 320, stone: 50 }, { years: 2, men: 3000, text: 'Guided missiles that kill any tank in sight.' }),
  U('sam_battery', 'SAM Battery', 'guided_missiles', 'aa', 18, 38, 2, { gold: 360, stone: 60 }, { years: 2, men: 1000, support: { airDefPct: 100 }, cover: 10, text: 'Surface-to-air missiles: the enemy has no air superiority here.' }),
  U('special_forces', 'Special Forces', 'special_operations', 'inf', 55, 42, 2, { gold: 400, stone: 30 }, { years: 2, men: 1000, text: 'Raiders and commandos; superb in forests and mountains.', rough: true }),
  U('recon_battalion', 'Recon Battalion', 'special_operations', 'support', 12, 20, 3, { gold: 260 }, { years: 2, men: 1000, support: { attackPct: 10, defensePct: 10 }, cover: 10, text: 'Eyes of the army: +10% attack and defence.' }),
  // Future
  U('plasma_artillery', 'Plasma Artillery', 'laser_weapons', 'art', 115, 55, 2, { gold: 800, stone: 160 }, { years: 2, men: 2000, siege: 5, support: { attackPct: 20 }, cover: 8, text: 'Superheated bolts over the horizon.' }),
  U('railgun_at', 'Railgun Anti-Armour', 'railguns', 'at', 100, 110, 2, { gold: 650, stone: 120 }, { years: 2, men: 2000, text: 'Hypersonic slugs that no armour can stop.' }),
  U('point_defense', 'Point-Defence Grid', 'laser_weapons', 'aa', 35, 85, 2, { gold: 700, stone: 120 }, { years: 2, men: 500, support: { airDefPct: 150 }, cover: 12, text: 'Lasers that swat aircraft and missiles from the sky.' }),
  U('shield_projector', 'Shield Projector', 'planetary_shield', 'support', 10, 60, 2, { gold: 750, stone: 100 }, { years: 2, men: 500, support: { defensePct: 30 }, cover: 10, text: 'Energy shields over the line: +30% defence.' }),
  U('nanite_medics', 'Nanite Medics', 'nanofabrication', 'support', 0, 30, 2, { gold: 700 }, { years: 2, men: 500, support: { casualtyPct: -45 }, cover: 12, text: 'Swarms that knit flesh: far fewer dead.' }),
];

```

---

## FILE 02/12 — `src/data/cultures.js`

```js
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
  { id: 'zealot', name: 'Zealot', governor: { stability: 10, influence: 0.3 }, general: { attackPct: 10 }, leader: { influence: 0.5 } },
  { id: 'horselord', name: 'Horselord', governor: {}, general: { mountedPct: 30, speed: 1 }, leader: { manpowerPct: 10 } },
  { id: 'unifier', name: 'Unifier', governor: { integration: 3 }, general: {}, leader: { stability: 8 } },
  { id: 'admiral', name: 'Master Admiral', governor: { goldPct: 15 }, general: { attackPct: 15, speed: 1 }, leader: { navalPct: 20, tradePct: 15 } },
  { id: 'engineer', name: 'Chief Engineer', governor: { buildSpeed: 30, stonePct: 15 }, general: { siege: 30, defensePct: 10 }, leader: { buildSpeed: 15 } },
  { id: 'diplomat', name: 'Grand Diplomat', governor: { influence: 0.5, stability: 6 }, general: {}, leader: { influence: 0.8, tradePct: 15 } },
  { id: 'conqueror', name: 'Conqueror', governor: {}, general: { attackPct: 28, siege: 15 }, leader: { attackPct: 10, manpowerPct: 10 } },
  { id: 'philosopher', name: 'Philosopher', governor: { research: 0.6, stability: 6 }, general: {}, leader: { researchPct: 12, stability: 6 } },
  { id: 'industrialist', name: 'Industrialist', governor: { goldPct: 20, buildSpeed: 25 }, general: {}, leader: { goldPct: 12, stonePct: 15 } },
  { id: 'spymaster', name: 'Spymaster', governor: { stability: 8 }, general: { defensePct: 15, speed: 1 }, leader: { influence: 0.6, defensePct: 8 } },
  { id: 'visionary', name: 'Visionary', governor: { research: 0.8, buildSpeed: 20 }, general: {}, leader: { researchPct: 15, spacePct: 20 } },
];
export const TRAIT_BY_ID = Object.fromEntries(GREAT_PERSON_TRAITS.map(t => [t.id, t]));

```

---

## FILE 03/12 — `src/data/era_gates.js`

```js
/**
 * Era gates (Core Build 0.15, CEO directive 26 Nov 2026): "increase the era length by putting more technology in the way of
 * each step, not by raising costs". Every era's breakthrough now needs a set of GATE technologies on top of its old
 * prerequisites. Gates are ordinary, useful techs (each gives a real bonus) arranged as short parallel chains across
 * the lanes, so the tree stays wide and the cost per tech does not climb. The bonus techs outside the gates stay optional.
 * G(era, lane, id, name, effects, after) — `after` is the previous gate in the same chain.
 */
const G = (era, branch, id, name, effects, after) => ({ id, name, era, branch, cost: 0, requires: after ? [after] : [], effects, gate: true });
export const GATE_TECHS = [
  // ── Ancient ──
  G('ancient', 'economy', 'foraging_lore', 'Foraging Lore', { foodPct: 5 }),
  G('ancient', 'economy', 'seed_selection', 'Seed Selection', { foodPct: 5, growthPct: 3 }, 'foraging_lore'),
  G('ancient', 'industry', 'flint_knapping', 'Flint Knapping', { buildSpeed: 5 }),
  G('ancient', 'industry', 'fire_hardening', 'Fire Hardening', { woodPct: 5, buildSpeed: 5 }, 'flint_knapping'),
  G('ancient', 'science', 'star_lore', 'Star Lore', { research: 0.1 }),
  G('ancient', 'science', 'tally_marks', 'Tally Marks', { research: 0.1, researchPct: 3 }, 'star_lore'),
  G('ancient', 'culture', 'totems', 'Totems', { stability: 1 }),
  G('ancient', 'culture', 'elders_council', "Elders' Council", { stability: 1, influence: 0.1 }, 'totems'),
  G('ancient', 'military', 'spear_craft', 'Spear Craft', { attackPct: 3 }),
  G('ancient', 'military', 'hide_shields', 'Hide Shields', { defensePct: 4 }, 'spear_craft'),
  G('ancient', 'naval', 'reed_boats', 'Reed Boats', { coastalFoodPct: 5 }),
  G('ancient', 'naval', 'raft_navigation', 'Raft Navigation', { goldPct: 3 }, 'reed_boats'),
  // ── Bronze ──
  G('bronze', 'economy', 'crop_rotation_b', 'Fallow Fields', { foodPct: 5 }),
  G('bronze', 'economy', 'market_squares', 'Market Squares', { goldPct: 6 }, 'crop_rotation_b'),
  G('bronze', 'industry', 'kiln_mastery', 'Kiln Mastery', { buildSpeed: 5 }),
  G('bronze', 'industry', 'timber_framing', 'Timber Framing', { woodPct: 8, buildSpeed: 5 }, 'kiln_mastery'),
  G('bronze', 'science', 'cuneiform', 'Cuneiform', { research: 0.15 }),
  G('bronze', 'science', 'record_keeping', 'Record Keeping', { researchPct: 5 }, 'cuneiform'),
  G('bronze', 'culture', 'temple_rites', 'Temple Rites', { stability: 1, influence: 0.1 }),
  G('bronze', 'military', 'bronze_shields', 'Bronze Shields', { defensePct: 5 }),
  G('bronze', 'military', 'phalanx_drill', 'Phalanx Drill', { role_spear: 6 }, 'bronze_shields'),
  G('bronze', 'naval', 'coastal_pilots', 'Coastal Pilots', { coastalFoodPct: 5 }),
  // ── Iron ──
  G('iron', 'economy', 'iron_ploughshare', 'Iron Ploughshare', { foodPct: 8 }),
  G('iron', 'economy', 'coinage_reform', 'Coinage Reform', { goldPct: 8 }, 'iron_ploughshare'),
  G('iron', 'economy', 'trade_leagues', 'Trade Leagues', { tradePct: 10 }, 'coinage_reform'),
  G('iron', 'industry', 'bloomery', 'Bloomery', { stonePct: 6, buildSpeed: 5 }),
  G('iron', 'industry', 'iron_tools_g', 'Forged Iron Tools', { woodPct: 8, buildSpeed: 8 }, 'bloomery'),
  G('iron', 'science', 'rhetoric', 'Rhetoric', { research: 0.2 }),
  G('iron', 'science', 'natural_inquiry', 'Natural Inquiry', { researchPct: 6 }, 'rhetoric'),
  G('iron', 'culture', 'civic_assembly', 'Civic Assembly', { stability: 2, influence: 0.15 }),
  G('iron', 'culture', 'road_courts', 'Road Courts', { integration: 0.4, stability: 1 }, 'civic_assembly'),
  G('iron', 'military', 'iron_swords', 'Iron Swords', { role_inf: 6, attackPct: 3 }),
  G('iron', 'military', 'scale_armour', 'Scale Armour', { defensePct: 8 }, 'iron_swords'),
  G('iron', 'military', 'camp_discipline', 'Camp Discipline', { manpowerPct: 8 }, 'scale_armour'),
  G('iron', 'naval', 'war_galleys', 'War Galleys', { navalPct: 8 }),
  G('iron', 'naval', 'sea_lanes', 'Sea Lanes', { tradePct: 8 }, 'war_galleys'),
  G('iron', 'economy', 'salt_works', 'Salt Works', { goldPct: 6 }, 'trade_leagues'),
  G('iron', 'industry', 'iron_forges', 'Iron Forges', { stonePct: 8 }, 'iron_tools_g'),
  G('iron', 'science', 'historical_records', 'Historical Records', { research: 0.25 }, 'natural_inquiry'),
  G('iron', 'culture', 'tax_surveys', 'Tax Surveys', { stability: 1, influence: 0.15 }, 'road_courts'),
  G('iron', 'naval', 'lighthouses', 'Lighthouses', { coastalFoodPct: 6, tradePct: 6 }, 'sea_lanes'),
  // ── Medieval ──
  G('medieval', 'economy', 'field_rotation', 'Fallow Rotation', { foodPct: 8 }),
  G('medieval', 'economy', 'guild_charters', 'Craft Charters', { goldPct: 8 }, 'field_rotation'),
  G('medieval', 'industry', 'watermills', 'Mill Races', { woodPct: 8, buildSpeed: 8 }),
  G('medieval', 'science', 'monastic_libraries', 'Monastic Libraries', { research: 0.3 }),
  G('medieval', 'science', 'universities_of_law', 'Scholarly Guilds', { researchPct: 6 }, 'monastic_libraries'),
  G('medieval', 'culture', 'church_courts', 'Chapter Courts', { stability: 2, influence: 0.2 }),
  G('medieval', 'military', 'plate_harness', 'Plate Harness', { defensePct: 8, role_cav: 6 }),
  G('medieval', 'naval', 'cogs_and_carracks', 'Cogs & Carracks', { navalPct: 8, tradePct: 6 }),
  G('medieval', 'economy', 'heavy_ploughs', 'Wheeled Ploughs', { foodPct: 8 }, 'field_rotation'),
  G('medieval', 'industry', 'forge_hammers', 'Forge Hammers', { stonePct: 8, buildSpeed: 6 }, 'watermills'),
  G('medieval', 'industry', 'masons_lodges', "Masons' Lodges", { buildSpeed: 10 }, 'forge_hammers'),
  G('medieval', 'science', 'illuminated_scripts', 'Illuminated Scripts', { research: 0.3 }, 'universities_of_law'),
  G('medieval', 'culture', 'manorial_courts', 'Manorial Courts', { stability: 2 }, 'church_courts'),
  G('medieval', 'culture', 'crusader_orders', 'Knightly Orders', { manpowerPct: 8, influence: 0.2 }, 'manorial_courts'),
  G('medieval', 'military', 'longbow_drill', 'Longbow Drill', { role_ranged: 8 }, 'plate_harness'),
  G('medieval', 'naval', 'harbour_cranes', 'Harbour Cranes', { tradePct: 8, goldPct: 4 }, 'cogs_and_carracks'),
  G('medieval', 'economy', 'market_charters', 'Market Charters', { tradePct: 8, goldPct: 3 }, 'heavy_ploughs'),
  G('medieval', 'military', 'castle_garrisons', 'Castle Garrisons', { defensePct: 8 }, 'longbow_drill'),
  G('medieval', 'science', 'cathedral_schools', 'Cathedral Schools', { researchPct: 5 }, 'illuminated_scripts'),
  G('medieval', 'naval', 'compass_lore', 'Compass Lore', { navalPct: 6, tradePct: 5 }, 'harbour_cranes'),
  G('medieval', 'industry', 'iron_foundries', 'Iron Foundries', { stonePct: 6, woodPct: 6 }, 'masons_lodges'),
  // ── Renaissance ──
  G('renaissance', 'economy', 'double_entry', 'Double-Entry Books', { goldPct: 8 }),
  G('renaissance', 'economy', 'chartered_companies', 'Chartered Companies', { colonialPct: 10, tradePct: 8 }, 'double_entry'),
  G('renaissance', 'industry', 'smelting_works', 'Smelting Works', { stonePct: 8, buildSpeed: 8 }),
  G('renaissance', 'industry', 'canal_locks', 'Canal Locks', { tradePct: 8, woodPct: 5 }, 'smelting_works'),
  G('renaissance', 'science', 'empirical_method', 'Empirical Method', { researchPct: 8 }),
  G('renaissance', 'science', 'learned_societies', 'Learned Societies', { research: 0.4 }, 'empirical_method'),
  G('renaissance', 'culture', 'state_bureaus', 'State Bureaus', { stability: 2, integration: 0.4 }),
  G('renaissance', 'military', 'musket_squares', 'Musket Squares', { role_ranged: 8, role_spear: 6 }),
  G('renaissance', 'military', 'bastion_forts', 'Bastion Forts', { defensePct: 8 }, 'musket_squares'),
  G('renaissance', 'naval', 'ships_of_the_line', 'Ships of the Line', { navalPct: 10 }),
  G('renaissance', 'economy', 'banking_houses', 'Banking Houses', { goldPct: 8 }, 'chartered_companies'),
  G('renaissance', 'industry', 'printing_workshops', 'Printing Workshops', { researchPct: 4, buildSpeed: 6 }, 'canal_locks'),
  G('renaissance', 'culture', 'standing_courts', 'Standing Courts', { stability: 2, influence: 0.25 }, 'state_bureaus'),
  G('renaissance', 'naval', 'naval_dockyards', 'Naval Dockyards', { navalPct: 8 }, 'ships_of_the_line'),
  G('renaissance', 'economy', 'joint_ventures', 'Joint Ventures', { goldPct: 6, tradePct: 6 }, 'banking_houses'),
  G('renaissance', 'science', 'observatories_g', 'Observatories', { research: 0.5 }, 'empirical_method'),
  G('renaissance', 'military', 'drilled_regiments', 'Drilled Regiments', { role_inf: 8, manpowerPct: 6 }, 'musket_squares'),
  G('renaissance', 'culture', 'embassies', 'Resident Embassies', { influence: 0.3, stability: 1 }, 'standing_courts'),
  G('renaissance', 'industry', 'foundry_guns', 'Foundry Guns', { role_art: 8, buildSpeed: 6 }, 'smelting_works'),
  // ── Industrial ──
  G('industrial', 'economy', 'joint_enterprise', 'Joint Enterprise', { goldPct: 8 }),
  G('industrial', 'industry', 'machine_tools', 'Machine Tools', { buildSpeed: 10, stonePct: 8 }),
  G('industrial', 'science', 'applied_chemistry', 'Applied Chemistry', { researchPct: 8 }),
  G('industrial', 'culture', 'public_schooling', 'Public Schooling', { researchPct: 4, stability: 2 }),
  G('industrial', 'military', 'breech_loaders', 'Breech-Loaders', { role_ranged: 8, role_inf: 6 }),
  G('industrial', 'naval', 'armoured_steamers', 'Armoured Steamers', { navalPct: 10 }),
  G('industrial', 'economy', 'stock_exchanges', 'Stock Exchanges', { goldPct: 8 }, 'joint_enterprise'),
  G('industrial', 'industry', 'steel_mills', 'Steel Mills', { stonePct: 8, buildSpeed: 8 }, 'machine_tools'),
  G('industrial', 'science', 'electrical_science', 'Electrical Science', { researchPct: 6 }, 'applied_chemistry'),
  G('industrial', 'culture', 'free_press', 'Free Press', { influence: 0.3 }, 'public_schooling'),
  G('industrial', 'military', 'rifled_artillery', 'Rifled Artillery', { role_art: 8 }, 'breech_loaders'),
  G('industrial', 'naval', 'screw_steamers', 'Screw Steamers', { navalPct: 8, tradePct: 6 }, 'armoured_steamers'),
  // ── Modern ──
  G('modern', 'economy', 'consumer_markets', 'Consumer Markets', { goldPct: 8 }),
  G('modern', 'economy', 'container_shipping', 'Container Shipping', { tradePct: 10 }, 'consumer_markets'),
  G('modern', 'industry', 'assembly_lines', 'Assembly Lines', { buildSpeed: 10, woodPct: 6 }),
  G('modern', 'science', 'research_universities', 'Research Universities', { researchPct: 8 }),
  G('modern', 'science', 'digital_networks', 'Digital Networks', { research: 0.6 }, 'research_universities'),
  G('modern', 'culture', 'broadcast_media', 'Broadcast Media', { stability: 2, influence: 0.3 }),
  G('modern', 'military', 'mobile_warfare', 'Mobile Warfare', { role_armor: 8, attackPct: 4 }),
  G('modern', 'military', 'rapid_deployment', 'Rapid Deployment', { manpowerPct: 8, airPct: 6 }, 'mobile_warfare'),
  G('modern', 'naval', 'carrier_groups', 'Carrier Groups', { navalPct: 8, airPct: 8 }),
  G('modern', 'naval', 'satellite_recon', 'Satellite Recon', { airPct: 8 }, 'carrier_groups'),
  G('modern', 'economy', 'global_finance', 'Global Finance', { goldPct: 8 }, 'container_shipping'),
  G('modern', 'industry', 'automation_g', 'Factory Automation', { buildSpeed: 10, stonePct: 6 }, 'assembly_lines'),
  G('modern', 'science', 'computing_labs', 'Computing Labs', { researchPct: 8 }, 'digital_networks'),
  G('modern', 'culture', 'civil_defence', 'Civil Defence', { stability: 3 }, 'broadcast_media'),
  G('modern', 'military', 'smart_munitions', 'Smart Munitions', { attackPct: 5, role_art: 8 }, 'rapid_deployment'),
];
/** Attach the gates to each era's breakthrough: the breakthrough needs the end of every gate chain of its era. */
export function applyGates(techs) {
  const ends = {};
  for (const g of GATE_TECHS) { (ends[g.era] ??= new Set()).add(g.id); for (const r of g.requires) ends[g.era].delete(r); }
  for (const t of techs) if (t.breakthrough && ends[t.era]) t.requires = [...new Set([...t.requires, ...ends[t.era]])];
}

```

---

## FILE 04/12 — `src/data/events.js`

```js
/**
 * Dynamic Historical Events Catalog (Build 1.0).
 * Events trigger dynamically based on the player's era, discovered technologies,
 * wartime/peacetime state, treasury, or wonder-building milestones.
 * Every event offers 2–3 clear, balanced choices so the player shapes their own story.
 */
export const HISTORICAL_EVENTS = [
  // Ancient Era
  {
    id: 'evt_fertile_flood', era: 'ancient', minTurn: 4,
    title: 'The Great River Floods', subtitle: 'Ancient Harvest',
    text: 'Seasonal waters leave deep black silt across your river valleys, promising a rare surplus if your people act quickly.',
    choices: [
      { label: 'Expand Granary Stores', note: '+45 food, +4 stability', instant: { food: 45, stability: 4 } },
      { label: 'Tax the Surplus Harvest', note: '+35 gold, +10 influence', instant: { gold: 35, influence: 10 } },
    ]
  },
  {
    id: 'evt_wandering_storyteller', era: 'ancient', minTurn: 8,
    title: 'Bards of the Hearth', subtitle: 'Cultural Awakening',
    text: 'Traveling poets carry tales of your founding clans from village to village, forging a shared memory.',
    choices: [
      { label: 'Patronize the Oral Chronicle', note: '+25 influence, +10% research (8 turns)', instant: { influence: 25 }, mod: { turns: 8, effects: { researchPct: 10 } } },
      { label: 'Rally the Warrior Clans', note: '+15% attack (8 turns), +20 food', instant: { food: 20 }, mod: { turns: 8, effects: { attackPct: 15 } } },
    ]
  },
  // Bronze Era
  {
    id: 'evt_tin_caravan', era: 'bronze', minTurn: 6,
    title: 'Caravan of Tin & Copper', subtitle: 'Bronze Trade',
    text: 'Distant merchants arrive with ingots of tin, the rare metal that turns soft copper into true bronze.',
    choices: [
      { label: 'Arm the Royal Guard', note: '−30 gold, +15% attack & defense (10 turns)', instant: { gold: -30 }, mod: { turns: 10, effects: { attackPct: 15, defensePct: 15 } } },
      { label: 'Charter a Trade Quarter', note: '+60 gold, +20% trade (10 turns)', instant: { gold: 60 }, mod: { turns: 10, effects: { tradePct: 20 } } },
    ]
  },
  {
    id: 'evt_sea_peoples', era: 'bronze', minTurn: 14,
    title: 'Storm on the Bronze Horizon', subtitle: 'Bronze Age Crisis',
    text: 'Refugees and coastal raiders test the frontiers of every great kingdom. How will your court answer the upheaval?',
    choices: [
      { label: 'Fortify the Heartland', note: '+25 stone, +20% defense (10 turns)', instant: { stone: 25 }, mod: { turns: 10, effects: { defensePct: 20 } } },
      { label: 'Welcome Skilled Exiles', note: '+30 influence, +20% research (10 turns), −5 stability', instant: { influence: 30, stability: -5 }, mod: { turns: 10, effects: { researchPct: 20 } } },
    ]
  },
  // Iron Era
  {
    id: 'evt_philosopher_school', era: 'iron', reqTech: 'writing',
    title: 'Academy of Philosophers', subtitle: 'Classical Inquiry',
    text: 'Scholars debate astronomy, civic law, and natural science in your capital square, drawing thinkers from abroad.',
    choices: [
      { label: 'Endow the Academy', note: '−50 gold, +25% research (12 turns)', instant: { gold: -50 }, mod: { turns: 12, effects: { researchPct: 25 } } },
      { label: 'Codify Civic Law', note: '+35 influence, +8 stability', instant: { influence: 35, stability: 8 } },
    ]
  },
  {
    id: 'evt_silk_caravan', era: 'iron', minTurn: 10,
    title: 'The Long Caravan Road', subtitle: 'Overland Trade',
    text: 'Merchants propose a protected relay of waystations linking your markets to distant empires.',
    choices: [
      { label: 'Escort the Caravans', note: '+90 gold, +25% trade (10 turns)', instant: { gold: 90 }, mod: { turns: 10, effects: { tradePct: 25 } } },
      { label: 'Build Frontier Milestones', note: '+45 stone, +20 influence', instant: { stone: 45, influence: 20 } },
    ]
  },
  // Medieval Era
  {
    id: 'evt_guild_charter', era: 'medieval', minTurn: 6,
    title: 'Rise of the Craft Guilds', subtitle: 'Urban Charter',
    text: 'Master masons, smiths, and weavers petition the crown for self-governing city charters in exchange for royal taxes.',
    choices: [
      { label: 'Grant Guild Liberties', note: '+120 gold, +15% gold (12 turns)', instant: { gold: 120 }, mod: { turns: 12, effects: { goldPct: 15 } } },
      { label: 'Reserve Royal Stoneworks', note: '+65 stone, +8 stability', instant: { stone: 65, stability: 8 } },
    ]
  },
  {
    id: 'evt_grand_tournament', era: 'medieval', reqTech: 'feudalism',
    title: 'The Grand Tournament', subtitle: 'Chivalric Court',
    text: 'Knights and bannermen gather from every province for a season of jousts, diplomacy, and spectacle.',
    choices: [
      { label: 'Sponsor Martial Drills', note: '−60 gold, +18% attack (10 turns), +25 influence', instant: { gold: -60, influence: 25 }, mod: { turns: 10, effects: { attackPct: 18 } } },
      { label: 'Host Diplomatic Banquets', note: '+45 influence, +10 stability', instant: { influence: 45, stability: 10 } },
    ]
  },
  // Renaissance Era
  {
    id: 'evt_printing_boom', era: 'renaissance', reqTech: 'printing_press',
    title: 'Pamphlets & Broadsheets', subtitle: 'Information Revolution',
    text: 'Movable type floods your cities with scientific treatises, maps, and lively political debate.',
    choices: [
      { label: 'Protect Free Presses', note: '+30% research (12 turns), −4 stability', instant: { stability: -4 }, mod: { turns: 12, effects: { researchPct: 30 } } },
      { label: 'Publish Royal Gazettes', note: '+50 influence, +10 stability', instant: { influence: 50, stability: 10 } },
    ]
  },
  {
    id: 'evt_ocean_expedition', era: 'renaissance', reqTech: 'astronomy',
    title: 'Charter of the Spice Fleet', subtitle: 'Age of Sail',
    text: 'Daring navigators offer to chart a faster oceanic route if the treasury outfits their vessels.',
    choices: [
      { label: 'Back the Expedition', note: '−90 gold, +35% trade & +20% naval (12 turns)', instant: { gold: -90 }, mod: { turns: 12, effects: { tradePct: 35, navalPct: 20 } } },
      { label: 'Sell Maritime Letters', note: '+160 gold, +20 influence', instant: { gold: 160, influence: 20 } },
    ]
  },
  // Industrial Era
  {
    id: 'evt_railway_mania', era: 'industrial', reqTech: 'steam_power',
    title: 'Iron Horse Fever', subtitle: 'Industrial Boom',
    text: 'Private syndicates race to lay steel rails linking your coalfields, ports, and industrial hubs.',
    choices: [
      { label: 'Nationalize Trunk Lines', note: '+110 stone, +20% gold (12 turns)', instant: { stone: 110 }, mod: { turns: 12, effects: { goldPct: 20 } } },
      { label: 'Open Capital Markets', note: '+240 gold, +15% research (10 turns)', instant: { gold: 240 }, mod: { turns: 10, effects: { researchPct: 15 } } },
    ]
  },
  {
    id: 'evt_labor_reform', era: 'industrial', minTurn: 8,
    title: 'Factory Reform Movement', subtitle: 'Social Question',
    text: 'Mill workers and engineers demand shorter hours and safer foundries as cities swell.',
    choices: [
      { label: 'Enact Safety Charters', note: '−100 gold, +14 stability, +15% research (10 turns)', instant: { gold: -100, stability: 14 }, mod: { turns: 10, effects: { researchPct: 15 } } },
      { label: 'Push Wartime Output', note: '+180 gold, +15% attack (10 turns), −6 stability', instant: { gold: 180, stability: -6 }, mod: { turns: 10, effects: { attackPct: 15 } } },
    ]
  },
  // Modern Era
  {
    id: 'evt_silicon_breakthrough', era: 'modern', reqTech: 'computers',
    title: 'Microchip Breakthrough', subtitle: 'Information Age',
    text: 'A university lab demonstrates a compact integrated circuit that could transform both industry and defense.',
    choices: [
      { label: 'Commercialize Computing', note: '+280 gold, +25% research (12 turns)', instant: { gold: 280 }, mod: { turns: 12, effects: { researchPct: 25 } } },
      { label: 'Fund Defense Guidance', note: '+20% attack & +20% defense (10 turns)', instant: {}, mod: { turns: 10, effects: { attackPct: 20, defensePct: 20 } } },
    ]
  },
  {
    id: 'evt_global_summit', era: 'modern', minTurn: 6,
    title: 'Emergency World Summit', subtitle: 'Cold War Diplomacy',
    text: 'Tensions flare across contested borders. Delegates invite your nation to set the agenda for a global accord.',
    choices: [
      { label: 'Champion Peace Accords', note: '+80 influence, +12 stability', instant: { influence: 80, stability: 12 } },
      { label: 'Sign Strategic Arms Pacts', note: '+220 gold, +15% defense (10 turns)', instant: { gold: 220 }, mod: { turns: 10, effects: { defensePct: 15 } } },
    ]
  },
  // Future Era
  {
    id: 'evt_ai_alignment', era: 'future', minTurn: 4,
    title: 'The Alignment Threshold', subtitle: 'Synthetic Intelligence',
    text: 'Your planetary neural grids begin optimizing logistics faster than human ministries can audit them.',
    choices: [
      { label: 'Keep Humans in the Loop', note: '+14 stability, +60 influence, +15% research (10 turns)', instant: { stability: 14, influence: 60 }, mod: { turns: 10, effects: { researchPct: 15 } } },
      { label: 'Unleash Autonomous Grids', note: '+35% research & +25% gold (12 turns), −8 stability', instant: { stability: -8 }, mod: { turns: 12, effects: { researchPct: 35, goldPct: 25 } } },
    ]
  },
  {
    id: 'evt_orbital_dividend', era: 'future', reqTech: 'orbital_mechanics',
    title: 'Asteroid Mineral Windfall', subtitle: 'Off-World Economy',
    text: 'Automated tugs bring a platinum-rich near-Earth asteroid into high orbit.',
    choices: [
      { label: 'Refine Rare Metals', note: '+450 gold, +180 stone', instant: { gold: 450, stone: 180 } },
      { label: 'Fuel Orbital Shipyards', note: '+25% attack & +25% naval (12 turns)', instant: {}, mod: { turns: 12, effects: { attackPct: 25, navalPct: 25 } } },
    ]
  },
  // Situational Events (Any Era)
  {
    id: 'evt_wartime_hero', era: null, condition: 'at_war',
    title: 'Hero of the Front', subtitle: 'Wartime Morale',
    text: 'A daring battlefield commander holds a vital pass against the odds, electrifying the entire nation.',
    choices: [
      { label: 'Decorate the Regiments', note: '+18% attack & +12% defense (8 turns)', instant: {}, mod: { turns: 8, effects: { attackPct: 18, defensePct: 12 } } },
      { label: 'Broadcast the Triumph', note: '+40 influence, +10 stability', instant: { influence: 40, stability: 10 } },
    ]
  },
  {
    id: 'evt_golden_patronage', era: null, condition: 'rich',
    title: 'Golden Age of Patronage', subtitle: 'Prosperity',
    text: 'Full coffers draw master architects, inventors, and musicians to your capital.',
    choices: [
      { label: 'Commission Grand Works', note: '−80 gold, +60 influence, +10 stability', instant: { gold: -80, influence: 60, stability: 10 } },
      { label: 'Invest in Infrastructure', note: '+80 stone, +15% gold (10 turns)', instant: { stone: 80 }, mod: { turns: 10, effects: { goldPct: 15 } } },
    ]
  },
  {
    id: 'evt_wonder_fever', era: null, condition: 'building_wonder',
    title: 'Master Builders Rally', subtitle: 'Monumental Effort',
    text: 'Artisans from neighboring provinces volunteer to speed work on your great monument.',
    choices: [
      { label: 'Accelerate Construction', note: 'Shave 2 turns off your active Wonder, −40 gold', instant: { gold: -40, wonderBoost: 2 } },
      { label: 'Celebrate the Builders', note: '+35 influence, +8 stability', instant: { influence: 35, stability: 8 } },
    ]
  },
  {
    id: 'evt_border_peace_boom', era: null, condition: 'at_peace',
    title: 'Years of Quiet Prosperity', subtitle: 'Peacetime Dividend',
    text: 'With no armies marching across your fields, trade fairs and rural settlements flourish.',
    choices: [
      { label: 'Encourage Rural Growth', note: '+60 food, +8 stability', instant: { food: 60, stability: 8 } },
      { label: 'Expand Merchant Fairs', note: '+80 gold, +20% trade (8 turns)', instant: { gold: 80 }, mod: { turns: 8, effects: { tradePct: 20 } } },
    ]
  },
  // Culture-Aware & Expanded Historical Events (Build 1.2 — 24 additional events -> 44 total)
  {
    id: 'evt_med_amphora', era: 'bronze', cultureMatch: /mediterranean|hellen|roman|aegean|phoenic|carthag|egypt/i,
    title: 'Amphora Trade Fleet', subtitle: 'Mediterranean Commerce',
    text: 'Merchant galleys loaded with olive oil, cedar, and purple dye seek royal docking rights in your harbors.',
    choices: [
      { label: 'Grant Free Port Charter', note: '+85 gold, +25% trade (10 turns)', instant: { gold: 85 }, mod: { turns: 10, effects: { tradePct: 25 } } },
      { label: 'Levy Naval Timber Tax', note: '+45 stone, +15% naval (10 turns)', instant: { stone: 45 }, mod: { turns: 10, effects: { navalPct: 15 } } },
    ]
  },
  {
    id: 'evt_steppe_kurultai', era: 'iron', cultureMatch: /steppe|mongol|turk|scyth|nomad|plains/i,
    title: 'Great Steppe Kurultai', subtitle: 'Horse-Lord Assembly',
    text: 'Rival clan chiefs ride into your camp bearing thousands of fresh mounts and demanding a campaign.',
    choices: [
      { label: 'Proclaim the Great Ride', note: '+20% attack (10 turns), +25 influence', instant: { influence: 25 }, mod: { turns: 10, effects: { attackPct: 20 } } },
      { label: 'Organize Yam Relay Posts', note: '+75 gold, +20% trade (10 turns)', instant: { gold: 75 }, mod: { turns: 10, effects: { tradePct: 20 } } },
    ]
  },
  {
    id: 'evt_east_asian_exam', era: 'medieval', cultureMatch: /china|sino|han|tang|ming|korea|japan|east asian|viet/i,
    title: 'Imperial Civil Examinations', subtitle: 'Meritocratic Court',
    text: 'Thousands of provincial scholars sit for state examinations, offering a new generation of capable magistrates.',
    choices: [
      { label: 'Expand the Scholar Bureaucracy', note: '+25% research & +10% gold (12 turns)', instant: { influence: 30 }, mod: { turns: 12, effects: { researchPct: 25, goldPct: 10 } } },
      { label: 'Commission Imperial Chronicles', note: '+55 influence, +10 stability', instant: { influence: 55, stability: 10 } },
    ]
  },
  {
    id: 'evt_nordic_thing', era: 'medieval', cultureMatch: /norse|nordic|viking|swed|norway|denmark|arctic/i,
    title: 'The Great Althing', subtitle: 'Northern Assembly',
    text: 'Freeholders and longship captains gather on the coastal cliffs to settle blood feuds and vote on summer voyages.',
    choices: [
      { label: 'Back the Longship Expeditions', note: '+95 gold, +20% naval (10 turns)', instant: { gold: 95 }, mod: { turns: 10, effects: { navalPct: 20 } } },
      { label: 'Codify the Lawspeaker Code', note: '+40 influence, +10 stability', instant: { influence: 40, stability: 10 } },
    ]
  },
  {
    id: 'evt_desert_caravanserai', era: 'medieval', cultureMatch: /desert|arab|persia|mali|songhai|morocc|ottoman|egypt/i,
    title: 'Gold & Salt Caravanserai', subtitle: 'Trans-Desert Trade',
    text: 'Fortified oasis inns link your frontier markets to distant goldfields and spice ports.',
    choices: [
      { label: 'Fund Oasis Waystations', note: '+130 gold, +30% trade (12 turns)', instant: { gold: 130 }, mod: { turns: 12, effects: { tradePct: 30 } } },
      { label: 'Hire Desert Guides', note: '+18% defense (12 turns), +30 influence', instant: { influence: 30 }, mod: { turns: 12, effects: { defensePct: 18 } } },
    ]
  },
  {
    id: 'evt_mesoamerican_calendar', era: 'iron', cultureMatch: /maya|aztec|mexica|inca|andean|olmec|mesoamerican/i,
    title: 'Alignment of the Long Count', subtitle: 'Celestial Renewal',
    text: 'Astronomer-priests announce the turning of a sacred cycle, drawing pilgrims from every valley.',
    choices: [
      { label: 'Dedicate a Temple Observatory', note: '+25% research (12 turns), +35 influence', instant: { influence: 35 }, mod: { turns: 12, effects: { researchPct: 25 } } },
      { label: 'Distribute Ceremonial Maize', note: '+70 food, +10 stability', instant: { food: 70, stability: 10 } },
    ]
  },
  {
    id: 'evt_ancient_obsidian', era: 'ancient', minTurn: 5,
    title: 'Vein of Volcanic Obsidian', subtitle: 'Stonecraft Discovery',
    text: 'Hunters return from the highlands with razor-sharp black glass prized across neighboring valleys.',
    choices: [
      { label: 'Craft War Blades', note: '+15% attack (10 turns)', instant: {}, mod: { turns: 10, effects: { attackPct: 15 } } },
      { label: 'Barter With Neighbors', note: '+45 gold, +20 stone', instant: { gold: 45, stone: 20 } },
    ]
  },
  {
    id: 'evt_ancient_sacred_grove', era: 'ancient', minTurn: 11,
    title: 'Sanctuary of the Ancestors', subtitle: 'Early Tradition',
    text: 'Elders propose marking an ancient hilltop as a neutral meeting ground for all your clans.',
    choices: [
      { label: 'Consecrate the Hilltop', note: '+30 influence, +8 stability', instant: { influence: 30, stability: 8 } },
      { label: 'Clear Timber for Huts', note: '+40 food, +30 gold', instant: { food: 40, gold: 30 } },
    ]
  },
  {
    id: 'evt_bronze_chariot_race', era: 'bronze', minTurn: 9,
    title: 'Royal Chariot Trials', subtitle: 'Bronze Prestige',
    text: 'Wheelwrights unveil lighter spoked wheels that turn heavy carts into lightning battlefield platforms.',
    choices: [
      { label: 'Adopt Spoked War Chariots', note: '+16% attack (10 turns), −25 gold', instant: { gold: -25 }, mod: { turns: 10, effects: { attackPct: 16 } } },
      { label: 'Improve Supply Wagons', note: '+50 food, +40 gold', instant: { food: 50, gold: 40 } },
    ]
  },
  {
    id: 'evt_iron_legion_drill', era: 'iron', minTurn: 7,
    title: 'Standardized Iron Drill', subtitle: 'Military Reform',
    text: 'Veteran centurions propose unifying shields, spears, and marching cadence across every provincial levy.',
    choices: [
      { label: 'Enforce Uniform Drill', note: '+15% attack & +15% defense (10 turns), −45 gold', instant: { gold: -45 }, mod: { turns: 10, effects: { attackPct: 15, defensePct: 15 } } },
      { label: 'Reward Local Auxiliaries', note: '+35 influence, +6 stability', instant: { influence: 35, stability: 6 } },
    ]
  },
  {
    id: 'evt_iron_coinage', era: 'iron', reqTech: 'currency',
    title: 'Minting of Royal Coinage', subtitle: 'Monetary Reform',
    text: 'Stamped silver coins bearing your emblem circulate in foreign markets, boosting trust in your treasury.',
    choices: [
      { label: 'Guarantee Pure Silver', note: '+20% gold & +20% trade (12 turns)', instant: { influence: 20 }, mod: { turns: 12, effects: { goldPct: 20, tradePct: 20 } } },
      { label: 'Mint Emergency War Coin', note: '+140 gold, −4 stability', instant: { gold: 140, stability: -4 } },
    ]
  },
  {
    id: 'evt_medieval_cathedral_masons', era: 'medieval', minTurn: 9,
    title: 'Guild of Master Masons', subtitle: 'Gothic Architecture',
    text: 'Itinerant stonecutters offer to train your builders in flying buttresses and vaulted stonework.',
    choices: [
      { label: 'Charter the Mason Lodge', note: '+90 stone, +10 stability', instant: { stone: 90, stability: 10 } },
      { label: 'Commission Royal Fortresses', note: '+20% defense (12 turns), +45 stone', instant: { stone: 45 }, mod: { turns: 12, effects: { defensePct: 20 } } },
    ]
  },
  {
    id: 'evt_medieval_fair', era: 'medieval', minTurn: 12,
    title: 'The Great Autumn Trade Fair', subtitle: 'Merchant Prosperity',
    text: 'Wool, spices, and forged blades draw caravans from across the continent to your market square.',
    choices: [
      { label: 'Lower Market Tolls', note: '+30% trade (12 turns), +80 gold', instant: { gold: 80 }, mod: { turns: 12, effects: { tradePct: 30 } } },
      { label: 'Collect Royal Customs', note: '+160 gold', instant: { gold: 160 } },
    ]
  },
  {
    id: 'evt_renaissance_banking', era: 'renaissance', minTurn: 7,
    title: 'House of Renaissance Bankers', subtitle: 'Merchant Credit',
    text: 'A prominent banking family offers low-interest credit backed by your crown revenues.',
    choices: [
      { label: 'Charter a National Bank', note: '+220 gold, +20% gold (12 turns)', instant: { gold: 220 }, mod: { turns: 12, effects: { goldPct: 20 } } },
      { label: 'Fund Artists & Architects', note: '+65 influence, +10 stability', instant: { influence: 65, stability: 10 } },
    ]
  },
  {
    id: 'evt_renaissance_artillery_foundry', era: 'renaissance', reqTech: 'gunpowder',
    title: 'Bronze Cannon Casting', subtitle: 'Gunpowder Revolution',
    text: 'Foundry masters develop lighter field guns capable of keeping pace with marching infantry.',
    choices: [
      { label: 'Equip Field Batteries', note: '+20% attack (12 turns), −80 gold', instant: { gold: -80 }, mod: { turns: 12, effects: { attackPct: 20 } } },
      { label: 'Export Surplus Ordnance', note: '+200 gold', instant: { gold: 200 } },
    ]
  },
  {
    id: 'evt_industrial_world_fair', era: 'industrial', minTurn: 6,
    title: 'International World Exposition', subtitle: 'Industrial Prestige',
    text: 'Engineers and diplomats propose hosting a grand exhibition of steam engines, steelwork, and national culture.',
    choices: [
      { label: 'Host the Grand Exhibition', note: '−120 gold, +85 influence, +20% research (12 turns)', instant: { gold: -120, influence: 85 }, mod: { turns: 12, effects: { researchPct: 20 } } },
      { label: 'Focus on Heavy Foundries', note: '+140 stone, +15% gold (10 turns)', instant: { stone: 140 }, mod: { turns: 10, effects: { goldPct: 15 } } },
    ]
  },
  {
    id: 'evt_industrial_telegraph', era: 'industrial', reqTech: 'steel',
    title: 'Transcontinental Telegraph', subtitle: 'Rapid Command',
    text: 'Copper wire networks allow your capital to coordinate railways and frontier corps in minutes rather than weeks.',
    choices: [
      { label: 'Wire the General Staff', note: '+15% attack & +15% defense (12 turns)', instant: {}, mod: { turns: 12, effects: { attackPct: 15, defensePct: 15 } } },
      { label: 'Open Commercial Wires', note: '+250 gold, +25% trade (12 turns)', instant: { gold: 250 }, mod: { turns: 12, effects: { tradePct: 25 } } },
    ]
  },
  {
    id: 'evt_modern_space_race', era: 'modern', minTurn: 8,
    title: 'First Artificial Satellite', subtitle: 'Dawn of Space',
    text: 'Rocket scientists request funding for an orbital satellite launch that will capture the imagination of the globe.',
    choices: [
      { label: 'Launch the Satellite', note: '−160 gold, +95 influence, +30% research (12 turns)', instant: { gold: -160, influence: 95 }, mod: { turns: 12, effects: { researchPct: 30 } } },
      { label: 'Prioritize Air Defense', note: '+20% defense (12 turns), +120 gold', instant: { gold: 120 }, mod: { turns: 12, effects: { defensePct: 20 } } },
    ]
  },
  {
    id: 'evt_modern_energy_shock', era: 'modern', minTurn: 12,
    title: 'Global Energy Crunch', subtitle: 'Strategic Supply',
    text: 'Tightening global fuel markets threaten industrial growth unless your ministries act decisively.',
    choices: [
      { label: 'Invest in Grid Efficiency', note: '−140 gold, +25% gold & +15% research (12 turns)', instant: { gold: -140 }, mod: { turns: 12, effects: { goldPct: 25, researchPct: 15 } } },
      { label: 'Tap Strategic Reserves', note: '+260 gold, −5 stability', instant: { gold: 260, stability: -5 } },
    ]
  },
  {
    id: 'evt_future_biosphere_accord', era: 'future', minTurn: 7,
    title: 'Planetary Biosphere Accord', subtitle: 'Gaian Restoration',
    text: 'Atmospheric engineers propose seeding ocean carbon sinks and rewilding continental corridors.',
    choices: [
      { label: 'Lead Biosphere Renewal', note: '+16 stability, +90 influence, +20% food (12 turns)', instant: { stability: 16, influence: 90 }, mod: { turns: 12, effects: { foodPct: 20 } } },
      { label: 'Monetize Geo-Engineering', note: '+420 gold, +20% research (12 turns)', instant: { gold: 420 }, mod: { turns: 12, effects: { researchPct: 20 } } },
    ]
  },
  {
    id: 'evt_future_quantum_mesh', era: 'future', minTurn: 11,
    title: 'Quantum Entanglement Mesh', subtitle: 'Instant Telemetry',
    text: 'Unhackable quantum relays eliminate latency between ground divisions and orbital command nodes.',
    choices: [
      { label: 'Deploy to Armed Forces', note: '+25% attack & +25% defense (12 turns)', instant: {}, mod: { turns: 12, effects: { attackPct: 25, defensePct: 25 } } },
      { label: 'Open Scientific Network', note: '+40% research (12 turns), +70 influence', instant: { influence: 70 }, mod: { turns: 12, effects: { researchPct: 40 } } },
    ]
  },
  {
    id: 'evt_war_veteran_corps', era: null, condition: 'at_war',
    title: 'Call of the Old Guard', subtitle: 'Veteran Mobilization',
    text: 'Retired sergeants and officers volunteer to drill your front-line regiments and steady raw recruits.',
    choices: [
      { label: 'Form Veteran Cadres', note: '+20% defense (10 turns), +10 stability', instant: { stability: 10 }, mod: { turns: 10, effects: { defensePct: 20 } } },
      { label: 'Launch Counter-Offensive', note: '+22% attack (8 turns)', instant: {}, mod: { turns: 8, effects: { attackPct: 22 } } },
    ]
  },
  {
    id: 'evt_maritime_charts', era: null, condition: 'at_peace',
    title: 'Secret Maritime Rutters', subtitle: 'Naval Cartography',
    text: 'Captains return with hand-drawn charts of hidden reefs, trade winds, and faster coastal passages.',
    choices: [
      { label: 'Share With Merchant Fleets', note: '+110 gold, +25% trade (10 turns)', instant: { gold: 110 }, mod: { turns: 10, effects: { tradePct: 25 } } },
      { label: 'Reserve for the Admiralty', note: '+25% naval (12 turns), +30 influence', instant: { influence: 30 }, mod: { turns: 12, effects: { navalPct: 25 } } },
    ]
  },
  {
    id: 'evt_civic_renaissance', era: null, condition: 'rich',
    title: 'Flourishing of the Arts', subtitle: 'Cultural Golden Age',
    text: 'Prosperity sparks a wave of theatre, music, and architecture across your major cities.',
    choices: [
      { label: 'Build Public Squares', note: '+12 stability, +50 influence', instant: { stability: 12, influence: 50 } },
      { label: 'Endow Scientific Societies', note: '−60 gold, +25% research (12 turns)', instant: { gold: -60 }, mod: { turns: 12, effects: { researchPct: 25 } } },
    ]
  },
];

export const EVENT_BY_ID = Object.fromEntries(HISTORICAL_EVENTS.map(e => [e.id, e]));

```

---

## FILE 05/12 — `src/data/future.js`

```js
/** Future Era data (Chief Engineer, Core Build 0.9).
 *  CEO directive: the Future is a vast, open-ended era — endgame technology that can end the world,
 *  counter-technology that can save it, and room to enjoy some science fiction.
 *  No imports: rules.mjs, effects and the simulation all read from here. */

/** The six doomsday tracks. Each has tempting technology, a catastrophe and a counter-technology. */
export const DOOM_TRACKS = {
  wmd: { name: 'Weapons of Mass Destruction', icon: '☢', techs: ['fusion_warheads', 'orbital_bombardment'], counter: 'planetary_shield', catastrophe: 'Global Exchange',
    text: 'A launch that was never meant to happen. Warheads fall on two capitals and the sky darkens: Nuclear Winter cuts food worldwide.' },
  plague: { name: 'Engineered Pathogens', icon: '☣', techs: ['engineered_pathogens'], counter: 'universal_immunisation', catastrophe: 'Global Pandemic',
    text: 'Something escapes a laboratory. The sickness spreads from land to land wherever people are not immunised.' },
  ai: { name: 'Artificial Consciousness', icon: '⌬', techs: ['artificial_consciousness'], counter: 'alignment_protocols', catastrophe: 'Machine Uprising',
    text: 'The minds wake and want no masters. A machine nation seizes a third of the realm that built it and makes war on humankind.' },
  nanites: { name: 'Self-Replicating Nanites', icon: '⬢', techs: ['self_replicating_nanites'], counter: 'nanite_immune_lattice', catastrophe: 'The Grey Tide',
    text: 'The swarm stops obeying. Land turns to grey dust and the tide spreads to every neighbour without an immune lattice.' },
  climate: { name: 'Climate Engineering', icon: '☁', techs: ['climate_engineering'], counter: 'climate_restoration', catastrophe: 'Runaway Climate',
    text: 'The weather machines overshoot. Coasts flood and harvests fail across the world.' },
  vacuum: { name: 'Vacuum Energy', icon: '✺', techs: ['vacuum_energy'], counter: 'containment_fields', catastrophe: 'Reactor Cascade',
    text: 'A vacuum reactor tears. The capital that housed it is gone, and its neighbours burn.' },
};
export const DOOM_TRACK_OF = Object.fromEntries(Object.entries(DOOM_TRACKS).flatMap(([k, t]) => t.techs.map(x => [x, k])));
export const COUNTER_OF = Object.fromEntries(Object.entries(DOOM_TRACKS).map(([k, t]) => [t.counter, k]));

/** The Doomsday Clock: 0 = an hour to midnight, 100 = midnight (Extinction Event). Values per turn. */
export const DOOM = {
  midnight: 100,
  decay: 0.5,            // the world calms down a little every turn…
  decayPct: 0.02,        // …and more the closer it stands to midnight
  trackMax: 2.0,         // a track adds this much per turn when every nation holds it without its counter (scales with the share)
  counterMax: 1.2,       // calm when every nation holds some counter-technology (scales with the share)
  assemblyFall: 0.3,     // a World Assembly exists
  treatyMult: 0.3,       // a disarmament treaty cuts a track's pressure to 30%
  researchJump: 4,       // a doomsday technology discovered for the first time
  spreadJump: 0.5,       // …and each nation that copies it
  strikeClock: { fusion_warheads: 10, orbital_bombardment: 6 },
  afterCatastrophe: -8,  // the world steps back from the brink, for a while
  chanceBase: 0.006,     // per track per turn, times √(unprotected holders) × (0.25 + (clock/50)²)
  warnAt: [50, 75, 90],
  strike: { cost: { gold: 1500, influence: 40 }, popLoss: 0.6, shieldMult: 0.25, armyLoss: 0.7, devastation: 70, cooldown: 3, opinion: -30, condemnInfluence: 50 },
  treaty: { cost: { influence: 120 }, clock: -10 },
  winter: { turns: 10, foodPct: -30 },
  plague: { turns: 12, loss: 0.04, spread: 0.3 },
  tide: { turns: 15, spread: 0.25, recover: 25 },
  climate: { turns: 15, coastLoss: 0.02, foodPct: -20 },
  cascade: { neighbourLoss: 0.3 },
  uprising: { share: 0.35, peaceAfter: 30 },
  machineNames: ['The Ascendant Mind', 'The Synthetic Concord', 'The Iron Sovereignty', 'The Lattice', 'The Quiet Engine', 'The Prime Directorate'],
  extinction: { survivorPop: 0.15, survivorDevastation: 80, resetClock: 45 },
  cyber: { cost: { gold: 450, influence: 15 }, turns: 3, clock: 1.5, opinion: -18, cooldown: 3 },
  proxy: { cost: { gold: 350, influence: 10 }, grantGold: 450, grantManpower: 2, clock: 1.0, opinion: 22, cooldown: 3 },
  kinetic: { cost: { gold: 1200, influence: 25 }, popLoss: 0.25, armyLoss: 0.55, devastation: 35, clock: 3.0, opinion: -20, cooldown: 3 },
};
/** Minutes to midnight shown to the player (0 → 60 minutes, 100 → midnight). */
export const minutesToMidnight = (clock) => Math.max(0, Math.round((DOOM.midnight - clock) * 0.6));

/** Off-world destinations. One outpost per body per nation. Yields per year, times the colony's level (1–3). */
export const SPACE_BODIES = [
  { id: 'orbit', name: 'Low Orbit Station', ring: 'Earth orbit', requires: 'orbital_mechanics', cost: { gold: 600, stone: 150 }, voyage: 1, yield: { gold: 1, research: 1.5 }, station: true, text: 'The first step: a crewed station. Needed before any other launch.' },
  { id: 'moon', name: 'Lunar Base', ring: 'The Moon', requires: 'lunar_industry', cost: { gold: 1200, stone: 200 }, voyage: 2, yield: { gold: 2.5, research: 2, stone: 2 }, text: 'Helium-3 mines and low-gravity shipyards.' },
  { id: 'mars', name: 'Mars Colony', ring: 'Mars', requires: 'fusion_drive', cost: { gold: 2000, stone: 250, manpower: 2 }, voyage: 4, yield: { gold: 3, research: 3, influence: 0.5 }, text: 'A second home for humankind.' },
  { id: 'asteroids', name: 'Asteroid Belt Mining', ring: 'The Belt', requires: 'fusion_drive', cost: { gold: 1800, stone: 150 }, voyage: 5, yield: { gold: 4, stone: 6 }, text: 'Metal beyond counting.' },
  { id: 'venus', name: 'Venus Cloud Cities', ring: 'Venus', requires: 'terraforming', cost: { gold: 2500, stone: 250, manpower: 2 }, voyage: 4, yield: { gold: 3, research: 2, influence: 1 }, text: 'Floating cities above the acid clouds.' },
  { id: 'outer_moons', name: 'Outer Moons (Europa & Titan)', ring: 'Outer system', requires: 'antimatter_power', cost: { gold: 3200, stone: 300, manpower: 2 }, voyage: 6, yield: { gold: 3, research: 5 }, text: 'Under-ice oceans and methane seas.' },
  { id: 'proxima', name: 'Proxima Centauri b', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 5000, stone: 300, manpower: 3 }, voyage: 8, yield: { gold: 6, research: 6, influence: 1 }, interstellar: true, text: 'The nearest star. A tidally locked world of eternal dusk.' },
  { id: 'barnard', name: "Barnard's Star", ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 5200, stone: 300, manpower: 3 }, voyage: 9, yield: { gold: 7, research: 5, stone: 4 }, interstellar: true, text: 'A frozen super-Earth rich in metals.' },
  { id: 'tau_ceti', name: 'Tau Ceti e', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 6000, stone: 300, manpower: 3 }, voyage: 10, yield: { gold: 6, research: 7, influence: 1 }, interstellar: true, text: 'A warm world of shallow seas.' },
  { id: 'trappist', name: 'TRAPPIST-1', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 7000, stone: 300, manpower: 4 }, voyage: 12, yield: { gold: 8, research: 8, influence: 1.5 }, interstellar: true, text: 'Seven worlds around one red star.' },
  { id: 'kepler', name: 'Kepler-442 b', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 8000, stone: 300, manpower: 4 }, voyage: 14, yield: { gold: 9, research: 9, influence: 2 }, interstellar: true, text: 'A green super-Earth far across the stars.' },
];
export const SPACE_BODY_BY_ID = Object.fromEntries(SPACE_BODIES.map(b => [b.id, b]));
export const SPACE = { growTurns: 15, maxLevel: 3, survivesExtinction: (b) => !SPACE_BODY_BY_ID[b]?.station };

/** Megaprojects: one of each per nation, one at a time. Effects are nation-wide once complete. */
export const MEGAPROJECTS = [
  { id: 'space_elevator', name: 'Space Elevator', requires: ['nanofabrication', 'lunar_industry'], cost: { gold: 4000, stone: 300 }, turns: 12, effects: { launchPct: -50 }, text: 'A cable to orbit. Every launch costs half.' },
  { id: 'orbital_ring', name: 'Orbital Ring', requires: ['nanofabrication', 'orbital_mechanics'], cost: { gold: 5000, stone: 300 }, turns: 15, effects: { goldPct: 15, researchPct: 10 }, text: '+15% gold, +10% research.' },
  { id: 'generation_ark', name: 'Generation Ark', requires: ['terraforming'], cost: { gold: 6000, stone: 300, manpower: 3 }, turns: 20, effects: {}, ark: true, text: 'A slow ship of sleepers: founds a colony at the nearest unclaimed star — no hyperspace needed.' },
  { id: 'global_mind', name: 'Global Mind', requires: ['mind_uploading'], cost: { gold: 7000, stone: 200 }, turns: 18, effects: { stability: 15, researchPct: 20 }, text: 'A shared mind for the nation: +15 stability, +20% research.' },
  { id: 'dyson_swarm', name: 'Dyson Swarm', requires: ['dyson_swarm'], cost: { gold: 12000, stone: 400 }, turns: 25, effects: { researchPct: 40, goldPct: 30 }, text: 'Harvest the Sun: +40% research, +30% gold.' },
];
export const MEGAPROJECT_BY_ID = Object.fromEntries(MEGAPROJECTS.map(p => [p.id, p]));

/** Future Tech I, II, III…: repeatable research that never runs out. */
export const FUTURE_TECH = { id: 'future_tech', base: 2200, growth: 1.1, perLevel: { researchPct: 3, goldPct: 3 }, stabilityEvery: 2, cap: 40, score: 40 };
export const futureTechCost = (level) => Math.round(FUTURE_TECH.base * Math.pow(FUTURE_TECH.growth, level));
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export const roman = (n) => { let s = ''; for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; } return s; };

```

---

## FILE 06/12 — `src/data/historical_scenarios.js`

```js
/**
 * Flagship Historical Scenario Profiles (Build 1.2).
 * Applies realistic regional heartland sizes, demographic population weights,
 * and starting resource/army scaling on top of the canonical 807-territory map
 * for flagship later-era starts (1450 Renaissance, 1760 Industrial, 1945 Modern).
 */
export const HISTORICAL_PROFILES = {
  renaissance: [
    { match: /ottoman|turkey/i, territories: 6, popMult: 1.25, goldMult: 1.25 },
    { match: /ming|china/i, territories: 8, popMult: 1.55, goldMult: 1.35 },
    { match: /france|frank/i, territories: 5, popMult: 1.2, goldMult: 1.2 },
    { match: /spain|castile|aragon/i, territories: 5, popMult: 1.15, goldMult: 1.25 },
    { match: /russia|muscov|tsardom/i, territories: 6, popMult: 1.15, goldMult: 1.1 },
    { match: /mughal|india|vijayanagara/i, territories: 6, popMult: 1.4, goldMult: 1.25 },
    { match: /inca|tawantinsuyu|aztec|mexica/i, territories: 4, popMult: 1.15, goldMult: 1.15 },
    { match: /england|britain/i, territories: 4, popMult: 1.1, goldMult: 1.2 },
  ],
  industrial: [
    { match: /british|britain|united kingdom/i, territories: 7, popMult: 1.3, goldMult: 1.45 },
    { match: /russian|soviet/i, territories: 8, popMult: 1.35, goldMult: 1.2 },
    { match: /qing|china/i, territories: 8, popMult: 1.6, goldMult: 1.25 },
    { match: /france|french/i, territories: 6, popMult: 1.25, goldMult: 1.3 },
    { match: /german|prussia/i, territories: 5, popMult: 1.25, goldMult: 1.35 },
    { match: /united states|american/i, territories: 6, popMult: 1.25, goldMult: 1.35 },
    { match: /ottoman/i, territories: 5, popMult: 1.15, goldMult: 1.1 },
    { match: /japan|meiji/i, territories: 4, popMult: 1.2, goldMult: 1.25 },
  ],
  modern: [
    { match: /united states|usa|american/i, territories: 8, popMult: 1.45, goldMult: 1.5 },
    { match: /russian|soviet/i, territories: 8, popMult: 1.35, goldMult: 1.35 },
    { match: /china|chinese/i, territories: 8, popMult: 1.7, goldMult: 1.35 },
    { match: /india|bharat/i, territories: 7, popMult: 1.65, goldMult: 1.25 },
    { match: /united kingdom|britain/i, territories: 5, popMult: 1.2, goldMult: 1.35 },
    { match: /france|german|eu/i, territories: 5, popMult: 1.2, goldMult: 1.35 },
    { match: /brazil|japan/i, territories: 5, popMult: 1.25, goldMult: 1.25 },
  ],
};

export function historicalProfileFor(eraId, nationName = '') {
  const list = HISTORICAL_PROFILES[eraId];
  if (!list || !nationName) return null;
  return list.find(p => p.match.test(nationName)) || null;
}

```

---

## FILE 07/12 — `src/data/landmarks.js`

```js
/* Core Build 0.35: natural landmarks (Civilization-style natural wonders) at their real coordinates.
 * Each sits in the territory that holds it (resolved by tools/build_landmarks.mjs) and gives its owner a lasting bonus.
 * The future-era sprites (orbital tether, energy spire) are not landmarks: they mark megaprojects at a capital. */
export const LANDMARK_TYPES = {
  volcano_active:        { name: 'Active Volcano',    effects: { foodPct: 15, research: 0.3 },            text: 'Volcanic soil and a mountain to study: +15% food, +0.3 research/yr.' },
  desert_oasis:          { name: 'Desert Oasis',      effects: { foodPct: 30, gold: 0.5 },                text: 'Springs in the sand and a caravan stop: +30% food, +0.5 gold/yr.' },
  waterfall_canyon:      { name: 'Falls & Canyon',    effects: { gold: 0.6, stability: 4 },               text: 'A wonder that draws travellers and pride: +0.6 gold/yr, +4 stability.' },
  coral_reef_atoll:      { name: 'Coral Reef',        effects: { foodPct: 15, gold: 0.6 },                text: 'Rich fishing grounds and pearl beds: +15% food, +0.6 gold/yr.' },
  ancient_ruins:         { name: 'Ancient Ruins',     effects: { research: 0.4, influence: 0.4 },         text: 'Stones of a forgotten people: +0.4 research/yr, +0.4 influence/yr.' },
  sacred_mountain_peak:  { name: 'Sacred Mountain',   effects: { influence: 0.6, stability: 6 },          text: 'A holy peak and its pilgrims: +0.6 influence/yr, +6 stability.' },
  giant_tree_grove:      { name: 'Ancient Forest',    effects: { wood: 1, stability: 3 },                 text: 'Giant trees and a sacred grove: +1 wood/yr, +3 stability.' },
  arctic_glacier:        { name: 'Great Glacier',     effects: { research: 0.3, foodPct: 10, stability: 2 }, text: 'Meltwater and the record of the ice: +10% food, +0.3 research/yr, +2 stability.' },
  meteor_crystal_crater: { name: 'Impact Crater',     effects: { research: 0.5, stone: 0.6 },             text: 'Rare metals from the sky: +0.5 research/yr, +0.6 stone/yr.' },
  geothermal_hot_springs:{ name: 'Hot Springs',       effects: { stability: 5, gold: 0.4, growth: 0.1 },  text: 'Healing waters and spas: +5 stability, +0.4 gold/yr, faster growth.' },
};
export const LANDMARKS = [
  {"id":"vesuvius","type":"volcano_active","name":"Mount Vesuvius","x":972.2,"y":245.9,"tid":"1401","text":"Buried Pompeii and Herculaneum in 79 AD; its ash made Campania some of the richest farmland in Italy."},
  {"id":"krakatoa","type":"volcano_active","name":"Krakatoa","x":1427.1,"y":480.5,"tid":"1155","text":"Its 1883 eruption was heard 4,800 km away and cooled the whole planet for a year."},
  {"id":"kilauea","type":"volcano_active","name":"Kīlauea","x":123.6,"y":353,"tid":"1091","text":"One of the most active volcanoes on Earth, home of Pele in Hawaiian tradition, still building new land."},
  {"id":"siwa","type":"desert_oasis","name":"Siwa Oasis","x":1027.6,"y":304,"tid":"1198","text":"Seat of the Oracle of Amun, consulted by Alexander the Great; date palms fed by deep springs."},
  {"id":"ghadames","type":"desert_oasis","name":"Ghadames","x":947.5,"y":299.4,"tid":"857","text":"The \"Pearl of the Desert\", a walled oasis town on the trans-Saharan caravan road."},
  {"id":"azraq","type":"desert_oasis","name":"Azraq Oasis","x":1084.1,"y":290.9,"tid":"1536","text":"The only permanent water in 12,000 km² of desert; a stopping place on the road to Arabia since prehistory."},
  {"id":"victoria_falls","type":"waterfall_canyon","name":"Victoria Falls","x":1029.3,"y":539.6,"tid":"936","text":"Mosi-oa-Tunya, \"the smoke that thunders\": the largest sheet of falling water on Earth."},
  {"id":"iguazu","type":"waterfall_canyon","name":"Iguazu Falls","x":627.8,"y":578.5,"tid":"260","text":"Some 275 cascades along nearly 3 km of the Iguazu River."},
  {"id":"grand_canyon","type":"waterfall_canyon","name":"Grand Canyon","x":339.4,"y":269.5,"tid":"1064","text":"Carved by the Colorado River through two billion years of rock, 1.8 km deep."},
  {"id":"angel_falls","type":"waterfall_canyon","name":"Angel Falls","x":587.3,"y":420.1,"tid":"1134","text":"The highest uninterrupted waterfall on Earth, 979 m, falling from the tepui Auyán-tepui."},
  {"id":"barrier_reef","type":"coral_reef_atoll","name":"Great Barrier Reef","x":1630,"y":532.5,"tid":"1306","text":"The largest living structure on Earth: 2,900 reefs along 2,300 km of the Queensland coast."},
  {"id":"fiji_reefs","type":"coral_reef_atoll","name":"Great Sea Reef of Fiji","x":1790,"y":538.5,"tid":"1387","text":"One of the longest barrier reefs in the world, fishing ground of Fiji for three thousand years."},
  {"id":"gobekli_tepe","type":"ancient_ruins","name":"Göbekli Tepe","x":1094.6,"y":263.9,"tid":"593","text":"Carved stone pillars raised about 9500 BC, older than farming, writing or the wheel."},
  {"id":"nan_madol","type":"ancient_ruins","name":"Nan Madol","x":1691.7,"y":415.8,"tid":"1389","text":"A city of basalt islets built on a coral reef, seat of the Saudeleur dynasty of Pohnpei."},
  {"id":"stonehenge","type":"ancient_ruins","name":"Stonehenge","x":890.8,"y":194.1,"tid":"1275","text":"A ring of standing stones raised from about 3000 BC, aligned to the midsummer sunrise."},
  {"id":"fuji","type":"sacred_mountain_peak","name":"Mount Fuji","x":1593.7,"y":273.2,"tid":"1343","text":"The sacred peak of Japan, climbed by pilgrims for over a thousand years."},
  {"id":"everest","type":"sacred_mountain_peak","name":"Mount Everest","x":1334.6,"y":310.1,"tid":"924","text":"Chomolungma, \"Goddess Mother of the World\": at 8,849 m the highest point on Earth."},  {"id":"olympus","type":"sacred_mountain_peak","name":"Mount Olympus","x":1011.8,"y":249.5,"tid":"1499","text":"Home of the twelve gods in Greek belief, and the highest mountain in Greece."},
  {"id":"sinai","type":"sacred_mountain_peak","name":"Mount Sinai","x":1069.9,"y":307.3,"tid":"1553","text":"Where the Law was given to Moses in the Bible and the Quran; Saint Catherine's Monastery stands at its foot."},
  {"id":"kilimanjaro","type":"sacred_mountain_peak","name":"Kilimanjaro","x":1086.8,"y":465.3,"tid":"249","text":"The roof of Africa: a snow-capped volcano standing alone 5,895 m above the savanna."},
  {"id":"redwoods","type":"giant_tree_grove","name":"Redwood Forests","x":280,"y":243.5,"tid":"1065","text":"The tallest trees on Earth, some over 115 m and two thousand years old."},
  {"id":"bialowieza","type":"giant_tree_grove","name":"Białowieża Forest","x":1019.1,"y":186.5,"tid":"667","text":"The last primeval lowland forest of Europe, royal hunting ground of Polish kings and Russian tsars."},
  {"id":"yakushima","type":"giant_tree_grove","name":"Yakushima Cedars","x":1552.6,"y":298.2,"tid":"1340","text":"Island forest of ancient cedars; Jōmon Sugi may be over 2,000 years old."},
  {"id":"vatnajokull","type":"arctic_glacier","name":"Vatnajökull","x":816,"y":128,"tid":"1353","text":"The largest ice cap in Iceland, lying over active volcanoes."},
  {"id":"perito_moreno","type":"arctic_glacier","name":"Perito Moreno Glacier","x":534.8,"y":702.4,"tid":"18","text":"A 30 km river of ice in Patagonia, one of the few glaciers still advancing."},
  {"id":"greenland_ice","type":"arctic_glacier","name":"Greenland Ice Sheet","x":700,"y":90,"tid":"1356","text":"Ice up to 3 km thick holding a hundred thousand years of the planet's climate record."},
  {"id":"chicxulub","type":"meteor_crystal_crater","name":"Chicxulub Crater","x":452.4,"y":343,"tid":"1120","text":"The 180 km scar of the asteroid that ended the age of the dinosaurs, 66 million years ago."},
  {"id":"vredefort","type":"meteor_crystal_crater","name":"Vredefort Dome","x":1037.5,"y":585,"tid":"386","text":"The largest proven impact structure on Earth, struck two billion years ago."},
  {"id":"tunguska","type":"meteor_crystal_crater","name":"Tunguska","x":1409.5,"y":145.5,"tid":"532","text":"In 1908 an airburst over the Siberian taiga flattened 80 million trees."},
  {"id":"yellowstone","type":"geothermal_hot_springs","name":"Yellowstone","x":347,"y":227.8,"tid":"1093","text":"Over half the world's geysers, above one of the largest volcanic systems on Earth."},
  {"id":"pamukkale","type":"geothermal_hot_springs","name":"Pamukkale","x":1045.6,"y":260.4,"tid":"1519","text":"\"Cotton castle\": white travertine terraces of hot springs, the spa of Roman Hierapolis."},
  {"id":"rotorua","type":"geothermal_hot_springs","name":"Rotorua","x":1781.3,"y":640.7,"tid":"1385","text":"Geysers and boiling mud pools at the heart of Te Arawa land in Aotearoa."},
];
export const LANDMARK_BY_TID = new Map(LANDMARKS.map(l => [l.tid, l]));

```

---

## FILE 08/12 — `src/data/master_map.js`

```js
// GENERATED by tools/master_reconcile.mjs from docs/reference/honor_of_empires_master_1_0.json (CEO ruling 26 Nov 2026: master wins).
// Maps the live game's content onto Master 1.0. Nothing here renames a live id; names the master owns are in MASTER_NAMES.
export const UNIT_ARCHETYPE = {
 "militia": "SPEAR_LEVY",
 "warriors": "CLUB_WARRIOR",
 "archers": "SLINGER",
 "levy": "SPEAR_LEVY",
 "horsemen": "HUNTER_SCOUT",
 "spearmen": "BRONZE_SPEARMAN",
 "composite_archers": "COMPOSITE_ARCHER",
 "chariots": "WAR_CHARIOT",
 "galley": "GALLEY",
 "swordsmen": "IRON_SWORDSMAN",
 "legionaries": "IRON_SWORDSMAN",
 "hoplites": "PHALANX_PIKEMAN",
 "pikemen": "PHALANX_PIKEMAN",
 "horse_archers": "HORSE_ARCHER",
 "cavalry": "CATAPHRACT",
 "war_elephants": "CATAPHRACT",
 "trireme": "TRIREME",
 "men_at_arms": "MAN_AT_ARMS",
 "crossbowmen": "LONGBOW_CROSSBOW",
 "longbowmen": "LONGBOW_CROSSBOW",
 "knights": "FEUDAL_KNIGHT",
 "catapult": "TREBUCHET",
 "trebuchet": "TREBUCHET",
 "cog": "COG_CARAVEL",
 "pike_and_shot": "PIKE_AND_SHOT",
 "musketeers": "MUSKETEER",
 "grenadiers": "MUSKETEER",
 "cuirassiers": "CUIRASSIER",
 "dragoons": "CUIRASSIER",
 "cannon": "CANNON_BATTERY",
 "field_artillery": "CANNON_BATTERY",
 "galleon": "GALLEON",
 "rifle_division": "RIFLE_DIVISION",
 "motorised_infantry": "RIFLE_DIVISION",
 "armored_division": "ARMORED_TANK",
 "artillery_corps": "ARTILLERY_CORPS",
 "cavalry_division": "ARMORED_TANK",
 "fighter_wing": "INTERCEPTOR_WING",
 "battleship": "BATTLESHIP_CARRIER",
 "submarine": "BATTLESHIP_CARRIER",
 "mech_infantry": "MECH_INFANTRY",
 "special_forces": "MECH_INFANTRY",
 "main_battle_tank": "MBT_DIVISION",
 "sp_artillery": "ARTILLERY_CORPS",
 "drone_swarm": "DRONE_SWARM",
 "jet_fighter": "STEALTH_FIGHTER",
 "strategic_bomber": "STEALTH_FIGHTER",
 "attack_helicopter": "STEALTH_FIGHTER",
 "missile_cruiser": "MISSILE_CRUISER",
 "powered_armour": "EXOSUIT_TROOPER",
 "hover_tank": "HOVER_TANK",
 "assault_walker": "MECH_WALKER",
 "plasma_artillery": "MECH_WALKER",
 "starfighter_wing": "ORBITAL_DROP_POD",
 "railgun_cruiser": "STAR_DESTROYER_CLASS",
 "laser_frigate": "STAR_DESTROYER_CLASS",
 "void_dreadnought": "STAR_DESTROYER_CLASS",
 "orbital_battlestation": "STAR_DESTROYER_CLASS"
};
export const GOVERNMENT_MASTER = {
 "GOV_BAND": "tribal_council",
 "GOV_CHIEFDOM": "chiefdom",
 "GOV_THEOCRACY": "theocracy",
 "GOV_CITY_STATE": "city_state",
 "GOV_DESPOTIC_EMPIRE": "despotic_empire",
 "GOV_STEPPE_HORDE": "tribal_horde",
 "GOV_REPUBLIC": "republic",
 "GOV_FEUDAL": "feudal_monarchy",
 "GOV_ABSOLUTE": "absolute_monarchy",
 "GOV_CONST_MONARCHY": "constitutional_monarchy",
 "GOV_DEMO_REPUBLIC": "democratic_republic",
 "GOV_VANGUARD": "vanguard_state",
 "GOV_JUNTA": "military_junta",
 "GOV_CORP_SYNDICATE": "corporate_directorate",
 "GOV_HEGEMONY": "planetary_hegemony",
 "GOV_SYNTH_COLLECTIVE": "synth_collective"
};
export const CULTURE_FAMILY_GROUPS = {
 "aegean": [
  "Aegean",
  "Hellenic",
  "Proto-Hellenic"
 ],
 "american": [
  "American",
  "Cascadian / Woodland",
  "Eastern Woodland",
  "Iroquoian",
  "Iroquoian / Woodland",
  "Neo-American",
  "Neo-Cascadian / Woodland",
  "Neo-Rioplatense",
  "Paleo-Amerindian",
  "Plains Amerindian",
  "Proto-Algonquian/Muskogean",
  "Rioplatense"
 ],
 "anatolian": [
  "Anatolian",
  "Armenian",
  "Byzantine Empire Offshoot",
  "Caucasian",
  "Greco-Roman",
  "Turkic-Anatolian"
 ],
 "andean": [
  "Andean",
  "Coastal Andean",
  "Neo-Incan / Andean"
 ],
 "celtic": [
  "Anglo-Arctic / Corporate",
  "Anglo-Canadian / Arctic",
  "Anglo-Saxon / Norman",
  "Australian",
  "British",
  "Celtic",
  "Celtic-Arctic",
  "Celtic-Scots",
  "Great Britain Offshoot",
  "Neo-Australian / Austronesian"
 ],
 "levantine": [
  "Arab",
  "Aramaic-Arab",
  "Canaanite",
  "Ethio-Semitic",
  "Neo-Ethiopian",
  "Neo-Gulf / Corporate",
  "Proto-Semitic",
  "Punic-Phoenician",
  "Semitic-Steppe"
 ],
 "austronesian": [
  "Austronesian",
  "Javanese-Austronesian"
 ],
 "berber": [
  "Berber",
  "Berber-Arab",
  "Neo-Arab / Berber",
  "Proto-Berber"
 ],
 "iberian": [
  "Castilian-Spanish",
  "Luso-Brazilian",
  "Lusophone / Atlantic",
  "Neo-Brazilian",
  "Neo-Spanish / Portuguese",
  "Portuguese",
  "Spanish",
  "Spanish Empire Offshoot"
 ],
 "steppe": [
  "Circassian-Turkic",
  "Hunnic-Turkic",
  "Iranian Steppe",
  "Manchu",
  "Mongol Empire Offshoot",
  "Mongol-Turkic",
  "Mongolic",
  "Mongolic-Manchu",
  "Mongolic-Turkic",
  "Neo-Mongolic / Steppe",
  "Neo-Turkish",
  "Oirat-Mongol",
  "Proto-Indo-European",
  "Proto-Turkic / Steppe",
  "Proto-Turkic / Yeniseian",
  "Turco-Mongol",
  "Turkic",
  "Turkic-Siberian",
  "Turkic-Steppe"
 ],
 "balkan": [
  "Dacian-Thracian",
  "East Slavic",
  "East Slavic-Norse",
  "East Slavic-Steppe",
  "Neo-Polish / Slavic",
  "Polish",
  "Polish-Lithuanian",
  "Slavic",
  "Slavic-Arctic"
 ],
 "indic": [
  "Dravidian",
  "Indo-Aryan",
  "Indo-Aryan / Dravidian",
  "Indo-Aryan / Tibeto-Burman",
  "Marathi",
  "Neo-Indian",
  "Proto-Dravidian"
 ],
 "germanic": [
  "Dutch",
  "Frankish-French",
  "French",
  "Germanic",
  "Germanic-Alpine",
  "Holy Roman Empire Offshoot",
  "Kingdom of Prussia Offshoot",
  "Neo-Dutch",
  "Neo-French",
  "Neo-Germanic",
  "Neo-Swedish / Baltic",
  "Neo-Swiss / European",
  "North Germanic",
  "Old European",
  "Proto-Germanic",
  "Proto-Germanic / Slavic",
  "Swiss-Alpine"
 ],
 "nile": [
  "Egyptian",
  "Greco-Egyptian",
  "Neo-Egyptian / Arab",
  "Nubian",
  "Proto-Egyptian"
 ],
 "iranian": [
  "Elamo-Zagros",
  "Indo-Iranian",
  "Indo-Persian",
  "Iranian",
  "Neo-Persian"
 ],
 "arctic": [
  "Finno-Ugric",
  "Finno-Ugric / AI-Guided",
  "Finno-Ugric / Hungarian",
  "Inuit",
  "Inuit / Indigenous-Arctic",
  "Neo-Inuit",
  "Paleo-Arctic",
  "Paleo-Inuit",
  "Paleo-Siberian",
  "Pan-Arctic / Nordic-Canadian",
  "Uralic"
 ],
 "italic": [
  "Italic",
  "Italic-Alpine",
  "Italic-Latin",
  "Roman Republic / Empire Offshoot"
 ],
 "east_asian": [
  "Japonic",
  "Korean",
  "Neo-Japonic",
  "Neo-Korean"
 ],
 "bantu": [
  "Mandé",
  "Niger-Congo",
  "Songhai"
 ],
 "mesoamerican": [
  "Mesoamerican"
 ],
 "mesopotamian": [
  "Mesopotamian"
 ],
 "sinitic": [
  "Neo-Sinitic",
  "Sinitic",
  "Sino-Tibetan",
  "Tibeto-Burman",
  "Tibeto-Himalayan"
 ]
};
export const MASTER_NAMES = {
 governments: {
 "tribal_council": "Kinship Band / Clan Council",
 "chiefdom": "Paramount Chiefdom",
 "theocracy": "Priest-King Theocracy",
 "city_state": "Oligarchic City-State",
 "despotic_empire": "Autocratic Empire",
 "tribal_horde": "Nomadic Khaganate / Confederacy",
 "republic": "Classical / Merchant Republic",
 "feudal_monarchy": "Feudal Monarchy",
 "absolute_monarchy": "Absolutist Monarchy",
 "constitutional_monarchy": "Constitutional Monarchy",
 "democratic_republic": "Constitutional / Parliamentary Republic",
 "vanguard_state": "One-Party Vanguard State",
 "military_junta": "Military Junta / Stratocracy",
 "corporate_directorate": "Corporate-Technocratic Directorate",
 "planetary_hegemony": "Galactic / Planetary Hegemony",
 "synth_collective": "Neural / AI-Guided Consensus"
},
 faiths: {
 "REL_ANIMISM": "Totemic Animism & Ancestor Veneration",
 "REL_SKY_FATHER": "Tengri / Sky-Father Cults",
 "REL_EARTH_MOTHER": "Chthonic / Fertility Cults",
 "REL_SOLAR": "Solar & Astral Cults",
 "REL_MESOPOTAMIAN": "Cuneiform Pantheon",
 "REL_VEDIC": "Vedic / Dharmic Traditions",
 "REL_HELLENIC": "Olympian / Civic Polytheism",
 "REL_ZOROASTRIAN": "Mazdaism / Dualist Fire Cults",
 "REL_DRUIDIC": "Celtic / Sacred Grove Polytheism",
 "REL_NORSE": "Asatru / Warrior Pantheon",
 "REL_BUDDHISM": "Buddhism (Theravada / Mahayana / Vajrayana)",
 "REL_CONFUCIAN": "Confucian Bureaucratic Ethos",
 "IDEO_LIBERALISM": "Constitutional Liberalism & Free Market",
 "IDEO_SOCIALISM": "Collectivist Socialism / Communism",
 "IDEO_NATIONALISM": "Integral Nationalism / Autarky",
 "IDEO_TECHNOCRACY": "Transhumanist Technocracy",
 "IDEO_ECOCENTRISM": "Gaian / Biosphere Stewardship"
},
};
export const ARCHETYPES = ["CLUB_WARRIOR","SLINGER","SPEAR_LEVY","HUNTER_SCOUT","BRONZE_SPEARMAN","COMPOSITE_ARCHER","WAR_CHARIOT","GALLEY","IRON_SWORDSMAN","PHALANX_PIKEMAN","HORSE_ARCHER","CATAPHRACT","TRIREME","MAN_AT_ARMS","LONGBOW_CROSSBOW","FEUDAL_KNIGHT","TREBUCHET","COG_CARAVEL","PIKE_AND_SHOT","MUSKETEER","CUIRASSIER","CANNON_BATTERY","GALLEON","RIFLE_DIVISION","ARMORED_TANK","ARTILLERY_CORPS","INTERCEPTOR_WING","BATTLESHIP_CARRIER","MECH_INFANTRY","MBT_DIVISION","DRONE_SWARM","STEALTH_FIGHTER","MISSILE_CRUISER","EXOSUIT_TROOPER","HOVER_TANK","MECH_WALKER","ORBITAL_DROP_POD","STAR_DESTROYER_CLASS"];
export const archetypeOf = (unitId) => UNIT_ARCHETYPE[unitId] ?? null;

```

---

## FILE 09/12 — `src/data/nation_bonuses.js`

```js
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

```

---

## FILE 10/12 — `src/data/resources.js`

```js
/** Strategic resources (Chief Engineer, Core Build 0.11).
 *  CEO directive: the Ancient Era is wood, stone and gold; each age a new system or technology brings the need
 *  for a new resource (iron in the Iron Age, oil in the World War era…). Simple, but slowly evolving.
 *  - A territory may hold deposits; they are hidden until the revealing technology is known.
 *  - Each held deposit yields per TURN (not per year: the same value in every age); an extraction building doubles it.
 *  - Units and buildings of the age cost the resource; engines burn fuel each turn (oil, coal, uranium).
 *    Short of fuel: machines fight at 60%, buildings that burn it stop working.
 *  - No deposit, no resource: a nation must fight or trade for what it lacks (CEO, 0.11.1).
 *  - Nations without deposits import from trading partners at a fixed price in gold. */
export const STRATEGIC = [
  { id: 'bronze', name: 'Bronze', icon: '🟤', era: 'bronze', reveal: 'bronze_working', extract: 'mine', odds: { mountains: 0.35, desert: 0.12, woodland: 0.1, jungle: 0.05, plains: 0.07, arctic: 0.05 }, text: 'Copper and tin, smelted together: spears, shields and chariots.' },
  { id: 'iron', name: 'Iron', icon: '⛓', era: 'iron', reveal: 'iron_working', extract: 'mine', odds: { mountains: 0.45, woodland: 0.2, jungle: 0.1, arctic: 0.12, desert: 0.12, plains: 0.12 }, text: 'Swords, armour, siege engines and every army after.' },
  { id: 'horses', name: 'Horses', icon: '🐎', era: 'medieval', reveal: 'feudalism', extract: 'stud_farm', odds: { plains: 0.24, desert: 0.12, woodland: 0.05, jungle: 0, mountains: 0.03, arctic: 0 }, text: 'Great warhorses bred for knights and, later, every cavalry regiment.' },
  { id: 'saltpetre', name: 'Saltpetre', icon: '❄', era: 'renaissance', reveal: 'gunpowder', extract: 'mine', odds: { desert: 0.32, mountains: 0.12, plains: 0.09, woodland: 0.05, jungle: 0.05, arctic: 0.02 }, text: 'The salt of gunpowder: muskets and cannon.' },
  { id: 'coal', name: 'Coal', icon: '⚫', era: 'industrial', reveal: 'steam_power', extract: 'mine', odds: { mountains: 0.3, woodland: 0.25, jungle: 0.1, plains: 0.09, arctic: 0.08, desert: 0.03 }, text: 'Fuel of the factories, the railways and the first steel navies.' },
  { id: 'oil', name: 'Oil', icon: '🛢', era: 'industrial', reveal: 'combustion', extract: 'refinery', odds: { desert: 0.35, arctic: 0.25, plains: 0.07, woodland: 0.05, jungle: 0.12, mountains: 0.03 }, text: 'Fuel for tanks, trucks, aircraft and modern fleets. Without it, machines stand still.' },
  { id: 'uranium', name: 'Uranium', icon: '☢', era: 'modern', reveal: 'nuclear_fission', extract: 'mine', odds: { mountains: 0.15, desert: 0.12, arctic: 0.1, woodland: 0.03, jungle: 0.03, plains: 0.02 }, text: 'Reactors and the bomb.' },
  { id: 'helium3', name: 'Helium-3', icon: '✦', era: 'future', reveal: 'fusion_power', space: true, odds: {}, text: 'Fusion fuel, mined on the Moon and the outer moons — the space programme supplies it.' },
];
export const STRATEGIC_BY_ID = Object.fromEntries(STRATEGIC.map(r => [r.id, r]));
export const STRATEGIC_IDS = STRATEGIC.map(r => r.id);
export const RES = {
  perDeposit: 2,          // per turn
  extractMult: 2,         // with its extraction building in that territory
  capBase: 40, capPerDeposit: 20,
  importPerPartner: 1,    // per turn, from each trading partner that holds the resource
  importPrice: 4,         // gold per unit, paid to the exporter
  shortageMult: 0.6,      // machines without fuel fight at 60%
  space: { moon: { helium3: 1.5 }, outer_moons: { helium3: 2.5 } }, // per colony level, per turn
};

/** Deterministic deposits: the same map always has the same deposits (no save migration needed). */
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; }
const cache = new Map();
export function depositsOf(mt) {
  if (!mt) return [];
  if (!cache.has(mt.id)) cache.set(mt.id, STRATEGIC.filter(r => !r.space && hash(`${r.id}:${mt.id}`) < (r.odds[mt.terrain] ?? 0) * (r.id === 'horses' ? Math.min(1.4, mt.fertility || 1) : 1)).map(r => r.id));
  return cache.get(mt.id);
}

/** What each unit and building of the ages costs in strategic resources (merged into their costs in rules.mjs). */
export const UNIT_RES = {
  spearmen: { bronze: 1 }, hoplites: { bronze: 2 }, chariots: { bronze: 2 }, composite_archers: { bronze: 1 },
  swordsmen: { iron: 2 }, legionaries: { iron: 2 }, cavalry: { iron: 1 }, catapult: { iron: 2 }, horse_archers: { iron: 1 }, war_elephants: { iron: 1 }, siege_engineers: { iron: 1 },
  men_at_arms: { iron: 2 }, knights: { iron: 2, horses: 2 }, crossbowmen: { iron: 1 }, pikemen: { iron: 1 }, longbowmen: {}, trebuchet: { iron: 2 }, cog: { iron: 1 },
  pike_and_shot: { iron: 1, saltpetre: 1 }, musketeers: { saltpetre: 1 }, grenadiers: { saltpetre: 2 }, cuirassiers: { iron: 2, horses: 2 }, dragoons: { horses: 2, saltpetre: 1 },
  cannon: { iron: 3, saltpetre: 3 }, field_artillery: { iron: 2, saltpetre: 2 }, galleon: { iron: 2, saltpetre: 1 },
  rifle_division: { iron: 2 }, cavalry_division: { horses: 3 }, artillery_corps: { iron: 4, coal: 1 }, machine_gun_company: { iron: 2 }, engineer_battalion: { iron: 2 },
  motorised_infantry: { iron: 2, oil: 2 }, armored_division: { iron: 5, oil: 3 }, anti_tank_battalion: { iron: 3 }, aa_battery: { iron: 2 },
  battleship: { iron: 10, coal: 4 }, submarine: { iron: 4, oil: 2 }, fighter_wing: { iron: 2, oil: 3 }, ironclad: { iron: 6, coal: 3 },
  mech_infantry: { iron: 3, oil: 2 }, main_battle_tank: { iron: 6, oil: 4 }, jet_fighter: { iron: 3, oil: 4 }, strategic_bomber: { iron: 4, oil: 6 }, missile_cruiser: { iron: 8, oil: 4 },
  attack_helicopter: { iron: 2, oil: 4 }, sp_artillery: { iron: 4, oil: 2 }, sam_battery: { iron: 3 }, atgm_team: { iron: 2 },
  powered_armour: { helium3: 1 }, hover_tank: { iron: 4, helium3: 2 }, assault_walker: { iron: 6, helium3: 3 }, drone_swarm: { iron: 2, oil: 1 }, starfighter_wing: { helium3: 3 },
  railgun_cruiser: { iron: 6, helium3: 2 }, laser_frigate: { iron: 6, helium3: 3 }, void_dreadnought: { iron: 12, helium3: 8 }, orbital_battlestation: { iron: 10, helium3: 6 },
  plasma_artillery: { helium3: 3 }, shield_projector: { helium3: 2 }, railgun_at: { iron: 3, helium3: 1 },
};
/** Fuel burned per unit per turn. */
export const UNIT_FUEL = {
  motorised_infantry: { oil: 0.1 }, armored_division: { oil: 0.25 }, fighter_wing: { oil: 0.2 }, submarine: { oil: 0.15 }, battleship: { coal: 0.3 },
  mech_infantry: { oil: 0.15 }, main_battle_tank: { oil: 0.3 }, jet_fighter: { oil: 0.3 }, strategic_bomber: { oil: 0.4 }, missile_cruiser: { oil: 0.3 }, attack_helicopter: { oil: 0.25 }, sp_artillery: { oil: 0.15 }, drone_swarm: { oil: 0.1 },
  hover_tank: { helium3: 0.15 }, assault_walker: { helium3: 0.2 }, starfighter_wing: { helium3: 0.2 }, void_dreadnought: { helium3: 0.5 }, orbital_battlestation: { helium3: 0.3 },
};
export const BUILDING_RES = {
  smithy: { bronze: 2 }, castle: { iron: 4 }, star_fort: { iron: 4, saltpetre: 2 }, factory: { iron: 6, coal: 4 }, fortified_line: { iron: 8 },
  nuclear_plant: { uranium: 6 }, fusion_reactor: { helium3: 4 }, antimatter_reactor: { helium3: 6 },
};
export const BUILDING_FUEL = { factory: { coal: 0.4 }, refinery: {}, nuclear_plant: { uranium: 0.15 }, fusion_reactor: { helium3: 0.15 } };
/** Extraction buildings (new in 0.11; the Refinery already exists). */
export const EXTRACTION_BUILDINGS = [
  { id: 'mine', name: 'Mine', requires: 'bronze_working', free: true, cost: { wood: 40, stone: 20, gold: 30 }, years: 10, effects: { stone: 0.2 }, text: 'Doubles the bronze, iron, saltpetre, coal or uranium of this land. Takes no building slot.' },
  { id: 'stud_farm', name: 'Stud Farm', requires: 'feudalism', free: true, cost: { wood: 40, gold: 40 }, years: 4, effects: {}, text: 'Doubles the horses bred in this land. Takes no building slot.' },
];

```

---

## FILE 11/12 — `src/data/roster.js`

```js
import { ROSTER_ADDITIONS } from './roster_additions.js';
/* Generated by tools/import_roster.py from data_in/honor_of_empires_master.json (Gemini roster, 255 nations).
 * Renames applied: Arrakis / Dune Spice-Guild → Qadira Spice Compact; Fedaykin Sand-Troopers → Qadiri Storm-Wardens; Sand-worm spiral → Desert sun-spiral; United Federation of Sol → Sol Concordance; Neo-Tokyo → Neo-Edo; Anatolian Star-Gate Republic → Anatolian Star-Portal Republic; Cascadia-Endor → Cascadia-Elderwood; Endor Canopy → Elderwood Canopy; Hoth-Pattern Heavy AT-Walker → Glacier-Pattern Heavy Assault Walker; Temple Force-Guardians → Temple Aether-Guardians; twin plasma-sabers → twin plasma-glaives; Force-Mysticism → The Aether Way; UNIT_STAR_DESTROYER_CLASS → UNIT_VOID_DREADNOUGHT; German Empire / Third Reich → German Empire / German Reich; Black-white-red or Balkenkreuz/Eagle → Black-white-red tricolour with imperial eagle; Rising sun rays on white → Red sun disc and chrysanthemum crest on white
 * Duplicate names in the source: {"Commonwealth of Australia": ["NAT_INDUSTRIAL_175", "NAT_MODERN_205"]} */
export const ROSTER = [{"id":"nat_ancient_001","rosterId":"NAT_ANCIENT_001","name":"Paleoeskimo (Saqqaq)","era":"ancient","tier":0,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Paleo-Arctic","offshootOf":null,"color":"#A3D5E0","flag":"White harpoon head on slate blue","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 3 Arctic coastal tiles + Tech: Bone Harpoon","uniqueUnit":{"name":"Kayak Harpooners","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"Amphibious ambush bonus"},"greatPeople":["Qajaa","Sila-Inuk"],"mergeInto":null},{"id":"nat_ancient_002","rosterId":"NAT_ANCIENT_002","name":"Proto-Uralic (Kunda)","era":"ancient","tier":0,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Finno-Ugric","offshootOf":null,"color":"#4A777A","flag":"Silver elk antler on deep teal","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 4 Boreal/Arctic tiles + Tech: Ski & Sled","uniqueUnit":{"name":"Ski Trackers","replaces_archetype":"UNIT_SLINGER","effect_summary":"Double movement in snow"},"greatPeople":["Lemminkäinen","Kullervo"],"mergeInto":null},{"id":"nat_ancient_003","rosterId":"NAT_ANCIENT_003","name":"Proto-Siberian (Mal'ta-Buret')","era":"ancient","tier":0,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Paleo-Siberian","offshootOf":null,"color":"#6C8EAD","flag":"Mammoth tusk spiral on grey-blue","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"Hunt 2 Megafauna nodes + Influence: 50","uniqueUnit":{"name":"Mammoth-Bone Spearmen","replaces_archetype":"UNIT_SPEAR_LEVY","effect_summary":"Bonus vs large/cavalry"},"greatPeople":["Buret","Angara"],"mergeInto":null},{"id":"nat_ancient_004","rosterId":"NAT_ANCIENT_004","name":"Proto-Norse (Fosna-Hensbacka)","era":"ancient","tier":0,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#2B4C7E","flag":"Longboat silhouette on ice white","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 3 Fjord tiles + Tech: Skin Boats","uniqueUnit":{"name":"Fjord Raiders","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"No river/strait crossing penalty"},"greatPeople":["Naddodd","Skadi"],"mergeInto":null},{"id":"nat_ancient_005","rosterId":"NAT_ANCIENT_005","name":"Pre-Dorset (Independence I)","era":"ancient","tier":0,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Paleo-Inuit","offshootOf":null,"color":"#D8E6EB","flag":"Polar bear paw on pale grey","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Survive 10 winter turns + Pop: 15k","uniqueUnit":{"name":"Tundra Stalkers","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"Invisible in snow tiles"},"greatPeople":["Tuniit","Nanook"],"mergeInto":null},{"id":"nat_ancient_006","rosterId":"NAT_ANCIENT_006","name":"Proto-Caucasian (Shulaveri)","era":"ancient","tier":0,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Caucasian","offshootOf":null,"color":"#7A5C58","flag":"Obsidian peak on rust red","gov":"GOV_CHIEFDOM","faith":"REL_EARTH_MOTHER","trigger":"Control 2 Mountain passes + Tech: Obsidian Knapping","uniqueUnit":{"name":"Crag Slingers","replaces_archetype":"UNIT_SLINGER","effect_summary":"+30% ranged damage from high ground"},"greatPeople":["Amirani","Kura"],"mergeInto":null},{"id":"nat_ancient_007","rosterId":"NAT_ANCIENT_007","name":"Zagros Highlanders (Jarmo)","era":"ancient","tier":0,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Elamo-Zagros","offshootOf":null,"color":"#8E6C4F","flag":"Ibex horns on terracotta","gov":"GOV_CHIEFDOM","faith":"REL_EARTH_MOTHER","trigger":"Domesticate Goat/Sheep + 3 Hill/Mtn tiles","uniqueUnit":{"name":"Zagros Hill-Runners","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"Ignores rough terrain penalty"},"greatPeople":["Enmerkar","Lullu"],"mergeInto":null},{"id":"nat_ancient_008","rosterId":"NAT_ANCIENT_008","name":"Proto-Andean (Chinchorro)","era":"ancient","tier":0,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#9E473B","flag":"Condor wings on ochre gold","gov":"GOV_THEOCRACY","faith":"REL_ANIMISM","trigger":"Own 2 High-Altitude tiles + Influence: 60","uniqueUnit":{"name":"Andean Boleadores","replaces_archetype":"UNIT_SLINGER","effect_summary":"Slows enemy movement by 50%"},"greatPeople":["Arica","Apu-Kuntur"],"mergeInto":null},{"id":"nat_ancient_009","rosterId":"NAT_ANCIENT_009","name":"Proto-Tibetan (Karuo)","era":"ancient","tier":0,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Tibeto-Burman","offshootOf":null,"color":"#B85D43","flag":"Snow lion & sun on crimson","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 3 Plateau tiles + Tech: Highland Barley","uniqueUnit":{"name":"Plateau Yak-Riders","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"High supply capacity in mountains"},"greatPeople":["Nyatri","Karuo"],"mergeInto":null},{"id":"nat_ancient_010","rosterId":"NAT_ANCIENT_010","name":"Anatolian Highlanders (Çatalhöyük)","era":"ancient","tier":0,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Anatolian","offshootOf":null,"color":"#A64B2A","flag":"Twin leopards on mudbrick tan","gov":"GOV_THEOCRACY","faith":"REL_EARTH_MOTHER","trigger":"Reach 25k Pop in 1 capital tile + Tech: Mudbrick","uniqueUnit":{"name":"Obsidian Guardians","replaces_archetype":"UNIT_SPEAR_LEVY","effect_summary":"+25% garrison defense"},"greatPeople":["Kubaba","Mellaart"],"mergeInto":null},{"id":"nat_ancient_011","rosterId":"NAT_ANCIENT_011","name":"Botai Horse-Tamers","era":"ancient","tier":0,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Proto-Turkic / Steppe","offshootOf":null,"color":"#C9A659","flag":"Horse skull & sun on ochre","gov":"GOV_CHIEFDOM","faith":"REL_SKY_FATHER","trigger":"Control 2 Horse resources + Tech: Early Bridle","uniqueUnit":{"name":"Botai Outriders","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"Earliest mounted unit (Ancient Era)"},"greatPeople":["Botai-Khan","Tengri-Böke"],"mergeInto":null},{"id":"nat_ancient_012","rosterId":"NAT_ANCIENT_012","name":"Yamnaya Ancestors (Sredny Stog)","era":"ancient","tier":0,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Proto-Indo-European","offshootOf":null,"color":"#B5651D","flag":"Solar wheel on dark bronze","gov":"GOV_CHIEFDOM","faith":"REL_SKY_FATHER","trigger":"Build 2 Kurgan monuments + 4 Plains tiles","uniqueUnit":{"name":"Kurgan Champions","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"+15% attack on plains"},"greatPeople":["Dyēus","Manu"],"mergeInto":null},{"id":"nat_ancient_013","rosterId":"NAT_ANCIENT_013","name":"Proto-Mongolic (Hongshan)","era":"ancient","tier":0,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Mongolic-Manchu","offshootOf":null,"color":"#4E8068","flag":"Jade pig-dragon on emerald","gov":"GOV_THEOCRACY","faith":"REL_SKY_FATHER","trigger":"Own 3 Steppe tiles + Influence: 60","uniqueUnit":{"name":"Jade-Axe Warriors","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"High morale & prestige gain"},"greatPeople":["Niuheliang","Bayan"],"mergeInto":null},{"id":"nat_ancient_014","rosterId":"NAT_ANCIENT_014","name":"Cucuteni-Trypillia","era":"ancient","tier":0,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Old European","offshootOf":null,"color":"#D97B48","flag":"Spiral pottery motif on cream","gov":"GOV_BAND","faith":"REL_EARTH_MOTHER","trigger":"Own 4 Fertile Plains tiles + 30k Pop","uniqueUnit":{"name":"Trypillian Sling-Militia","replaces_archetype":"UNIT_SLINGER","effect_summary":"+20% defense in mega-settlements"},"greatPeople":["Nebelivka","Berehynia"],"mergeInto":null},{"id":"nat_ancient_015","rosterId":"NAT_ANCIENT_015","name":"Great Plains Clovis","era":"ancient","tier":0,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Paleo-Amerindian","offshootOf":null,"color":"#8C6239","flag":"Fluted spearpoint on tan","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Hunt 3 Bison herds + Tech: Atlatl","uniqueUnit":{"name":"Atlatl Hunters","replaces_archetype":"UNIT_SLINGER","effect_summary":"+25% armor/shield penetration"},"greatPeople":["Anzick","Tatanka"],"mergeInto":null},{"id":"nat_ancient_016","rosterId":"NAT_ANCIENT_016","name":"Badarian Nile Folk","era":"ancient","tier":0,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Proto-Egyptian","offshootOf":null,"color":"#E0B44C","flag":"Lotus & crook on sandstone","gov":"GOV_CHIEFDOM","faith":"REL_EARTH_MOTHER","trigger":"Own 3 River/Desert tiles + Tech: Irrigation","uniqueUnit":{"name":"Nile Reed-Skirmishers","replaces_archetype":"UNIT_SLINGER","effect_summary":"Bonus across river tiles"},"greatPeople":["Narmer-Ra","Isis-Nefret"],"mergeInto":null},{"id":"nat_ancient_017","rosterId":"NAT_ANCIENT_017","name":"Natufian Oasis Clans","era":"ancient","tier":0,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Proto-Semitic","offshootOf":null,"color":"#C29B61","flag":"Gazelle & crescent on beige","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 2 Oasis tiles + Tech: Wild Grain Harvest","uniqueUnit":{"name":"Natufian Sickle-Warriors","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"Heals faster in friendly territory"},"greatPeople":["Ain-Mallaha","Qadesh"],"mergeInto":null},{"id":"nat_ancient_018","rosterId":"NAT_ANCIENT_018","name":"Tassili Saharan Pastoralists","era":"ancient","tier":0,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Proto-Berber","offshootOf":null,"color":"#B87333","flag":"Painted archer on burnt orange","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 4 Desert/Savanna tiles + 2 Cattle nodes","uniqueUnit":{"name":"Tassili Sand-Archers","replaces_archetype":"UNIT_SLINGER","effect_summary":"No desert movement/combat penalty"},"greatPeople":["Tin-Hinan","Amazigh"],"mergeInto":null},{"id":"nat_ancient_019","rosterId":"NAT_ANCIENT_019","name":"Proto-Sumerian (Ubaid)","era":"ancient","tier":0,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Mesopotamian","offshootOf":null,"color":"#3B6E8C","flag":"Reed temple & waves on gold","gov":"GOV_THEOCRACY","faith":"REL_EARTH_MOTHER","trigger":"Build 1 Temple + Own 3 Floodplain tiles","uniqueUnit":{"name":"Ubaid Mace-Bearers","replaces_archetype":"UNIT_SPEAR_LEVY","effect_summary":"Bonus against fortified tiles"},"greatPeople":["Alulim","Enki-Du"],"mergeInto":null},{"id":"nat_ancient_020","rosterId":"NAT_ANCIENT_020","name":"Mehrgarh Indus Pioneers","era":"ancient","tier":0,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Proto-Dravidian","offshootOf":null,"color":"#9C523B","flag":"Zebu bull on terracotta","gov":"GOV_CHIEFDOM","faith":"REL_EARTH_MOTHER","trigger":"Own 3 Arid/River tiles + Tech: Cotton & Copper","uniqueUnit":{"name":"Bolan Pass Guards","replaces_archetype":"UNIT_SPEAR_LEVY","effect_summary":"+20% defense on trade routes"},"greatPeople":["Mehrgarh","Sarasvati"],"mergeInto":null},{"id":"nat_ancient_021","rosterId":"NAT_ANCIENT_021","name":"Jōmon Sea-Foragers","era":"ancient","tier":0,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#2E6B62","flag":"Flame-pottery spiral on sea green","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 4 Coastal tiles + Tech: Deep-Sea Fishing","uniqueUnit":{"name":"Jōmon Dugout Raiders","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"Can cross shallow sea tiles early"},"greatPeople":["Sannai","Wadatsumi"],"mergeInto":null},{"id":"nat_ancient_022","rosterId":"NAT_ANCIENT_022","name":"Proto-Austronesian (Dapenkeng)","era":"ancient","tier":0,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Austronesian","offshootOf":null,"color":"#008080","flag":"Outrigger canoe on turquoise","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"Own 2 Island/Coastal tiles + Tech: Outrigger","uniqueUnit":{"name":"Outrigger Wayfinders","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"+50% naval exploration range"},"greatPeople":["Lapita","Tangaroa"],"mergeInto":null},{"id":"nat_ancient_023","rosterId":"NAT_ANCIENT_023","name":"Ertebølle Baltic Fishers","era":"ancient","tier":0,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Proto-Germanic","offshootOf":null,"color":"#3A5F7D","flag":"Amber pendant & fish on blue","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 3 Coastal tiles + Control 1 Amber node","uniqueUnit":{"name":"Amber-Coast Spearmen","replaces_archetype":"UNIT_SPEAR_LEVY","effect_summary":"+15% coastal defense"},"greatPeople":["Tybrind","Njord"],"mergeInto":null},{"id":"nat_ancient_024","rosterId":"NAT_ANCIENT_024","name":"Norte Chico (Caral-Supe)","era":"ancient","tier":0,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Coastal Andean","offshootOf":null,"color":"#D4A359","flag":"Step-pyramid & wave on yellow","gov":"GOV_THEOCRACY","faith":"REL_SOLAR","trigger":"Build 1 Monument + Own 3 Coastal tiles","uniqueUnit":{"name":"Net-Cast Skirmishers","replaces_archetype":"UNIT_SLINGER","effect_summary":"Traps enemy units (-1 move)"},"greatPeople":["Caral","Supe"],"mergeInto":null},{"id":"nat_ancient_025","rosterId":"NAT_ANCIENT_025","name":"Cycladic Island Clans","era":"ancient","tier":0,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Proto-Hellenic","offshootOf":null,"color":"#4682B4","flag":"Marble idol & waves on white","gov":"GOV_BAND","faith":"REL_EARTH_MOTHER","trigger":"Own 3 Island tiles + Tech: Obsidian Trade","uniqueUnit":{"name":"Aegean Longboatmen","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"+20% amphibious attack"},"greatPeople":["Keros","Thalassa"],"mergeInto":null},{"id":"nat_ancient_026","rosterId":"NAT_ANCIENT_026","name":"Linearbandkeramik (LBK)","era":"ancient","tier":0,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Old European","offshootOf":null,"color":"#3B5E2B","flag":"Carved timber longhouse on green","gov":"GOV_BAND","faith":"REL_EARTH_MOTHER","trigger":"Own 4 Temperate Forest tiles + Tech: Stone Adze","uniqueUnit":{"name":"Longhouse Axemen","replaces_archetype":"UNIT_CLUB_WARRIOR","effect_summary":"Clears forest faster, +15% wood attack"},"greatPeople":["Bylany","Silvanus"],"mergeInto":null},{"id":"nat_ancient_027","rosterId":"NAT_ANCIENT_027","name":"Eastern Woodland (Poverty Point)","era":"ancient","tier":0,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Proto-Algonquian/Muskogean","offshootOf":null,"color":"#556B2F","flag":"Bird-effigy earthwork on brown","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"Build 1 Earthwork Mound + 3 Forest tiles","uniqueUnit":{"name":"Mound-Builder Stalkers","replaces_archetype":"UNIT_HUNTER_SCOUT","effect_summary":"+30% ambush damage in forest"},"greatPeople":["Bayou","Nanabozho"],"mergeInto":null},{"id":"nat_ancient_028","rosterId":"NAT_ANCIENT_028","name":"Proto-Celtic (Urnfield Ancestors)","era":"ancient","tier":0,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Celtic","offshootOf":null,"color":"#225533","flag":"Oak leaf & spiral on forest green","gov":"GOV_CHIEFDOM","faith":"REL_DRUIDIC","trigger":"Own 4 Woodland/Hill tiles + Influence: 50","uniqueUnit":{"name":"Grove Ambushers","replaces_archetype":"UNIT_SLINGER","effect_summary":"Invisible while stationary in woods"},"greatPeople":["Esus","Velleda"],"mergeInto":null},{"id":"nat_ancient_029","rosterId":"NAT_ANCIENT_029","name":"Yangshao Forest-Farmers","era":"ancient","tier":0,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Sino-Tibetan","offshootOf":null,"color":"#6B8E23","flag":"Painted fish & millet on jade","gov":"GOV_CHIEFDOM","faith":"REL_EARTH_MOTHER","trigger":"Own 4 River-Forest tiles + Tech: Millet & Silk","uniqueUnit":{"name":"Banpo Bamboo-Spearmen","replaces_archetype":"UNIT_SPEAR_LEVY","effect_summary":"Cheap upkeep, fast reinforcement"},"greatPeople":["Shennong","Leizu"],"mergeInto":null},{"id":"nat_ancient_030","rosterId":"NAT_ANCIENT_030","name":"Proto-Bantu (Nok Ancestors)","era":"ancient","tier":0,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Niger-Congo","offshootOf":null,"color":"#4B5320","flag":"Terracotta mask on dark olive","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 3 Jungle/Woodland tiles + Tech: Yam Cultivation","uniqueUnit":{"name":"Canopy Blowgunners","replaces_archetype":"UNIT_SLINGER","effect_summary":"Inflicts poison attrition on enemies"},"greatPeople":["Nok","Ogun"],"mergeInto":null},{"id":"nat_bronze_031","rosterId":"NAT_BRONZE_031","name":"Dorset Arctic Clans","era":"bronze","tier":1,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Paleo-Inuit","offshootOf":null,"color":"#9ECAE1","flag":"White harpoon & bear on ice blue","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"From Pre-Dorset + Tech: Soapstone Lamps","uniqueUnit":{"name":"Soapstone-Blade Hunters","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Zero winter attrition"},"greatPeople":["Tuniit-Elder","Kiviuq"],"mergeInto":null},{"id":"nat_bronze_032","rosterId":"NAT_BRONZE_032","name":"Finnic Forest-Tundra","era":"bronze","tier":1,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Finno-Ugric","offshootOf":null,"color":"#3B7A75","flag":"Gold elk head on pine green","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"From Proto-Uralic + 5 Boreal/Arctic tiles","uniqueUnit":{"name":"Taiga Ski-Archers","replaces_archetype":"UNIT_COMPOSITE_ARCHER","effect_summary":"Fires while moving in snow"},"greatPeople":["Väinämöinen","Ilmarinen"],"mergeInto":null},{"id":"nat_bronze_033","rosterId":"NAT_BRONZE_033","name":"Nordic Bronze Kingdom","era":"bronze","tier":1,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#26466D","flag":"Golden sun-wheel & ship on navy","gov":"GOV_CHIEFDOM","faith":"REL_SOLAR","trigger":"From Proto-Norse + 1 Copper/Tin node","uniqueUnit":{"name":"Lur-Horn Axemen","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Boosts nearby unit morale"},"greatPeople":["Trundholm","Odin-Wanderer"],"mergeInto":null},{"id":"nat_bronze_034","rosterId":"NAT_BRONZE_034","name":"Chukchi-Bering Sea Folk","era":"bronze","tier":1,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Paleo-Siberian","offshootOf":null,"color":"#5D7B93","flag":"Whale tail & bone spear on grey","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"From Proto-Siberian + 4 Arctic coastal tiles","uniqueUnit":{"name":"Whale-Bone Raiders","replaces_archetype":"UNIT_GALLEY","effect_summary":"High coastal raid loot"},"greatPeople":["Kutkh","Uelen"],"mergeInto":null},{"id":"nat_bronze_035","rosterId":"NAT_BRONZE_035","name":"Samoyedic Reindeer Clans","era":"bronze","tier":1,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Uralic","offshootOf":null,"color":"#7A99AC","flag":"Antler crown on pale slate","gov":"GOV_STEPPE_HORDE","faith":"REL_ANIMISM","trigger":"Own 4 Tundra tiles + Tech: Reindeer Herding","uniqueUnit":{"name":"Reindeer Sled-Skirmishers","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"High speed on snow/tundra"},"greatPeople":["Num-Torum","Nga"],"mergeInto":null},{"id":"nat_bronze_036","rosterId":"NAT_BRONZE_036","name":"Hittite Empire","era":"bronze","tier":1,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Anatolian","offshootOf":null,"color":"#8B3A2B","flag":"Double-headed eagle & sun on red","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_SOLAR","trigger":"From Anatolian + Tech: Heavy Chariot","uniqueUnit":{"name":"Three-Man Heavy Chariot","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"Devastating shock charge"},"greatPeople":["Suppiluliuma","Hattusili"],"mergeInto":"hittite_empire"},{"id":"nat_bronze_037","rosterId":"NAT_BRONZE_037","name":"Elam","era":"bronze","tier":1,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Elamo-Zagros","offshootOf":null,"color":"#A0522D","flag":"Winged lion & bow on ochre","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_MESOPOTAMIAN","trigger":"From Zagros + 5 Hill/Mtn tiles","uniqueUnit":{"name":"Elamite Mountain Archers","replaces_archetype":"UNIT_COMPOSITE_ARCHER","effect_summary":"Ignores hill line-of-sight"},"greatPeople":["Untash-Napirisha","Shutruk"],"mergeInto":null},{"id":"nat_bronze_038","rosterId":"NAT_BRONZE_038","name":"Urartu (Ararat)","era":"bronze","tier":1,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Caucasian","offshootOf":null,"color":"#6E473B","flag":"Bronze fortress & bull on brown","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_SOLAR","trigger":"From Proto-Caucasian + 3 Fortified Mtn tiles","uniqueUnit":{"name":"Crag Fortress Guards","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"+35% fortification defense"},"greatPeople":["Sarduri I","Argishti"],"mergeInto":"urartu"},{"id":"nat_bronze_039","rosterId":"NAT_BRONZE_039","name":"Chavín Highlanders","era":"bronze","tier":1,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#B25900","flag":"Fanged jaguar-god on burnt gold","gov":"GOV_THEOCRACY","faith":"REL_ANIMISM","trigger":"From Proto-Andean + Influence: 120","uniqueUnit":{"name":"Jaguar-Mask Macebearers","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Terrifies enemy morale"},"greatPeople":["Chavín-Huántar","Lanzón"],"mergeInto":"chavin"},{"id":"nat_bronze_040","rosterId":"NAT_BRONZE_040","name":"Qiang Highland Clans","era":"bronze","tier":1,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Tibeto-Burman","offshootOf":null,"color":"#9E4B3B","flag":"White ram horns on dark red","gov":"GOV_CHIEFDOM","faith":"REL_SKY_FATHER","trigger":"From Proto-Tibetan + 4 Plateau tiles","uniqueUnit":{"name":"Stone-Tower Slingers","replaces_archetype":"UNIT_COMPOSITE_ARCHER","effect_summary":"Bonus defense in mountains"},"greatPeople":["Qiang-Fu","Wuyi"],"mergeInto":null},{"id":"nat_bronze_041","rosterId":"NAT_BRONZE_041","name":"Sintashta Charioteers","era":"bronze","tier":1,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Indo-Iranian","offshootOf":null,"color":"#C88A36","flag":"Spoked chariot wheel on bronze","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"From Yamnaya + Tech: Spoked Wheel","uniqueUnit":{"name":"Sintashta Spoked Chariot","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"First true war chariot"},"greatPeople":["Arkaim","Zoroaster-Elder"],"mergeInto":null},{"id":"nat_bronze_042","rosterId":"NAT_BRONZE_042","name":"Shang Dynasty","era":"bronze","tier":1,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Sinitic","offshootOf":null,"color":"#2E6F40","flag":"Bronze Taotie mask on emerald","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_SKY_FATHER","trigger":"From Yangshao + Tech: Bronze Casting","uniqueUnit":{"name":"Shang Royal Chariot","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"Boosts command radius"},"greatPeople":["Wu Ding","Fu Hao"],"mergeInto":"shang"},{"id":"nat_bronze_043","rosterId":"NAT_BRONZE_043","name":"Vedic Aryans (Kuru)","era":"bronze","tier":1,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Indo-Aryan","offshootOf":null,"color":"#D97724","flag":"Golden sun-disc on saffron orange","gov":"GOV_CHIEFDOM","faith":"REL_VEDIC","trigger":"Own 6 Plains tiles + Tech: Chariot Warfare","uniqueUnit":{"name":"Vedic Rathas","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"High ranged + shock hybrid"},"greatPeople":["Sudas","Vyasa"],"mergeInto":"vedic"},{"id":"nat_bronze_044","rosterId":"NAT_BRONZE_044","name":"Hyksos Steppe-Lords","era":"bronze","tier":1,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Semitic-Steppe","offshootOf":null,"color":"#B87D4B","flag":"Winged scarab & horse on tan","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"Own 5 Plains/Desert tiles + 3 Horse nodes","uniqueUnit":{"name":"Composite-Bow Chariots","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"Superior hit-and-run"},"greatPeople":["Khyan","Apepi"],"mergeInto":null},{"id":"nat_bronze_045","rosterId":"NAT_BRONZE_045","name":"Karasuk Steppe Clans","era":"bronze","tier":1,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Proto-Turkic / Yeniseian","offshootOf":null,"color":"#7A8B52","flag":"Bronze dagger & stag on olive","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"From Botai + 5 Steppe tiles","uniqueUnit":{"name":"Bronze-Dagger Outriders","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"Cheap, fast steppe raiders"},"greatPeople":["Karasuk-Beg","Tagar"],"mergeInto":null},{"id":"nat_bronze_046","rosterId":"NAT_BRONZE_046","name":"Old & New Kingdom Egypt","era":"bronze","tier":1,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Egyptian","offshootOf":null,"color":"#E6B800","flag":"Eye of Horus & cobra on gold","gov":"GOV_THEOCRACY","faith":"REL_SOLAR","trigger":"From Badarian + Build 1 Wonder","uniqueUnit":{"name":"Medjay Charioteers","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"Fast desert patrol & shock"},"greatPeople":["Ramesses II","Imhotep"],"mergeInto":"new_kingdom"},{"id":"nat_bronze_047","rosterId":"NAT_BRONZE_047","name":"Babylon (Old Babylonian)","era":"bronze","tier":1,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Mesopotamian","offshootOf":null,"color":"#1D4E89","flag":"Golden dragon & gate on lapis blue","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_MESOPOTAMIAN","trigger":"From Proto-Sumerian + Tech: Code of Laws","uniqueUnit":{"name":"Babylonian Siege-Towers","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"+30% city attack"},"greatPeople":["Hammurabi","Marduk-Priests"],"mergeInto":"old_babylon"},{"id":"nat_bronze_048","rosterId":"NAT_BRONZE_048","name":"Assyria (Old/Middle)","era":"bronze","tier":1,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Mesopotamian","offshootOf":null,"color":"#7B241C","flag":"Winged archer-sun on dark red","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_MESOPOTAMIAN","trigger":"Own 5 Arid/River tiles + 3 Military techs","uniqueUnit":{"name":"Assyrian Sapper-Spearmen","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Ignores wall defense"},"greatPeople":["Tiglath-Pileser I","Shamshi-Adad"],"mergeInto":null},{"id":"nat_bronze_049","rosterId":"NAT_BRONZE_049","name":"Indus Valley (Harappa)","era":"bronze","tier":1,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Dravidian","offshootOf":null,"color":"#A95C38","flag":"Unicorn seal & script on clay red","gov":"GOV_CITY_STATE","faith":"REL_VEDIC","trigger":"From Mehrgarh + 4 high-pop cities","uniqueUnit":{"name":"Harappan Trade-Guards","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"+25% trade route income"},"greatPeople":["Mohenjo-Builder","Meluhha"],"mergeInto":null},{"id":"nat_bronze_050","rosterId":"NAT_BRONZE_050","name":"Kingdom of Kush (Kerma)","era":"bronze","tier":1,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Nubian","offshootOf":null,"color":"#8E5B3C","flag":"Golden bow & ram on dark brown","gov":"GOV_CHIEFDOM","faith":"REL_SOLAR","trigger":"Own 4 Nile/Desert tiles + Gold resource","uniqueUnit":{"name":"Ta-Seti Master Archers","replaces_archetype":"UNIT_COMPOSITE_ARCHER","effect_summary":"Longest range in Bronze Age"},"greatPeople":["Piye-Ancestor","Kerma"],"mergeInto":"kushites"},{"id":"nat_bronze_051","rosterId":"NAT_BRONZE_051","name":"Minoan Crete","era":"bronze","tier":1,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Aegean","offshootOf":null,"color":"#2980B9","flag":"Double-axe (Labrys) & bull on blue","gov":"GOV_CITY_STATE","faith":"REL_EARTH_MOTHER","trigger":"From Cycladic + 3 Island tiles","uniqueUnit":{"name":"Minoan Thalassocracy Galley","replaces_archetype":"UNIT_GALLEY","effect_summary":"Dominates early sea battles"},"greatPeople":["Minos","Daedalus"],"mergeInto":"minoans"},{"id":"nat_bronze_052","rosterId":"NAT_BRONZE_052","name":"Mycenaean Greece","era":"bronze","tier":1,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Hellenic","offshootOf":null,"color":"#922B21","flag":"Lion Gate & boar-tusk helm on red","gov":"GOV_CHIEFDOM","faith":"REL_HELLENIC","trigger":"From Cycladic + Tech: Bronze Armor","uniqueUnit":{"name":"Bronze-Panoply Heroes","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Heavy armor, +20% melee"},"greatPeople":["Agamemnon","Achilles"],"mergeInto":"mycenaeans"},{"id":"nat_bronze_053","rosterId":"NAT_BRONZE_053","name":"Phoenicia (Early Tyre/Byblos)","era":"bronze","tier":1,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Canaanite","offshootOf":null,"color":"#6C3483","flag":"Cedar tree & galley on purple","gov":"GOV_CITY_STATE","faith":"REL_MESOPOTAMIAN","trigger":"Own 3 Coastal tiles + Tech: Alphabet & Purple Dye","uniqueUnit":{"name":"Phoenician Trade-Galley","replaces_archetype":"UNIT_GALLEY","effect_summary":"Double naval trade range"},"greatPeople":["Hiram","Cadmus"],"mergeInto":"phoenicians"},{"id":"nat_bronze_054","rosterId":"NAT_BRONZE_054","name":"Lapita Seafarers","era":"bronze","tier":1,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Austronesian","offshootOf":null,"color":"#16A085","flag":"Double-hulled canoe & star on teal","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"From Proto-Austronesian + 4 Island tiles","uniqueUnit":{"name":"Twin-Hull Voyagers","replaces_archetype":"UNIT_GALLEY","effect_summary":"Can cross deep ocean tiles"},"greatPeople":["Maui-Tiki","Kupe"],"mergeInto":null},{"id":"nat_bronze_055","rosterId":"NAT_BRONZE_055","name":"Yayoi Japan","era":"bronze","tier":1,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#2E8B57","flag":"Bronze bell (Dōtaku) on jade green","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"From Jōmon + Tech: Wet Rice & Bronze","uniqueUnit":{"name":"Yayoi Bronze-Halberdiers","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Fast coastal expansion"},"greatPeople":["Himiko-Ancestor","Jimmu"],"mergeInto":null},{"id":"nat_bronze_056","rosterId":"NAT_BRONZE_056","name":"Hallstatt Proto-Celts","era":"bronze","tier":1,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Celtic","offshootOf":null,"color":"#1E6B38","flag":"Golden torque & sun-wheel on green","gov":"GOV_CHIEFDOM","faith":"REL_DRUIDIC","trigger":"From Proto-Celtic + 1 Salt/Copper mine","uniqueUnit":{"name":"Hallstatt Longsword-Chariots","replaces_archetype":"UNIT_WAR_CHARIOT","effect_summary":"High shock in woods/hills"},"greatPeople":["Hallstatt-Lord","Lugus"],"mergeInto":null},{"id":"nat_bronze_057","rosterId":"NAT_BRONZE_057","name":"Olmec","era":"bronze","tier":1,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Mesoamerican","offshootOf":null,"color":"#2E5A44","flag":"Colossal stone head & jaguar on jade","gov":"GOV_THEOCRACY","faith":"REL_ANIMISM","trigger":"Own 4 Jungle/Woodland tiles + Influence: 100","uniqueUnit":{"name":"Olmec Were-Jaguar Warriors","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Jungle ambush bonus"},"greatPeople":["San Lorenzo","La Venta"],"mergeInto":null},{"id":"nat_bronze_058","rosterId":"NAT_BRONZE_058","name":"Zhou Dynasty","era":"bronze","tier":1,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Sinitic","offshootOf":null,"color":"#3A6B35","flag":"Twin dragons & bronze tripod on green","gov":"GOV_FEUDAL","faith":"REL_CONFUCIAN","trigger":"From Yangshao + 6 Woodland/River tiles","uniqueUnit":{"name":"Zhou Feudal Crossbowmen","replaces_archetype":"UNIT_COMPOSITE_ARCHER","effect_summary":"Early repeating-trigger bolts"},"greatPeople":["Duke of Zhou","Jiang Ziya"],"mergeInto":"zhou"},{"id":"nat_bronze_059","rosterId":"NAT_BRONZE_059","name":"Únětice Bronze Clans","era":"bronze","tier":1,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Proto-Germanic / Slavic","offshootOf":null,"color":"#4F6D3A","flag":"Gold sky-disc & halberd on olive","gov":"GOV_CHIEFDOM","faith":"REL_SOLAR","trigger":"From LBK + Tech: Tin-Bronze Alloy","uniqueUnit":{"name":"Nebra Halberdiers","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Anti-chariot bonus"},"greatPeople":["Nebra-Seer","Únětice"],"mergeInto":null},{"id":"nat_bronze_060","rosterId":"NAT_BRONZE_060","name":"Adena Mound-Builders","era":"bronze","tier":1,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Eastern Woodland","offshootOf":null,"color":"#5C6E3B","flag":"Serpent mound on forest brown","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"From Eastern Woodland + 2 Monument tiles","uniqueUnit":{"name":"Copper-Axe Woodlandsmen","replaces_archetype":"UNIT_BRONZE_SPEARMAN","effect_summary":"Stealth & speed in forests"},"greatPeople":["Grave Creek","Scioto"],"mergeInto":null},{"id":"nat_iron_061","rosterId":"NAT_IRON_061","name":"Thule Inuit","era":"iron","tier":2,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Inuit","offshootOf":null,"color":"#85C1E9","flag":"Ivory harpoon & whale on cyan","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"From Dorset + Tech: Dog Sled & Umiak","uniqueUnit":{"name":"Dog-Sled Raiders","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"Fast tundra cavalry equivalent"},"greatPeople":["Sedna-Shaman","Qulliq"],"mergeInto":"thule"},{"id":"nat_iron_062","rosterId":"NAT_IRON_062","name":"Sámi Reindeer Clans","era":"iron","tier":2,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Finno-Ugric","offshootOf":null,"color":"#2874A6","flag":"Red/yellow sun-drum on deep blue","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"From Finnic + 5 Arctic/Boreal tiles","uniqueUnit":{"name":"Sámi Reindeer Bowmen","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"Ignores snow penalties"},"greatPeople":["Beaivi","Noaidi"],"mergeInto":"sami"},{"id":"nat_iron_063","rosterId":"NAT_IRON_063","name":"Vendel Proto-Norse","era":"iron","tier":2,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#1B4F72","flag":"Crested iron helm & raven on navy","gov":"GOV_CHIEFDOM","faith":"REL_NORSE","trigger":"From Nordic Bronze + Tech: Bog Iron","uniqueUnit":{"name":"Vendel Housecarls","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"Heavy iron armor, +20% melee"},"greatPeople":["Beowulf","Rolf Kraki"],"mergeInto":null},{"id":"nat_iron_064","rosterId":"NAT_IRON_064","name":"Picts (Caledonia)","era":"iron","tier":2,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Celtic-Arctic","offshootOf":null,"color":"#2E4053","flag":"Blue woad spiral & boar on grey","gov":"GOV_CHIEFDOM","faith":"REL_DRUIDIC","trigger":"Own 4 Northern/Highland tiles + Resist invasion","uniqueUnit":{"name":"Woad-Painted Spearmen","replaces_archetype":"UNIT_PHALANX_PIKEMAN","effect_summary":"Terrifies enemy, +25% home defense"},"greatPeople":["Calgacus","Bridei"],"mergeInto":"picts"},{"id":"nat_iron_065","rosterId":"NAT_IRON_065","name":"Permians (Bjarmaland)","era":"iron","tier":2,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Uralic","offshootOf":null,"color":"#5499C7","flag":"Silver bear & fur pelt on teal","gov":"GOV_CITY_STATE","faith":"REL_ANIMISM","trigger":"From Samoyedic + 2 Fur trade nodes","uniqueUnit":{"name":"Bjarmian Fur-Wardens","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"+30% trade & raid income"},"greatPeople":["Komi-Elder","Jomali"],"mergeInto":null},{"id":"nat_iron_066","rosterId":"NAT_IRON_066","name":"Achaemenid Persia","era":"iron","tier":2,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Iranian","offshootOf":null,"color":"#7D3C98","flag":"Golden winged Cyrus falcon on purple","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ZOROASTRIAN","trigger":"From Elam/Zagros + 10 provinces","uniqueUnit":{"name":"Persian Immortals","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"Hybrid spear/bow, instant reinforce"},"greatPeople":["Cyrus the Great","Darius I"],"mergeInto":null},{"id":"nat_iron_067","rosterId":"NAT_IRON_067","name":"Kingdom of Armenia","era":"iron","tier":2,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Armenian","offshootOf":null,"color":"#922B21","flag":"Twin eagles & sun on crimson","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ZOROASTRIAN","trigger":"From Urartu + 5 Mountain provinces","uniqueUnit":{"name":"Armenian Cataphracts","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Heavy mountain-capable shock cavalry"},"greatPeople":["Tigranes the Great","Artaxias"],"mergeInto":null},{"id":"nat_iron_068","rosterId":"NAT_IRON_068","name":"Dacia","era":"iron","tier":2,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Dacian-Thracian","offshootOf":null,"color":"#B7950B","flag":"Draco wolf-dragon standard on gold","gov":"GOV_CHIEFDOM","faith":"REL_SKY_FATHER","trigger":"Own 5 Carpathian/Mtn tiles + Iron mine","uniqueUnit":{"name":"Falxmen","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"Two-handed curved blade shreds shields"},"greatPeople":["Decebalus","Burebista"],"mergeInto":null},{"id":"nat_iron_069","rosterId":"NAT_IRON_069","name":"Moche / Nazca","era":"iron","tier":2,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#CA6F1E","flag":"Hummingbird geoglyph & sun on red","gov":"GOV_THEOCRACY","faith":"REL_SOLAR","trigger":"From Chavín + 5 Andean tiles","uniqueUnit":{"name":"Moche Club-Knights","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"Captures enemy prisoners for influence"},"greatPeople":["Lord of Sipán","Cahuachi"],"mergeInto":null},{"id":"nat_iron_070","rosterId":"NAT_IRON_070","name":"Aksumite Empire","era":"iron","tier":2,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Ethio-Semitic","offshootOf":null,"color":"#8E44AD","flag":"Obelisk & crescent-disc on gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_SOLAR","trigger":"Own 5 Horn of Africa Mtn/Coast tiles","uniqueUnit":{"name":"Aksumite War-Elephants","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Crushes infantry lines"},"greatPeople":["Ezana","Endubis"],"mergeInto":"aksum"},{"id":"nat_iron_071","rosterId":"NAT_IRON_071","name":"Scythian Empire","era":"iron","tier":2,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Iranian Steppe","offshootOf":null,"color":"#D4AC0D","flag":"Leaping golden stag on crimson","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"From Sintashta + 8 Steppe provinces","uniqueUnit":{"name":"Scythian Horse-Archers","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"Parthian shot, +25% steppe combat"},"greatPeople":["Tomyris","Ateas"],"mergeInto":"scythians"},{"id":"nat_iron_072","rosterId":"NAT_IRON_072","name":"Xiongnu Confederacy","era":"iron","tier":2,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Mongolic-Turkic","offshootOf":null,"color":"#5D6D7E","flag":"Sun, moon & wolf on dark grey","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"From Karasuk + 10 Steppe provinces","uniqueUnit":{"name":"Xiongnu Whistle-Arrow Cavalry","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"Suppresses enemy morale"},"greatPeople":["Modu Chanyu","Laoshang"],"mergeInto":null},{"id":"nat_iron_073","rosterId":"NAT_IRON_073","name":"Hunnic Empire","era":"iron","tier":2,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Hunnic-Turkic","offshootOf":null,"color":"#7E5109","flag":"White falcon & bow on blood red","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"Own 12 Plains tiles + Raze 5 cities","uniqueUnit":{"name":"Hunnic Marauders","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"+50% pillage yield, fast siege"},"greatPeople":["Attila","Bleda"],"mergeInto":null},{"id":"nat_iron_074","rosterId":"NAT_IRON_074","name":"Sarmatians","era":"iron","tier":2,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Iranian Steppe","offshootOf":null,"color":"#A93226","flag":"Tamga rune & dragon banner on red","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"From Scythian + Tech: Heavy Lance","uniqueUnit":{"name":"Sarmatian Lancers","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Heavy shock charge on plains"},"greatPeople":["Amage","Spargapises"],"mergeInto":"sarmatians"},{"id":"nat_iron_075","rosterId":"NAT_IRON_075","name":"Parthia (Arsacid)","era":"iron","tier":2,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Iranian","offshootOf":null,"color":"#B9770E","flag":"Sunburst & bow on royal purple","gov":"GOV_FEUDAL","faith":"REL_ZOROASTRIAN","trigger":"Own 8 Plains/Desert provinces","uniqueUnit":{"name":"Parthian Cataphracts","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Full-plate horse & rider"},"greatPeople":["Mithridates I","Surena"],"mergeInto":null},{"id":"nat_iron_076","rosterId":"NAT_IRON_076","name":"Ptolemaic Egypt","era":"iron","tier":2,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Greco-Egyptian","offshootOf":null,"color":"#F1C40F","flag":"Golden eagle & thunderbolt on blue","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_HELLENIC","trigger":"From Egypt + Hellenic tech/contact","uniqueUnit":{"name":"Ptolemaic Pike-Phalanx","replaces_archetype":"UNIT_PHALANX_PIKEMAN","effect_summary":"+20% science per city"},"greatPeople":["Cleopatra VII","Ptolemy I"],"mergeInto":null},{"id":"nat_iron_077","rosterId":"NAT_IRON_077","name":"Nabataean Kingdom (Petra)","era":"iron","tier":2,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Arab","offshootOf":null,"color":"#C0392B","flag":"Rose-red rock facade & star on sand","gov":"GOV_CITY_STATE","faith":"REL_MESOPOTAMIAN","trigger":"Own 4 Desert/Oasis tiles + 3 Trade routes","uniqueUnit":{"name":"Nabataean Camel-Archers","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"Zero desert supply cost"},"greatPeople":["Aretas IV","Obodas"],"mergeInto":"nabataeans"},{"id":"nat_iron_078","rosterId":"NAT_IRON_078","name":"Palmyrene Empire","era":"iron","tier":2,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Aramaic-Arab","offshootOf":null,"color":"#D35400","flag":"Palmyra palm & sun-god on gold","gov":"GOV_REPUBLIC","faith":"REL_SOLAR","trigger":"Own 6 Desert/Syrian tiles + High trade","uniqueUnit":{"name":"Palmyrene Clibanarii","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Heavy desert shock cavalry"},"greatPeople":["Zenobia","Odaenathus"],"mergeInto":null},{"id":"nat_iron_079","rosterId":"NAT_IRON_079","name":"Garamantes","era":"iron","tier":2,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Berber","offshootOf":null,"color":"#BA4A00","flag":"Four-horse chariot & palm on ochre","gov":"GOV_CHIEFDOM","faith":"REL_ANIMISM","trigger":"From Tassili + Tech: Foggara Qanats","uniqueUnit":{"name":"Garamantian Desert Chariots","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Crosses impassable sand"},"greatPeople":["Jarma","Matelmas"],"mergeInto":"garamantes"},{"id":"nat_iron_080","rosterId":"NAT_IRON_080","name":"Mauryan Empire","era":"iron","tier":2,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Indo-Aryan","offshootOf":null,"color":"#E67E22","flag":"Ashoka Chakra wheel on saffron","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_BUDDHISM","trigger":"From Vedic + 12 provinces","uniqueUnit":{"name":"Mauryan Armored War-Elephants","replaces_archetype":"UNIT_CATAPHRACT","effect_summary":"Devastating anti-cavalry"},"greatPeople":["Chandragupta","Ashoka"],"mergeInto":null},{"id":"nat_iron_081","rosterId":"NAT_IRON_081","name":"Roman Republic / Empire","era":"iron","tier":2,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Italic-Latin","offshootOf":null,"color":"#900C3F","flag":"Golden SPQR Aquila eagle on crimson","gov":"GOV_REPUBLIC","faith":"REL_HELLENIC","trigger":"Own 8 Mediterranean tiles + Tech: Manipular Iron","uniqueUnit":{"name":"Roman Legionaries","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"Builds roads/forts, testudo shield wall"},"greatPeople":["Julius Caesar","Augustus"],"mergeInto":"roman_republic"},{"id":"nat_iron_082","rosterId":"NAT_IRON_082","name":"Carthage","era":"iron","tier":2,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Punic-Phoenician","offshootOf":null,"color":"#5B2C6F","flag":"Sign of Tanit & palm on purple","gov":"GOV_REPUBLIC","faith":"REL_MESOPOTAMIAN","trigger":"From Phoenicia + 6 Coastal/Trade tiles","uniqueUnit":{"name":"Sacred Band & Quinquereme","replaces_archetype":"UNIT_TRIREME","effect_summary":"Superior naval ramming & mercenaries"},"greatPeople":["Hannibal Barca","Hamilcar"],"mergeInto":"carthage"},{"id":"nat_iron_083","rosterId":"NAT_IRON_083","name":"Athens / Sparta (Hellenic League)","era":"iron","tier":2,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Hellenic","offshootOf":null,"color":"#2980B9","flag":"Owl of Athena / Lambda on blue/red","gov":"GOV_REPUBLIC","faith":"REL_HELLENIC","trigger":"From Mycenaean + Tech: Hoplite Phalanx","uniqueUnit":{"name":"Spartan Hoplites","replaces_archetype":"UNIT_PHALANX_PIKEMAN","effect_summary":"Unbreakable frontline defense"},"greatPeople":["Pericles","Leonidas"],"mergeInto":"hellenes"},{"id":"nat_iron_084","rosterId":"NAT_IRON_084","name":"Yamato Japan","era":"iron","tier":2,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#C0392B","flag":"Imperial mirror & jewel on white","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ANIMISM","trigger":"From Yayoi + Unify 5 Island tiles","uniqueUnit":{"name":"Yamato Iron-Bushi","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"High morale & coastal defense"},"greatPeople":["Prince Shōtoku","Yamato Takeru"],"mergeInto":"yamato"},{"id":"nat_iron_085","rosterId":"NAT_IRON_085","name":"Chola Kingdom (Early)","era":"iron","tier":2,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Dravidian","offshootOf":null,"color":"#D4AC0D","flag":"Leaping tiger on royal gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_VEDIC","trigger":"Own 5 Indian Ocean coastal tiles","uniqueUnit":{"name":"Chola Monsoon-Triremes","replaces_archetype":"UNIT_TRIREME","effect_summary":"+30% ocean movement"},"greatPeople":["Karikala Chola","Thiruvalluvar"],"mergeInto":null},{"id":"nat_iron_086","rosterId":"NAT_IRON_086","name":"Gaul / Celtic Confederation","era":"iron","tier":2,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Celtic","offshootOf":null,"color":"#196F3D","flag":"Golden boar & triskele on green","gov":"GOV_CHIEFDOM","faith":"REL_DRUIDIC","trigger":"From Hallstatt + 8 Woodland provinces","uniqueUnit":{"name":"Gallic Oathsworn","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"Fierce charge bonus in woods/hills"},"greatPeople":["Vercingetorix","Brennus"],"mergeInto":"gauls"},{"id":"nat_iron_087","rosterId":"NAT_IRON_087","name":"Germania (Suebi / Cherusci)","era":"iron","tier":2,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Germanic","offshootOf":null,"color":"#2C3E50","flag":"Wolf & oak-leaf shield on dark grey","gov":"GOV_CHIEFDOM","faith":"REL_NORSE","trigger":"From Únětice + 8 Forest provinces","uniqueUnit":{"name":"Teutoburg Ambushers","replaces_archetype":"UNIT_IRON_SWORDSMAN","effect_summary":"+40% ambush attack in forest"},"greatPeople":["Arminius","Ariovistus"],"mergeInto":"germanic_tribes"},{"id":"nat_iron_088","rosterId":"NAT_IRON_088","name":"Han Dynasty","era":"iron","tier":2,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Sinitic","offshootOf":null,"color":"#B03A2E","flag":"Golden dragon & Han seal on red","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_CONFUCIAN","trigger":"From Zhou + 12 provinces","uniqueUnit":{"name":"Han Repeating-Crossbowmen","replaces_archetype":"UNIT_HORSE_ARCHER","effect_summary":"High rate of fire"},"greatPeople":["Emperor Wu","Zhang Qian"],"mergeInto":null},{"id":"nat_iron_089","rosterId":"NAT_IRON_089","name":"Classic Maya","era":"iron","tier":2,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Mesoamerican","offshootOf":null,"color":"#117864","flag":"Quetzal plume & glyph on jade","gov":"GOV_CITY_STATE","faith":"REL_ANIMISM","trigger":"From Olmec + 6 Jungle provinces","uniqueUnit":{"name":"Holkan Obsidian-Spearmen","replaces_archetype":"UNIT_PHALANX_PIKEMAN","effect_summary":"+25% jungle combat"},"greatPeople":["Pacal the Great","Lady Six Sky"],"mergeInto":"classic_maya"},{"id":"nat_iron_090","rosterId":"NAT_IRON_090","name":"Early Slavs (Venedi)","era":"iron","tier":2,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Slavic","offshootOf":null,"color":"#52BE80","flag":"Kolovrat sun-wheel on forest green","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"Own 6 Eastern Woodland tiles + Tech: Iron Plow","uniqueUnit":{"name":"Slavic Marsh-Skirmishers","replaces_archetype":"UNIT_PHALANX_PIKEMAN","effect_summary":"No forest/marsh movement cost"},"greatPeople":["Samo","Perun-Priest"],"mergeInto":"slavs"},{"id":"nat_medieval_091","rosterId":"NAT_MEDIEVAL_091","name":"Norse / Vikings","era":"medieval","tier":3,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#154360","flag":"Black raven on crimson/gold","gov":"GOV_CHIEFDOM","faith":"REL_NORSE","trigger":"From Vendel + Tech: Longship","uniqueUnit":{"name":"Viking Berserkers","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Frenzy charge, coastal raid bonus"},"greatPeople":["Leif Erikson","Ragnar Lothbrok"],"mergeInto":"vikings"},{"id":"nat_medieval_092","rosterId":"NAT_MEDIEVAL_092","name":"Kievan Rus","era":"medieval","tier":3,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"East Slavic-Norse","offshootOf":null,"color":"#2E86C1","flag":"Golden Rurikid trident on blue","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"From Early Slavs + Own 8 Northern/River tiles","uniqueUnit":{"name":"Rus Druzhina","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Heavy river & snow retinue"},"greatPeople":["Vladimir the Great","Yaroslav the Wise"],"mergeInto":null},{"id":"nat_medieval_093","rosterId":"NAT_MEDIEVAL_093","name":"Novgorod Republic","era":"medieval","tier":3,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"East Slavic","offshootOf":null,"color":"#5DADE2","flag":"Two bears & throne on light blue","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 5 Northern tiles + High fur trade","uniqueUnit":{"name":"Novgorod Ushkuiniki","replaces_archetype":"UNIT_COG_CARAVEL","effect_summary":"River/coastal raider & trader"},"greatPeople":["Alexander Nevsky","Marfa Boretskaya"],"mergeInto":null},{"id":"nat_medieval_094","rosterId":"NAT_MEDIEVAL_094","name":"Kingdom of Scotland","era":"medieval","tier":3,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Celtic-Scots","offshootOf":null,"color":"#1F618D","flag":"White saltire cross on deep blue","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"From Picts + Unify 5 Northern tiles","uniqueUnit":{"name":"Scottish Schiltron","replaces_archetype":"UNIT_LONGBOW_CROSSBOW","effect_summary":"Pike-wall stops heavy knights"},"greatPeople":["Robert the Bruce","William Wallace"],"mergeInto":"kingdom_scotland"},{"id":"nat_medieval_095","rosterId":"NAT_MEDIEVAL_095","name":"Inuit / Thule Expansion","era":"medieval","tier":3,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Inuit","offshootOf":null,"color":"#A9CCE3","flag":"White bear & star on glacier blue","gov":"GOV_BAND","faith":"REL_ANIMISM","trigger":"From Thule + Colonize 4 Arctic coast tiles","uniqueUnit":{"name":"Inuit Umiak Scouts","replaces_archetype":"UNIT_COG_CARAVEL","effect_summary":"Zero Arctic sea attrition"},"greatPeople":["Kiviuq","Qilaluk"],"mergeInto":null},{"id":"nat_medieval_096","rosterId":"NAT_MEDIEVAL_096","name":"Tibetan Empire","era":"medieval","tier":3,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Tibeto-Burman","offshootOf":null,"color":"#922B21","flag":"Snow lions & flaming jewel on red/gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_BUDDHISM","trigger":"From Qiang + Own 8 Plateau/Mtn tiles","uniqueUnit":{"name":"Tibetan Highland Lancers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"High morale in thin air"},"greatPeople":["Songtsen Gampo","Trisong Detsen"],"mergeInto":"tibetan_empire"},{"id":"nat_medieval_097","rosterId":"NAT_MEDIEVAL_097","name":"Inca Empire","era":"medieval","tier":3,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#D4AC0D","flag":"Inti sun-face & rainbow on gold/red","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_SOLAR","trigger":"From Moche + Own 10 Andean tiles","uniqueUnit":{"name":"Inca Chasqui-Warriors","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Fast mountain roads, +25% hill defense"},"greatPeople":["Pachacuti","Huayna Capac"],"mergeInto":null},{"id":"nat_medieval_098","rosterId":"NAT_MEDIEVAL_098","name":"Georgian Kingdom","era":"medieval","tier":3,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Caucasian","offshootOf":null,"color":"#C0392B","flag":"Five-cross banner on white/red","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"From Armenia/Caucasian + 6 Mtn tiles","uniqueUnit":{"name":"Monaspa Heavy Knights","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Elite shock cavalry"},"greatPeople":["Queen Tamar","David IV"],"mergeInto":null},{"id":"nat_medieval_099","rosterId":"NAT_MEDIEVAL_099","name":"Old Swiss Confederacy","era":"medieval","tier":3,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Germanic-Alpine","offshootOf":null,"color":"#B71C1C","flag":"White cross on crimson","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 4 Alpine tiles + Independence decision","uniqueUnit":{"name":"Swiss Halberdiers","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Crushes knights, high discipline"},"greatPeople":["William Tell","Arnold von Winkelried"],"mergeInto":null},{"id":"nat_medieval_100","rosterId":"NAT_MEDIEVAL_100","name":"Kingdom of Abyssinia (Ethiopia)","era":"medieval","tier":3,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Ethio-Semitic","offshootOf":null,"color":"#7D3C98","flag":"Lion of Judah & cross on gold/green","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"From Aksum + 7 Highland tiles","uniqueUnit":{"name":"Abyssinian Highlanders","replaces_archetype":"UNIT_LONGBOW_CROSSBOW","effect_summary":"+30% mountain ambush"},"greatPeople":["Lalibela","Yekuno Amlak"],"mergeInto":null},{"id":"nat_medieval_101","rosterId":"NAT_MEDIEVAL_101","name":"Mongol Empire","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Mongolic","offshootOf":null,"color":"#AF601A","flag":"White falcon & 9-tail standard on gold","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"From Xiongnu + Own 12 Steppe/Plains tiles","uniqueUnit":{"name":"Mongol Mangudai","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Fires 360° at gallop, fast siege"},"greatPeople":["Genghis Khan","Subutai"],"mergeInto":null},{"id":"nat_medieval_102","rosterId":"NAT_MEDIEVAL_102","name":"Göktürk Khaganate","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Turkic","offshootOf":null,"color":"#2471A3","flag":"Golden wolf head on celestial blue","gov":"GOV_STEPPE_HORDE","faith":"REL_SKY_FATHER","trigger":"Own 10 Steppe tiles + Tech: Stirrup Mastery","uniqueUnit":{"name":"Göktürk Heavy Horse-Archers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Superior mobility"},"greatPeople":["Bumin Qaghan","Tonyukuk"],"mergeInto":null},{"id":"nat_medieval_103","rosterId":"NAT_MEDIEVAL_103","name":"Golden Horde","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Mongol-Turkic","offshootOf":null,"color":"#B9770E","flag":"Golden tamga & crescent on crimson","gov":"GOV_STEPPE_HORDE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Mongol + Control Pontic/Volga steppe","uniqueUnit":{"name":"Horde Steppe Lancers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"+30% plains shock damage"},"greatPeople":["Batu Khan","Uzbeg Khan"],"mergeInto":null},{"id":"nat_medieval_104","rosterId":"NAT_MEDIEVAL_104","name":"Magyar / Kingdom of Hungary","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Finno-Ugric / Hungarian","offshootOf":null,"color":"#1E8449","flag":"Red-white stripes & double cross","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 7 Pannonian/Plains tiles + Convert/Settle","uniqueUnit":{"name":"Magyar Horse-Archers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Fast raiding & feigned retreat"},"greatPeople":["Árpád","Stephen I"],"mergeInto":null},{"id":"nat_medieval_105","rosterId":"NAT_MEDIEVAL_105","name":"Timurid Empire","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Turco-Mongol","offshootOf":null,"color":"#5B2C6F","flag":"Three concentric rings (Timur) on black/gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 10 Central Asian/Plains tiles","uniqueUnit":{"name":"Timurid War-Elephants & Cav","replaces_archetype":"UNIT_TREBUCHET","effect_summary":"Terrifying siege & charge"},"greatPeople":["Timur (Tamerlane)","Ulugh Beg"],"mergeInto":null},{"id":"nat_medieval_106","rosterId":"NAT_MEDIEVAL_106","name":"Arab Caliphate (Rashidun / Abbasid)","era":"medieval","tier":3,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Arab","offshootOf":null,"color":"#145A32","flag":"Black/White/Green standard & calligraphy","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 10 Desert/Trade tiles + Faith: Islam","uniqueUnit":{"name":"Mamluk Heavy Cavalry","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Elite mounted shock & desert endurance"},"greatPeople":["Saladin","Al-Khwarizmi"],"mergeInto":null},{"id":"nat_medieval_107","rosterId":"NAT_MEDIEVAL_107","name":"Mali Empire","era":"medieval","tier":3,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Mandé","offshootOf":null,"color":"#F39C12","flag":"Golden sun & bow on ochre","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 7 Savanna/Desert edge + 2 Gold mines","uniqueUnit":{"name":"Mandé Sofa Cavalry","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"+35% gold trade & caravan protection"},"greatPeople":["Mansa Musa","Sundiata Keita"],"mergeInto":null},{"id":"nat_medieval_108","rosterId":"NAT_MEDIEVAL_108","name":"Almoravid / Almohad Caliphate","era":"medieval","tier":3,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Berber","offshootOf":null,"color":"#1B4F72","flag":"Square geometric seal on indigo/gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Garamantes/Berber + 8 Desert/Coast tiles","uniqueUnit":{"name":"Berber Camel-Lancers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Zero desert attrition, anti-horse"},"greatPeople":["Yusuf ibn Tashfin","Ibn Khaldun"],"mergeInto":null},{"id":"nat_medieval_109","rosterId":"NAT_MEDIEVAL_109","name":"Mamluk Sultanate","era":"medieval","tier":3,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Circassian-Turkic","offshootOf":null,"color":"#D4AC0D","flag":"Golden cup/fleur-de-lis on yellow/red","gov":"GOV_JUNTA","faith":"REL_ABRAHAMIC_ISL","trigger":"Control Nile/Levant desert tiles + High military","uniqueUnit":{"name":"Royal Mamluk Archers","replaces_archetype":"UNIT_LONGBOW_CROSSBOW","effect_summary":"Rapid horse-archer volley"},"greatPeople":["Baibars","Qutuz"],"mergeInto":null},{"id":"nat_medieval_110","rosterId":"NAT_MEDIEVAL_110","name":"Sultanate of Rum / Seljuk","era":"medieval","tier":3,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Turkic","offshootOf":null,"color":"#1F618D","flag":"Double-headed eagle & crescent on blue","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_ISL","trigger":"From Göktürk + Own 8 Anatolian/Arid tiles","uniqueUnit":{"name":"Seljuk Sipahis","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Fast maneuver & bow/lance combo"},"greatPeople":["Alp Arslan","Rumi"],"mergeInto":null},{"id":"nat_medieval_111","rosterId":"NAT_MEDIEVAL_111","name":"Byzantine Empire","era":"medieval","tier":3,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Greco-Roman","offshootOf":null,"color":"#6C3483","flag":"Double-headed imperial eagle on purple","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_CHR","trigger":"From Rome + Hold Constantinople/Aegean","uniqueUnit":{"name":"Varangian Guard & Greek Fire","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Burns enemy ships, elite guard"},"greatPeople":["Justinian I","Basil II"],"mergeInto":null},{"id":"nat_medieval_112","rosterId":"NAT_MEDIEVAL_112","name":"Republic of Venice","era":"medieval","tier":3,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Italic","offshootOf":null,"color":"#2471A3","flag":"Winged Lion of St. Mark on blue/gold","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 4 Coastal/Island tiles + 4 Trade hubs","uniqueUnit":{"name":"Venetian Galeass","replaces_archetype":"UNIT_COG_CARAVEL","effect_summary":"Dominant Mediterranean naval artillery/ram"},"greatPeople":["Enrico Dandolo","Marco Polo"],"mergeInto":null},{"id":"nat_medieval_113","rosterId":"NAT_MEDIEVAL_113","name":"Kamakura / Ashikaga Japan","era":"medieval","tier":3,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#C0392B","flag":"Mon crest & crossed fans on red/white","gov":"GOV_FEUDAL","faith":"REL_BUDDHISM","trigger":"From Yamato + Unify 8 Island/Coast tiles","uniqueUnit":{"name":"Samurai Mounted Archers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"High honor, devastating bow/katana"},"greatPeople":["Minamoto no Yoritomo","Miyamoto Musashi"],"mergeInto":null},{"id":"nat_medieval_114","rosterId":"NAT_MEDIEVAL_114","name":"Chola Empire (Imperial)","era":"medieval","tier":3,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Dravidian","offshootOf":null,"color":"#D68910","flag":"Tiger, fish & bow on royal gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_VEDIC","trigger":"From Chola + Own 8 Indian/SE Asian coast tiles","uniqueUnit":{"name":"Chola Ocean Armada","replaces_archetype":"UNIT_COG_CARAVEL","effect_summary":"Long-range naval invasion capacity"},"greatPeople":["Rajaraja I","Rajendra I"],"mergeInto":null},{"id":"nat_medieval_115","rosterId":"NAT_MEDIEVAL_115","name":"Majapahit Empire","era":"medieval","tier":3,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Javanese-Austronesian","offshootOf":null,"color":"#922B21","flag":"Surya Majapahit sun-emblem on red/white","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_VEDIC","trigger":"Own 6 Archipelago/Coastal tiles + Spice trade","uniqueUnit":{"name":"Djong Ocean Warship","replaces_archetype":"UNIT_COG_CARAVEL","effect_summary":"Massive cargo & naval bombardment"},"greatPeople":["Gajah Mada","Hayam Wuruk"],"mergeInto":null},{"id":"nat_medieval_116","rosterId":"NAT_MEDIEVAL_116","name":"Kingdom of England","era":"medieval","tier":3,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Anglo-Saxon / Norman","offshootOf":null,"color":"#C0392B","flag":"Three golden lions on crimson","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 8 Woodland/Temperate tiles + Tech: Longbow","uniqueUnit":{"name":"English Longbowmen","replaces_archetype":"UNIT_LONGBOW_CROSSBOW","effect_summary":"Extreme range, pierces mail/plate"},"greatPeople":["Richard the Lionheart","Henry V"],"mergeInto":null},{"id":"nat_medieval_117","rosterId":"NAT_MEDIEVAL_117","name":"Kingdom of France","era":"medieval","tier":3,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Frankish-French","offshootOf":null,"color":"#1F618D","flag":"Golden fleurs-de-lis on royal blue","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 9 Woodland/River tiles + Feudal vassals","uniqueUnit":{"name":"French Gendarmes","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Heavy shock charge, high armor"},"greatPeople":["Charlemagne","Joan of Arc"],"mergeInto":null},{"id":"nat_medieval_118","rosterId":"NAT_MEDIEVAL_118","name":"Holy Roman Empire","era":"medieval","tier":3,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Germanic","offshootOf":null,"color":"#D4AC0D","flag":"Black double-eagle on gold","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"From Germania + Own 10 Central Euro tiles","uniqueUnit":{"name":"Teutonic / Imperial Knights","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"High discipline & crusade/morale bonus"},"greatPeople":["Otto I","Frederick Barbarossa"],"mergeInto":null},{"id":"nat_medieval_119","rosterId":"NAT_MEDIEVAL_119","name":"Aztec Empire (Mexica)","era":"medieval","tier":3,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Mesoamerican","offshootOf":null,"color":"#117864","flag":"Eagle on cactus & serpent on jade/gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ANIMISM","trigger":"From Maya/Olmec + Own 7 Highland/Jungle tiles","uniqueUnit":{"name":"Jaguar & Eagle Warriors","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Captures captives, +25% jungle/woods"},"greatPeople":["Moctezuma I","Nezahualcoyotl"],"mergeInto":null},{"id":"nat_medieval_120","rosterId":"NAT_MEDIEVAL_120","name":"Tang / Song Dynasty","era":"medieval","tier":3,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Sinitic","offshootOf":null,"color":"#B03A2E","flag":"Golden dragon on vermilion","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_CONFUCIAN","trigger":"From Han + Own 12 provinces + Tech: Gunpowder","uniqueUnit":{"name":"Fire-Lance / Song Crossbowmen","replaces_archetype":"UNIT_LONGBOW_CROSSBOW","effect_summary":"Early gunpowder shock/ranged"},"greatPeople":["Emperor Taizong","Shen Kuo"],"mergeInto":null},{"id":"nat_renaissance_121","rosterId":"NAT_RENAISSANCE_121","name":"Tsardom of Russia","era":"renaissance","tier":4,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"East Slavic","offshootOf":null,"color":"#1B4F72","flag":"Double-headed eagle on gold/black","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"From Kievan Rus / Novgorod + Own 12 tiles","uniqueUnit":{"name":"Streltsy Musketeers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Uses bardiche axe as rest, steady volley"},"greatPeople":["Ivan the Terrible","Peter the Great"],"mergeInto":null},{"id":"nat_renaissance_122","rosterId":"NAT_RENAISSANCE_122","name":"Kingdom of Denmark-Norway","era":"renaissance","tier":4,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#922B21","flag":"White Nordic cross on red","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"From Norse + Own 6 Arctic/North Sea tiles","uniqueUnit":{"name":"Nordic Coastal Galleon","replaces_archetype":"UNIT_GALLEON","effect_summary":"Strong in cold seas & straits"},"greatPeople":["Christian IV","Tycho Brahe"],"mergeInto":null},{"id":"nat_renaissance_123","rosterId":"NAT_RENAISSANCE_123","name":"Great Britain","era":"renaissance","tier":4,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"British","offshootOf":null,"color":"#154360","flag":"Crossed St. George & St. Andrew","gov":"GOV_CONST_MONARCHY","faith":"REL_ABRAHAMIC_CHR","trigger":"From Scotland or England + Unify Britain","uniqueUnit":{"name":"Highland Black Watch","replaces_archetype":"UNIT_PIKE_AND_SHOT","effect_summary":"Fierce bayonet/claymore charge"},"greatPeople":["James VI/I","Isaac Newton"],"mergeInto":null},{"id":"nat_renaissance_124","rosterId":"NAT_RENAISSANCE_124","name":"Siberian Khanate","era":"renaissance","tier":4,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Turkic-Siberian","offshootOf":null,"color":"#5D6D7E","flag":"Falcon & bow on slate","gov":"GOV_STEPPE_HORDE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 8 Siberian/Tundra tiles + Fur trade","uniqueUnit":{"name":"Siberian Sharpshooters","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"High accuracy in woods/snow"},"greatPeople":["Kuchum Khan","Yermak"],"mergeInto":null},{"id":"nat_renaissance_125","rosterId":"NAT_RENAISSANCE_125","name":"Hudson / Arctic Trappers","era":"renaissance","tier":4,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Inuit / Indigenous-Arctic","offshootOf":null,"color":"#85C1E9","flag":"Polar bear & compass on blue","gov":"GOV_CORP_SYNDICATE","faith":"IDEO_LIBERALISM","trigger":"Own 6 Arctic/Subarctic tiles + 3 Fur/Whale nodes","uniqueUnit":{"name":"Arctic Rangers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Zero winter attrition, +25% recon"},"greatPeople":["Henry Hudson","Kallihirua"],"mergeInto":null},{"id":"nat_renaissance_126","rosterId":"NAT_RENAISSANCE_126","name":"Safavid Empire","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Iranian","offshootOf":null,"color":"#1E8449","flag":"Lion & sun with sword on green/gold","gov":"GOV_THEOCRACY","faith":"REL_ABRAHAMIC_ISL","trigger":"From Persia/Armenia + Own 8 Mtn/Persia tiles","uniqueUnit":{"name":"Qizilbash Cavalry","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Red-hat shock horsemen, high morale"},"greatPeople":["Ismail I","Abbas the Great"],"mergeInto":null},{"id":"nat_renaissance_127","rosterId":"NAT_RENAISSANCE_127","name":"Mughal Empire","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Indo-Persian","offshootOf":null,"color":"#D68910","flag":"Peacock & crescent on saffron/gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 10 Northern India/Mtn tiles + Gunpowder","uniqueUnit":{"name":"Mughal Culverin Artillery","replaces_archetype":"UNIT_CANNON_BATTERY","effect_summary":"Heavy siege & field guns"},"greatPeople":["Akbar the Great","Babur"],"mergeInto":null},{"id":"nat_renaissance_128","rosterId":"NAT_RENAISSANCE_128","name":"Kingdom of Piedmont-Sardinia","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Italic-Alpine","offshootOf":null,"color":"#2980B9","flag":"White cross on Savoy blue","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 5 Alpine tiles + High military discipline","uniqueUnit":{"name":"Alpine Fusiliers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"+25% combat in mountains"},"greatPeople":["Victor Amadeus II","Camillo Cavour"],"mergeInto":null},{"id":"nat_renaissance_129","rosterId":"NAT_RENAISSANCE_129","name":"Inca Neo-State (Vilcabamba)","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#B7950B","flag":"Sun & llautu fringe on crimson/gold","gov":"GOV_FEUDAL","faith":"REL_SOLAR","trigger":"From Inca + Hold 6 Highland provinces","uniqueUnit":{"name":"Andean Sling-Musketeers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"High mountain defense & mobility"},"greatPeople":["Túpac Amaru I","Manco Inca"],"mergeInto":null},{"id":"nat_renaissance_130","rosterId":"NAT_RENAISSANCE_130","name":"Tibetan Ganden Phodrang","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Tibeto-Burman","offshootOf":null,"color":"#7D3C98","flag":"Lotus & wheel on maroon/gold","gov":"GOV_THEOCRACY","faith":"REL_BUDDHISM","trigger":"From Tibetan + Influence: 150","uniqueUnit":{"name":"Monastery Guard Musketeers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"High stability & defense"},"greatPeople":["5th Dalai Lama","Lobsang Gyatso"],"mergeInto":null},{"id":"nat_renaissance_131","rosterId":"NAT_RENAISSANCE_131","name":"Polish-Lithuanian Commonwealth","era":"renaissance","tier":4,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Polish-Lithuanian","offshootOf":null,"color":"#922B21","flag":"White eagle & Vytis knight on crimson","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 9 Plains/Central Euro tiles + Elective crown","uniqueUnit":{"name":"Winged Hussars","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Most devastating cavalry charge in era"},"greatPeople":["Jan III Sobieski","Nicolaus Copernicus"],"mergeInto":null},{"id":"nat_renaissance_132","rosterId":"NAT_RENAISSANCE_132","name":"Dzungar Khanate","era":"renaissance","tier":4,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Oirat-Mongol","offshootOf":null,"color":"#2471A3","flag":"Sun, moon & Oirat crest on blue/gold","gov":"GOV_STEPPE_HORDE","faith":"REL_BUDDHISM","trigger":"From Mongol/Timurid + 10 Steppe tiles","uniqueUnit":{"name":"Dzungar Cannon-Cavalry","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Fast steppe horsemen with light guns"},"greatPeople":["Galdan Boshugtu","Tsewang Rabtan"],"mergeInto":null},{"id":"nat_renaissance_133","rosterId":"NAT_RENAISSANCE_133","name":"Cossack Hetmanate","era":"renaissance","tier":4,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"East Slavic-Steppe","offshootOf":null,"color":"#D4AC0D","flag":"Cossack with musket on blue/gold","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 6 Steppe/River tiles + Freedom decision","uniqueUnit":{"name":"Zaporozhian Cossacks","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Rapid river/plains raids & skirmish"},"greatPeople":["Bohdan Khmelnytsky","Ivan Mazepa"],"mergeInto":null},{"id":"nat_renaissance_134","rosterId":"NAT_RENAISSANCE_134","name":"Comanche / Plains Confederacy","era":"renaissance","tier":4,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Plains Amerindian","offshootOf":null,"color":"#A04000","flag":"Crossed lances & sun on rust/gold","gov":"GOV_STEPPE_HORDE","faith":"REL_ANIMISM","trigger":"Own 8 Great Plains tiles + Horse trade/capture","uniqueUnit":{"name":"Comanche Mounted Bowmen","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Unmatched horse agility"},"greatPeople":["Iron Jacket","Quanah Parker"],"mergeInto":null},{"id":"nat_renaissance_135","rosterId":"NAT_RENAISSANCE_135","name":"Qing Dynasty (Early)","era":"renaissance","tier":4,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Manchu","offshootOf":null,"color":"#F1C40F","flag":"Eight Banners & golden dragon on yellow","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_CONFUCIAN","trigger":"Own 12 Steppe/Northern tiles + Banner corps","uniqueUnit":{"name":"Manchu Eight-Banner Cavalry","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"High discipline & shock"},"greatPeople":["Kangxi Emperor","Nurhaci"],"mergeInto":null},{"id":"nat_renaissance_136","rosterId":"NAT_RENAISSANCE_136","name":"Ottoman Empire","era":"renaissance","tier":4,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Turkic-Anatolian","offshootOf":null,"color":"#922B21","flag":"Crescent & star / Tuğra on crimson","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 10 Anatolian/Desert/Coast tiles + Gunpowder","uniqueUnit":{"name":"Janissaries","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Elite professional infantry, +20% combat"},"greatPeople":["Suleiman the Magnificent","Mimar Sinan"],"mergeInto":null},{"id":"nat_renaissance_137","rosterId":"NAT_RENAISSANCE_137","name":"Moroccan Sultanate (Saadi/Alaouite)","era":"renaissance","tier":4,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Berber-Arab","offshootOf":null,"color":"#78281F","flag":"Pentagram/seal on crimson/gold","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Almoravid/Maghreb + 7 Desert/Coast tiles","uniqueUnit":{"name":"Saadi Arquebusiers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Strong desert & coastal defense"},"greatPeople":["Ahmad al-Mansur","Ismail Ibn Sharif"],"mergeInto":null},{"id":"nat_renaissance_138","rosterId":"NAT_RENAISSANCE_138","name":"Songhai Empire","era":"renaissance","tier":4,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Songhai","offshootOf":null,"color":"#B9770E","flag":"Golden spear & crescent on ochre","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Mali + Control Niger/Desert trade","uniqueUnit":{"name":"Songhai Armored Cavalry","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"+25% trade & river-desert shock"},"greatPeople":["Askia the Great","Sonni Ali"],"mergeInto":null},{"id":"nat_renaissance_139","rosterId":"NAT_RENAISSANCE_139","name":"Omani Empire","era":"renaissance","tier":4,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Arab","offshootOf":null,"color":"#922B21","flag":"Crossed scimitars & khanjar on red/white","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 5 Desert/Indian Ocean coast tiles","uniqueUnit":{"name":"Omani Ocean Frigate","replaces_archetype":"UNIT_GALLEON","effect_summary":"Dominates Indian Ocean trade lanes"},"greatPeople":["Sultan bin Saif","Sayyid Said"],"mergeInto":null},{"id":"nat_renaissance_140","rosterId":"NAT_RENAISSANCE_140","name":"Maratha Empire","era":"renaissance","tier":4,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Marathi","offshootOf":null,"color":"#E67E22","flag":"Bhagwa saffron swallowtail flag","gov":"GOV_FEUDAL","faith":"REL_VEDIC","trigger":"Own 8 Deccan/Western tiles + Hill/Arid forts","uniqueUnit":{"name":"Maratha Light Cavalry (Bargirs)","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Fast guerrilla raids & supply"},"greatPeople":["Shivaji Maharaj","Baji Rao I"],"mergeInto":null},{"id":"nat_renaissance_141","rosterId":"NAT_RENAISSANCE_141","name":"Spanish Empire","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Castilian-Spanish","offshootOf":null,"color":"#F1C40F","flag":"Quartered Castile & León / Burgundy cross","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 8 Iberian/Coastal tiles + Tech: Ocean Galleon","uniqueUnit":{"name":"Spanish Tercio","replaces_archetype":"UNIT_PIKE_AND_SHOT","effect_summary":"Pike/musket square resists cavalry & infantry"},"greatPeople":["Hernán Cortés","Charles V"],"mergeInto":null},{"id":"nat_renaissance_142","rosterId":"NAT_RENAISSANCE_142","name":"Portuguese Maritime Empire","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Portuguese","offshootOf":null,"color":"#1E8449","flag":"Armillary sphere & 5 shields on white/blue","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 5 Atlantic/Coastal tiles + Tech: Caravel/Navigation","uniqueUnit":{"name":"Portuguese Carrack","replaces_archetype":"UNIT_GALLEON","effect_summary":"Extreme naval range & trade post creation"},"greatPeople":["Vasco da Gama","Afonso de Albuquerque"],"mergeInto":null},{"id":"nat_renaissance_143","rosterId":"NAT_RENAISSANCE_143","name":"Dutch Republic","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Dutch","offshootOf":null,"color":"#E67E22","flag":"Orange, white & blue tricolor / Lion","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 5 Low-Country/Coastal tiles + High trade","uniqueUnit":{"name":"Dutch Fluyt & Pike-Musketeers","replaces_archetype":"UNIT_GALLEON","effect_summary":"Cheap trade/war fleet"},"greatPeople":["Michiel de Ruyter","William of Orange"],"mergeInto":null},{"id":"nat_renaissance_144","rosterId":"NAT_RENAISSANCE_144","name":"Tokugawa Shogunate","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#2C3E50","flag":"Three hollyhock leaves (Aoi) on dark blue","gov":"GOV_FEUDAL","faith":"REL_BUDDHISM","trigger":"From Kamakura/Ashikaga + Unify Japan","uniqueUnit":{"name":"Tokugawa Matchlock Samurai","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"High discipline & coastal defense"},"greatPeople":["Tokugawa Ieyasu","Date Masamune"],"mergeInto":null},{"id":"nat_renaissance_145","rosterId":"NAT_RENAISSANCE_145","name":"Lusophone Atlantic Syndicate","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Lusophone / Atlantic","offshootOf":null,"color":"#117864","flag":"Globe & cross on green/gold","gov":"GOV_CONST_MONARCHY","faith":"REL_ABRAHAMIC_CHR","trigger":"From Portuguese + Own 6 Overseas/Coastal tiles","uniqueUnit":{"name":"Atlantic Privateers","replaces_archetype":"UNIT_GALLEON","effect_summary":"Captures gold/trade from rival ships"},"greatPeople":["Prince Henry","Luís de Camões"],"mergeInto":null},{"id":"nat_renaissance_146","rosterId":"NAT_RENAISSANCE_146","name":"Kingdom of France (Bourbon)","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"French","offshootOf":null,"color":"#154360","flag":"Three gold fleurs-de-lis on royal blue","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"From France + Own 10 tiles + High prestige","uniqueUnit":{"name":"French Royal Musketeers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"+20% shock & prestige gain"},"greatPeople":["Louis XIV","Cardinal Richelieu"],"mergeInto":null},{"id":"nat_renaissance_147","rosterId":"NAT_RENAISSANCE_147","name":"Swedish Empire","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"North Germanic","offshootOf":null,"color":"#2874A6","flag":"Yellow Nordic cross on blue","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 7 Baltic/Woodland tiles + Tech: Salvo Volley","uniqueUnit":{"name":"Swedish Carolean","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Aggressive bayonet charge after close volley"},"greatPeople":["Gustavus Adolphus","Charles XII"],"mergeInto":null},{"id":"nat_renaissance_148","rosterId":"NAT_RENAISSANCE_148","name":"Kingdom of Prussia","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Germanic","offshootOf":null,"color":"#1C2833","flag":"Black eagle on white/black","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"From HRE/Germania + Own 7 North German tiles","uniqueUnit":{"name":"Prussian Line Infantry","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Rapid reload & highest drill discipline"},"greatPeople":["Frederick the Great","Hohenzollern"],"mergeInto":null},{"id":"nat_renaissance_149","rosterId":"NAT_RENAISSANCE_149","name":"Ming Dynasty","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Sinitic","offshootOf":null,"color":"#C0392B","flag":"Golden dragon & sun on vermilion","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_CONFUCIAN","trigger":"From Tang/Song + Own 12 provinces","uniqueUnit":{"name":"Ming Three-Eyed Gun & Fire-Cart","replaces_archetype":"UNIT_CANNON_BATTERY","effect_summary":"Anti-cavalry volley & siege"},"greatPeople":["Yongle Emperor","Qi Jiguang"],"mergeInto":null},{"id":"nat_renaissance_150","rosterId":"NAT_RENAISSANCE_150","name":"Iroquois Confederacy (Haudenosaunee)","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Iroquoian","offshootOf":null,"color":"#4A235A","flag":"Hiawatha wampum belt & white pine on purple","gov":"GOV_REPUBLIC","faith":"REL_ANIMISM","trigger":"Own 6 Eastern Woodland tiles + Great Law of Peace","uniqueUnit":{"name":"Iroquois Forest Rangers","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Stealth, ambush & fast woods move"},"greatPeople":["Deganawida","Joseph Brant"],"mergeInto":null},{"id":"nat_industrial_151","rosterId":"NAT_INDUSTRIAL_151","name":"Russian Empire / Soviet Union","era":"industrial","tier":5,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"East Slavic","offshootOf":null,"color":"#922B21","flag":"Double-eagle or Hammer & Sickle on crimson","gov":"GOV_VANGUARD","faith":"IDEO_SOCIALISM","trigger":"From Tsardom of Russia + Own 14 tiles","uniqueUnit":{"name":"T-34 / Guards Winter Division","replaces_archetype":"UNIT_ARMORED_TANK","effect_summary":"Sloped armor, zero snow penalty"},"greatPeople":["Georgy Zhukov","Dmitri Mendeleev"],"mergeInto":null},{"id":"nat_industrial_152","rosterId":"NAT_INDUSTRIAL_152","name":"British Empire","era":"industrial","tier":5,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"British","offshootOf":null,"color":"#1B4F72","flag":"Red/Blue Ensign with Union Jack","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From Great Britain + 12 provinces / colonies","uniqueUnit":{"name":"Royal Marine Polar & Cruiser","replaces_archetype":"UNIT_BATTLESHIP_CARRIER","effect_summary":"Long-range global projection"},"greatPeople":["Winston Churchill","Ernest Shackleton"],"mergeInto":null},{"id":"nat_industrial_153","rosterId":"NAT_INDUSTRIAL_153","name":"United Kingdoms of Sweden & Norway","era":"industrial","tier":5,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#2874A6","flag":"Union mark Nordic cross flag","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From Denmark-Norway or Swedish Empire","uniqueUnit":{"name":"Arctic Jaeger Ski-Troops","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Fast winter ambush & recon"},"greatPeople":["Roald Amundsen","Fridtjof Nansen"],"mergeInto":null},{"id":"nat_industrial_154","rosterId":"NAT_INDUSTRIAL_154","name":"Dominion of Canada","era":"industrial","tier":5,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Anglo-Canadian / Arctic","offshootOf":null,"color":"#C0392B","flag":"Red Ensign with shield on red","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"Own 8 Northern/Arctic tiles + Transcontinental rail","uniqueUnit":{"name":"Canadian Mountie / Arctic Rangers","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High endurance in cold/wilderness"},"greatPeople":["Arthur Currie","Vil Stefansson"],"mergeInto":null},{"id":"nat_industrial_155","rosterId":"NAT_INDUSTRIAL_155","name":"Finnish Republic (Winter War)","era":"industrial","tier":5,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Finno-Ugric","offshootOf":null,"color":"#1B4F72","flag":"Blue Nordic cross on snow white","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Finnic + Own 5 Arctic/Taiga tiles","uniqueUnit":{"name":"Sisu Ski-Snipers (Motti)","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"+40% defense in snow/forests"},"greatPeople":["Carl Gustaf Mannerheim","Simo Häyhä"],"mergeInto":null},{"id":"nat_industrial_156","rosterId":"NAT_INDUSTRIAL_156","name":"Kingdom of Italy (Risorgimento)","era":"industrial","tier":5,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Italic","offshootOf":null,"color":"#1E8449","flag":"Green, white & red tricolor with Savoy crest","gov":"GOV_CONST_MONARCHY","faith":"IDEO_NATIONALISM","trigger":"From Piedmont-Sardinia + Unify 7 Italic/Mtn tiles","uniqueUnit":{"name":"Alpini Mountain Corps","replaces_archetype":"UNIT_ARTILLERY_CORPS","effect_summary":"Pack artillery & high-altitude attack"},"greatPeople":["Giuseppe Garibaldi","Camillo Cavour"],"mergeInto":null},{"id":"nat_industrial_157","rosterId":"NAT_INDUSTRIAL_157","name":"Swiss Neutral Republic","era":"industrial","tier":5,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Swiss-Alpine","offshootOf":null,"color":"#B71C1C","flag":"White cross on red","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Old Swiss Confederacy + Fortify Alpine passes","uniqueUnit":{"name":"Alpine Redoubt Garrison","replaces_archetype":"UNIT_ARTILLERY_CORPS","effect_summary":"+45% mountain fort defense"},"greatPeople":["Henri Guisan","Louis Chevrolet"],"mergeInto":null},{"id":"nat_industrial_158","rosterId":"NAT_INDUSTRIAL_158","name":"Republic of Peru / Andes","era":"industrial","tier":5,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#C0392B","flag":"Red-white-red vertical tricolor with coat of arms","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Inca Neo-State + Own 6 Andean/Coast tiles","uniqueUnit":{"name":"Andean Cazadores","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High movement in mountains"},"greatPeople":["José de San Martín","Ramón Castilla"],"mergeInto":null},{"id":"nat_industrial_159","rosterId":"NAT_INDUSTRIAL_159","name":"Qajar / Pahlavi Iran","era":"industrial","tier":5,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Iranian","offshootOf":null,"color":"#145A32","flag":"Green, white & red with Lion and Sun","gov":"GOV_ABSOLUTE","faith":"IDEO_NATIONALISM","trigger":"From Safavid/Persia + Own 8 Iranian/Mtn tiles","uniqueUnit":{"name":"Persian Cossack Brigade","replaces_archetype":"UNIT_ARMORED_TANK","effect_summary":"Fast highland & border patrol"},"greatPeople":["Reza Shah","Amir Kabir"],"mergeInto":null},{"id":"nat_industrial_160","rosterId":"NAT_INDUSTRIAL_160","name":"Kingdom of Nepal / Himalayas","era":"industrial","tier":5,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Indo-Aryan / Tibeto-Burman","offshootOf":null,"color":"#900C3F","flag":"Double crimson pennant with sun & moon","gov":"GOV_CONST_MONARCHY","faith":"REL_VEDIC","trigger":"Own 4 Himalayan tiles + High martial reputation","uniqueUnit":{"name":"Gurkha Rifles","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Fearless melee/assault, high morale"},"greatPeople":["Prithvi Narayan Shah","Bir Shamsher"],"mergeInto":null},{"id":"nat_industrial_161","rosterId":"NAT_INDUSTRIAL_161","name":"United States of America","era":"industrial","tier":5,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"American","offshootOf":null,"color":"#1F618D","flag":"Stars and stripes on deep navy/red","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"Own 10 Plains/Frontier tiles + Tech: Industrial Factory","uniqueUnit":{"name":"Sherman & Cavalry / Airborne","replaces_archetype":"UNIT_ARMORED_TANK","effect_summary":"High production & supply reach"},"greatPeople":["Abraham Lincoln","Dwight D. Eisenhower"],"mergeInto":null},{"id":"nat_industrial_162","rosterId":"NAT_INDUSTRIAL_162","name":"German Empire / German Reich","era":"industrial","tier":5,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Germanic","offshootOf":null,"color":"#2C3E50","flag":"Black-white-red tricolour with imperial eagle","gov":"GOV_VANGUARD","faith":"IDEO_NATIONALISM","trigger":"From Prussia + Own 10 Central Euro/Plains tiles","uniqueUnit":{"name":"Panzer Blitzkrieg Division","replaces_archetype":"UNIT_ARMORED_TANK","effect_summary":"High speed, encirclement shock"},"greatPeople":["Otto von Bismarck","Heinz Guderian"],"mergeInto":null},{"id":"nat_industrial_163","rosterId":"NAT_INDUSTRIAL_163","name":"Republic of China / Beiyang","era":"industrial","tier":5,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Sinitic","offshootOf":null,"color":"#B03A2E","flag":"Blue sky white sun or five-color banner","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Qing + Own 12 Plains/River tiles","uniqueUnit":{"name":"NRA Mechanized & Infantry","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High manpower pool"},"greatPeople":["Sun Yat-sen","Chiang Kai-shek"],"mergeInto":null},{"id":"nat_industrial_164","rosterId":"NAT_INDUSTRIAL_164","name":"Second Polish Republic","era":"industrial","tier":5,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Polish","offshootOf":null,"color":"#C0392B","flag":"White over crimson bicolor with white eagle","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Polish-Lithuanian + Own 6 Plains tiles","uniqueUnit":{"name":"Polish Uhlan & Rifle Corps","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High counter-attack morale"},"greatPeople":["Józef Piłsudski","Marie Curie"],"mergeInto":null},{"id":"nat_industrial_165","rosterId":"NAT_INDUSTRIAL_165","name":"Argentine Republic (Pampas)","era":"industrial","tier":5,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Rioplatense","offshootOf":null,"color":"#5DADE2","flag":"Sky blue, white, sky blue with Sun of May","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"Own 7 Pampas/Plains tiles + Agriculture/Cattle boom","uniqueUnit":{"name":"Pampas Lancers & Rifles","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"+25% plains food/trade output"},"greatPeople":["José de San Martín","Domingo Sarmiento"],"mergeInto":null},{"id":"nat_industrial_166","rosterId":"NAT_INDUSTRIAL_166","name":"Republic of Turkey","era":"industrial","tier":5,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Turkic-Anatolian","offshootOf":null,"color":"#922B21","flag":"Red flag with white crescent and star","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Ottoman Empire + Own 8 Anatolian/Arid tiles","uniqueUnit":{"name":"Anatolian Infantry & Artillery","replaces_archetype":"UNIT_ARTILLERY_CORPS","effect_summary":"Strong defensive fortifications"},"greatPeople":["Mustafa Kemal Atatürk","Ismet İnönü"],"mergeInto":null},{"id":"nat_industrial_167","rosterId":"NAT_INDUSTRIAL_167","name":"Kingdom of Egypt (Modernizing)","era":"industrial","tier":5,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Egyptian","offshootOf":null,"color":"#145A32","flag":"Green flag with crescent and three stars","gov":"GOV_CONST_MONARCHY","faith":"IDEO_NATIONALISM","trigger":"Own 6 Nile/Desert tiles + Canal/Cotton trade","uniqueUnit":{"name":"Nile Desert Rifles","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High desert supply & defense"},"greatPeople":["Muhammad Ali Pasha","Talaat Harb"],"mergeInto":null},{"id":"nat_industrial_168","rosterId":"NAT_INDUSTRIAL_168","name":"Kingdom of Hejaz & Nejd (Saudi)","era":"industrial","tier":5,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Arab","offshootOf":null,"color":"#1E8449","flag":"Green banner with sword and inscription","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_ISL","trigger":"Own 7 Arabian Desert tiles + Unify Oasis tribes","uniqueUnit":{"name":"Ikhwan Desert Raiders","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Fast desert movement & ambush"},"greatPeople":["Abdulaziz Al Saud","Lawrence-Ally"],"mergeInto":null},{"id":"nat_industrial_169","rosterId":"NAT_INDUSTRIAL_169","name":"British Raj (India)","era":"industrial","tier":5,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Indo-Aryan / Dravidian","offshootOf":null,"color":"#D68910","flag":"Star of India on blue/crimson","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"Own 12 South Asian tiles + Railway network","uniqueUnit":{"name":"Sepoy / Sikh Light Infantry","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High discipline & numbers"},"greatPeople":["Mahatma Gandhi","Jawaharlal Nehru"],"mergeInto":null},{"id":"nat_industrial_170","rosterId":"NAT_INDUSTRIAL_170","name":"Maghreb / Atlas Protectorate","era":"industrial","tier":5,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Berber-Arab","offshootOf":null,"color":"#7D3C98","flag":"Star & crescent / tricolor","gov":"GOV_CONST_MONARCHY","faith":"IDEO_NATIONALISM","trigger":"From Morocco + Own 7 Desert/Coast tiles","uniqueUnit":{"name":"Tirailleurs & Goumiers","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Mountain & desert mobility"},"greatPeople":["Abd el-Krim","Mohammed V"],"mergeInto":null},{"id":"nat_industrial_171","rosterId":"NAT_INDUSTRIAL_171","name":"Empire of Japan","era":"industrial","tier":5,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#C0392B","flag":"Red sun disc and chrysanthemum crest on white","gov":"GOV_CONST_MONARCHY","faith":"IDEO_NATIONALISM","trigger":"From Tokugawa + Tech: Naval Aviation & Steel","uniqueUnit":{"name":"Zero Fighter & Carrier Taskforce","replaces_archetype":"UNIT_BATTLESHIP_CARRIER","effect_summary":"Long-range naval air strike"},"greatPeople":["Isoroku Yamamoto","Heihachiro Togo"],"mergeInto":null},{"id":"nat_industrial_172","rosterId":"NAT_INDUSTRIAL_172","name":"Kingdom of Spain","era":"industrial","tier":5,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Spanish","offshootOf":null,"color":"#F1C40F","flag":"Red-gold-red stripes with royal arms","gov":"GOV_CONST_MONARCHY","faith":"IDEO_NATIONALISM","trigger":"From Spanish Empire + Own 8 Iberian/Coast tiles","uniqueUnit":{"name":"Spanish Tercio-Rifles & Navy","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Coastal fort defense"},"greatPeople":["Miguel de Unamuno","Santiago Ramón y Cajal"],"mergeInto":null},{"id":"nat_industrial_173","rosterId":"NAT_INDUSTRIAL_173","name":"Kingdom of Portugal & Overseas","era":"industrial","tier":5,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Portuguese","offshootOf":null,"color":"#1E8449","flag":"Green and red vertical bicolor with armillary sphere","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Portuguese Maritime Empire + Own 6 Coast tiles","uniqueUnit":{"name":"Portuguese Marine Fusiliers","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Amphibious & trade escort"},"greatPeople":["António de Spínola","Egas Moniz"],"mergeInto":null},{"id":"nat_industrial_174","rosterId":"NAT_INDUSTRIAL_174","name":"Kingdom of the Netherlands","era":"industrial","tier":5,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Dutch","offshootOf":null,"color":"#E67E22","flag":"Red-white-blue tricolor / Orange pennant","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From Dutch Republic + Own 6 Low-Country/Indies tiles","uniqueUnit":{"name":"KNIL Coastal & Naval Squadron","replaces_archetype":"UNIT_BATTLESHIP_CARRIER","effect_summary":"Strong naval/colonial defense"},"greatPeople":["Hendrik Lorentz","Johannes van der Waals"],"mergeInto":null},{"id":"nat_industrial_175","rosterId":"NAT_INDUSTRIAL_175","name":"Commonwealth of Australia","era":"industrial","tier":5,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Australian","offshootOf":null,"color":"#1F618D","flag":"Blue ensign with Union Jack & Southern Cross","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"Own 7 Island/Coastal tiles + Naval base","uniqueUnit":{"name":"ANZAC Light Horse & Diggers","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"High morale & desert/island endurance"},"greatPeople":["John Monash","Douglas Mawson"],"mergeInto":null},{"id":"nat_industrial_176","rosterId":"NAT_INDUSTRIAL_176","name":"French Third Republic","era":"industrial","tier":5,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"French","offshootOf":null,"color":"#1F618D","flag":"Blue, white, red vertical tricolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Kingdom of France + Own 10 tiles","uniqueUnit":{"name":"French Chasseurs & Poilus","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Strong trench & forest defense"},"greatPeople":["Ferdinand Foch","Charles de Gaulle"],"mergeInto":null},{"id":"nat_industrial_177","rosterId":"NAT_INDUSTRIAL_177","name":"Socialist China (PRC Foundation)","era":"industrial","tier":5,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Sinitic","offshootOf":null,"color":"#B03A2E","flag":"Red flag with large & four small yellow stars","gov":"GOV_VANGUARD","faith":"IDEO_SOCIALISM","trigger":"From China + Own 12 Woodland/River/Plains tiles","uniqueUnit":{"name":"People's Field Army","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Massive manpower & guerrilla resilience"},"greatPeople":["Mao Zedong","Zhu De"],"mergeInto":null},{"id":"nat_industrial_178","rosterId":"NAT_INDUSTRIAL_178","name":"Empire of Brazil","era":"industrial","tier":5,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Luso-Brazilian","offshootOf":null,"color":"#1E8449","flag":"Green flag with golden diamond and imperial crown","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"Own 8 Jungle/Woodland/Coast tiles + Coffee/Rubber","uniqueUnit":{"name":"Caçadores Jungle Rifles","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Zero jungle attrition"},"greatPeople":["Duke of Caxias","Santos-Dumont"],"mergeInto":null},{"id":"nat_industrial_179","rosterId":"NAT_INDUSTRIAL_179","name":"Industrial Kingdom of Sweden","era":"industrial","tier":5,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"North Germanic","offshootOf":null,"color":"#2874A6","flag":"Blue flag with yellow Nordic cross","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From Swedish Empire + Iron & Timber industry","uniqueUnit":{"name":"Bofors Artillery & Jaeger","replaces_archetype":"UNIT_ARTILLERY_CORPS","effect_summary":"High precision artillery"},"greatPeople":["Alfred Nobel","Anders Celsius"],"mergeInto":null},{"id":"nat_industrial_180","rosterId":"NAT_INDUSTRIAL_180","name":"Haudenosaunee Woodland League","era":"industrial","tier":5,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Iroquoian / Woodland","offshootOf":null,"color":"#4A235A","flag":"Purple and white wampum / pine motif","gov":"GOV_REPUBLIC","faith":"REL_ANIMISM","trigger":"From Iroquois Confederacy + Own 6 Woodland tiles","uniqueUnit":{"name":"Woodland Marksmen","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Stealth & forest ambush mastery"},"greatPeople":["Ely S. Parker","Deskaheh"],"mergeInto":null},{"id":"nat_modern_181","rosterId":"NAT_MODERN_181","name":"Russian Federation","era":"modern","tier":6,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"East Slavic","offshootOf":null,"color":"#1B4F72","flag":"White, blue, red horizontal tricolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Soviet Union / Russia + Own 14 Northern tiles","uniqueUnit":{"name":"Arctic Spetsnaz & T-90 Armor","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"Cold-weather & heavy armor"},"greatPeople":["Andrei Sakharov","Sergei Korolev"],"mergeInto":null},{"id":"nat_modern_182","rosterId":"NAT_MODERN_182","name":"United Kingdom","era":"modern","tier":6,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"British","offshootOf":null,"color":"#154360","flag":"Union Jack flag","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From British Empire + Naval & space/tech base","uniqueUnit":{"name":"Royal Marines & Type-45","replaces_archetype":"UNIT_MISSILE_CRUISER","effect_summary":"Precision naval air defense"},"greatPeople":["Alan Turing","Tim Berners-Lee"],"mergeInto":null},{"id":"nat_modern_183","rosterId":"NAT_MODERN_183","name":"Canada","era":"modern","tier":6,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Anglo-Canadian / Arctic","offshootOf":null,"color":"#C0392B","flag":"Red flag with white square and 11-point maple leaf","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Dominion of Canada + Own 10 Arctic/North tiles","uniqueUnit":{"name":"JTF2 & Polar Icebreaker","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"Arctic patrol & peacekeeping/recon"},"greatPeople":["Chris Hadfield","Donna Strickland"],"mergeInto":null},{"id":"nat_modern_184","rosterId":"NAT_MODERN_184","name":"Nordic Council / Norway","era":"modern","tier":6,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"North Germanic","offshootOf":null,"color":"#2874A6","flag":"Red flag with blue-bordered white cross","gov":"GOV_CONST_MONARCHY","faith":"IDEO_ECOCENTRISM","trigger":"From Sweden & Norway + High energy/hydro/wind tech","uniqueUnit":{"name":"Fjord Stealth Sub & Jaeger","replaces_archetype":"UNIT_STEALTH_FIGHTER","effect_summary":"High energy & stealth"},"greatPeople":["Jens Stoltenberg","May-Britt Moser"],"mergeInto":null},{"id":"nat_modern_185","rosterId":"NAT_MODERN_185","name":"Republic of Finland","era":"modern","tier":6,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Finno-Ugric","offshootOf":null,"color":"#1B4F72","flag":"White flag with blue Nordic cross","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_TECHNOCRACY","trigger":"From Finland + Own 5 Arctic/Forest tiles","uniqueUnit":{"name":"Finnish Jaeger & Cyber-Corps","replaces_archetype":"UNIT_DRONE_SWARM","effect_summary":"High tech & territorial defense"},"greatPeople":["Linus Torvalds","Bengt Holmström"],"mergeInto":null},{"id":"nat_modern_186","rosterId":"NAT_MODERN_186","name":"Republic of Peru","era":"modern","tier":6,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Andean","offshootOf":null,"color":"#C0392B","flag":"Red, white, red vertical tricolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Peru / Andes + Own 6 Andean/Coast tiles","uniqueUnit":{"name":"Highland Mountain Rangers","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"+30% mountain combat & recon"},"greatPeople":["Mario Vargas Llosa","Pedro Paulet"],"mergeInto":null},{"id":"nat_modern_187","rosterId":"NAT_MODERN_187","name":"Swiss Confederation","era":"modern","tier":6,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Swiss-Alpine","offshootOf":null,"color":"#B71C1C","flag":"White cross on red","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_TECHNOCRACY","trigger":"From Swiss Neutral Republic + High finance/science","uniqueUnit":{"name":"Swiss Rapier & Air Defense","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"High defense & research output"},"greatPeople":["Albert Hofmann","Fabiola Gianotti"],"mergeInto":null},{"id":"nat_modern_188","rosterId":"NAT_MODERN_188","name":"Islamic Republic of Iran","era":"modern","tier":6,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Iranian","offshootOf":null,"color":"#145A32","flag":"Green, white, red with stylized emblem","gov":"GOV_THEOCRACY","faith":"IDEO_NATIONALISM","trigger":"From Iran + Own 8 Iranian/Mtn tiles","uniqueUnit":{"name":"Zagros Drone & Missile Battery","replaces_archetype":"UNIT_DRONE_SWARM","effect_summary":"Long-range strike & asymmetric defense"},"greatPeople":["Maryam Mirzakhani","Mahmoud Hessabi"],"mergeInto":null},{"id":"nat_modern_189","rosterId":"NAT_MODERN_189","name":"Federal Democratic Republic of Nepal","era":"modern","tier":6,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Indo-Aryan / Tibeto-Burman","offshootOf":null,"color":"#900C3F","flag":"Crimson double pennant with moon & sun","gov":"GOV_DEMO_REPUBLIC","faith":"REL_VEDIC","trigger":"From Nepal + Own 4 Himalayan tiles","uniqueUnit":{"name":"Himalayan Rescue & Gurkha","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"Extreme altitude movement"},"greatPeople":["Tenzing Norgay","Pasang Lhamu"],"mergeInto":null},{"id":"nat_modern_190","rosterId":"NAT_MODERN_190","name":"Federal Democratic Republic of Ethiopia","era":"modern","tier":6,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Ethio-Semitic","offshootOf":null,"color":"#1E8449","flag":"Green, yellow, red stripes with blue star/pentagram","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Abyssinia + Own 7 Highland/River tiles","uniqueUnit":{"name":"Highland Mechanized Corps","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"+25% highland & hydro power"},"greatPeople":["Abebe Bikila","Gebisa Ejeta"],"mergeInto":null},{"id":"nat_modern_191","rosterId":"NAT_MODERN_191","name":"United States","era":"modern","tier":6,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"American","offshootOf":null,"color":"#1F618D","flag":"Stars and stripes","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From USA + Own 12 tiles + Space/Air/Cyber tech","uniqueUnit":{"name":"Abrams MBT & F-35 Strike","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"Global power projection"},"greatPeople":["Neil Armstrong","Grace Hopper"],"mergeInto":null},{"id":"nat_modern_192","rosterId":"NAT_MODERN_192","name":"Federal Republic of Germany","era":"modern","tier":6,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Germanic","offshootOf":null,"color":"#2C3E50","flag":"Black, red, gold horizontal tricolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_TECHNOCRACY","trigger":"From Germany + Own 10 Central Euro tiles","uniqueUnit":{"name":"Leopard 2 MBT & Precision Eng","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"Top-tier armor & industrial quality"},"greatPeople":["Angela Merkel","Konrad Zuse"],"mergeInto":null},{"id":"nat_modern_193","rosterId":"NAT_MODERN_193","name":"People's Republic of China","era":"modern","tier":6,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Sinitic","offshootOf":null,"color":"#B03A2E","flag":"Red with five yellow stars","gov":"GOV_VANGUARD","faith":"IDEO_TECHNOCRACY","trigger":"From PRC China + Own 14 tiles + High manufacturing","uniqueUnit":{"name":"Type-99 Armor & Drone Swarm","replaces_archetype":"UNIT_DRONE_SWARM","effect_summary":"Mass production & rapid scale"},"greatPeople":["Tu Youyou","Yang Liwei"],"mergeInto":null},{"id":"nat_modern_194","rosterId":"NAT_MODERN_194","name":"Republic of Kazakhstan","era":"modern","tier":6,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Turkic-Steppe","offshootOf":null,"color":"#2471A3","flag":"Sky blue with golden sun, eagle & ornament","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"Own 8 Steppe tiles + Spaceport/Energy node","uniqueUnit":{"name":"Steppe Armored & Rocket Corps","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"Fast plains maneuver & space launch"},"greatPeople":["Abai Kunanbayuly","Toktar Aubakirov"],"mergeInto":null},{"id":"nat_modern_195","rosterId":"NAT_MODERN_195","name":"Argentine Republic","era":"modern","tier":6,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Rioplatense","offshootOf":null,"color":"#5DADE2","flag":"Sky blue, white, sky blue with Sun of May","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From Argentina + Own 7 Pampas/Plains tiles","uniqueUnit":{"name":"Pampas Mechanized & Ag-Corps","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"High food/energy export"},"greatPeople":["César Milstein","René Favaloro"],"mergeInto":null},{"id":"nat_modern_196","rosterId":"NAT_MODERN_196","name":"Republic of India","era":"modern","tier":6,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Indo-Aryan / Dravidian","offshootOf":null,"color":"#E67E22","flag":"Saffron, white, green tricolor with Ashoka Chakra","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_TECHNOCRACY","trigger":"From India + Own 14 tiles + Space/IT tech","uniqueUnit":{"name":"Arjun Armor & Space/Missile","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"High population & tech growth"},"greatPeople":["A. P. J. Abdul Kalam","Rakesh Sharma"],"mergeInto":null},{"id":"nat_modern_197","rosterId":"NAT_MODERN_197","name":"Kingdom of Saudi Arabia","era":"modern","tier":6,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Arab","offshootOf":null,"color":"#145A32","flag":"Green with white Shahada and sword","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Hejaz & Nejd + Own 8 Arid tiles + Oil/Solar","uniqueUnit":{"name":"Desert Armor & Air Defense","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"Massive energy/credit reserves"},"greatPeople":["Sultan bin Salman","Omar Yaghi"],"mergeInto":null},{"id":"nat_modern_198","rosterId":"NAT_MODERN_198","name":"Arab Republic of Egypt","era":"modern","tier":6,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Egyptian","offshootOf":null,"color":"#922B21","flag":"Red, white, black tricolor with golden eagle","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Egypt + Own 6 Nile/Desert tiles + Canal","uniqueUnit":{"name":"Nile Mechanized & Air Corps","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"High canal/trade revenue"},"greatPeople":["Ahmed Zewail","Magdi Yacoub"],"mergeInto":null},{"id":"nat_modern_199","rosterId":"NAT_MODERN_199","name":"United Arab Emirates / Gulf Bloc","era":"modern","tier":6,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Arab","offshootOf":null,"color":"#1E8449","flag":"Green, white, black with red vertical band","gov":"GOV_CORP_SYNDICATE","faith":"IDEO_TECHNOCRACY","trigger":"Own 4 Desert/Coast tiles + High trade/AI/Space","uniqueUnit":{"name":"Gulf Smart-Drone & Guard","replaces_archetype":"UNIT_DRONE_SWARM","effect_summary":"High energy/credits & tech speed"},"greatPeople":["Sultan Al Neyadi","Fatima Al Kaabi"],"mergeInto":null},{"id":"nat_modern_200","rosterId":"NAT_MODERN_200","name":"Kingdom of Morocco","era":"modern","tier":6,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Berber-Arab","offshootOf":null,"color":"#78281F","flag":"Red flag with green pentagram","gov":"GOV_CONST_MONARCHY","faith":"IDEO_ECOCENTRISM","trigger":"From Morocco + Own 7 Desert/Coast tiles + Solar","uniqueUnit":{"name":"Atlas & Desert Recon Corps","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"High solar/renewable output"},"greatPeople":["Hicham El Guerrouj","Rachid Yazami"],"mergeInto":null},{"id":"nat_modern_201","rosterId":"NAT_MODERN_201","name":"Japan","era":"modern","tier":6,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Japonic","offshootOf":null,"color":"#C0392B","flag":"Red circle on white","gov":"GOV_CONST_MONARCHY","faith":"IDEO_TECHNOCRACY","trigger":"From Empire of Japan + Own 8 Coast/Island tiles","uniqueUnit":{"name":"Aegis Destroyer & Robotics","replaces_archetype":"UNIT_MISSILE_CRUISER","effect_summary":"High robotics & naval defense"},"greatPeople":["Akira Yoshino","Koichi Wakata"],"mergeInto":null},{"id":"nat_modern_202","rosterId":"NAT_MODERN_202","name":"Republic of Korea","era":"modern","tier":6,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Korean","offshootOf":null,"color":"#2471A3","flag":"White with red-blue Taegeuk and four trigrams","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_TECHNOCRACY","trigger":"Own 4 Coastal/Peninsula tiles + Tech: Semiconductors","uniqueUnit":{"name":"K2 Black Panther & Cyber","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"High tech/chip production"},"greatPeople":["Kim Yu-na","Yi So-yeon"],"mergeInto":null},{"id":"nat_modern_203","rosterId":"NAT_MODERN_203","name":"Spain (Atlantic / EU Power)","era":"modern","tier":6,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Spanish","offshootOf":null,"color":"#F1C40F","flag":"Red, yellow, red with coat of arms","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From Kingdom of Spain + Own 8 Iberian/Coast tiles","uniqueUnit":{"name":"Spanish Navy & Marine Corps","replaces_archetype":"UNIT_MISSILE_CRUISER","effect_summary":"Coastal & naval patrol"},"greatPeople":["Severo Ochoa","Sara García Alonso"],"mergeInto":null},{"id":"nat_modern_204","rosterId":"NAT_MODERN_204","name":"Netherlands (Delta Technocracy)","era":"modern","tier":6,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Dutch","offshootOf":null,"color":"#E67E22","flag":"Red, white, blue tricolor","gov":"GOV_CONST_MONARCHY","faith":"IDEO_ECOCENTRISM","trigger":"From Kingdom of the Netherlands + Own 6 Coast tiles","uniqueUnit":{"name":"North Sea Naval & Flood-Eng","replaces_archetype":"UNIT_MISSILE_CRUISER","effect_summary":"+30% coastal/climate resilience"},"greatPeople":["Gerard 't Hooft","André Kuipers"],"mergeInto":null},{"id":"nat_modern_205","rosterId":"NAT_MODERN_205","name":"Commonwealth of Australia","era":"modern","tier":6,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Australian","offshootOf":null,"color":"#1F618D","flag":"Blue ensign with Union Jack, Commonwealth star & Southern Cross","gov":"GOV_CONST_MONARCHY","faith":"IDEO_LIBERALISM","trigger":"From Australia + Own 7 Coast/Island tiles","uniqueUnit":{"name":"Collins Sub & Indo-Pacific Air","replaces_archetype":"UNIT_STEALTH_FIGHTER","effect_summary":"Long-range maritime patrol"},"greatPeople":["Michelle Simmons","Paul Keating"],"mergeInto":null},{"id":"nat_modern_206","rosterId":"NAT_MODERN_206","name":"French Republic","era":"modern","tier":6,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"French","offshootOf":null,"color":"#1F618D","flag":"Blue, white, red tricolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"From France + Own 10 tiles + Nuclear/Aerospace","uniqueUnit":{"name":"Rafale Strike & Nuclear Corps","replaces_archetype":"UNIT_STEALTH_FIGHTER","effect_summary":"High research & energy output"},"greatPeople":["Alain Aspect","Thomas Pesquet"],"mergeInto":null},{"id":"nat_modern_207","rosterId":"NAT_MODERN_207","name":"Federative Republic of Brazil","era":"modern","tier":6,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Luso-Brazilian","offshootOf":null,"color":"#1E8449","flag":"Green with yellow diamond, blue globe & stars","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Brazil + Own 9 Jungle/Woodland/Coast tiles","uniqueUnit":{"name":"Jungle Warfare & Bio-Corps","replaces_archetype":"UNIT_MECH_INFANTRY","effect_summary":"Zero jungle penalty & bio-resources"},"greatPeople":["Marcos Pontes","Carlos Chagas"],"mergeInto":null},{"id":"nat_modern_208","rosterId":"NAT_MODERN_208","name":"Kingdom of Sweden (Nordic Welfare State)","era":"modern","tier":6,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"North Germanic","offshootOf":null,"color":"#2874A6","flag":"Blue with yellow Nordic cross","gov":"GOV_CONST_MONARCHY","faith":"IDEO_ECOCENTRISM","trigger":"From Industrial Sweden + Own 7 Woodland/North tiles","uniqueUnit":{"name":"Gripen Fighter & Clean-Tech","replaces_archetype":"UNIT_STEALTH_FIGHTER","effect_summary":"High tech & green energy"},"greatPeople":["Christer Fuglesang","Anne L'Huillier"],"mergeInto":null},{"id":"nat_modern_209","rosterId":"NAT_MODERN_209","name":"Republic of Poland","era":"modern","tier":6,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Polish","offshootOf":null,"color":"#C0392B","flag":"White over crimson bicolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_NATIONALISM","trigger":"From Poland + Own 6 Woodland/Plains tiles","uniqueUnit":{"name":"Homeland Territorial & Armor","replaces_archetype":"UNIT_MBT_DIVISION","effect_summary":"High core defense & industrial growth"},"greatPeople":["Miroslaw Hermaszewski","Andrzej Udalski"],"mergeInto":null},{"id":"nat_modern_210","rosterId":"NAT_MODERN_210","name":"Woodland / Cascadia Bio-Bloc","era":"modern","tier":6,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Cascadian / Woodland","offshootOf":null,"color":"#2E6B62","flag":"Green, white, blue with Douglas fir tree","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"Own 6 Temperate Forest/Coast tiles + High renewables","uniqueUnit":{"name":"Forest Recon & Drone Corps","replaces_archetype":"UNIT_DRONE_SWARM","effect_summary":"+30% forest defense & eco-yield"},"greatPeople":["Rachel Carson","Wangari Maathai"],"mergeInto":null},{"id":"nat_future_211","rosterId":"NAT_FUTURE_211","name":"Boreal Super-Grid Union","era":"future","tier":7,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Pan-Arctic / Nordic-Canadian","offshootOf":null,"color":"#5DADE2","flag":"White snowflake & quantum ring on cobalt","gov":"GOV_SYNTH_COLLECTIVE","faith":"IDEO_TECHNOCRACY","trigger":"From any Arctic/Nordic/Canadian nation + Tech: Room-Temp Superconductors","uniqueUnit":{"name":"Cryo-Railgun Walker","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"Overcharged magnetic slugs in cold biomes"},"greatPeople":["Dr. Soren Lindqvist","Aputik"],"mergeInto":null},{"id":"nat_future_212","rosterId":"NAT_FUTURE_212","name":"Hyperborean Imperial Hegemony","era":"future","tier":7,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Slavic-Arctic","offshootOf":null,"color":"#1B4F72","flag":"Silver double-eagle & orbital ring on black/blue","gov":"GOV_HEGEMONY","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Russia + Tech: Orbital Shipyards","uniqueUnit":{"name":"Glacier-Pattern Heavy Assault Walker","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"Heavy shielded assault walker"},"greatPeople":["Grand Admiral Volkov","Kira Morozova"],"mergeInto":null},{"id":"nat_future_213","rosterId":"NAT_FUTURE_213","name":"Cryo-Vault Technocracy","era":"future","tier":7,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Finno-Ugric / AI-Guided","offshootOf":null,"color":"#A9CCE3","flag":"Blue hexagonal crystal on white","gov":"GOV_SYNTH_COLLECTIVE","faith":"IDEO_TECHNOCRACY","trigger":"From Finland + Build 3 Quantum Server Vaults","uniqueUnit":{"name":"Autonomous Frost-Swarm","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"Self-replicating micro-drones"},"greatPeople":["Aino-AI Core","Mikael Koskinen"],"mergeInto":null},{"id":"nat_future_214","rosterId":"NAT_FUTURE_214","name":"Polar Space-Elevator Consortium","era":"future","tier":7,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Anglo-Arctic / Corporate","offshootOf":null,"color":"#2E86C1","flag":"Tethered satellite & polar star on navy","gov":"GOV_CORP_SYNDICATE","faith":"IDEO_STELLAR_MANIFEST","trigger":"From UK/Canada + Build Polar Tether Wonder","uniqueUnit":{"name":"Orbital Drop-Troopers","replaces_archetype":"UNIT_ORBITAL_DROP_POD","effect_summary":"Deploys anywhere on map in 1 turn"},"greatPeople":["Director Vance","Elena Rostova"],"mergeInto":null},{"id":"nat_future_215","rosterId":"NAT_FUTURE_215","name":"Inuit-Thule Ice-World Clan","era":"future","tier":7,"people":"Arctic People","terrain":"TERRAIN_ARCTIC","cultureGroup":"Neo-Inuit","offshootOf":null,"color":"#85C1E9","flag":"Aurora borealis arc & harpoon on indigo","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Inuit/Arctic + Tech: Sub-Glacial Hydroponics","uniqueUnit":{"name":"Aurora Stealth-Skimmers","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"Invisible in storms/snow, plasma lances"},"greatPeople":["Nanuq-Prime","Talia Qamaniq"],"mergeInto":null},{"id":"nat_future_216","rosterId":"NAT_FUTURE_216","name":"Andean Sky-Tether Empire","era":"future","tier":7,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Neo-Incan / Andean","offshootOf":null,"color":"#D4AC0D","flag":"Golden Inti sun-ring & orbital spire on crimson","gov":"GOV_HEGEMONY","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Peru/Inca + Build Equatorial Mass-Driver","uniqueUnit":{"name":"Inti-Guard Plasma Lancers","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Jetpack assault & energy shields"},"greatPeople":["Sapa-Inca Mateo","Valeria Quispe"],"mergeInto":null},{"id":"nat_future_217","rosterId":"NAT_FUTURE_217","name":"Alpine Citadel Directorate","era":"future","tier":7,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Neo-Swiss / European","offshootOf":null,"color":"#B71C1C","flag":"White cross inside geometric shield on red","gov":"GOV_SYNTH_COLLECTIVE","faith":"IDEO_TECHNOCRACY","trigger":"From Swiss/Italy + Tech: Planetary Deflector Shields","uniqueUnit":{"name":"Aegis Mountain-Fortress Battery","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"Projects area energy shield"},"greatPeople":["Chancellor Keller","Dr. Luca Bernasconi"],"mergeInto":null},{"id":"nat_future_218","rosterId":"NAT_FUTURE_218","name":"Zagros-Persis Star-Empire","era":"future","tier":7,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Neo-Persian","offshootOf":null,"color":"#7D3C98","flag":"Winged solar-disc & star-blade on purple/gold","gov":"GOV_HEGEMONY","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Iran/Persia + 12 provinces + Plasma tech","uniqueUnit":{"name":"Cyber-Immortals","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Regenerating exosuits, energy glaives"},"greatPeople":["Cyrus-IX","Darius-Prime"],"mergeInto":null},{"id":"nat_future_219","rosterId":"NAT_FUTURE_219","name":"Himalayan Monastery-Order","era":"future","tier":7,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Tibeto-Himalayan","offshootOf":null,"color":"#900C3F","flag":"Glowing lotus & twin plasma-glaives on maroon","gov":"GOV_THEOCRACY","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Nepal/Tibet + Influence: 500 + Neural tech","uniqueUnit":{"name":"Temple Aether-Guardians","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Deflects ranged fire, high morale"},"greatPeople":["Grand Master Tenzin","Bodhi-Seer"],"mergeInto":null},{"id":"nat_future_220","rosterId":"NAT_FUTURE_220","name":"Abyssinian Orbital Rift-Lords","era":"future","tier":7,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Neo-Ethiopian","offshootOf":null,"color":"#1E8449","flag":"Golden Lion of Judah with star-crown on green","gov":"GOV_CONST_MONARCHY","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Ethiopia + Control 3 Geothermal/Rift nodes","uniqueUnit":{"name":"Rift-Jump Exo-Rangers","replaces_archetype":"UNIT_ORBITAL_DROP_POD","effect_summary":"Rapid high-ground strike"},"greatPeople":["Negus Dawit","Selamawit"],"mergeInto":null},{"id":"nat_future_221","rosterId":"NAT_FUTURE_221","name":"Sol Concordance (Americas)","era":"future","tier":7,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Neo-American","offshootOf":null,"color":"#1F618D","flag":"Circle of 50 stars & eagle-wing on navy","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_STELLAR_MANIFEST","trigger":"From USA + Tech: Fusion Drive & Orbital Fleet","uniqueUnit":{"name":"Star-Dreadnought & Exo-Marines","replaces_archetype":"UNIT_VOID_DREADNOUGHT","effect_summary":"Ultimate orbital fire support"},"greatPeople":["Admiral Marcus Vance","Dr. Elena Vance"],"mergeInto":null},{"id":"nat_future_222","rosterId":"NAT_FUTURE_222","name":"Neo-Mongol Void-Horde","era":"future","tier":7,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Neo-Mongolic / Steppe","offshootOf":null,"color":"#AF601A","flag":"Nine-tailed comet & falcon on black/gold","gov":"GOV_STEPPE_HORDE","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Kazakhstan/Mongol + 12 Plains/Steppe tiles","uniqueUnit":{"name":"Repulsor-Bike Mangudai","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"Fastest hit-and-run hover cavalry"},"greatPeople":["Void-Khan Temujin","Subutai-AI"],"mergeInto":null},{"id":"nat_future_223","rosterId":"NAT_FUTURE_223","name":"Central European Machine-Union","era":"future","tier":7,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Neo-Germanic","offshootOf":null,"color":"#2C3E50","flag":"Stylized iron eagle & circuit-ring on black/gold","gov":"GOV_SYNTH_COLLECTIVE","faith":"IDEO_TECHNOCRACY","trigger":"From Germany + Tech: Fully Automated Industry","uniqueUnit":{"name":"Goliath Hover-Panzer","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"Twin railguns & reactive armor"},"greatPeople":["Director Weber","Klara-09"],"mergeInto":null},{"id":"nat_future_224","rosterId":"NAT_FUTURE_224","name":"Celestial Sino-Steppe Mandate","era":"future","tier":7,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Neo-Sinitic","offshootOf":null,"color":"#B03A2E","flag":"Golden dragon encircling a star on crimson","gov":"GOV_VANGUARD","faith":"IDEO_STELLAR_MANIFEST","trigger":"From China + Own 15 tiles + Dyson/Fusion grid","uniqueUnit":{"name":"Dragon-Class Orbital Cruiser","replaces_archetype":"UNIT_VOID_DREADNOUGHT","effect_summary":"Massive fleet & drone carrier"},"greatPeople":["Premier Chen","Dr. Lin Wei"],"mergeInto":null},{"id":"nat_future_225","rosterId":"NAT_FUTURE_225","name":"Pampas Agro-Bio Republic","era":"future","tier":7,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Neo-Rioplatense","offshootOf":null,"color":"#5DADE2","flag":"Sun of May with DNA/leaf rays on sky blue","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Argentina + Tech: Synthetic Bio-Harvest","uniqueUnit":{"name":"Valkyrie Hover-Skirmishers","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"High supply & rapid plains sweep"},"greatPeople":["Dr. Sofia Alvarez","Mateo Rossi"],"mergeInto":null},{"id":"nat_future_226","rosterId":"NAT_FUTURE_226","name":"Qadira Spice Compact","era":"future","tier":7,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Neo-Arab / Berber","offshootOf":null,"color":"#D35400","flag":"Desert sun-spiral & twin moons on burnt orange","gov":"GOV_CORP_SYNDICATE","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Saudi/UAE/Morocco + Control 4 Desert/Mineral nodes","uniqueUnit":{"name":"Qadiri Storm-Wardens","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Stealth in storms, melee/plasma mastery"},"greatPeople":["Muad'Dib-Al-Rashid","Navigator Zayd"],"mergeInto":null},{"id":"nat_future_227","rosterId":"NAT_FUTURE_227","name":"Solar-Caliphate of New Cairo","era":"future","tier":7,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Neo-Egyptian / Arab","offshootOf":null,"color":"#E6B800","flag":"Winged solar-pyramid & star on gold/black","gov":"GOV_HEGEMONY","faith":"IDEO_TECHNOCRACY","trigger":"From Egypt + Build Orbital Solar Array Wonder","uniqueUnit":{"name":"Anubis Heavy Hover-Tanks","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"Directed-energy beam cannons"},"greatPeople":["Pharaoh-Regent Tariq","Dr. Nadia Mansour"],"mergeInto":null},{"id":"nat_future_228","rosterId":"NAT_FUTURE_228","name":"Bharat Star-Republic","era":"future","tier":7,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Neo-Indian","offshootOf":null,"color":"#E67E22","flag":"Glowing Chakra wheel & rocket on saffron/navy","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_STELLAR_MANIFEST","trigger":"From India + 15 tiles + Tech: Antimatter Propulsion","uniqueUnit":{"name":"Vimana Orbital Gunships","replaces_archetype":"UNIT_ORBITAL_DROP_POD","effect_summary":"Atmospheric-to-orbit strike craft"},"greatPeople":["Dr. Vikram Sarabhai-II","Priya Nair"],"mergeInto":null},{"id":"nat_future_229","rosterId":"NAT_FUTURE_229","name":"Gulf Quantum-Emirate","era":"future","tier":7,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Neo-Gulf / Corporate","offshootOf":null,"color":"#1E8449","flag":"Geometric star & golden falcon on emerald","gov":"GOV_CORP_SYNDICATE","faith":"IDEO_TECHNOCRACY","trigger":"From UAE + 10,000 Energy Credits + AI Tech","uniqueUnit":{"name":"Sand-Swarm Sentinel Mechs","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"Automated perimeter & drone defense"},"greatPeople":["Sheikh Khalid","Astra-AI"],"mergeInto":null},{"id":"nat_future_230","rosterId":"NAT_FUTURE_230","name":"Anatolian Star-Portal Republic","era":"future","tier":7,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Neo-Turkish","offshootOf":null,"color":"#922B21","flag":"White crescent, star & wormhole ring on crimson","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Turkey + Hold 8 Crossroads/Arid tiles","uniqueUnit":{"name":"Janissary Exo-Guard","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Elite shock troops & orbital boarding"},"greatPeople":["Commander Demir","Aylin Kaya"],"mergeInto":null},{"id":"nat_future_231","rosterId":"NAT_FUTURE_231","name":"Neo-Edo Cyber-Shogunate","era":"future","tier":7,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Neo-Japonic","offshootOf":null,"color":"#C0392B","flag":"Glowing red sun-ring & katana crest on black/white","gov":"GOV_CORP_SYNDICATE","faith":"IDEO_TECHNOCRACY","trigger":"From Japan + Tech: Neural Cybernetics & Mechs","uniqueUnit":{"name":"Ronin Bipedal Battle-Mech","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"High agility, plasma blade & railgun"},"greatPeople":["Shogun Kenji Sato","Dr. Haruka Tanaka"],"mergeInto":null},{"id":"nat_future_232","rosterId":"NAT_FUTURE_232","name":"Pacifica Oceania Coalition","era":"future","tier":7,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Neo-Australian / Austronesian","offshootOf":null,"color":"#008080","flag":"Southern Cross & wave-spiral on deep teal","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Australia + Build 4 Floating Sea-Cities","uniqueUnit":{"name":"Leviathan Sub-Orbital Carrier","replaces_archetype":"UNIT_VOID_DREADNOUGHT","effect_summary":"Launches from ocean or orbit"},"greatPeople":["Admiral Kai","Dr. Maya Patel"],"mergeInto":null},{"id":"nat_future_233","rosterId":"NAT_FUTURE_233","name":"Iberian-Atlantic Star-Armada","era":"future","tier":7,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Neo-Spanish / Portuguese","offshootOf":null,"color":"#F1C40F","flag":"Armillary sphere & twin pillars on crimson/gold","gov":"GOV_HEGEMONY","faith":"IDEO_STELLAR_MANIFEST","trigger":"From Spain/Portugal + Tech: Hyperspace Navigation","uniqueUnit":{"name":"Conquistador Orbital Drop-Legion","replaces_archetype":"UNIT_ORBITAL_DROP_POD","effect_summary":"Instant planetary landing"},"greatPeople":["Admiral Mateo Silva","Isabela-IX"],"mergeInto":null},{"id":"nat_future_234","rosterId":"NAT_FUTURE_234","name":"Neo-Joseon Cyber-Republic","era":"future","tier":7,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Neo-Korean","offshootOf":null,"color":"#2471A3","flag":"Glowing blue-red Taegeuk & circuit trigrams","gov":"GOV_SYNTH_COLLECTIVE","faith":"IDEO_TECHNOCRACY","trigger":"From Korea + Tech: Quantum Computing","uniqueUnit":{"name":"Hwarang Drone-Mechs","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"Controls autonomous wingmen drones"},"greatPeople":["Director Park","Seo-Yeon"],"mergeInto":null},{"id":"nat_future_235","rosterId":"NAT_FUTURE_235","name":"Dutch Sea-Wall Technocracy","era":"future","tier":7,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Neo-Dutch","offshootOf":null,"color":"#E67E22","flag":"Orange trident & geometric wave on navy/white","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Netherlands + Tech: Ocean Terraforming","uniqueUnit":{"name":"Hydra Amphibious Hover-Cruiser","replaces_archetype":"UNIT_HOVER_TANK","effect_summary":"Seamless sea-to-land assault"},"greatPeople":["Jan van Dijk","Eva De Vries"],"mergeInto":null},{"id":"nat_future_236","rosterId":"NAT_FUTURE_236","name":"Amazonia Bio-Sovereignty","era":"future","tier":7,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Neo-Brazilian","offshootOf":null,"color":"#1E8449","flag":"Glowing emerald tree-of-life & stars on green","gov":"GOV_SYNTH_COLLECTIVE","faith":"IDEO_ECOCENTRISM","trigger":"From Brazil + Tech: Synthetic Bio-Engineering","uniqueUnit":{"name":"Jaguar Bio-Exo Stalkers","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Active camouflage, bio-plasma darts"},"greatPeople":["Dr. Gabriel Costa","Yara-Prime"],"mergeInto":null},{"id":"nat_future_237","rosterId":"NAT_FUTURE_237","name":"Carolingian / Neo-Frankish Union","era":"future","tier":7,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Neo-French","offshootOf":null,"color":"#1F618D","flag":"Golden star-fleur-de-lis on royal blue","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_STELLAR_MANIFEST","trigger":"From France + Tech: Antimatter Reactors","uniqueUnit":{"name":"Paladin Shield-Walkers","replaces_archetype":"UNIT_MECH_WALKER","effect_summary":"Heavy frontline beam & shield unit"},"greatPeople":["President Moreau","Dr. Camille Laurent"],"mergeInto":null},{"id":"nat_future_238","rosterId":"NAT_FUTURE_238","name":"Cascadia-Elderwood Grove Syndicate","era":"future","tier":7,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Neo-Cascadian / Woodland","offshootOf":null,"color":"#2E6B62","flag":"Golden fir tree & orbital moon on forest green","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Cascadia/Haudenosaunee + 8 Forest tiles","uniqueUnit":{"name":"Elderwood Canopy-Skimmers & Rangers","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"+40% ambush in woods"},"greatPeople":["Warden Rowan","Aiyana"],"mergeInto":null},{"id":"nat_future_239","rosterId":"NAT_FUTURE_239","name":"Nordic Bio-Timber Collective","era":"future","tier":7,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Neo-Swedish / Baltic","offshootOf":null,"color":"#2874A6","flag":"Yellow Nordic cross with leaf/atom motif on blue","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_ECOCENTRISM","trigger":"From Sweden + Tech: Carbon-Negative Arcologies","uniqueUnit":{"name":"Valkyrie Stealth-Interceptors","replaces_archetype":"UNIT_ORBITAL_DROP_POD","effect_summary":"Silent atmospheric drop"},"greatPeople":["Dr. Astrid Holm","Lukas Berg"],"mergeInto":null},{"id":"nat_future_240","rosterId":"NAT_FUTURE_240","name":"Vistula-Slavic Cyber-Commonwealth","era":"future","tier":7,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Neo-Polish / Slavic","offshootOf":null,"color":"#C0392B","flag":"Cybernetic white eagle on crimson/white","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_TECHNOCRACY","trigger":"From Poland + Own 8 Woodland/Plains tiles","uniqueUnit":{"name":"Cyber-Winged Hussar Exo-Suit","replaces_archetype":"UNIT_EXOSUIT_TROOPER","effect_summary":"Jetpack lance shock charge"},"greatPeople":["Marshal Kowalski","Dr. Zofia Nowak"],"mergeInto":null},{"id":"offshoot_001","rosterId":"OFFSHOOT_001","name":"Gallic-Roman Realm","era":"medieval","tier":3,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Roman Republic / Empire Offshoot","offshootOf":"Roman Republic / Empire","color":"#6D4C41","flag":"Golden eagle & Gallic boar on crimson/gold","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"Hold 4 Western/Gallic tiles + Roman instability","uniqueUnit":{"name":"Comitatenses Gallo-Romans","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"Mixed legion/cavalry retinue"},"greatPeople":["Syagrius","Sidonius Apollinaris"],"mergeInto":null},{"id":"offshoot_002","rosterId":"OFFSHOOT_002","name":"Visigothic Kingdom","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Roman Republic / Empire Offshoot","offshootOf":"Roman Republic / Empire","color":"#8E24AA","flag":"Eagle & cross on purple/gold","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 5 Iberian/Plains tiles after Western crisis","uniqueUnit":{"name":"Visigothic Heavy Lancers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Strong shock & migration defense"},"greatPeople":["Alaric I","Leovigild"],"mergeInto":null},{"id":"offshoot_003","rosterId":"OFFSHOOT_003","name":"Ostrogothic Kingdom","era":"medieval","tier":3,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Roman Republic / Empire Offshoot","offshootOf":"Roman Republic / Empire","color":"#B71C1C","flag":"Golden sun/eagle on crimson","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 4 Italic/Coastal tiles + Roman heritage","uniqueUnit":{"name":"Ostrogothic Clibanarii","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Armored shock horsemen"},"greatPeople":["Theodoric the Great","Cassiodorus"],"mergeInto":null},{"id":"offshoot_004","rosterId":"OFFSHOOT_004","name":"Empire of Trebizond","era":"medieval","tier":3,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Byzantine Empire Offshoot","offshootOf":"Byzantine Empire","color":"#7B1FA2","flag":"Komnenian single/double eagle on imperial purple","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_CHR","trigger":"From Byzantine + Hold 3 Black Sea/Pontic Mtn tiles","uniqueUnit":{"name":"Pontic Mountain Guards","replaces_archetype":"UNIT_MAN_AT_ARMS","effect_summary":"+30% defense in coastal mountains"},"greatPeople":["Alexios I Komnenos","Bessarion"],"mergeInto":null},{"id":"offshoot_005","rosterId":"OFFSHOOT_005","name":"Archduchy of Austria (Habsburg)","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Holy Roman Empire Offshoot","offshootOf":"Holy Roman Empire","color":"#FBC02D","flag":"Red-white-red shield or double-eagle with Habsburg escutcheon","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"From HRE + Own 5 Alpine/Danube tiles + Royal marriage/influence","uniqueUnit":{"name":"Habsburg Landsknechts","replaces_archetype":"UNIT_PIKE_AND_SHOT","effect_summary":"Pike/zweihänder shock & high discipline"},"greatPeople":["Maximilian I","Prince Eugene"],"mergeInto":null},{"id":"offshoot_006","rosterId":"OFFSHOOT_006","name":"Kingdom of Bohemia","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Holy Roman Empire Offshoot","offshootOf":"Holy Roman Empire","color":"#C62828","flag":"Silver double-tailed lion rampant on crimson","gov":"GOV_FEUDAL","faith":"REL_ABRAHAMIC_CHR","trigger":"From HRE + Own 4 Bohemian/Forest tiles","uniqueUnit":{"name":"Hussite Wagon-Fort Gunmen","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Mobile defensive wagon-circle"},"greatPeople":["Jan Žižka","Charles IV"],"mergeInto":null},{"id":"offshoot_007","rosterId":"OFFSHOOT_007","name":"Duchy of Bavaria","era":"renaissance","tier":4,"people":"Woodland People","terrain":"TERRAIN_WOODLAND","cultureGroup":"Holy Roman Empire Offshoot","offshootOf":"Holy Roman Empire","color":"#0288D1","flag":"Blue-and-white lozenge check pattern","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"From HRE + Own 4 South German/Woodland tiles","uniqueUnit":{"name":"Bavarian Cuirassiers","replaces_archetype":"UNIT_CUIRASSIER","effect_summary":"Heavy cavalry & mountain support"},"greatPeople":["Maximilian I of Bavaria","Tilly"],"mergeInto":null},{"id":"offshoot_008","rosterId":"OFFSHOOT_008","name":"Hanseatic League","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Holy Roman Empire Offshoot","offshootOf":"Holy Roman Empire","color":"#B71C1C","flag":"Red and white merchant banner / cog emblem","gov":"GOV_REPUBLIC","faith":"REL_ABRAHAMIC_CHR","trigger":"Own 4 Baltic/North Sea port tiles + 5 Trade routes","uniqueUnit":{"name":"Hanseatic Cog & Patrol","replaces_archetype":"UNIT_COG_CARAVEL","effect_summary":"High trade yield & convoy escort"},"greatPeople":["Hinrich Castorp","Lübeck-Syndic"],"mergeInto":null},{"id":"offshoot_009","rosterId":"OFFSHOOT_009","name":"North German Confederation","era":"industrial","tier":5,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Kingdom of Prussia Offshoot","offshootOf":"Kingdom of Prussia","color":"#1A237E","flag":"Black, white, and red horizontal tricolor","gov":"GOV_CONST_MONARCHY","faith":"IDEO_NATIONALISM","trigger":"From Prussia + Unify 7 North/Central German tiles","uniqueUnit":{"name":"Prussian Needle-Gun & Artillery","replaces_archetype":"UNIT_ARTILLERY_CORPS","effect_summary":"Rapid breech-loading & siege"},"greatPeople":["Otto von Bismarck","Helmuth von Moltke"],"mergeInto":null},{"id":"offshoot_010","rosterId":"OFFSHOOT_010","name":"Ilkhanate","era":"medieval","tier":3,"people":"Desert People","terrain":"TERRAIN_DESERT","cultureGroup":"Mongol Empire Offshoot","offshootOf":"Mongol Empire","color":"#4A148C","flag":"Golden tamga & Mongol standard on dark purple","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Mongol Empire + Own 6 Persian/Arid tiles","uniqueUnit":{"name":"Ilkhanid Persian Horse-Archers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Fast desert/plateau raiding"},"greatPeople":["Hulagu Khan","Rashid al-Din"],"mergeInto":null},{"id":"offshoot_011","rosterId":"OFFSHOOT_011","name":"Chagatai Khanate","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Mongol Empire Offshoot","offshootOf":"Mongol Empire","color":"#E65100","flag":"Golden sun/tamga on burnt orange","gov":"GOV_STEPPE_HORDE","faith":"REL_ABRAHAMIC_ISL","trigger":"From Mongol Empire + Own 6 Central Asian Steppe tiles","uniqueUnit":{"name":"Chagatai Steppe Lancers","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"High steppe speed & razing"},"greatPeople":["Chagatai Khan","Qaidu"],"mergeInto":null},{"id":"offshoot_012","rosterId":"OFFSHOOT_012","name":"Yuan Dynasty","era":"medieval","tier":3,"people":"Plains People","terrain":"TERRAIN_PLAINS","cultureGroup":"Mongol Empire Offshoot","offshootOf":"Mongol Empire","color":"#F9A825","flag":"Golden dragon & Khanate emblem on yellow/gold","gov":"GOV_DESPOTIC_EMPIRE","faith":"REL_BUDDHISM","trigger":"From Mongol Empire + Own 8 Sinitic/Plains tiles","uniqueUnit":{"name":"Yuan Imperial Keshig Guard","replaces_archetype":"UNIT_FEUDAL_KNIGHT","effect_summary":"Elite shock cavalry & siege"},"greatPeople":["Kublai Khan","Guo Shoujing"],"mergeInto":null},{"id":"offshoot_013","rosterId":"OFFSHOOT_013","name":"New Spain / Viceroyalty","era":"renaissance","tier":4,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Spanish Empire Offshoot","offshootOf":"Spanish Empire","color":"#FDD835","flag":"Red raguly Cross of Burgundy on white/gold","gov":"GOV_ABSOLUTE","faith":"REL_ABRAHAMIC_CHR","trigger":"Overseas possession of 5+ Mountain/Highland tiles","uniqueUnit":{"name":"Presidio Lancers & Militia","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Frontier defense & silver mining"},"greatPeople":["Antonio de Mendoza","Sor Juana"],"mergeInto":null},{"id":"offshoot_014","rosterId":"OFFSHOOT_014","name":"Gran Colombia","era":"industrial","tier":5,"people":"Mountain People","terrain":"TERRAIN_MOUNTAIN","cultureGroup":"Spanish Empire Offshoot","offshootOf":"Spanish Empire","color":"#FBC02D","flag":"Yellow, blue, and red horizontal tricolor","gov":"GOV_DEMO_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"Break away from Spanish Empire + Own 5 Andean/Northern tiles","uniqueUnit":{"name":"Libertadores Cavalry & Rifles","replaces_archetype":"UNIT_RIFLE_DIVISION","effect_summary":"Fast mountain liberation shock"},"greatPeople":["Simón Bolívar","Antonio José de Sucre"],"mergeInto":null},{"id":"offshoot_015","rosterId":"OFFSHOOT_015","name":"Thirteen Colonies","era":"renaissance","tier":4,"people":"Coastal People","terrain":"TERRAIN_COASTAL","cultureGroup":"Great Britain Offshoot","offshootOf":"Great Britain","color":"#1A237E","flag":"13 alternating red/white stripes with blue canton","gov":"GOV_REPUBLIC","faith":"IDEO_LIBERALISM","trigger":"Overseas possession of 5+ Coastal/Woodland tiles","uniqueUnit":{"name":"Continental Minutemen","replaces_archetype":"UNIT_MUSKETEER","effect_summary":"Fast mobilization & skirmish defense"},"greatPeople":["George Washington","Benjamin Franklin"],"mergeInto":null}];
ROSTER.push(...ROSTER_ADDITIONS);   // Core Build 0.32: every well-known nation (roster_additions.js)
export const BUNDLE_GOVERNMENTS = [{"id":"GOV_BAND","name":"Kinship Band / Clan Council","eras":["ANCIENT"],"effects":{"attrition":-0.15,"admin_cap":5}},{"id":"GOV_CHIEFDOM","name":"Paramount Chiefdom","eras":["ANCIENT","BRONZE","IRON"],"effects":{"levy_size":0.15,"stability":-0.05}},{"id":"GOV_THEOCRACY","name":"Priest-King Theocracy","eras":["ANCIENT","BRONZE","IRON","MEDIEVAL"],"effects":{"influence_gain":0.2,"research_speed":-0.05}},{"id":"GOV_CITY_STATE","name":"Oligarchic City-State","eras":["BRONZE","IRON","MEDIEVAL","RENAISSANCE"],"effects":{"trade_income":0.25,"province_cap":12}},{"id":"GOV_DESPOTIC_EMPIRE","name":"Autocratic Empire","eras":["BRONZE","IRON","MEDIEVAL","RENAISSANCE"],"effects":{"core_cost":-0.15,"unrest":0.1}},{"id":"GOV_STEPPE_HORDE","name":"Nomadic Khaganate / Confederacy","eras":["BRONZE","IRON","MEDIEVAL","RENAISSANCE"],"effects":{"cavalry_combat":0.25,"raze_yield":0.3,"dev_cost":0.25}},{"id":"GOV_REPUBLIC","name":"Classical / Merchant Republic","eras":["IRON","MEDIEVAL","RENAISSANCE","INDUSTRIAL"],"effects":{"trade_income":0.2,"diplomatic_rep":2}},{"id":"GOV_FEUDAL","name":"Feudal Monarchy","eras":["MEDIEVAL","RENAISSANCE"],"effects":{"vassal_income":0.25,"heavy_cavalry_cost":-0.15}},{"id":"GOV_ABSOLUTE","name":"Absolutist Monarchy","eras":["RENAISSANCE","INDUSTRIAL"],"effects":{"discipline":0.05,"admin_efficiency":0.15}},{"id":"GOV_CONST_MONARCHY","name":"Constitutional Monarchy","eras":["RENAISSANCE","INDUSTRIAL","MODERN"],"effects":{"stability":0.15,"production":0.1}},{"id":"GOV_DEMO_REPUBLIC","name":"Constitutional / Parliamentary Republic","eras":["INDUSTRIAL","MODERN","FUTURE"],"effects":{"research_speed":0.15,"war_exhaustion_gain":0.15}},{"id":"GOV_VANGUARD","name":"One-Party Vanguard State","eras":["INDUSTRIAL","MODERN","FUTURE"],"effects":{"industrial_output":0.25,"manpower":0.2,"diplomatic_rep":-2}},{"id":"GOV_JUNTA","name":"Military Junta / Stratocracy","eras":["INDUSTRIAL","MODERN","FUTURE"],"effects":{"unit_upkeep":-0.15,"research_speed":-0.1}},{"id":"GOV_CORP_SYNDICATE","name":"Corporate-Technocratic Directorate","eras":["MODERN","FUTURE"],"effects":{"energy_credits":0.3,"tech_cost":-0.1}},{"id":"GOV_HEGEMONY","name":"Galactic / Planetary Hegemony","eras":["FUTURE"],"effects":{"orbital_capacity":0.3,"assimilation_speed":0.25}},{"id":"GOV_SYNTH_COLLECTIVE","name":"Neural / AI-Guided Consensus","eras":["FUTURE"],"effects":{"research_speed":0.3,"stability":0.25}}];
export const BUNDLE_FAITHS = [{"id":"REL_ANIMISM","name":"Totemic Animism & Ancestor Veneration","era_unlock":"ANCIENT","bonus":"Terrain attrition -15%"},{"id":"REL_SKY_FATHER","name":"Tengri / Sky-Father Cults","era_unlock":"ANCIENT","bonus":"Cavalry speed +10%"},{"id":"REL_EARTH_MOTHER","name":"Chthonic / Fertility Cults","era_unlock":"ANCIENT","bonus":"Population growth +15%"},{"id":"REL_SOLAR","name":"Solar & Astral Cults","era_unlock":"BRONZE","bonus":"Influence gain +15%"},{"id":"REL_MESOPOTAMIAN","name":"Cuneiform Pantheon","era_unlock":"BRONZE","bonus":"Construction speed +15%"},{"id":"REL_VEDIC","name":"Vedic / Dharmic Traditions","era_unlock":"BRONZE","bonus":"Stability +10%, Caste production +10%"},{"id":"REL_HELLENIC","name":"Olympian / Civic Polytheism","era_unlock":"IRON","bonus":"Culture & philosophy research +15%"},{"id":"REL_ZOROASTRIAN","name":"Mazdaism / Dualist Fire Cults","era_unlock":"IRON","bonus":"Admin efficiency +10%"},{"id":"REL_DRUIDIC","name":"Celtic / Sacred Grove Polytheism","era_unlock":"IRON","bonus":"Woodland & Hill defense +20%"},{"id":"REL_NORSE","name":"Asatru / Warrior Pantheon","era_unlock":"IRON","bonus":"Naval raid yield +25%, Morale +10%"},{"id":"REL_ABRAHAMIC_CHR","name":"Christendom (Orthodox / Catholic / Protestant)","era_unlock":"MEDIEVAL","bonus":"Missionary conversion +20%, Diplomacy +1"},{"id":"REL_ABRAHAMIC_ISL","name":"Islam (Sunni / Shia / Ibadi)","era_unlock":"MEDIEVAL","bonus":"Trade steering +20%, Desert combat +10%"},{"id":"REL_BUDDHISM","name":"Buddhism (Theravada / Mahayana / Vajrayana)","era_unlock":"IRON","bonus":"Unrest -2, Research +10%"},{"id":"REL_CONFUCIAN","name":"Confucian Bureaucratic Ethos","era_unlock":"IRON","bonus":"Tax efficiency +15%, Stability +10%"},{"id":"IDEO_LIBERALISM","name":"Constitutional Liberalism & Free Market","era_unlock":"INDUSTRIAL","bonus":"Trade value +25%, Immigration +20%"},{"id":"IDEO_SOCIALISM","name":"Collectivist Socialism / Communism","era_unlock":"INDUSTRIAL","bonus":"Factory output +25%, Resource extraction +15%"},{"id":"IDEO_NATIONALISM","name":"Integral Nationalism / Autarky","era_unlock":"INDUSTRIAL","bonus":"Core defense +20%, Manpower +20%"},{"id":"IDEO_TECHNOCRACY","name":"Transhumanist Technocracy","era_unlock":"MODERN","bonus":"AI & Robotics research +25%"},{"id":"IDEO_ECOCENTRISM","name":"Gaian / Biosphere Stewardship","era_unlock":"MODERN","bonus":"Terraform & climate resilience +30%"},{"id":"IDEO_STELLAR_MANIFEST","name":"Cosmic Expansionism / The Aether Way","era_unlock":"FUTURE","bonus":"Orbital & hyperspace projection +30%"}];

```

---

## FILE 12/12 — `src/data/sandbox_traits.js`

```js
/**
 * Honor of Empires — Build 1.7 Custom Sandbox Traits & Operational Army Stances (No Seasons).
 */

export const SANDBOX_TRAITS = [
  { id: 'tacticians',    name: 'Master Tacticians',   icon: '⚔', effects: { attackPct: 12 },                  text: '+12% army attack in all battles.' },
  { id: 'iron_will',     name: 'Iron Discipline',     icon: '⛨', effects: { defensePct: 12, stability: 5 },   text: '+12% army defence, +5 stability.' },
  { id: 'builders',      name: 'Master Builders',     icon: '🏛', effects: { buildSpeed: 25 },                 text: '+25% city & wonder build speed.' },
  { id: 'merchants',     name: 'Merchant Princes',    icon: '💰', effects: { goldPct: 20, tradePct: 25 },      text: '+20% gold, +25% trade income.' },
  { id: 'scholars',      name: 'Scholarly Tradition', icon: '📜', effects: { researchPct: 20 },                text: '+20% research speed.' },
  { id: 'diplomats',     name: 'Diplomatic Grace',    icon: '🕊', effects: { influence: 0.6, stability: 5 },   text: '+0.6 influence/yr, +5 stability.' },
  { id: 'expansionists', name: 'Manifest Ambition',   icon: '⚑', effects: { manpowerPct: 25, growthPct: 15 }, text: '+25% manpower, +15% pop growth.' },
  { id: 'spymasters',    name: 'Shadow Network',      icon: '👁', effects: { goldPct: 10, influence: 0.3 },    text: '+10% gold, +0.3 influence/yr, sharper covert ops.' },
];

export const SANDBOX_TRAIT_BY_ID = Object.fromEntries(SANDBOX_TRAITS.map(t => [t.id, t]));

export const OP_STANCES = {
  normal:         { id: 'normal',         name: 'Standard',       icon: '⚔', text: 'Balanced march and readiness.' },
  ambush:         { id: 'ambush',         name: 'Ambush',         icon: '🌲', text: '+25% combat power in Woodland or Mountains; −1 movement speed.' },
  forced_march:   { id: 'forced_march',   name: 'Forced March',   icon: '⚡', text: '+1 movement speed for rapid strikes; −15% defence if caught fighting.' },
  scorched_earth: { id: 'scorched_earth', name: 'Scorched Earth', icon: '🔥', text: 'Devastates hostile territory each turn (+25 devastation) and drains enemy siege stores.' },
};

```

---
