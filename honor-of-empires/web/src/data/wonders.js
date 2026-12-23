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
  // Industrial Era (The Amber Room, Iron Sky-Tower, Great Ship Canal)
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
    id: 'grand_canal', name: 'Great Ship Canal', era: 'industrial', requires: 'steam_power',
    terrains: null, coastal: true, building: null,
    cost: { gold: 480, stone: 150 }, turns: 13, legacy: 40, glyph: '≈',
    effects: { tradePct: 40, goldPct: 20 },
    quote: 'Bring the sea to the city, and the world will follow.',
    text: 'Brings ocean ships to the docks of one city. Requires a coastal city. +40% trade, +20% gold.'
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
