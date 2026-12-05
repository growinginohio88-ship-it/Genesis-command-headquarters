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
    baseEffects: { attackPct: 8, defensePct: 8, manpowerPct: 10, warExhaustionPct: -10 },
    preferredTraits: ['tactician', 'conqueror', 'engineer'],
    text: 'Strengthens armies and sharpens automated generals and fronts.'
  },
  {
    id: 'treasury',
    titles: { ancient: 'Master of Stores', medieval: 'High Treasurer', modern: 'Minister of Finance', future: 'Director of Economics' },
    unlockEra: 'bronze', unlockTech: 'currency',
    area: 'Treasury, Trade & Markets',
    baseEffects: { goldPct: 14, tradePct: 18, taxTolerance: 5 },
    preferredTraits: ['merchant', 'administrator'],
    text: 'Expands trade revenue and national treasury efficiency, and lets taxes run 5 points higher without unrest.'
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
