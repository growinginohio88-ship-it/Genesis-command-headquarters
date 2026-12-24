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
  engineering: ['Earthworks (Field Fortification)', 'Fortified Bridgeheads (River Bottlenecks)', 'City Walls Lv.3 (Fortress Walls)', 'Paved Roads Improvement'],
  statecraft: ['Espionage & Spy Networks', 'Classical Republic & Monarchy'],
  feudalism: ['Medieval Era Transition', 'Feudal Levies, Vassals & Royal Marriages'],
  castles: ['City Walls Lv.4 (Castle Walls)'],
  siege_engines: ['Siege Warfare: Break the Walls or Starve Them Out'],
  chivalry: ['Holy Orders & Faith-Named Crusades/Jihads'],
  banking: ['Peace Conference War Reparations'],
  gunpowder: ['Renaissance Era Transition', 'Artillery Bombardment from the Map'],
  bastion_forts: ['Bastion Redoubts (Field Fortification)'],
  ocean_navigation: ['Deep-Ocean Voyages & Overseas Colonies'],
  industrialization: ['Industrial Era Transition', 'Materials market: wood and stone by the shipload', 'Industrial Mobilisation'],
  railways: ['Railway Network & Armoured Trains'],
  telegraph: ['+2 Junior Commander Slots (4 Total)', 'Army Corps Capacity (28 Units)', 'Industrial Military Doctrines'],
  trench_warfare: ['Trenches (Lv.1–3, built where you choose)', 'Trench Lines: armies hold a border (defence only)'],
  mechanized_warfare: ['Fronts & Army Groups: Hold, Fall Back, defences along the front'],
  total_war: ['Front Offensives: Objective, Advance & Spearhead', 'Rocket Launch Ramp & Long-Range Rockets'],
  aviation: ['Air Force Wings', 'Air Strikes from the Map: attack aircraft and bombers', '1-Tap Air Wing Mission Toggle (Superiority / CAS / Bombing)', 'Flak & AA Emplacements'],
  radar: ['3-Ring Radar Sight & Counter-Battery Defense'],
  automation: ['Synthetic Oil Refinery: oil from coal on a great scale'],
  fusion_power: ['Air-to-Fuel Refinery: oil without coal'],
  computers: ['Electronic Warfare & Unmanned Drone Recon (0 Manpower Loss, 3-Ring Sight)', 'Loitering Drones: cheap strikes sent by any army or fleet'],
  international_law: ['World Assembly & Global Organisations'],
  orbital_mechanics: ['Future Era Transition', 'Galactic Command & Orbital Ops', 'Hardened Orbital Bunkers'],
  guided_missiles: ['Surface-to-Air Missile Sites', 'Missile Launch Sites & Tactical Missiles'],
  smart_munitions: ['Cruise Missiles'],
  satellite_recon: ['Medium-Range Ballistic Missiles', 'Armed Drones: longer reach, better aim'],
  nuclear_fission: ['Nuclear Warheads for medium-range and intercontinental missiles'],
  satellite_recon_3: ['Missile Silos & Intercontinental Missiles (ICBM)'],
  drone_warfare: ['Drone Swarms: anti-aircraft fire cannot stop them all'],
  self_replicating_nanites: ['Autonomous Hunter Swarms'],
  railguns: ['Orbital Defence Cannon'],
  laser_weapons: ['Laser Point-Defence & Orbital Defence Lances'],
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
  { id: 'kinship_arbitration', name: 'Kinship Arbitration', requires: 'kinship', effects: { integration: 1.5, stability: 4, attackPct: -5 }, text: '+1.5% new land settled/yr, +4 stability, −5% attack.' },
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
  { id: 'merit_bureaucracy', name: 'Meritocratic Bureaucracy', requires: 'bureaucracy', effects: { integration: 2.0, stability: 5, upkeepPct: 5 }, text: '+2.0% new land settled/yr, +5 stability, +5% upkeep.' },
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
