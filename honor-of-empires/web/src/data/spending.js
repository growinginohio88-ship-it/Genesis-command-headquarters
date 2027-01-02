/**
 * Ways to spend a full treasury (CEO, 22 Dec 2026: "that much gold is fine, we need more ways to spend it").
 * Bonuses are left alone; instead gold buys things. Every option opens with a technology and changes its name with
 * the age. Nothing here is forced on a nation: a poor realm can ignore all of it.
 *
 *   Programmes      yearly budgets, paid as a share of gold income, three funding levels each
 *   Overtime        finish the first work in a city's queue this turn, or hurry a wonder by one turn
 *   Hired companies trained soldiers for gold alone: no manpower and no strategic resources
 *   Land purchase   buy a border province from a nation that is willing to sell
 *   Great projects  permanent works that cost several turns of a large nation's income (DECISIONS)
 */
import { ERA_IDS } from './spending_ages.js';

/** Share of gold income each funding level costs. */
export const FUNDING = [0, 0.04, 0.08, 0.14];
export const FUNDING_NAMES = ['Off', 'Modest', 'Generous', 'Lavish'];

/**
 * Development: from the Industrial Age a technology is not only thought up but built, tested and staffed. While it is
 * studied the nation pays a share of its gold income, more in each age and more for the deeper technologies of an age.
 * With an empty treasury the work goes on at reduced speed. usual: the research cost of an ordinary technology of the age.
 */
export const DEVELOPMENT = { unpaid: 0.6, industrial: { share: 0.04, usual: 700 }, modern: { share: 0.08, usual: 1000 }, future: { share: 0.13, usual: 1500 }, least: 0.6, most: 2 };
export const developmentShare = tech => { const d = tech && DEVELOPMENT[tech.era]; return d ? d.share * Math.max(DEVELOPMENT.least, Math.min(DEVELOPMENT.most, (tech.cost || d.usual) / d.usual)) : 0; };

/** Advanced equipment and works cost more gold than their age's ordinary ones; the later the technology, the dearer. */
export const ADVANCED = { modern: [1, 1.35], future: [1.4, 2.1] };

const N = (...names) => Object.fromEntries(ERA_IDS.map((e, i) => [e, names[Math.min(i, names.length - 1)]]));
export const PROGRAMMES = [
  { id: 'works', requires: 'construction', name: 'Public works',
    names: N('Work Gangs', 'Royal Work Gangs', 'Public Works', 'Bridge and Mill Guilds', 'Crown Works', 'Board of Public Works', 'Infrastructure Fund', 'Autonomous Works Corps'),
    levels: [null, { heal: 1, repair: 1, integrate: 0.4 }, { heal: 2, repair: 2, integrate: 0.8 }, { heal: 4, repair: 4, integrate: 1.5 }],
    line: (l) => `Each turn, in every province: −${l.heal} devastation, −${l.repair} city damage, +${l.integrate} integration. Poorer lands catch up with the rich faster and further.` },
  { id: 'court', requires: 'code_of_laws', name: 'Court and culture',
    names: N('Feasts', 'Royal Household', 'Games and Theaters', 'Royal Court', 'Patronage of the Arts', 'National Institutions', 'Culture Ministry', 'World Culture Network'),
    levels: [null, { influence: 0.4, stability: 1 }, { influence: 0.9, stability: 2 }, { influence: 1.6, stability: 4 }],
    line: (l) => `+${l.influence} influence a year (more in later ages) and +${l.stability} stability.` },
  { id: 'envoys', requires: 'envoys', name: 'Embassies and gifts',
    names: N('Messengers', 'Royal Envoys', 'Envoys and Gifts', 'Heralds and Gifts', 'Resident Embassies', 'Diplomatic Service', 'Foreign Aid', 'Stellar Diplomatic Corps'),
    levels: [null, { opinion: 0.6, cap: 8 }, { opinion: 1.2, cap: 14 }, { opinion: 2, cap: 20 }],
    line: (l) => `Every nation you are at peace with slowly warms to you, up to +${l.cap} opinion.` },
  { id: 'training', requires: 'phalanx_drill', name: 'Army training',
    names: N('Drill', 'Drill Grounds', 'Professional Pay', 'Knightly Training', 'Drill Regulations', 'Army Maneuvers', 'Training Commands', 'Combat Simulation'),
    levels: [null, { xp: 0.04, cap: 2 }, { xp: 0.08, cap: 3 }, { xp: 0.14, cap: 4 }],
    line: (l) => `Armies that are not fighting gain experience every turn, up to rank ${l.cap}. Battles take them further.` },
  { id: 'health', requires: 'herbalism', name: 'Health and settlement',
    names: N('Healers', 'Healers', 'Baths and Healers', 'Hospitals of Mercy', 'Quarantine Stations', 'Public Health Board', 'National Health Fund', 'Universal Genome Care'),
    levels: [null, { growthPct: 10, disasterPct: -5 }, { growthPct: 20, disasterPct: -12 }, { growthPct: 35, disasterPct: -20 }],
    line: (l) => `+${l.growthPct}% growth and ${-l.disasterPct}% less harm from disasters.` },
  { id: 'inspectors', requires: 'civil_service', name: 'Inspectors and governors',
    names: N('Stewards', 'Stewards', 'Provincial Inspectors', 'Royal Justices', 'Intendants', 'Civil Service Board', 'Audit Office', 'Transparent Ledger Office'),
    levels: [null, { adminCapacity: 3 }, { adminCapacity: 6 }, { adminCapacity: 10 }],
    line: (l) => `+${l.adminCapacity} governing capacity.` },
];
export const PROGRAMME_BY_ID = Object.fromEntries(PROGRAMMES.map(p => [p.id, p]));

/** Overtime. The price is the unbuilt part of the work again, plus a wage for each turn skipped. */
export const OVERTIME = { requires: 'currency', wage: [6, 10, 14, 20, 30, 60, 110, 220], materialValue: 0.6, wonderTurns: 4 };

/** Hired companies. Names follow history: free companies, foreign regiments, military contractors. */
export const COMPANIES = {
  requires: 'coinage', cooldown: 4, premium: 2.2, minUnits: 2, perTerritories: 12, maxUnits: 8, rank: 2,
  names: N('Hired Warriors', 'Hired Spears', 'Mercenary Company', 'Free Company', 'Condottieri', 'Foreign Regiment', 'Military Contractors', 'Contract Legion'),
};

/** Buying land. A real practice from the Middle Ages (Avignon 1348) to Louisiana (1803) and Alaska (1867). */
export const LAND_SALE = {
  requires: 'banking', turnsOfIncome: 45, floor: [60, 100, 160, 260, 500, 1200, 2200, 5000], minOpinion: -10,
  maxCityLevel: 3, minSellerLands: 4, buyerCooldown: 8, sellerCooldown: 12, integration: 60, coreMarkup: 1.5,
  wonderOpinion: 40, wonderMarkup: 4,   // a province with a World Wonder: only to a friend, near or far, and dearly
};

/** Great projects: permanent works that cost several turns of a large nation's income. Read as national decisions. */
const G = (id, name, category, requires, gold, stone, effects, text, extra = {}) =>
  ({ id, name, category, requires, cost: { gold, ...(stone ? { stone } : {}) }, cooldown: 0, project: true, grand: true, effects, text, ...extra });
export const GREAT_PROJECTS = [
  G('grand_palace', 'Grand Palace', 'administration', 'construction', 900, 150, { influence: 0.5, stability: 2 }, 'Permanent: +0.5 influence a year and +2 stability.'),
  G('caravan_stations', 'Chain of Caravan Stations', 'economy', 'caravans', 800, 80, { tradePct: 8, adminCapacity: 1 }, 'Permanent: +8% trade and room for 1 more provinces.'),
  G('imperial_roads', 'Imperial Road System', 'infrastructure', 'engineering', 1600, 200, { integration: 1, adminCapacity: 3 }, 'Roads to fifteen more provinces at once. Permanent: +1% new land settled a year, room for 3 more provinces.', { special: 'build_roads', amount: 15 }),
  G('veteran_colonies', 'Veteran Colonies', 'military', 'professional_soldiers', 1400, 80, { manpowerPct: 6, adminCapacity: 2, stability: 1 }, 'Permanent: +6% manpower, room for 2 more provinces, +1 stability.'),
  G('crown_castles', 'Ring of Crown Castles', 'military', 'castles', 1800, 300, { defensePct: 4, stability: 1 }, 'Raise the walls of three frontier cities a step. Permanent: +4% defense, +1 stability.', { special: 'fortify_frontier' }),
  G('royal_hospitals', 'Royal Hospitals', 'agriculture', 'field_medicine', 1500, 120, { growthPct: 6, disasterPct: -10, warExhaustionPct: -5 }, 'Permanent: +6% growth, 10% less harm from disasters, 5% less war exhaustion.'),
  G('great_palace_gardens', 'Royal Palace and Gardens', 'administration', 'absolutism', 3600, 300, { influence: 1, stability: 3 }, 'Permanent: +1 influence a year and +3 stability.'),
  G('national_arsenal', 'National Arsenal', 'military', 'standing_armies', 3200, 250, { manpowerPct: 6, navalPct: 5, buildSpeed: 4 }, 'Permanent: +6% manpower, +5% naval strength, +4% build speed.'),
  G('deep_water_ports', 'Deep-Water Ports', 'infrastructure', 'steel', 9000, 500, { tradePct: 12, navalPct: 5 }, 'Dredged channels and stone breakwaters. Permanent: +12% trade and +5% naval strength.'),
  G('clean_water', 'Clean Water and Sewers', 'infrastructure', 'sanitation', 7500, 350, { growthPct: 8, disasterPct: -15, stability: 2 }, 'Permanent: +8% growth, 15% less harm from disasters, +2 stability.'),
  G('national_schools', 'Schools for Every Child', 'education', 'public_education', 8000, 250, { influence: 1, stability: 2, gpTalent: 0.4 }, 'Permanent: +1 influence a year, +2 stability, more candidates for the Great People pool.'),
  G('motorways', 'National Motorways', 'infrastructure', 'consumer_markets', 14000, 500, { integration: 1, buildSpeed: 6 }, 'Railways or motor roads to twelve provinces with roads. Permanent: +1% new land settled a year, +6% build speed.', { special: 'build_rail', amount: 12 }),
  G('health_service', 'National Health Service', 'agriculture', 'antibiotics', 16000, 250, { growthPct: 10, stability: 3, warExhaustionPct: -8 }, 'Permanent: +10% growth, +3 stability, 8% less war exhaustion.'),
  G('moon_landing', 'Moon Landing Program', 'space', 'space_flight', 24000, 200, { influence: 2.5, stability: 2, gpTalent: 0.4 }, 'Permanent: +2.5 influence a year, +2 stability, more candidates for the Great People pool.'),
  G('missile_defence', 'National Missile Defense', 'military', 'guided_missiles', 20000, 300, { defensePct: 5, stability: 1 }, 'Permanent: +5% defense and +1 stability.'),
  G('sea_walls', 'Planetary Sea Walls', 'infrastructure', 'climate_engineering', 45000, 800, { disasterPct: -25, growthPct: 6, stability: 2 }, 'Permanent: 25% less harm from disasters, +6% growth, +2 stability.'),
  G('orbital_solar', 'Orbital Solar Farms', 'space', 'orbital_mechanics', 60000, 600, { buildSpeed: 15, influence: 1.5 }, 'Permanent: +15% build speed and +1.5 influence a year.'),
  G('citizens_dividend', 'Citizens’ Endowment', 'economy', 'global_network', 80000, 0, { stability: 5, growthPct: 6, influence: 1.5 }, 'Permanent: +5 stability, +6% growth, +1.5 influence a year.'),
];
