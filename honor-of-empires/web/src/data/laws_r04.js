/**
 * R04 — Laws and decisions (Claude, 5 Dec 2026). Quality first: about 100 laws and 60 decisions (CEO note), each
 * with a trade-off and, for decisions, a resource cost, so decisions become the main sink for surplus wood, stone,
 * food and gold.
 *
 * Law fields (all optional except id/name/category/requires/effects/text):
 *  category   agriculture | economy | military | faith | education | administration | diplomacy | infrastructure | industry | space
 *  group      exclusive group: enacting one law of a group replaces the others in it
 *  govs       only these governments may keep the law (it lapses on a change of government)
 *  notGovs    these governments may not
 *  requiresLaw / excludes   other laws needed / forbidden
 * Effect keys are the ones the sim reads, plus statecraft keys with consumers in this refinement:
 *  adminCapacity (R06 governing capacity), gpTalent and clergyPosts (R02), lawSlots (law capacity below).
 */

/** Categories and exclusive groups for the 58 laws that already existed. */
export const EXISTING_LAW_META = {
  warrior_code: { category: 'military' }, clan_assemblies: { category: 'administration', govs: null },
  sacred_kingship: { category: 'faith' }, horse_culture: { category: 'military' }, sea_charter: { category: 'economy' },
  temple_economy: { category: 'faith' }, conscription: { category: 'military', group: 'service' },
  land_grants: { category: 'agriculture', group: 'land_tenure' }, open_markets: { category: 'economy', group: 'trade_policy' },
  primogeniture: { category: 'administration', group: 'succession' }, serfdom: { category: 'agriculture', group: 'land_tenure' },
  religious_tolerance: { category: 'faith', group: 'religion_policy' }, press_freedom: { category: 'education', group: 'press' },
  standing_army: { category: 'military' }, mercantile_charter: { category: 'economy' }, free_trade: { category: 'economy', group: 'trade_policy' },
  mass_mobilisation: { category: 'military', group: 'service' }, harsh_rule: { category: 'administration' },
  harvest_tithe: { category: 'agriculture' }, granary_ledger: { category: 'agriculture' }, solar_festivals: { category: 'faith' },
  kinship_arbitration: { category: 'administration' }, deep_mining_charter: { category: 'industry' }, royal_scribal_archive: { category: 'education' },
  geometric_surveying: { category: 'infrastructure' }, diplomatic_envoys: { category: 'diplomacy' }, imperial_census: { category: 'administration' },
  standardised_coinage: { category: 'economy' }, four_crop_mandate: { category: 'agriculture' }, academy_of_logic: { category: 'education' },
  road_corvee: { category: 'infrastructure' }, canon_law_courts: { category: 'faith' }, chartered_banks: { category: 'economy' },
  watermill_guilds: { category: 'industry' }, cathedral_patronage: { category: 'faith' }, royal_arts_patronage: { category: 'education' },
  merit_bureaucracy: { category: 'administration' }, treasury_audit: { category: 'economy' }, enclosure_acts: { category: 'agriculture', group: 'land_tenure' },
  assembly_mobilisation: { category: 'industry' }, free_market_charter: { category: 'economy', group: 'trade_policy' },
  compulsory_schooling: { category: 'education' }, global_trade_accord: { category: 'diplomacy' }, automated_logistics: { category: 'industry' },
  universal_healthcare: { category: 'infrastructure' }, civic_welfare_compact: { category: 'economy', group: 'economic_model' },
  neural_commons: { category: 'education' }, post_scarcity_dividend: { category: 'economy', group: 'economic_model' },
  agro_dome_mandate: { category: 'agriculture' }, forestry_rights: { category: 'industry' }, brickmakers_guild: { category: 'industry' },
  coastal_watch: { category: 'military' }, emergency_granaries: { category: 'agriculture' }, martial_honour: { category: 'military' },
  selective_service: { category: 'military', group: 'service' }, veterans_pensions: { category: 'military' },
  state_propaganda: { category: 'education', group: 'press' }, reserve_forces: { category: 'military' },
};

const MONARCHIES = ['monarchy', 'feudal_monarchy', 'absolute_monarchy', 'constitutional_monarchy', 'despotic_empire'];
const TRIBAL = ['tribal_council', 'tribal_despotism', 'chiefdom', 'tribal_horde'];
const REPUBLICS = ['republic', 'democratic_republic', 'city_state'];

export const LAWS_R04 = [
  // agriculture
  { id: 'communal_granaries', name: 'Communal Granaries', category: 'agriculture', requires: 'agriculture', effects: { foodPct: 8, disasterPct: -10, goldPct: -3 }, text: '+8% food, disasters do 10% less harm; −3% gold.' },
  { id: 'irrigation_edicts', name: 'Irrigation Edicts', category: 'agriculture', requires: 'irrigation', effects: { foodPct: 12, stonePct: -5 }, text: 'Every village digs its canals: +12% food; −5% stone.' },
  { id: 'fishing_rights', name: 'Fishing Rights', category: 'agriculture', requires: 'fishing', effects: { coastalFoodPct: 15, tradePct: -3 }, text: '+15% food on the coast; −3% trade.' },
  { id: 'land_reform', name: 'Land Reform', category: 'agriculture', group: 'land_tenure', requires: 'democracy', notGovs: ['feudal_monarchy'], effects: { growthPct: 10, stability: 4, goldPct: -5 }, text: 'Land to those who till it: +10% growth, +4 stability; −5% gold.' },
  { id: 'collective_farms', name: 'Collective Farms', category: 'agriculture', group: 'land_tenure', requires: 'socialism', govs: ['vanguard_state'], effects: { foodPct: 15, growthPct: -5, stability: -3 }, text: '+15% food; −5% growth, −3 stability.' },
  { id: 'farm_subsidies', name: 'Farm Subsidies', category: 'agriculture', requires: 'green_revolution', effects: { foodPct: 15, growthPct: 5, goldPct: -6 }, text: '+15% food, +5% growth; −6% gold.' },
  // economy
  { id: 'coin_debasement', name: 'Coin Debasement', category: 'economy', requires: 'coinage', effects: { goldPct: 15, stability: -4, tradePct: -5 }, text: 'Stretch the silver: +15% gold; −4 stability, −5% trade.' },
  { id: 'protectionism', name: 'Protectionist Tariffs', category: 'economy', group: 'trade_policy', requires: 'industrialization', effects: { goldPct: 10, buildSpeed: 5, tradePct: -15 }, text: 'Shield home industry: +10% gold, +5% build speed; −15% trade.' },
  { id: 'progressive_tax', name: 'Progressive Taxation', category: 'economy', requires: 'economics', effects: { goldPct: 8, stability: 3, growthPct: -3, taxTolerance: 10 }, text: '+8% gold, +3 stability, and taxes up to 10 points above 50% cost nothing; −3% growth.' },
  { id: 'central_bank', name: 'Central Bank', category: 'economy', requires: 'banking_houses', effects: { goldPct: 8, tradePct: 5, upkeepPct: -5, influence: -0.2 }, text: '+8% gold, +5% trade, −5% upkeep; −0.2 influence/yr.' },
  { id: 'laissez_faire', name: 'Laissez-Faire', category: 'economy', group: 'economic_model', requires: 'economics', effects: { goldPct: 12, tradePct: 5, stability: -5 }, text: '+12% gold, +5% trade; −5 stability.' },
  { id: 'mixed_economy', name: 'Mixed Economy', category: 'economy', group: 'economic_model', requires: 'welfare_state', effects: { goldPct: 5, stability: 4, tradePct: -3 }, text: '+5% gold, +4 stability; −3% trade.' },
  // military
  { id: 'professional_army', name: 'Professional Army', category: 'military', group: 'service', requires: 'professional_soldiers', effects: { attackPct: 8, defensePct: 4, manpowerPct: -10, upkeepPct: 5 }, text: 'Long-service soldiers: +8% attack, +4% defence; −10% manpower, +5% upkeep.' },
  { id: 'volunteer_army', name: 'All-Volunteer Force', category: 'military', group: 'service', requires: 'democracy', effects: { stability: 4, attackPct: 6, manpowerPct: -15 }, text: '+4 stability, +6% attack; −15% manpower.' },
  { id: 'military_academies', name: 'Military Academies', category: 'military', requires: 'military_drill', effects: { attackPct: 5, defensePct: 5, gpTalent: 0.2, goldPct: -4 }, text: '+5% attack and defence, more officer candidates; −4% gold.' },
  { id: 'fortress_doctrine', name: 'Fortress Doctrine', category: 'military', requires: 'fortification', effects: { defensePct: 12, attackPct: -5 }, text: '+12% defence; −5% attack.' },
  { id: 'naval_act', name: 'Naval Supremacy Act', category: 'military', requires: 'naval_gunnery', effects: { navalPct: 15, goldPct: -5 }, text: '+15% naval strength; −5% gold.' },
  { id: 'air_doctrine', name: 'Air Power Doctrine', category: 'military', requires: 'aviation', effects: { airPct: 15, goldPct: -5 }, text: '+15% air strength; −5% gold.' },
  { id: 'siege_corps', name: 'Royal Siege Corps', category: 'military', requires: 'siege_craft', effects: { siegePct: 15, woodPct: -6 }, text: '+15% siege strength; −6% wood.' },
  // faith
  { id: 'state_orthodoxy', name: 'State Orthodoxy', category: 'faith', group: 'religion_policy', requires: 'theology', effects: { conversion: 0.04, stability: 3, tradePct: -5 }, text: 'One faith for the realm: faster conversion, +3 stability; −5% trade.' },
  { id: 'secularism', name: 'Secular State', category: 'faith', group: 'religion_policy', requires: 'humanism', notGovs: ['theocracy'], effects: { researchPct: 8, influence: -0.3 }, text: '+8% research; −0.3 influence/yr.' },
  { id: 'tithes', name: 'Tithes', category: 'faith', requires: 'temple_rites', effects: { influence: 0.3, clergyPosts: 1, goldPct: -4 }, text: '+0.3 influence/yr and a clergy post; −4% gold.' },
  { id: 'monastic_orders', name: 'Monastic Orders', category: 'faith', requires: 'monastic_libraries', effects: { researchPct: 5, clergyPosts: 1, manpowerPct: -3 }, text: '+5% research and a clergy post; −3% manpower.' },
  { id: 'pilgrim_roads', name: 'Pilgrim Roads', category: 'faith', requires: 'pilgrimages', effects: { tradePct: 8, influence: 0.2, disasterPct: 5 }, text: '+8% trade, +0.2 influence/yr; plagues travel with pilgrims (+5% disaster harm).' },
  { id: 'divine_right', name: 'Divine Right of Kings', category: 'faith', requires: 'divine_kingship', govs: MONARCHIES, effects: { stability: 6, researchPct: -5 }, text: 'The crown answers to heaven alone: +6 stability; −5% research.' },
  { id: 'holy_law', name: 'Holy Law', category: 'faith', requires: 'canon_law', govs: ['theocracy'], effects: { stability: 6, conversion: 0.03, researchPct: -8 }, text: 'Scripture is the law: +6 stability, faster conversion; −8% research.' },
  // education
  { id: 'scribal_schools', name: 'Scribal Schools', category: 'education', requires: 'scribes', effects: { researchPct: 6, gpTalent: 0.3, goldPct: -3 }, text: '+6% research and more candidates for the Great People pool; −3% gold.' },
  { id: 'royal_academy', name: 'Royal Academy of Sciences', category: 'education', requires: 'learned_societies', effects: { researchPct: 10, gpTalent: 0.4, goldPct: -5 }, text: '+10% research, more candidates; −5% gold.' },
  { id: 'open_universities', name: 'Open Universities', category: 'education', requires: 'research_universities', effects: { researchPct: 12, gpTalent: 0.5, stability: -2 }, text: '+12% research, more candidates; students protest (−2 stability).' },
  { id: 'censorship', name: 'Censorship', category: 'education', group: 'press', requires: 'printing_press', effects: { stability: 4, researchPct: -6 }, text: '+4 stability; −6% research.' },
  // administration
  { id: 'provincial_administration', name: 'Provincial Administration', category: 'administration', requires: 'civil_service', effects: { adminCapacity: 4, integration: 1, goldPct: -4 }, text: 'Provinces with their own officials: the realm governs more land; −4% gold.' },
  { id: 'local_autonomy', name: 'Local Autonomy', category: 'administration', group: 'centralisation', requires: 'statecraft', effects: { adminCapacity: 6, stability: 3, goldPct: -8 }, text: 'Let provinces govern themselves: much more governing capacity, +3 stability; −8% gold.' },
  { id: 'centralisation', name: 'Centralisation', category: 'administration', group: 'centralisation', requires: 'absolutism', effects: { goldPct: 10, integration: 1.5, stability: -3 }, text: 'All roads lead to the capital: +10% gold, faster integration; −3 stability.' },
  { id: 'federal_charter', name: 'Federal Charter', category: 'administration', group: 'centralisation', requires: 'democracy', govs: ['democratic_republic', 'constitutional_monarchy', 'republic', 'planetary_hegemony'], effects: { adminCapacity: 8, stability: 4, goldPct: -5 }, text: 'States with their own assemblies: far more governing capacity, +4 stability; −5% gold.' },
  { id: 'regional_capitals', name: 'Regional Capitals', category: 'administration', requires: 'bureaucracy', effects: { adminCapacity: 5, integration: 1, upkeepPct: 5 }, text: 'Second seats of government: more governing capacity, faster integration; +5% upkeep.' },
  { id: 'satrapy_system', name: 'Satrapy System', category: 'administration', requires: 'code_of_laws', govs: ['despotic_empire'], effects: { adminCapacity: 6, integration: 1, stability: -2 }, text: 'Satraps rule the provinces in the king\'s name: more governing capacity; −2 stability.' },
  { id: 'term_limits', name: 'Term Limits', category: 'administration', requires: 'civic_assembly', govs: REPUBLICS, effects: { stability: 4, adminCapacity: 2, influence: -0.2 }, text: '+4 stability, better administration; −0.2 influence/yr.' },
  { id: 'elective_monarchy', name: 'Elective Monarchy', category: 'administration', group: 'succession', requires: 'feudalism', govs: MONARCHIES, effects: { influence: 0.3, stability: -3 }, text: 'The great lords choose the king: +0.3 influence/yr; −3 stability.' },
  // diplomacy
  { id: 'open_borders', name: 'Open Borders', category: 'diplomacy', requires: 'international_law', effects: { tradePct: 10, influence: 0.3, stability: -2 }, text: '+10% trade, +0.3 influence/yr; −2 stability.' },
  { id: 'tributary_system', name: 'Tributary System', category: 'diplomacy', requires: 'trade_leagues', effects: { goldPct: 6, influence: 0.4, tradePct: -5 }, text: 'Neighbours send tribute and gifts: +6% gold, +0.4 influence/yr; −5% trade.' },
  { id: 'resident_embassies', name: 'Resident Embassies', category: 'diplomacy', requires: 'embassies', effects: { influence: 0.5, goldPct: -4 }, text: '+0.5 influence/yr; −4% gold.' },
  // infrastructure
  { id: 'royal_roads', name: 'Royal Roads', category: 'infrastructure', requires: 'road_courts', effects: { integration: 1.5, tradePct: 5, adminCapacity: 2, stonePct: -5 }, text: '+1.5% new land settled/yr, +5% trade, more governing capacity; −5% stone.' },
  { id: 'public_sanitation', name: 'Public Sanitation', category: 'infrastructure', requires: 'sanitation', effects: { growthPct: 8, disasterPct: -15, goldPct: -5 }, text: '+8% growth, disasters do 15% less harm; −5% gold.' },
  { id: 'rail_nationalisation', name: 'Railway Nationalisation', category: 'infrastructure', requires: 'railways', effects: { integration: 1.5, adminCapacity: 3, goldPct: -5 }, text: '+1.5% new land settled/yr, more governing capacity; −5% gold.' },
  // industry
  { id: 'factory_acts', name: 'Factory Acts', category: 'industry', requires: 'industrialization', effects: { stability: 5, buildSpeed: -8 }, text: 'Limits on hours and child labour: +5 stability; −8% build speed.' },
  { id: 'five_year_plans', name: 'Five-Year Plans', category: 'industry', requires: 'socialism', govs: ['vanguard_state'], effects: { buildSpeed: 20, stonePct: 10, tradePct: -10, stability: -3 }, text: '+20% build speed, +10% stone; −10% trade, −3 stability.' },
  { id: 'company_towns', name: 'Company Towns', category: 'industry', requires: 'mass_production', effects: { buildSpeed: 10, goldPct: 6, stability: -4 }, text: '+10% build speed, +6% gold; −4 stability.' },
  // space
  { id: 'space_programme_act', name: 'Space Programme Act', category: 'space', requires: 'space_flight', effects: { spacePct: 20, researchPct: 5, goldPct: -8 }, text: '+20% space programmes, +5% research; −8% gold.' },
  { id: 'colonial_charter_offworld', name: 'Off-World Colonial Charter', category: 'space', requires: 'lunar_industry', effects: { colonialPct: 20, spacePct: 10, stability: -3 }, text: '+20% colonial goods, +10% space programmes; −3 stability.' },
  // government-specific
  { id: 'blood_feud_ban', name: 'Ban on Blood Feuds', category: 'administration', requires: 'kinship', govs: TRIBAL, effects: { stability: 4, attackPct: -4 }, text: 'Wergild replaces vengeance: +4 stability; −4% attack.' },
  { id: 'tumen_system', name: 'Decimal Tumen System', category: 'military', requires: 'horse_archery', govs: ['tribal_horde'], effects: { manpowerPct: 15, attackPct: 5, goldPct: -5 }, text: 'Tens, hundreds, thousands, ten thousands: +15% manpower, +5% attack; −5% gold.' },
  { id: 'martial_law', name: 'Martial Law', category: 'administration', requires: 'combat_engineering', govs: ['military_junta'], effects: { stability: 10, growthPct: -8, tradePct: -8 }, text: '+10 stability; −8% growth, −8% trade.' },
  { id: 'shareholder_charter', name: 'Shareholder Charter', category: 'economy', requires: 'global_finance', govs: ['corporate_directorate'], effects: { goldPct: 12, stability: -3 }, text: '+12% gold; −3 stability.' },
  { id: 'vassal_levies', name: 'Vassal Levies', category: 'military', requires: 'manorialism', govs: ['feudal_monarchy'], effects: { leviesPct: 40, goldPct: -5 }, text: 'Every fief owes knights: much larger levies; −5% gold.' },
  { id: 'court_spectacle', name: 'Court Spectacle', category: 'administration', requires: 'absolutism', govs: ['absolute_monarchy'], effects: { stability: 6, influence: 0.4, goldPct: -8 }, text: 'Keep the nobles busy at court: +6 stability, +0.4 influence/yr; −8% gold.' },
  { id: 'bill_of_rights', name: 'Bill of Rights', category: 'administration', requires: 'parliamentarism', govs: ['constitutional_monarchy', 'democratic_republic'], effects: { stability: 6, growthPct: 4, manpowerPct: -5 }, text: '+6 stability, +4% growth; −5% manpower.' },
  { id: 'merchant_patricians', name: 'Merchant Patricians', category: 'economy', requires: 'trade_leagues', govs: ['city_state', 'republic'], effects: { tradePct: 15, manpowerPct: -8 }, text: 'The great families rule: +15% trade; −8% manpower.' },
  { id: 'party_cadres', name: 'Party Cadres', category: 'administration', requires: 'socialism', govs: ['vanguard_state'], effects: { stability: 6, adminCapacity: 4, researchPct: -5 }, text: 'A party official in every town: +6 stability, more governing capacity; −5% research.' },
  { id: 'alignment_mandate', name: 'Alignment Mandate', category: 'education', requires: 'alignment_protocols', govs: ['synth_collective'], effects: { stability: 8, researchPct: -5 }, text: 'Every system answers to human values: +8 stability; −5% research.' },
  { id: 'planetary_census', name: 'Planetary Census', category: 'administration', requires: 'planetary_governance', govs: ['planetary_hegemony'], effects: { adminCapacity: 10, goldPct: 5, stability: -2 }, text: 'Count every citizen on every world: far more governing capacity, +5% gold; −2 stability.' },
  { id: 'chiefly_redistribution', name: 'Chiefly Redistribution', category: 'economy', requires: 'pottery', govs: ['chiefdom', 'tribal_council'], effects: { stability: 4, foodPct: 5, goldPct: -6 }, text: 'The chief gives back what he gathers: +4 stability, +5% food; −6% gold.' },
];

/** Decisions: resource sinks with timed or one-off effects. `special` handlers live in sim/laws_decisions.js. */
export const DECISIONS_R04 = [
  // agriculture
  { id: 'drain_marshes', name: 'Drain the Marshes', category: 'agriculture', requires: 'irrigation', cost: { wood: 40, stone: 60, influence: 10 }, scaleByEra: true, turns: 10, cooldown: 20, effects: { foodPct: 15 }, text: '+15% food for 10 turns.' },
  { id: 'seed_bank', name: 'Royal Seed Store', category: 'agriculture', requires: 'seed_selection', cost: { food: 60, influence: 10 }, scaleByEra: true, turns: 8, cooldown: 15, effects: { growthPct: 10, disasterPct: -15 }, text: '+10% growth and 15% less disaster harm for 8 turns.' },
  { id: 'famine_relief', name: 'Open the Granaries', category: 'agriculture', requires: 'agriculture', cost: { food: 80, gold: 30 }, scaleByEra: true, turns: 5, cooldown: 12, effects: { stability: 6, growthPct: 5 }, text: '+6 stability and +5% growth for 5 turns.' },
  // economy
  { id: 'debt_relief', name: 'Debt Jubilee', category: 'economy', requires: 'coinage', cost: { gold: 120, influence: 20 }, scaleByEra: true, turns: 6, cooldown: 18, effects: { stability: 8 }, text: 'Cancel the debts of the poor: +8 stability for 6 turns.' },
  { id: 'trade_fair', name: 'Grand Trade Fair', category: 'economy', requires: 'market_squares', cost: { gold: 60, influence: 15 }, scaleByEra: true, turns: 8, cooldown: 14, effects: { tradePct: 20 }, text: '+20% trade for 8 turns.' },
  { id: 'mint_coinage', name: 'Mint New Coinage', category: 'economy', requires: 'coinage_reform', cost: { stone: 60, influence: 15 }, scaleByEra: true, cooldown: 14, instant: { gold: 120 }, text: 'Strike coins from the quarries: +120 gold (more in later eras).' },
  { id: 'market_reform', name: 'Market Reform', category: 'economy', requires: 'banking', cost: { influence: 30, gold: 50 }, turns: 10, cooldown: 20, effects: { goldPct: 12 }, text: '+12% gold for 10 turns.' },
  { id: 'sell_surplus', name: 'Sell the Surplus', category: 'economy', requires: 'trade_networks', cost: { influence: 10 }, cooldown: 6, special: 'sell_surplus', text: 'Sell half of the wood and stone above half your storehouse capacity for gold.' },
  // military
  { id: 'drill_season', name: 'Season of Drill', category: 'military', requires: 'military_drill', cost: { gold: 80, food: 40 }, scaleByEra: true, turns: 6, cooldown: 14, effects: { attackPct: 10, defensePct: 5 }, text: '+10% attack and +5% defence for 6 turns.' },
  { id: 'fortify_frontier', name: 'Fortify the Frontier', category: 'military', requires: 'fortification', cost: { stone: 120, wood: 60, influence: 10 }, scaleByEra: true, cooldown: 20, special: 'fortify_frontier', text: 'Raise the walls of up to three border cities by one level.' },
  { id: 'veterans_land', name: 'Land for Veterans', category: 'military', requires: 'professional_soldiers', cost: { food: 60, influence: 20 }, scaleByEra: true, turns: 5, cooldown: 15, special: 'reduce_war_exhaustion', amount: 20, effects: { stability: 4 }, text: '−20 war exhaustion and +4 stability for 5 turns.' },
  { id: 'arms_programme', name: 'Rearmament Programme', category: 'military', requires: 'industrialization', cost: { gold: 200, stone: 100 }, scaleByEra: true, turns: 8, cooldown: 20, effects: { attackPct: 8, manpowerPct: 15 }, text: '+8% attack and +15% manpower for 8 turns.' },
  { id: 'naval_review', name: 'Naval Review', category: 'military', requires: 'naval_tactics', cost: { gold: 80, wood: 80 }, scaleByEra: true, turns: 8, cooldown: 16, effects: { navalPct: 15 }, text: '+15% naval strength for 8 turns.' },
  { id: 'hire_mercenaries', name: 'Hire Mercenaries', category: 'military', requires: 'coinage', cost: { gold: 150, influence: 10 }, scaleByEra: true, cooldown: 12, instant: { manpowerPct: 25 }, text: 'Gain 25% of your manpower cap at once.' },
  // faith
  { id: 'consecrate_shrines', name: 'Consecrate New Shrines', category: 'faith', requires: 'temple_rites', cost: { stone: 80, gold: 40 }, scaleByEra: true, turns: 10, cooldown: 18, effects: { influence: 0.5, conversion: 0.03 }, text: '+0.5 influence/yr and faster conversion for 10 turns.' },
  { id: 'relic_procession', name: 'Procession of Relics', category: 'faith', requires: 'pilgrimages', cost: { gold: 60, influence: 20 }, scaleByEra: true, turns: 8, cooldown: 16, effects: { stability: 6, tradePct: 5 }, text: '+6 stability and +5% trade for 8 turns.' },
  { id: 'church_council', name: 'Convene a Church Council', category: 'faith', requires: 'canon_law', cost: { influence: 40 }, turns: 10, cooldown: 20, effects: { conversion: 0.05, stability: 3 }, text: 'Settle doctrine: faster conversion and +3 stability for 10 turns.' },
  { id: 'charity_drive', name: 'Alms for the Poor', category: 'faith', requires: 'theology', cost: { food: 80, gold: 40 }, scaleByEra: true, turns: 6, cooldown: 14, effects: { stability: 8 }, text: '+8 stability for 6 turns.' },
  // education
  { id: 'talent_search', name: 'Search for Talent', category: 'education', requires: 'writing', cost: { influence: 20, gold: 40 }, scaleByEra: true, cooldown: 10, special: 'talent_search', amount: 4, text: 'Add four candidates to your Great People pool.' },
  { id: 'royal_library', name: 'Endow a Great Library', category: 'education', requires: 'scribes', cost: { stone: 80, wood: 40, influence: 10 }, scaleByEra: true, turns: 12, cooldown: 24, effects: { researchPct: 12 }, text: '+12% research for 12 turns.' },
  { id: 'research_grant', name: 'Research Grant', category: 'education', requires: 'philosophy', cost: { gold: 150 }, scaleByEra: true, cooldown: 6, special: 'research_grant', text: 'Turn gold into progress on your current research (the same grant the AI uses, now open to every nation).' },
  { id: 'expedition', name: 'Scientific Expedition', category: 'education', requires: 'cartography', cost: { gold: 100, wood: 60, food: 40 }, scaleByEra: true, turns: 8, cooldown: 18, effects: { researchPct: 15 }, text: '+15% research for 8 turns.' },
  { id: 'grand_tour', name: 'The Grand Tour', category: 'education', requires: 'humanism', cost: { gold: 80, influence: 20 }, scaleByEra: true, cooldown: 16, special: 'grand_tour', amount: 6, text: 'Every Great Person in service gains 6 career experience.' },
  // administration
  { id: 'provincial_inspection', name: 'Provincial Inspection', category: 'administration', requires: 'civil_service', cost: { influence: 30, gold: 40 }, scaleByEra: true, cooldown: 12, special: 'integration_drive', amount: 15, text: '+15 integration in every territory not yet fully integrated.' },
  { id: 'land_survey', name: 'Great Land Survey', category: 'administration', requires: 'surveying', cost: { gold: 60, influence: 15 }, scaleByEra: true, turns: 10, cooldown: 18, effects: { adminCapacity: 4, goldPct: 5 }, text: 'More governing capacity and +5% gold for 10 turns.' },
  { id: 'bureaucratic_reform', name: 'Bureaucratic Reform', category: 'administration', requires: 'bureaucracy', cost: { influence: 50, gold: 100 }, scaleByEra: true, turns: 12, cooldown: 24, effects: { adminCapacity: 8 }, text: 'Much more governing capacity for 12 turns.' },
  { id: 'royal_progress', name: 'Royal Progress', category: 'administration', requires: 'statecraft', cost: { food: 60, gold: 60, influence: 15 }, scaleByEra: true, turns: 6, cooldown: 18, effects: { stability: 10 }, text: 'The ruler tours the provinces: +10 stability for 6 turns.' },
  { id: 'amnesty', name: 'General Amnesty', category: 'administration', requires: 'code_of_laws', cost: { influence: 25 }, turns: 5, cooldown: 15, special: 'amnesty', effects: { stability: 6, integration: 2 }, text: 'Every revolt ends, no new one starts for 3 turns, and +6 stability and faster integration for 5 turns.' },
  // diplomacy
  { id: 'grand_embassy', name: 'Grand Embassy', category: 'diplomacy', requires: 'embassies', cost: { gold: 100, influence: 20 }, scaleByEra: true, turns: 10, cooldown: 20, effects: { influence: 0.6, tradePct: 5 }, text: '+0.6 influence/yr and +5% trade for 10 turns.' },
  { id: 'cultural_exchange', name: 'Cultural Exchange', category: 'diplomacy', requires: 'drama', cost: { gold: 60, influence: 10 }, scaleByEra: true, turns: 10, cooldown: 16, effects: { researchPct: 5, tradePct: 8 }, text: '+5% research and +8% trade for 10 turns.' },
  { id: 'peace_conference', name: 'Peace Conference', category: 'diplomacy', requires: 'international_law', cost: { influence: 40 }, turns: 5, cooldown: 20, special: 'reduce_war_exhaustion', amount: 25, effects: { stability: 4 }, text: '−25 war exhaustion and +4 stability for 5 turns.' },
  // infrastructure
  { id: 'rebuild_lands', name: 'Rebuild the Devastated Lands', category: 'infrastructure', requires: 'construction', cost: { wood: 80, stone: 80, gold: 40 }, scaleByEra: true, cooldown: 10, special: 'rebuild_lands', text: 'Remove up to 40 devastation and repair up to 25 city damage in each non-besieged territory.' },
  { id: 'road_drive', name: 'Road-Building Drive', category: 'infrastructure', requires: 'engineering', cost: { stone: 100, wood: 60 }, scaleByEra: true, turns: 10, cooldown: 20, effects: { integration: 2, tradePct: 6 }, text: '+2% new land settled/yr and +6% trade for 10 turns.' },
  { id: 'canal_project', name: 'Grand Canal Project', category: 'infrastructure', requires: 'canal_locks', cost: { stone: 150, wood: 80, gold: 100 }, scaleByEra: true, turns: 15, cooldown: 30, effects: { tradePct: 15, foodPct: 5 }, text: '+15% trade and +5% food for 15 turns.' },
  { id: 'public_housing', name: 'Public Housing', category: 'infrastructure', requires: 'sanitation', cost: { wood: 100, stone: 100, gold: 80 }, scaleByEra: true, turns: 10, cooldown: 20, effects: { growthPct: 15, stability: 3 }, text: '+15% growth and +3 stability for 10 turns.' },
  { id: 'electrification', name: 'Electrification Drive', category: 'infrastructure', requires: 'electrical_science', cost: { gold: 200, stone: 100 }, scaleByEra: true, turns: 12, cooldown: 24, effects: { buildSpeed: 20, researchPct: 5 }, text: '+20% build speed and +5% research for 12 turns.' },
  // industry
  { id: 'industrial_expo', name: 'Industrial Exposition', category: 'industry', requires: 'industrialization', cost: { gold: 120, stone: 60 }, scaleByEra: true, turns: 8, cooldown: 18, effects: { buildSpeed: 15, goldPct: 8 }, text: '+15% build speed and +8% gold for 8 turns.' },
  { id: 'automation_drive', name: 'Automation Drive', category: 'industry', requires: 'automation', cost: { gold: 300, stone: 150 }, scaleByEra: true, turns: 12, cooldown: 24, effects: { buildSpeed: 25, manpowerPct: 10 }, text: '+25% build speed and +10% manpower for 12 turns.' },
  // Optional national investments: choose different routes to the same objective.
  { id:'realm_assembly', name:'Convene the Realm', category:'administration', requires:'statecraft', cost:{influence:35,food:40}, turns:8, cooldown:16, effects:{stability:7,adminCapacity:3}, text:'+7 stability and +3 governing capacity for 8 turns.' },
  { id:'homefront_relief', name:'Home Front Relief', category:'military', requires:'agriculture', cost:{influence:30,food:65}, scaleByEra:true, turns:6, cooldown:15, special:'reduce_war_exhaustion', amount:12, effects:{stability:4}, text:'Reduce war exhaustion by 12; +4 stability for 6 turns.' },
  { id:'veteran_welfare', name:'Veterans and Families', category:'military', requires:'military_medicine', cost:{influence:55,gold:180}, turns:10, cooldown:20, special:'reduce_war_exhaustion', amount:22, effects:{warExhaustionPct:-15,manpowerPct:10}, text:'Reduce war exhaustion by 22; +10% manpower and 15% less new war exhaustion for 10 turns.' },
  { id:'prestige_patronage', name:'Patronage of the Arts', category:'education', requires:'drama', cost:{gold:100,wood:45}, scaleByEra:true, turns:10, cooldown:20, effects:{influence:0.7,stability:3}, text:'+0.7 influence per year and +3 stability for 10 turns.' },
  { id:'national_renewal', name:'National Renewal', category:'infrastructure', requires:'civil_service', cost:{influence:50,stone:100,wood:80}, scaleByEra:true, turns:10, cooldown:22, effects:{buildSpeed:20,integration:2,adminCapacity:4}, text:'+20% construction speed, +2 integration per year and +4 governing capacity for 10 turns.' },
  { id:'industrial_investment', name:'National Industrial Investment', category:'industry', requires:'industrialization', cost:{influence:60,gold:250,stone:120}, turns:12, cooldown:24, effects:{buildSpeed:20,goldPct:12,fuelPct:-10}, text:'+20% construction, +12% gold and 10% lower fuel use for 12 turns.' },
  { id:'scientific_endowment', name:'National Scientific Endowment', category:'education', requires:'scholasticism', cost:{influence:55,gold:200}, turns:10, cooldown:22, effects:{researchPct:20,gpTalent:2}, text:'+20% research and increased Great Person talent for 10 turns.' },
  { id:'international_congress', name:'International Congress', category:'diplomacy', requires:'international_law', cost:{influence:65,gold:150}, turns:10, cooldown:24, special:'reduce_war_exhaustion', amount:20, effects:{tradePct:12,stability:5}, text:'Reduce war exhaustion by 20; +12% trade and +5 stability for 10 turns.' },
  // space
  { id: 'launch_campaign', name: 'Launch Campaign', category: 'space', requires: 'space_flight', cost: { gold: 300, influence: 30 }, turns: 10, cooldown: 20, effects: { spacePct: 30, researchPct: 5 }, text: '+30% space programmes and +5% research for 10 turns.' },
  { id: 'orbital_survey', name: 'Orbital Survey', category: 'space', requires: 'satellite_recon', cost: { gold: 200 }, turns: 10, cooldown: 20, effects: { researchPct: 10, spacePct: 10 }, text: '+10% research and space programmes for 10 turns.' },
  { id: 'terraform_pilot', name: 'Terraforming Pilot', category: 'space', requires: 'terraforming', cost: { gold: 400, stone: 200 }, turns: 15, cooldown: 30, effects: { foodPct: 15, colonialPct: 20 }, text: '+15% food and +20% colonial goods for 15 turns.' },
];

/** Categories for the decisions that already existed. */
export const EXISTING_DECISION_CATEGORY = {
  festival: 'administration', census: 'administration', call_levies: 'military', patronage: 'education', public_works: 'infrastructure',
  war_council: 'military', missionaries: 'faith', adopt_ways: 'diplomacy', call_banners: 'military', crusade_preaching: 'faith',
  trading_company: 'economy', nuclear_deterrent: 'military', great_feast: 'administration', hunt_pirates: 'military', letters_of_marque: 'military',
  victory_celebration: 'military', war_bonds: 'economy', buy_materials: 'economy', general_mobilisation: 'military', disaster_relief: 'infrastructure',
  request_aid: 'diplomacy', quarantine: 'infrastructure',
};

export const LAW_CATEGORIES = ['agriculture', 'economy', 'military', 'faith', 'education', 'administration', 'diplomacy', 'infrastructure', 'industry', 'space'];

/** Law capacity (how many laws can stand at once): base, era, government, technology and the council's Speaker-type seats. */
export const LAW_CAPACITY = {
  base: 2, perEra: 1,
  government: { tribal_council: 1, chiefdom: 0, tribal_despotism: 0, tribal_horde: 0, theocracy: 1, city_state: 1, despotic_empire: 0, monarchy: 0, republic: 1, feudal_monarchy: 0, absolute_monarchy: 1, constitutional_monarchy: 1, democratic_republic: 2, vanguard_state: 1, military_junta: 0, corporate_directorate: 1, planetary_hegemony: 1, synth_collective: 2 },
  techs: ['code_of_laws', 'civil_service', 'bureaucracy', 'parliamentarism', 'computers'],
  changeCooldown: 5,
};
