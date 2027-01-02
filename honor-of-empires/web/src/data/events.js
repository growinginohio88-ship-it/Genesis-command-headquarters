/**
 * Dynamic Historical Events Catalog (Build 1.0).
 * Events trigger dynamically based on the player's era, discovered technologies,
 * wartime/peacetime state, treasury, or wonder-building milestones.
 * Every event offers 2–3 clear, balanced choices so the player shapes their own story.
 */
import { CANAL_EVENTS } from './canals.js';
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
    id: 'evt_wartime_hero', era: null, fromEra: 'industrial', condition: 'at_war',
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
  // ---- the Future, 2 January 2027: many worlds and one Earth
  {
    id: 'evt_future_sand_wall', era: 'future', minTurn: 30, reqTech: 'terraforming',
    title: 'The Wall of Sand', subtitle: 'A World That Bites',
    text: 'On your driest colony a wall of sand four miles high is moving at the speed of a train. Six mining crews are still outside, and so is a season’s harvest.',
    choices: [
      { label: 'Bring the crews home', note: '+10 stability, −120 gold', instant: { gold: -120, stability: 10 } },
      { label: 'Save the harvest first', note: '+260 gold, −8 stability', instant: { gold: 260, stability: -8 } },
      { label: 'Learn to ride the storm', note: '+12% attack for 12 turns', instant: {}, mod: { turns: 12, effects: { attackPct: 12 } } },
    ]
  },
  {
    id: 'evt_future_senate', era: 'future', minTurn: 34, reqTech: 'planetary_governance',
    title: 'One Empty Chair', subtitle: 'The Assembly of Worlds',
    text: 'Every settled world has sent a voice to the round hall, and every voice is talking. The chair in the middle has been left empty for you.',
    choices: [
      { label: 'Sit down and listen', note: '+50 influence, +6 stability', instant: { influence: 50, stability: 6 } },
      { label: 'Stand, and speak first', note: '+20 influence, +10% gold for 12 turns', instant: { influence: 20 }, mod: { turns: 12, effects: { goldPct: 10 } } },
      { label: 'Leave it empty, for everyone', note: '+15 stability', instant: { stability: 15 } },
    ]
  },
  {
    id: 'evt_future_refugee_fleet', era: 'future', minTurn: 18, reqTech: 'orbital_logistics',
    title: 'The Ragged Fleet', subtitle: 'Forty Ships, One Carrier',
    text: 'Forty old ships are following one burnt carrier toward your space. Their captain says that they are not asking for a world. They are asking for a year.',
    choices: [
      { label: 'Open the ports', note: '+12% soldiers for 16 turns, −150 food', instant: { food: -150 }, mod: { turns: 16, effects: { manpowerPct: 12 } } },
      { label: 'Give them fuel and a map', note: '+30 influence, −80 gold', instant: { gold: -80, influence: 30 } },
      { label: 'Hire their pilots', note: '+10% attack for 12 turns, −100 gold', instant: { gold: -100 }, mod: { turns: 12, effects: { attackPct: 10 } } },
    ]
  },
  {
    id: 'evt_future_machine_truce', era: 'future', minTurn: 26, reqTech: 'artificial_consciousness',
    title: 'Across a Bare Table', subtitle: 'The Machine Sends an Envoy',
    text: 'The machines have built an envoy a head taller than yours, and sent it alone. It has one question: what would you do in our place?',
    choices: [
      { label: 'Answer honestly', note: '+20% research for 12 turns', instant: {}, mod: { turns: 12, effects: { researchPct: 20 } } },
      { label: 'Offer wages', note: '+12% gold for 14 turns, −4 stability', instant: { stability: -4 }, mod: { turns: 14, effects: { goldPct: 12 } } },
      { label: 'Ask for the same honesty back', note: '+10 stability, +15 influence', instant: { stability: 10, influence: 15 } },
    ]
  },
  {
    id: 'evt_future_earth_jewel', era: 'future', minTurn: 40, reqTech: 'cosmic_expansionism',
    title: 'The Blue Jewel', subtitle: 'What Earth Is Worth',
    text: 'From the farthest colony, Earth is a blue spark behind the governor’s chair. Children there draw it from stories. Somebody has proposed to charge for visits.',
    choices: [
      { label: 'Every child sees it once, free', note: '+12 stability, −160 gold', instant: { gold: -160, stability: 12 } },
      { label: 'Sell tickets', note: '+300 gold', instant: { gold: 300 } },
      { label: 'Put it on the coins', note: '+35 influence', instant: { influence: 35 } },
    ]
  },
  {
    id: 'evt_future_shield_wall', era: 'future', minTurn: 22, reqTech: 'planetary_shield',
    title: 'The Dome Holds', subtitle: 'Nine Minutes',
    text: 'Test missiles burst on the new shield for nine minutes, and the capital slept through it. One old general did not. He asks what happens when somebody brings more.',
    choices: [
      { label: 'Build a second layer', note: '+18% defense for 14 turns, −150 gold', instant: { gold: -150 }, mod: { turns: 14, effects: { defensePct: 18 } } },
      { label: 'Let the city celebrate', note: '+12 stability', instant: { stability: 12 } },
      { label: 'Put the general in charge', note: '+8% attack and +8% defense for 14 turns', instant: {}, mod: { turns: 14, effects: { attackPct: 8, defensePct: 8 } } },
    ]
  },
  {
    id: 'evt_future_gray_tide', era: 'future', minTurn: 20, reqTech: 'nanofabrication',
    title: 'The Gray Tide', subtitle: 'It Eats Fences',
    text: 'A swarm of repair machines has stopped repairing. It is crossing the plain as a silver flood, and behind it there are no fences, no road and no cows.',
    choices: [
      { label: 'Burn a line across the plain', note: '+8 stability, −140 food', instant: { food: -140, stability: 8 } },
      { label: 'Teach it to eat scrap', note: '+14% gold for 12 turns, −6 stability', instant: { stability: -6 }, mod: { turns: 12, effects: { goldPct: 14 } } },
      { label: 'Study a jar of it', note: '+16% research for 12 turns', instant: {}, mod: { turns: 12, effects: { researchPct: 16 } } },
    ]
  },
  {
    id: 'evt_future_last_gate', era: 'future', minTurn: 36, reqTech: 'hyperspace_navigation',
    title: 'The Last Gate', subtitle: 'A Door with No Wall',
    text: 'A ring is turning between the stars, and the stars inside it are not the ones behind it. The first ship is waiting. Its crew voted, and nobody asked to get off.',
    choices: [
      { label: 'Go', note: '+60 influence, −120 gold', instant: { gold: -120, influence: 60 } },
      { label: 'Send a letter first', note: '+14% research for 14 turns', instant: {}, mod: { turns: 14, effects: { researchPct: 14 } } },
      { label: 'Guard the door', note: '+12% defense for 16 turns', instant: {}, mod: { turns: 16, effects: { defensePct: 12 } } },
    ]
  },
  {
    id: 'evt_war_veteran_corps', era: null, fromEra: 'renaissance', condition: 'at_war',
    title: 'Call of the Old Guard', subtitle: 'Veteran Mobilization',
    text: 'Retired sergeants and officers volunteer to drill your front-line regiments and steady raw recruits.',
    choices: [
      { label: 'Form Veteran Cadres', note: '+20% defense (10 turns), +10 stability', instant: { stability: 10 }, mod: { turns: 10, effects: { defensePct: 20 } } },
      { label: 'Launch Counter-Offensive', note: '+22% attack (8 turns)', instant: {}, mod: { turns: 8, effects: { attackPct: 22 } } },
    ]
  },
  {
    id: 'evt_maritime_charts', era: null, fromEra: 'medieval', toEra: 'renaissance', condition: 'at_peace',
    title: 'Secret Maritime Rutters', subtitle: 'Naval Cartography',
    text: 'Captains return with hand-drawn charts of hidden reefs, trade winds, and faster coastal passages.',
    choices: [
      { label: 'Share With Merchant Fleets', note: '+110 gold, +25% trade (10 turns)', instant: { gold: 110 }, mod: { turns: 10, effects: { tradePct: 25 } } },
      { label: 'Reserve for the Admiralty', note: '+25% naval (12 turns), +30 influence', instant: { influence: 30 }, mod: { turns: 12, effects: { navalPct: 25 } } },
    ]
  },
  {
    id: 'evt_civic_renaissance', era: null, fromEra: 'renaissance', condition: 'rich',
    title: 'Flourishing of the Arts', subtitle: 'Cultural Golden Age',
    text: 'Prosperity sparks a wave of theater, music, and architecture across your major cities.',
    choices: [
      { label: 'Build Public Squares', note: '+12 stability, +50 influence', instant: { stability: 12, influence: 50 } },
      { label: 'Endow Scientific Societies', note: '−60 gold, +25% research (12 turns)', instant: { gold: -60 }, mod: { turns: 12, effects: { researchPct: 25 } } },
    ]
  },
  ...EVENT_CHAINS,
  ...EVENT_TREES,
];

HISTORICAL_EVENTS.push(...CANAL_EVENTS);   // brought on by the canal decisions, never by chance
// Quarrels between nations are chosen by sim/friction.js, not drawn with the stories above.
import { WAR_ROAD_EVENTS } from './war_road.js';
export const EVENT_BY_ID = Object.fromEntries([...HISTORICAL_EVENTS, ...FRICTION_EVENTS, ...CONFLICT_EVENTS, ...WAR_ROAD_EVENTS].map(e => [e.id, e]));
import { EVENT_CHAINS } from './event_chains.js';
import { EVENT_TREES } from './event_trees.js';
import { FRICTION_EVENTS } from './friction_events.js';
import { CONFLICT_EVENTS } from './conflict_events.js';
