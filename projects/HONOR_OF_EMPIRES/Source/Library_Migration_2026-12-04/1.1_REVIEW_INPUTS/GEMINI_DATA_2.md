# Gemini Source Review — Data 2

Includes `src/data/` JavaScript files except `map_data.js`, `roads.js`, `sea_zones.js`, and `rivers.js`, which are intentionally excluded as large raw map-geometry datasets.

**Source snapshot:** Honor of Empires 1.1 readable source export.

**Important:** Files are reproduced verbatim inside fenced code blocks. Review the code as supplied; do not infer omitted files.

---

## FILE 01/14 — `src/data/ai_profiles.js`

```js
/**
 * Honor of Empires — Build 3.1 AI Strategic Archetypes & Campaign Distribution
 * Gives every AI nation a distinct strategic personality, tech focus, doctrine preference,
 * diplomacy posture, and target Victory Path so rivals evolve and compete differently.
 */

export const AI_ARCHETYPES = {
  militaristic: {
    id: 'militaristic',
    name: 'Conqueror',
    icon: '⚔',
    victoryGoal: 'domination',
    techBranches: ['military', 'industry'],
    indDoctrine: 'blitzkrieg',
    airMission: 'cas',
    galDoctrine: 'imperial_armada',
    warMult: 1.55,
    allyBias: -12,
    wonderBias: 0.7,
    spaceBias: 0.85,
    desc: 'Pursues Imperial Domination via military tech, Blitzkrieg spearheads, and aggressive expansion.',
  },
  economic: {
    id: 'economic',
    name: 'Mercantile',
    icon: '💰',
    victoryGoal: 'cultural',
    techBranches: ['economy', 'industry'],
    indDoctrine: 'trench_attrition',
    airMission: 'superiority',
    galDoctrine: 'grand_republic',
    warMult: 0.72,
    allyBias: 10,
    wonderBias: 1.55,
    spaceBias: 1.25,
    desc: 'Builds trade networks, World Wonders, and fortified wealthy cities toward Wonder & Legacy.',
  },
  diplomatic: {
    id: 'diplomatic',
    name: 'Federalist',
    icon: '🕊',
    victoryGoal: 'diplomatic',
    techBranches: ['culture', 'economy'],
    indDoctrine: 'trench_attrition',
    airMission: 'superiority',
    galDoctrine: 'rebel_alliance',
    warMult: 0.65,
    allyBias: 24,
    wonderBias: 1.15,
    spaceBias: 1.0,
    desc: 'Seeks World Hegemony through alliances, trade blocs, World Assembly leadership, and vassals.',
  },
  religious: {
    id: 'religious',
    name: 'Zealot',
    icon: '✦',
    victoryGoal: 'cultural',
    techBranches: ['culture', 'military'],
    indDoctrine: 'superior_firepower',
    airMission: 'bombing',
    galDoctrine: 'imperial_armada',
    warMult: 1.25,
    allyBias: 0,
    wonderBias: 1.45,
    spaceBias: 0.9,
    desc: 'Spreads state faith, raises Holy Orders, builds Grand Sanctuaries & Wonders, and crusades against rival faiths.',
  },
  scientific: {
    id: 'scientific',
    name: 'Technocrat',
    icon: '🔬',
    victoryGoal: 'exodus',
    techBranches: ['science', 'naval'],
    indDoctrine: 'superior_firepower',
    airMission: 'superiority',
    galDoctrine: 'grand_republic',
    warMult: 0.85,
    allyBias: 6,
    wonderBias: 1.1,
    spaceBias: 1.8,
    desc: 'Races ahead in Science, Orbital Ops, Off-World Colonies, and Megaprojects toward Galactic Hegemony.',
  },
  balanced: {
    id: 'balanced',
    name: 'Pragmatist',
    icon: '⚖',
    victoryGoal: 'balanced',
    techBranches: ['economy', 'military', 'science'],
    indDoctrine: 'superior_firepower',
    airMission: 'superiority',
    galDoctrine: 'rebel_alliance',
    warMult: 1.0,
    allyBias: 5,
    wonderBias: 1.0,
    spaceBias: 1.1,
    desc: 'Adapts dynamically to borders and rivals, pivoting toward whichever Victory Path is closest.',
  },
};

export const AI_ARCHETYPE_LIST = Object.values(AI_ARCHETYPES);

export const AI_MIX_MODES = {
  'Balanced Mix': {
    id: 'Balanced Mix',
    weights: { militaristic: 2, economic: 2, diplomatic: 2, religious: 1.5, scientific: 2, balanced: 2 },
  },
  'Conquerors': {
    id: 'Conquerors',
    weights: { militaristic: 5, religious: 2.5, balanced: 1.5, economic: 0.5, diplomatic: 0.5, scientific: 1 },
  },
  'Builders & Traders': {
    id: 'Builders & Traders',
    weights: { economic: 3.5, scientific: 3, diplomatic: 3, balanced: 1.5, religious: 1, militaristic: 0.5 },
  },
  'Random': {
    id: 'Random',
    weights: { militaristic: 1, economic: 1, diplomatic: 1, religious: 1, scientific: 1, balanced: 1 },
  },
};

/** Deterministically pick an AI archetype for a civilization based on campaign setup mix. */
export function pickAiArchetype(mixMode = 'Balanced Mix', rng = Math.random) {
  const mode = AI_MIX_MODES[mixMode] || AI_MIX_MODES['Balanced Mix'];
  const entries = Object.entries(mode.weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = (typeof rng === 'function' ? rng() : Math.random()) * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r <= 0) return id;
  }
  return 'balanced';
}

```

---

## FILE 02/14 — `src/data/council.js`

```js
/**
 * Expanding State Council / Cabinet System (Build 1.4).
 * Evolves organically from a 2-seat Elder Round Table in the Ancient Era
 * up to an 8-seat Modern/Future State Cabinet as eras, technologies, and realm size grow.
 */
export const COUNCIL_NAMES = {
  ancient: 'The Elder Round Table',
  bronze: 'The High Round Table',
  iron: 'The Senate & High Council',
  medieval: 'The Royal Court Council',
  renaissance: 'The Privy Ministry',
  industrial: 'The Imperial Cabinet',
  modern: 'The National State Cabinet',
  future: 'The Planetary Directorate',
};

export const COUNCIL_SEATS = [
  {
    id: 'steward',
    titles: { ancient: 'Chief Elder', medieval: 'High Steward', modern: 'Prime Minister', future: 'First Minister' },
    unlockEra: 'ancient', unlockTech: null,
    area: 'Realm Administration & City Automation',
    baseEffects: { stability: 6, goldPct: 8 },
    preferredTraits: ['administrator', 'builder', 'diplomat'],
    text: 'Steadies the realm, boosts taxes, and sharpens governor automation.'
  },
  {
    id: 'war',
    titles: { ancient: 'War Chieftain', medieval: 'Lord Marshal', modern: 'Minister of Defense', future: 'Fleet High Commander' },
    unlockEra: 'ancient', unlockTech: null,
    area: 'Armed Forces & Front Automation',
    baseEffects: { attackPct: 8, defensePct: 8, manpowerPct: 10 },
    preferredTraits: ['tactician', 'conqueror', 'engineer'],
    text: 'Strengthens armies and sharpens automated generals and fronts.'
  },
  {
    id: 'treasury',
    titles: { ancient: 'Master of Stores', medieval: 'High Treasurer', modern: 'Minister of Finance', future: 'Director of Economics' },
    unlockEra: 'bronze', unlockTech: 'currency',
    area: 'Treasury, Trade & Markets',
    baseEffects: { goldPct: 14, tradePct: 18 },
    preferredTraits: ['merchant', 'administrator'],
    text: 'Expands trade revenue and national treasury efficiency.'
  },
  {
    id: 'science',
    titles: { ancient: 'Keeper of Lore', medieval: 'Grand Scholar', modern: 'Minister of Science', future: 'Chief Science Director' },
    unlockEra: 'iron', unlockTech: 'writing',
    area: 'Research & Innovation',
    baseEffects: { researchPct: 16 },
    preferredTraits: ['scholar', 'philosopher', 'engineer'],
    text: 'Accelerates technological breakthroughs across every branch.'
  },
  {
    id: 'infrastructure',
    titles: { ancient: 'Master Mason', medieval: 'Royal Architect', modern: 'Minister of Industry', future: 'Chief Megastructure Architect' },
    unlockEra: 'medieval', unlockTech: 'engineering',
    area: 'Industry, Fortifications & Wonders',
    baseEffects: { stonePct: 18, woodPct: 15, buildSpeed: 18 },
    preferredTraits: ['builder', 'engineer', 'administrator'],
    text: 'Speeds city construction, fortresses, and World Wonders.'
  },
  {
    id: 'diplomacy',
    titles: { ancient: 'Royal Herald', medieval: 'High Chancellor', modern: 'Foreign Minister', future: 'Envoy Plenipotentiary' },
    unlockEra: 'renaissance', unlockTech: 'civil_service',
    area: 'Diplomacy, Influence & Vassals',
    baseEffects: { influencePct: 22, stability: 4 },
    preferredTraits: ['diplomat', 'philosopher', 'merchant'],
    text: 'Multiplies national influence for laws, alliances, and decisions.'
  },
  {
    id: 'logistics',
    titles: { ancient: 'Quartermaster', medieval: 'Master of Supply', modern: 'Director of Logistics', future: 'Orbital Supply Director' },
    unlockEra: 'industrial', unlockTech: 'industrialization',
    area: 'Supply, Fuel & Manpower',
    baseEffects: { manpowerPct: 18, foodPct: 12, defensePct: 6 },
    preferredTraits: ['engineer', 'tactician', 'administrator'],
    text: 'Sustains mass armies, strategic supply, and wartime replenishment.'
  },
  {
    id: 'space',
    titles: { ancient: 'Star Watcher', medieval: 'Royal Astronomer', modern: 'Aerospace Director', future: 'Director of Deep Space' },
    unlockEra: 'modern', unlockTech: 'orbital_mechanics',
    area: 'Aerospace, Space Colonies & Endgame',
    baseEffects: { researchPct: 15, spacePct: 25, goldPct: 10 },
    preferredTraits: ['scholar', 'engineer', 'conqueror'],
    text: 'Drives orbital programs, off-world colonies, and future megaprojects.'
  },
];

export const COUNCIL_SEAT_BY_ID = Object.fromEntries(COUNCIL_SEATS.map(s => [s.id, s]));

export function seatTitleForEra(seat, eraId = 'ancient') {
  if (!seat?.titles) return seat?.id || 'Minister';
  if (eraId === 'future') return seat.titles.future || seat.titles.modern;
  if (eraId === 'modern' || eraId === 'industrial') return seat.titles.modern || seat.titles.medieval;
  if (eraId === 'medieval' || eraId === 'renaissance') return seat.titles.medieval || seat.titles.ancient;
  return seat.titles.ancient;
}

```

---

## FILE 03/14 — `src/data/cultural_pillars.js`

```js
/**
 * Honor of Empires — Build 3.5 Six Cultural Pillars
 * Every culture group has:
 *  1. Core Strength (passive terrain & economy edge)
 *  2. Unique Infrastructure / Special Build (e.g., Roman/Imperial Stone Roads, Qanat Oasis, Grand Arsenal)
 *  3. Cultural Unique Units (8-era signature unit line)
 * Displayed right inside the New Campaign Selection Panel and applied directly in sim/effects.js.
 */

export const CULTURAL_PILLARS = {
  'Woodland People': {
    strength: '+20% Timber · +25% Forest Ambush · Stretches enemy supply in woods',
    uniqueBuild: 'Sacred Grove & Forest Watch-Roads (+15% Wood & +4 Stability)',
    uniqueUnits: 'Celtic Warriors → Samurai → Forest Rangers',
    effects: { woodPct: 15, stability: 4 },
  },
  'Mountain People': {
    strength: '+20% Stone · +25% Highland Defense',
    uniqueBuild: 'Imperial / Roman Stone Roads (Faster road march & +15% Trade income)',
    uniqueUnits: 'Hoplites → Roman Legions → Alpine Guard',
    effects: { tradePct: 15, buildSpeed: 10 },
    romanRoads: true,
  },
  'Plains People': {
    strength: '+20% Food · −20% Cavalry & Mounted Cost',
    uniqueBuild: 'Royal Yam Relay Network (+1 Land Supply Reach & +10% Manpower)',
    uniqueUnits: 'Steppe Horse Archers → Winged Hussars → Armor Spearheads',
    effects: { manpowerPct: 10 },
    extraSupplyReach: 1,
  },
  'Coastal People': {
    strength: '+20% Coastal Food · Early Coastal Seafaring',
    uniqueBuild: 'Grand Maritime Arsenal (+25% Fleet Power & Auto-Suppresses Piracy)',
    uniqueUnits: 'Triremes → Venetian Galleasses → Carrier Strike Groups',
    effects: { navalPct: 25 },
  },
  'Desert People': {
    strength: '+20% Caravan & Trade Gold · Desert Endurance',
    uniqueBuild: 'Qanat Canal & Caravanserai (+20% Food & +15% Gold)',
    uniqueUnits: 'Nubian Archers → Mamluk Lancers → Desert SpecOps',
    effects: { foodPct: 20, goldPct: 15 },
  },
  'Arctic People': {
    strength: '+25% Arctic/Winter Defense · Hardy Coastal Raiders',
    uniqueBuild: 'Northern Icebreaker Shipyards (+20% Build Speed & +15% Attack)',
    uniqueUnits: 'Viking Huscarls → Ski Infantry → Polar Exo-Commandos',
    effects: { buildSpeed: 20, attackPct: 15 },
  },
};

```

---

## FILE 04/14 — `src/data/cultural_uniques.js`

```js
/**
 * Honor of Empires — Build 2.3 Full 23-Culture × 8-Era Cultural Unique Units (184 Uniques)
 * + Era Identity Mottos.
 * Every culture has a signature land, naval, air, or sci-fi unique unit in EVERY era,
 * giving every nation and playthrough a distinct Rome: Total War–style identity from 4500 BC to 2400 AD.
 */

export const ERA_MOTTOS = {
  ancient:     'Age of Beginnings',
  bronze:      'Age of Heroes & Chariots',
  iron:        'Age of Great Armies & Legions',
  medieval:    'Age of Faith, Castles & Crowns',
  renaissance: 'Age of Gunpowder & Line Armies',
  industrial:  'Age of Steel, Trenches & Dreadnoughts',
  modern:      'Age of Signals, Stealth & Missiles',
  future:      'Age of Orbit, Walkers & Beyond',
};

const CU = (replaces, name, attackPct = 14, defensePct = 10, extra = {}) => ({
  replaces,
  name,
  attackPct,
  defensePct,
  cultural: true,
  ...extra,
});

/**
 * 23 Cultures × 8 Eras = 184 distinct Cultural Unique Units.
 * Keyed by cultureId -> array of 8 era entries (Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern, Future).
 */
export const CULTURAL_UNIQUES = {
  nile: [
    CU('warriors', 'Nile Reed-Guard', 12, 14),
    CU('chariots', 'Pharaoh’s Solar Chariots', 18, 10),
    CU('medjay_archers', 'Medjay Royal Archers', 16, 14),
    CU('mamluk_cav', 'Cairo Royal Mamluks', 18, 12),
    CU('musketeers', 'Nile Nizami Foot', 14, 14),
    CU('rifle_division', 'Delta Camel-Rifle Corps', 14, 16),
    CU('main_battle_tank', 'Ramses Armoured Division', 16, 14),
    CU('hover_tank', 'Heliopolis Solar-Hover Tank', 18, 16),
  ],
  mesopotamian: [
    CU('spearmen', 'Sumerian Phalanx-Spears', 10, 16),
    CU('heavy_chariots', 'Assyrian Iron-Rim Chariots', 18, 12),
    CU('battering_ram', 'Babylonian Siege-Engine Corps', 14, 10, { siegeBonusPct: 25 }),
    CU('cataphracts', 'Baghdad Heavy Cataphracts', 16, 16),
    CU('cannon', 'Euphrates Grand Bombards', 18, 8, { siegeBonusPct: 25 }),
    CU('artillery_corps', 'Mesopotamian Howitzer Corps', 18, 10),
    CU('sp_artillery', 'Tigris Rocket-Artillery Brigade', 18, 12),
    CU('plasma_artillery', 'Ziggurat Plasma Battery', 20, 12),
  ],
  levantine: [
    CU('slingers', 'Canaanite Hill Slingers', 14, 12),
    CU('bireme', 'Phoenician Bireme Fleet', 18, 14),
    CU('quinquereme', 'Carthaginian Quinqueremes', 18, 16),
    CU('crossbowmen', 'Levantine Citadel Crossbows', 12, 18),
    CU('frigate', 'Cedar-Hull Corsair Frigate', 18, 12),
    CU('submarine', 'Mediterranean Raider Sub', 18, 12),
    CU('stealth_fighter', 'Levant Mirage-Stealth Wing', 18, 14),
    CU('starfighter_wing', 'Phoenicia Void-Corsair Wing', 20, 14),
  ],
  anatolian: [
    CU('warriors', 'Anatolian Highland Axemen', 14, 12),
    CU('chariots', 'Hittite Three-Man Chariots', 18, 14),
    CU('cataphracts', 'Pontic Scythed Cataphracts', 18, 12),
    CU('knights', 'Byzantine Kataphraktoi', 16, 16),
    CU('janissary_corps', 'Imperial Janissary Guard', 20, 16),
    CU('trench_infantry', 'Gallipoli Fortress Division', 12, 22),
    CU('combat_ucav', 'Anatolian Bayraktar Drone Wing', 20, 14),
    CU('assault_walker', 'Bosphorus Titan Walker', 18, 18),
  ],
  aegean: [
    CU('spearmen', 'Mycenaean Bronze-Spears', 12, 16),
    CU('hoplites', 'Spartan & Athenian Hoplites', 14, 22),
    CU('companion_cav', 'Macedonian Companions', 20, 12),
    CU('dromon', 'Byzantine Greek-Fire Dromon', 22, 12),
    CU('light_jaegers', 'Aegean Klepht Sharpshooters', 16, 14),
    CU('alpine_jagers', 'Evzone Mountain Division', 14, 20),
    CU('aegis_destroyer', 'Aegean Guided Frigate', 16, 18),
    CU('powered_armour', 'Aegis Orbital Hoplites', 16, 22),
  ],
  italic: [
    CU('warriors', 'Latin Tribal Hastati', 14, 12),
    CU('spearmen', 'Samnite Shield-Spearmen', 12, 16),
    CU('legionaries', 'Roman Imperial Legionaries', 18, 18),
    CU('genoese_crossbows', 'Genoese Pavise Crossbows', 14, 20),
    CU('tercio_pikemen', 'Italian Condottieri Pike', 16, 16),
    CU('alpine_jagers', 'Bersaglieri & Alpini Corps', 16, 18),
    CU('main_battle_tank', 'Ariete Armoured Brigade', 16, 14),
    CU('heavy_exo_guard', 'Centurion Exo-Legion', 18, 20),
  ],
  iberian: [
    CU('javelinmen', 'Iberian Caetrati Skirmishers', 16, 10),
    CU('swordsmen', 'Falcata Shock Swordsmen', 18, 10),
    CU('balearic_slingers', 'Balearic Veteran Slingers', 18, 12),
    CU('knights', 'Reconquista Order Knights', 18, 14),
    CU('tercio_pikemen', 'Spanish Imperial Tercios', 16, 22),
    CU('rifle_division', 'Iberian Cazadores', 14, 14),
    CU('amphib_assault_ship', 'Iberian Expeditionary Carrier', 16, 16),
    CU('void_dreadnought', 'Armada Void-Galleon', 18, 18),
  ],
  berber: [
    CU('camel_scouts', 'Sahara Camel Outriders', 14, 12),
    CU('camel_lancers_b', 'Garamantian Desert Lancers', 16, 12),
    CU('numidian_cav', 'Numidian Javelin Cavalry', 20, 12),
    CU('camel_archers_m', 'Almoravid Desert Riders', 18, 14),
    CU('privateer_sqn', 'Barbary Xebec Squadron', 20, 12),
    CU('colonial_tirailleurs', 'Atlas Desert Rifle Corps', 16, 16),
    CU('light_recon_veh', 'Sahara Fast-Strike Recon', 18, 14),
    CU('grav_lancers', 'Dune Grav-Lancers', 20, 14),
  ],
  celtic: [
    CU('stone_axe_raiders', 'Woad Ambush Raiders', 16, 10),
    CU('chariots', 'Briton War Chariots', 18, 12),
    CU('celtic_berserkers', 'Gallic Oathsworn Warriors', 20, 12),
    CU('longbowmen', 'Welsh & English Longbowmen', 20, 14),
    CU('flintlock_line', 'Royal Redcoat Line Infantry', 18, 18),
    CU('fighter_wing', 'Spitfire Interceptor Wing', 22, 16),
    CU('sas_tier1', 'SAS Special Air Service', 22, 16),
    CU('odst_troopers', 'Albion Orbital Drop Guard', 18, 18),
  ],
  germanic: [
    CU('warriors', 'Germanic Forest Warband', 16, 10),
    CU('bronze_shield_guard', 'Nordic Shield-Wall', 12, 18),
    CU('swordsmen', 'Teutonic Iron-Blades', 16, 14),
    CU('teutonic_knights', 'Teutonic Order Knights', 20, 16),
    CU('zweihanders', 'Imperial Landsknechts', 20, 14),
    CU('heavy_tank_bn', 'Panzer Tiger Breakthrough Bn.', 22, 18),
    CU('stealth_tank', 'Leopard Composite MBT', 20, 18),
    CU('titan_walker', 'Valkyrie Heavy Titan Walker', 22, 18),
  ],
  balkan: [
    CU('hill_tribesmen', 'Thracian Highland Foot', 14, 14),
    CU('peltasts', 'Thracian Rhomphaia Peltasts', 16, 12),
    CU('falxmen', 'Dacian Falxmen', 22, 10),
    CU('huscarls', 'Varangian & Balkan Guard', 16, 16),
    CU('winged_hussars', 'Balkan & Polish Winged Hussars', 22, 14),
    CU('stormtroopers', 'Carpathian Shock Troops', 18, 14),
    CU('anti_tank_battalion', 'Balkan Mountain AT Brigade', 16, 20),
    CU('cyber_shock_troops', 'Danube Cyber-Shock Corps', 18, 16),
  ],
  steppe: [
    CU('steppe_outriders', 'Kurgan Steppe Outriders', 18, 10),
    CU('chariot_archers', 'Scythian Bow-Chariots', 18, 10),
    CU('horse_archers', 'Sarmatian & Hun Horse Archers', 20, 12),
    CU('steppe_heavy_ha', 'Mongol Keshig Imperial Guard', 22, 16),
    CU('light_hussars', 'Cossack Steppe Cavalry', 18, 14),
    CU('rocket_artillery_i', 'Katyusha Guard Rocket Corps', 22, 10),
    CU('mech_infantry', 'Steppe Guards Mechanised', 16, 16),
    CU('grav_lancers', 'Khanate Grav-Horde Lancers', 22, 14),
  ],
  iranian: [
    CU('archers', 'Elamite Mountain Archers', 14, 12),
    CU('composite_archers', 'Median Composite Bowmen', 16, 12),
    CU('immortals', 'Achaemenid Ten Thousand Immortals', 18, 18),
    CU('cataphracts', 'Sassanid Savaran Cataphracts', 20, 16),
    CU('dragoons', 'Safavid Qizilbash Horse', 18, 14),
    CU('cavalry_division', 'Persian Royal Cossack Brigade', 16, 14),
    CU('cruise_missile_bat', 'Zagros Ballistic Missile Corps', 22, 12),
    CU('orbital_rail_bat', 'Persepolis Orbital Rail-Battery', 22, 14),
  ],
  indic: [
    CU('warriors', 'Indus River Spearmen', 12, 14),
    CU('heavy_chariots', 'Vedic Royal War Chariots', 16, 14),
    CU('armoured_elephants', 'Mauryan Armoured War Elephants', 22, 18),
    CU('knights', 'Rajput Heavy Cavalry', 18, 14),
    CU('congreve_rockets', 'Mysorean Iron-Case Rockets', 22, 10),
    CU('gurkha_rifles', 'Gurkha Elite Rifle Brigade', 22, 18),
    CU('main_battle_tank', 'Arjun Heavy Armoured Corps', 16, 18),
    CU('hover_tank', 'Vajra Repulsor Division', 18, 18),
  ],
  sinitic: [
    CU('archers', 'Yellow River Bamboo Archers', 12, 14),
    CU('chariots', 'Shang Bronze War Chariots', 16, 14),
    CU('crossbowmen', 'Han Repeating Crossbowmen', 18, 14),
    CU('war_junk', 'Song & Ming Treasure War-Junk', 18, 18),
    CU('fire_lancers', 'Ming Dragon Fire-Lancers', 18, 14),
    CU('trench_infantry', 'Great Wall Rifle Corps', 14, 20),
    CU('stealth_fighter', 'Dragon-Delta Stealth Wing', 20, 16),
    CU('carrier_dreadnought', 'Celestial Dragon Dreadnought', 20, 18),
  ],
  east_asian: [
    CU('hunter_trackers', 'Jomon Forest Bowmen', 14, 12),
    CU('bronze_axemen', 'Yayoi Bronze Halberdiers', 14, 14),
    CU('swordsmen', 'Kofun Lamellar Swordsmen', 16, 14),
    CU('dismounted_knights', 'Samurai Bushido Retainers', 22, 16),
    CU('turtle_ship', 'Geobukseon Iron Turtle Ship', 18, 22),
    CU('biplane_fighter', 'Imperial Zero Fighter Wing', 22, 14),
    CU('aegis_destroyer', 'Kongo Aegis Destroyer', 18, 18),
    CU('siege_mech', 'Ronin Assault Mech', 22, 16),
  ],
  austronesian: [
    CU('dugout_raiders', 'Outrigger War-Canoes', 16, 12),
    CU('sea_peoples_raiders', 'Archipelago Coastal Raiders', 16, 12),
    CU('liburnian', 'Srivijaya Fast War-Prahus', 18, 14),
    CU('war_junk', 'Majapahit Cetbang Jong', 18, 16),
    CU('royal_marines_r', 'Kris Naval Boarding Marines', 18, 14),
    CU('marine_division_i', 'Island-Hopping Marine Corps', 18, 16),
    CU('littoral_ship', 'Archipelago Stealth Frigate', 18, 16),
    CU('cloaked_sub_cruiser', 'Pacific Cloaked Sub-Cruiser', 20, 16),
  ],
  bantu: [
    CU('warriors', 'Savanna Shield-Warriors', 14, 14),
    CU('bronze_skirmishers', 'Nubian & Bantu Javelinmen', 16, 12),
    CU('iron_auxiliaries', 'Iron-Spear Impis', 18, 14),
    CU('sergeant_horse', 'Sahel Mandekalu Cavalry', 18, 14),
    CU('highland_regiment', 'Zulu Impi Shock Regiment', 22, 14),
    CU('colonial_tirailleurs', 'Askari Veteran Rifles', 16, 18),
    CU('air_assault_inf', 'Savanna Rapid-Strike Brigade', 18, 16),
    CU('exo_scouts', 'Kilimanjaro Exo-Striders', 20, 16),
  ],
  mesoamerican: [
    CU('obsidian_warriors', 'Obsidian Macuahuitl Guard', 18, 10),
    CU('blowgun_ambushers', 'Jungle Dart Skirmishers', 16, 12),
    CU('celtic_berserkers', 'Aztec Jaguar & Eagle Warriors', 22, 14),
    CU('mountain_clansmen', 'Highland Obsidian Veterans', 18, 14),
    CU('colonial_militia', 'Sierra Guerrilla Rangers', 18, 16),
    CU('alpine_jagers', 'Cordillera Shock Infantry', 16, 18),
    CU('special_forces', 'Jungle Tier-1 Commandos', 20, 16),
    CU('neural_commandos', 'Quetzal Neural Commandos', 20, 18),
  ],
  andean: [
    CU('slingers', 'Andean High-Pass Slingers', 14, 16),
    CU('mountain_slingers', 'Chavin Terrace Sling-Guard', 14, 18),
    CU('hastati', 'Incan Bolas & Bronze-Mace Foot', 16, 16),
    CU('castle_garrison', 'Machu Mountain Wardens', 14, 22),
    CU('light_jaegers', 'Andean Mountain Rifles', 16, 18),
    CU('alpine_jagers', 'Condor Alpine Division', 18, 22),
    CU('mountain_commando', 'Andes High-Altitude Brigade', 18, 22),
    CU('heavy_exo_guard', 'Inti Orbital Mountain Guard', 18, 22),
  ],
  american: [
    CU('hunter_trackers', 'Woodland Pathfinder Scouts', 16, 14),
    CU('composite_archers', 'Plains Sinew-Bow Archers', 16, 14),
    CU('horse_archers', 'Comanche & Plains Raiders', 20, 12),
    CU('forest_rangers_m', 'Mohawk Woodland Ambushers', 18, 16),
    CU('colonial_militia', 'Continental Minuteman Rifles', 16, 18),
    CU('fleet_carrier_i', 'Essex Fleet Carrier Group', 20, 18),
    CU('supercarrier', 'Nimitz Nuclear Supercarrier', 22, 20),
    CU('stealth_starfighter', 'Aegis Stealth Starfighter Wing', 22, 18),
  ],
  arctic: [
    CU('warriors', 'Tundra Bone-Spear Hunters', 14, 14),
    CU('dugout_raiders', 'Kayak Ice-Raiders', 16, 12),
    CU('longship', 'Nordic Dragon Longships', 20, 14),
    CU('huscarls', 'Boreal Axe-Huscarls', 18, 16),
    CU('light_jaegers', 'Arctic Ski-Jaegers', 18, 18),
    CU('sniper_detachment', 'White-Death Winter Snipers', 24, 18),
    CU('nuclear_sub', 'Arctic Ice-Breaker Sub', 20, 18),
    CU('nano_shield_unit', 'Aurora Phase-Shield Corps', 16, 24),
  ],
  oceanian: [
    CU('raft_transports', 'Polynesian Double-Hull Canoes', 16, 14),
    CU('celestial_navigators', 'Wayfinder Star-Vessels', 16, 16),
    CU('sea_peoples_raiders', 'Maori Taiaha Shock Warriors', 18, 14),
    CU('galley_fuste', 'Coral-Sea War Catamarans', 18, 14),
    CU('sloop_of_war', 'South-Seas Fast Corvette', 18, 14),
    CU('marine_division_i', 'ANZAC Assault Division', 20, 18),
    CU('amphib_assault_ship', 'Pacific Expeditionary Fleet', 18, 16),
    CU('plasma_corvette', 'Oceania Hydro-Plasma Corvette', 20, 18),
  ],
};

/** Resolve the canonical cultureId for a civilization (including player homeland/people fallback). */
export function resolveCultureId(state, civId) {
  const civ = state?.civilizations?.[civId];
  if (!civ) return 'italic';
  let cid = civ.cultureId;
  if (!cid || cid === 'player' || !CULTURAL_UNIQUES[cid]) {
    const cap = civ.capitalId ? state.territories?.[civ.capitalId] : null;
    cid = (cap?.cultureId && CULTURAL_UNIQUES[cap.cultureId]) ? cap.cultureId : null;
  }
  if (!cid || !CULTURAL_UNIQUES[cid]) {
    const pMap = {
      'Woodland People': 'celtic',
      'Mountain People': 'andean',
      'Plains People': 'steppe',
      'Coastal People': 'aegean',
      'Desert People': 'nile',
      'Arctic People': 'arctic',
    };
    cid = pMap[civ.people] || 'italic';
  }
  return cid;
}

/** Resolve the Cultural Unique Unit for a civilization and base unitId, if unlocked. */
export function culturalUniqueFor(state, civId, unitId) {
  const civ = state?.civilizations?.[civId];
  if (!civ) return null;
  const list = CULTURAL_UNIQUES[resolveCultureId(state, civId)];
  if (!list) return null;
  return list.find(u => u.replaces === unitId) || null;
}

/** Return Cultural Unique Unit(s) for a civ whose replaced base unit is unlocked by techId. */
export function culturalUniquesForTech(state, civId, techId, unitById) {
  if (!state || !civId || !techId || !unitById) return [];
  const list = CULTURAL_UNIQUES[resolveCultureId(state, civId)] || [];
  return list.filter(cu => unitById[cu.replaces]?.requires === techId);
}

```

---

## FILE 05/14 — `src/data/faiths.js`

```js
/**
 * Faiths for the Medieval religion system. IDs and names come from the master bundle registry
 * (REL_*). Effects are first-pass, deliberately small, and identical in kind across faiths —
 * a faith is a choice of emphasis, not a ranking. Data only; Gemini/Muse may extend it.
 */
import { RELIGIONS_AND_IDEOLOGIES } from './registry.js';
/** The world's faiths (Core Build 0.10, CEO directive: realistic, and every main religion possible).
 *  - era: when a faith can first exist (0 Ancient … 5 Industrial).
 *  - origin: the culture regions where it is born; elsewhere it must be met first (see faithAvailable).
 *  - parent: the faith it grows from (Vedic → Hinduism; Christianity → Catholic / Orthodox → Protestant; Islam → Sunni / Shia).
 *  - folk: the old ways every land starts with; any state may keep them.
 *  Effects are small and of the same kind across faiths: a faith is an emphasis, not a ranking.
 *  Original REL_* ids from the master bundle are kept; new ids follow the same pattern. */
const F = (id, name, era, origin, effects, hue, extra = {}) => ({ id, name, eraIndex: era, origin, effects, hue, parent: null, requires: null, folk: false, ...extra });
export const FAITHS = [
  // the old ways (Ancient)
  F('REL_ANIMISM', 'Totemic Animism & Ancestor Veneration', 0, ['austronesian', 'american', 'arctic', 'oceanian', 'east_asian', 'mesoamerican', 'andean'], { foodPct: 5, stability: 3 }, 95, { folk: true, family: 'folk' }),
  F('REL_SKY_FATHER', 'Tengri / Sky-Father Cults', 0, ['steppe', 'germanic', 'celtic', 'iranian', 'indic', 'balkan'], { attackPct: 5, mountedCostPct: -10 }, 190, { folk: true, family: 'folk' }),
  F('REL_EARTH_MOTHER', 'Chthonic / Fertility Cults', 0, ['anatolian', 'aegean', 'italic', 'iberian', 'levantine', 'mesopotamian', 'nile', 'berber', 'sinitic'], { growthPct: 10 }, 32, { folk: true, family: 'folk' }),
  F('REL_AFRICAN', 'Orisha & Ancestral Faiths', 0, ['bantu'], { growthPct: 5, stability: 3 }, 22, { folk: true, family: 'folk' }),
  // the first temples (Bronze)
  F('REL_SOLAR', 'Solar & Astral Cults', 1, ['nile'], { influence: 0.3, stability: 3 }, 48, { requires: 'polytheism', family: 'pagan' }),
  F('REL_MESOPOTAMIAN', 'Cuneiform Pantheon', 1, ['mesopotamian'], { researchPct: 5, goldPct: 5 }, 12, { requires: 'polytheism', family: 'pagan' }),
  F('REL_VEDIC', 'Vedic / Dharmic Traditions', 1, ['indic'], { stability: 5, researchPct: 5 }, 28, { requires: 'polytheism', family: 'dharmic' }),
  F('REL_MESOAMERICAN', 'Teotl & the Feathered Serpent', 1, ['mesoamerican'], { influence: 0.2, attackPct: 5 }, 340, { requires: 'polytheism', family: 'pagan' }),
  F('REL_ANDEAN', 'Inti & the Andean Huacas', 1, ['andean'], { foodPct: 5, stability: 3 }, 55, { requires: 'polytheism', family: 'pagan' }),
  // the Axial Age (Iron)
  F('REL_JUDAISM', 'Judaism', 2, ['levantine'], { researchPct: 5, stability: 4 }, 222, { requires: 'writing', family: 'abrahamic' }),
  F('REL_HELLENIC', 'Olympian / Civic Polytheism', 2, ['aegean', 'italic'], { researchPct: 10 }, 205, { requires: 'polytheism', family: 'pagan' }),
  F('REL_ZOROASTRIAN', 'Mazdaism / Dualist Fire Cults', 2, ['iranian'], { stability: 5, integration: 1 }, 8, { requires: 'philosophy', family: 'iranic' }),
  F('REL_DRUIDIC', 'Celtic / Sacred Grove Polytheism', 2, ['celtic'], { woodPct: 10, defensePct: 5 }, 128, { family: 'pagan' }),
  F('REL_NORSE', 'Asatru / Warrior Pantheon', 2, ['germanic'], { attackPct: 10 }, 235, { family: 'pagan' }),
  F('REL_HINDUISM', 'Hinduism', 2, ['indic'], { stability: 5, researchPct: 5, growthPct: 5 }, 22, { parent: 'REL_VEDIC', requires: 'philosophy', family: 'dharmic' }),
  F('REL_BUDDHISM', 'Buddhism (Theravada / Mahayana / Vajrayana)', 2, ['indic'], { stability: 8 }, 42, { requires: 'philosophy', family: 'dharmic', missionary: true }),
  F('REL_JAINISM', 'Jainism', 2, ['indic'], { goldPct: 5, stability: 4 }, 60, { requires: 'philosophy', family: 'dharmic' }),
  F('REL_CONFUCIAN', 'Confucian Bureaucratic Ethos', 2, ['sinitic'], { goldPct: 5, influence: 0.2 }, 355, { requires: 'philosophy', family: 'east_asian' }),
  F('REL_TAOISM', 'Taoism', 2, ['sinitic'], { growthPct: 5, researchPct: 5 }, 170, { requires: 'philosophy', family: 'east_asian' }),
  F('REL_SHINTO', 'Shinto', 2, ['east_asian'], { stability: 5, defensePct: 5 }, 0, { family: 'east_asian' }),
  F('REL_ABRAHAMIC_CHR', 'Christianity', 2, ['levantine'], { stability: 5, conversion: 0.02 }, 265, { requires: 'philosophy', family: 'abrahamic' }),
  // the great schisms (Medieval)
  F('REL_CATHOLIC', 'Catholic Christianity', 3, [], { stability: 5, influence: 0.3, conversion: 0.02 }, 275, { parent: 'REL_ABRAHAMIC_CHR', requires: 'theology', family: 'abrahamic' }),
  F('REL_ORTHODOX', 'Orthodox Christianity', 3, [], { stability: 6, defensePct: 5, conversion: 0.01 }, 250, { parent: 'REL_ABRAHAMIC_CHR', requires: 'theology', family: 'abrahamic' }),
  F('REL_ABRAHAMIC_ISL', 'Islam', 3, ['levantine'], { tradePct: 10, conversion: 0.02 }, 140, { requires: 'theology', family: 'abrahamic' }),
  F('REL_SUNNI', 'Sunni Islam', 3, [], { tradePct: 10, stability: 3, conversion: 0.02 }, 130, { parent: 'REL_ABRAHAMIC_ISL', requires: 'scholasticism', family: 'abrahamic' }),
  F('REL_SHIA', 'Shia Islam', 3, [], { tradePct: 5, stability: 5, influence: 0.2 }, 155, { parent: 'REL_ABRAHAMIC_ISL', requires: 'scholasticism', family: 'abrahamic' }),
  // reformations (Renaissance)
  F('REL_PROTESTANT', 'Protestant Christianity', 4, [], { researchPct: 10, goldPct: 5 }, 290, { parent: 'REL_CATHOLIC', requires: 'printing_press', family: 'abrahamic' }),
  F('REL_SIKHISM', 'Sikhism', 4, ['indic'], { attackPct: 5, stability: 5 }, 75, { requires: 'printing_press', family: 'dharmic' }),
  // the modern age (Industrial)
  F('REL_SECULAR', 'Secular Humanism', 5, ['*'], { researchPct: 10, stability: -2 }, 0, { requires: 'democracy', family: 'secular', grey: true }),
];
/** How strongly a region's people lean to each of their own faiths when a state chooses (higher wins). */
const PREF = { REL_HINDUISM: 3, REL_BUDDHISM: 2, REL_VEDIC: 1.2, REL_JAINISM: 0.5, REL_SIKHISM: 0.6, REL_CONFUCIAN: 2, REL_TAOISM: 1.5, REL_SHINTO: 2, REL_JUDAISM: 1, REL_ABRAHAMIC_CHR: 2, REL_ABRAHAMIC_ISL: 3, REL_HELLENIC: 2, REL_SECULAR: 0.3 };
for (const f of FAITHS) f.pref = f.folk ? 0.2 : PREF[f.id] ?? 1;
/** Which branch a region's people take when their faith divides. */
export const BRANCH_REGIONS = { REL_ORTHODOX: ['balkan', 'anatolian', 'aegean', 'steppe', 'levantine', 'nile'], REL_CATHOLIC: ['italic', 'iberian', 'celtic', 'germanic', 'berber'], REL_SHIA: ['iranian', 'mesopotamian'], REL_PROTESTANT: ['germanic', 'celtic'] };
export const FAITH_BY_ID = Object.fromEntries(FAITHS.map(f => [f.id, f]));
/** The old ways a region's land holds at the start of the game. */
export const REGION_FOLK = Object.fromEntries(FAITHS.filter(f => f.folk).flatMap(f => f.origin.map(r => [r, f.id])));
/** A region's own organised tradition, newest first, among faiths available to a civ (used by the AI). */
export const REGION_FAITH = Object.fromEntries(Object.keys(REGION_FOLK).map(r => [r, FAITHS.filter(f => !f.folk && f.origin.includes(r)).sort((a, b) => b.eraIndex - a.eraIndex)[0]?.id ?? REGION_FOLK[r]]));
export const FAITH_RULES = { conversionBase: 0.03, perBuildingFaith: 0.04, perSameNeighbour: 0.015, foreignSpread: 0.006, unrest: 15, changeCost: 60, changeStability: 15, changeCooldown: 30, opinionSame: 0.3, opinionOther: -0.2 };
/** Ideologies (Modern Era) from the bundle registry (IDEO_*): one small emphasis each. */
const IFX = { IDEO_LIBERALISM: { tradePct: 20, researchPct: 5 }, IDEO_SOCIALISM: { buildSpeed: 20, stability: 5 }, IDEO_NATIONALISM: { manpowerPct: 20, attackPct: 5 }, IDEO_TECHNOCRACY: { researchPct: 20 }, IDEO_ECOCENTRISM: { foodPct: 15, growthPct: 5, stability: 3 }, IDEO_STELLAR_MANIFEST: { spacePct: 30, launchPct: -25, stability: 3 } };
const IHUE = { IDEO_LIBERALISM: 210, IDEO_SOCIALISM: 0, IDEO_NATIONALISM: 30, IDEO_TECHNOCRACY: 190, IDEO_ECOCENTRISM: 120, IDEO_STELLAR_MANIFEST: 275 };
const IREQ = { IDEO_STELLAR_MANIFEST: 'cosmic_expansionism' };
export const IDEOLOGIES = RELIGIONS_AND_IDEOLOGIES.filter(r => IFX[r.id]).map(r => ({ id: r.id, name: r.name, effects: IFX[r.id], hue: IHUE[r.id], requires: IREQ[r.id] ?? null }));
export const IDEOLOGY_BY_ID = Object.fromEntries(IDEOLOGIES.map(i => [i.id, i]));

```

---

## FILE 06/14 — `src/data/registry.js`

```js
/**
 * Master registries from the team's "Honor of Empires 1.0 master bundle" (Gemini/Muse, 2026-11-25).
 * The IDs (TERRAIN_*, GOV_*, REL_*, IDEO_*, UNIT_*) are preserved so later roster files plug in.
 * `game` links an entry to what is built today; entries without it arrive with their era's build.
 * IP review (Chief Engineer): names that echo existing franchises are renamed for an app-store
 * release; the original bundle name is kept in `bundleName` so the team can trace them.
 */
export const ERA_IDS = ['ANCIENT', 'BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE', 'INDUSTRIAL', 'MODERN', 'FUTURE'];
export const ERA_GAME_ID = { ANCIENT: 'ancient', BRONZE: 'bronze', IRON: 'iron', MEDIEVAL: 'medieval', RENAISSANCE: 'renaissance', INDUSTRIAL: 'industrial', MODERN: 'modern', FUTURE: 'future' };

export const TERRAINS = [
  { id: 'TERRAIN_ARCTIC', name: 'Arctic', people: 'Arctic People', passives: ['attrition_-30_pct', 'fur_ivory_trade_+25_pct', 'snow_defense_+15_pct'] },
  { id: 'TERRAIN_MOUNTAIN', name: 'Mountainous', people: 'Mountain People', passives: ['highland_defense_+25_pct', 'mining_stone_+20_pct', 'mtn_move_cost_-15_pct'] },
  { id: 'TERRAIN_PLAINS', name: 'Plains / Steppe', people: 'Plains People', passives: ['flatland_move_+20_pct', 'livestock_yield_+20_pct', 'open_shock_+15_pct'] },
  { id: 'TERRAIN_DESERT', name: 'Desert', people: 'Desert People', passives: ['desert_attrition_-35_pct', 'oasis_river_growth_+25_pct', 'caravan_range_+15_pct'] },
  { id: 'TERRAIN_COASTAL', name: 'Coastal', people: 'Coastal People', passives: ['naval_speed_range_+25_pct', 'fishing_port_income_+20_pct', 'amphibious_assault_+15_pct'] },
  { id: 'TERRAIN_WOODLAND', name: 'Woodland', people: 'Woodland People', passives: ['forest_stealth_ambush_+25_pct', 'timber_foraging_+20_pct', 'enemy_woods_supply_-20_pct'] },
];

export const GOVERNMENT_CATALOG = [
  { id: 'GOV_BAND', name: 'Kinship Band / Clan Council', eras: ['ANCIENT'], game: 'tribal_council' },
  { id: 'GOV_CHIEFDOM', name: 'Paramount Chiefdom', eras: ['ANCIENT', 'BRONZE', 'IRON'], game: 'chiefdom' },
  { id: 'GOV_THEOCRACY', name: 'Priest-King Theocracy', eras: ['ANCIENT', 'BRONZE', 'IRON', 'MEDIEVAL'], game: 'theocracy' },
  { id: 'GOV_CITY_STATE', name: 'Oligarchic City-State', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE'], game: 'city_state' },
  { id: 'GOV_DESPOTIC_EMPIRE', name: 'Autocratic Empire', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE'], game: 'despotic_empire' },
  { id: 'GOV_STEPPE_HORDE', name: 'Nomadic Khaganate / Confederacy', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE'], game: 'tribal_horde' },
  { id: 'GOV_REPUBLIC', name: 'Classical / Merchant Republic', eras: ['IRON', 'MEDIEVAL', 'RENAISSANCE', 'INDUSTRIAL'], game: 'republic' },
  { id: 'GOV_FEUDAL', name: 'Feudal Monarchy', eras: ['MEDIEVAL', 'RENAISSANCE'] },
  { id: 'GOV_ABSOLUTE', name: 'Absolutist Monarchy', eras: ['RENAISSANCE', 'INDUSTRIAL'] },
  { id: 'GOV_CONST_MONARCHY', name: 'Constitutional Monarchy', eras: ['RENAISSANCE', 'INDUSTRIAL', 'MODERN'] },
  { id: 'GOV_DEMO_REPUBLIC', name: 'Constitutional / Parliamentary Republic', eras: ['INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_VANGUARD', name: 'One-Party Vanguard State', eras: ['INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_JUNTA', name: 'Military Junta / Stratocracy', eras: ['INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_CORP_SYNDICATE', name: 'Corporate-Technocratic Directorate', eras: ['MODERN', 'FUTURE'] },
  { id: 'GOV_HEGEMONY', name: 'Galactic / Planetary Hegemony', eras: ['FUTURE'] },
  { id: 'GOV_SYNTH_COLLECTIVE', name: 'Neural / AI-Guided Consensus', eras: ['FUTURE'] },
];

/** Faiths and ideologies: data for the religion system (planned for the Medieval build). */
export const RELIGIONS_AND_IDEOLOGIES = [
  { id: 'REL_ANIMISM', name: 'Totemic Animism & Ancestor Veneration', era: 'ANCIENT' },
  { id: 'REL_SKY_FATHER', name: 'Tengri / Sky-Father Cults', era: 'ANCIENT' },
  { id: 'REL_EARTH_MOTHER', name: 'Chthonic / Fertility Cults', era: 'ANCIENT' },
  { id: 'REL_SOLAR', name: 'Solar & Astral Cults', era: 'BRONZE' },
  { id: 'REL_MESOPOTAMIAN', name: 'Cuneiform Pantheon', era: 'BRONZE' },
  { id: 'REL_VEDIC', name: 'Vedic / Dharmic Traditions', era: 'BRONZE' },
  { id: 'REL_HELLENIC', name: 'Olympian / Civic Polytheism', era: 'IRON' },
  { id: 'REL_ZOROASTRIAN', name: 'Mazdaism / Dualist Fire Cults', era: 'IRON' },
  { id: 'REL_DRUIDIC', name: 'Celtic / Sacred Grove Polytheism', era: 'IRON' },
  { id: 'REL_NORSE', name: 'Asatru / Warrior Pantheon', era: 'IRON' },
  { id: 'REL_BUDDHISM', name: 'Buddhism (Theravada / Mahayana / Vajrayana)', era: 'IRON' },
  { id: 'REL_CONFUCIAN', name: 'Confucian Bureaucratic Ethos', era: 'IRON' },
  { id: 'REL_ABRAHAMIC_CHR', name: 'Christendom (Orthodox / Catholic / Protestant)', era: 'MEDIEVAL' },
  { id: 'REL_ABRAHAMIC_ISL', name: 'Islam (Sunni / Shia / Ibadi)', era: 'MEDIEVAL' },
  { id: 'IDEO_LIBERALISM', name: 'Constitutional Liberalism & Free Market', era: 'INDUSTRIAL' },
  { id: 'IDEO_SOCIALISM', name: 'Collectivist Socialism / Communism', era: 'INDUSTRIAL' },
  { id: 'IDEO_NATIONALISM', name: 'Integral Nationalism / Autarky', era: 'INDUSTRIAL' },
  { id: 'IDEO_TECHNOCRACY', name: 'Transhumanist Technocracy', era: 'MODERN' },
  { id: 'IDEO_ECOCENTRISM', name: 'Gaian / Biosphere Stewardship', era: 'MODERN' },
  { id: 'IDEO_STELLAR_MANIFEST', name: 'Cosmic Expansionism / The Aether Way', bundleName: 'Cosmic Expansionism / Force-Mysticism', era: 'FUTURE' },
];

/** Unit archetypes by era. `game` names the unit that fills the role today. */
export const UNIT_ARCHETYPES = {
  ANCIENT: [{ id: 'UNIT_CLUB_WARRIOR', game: 'warriors' }, { id: 'UNIT_SLINGER', game: 'archers' }, { id: 'UNIT_SPEAR_LEVY', game: 'militia' }, { id: 'UNIT_HUNTER_SCOUT', game: 'scouts' }],
  BRONZE: [{ id: 'UNIT_BRONZE_SPEARMAN', game: 'spearmen' }, { id: 'UNIT_COMPOSITE_ARCHER', game: 'composite_archers' }, { id: 'UNIT_WAR_CHARIOT', game: 'chariots' }, { id: 'UNIT_GALLEY', game: 'galley' }],
  IRON: [{ id: 'UNIT_IRON_SWORDSMAN', game: 'swordsmen' }, { id: 'UNIT_PHALANX_PIKEMAN', game: 'hoplites' }, { id: 'UNIT_HORSE_ARCHER', game: 'horse_archers' }, { id: 'UNIT_CATAPHRACT', game: 'cavalry' }, { id: 'UNIT_TRIREME', game: 'trireme' }],
  MEDIEVAL: [{ id: 'UNIT_MAN_AT_ARMS', game: 'men_at_arms' }, { id: 'UNIT_LONGBOW_CROSSBOW', game: 'crossbowmen' }, { id: 'UNIT_FEUDAL_KNIGHT', game: 'knights' }, { id: 'UNIT_TREBUCHET', game: 'trebuchet' }, { id: 'UNIT_COG_CARAVEL', game: 'cog' }],
  RENAISSANCE: [{ id: 'UNIT_PIKE_AND_SHOT', game: 'pike_and_shot' }, { id: 'UNIT_MUSKETEER', game: 'musketeers' }, { id: 'UNIT_CUIRASSIER', game: 'cuirassiers' }, { id: 'UNIT_CANNON_BATTERY', game: 'cannon' }, { id: 'UNIT_GALLEON', game: 'galleon' }],
  INDUSTRIAL: [{ id: 'UNIT_RIFLE_DIVISION', game: 'rifle_division' }, { id: 'UNIT_ARMORED_TANK', game: 'armored_division' }, { id: 'UNIT_ARTILLERY_CORPS', game: 'artillery_corps' }, { id: 'UNIT_INTERCEPTOR_WING', game: 'fighter_wing' }, { id: 'UNIT_BATTLESHIP_CARRIER', game: 'battleship' }],
  MODERN: [{ id: 'UNIT_MECH_INFANTRY', game: 'mech_infantry' }, { id: 'UNIT_MBT_DIVISION', game: 'main_battle_tank' }, { id: 'UNIT_DRONE_SWARM', game: 'drone_swarm' }, { id: 'UNIT_STEALTH_FIGHTER', game: 'jet_fighter' }, { id: 'UNIT_MISSILE_CRUISER', game: 'missile_cruiser' }],
  FUTURE: [{ id: 'UNIT_EXOSUIT_TROOPER', game: 'powered_armour' }, { id: 'UNIT_HOVER_TANK', game: 'hover_tank' }, { id: 'UNIT_MECH_WALKER', game: 'assault_walker' }, { id: 'UNIT_ORBITAL_DROP_POD', game: 'powered_armour' }, { id: 'UNIT_VOID_DREADNOUGHT', game: 'void_dreadnought', name: 'Void Dreadnought', bundleName: 'UNIT_STAR_DESTROYER_CLASS' }],
};

/** Roster names from the bundle summary that need renaming before release (franchise echoes). */
export const IP_REVIEW = [ // CEO, 2026-11-25: keep the space-opera feel with original names
  { bundleName: 'UNIT_STAR_DESTROYER_CLASS', use: 'UNIT_VOID_DREADNOUGHT — Void Dreadnought', why: 'Star Destroyer is a Star Wars ship class' },
  { bundleName: 'Force-Mysticism', use: 'The Aether Way (Aether mystics)', why: '"the Force" is Star Wars' },
  { bundleName: 'Arrakis Spice-Guild', use: 'Qadira Spice Compact', why: 'Arrakis and the Spacing Guild are from Dune' },
  { bundleName: 'United Federation of Sol', use: 'Sol Concordance', why: 'echoes Star Trek\'s United Federation of Planets' },
  { bundleName: 'Neo-Tokyo Cyber-Shogunate', use: 'Neo-Edo Cyber-Shogunate', why: 'Neo-Tokyo is the setting of Akira' },
];
/** Apply the renames to any roster record (names and unit archetype ids). */
export function ipSafe(text) { let t = String(text); for (const r of [['UNIT_STAR_DESTROYER_CLASS', 'UNIT_VOID_DREADNOUGHT'], ['Star Destroyer', 'Void Dreadnought'], ['Force-Mysticism', 'Aether Way'], ['Arrakis Spice-Guild', 'Qadira Spice Compact'], ['United Federation of Sol', 'Sol Concordance'], ['Neo-Tokyo', 'Neo-Edo']]) t = t.split(r[0]).join(r[1]); return t; }

/** Nation record shape for the roster files (Gemini). Our transformation nodes map onto it. */
export const NATION_RECORD_SCHEMA = {
  id: 'string', name: 'string', era: 'EraEnum', terrain: 'TerrainEnum', culture_group: 'string', offshoot_of: 'string | null',
  map_color_hex: 'string', flag_coa_motif: 'string', gov_id: 'string', religion_or_ideology_id: 'string', evolution_trigger: 'string',
  unique_unit: { name: 'string', replaces_archetype: 'string', effect_summary: 'string' }, great_people: ['string'],
};

```

---

## FILE 07/14 — `src/data/roster_additions.js`

```js
/* Core Build 0.32: nations added so every well-known nation (Civilization V–VII, Europa Universalis majors and the
 * familiar names of each region) can be played. Same shape as the roster; the tree places them like any roster nation.
 * People follow the heartland's terrain (Korea and Mexico are highlands; Khmer and Benin forest realms; jungle-coast realms such as Dai Viet and Dahomey are Coastal). */
const ERA = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const TERR = { Arctic: 'TERRAIN_ARCTIC', Mountain: 'TERRAIN_MOUNTAIN', Plains: 'TERRAIN_PLAINS', Desert: 'TERRAIN_DESERT', Coastal: 'TERRAIN_COASTAL', Woodland: 'TERRAIN_WOODLAND' };
let n = 0;
const A = (tier, people, name, cultureGroup, color, flag, gov, faith, history, [uu, arch, sum], greatPeople, offshootOf = null) => {
  n++;
  const id = `nat_add_${String(n).padStart(3, '0')}`;
  return { id, rosterId: id.toUpperCase(), name, era: ERA[tier], tier, people: `${people} People`, terrain: TERR[people], cultureGroup, offshootOf, color, flag, gov, faith,
    trigger: history, uniqueUnit: { name: uu, replaces_archetype: arch, effect_summary: sum }, greatPeople, mergeInto: null };
};
export const ROSTER_ADDITIONS = [
  // ── Arctic: the Nordic kingdoms and the peoples of the boreal north
  A(2, 'Arctic', 'Svear (Uppsala Kings)', 'North Germanic', '#2F4F7F', 'Three crowns over a mound on blue', 'GOV_CHIEFDOM', 'REL_NORSE', 'Kings of the Svear ruled from the burial mounds of Old Uppsala.', ['Uppsala Huscarls', 'UNIT_IRON_SWORDSMAN', 'Hold the line in snow and forest'], ['Ottar Vendelkråka', 'Ingjald']),
  A(3, 'Arctic', 'Kingdom of Norway', 'North Germanic', '#BA0C2F', 'Golden lion with axe on red', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Harald Fairhair united the fjord kingdoms around 872.', ['Birkebeiner Skiers', 'UNIT_MAN_AT_ARMS', 'Move fast through snow'], ['Harald Fairhair', 'Olaf II']),
  A(3, 'Arctic', 'Icelandic Commonwealth', 'North Germanic', '#02529C', 'Raven over a volcano on blue', 'GOV_REPUBLIC', 'REL_NORSE', 'A free assembly of chieftains, the Althing, from 930.', ['Saga Raiders', 'UNIT_COG_CARAVEL', 'Cross open ocean early'], ['Snorri Sturluson', 'Leif Erikson']),
  A(3, 'Arctic', 'North Sea Empire (Cnut)', 'North Germanic', '#C60C30', 'Raven banner on red and gold', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Cnut the Great ruled Denmark, England and Norway as one sea-empire.', ['Thingmen', 'UNIT_MAN_AT_ARMS', 'Elite royal guard'], ['Cnut the Great', 'Sweyn Forkbeard']),
  A(4, 'Arctic', 'Kalmar Union', 'North Germanic', '#C8102E', 'Red cross on gold, three crowns', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Margaret I joined Denmark, Norway and Sweden under one crown in 1397.', ['Union Landsknechts', 'UNIT_PIKE_AND_SHOT', 'Cheap to maintain'], ['Margaret I', 'Eric of Pomerania']),
  A(4, 'Arctic', 'Cree Nation (Nehiyawak)', 'Algonquian', '#3E5B3A', 'White bear paw on spruce green', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Hunters and traders of the boreal forest from Hudson Bay to the plains.', ['Cree Fur Brigades', 'UNIT_MUSKETEER', 'Move fast along rivers'], ['Big Bear', 'Poundmaker']),
  A(5, 'Arctic', 'Kingdom of Norway (1905)', 'North Germanic', '#BA0C2F', 'Blue-edged white cross on red', 'GOV_CONST_MONARCHY', 'IDEO_LIBERALISM', 'Independent from Sweden by referendum in 1905.', ['Telemark Ski Troops', 'UNIT_RIFLE_DIVISION', 'No winter attrition'], ['Roald Amundsen', 'Fridtjof Nansen']),
  A(6, 'Arctic', 'Republic of Iceland', 'North Germanic', '#02529C', 'Red-in-white cross on blue', 'GOV_DEMO_REPUBLIC', 'IDEO_LIBERALISM', 'Republic since 1944, powered by the heat of its volcanoes.', ['Coast Guard Cutters', 'UNIT_MISSILE_CRUISER', 'Defend fishing grounds'], ['Vigdís Finnbogadóttir', 'Halldór Laxness']),
  // ── Mountain: highland realms of every continent
  A(2, 'Mountain', 'Zapotec Civilization', 'Oto-Manguean', '#8E3B2E', 'Jaguar glyph over Monte Albán on ochre', 'GOV_THEOCRACY', 'REL_SOLAR', 'Builders of Monte Albán on a levelled mountaintop above Oaxaca.', ['Cloud-People Spearmen', 'UNIT_IRON_SWORDSMAN', 'Strong in the highlands'], ['Cocijo-Priest', 'Zaachila']),
  A(3, 'Mountain', 'Toltec Empire', 'Nahua', '#5B3A29', 'Atlantean warrior on obsidian black', 'GOV_DESPOTIC_EMPIRE', 'REL_SOLAR', 'Warrior-artisans of Tula, remembered by the Aztecs as the masters of every art.', ['Atlantean Guards', 'UNIT_MAN_AT_ARMS', 'Strike first'], ['Topiltzin Quetzalcoatl', 'Mixcoatl']),
  A(3, 'Mountain', 'Great Zimbabwe', 'Shona', '#7A5230', 'Soapstone bird on gold', 'GOV_FEUDAL', 'REL_ANIMISM', 'Stone-walled capital of a gold-trading highland kingdom.', ['Stone Enclosure Guards', 'UNIT_MAN_AT_ARMS', 'Hold walled towns'], ['Mutota', 'Nyatsimba Mutapa']),
  A(3, 'Mountain', 'Serbian Empire', 'South Slavic', '#C6363C', 'White double-headed eagle on red', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Stefan Dušan made Serbia the strongest power in the Balkans in 1346.', ['Serbian Heavy Horse', 'UNIT_FEUDAL_KNIGHT', 'Charge downhill'], ['Stefan Dušan', 'Saint Sava']),
  A(3, 'Mountain', 'Kingdom of Croatia', 'South Slavic', '#171796', 'Red-and-white chequy on blue', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Tomislav crowned in 925; the kingdom held the Dinaric mountains and the Dalmatian coast.', ['Uskok Raiders', 'UNIT_MAN_AT_ARMS', 'Raid from the karst'], ['Tomislav', 'Petar Krešimir IV']),
  A(3, 'Mountain', 'Goryeo', 'Korean', '#1F4E79', 'Celadon crane on blue', 'GOV_FEUDAL', 'REL_BUDDHISM', 'Unified Korea in 936; printed with metal type two centuries before Gutenberg.', ['Goryeo Mountain Archers', 'UNIT_LONGBOW_CROSSBOW', 'Defend fortified passes'], ['Wang Geon', 'Gang Gam-chan']),
  A(4, 'Mountain', 'Joseon', 'Korean', '#C60C30', 'Taegeuk on white', 'GOV_ABSOLUTE', 'REL_CONFUCIAN', 'Five centuries of Confucian rule; Sejong gave Korea its alphabet.', ['Turtle Ship', 'UNIT_GALLEON', 'Armoured, nearly unsinkable'], ['Sejong the Great', 'Yi Sun-sin']),
  A(4, 'Mountain', 'Durrani Empire', 'Pashtun', '#000000', 'Black banner with green and red', 'GOV_DESPOTIC_EMPIRE', 'REL_ABRAHAMIC_ISL', 'Ahmad Shah Durrani founded modern Afghanistan in 1747.', ['Zamburak Camel Guns', 'UNIT_CUIRASSIER', 'Swivel guns on camelback'], ['Ahmad Shah Durrani', 'Timur Shah']),
  A(4, 'Mountain', 'Shoshone', 'Numic', '#8B6B3D', 'Sun over peaks on buckskin', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Horse peoples of the Great Basin and the northern Rockies.', ['Pathfinders', 'UNIT_CUIRASSIER', 'Cross mountains freely'], ['Sacagawea', 'Washakie']),
  A(5, 'Mountain', 'Korean Empire', 'Korean', '#C60C30', 'Plum blossom on white', 'GOV_CONST_MONARCHY', 'REL_CONFUCIAN', 'Gojong proclaimed the empire in 1897 to modernise and stay free.', ['Righteous Army', 'UNIT_RIFLE_DIVISION', 'Fights on in occupied land'], ['Gojong', 'An Jung-geun']),
  A(5, 'Mountain', 'Cherokee Nation', 'Iroquoian', '#7C2D12', 'Seven-pointed star on red', 'GOV_REPUBLIC', 'REL_ANIMISM', 'A constitutional nation of the southern Appalachians with its own syllabary and press.', ['Cherokee Mounted Rifles', 'UNIT_RIFLE_DIVISION', 'Strong in hill country'], ['Sequoyah', 'John Ross']),
  A(5, 'Mountain', 'Republic of Chile', 'Hispanic-Andean', '#D52B1E', 'White star on blue canton, red and white', 'GOV_REPUBLIC', 'IDEO_NATIONALISM', 'Long Andean republic; won the War of the Pacific for the nitrate coast.', ['Chilean Ironclads', 'UNIT_BATTLESHIP_CARRIER', 'Rule the Pacific coast'], ['Bernardo O\'Higgins', 'Arturo Prat']),
  A(5, 'Mountain', 'Mexican Republic', 'Hispanic-Mesoamerican', '#006847', 'Eagle on cactus on white, green and red', 'GOV_REPUBLIC', 'IDEO_NATIONALISM', 'Independent from Spain in 1821, on the high plateau of Anáhuac.', ['Rurales', 'UNIT_RIFLE_DIVISION', 'Fast mounted riflemen'], ['Benito Juárez', 'Miguel Hidalgo']),
  A(6, 'Mountain', 'United Mexican States', 'Hispanic-Mesoamerican', '#006847', 'Eagle on cactus on white, green and red', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'A federal republic of 130 million, from the deserts to the Yucatán.', ['Marina Battalions', 'UNIT_MECH_INFANTRY', 'Strong on coasts'], ['Lázaro Cárdenas', 'Frida Kahlo']),
  // ── Plains: river plains, steppes and grasslands
  A(1, 'Plains', 'Etruscans', 'Italic', '#8B2E2E', 'Bronze chimera on terracotta', 'GOV_CITY_STATE', 'REL_HELLENIC', 'Twelve city-league of Etruria; taught Rome its arches, games and augury.', ['Etruscan Hoplites', 'UNIT_BRONZE_SPEARMAN', 'Hold the line'], ['Lars Porsena', 'Tarquin']),
  A(2, 'Plains', 'Kingdom of Macedon', 'Hellenic', '#B8860B', 'Golden Vergina sun on red', 'GOV_DESPOTIC_EMPIRE', 'REL_HELLENIC', 'Philip II and Alexander turned a northern kingdom into a world empire.', ['Companion Cavalry', 'UNIT_CATAPHRACT', 'Decisive flank charge'], ['Alexander the Great', 'Philip II']),
  A(3, 'Plains', 'Khazar Khaganate', 'Turkic', '#4B6E3B', 'Golden tamga on green', 'GOV_STEPPE_HORDE', 'REL_SKY_FATHER', 'Steppe empire that held the Volga trade between Rus, Byzantium and the Caliphate.', ['Khazar Lancers', 'UNIT_FEUDAL_KNIGHT', 'Armoured steppe cavalry'], ['Bulan', 'Joseph']),
  A(3, 'Plains', 'First Bulgarian Empire', 'Bulgar-Slavic', '#00966E', 'Golden lion on red and green', 'GOV_DESPOTIC_EMPIRE', 'REL_ABRAHAMIC_CHR', 'Bulgars of the Danube plain who fought Byzantium for three centuries.', ['Bulgar Horse Archers', 'UNIT_FEUDAL_KNIGHT', 'Ambush in the passes'], ['Krum', 'Simeon the Great']),
  A(3, 'Plains', 'Crown of Castile', 'Iberian', '#AA151B', 'Golden castle on red, purple lion', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Kingdom of the high meseta that led the Reconquista.', ['Jinetes', 'UNIT_FEUDAL_KNIGHT', 'Light lancers, fast'], ['Isabella I', 'El Cid']),
  A(4, 'Plains', 'Ayutthaya Kingdom (Siam)', 'Tai', '#A51931', 'White elephant on red', 'GOV_ABSOLUTE', 'REL_BUDDHISM', 'Rice and river trade on the Chao Phraya plain made Siam a regional power.', ['Royal War Elephants', 'UNIT_CUIRASSIER', 'Trample infantry'], ['Naresuan', 'Ramathibodi I']),
  A(4, 'Plains', 'Oyo Empire', 'Yoruba', '#2E7D32', 'Horseman and thunder axe on green', 'GOV_FEUDAL', 'REL_ANIMISM', 'Savanna cavalry empire of the Yoruba, at its height in the 1700s.', ['Eso Cavalry', 'UNIT_CUIRASSIER', 'Elite mounted guard'], ['Abiodun', 'Shango']),
  A(4, 'Plains', 'Vijayanagara Empire', 'Dravidian', '#C9A227', 'Golden boar on crimson', 'GOV_ABSOLUTE', 'REL_VEDIC', 'Hindu empire of the Deccan plateau; Hampi rivalled Rome in size.', ['Vijayanagara War Elephants', 'UNIT_CUIRASSIER', 'Break enemy lines'], ['Krishnadevaraya', 'Harihara I']),
  A(4, 'Plains', 'Bengal Sultanate', 'Bengali', '#006A4E', 'Crescent and tiger on green', 'GOV_ABSOLUTE', 'REL_ABRAHAMIC_ISL', 'Rich delta sultanate of muslin, rice and river fleets.', ['Bengal River Fleet', 'UNIT_GALLEON', 'Fight on rivers and deltas'], ['Alauddin Husain Shah', 'Ilyas Shah']),
  A(5, 'Plains', 'Zulu Kingdom', 'Nguni', '#3B2F2F', 'Cowhide shield and iklwa on black', 'GOV_DESPOTIC_EMPIRE', 'REL_ANIMISM', 'Shaka reforged the Zulu into the strongest army of southern Africa.', ['Impi', 'UNIT_RIFLE_DIVISION', 'Encircle with the buffalo horns'], ['Shaka', 'Cetshwayo']),
  A(5, 'Plains', 'Lakota Nation', 'Siouan', '#6D4C41', 'Medicine wheel on buckskin', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Horse people of the Great Plains who defeated Custer at the Little Bighorn.', ['Lakota Horse Warriors', 'UNIT_CUIRASSIER', 'Strike and vanish'], ['Sitting Bull', 'Crazy Horse']),
  A(5, 'Plains', 'Sikh Empire', 'Punjabi', '#FF9933', 'Khanda on saffron', 'GOV_ABSOLUTE', 'REL_VEDIC', 'Ranjit Singh united the Punjab into a modern, tolerant state.', ['Fauj-i-Khas', 'UNIT_RIFLE_DIVISION', 'Drilled elite regiments'], ['Ranjit Singh', 'Hari Singh Nalwa']),
  A(5, 'Plains', 'Kingdom of Belgium', 'Low Countries', '#FDDA24', 'Black, gold and red', 'GOV_CONST_MONARCHY', 'IDEO_LIBERALISM', 'Independent in 1830; the first industrial nation on the continent.', ['Belgian Forts', 'UNIT_ARTILLERY_CORPS', 'Hold fortified lines'], ['Leopold I', 'King Albert I']),
  A(5, 'Plains', 'Union of South Africa', 'Afrikaner-British', '#007749', 'Orange, white and blue', 'GOV_CONST_MONARCHY', 'IDEO_NATIONALISM', 'Union of the Cape, Natal and the highveld republics in 1910.', ['Commandos', 'UNIT_RIFLE_DIVISION', 'Mounted marksmen'], ['Jan Smuts', 'Louis Botha']),
  A(6, 'Plains', 'Italian Republic', 'Italic', '#009246', 'Green, white and red', 'GOV_DEMO_REPUBLIC', 'IDEO_LIBERALISM', 'Republic since 1946; design, industry and the heart of the Mediterranean.', ['Bersaglieri', 'UNIT_MECH_INFANTRY', 'Fast light infantry'], ['Alcide De Gasperi', 'Enrico Fermi']),
  A(6, 'Plains', 'Kingdom of Thailand', 'Tai', '#2D2A4A', 'Red, white and blue stripes', 'GOV_CONST_MONARCHY', 'IDEO_NATIONALISM', 'Never colonised; a rice and manufacturing power of Southeast Asia.', ['Thai Rangers', 'UNIT_MECH_INFANTRY', 'Jungle and border fighters'], ['Chulalongkorn', 'Bhumibol']),
  A(6, 'Plains', 'Ukraine', 'East Slavic', '#0057B7', 'Blue sky over golden wheat', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'The breadbasket of Europe, independent since 1991.', ['Territorial Defence', 'UNIT_DRONE_SWARM', 'Cheap, many, deadly'], ['Taras Shevchenko', 'Bohdan Khmelnytsky']),
  A(6, 'Plains', 'Mongolia', 'Mongolic', '#C4272F', 'Soyombo on red and blue', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'Independent republic of the eastern steppe since 1921.', ['Steppe Rangers', 'UNIT_MECH_INFANTRY', 'Fast across open land'], ['Damdin Sükhbaatar', 'Zanabazar']),
  // ── Desert: river valleys, oases and the Sahel
  A(2, 'Desert', 'Kingdom of Israel & Judah', 'Hebrew', '#1F3A93', 'Lion of Judah on blue and white', 'GOV_THEOCRACY', 'REL_ABRAHAMIC_CHR', 'The kingdoms of David and Solomon in the hills of Canaan.', ['Judean Slingers', 'UNIT_IRON_SWORDSMAN', 'Strike from the hills'], ['David', 'Solomon']),
  A(3, 'Desert', 'Gupta Empire', 'Indo-Aryan', '#E07B00', 'Garuda on saffron', 'GOV_ABSOLUTE', 'REL_VEDIC', 'The golden age of India: the zero, the decimal place and the Kama Sutra.', ['Gupta Elephant Archers', 'UNIT_FEUDAL_KNIGHT', 'Archers on elephants'], ['Chandragupta II', 'Aryabhata']),
  A(3, 'Desert', 'Ghana Empire (Wagadu)', 'Mande', '#C9A227', 'Golden snake of Wagadu on red', 'GOV_FEUDAL', 'REL_ANIMISM', 'Soninke empire of the Sahel, rich from the gold and salt trade.', ['Wagadu Horsemen', 'UNIT_FEUDAL_KNIGHT', 'Patrol the caravan roads'], ['Kaya Maghan Cissé', 'Tunka Manin']),
  A(3, 'Desert', 'Kanem-Bornu Empire', 'Kanuri', '#2E5E4E', 'Crossed spears and crescent on green', 'GOV_FEUDAL', 'REL_ABRAHAMIC_ISL', 'A thousand-year empire around Lake Chad at the crossroads of the Sahara.', ['Bornu Mailed Cavalry', 'UNIT_FEUDAL_KNIGHT', 'Armoured horse of the Sahel'], ['Idris Alooma', 'Dunama Dabbalemi']),
  A(3, 'Desert', 'Fatimid Caliphate', 'Arab', '#1B7F3B', 'Green banner of the Fatimids', 'GOV_THEOCRACY', 'REL_ABRAHAMIC_ISL', 'Founded Cairo and al-Azhar, the oldest university still teaching.', ['Fatimid Galleys', 'UNIT_COG_CARAVEL', 'Rule the eastern Mediterranean'], ['al-Muizz', 'Jawhar al-Siqilli']),
  A(3, 'Desert', 'Caliphate of Córdoba', 'Arab-Andalusi', '#FFFFFF', 'White banner of the Umayyads', 'GOV_ABSOLUTE', 'REL_ABRAHAMIC_ISL', 'Umayyad al-Andalus: the largest library in Europe and three faiths side by side.', ['Andalusi Light Horse', 'UNIT_FEUDAL_KNIGHT', 'Swift raiders'], ['Abd al-Rahman III', 'Averroes']),
  A(3, 'Desert', 'Chimú Kingdom', 'Coastal Andean', '#B5651D', 'Golden Tumi knife on sand', 'GOV_DESPOTIC_EMPIRE', 'REL_SOLAR', 'Desert-coast kingdom of irrigation canals; capital Chan Chan, the largest adobe city on Earth.', ['Chimú Reed-Boat Raiders', 'UNIT_COG_CARAVEL', 'Coastal raids'], ['Minchançaman', 'Taycanamo']),
  A(4, 'Desert', 'Apache & Navajo (Diné)', 'Athabaskan', '#B85C38', 'Four sacred mountains on red earth', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Peoples of the Southwest deserts and mesas, masters of the raid.', ['Apache Raiders', 'UNIT_CUIRASSIER', 'Strike and disappear'], ['Geronimo', 'Manuelito']),
  A(6, 'Desert', 'State of Israel', 'Hebrew', '#0038B8', 'Star of David between blue stripes', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'Founded 1948; desert farming, science and a citizen army.', ['Reserve Brigades', 'UNIT_MBT_DIVISION', 'Mobilise fast'], ['David Ben-Gurion', 'Golda Meir']),
  A(6, 'Desert', 'Islamic Republic of Pakistan', 'Indo-Iranian', '#01411C', 'White crescent and star on green', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'Founded 1947 on the Indus plain, from the Karakoram to the Arabian Sea.', ['Frontier Scouts', 'UNIT_MECH_INFANTRY', 'Mountain and desert fighters'], ['Muhammad Ali Jinnah', 'Allama Iqbal']),
  // ── Coastal: sea peoples, islands and straits
  A(2, 'Coastal', 'Anuradhapura (Sri Lanka)', 'Sinhala', '#8D153A', 'Lion with sword on maroon', 'GOV_ABSOLUTE', 'REL_BUDDHISM', 'Island kingdom of great reservoirs and stupas for fourteen centuries.', ['Lanka Elephant Guard', 'UNIT_IRON_SWORDSMAN', 'Defend the island'], ['Dutugemunu', 'Devanampiya Tissa']),
  A(3, 'Coastal', 'Swahili Coast (Kilwa)', 'Swahili', '#006994', 'Dhow and crescent on sea blue', 'GOV_CITY_STATE', 'REL_ABRAHAMIC_ISL', 'Coral-stone port cities trading gold, ivory and porcelain across the Indian Ocean.', ['Dhow Raiders', 'UNIT_COG_CARAVEL', 'Ride the monsoon winds'], ['Ali ibn al-Hassan', 'Ibn Battuta (guest)']),
  A(3, 'Coastal', 'Rajahnate of Tondo (Philippines)', 'Austronesian', '#0038A8', 'Sun and karakoa on blue', 'GOV_CITY_STATE', 'REL_ANIMISM', 'Trading polity on Manila Bay, linked to China and the Malay world.', ['Karakoa Warships', 'UNIT_COG_CARAVEL', 'Fast outrigger warships'], ['Lakandula', 'Sulayman']),
  A(3, 'Coastal', 'Duchy of Normandy', 'Norman', '#C8102E', 'Two golden leopards on red', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Norse settlers in France who conquered England, Sicily and Antioch.', ['Norman Knights', 'UNIT_FEUDAL_KNIGHT', 'Land and charge'], ['William the Conqueror', 'Robert Guiscard']),
  A(3, 'Coastal', 'Champa', 'Chamic', '#8B1E3F', 'Makara sea-dragon on crimson', 'GOV_ABSOLUTE', 'REL_VEDIC', 'Sea-trading kingdoms of the central Vietnamese coast for a thousand years.', ['Cham Sea Raiders', 'UNIT_COG_CARAVEL', 'Raid river cities'], ['Che Bong Nga', 'Jaya Indravarman']),
  A(3, 'Coastal', 'Tuʻi Tonga Empire', 'Polynesian', '#C10000', 'Red cross on white with canoe', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Maritime chiefdom whose double canoes ruled from Samoa to Fiji.', ['Kalia Double Canoes', 'UNIT_COG_CARAVEL', 'Cross open ocean'], ['Ahoʻeitu', 'Takalaua']),
  A(3, 'Coastal', 'Crown of Aragon', 'Iberian', '#FCDD09', 'Four red bars on gold', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Mediterranean sea-empire from Barcelona to Sicily, Sardinia and Naples.', ['Almogavars', 'UNIT_MAN_AT_ARMS', 'Shock light infantry'], ['James I the Conqueror', 'Roger de Lauria']),
  A(4, 'Coastal', 'Ryukyu Kingdom', 'Ryukyuan', '#D7263D', 'Mitsudomoe on white', 'GOV_ABSOLUTE', 'REL_CONFUCIAN', 'Island kingdom of Okinawa that grew rich as the bridge of nations.', ['Ryukyu Karate Guard', 'UNIT_MUSKETEER', 'Fight unarmoured'], ['Sho Hashi', 'Sho Shin']),
  A(4, 'Coastal', 'Māori (Aotearoa)', 'Polynesian', '#000000', 'Koru fern and canoe on black', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Navigators who settled Aotearoa and built the great hill pā.', ['Toa Warriors', 'UNIT_MUSKETEER', 'Strong defending pā'], ['Hongi Hika', 'Te Rauparaha']),
  A(5, 'Coastal', 'Kingdom of Hawaii', 'Polynesian', '#CE1126', 'Union and eight stripes', 'GOV_CONST_MONARCHY', 'REL_ANIMISM', 'Kamehameha united the islands in 1810.', ['Koa Guard', 'UNIT_RIFLE_DIVISION', 'Defend the islands'], ['Kamehameha I', 'Liliʻuokalani']),
  A(5, 'Coastal', 'Republic of Haiti', 'Caribbean', '#00209F', 'Blue and red with palm and cannon', 'GOV_REPUBLIC', 'IDEO_LIBERALISM', 'Born of the only successful slave revolution, in 1804.', ['Revolutionary Army', 'UNIT_RIFLE_DIVISION', 'Fight harder at home'], ['Toussaint Louverture', 'Jean-Jacques Dessalines']),
  A(5, 'Coastal', 'Kingdom of Greece', 'Hellenic', '#0D5EAF', 'White cross and blue stripes', 'GOV_CONST_MONARCHY', 'IDEO_NATIONALISM', 'Independent after the War of Independence in 1830.', ['Evzones', 'UNIT_RIFLE_DIVISION', 'Mountain light infantry'], ['Theodoros Kolokotronis', 'Eleftherios Venizelos']),
  A(6, 'Coastal', 'Republic of the Philippines', 'Austronesian', '#0038A8', 'Sun and stars on blue, red and white', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', '7,000 islands, independent since 1946.', ['Scout Rangers', 'UNIT_MECH_INFANTRY', 'Jungle specialists'], ['José Rizal', 'Andrés Bonifacio']),
  A(6, 'Coastal', 'Republic of Indonesia', 'Austronesian', '#CE1126', 'Red over white', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'The world\'s largest archipelago nation, independent since 1945.', ['Kopassus', 'UNIT_MECH_INFANTRY', 'Elite island raiders'], ['Sukarno', 'Mohammad Hatta']),
  // ── Woodland: forest and jungle realms
  A(3, 'Woodland', 'High Kingship of Ireland', 'Gaelic', '#169B62', 'Golden harp on green', 'GOV_FEUDAL', 'REL_ABRAHAMIC_CHR', 'Brian Boru broke the Vikings at Clontarf in 1014.', ['Gallowglass', 'UNIT_MAN_AT_ARMS', 'Heavy axemen'], ['Brian Boru', 'Saint Patrick']),
  A(3, 'Woodland', 'Khmer Empire', 'Khmer', '#032EA1', 'Angkor Wat towers on blue', 'GOV_ABSOLUTE', 'REL_VEDIC', 'Builders of Angkor and the reservoirs that fed a million people.', ['Ballista Elephants', 'UNIT_FEUDAL_KNIGHT', 'Siege engines on elephants'], ['Jayavarman VII', 'Suryavarman II']),
  A(3, 'Coastal', 'Đại Việt', 'Vietnamese', '#DA251D', 'Golden star on red', 'GOV_ABSOLUTE', 'REL_BUDDHISM', 'Beat back three Mongol invasions in the jungle and the river deltas.', ['Bạch Đằng Stake-Ambushers', 'UNIT_MAN_AT_ARMS', 'Ambush on rivers'], ['Trần Hưng Đạo', 'Lê Lợi']),
  A(3, 'Woodland', 'Pagan Kingdom (Burma)', 'Bamar', '#FECB00', 'Peacock and pagodas on gold', 'GOV_ABSOLUTE', 'REL_BUDDHISM', 'Unified Burma in 1044 and raised ten thousand temples on the Irrawaddy.', ['Burmese War Elephants', 'UNIT_FEUDAL_KNIGHT', 'Trample through jungle'], ['Anawrahta', 'Kyansittha']),
  A(3, 'Woodland', 'Kingdom of Benin', 'Edo', '#8B0000', 'Bronze leopard on deep red', 'GOV_ABSOLUTE', 'REL_ANIMISM', 'Forest kingdom of walled Benin City and its famous bronzes.', ['Ekpe Leopard Guard', 'UNIT_MAN_AT_ARMS', 'Ambush in the forest'], ['Ewuare the Great', 'Idia']),
  A(3, 'Woodland', 'Grand Duchy of Lithuania', 'Baltic', '#006A44', 'White knight (Vytis) on red', 'GOV_FEUDAL', 'REL_ANIMISM', 'Europe\'s last pagan state, stretching from the Baltic to the Black Sea.', ['Lithuanian Forest Riders', 'UNIT_FEUDAL_KNIGHT', 'Fight in marsh and forest'], ['Vytautas the Great', 'Gediminas']),
  A(4, 'Woodland', 'Later Jin (Manchu)', 'Mongolic-Manchu', '#E5B80B', 'Golden dragon on yellow', 'GOV_FEUDAL', 'REL_SKY_FATHER', 'Nurhaci united the Jurchen of the Manchurian forests and founded the Eight Banners.', ['Eight Banner Archers', 'UNIT_CUIRASSIER', 'Mounted archer-bannermen'], ['Nurhaci', 'Hong Taiji']),
  A(4, 'Woodland', 'Ashanti Empire', 'Akan', '#FCD116', 'Golden stool on black', 'GOV_FEUDAL', 'REL_ANIMISM', 'Akan forest empire of gold, held together by the Golden Stool.', ['Asafo Musketeers', 'UNIT_MUSKETEER', 'Strong in the forest'], ['Osei Tutu', 'Yaa Asantewaa']),
  A(4, 'Woodland', 'Mapuche (Araucanía)', 'Mapudungun', '#0F47AF', 'Blue banner with white star', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Held the southern forests against the Inca and Spain for three centuries.', ['Mapuche Lancers', 'UNIT_CUIRASSIER', 'Lancers of the woods'], ['Lautaro', 'Caupolicán']),
  A(5, 'Coastal', 'Kingdom of Dahomey', 'Fon', '#E8112D', 'Elephant and crown on red', 'GOV_ABSOLUTE', 'REL_ANIMISM', 'West African kingdom famous for its all-female Agojie regiment.', ['Agojie', 'UNIT_RIFLE_DIVISION', 'Elite women warriors'], ['Ghezo', 'Agaja']),
  A(5, 'Woodland', 'Kingdom of Buganda', 'Bantu', '#000000', 'Lion and spears on black and gold', 'GOV_ABSOLUTE', 'REL_ANIMISM', 'Lake Victoria kingdom with a war-canoe navy and a powerful Kabaka.', ['Buganda War Canoes', 'UNIT_RIFLE_DIVISION', 'Command the great lake'], ['Mutesa I', 'Kintu']),
  A(5, 'Woodland', 'Shawnee Confederacy', 'Algonquian', '#7B4B2A', 'Panther and stars on brown', 'GOV_CHIEFDOM', 'REL_ANIMISM', 'Tecumseh\'s alliance of the Ohio forests against American expansion.', ['Tecumseh\'s Braves', 'UNIT_RIFLE_DIVISION', 'Forest ambush'], ['Tecumseh', 'Tenskwatawa']),
  A(5, 'Woodland', 'Austria-Hungary', 'Germanic-Magyar', '#E2C044', 'Double eagle on gold', 'GOV_CONST_MONARCHY', 'IDEO_NATIONALISM', 'The Dual Monarchy of 1867, ruling a dozen peoples from Vienna and Budapest.', ['Kaiserjäger', 'UNIT_RIFLE_DIVISION', 'Alpine infantry'], ['Franz Joseph', 'Empress Elisabeth'], 'Archduchy of Austria (Habsburg)'),
  A(6, 'Coastal', 'Socialist Republic of Vietnam', 'Vietnamese', '#DA251D', 'Yellow star on red', 'GOV_VANGUARD', 'IDEO_SOCIALISM', 'Won independence in 1954 and unification in 1975.', ['Jungle Regulars', 'UNIT_MECH_INFANTRY', 'Hide and strike in jungle'], ['Hồ Chí Minh', 'Võ Nguyên Giáp']),
  A(6, 'Woodland', 'Federal Republic of Nigeria', 'Niger-Congo', '#008751', 'Green, white, green', 'GOV_DEMO_REPUBLIC', 'IDEO_NATIONALISM', 'Africa\'s most populous nation, independent since 1960.', ['Nigerian Mechanised', 'UNIT_MECH_INFANTRY', 'Large reserves'], ['Nnamdi Azikiwe', 'Chinua Achebe']),
  A(6, 'Woodland', 'Republic of Ireland', 'Gaelic', '#169B62', 'Green, white and orange', 'GOV_DEMO_REPUBLIC', 'IDEO_LIBERALISM', 'Independent since 1922; a trading republic of the Atlantic.', ['Irish Rangers', 'UNIT_MECH_INFANTRY', 'Hold the hedgerows'], ['Michael Collins', 'W. B. Yeats']),
];

```

---

## FILE 08/14 — `src/data/rules.js`

```js
import { EXTRA_TECH_LAWS } from './tech_unlocks.js';
import { EXPANDED_UNITS, UNIT_BRANCHES, branchOfUnit, ARMY_TEMPLATES } from './units_expanded.js';
import { COMBAT_TECHS, NEW_UNITS, ROLE_OF, UPGRADES } from './combat.js';
import { LANES, BONUS_TECHS, NEW_BUILDINGS, assignLanes, applyCosts, effectText } from './tech_tree.js';
import { GATE_TECHS, applyGates } from './era_gates.js';
import { UNIT_RES, UNIT_FUEL, BUILDING_RES, BUILDING_FUEL, EXTRACTION_BUILDINGS, STRATEGIC } from './resources.js';
/**
 * Honor of Empires — Core Build rules data.
 * Owner: Chief Engineer (Claude). Values are first-pass balance for the core build
 * and are expected to change after play-testing. All rates are PER YEAR; the turn
 * length (years per turn) is set by the player's era, so one turn applies
 * rate x yearsPerTurn. Durations are in YEARS and shown to the player as turns.
 */

export const RESOURCES = ['food', 'wood', 'stone', 'gold', 'influence'];
export const RESOURCE_LABELS = { food: 'Food', wood: 'Wood', stone: 'Stone', gold: 'Gold', influence: 'Influence', manpower: 'Manpower' };

export const START_YEAR = -4500; // negative = BC
export const STARTING_STOCKS = { food: 150, wood: 80, stone: 40, gold: 120, influence: 25 };

/** Eras. Turn length follows the PLAYER's era (CEO decision, 2026-11-25). */
export const ERAS = [
  { id: 'ancient', name: 'Ancient Era', yearsPerTurn: 10, calendarYears: 12, index: 0, systems: [
    { name: 'Settlement & Growth', text: 'Found villages on open land, grow them into towns and cities.' },
    { name: 'Land Warfare', text: 'Raise armies, raid, and storm unwalled villages in a single assault.' },
    { name: 'Statecraft', text: 'Laws, influence, national decisions, Great People and your Nation Path.' },
  ] },
  { id: 'bronze', name: 'Bronze Age', yearsPerTurn: 5, calendarYears: 26, startYear: -3300, index: 1, systems: [
    { name: 'Seafaring', tech: 'sailing', text: 'Harbors and galleys. Armies sail along the coasts; fleets sail the sea zones, fight at sea, clear the way for landings and blockade enemy ports. Open ocean waits for a later age.' },
    { name: 'Trade', tech: 'currency', text: 'Trade agreements open routes over land or sea. Longer, safer routes earn more; war and blockades cut them.' },
    { name: 'Roads', tech: 'the_wheel', text: 'Build roads territory by territory. Armies march twice as fast on them and land trade earns more.' },
  ] },
  { id: 'iron', name: 'Iron Age', yearsPerTurn: 2, calendarYears: 18, startYear: -1200, index: 2, systems: [
    { name: 'Walls', tech: 'iron_working', text: 'Palisades, then Stone and Fortress Walls. Walled cities can no longer be taken in one assault.' },
    { name: 'Sieges', tech: 'iron_working', text: 'Surround a walled city to starve it and wear down its walls, then storm the breach. Catapults batter walls; fleets cut off sea supply.' },
  ] },
  { id: 'medieval', name: 'Medieval Era', yearsPerTurn: 1, calendarYears: 8.5, startYear: 500, index: 3, systems: [
    { name: 'Religion', tech: 'theology', text: 'Establish a state faith. Faith spreads territory by territory through temples, monasteries and missionaries; lands of another faith grow restless; shared faith brings nations together.' },
    { name: 'Feudal Levies', tech: 'feudalism', text: 'Call the Banners: raise a large army of levies from your lands for a few turns, paid in food rather than gold.' },
    { name: 'Commanded Battles', tech: 'chivalry', text: 'Give each army a battle tactic — Charge, Hold the Line, Flank or Skirmish. Each beats one and loses to another.' },
    { name: 'Vassals & Marriages', tech: 'feudalism', text: 'Demand vassalage from a beaten foe (tribute, and they fight beside you); seal friendships with royal marriages.' },
  ] },
  { id: 'renaissance', name: 'Renaissance', yearsPerTurn: 1, calendarYears: 3, startYear: 1450, index: 4, systems: [
    { name: 'Ocean Navigation', tech: 'ocean_navigation', text: 'Ships and troops cross the open ocean (deep-sea zones). Galleons rule the waves; voyages reach farther.' },
    { name: 'Colonies', tech: 'cartography', text: 'Send colonists from your ports to unclaimed coasts across the sea. Colonies ship colonial goods home; a large colony can be chartered as a colonial nation — your vassal, until it seeks independence.' },
  ] },
  { id: 'industrial', name: 'Industrial Era & World Wars', yearsPerTurn: 1, calendarYears: 2, startYear: 1760, index: 5, systems: [
    { name: 'Railways', tech: 'railways', text: 'Lay railways over your roads. Armies ride the rails five territories a turn through your own and allied land; rail-linked land trades and integrates faster.' },
    { name: 'Factories', tech: 'industrialization', text: 'Factories pour out gold, materials and research and speed every building and regiment in their city.' },
    { name: 'Fronts & Army Groups', tech: 'telegraph', text: 'Group armies into a front against one enemy. On HOLD they spread along the border where the threat is greatest; on ADVANCE they pick the weakest points and push. Command several fronts at once.' },
    { name: 'Total War', tech: 'total_war', text: 'Mass mobilisation puts millions under arms: divisions of ten thousand, armour, artillery and air wings.' },
  ] },
  { id: 'modern', name: 'Modern Era', yearsPerTurn: 1, calendarYears: 1.2, startYear: 1945, index: 6, systems: [
    { name: 'Air Power', tech: 'jet_engines', text: 'Fighter wings based in your cities and armies win the skies within their range: the side with air superiority fights harder below it. Bombers strike enemy cities in range; fighters and radar intercept them.' },
    { name: 'Ideologies', tech: 'mass_media', text: 'Choose the ideology of the state — Liberalism, Socialism, Nationalism, Technocracy or Ecocentrism. Nations that share it draw together; rivals drift apart.' },
    { name: 'Global Organisations', tech: 'international_law', text: 'Found or join a Defence Pact (members defend one another), a Trade Bloc (more and richer trade) or the World Assembly (stability and influence for members; condemnation for aggressors).' },
    { name: 'Nuclear Deterrence', tech: 'nuclear_fission', text: 'A nuclear deterrent: no nation without one dares declare war on you.' },
  ] },
  { id: 'future', name: 'Future Era', yearsPerTurn: 1, calendarYears: 1, startYear: 2050, index: 7, systems: [
    { name: 'Space Programme', tech: 'orbital_mechanics', text: 'Build a Launch Complex and put a station in orbit; then bases on the Moon, colonies on Mars and Venus, mines in the asteroid belt and outposts on the outer moons. Colonies grow over time and ship home gold and research.' },
    { name: 'The Doomsday Clock', tech: 'fusion_warheads', text: 'Six endgame technologies — warheads, pathogens, conscious machines, nanites, weather control and vacuum energy — each grant great power and push the world toward midnight. Each can unleash a catastrophe. At midnight comes the Extinction Event: only nations with colonies beyond Earth survive.' },
    { name: 'Counter-Technologies', tech: 'planetary_shield', text: 'Each doomsday technology has a counter: shields, immunisation, alignment, immune lattices, climate restoration and containment. A counter protects you from its catastrophe and lets you sponsor a disarmament treaty in the World Assembly.' },
    { name: 'Megaprojects', tech: 'nanofabrication', text: 'Space Elevator, Orbital Ring, Generation Ark, Global Mind and Dyson Swarm: vast works that change the whole nation.' },
    { name: 'Interstellar Colonies', tech: 'hyperspace_navigation', text: 'Colony ships to other stars: Proxima, Barnard\'s Star, Tau Ceti, TRAPPIST-1 and Kepler-442.' },
    { name: 'Future Tech', tech: 'future_tech', text: 'Research never ends: Future Tech I, II, III… each adds research, gold and stability.' },
  ] },
];
/** The road ahead (CEO directive: each age adds a system or two, building to Hearts of Iron-scale war).
 *  Planned, not built; shown on the Ages tab so players see where the game is going. */
export const FUTURE_AGES = []; // all eight eras of the master bundle are now built
// each age's strategic resource joins its list of systems (0.11)
for (const r of STRATEGIC) { const e = ERAS.find(x => x.id === r.era); if (e) (e.systems ??= []).push({ name: `${r.icon} ${r.name}`, tech: r.reveal, text: r.text, resource: true }); }
export const ERA_BY_ID = Object.fromEntries(ERAS.map(e => [e.id, e]));
export const CORE_BUILD_LAST_ERA = 'future';

export const BRANCHES = LANES; // six lanes since 0.15 (tech_tree.mjs)

/** Technologies. `breakthrough` advances the nation to `advancesTo`. */
export const TECHS = [
  // Ancient
  { id: 'pottery', name: 'Pottery', era: 'ancient', branch: 'economic', cost: 0, requires: [], text: 'Granary.' },
  { id: 'masonry', name: 'Masonry', era: 'ancient', branch: 'infrastructure', cost: 80, requires: [], text: 'Quarry, Town level.' },
  { id: 'animal_husbandry', name: 'Animal Husbandry', era: 'ancient', branch: 'economic', cost: 70, requires: [], text: '+10% food on plains.' },
  { id: 'archery', name: 'Archery', era: 'ancient', branch: 'military', cost: 70, requires: [], text: 'Archers.' },
  { id: 'mysticism', name: 'Mysticism', era: 'ancient', branch: 'cultural', cost: 70, requires: [], text: 'Shrine.' },
  { id: 'fishing', name: 'Fishing', era: 'ancient', branch: 'infrastructure', cost: 70, requires: [], text: 'Fishing Huts on the coast.' },
  { id: 'mining', name: 'Mining', era: 'ancient', branch: 'economic', cost: 90, requires: ['masonry'], text: '+25% stone, +10% gold.' },
  { id: 'horseback_riding', name: 'Horseback Riding', era: 'ancient', branch: 'military', cost: 95, requires: ['animal_husbandry'], text: 'Horsemen.' },
  { id: 'writing', name: 'Writing', era: 'ancient', branch: 'cultural', cost: 110, requires: ['mysticism'], text: 'Library, City level.' },  { id: 'bronze_working', name: 'Bronze Working', era: 'ancient', branch: 'military', cost: 175, requires: ['mining', 'writing'], breakthrough: true, advancesTo: 'bronze', text: 'BREAKTHROUGH: enter the Bronze Age. Spearmen, Smithy. Opens Seafaring, Trade and Roads.' },
  // Bronze
  { id: 'the_wheel', name: 'The Wheel', era: 'bronze', branch: 'infrastructure', cost: 170, requires: ['bronze_working'], text: 'ROADS: build roads (armies march twice as fast, land trade +). Workshop.' },
  { id: 'sailing', name: 'Sailing', era: 'bronze', branch: 'infrastructure', cost: 190, requires: ['bronze_working'], text: 'SEAFARING: Harbor, Galleys and fleets; armies sail across coastal waters.' },
  { id: 'construction', name: 'Construction', era: 'bronze', branch: 'infrastructure', cost: 240, requires: ['bronze_working'], text: '+20% build speed.' },
  { id: 'chariotry', name: 'Chariotry', era: 'bronze', branch: 'military', cost: 210, requires: ['the_wheel', 'horseback_riding'], text: 'Chariots.' },
  { id: 'currency', name: 'Currency', era: 'bronze', branch: 'economic', cost: 190, requires: ['bronze_working', 'writing'], text: 'TRADE: trade agreements and routes; Market; adjustable tax rate.' },
  { id: 'irrigation', name: 'Irrigation', era: 'bronze', branch: 'economic', cost: 210, requires: ['bronze_working'], text: 'Irrigation works.' },
  { id: 'polytheism', name: 'Polytheism', era: 'bronze', branch: 'cultural', cost: 190, requires: ['bronze_working', 'mysticism'], text: 'Temple; found a religion.' },
  { id: 'code_of_laws', name: 'Code of Laws', era: 'bronze', branch: 'cultural', cost: 225, requires: ['bronze_working', 'writing'], text: 'Chiefdom government; Laws.' },
  { id: 'iron_working', name: 'Iron Working', era: 'bronze', branch: 'military', cost: 370, requires: ['construction', 'currency'], breakthrough: true, advancesTo: 'iron', text: 'BREAKTHROUGH: enter the Iron Age. Swordsmen, Large City level. WALLS & SIEGES: Palisades.' },
  // Iron
  { id: 'fortification', name: 'Fortification', era: 'iron', branch: 'infrastructure', cost: 415, requires: ['iron_working'], text: 'Stone Walls.' },
  { id: 'engineering', name: 'Engineering', era: 'iron', branch: 'infrastructure', cost: 480, requires: ['iron_working', 'construction'], text: 'Aqueduct, Fortress Walls, Metropolis; paved roads (even faster).' },
  { id: 'siege_craft', name: 'Siege Craft', era: 'iron', branch: 'military', cost: 450, requires: ['iron_working'], text: 'Catapults (batter down walls).' },
  { id: 'cavalry_tactics', name: 'Cavalry Tactics', era: 'iron', branch: 'military', cost: 465, requires: ['iron_working', 'chariotry'], text: 'Cavalry.' },
  { id: 'trade_networks', name: 'Trade Networks', era: 'iron', branch: 'economic', cost: 415, requires: ['iron_working', 'sailing'], text: '+50% trade route income; +1 trade route.' },
  { id: 'philosophy', name: 'Philosophy', era: 'iron', branch: 'cultural', cost: 480, requires: ['iron_working', 'code_of_laws'], text: '+15% research; Great People appear more often.' },
  { id: 'statecraft', name: 'Statecraft', era: 'iron', branch: 'cultural', cost: 465, requires: ['iron_working', 'code_of_laws'], text: 'Monarchy and Republic governments.' },
  { id: 'feudalism', name: 'Feudalism', era: 'iron', branch: 'military', cost: 700, requires: ['fortification', 'statecraft'], breakthrough: true, advancesTo: 'medieval', text: 'BREAKTHROUGH: enter the Medieval Era. Feudal Monarchy, Men-at-Arms. FEUDAL LEVIES and VASSALS & MARRIAGES.' },
  // Medieval
  { id: 'castles', name: 'Castles', era: 'medieval', branch: 'infrastructure', cost: 560, requires: ['feudalism'], text: 'Castle (walls level 4).' },
  { id: 'heavy_plough', name: 'Heavy Plough', era: 'medieval', branch: 'infrastructure', cost: 520, requires: ['feudalism'], text: 'Mill (+25% food).' },
  { id: 'shipbuilding', name: 'Shipbuilding', era: 'medieval', branch: 'infrastructure', cost: 580, requires: ['feudalism', 'sailing'], text: 'Cogs; +1 zone on sea voyages.' },
  { id: 'chivalry', name: 'Chivalry', era: 'medieval', branch: 'military', cost: 580, requires: ['feudalism', 'cavalry_tactics'], text: 'Knights. COMMANDED BATTLES: battle tactics for every army.' },
  { id: 'crossbows', name: 'Crossbows', era: 'medieval', branch: 'military', cost: 520, requires: ['feudalism'], text: 'Crossbowmen.' },
  { id: 'siege_engines', name: 'Siege Engines', era: 'medieval', branch: 'military', cost: 620, requires: ['castles', 'siege_craft'], text: 'Trebuchets (batter castles).' },
  { id: 'guilds', name: 'Guilds', era: 'medieval', branch: 'economic', cost: 560, requires: ['feudalism', 'currency'], text: 'Guild Hall (+15% gold, +1 trade route).' },
  { id: 'banking', name: 'Banking', era: 'medieval', branch: 'economic', cost: 660, requires: ['guilds'], text: '+15% gold; trade routes +25%.' },
  { id: 'theology', name: 'Theology', era: 'medieval', branch: 'cultural', cost: 560, requires: ['feudalism', 'philosophy'], text: 'RELIGION: establish a state faith. Monastery, Cathedral.' },
  { id: 'scholasticism', name: 'Scholasticism', era: 'medieval', branch: 'cultural', cost: 660, requires: ['theology'], text: 'University (+research).' },
  { id: 'printing_press', name: 'Printing Press', era: 'medieval', branch: 'cultural', cost: 900, requires: ['scholasticism', 'banking'], breakthrough: true, advancesTo: 'renaissance', text: 'BREAKTHROUGH: enter the Renaissance. Press Freedom law.' },
  // Renaissance
  { id: 'astronomy', name: 'Astronomy', era: 'renaissance', branch: 'cultural', cost: 680, requires: ['printing_press'], text: 'Observatory (+research).' },
  { id: 'ocean_navigation', name: 'Ocean Navigation', era: 'renaissance', branch: 'infrastructure', cost: 720, requires: ['printing_press', 'shipbuilding'], text: 'OCEAN NAVIGATION: deep-sea zones open; Galleons; +1 zone on voyages.' },
  { id: 'cartography', name: 'Cartography', era: 'renaissance', branch: 'economic', cost: 720, requires: ['ocean_navigation'], text: 'COLONIES: send colonists overseas; +1 zone on voyages.' },
  { id: 'mercantilism', name: 'Mercantilism', era: 'renaissance', branch: 'economic', cost: 780, requires: ['cartography', 'banking'], text: 'Colonial goods +50%; +1 trade route; Mercantile Charter law; Trading Company.' },
  { id: 'gunpowder', name: 'Gunpowder', era: 'renaissance', branch: 'military', cost: 720, requires: ['printing_press', 'siege_engines'], text: 'Musketeers, Cannons, Star Fort; Standing Army law.' },
  { id: 'pike_and_shot', name: 'Pike and Shot', era: 'renaissance', branch: 'military', cost: 760, requires: ['gunpowder'], text: 'Pike & Shot regiments.' },
  { id: 'cuirassiers', name: 'Heavy Horse', era: 'renaissance', branch: 'military', cost: 760, requires: ['gunpowder', 'chivalry'], text: 'Cuirassiers.' },
  { id: 'absolutism', name: 'Absolutism', era: 'renaissance', branch: 'cultural', cost: 700, requires: ['printing_press', 'theology'], text: 'Absolutist Monarchy.' },
  { id: 'parliamentarism', name: 'Parliamentarism', era: 'renaissance', branch: 'cultural', cost: 760, requires: ['absolutism', 'astronomy'], text: 'Constitutional Monarchy.' },
  { id: 'steam_power', name: 'Steam Power', era: 'renaissance', branch: 'infrastructure', cost: 950, requires: ['mercantilism', 'astronomy'], breakthrough: true, advancesTo: 'industrial', text: 'BREAKTHROUGH: enter the Industrial Era. Free Trade law.' },
  // Industrial Era & World Wars
  { id: 'railways', name: 'Railways', era: 'industrial', branch: 'infrastructure', cost: 820, requires: ['steam_power'], text: 'RAILWAYS: lay rail over roads.' },
  { id: 'industrialization', name: 'Industrialization', era: 'industrial', branch: 'economic', cost: 820, requires: ['steam_power'], text: 'FACTORIES.' },
  { id: 'rifling', name: 'Rifling', era: 'industrial', branch: 'military', cost: 820, requires: ['steam_power', 'gunpowder'], text: 'Rifle Divisions.' },
  { id: 'telegraph', name: 'Telegraph', era: 'industrial', branch: 'infrastructure', cost: 860, requires: ['railways'], text: 'FRONTS & ARMY GROUPS. +10% research.' },
  { id: 'democracy', name: 'Democracy', era: 'industrial', branch: 'cultural', cost: 860, requires: ['steam_power', 'parliamentarism'], text: 'Democratic Republic.' },
  { id: 'socialism', name: 'Socialism', era: 'industrial', branch: 'cultural', cost: 860, requires: ['industrialization'], text: 'One-Party Vanguard State.' },
  { id: 'artillery', name: 'Modern Artillery', era: 'industrial', branch: 'military', cost: 880, requires: ['rifling'], text: 'Artillery Corps; Fortified Line.' },
  { id: 'dreadnoughts', name: 'Dreadnoughts', era: 'industrial', branch: 'military', cost: 900, requires: ['industrialization', 'ocean_navigation'], text: 'Battleships.' },
  { id: 'combustion', name: 'Combustion', era: 'industrial', branch: 'economic', cost: 900, requires: ['industrialization'], text: '+20% materials; Oil Refinery.' },
  { id: 'aviation', name: 'Aviation', era: 'industrial', branch: 'military', cost: 940, requires: ['combustion'], text: 'Fighter Wings.' },
  { id: 'mechanized_warfare', name: 'Mechanised Warfare', era: 'industrial', branch: 'military', cost: 980, requires: ['combustion', 'rifling'], text: 'Armoured Divisions.' },
  { id: 'total_war', name: 'Total War', era: 'industrial', branch: 'military', cost: 1000, requires: ['telegraph', 'mechanized_warfare'], text: 'TOTAL WAR: Mass Mobilisation law; Military Junta.' },
  { id: 'electronics', name: 'Electronics', era: 'industrial', branch: 'infrastructure', cost: 1100, requires: ['total_war', 'aviation'], breakthrough: true, advancesTo: 'modern', text: 'BREAKTHROUGH: enter the Modern Era.' },
  // Modern Era
  { id: 'mass_media', name: 'Mass Media', era: 'modern', branch: 'cultural', cost: 900, requires: ['electronics'], text: 'IDEOLOGIES.' },
  { id: 'international_law', name: 'International Law', era: 'modern', branch: 'cultural', cost: 920, requires: ['electronics'], text: 'GLOBAL ORGANISATIONS.' },
  { id: 'jet_engines', name: 'Jet Engines', era: 'modern', branch: 'military', cost: 940, requires: ['electronics'], text: 'AIR POWER: Jet Fighters; air superiority.' },
  { id: 'strategic_bombing', name: 'Strategic Bombing', era: 'modern', branch: 'military', cost: 960, requires: ['jet_engines'], text: 'Strategic Bombers.' },
  { id: 'radar', name: 'Radar', era: 'modern', branch: 'infrastructure', cost: 900, requires: ['electronics'], text: 'Radar Station (air defence).' },
  { id: 'computers', name: 'Computers', era: 'modern', branch: 'economic', cost: 980, requires: ['electronics'], text: 'Research Lab; Corporate Directorate.' },
  { id: 'combined_arms', name: 'Combined Arms', era: 'modern', branch: 'military', cost: 1000, requires: ['electronics', 'total_war'], text: 'Mechanised Infantry, Main Battle Tanks.' },
  { id: 'guided_missiles', name: 'Guided Missiles', era: 'modern', branch: 'military', cost: 1040, requires: ['radar', 'jet_engines'], text: 'Missile Cruisers.' },
  { id: 'nuclear_fission', name: 'Nuclear Fission', era: 'modern', branch: 'infrastructure', cost: 1100, requires: ['computers'], text: 'NUCLEAR DETERRENCE; Nuclear Plant.' },
  { id: 'space_flight', name: 'Space Flight', era: 'modern', branch: 'infrastructure', cost: 1800, requires: ['guided_missiles', 'computers'], breakthrough: true, advancesTo: 'future', text: 'BREAKTHROUGH: enter the Future Era.' },
  // Future Era — Near Future (doomsday technologies carry `doomsday`; their counters carry `counter`)
  { id: 'orbital_mechanics', name: 'Orbital Mechanics', era: 'future', branch: 'infrastructure', cost: 930, requires: ['space_flight'], text: 'SPACE PROGRAMME: Launch Complex; Low Orbit Station.' },
  { id: 'fusion_power', name: 'Fusion Power', era: 'future', branch: 'economic', cost: 960, requires: ['space_flight'], text: 'Fusion Reactor.' },
  { id: 'neural_networks', name: 'Neural Networks', era: 'future', branch: 'economic', cost: 930, requires: ['space_flight'], text: 'Quantum Server Vault; Neural Consensus government.' },
  { id: 'genetic_engineering', name: 'Genetic Engineering', era: 'future', branch: 'cultural', cost: 930, requires: ['space_flight'], text: 'Gene Clinic.' },
  { id: 'powered_armour', name: 'Powered Armour', era: 'future', branch: 'military', cost: 960, requires: ['space_flight'], text: 'Powered Armour Infantry.' },
  { id: 'drone_warfare', name: 'Drone Warfare', era: 'future', branch: 'military', cost: 960, requires: ['space_flight'], text: 'Drone Swarms.' },
  { id: 'railguns', name: 'Railguns', era: 'future', branch: 'military', cost: 990, requires: ['space_flight'], text: 'Railgun Cruisers.' },
  { id: 'arcologies', name: 'Arcologies', era: 'future', branch: 'infrastructure', cost: 990, requires: ['fusion_power'], text: 'Arcology.' },
  { id: 'global_network', name: 'Global Network', era: 'future', branch: 'cultural', cost: 990, requires: ['neural_networks'], effects: { influence: 1, researchPct: 10 }, text: '+1 influence/yr, +10% research.' },
  { id: 'fusion_warheads', name: 'Fusion Warheads', era: 'future', branch: 'military', cost: 1120, requires: ['fusion_power', 'nuclear_fission'], doomsday: 'wmd', text: '☢ DOOMSDAY: WMD strikes on any land of a nation you are at war with; a deterrent of your own. Moves the Doomsday Clock.' },
  { id: 'engineered_pathogens', name: 'Engineered Pathogens', era: 'future', branch: 'cultural', cost: 1120, requires: ['genetic_engineering'], doomsday: 'plague', effects: { foodPct: 15, growthPct: 10 }, text: '☣ DOOMSDAY: gene-forged crops and hardier people (+15% food, +10% growth). Risk: a laboratory pandemic.' },
  { id: 'climate_engineering', name: 'Climate Engineering', era: 'future', branch: 'infrastructure', cost: 1120, requires: ['arcologies'], doomsday: 'climate', effects: { foodPct: 20 }, text: '☁ DOOMSDAY: weather control (+20% food; no droughts or floods). Risk: runaway climate.' },
  { id: 'planetary_shield', name: 'Planetary Shield', era: 'future', branch: 'infrastructure', cost: 1180, requires: ['fusion_power', 'radar'], counter: 'wmd', text: 'COUNTER ☢: Shield Generator; WMD strikes on your land do a quarter of the harm; Nuclear Winter hurts you half as much.' },
  { id: 'universal_immunisation', name: 'Universal Immunisation', era: 'future', branch: 'cultural', cost: 1120, requires: ['genetic_engineering'], counter: 'plague', text: 'COUNTER ☣: your people are immune to pandemics, and the sickness cannot spread through your land.' },
  { id: 'climate_restoration', name: 'Climate Restoration', era: 'future', branch: 'infrastructure', cost: 1120, requires: ['arcologies'], counter: 'climate', effects: { foodPct: 5 }, text: 'COUNTER ☁: your land shrugs off runaway climate; +5% food.' },
  // Interplanetary
  { id: 'lunar_industry', name: 'Lunar Industry', era: 'future', branch: 'economic', cost: 1360, requires: ['orbital_mechanics'], text: 'Lunar Base.' },
  { id: 'fusion_drive', name: 'Fusion Drive', era: 'future', branch: 'infrastructure', cost: 1430, requires: ['orbital_mechanics', 'fusion_power'], text: 'Mars Colony; Asteroid Belt Mining.' },
  { id: 'nanofabrication', name: 'Nanofabrication', era: 'future', branch: 'infrastructure', cost: 1430, requires: ['fusion_power', 'neural_networks'], text: 'Nanoforge; MEGAPROJECTS: Orbital Ring, Space Elevator.' },
  { id: 'hover_vehicles', name: 'Hover Vehicles', era: 'future', branch: 'military', cost: 1430, requires: ['powered_armour', 'fusion_power'], text: 'Hover Tanks.' },
  { id: 'laser_weapons', name: 'Laser Weapons', era: 'future', branch: 'military', cost: 1490, requires: ['railguns', 'fusion_power'], text: 'Laser Frigates.' },
  { id: 'starfighters', name: 'Starfighters', era: 'future', branch: 'military', cost: 1550, requires: ['drone_warfare', 'orbital_mechanics'], text: 'Starfighter Wings.' },
  { id: 'war_walkers', name: 'War Walkers', era: 'future', branch: 'military', cost: 1610, requires: ['hover_vehicles', 'nanofabrication'], text: 'Assault Walkers.' },
  { id: 'planetary_governance', name: 'Planetary Governance', era: 'future', branch: 'cultural', cost: 1490, requires: ['global_network'], text: 'Planetary Hegemony government.' },
  { id: 'terraforming', name: 'Terraforming', era: 'future', branch: 'infrastructure', cost: 1610, requires: ['fusion_drive', 'arcologies'], text: 'Venus Cloud Cities; MEGAPROJECT: Generation Ark; off-world colonies yield +25%.' },
  { id: 'cosmic_expansionism', name: 'Cosmic Expansionism', era: 'future', branch: 'cultural', cost: 1550, requires: ['planetary_governance', 'lunar_industry'], text: 'Ideology: The Aether Way (off-world colonies +30%, launches -25%).' },
  { id: 'artificial_consciousness', name: 'Artificial Consciousness', era: 'future', branch: 'economic', cost: 1610, requires: ['global_network'], doomsday: 'ai', effects: { researchPct: 40, buildSpeed: 15 }, text: '⌬ DOOMSDAY: thinking machines (+40% research, +15% build speed). Risk: a Machine Uprising.' },
  { id: 'self_replicating_nanites', name: 'Self-Replicating Nanites', era: 'future', branch: 'infrastructure', cost: 1610, requires: ['nanofabrication'], doomsday: 'nanites', effects: { buildSpeed: 50, goldPct: 15 }, text: '⬢ DOOMSDAY: machines that build themselves (+50% build speed, +15% gold). Risk: the Grey Tide.' },
  { id: 'orbital_bombardment', name: 'Orbital Bombardment', era: 'future', branch: 'military', cost: 1670, requires: ['starfighters', 'lunar_industry'], doomsday: 'wmd', text: '☢ DOOMSDAY: kinetic strikes from orbit on any enemy land — no fallout, a smaller push on the Clock. Needs a Low Orbit Station.' },
  { id: 'alignment_protocols', name: 'Alignment Protocols', era: 'future', branch: 'economic', cost: 1490, requires: ['neural_networks'], counter: 'ai', effects: { stability: 3 }, text: 'COUNTER ⌬: your machines stay loyal — no Machine Uprising in your realm; +3 stability.' },
  { id: 'nanite_immune_lattice', name: 'Nanite Immune Lattice', era: 'future', branch: 'infrastructure', cost: 1490, requires: ['nanofabrication'], counter: 'nanites', text: 'COUNTER ⬢: the Grey Tide cannot take your land.' },
  // Interstellar
  { id: 'antimatter_power', name: 'Antimatter Power', era: 'future', branch: 'economic', cost: 1860, requires: ['fusion_drive', 'nanofabrication'], text: 'Antimatter Reactor; Outer Moons colonies.' },
  { id: 'hyperspace_navigation', name: 'Hyperspace Navigation', era: 'future', branch: 'infrastructure', cost: 2110, requires: ['antimatter_power', 'fusion_drive'], text: 'INTERSTELLAR: colony ships to other stars.' },
  { id: 'orbital_battlestations', name: 'Orbital Battlestations', era: 'future', branch: 'military', cost: 1980, requires: ['laser_weapons', 'starfighters'], text: 'Orbital Battlestations.' },
  { id: 'void_dreadnoughts', name: 'Void Dreadnoughts', era: 'future', branch: 'military', cost: 2230, requires: ['orbital_battlestations', 'antimatter_power'], text: 'Void Dreadnoughts.' },
  { id: 'dyson_swarm', name: 'Dyson Swarm', era: 'future', branch: 'economic', cost: 2230, requires: ['antimatter_power', 'orbital_mechanics'], text: 'MEGAPROJECT: Dyson Swarm.' },
  { id: 'mind_uploading', name: 'Mind Uploading', era: 'future', branch: 'cultural', cost: 2110, requires: ['alignment_protocols', 'genetic_engineering'], effects: { stability: 10, researchPct: 10 }, text: 'Digital minds: +10 stability, +10% research; MEGAPROJECT: Global Mind.' },
  { id: 'vacuum_energy', name: 'Vacuum Energy', era: 'future', branch: 'infrastructure', cost: 2110, requires: ['antimatter_power'], doomsday: 'vacuum', effects: { goldPct: 40, researchPct: 20 }, text: '✺ DOOMSDAY: power from empty space (+40% gold, +20% research). Risk: a Reactor Cascade.' },
  { id: 'containment_fields', name: 'Containment Fields', era: 'future', branch: 'infrastructure', cost: 1980, requires: ['antimatter_power'], counter: 'vacuum', text: 'COUNTER ✺: your reactors cannot cascade.' },
  { id: 'future_tech', name: 'Future Tech', era: 'future', branch: 'cultural', cost: 2170, requires: ['hyperspace_navigation'], repeatable: true, text: 'Repeatable, forever: each level +3% research, +3% gold, +1 stability every second level (up to level 40).' },
];
TECHS.push(...COMBAT_TECHS);
TECHS.push(...BONUS_TECHS, ...GATE_TECHS);
applyGates(TECHS);
assignLanes(TECHS);
/** Pacing (Core Build 0.15, CEO directive 26 Nov 2026): costs come from the era and the tech's column, see tech_tree.mjs.
 *  Replaces the 0.10 per-era multipliers that made a first tech take ~100 turns. */
applyCosts(TECHS);
// Key (gate) technologies had no description: say what they give and why they matter (0.23)
for (const t of TECHS) if (t.gate && !t.text) t.text = `${(effectText(t.effects) || 'A step forward').replace(/^./, c => c.toUpperCase())}. A key step: the era breakthrough needs it.`;

// Build 3.7: Era pacing calibration (trim Medieval, Industrial, Modern research bottlenecks)
const _ERA_COST_SCALE_37 = { medieval: 0.78, industrial: 0.82, modern: 0.74 };
for (const _t of TECHS) {
  const _sc = _ERA_COST_SCALE_37[_t.era];
  if (_sc && _t.cost) _t.cost = Math.max(25, Math.round((_t.cost * _sc) / 5) * 5);
}
export const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t]));

/** City development levels (one city per territory in the core build). */
export const CITY_LEVELS = [
  { level: 1, name: 'Village', minPop: 0, slots: 2, requires: null, cost: null },
  { level: 2, name: 'Town', minPop: 8, slots: 3, requires: 'masonry', cost: { wood: 60, stone: 40, gold: 40 } },
  { level: 3, name: 'City', minPop: 20, slots: 4, requires: 'writing', cost: { wood: 80, stone: 100, gold: 100 } },
  { level: 4, name: 'Large City', minPop: 45, slots: 5, requires: 'iron_working', cost: { wood: 120, stone: 180, gold: 200 } },
  { level: 5, name: 'Metropolis', minPop: 90, slots: 6, requires: 'engineering', cost: { wood: 200, stone: 300, gold: 400 } },
];

/** Buildings. Effects are read by the economy system. */
export const BUILDINGS = [
  { id: 'granary', name: 'Granary', requires: 'pottery', cost: { wood: 30, stone: 10 }, years: 20, effects: { foodPct: 25, growth: 0.15 }, text: '+25% food, faster growth.' },
  { id: 'lumber_camp', name: 'Lumber Camp', requires: 'fire_hardening', cost: { wood: 15, gold: 10 }, years: 15, effects: { wood: 0.8 }, text: '+0.8 wood/yr (more in woodland).' },
  { id: 'quarry', name: 'Quarry', requires: 'masonry', cost: { wood: 25, gold: 10 }, years: 20, effects: { stone: 0.6 }, text: '+0.6 stone/yr (more in mountains).' },
  { id: 'palisade', name: 'Palisade', requires: 'iron_working', cost: { wood: 50 }, years: 10, effects: { walls: 1 }, text: 'Walls level 1: the city must be besieged.' },
  { id: 'fishing_huts', name: 'Fishing Huts', requires: 'fishing', coastal: true, cost: { wood: 25 }, years: 15, effects: { foodPct: 15, gold: 0.2 }, text: '+15% food, +0.2 gold/yr. Coastal only.' },
  { id: 'barracks', name: 'Barracks', requires: 'spear_craft', cost: { wood: 40, stone: 20 }, years: 20, effects: { recruitSpeed: 50 }, text: 'Units train twice as fast.' },
  { id: 'shrine', name: 'Shrine', requires: 'mysticism', cost: { stone: 20, gold: 20 }, years: 20, effects: { influence: 0.4, stability: 5 }, text: '+0.4 influence/yr, +5 stability.' },
  { id: 'stone_walls', name: 'Stone Walls', requires: 'fortification', replaces: 'palisade', cost: { stone: 80 }, years: 16, effects: { walls: 2 }, text: 'Walls level 2.' },
  { id: 'workshop', name: 'Workshop', requires: 'the_wheel', cost: { wood: 40, stone: 30 }, years: 25, effects: { buildSpeed: 25, wood: 0.4 }, text: '+25% build speed, +0.4 wood/yr.' },
  { id: 'library', name: 'Library', requires: 'writing', cost: { stone: 40, gold: 40 }, years: 25, effects: { research: 0.25 }, text: '+0.25 research/yr.' },
  { id: 'smithy', name: 'Smithy', requires: 'bronze_working', cost: { wood: 30, stone: 30 }, years: 20, effects: { unitStrength: 10, gold: 0.2, equipTier: 1 }, text: 'Bronze Weapons & Armour (Tier I) for troops trained or re-equipped here; +0.2 gold/yr.' },
  { id: 'armory', name: 'Master Armorer', requires: 'iron_working', replaces: 'smithy', cost: { wood: 45, stone: 65, gold: 60 }, years: 18, effects: { unitStrength: 16, gold: 0.4, equipTier: 2 }, text: 'Silver Weapons & Armour (Tier II) for troops trained or re-equipped here. Replaces Smithy.' },
  { id: 'war_foundry', name: 'Heavy Foundry & Arsenal', requires: 'steel', replaces: 'armory', cost: { stone: 130, gold: 180 }, years: 12, effects: { unitStrength: 22, gold: 0.8, buildSpeed: 20, equipTier: 3 }, text: 'Gold Weapons & Armour (Tier III) for troops trained or re-equipped here; +20% build speed. Replaces Master Armorer.' },
  { id: 'proving_grounds', name: 'Proving Grounds', requires: 'feudalism', cost: { wood: 55, stone: 45, gold: 70 }, years: 16, effects: { manpowerPct: 10, startRank: 2 }, text: 'Recruits start with 2 Bronze Experience Chevrons; +10% manpower.' },
  { id: 'war_college', name: 'Military Academy', requires: 'rifling', replaces: 'proving_grounds', cost: { stone: 120, gold: 200 }, years: 12, effects: { manpowerPct: 15, research: 0.4, startRank: 4 }, text: 'Recruits start with 1 Silver Experience Chevron (Rank 4); +15% manpower, +0.4 research/yr.' },
  { id: 'market', name: 'Market', requires: 'currency', cost: { wood: 40, gold: 60 }, years: 20, effects: { goldPct: 30 }, text: '+30% gold.' },
  { id: 'harbor', name: 'Harbor', requires: 'sailing', coastal: true, cost: { wood: 60 }, years: 25, free: true, effects: { foodPct: 15, gold: 0.6, harbor: 1 }, text: 'On the waterfront (no building slot). +15% food, +0.6 gold/yr. Builds galleys, opens sea trade, supplies the city by sea in a siege. Coastal only.' },
  { id: 'irrigation_works', name: 'Irrigation Works', requires: 'irrigation', cost: { wood: 30, stone: 30 }, years: 25, effects: { foodPct: 30 }, text: '+30% food.' },
  { id: 'temple', name: 'Temple', requires: 'polytheism', cost: { stone: 60, gold: 60 }, years: 30, effects: { influence: 0.8, stability: 10 }, text: '+0.8 influence/yr, +10 stability.' },
  { id: 'fortress_walls', name: 'Fortress Walls', requires: 'engineering', replaces: 'stone_walls', cost: { stone: 150 }, years: 20, effects: { walls: 3 }, text: 'Walls level 3.' },
  { id: 'castle', name: 'Castle', requires: 'castles', replaces: 'fortress_walls', cost: { stone: 220, gold: 60 }, years: 25, effects: { walls: 4, stability: 3 }, text: 'Walls level 4. Needs Fortress Walls.' },
  { id: 'mill', name: 'Mill', requires: 'heavy_plough', cost: { wood: 50, stone: 30 }, years: 15, effects: { foodPct: 25 }, text: '+25% food.' },
  { id: 'guild_hall', name: 'Guild Hall', requires: 'guilds', cost: { wood: 40, stone: 40, gold: 80 }, years: 20, effects: { goldPct: 15, tradeRoutes: 1 }, text: '+15% gold; +1 trade route for the realm.' },
  { id: 'monastery', name: 'Monastery', requires: 'theology', cost: { stone: 60, gold: 50 }, years: 20, effects: { research: 0.3, stability: 4, faith: 1 }, text: '+0.3 research/yr, +4 stability; spreads your faith.' },
  { id: 'cathedral', name: 'Cathedral', requires: 'theology', cost: { stone: 160, gold: 120 }, years: 40, effects: { influence: 1, stability: 10, faith: 2 }, text: '+1 influence/yr, +10 stability; spreads your faith strongly.' },
  { id: 'university', name: 'University', requires: 'scholasticism', cost: { stone: 100, gold: 150 }, years: 30, effects: { research: 0.8 }, text: '+0.8 research/yr.' },
  { id: 'star_fort', name: 'Star Fort', requires: 'gunpowder', replaces: 'castle', cost: { stone: 260, gold: 120 }, years: 20, effects: { walls: 5, stability: 3 }, text: 'Walls level 5, built to shrug off cannon. Needs a Castle.' },
  { id: 'observatory', name: 'Observatory', requires: 'astronomy', cost: { stone: 80, gold: 140 }, years: 20, effects: { research: 1 }, text: '+1 research/yr.' },
  { id: 'factory', name: 'Factory', requires: 'industrialization', cost: { stone: 120, wood: 80, gold: 150 }, years: 10, effects: { gold: 1.2, research: 0.3, wood: 0.5, stone: 0.5, buildSpeed: 50 }, text: '+1.2 gold, +0.3 research, +0.5 wood and stone per year; +50% build speed.' },
  { id: 'refinery', name: 'Oil Refinery', requires: 'combustion', cost: { stone: 150, gold: 200 }, years: 10, effects: { gold: 1.5, manpowerPct: 5 }, text: '+1.5 gold/yr; fuels the war machine.' },
  { id: 'fortified_line', name: 'Fortified Line', requires: 'artillery', replaces: 'star_fort', cost: { stone: 300, gold: 150 }, years: 10, effects: { walls: 6 }, text: 'Walls level 6: bunkers and trenches. Needs a Star Fort.' },
  { id: 'radar_station', name: 'Radar Station', requires: 'radar', cost: { stone: 100, gold: 200 }, years: 6, effects: { airDefence: 50 }, text: 'Fighters defending this city intercept 50% harder.' },
  { id: 'research_lab', name: 'Research Lab', requires: 'computers', cost: { stone: 120, gold: 300 }, years: 8, effects: { research: 2 }, text: '+2 research/yr.' },
  { id: 'power_grid', name: 'National Power Grid', requires: 'electronics', cost: { stone: 140, gold: 240 }, years: 8, effects: { gold: 2.5, buildSpeed: 25 }, text: '+2.5 gold/yr; +25% build speed.' },
  { id: 'stock_exchange', name: 'Stock Exchange', requires: 'mass_media', cost: { stone: 120, gold: 320 }, years: 8, effects: { goldPct: 30, tradeRoutes: 1 }, text: '+30% gold; +1 trade route for the realm.' },
  { id: 'media_network', name: 'Global Media Network', requires: 'mass_media', cost: { stone: 90, gold: 260 }, years: 8, effects: { influence: 1.2, stability: 8 }, text: '+1.2 influence/yr, +8 stability.' },
  { id: 'nuclear_plant', name: 'Nuclear Plant', requires: 'nuclear_fission', cost: { stone: 300, gold: 400 }, years: 10, effects: { gold: 3, buildSpeed: 25 }, text: '+3 gold/yr; +25% build speed.' },
  { id: 'launch_complex', name: 'Launch Complex', requires: 'orbital_mechanics', free: true, cost: { stone: 300, gold: 500 }, years: 8, effects: { research: 1 }, text: 'Launches to orbit and beyond. +1 research/yr. Takes no building slot.' },
  { id: 'fusion_reactor', name: 'Fusion Reactor', requires: 'fusion_power', replaces: 'nuclear_plant', cost: { stone: 300, gold: 600 }, years: 8, effects: { gold: 6, buildSpeed: 40 }, text: '+6 gold/yr; +40% build speed. Replaces a Nuclear Plant.' },
  { id: 'quantum_vault', name: 'Quantum Server Vault', requires: 'neural_networks', cost: { stone: 200, gold: 500 }, years: 8, effects: { research: 4 }, text: '+4 research/yr.' },
  { id: 'gene_clinic', name: 'Gene Clinic', requires: 'genetic_engineering', cost: { stone: 150, gold: 400 }, years: 6, effects: { capacityPct: 20, stability: 3 }, text: '+20% population capacity; +3 stability.' },
  { id: 'arcology', name: 'Arcology', requires: 'arcologies', cost: { stone: 500, gold: 600 }, years: 12, effects: { capacityPct: 60, gold: 2 }, text: 'A city in one tower: +60% population capacity; +2 gold/yr.' },
  { id: 'shield_generator', name: 'Shield Generator', requires: 'planetary_shield', replaces: 'fortified_line', cost: { stone: 400, gold: 600 }, years: 8, effects: { walls: 8, airDefence: 100 }, text: 'Walls level 8 and an energy dome: fighters defending here intercept twice as hard. Needs a Fortified Line.' },
  { id: 'nanoforge', name: 'Nanoforge', requires: 'nanofabrication', cost: { stone: 300, gold: 700 }, years: 8, effects: { buildSpeed: 60, stone: 3, wood: 3 }, text: '+60% build speed; +3 stone and wood/yr.' },
  { id: 'antimatter_reactor', name: 'Antimatter Reactor', requires: 'antimatter_power', replaces: 'fusion_reactor', cost: { stone: 400, gold: 900 }, years: 10, effects: { gold: 12, buildSpeed: 50 }, text: '+12 gold/yr; +50% build speed. Needs a Fusion Reactor.' },
  { id: 'aqueduct', name: 'Aqueduct', requires: 'engineering', cost: { stone: 120, gold: 60 }, years: 30, effects: { capacityPct: 40 }, text: '+40% population capacity.' },
];
BUILDINGS.push(...EXTRACTION_BUILDINGS, ...NEW_BUILDINGS);
for (const b of BUILDINGS) { if (BUILDING_RES[b.id]) b.cost = { ...b.cost, ...BUILDING_RES[b.id] }; if (BUILDING_FUEL[b.id] && Object.keys(BUILDING_FUEL[b.id]).length) b.fuel = BUILDING_FUEL[b.id]; }
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

/** Units. One regiment = 500 men (0.5k manpower). Upkeep per year. */
export const UNITS = [
  { id: 'militia', name: 'Militia', requires: null, cost: { gold: 5 }, manpower: 0.5, years: 0, attack: 1, defense: 2, speed: 1, upkeep: { food: 0.05 }, upgradesTo: null, text: 'Raised instantly from the population. Weak.' },
  { id: 'warriors', name: 'Warriors', requires: null, cost: { gold: 15, wood: 5 }, manpower: 0.5, years: 10, attack: 3, defense: 2, speed: 1, upkeep: { gold: 0.2, food: 0.15 }, upgradesTo: 'spearmen' },
  { id: 'archers', name: 'Archers', requires: 'archery', ranged: true, cost: { gold: 20, wood: 15 }, manpower: 0.5, years: 10, attack: 3, defense: 4, speed: 1, upkeep: { gold: 0.25, food: 0.15 }, upgradesTo: 'crossbowmen', text: 'Strong defenders.' },
  { id: 'horsemen', name: 'Horsemen', requires: 'horseback_riding', cost: { gold: 35 }, manpower: 0.5, years: 10, attack: 5, defense: 2, speed: 2, mounted: true, upkeep: { gold: 0.4, food: 0.25 }, upgradesTo: 'chariots' },
  { id: 'spearmen', name: 'Spearmen', requires: 'bronze_working', cost: { gold: 30, wood: 10 }, manpower: 0.5, years: 10, attack: 4, defense: 5, speed: 1, antiMounted: true, upkeep: { gold: 0.3, food: 0.15 }, upgradesTo: 'swordsmen' },
  { id: 'chariots', name: 'Chariots', requires: 'chariotry', cost: { gold: 50, wood: 20 }, manpower: 0.5, years: 10, attack: 7, defense: 3, speed: 2, mounted: true, upkeep: { gold: 0.5, food: 0.25 }, upgradesTo: 'cavalry' },
  { id: 'swordsmen', name: 'Swordsmen', requires: 'iron_working', cost: { gold: 45, stone: 10 }, manpower: 0.5, years: 6, attack: 7, defense: 5, speed: 1, upkeep: { gold: 0.45, food: 0.15 }, upgradesTo: 'men_at_arms' },
  { id: 'catapult', name: 'Catapult', requires: 'siege_craft', cost: { gold: 60, wood: 40 }, manpower: 0.5, years: 6, attack: 4, defense: 1, speed: 1, siege: 4, upkeep: { gold: 0.5, food: 0.1 }, upgradesTo: 'trebuchet', text: 'Four times as effective in sieges.' },
  { id: 'galley', name: 'Galley', requires: 'sailing', naval: true, needsHarbor: true, cost: { gold: 35, wood: 40 }, manpower: 0.25, years: 10, attack: 3, defense: 3, speed: 3, upkeep: { gold: 0.3 }, upgradesTo: 'trireme', text: 'Warship. Raise a fleet from galleys to escort crossings, fight at sea and blockade ports. Needs a Harbor.' },
  { id: 'trireme', name: 'Trireme', requires: 'iron_working', naval: true, needsHarbor: true, cost: { gold: 55, wood: 50 }, manpower: 0.25, years: 8, attack: 5, defense: 4, speed: 3, upkeep: { gold: 0.45 }, upgradesTo: 'cog', text: 'Iron Age warship with a bronze ram. Needs a Harbor.' },
  { id: 'cavalry', name: 'Cavalry', requires: 'cavalry_tactics', cost: { gold: 70 }, manpower: 0.5, years: 6, attack: 9, defense: 4, speed: 2, mounted: true, upkeep: { gold: 0.6, food: 0.25 }, upgradesTo: 'knights' },
  { id: 'men_at_arms', name: 'Men-at-Arms', requires: 'feudalism', cost: { gold: 60, stone: 15 }, manpower: 0.5, years: 4, attack: 11, defense: 10, speed: 1, upkeep: { gold: 0.55, food: 0.15 }, upgradesTo: 'pike_and_shot', text: 'Armoured foot soldiers.' },
  { id: 'crossbowmen', name: 'Crossbowmen', requires: 'crossbows', ranged: true, cost: { gold: 50, wood: 25 }, manpower: 0.5, years: 4, attack: 7, defense: 9, speed: 1, upkeep: { gold: 0.45, food: 0.15 }, upgradesTo: 'musketeers', text: 'Deadly defenders; good skirmishers.' },
  { id: 'knights', name: 'Knights', requires: 'chivalry', cost: { gold: 100, stone: 10 }, manpower: 0.5, years: 4, attack: 14, defense: 7, speed: 2, mounted: true, upkeep: { gold: 0.8, food: 0.3 }, upgradesTo: 'cuirassiers', text: 'Heavy cavalry; devastating in a charge.' },
  { id: 'trebuchet', name: 'Trebuchet', requires: 'siege_engines', cost: { gold: 90, wood: 60 }, manpower: 0.5, years: 4, attack: 5, defense: 1, speed: 1, siege: 7, upkeep: { gold: 0.6, food: 0.1 }, upgradesTo: 'cannon', text: 'Seven times as effective in sieges.' },
  { id: 'cog', name: 'Cog', requires: 'shipbuilding', naval: true, needsHarbor: true, cost: { gold: 70, wood: 60 }, manpower: 0.25, years: 4, attack: 7, defense: 7, speed: 3, upkeep: { gold: 0.5 }, upgradesTo: 'galleon', text: 'Medieval warship and transport. Needs a Harbor.' },
  { id: 'pike_and_shot', name: 'Pike & Shot', requires: 'pike_and_shot', ranged: true, cost: { gold: 80, wood: 20 }, manpower: 0.5, years: 3, attack: 11, defense: 14, speed: 1, upkeep: { gold: 0.7, food: 0.15 }, upgradesTo: 'rifle_division', text: 'Pikes and muskets in one formation.' },
  { id: 'musketeers', name: 'Musketeers', requires: 'gunpowder', ranged: true, cost: { gold: 70, wood: 15 }, manpower: 0.5, years: 3, attack: 12, defense: 11, speed: 1, upkeep: { gold: 0.65, food: 0.15 }, upgradesTo: 'rifle_division', text: 'Firearms infantry.' },
  { id: 'cuirassiers', name: 'Cuirassiers', requires: 'cuirassiers', cost: { gold: 120, stone: 10 }, manpower: 0.5, years: 3, attack: 17, defense: 9, speed: 2, mounted: true, upkeep: { gold: 0.95, food: 0.3 }, upgradesTo: 'armored_division', text: 'Armoured pistol cavalry.' },
  { id: 'cannon', name: 'Cannon', requires: 'gunpowder', cost: { gold: 110, stone: 30 }, manpower: 0.5, years: 3, attack: 9, defense: 2, speed: 1, siege: 10, upkeep: { gold: 0.7, food: 0.1 }, upgradesTo: 'artillery_corps', text: 'Ten times as effective in sieges.' },
  { id: 'galleon', name: 'Galleon', requires: 'ocean_navigation', naval: true, needsHarbor: true, cost: { gold: 110, wood: 90 }, manpower: 0.25, years: 3, attack: 11, defense: 11, speed: 4, upkeep: { gold: 0.7 }, upgradesTo: 'battleship', text: 'Ocean-going warship. Needs a Harbor.' },
  { id: 'rifle_division', name: 'Rifle Division', requires: 'rifling', ranged: true, men: 10000, cost: { gold: 140, stone: 20 }, manpower: 1, years: 2, attack: 20, defense: 24, speed: 1, upkeep: { gold: 1.1, food: 0.3 }, upgradesTo: 'mech_infantry', text: 'Ten thousand riflemen.' },
  { id: 'artillery_corps', name: 'Artillery Corps', requires: 'artillery', men: 10000, cost: { gold: 180, stone: 60 }, manpower: 1, years: 2, attack: 24, defense: 10, speed: 1, siege: 16, upkeep: { gold: 1.3, food: 0.2 }, upgradesTo: null, text: 'Guns that level fortresses.' },
  { id: 'armored_division', name: 'Armoured Division', requires: 'mechanized_warfare', mounted: true, men: 10000, cost: { gold: 280, stone: 80 }, manpower: 1, years: 2, attack: 38, defense: 22, speed: 3, upkeep: { gold: 2.2, food: 0.3 }, upgradesTo: 'main_battle_tank', text: 'Tanks. Fast and hard-hitting.' },
  { id: 'fighter_wing', name: 'Fighter Wing', requires: 'aviation', air: true, radius: 50, men: 2000, cost: { gold: 240, stone: 40 }, manpower: 0.5, years: 2, attack: 26, defense: 26, speed: 3, upkeep: { gold: 1.8 }, upgradesTo: 'jet_fighter', text: 'Air cover for 50 map units around its base (a city or an army).' },
  { id: 'jet_fighter', name: 'Jet Fighter Wing', requires: 'jet_engines', air: true, radius: 90, men: 2000, cost: { gold: 380, stone: 60 }, manpower: 0.5, years: 2, attack: 45, defense: 45, speed: 4, upkeep: { gold: 2.6 }, upgradesTo: 'drone_swarm', text: 'Air superiority for 90 map units around its base.' },
  { id: 'strategic_bomber', name: 'Strategic Bomber Wing', requires: 'strategic_bombing', air: true, bomber: true, radius: 160, men: 2000, cost: { gold: 460, stone: 80 }, manpower: 0.5, years: 2, attack: 40, defense: 15, speed: 4, upkeep: { gold: 3 }, upgradesTo: null, text: 'Bombs enemy cities within 160 map units: damage, devastation, halted production.' },
  { id: 'mech_infantry', name: 'Mechanised Infantry', requires: 'combined_arms', ranged: true, men: 10000, cost: { gold: 260, stone: 50 }, manpower: 1, years: 2, attack: 36, defense: 42, speed: 2, upkeep: { gold: 2, food: 0.3 }, upgradesTo: 'powered_armour', text: 'Infantry in armoured carriers.' },
  { id: 'main_battle_tank', name: 'Main Battle Tank Division', requires: 'combined_arms', mounted: true, men: 10000, cost: { gold: 420, stone: 120 }, manpower: 1, years: 2, attack: 62, defense: 40, speed: 3, upkeep: { gold: 3.2, food: 0.3 }, upgradesTo: 'hover_tank', text: 'Modern armour.' },
  { id: 'missile_cruiser', name: 'Missile Cruiser', requires: 'guided_missiles', naval: true, needsHarbor: true, men: 1000, cost: { gold: 480, stone: 140 }, manpower: 0.5, years: 2, attack: 52, defense: 46, speed: 5, upkeep: { gold: 3 }, upgradesTo: 'railgun_cruiser', text: 'Missile warship. Needs a Harbor.' },
  { id: 'powered_armour', name: 'Powered Armour Infantry', requires: 'powered_armour', ranged: true, men: 5000, cost: { gold: 420, stone: 80 }, manpower: 0.5, years: 2, attack: 70, defense: 80, speed: 2, upkeep: { gold: 2.8, food: 0.2 }, upgradesTo: null, text: 'Soldiers in exo-suits: five thousand worth a corps.' },
  { id: 'drone_swarm', name: 'Drone Swarm', requires: 'drone_warfare', air: true, radius: 120, men: 500, cost: { gold: 460, stone: 60 }, manpower: 0.2, years: 1, attack: 60, defense: 50, speed: 4, upkeep: { gold: 2.6 }, upgradesTo: 'starfighter_wing', text: 'Thousands of autonomous drones: air superiority for 120 map units.' },
  { id: 'starfighter_wing', name: 'Starfighter Wing', requires: 'starfighters', air: true, radius: 250, men: 1000, cost: { gold: 700, stone: 120 }, manpower: 0.3, years: 2, attack: 100, defense: 90, speed: 5, upkeep: { gold: 3.6 }, upgradesTo: null, text: 'Fighters that fly in orbit: air superiority for 250 map units.' },
  { id: 'hover_tank', name: 'Hover Tank Division', requires: 'hover_vehicles', mounted: true, men: 8000, cost: { gold: 620, stone: 160 }, manpower: 0.8, years: 2, attack: 100, defense: 70, speed: 4, upkeep: { gold: 4, food: 0.2 }, upgradesTo: 'assault_walker', text: 'Armour on repulsor fields: fast over any ground.' },
  { id: 'assault_walker', name: 'Assault Walker Division', requires: 'war_walkers', mounted: true, men: 6000, cost: { gold: 900, stone: 260 }, manpower: 0.6, years: 3, attack: 135, defense: 115, speed: 2, upkeep: { gold: 5.5, food: 0.2 }, upgradesTo: null, text: 'Striding war machines, slow and nearly unstoppable.' },
  { id: 'railgun_cruiser', name: 'Railgun Cruiser', requires: 'railguns', naval: true, needsHarbor: true, men: 800, cost: { gold: 700, stone: 200 }, manpower: 0.4, years: 2, attack: 80, defense: 70, speed: 5, upkeep: { gold: 3.8 }, upgradesTo: 'laser_frigate', text: 'Hypersonic slugs over the horizon. Needs a Harbor.' },
  { id: 'laser_frigate', name: 'Laser Frigate', requires: 'laser_weapons', naval: true, needsHarbor: true, men: 600, cost: { gold: 950, stone: 260 }, manpower: 0.3, years: 2, attack: 110, defense: 100, speed: 6, upkeep: { gold: 4.5 }, upgradesTo: 'void_dreadnought', text: 'Light-speed guns. Needs a Harbor.' },
  { id: 'void_dreadnought', name: 'Void Dreadnought', requires: 'void_dreadnoughts', naval: true, needsHarbor: true, men: 3000, cost: { gold: 2200, stone: 700 }, manpower: 1, years: 4, attack: 220, defense: 200, speed: 6, upkeep: { gold: 9 }, upgradesTo: null, text: 'A warship that sails sea and void alike. Needs a Harbor.' },
  { id: 'orbital_battlestation', name: 'Orbital Battlestation', requires: 'orbital_battlestations', air: true, radius: 400, men: 2000, cost: { gold: 1600, stone: 600 }, manpower: 0.5, years: 4, attack: 140, defense: 170, speed: 1, upkeep: { gold: 7 }, upgradesTo: null, text: 'A fortress in orbit: air superiority for 400 map units around its base.' },
  { id: 'battleship', name: 'Battleship', requires: 'dreadnoughts', naval: true, needsHarbor: true, men: 2000, cost: { gold: 320, stone: 120 }, manpower: 0.5, years: 3, attack: 30, defense: 30, speed: 4, upkeep: { gold: 2 }, upgradesTo: 'missile_cruiser', text: 'Steel giant of the seas. Needs a Harbor.' },
  // Core Build 0.36 — Era-Distinct Units (non-duplicate additions)
  { id: 'scouts', name: 'Scouts', requires: null, cost: { gold: 12, wood: 5 }, manpower: 0.25, years: 6, attack: 2, defense: 2, speed: 2, upkeep: { gold: 0.15, food: 0.1 }, upgradesTo: 'horsemen', text: 'Fast early recon and border skirmishers.' },
  { id: 'longship', name: 'Longship', requires: 'shipbuilding', naval: true, needsHarbor: true, cost: { gold: 55, wood: 45 }, manpower: 0.25, years: 4, attack: 7, defense: 5, speed: 4, upkeep: { gold: 0.45 }, upgradesTo: 'caravel', text: 'Fast shallow-draft raider for coastal strikes.' },
  { id: 'caravel', name: 'Caravel', requires: 'ocean_navigation', naval: true, needsHarbor: true, cost: { gold: 85, wood: 70 }, manpower: 0.25, years: 3, attack: 10, defense: 8, speed: 5, upkeep: { gold: 0.65 }, upgradesTo: 'battleship', text: 'Swift ocean explorer and commerce raider.' },
  { id: 'loitering_drones', name: 'Loitering Drone Unit', requires: 'computers', air: true, radius: 85, men: 400, cost: { gold: 290, stone: 35 }, manpower: 0.2, years: 1, attack: 42, defense: 26, speed: 4, upkeep: { gold: 1.5 }, upgradesTo: 'drone_swarm', text: 'Cheap modern strike drones; relentless attrition and recon.' },
  // Build 1.5: Era-Expanding Combined-Arms Support Units (Iron -> Future)
  { id: 'supply_train', name: 'Baggage & Supply Train', requires: 'iron_working', role: 'support', men: 400, cost: { gold: 40, wood: 25 }, manpower: 0.25, years: 5, attack: 1, defense: 3, speed: 1, upkeep: { gold: 0.25, food: 0.1 }, support: { defensePct: 8, casualtyPct: -10 }, upgradesTo: 'quartermaster_train', text: 'Iron Age logistics column: +8% army defence, −10% casualties.' },
  { id: 'bannermen', name: 'Heraldic Bannermen', requires: 'chivalry', role: 'support', men: 500, cost: { gold: 65, wood: 15 }, manpower: 0.25, years: 4, attack: 3, defense: 4, speed: 2, mounted: true, upkeep: { gold: 0.4, food: 0.15 }, support: { attackPct: 12, defensePct: 8 }, upgradesTo: 'signals_corps', text: 'Feudal standard-bearers rallying the line: +12% army attack, +8% defence.' },
  { id: 'sapper_corps', name: 'Sapper & Mining Corps', requires: 'gunpowder', role: 'support', men: 800, cost: { gold: 90, stone: 25 }, manpower: 0.5, years: 3, attack: 4, defense: 5, speed: 1, upkeep: { gold: 0.5, food: 0.15 }, support: { siegePct: 25, defensePct: 10 }, upgradesTo: 'engineer_battalion', text: 'Renaissance combat engineers undermining walls: +25% siege, +10% defence.' },
  { id: 'quartermaster_train', name: 'Quartermaster Train', requires: 'civil_service', role: 'support', men: 1000, cost: { gold: 95, wood: 30 }, manpower: 0.5, years: 3, attack: 2, defense: 5, speed: 1, upkeep: { gold: 0.5, food: 0.1 }, support: { defensePct: 10, casualtyPct: -15 }, upgradesTo: 'logistics_battalion', text: 'Organised Renaissance commissariat: +10% defence, −15% casualties.' },
  { id: 'signals_corps', name: 'Signals & Telegraph Corps', requires: 'steel', role: 'support', men: 2000, cost: { gold: 150, stone: 30 }, manpower: 0.5, years: 2, attack: 4, defense: 8, speed: 2, upkeep: { gold: 0.9, food: 0.15 }, support: { attackPct: 12, defensePct: 12 }, upgradesTo: 'ew_battalion', text: 'Field telegraph & command relay: +12% army attack and defence.' },
  { id: 'ew_battalion', name: 'Electronic Warfare Unit', requires: 'computers', role: 'support', men: 2000, cost: { gold: 280, stone: 50 }, manpower: 0.5, years: 2, attack: 8, defense: 14, speed: 2, upkeep: { gold: 1.8 }, support: { attackPct: 15, airDefPct: 18 }, upgradesTo: 'ai_command_node', text: 'Jams enemy radar and drones: +15% army attack, +18% air defence.' },
  { id: 'logistics_battalion', name: 'Combat Logistics Battalion', requires: 'combined_arms', role: 'support', men: 3000, cost: { gold: 240, stone: 40 }, manpower: 0.5, years: 2, attack: 5, defense: 12, speed: 2, upkeep: { gold: 1.4 }, support: { defensePct: 12, casualtyPct: -20 }, upgradesTo: null, text: 'Mechanised fuel and ammo supply: +12% defence, −20% casualties.' },
  { id: 'field_hospital', name: 'Field Hospital Brigade', requires: 'electronics', role: 'support', men: 2000, cost: { gold: 220, stone: 40 }, manpower: 0.5, years: 2, attack: 2, defense: 10, speed: 2, upkeep: { gold: 1.3 }, support: { defensePct: 8, casualtyPct: -25 }, upgradesTo: 'nanite_medics', text: 'Rapid trauma evacuation: −25% army casualties, +8% defence.' },
  { id: 'ai_command_node', name: 'AI Tactical Command Node', requires: 'neural_networks', role: 'support', men: 1000, cost: { gold: 460, stone: 90 }, manpower: 0.25, years: 2, attack: 14, defense: 24, speed: 3, upkeep: { gold: 2.8 }, support: { attackPct: 20, defensePct: 20 }, upgradesTo: null, text: 'Real-time neural battlefield coordination: +20% army attack and defence.' },
  { id: 'orbital_drop_support', name: 'Orbital Drop Support', requires: 'orbital_mechanics', role: 'support', men: 2000, cost: { gold: 520, stone: 100 }, manpower: 0.5, years: 2, attack: 22, defense: 18, speed: 3, upkeep: { gold: 3.2 }, support: { attackPct: 18, siegePct: 25 }, upgradesTo: null, text: 'Precision orbital fire & resupply pods: +18% army attack, +25% siege.' },
  { id: 'levy', name: 'Tribal Levy', requires: '__levy', levy: true, cost: {}, manpower: 0.5, years: 0, attack: 3, defense: 4, speed: 1, upkeep: { food: 0.2 }, upgradesTo: null, text: 'Raised by Call the Banners; returns home after a few turns.' },
];
UNITS.push(...NEW_UNITS, ...EXPANDED_UNITS);
export { UNIT_BRANCHES, branchOfUnit, ARMY_TEMPLATES };
// combat roles (Core Build 0.10): every land unit has one; families upgrade along their role
for (const u of UNITS) { u.role ??= ROLE_OF[u.id] ?? (u.naval ? 'naval' : u.air ? 'air' : 'inf'); if (UPGRADES[u.id] !== undefined) u.upgradesTo = UPGRADES[u.id]; u.era ??= (u.requires && TECH_BY_ID[u.requires]?.era) || 'ancient'; u.branch = branchOfUnit(u); }
// strategic resources (Core Build 0.11): each age's troops cost its resource; engines burn fuel
for (const u of UNITS) { if (UNIT_RES[u.id]) u.cost = { ...u.cost, ...UNIT_RES[u.id] }; if (UNIT_FUEL[u.id]) u.fuel = UNIT_FUEL[u.id]; }
// Build 1.8: Realism normalization & auto-link all non-Future unit upgrade paths by branch -> next era flagship
const ERA_ORDER = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
for (const u of UNITS) {
  if (u.men >= 6000 && (u.manpower || 0) < 1 && !u.naval && !u.air && u.role !== 'support') u.manpower = 1;
  if (u.naval && !u.needsHarbor) u.coastal = true;
}
const FLAGSHIP_BY_ERA_BRANCH = {};
for (const u of UNITS) {
  if (u.levy || u.id === 'militia') continue;
  const k = `${u.era}|${u.branch}`;
  const cur = FLAGSHIP_BY_ERA_BRANCH[k];
  if (!cur || (u.attack + u.defense) > (cur.attack + cur.defense)) FLAGSHIP_BY_ERA_BRANCH[k] = u;
}
for (const u of UNITS) {
  if (u.upgradesTo || u.levy || u.id === 'militia' || u.era === 'future') continue;
  const idx = ERA_ORDER.indexOf(u.era);
  if (idx < 0) continue;
  for (let next = idx + 1; next < ERA_ORDER.length; next++) {
    const tgt = FLAGSHIP_BY_ERA_BRANCH[`${ERA_ORDER[next]}|${u.branch}`] || (u.branch === 'special' ? FLAGSHIP_BY_ERA_BRANCH[`${ERA_ORDER[next]}|infantry`] : null);
    if (tgt && tgt.id !== u.id) { u.upgradesTo = tgt.id; break; }
  }
}
export const UNIT_BY_ID = Object.fromEntries(UNITS.map(u => [u.id, u]));

/** Governments: modest advantages and disadvantages (charter section 13). */
/** Governments. Names, ids (bundle) and era windows follow the team's master bundle; ids stay stable for saves.
 *  `eras`: the eras in which a government may be ADOPTED (a government already in place is kept). */
export const GOVERNMENTS = [
  { id: 'tribal_council', bundle: 'GOV_BAND', name: 'Kinship Band / Clan Council', eras: ['ancient'], requires: null, effects: { influence: 0.3, stability: 5, upkeepPct: -10 }, text: 'Clan council of kin. +0.3 influence/yr, +5 stability, -10% army upkeep.' },
  { id: 'tribal_despotism', name: 'Warlord Rule', eras: ['ancient', 'bronze'], requires: 'spear_craft', effects: { goldPct: 15, stability: -5 }, text: '+15% gold, -5 stability.' },
  { id: 'tribal_horde', bundle: 'GOV_STEPPE_HORDE', name: 'Nomadic Khaganate / Confederacy', eras: ['ancient', 'bronze', 'iron', 'medieval', 'renaissance'], requires: 'horseback_riding', effects: { manpowerPct: 20, attackPct: 10, growthPct: -10 }, text: '+20% manpower, +10% attack, -10% growth.' },
  { id: 'chiefdom', bundle: 'GOV_CHIEFDOM', name: 'Paramount Chiefdom', eras: ['ancient', 'bronze', 'iron'], requires: 'masonry', effects: { goldPct: 10, stability: 5, influence: 0.2 }, text: '+10% gold, +5 stability, +0.2 influence/yr.' },
  { id: 'theocracy', bundle: 'GOV_THEOCRACY', name: 'Priest-King Theocracy', eras: ['ancient', 'bronze', 'iron', 'medieval'], requires: 'mysticism', effects: { influence: 0.5, stability: 8, researchPct: -10 }, text: '+0.5 influence/yr, +8 stability, -10% research.' },
  { id: 'city_state', bundle: 'GOV_CITY_STATE', name: 'Oligarchic City-State', eras: ['bronze', 'iron', 'medieval', 'renaissance'], requires: 'currency', effects: { tradePct: 25, goldPct: 10, manpowerPct: -10 }, text: '+25% trade, +10% gold, -10% manpower.' },
  { id: 'despotic_empire', bundle: 'GOV_DESPOTIC_EMPIRE', name: 'Autocratic Empire', eras: ['bronze', 'iron', 'medieval', 'renaissance'], requires: 'code_of_laws', minTerritories: 10, effects: { goldPct: 10, integration: 1.5, stability: -5 }, text: 'Needs 10 territories. +10% gold, conquered land integrates +1.5/yr faster, -5 stability.' },
  { id: 'monarchy', name: 'Monarchy', eras: ['iron', 'medieval'], requires: 'statecraft', effects: { goldPct: 15, stability: 10, manpowerPct: 10 }, text: '+15% gold, +10 stability, +10% manpower.' },
  { id: 'republic', bundle: 'GOV_REPUBLIC', name: 'Classical / Merchant Republic', eras: ['iron', 'medieval', 'renaissance'], requires: 'statecraft', effects: { researchPct: 20, goldPct: 10, manpowerPct: -15 }, text: '+20% research, +10% gold, -15% manpower.' },
  { id: 'absolute_monarchy', bundle: 'GOV_ABSOLUTE', name: 'Absolutist Monarchy', eras: ['renaissance', 'industrial'], requires: 'absolutism', effects: { goldPct: 15, stability: 10, manpowerPct: 10, influence: -0.3 }, text: '+15% gold, +10 stability, +10% manpower, -0.3 influence/yr.' },
  { id: 'constitutional_monarchy', bundle: 'GOV_CONST_MONARCHY', name: 'Constitutional Monarchy', eras: ['renaissance', 'industrial', 'modern'], requires: 'parliamentarism', effects: { researchPct: 15, goldPct: 15, stability: 5, manpowerPct: -10 }, text: '+15% research, +15% gold, +5 stability, -10% manpower.' },
  { id: 'democratic_republic', bundle: 'GOV_DEMO_REPUBLIC', name: 'Constitutional / Parliamentary Republic', eras: ['industrial', 'modern', 'future'], requires: 'democracy', effects: { researchPct: 20, goldPct: 15, stability: 5, manpowerPct: -15 }, text: '+20% research, +15% gold, +5 stability, -15% manpower.' },
  { id: 'vanguard_state', bundle: 'GOV_VANGUARD', name: 'One-Party Vanguard State', eras: ['industrial', 'modern', 'future'], requires: 'socialism', effects: { manpowerPct: 25, buildSpeed: 25, stability: 5, tradePct: -20 }, text: '+25% manpower, +25% build speed, +5 stability, -20% trade.' },
  { id: 'military_junta', bundle: 'GOV_JUNTA', name: 'Military Junta / Stratocracy', eras: ['industrial', 'modern', 'future'], requires: 'total_war', effects: { attackPct: 15, manpowerPct: 20, stability: -5, researchPct: -10 }, text: '+15% attack, +20% manpower, -5 stability, -10% research.' },
  { id: 'corporate_directorate', bundle: 'GOV_CORP_SYNDICATE', name: 'Corporate-Technocratic Directorate', eras: ['modern', 'future'], requires: 'computers', effects: { goldPct: 25, researchPct: 15, stability: -5, manpowerPct: -10 }, text: '+25% gold, +15% research, -5 stability, -10% manpower.' },
  { id: 'planetary_hegemony', bundle: 'GOV_HEGEMONY', name: 'Galactic / Planetary Hegemony', eras: ['future'], requires: 'planetary_governance', effects: { goldPct: 10, stability: 10, manpowerPct: 15, colonialPct: 25 }, text: '+10% gold, +10 stability, +15% manpower, +25% colonial goods.' },
  { id: 'synth_collective', bundle: 'GOV_SYNTH_COLLECTIVE', name: 'Neural / AI-Guided Consensus', eras: ['future'], requires: 'neural_networks', effects: { researchPct: 30, stability: 10, manpowerPct: -20 }, text: 'An AI-guided consensus: +30% research, +10 stability, -20% manpower.' },
  { id: 'feudal_monarchy', bundle: 'GOV_FEUDAL', name: 'Feudal Monarchy', eras: ['medieval', 'renaissance'], requires: 'feudalism', effects: { manpowerPct: 20, stability: 10, goldPct: -10, leviesPct: 50 }, text: '+20% manpower, +10 stability, -10% gold; banners raise 50% more levies.' },
];
export const GOVERNMENT_BY_ID = Object.fromEntries(GOVERNMENTS.map(g => [g.id, g]));

export const LAWS = [
  { id: 'warrior_code', name: 'Warrior Code', requires: 'spear_craft', effects: { attackPct: 10, stability: -5 }, text: '+10% attack, -5 stability. Opens warlike branches.' },
  { id: 'clan_assemblies', name: 'Clan Assemblies', requires: 'elders_council', effects: { stability: 5, goldPct: -10 }, text: '+5 stability, -10% gold. Opens confederate branches.' },
  { id: 'sacred_kingship', name: 'Sacred Kingship', requires: 'mysticism', effects: { influence: 0.4, researchPct: -10 }, text: '+0.4 influence/yr, -10% research. Opens priest-king branches.' },
  { id: 'horse_culture', name: 'Horse Culture', requires: 'horseback_riding', effects: { mountedCostPct: -15, foodPct: -5 }, text: 'Mounted units 15% cheaper, -5% food. Opens horse-people branches.' },
  { id: 'sea_charter', name: 'Sea Charter', requires: 'sailing', alsoBy: 'sailing_coastal', effects: { tradePct: 20, manpowerPct: -5 }, text: '+20% trade, -5% manpower. Opens seafaring branches.' },
  { id: 'temple_economy', name: 'Temple Economy', requires: 'polytheism', effects: { goldPct: 10, influence: 0.3, researchPct: -5 }, text: '+10% gold, +0.3 influence/yr, -5% research.' },
  { id: 'conscription', name: 'Conscription', requires: 'code_of_laws', effects: { manpowerPct: 30, growthPct: -10 }, text: '+30% manpower, -10% growth.' },
  { id: 'land_grants', name: 'Land Grants', requires: 'code_of_laws', effects: { growthPct: 15, goldPct: -10 }, text: '+15% growth, -10% gold.' },
  { id: 'open_markets', name: 'Open Markets', requires: 'currency', effects: { tradePct: 30, stability: -3 }, text: '+30% trade income, -3 stability.' },
  { id: 'primogeniture', name: 'Primogeniture', requires: 'feudalism', effects: { stability: 10, influence: -0.2 }, text: 'The eldest inherits all: +10 stability, -0.2 influence/yr.' },
  { id: 'serfdom', name: 'Serfdom', requires: 'feudalism', effects: { foodPct: 10, leviesPct: 25, researchPct: -10 }, text: '+10% food, +25% levies, -10% research.' },
  { id: 'religious_tolerance', name: 'Religious Tolerance', requires: 'theology', effects: { tolerance: 1, tradePct: 10 }, text: 'Lands of other faiths are content (unrest halved) but convert half as fast; +10% trade.' },
  { id: 'press_freedom', name: 'Freedom of the Press', requires: 'printing_press', effects: { researchPct: 10, stability: -5 }, text: '+10% research, -5 stability.' },
  { id: 'standing_army', name: 'Standing Army', requires: 'gunpowder', effects: { manpowerPct: 15, upkeepPct: 10 }, text: '+15% manpower, +10% army upkeep.' },
  { id: 'mercantile_charter', name: 'Mercantile Charter', requires: 'mercantilism', effects: { colonialPct: 25, tradePct: 10 }, text: 'Colonial goods +25%, +10% trade.' },
  { id: 'free_trade', name: 'Free Trade', requires: 'steam_power', effects: { tradePct: 25, goldPct: 5 }, text: '+25% trade, +5% gold.' },
  { id: 'mass_mobilisation', name: 'Mass Mobilisation', requires: 'total_war', effects: { manpowerPct: 60, growthPct: -10, stability: -5 }, text: '+60% manpower, -10% growth, -5 stability.' },
  { id: 'harsh_rule', name: 'Harsh Rule', requires: 'code_of_laws', effects: { integration: 2, stability: -5 }, text: 'Conquered lands integrate faster; -5 stability.' },
];
LAWS.push(...EXTRA_TECH_LAWS);
export const LAW_BY_ID = Object.fromEntries(LAWS.map(l => [l.id, l]));

/** The six starting peoples from Muse's menu. Each favours its home terrain. */
export const PEOPLES = {
  // Passives follow the master bundle's TERRAIN_* list where the game has the system; the rest are
  // listed in `pending` and switch on when attrition, supply and terrain movement arrive.
  'Woodland People': { id: 'woodland', bundle: 'TERRAIN_WOODLAND', terrain: 'woodland', terrains: ['woodland', 'jungle'], effects: { woodPct: 25, buildSpeed: 15, defenseTerrain: { woodland: 25, jungle: 25 } }, text: '+25% timber; +15% build speed; +25% defence in forest and jungle (ambush).', pending: ['Enemy supply -20% in your woods'] },
  'Mountain People': { id: 'mountain', bundle: 'TERRAIN_MOUNTAIN', terrain: 'mountains', effects: { stonePct: 25, goldPct: 10, defenseTerrain: { mountains: 25 } }, text: '+25% stone; +10% gold from mines; +25% defence in the highlands.', pending: ['Mountain movement cost -15%'] },
  'Plains People': { id: 'plains', bundle: 'TERRAIN_PLAINS', terrain: 'plains', effects: { foodPct: 15, mountedCostPct: -20 }, text: '+15% food from fields and herds; mounted units cost 20% less.', pending: ['Flatland movement +20%', 'Open-field shock +15%'] },
  'Coastal People': { id: 'coastal', bundle: 'TERRAIN_COASTAL', terrain: 'plains', terrains: ['plains', 'woodland', 'jungle', 'mountains', 'desert'], coastal: true, effects: { coastalFoodPct: 20, seafaring: true }, text: '+20% food on coasts; canoes from the start; wayfinders cross the open ocean once you know Sailing; longer voyages.', pending: ['Amphibious assault +15%'] },
  'Desert People': { id: 'desert', bundle: 'TERRAIN_DESERT', terrain: 'desert', effects: { desertFertility: 0.6, goldPct: 10, tradePct: 15 }, text: 'Oases make deserts fertile to you; +10% gold; +15% caravan trade.', pending: ['Desert attrition -35%'] },
  'Arctic People': { id: 'arctic', bundle: 'TERRAIN_ARCTIC', terrain: 'arctic', effects: { arcticFertility: 0.5, manpowerPct: 15, tradePct: 15, defenseTerrain: { arctic: 15 } }, text: 'Arctic lands sustain you; +15% manpower; +15% fur and ivory trade; +15% defence in snow.', pending: ['Cold attrition -30%'] },
};

/** Difficulty, one table read everywhere. Each step up is harder on every line:
 *  start = starting stocks; combat = battle strength; yield = research and gold per turn; army = how large an army
 *  the AI keeps; grace = turns before the AI may attack the player; aggression = added to AI warlike temperament;
 *  rivalry = how readily the AI turns on a player who is close to winning. */
export const DIFFICULTY = {
  Story:       { aiBonusPct: -20, playerBonusPct: 15,  aiCombat: 0.9,  playerCombat: 1.15, aiYieldPct: -10, playerYieldPct: 10, aiArmy: 0.8,  grace: 30, aggression: -0.12, rivalry: 0.4 },
  Classic:     { aiBonusPct: 0,   playerBonusPct: 0,   aiCombat: 1,    playerCombat: 1,    aiYieldPct: 0,   playerYieldPct: 0,  aiArmy: 1,    grace: 20, aggression: 0,     rivalry: 1 },
  Legendary:   { aiBonusPct: 25,  playerBonusPct: 0,   aiCombat: 1.1,  playerCombat: 1,    aiYieldPct: 10,  playerYieldPct: 0,  aiArmy: 1.25, grace: 12, aggression: 0.06,  rivalry: 1.3 },
  Grandmaster: { aiBonusPct: 40,  playerBonusPct: -10, aiCombat: 1.2,  playerCombat: 1,    aiYieldPct: 20,  playerYieldPct: 0,  aiArmy: 1.45, grace: 8,  aggression: 0.12,  rivalry: 1.6 },
};
export const difficultyOf = (state) => DIFFICULTY[state?.meta?.settings?.difficulty ?? state?.settings?.difficulty] ?? DIFFICULTY.Classic;

/** Share of territories initially held by established AI nations. */
export const AI_DENSITY = { Low: 0.18, Medium: 0.5, Full: 0.92 };

export const SETTLE_COST = { influence: 8, gold: 30, manpower: 0.5 };
/** Settling grows dearer as a realm grows (keeps empires from blobbing across empty land). */
export const settleCost = (ownedCount) => ({ influence: Math.round(10 + 3 * ownedCount), gold: Math.round(30 + 6 * ownedCount), manpower: 0.5 });
export const ASSIMILATION = { share: 0.5, turns: 15 };
export const TACTICS = {
  charge: { name: 'Charge', beats: 'skirmish', text: 'Ride them down. Beats Skirmish; broken by Hold the Line. Stronger with cavalry.' },
  hold: { name: 'Hold the Line', beats: 'charge', text: 'Shields locked. Beats Charge; outflanked by Flank. Stronger when defending.' },
  flank: { name: 'Flank', beats: 'hold', text: 'Strike the sides. Beats Hold the Line; picked apart by Skirmish.' },
  skirmish: { name: 'Skirmish', beats: 'flank', text: 'Missiles at range. Beats Flank; ridden down by Charge. Stronger with archers.' },
};
export const TACTIC_RULES = { win: 25, lose: -15, mountedCharge: 20, rangedSkirmish: 20, holdDefending: 10 };
export const AIR = { superiorityMax: 25, bombDamage: 8, bombDevastation: 15, bomberLoss: 0.1 };
export const IDEOLOGY = { changeCost: 80, changeCooldown: 30, opinionSame: 0.4, opinionOther: -0.3 };
export const ORG = { foundCost: { influence: 50 }, kinds: { defence: { name: 'Defence Pact', text: 'Members fight beside any member who is attacked.' }, trade: { name: 'Trade Bloc', text: 'Members: +1 trade route, +20% trade, and warmer relations.' }, world: { name: 'World Assembly', text: 'Open to all: +5 stability and +0.5 influence a year; declaring war on a member costs 30 influence and the goodwill of every member.' } } };
export const RAIL = { cost: { wood: 40, stone: 60, gold: 60 }, years: 6, stepCost: 0.2, gold: 0.3, integration: 1 };
export const FRONT = { maxFronts: 6, advanceRatio: 1.4 };
export const COLONY = { cost: { gold: 120, food: 60, manpower: 1.5, influence: 10 }, range: 12, goodsPerColony: 0.6, charterSize: 6, mercantilismPct: 50 };
export const FEUDAL = { leviesPerPop: 1 / 35, minLevies: 2, maxLevies: 40, tribute: 0.2, marriageOpinion: 25, vassalWarscore: 10 };
export const BALANCE = {
  baseGrowthPerYear: 0.004,     // 0.4% per year when fed
  foodPerPopPerYear: 0.12,      // food consumed per thousand people per year
  foodYieldPerYear: 0.11,       // food produced per thousand people per year (x 0.55+0.65*fertility)
  baseFoodPerYear: 1.5,
  goldPerPopPerYear: 0.025,      // at 100% tax rate setting (default 50%)
  woodBasePerYear: 0.15,
  stoneBasePerYear: 0.15,
  researchBasePerYear: 0.2,
  researchSqrtPop: 0.08,        // research grows with the square root of population
  influenceBasePerYear: 0.6,
  manpowerPerPopPerYear: 0.004, // thousand men per thousand people per year
  manpowerCapShare: 0.08,       // max pool = 8% of population
  capacityPerArea: 0.22,        // thousand people per map-unit area at fertility 1 (~60M world cap at village level)
  conquestProductivity: 0.5,    // charter section 10
  integrationPerYear: 1.2,      // % per year toward full productivity
  tribeEmergeYears: 150,        // unsettled years before a tribe may appear
  tribeChancePerTurn: 0.08,
  greatPersonEveryYears: 400,
  influenceCapBase: 150,        // influence can be stored up to base + per territory
  influenceCapPerTerritory: 10,
  storeCapBase: 250,            // wood and stone: storehouses hold base + per territory
  storeCapPerTerritory: 30,
};

/** Bronze and Iron Age systems (decision 17). */
export const ROAD = { cost: { wood: 30, stone: 30, gold: 20 }, years: 15, stepCost: 0.5, pavedStepCost: 0.34, gold: 0.15, integration: 0.5 };
export const TRADE = { baseRoutes: 2, perMarkets: 2, harborBonus: 1, networksBonus: 1, maxLandSteps: 30, maxSeaSteps: 40,
  base: 0.3, popSqrt: 0.08, perStep: 0.04, maxStepBonus: 15, seaMult: 1.25, roadBonus: 0.3, networksMult: 1.5 };
export const SIEGE = { wallBonusPct: 40, wallDamageBase: 6, wallDamagePerEngine: 5, wallRepairPerTurn: 12,
  foodStoreBase: 30, foodStorePerLevel: 15, granaryStore: 30, refillPerTurn: 10, seaSupplyMult: 0.4, blockadeMult: 1.5, stormPenalty: 0.75 };

/** Influence: the currency of statecraft (CEO, 2026-11-25). */
export const INFLUENCE_COSTS = {
  enactLaw: 15, repealLaw: 5, government: 30,
  integrate: 12, integrateStep: 20,          // +20 integration per use
  greatPersonBase: 60, greatPersonPerLiving: 20,
};
/** National decisions: one-off actions or timed effects (turns), each with a cooldown. */
export const DECISIONS = [
  { id: 'festival', name: 'Great Festival', requires: 'calendar', cost: { influence: 20, food: 40 }, turns: 5, cooldown: 12, effects: { stability: 12 }, text: '+12 stability for 5 turns.' },
  { id: 'census', name: 'Royal Census', requires: 'writing', cost: { influence: 25 }, turns: 8, cooldown: 15, effects: { goldPct: 15 }, text: '+15% gold for 8 turns.' },
  { id: 'call_levies', name: 'Call the Levies', requires: 'feudalism', cost: { influence: 20 }, instant: { manpowerPct: 40 }, cooldown: 10, text: 'Instantly gain manpower equal to 40% of your pool cap.' },
  { id: 'patronage', name: 'Patronage of Scholars', requires: 'mysticism', cost: { influence: 30, gold: 40 }, turns: 6, cooldown: 12, effects: { researchPct: 25 }, text: '+25% research for 6 turns.' },
  { id: 'public_works', name: 'Public Works', requires: 'masonry', cost: { influence: 25, stone: 30 }, turns: 6, cooldown: 12, effects: { buildSpeed: 30 }, text: '+30% build speed in every city for 6 turns.' },
  { id: 'war_council', name: 'War Council', requires: 'archery', cost: { influence: 30 }, turns: 5, cooldown: 12, effects: { attackPct: 15, defensePct: 10 }, text: '+15% attack and +10% defence for 5 turns.' },
  { id: 'missionaries', name: 'Send Missionaries', requires: 'polytheism', cost: { influence: 35 }, turns: 8, cooldown: 14, effects: { integration: 3, conversion: 0.04 }, text: 'Conquered lands integrate +3/yr faster and (once you have a state faith) convert faster, for 8 turns.' },
  { id: 'adopt_ways', name: 'Adopt the Ways of the Land', requires: 'kinship', cost: { influence: 40 }, cooldown: 15, adoptWays: true, text: 'Terrain Assimilation: when at least half of your fully integrated territories have lain in another people\'s lands for 15 turns, adopt their ways. Their Nation Path opens to you; your own stays open.' },
  { id: 'call_banners', name: 'Call the Banners', requires: 'feudalism', cost: { influence: 15 }, turns: 6, cooldown: 12, levies: true, effects: { growthPct: -10 }, text: 'Raise feudal levies at your capital (more with a larger realm, Feudal Monarchy and Serfdom). They serve 6 turns, eat food instead of gold, and slow growth meanwhile.' },
  { id: 'crusade_preaching', name: 'Preach the Faith', requires: 'theology', cost: { influence: 30 }, turns: 8, cooldown: 14, effects: { conversion: 0.06 }, text: 'Lands in and around your realm convert to your faith faster for 8 turns.' },
  { id: 'faith_upheaval', hidden: true, name: 'Religious Upheaval', cost: {}, cooldown: 0, effects: { stability: -15 }, text: 'The realm changed its faith.' },
  { id: 'trading_company', name: 'Charter a Trading Company', requires: 'mercantilism', cost: { influence: 30, gold: 100 }, turns: 10, cooldown: 20, effects: { tradePct: 30, colonialPct: 25 }, text: '+30% trade and +25% colonial goods for 10 turns.' },
  { id: 'nuclear_deterrent', name: 'Build a Nuclear Deterrent', requires: 'nuclear_fission', cost: { gold: 600, influence: 60, uranium: 20 }, cooldown: 9999, deterrent: true, text: 'Permanent. No nation without its own deterrent will declare war on you. +5 stability.' },
  { id: 'great_feast', name: 'Feast of Unity', requires: 'code_of_laws', cost: { influence: 40, food: 80 }, turns: 6, cooldown: 15, effects: { stability: 8, growthPct: 15 }, text: '+8 stability and +15% growth for 6 turns.' },
];
export const DECISION_BY_ID = Object.fromEntries(DECISIONS.map(d => [d.id, d]));

```

---

## FILE 09/14 — `src/data/tech_tree.js`

```js
/**
 * Tech tree, Core Build 0.15 (CEO directive 26 Nov 2026: "Tech is the driver for advancing your civilization").
 *  - Six lanes instead of four, so the tree reads at a glance: Economy, Industry, Science, Military, Sea & Sky, Statecraft.
 *  - ~95 new technologies that give bonuses across every system (food, gold, trade, building, research, stability,
 *    influence, integration, faith, manpower, levies, upkeep, land/sea/air/siege combat, unit-role strength) and a few
 *    new buildings. None of them is needed for the era breakthrough, so a player can race through an era or stop
 *    to collect bonuses: the strategic choice.
 *  - Costs are computed, not hand-set: each era has a base cost, and a tech costs more the deeper it sits in its
 *    era (its column). Early techs take 3–5 turns; later ones take longer, while research income grows with
 *    buildings and science techs.
 */

/** Lanes, in display order. `old` lists the branch ids used before 0.15. */
export const LANES = [
  { id: 'economy', name: 'Economy', short: 'ECON', hue: 42, old: 'economic' },
  { id: 'industry', name: 'Industry', short: 'IND', hue: 22, old: 'infrastructure' },
  { id: 'science', name: 'Science', short: 'SCI', hue: 200 },
  { id: 'military', name: 'Military', short: 'MIL', hue: 0, old: 'military' },
  { id: 'naval', name: 'Sea & Sky', short: 'SEA', hue: 220 },
  { id: 'culture', name: 'Statecraft', short: 'STATE', hue: 280, old: 'cultural' },
];
const OLD_TO_LANE = Object.fromEntries(LANES.filter(l => l.old).map(l => [l.old, l.id]));
/** Existing techs that move to the new Science and Sea & Sky lanes. */
const LANE_OVERRIDE = {
  science: ['writing', 'philosophy', 'scholasticism', 'printing_press', 'astronomy', 'telegraph', 'electronics', 'computers', 'neural_networks', 'field_medicine', 'military_medicine'],
  naval: ['fishing', 'sailing', 'shipbuilding', 'ocean_navigation', 'cartography', 'dreadnoughts', 'submarines', 'aviation', 'jet_engines', 'strategic_bombing', 'helicopters',
    'guided_missiles', 'radar', 'orbital_mechanics', 'starfighters', 'railguns', 'laser_weapons', 'orbital_battlestations', 'void_dreadnoughts', 'fusion_drive', 'hyperspace_navigation', 'space_flight'],
};
export function assignLanes(techs) {
  const over = {}; for (const [lane, ids] of Object.entries(LANE_OVERRIDE)) for (const id of ids) over[id] = lane;
  for (const t of techs) t.branch = over[t.id] ?? OLD_TO_LANE[t.branch] ?? t.branch;
}

const T = (id, name, era, branch, requires, effects, extra = {}) => ({ id, name, era, branch, cost: 0, requires, effects, ...extra });

/** Bonus technologies. Text is written from the effects by effectText(). */
export const BONUS_TECHS = [
  // ── Ancient ──
  T('agriculture', 'Agriculture', 'ancient', 'economy', [], { foodPct: 10 }),
  T('counting', 'Counting', 'ancient', 'science', [], { research: 0.12 }),
  T('oral_tradition', 'Oral Tradition', 'ancient', 'culture', [], { stability: 2, influence: 0.1 }, { unlocks: 'Monument' }),
  T('stone_tools', 'Stone Tools', 'ancient', 'industry', [], { woodPct: 10, buildSpeed: 10 }),
  T('hunting', 'Hunting', 'ancient', 'economy', ['animal_husbandry'], { foodPct: 5, manpowerPct: 10 }),
  T('weaving', 'Weaving', 'ancient', 'economy', ['animal_husbandry'], { goldPct: 10 }),
  T('calendar', 'Calendar', 'ancient', 'science', ['counting', 'mysticism'], { foodPct: 5, research: 0.12 }),
  T('burial_rites', 'Burial Rites', 'ancient', 'culture', ['mysticism'], { stability: 2, growthPct: 5 }),
  T('kinship', 'Kinship Ties', 'ancient', 'culture', ['oral_tradition'], { integration: 0.4, influence: 0.1 }),
  T('copper_working', 'Copper Working', 'ancient', 'industry', ['mining'], { stonePct: 10, buildSpeed: 5 }),
  T('dugout_canoes', 'Dugout Canoes', 'ancient', 'naval', ['fishing'], { coastalFoodPct: 10, goldPct: 3 }),
  T('tribal_warfare', 'Tribal Warfare', 'ancient', 'military', ['archery'], { attackPct: 5 }),
  T('war_bands', 'War Bands', 'ancient', 'military', ['tribal_warfare'], { manpowerPct: 10, defensePct: 5 }),
  // ── Bronze ──
  T('bronze_casting', 'Bronze Casting', 'bronze', 'military', ['bronze_working'], { attackPct: 5, defensePct: 5 }),
  T('bronze_armour', 'Bronze Armour', 'bronze', 'military', ['bronze_casting'], { defensePct: 10 }),
  T('scribes', 'Scribes', 'bronze', 'science', ['bronze_working', 'writing'], { research: 0.2, researchPct: 5 }),
  T('mathematics', 'Mathematics', 'bronze', 'science', ['scribes'], { researchPct: 10 }),
  T('caravans', 'Caravans', 'bronze', 'economy', ['the_wheel', 'currency'], { tradePct: 15 }, { unlocks: 'Caravanserai' }),
  T('tin_trade', 'Tin Trade', 'bronze', 'economy', ['currency'], { goldPct: 10 }),
  T('terrace_farming', 'Terrace Farming', 'bronze', 'economy', ['irrigation'], { foodPct: 10 }),
  T('brick_kilns', 'Brick Kilns', 'bronze', 'industry', ['bronze_working'], { buildSpeed: 15 }),
  T('divine_kingship', 'Divine Kingship', 'bronze', 'culture', ['polytheism', 'code_of_laws'], { stability: 3, influence: 0.2 }),
  T('envoys', 'Envoys', 'bronze', 'culture', ['code_of_laws'], { influence: 0.3 }),
  T('census', 'Census', 'bronze', 'culture', ['code_of_laws', 'scribes'], { manpowerPct: 10, goldPct: 5 }),
  T('celestial_navigation', 'Celestial Navigation', 'bronze', 'naval', ['sailing'], { navalPct: 10, tradePct: 5 }),
  T('naval_rams', 'Naval Rams', 'bronze', 'naval', ['celestial_navigation'], { navalPct: 15 }),
  // ── Iron ──
  T('iron_tools', 'Iron Tools', 'iron', 'industry', ['iron_working'], { woodPct: 10, stonePct: 10 }),
  T('surveying', 'Surveying', 'iron', 'industry', ['engineering'], { buildSpeed: 15 }),
  T('coinage', 'Coinage', 'iron', 'economy', ['iron_working'], { goldPct: 15 }),
  T('crop_rotation', 'Crop Rotation', 'iron', 'economy', ['iron_working', 'irrigation'], { foodPct: 15 }),
  T('logic', 'Logic', 'iron', 'science', ['philosophy'], { researchPct: 10 }),
  T('herbalism', 'Herbalism', 'iron', 'science', ['iron_working'], { growthPct: 10, research: 0.2 }),
  T('drama', 'Drama & Poetry', 'iron', 'culture', ['philosophy'], { stability: 2, influence: 0.2 }, { unlocks: 'Amphitheatre' }),
  T('civil_service', 'Civil Service', 'iron', 'culture', ['statecraft'], { stability: 3, integration: 0.4 }),
  T('military_logistics', 'Military Logistics', 'iron', 'military', ['iron_working'], { upkeepPct: -10 }),
  T('professional_soldiers', 'Professional Soldiers', 'iron', 'military', ['statecraft'], { role_inf: 10, role_spear: 10 }),
  T('mounted_shock', 'Mounted Shock', 'iron', 'military', ['cavalry_tactics'], { role_cav: 10, role_lightcav: 10 }),
  T('siege_towers', 'Siege Towers', 'iron', 'military', ['siege_craft'], { siegePct: 15 }),
  T('naval_tactics', 'Naval Tactics', 'iron', 'naval', ['iron_working', 'sailing'], { navalPct: 15 }),
  // ── Medieval ──
  T('stirrups', 'Stirrups', 'medieval', 'military', ['feudalism'], { role_cav: 10, role_lightcav: 5 }),
  T('plate_armour', 'Plate Armour', 'medieval', 'military', ['chivalry'], { defensePct: 10 }),
  T('manorialism', 'Manorialism', 'medieval', 'culture', ['feudalism'], { leviesPct: 20, manpowerPct: 10 }),
  T('heraldry', 'Heraldry', 'medieval', 'culture', ['feudalism'], { influence: 0.3, stability: 2 }),
  T('canon_law', 'Canon Law', 'medieval', 'culture', ['theology'], { stability: 4, conversion: 3 }),
  T('pilgrimages', 'Pilgrimages', 'medieval', 'culture', ['theology'], { influence: 0.4, conversion: 3 }),
  T('water_power', 'Water Power', 'medieval', 'industry', ['heavy_plough'], { buildSpeed: 15, woodPct: 10 }),
  T('gothic_architecture', 'Gothic Architecture', 'medieval', 'industry', ['castles', 'theology'], { stonePct: 15, stability: 2 }),
  T('three_field_system', 'Three-Field System', 'medieval', 'economy', ['heavy_plough'], { foodPct: 10, growthPct: 5 }),
  T('trade_fairs', 'Trade Fairs', 'medieval', 'economy', ['guilds'], { tradePct: 20 }),
  T('alchemy', 'Alchemy', 'medieval', 'science', ['scholasticism'], { researchPct: 10 }),
  T('algebra', 'Algebra', 'medieval', 'science', ['scholasticism'], { research: 0.4 }),
  T('magnetic_compass', 'Magnetic Compass', 'medieval', 'naval', ['shipbuilding'], { navalPct: 10, coastalFoodPct: 10 }),
  // ── Renaissance ──
  T('scientific_method', 'Scientific Method', 'renaissance', 'science', ['astronomy'], { researchPct: 15 }),
  T('physics', 'Physics', 'renaissance', 'science', ['scientific_method'], { research: 0.6, siegePct: 5 }),
  T('humanism', 'Humanism', 'renaissance', 'culture', ['printing_press'], { stability: 3, researchPct: 5 }, { unlocks: 'Printing House' }),
  T('patronage', 'Patronage of the Arts', 'renaissance', 'culture', ['humanism'], { influence: 0.5, stability: 2 }),
  T('bureaucracy', 'Bureaucracy', 'renaissance', 'culture', ['absolutism'], { integration: 0.5, stability: 2 }),
  T('accounting', 'Double-Entry Accounting', 'renaissance', 'economy', ['printing_press'], { goldPct: 10, upkeepPct: -5 }),
  T('joint_stock', 'Joint-Stock Companies', 'renaissance', 'economy', ['mercantilism'], { goldPct: 10, colonialPct: 25 }, { unlocks: 'Bank' }),
  T('enclosure', 'Enclosure', 'renaissance', 'economy', ['printing_press', 'heavy_plough'], { foodPct: 15 }),
  T('blast_furnace', 'Blast Furnace', 'renaissance', 'industry', ['gunpowder'], { stonePct: 15, buildSpeed: 10 }),
  T('ballistics', 'Ballistics', 'renaissance', 'military', ['gunpowder'], { siegePct: 15, role_art: 10, role_siege: 10 }),
  T('bayonets', 'Bayonets', 'renaissance', 'military', ['military_drill'], { role_ranged: 10, defensePct: 5 }),
  T('standing_armies', 'Standing Armies', 'renaissance', 'military', ['absolutism', 'gunpowder'], { manpowerPct: 15, upkeepPct: -5 }),
  T('naval_gunnery', 'Naval Gunnery', 'renaissance', 'naval', ['ocean_navigation', 'gunpowder'], { navalPct: 20 }),
  T('privateering', 'Privateering', 'renaissance', 'naval', ['cartography'], { tradePct: 10, navalPct: 5 }),
  // ── Industrial ──
  T('mass_production', 'Mass Production', 'industrial', 'industry', ['industrialization'], { buildSpeed: 25 }),
  T('steel', 'Steel', 'industrial', 'industry', ['industrialization'], { stonePct: 20, attackPct: 5 }),
  T('fertiliser', 'Chemical Fertiliser', 'industrial', 'economy', ['industrialization'], { foodPct: 20 }),
  T('economics', 'Economics', 'industrial', 'economy', ['industrialization'], { goldPct: 15, tradePct: 10 }),
  T('refrigeration', 'Refrigeration', 'industrial', 'economy', ['combustion'], { foodPct: 10, growthPct: 5 }),
  T('chemistry', 'Chemistry', 'industrial', 'science', ['steam_power'], { researchPct: 10 }),
  T('public_education', 'Public Education', 'industrial', 'science', ['chemistry', 'democracy'], { researchPct: 15, stability: 2 }),
  T('sanitation', 'Sanitation', 'industrial', 'culture', ['industrialization'], { growthPct: 15, stability: 3 }, { unlocks: 'Hospital' }),
  T('nationalism', 'Nationalism', 'industrial', 'culture', ['steam_power'], { manpowerPct: 15, stability: 2 }),
  T('conscription', 'Conscription', 'industrial', 'military', ['rifling'], { manpowerPct: 20, leviesPct: 20 }),
  T('trench_warfare', 'Trench Warfare', 'industrial', 'military', ['machine_guns'], { defensePct: 15 }),
  T('ironclads', 'Ironclads', 'industrial', 'naval', ['steam_power'], { navalPct: 15 }),
  // ── Modern ──
  T('green_revolution', 'Green Revolution', 'modern', 'economy', ['electronics'], { foodPct: 25 }),
  T('globalisation', 'Globalisation', 'modern', 'economy', ['international_law'], { tradePct: 25, goldPct: 5 }),
  T('automation', 'Automation', 'modern', 'industry', ['computers'], { buildSpeed: 25, upkeepPct: -5 }),
  T('antibiotics', 'Antibiotics', 'modern', 'science', ['electronics'], { growthPct: 15, stability: 3 }),
  T('internet', 'The Internet', 'modern', 'science', ['computers'], { researchPct: 20 }),
  T('television', 'Television', 'modern', 'culture', ['mass_media'], { influence: 0.6, stability: 2 }),
  T('welfare_state', 'Welfare State', 'modern', 'culture', ['international_law'], { stability: 5, growthPct: 5 }),
  T('composite_armour', 'Composite Armour', 'modern', 'military', ['combined_arms'], { role_armor: 15 }),
  T('precision_munitions', 'Precision Munitions', 'modern', 'military', ['guided_missiles'], { attackPct: 10, role_art: 10 }),
  T('modern_logistics', 'Modern Logistics', 'modern', 'military', ['combined_arms'], { upkeepPct: -10 }),
  T('stealth', 'Stealth Aircraft', 'modern', 'naval', ['jet_engines', 'computers'], { airPct: 20 }),
  T('nuclear_navy', 'Nuclear Navy', 'modern', 'naval', ['nuclear_fission'], { navalPct: 20 }),
  // ── Future ──
  T('quantum_computing', 'Quantum Computing', 'future', 'science', ['neural_networks'], { researchPct: 20 }),
  T('vertical_farms', 'Vertical Farms', 'future', 'economy', ['arcologies'], { foodPct: 25 }),
  T('post_scarcity', 'Post-Scarcity Economy', 'future', 'economy', ['nanofabrication'], { goldPct: 20, foodPct: 10 }),
  T('orbital_logistics', 'Orbital Logistics', 'future', 'industry', ['orbital_mechanics'], { buildSpeed: 20, spacePct: 10 }),
  T('energy_shields', 'Personal Energy Shields', 'future', 'military', ['powered_armour', 'fusion_power'], { defensePct: 15 }),
  T('neural_command', 'Neural Command', 'future', 'military', ['neural_networks'], { attackPct: 10 }),
];

/** New buildings opened by the bonus techs. */
export const NEW_BUILDINGS = [
  { id: 'monument', name: 'Monument', requires: 'oral_tradition', cost: { stone: 25 }, years: 15, effects: { influence: 0.3, stability: 3 }, text: '+0.3 influence/yr, +3 stability.' },
  { id: 'caravanserai', name: 'Caravanserai', requires: 'caravans', cost: { wood: 30, gold: 40 }, years: 15, effects: { gold: 0.6, goldPct: 5 }, text: '+0.6 gold/yr, +5% gold.' },
  { id: 'amphitheatre', name: 'Amphitheatre', requires: 'drama', cost: { stone: 60, gold: 40 }, years: 20, effects: { stability: 6, influence: 0.3 }, text: '+6 stability, +0.3 influence/yr.' },
  { id: 'printing_house', name: 'Printing House', requires: 'humanism', cost: { wood: 40, gold: 80 }, years: 15, effects: { research: 0.6, influence: 0.2 }, text: '+0.6 research/yr, +0.2 influence/yr.' },
  { id: 'bank', name: 'Bank', requires: 'joint_stock', cost: { stone: 80, gold: 150 }, years: 15, effects: { goldPct: 25 }, text: '+25% gold.' },
  { id: 'hospital', name: 'Hospital', requires: 'sanitation', cost: { stone: 100, gold: 120 }, years: 10, effects: { capacityPct: 20, stability: 3 }, text: '+20% population capacity, +3 stability.' },
];

/** Plain-language text for an effects object (used for the bonus techs and the tree's detail card). */
const FX = {
  foodPct: v => `${sg(v)}% food`, goldPct: v => `${sg(v)}% gold`, woodPct: v => `${sg(v)}% wood`, stonePct: v => `${sg(v)}% stone`,
  researchPct: v => `${sg(v)}% research`, research: v => `${sg(v)} research/yr`, tradePct: v => `${sg(v)}% trade income`,
  buildSpeed: v => `${sg(v)}% build speed`, growthPct: v => `${sg(v)}% population growth`, stability: v => `${sg(v)} stability`,
  influence: v => `${sg(v)} influence/yr`, integration: v => `faster integration of new land`, manpowerPct: v => `${sg(v)}% manpower`,
  leviesPct: v => `${sg(v)}% feudal levies`, upkeepPct: v => `${sg(v)}% army upkeep`, attackPct: v => `${sg(v)}% attack`,
  defensePct: v => `${sg(v)}% defence`, navalPct: v => `${sg(v)}% fleet strength`, airPct: v => `${sg(v)}% air strength`,
  siegePct: v => `${sg(v)}% siege strength`, coastalFoodPct: v => `${sg(v)}% food on the coast`, colonialPct: v => `${sg(v)}% colonial goods`,
  conversion: v => `faith spreads faster`, spacePct: v => `${sg(v)}% off-world yields`,
  role_inf: v => `${sg(v)}% infantry`, role_spear: v => `${sg(v)}% spearmen & pike`, role_cav: v => `${sg(v)}% heavy cavalry`, role_lightcav: v => `${sg(v)}% light cavalry`,
  role_ranged: v => `${sg(v)}% ranged & musket`, role_art: v => `${sg(v)}% artillery`, role_siege: v => `${sg(v)}% siege engines`, role_armor: v => `${sg(v)}% armour`,
};
function sg(v) { return v > 0 ? `+${v}` : `${v}`; }
export const effectText = (e) => Object.entries(e || {}).map(([k, v]) => FX[k]?.(v)).filter(Boolean).join(', ');
for (const t of BONUS_TECHS) t.text = (effectText(t.effects) + '.').replace(/^./, c => c.toUpperCase()) + (t.unlocks ? ` ${t.unlocks}.` : '');

/** Era base cost: what a tech in the era's first column costs. Calibrated (tools/tech_pacing.mjs) so a typical
 *  nation spends 3–5 turns on a first-column tech; each column deeper costs COLUMN_STEP more. */
export const ERA_BASE_COST = { ancient: 22, bronze: 48, iron: 56, medieval: 92, renaissance: 135, industrial: 245, modern: 470, future: 1400 };
export const COLUMN_STEP = 0.35;
export const BREAKTHROUGH_MULT = 1.35;
/** Column of each tech inside its era: 0 if it needs nothing from its own era, else one more than its deepest same-era prerequisite. */
export function techColumns(techs) {
  const by = Object.fromEntries(techs.map(t => [t.id, t])); const col = {};
  const f = (id, seen = new Set()) => {
    if (col[id] != null) return col[id]; const t = by[id]; if (!t || seen.has(id)) return 0; seen.add(id);
    const same = t.requires.filter(r => by[r]?.era === t.era);
    return (col[id] = same.length ? 1 + Math.max(...same.map(r => f(r, seen))) : 0);
  };
  for (const t of techs) f(t.id);
  return col;
}
export function applyCosts(techs) {
  const col = techColumns(techs);
  for (const t of techs) {
    t.column = col[t.id];
    if (t.id === 'pottery' || t.id === 'sailing_coastal') { t.cost = 0; continue; }
    if (t.repeatable) continue; // Future Tech keeps its own growing cost
    const raw = (ERA_BASE_COST[t.era] ?? 1000) * (1 + COLUMN_STEP * (t.breakthrough ? Math.min(t.column, 2) : t.column)) * (t.breakthrough ? BREAKTHROUGH_MULT : 1);
    t.cost = Math.max(5, Math.round(raw / 5) * 5);
  }
}

```

---

## FILE 10/14 — `src/data/tech_unlocks.js`

```js
/**
 * Honor of Empires — Build 2.5 Tech-Driven Systems, Laws & Decisions Registry
 * Single source of truth connecting landmark technologies to:
 *  - New gameplay systems, map options, and field fortifications
 *  - New era-spanning Laws & State Decisions (eliminating "bonus-only" filler techs)
 *  - Cultural Unique Unit & Support Unit discovery in the Research tree
 */

/** Gameplay systems, options, and field works unlocked by specific technologies. */
export const TECH_SYSTEM_UNLOCKS = {
  pottery: ['City Food Stores & Siege Supply'],
  masonry: ['Border Watchtowers (Field Fortification)'],
  writing: ['Map Exchange & Historical Chronicle'],
  bronze_working: ['Bronze Age Transition', 'Strategic Resource Deposits'],
  the_wheel: ['Road Network Construction'],
  sailing: ['Seafaring, Coastal Embarkation & Naval Fleets'],
  currency: ['Strategic Resource Market (Buy +5)', 'Trade Agreements & Routes', 'Adjustable Taxation Slider'],
  polytheism: ['Living Religion, Faith Fervor & Holy Sites'],
  code_of_laws: ['National Laws', 'State Council Automation (1-Tap AUTO)'],
  iron_working: ['Iron Age Transition', '2 Junior Commander Slots (1/3 Force Command)', 'Classical Legion Capacity (12 Units)', 'City Walls Lv.1 (Palisades) & Siege Warfare'],
  fortification: ['City Walls Lv.2 (Stone Walls)'],
  engineering: ['Fortified Bridgeheads (River Bottlenecks)', 'City Walls Lv.3 (Fortress Walls)', 'Paved Roads Improvement'],
  statecraft: ['Espionage & Spy Networks', 'Classical Republic & Monarchy'],
  feudalism: ['Medieval Era Transition', 'Feudal Levies, Vassals & Royal Marriages'],
  castles: ['City Walls Lv.4 (Castle Walls)'],
  chivalry: ['Holy Orders & Faith-Named Crusades/Jihads'],
  banking: ['Peace Conference War Reparations'],
  gunpowder: ['Renaissance Era Transition', 'Artillery & Sapper Siege Warfare'],
  bastion_forts: ['Bastion Redoubts (Field Fortification)'],
  ocean_navigation: ['Deep-Ocean Voyages & Overseas Colonies'],
  industrialization: ['Industrial Era Transition', 'Industrial Mobilisation'],
  railways: ['Railway Network & Armoured Trains'],
  telegraph: ['Fronts, Army Groups & Spearhead Orders', '+2 Junior Commander Slots (4 Total)', 'Army Corps Capacity (28 Units)', 'Industrial Military Doctrines'],
  machine_guns: ['Field Trench Lines & Pillboxes (Lv.1–3)'],
  aviation: ['Air Force Wings', '1-Tap Air Wing Mission Toggle (Superiority / CAS / Bombing)', 'Flak & AA Emplacements'],
  radar: ['3-Ring Radar Sight & Counter-Battery Defense'],
  computers: ['Electronic Warfare & Unmanned Drone Recon (0 Manpower Loss, 3-Ring Sight)'],
  international_law: ['World Assembly & Global Organisations'],
  orbital_mechanics: ['Future Era Transition', 'Galactic Command & Orbital Ops', 'Hardened Orbital Bunkers'],
  planetary_shield: ['Planetary Shield Generators'],
  fusion_warheads: ['Doomsday Deterrent & Strategic Strikes'],
  dyson_swarm: ['Megaproject: Dyson Swarm'],
  terraforming: ['Megaproject: Generation Ark & Off-World Terraforming'],
};

/**
 * Additional tech-driven Laws injected into LAWS (rules.js) so formerly passive
 * economy/science/statecraft techs introduce real policy choices with trade-offs.
 */
export const EXTRA_TECH_LAWS = [
  // Ancient
  { id: 'harvest_tithe', name: 'Harvest Tithe', requires: 'agriculture', effects: { foodPct: 12, stability: -3 }, text: '+12% food from farms, −3 stability.' },
  { id: 'granary_ledger', name: 'Granary Ledger', requires: 'counting', effects: { foodPct: 8, goldPct: 6, upkeepPct: 5 }, text: '+8% food, +6% gold, +5% upkeep.' },
  { id: 'solar_festivals', name: 'Solar Festivals', requires: 'calendar', effects: { stability: 6, influence: 0.2, goldPct: -5 }, text: '+6 stability, +0.2 influence/yr, −5% gold.' },
  { id: 'kinship_arbitration', name: 'Kinship Arbitration', requires: 'kinship', effects: { integration: 1.5, stability: 4, attackPct: -5 }, text: '+1.5 integration/yr, +4 stability, −5% attack.' },
  { id: 'deep_mining_charter', name: 'Mining Charter', requires: 'mining', effects: { stonePct: 20, goldPct: 8, growthPct: -5 }, text: '+20% stone, +8% gold, −5% population growth.' },
  // Bronze
  { id: 'royal_scribal_archive', name: 'Royal Scribal Archive', requires: 'scribes', effects: { researchPct: 12, influence: 0.25, goldPct: -6 }, text: '+12% research, +0.25 influence/yr, −6% gold.' },
  { id: 'geometric_surveying', name: 'Geometric Surveying', requires: 'mathematics', effects: { buildSpeed: 18, stonePct: 10, goldPct: -5 }, text: '+18% build speed, +10% stone, −5% gold.' },
  { id: 'diplomatic_envoys', name: 'Chartered Envoys', requires: 'envoys', effects: { influence: 0.45, tradePct: 12, manpowerPct: -5 }, text: '+0.45 influence/yr, +12% trade, −5% manpower.' },
  { id: 'imperial_census', name: 'Imperial Census Roll', requires: 'census', effects: { manpowerPct: 15, goldPct: 10, stability: -4 }, text: '+15% manpower, +10% gold, −4 stability.' },
  // Iron
  { id: 'standardised_coinage', name: 'Standardised Coinage', requires: 'coinage', effects: { goldPct: 16, tradePct: 12, stability: -2 }, text: '+16% gold, +12% trade, −2 stability.' },
  { id: 'four_crop_mandate', name: 'Crop Rotation Mandate', requires: 'crop_rotation', effects: { foodPct: 16, growthPct: 6, goldPct: -4 }, text: '+16% food, +6% growth, −4% gold.' },
  { id: 'academy_of_logic', name: 'Academy of Logic', requires: 'logic', effects: { researchPct: 15, stability: -2 }, text: '+15% research, −2 stability.' },
  { id: 'road_corvee', name: 'Imperial Road Corvée', requires: 'surveying', effects: { buildSpeed: 20, woodPct: 10, stability: -4 }, text: '+20% build speed, +10% wood, −4 stability.' },
  // Medieval
  { id: 'canon_law_courts', name: 'Canon Law Courts', requires: 'canon_law', effects: { stability: 8, influence: 0.35, researchPct: -6 }, text: '+8 stability, +0.35 influence/yr, −6% research.' },
  { id: 'chartered_banks', name: 'Chartered Banking Houses', requires: 'banking', effects: { goldPct: 18, tradePct: 20, stability: -3 }, text: '+18% gold, +20% trade, −3 stability.' },
  { id: 'watermill_guilds', name: 'Watermill Guild Rights', requires: 'water_power', effects: { buildSpeed: 18, woodPct: 15, goldPct: -5 }, text: '+18% build speed, +15% wood, −5% gold.' },
  { id: 'cathedral_patronage', name: 'Cathedral Patronage', requires: 'gothic_architecture', effects: { influence: 0.5, stability: 6, goldPct: -8 }, text: '+0.5 influence/yr, +6 stability, −8% gold.' },
  // Renaissance
  { id: 'royal_arts_patronage', name: 'Royal Arts Patronage', requires: 'patronage', effects: { influence: 0.6, researchPct: 10, goldPct: -8 }, text: '+0.6 influence/yr, +10% research, −8% gold.' },
  { id: 'merit_bureaucracy', name: 'Meritocratic Bureaucracy', requires: 'bureaucracy', effects: { integration: 2.0, stability: 5, upkeepPct: 5 }, text: '+2.0 integration/yr, +5 stability, +5% upkeep.' },
  { id: 'treasury_audit', name: 'Double-Entry Treasury Audit', requires: 'accounting', effects: { goldPct: 14, upkeepPct: -10, stability: -2 }, text: '+14% gold, −10% army upkeep, −2 stability.' },
  { id: 'enclosure_acts', name: 'Enclosure Acts', requires: 'enclosure', effects: { foodPct: 18, goldPct: 10, stability: -6 }, text: '+18% food, +10% gold, −6 stability.' },
  // Industrial
  { id: 'assembly_mobilisation', name: 'Assembly-Line Mobilisation', requires: 'mass_production', effects: { buildSpeed: 28, upkeepPct: -8, stability: -4 }, text: '+28% build speed, −8% upkeep, −4 stability.' },
  { id: 'free_market_charter', name: 'Free-Market Charter', requires: 'economics', effects: { goldPct: 20, tradePct: 18, stability: -4 }, text: '+20% gold, +18% trade, −4 stability.' },
  { id: 'compulsory_schooling', name: 'Compulsory Public Schooling', requires: 'public_education', effects: { researchPct: 20, stability: 4, goldPct: -10 }, text: '+20% research, +4 stability, −10% gold.' },
  // Modern
  { id: 'global_trade_accord', name: 'Global Trade Accord', requires: 'globalisation', effects: { tradePct: 30, goldPct: 12, manpowerPct: -8 }, text: '+30% trade, +12% gold, −8% manpower.' },
  { id: 'automated_logistics', name: 'Automated Logistics Act', requires: 'automation', effects: { buildSpeed: 25, upkeepPct: -12, stability: -3 }, text: '+25% build speed, −12% army upkeep, −3 stability.' },
  { id: 'universal_healthcare', name: 'Universal Healthcare', requires: 'antibiotics', effects: { growthPct: 18, stability: 8, goldPct: -10 }, text: '+18% population growth, +8 stability, −10% gold.' },
  { id: 'civic_welfare_compact', name: 'Civic Welfare Compact', requires: 'welfare_state', effects: { stability: 12, influence: 0.6, goldPct: -12 }, text: '+12 stability, +0.6 influence/yr, −12% gold.' },
  // Future
  { id: 'neural_commons', name: 'Global Neural Commons', requires: 'global_network', effects: { researchPct: 25, influence: 1.0, stability: -4 }, text: '+25% research, +1.0 influence/yr, −4 stability.' },
  { id: 'post_scarcity_dividend', name: 'Post-Scarcity Basic Dividend', requires: 'post_scarcity', effects: { stability: 15, growthPct: 15, goldPct: -10 }, text: '+15 stability, +15% growth, −10% gold.' },
  { id: 'agro_dome_mandate', name: 'Vertical Agro-Dome Mandate', requires: 'vertical_farms', effects: { foodPct: 30, growthPct: 10, stonePct: -10 }, text: '+30% food, +10% growth, −10% stone.' },
];

```

---

## FILE 11/14 — `src/data/territory_splits.js`

```js
/* Lands that were cut into several in Core Build 0.17 (tools/split_states.py): old id -> the new lands cut out of it.
 * An old save gets the new lands owned by whoever held the old one (see migrateTerritories in sim/session.mjs). Ids never change meaning. */
export const TERRITORY_SPLITS = {
  '1060': ['1089'],                       // New York -> + New England
  '1104': ['1058', '1108'],               // Kentucky -> + Ohio, Indiana
  '1081': ['1107', '1083', '1106', '1074'], // Virginia -> + West Virginia, Maryland, Tennessee, Mississippi
  '1080': ['1079'],                       // North Carolina -> + South Carolina
};

```

---

## FILE 12/14 — `src/data/transformations.js`

```js
import { abilityFor } from './nation_bonuses.js';
/**
 * Nation Transformations (CEO request, 2026-11-25).
 * Each of the six starting peoples evolves through technology and decisions:
 *   tier 0  people (chosen at New Game)
 *   tier 1  nation      — Bronze Age; region decides which nations are open
 *   tier 2  empire / branch culture — Iron Age plus decisions (government, laws, size, faith)
 *   tier 3  later eras  — shown in the tree, locked until those eras are built
 * Location never gates a branch (CEO decision, 2026-11-25): any branch of a people's tree is
 * open anywhere. The player's laws, decisions, government, technology and buildings decide
 * which branches they qualify for, in the style of Age of History. Each people also has an
 * unconditional fallback branch.
 * A transformation keeps territory, population, armies and research; its effects REPLACE
 * the previous tier's effects (the people's base effects always remain).
 * Data only — Gemini and Muse can extend it without code changes.
 */
import { ROSTER } from './roster.js';
import { UNIT_ARCHETYPES } from './registry.js';
import { UNIT_BY_ID, TECH_BY_ID } from './rules.js';

const N = (id, name, tier, people, from, cultures, requires, effects, text, extra = {}) =>
  ({ id, name, tier, people, from, cultures, requires, effects, text, cost: { influence: tier === 1 ? 20 : 40 }, ...extra });
const T1 = { techs: ['bronze_working'], minTerritories: 3 };
const T2 = (more = {}) => ({ techs: ['iron_working'], minTerritories: 6, ...more });
const LATER = { locked: true };
const T3 = (more = {}) => ({ techs: ['feudalism'], minTerritories: 10, ...more });

export const TRANSFORMATIONS = [
  // ── Mountain People ─────────────────────────────────────────
  N('picts', 'Picts', 1, 'Mountain People', ['root'], null, T1, { defensePct: 10, manpowerPct: 10 }, 'Painted warriors of the northern hills.'),
  N('scots', 'Scots', 2, 'Mountain People', ['picts'], null, T2({ laws: ['conscription'] }), { manpowerPct: 20, attackPct: 10 }, 'Clans bound by oath and the war-band. Requires the Conscription law.'),
  N('alba', 'Kingdom of Alba', 2, 'Mountain People', ['picts'], null, T2({ government: 'monarchy' }), { stability: 10, goldPct: 10 }, 'Highland clans united under one crown. Requires Monarchy.'),
  N('kingdom_scotland', 'Kingdom of Scotland', 3, 'Mountain People', ['scots', 'alba'], null, T3({ government: 'feudal_monarchy' }), { manpowerPct: 15, stability: 10 }, 'Medieval kingdom of the north. Requires Feudal Monarchy.'),
  N('hatti', 'Hatti', 1, 'Mountain People', ['root'], null, T1, { stonePct: 20, stability: 5 }, 'Highland kingdoms of central Anatolia.'),
  N('hittite_empire', 'Hittite Empire', 2, 'Mountain People', ['hatti'], null, T2({ minTerritories: 10 }), { attackPct: 10, integration: 2 }, 'Iron and chariots; needs 10 territories.'),
  N('urartu', 'Urartu', 2, 'Mountain People', ['hatti', 'medes'], null, T2({ buildings: { fortress_walls: 1 } }), { defensePct: 20, stonePct: 20 }, 'Fortress kingdom of the lake highlands. Requires Fortress Walls.'),
  N('medes', 'Medes', 1, 'Mountain People', ['root'], null, T1, { manpowerPct: 10, mountedCostPct: -10 }, 'Horse-breeding tribes of the Zagros.'),
  N('median_empire', 'Median Empire', 2, 'Mountain People', ['medes'], null, T2({ minTerritories: 10 }), { attackPct: 10, goldPct: 10 }, 'Lords of the Iranian plateau; needs 10 territories.'),
  N('chavin', 'Chavín', 1, 'Mountain People', ['root'], null, T1, { influence: 0.5, stability: 5 }, 'Temple culture of the high Andes.'),
  N('tiwanaku', 'Tiwanaku', 2, 'Mountain People', ['chavin'], null, T2({ buildings: { temple: 2 } }), { foodPct: 15, influence: 0.5 }, 'Terrace farmers around the high lake. Requires 2 Temples.'),
  N('zhangzhung', 'Zhangzhung', 1, 'Mountain People', ['root'], null, T1, { defensePct: 15, influence: 0.3 }, 'Kingdom of the western plateau.'),
  N('tibetan_empire', 'Tibetan Empire', 2, 'Mountain People', ['zhangzhung'], null, T2({ minTerritories: 8 }), { attackPct: 10, stability: 5 }, 'Rulers of the roof of the world.'),
  N('damat', 'Dʿmt', 1, 'Mountain People', ['root'], null, T1, { foodPct: 10, goldPct: 10 }, 'Highland kingdom of the Horn.'),
  N('aksum', 'Aksum', 2, 'Mountain People', ['damat'], null, T2({ buildings: { market: 2 } }), { tradePct: 30, goldPct: 10 }, 'Trading empire of the Red Sea. Requires 2 Markets.'),
  N('highland_clans', 'Highland Clans', 1, 'Mountain People', ['root'], null, T1, { defensePct: 10, stonePct: 10 }, 'Fallback: free clans of the high valleys.'),
  N('highland_kingdom', 'Highland Kingdom', 2, 'Mountain People', ['highland_clans', 'picts', 'chavin', 'damat'], null, T2({ government: 'monarchy' }), { stability: 10, stonePct: 20 }, 'A mountain crown. Requires Monarchy.'),
  N('mountain_confederacy', 'Mountain Confederacy', 2, 'Mountain People', ['highland_clans', 'zhangzhung', 'medes'], null, T2({ government: 'republic' }), { researchPct: 10, defensePct: 15 }, 'Valleys that govern themselves. Requires Republic.'),

  // ── Woodland People ─────────────────────────────────────────
  N('germanic_tribes', 'Germanic Tribes', 1, 'Woodland People', ['root'], null, T1, { manpowerPct: 15, woodPct: 10 }, 'Forest peoples of the north.'),
  N('goths', 'Goths', 2, 'Woodland People', ['germanic_tribes'], null, T2({ laws: ['conscription'] }), { attackPct: 15, manpowerPct: 10 }, 'A migrating war host. Requires Conscription.'),
  N('saxons', 'Saxons', 2, 'Woodland People', ['germanic_tribes'], null, T2(), { foodPct: 10, defensePct: 10 }, 'Settlers of the forest and coast.'),
  N('franks', 'Franks', 3, 'Woodland People', ['goths', 'saxons'], null, T3({ techs: ['feudalism', 'theology'] }), { attackPct: 10, stability: 5 }, 'Warrior kings anointed by the Church. Requires Theology.'),
  N('gauls', 'Gauls', 1, 'Woodland People', ['root'], null, T1, { goldPct: 10, manpowerPct: 10 }, 'Oppida-builders of the western woods.'),
  N('arverni', 'Arverni Confederacy', 2, 'Woodland People', ['gauls'], null, T2({ minTerritories: 8 }), { attackPct: 10, stability: 5 }, 'A Gallic hegemony; needs 8 territories.'),
  N('slavs', 'Early Slavs', 1, 'Woodland People', ['root'], null, T1, { foodPct: 10, woodPct: 15 }, 'Villages of the eastern forests.'),
  N('maya', 'Maya', 1, 'Woodland People', ['root'], null, T1, { researchPct: 10, influence: 0.3 }, 'City-builders of the rainforest.'),
  N('classic_maya', 'Classic Maya Kingdoms', 2, 'Woodland People', ['maya'], null, T2({ buildings: { library: 2 } }), { researchPct: 15, influence: 0.5 }, 'Astronomers and kings. Requires 2 Libraries.'),
  N('kongo_forest', 'Forest Kingdoms', 1, 'Woodland People', ['root'], null, T1, { foodPct: 10, woodPct: 15 }, 'Iron-working villages of the great forest.'),
  N('kongo', 'Kingdom of Kongo', 2, 'Woodland People', ['kongo_forest'], null, T2({ government: 'monarchy' }), { goldPct: 15, stability: 5 }, 'Requires Monarchy.'),
  N('hopewell', 'Hopewell', 1, 'Woodland People', ['root'], null, T1, { tradePct: 20, influence: 0.3 }, 'Mound-builders and long-distance traders.'),
  N('mississippian', 'Mississippian', 2, 'Woodland People', ['hopewell'], null, T2({ buildings: { temple: 1 } }), { foodPct: 15, stability: 5 }, 'Great mound cities. Requires a Temple.'),
  N('forest_confederacy', 'Forest Confederacy', 1, 'Woodland People', ['root'], null, T1, { woodPct: 15, defensePct: 10 }, 'Fallback: allied clans of the deep woods.'),
  N('woodland_kingdom', 'Woodland Kingdom', 2, 'Woodland People', ['forest_confederacy', 'slavs', 'germanic_tribes', 'gauls'], null, T2({ government: 'monarchy' }), { stability: 10, woodPct: 20 }, 'Requires Monarchy.'),

  // ── Plains People ───────────────────────────────────────────
  N('sumerians', 'Sumerians', 1, 'Plains People', ['root'], null, T1, { researchPct: 10, foodPct: 10 }, 'Cities between the rivers.'),
  N('akkadian_empire', 'Akkadian Empire', 2, 'Plains People', ['sumerians'], null, T2({ minTerritories: 10 }), { attackPct: 10, integration: 3 }, 'The first empire; needs 10 territories.'),
  N('babylon', 'Babylon', 2, 'Plains People', ['sumerians'], null, T2({ laws: [], techs: ['iron_working', 'code_of_laws'] }), { goldPct: 15, stability: 10 }, 'City of law and learning.'),
  N('egyptians', 'Egyptians', 1, 'Plains People', ['root'], null, T1, { foodPct: 15, stonePct: 15 }, 'The Two Lands united on the Nile.'),
  N('new_kingdom', 'New Kingdom of Egypt', 2, 'Plains People', ['egyptians'], null, T2({ government: 'monarchy' }), { attackPct: 10, influence: 0.5 }, 'Pharaohs of empire. Requires Monarchy.'),
  N('vedic', 'Vedic Clans', 1, 'Plains People', ['root'], null, T1, { influence: 0.4, foodPct: 10 }, 'Clans of the river plains.'),
  N('magadha', 'Magadha', 2, 'Plains People', ['vedic'], null, T2({ minTerritories: 10 }), { goldPct: 10, manpowerPct: 15 }, 'The great kingdom of the Ganges; needs 10 territories.'),
  N('shang', 'Shang', 1, 'Plains People', ['root'], null, T1, { researchPct: 10, attackPct: 5 }, 'Bronze-casting kings of the Yellow River.'),
  N('zhou', 'Zhou', 2, 'Plains People', ['shang'], null, T2({ government: 'monarchy' }), { stability: 10, influence: 0.5 }, 'Mandate of Heaven. Requires Monarchy.'),
  N('qin', 'Qin', 3, 'Plains People', ['zhou'], null, T3({ government: 'despotic_empire' }), { integration: 3, goldPct: 10 }, 'Unifiers of all under Heaven. Requires Autocratic Empire.'),
  N('latins', 'Latins', 1, 'Plains People', ['root'], null, T1, { manpowerPct: 10, stability: 5 }, 'Farmers of Latium.'),
  N('roman_republic', 'Roman Republic', 2, 'Plains People', ['latins'], null, T2({ government: 'republic' }), { manpowerPct: 15, integration: 3 }, 'SPQR. Requires Republic.'),
  N('roman_empire', 'Roman Empire', 3, 'Plains People', ['roman_republic'], null, T3({ government: 'despotic_empire', minTerritories: 20 }), { manpowerPct: 15, integration: 3, stability: 5 }, 'The Republic becomes an Empire. Requires Autocratic Empire and 20 territories.'),
  N('scythians', 'Scythians', 1, 'Plains People', ['root'], null, T1, { mountedCostPct: -20, attackPct: 5 }, 'Horse archers of the steppe.'),
  N('sarmatians', 'Sarmatians', 2, 'Plains People', ['scythians'], null, T2({ techs: ['iron_working', 'cavalry_tactics'] }), { attackPct: 15, mountedCostPct: -10 }, 'Armoured lancers. Requires Cavalry Tactics.'),
  N('plains_chiefdom', 'Plains Chiefdom', 1, 'Plains People', ['root'], null, T1, { foodPct: 10, manpowerPct: 10 }, 'Fallback: chiefs of the open grassland.'),
  N('horse_lords', 'Horse Lords', 2, 'Plains People', ['plains_chiefdom', 'scythians'], null, T2({ government: 'tribal_horde' }), { attackPct: 15, mountedCostPct: -15 }, 'Requires Tribal Horde government.'),
  N('plains_kingdom', 'Plains Kingdom', 2, 'Plains People', ['plains_chiefdom', 'vedic', 'latins', 'egyptians', 'shang', 'sumerians'], null, T2({ government: 'monarchy' }), { foodPct: 15, stability: 5 }, 'Requires Monarchy.'),

  // ── Coastal People ──────────────────────────────────────────
  N('minoans', 'Minoans', 1, 'Coastal People', ['root'], null, T1, { tradePct: 25, goldPct: 10 }, 'Palace-builders of the islands.'),
  N('mycenaeans', 'Mycenaeans', 2, 'Coastal People', ['minoans'], null, T2({ laws: ['conscription'] }), { attackPct: 10, defensePct: 10 }, 'Warrior kings of the citadels. Requires Conscription.'),
  N('hellenes', 'Hellenic Poleis', 2, 'Coastal People', ['minoans'], null, T2({ government: 'city_state' }), { researchPct: 20, tradePct: 20 }, 'City-states of the sea. Requires the Oligarchic City-State government.'),
  N('phoenicians', 'Phoenicians', 1, 'Coastal People', ['root'], null, T1, { tradePct: 30, goldPct: 10 }, 'Purple-dye merchants of the Levant.'),
  N('carthage', 'Carthage', 2, 'Coastal People', ['phoenicians'], null, T2({ buildings: { harbor: 3 } }), { tradePct: 40, goldPct: 15 }, 'Queen of the western sea. Requires 3 Harbors.'),
  N('austronesians', 'Austronesian Voyagers', 1, 'Coastal People', ['root'], null, T1, { tradePct: 20, foodPct: 10 }, 'Outrigger sailors of the islands.'),
  N('srivijaya', 'Srivijaya', 2, 'Coastal People', ['austronesians'], null, T2({ buildings: { harbor: 2 } }), { tradePct: 35, goldPct: 10 }, 'Master of the straits. Requires 2 Harbors.'),
  N('jomon', 'Jōmon', 1, 'Coastal People', ['root'], null, T1, { foodPct: 15, influence: 0.3 }, 'Fishers and potters of the archipelago.'),
  N('yamato', 'Yamato', 2, 'Coastal People', ['jomon'], null, T2({ government: 'monarchy' }), { stability: 10, attackPct: 5 }, 'Requires Monarchy.'),
  N('norse_seafarers', 'Nordic Seafarers', 1, 'Coastal People', ['root'], null, T1, { tradePct: 20, attackPct: 5 }, 'Boat-builders of the northern fjords.'),
  N('vikings', 'Vikings', 3, 'Coastal People', ['norse_seafarers'], null, T3({ techs: ['feudalism', 'shipbuilding'] }), { attackPct: 15, tradePct: 10 }, 'Raiders and traders of the northern seas. Requires Shipbuilding.'),
  N('sea_peoples', 'Sea Peoples', 1, 'Coastal People', ['root'], null, T1, { attackPct: 10, tradePct: 15 }, 'Fallback: raiders and traders of every shore.'),
  N('thalassocracy', 'Thalassocracy', 2, 'Coastal People', ['sea_peoples', 'jomon', 'austronesians', 'minoans', 'phoenicians', 'norse_seafarers'], null, T2({ buildings: { harbor: 2 } }), { tradePct: 35, goldPct: 10 }, 'Rule by the sea. Requires 2 Harbors.'),

  // ── Desert People ───────────────────────────────────────────
  N('amorites', 'Amorites', 1, 'Desert People', ['root'], null, T1, { goldPct: 10, attackPct: 5 }, 'Herders of the western steppe-desert.'),
  N('old_babylon', 'Old Babylonian Kingdom', 2, 'Desert People', ['amorites'], null, T2({ techs: ['iron_working', 'code_of_laws'] }), { stability: 10, goldPct: 10 }, 'Law-givers of the rivers.'),
  N('kushites', 'Kushites', 1, 'Desert People', ['root'], null, T1, { goldPct: 15, manpowerPct: 5 }, 'Gold-rich kingdoms of the upper Nile.'),
  N('meroe', 'Kingdom of Meroë', 2, 'Desert People', ['kushites'], null, T2({ buildings: { smithy: 2 } }), { goldPct: 15, attackPct: 10 }, 'Iron furnaces of the south. Requires 2 Smithies.'),
  N('garamantes', 'Garamantes', 1, 'Desert People', ['root'], null, T1, { foodPct: 15, tradePct: 20 }, 'Oasis farmers of the Sahara.'),
  N('numidia', 'Numidia', 2, 'Desert People', ['garamantes'], null, T2({ techs: ['iron_working', 'cavalry_tactics'] }), { mountedCostPct: -20, attackPct: 10 }, 'Light cavalry kingdom. Requires Cavalry Tactics.'),
  N('nabataeans', 'Nabataeans', 2, 'Desert People', ['amorites', 'garamantes', 'caravan_tribes'], null, T2({ laws: ['open_markets'] }), { tradePct: 40, goldPct: 10 }, 'Caravan masters of rock-cut cities. Requires Open Markets.'),
  N('hohokam', 'Hohokam', 1, 'Desert People', ['root'], null, T1, { foodPct: 15, influence: 0.2 }, 'Canal-builders of the desert.'),
  N('caravan_tribes', 'Caravan Tribes', 1, 'Desert People', ['root'], null, T1, { tradePct: 20, goldPct: 10 }, 'Fallback: traders of the sands.'),
  N('caravan_kingdom', 'Caravan Kingdom', 2, 'Desert People', ['caravan_tribes', 'hohokam', 'kushites'], null, T2({ buildings: { market: 2 } }), { tradePct: 30, goldPct: 15 }, 'Requires 2 Markets.'),

  // ── Arctic People ───────────────────────────────────────────
  N('sami', 'Sámi', 1, 'Arctic People', ['root'], null, T1, { foodPct: 15, defensePct: 10 }, 'Reindeer herders of the north.'),
  N('thule', 'Thule', 1, 'Arctic People', ['root'], null, T1, { foodPct: 20, manpowerPct: 5 }, 'Whale hunters of the ice coasts.'),
  N('yakut', 'Sakha', 1, 'Arctic People', ['root'], null, T1, { manpowerPct: 10, mountedCostPct: -15 }, 'Horse-breeders of the far taiga.'),
  N('northern_folk', 'Northern Folk', 1, 'Arctic People', ['root'], null, T1, { foodPct: 10, defensePct: 10 }, 'Fallback: hardy peoples of the cold lands.'),
  N('northern_confederation', 'Northern Confederation', 2, 'Arctic People', ['sami', 'thule', 'yakut', 'northern_folk'], null, T2({ minTerritories: 6 }), { manpowerPct: 15, stability: 10 }, 'Clans of the long night united.'),
  N('ice_kingdom', 'Kingdom of the North', 2, 'Arctic People', ['sami', 'yakut', 'northern_folk'], null, T2({ government: 'monarchy' }), { defensePct: 15, goldPct: 10 }, 'Requires Monarchy.'),
  // ── Medieval realms (tier 3): one always-open fallback per people, entered from any of its empires ──
  N('high_kingdom', 'High Kingdom', 3, 'Mountain People', [], null, T3(), { defensePct: 15, stability: 10 }, 'Fallback: a mountain realm of castles.'),
  N('forest_realm', 'Forest Realm', 3, 'Woodland People', [], null, T3(), { woodPct: 20, stability: 10 }, 'Fallback: a kingdom of the great woods.'),
  N('plains_empire', 'Plains Empire', 3, 'Plains People', [], null, T3(), { foodPct: 15, manpowerPct: 10 }, 'Fallback: lords of the open land.'),
  N('maritime_republic', 'Maritime Republic', 3, 'Coastal People', [], null, T3(), { tradePct: 30, goldPct: 10 }, 'Fallback: merchant princes of the sea.'),
  N('sultanate_sands', 'Sultanate of the Sands', 3, 'Desert People', [], null, T3(), { tradePct: 25, stability: 5 }, 'Fallback: masters of the caravan roads.'),
  N('northern_realm', 'Northern Realm', 3, 'Arctic People', [], null, T3(), { manpowerPct: 15, defensePct: 15 }, 'Fallback: a realm of the long winters.'),
];
/* Tier-1 flavour requirements: the decision that leads a people toward each nation. */
const FLAVOUR = {
  picts: { laws: ['warrior_code'] }, hatti: { techs: ['the_wheel'] }, medes: { techs: ['horseback_riding'] },
  chavin: { laws: ['sacred_kingship'] }, zhangzhung: { laws: ['clan_assemblies'] }, damat: { techs: ['currency'] },
  germanic_tribes: { laws: ['warrior_code'] }, gauls: { laws: ['clan_assemblies'] }, slavs: { laws: ['land_grants'] },
  maya: { laws: ['sacred_kingship'], buildings: { library: 1 } }, kongo_forest: { buildings: { smithy: 1 } }, hopewell: { laws: ['open_markets'] },
  sumerians: { buildings: { library: 1 } }, egyptians: { laws: ['sacred_kingship'], buildings: { granary: 2 } }, vedic: { laws: ['temple_economy'] },
  shang: { buildings: { smithy: 1 }, techs: ['writing'] }, latins: { laws: ['clan_assemblies'] }, scythians: { laws: ['horse_culture'] },
  minoans: { buildings: { harbor: 1 } }, phoenicians: { laws: ['open_markets'] }, austronesians: { laws: ['sea_charter'] },
  jomon: { laws: ['clan_assemblies'] }, norse_seafarers: { laws: ['warrior_code'] },
  amorites: { laws: ['warrior_code'] }, kushites: { buildings: { smithy: 1 } }, garamantes: { techs: ['irrigation'] }, hohokam: { laws: ['land_grants'] },
  sami: { laws: ['clan_assemblies'] }, thule: { laws: ['sea_charter'] }, yakut: { laws: ['horse_culture'] },
};
for (const n of TRANSFORMATIONS) {
  const f = FLAVOUR[n.id];
  if (f) n.requires = { ...n.requires, techs: [...(n.requires.techs || []), ...(f.techs || [])], laws: [...(n.requires.laws || []), ...(f.laws || [])], buildings: { ...(n.requires.buildings || {}), ...(f.buildings || {}) } };
}
/* Fallback empires accept any tier-1 nation of the same people. */
for (const n of TRANSFORMATIONS) {
  if (n.tier === 2 && ['highland_kingdom','mountain_confederacy','woodland_kingdom','plains_kingdom','horse_lords','thalassocracy','caravan_kingdom','northern_confederation','ice_kingdom'].includes(n.id))
    n.from = TRANSFORMATIONS.filter(x => x.tier === 1 && x.people === n.people).map(x => x.id);
}
/* ── Gemini's roster (255 nations, master bundle) ─────────────────────────────
 * Tier by era: 0 Ancient cultures (a tribe's first identity), 1 Bronze, 2 Iron, 3 Medieval,
 * 4 Renaissance, 5–7 Industrial/Modern/Future.
 * Roster nations that are the same as a hand-made node merge into it. New nations open from any
 * nation of the previous tier of the same people; offshoots open only from their parent.
 * Location never gates a nation (CEO): the roster's evolution triggers are shown as history. */
const TIER_GATE = {
  0: { techs: [], minTerritories: 2 }, 1: { techs: ['bronze_working'], minTerritories: 3 }, 2: { techs: ['iron_working'], minTerritories: 6 },
  3: { techs: ['feudalism'], minTerritories: 10 }, 4: { techs: ['printing_press'], minTerritories: 14 }, 5: { techs: ['steam_power'], minTerritories: 18 }, 6: { techs: ['electronics'], minTerritories: 22 },
  7: { techs: ['space_flight'], minTerritories: 24 },
};
/* Future nations: the roster's trigger names a technology; map it onto ours (first match wins). */
const FUTURE_HINTS = [[/superconduct|dyson|fusion grid/i, 'fusion_power'], [/orbital shipyard|mass-driver|orbital solar|orbital fleet/i, 'orbital_mechanics'], [/fusion drive/i, 'fusion_drive'],
  [/quantum|neural|ai tech/i, 'neural_networks'], [/tether|elevator|automated industry/i, 'nanofabrication'], [/hydroponic|arcolog|sea-cit/i, 'arcologies'], [/deflector|shield/i, 'planetary_shield'],
  [/plasma/i, 'laser_weapons'], [/bio-harvest|bio-engineering/i, 'genetic_engineering'], [/antimatter/i, 'antimatter_power'], [/hyperspace/i, 'hyperspace_navigation'],
  [/mechs|cybernetic/i, 'war_walkers'], [/terraform/i, 'terraforming']];
const futureHint = (trigger) => FUTURE_HINTS.find(([re]) => re.test(trigger || ''))?.[1];
const ERA_TIER = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, modern: 6, future: 7 };
const ARCH = Object.fromEntries(Object.values(UNIT_ARCHETYPES).flat().map(a => [a.id, a.game ?? null]));
/** Resolve any roster uniqueUnit record into a balanced, gameplay-active stat profile. */
export function resolveUniqueUnit(raw) {
  if (!raw || !raw.name) return null;
  const archetype = raw.replaces_archetype || raw.archetype || null;
  const replaces = (raw.replaces && UNIT_BY_ID[raw.replaces]) ? raw.replaces : (ARCH[archetype] ?? null);
  const summary = raw.effect_summary || raw.summary || '';
  const txt = `${raw.name} ${summary}`;
  const isOff = /shock|charge|assault|frenzy|raid|ambush|blitz|volley|firepower|ramming|pierc|plasma|railgun|kinetic|lancer|strike|flank/i.test(txt);
  const isDef = /defen|phalanx|pike-wall|shield|fort|garrison|armor|armour|home|territorial|steady|attrition|stand|wall|hold|guard/i.test(txt);
  let attackPct = raw.attackPct ?? 15;
  let defensePct = raw.defensePct ?? 15;
  if (raw.attackPct == null && raw.defensePct == null) {
    if (isOff && !isDef) { attackPct = 20; defensePct = 10; }
    else if (isDef && !isOff) { attackPct = 10; defensePct = 22; }
    else { attackPct = 15; defensePct = 15; }
  }
  let terrain = raw.terrain ?? null;
  if (!terrain) {
    if (/snow|winter|arctic|tundra|polar|ice|frost|cold|boreal/i.test(txt)) terrain = 'arctic';
    else if (/mountain|highland|alpine|hill|altitude|crag|pass|thin air/i.test(txt)) terrain = 'mountains';
    else if (/forest|wood|taiga|jungle|grove|timber/i.test(txt)) terrain = 'woodland';
    else if (/desert|sand|dune|oasis|arid|camel/i.test(txt)) terrain = 'desert';
    else if (/steppe|plains|grassland|savanna|pampas|open/i.test(txt)) terrain = 'plains';
  }
  const terrainBonusPct = terrain ? (raw.terrainBonusPct ?? 15) : 0;
  const siegeBonusPct = raw.siegeBonusPct ?? (/siege|wall|fortress|bombard|culverin|trebuchet|breach|orbital fire/i.test(txt) ? 15 : 0);
  return { name: raw.name, archetype, replaces, attackPct, defensePct, terrain, terrainBonusPct, siegeBonusPct, summary };
}
const uniqueUnitOf = (r) => resolveUniqueUnit(r.uniqueUnit);
const rosterFields = (r) => ({ rosterId: r.rosterId, color: r.color, flag: r.flag, bundleGov: r.gov, faithId: r.faith, history: r.trigger, cultureGroup: r.cultureGroup, uniqueUnit: uniqueUnitOf(r), greatPeople: r.greatPeople });
/* Core Build 0.32 review: put each historical line with the people of its heartland, keep a line in one people so it
 * can be followed era to era, and spread the famous nations across the six peoples. Names are roster or node names. */
const PEOPLE_FIX = Object.fromEntries([
  // China: the Yellow River plain, one line from Yangshao to the People's Republic
  ...['Yangshao Forest-Farmers', 'Han Dynasty', 'Tang / Song Dynasty', 'Ming Dynasty', 'Socialist China (PRC Foundation)'].map(n => [n, 'Plains People']),
  // Rome → Italy, and Poland ("people of the fields"), stay on the plains
  ...['Kingdom of Italy (Risorgimento)', 'Republic of Poland', 'Vistula-Slavic Cyber-Commonwealth'].map(n => [n, 'Plains People']),
  // Russia grew from the forest Slavs (Kievan Rus, Novgorod); Germany from the Germanic woods, HRE and Prussia
  ...['Kievan Rus', 'Novgorod Republic', 'Tsardom of Russia', 'Russian Empire / Soviet Union', 'Russian Federation',
    'German Empire / German Reich', 'Federal Republic of Germany', 'Central European Machine-Union'].map(n => [n, 'Woodland People']),
  // England → Great Britain → United Kingdom: an island sea power
  ...['Kingdom of England', 'Great Britain', 'British Empire', 'United Kingdom'].map(n => [n, 'Coastal People']),
  // Scandinavia together in the north
  ...['Vikings', 'Swedish Empire', 'Industrial Kingdom of Sweden', 'Kingdom of Sweden (Nordic Welfare State)'].map(n => [n, 'Arctic People']),
  // the river-valley civilisations of the arid belt: Egypt, Mesopotamia, the Levant, India
  ...['Egyptians', 'New Kingdom of Egypt', 'Sumerians', 'Akkadian Empire', 'Hyksos Steppe-Lords', 'Vedic Clans', 'Magadha', 'Mughal Empire'].map(n => [n, 'Desert People']),
  // the Anatolian plateau (with the Hittites) and the hill forts of the Deccan
  ...['Sultanate of Rum / Seljuk', 'Ottoman Empire', 'Republic of Turkey', 'Anatolian Star-Portal Republic', 'Maratha Empire'].map(n => [n, 'Mountain People']),
  // Korea: a mountainous peninsula, one line with Goryeo, Joseon and the Korean Empire
  ...['Republic of Korea', 'Neo-Joseon Cyber-Republic'].map(n => [n, 'Mountain People']),
]);
/** Duplicates kept only so old saves still load: never offered as a new choice. */
const RETIRED = new Set(['babylon', 'Lusophone Atlantic Syndicate', 'Industrial Kingdom of Sweden',
  // generic placeholders, replaced by real nations of the same land and age (roster_additions.js)
  'Highland Clans', 'Highland Kingdom', 'Mountain Confederacy', 'High Kingdom', 'Plains Chiefdom', 'Horse Lords', 'Plains Kingdom', 'Plains Empire',
  'Forest Confederacy', 'Woodland Kingdom', 'Forest Realm', 'Caravan Tribes', 'Caravan Kingdom', 'Sultanate of the Sands', 'Northern Folk',
  'Northern Confederation', 'Kingdom of the North', 'Northern Realm', 'Thalassocracy', 'Maritime Republic']);
const RENAME = { NAT_MODERN_205: 'Australia' };
const MOVED = new Set();
for (const n of TRANSFORMATIONS) if (PEOPLE_FIX[n.name] && PEOPLE_FIX[n.name] !== n.people) { n.people = PEOPLE_FIX[n.name]; MOVED.add(n.id); }
const byName = new Map(ROSTER.map(r => [r.name, r]));
for (const r of ROSTER) {
  if (r.mergeInto) { const n = TRANSFORMATIONS.find(x => x.id === r.mergeInto); if (n) Object.assign(n, rosterFields(r), { rosterName: r.name }); continue; }
  const tier = r.tier;
  const gate = TIER_GATE[tier];
  const uu = uniqueUnitOf(r);
  const uuTech = uu?.replaces ? UNIT_BY_ID[uu.replaces]?.requires : null;
  const hint = tier === 7 ? futureHint(r.trigger) : null;
  const techs = [...(gate?.techs ?? []), ...(hint ? [hint] : []), ...(uuTech && TECH_BY_ID[uuTech] && ERA_TIER[TECH_BY_ID[uuTech].era] <= tier ? [uuTech] : [])];
  const effects = tier === 0 ? { stability: 3 } : tier <= 2 ? { stability: 5 } : { stability: 5, goldPct: 5 };
  const text = `${r.cultureGroup}.${uu ? ` Unique unit: ${uu.name}${uu.replaces ? ` (replaces ${UNIT_BY_ID[uu.replaces]?.name})` : ''} — ${uu.summary}.` : ''}${uuTech && techs.includes(uuTech) ? ` Requires ${TECH_BY_ID[uuTech].name}.` : ''}${hint ? ` Requires ${TECH_BY_ID[hint].name}.` : ''}`;
  if (PEOPLE_FIX[r.name] && PEOPLE_FIX[r.name] !== r.people) MOVED.add(r.id);
  TRANSFORMATIONS.push({ id: r.id, name: RENAME[r.rosterId] ?? r.name, tier, people: PEOPLE_FIX[r.name] ?? r.people, from: tier <= 1 ? ['root'] : [], cultures: null,
    requires: gate ? { techs: [...new Set(techs)], minTerritories: gate.minTerritories } : {}, effects, text, cost: { influence: tier === 0 ? 10 : tier === 1 ? 20 : 40 },
    ...(tier >= 8 ? { locked: true } : {}), ...(tier === 0 ? { ancientCulture: true } : {}), ...rosterFields(r), offshootOfName: r.offshootOf });
}/* open branching: a roster nation follows any nation of the previous tier of its people; offshoots follow their parent */
const idOfName = (name) => { const r = byName.get(name); return r ? (r.mergeInto ?? r.id) : null; };
for (const n of TRANSFORMATIONS) {
  if (n.offshootOfName) { const p = idOfName(n.offshootOfName); const parent = TRANSFORMATIONS.find(x => x.id === p); if (parent) { n.from = [p, ...TRANSFORMATIONS.filter(x => x.from?.includes(p) && x.tier > parent.tier && x.tier <= n.tier && !x.offshootOfName).map(x => x.id)]; n.people = parent.people; n.offshoot = true; } continue; }
  if (n.rosterId && !n.from.length) n.from = TRANSFORMATIONS.filter(x => x.tier === n.tier - 1 && x.people === n.people && x.tier > 0).map(x => x.id);
}
/* A hand-made node moved to another people also follows that people's nations of the previous tier. */
for (const n of TRANSFORMATIONS) if (MOVED.has(n.id) && n.tier > 1 && !n.offshoot) n.from = [...new Set([...n.from, ...TRANSFORMATIONS.filter(x => x.tier === n.tier - 1 && x.people === n.people).map(x => x.id)])];
/* the Akkadians lead on to Babylon (the roster's Old Babylonian Kingdom; the duplicate hand-made Babylon is retired) */
{ const obk = TRANSFORMATIONS.find(x => x.rosterName === 'Babylon (Old Babylonian)'); if (obk && !obk.from.includes('akkadian')) obk.from.push(...TRANSFORMATIONS.filter(x => x.name === 'Akkadian Empire').map(x => x.id)); }
for (const n of TRANSFORMATIONS) if (RETIRED.has(n.id) || RETIRED.has(n.name) || RETIRED.has(n.rosterName)) n.retired = true;
/* national abilities (nation_bonuses.js): one named, historical ability per nation, scaled to its era's budget */
for (const n of TRANSFORMATIONS) {
  const a = abilityFor(n.name, n.people, n.tier);
  const needs = (n.text || '').match(/(Requires[^.]*\.|[Nn]eeds \d+ territories\.?)/g) || [];
  n.lore = n.text; n.ability = a.name; n.abilityKey = a.key; n.effects = a.effects;
  if (!n.history && n.lore) { const h = n.lore.replace(/(Requires[^.]*\.|[Nn]eeds \d+ territories\.?|Fallback:\s*)/g, '').trim(); if (h) n.history = h; }
  n.text = `${a.name}: ${a.why}${needs.length ? ' ' + needs.join(' ') : ''}`;
}
/* Medieval fallbacks accept any tier-2 empire of the same people. */
for (const n of TRANSFORMATIONS) if (n.tier === 3 && !n.from.length) n.from = TRANSFORMATIONS.filter(x => x.tier === 2 && x.people === n.people).map(x => x.id);
export const TRANSFORMATION_BY_ID = Object.fromEntries(TRANSFORMATIONS.map(t => [t.id, t]));
/** Colonial offshoots name chartered colonial nations (New Spain, Thirteen Colonies, Gran Colombia…). */
export const COLONIAL_NAMES = TRANSFORMATIONS.filter(n => n.offshoot && /colon|new spain|viceroyalty|gran colombia/i.test(n.name + ' ' + (n.history || ''))).map(n => ({ parent: n.from[0], name: n.name }));

/** Generic AI empire step: AI nations in the Iron Age with 10+ territories may proclaim an empire. */
export const AI_EMPIRE = { id: 'ai_empire', tier: 2, requires: { techs: ['iron_working'], minTerritories: 12 }, effects: { attackPct: 5, stability: 5 }, cost: { influence: 30 } };

```

---

## FILE 13/14 — `src/data/units_expanded.js`

```js
/**
 * Honor of Empires — Build 1.6 Vast Unit Catalog (230+ additional era-authentic units).
 * Brings the global recruitable roster to 316+ distinct unit types across all 8 eras and 8 branches,
 * plus 255 nation-specific unique unit overlays, organized with simple branch/era filters and 1-tap templates.
 */

export const UNIT_BRANCHES = [
  { id: 'all', name: 'All', icon: '⚔' },
  { id: 'infantry', name: 'Infantry', icon: '🛡' },
  { id: 'ranged', name: 'Ranged', icon: '➶' },
  { id: 'cavalry', name: 'Cav & Armor', icon: '♞' },
  { id: 'artillery', name: 'Siege & Art', icon: '✸' },
  { id: 'support', name: 'Support', icon: '✚' },
  { id: 'naval', name: 'Naval', icon: '⚓' },
  { id: 'air', name: 'Air & Space', icon: '✈' },
  { id: 'special', name: 'Elite', icon: '★' },
];

export function branchOfUnit(u) {
  if (!u) return 'infantry';
  if (u.branch) return u.branch;
  if (u.naval) return 'naval';
  if (u.air || u.role === 'gunship') return 'air';
  if (u.elite || u.special) return 'special';
  if (u.role === 'support' || u.role === 'aa') return 'support';
  if (u.role === 'siege' || u.role === 'art') return 'artillery';
  if (u.role === 'cav' || u.role === 'lightcav' || u.role === 'elephant' || u.role === 'armor' || u.mounted) return 'cavalry';
  if (u.role === 'ranged' || u.role === 'at' || u.ranged) return 'ranged';
  return 'infantry';
}

export const ARMY_TEMPLATES = [
  {
    id: 'balanced',
    name: 'Balanced Corps',
    icon: '⚖',
    desc: '2 Infantry · 1 Ranged · 1 Cav/Armor · 1 Support',
    slots: ['infantry', 'infantry', 'ranged', 'cavalry', 'support'],
  },
  {
    id: 'siege_corps',
    name: 'Siege & Assault',
    icon: '⛫',
    desc: '2 Infantry · 2 Siege/Artillery · 1 Support',
    slots: ['infantry', 'infantry', 'artillery', 'artillery', 'support'],
  },
  {
    id: 'fast_strike',
    name: 'Fast Strike / Blitz',
    icon: '⚡',
    desc: '3 Cav/Armor · 1 Elite/Ranged · 1 Support',
    slots: ['cavalry', 'cavalry', 'cavalry', 'special', 'support'],
  },
  {
    id: 'garrison',
    name: 'Fortress Garrison',
    icon: '⛨',
    desc: '2 Infantry · 2 Ranged · 1 Artillery/Support',
    slots: ['infantry', 'infantry', 'ranged', 'ranged', 'artillery'],
  },
];

const EU = (id, name, era, requires, role, attack, defense, speed, cost, extra = {}) => ({
  id,
  name,
  era,
  requires,
  role,
  attack,
  defense,
  speed,
  cost,
  manpower: extra.manpower ?? 0.5,
  years: extra.years ?? (era === 'ancient' ? 9 : era === 'bronze' ? 8 : era === 'iron' ? 5 : era === 'medieval' ? 4 : era === 'renaissance' ? 3 : 2),
  upkeep: extra.upkeep ?? { gold: Math.max(0.15, Math.round((cost.gold || 15) / 85 * 100) / 100), food: extra.naval || extra.air ? 0 : 0.15 },
  upgradesTo: extra.upgradesTo ?? null,
  ...extra,
});

export const EXPANDED_UNITS = [
  // ===================== ANCIENT ERA (26 new units) =====================
  EU('clubmen', 'Clubmen', 'ancient', null, 'inf', 2, 2, 1, { gold: 10, wood: 5 }, { men: 500, text: 'Cheap, fierce tribal foot armed with hardwood maces.' }),
  EU('slingers', 'Slingers', 'ancient', 'stone_tools', 'ranged', 3, 2, 1, { gold: 14, stone: 4 }, { ranged: true, men: 500, text: 'Volleys of lead and river-stone from afar.' }),
  EU('javelinmen', 'Javelin Skirmishers', 'ancient', 'hunting', 'ranged', 4, 2, 1, { gold: 18, wood: 8 }, { ranged: true, men: 500, text: 'Short-range throwing spears that soften charging lines.' }),
  EU('bone_spears', 'Bone-Spear Levy', 'ancient', 'spear_craft', 'spear', 3, 4, 1, { gold: 18, wood: 8 }, { antiMounted: true, men: 500, text: 'Early thrusting spears to hold off raiders.' }),
  EU('stone_axe_raiders', 'Stone-Axe Raiders', 'ancient', 'flint_knapping', 'inf', 4, 2, 1, { gold: 20, stone: 6 }, { men: 500, text: 'Aggressive flint-axe shock band.' }),
  EU('hide_shield_line', 'Hide-Shield Line', 'ancient', 'hide_shields', 'inf', 2, 5, 1, { gold: 20, wood: 6 }, { men: 500, text: 'Stout rawhide shields built to absorb arrows.' }),
  EU('hill_tribesmen', 'Hill Tribesmen', 'ancient', 'tribal_warfare', 'inf', 4, 4, 1, { gold: 24, wood: 6 }, { rough: true, men: 500, text: 'Highland skirmishers deadly in mountains and forests.' }),
  EU('war_band_champions', 'War-Band Champions', 'ancient', 'war_bands', 'inf', 5, 4, 1, { gold: 32, wood: 8 }, { elite: true, men: 400, text: 'Chosen tribal veterans who lead every charge.' }),
  EU('copper_axemen', 'Copper Axemen', 'ancient', 'copper_working', 'inf', 5, 3, 1, { gold: 28, stone: 6 }, { men: 500, text: 'Early smelted copper blades that bite through hide.' }),
  EU('fire_hardened_spears', 'Fire-Hardened Spearmen', 'ancient', 'fire_hardening', 'spear', 4, 4, 1, { gold: 22, wood: 10 }, { antiMounted: true, men: 500, text: 'Charred hardwood pikes braced against early riders.' }),
  EU('hunter_trackers', 'Hunter-Trackers', 'ancient', 'foraging_lore', 'ranged', 3, 3, 2, { gold: 22, wood: 10 }, { ranged: true, rough: true, men: 400, text: 'Swift woodland scouts and ambush archers.' }),
  EU('obsidian_warriors', 'Obsidian Warriors', 'ancient', 'flint_knapping', 'inf', 5, 2, 1, { gold: 28, stone: 10 }, { elite: true, men: 400, text: 'Razor-sharp volcanic glass macuahuitl shock infantry.' }),
  EU('blowgun_ambushers', 'Blowgun Ambushers', 'ancient', 'hunting', 'ranged', 4, 2, 1, { gold: 22, wood: 10 }, { ranged: true, rough: true, men: 350, text: 'Silent forest skirmishers with poisoned darts.' }),
  EU('war_hounds', 'War-Hound Handlers', 'ancient', 'animal_husbandry', 'cav', 4, 1, 2, { gold: 22, food: 10 }, { men: 300, text: 'Fierce hunting hounds loosed to break skirmishers.' }),
  EU('steppe_outriders', 'Steppe Outriders', 'ancient', 'horseback_riding', 'lightcav', 4, 2, 2, { gold: 32, wood: 8 }, { mounted: true, ranged: true, men: 400, text: 'Bareback riders loosing arrows on the flank.' }),
  EU('camel_scouts', 'Camel Scouts', 'ancient', 'animal_husbandry', 'cav', 4, 3, 2, { gold: 30, food: 8 }, { mounted: true, men: 400, text: 'Desert-hardened mounts that unsettle enemy horses.' }),
  EU('shaman_warband', 'Totem War-Chanters', 'ancient', 'totems', 'support', 1, 2, 1, { gold: 26, wood: 6 }, { men: 300, support: { attackPct: 8 }, cover: 5, text: 'Ritual drums and war-banners: +8% army attack.' }),
  EU('tribal_healers', 'Herbal Healers', 'ancient', 'burial_rites', 'support', 0, 1, 1, { gold: 24, food: 8 }, { men: 250, support: { casualtyPct: -12 }, cover: 5, text: 'Early poultices and bone-setters: −12% battle losses.' }),
  EU('dugout_raiders', 'Dugout War-Canoes', 'ancient', 'dugout_canoes', 'naval', 2, 1, 2, { gold: 18, wood: 20 }, { naval: true, manpower: 0.2, men: 200, text: 'Coastal war canoes for early raiding and crossings.' }),
  EU('reed_flotilla', 'Reed-Boat Flotilla', 'ancient', 'reed_boats', 'naval', 2, 2, 2, { gold: 20, wood: 22 }, { naval: true, manpower: 0.2, men: 250, text: 'Light river and coastal craft lashed from reeds.' }),
  EU('raft_transports', 'War-Raft Flotilla', 'ancient', 'raft_navigation', 'naval', 2, 3, 2, { gold: 24, wood: 26 }, { naval: true, manpower: 0.2, men: 300, text: 'Sturdy timber rafts carrying raiding bands along coasts.' }),
  EU('peltast_novices', 'Wicker-Shield Skirmishers', 'ancient', 'weaving', 'ranged', 3, 3, 1, { gold: 18, wood: 8 }, { ranged: true, men: 500, text: 'Light wicker shields and bundles of darts.' }),
  EU('sling_guard', 'Militia Sling-Guard', 'ancient', 'masonry', 'ranged', 2, 4, 1, { gold: 16, stone: 6 }, { ranged: true, men: 500, text: 'Defensive stone-slingers guarding early towns.' }),
  EU('clan_guard', 'Elders’ Oathguard', 'ancient', 'elders_council', 'inf', 4, 5, 1, { gold: 30, wood: 8 }, { elite: true, men: 400, text: 'Sworn protectors of the clan elders.' }),
  EU('fire_archers', 'Fire-Arrow Archers', 'ancient', 'archery', 'ranged', 4, 3, 1, { gold: 26, wood: 16 }, { ranged: true, siege: 1.5, men: 500, text: 'Pitch-soaked arrows that burn palisades and roofs.' }),
  EU('log_ram_crew', 'Log-Ram Crew', 'ancient', 'masonry', 'siege', 2, 2, 1, { gold: 28, wood: 24 }, { siege: 2, men: 400, text: 'Timber battering log to smash wooden gates.' }),

  // ===================== BRONZE AGE (28 new units) =====================
  EU('bronze_axemen', 'Bronze Axemen', 'bronze', 'bronze_casting', 'inf', 6, 4, 1, { gold: 34, wood: 8 }, { men: 500, text: 'Socketed bronze battle-axes built to split shields.' }),
  EU('khopesh_swordsmen', 'Khopesh Swordsmen', 'bronze', 'bronze_casting', 'inf', 7, 4, 1, { gold: 40, stone: 6 }, { men: 500, text: 'Sickle-bladed infantry hooking enemy shields aside.' }),
  EU('bronze_shield_guard', 'Bronze-Shield Guard', 'bronze', 'bronze_shields', 'inf', 5, 7, 1, { gold: 42, stone: 8 }, { elite: true, men: 500, text: 'Gleaming bronze-faced shields forming an iron-willed wall.' }),
  EU('phalanx_pikemen', 'Bronze Phalanx', 'bronze', 'phalanx_drill', 'spear', 6, 9, 1, { gold: 46, wood: 12 }, { antiMounted: true, men: 500, text: 'Deep-ranked spearmen drilled to advance in lockstep.' }),
  EU('medjay_archers', 'Nubian & Medjay Bowmen', 'bronze', 'composite_bow', 'ranged', 6, 5, 1, { gold: 38, wood: 18 }, { ranged: true, elite: true, men: 500, text: 'Famed desert marksmen with lethal bow draw.' }),
  EU('assyrian_foot_archers', 'Shielded Foot Archers', 'bronze', 'bronze_armour', 'ranged', 5, 6, 1, { gold: 38, wood: 16 }, { ranged: true, men: 500, text: 'Archers paired with tall pavise shield-bearers.' }),
  EU('heavy_chariots', 'Heavy Four-Horse Chariots', 'bronze', 'chariotry', 'cav', 9, 5, 2, { gold: 64, wood: 24 }, { mounted: true, men: 400, text: 'Armoured shock chariots smashing infantry formations.' }),
  EU('chariot_archers', 'Chariot Archers', 'bronze', 'composite_bow', 'lightcav', 7, 4, 2, { gold: 58, wood: 22 }, { mounted: true, ranged: true, men: 400, text: 'Mobile bow platforms circling slow foot.' }),
  EU('scythed_chariots', 'Scythed Chariots', 'bronze', 'bronze_casting', 'cav', 10, 2, 2, { gold: 66, wood: 22 }, { mounted: true, elite: true, men: 350, text: 'Axle-mounted bronze blades terrorising tight ranks.' }),
  EU('royal_chariot_guard', 'Royal Chariot Guard', 'bronze', 'divine_kingship', 'cav', 10, 6, 2, { gold: 78, wood: 24 }, { mounted: true, elite: true, men: 400, text: 'Noble charioteers clad in bronze scale.' }),
  EU('bronze_skirmishers', 'Bronze-Tipped Javelinmen', 'bronze', 'bronze_working', 'ranged', 5, 3, 1, { gold: 28, wood: 12 }, { ranged: true, men: 500, text: 'Heavy bronze javelins that pierce shields.' }),
  EU('mountain_slingers', 'Highland Slingers', 'bronze', 'terrace_farming', 'ranged', 5, 4, 1, { gold: 30, stone: 10 }, { ranged: true, rough: true, men: 500, text: 'Lead-bullet slingers deadly on broken ground.' }),
  EU('sea_peoples_raiders', 'Coastal Marine Raiders', 'bronze', 'coastal_pilots', 'inf', 7, 4, 1, { gold: 44, wood: 12 }, { elite: true, men: 500, text: 'Seaborne shock warriors wielding round shields and long swords.' }),
  EU('bronze_armoured_foot', 'Scale-Armour Infantry', 'bronze', 'bronze_armour', 'inf', 6, 7, 1, { gold: 48, stone: 10 }, { men: 500, text: 'Heavy infantry in overlapping bronze lamellae.' }),
  EU('camel_lancers_b', 'Desert Camel Lancers', 'bronze', 'caravans', 'cav', 6, 5, 2, { gold: 46, food: 12 }, { mounted: true, men: 450, text: 'Caravan-escort riders built for arid campaigns.' }),
  EU('battering_ram', 'Covered Battering Ram', 'bronze', 'construction', 'siege', 3, 4, 1, { gold: 44, wood: 32 }, { siege: 3.5, men: 400, text: 'Hide-roofed wheeled ram that shatters wooden gates.' }),
  EU('bronze_sapper', 'Wall-Sappers', 'bronze', 'brick_kilns', 'support', 1, 2, 1, { gold: 40, wood: 20 }, { men: 350, support: { siegePct: 25 }, cover: 6, text: 'Tunnelers and ram-crews: +25% siege speed.' }),
  EU('ox_supply_train', 'Ox-Cart Supply Train', 'bronze', 'the_wheel', 'support', 0, 2, 1, { gold: 36, wood: 22 }, { men: 350, support: { defensePct: 6, casualtyPct: -8 }, cover: 6, text: 'Wheeled ration wagons sustaining Bronze Age campaigns.' }),
  EU('temple_war_priests', 'Temple Banner-Priests', 'bronze', 'temple_rites', 'support', 1, 3, 1, { gold: 42, stone: 8 }, { men: 300, support: { attackPct: 10, defensePct: 5 }, cover: 6, text: 'Sacred standards rallying the host: +10% atk, +5% def.' }),
  EU('bireme', 'Bireme Warship', 'bronze', 'naval_rams', 'naval', 5, 4, 3, { gold: 48, wood: 46 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 300, text: 'Two-banked oarship fitted with a cast bronze ram.' }),
  EU('fire_rafts', 'Pitch Fire-Ships', 'bronze', 'sailing', 'naval', 6, 1, 3, { gold: 34, wood: 36 }, { naval: true, needsHarbor: true, manpower: 0.15, men: 150, text: 'Expendable burning hulks that devastate enemy fleets.' }),
  EU('merchant_escort', 'Armed Trade Galley', 'bronze', 'tin_trade', 'naval', 4, 5, 3, { gold: 42, wood: 40 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 250, text: 'Sturdy escort galley protecting coastal sea lanes.' }),
  EU('bronze_cavalry', 'Bronze Light Horse', 'bronze', 'the_wheel', 'cav', 6, 3, 2, { gold: 48, wood: 8 }, { mounted: true, men: 450, text: 'Early armoured outriders scouting ahead of chariots.' }),
  EU('city_watch_b', 'Citadel Spearmen', 'bronze', 'code_of_laws', 'spear', 4, 7, 1, { gold: 34, wood: 10 }, { antiMounted: true, men: 500, text: 'Disciplined law-enforcing garrison foot.' }),
  EU('desert_archers', 'Caravan Bowmen', 'bronze', 'caravans', 'ranged', 5, 4, 1, { gold: 32, wood: 14 }, { ranged: true, men: 500, text: 'Mobile archers guarding trade routes.' }),
  EU('siege_ladders', 'Assault Ladder Corps', 'bronze', 'timber_framing', 'siege', 4, 2, 1, { gold: 38, wood: 26 }, { siege: 2.5, men: 450, text: 'Escalading assault teams scaling early ramparts.' }),
  EU('royal_guard_b', 'King’s Shield-Bearers', 'bronze', 'divine_kingship', 'inf', 7, 7, 1, { gold: 56, stone: 10 }, { elite: true, men: 450, text: 'Palace bodyguard clad in burnished bronze.' }),
  EU('celestial_navigators', 'Long-Range Pentekonter', 'bronze', 'celestial_navigation', 'naval', 4, 4, 4, { gold: 50, wood: 48 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 300, text: 'Fifty-oared explorer vessel with extended coastal reach.' }),

  // ===================== IRON AGE (32 new units) =====================
  EU('hastati', 'Frontline Hastati', 'iron', 'iron_swords', 'inf', 8, 6, 1, { gold: 50, stone: 8 }, { men: 600, text: 'Agile iron-armed youth with throwing pila and gladius.' }),
  EU('principes', 'Heavy Principes', 'iron', 'scale_armour', 'inf', 9, 8, 1, { gold: 58, stone: 12 }, { men: 600, text: 'Prime seasoned infantry in mail and iron helm.' }),
  EU('triarii', 'Veteran Triarii', 'iron', 'camp_discipline', 'spear', 8, 11, 1, { gold: 66, stone: 12 }, { antiMounted: true, elite: true, men: 500, text: 'Unbreakable spear veterans held as the last line.' }),
  EU('praetorian_guard', 'Imperial Praetorians', 'iron', 'professional_soldiers', 'inf', 12, 11, 1, { gold: 88, stone: 16 }, { elite: true, men: 500, text: 'Elite imperial cohorts of unmatched discipline.' }),
  EU('peltasts', 'Iron-Age Peltasts', 'iron', 'iron_working', 'ranged', 7, 5, 1, { gold: 44, wood: 14 }, { ranged: true, men: 600, text: 'Mobile javelinmen who punish heavy phalanxes.' }),
  EU('cretan_archers', 'Cretan Veteran Archers', 'iron', 'iron_forges', 'ranged', 9, 6, 1, { gold: 58, wood: 20 }, { ranged: true, elite: true, men: 500, text: 'Renowned mercenary bowmen with deadly accuracy.' }),
  EU('balearic_slingers', 'Balearic Slingers', 'iron', 'trade_networks', 'ranged', 8, 5, 1, { gold: 52, stone: 12 }, { ranged: true, elite: true, men: 500, text: 'Armour-cracking lead sling bullets at extreme range.' }),
  EU('sarissa_phalanx', 'Sarissa Pikemen', 'iron', 'fortification', 'spear', 8, 11, 1, { gold: 56, wood: 18 }, { antiMounted: true, men: 600, text: 'Eighteen-foot Macedonian pikes impenetrable from the front.' }),
  EU('celtic_berserkers', 'Oathsworn Berserkers', 'iron', 'iron_swords', 'inf', 11, 5, 1, { gold: 58, wood: 10 }, { elite: true, rough: true, men: 500, text: 'Frenzied shock warriors who shatter wavering lines.' }),
  EU('falxmen', 'Two-Handed Falxmen', 'iron', 'bloomery', 'inf', 11, 6, 1, { gold: 60, stone: 10 }, { men: 500, text: 'Curved iron blades that cleave straight through shields and helms.' }),
  EU('immortals', 'Royal Immortals', 'iron', 'statecraft', 'inf', 10, 9, 1, { gold: 74, stone: 12 }, { ranged: true, elite: true, men: 600, text: 'Hybrid bow-and-spear imperial guard.' }),
  EU('sacred_band', 'Sacred Band Hoplites', 'iron', 'philosophy', 'spear', 10, 11, 1, { gold: 76, stone: 14 }, { antiMounted: true, elite: true, men: 500, text: 'Sworn citizen-soldiers who never yield ground.' }),
  EU('companion_cav', 'Companion Cavalry', 'iron', 'mounted_shock', 'cav', 12, 7, 2, { gold: 86, stone: 10 }, { mounted: true, elite: true, men: 450, text: 'Wedge-formation shock lancers breaking flanks.' }),
  EU('cataphracts', 'Armoured Cataphracts', 'iron', 'scale_armour', 'cav', 12, 9, 2, { gold: 96, stone: 16 }, { mounted: true, elite: true, men: 450, text: 'Horse and rider sheathed head-to-hoof in iron scale.' }),
  EU('numidian_cav', 'Numidian Light Horse', 'iron', 'cavalry_tactics', 'lightcav', 8, 5, 2, { gold: 64, wood: 10 }, { mounted: true, ranged: true, men: 500, text: 'Lightning javelin cavalry that harasses heavy troops.' }),
  EU('sarmatian_lancers', 'Steppe Lancers', 'iron', 'mounted_shock', 'cav', 11, 5, 2, { gold: 76, wood: 10 }, { mounted: true, men: 500, text: 'Long kontos lances built for devastating charges.' }),
  EU('armoured_elephants', 'Armoured War Elephants', 'iron', 'war_elephants', 'elephant', 15, 11, 1, { gold: 145, food: 45, stone: 12 }, { mounted: true, elite: true, men: 300, text: 'Tower-bearing war beasts clad in iron barding.' }),
  EU('ballista', 'Field Ballista Battery', 'iron', 'siege_craft', 'art', 8, 3, 1, { gold: 68, wood: 34 }, { siege: 3.5, men: 400, support: { attackPct: 8 }, cover: 6, text: 'Torsion bolt-throwers skewering heavy infantry and towers.' }),
  EU('onager', 'Heavy Onager Battery', 'iron', 'engineering', 'siege', 6, 2, 1, { gold: 72, wood: 42 }, { siege: 5.5, men: 400, text: 'Flaming stone-throwers reducing stone walls to rubble.' }),
  EU('siege_tower', 'Armoured Siege Tower', 'iron', 'siege_towers', 'siege', 5, 6, 1, { gold: 78, wood: 48 }, { siege: 6, men: 500, text: 'Mobile timber belfry letting infantry storm ramparts directly.' }),
  EU('quinquereme', 'Quinquereme Flagship', 'iron', 'war_galleys', 'naval', 8, 7, 3, { gold: 76, wood: 64 }, { naval: true, needsHarbor: true, manpower: 0.35, men: 450, text: 'Massive five-banked battleship with boarding bridges.' }),
  EU('liburnian', 'Liburnian Raider', 'iron', 'naval_tactics', 'naval', 6, 4, 4, { gold: 52, wood: 44 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 250, text: 'Fast twin-banked patrol galley hunting pirates and transports.' }),
  EU('fire_pot_galley', 'Fire-Pot Galley', 'iron', 'sea_lanes', 'naval', 7, 4, 3, { gold: 60, wood: 50 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 300, text: 'Warship equipped with burning pitch cauldrons.' }),
  EU('cohort_medics', 'Cohort Field Medics', 'iron', 'herbalism', 'support', 1, 2, 1, { gold: 52, food: 10 }, { men: 350, support: { casualtyPct: -18 }, cover: 7, text: 'Trained military surgeons: −18% army casualties.' }),
  EU('war_horn_signalers', 'Standard & Horn Corps', 'iron', 'camp_discipline', 'support', 2, 3, 1, { gold: 54, wood: 10 }, { men: 350, support: { attackPct: 10, defensePct: 8 }, cover: 7, text: 'Cornicen signalers keeping cohorts coordinated: +10% atk, +8% def.' }),
  EU('pioneer_fortifiers', 'Camp Pioneers', 'iron', 'military_logistics', 'support', 2, 5, 1, { gold: 58, wood: 24 }, { men: 400, support: { defensePct: 15, siegePct: 15 }, cover: 7, text: 'Ditch-and-palisade marching camps: +15% def, +15% siege.' }),
  EU('camel_cataphracts', 'Desert Cataphracts', 'iron', 'scale_armour', 'cav', 11, 9, 2, { gold: 90, food: 18 }, { mounted: true, men: 450, text: 'Armoured camel lancers terrorising horse cavalry.' }),
  EU('iron_auxiliaries', 'Auxiliary Infantry', 'iron', 'civil_service', 'inf', 8, 7, 1, { gold: 46, wood: 10 }, { men: 600, text: 'Provincial regulars backing up the main legions.' }),
  EU('auxiliary_cav', 'Auxiliary Cavalry', 'iron', 'civil_service', 'cav', 8, 5, 2, { gold: 60, wood: 8 }, { mounted: true, men: 500, text: 'Versatile provincial horse for flanking and pursuit.' }),
  EU('scorpion_crew', 'Scorpion Artillery', 'iron', 'military_engineering', 'art', 7, 3, 1, { gold: 58, wood: 26 }, { siege: 2, men: 350, support: { defensePct: 10 }, cover: 6, text: 'Precision sniper-ballistae pinning enemy charges.' }),
  EU('scout_outriders_i', 'Mounted Scouts', 'iron', 'road_courts', 'lightcav', 6, 4, 3, { gold: 52, wood: 8 }, { mounted: true, men: 350, text: 'Fast reconnaissance horse sweeping ahead of the army.' }),
  EU('gladiator_legion', 'Veteran Gladiators', 'iron', 'drama', 'inf', 11, 7, 1, { gold: 70, stone: 8 }, { elite: true, men: 400, text: 'Fearless arena fighters pressed into shock combat.' }),

  // ===================== MEDIEVAL ERA (34 new units) =====================
  EU('billmen', 'Billmen', 'medieval', 'feudalism', 'spear', 10, 11, 1, { gold: 54, wood: 14 }, { antiMounted: true, men: 750, text: 'Hooked polearms that unhorse knights and pierce plate.' }),
  EU('halberdiers', 'Halberdiers', 'medieval', 'pike_drill', 'spear', 12, 12, 1, { gold: 64, wood: 16, stone: 8 }, { antiMounted: true, men: 750, text: 'Versatile axe-and-pike formations stopping cavalry cold.' }),
  EU('huscarls', 'Armoured Huscarls', 'medieval', 'feudalism', 'inf', 13, 11, 1, { gold: 72, stone: 12 }, { elite: true, men: 600, text: 'Two-handed Dane-axe household retainers.' }),
  EU('varangian_guard', 'Varangian Guard', 'medieval', 'plate_armour', 'inf', 15, 13, 1, { gold: 96, stone: 18 }, { elite: true, men: 600, text: 'Imperial axe-guard feared from the Baltic to Byzantium.' }),
  EU('zweihanders', 'Greatsword Landsknechts', 'medieval', 'plate_armour', 'inf', 15, 10, 1, { gold: 84, stone: 14 }, { elite: true, men: 650, text: 'Two-handed greatswordsmen built to hack through pike squares.' }),
  EU('genoese_crossbows', 'Pavise Crossbowmen', 'medieval', 'crossbows', 'ranged', 9, 12, 1, { gold: 66, wood: 24 }, { ranged: true, elite: true, men: 650, text: 'Armour-piercing bolts fired from behind tall body shields.' }),
  EU('yeoman_archers', 'Yeoman Longbowmen', 'medieval', 'longbow_drill', 'ranged', 13, 8, 1, { gold: 68, wood: 26 }, { ranged: true, elite: true, men: 650, text: 'Trained from boyhood to loose twelve bodkin arrows a minute.' }),
  EU('mounted_crossbows', 'Mounted Crossbowmen', 'medieval', 'stirrups', 'lightcav', 11, 8, 2, { gold: 82, wood: 18 }, { mounted: true, ranged: true, men: 500, text: 'Fast skirmishers peppering heavy knights with steel bolts.' }),
  EU('sergeant_horse', 'Mounted Sergeants', 'medieval', 'stirrups', 'cav', 11, 7, 2, { gold: 76, wood: 10 }, { mounted: true, men: 600, text: 'Reliable medium cavalry forming the bulk of feudal horse.' }),
  EU('demi_lancers', 'Demi-Lancers', 'medieval', 'heraldry', 'cav', 13, 9, 2, { gold: 90, stone: 10 }, { mounted: true, men: 550, text: 'Three-quarter plate lancers balancing speed and shock.' }),
  EU('teutonic_knights', 'Military Order Knights', 'medieval', 'crusader_orders', 'cav', 17, 11, 2, { gold: 125, stone: 18 }, { mounted: true, elite: true, men: 500, text: 'Zealous monastic heavy cavalry in full plate harness.' }),
  EU('gothic_knights', 'Full-Plate Gothic Knights', 'medieval', 'plate_harness', 'cav', 18, 12, 2, { gold: 135, stone: 20 }, { mounted: true, elite: true, men: 500, text: 'Pinnacle of medieval heavy horse: near-impervious to arrows.' }),
  EU('mamluk_cav', 'Mamluk Royal Horse', 'medieval', 'chivalry', 'lightcav', 14, 10, 2, { gold: 110, wood: 14 }, { mounted: true, ranged: true, elite: true, men: 550, text: 'Master horse-archers who also charge with lance and sabre.' }),
  EU('steppe_heavy_ha', 'Armoured Steppe Horse Archers', 'medieval', 'stirrups', 'lightcav', 13, 8, 2, { gold: 96, wood: 16 }, { mounted: true, ranged: true, men: 550, text: 'Lamellar-armoured nomads shattering armies with feigned retreats.' }),
  EU('camel_archers_m', 'Desert Camel Archers', 'medieval', 'trade_fairs', 'lightcav', 11, 8, 2, { gold: 84, food: 16 }, { mounted: true, ranged: true, men: 550, text: 'Tireless arid skirmishers spooking enemy warhorses.' }),
  EU('war_wagons', 'Hussite War Wagons', 'medieval', 'guilds', 'support', 8, 15, 1, { gold: 88, wood: 32 }, { men: 600, support: { defensePct: 18 }, cover: 7, text: 'Mobile timber forts bristling with crossbows and handguns: +18% def.' }),
  EU('mangonel', 'Mangonel Battery', 'medieval', 'siege_engines', 'siege', 6, 2, 1, { gold: 76, wood: 46 }, { siege: 5.5, men: 500, text: 'Rapid stone-hurling engines suppressing wall defenders.' }),
  EU('bombard', 'Early Bombard Cannon', 'medieval', 'alchemy', 'siege', 9, 2, 1, { gold: 105, stone: 28 }, { siege: 9, men: 450, text: 'Thunderous wrought-iron mortar cracking castle keeps.' }),
  EU('fire_lancers', 'Fire-Lance Infantry', 'medieval', 'alchemy', 'inf', 12, 9, 1, { gold: 74, wood: 16 }, { men: 600, text: 'Early gunpowder tubes scorching charging cavalry.' }),
  EU('handgonners', 'Handgonners', 'medieval', 'iron_foundries', 'ranged', 11, 8, 1, { gold: 72, stone: 14 }, { ranged: true, men: 600, text: 'Primitive matchlock shooters punching through plate armour.' }),
  EU('carrack', 'Armed Carrack', 'medieval', 'cogs_and_carracks', 'naval', 10, 10, 3, { gold: 94, wood: 76 }, { naval: true, needsHarbor: true, manpower: 0.3, men: 450, text: 'Towering forecastle warship dominating medieval seas.' }),
  EU('dromon', 'Greek-Fire Dromon', 'medieval', 'shipbuilding', 'naval', 11, 7, 3, { gold: 88, wood: 68 }, { naval: true, needsHarbor: true, manpower: 0.3, men: 350, text: 'Siphon-mounted liquid fire that burns ships on the water.' }),
  EU('war_junk', 'Armoured War Junk', 'medieval', 'magnetic_compass', 'naval', 10, 9, 4, { gold: 92, wood: 72 }, { naval: true, needsHarbor: true, manpower: 0.3, men: 450, text: 'Watertight multi-mast warship with broadside ballistae.' }),
  EU('galley_fuste', 'Fast Raider Fuste', 'medieval', 'harbour_cranes', 'naval', 8, 6, 4, { gold: 66, wood: 54 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 300, text: 'Swift coastal interceptor catching merchantmen and transports.' }),
  EU('castle_garrison', 'Castle Wardens', 'medieval', 'castle_garrisons', 'inf', 9, 14, 1, { gold: 62, stone: 14 }, { men: 700, text: 'Hardened fortress defenders trained for protracted sieges.' }),
  EU('mountain_clansmen', 'Highland Clansmen', 'medieval', 'manorialism', 'inf', 12, 8, 1, { gold: 58, wood: 10 }, { rough: true, men: 700, text: 'Fierce claymore-wielding hill warriors.' }),
  EU('siege_miners_m', 'Castle Sappers & Miners', 'medieval', 'masons_lodges', 'support', 2, 4, 1, { gold: 70, wood: 24 }, { men: 450, support: { siegePct: 35 }, cover: 7, text: 'Undermining castle foundations: +35% siege speed.' }),
  EU('hospitaller_medics', 'Order Hospitallers', 'medieval', 'pilgrimages', 'support', 3, 6, 1, { gold: 76, food: 12 }, { men: 450, support: { casualtyPct: -28, defensePct: 6 }, cover: 8, text: 'Warrior-healers tending the wounded on the field.' }),
  EU('crusade_standard', 'Grand Standard-Bearers', 'medieval', 'heraldry', 'support', 4, 5, 2, { gold: 72, wood: 14 }, { mounted: true, men: 450, support: { attackPct: 14, defensePct: 8 }, cover: 8, text: 'Heraldic banners inspiring noble charges: +14% atk, +8% def.' }),
  EU('feudal_scouts', 'Outrider Scouts', 'medieval', 'field_rotation', 'lightcav', 8, 6, 3, { gold: 62, wood: 10 }, { mounted: true, men: 450, text: 'Fast feudal horsemen screening the march.' }),
  EU('dismounted_knights', 'Dismounted Knights', 'medieval', 'plate_armour', 'inf', 14, 14, 1, { gold: 92, stone: 18 }, { elite: true, men: 600, text: 'Full-plate noble foot unstoppable in a breach.' }),
  EU('foot_men_at_arms', 'Heavy Foot Sergeants', 'medieval', 'guild_charters', 'inf', 11, 11, 1, { gold: 62, stone: 12 }, { men: 750, text: 'Well-equipped civic militia armed by the guilds.' }),
  EU('forest_rangers_m', 'Woodland Longbowmen', 'medieval', 'longbow', 'ranged', 11, 8, 1, { gold: 62, wood: 24 }, { ranged: true, rough: true, men: 600, text: 'Master ambush archers in dense forest.' }),
  EU('royal_bodyguard_m', 'King’s Household Guard', 'medieval', 'monastic_libraries', 'cav', 16, 12, 2, { gold: 120, stone: 16 }, { mounted: true, elite: true, men: 500, text: 'Sworn knights surrounding the sovereign.' }),

  // ===================== RENAISSANCE ERA (32 new units) =====================
  EU('tercio_pikemen', 'Tercio Square', 'renaissance', 'pike_and_shot', 'spear', 13, 17, 1, { gold: 92, wood: 20, stone: 10 }, { antiMounted: true, elite: true, men: 1200, text: 'Formidable Spanish-style pike-and-musket bastion.' }),
  EU('arquebusiers', 'Arquebusiers', 'renaissance', 'gunpowder', 'ranged', 11, 10, 1, { gold: 64, wood: 14 }, { ranged: true, men: 1000, text: 'Early matchlock skirmishers affordable in large numbers.' }),
  EU('flintlock_line', 'Flintlock Line Infantry', 'renaissance', 'bayonets', 'inf', 16, 15, 1, { gold: 90, wood: 16 }, { ranged: true, men: 1500, text: 'Socket-bayonet regulars delivering disciplined platoon volleys.' }),
  EU('musket_square', 'Drilled Square Infantry', 'renaissance', 'musket_squares', 'spear', 14, 18, 1, { gold: 94, wood: 16 }, { antiMounted: true, ranged: true, men: 1500, text: 'Hollow bayonet squares impervious to cavalry charges.' }),
  EU('light_jaegers', 'Rifled Jägers', 'renaissance', 'ballistics', 'ranged', 16, 12, 1, { gold: 96, wood: 18 }, { ranged: true, rough: true, elite: true, men: 1000, text: 'Green-coated sharpshooters picking off enemy officers.' }),
  EU('highland_regiment', 'Highland Foot Regiment', 'renaissance', 'drilled_regiments', 'inf', 17, 13, 1, { gold: 98, wood: 14 }, { elite: true, rough: true, men: 1200, text: 'Fierce musket-and-broadsword shock regulars.' }),
  EU('janissary_corps', 'Janissary Musketeers', 'renaissance', 'standing_armies', 'inf', 18, 16, 1, { gold: 112, stone: 14 }, { ranged: true, elite: true, men: 1200, text: 'Elite standing firearm infantry with supreme discipline.' }),
  EU('streltsy', 'Streltsy Guard', 'renaissance', 'gunpowder', 'inf', 15, 14, 1, { gold: 88, wood: 16 }, { ranged: true, men: 1200, text: 'Bardiche-and-musket regulars formidable in defence.' }),
  EU('winged_hussars', 'Winged Hussars', 'renaissance', 'cuirassiers', 'cav', 21, 12, 2, { gold: 145, stone: 14 }, { mounted: true, elite: true, men: 800, text: 'Hollow-lance shock cavalry shattering musket lines.' }),
  EU('light_hussars', 'Light Hussars', 'renaissance', 'dragoons', 'lightcav', 15, 10, 3, { gold: 96, wood: 10 }, { mounted: true, men: 900, text: 'Swift sabre cavalry for scouting, raiding, and pursuit.' }),
  EU('heavy_lancers_r', 'Uhlan Lancers', 'renaissance', 'standing_armies', 'cav', 18, 11, 2, { gold: 118, wood: 12 }, { mounted: true, men: 900, text: 'Fast lance-armed shock riders.' }),
  EU('carabiniers', 'Mounted Carabiniers', 'renaissance', 'bayonets', 'lightcav', 16, 12, 2, { gold: 110, stone: 10 }, { mounted: true, ranged: true, men: 900, text: 'Heavy cavalry firing rifled carbines before charging.' }),
  EU('horse_artillery', 'Horse Artillery', 'renaissance', 'field_artillery', 'art', 15, 8, 2, { gold: 132, stone: 24 }, { mounted: true, siege: 4, men: 800, support: { attackPct: 12 }, cover: 8, text: 'Galloping light guns keeping pace with cavalry.' }),
  EU('demi_culverin', 'Culverin Siege Battery', 'renaissance', 'foundry_guns', 'siege', 12, 4, 1, { gold: 128, stone: 34 }, { siege: 12, men: 800, text: 'Long-barrelled cast bronze cannon battering star forts.' }),
  EU('mortar_battery', 'Siege Mortar Battery', 'renaissance', 'ballistics', 'siege', 11, 4, 1, { gold: 122, stone: 30 }, { siege: 11, men: 800, text: 'High-arc explosive shells lobbed straight over fortress walls.' }),
  EU('congreve_rockets', 'Rocket Corps', 'renaissance', 'physics', 'art', 14, 6, 1, { gold: 130, stone: 26 }, { siege: 5, men: 800, support: { attackPct: 12 }, cover: 8, text: 'Incendiary black-powder rockets panicking infantry and horse.' }),
  EU('ship_of_the_line', 'Ship of the Line', 'renaissance', 'ships_of_the_line', 'naval', 18, 17, 4, { gold: 165, wood: 125 }, { naval: true, needsHarbor: true, manpower: 0.4, men: 900, text: 'Three-deck 100-gun floating fortress ruling the oceans.' }),
  EU('frigate', 'Fast Frigate', 'renaissance', 'naval_gunnery', 'naval', 13, 11, 5, { gold: 115, wood: 85 }, { naval: true, needsHarbor: true, manpower: 0.3, men: 500, text: 'Swift, hard-hitting cruiser patrolling global trade lanes.' }),
  EU('sloop_of_war', 'Sloop-of-War', 'renaissance', 'privateering', 'naval', 9, 8, 5, { gold: 78, wood: 62 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 300, text: 'Agile commerce raider and blockade runner.' }),
  EU('turtle_ship', 'Iron-Roofed Turtle Ship', 'renaissance', 'naval_dockyards', 'naval', 14, 16, 3, { gold: 135, wood: 95, stone: 20 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.35, men: 500, text: 'Spiked armoured coastal warship impervious to boarding.' }),
  EU('bomb_ketch', 'Coastal Mortar Ketch', 'renaissance', 'naval_gunnery', 'naval', 13, 9, 4, { gold: 110, wood: 80 }, { naval: true, needsHarbor: true, siege: 6, manpower: 0.25, men: 350, text: 'Bombards coastal forts and harbours from offshore.' }),
  EU('royal_grenadiers', 'Old Guard Grenadiers', 'renaissance', 'drilled_regiments', 'inf', 20, 17, 1, { gold: 125, stone: 14 }, { elite: true, siege: 2, men: 1200, text: 'Tallest veterans in bearskins: the final reserve.' }),
  EU('royal_marines_r', 'Naval Marines', 'renaissance', 'ocean_navigation', 'inf', 15, 14, 1, { gold: 96, wood: 16 }, { ranged: true, elite: true, men: 1000, text: 'Amphibious regulars excelling in coastal landings.' }),
  EU('pioneer_engineers_r', 'Bastion Engineers', 'renaissance', 'bastion_forts', 'support', 4, 8, 1, { gold: 102, stone: 28 }, { men: 800, support: { defensePct: 16, siegePct: 20 }, cover: 8, text: 'Vauban-style earthworks and saps: +16% def, +20% siege.' }),
  EU('drum_fife_corps', 'Regimental Band & Staff', 'renaissance', 'military_drill', 'support', 3, 5, 1, { gold: 88, wood: 14 }, { men: 600, support: { attackPct: 14, defensePct: 10 }, cover: 9, text: 'Steadies volley discipline under fire: +14% atk, +10% def.' }),
  EU('field_apothecary', 'Field Apothecary Corps', 'renaissance', 'scientific_method', 'support', 1, 4, 1, { gold: 90, food: 14 }, { men: 600, support: { casualtyPct: -26 }, cover: 9, text: 'Early surgical wagons and clean dressings: −26% losses.' }),
  EU('colonial_militia', 'Colonial Rangers', 'renaissance', 'cartography', 'ranged', 13, 11, 2, { gold: 80, wood: 16 }, { ranged: true, rough: true, men: 1000, text: 'Frontier woodsmen skilled in irregular warfare.' }),
  EU('mercenary_company', 'Chartered Free Company', 'renaissance', 'chartered_companies', 'inf', 15, 13, 1, { gold: 115 }, { manpower: 0.2, men: 1200, text: 'Hired foreign veterans costing gold instead of national manpower.' }),
  EU('cuirassier_guard', 'Imperial Horse Guard', 'renaissance', 'absolutism', 'cav', 20, 14, 2, { gold: 150, stone: 18 }, { mounted: true, elite: true, men: 800, text: 'Heavy royal household cavalry.' }),
  EU('swivel_gun_boats', 'River Gunboats', 'renaissance', 'canal_locks', 'naval', 8, 7, 4, { gold: 68, wood: 55 }, { naval: true, needsHarbor: true, manpower: 0.2, men: 250, text: 'Shallow-draft patrol vessels controlling estuaries.' }),
  EU('privateer_sqn', 'Privateer Squadron', 'renaissance', 'privateering', 'naval', 11, 8, 5, { gold: 92, wood: 68 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 350, text: 'Letters-of-marque raiders choking enemy sea trade.' }),
  EU('voltigeurs', 'Voltigeur Skirmishers', 'renaissance', 'military_drill', 'ranged', 14, 12, 2, { gold: 86, wood: 14 }, { ranged: true, men: 1000, text: 'Fast light infantry screening advancing columns.' }),

  // ===================== INDUSTRIAL & WORLD WARS (36 new units) =====================
  EU('breech_rifles', 'Breech-Loader Infantry', 'industrial', 'breech_loaders', 'inf', 22, 25, 1, { gold: 155, stone: 24 }, { ranged: true, men: 10000, text: 'Rapid-firing needle and bolt-action rifles.' }),
  EU('trench_infantry', 'Trench Infantry Division', 'industrial', 'trench_warfare', 'inf', 20, 32, 1, { gold: 160, stone: 30 }, { ranged: true, men: 10000, text: 'Dug-in wire-and-bunker specialists: brutal on defence.' }),
  EU('stormtroopers', 'Shock Assault Battalion', 'industrial', 'trench_warfare', 'inf', 32, 22, 2, { gold: 210, stone: 32 }, { elite: true, siege: 4, men: 6000, text: 'Infiltration shock troops armed with grenades and SMGs.' }),
  EU('alpine_jagers', 'Alpine Mountain Division', 'industrial', 'rifling', 'inf', 24, 28, 1, { gold: 175, stone: 24 }, { ranged: true, rough: true, elite: true, men: 8000, text: 'Winter-and-peak specialists unbeaten in mountains.' }),
  EU('gurkha_rifles', 'Elite Rifle Brigade', 'industrial', 'conscription', 'inf', 28, 26, 2, { gold: 195, stone: 24 }, { ranged: true, rough: true, elite: true, men: 8000, text: 'Relentless close-quarters and mountain infantry.' }),
  EU('sniper_detachment', 'Sniper & Marksman Corps', 'industrial', 'breech_loaders', 'ranged', 26, 22, 1, { gold: 155, stone: 18 }, { ranged: true, rough: true, men: 2000, support: { attackPct: 10 }, cover: 8, text: 'Long-range optics suppressing enemy officers and gunners.' }),
  EU('trench_mortar_team', 'Trench Mortar Regiment', 'industrial', 'trench_warfare', 'art', 22, 16, 1, { gold: 150, stone: 34 }, { siege: 6, men: 4000, support: { defensePct: 12 }, cover: 8, text: 'High-angle trench mortars breaking infantry assaults.' }),
  EU('flamethrower_squad', 'Assault Pioneer & Flame Unit', 'industrial', 'applied_chemistry', 'inf', 30, 18, 1, { gold: 185, stone: 30 }, { elite: true, siege: 6, men: 4000, text: 'Bunker-clearing assault squads melting fortified lines.' }),
  EU('heavy_howitzer', 'Heavy Howitzer Brigade', 'industrial', 'rifled_artillery', 'art', 30, 12, 1, { gold: 220, stone: 70 }, { siege: 20, men: 8000, support: { attackPct: 14 }, cover: 9, text: 'Massive siege guns flattening concrete fortresses.' }),
  EU('railway_gun', 'Super-Heavy Railway Gun', 'industrial', 'railways', 'siege', 34, 10, 1, { gold: 290, stone: 100 }, { siege: 28, men: 4000, text: 'Rail-mounted dreadnought calibre artillery.' }),
  EU('rocket_artillery_i', 'Rocket Artillery Regiment', 'industrial', 'total_war', 'art', 34, 12, 2, { gold: 245, stone: 65 }, { siege: 14, men: 6000, support: { attackPct: 16 }, cover: 9, text: 'Saturation rocket salvos shattering massed infantry.' }),
  EU('landship_tank', 'Early Landship Brigade', 'industrial', 'combustion', 'armor', 28, 22, 2, { gold: 225, stone: 65 }, { mounted: true, siege: 6, men: 6000, text: 'First tracked tanks crushing barbed wire and trenches.' }),
  EU('light_tank_reg', 'Light Tank Regiment', 'industrial', 'motorisation', 'armor', 32, 18, 3, { gold: 235, stone: 60 }, { mounted: true, men: 6000, text: 'Fast exploitation armour racing through breakthroughs.' }),
  EU('heavy_tank_bn', 'Heavy Breakthrough Tank Bn.', 'industrial', 'total_war', 'armor', 44, 34, 2, { gold: 340, stone: 105 }, { mounted: true, elite: true, siege: 6, men: 6000, text: 'Thick sloped steel shrugging off standard anti-tank shells.' }),
  EU('tank_destroyer', 'Tank Destroyer Regiment', 'industrial', 'anti_tank_weapons', 'at', 36, 30, 2, { gold: 240, stone: 65 }, { mounted: true, men: 5000, text: 'High-velocity self-propelled guns hunting enemy armour.' }),
  EU('armored_car_recon', 'Armoured Car Recon', 'industrial', 'combustion', 'lightcav', 20, 16, 3, { gold: 165, stone: 35 }, { mounted: true, men: 4000, support: { attackPct: 8 }, cover: 8, text: 'Fast wheeled scouts probing enemy frontlines.' }),
  EU('motorcycle_recon', 'Motorised Recon Battalion', 'industrial', 'motorisation', 'support', 14, 14, 3, { gold: 145, stone: 24 }, { mounted: true, men: 3000, support: { attackPct: 10, defensePct: 8 }, cover: 9, text: 'High-speed dispatch riders and forward scouts.' }),
  EU('ironclad', 'Ironclad Warship', 'industrial', 'ironclads', 'naval', 22, 24, 4, { gold: 230, wood: 60, stone: 80 }, { naval: true, needsHarbor: true, manpower: 0.4, men: 1200, text: 'Steam-driven iron-plated hull rendering wooden navies obsolete.' }),
  EU('armoured_cruiser', 'Heavy Cruiser', 'industrial', 'armoured_steamers', 'naval', 26, 24, 5, { gold: 265, stone: 95 }, { naval: true, needsHarbor: true, manpower: 0.45, men: 1500, text: 'Fast ocean raider and fleet screen.' }),
  EU('battlecruiser', 'Battlecruiser', 'industrial', 'dreadnoughts', 'naval', 34, 26, 5, { gold: 340, stone: 115 }, { naval: true, needsHarbor: true, manpower: 0.5, men: 1800, text: 'Battleship guns on a high-speed hull.' }),
  EU('destroyer_flotilla', 'Destroyer Flotilla', 'industrial', 'screw_steamers', 'naval', 22, 20, 6, { gold: 215, stone: 75 }, { naval: true, needsHarbor: true, manpower: 0.35, men: 1200, text: 'Torpedo and depth-charge escorts hunting submarines.' }),
  EU('fleet_carrier_i', 'Fleet Aircraft Carrier', 'industrial', 'aviation', 'naval', 42, 28, 5, { gold: 420, stone: 130 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.6, men: 2500, text: 'Floating airbase projecting strike power across oceans.' }),
  EU('uboat_wolfpack', 'Submarine Wolfpack', 'industrial', 'submarines', 'naval', 38, 16, 4, { gold: 295, stone: 85 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.3, men: 800, text: 'Coordinated packs strangling enemy maritime supply.' }),
  EU('obs_balloon', 'Observation Balloon Corps', 'industrial', 'industrialization', 'support', 2, 6, 1, { gold: 120, wood: 25 }, { men: 1500, support: { attackPct: 12, siegePct: 15 }, cover: 8, text: 'Tethered artillery spotters directing long-range fire.' }),
  EU('biplane_fighter', 'Biplane Fighter Squadron', 'industrial', 'aviation', 'air', 22, 22, 3, { gold: 205, stone: 34 }, { air: true, radius: 45, men: 1500, text: 'Nimble early dogfighters contesting the trench skies.' }),
  EU('zeppelin_bomber', 'Airship Bomber Wing', 'industrial', 'aviation', 'air', 24, 12, 3, { gold: 250, stone: 40 }, { air: true, bomber: true, radius: 95, men: 1500, text: 'Long-range dirigibles raiding enemy factories.' }),
  EU('dive_bomber', 'Dive Bomber Wing', 'industrial', 'mechanized_warfare', 'air', 34, 18, 4, { gold: 290, stone: 50 }, { air: true, radius: 65, men: 1800, text: 'Precision close-air support smashing armour and bunkers.' }),
  EU('heavy_bomber_i', 'Four-Engine Heavy Bombers', 'industrial', 'total_war', 'air', 36, 16, 4, { gold: 360, stone: 65 }, { air: true, bomber: true, radius: 130, men: 2000, text: 'Massed carpet-bombing formations crippling industry.' }),
  EU('paratroopers_i', 'Airborne Paratroopers', 'industrial', 'aviation', 'inf', 32, 26, 3, { gold: 245, stone: 30 }, { elite: true, rough: true, men: 8000, text: 'Dropped behind enemy lines to seize bridges and airfields.' }),
  EU('marine_division_i', 'Marine Assault Division', 'industrial', 'dreadnoughts', 'inf', 30, 28, 2, { gold: 230, stone: 32 }, { elite: true, men: 10000, text: 'Amphibious shock troops storming fortified beaches.' }),
  EU('commando_unit', 'Commando Raiders', 'industrial', 'total_war', 'inf', 35, 25, 2, { gold: 250, stone: 26 }, { elite: true, rough: true, men: 4000, text: 'Behind-the-lines saboteurs and night raiders.' }),
  EU('armored_train', 'Armoured Battle Train', 'industrial', 'railways', 'support', 22, 26, 3, { gold: 230, stone: 70 }, { men: 3000, support: { attackPct: 12, defensePct: 16 }, cover: 9, text: 'Rail-mobile fortress bristling with cannon and machine guns.' }),
  EU('military_police', 'Military Police & Reserve', 'industrial', 'conscription', 'support', 10, 16, 2, { gold: 135, stone: 18 }, { men: 3000, support: { defensePct: 12, casualtyPct: -12 }, cover: 10, text: 'Maintains discipline, prevents routs, and secures supply lines.' }),
  EU('colonial_tirailleurs', 'Colonial Expeditionary Foot', 'industrial', 'nationalism', 'inf', 22, 22, 2, { gold: 145, stone: 18 }, { ranged: true, rough: true, men: 10000, text: 'Hardened overseas regulars built for long campaigns.' }),
  EU('field_ambulance', 'Motorised Ambulance Corps', 'industrial', 'sanitation', 'support', 2, 8, 2, { gold: 145, stone: 20 }, { men: 2000, support: { casualtyPct: -32 }, cover: 10, text: 'Rapid evacuation from the trenches: −32% casualties.' }),
  EU('chemical_artillery', 'Siege Gas & Smoke Battery', 'industrial', 'applied_chemistry', 'art', 28, 12, 1, { gold: 200, stone: 45 }, { siege: 10, men: 5000, support: { attackPct: 15 }, cover: 8, text: 'Obscuring smoke and barrage shells breaking entrenched lines.' }),

  // ===================== MODERN ERA (32 new units) =====================
  EU('air_assault_inf', 'Air-Assault Infantry', 'modern', 'helicopters', 'inf', 44, 42, 3, { gold: 320, stone: 48 }, { ranged: true, elite: true, men: 8000, text: 'Heliborne infantry leapfrogging rivers and mountains.' }),
  EU('airborne_rangers', 'Airborne Ranger Regiment', 'modern', 'rapid_deployment', 'inf', 50, 40, 3, { gold: 360, stone: 42 }, { elite: true, rough: true, men: 5000, text: 'Rapid-reaction strike force deployed anywhere in hours.' }),
  EU('marine_meu', 'Marine Expeditionary Unit', 'modern', 'rapid_deployment', 'inf', 46, 46, 2, { gold: 340, stone: 55 }, { ranged: true, elite: true, men: 10000, text: 'Self-contained amphibious combined-arms brigade.' }),
  EU('mountain_commando', 'Mountain Warfare Brigade', 'modern', 'special_operations', 'inf', 46, 48, 2, { gold: 330, stone: 40 }, { rough: true, elite: true, men: 6000, text: 'High-altitude modern infantry impervious to rough terrain.' }),
  EU('urban_warfare_sq', 'Urban Assault Brigade', 'modern', 'combined_arms', 'inf', 44, 50, 2, { gold: 310, stone: 50 }, { siege: 6, men: 8000, text: 'House-to-house clearing specialists.' }),
  EU('ifv_brigade', 'IFV Mechanised Brigade', 'modern', 'mobile_warfare', 'inf', 44, 46, 3, { gold: 315, stone: 65 }, { ranged: true, mounted: true, men: 9000, text: 'Autocannon-and-missile infantry fighting vehicles.' }),
  EU('stealth_tank', 'Composite-Armour Heavy MBT', 'modern', 'composite_armour', 'armor', 72, 54, 3, { gold: 495, stone: 145 }, { mounted: true, elite: true, men: 8000, text: 'Chobham-clad main battle tanks with reactive armour.' }),
  EU('light_recon_veh', 'Armoured Recon Cavalry', 'modern', 'mobile_warfare', 'lightcav', 38, 30, 4, { gold: 280, stone: 55 }, { mounted: true, men: 4000, support: { attackPct: 10 }, cover: 10, text: 'Thermal-optics scout vehicles guiding precision strikes.' }),
  EU('mlrs_battery', 'MLRS Rocket Battery', 'modern', 'precision_munitions', 'art', 66, 26, 2, { gold: 430, stone: 95 }, { siege: 18, men: 4000, support: { attackPct: 18 }, cover: 10, text: 'GPS-guided rocket salvos erasing grid squares.' }),
  EU('cruise_missile_bat', 'Cruise Missile Battery', 'modern', 'smart_munitions', 'art', 74, 24, 2, { gold: 520, stone: 115 }, { siege: 26, men: 2000, support: { siegePct: 30 }, cover: 10, text: 'Long-range terrain-hugging precision missiles.' }),
  EU('heavy_mortar_m', 'Automated Mortar Battery', 'modern', 'combined_arms', 'art', 46, 26, 2, { gold: 310, stone: 60 }, { siege: 8, men: 3000, support: { defensePct: 14 }, cover: 10, text: 'Digital fire-control mortars for instant infantry support.' }),
  EU('spaag_unit', 'Radar Anti-Air Gun System', 'modern', 'radar', 'aa', 22, 34, 2, { gold: 295, stone: 55 }, { men: 2000, support: { airDefPct: 75 }, cover: 10, text: 'Twin radar-guided autocannons shredding helicopters and drones.' }),
  EU('long_range_sam', 'Theatre Air-Defence Grid', 'modern', 'guided_missiles', 'aa', 26, 48, 2, { gold: 440, stone: 85 }, { men: 2000, support: { airDefPct: 120, defensePct: 10 }, cover: 12, text: 'Area-denial SAM umbrella shutting down enemy skies.' }),
  EU('counter_battery', 'Counter-Battery Radar Unit', 'modern', 'radar', 'support', 10, 22, 2, { gold: 260, stone: 48 }, { men: 1500, support: { defensePct: 16, attackPct: 10 }, cover: 10, text: 'Tracks incoming shells to silence enemy artillery.' }),
  EU('stealth_fighter', 'Stealth Fighter Wing', 'modern', 'stealth', 'air', 64, 62, 5, { gold: 560, stone: 105 }, { air: true, elite: true, radius: 130, men: 1500, text: 'Fifth-generation low-observable air superiority wing.' }),
  EU('multirole_jet', 'Multirole Strike Wing', 'modern', 'jet_engines', 'air', 50, 44, 4, { gold: 430, stone: 75 }, { air: true, radius: 100, men: 1800, text: 'Flexible swing-role jets excelling at both escort and strike.' }),
  EU('cas_wing', 'Close Air Support Wing', 'modern', 'precision_munitions', 'air', 58, 36, 4, { gold: 450, stone: 75 }, { air: true, radius: 85, men: 1600, text: 'Armoured ground-attack jets devastating tank columns.' }),
  EU('stealth_bomber', 'Stealth Strategic Bomber', 'modern', 'stealth', 'air', 68, 34, 5, { gold: 660, stone: 120 }, { air: true, bomber: true, elite: true, radius: 220, men: 1500, text: 'Flying-wing bomber slipping past radar to strike deep.' }),
  EU('combat_ucav', 'Armed UCAV Squadron', 'modern', 'satellite_recon', 'air', 52, 34, 4, { gold: 370, stone: 55 }, { air: true, radius: 115, men: 500, text: 'Satellite-linked hunter-killer drones with persistent loiter.' }),
  EU('awacs_wing', 'AWACS Airborne Command', 'modern', 'radar', 'support', 12, 28, 4, { gold: 390, stone: 70 }, { men: 800, support: { attackPct: 18, airDefPct: 35 }, cover: 12, text: 'Flying radar dome coordinating every fighter and battalion.' }),
  EU('nuclear_sub', 'Nuclear Attack Submarine', 'modern', 'nuclear_navy', 'naval', 62, 38, 6, { gold: 540, stone: 145 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.35, men: 600, text: 'Unlimited-endurance silent hunter of fleets.' }),
  EU('aegis_destroyer', 'Aegis Guided Destroyer', 'modern', 'guided_missiles', 'naval', 54, 52, 5, { gold: 495, stone: 135 }, { naval: true, needsHarbor: true, manpower: 0.45, men: 1000, text: 'Phased-array air-defence and cruise-missile escort.' }),
  EU('supercarrier', 'Nuclear Supercarrier Group', 'modern', 'carrier_groups', 'naval', 76, 62, 5, { gold: 780, stone: 210 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.8, men: 5000, text: 'Ninety-aircraft floating citadel projecting global dominance.' }),
  EU('amphib_assault_ship', 'Amphibious Assault Ship', 'modern', 'carrier_groups', 'naval', 44, 44, 5, { gold: 440, stone: 120 }, { naval: true, needsHarbor: true, manpower: 0.5, men: 2000, text: 'Helicopter-and-hovercraft deck for rapid coastal invasions.' }),
  EU('littoral_ship', 'Littoral Combat Frigate', 'modern', 'modern_logistics', 'naval', 40, 38, 6, { gold: 360, stone: 95 }, { naval: true, needsHarbor: true, manpower: 0.3, men: 600, text: 'Fast stealthy coastal patrol and mine-hunter.' }),
  EU('cyber_warfare_unit', 'Cyber Operations Command', 'modern', 'internet', 'support', 14, 24, 3, { gold: 340, stone: 50 }, { men: 1000, support: { attackPct: 18, defensePct: 14 }, cover: 12, text: 'Disrupts enemy comms, logistics, and targeting grids.' }),
  EU('psyops_unit', 'Information & PsyOps Corps', 'modern', 'mass_media', 'support', 10, 18, 2, { gold: 250, stone: 30 }, { men: 1000, support: { attackPct: 12, siegePct: 15 }, cover: 10, text: 'Broadcasts and leaflets eroding enemy morale.' }),
  EU('sas_tier1', 'Tier-1 Counter-Force Unit', 'modern', 'special_operations', 'inf', 64, 50, 3, { gold: 480, stone: 40 }, { elite: true, rough: true, men: 800, text: 'Apex covert operators executing surgical strikes.' }),
  EU('heavy_sniper_m', 'Anti-Materiel Sniper Team', 'modern', 'precision_munitions', 'ranged', 48, 34, 2, { gold: 295, stone: 32 }, { ranged: true, rough: true, men: 1000, text: 'Calibre-.50 teams disabling light armour and optics.' }),
  EU('manpads_team', 'Mobile MANPADS Platoon', 'modern', 'guided_missiles', 'aa', 20, 32, 2, { gold: 260, stone: 36 }, { rough: true, men: 1500, support: { airDefPct: 60 }, cover: 8, text: 'Shoulder-fired missiles ambushing low-flying aircraft.' }),
  EU('sat_uplink_corps', 'Satellite Recon Detachment', 'modern', 'satellite_recon', 'support', 12, 22, 3, { gold: 320, stone: 55 }, { men: 1000, support: { attackPct: 16, defensePct: 12 }, cover: 12, text: 'Real-time orbital imagery illuminating every enemy move.' }),
  EU('combat_engineers_m', 'Armoured Bridging & Breachers', 'modern', 'modern_logistics', 'support', 24, 30, 2, { gold: 300, stone: 65 }, { mounted: true, men: 3000, support: { siegePct: 50, defensePct: 14 }, cover: 10, text: 'Mine-clearing ploughs and instant assault bridges.' }),

  // ===================== FUTURE ERA (30 new units) =====================
  EU('exo_scouts', 'Exo-Scout Recon Squad', 'future', 'powered_armour', 'lightcav', 68, 56, 4, { gold: 440, stone: 75 }, { rough: true, men: 2000, support: { attackPct: 14 }, cover: 10, text: 'Stealth-cloaked exo-suits painting targets for orbital fire.' }),
  EU('heavy_exo_guard', 'Titan Exo-Guard', 'future', 'powered_armour', 'inf', 88, 96, 2, { gold: 560, stone: 115 }, { ranged: true, elite: true, men: 4000, text: 'Fusion-backed heavy powered armour built to hold any breach.' }),
  EU('cyber_shock_troops', 'Cybernetic Shock Corps', 'future', 'genetic_engineering', 'inf', 82, 74, 3, { gold: 520, stone: 95 }, { elite: true, rough: true, men: 4000, text: 'Gene-and-chrome augmented assault troops.' }),
  EU('grav_infantry', 'Grav-Skimmer Infantry', 'future', 'hover_vehicles', 'inf', 84, 78, 4, { gold: 540, stone: 110 }, { ranged: true, mounted: true, men: 5000, text: 'Repulsor-skiff infantry gliding effortlessly over rivers and rubble.' }),
  EU('rail_snipers', 'Hypersonic Rail-Snipers', 'future', 'railguns', 'ranged', 94, 66, 2, { gold: 540, stone: 95 }, { ranged: true, rough: true, men: 1500, text: 'Over-the-horizon electromagnetic sharpshooters.' }),
  EU('plasma_infantry', 'Plasma-Rifle Division', 'future', 'laser_weapons', 'inf', 96, 86, 2, { gold: 610, stone: 120 }, { ranged: true, men: 5000, text: 'Directed-energy line troops melting composite armour.' }),
  EU('stealth_hover_tank', 'Stealth Repulsor Tank', 'future', 'hover_vehicles', 'armor', 112, 82, 4, { gold: 720, stone: 185 }, { mounted: true, elite: true, men: 6000, text: 'Optical-camo hover armour striking from impossible angles.' }),
  EU('siege_mech', 'Siege-Breaker Mech', 'future', 'war_walkers', 'siege', 124, 96, 2, { gold: 860, stone: 240 }, { mounted: true, siege: 36, men: 4000, text: 'Heavy bipedal artillery platform cracking planetary shields.' }),
  EU('titan_walker', 'Colossus Titan Walker', 'future', 'antimatter_power', 'armor', 175, 155, 2, { gold: 1350, stone: 380 }, { mounted: true, elite: true, siege: 24, men: 3000, text: 'Towering antimatter-powered war machine.' }),
  EU('kinetic_artillery', 'Electromagnetic Rail-Artillery', 'future', 'railguns', 'art', 104, 48, 2, { gold: 680, stone: 145 }, { siege: 28, men: 2500, support: { attackPct: 20 }, cover: 12, text: 'Mach-8 slugs striking anywhere in the theatre.' }),
  EU('orbital_rail_bat', 'Orbital Rod Battery', 'future', 'orbital_bombardment', 'art', 140, 60, 2, { gold: 980, stone: 220 }, { siege: 42, elite: true, men: 1500, support: { attackPct: 24, siegePct: 35 }, cover: 12, text: 'Tungsten kinetic rods dropped from low orbit.' }),
  EU('swarm_flak', 'Laser Swarm-Killer Grid', 'future', 'drone_warfare', 'aa', 42, 74, 2, { gold: 560, stone: 100 }, { men: 1000, support: { airDefPct: 140 }, cover: 12, text: 'Automated micro-lasers vaporising enemy drone swarms.' }),
  EU('nano_shield_unit', 'Phase-Shield Emitter Corps', 'future', 'energy_shields', 'support', 22, 82, 2, { gold: 780, stone: 130 }, { men: 800, support: { defensePct: 35, casualtyPct: -20 }, cover: 12, text: 'Projects overlapping force-domes across the entire corps.' }),
  EU('quantum_ew_suite', 'Quantum EW & Decryption', 'future', 'quantum_computing', 'support', 28, 44, 3, { gold: 680, stone: 110 }, { men: 600, support: { attackPct: 24, defensePct: 22, airDefPct: 40 }, cover: 14, text: 'Cracks enemy command encryption in milliseconds.' }),
  EU('med_pod_dropship', 'Automated Med-Pod Wing', 'future', 'genetic_engineering', 'support', 10, 38, 3, { gold: 580, stone: 85 }, { men: 800, support: { casualtyPct: -42 }, cover: 12, text: 'Autonomous stasis pods whisking wounded straight to gene-clinics.' }),
  EU('auto_combat_mechs', 'Autonomous Synth-Mechs', 'future', 'artificial_consciousness', 'inf', 108, 94, 3, { gold: 720, stone: 165 }, { manpower: 0.1, men: 3000, text: 'Fearless machine legions requiring almost no human manpower.' }),
  EU('stealth_starfighter', 'Void-Stealth Starfighter', 'future', 'starfighters', 'air', 118, 102, 5, { gold: 820, stone: 150 }, { air: true, elite: true, radius: 280, men: 1000, text: 'Zero-signature atmospheric-to-orbit interceptor.' }),
  EU('orbital_bomber', 'Sub-Orbital Lancer Bomber', 'future', 'orbital_bombardment', 'air', 128, 72, 5, { gold: 920, stone: 180 }, { air: true, bomber: true, radius: 340, men: 1200, text: 'Skips off the upper atmosphere to bomb any continent.' }),
  EU('hunter_drone_hives', 'Autonomous Hunter-Hive', 'future', 'self_replicating_nanites', 'air', 92, 76, 4, { gold: 640, stone: 110 }, { air: true, manpower: 0.1, radius: 180, men: 400, text: 'Self-repairing micro-drone clouds blanketing the battlefield.' }),
  EU('cloaked_sub_cruiser', 'Cloaked Sub-Cruiser', 'future', 'fusion_drive', 'naval', 98, 76, 6, { gold: 840, stone: 220 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.3, men: 600, text: 'Magnetohydrodynamic silent submarine with railgun pods.' }),
  EU('carrier_dreadnought', 'Super-Carrier Dreadnought', 'future', 'antimatter_power', 'naval', 185, 165, 6, { gold: 1850, stone: 540 }, { naval: true, needsHarbor: true, elite: true, manpower: 0.7, men: 2500, text: 'Antimatter-driven floating starfighter base.' }),
  EU('plasma_corvette', 'Plasma Fast Corvette', 'future', 'laser_weapons', 'naval', 94, 82, 7, { gold: 740, stone: 180 }, { naval: true, needsHarbor: true, manpower: 0.25, men: 400, text: 'Hydrofoil directed-energy interceptor.' }),
  EU('odst_troopers', 'Orbital Drop Troopers', 'future', 'orbital_mechanics', 'inf', 86, 76, 4, { gold: 560, stone: 95 }, { elite: true, rough: true, men: 3000, text: 'Drop-pod shock infantry descending straight from orbit.' }),
  EU('neural_commandos', 'Neural-Linked Commandos', 'future', 'neural_command', 'inf', 102, 88, 3, { gold: 690, stone: 110 }, { elite: true, rough: true, men: 2000, text: 'Hive-linked special operators moving with one mind.' }),
  EU('orbital_logistics_u', 'Orbital Supply Tether', 'future', 'orbital_logistics', 'support', 18, 48, 3, { gold: 620, stone: 110 }, { men: 1000, support: { defensePct: 22, casualtyPct: -25 }, cover: 14, text: 'Drop-pod munitions and rations anywhere on Earth.' }),
  EU('terra_engineers', 'Nano-Fabrication Engineers', 'future', 'nanofabrication', 'support', 26, 54, 2, { gold: 640, stone: 125 }, { men: 1000, support: { siegePct: 65, defensePct: 24 }, cover: 14, text: 'Prints instant bunkers, bridges, and breach charges.' }),
  EU('grav_lancers', 'Grav-Cavalry Lancers', 'future', 'hover_vehicles', 'cav', 94, 68, 5, { gold: 610, stone: 135 }, { mounted: true, men: 4000, text: 'High-speed anti-grav flankers striking behind the front.' }),
  EU('antimatter_siege', 'Antimatter Siege Cannon', 'future', 'antimatter_power', 'siege', 165, 70, 2, { gold: 1280, stone: 340 }, { siege: 55, elite: true, men: 1500, text: 'Magnetic containment artillery obliterating fortified arcologies.' }),
  EU('aegis_orbital_ship', 'Orbital Escort Frigate', 'future', 'hyperspace_navigation', 'naval', 155, 145, 7, { gold: 1480, stone: 420 }, { naval: true, needsHarbor: true, manpower: 0.4, men: 1000, text: 'Atmosphere-capable patrol frigate guarding sea and sky.' }),
  EU('neural_command_hq', 'Neural Battle-Mind HQ', 'future', 'mind_uploading', 'support', 30, 58, 3, { gold: 840, stone: 140 }, { men: 500, support: { attackPct: 28, defensePct: 28 }, cover: 16, text: 'Uploaded veteran tacticians commanding every squad in real time.' }),

  // ===================== RELIGIOUS HOLY ORDER UNITS (Build 2.1) =====================
  EU('templar_knights', 'Templar Crusader Order', 'medieval', 'theology', 'cav', 17, 13, 2, { gold: 90, stone: 10 }, { mounted: true, elite: true, manpower: 0.25, men: 500, text: 'Zealous Christian military order raised by high Faith Fervor.' }),
  EU('ghazi_riders', 'Ghazi Mujahideen Order', 'medieval', 'theology', 'lightcav', 16, 11, 3, { gold: 85, wood: 10 }, { mounted: true, ranged: true, elite: true, manpower: 0.25, men: 550, text: 'Swift frontier faith-warriors raised by high Faith Fervor.' }),
  EU('warrior_monks', 'Saffron Warrior-Monks', 'medieval', 'theology', 'inf', 16, 14, 1, { gold: 80, wood: 12 }, { elite: true, rough: true, manpower: 0.25, men: 600, text: 'Disciplined temple martial-order infantry raised by high Faith Fervor.' }),
  EU('sacred_zealots', 'Sacred Temple Guard', 'iron', 'polytheism', 'inf', 13, 12, 1, { gold: 70, stone: 8 }, { elite: true, manpower: 0.25, men: 600, text: 'Fanatical temple defenders sworn to the ancient gods.' }),

  // ===================== BUILD 2.9 EXPANDED SHIPS, PLANES, ARTILLERY & SUPPORT WEAPONS =====================
  // Ships (+6)
  EU('bireme_galley', 'Bronze Bireme', 'bronze', 'sailing', 'naval', 7, 6, 3, { gold: 48, wood: 24 }, { naval: true, needsHarbor: true, men: 250, text: 'Double-banked bronze ramming warship dominating coastal lanes.' }),
  EU('heavy_quinquereme', 'Heavy Quinquereme', 'iron', 'engineering', 'naval', 12, 11, 3, { gold: 78, wood: 35 }, { naval: true, needsHarbor: true, men: 400, text: 'Towering five-banked classical flagship with boarding bridges.' }),
  EU('fireship_dromon', 'Greek-Fire Dromon', 'medieval', 'shipbuilding', 'naval', 18, 13, 4, { gold: 115, wood: 42 }, { naval: true, needsHarbor: true, men: 350, text: 'Fast incendiary warship spraying burning naphtha across enemy hulls.' }),
  EU('siege_bomb_ketch', 'Siege Bomb Ketch', 'renaissance', 'gunpowder', 'naval', 26, 18, 4, { gold: 175, wood: 55 }, { naval: true, needsHarbor: true, siege: 18, men: 300, text: 'Mortar-armed coastal bombardment vessel built to shatter harbour forts.' }),
  EU('escort_destroyer', 'Torpedo Escort Destroyer', 'industrial', 'dreadnoughts', 'naval', 44, 36, 6, { gold: 310, stone: 85 }, { naval: true, needsHarbor: true, men: 450, text: 'Swift anti-submarine and torpedo-screen escort warship.' }),
  EU('aegis_cruiser', 'Guided-Missile Cruiser', 'modern', 'guided_missiles', 'naval', 78, 72, 6, { gold: 620, stone: 165 }, { naval: true, needsHarbor: true, men: 650, text: 'Fleet air-defence and cruise-missile strike cruiser.' }),

  // Planes (+6)
  EU('recon_biplane', 'Scout Recon Biplane', 'industrial', 'aviation', 'air', 16, 14, 4, { gold: 165, wood: 28 }, { air: true, radius: 130, men: 200, text: 'Artillery-spotting biplane lifting battlefield fog over enemy trenches.' }),
  EU('tactical_dive_bomber', 'Tactical Dive-Bomber', 'industrial', 'aviation', 'air', 38, 22, 4, { gold: 260, stone: 48 }, { air: true, bomber: true, radius: 140, men: 350, text: 'Pinpoint close-air-support dive-bomber shattering enemy armour.' }),
  EU('torpedo_bomber', 'Naval Torpedo-Bomber', 'industrial', 'strategic_bombing', 'air', 42, 24, 4, { gold: 280, stone: 52 }, { air: true, bomber: true, radius: 155, men: 350, text: 'Low-altitude maritime strike aircraft built to sink capital ships.' }),
  EU('interceptor_jet', 'Supersonic Interceptor', 'modern', 'jet_engines', 'air', 68, 52, 5, { gold: 460, stone: 95 }, { air: true, radius: 210, men: 400, text: 'High-altitude Mach-2 interceptor built to sweep enemy bombers.' }),
  EU('gunship_ac130', 'Heavy Spectre Gunship', 'modern', 'radar', 'air', 72, 46, 4, { gold: 520, stone: 105 }, { air: true, bomber: true, radius: 195, men: 500, text: 'Orbiting side-firing cannon gunship providing devastating ground support.' }),
  EU('orbital_gunship', 'Exo-Atmosphere Gunship', 'future', 'starfighters', 'air', 112, 84, 5, { gold: 780, stone: 160 }, { air: true, bomber: true, radius: 290, men: 600, text: 'Armoured orbital dropship-gunship saturating planetary fronts with plasma fire.' }),

  // Artillery (+6)
  EU('scorpion_ballista', 'Scorpion Bolt-Thrower', 'iron', 'siege_craft', 'siege', 13, 6, 1, { gold: 65, wood: 28 }, { siege: 14, men: 400, text: 'Precision torsion artillery skewering heavy infantry and battlements.' }),
  EU('bombard_mortar', 'Great Siege Bombard', 'medieval', 'gunpowder', 'siege', 22, 8, 1, { gold: 130, stone: 38 }, { siege: 24, men: 500, text: 'Massive cast-iron mortar hurling stone shot through castle walls.' }),
  EU('flying_horse_artillery', 'Flying Horse Artillery', 'renaissance', 'military_drill', 'arty', 28, 12, 2, { gold: 175, stone: 32 }, { mounted: true, siege: 14, men: 800, text: 'Fast horse-drawn field batteries galloping to support cavalry flanks.' }),
  EU('railway_siege_gun', 'Super-Heavy Railway Gun', 'industrial', 'railways', 'siege', 54, 16, 1, { gold: 380, stone: 95 }, { siege: 42, men: 1200, text: 'Colossal rail-mounted siege cannon crushing fortresses from miles away.' }),
  EU('sp_howitzer', 'Self-Propelled Howitzer', 'modern', 'combined_arms', 'arty', 66, 28, 3, { gold: 460, stone: 95 }, { siege: 26, men: 1800, text: 'Tracked armoured howitzer keeping pace with modern tank spearheads.' }),
  EU('orbital_mass_driver', 'Kinetic Mass-Driver Battery', 'future', 'railguns', 'siege', 138, 56, 2, { gold: 980, stone: 240 }, { siege: 52, men: 1200, text: 'Electromagnetic hyper-velocity artillery punching through shield domes.' }),

  // Support Weapons (+6)
  EU('flamethrower_team', 'Assault Flamethrower Corps', 'industrial', 'chemistry', 'support', 18, 12, 1, { gold: 145, stone: 22 }, { men: 1200, support: { attackPct: 16, siegePct: 28 }, cover: 8, text: 'Trench-clearing incendiary pioneers breaking fortified pillboxes.' }),
  EU('mortar_company', 'Heavy Mortar Company', 'industrial', 'machine_guns', 'support', 16, 18, 1, { gold: 150, stone: 24 }, { men: 1400, support: { attackPct: 12, defensePct: 16 }, cover: 9, text: 'Indirect-fire trench mortars pinning enemy assaults.' }),
  EU('aa_halftrack', 'Mobile Flak Half-Track', 'industrial', 'motorisation', 'support', 14, 20, 2, { gold: 180, stone: 30 }, { men: 1200, support: { airDefPct: 38, defensePct: 10 }, cover: 10, text: 'Quad-barrelled anti-aircraft half-tracks shielding advancing columns.' }),
  EU('manpads_ad_team', 'MANPADS Air-Defence Team', 'modern', 'guided_missiles', 'support', 18, 28, 2, { gold: 290, stone: 48 }, { men: 1000, support: { airDefPct: 52, defensePct: 12 }, cover: 12, text: 'Shoulder-fired surface-to-air missile squads denying low-altitude strikes.' }),
  EU('electronic_jammer', 'Mobile Jamming & ECM Suite', 'modern', 'electronics', 'support', 16, 32, 2, { gold: 340, stone: 62 }, { men: 800, support: { defensePct: 18, airDefPct: 32, casualtyPct: -12 }, cover: 12, text: 'Disrupts enemy radar, drones, and guided munitions across the front.' }),
  EU('tactical_laser_ciws', 'Point-Defence Laser CIWS', 'future', 'laser_weapons', 'support', 28, 52, 3, { gold: 660, stone: 130 }, { men: 600, support: { airDefPct: 75, defensePct: 24, casualtyPct: -18 }, cover: 15, text: 'Automated laser point-defence intercepting missiles, drones, and artillery.' }),
];

```

---

## FILE 14/14 — `src/data/wonders.js`

```js
/**
 * World Wonders across all 8 eras (Build 1.1 — 24 Wonders).
 * Includes all Seven Wonders of the Ancient World plus legendary recorded-but-lost
 * marvels (Labyrinth of Hawara, Hanging Gardens, House of Wisdom, Porcelain Tower, Amber Room).
 * Inspired by Civilization VI's Wonder system:
 *  - World-unique race (only one nation can complete each Wonder).
 *  - Explicit terrain, coastal, technology, and city-building placement requirements.
 *  - 50% resource salvage refund if another nation finishes first.
 *  - Visible directly on the world map; captured cities transfer the Wonder, razed cities lose it forever.
 */
export const WONDERS = [
  // Ancient Era (includes Great Pyramid, Hanging Gardens, Labyrinth of Hawara)
  {
    id: 'great_pyramid', name: 'Great Pyramid of Giza', era: 'ancient', requires: 'masonry',
    terrains: ['desert', 'plains'], coastal: false, building: null,
    cost: { gold: 90, stone: 45 }, turns: 8, legacy: 15, glyph: '▲',
    effects: { stonePct: 20, goldPct: 10, stability: 4 },
    quote: 'Man fears time, but time fears the pyramids.',
    text: 'One of the Seven Ancient Wonders. +20% stone, +10% gold, +4 stability.'
  },
  {
    id: 'stonehenge', name: 'Great Megalith Circle', era: 'ancient', requires: 'mysticism',
    terrains: ['plains', 'woodland'], coastal: false, building: null,
    cost: { gold: 80, stone: 40 }, turns: 7, legacy: 15, glyph: '◎',
    effects: { influencePct: 25, stability: 6 },
    quote: 'Stones raised to measure the turning of the heavens.',
    text: 'Sacred astronomical ring of standing stones. +25% influence, +6 stability.'
  },
  {
    id: 'labyrinth_hawara', name: 'Labyrinth of Hawara', era: 'ancient', requires: 'masonry',
    terrains: ['desert', 'plains'], coastal: false, building: null,
    cost: { gold: 95, stone: 50 }, turns: 8, legacy: 18, glyph: '⊞',
    effects: { goldPct: 15, researchPct: 15, stability: 4 },
    quote: 'Herodotus swore its three thousand chambers surpassed even the pyramids.',
    text: 'Lost Wonder recorded by classical historians, never fully excavated. +15% gold, +15% research, +4 stability.'
  },
  {
    id: 'hanging_gardens', name: 'Hanging Gardens of Babylon', era: 'ancient', requires: 'irrigation',
    terrains: ['desert', 'plains', 'woodland'], coastal: false, building: null,
    cost: { gold: 120, stone: 50 }, turns: 9, legacy: 20, glyph: '❀',
    effects: { foodPct: 22, stability: 6 },
    quote: 'A terraced mountain of green raised above the sun-baked plain.',
    text: 'Seven Ancient Wonders — famously recorded, never definitively found. +22% food, +6 stability.'
  },
  // Bronze Era (Temple of Artemis, Statue of Zeus, Colossus of Rhodes)
  {
    id: 'temple_of_artemis', name: 'Temple of Artemis at Ephesus', era: 'bronze', requires: 'polytheism',
    terrains: ['woodland', 'plains'], coastal: false, building: null,
    cost: { gold: 130, stone: 55 }, turns: 9, legacy: 20, glyph: '⛫',
    effects: { foodPct: 15, influencePct: 20, stability: 5 },
    quote: 'When I saw the house of Artemis mounted to the clouds, all other marvels lost their brilliance.',
    text: 'One of the Seven Ancient Wonders. Marble sanctuary of the hunt. +15% food, +20% influence, +5 stability.'
  },
  {
    id: 'statue_of_zeus', name: 'Statue of Zeus at Olympia', era: 'bronze', requires: 'bronze_working',
    terrains: null, coastal: false, building: 'barracks',
    cost: { gold: 135, stone: 55 }, turns: 9, legacy: 20, glyph: '⚡',
    effects: { attackPct: 12, influencePct: 15, manpowerPct: 10 },
    quote: 'Ivory and gold enthroned, as if the Thunderer himself filled the temple.',
    text: 'One of the Seven Ancient Wonders. Requires a Barracks. +12% attack, +15% influence, +10% manpower.'
  },
  {
    id: 'colossus', name: 'Colossus of Rhodes', era: 'bronze', requires: 'sailing',
    terrains: null, coastal: true, building: null,
    cost: { gold: 140, stone: 50 }, turns: 9, legacy: 20, glyph: '⚓',
    effects: { tradePct: 30, navalPct: 15 },
    quote: 'A bronze beacon standing astride the sea lanes of the world.',
    text: 'One of the Seven Ancient Wonders. Requires a coastal city. +30% trade, +15% naval strength.'
  },
  // Iron Era (Mausoleum at Halicarnassus, Lighthouse of Alexandria, Great Library, Colosseum)
  {
    id: 'mausoleum_halicarnassus', name: 'Mausoleum at Halicarnassus', era: 'iron', requires: 'construction',
    terrains: null, coastal: true, building: null,
    cost: { gold: 165, stone: 70 }, turns: 10, legacy: 25, glyph: '♜',
    effects: { influencePct: 20, goldPct: 15, stonePct: 15 },
    quote: 'A tomb so grand its ruler’s name became the word for every monument after.',
    text: 'One of the Seven Ancient Wonders. Requires a coastal city. +20% influence, +15% gold, +15% stone.'
  },
  {
    id: 'lighthouse_alexandria', name: 'Lighthouse of Alexandria', era: 'iron', requires: 'sailing',
    terrains: null, coastal: true, building: 'harbor',
    cost: { gold: 160, stone: 70 }, turns: 10, legacy: 25, glyph: '☼',
    effects: { tradePct: 35, navalPct: 20 },
    quote: 'Its mirror flame guided ships from thirty miles beyond the horizon.',
    text: 'One of the Seven Ancient Wonders. Requires a Harbor. +35% trade, +20% naval strength.'
  },
  {
    id: 'great_library', name: 'Great Library of Alexandria', era: 'iron', requires: 'writing',
    terrains: null, coastal: false, building: 'library',
    cost: { gold: 170, stone: 65 }, turns: 10, legacy: 25, glyph: '◈',
    effects: { researchPct: 25, influencePct: 15 },
    quote: 'Every scroll gathered under one roof is a candle against the dark.',
    text: 'Universal archive of the classical world. Requires a Library. +25% research, +15% influence.'
  },
  {
    id: 'colosseum', name: 'Grand Colosseum', era: 'iron', requires: 'construction',
    terrains: null, coastal: false, building: 'barracks',
    cost: { gold: 180, stone: 75 }, turns: 10, legacy: 25, glyph: '⬡',
    effects: { stability: 12, manpowerPct: 15 },
    quote: 'While the great arena stands, the heart of the empire endures.',
    text: 'Monumental stone amphitheatre. Requires a Barracks. +12 stability, +15% manpower.'
  },
  // Medieval Era (Grand Basilica, House of Wisdom, Highland Citadel)
  {
    id: 'hagia_sophia', name: 'Grand Basilica', era: 'medieval', requires: 'theology',
    terrains: null, coastal: false, building: 'temple',
    cost: { gold: 240, stone: 95 }, turns: 11, legacy: 30, glyph: '✦',
    effects: { influencePct: 25, stability: 10 },
    quote: 'A dome hung from heaven as if by a golden chain.',
    text: 'Domed cathedral of faith and statecraft. Requires a Temple. +25% influence, +10 stability.'
  },
  {
    id: 'house_of_wisdom', name: 'House of Wisdom (Baghdad)', era: 'medieval', requires: 'scholasticism',
    terrains: null, coastal: false, building: 'library',
    cost: { gold: 245, stone: 90 }, turns: 11, legacy: 32, glyph: '✧',
    effects: { researchPct: 28, influencePct: 15 },
    quote: 'They say the Tigris ran black with ink when its shelves were lost to history.',
    text: 'Legendary lost medieval academy — no physical remains ever found. Requires a Library. +28% research, +15% influence.'
  },
  {
    id: 'machu_picchu', name: 'Highland Citadel', era: 'medieval', requires: 'engineering',
    terrains: ['mountains'], coastal: false, building: null,
    cost: { gold: 250, stone: 105 }, turns: 11, legacy: 30, glyph: '⛰',
    effects: { goldPct: 20, defensePct: 18 },
    quote: 'Carved where the clouds meet the peaks, beyond the reach of armies.',
    text: 'Cloud-line royal sanctuary. Requires Mountains. +20% gold, +18% defense.'
  },
  // Renaissance Era (Porcelain Tower of Nanjing, Grand Observatory, Forbidden Palace)
  {
    id: 'porcelain_tower', name: 'Porcelain Tower of Nanjing', era: 'renaissance', requires: 'guilds',
    terrains: ['plains', 'woodland'], coastal: false, building: null,
    cost: { gold: 310, stone: 110 }, turns: 11, legacy: 35, glyph: '❖',
    effects: { researchPct: 20, tradePct: 25, stability: 6 },
    quote: 'Nine stories of white porcelain and hanging lamps, glittering like a lantern over the river.',
    text: 'Famed lost marvel destroyed in the 19th century. +20% research, +25% trade, +6 stability.'
  },
  {
    id: 'grand_observatory', name: 'Grand Observatory', era: 'renaissance', requires: 'astronomy',
    terrains: null, coastal: false, building: 'university',
    cost: { gold: 320, stone: 110 }, turns: 11, legacy: 35, glyph: '☄',
    effects: { researchPct: 25, navalPct: 20 },
    quote: 'To chart the stars is to chart every ocean beneath them.',
    text: 'Celestial navigation and astronomy hall. Requires a University. +25% research, +20% naval.'
  },
  {
    id: 'forbidden_palace', name: 'Imperial Forbidden Palace', era: 'renaissance', requires: 'civil_service',
    terrains: null, coastal: false, building: null,
    cost: { gold: 340, stone: 120 }, turns: 12, legacy: 35, glyph: '♛',
    effects: { influencePct: 30, goldPct: 15, stability: 8 },
    quote: 'Nine thousand halls of state, ordered by mandate and ceremony.',
    text: 'Walled imperial court and chancellery. +30% influence, +15% gold, +8 stability.'
  },
  // Industrial Era (The Amber Room, Iron Sky-Tower, Interoceanic Canal)
  {
    id: 'amber_room', name: 'The Amber Room', era: 'industrial', requires: 'industrialization',
    terrains: null, coastal: false, building: null,
    cost: { gold: 420, stone: 120 }, turns: 11, legacy: 42, glyph: '◆',
    effects: { goldPct: 25, influencePct: 25, stability: 8 },
    quote: 'Six tons of carved Baltic amber and gold leaf — vanished into the smoke of war.',
    text: 'The "Eighth Wonder" lost in WWII and never found. +25% gold, +25% influence, +8 stability.'
  },
  {
    id: 'eiffel_tower', name: 'Iron Sky-Tower', era: 'industrial', requires: 'steel',
    terrains: null, coastal: false, building: 'factory',
    cost: { gold: 440, stone: 140 }, turns: 12, legacy: 40, glyph: '⟁',
    effects: { influencePct: 30, goldPct: 20 },
    quote: 'Wrought iron laced into the sky, proving what an age of industry can dare.',
    text: 'World exposition steel spire. Requires a Factory. +30% influence, +20% gold.'
  },
  {
    id: 'grand_canal', name: 'Interoceanic Canal', era: 'industrial', requires: 'steam_power',
    terrains: null, coastal: true, building: null,
    cost: { gold: 480, stone: 150 }, turns: 13, legacy: 40, glyph: '≈',
    effects: { tradePct: 40, goldPct: 20 },
    quote: 'The land divided, the oceans united.',
    text: 'Continental shipping canal. Requires a coastal city. +40% trade, +20% gold.'
  },
  // Modern Era
  {
    id: 'world_assembly_hall', name: 'World Assembly Hall', era: 'modern', requires: 'international_law',
    terrains: null, coastal: false, building: null,
    cost: { gold: 560, stone: 160 }, turns: 12, legacy: 45, glyph: '❂',
    effects: { influencePct: 35, stability: 12 },
    quote: 'A parliament of nations built so the guns might fall silent.',
    text: 'Global diplomatic headquarters. +35% influence, +12 stability.'
  },
  {
    id: 'amundsen_station', name: 'Polar Research Station', era: 'modern', requires: 'computers',
    terrains: ['arctic', 'mountains'], coastal: false, building: null,
    cost: { gold: 580, stone: 160 }, turns: 12, legacy: 45, glyph: '❄',
    effects: { researchPct: 30, goldPct: 15 },
    quote: 'At the edge of the ice, science measures the pulse of the planet.',
    text: 'Extreme-climate laboratory. Requires Arctic or Mountains. +30% research, +15% gold.'
  },
  // Future Era
  {
    id: 'orbital_ring_anchor', name: 'Equatorial Space Tether', era: 'future', requires: 'orbital_mechanics',
    terrains: null, coastal: true, building: null,
    cost: { gold: 760, stone: 220 }, turns: 14, legacy: 60, glyph: '⟐',
    effects: { goldPct: 35, researchPct: 30 },
    quote: 'A ribbon of carbon climbing from the sea to the stars.',
    text: 'Surface-to-orbit mass elevator. Requires a coastal city. +35% gold, +30% research.'
  },
  {
    id: 'solar_aegis_array', name: 'Solar Aegis Array', era: 'future', requires: 'fusion_power',
    terrains: null, coastal: false, building: null,
    cost: { gold: 820, stone: 240 }, turns: 14, legacy: 60, glyph: '☀',
    effects: { attackPct: 20, defensePct: 20, researchPct: 25 },
    quote: 'Starlight harnessed not merely to light cities, but to shield a world.',
    text: 'Planetary fusion-shield lattice. +20% attack, +20% defense, +25% research.'
  },
];

export const WONDER_BY_ID = Object.fromEntries(WONDERS.map(w => [w.id, w]));
export const WONDER_REFUND_RATIO = 0.5; // Civ 6 salvage rule: 50% refund when beaten in a Wonder race

```

---
