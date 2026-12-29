/**
 * Build 1.1 statecraft and economy pass (CEO direction, 5 Dec 2026).
 *  - Materials: every era adds a new way to raise wood and stone as costs grow.
 *  - Manpower: each era adds a building, a law or a tech that raises it.
 *  - Fuel: coal, oil, uranium and helium-3 each have a building or tech that supplies them.
 *  - Piracy, war exhaustion and disasters: decisions, laws and techs that prevent and repair the damage.
 * New effect keys: warExhaustionPct (how fast war exhaustion builds; negative is better), piracyPct (pirate
 * pressure), disasterPct (disaster losses), fuelPct (fuel burned), fuelCap (strategic stock cap), produce
 * (strategic resources made per turn by a building).
 */

export const BUILDINGS_11 = [
  // materials
  { id: 'brick_kiln', name: 'Brick Kiln', requires: 'brick_kilns', cost: { wood: 30, gold: 30 }, years: 10, effects: { stone: 0.5 }, text: '+0.5 stone/yr.' },
  { id: 'timber_yard', name: 'Timber Yard', requires: 'iron_tools', cost: { stone: 20, gold: 30 }, years: 10, effects: { wood: 0.8, buildSpeed: 10 }, text: '+0.8 wood/yr; +10% build speed.' },
  { id: 'sawmill', name: 'Sawmill', requires: 'water_power', cost: { stone: 40, gold: 50 }, years: 10, effects: { wood: 1.2 }, text: '+1.2 wood/yr.' },
  { id: 'stonemasons_yard', name: "Stonemasons' Yard", requires: 'masons_lodges', cost: { wood: 40, gold: 60 }, years: 10, effects: { stone: 1.2 }, text: '+1.2 stone/yr.' },
  { id: 'warehouse', name: 'Warehouse', requires: 'canal_locks', free: true, cost: { wood: 60, stone: 40, gold: 80 }, years: 6, effects: { storeCap: 150 }, text: 'Stores 150 more wood and stone. Takes no building slot.' },
  { id: 'lumber_mill', name: 'Steam Lumber Mill', requires: 'machine_tools', cost: { stone: 80, gold: 150 }, years: 6, effects: { wood: 2.5 }, fuel: { coal: 0.1 }, text: '+2.5 wood/yr. Burns a little coal.' },
  { id: 'steel_mill', name: 'Steel Mill', requires: 'steel_mills', cost: { stone: 120, gold: 250, iron: 4 }, years: 6, effects: { stone: 3, gold: 0.5 }, fuel: { coal: 0.3 }, text: '+3 materials (stone)/yr; +0.5 gold/yr. Burns coal.' },
  { id: 'concrete_plant', name: 'Concrete Plant', requires: 'assembly_lines', cost: { stone: 150, gold: 350 }, years: 5, effects: { stone: 4.5 }, fuel: { oil: 0.1 }, text: '+4.5 materials (stone)/yr. Burns a little oil.' },
  // manpower
  { id: 'recruitment_office', name: 'Recruitment Office', requires: 'conscription', cost: { stone: 60, gold: 150 }, years: 4, effects: { manpowerPct: 15 }, text: '+15% manpower from this territory.' },
  { id: 'military_hospital', name: 'Military Hospital', requires: 'military_medicine', cost: { stone: 80, gold: 180 }, years: 4, effects: { manpowerPct: 10, stability: 2 }, text: '+10% manpower here; wounded return to the ranks. +2 stability.' },
  { id: 'reserve_depot', name: 'Reserve Training Depot', requires: 'rapid_deployment', cost: { stone: 120, gold: 300 }, years: 4, effects: { manpowerPct: 20 }, text: '+20% manpower from this territory.' },
  { id: 'bio_vat_barracks', name: 'Bio-Vat Barracks', requires: 'genetic_engineering', cost: { stone: 200, gold: 500 }, years: 6, effects: { manpowerPct: 30 }, text: '+30% manpower from this territory.' },
  // fuel
  { id: 'fuel_depot', name: 'Fuel Depot', requires: 'combustion', free: true, cost: { stone: 60, gold: 120 }, years: 3, effects: { fuelCap: 60 }, text: 'Holds far larger reserves of every strategic resource. Takes no building slot.' },
  { id: 'synthetic_fuel_plant', name: 'Synthetic Fuel Plant', requires: 'applied_chemistry', cost: { stone: 120, gold: 250 }, years: 5, effects: { produce: { oil: 2 } }, fuel: { coal: 0.8 }, text: 'Turns coal into oil: +2 oil a turn for 0.8 coal.' },
  // enough of these can fuel an army of any size without a drop of natural oil: they pay for it in coal (or helium-3), gold and city slots
  { id: 'synthetic_oil_refinery', name: 'Synthetic Oil Refinery', requires: 'automation', replaces: 'synthetic_fuel_plant', standaloneUpgrade: true, cost: { stone: 300, gold: 1200, iron: 12 }, years: 7, effects: { produce: { oil: 8 } }, fuel: { coal: 3 }, upkeep: { gold: 5 }, text: 'Makes oil from coal on a great scale: +8 oil a turn for 3 coal and 5 gold/yr. Replaces a Synthetic Fuel Plant.' },
  { id: 'air_fuel_refinery', name: 'Air-to-Fuel Refinery', requires: 'fusion_power', replaces: 'synthetic_oil_refinery', standaloneUpgrade: true, cost: { stone: 500, gold: 2600, iron: 20 }, years: 7, effects: { produce: { oil: 20 } }, fuel: { helium3: 0.3 }, upkeep: { gold: 14 }, text: 'Fusion power turns air and water into fuel: +20 oil a turn for 0.3 helium-3 and 14 gold/yr. No coal needed.' },
  { id: 'strategic_reserve', name: 'Strategic Reserve', requires: 'modern_logistics', free: true, cost: { stone: 150, gold: 300 }, years: 4, effects: { fuelCap: 200 }, text: 'Holds far larger reserves of every strategic resource. Takes no building slot.' },
  { id: 'breeder_reactor', name: 'Breeder Reactor', requires: 'nuclear_navy', cost: { stone: 200, gold: 500 }, years: 6, effects: { produce: { uranium: 1 }, gold: 1 }, text: 'Breeds new fuel: +1 uranium a turn; +1 gold/yr.' },
  { id: 'helium_refinery', name: 'Lunar Helium Refinery', requires: 'lunar_industry', cost: { stone: 200, gold: 600 }, years: 6, effects: { produce: { helium3: 2 } }, text: 'Processes lunar regolith: +2 helium-3 a turn.' },
  // disasters
  { id: 'flood_levees', name: 'Flood Levees', requires: 'irrigation', free: true, cost: { wood: 30, stone: 40, gold: 20 }, years: 12, effects: {}, text: 'Floods here do 60% less harm. Takes no building slot.' },
  { id: 'emergency_services', name: 'Emergency Services', requires: 'civil_defence', free: true, cost: { stone: 80, gold: 200 }, years: 3, effects: { stability: 2 }, text: 'Every disaster here does 50% less harm. Takes no building slot.' },
];

/** Share of each disaster's losses that a building removes in its territory. */
export const DISASTER_SHIELD = {
  plague: { aqueduct: 0.25, hospital: 0.4, gene_clinic: 0.4, emergency_services: 0.5 },
  drought: { granary: 0.3, irrigation_works: 0.4, storehouse: 0.1, emergency_services: 0.5 },
  flood: { flood_levees: 0.6, emergency_services: 0.5 },
  earthquake: { castle: 0.15, emergency_services: 0.5 },
};

export const LAWS_11 = [
  { id: 'forestry_rights', name: 'Forestry Rights', requires: 'timber_framing', effects: { woodPct: 20, growthPct: -3 }, text: '+20% wood; −3% growth.' },
  { id: 'brickmakers_guild', name: "Brickmakers' Guild", requires: 'kiln_mastery', effects: { stonePct: 15, goldPct: -4 }, text: '+15% stone; −4% gold.' },
  { id: 'coastal_watch', name: 'Coastal Watch', requires: 'lighthouses', effects: { piracyPct: -30, goldPct: -3 }, text: 'Pirates gain 30% less ground in your waters; −3% gold.' },
  { id: 'emergency_granaries', name: 'Emergency Granaries', requires: 'civil_service', effects: { disasterPct: -25, goldPct: -4 }, text: 'Disasters do 25% less harm; −4% gold.' },
  { id: 'martial_honour', name: 'Code of Martial Honor', requires: 'chivalry', effects: { warExhaustionPct: -15, stability: -2 }, text: 'War exhaustion builds 15% slower; −2 stability.' },
  { id: 'selective_service', name: 'Selective Service', requires: 'nationalism', effects: { manpowerPct: 25, stability: -2 }, text: '+25% manpower; −2 stability.' },
  { id: 'veterans_pensions', name: "Veterans' Pensions", requires: 'military_medicine', effects: { warExhaustionPct: -20, goldPct: -5 }, text: 'War exhaustion builds 20% slower; −5% gold.' },
  { id: 'state_propaganda', name: 'State Propaganda', requires: 'mass_media', effects: { warExhaustionPct: -25, researchPct: -5 }, text: 'War exhaustion builds 25% slower; −5% research.' },
  { id: 'reserve_forces', name: 'Reserve Forces Act', requires: 'rapid_deployment', effects: { manpowerPct: 20, goldPct: -5 }, text: '+20% manpower; −5% gold.' },
];

export const DECISIONS_11 = [
  { id: 'hunt_pirates', name: 'Hunt the Pirates', requires: 'sailing', cost: { gold: 60, influence: 15 }, cooldown: 10, special: 'hunt_pirates', text: 'Your fleets sweep the pirate coves: −40 piracy in your waters (−20 with no fleet at sea) and loot their hoards.' },
  { id: 'letters_of_marque', name: 'Letters of Marque', requires: 'privateering', cost: { influence: 25, gold: 50 }, turns: 8, cooldown: 16, special: 'letters_of_marque', effects: { piracyPct: -50 }, text: 'Hire the pirates: for 8 turns your privateers raid rival shipping for gold (more with fleets at sea), your own waters calm, but rivals suffer more piracy.' },
  { id: 'victory_celebration', name: 'Victory Celebrations', requires: 'oral_tradition', cost: { influence: 20, food: 30 }, cooldown: 12, special: 'reduce_war_exhaustion', amount: 15, text: 'Parade the spoils and honor the fallen: −15 war exhaustion.' },
  { id: 'war_bonds', name: 'Sell War Bonds', requires: 'joint_stock', cost: { influence: 25 }, turns: 8, cooldown: 16, special: 'war_bonds', effects: { warExhaustionPct: -40 }, text: '+150 gold now (more in later eras); war exhaustion builds 40% slower for 8 turns.' },
  { id: 'buy_materials', name: 'Commission Timber & Stone', requires: 'currency', cost: { gold: 120, influence: 5 }, cooldown: 4, scaleByEra: true, instant: { wood: 70, stone: 70 }, text: 'Buy 70 wood and 70 stone from merchants (amounts and price grow with each era).' },
  { id: 'general_mobilisation', name: 'General Mobilization', requires: 'railways', cost: { influence: 30, gold: 100 }, turns: 5, cooldown: 15, instant: { manpowerPct: 50 }, effects: { stability: -5 }, text: 'Call up the reserves: gain 50% of your manpower cap now; −5 stability for 5 turns.' },
  { id: 'disaster_relief', name: 'Disaster Relief', requires: 'pottery', cost: { gold: 60, food: 40 }, cooldown: 6, scaleByEra: true, special: 'disaster_relief', text: 'Send food, builders and healers to lands struck in the last 10 turns: restore 60% of the people lost and repair the damage.' },
  { id: 'request_aid', name: 'Request Foreign Aid', requires: 'envoys', cost: { influence: 15 }, cooldown: 15, special: 'request_aid', text: 'After a disaster in the last 10 turns, ask friends, allies and trade partners for gold and food. The friendlier they are, the more they send.' },
  { id: 'quarantine', name: 'Quarantine', requires: 'herbalism', cost: { influence: 15, gold: 30 }, turns: 6, cooldown: 10, effects: { quarantine: 1, tradePct: -15 }, text: 'Close the gates: plague cannot spread through your lands for 6 turns; −15% trade.' },
];

/** Extra effects layered onto existing techs, with the text added to the tech card. */
export const TECH_EFFECTS_11 = {
  lighthouses: [{ piracyPct: -15 }, 'Pirates gain 15% less ground.'],
  herbalism: [{ disasterPct: -10 }, 'Disasters do 10% less harm.'],
  naval_dockyards: [{ piracyPct: -20 }, 'Pirates gain 20% less ground.'],
  ironclads: [{ piracyPct: -20 }, 'Pirates gain 20% less ground.'],
  machine_tools: [{ woodPct: 15, stonePct: 15 }, '+15% wood and stone.'],
  steel: [{ stonePct: 15 }, '+15% stone.'],
  nationalism: [{ warExhaustionPct: -15 }, 'War exhaustion builds 15% slower.'],
  sanitation: [{ disasterPct: -15 }, 'Disasters do 15% less harm.'],
  automation_g: [{ woodPct: 20, stonePct: 20 }, '+20% wood and stone.'],
  modern_logistics: [{ fuelPct: -20 }, 'Armies and plants burn 20% less fuel.'],
  satellite_recon: [{ piracyPct: -30 }, 'Pirates gain 30% less ground.'],
  broadcast_media: [{ warExhaustionPct: -15 }, 'War exhaustion builds 15% slower.'],
  civil_defence: [{ disasterPct: -25 }, 'Disasters do 25% less harm.'],
  self_replicating_nanites: [{ woodPct: 30, stonePct: 30 }, '+30% wood and stone.'],
  neural_command: [{ manpowerPct: 15 }, '+15% manpower.'],
  climate_engineering: [{ disasterPct: -30 }, 'Disasters do 30% less harm.'],
  fusion_drive: [{ fuelPct: -20 }, 'Engines burn 20% less fuel.'],
};

/** War exhaustion modifiers on existing governments and laws (negative: builds slower). */
export const GOVERNMENT_WE_11 = {
  military_junta: -30, vanguard_state: -25, theocracy: -20, tribal_horde: -15, absolute_monarchy: -10,
  feudal_monarchy: -10, despotic_empire: -10, republic: 5, democratic_republic: 10,
};
export const LAW_WE_11 = { warrior_code: -10, standing_army: -10, mass_mobilisation: -10 };

/** People represented by one unit of territory population, by the nation's era (agriculture, then industry,
 *  let the same land feed far more). At a historical start each
 *  land also carries how densely peopled it is (sim/historical_opening.js), so nations show their real numbers:
 *  about 30M in all in 1500 BC, 170M in 200 BC, 375M in 1200, 490M in 1600, 1.2B in 1871 and 6B in 2000. */
export const POP_SCALE = { ancient: 1, bronze: 5, iron: 18, medieval: 32, renaissance: 34, industrial: 100, modern: 200, future: 300 };
/** Share of the people that can be called to arms by default (laws and buildings raise it). Farming realms could
 *  spare very few: about one in two hundred. Industry and conscription raise it to one in forty. */
export const MOBILISABLE = { ancient: 0.06, bronze: 0.016, iron: 0.00625, medieval: 0.00547, renaissance: 0.00706, industrial: 0.025, modern: 0.02, future: 0.02 };
