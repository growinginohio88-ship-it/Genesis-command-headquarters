import { GREAT_PROJECTS, ADVANCED } from './spending.js';
import { CANAL_DECISIONS } from './canals.js';
import { CORRUPTION_LAWS,CORRUPTION_DECISIONS } from './corruption.js';
import { EXTRA_TECH_LAWS } from './tech_unlocks.js';
import { LAWS_R04, DECISIONS_R04, EXISTING_LAW_META, EXISTING_DECISION_CATEGORY } from './laws_r04.js';
import { DECISIONS_R06 } from './administration.js';
import { DECISIONS_R06B } from './taxation.js';
import { PROJECTS_R04B } from './projects_r04b.js';
import { EXPANDED_UNITS, UNIT_BRANCHES, branchOfUnit, ARMY_TEMPLATES } from './units_expanded.js';
import { IS_ISLES } from './active_map.js';
import { ISLES_UNITS } from './isles_units.js';
import { COMBAT_TECHS, NEW_UNITS, ROLE_OF, UPGRADES } from './combat.js';
import { LANES, BONUS_TECHS, NEW_BUILDINGS, assignLanes, applyCosts, effectText, ERA_BASE_COST } from './tech_tree.js';
import { GATE_TECHS, applyGates } from './era_gates.js';
import { applyTiers, applyNodeCosts, markEndgame, doctrineTechs, applyWebs, ERA_RP_CALIBRATION } from './tech_tiers.js';
import { UNIT_RES, UNIT_FUEL, BUILDING_RES, BUILDING_FUEL, applyRunningMaterials, EXTRACTION_BUILDINGS, STRATEGIC } from './resources.js';
import { BUILDINGS_11, LAWS_11, DECISIONS_11, TECH_EFFECTS_11, GOVERNMENT_WE_11, LAW_WE_11 } from './expansion_11.js';
/**
 * Honor of Empires — Core Build rules data.
 * Owner: Chief Engineer (Claude). Values are first-pass balance for the core build
 * and are expected to change after play-testing. All rates are PER YEAR; the turn
 * length (years per turn) is set by the player's era, so one turn applies
 * rate x yearsPerTurn. Durations are in YEARS and shown to the player as turns.
 */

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
    { name: 'Seafaring', tech: 'sailing', text: 'Harbors and galleys. Every ship can carry troops, and transports carry the most. Fleets fight at sea and close enemy ports. The open ocean comes in a later age.' },
    { name: 'Trade', tech: 'currency', text: 'Trade agreements open routes over land or sea. Longer, safer routes earn more; war and blockades cut them.' },
    { name: 'Roads', tech: 'the_wheel', text: 'Build roads territory by territory. Armies march twice as fast on them and land trade earns more.' },
  ] },
  { id: 'iron', name: 'Iron Age', yearsPerTurn: 2, calendarYears: 18, startYear: -1200, index: 2, systems: [
    { name: 'Walls', tech: 'iron_working', text: 'Palisades, then Stone and Fortress Walls. Walled cities can no longer be taken in one assault.' },
    { name: 'Sieges', tech: 'iron_working', text: 'Surround a walled city to starve it and wear down its walls, then storm the breach. Catapults batter walls; fleets cut off sea supply.' },
    { name: 'Earthworks', tech: 'engineering', text: 'Dig a ditch and bank to strengthen the defense of a territory. It stands only where you build it.' },
  ] },
  { id: 'medieval', name: 'Medieval Era', yearsPerTurn: 1, calendarYears: 8.5, startYear: 500, index: 3, systems: [
    { name: 'Religion', tech: 'theology', text: 'Choose a faith for your state. Temples, monasteries and missionaries spread it. People of another faith grow restless, and nations of the same faith grow closer.' },
    { name: 'Feudal Levies', tech: 'feudalism', text: 'Call the Banners: raise a large army of levies from your lands for a few turns, paid in food rather than gold.' },
    { name: 'Siege Warfare', tech: 'siege_engines', text: 'Choose how a siege is fought: BREAK THE WALLS with trebuchets and miners, or STARVE THEM OUT behind a tight ring. Storm the city once the walls are down.' },
    { name: 'Commanded Battles', tech: 'chivalry', text: 'Choose how each army fights: Charge, Hold the Line, Flank or Skirmish. Every choice has its moment.' },
    { name: 'Vassals & Marriages', tech: 'feudalism', text: 'Demand vassalage from a beaten foe (tribute, and they fight beside you); seal friendships with royal marriages.' },
  ] },
  { id: 'renaissance', name: 'Renaissance', yearsPerTurn: 1, calendarYears: 3, startYear: 1450, index: 4, systems: [
    { name: 'Artillery Bombardment', tech: 'gunpowder', text: 'Armies with cannon can bombard the next territory from the map: walls, earthworks and troops all suffer before a man marches. Each age brings new guns that hit harder, and from the Modern Era they reach further.' },
    { name: 'Ocean Navigation', tech: 'ocean_navigation', text: 'Ships and troops cross the open ocean (deep-sea zones). Galleons rule the waves; voyages reach farther.' },
    { name: 'Colonies', tech: 'cartography', text: 'Send colonists from your ports to unclaimed coasts across the sea. Colonies ship colonial goods home; a large colony can become a nation of its own that follows you, until it wants to be free.' },
  ] },
  { id: 'industrial', name: 'Industrial Era & World Wars', yearsPerTurn: 1, calendarYears: 2, startYear: 1760, index: 5, systems: [
    { name: 'Railways', tech: 'railways', text: 'Lay railways over your roads. Armies ride the rails five territories a turn through your own and allied land; land with railways trades more and settles faster.' },
    { name: 'Factories', tech: 'industrialization', text: 'Factories pour out gold, materials and research and speed every building and regiment in their city.' },
    { name: 'Trench Warfare', tech: 'trench_warfare', arrives: true, text: 'Build trenches, up to three levels deep, and set armies along a border as a trench line. A trench line only defends.' },
    { name: 'Fronts & Army Groups', tech: 'mechanized_warfare', arrives: true, text: 'Group armies into a front against one enemy. On HOLD they spread along the border where the threat is greatest; FALL BACK gives up the border and holds the land behind it. Trenches and other defenses can be built along the whole front.' },
    { name: 'Total War', tech: 'total_war', arrives: true, text: 'Fronts go on the offensive: pick an objective and hold while the staff plan grows, then ADVANCE where the odds are good, or SPEARHEAD with your fastest divisions. Millions of people serve: divisions of ten thousand, tanks, artillery and aircraft.' },
  ] },
  { id: 'modern', name: 'Modern Era', yearsPerTurn: 1, calendarYears: 1.2, startYear: 1930, index: 6, systems: [
    { name: 'Air Power', tech: 'jet_engines', text: 'Fighter wings based in your cities and armies win the skies within their range: whoever rules the sky fights better on the ground. Bombers attack enemy cities. Fighters and radar stop them.' },
    { name: 'Ideologies', tech: 'mass_media', text: 'Choose the ideology of the state — Liberalism, Socialism, Nationalism, Technocracy or Ecocentrism. Nations that share it draw together; rivals drift apart.' },
    { name: 'Global Organizations', tech: 'international_law', text: 'Found or join a Defense Pact (members defend one another), a Trade Bloc (more and richer trade) or the World Assembly (stability and influence for members; condemnation for aggressors).' },
    { name: 'Nuclear Deterrence', tech: 'nuclear_fission', text: 'Nations think twice before they attack somebody with nuclear weapons. It does not stop every war.' },
  ] },
  { id: 'future', name: 'Future Era', yearsPerTurn: 1, calendarYears: 1, startYear: 2050, index: 7, systems: [
    { name: 'Space Program', tech: 'orbital_mechanics', text: 'Build a Launch Complex and put a station in orbit; then bases on the Moon, colonies on Mars and Venus, mines in the asteroid belt and outposts on the outer moons. Colonies grow over time and ship home gold and research.' },
    { name: 'The Doomsday Clock', tech: 'fusion_warheads', text: 'Six dangerous technologies, from nuclear warheads to thinking machines, give great power and push the world towards midnight. Each can end in a catastrophe. At midnight, only nations with colonies beyond Earth survive.' },
    { name: 'Counter-Technologies', tech: 'planetary_shield', text: 'Every dangerous technology has a counter. It protects you from the catastrophe and lets you propose a disarmament treaty in the World Assembly.' },
    { name: 'Megaprojects', tech: 'nanofabrication', text: 'Space Elevator, Orbital Ring, Generation Ark, Global Mind and Dyson Swarm: vast works that change the whole nation.' },
    { name: 'Interstellar Colonies', tech: 'hyperspace_navigation', text: 'Colony ships to other stars: Proxima, Barnard\'s Star, Tau Ceti, TRAPPIST-1 and Kepler-442.' },
    { name: 'Future Tech', tech: 'future_tech', text: 'Research never ends: Future Tech I, II, III… each adds research, gold and stability.' },
  ] },
];
/** The road ahead (CEO directive: each age adds a system or two, building to Hearts of Iron-scale war).
 *  Planned, not built; shown on the Ages tab so players see where the game is going. */
export const FUTURE_AGES = []; // all eight eras of the master bundle are now built
// each age's strategic resource joins its list of systems (0.11)
for (const r of STRATEGIC) { const e = ERAS.find(x => x.id === r.era); if (e) (e.systems ??= []).push({ name: `${r.icon} ${r.name}`, tech: r.reveal, text: r.text, resource: true, ...(r.id === 'oil' ? { arrives: true } : {}) }); }
export const ERA_BY_ID = Object.fromEntries(ERAS.map(e => [e.id, e]));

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
  { id: 'mining', name: 'Mining', era: 'ancient', branch: 'economic', cost: 90, requires: ['masonry'], text: '+25% stone, +10% gold. Barter: buy wood and stone for gold.' },
  { id: 'horseback_riding', name: 'Horseback Riding', era: 'ancient', branch: 'military', cost: 95, requires: ['animal_husbandry'], text: 'Horsemen.' },
  { id: 'writing', name: 'Writing', era: 'ancient', branch: 'cultural', cost: 110, requires: ['mysticism'], text: 'Library, City level.' },
  { id: 'bronze_working', name: 'Bronze Working', era: 'ancient', branch: 'military', cost: 175, requires: ['mining', 'writing'], breakthrough: true, advancesTo: 'bronze', text: 'BREAKTHROUGH: enter the Bronze Age. Spearmen, Smithy. Opens Seafaring, Trade and Roads.' },
  // Bronze
  { id: 'the_wheel', name: 'The Wheel', era: 'bronze', branch: 'infrastructure', cost: 170, requires: ['bronze_working'], text: 'ROADS: build roads (armies march twice as fast, land trade +). Workshop.' },
  { id: 'sailing', name: 'Sailing', era: 'bronze', branch: 'infrastructure', cost: 190, requires: ['bronze_working'], text: 'SEAFARING: Harbors and fleets; every ship can carry troops, and transports carry the most.' },
  { id: 'construction', name: 'Construction', era: 'bronze', branch: 'infrastructure', cost: 240, requires: ['bronze_working'], text: '+20% build speed.' },
  { id: 'chariotry', name: 'Chariotry', era: 'bronze', branch: 'military', cost: 210, requires: ['the_wheel', 'horseback_riding'], text: 'Chariots.' },
  { id: 'currency', name: 'Currency', era: 'bronze', branch: 'economic', cost: 190, requires: ['bronze_working', 'writing'], text: 'TRADE: trade agreements and routes; Market; adjustable tax rate.' },
  { id: 'irrigation', name: 'Irrigation', era: 'bronze', branch: 'economic', cost: 210, requires: ['bronze_working'], text: 'Irrigation works.' },
  { id: 'polytheism', name: 'Polytheism', era: 'bronze', branch: 'cultural', cost: 190, requires: ['bronze_working', 'mysticism'], text: 'Temple; found a religion.' },
  { id: 'code_of_laws', name: 'Code of Laws', era: 'bronze', branch: 'cultural', cost: 225, requires: ['bronze_working', 'writing'], text: 'Chiefdom government; Laws.' },
  { id: 'iron_working', name: 'Iron Working', era: 'bronze', branch: 'military', cost: 370, requires: ['construction', 'currency'], breakthrough: true, advancesTo: 'iron', text: 'BREAKTHROUGH: enter the Iron Age. Swordsmen, Large City level. WALLS & SIEGES: Palisades.' },
  // Iron
  { id: 'fortification', name: 'Fortification', era: 'iron', branch: 'infrastructure', cost: 415, requires: ['iron_working'], text: 'Stone Walls.' },
  { id: 'engineering', name: 'Engineering', era: 'iron', branch: 'infrastructure', cost: 480, requires: ['iron_working', 'construction'], text: 'Aqueduct, Fortress Walls, Metropolis; stone roads (even faster).' },
  { id: 'siege_craft', name: 'Siege Craft', era: 'iron', branch: 'military', cost: 450, requires: ['iron_working'], text: 'Catapults (batter down walls).' },
  { id: 'cavalry_tactics', name: 'Cavalry Tactics', era: 'iron', branch: 'military', cost: 465, requires: ['iron_working', 'chariotry'], text: 'Cavalry.' },
  { id: 'trade_networks', name: 'Trade Networks', era: 'iron', branch: 'economic', cost: 415, requires: ['iron_working', 'sailing'], text: '+50% trade route income; +1 trade route.' },
  { id: 'philosophy', name: 'Philosophy', era: 'iron', branch: 'cultural', cost: 480, requires: ['iron_working', 'code_of_laws'], text: '+15% research; Great People appear more often.' },
  { id: 'statecraft', name: 'Statecraft', era: 'iron', branch: 'cultural', cost: 465, requires: ['iron_working', 'code_of_laws'], text: 'Monarchy and Republic governments.' },
  { id: 'feudalism', name: 'Feudalism', era: 'iron', branch: 'military', cost: 700, requires: ['fortification', 'statecraft'], breakthrough: true, advancesTo: 'medieval', text: 'BREAKTHROUGH: enter the Medieval Era. Feudal Monarchy, Men-at-Arms. FEUDAL LEVIES and VASSALS & MARRIAGES.' },
  // Medieval
  { id: 'castles', name: 'Castles', era: 'medieval', branch: 'infrastructure', cost: 560, requires: ['feudalism'], text: 'Castle (walls level 4).' },
  { id: 'heavy_plough', name: 'Heavy Plow', era: 'medieval', branch: 'infrastructure', cost: 520, requires: ['feudalism'], text: 'Mill (+25% food).' },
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
  { id: 'telegraph', name: 'Telegraph', era: 'industrial', branch: 'infrastructure', cost: 860, requires: ['railways'], text: 'ARMY CORPS: larger armies under one command. +10% research.' },
  { id: 'democracy', name: 'Democracy', era: 'industrial', branch: 'cultural', cost: 860, requires: ['steam_power', 'parliamentarism'], text: 'Democratic Republic.' },
  { id: 'socialism', name: 'Socialism', era: 'industrial', branch: 'cultural', cost: 860, requires: ['industrialization'], text: 'One-Party Vanguard State.' },
  { id: 'artillery', name: 'Modern Artillery', era: 'industrial', branch: 'military', cost: 880, requires: ['rifling'], text: 'Artillery Corps; Fortified Line.' },
  { id: 'dreadnoughts', name: 'Dreadnoughts', era: 'industrial', branch: 'military', cost: 900, requires: ['industrialization', 'ocean_navigation'], text: 'Battleships.' },
  { id: 'combustion', name: 'Combustion', era: 'industrial', branch: 'economic', cost: 900, requires: ['industrialization'], text: '+20% materials; Oil Refinery.' },
  { id: 'aviation', name: 'Aviation', era: 'industrial', branch: 'military', cost: 940, requires: ['combustion'], text: 'Fighter Wings.' },
  { id: 'mechanized_warfare', name: 'Mechanized Warfare', era: 'industrial', branch: 'military', cost: 980, requires: ['combustion', 'trench_warfare'], text: 'FRONTS & ARMY GROUPS. Armored Divisions.' },
  { id: 'total_war', name: 'Total War', era: 'industrial', branch: 'military', cost: 1000, requires: ['telegraph', 'mechanized_warfare'], text: 'TOTAL WAR: fronts can ADVANCE and SPEARHEAD toward an objective. Mass Mobilization law; Military Junta.' },
  { id: 'electronics', name: 'Electronics', era: 'industrial', branch: 'infrastructure', cost: 1100, requires: ['total_war', 'aviation'], breakthrough: true, advancesTo: 'modern', text: 'BREAKTHROUGH: enter the Modern Era.' },
  // Modern Era
  { id: 'mass_media', name: 'Mass Media', era: 'modern', branch: 'cultural', cost: 900, requires: ['electronics'], text: 'IDEOLOGIES.' },
  { id: 'international_law', name: 'International Law', era: 'modern', branch: 'cultural', cost: 920, requires: ['electronics'], text: 'GLOBAL ORGANISATIONS.' },
  { id: 'jet_engines', name: 'Jet Engines', era: 'modern', branch: 'military', cost: 940, requires: ['electronics'], text: 'AIR POWER: Jet Fighters; air superiority.' },
  { id: 'strategic_bombing', name: 'Strategic Bombing', era: 'modern', branch: 'military', cost: 960, requires: ['jet_engines'], text: 'Strategic Bombers.' },
  { id: 'radar', name: 'Radar', era: 'modern', branch: 'infrastructure', cost: 900, requires: ['electronics'], text: 'Radar Station (air defense).' },
  { id: 'computers', name: 'Computers', era: 'modern', branch: 'economic', cost: 980, requires: ['electronics'], text: 'Research Lab; Corporate Directorate.' },
  { id: 'combined_arms', name: 'Combined Arms', era: 'modern', branch: 'military', cost: 1000, requires: ['electronics', 'total_war'], text: 'Mechanized Infantry, Main Battle Tanks.' },
  { id: 'guided_missiles', name: 'Guided Missiles', era: 'modern', branch: 'military', cost: 1040, requires: ['radar', 'jet_engines'], text: 'Missile Cruisers.' },
  { id: 'nuclear_fission', name: 'Nuclear Fission', era: 'modern', branch: 'infrastructure', cost: 1100, requires: ['computers'], text: 'NUCLEAR DETERRENCE; Nuclear Plant.' },
  { id: 'space_flight', name: 'Interplanetary Flight', era: 'modern', branch: 'infrastructure', cost: 1800, requires: ['guided_missiles', 'computers'], breakthrough: true, advancesTo: 'future', text: 'BREAKTHROUGH: ships that leave Earth orbit to stay. Enter the Future Era.' },
  // Future Era — Near Future (doomsday technologies carry `doomsday`; their counters carry `counter`)
  { id: 'orbital_mechanics', name: 'Orbital Mechanics', era: 'future', branch: 'infrastructure', cost: 930, requires: ['space_flight'], text: 'SPACE PROGRAM: Launch Complex; Low Orbit Station.' },
  { id: 'fusion_power', name: 'Fusion Power', era: 'future', branch: 'economic', cost: 960, requires: ['space_flight'], text: 'Fusion Reactor.' },
  { id: 'neural_networks', name: 'Neural Networks', era: 'future', branch: 'economic', cost: 930, requires: ['space_flight'], text: 'Quantum Server Vault; Neural Consensus government.' },
  { id: 'genetic_engineering', name: 'Genetic Engineering', era: 'future', branch: 'cultural', cost: 930, requires: ['space_flight'], text: 'Gene Clinic.' },
  { id: 'powered_armour', name: 'Powered Armor', era: 'future', branch: 'military', cost: 960, requires: ['space_flight'], text: 'Powered Armor Infantry.' },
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
  { id: 'self_replicating_nanites', name: 'Self-Replicating Nanites', era: 'future', branch: 'infrastructure', cost: 1610, requires: ['nanofabrication'], doomsday: 'nanites', effects: { buildSpeed: 50, goldPct: 15 }, text: '⬢ DOOMSDAY: machines that build themselves (+50% build speed, +15% gold). Risk: the Gray Tide.' },
  { id: 'orbital_bombardment', name: 'Orbital Bombardment', era: 'future', branch: 'military', cost: 1670, requires: ['starfighters', 'lunar_industry'], doomsday: 'wmd', text: '☢ DOOMSDAY: kinetic strikes from orbit on any enemy land — no fallout, a smaller push on the Clock. Needs a Low Orbit Station.' },
  { id: 'alignment_protocols', name: 'Alignment Protocols', era: 'future', branch: 'economic', cost: 1490, requires: ['neural_networks'], counter: 'ai', effects: { stability: 3 }, text: 'COUNTER ⌬: your machines stay loyal — no Machine Uprising in your realm; +3 stability.' },
  { id: 'nanite_immune_lattice', name: 'Nanite Immune Lattice', era: 'future', branch: 'infrastructure', cost: 1490, requires: ['nanofabrication'], counter: 'nanites', text: 'COUNTER ⬢: the Gray Tide cannot take your land.' },
  // Interstellar
  { id: 'antimatter_power', name: 'Antimatter Power', era: 'future', branch: 'economic', cost: 1860, requires: ['fusion_drive', 'nanofabrication'], text: 'Antimatter Reactor; Outer Moons colonies.' },
  { id: 'hyperspace_navigation', name: 'Hyperspace Navigation', era: 'future', branch: 'infrastructure', cost: 2110, requires: ['antimatter_power', 'fusion_drive'], text: 'INTERSTELLAR: colony ships to other stars.' },
  { id: 'orbital_battlestations', name: 'Orbital Battlestations', era: 'future', branch: 'military', cost: 1980, requires: ['laser_weapons', 'starfighters'], text: 'Orbital Battlestations.' },
  { id: 'void_dreadnoughts', name: 'Void Dreadnoughts', era: 'future', branch: 'military', cost: 2230, requires: ['orbital_battlestations', 'antimatter_power'], text: 'Void Dreadnoughts.' },
  { id: 'dyson_swarm', name: 'Dyson Swarm', era: 'future', branch: 'economic', cost: 2230, requires: ['antimatter_power', 'orbital_mechanics'], text: 'MEGAPROJECT: Dyson Swarm.' },
  { id: 'mind_uploading', name: 'Mind Uploading', era: 'future', branch: 'cultural', cost: 2110, requires: ['alignment_protocols', 'genetic_engineering'], effects: { stability: 10, researchPct: 10 }, text: 'Digital minds: +10 stability, +10% research; MEGAPROJECT: Global Mind.' },
  { id: 'vacuum_energy', name: 'Vacuum Energy', era: 'future', branch: 'infrastructure', cost: 2110, requires: ['antimatter_power'], doomsday: 'vacuum', effects: { goldPct: 40, researchPct: 20 }, text: '✺ DOOMSDAY: power from empty space (+40% gold, +20% research). Risk: a Reactor Cascade.' },
  { id: 'containment_fields', name: 'Containment Fields', era: 'future', branch: 'infrastructure', cost: 1980, requires: ['antimatter_power'], counter: 'vacuum', text: 'COUNTER ✺: your reactors cannot cascade.' },
  // Dropships, counters to the great weapons, and the last jewel (CEO, 2 January 2027)
  { id: 'jump_packs', name: 'Jump Packs', era: 'future', branch: 'military', cost: 1200, requires: ['powered_armour'], text: 'Jump Troopers, who leap over two territories and land in a third.' },
  { id: 'drop_doctrine', name: 'Drop Doctrine', era: 'future', branch: 'military', cost: 1430, requires: ['powered_armour', 'orbital_mechanics'], text: 'Assault Dropships and the Dropship Yard: an army lands far behind the border.' },
  { id: 'drop_denial', name: 'Drop Denial', era: 'future', branch: 'military', cost: 1550, requires: ['drop_doctrine', 'railguns'], effects: { defensePct: 5 }, text: 'COUNTER to landings: the Planetary Defense Net breaks up landings around it.' },
  { id: 'global_lift', name: 'Global Lift', era: 'future', branch: 'military', cost: 1860, requires: ['drop_doctrine', 'orbital_logistics'], text: 'Heavy Dropships. Your dropships now reach any land on Earth.' },
  { id: 'void_boarding', name: 'Void Boarding', era: 'future', branch: 'military', cost: 1800, requires: ['drop_doctrine', 'starfighters'], text: 'Void Marines and Boarding Frigates fight for orbit ship by ship.' },
  { id: 'shield_breaking', name: 'Shield Breaking', era: 'future', branch: 'military', cost: 1800, requires: ['laser_weapons', 'planetary_shield'], text: 'COUNTER to Planetary Shields: Shield-Breaker batteries open the sky for a landing.' },
  { id: 'colony_charters', name: 'Colony Charters', era: 'future', branch: 'cultural', cost: 1550, requires: ['lunar_industry', 'global_network'], effects: { spacePct: 10 }, text: 'Colony Ministry and Colony Militia; off-world colonies yield 10% more.' },
  { id: 'earth_accord', name: 'The Earth Accord', era: 'future', branch: 'cultural', cost: 1980, requires: ['planetary_governance', 'climate_restoration'], effects: { stability: 5, influence: 1 }, text: 'COUNTER to the Doomsday Clock: many worlds, one Earth. Every nation that signs turns the clock back a little each turn.' },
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

for (const t of TECHS) { const x = TECH_EFFECTS_11[t.id]; if (!x) continue; t.effects = { ...(t.effects || {}) }; for (const [k, v] of Object.entries(x[0])) t.effects[k] = (t.effects[k] || 0) + v; t.text = `${t.text || ''} ${x[1]}`.trim(); }
// Tech pacing plan (Dec 2026): split techs into Tiers I/II/III and price every node for ~2.5 typical turns.
// ERA_PACE_11 is retained for reference only; node costs now come from applyNodeCosts.
markEndgame(TECHS);
applyTiers(TECHS, effectText);
TECHS.push(...doctrineTechs(effectText));
applyNodeCosts(TECHS, ERA_BASE_COST, ERA_RP_CALIBRATION);
export const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t]));

/** City development levels (one city per territory in the core build). */
export const CITY_LEVELS = [
  { level: 1, name: 'Village', minPop: 0, slots: 2, requires: null, cost: null },
  { level: 2, name: 'Town', minPop: 8, slots: 3, requires: 'masonry', cost: { wood: 60, stone: 40, gold: 40 } },
  { level: 3, name: 'City', minPop: 20, slots: 4, requires: 'writing', cost: { wood: 80, stone: 100, gold: 100 } },
  { level: 4, name: 'Large City', minPop: 45, slots: 5, requires: 'iron_working', cost: { wood: 120, stone: 180, gold: 200 } },
  { level: 5, name: 'Metropolis', minPop: 90, slots: 6, requires: 'engineering', cost: { wood: 200, stone: 300, gold: 400 } },
];

/** What a place of this level is called. From the age of railways a province's chief place is a city of millions, never a village. */
const LATE_CITY = ['', 'Small City', 'City', 'Large City', 'Great City', 'Metropolis'];
export const cityRank = (level, eraId) => (['industrial', 'modern', 'future'].includes(eraId) && LATE_CITY[level]) || (CITY_LEVELS.find(c => c.level === level) ?? CITY_LEVELS[0]).name;

/** Buildings. Effects are read by the economy system. */
export const BUILDINGS = [
  { id: 'farmstead', name: 'Farmstead', requires: 'animal_husbandry', cost: { wood: 25, stone: 10 }, years: 15, effects: { foodPct: 10 }, text: '+10% food production in this territory.' },
  { id: 'storehouse', name: 'Storehouse', requires: 'pottery', cost: { wood: 35, stone: 15 }, years: 15, effects: { storeCap: 50 }, text: '+50 to the realm storage capacity for each built Storehouse.' },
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
  { id: 'smithy', name: 'Smithy', requires: 'bronze_working', cost: { wood: 30, stone: 30 }, years: 20, effects: { unitStrength: 10, gold: 0.2, equipTier: 1 }, text: 'Bronze Weapons & Armor (Tier I) for troops trained or re-equipped here; +0.2 gold/yr.' },
  { id: 'armory', name: 'Master Armorer', requires: 'iron_working', replaces: 'smithy', cost: { wood: 45, stone: 65, gold: 60 }, years: 18, effects: { unitStrength: 16, gold: 0.4, equipTier: 2 }, text: 'Silver Weapons & Armor (Tier II) for troops trained or re-equipped here. Replaces Smithy.' },
  { id: 'war_foundry', name: 'Heavy Foundry & Arsenal', requires: 'steel', replaces: 'armory', cost: { stone: 130, gold: 180 }, years: 12, effects: { unitStrength: 22, gold: 0.8, buildSpeed: 20, equipTier: 3 }, text: 'Gold Weapons & Armor (Tier III) for troops trained or re-equipped here; +20% build speed. Replaces Master Armorer.' },
  { id: 'proving_grounds', name: 'Proving Grounds', requires: 'feudalism', cost: { wood: 55, stone: 45, gold: 70 }, years: 16, effects: { manpowerPct: 10, startRank: 2 }, text: 'Recruits start at rank 3, with three silver chevrons; +10% manpower.' },
  { id: 'war_college', name: 'Military Academy', requires: 'rifling', replaces: 'proving_grounds', cost: { stone: 120, gold: 200 }, years: 12, effects: { manpowerPct: 15, research: 0.4, startRank: 4 }, text: 'Recruits start at rank 4, with four silver chevrons; +15% manpower, +0.4 research/yr.' },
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
  { id: 'university', name: 'University', requires: 'scholasticism', replaces: 'library', standaloneUpgrade: true, cost: { stone: 100, gold: 150 }, years: 30, effects: { research: 0.8 }, text: '+0.8 research/yr.' },
  { id: 'star_fort', name: 'Star Fort', requires: 'gunpowder', replaces: 'castle', cost: { stone: 260, gold: 120 }, years: 20, effects: { walls: 5, stability: 3 }, text: 'Walls level 5, built to shrug off cannon. Needs a Castle.' },
  { id: 'observatory', name: 'Observatory', requires: 'astronomy', cost: { stone: 80, gold: 140 }, years: 20, effects: { research: 1 }, text: '+1 research/yr.' },
  { id: 'factory', name: 'Factory', requires: 'industrialization', replaces: 'workshop', standaloneUpgrade: true, cost: { stone: 120, wood: 80, gold: 150 }, years: 10, effects: { gold: 1.2, research: 0.3, wood: 0.5, stone: 0.5, buildSpeed: 50 }, text: '+1.2 gold, +0.3 research, +0.5 wood and stone per year; +50% build speed.' },
  { id: 'refinery', name: 'Oil Refinery', requires: 'combustion', cost: { stone: 150, gold: 200 }, years: 10, effects: { gold: 1.5, manpowerPct: 5 }, text: '+1.5 gold/yr; fuels the war machine.' },
  { id: 'fortified_line', name: 'Fortified Line', requires: 'artillery', replaces: 'star_fort', cost: { stone: 300, gold: 150 }, years: 10, effects: { walls: 6 }, text: 'Walls level 6: bunkers and trenches. Needs a Star Fort.' },
  { id: 'radar_station', name: 'Radar Station', requires: 'radar', cost: { stone: 100, gold: 200 }, years: 6, effects: { airDefence: 50 }, text: 'Fighters over this city intercept raids 50% harder, and meet enemy fighters 25% better prepared.' },
  { id: 'research_lab', name: 'Research Lab', requires: 'computers', replaces: 'university', standaloneUpgrade: true, cost: { stone: 120, gold: 300 }, years: 8, effects: { research: 2 }, text: '+2 research/yr.' },
  { id: 'power_grid', name: 'National Power Grid', requires: 'electronics', cost: { stone: 140, gold: 240 }, years: 8, effects: { gold: 2.5, buildSpeed: 25 }, text: '+2.5 gold/yr; +25% build speed.' },
  { id: 'stock_exchange', name: 'Stock Exchange', requires: 'stock_exchanges', replaces: 'market', standaloneUpgrade: true, cost: { stone: 120, gold: 320 }, years: 8, effects: { goldPct: 55, tradeRoutes: 1 }, text: '+55% gold; +1 trade route for the realm.' },
  { id: 'media_network', name: 'Global Media Network', requires: 'mass_media', cost: { stone: 90, gold: 260 }, years: 8, effects: { influence: 1.2, stability: 8 }, text: '+1.2 influence/yr, +8 stability.' },
  { id: 'nuclear_plant', name: 'Nuclear Plant', requires: 'nuclear_fission', cost: { stone: 300, gold: 400 }, years: 10, effects: { gold: 3, buildSpeed: 25 }, text: '+3 gold/yr; +25% build speed.' },
  { id: 'launch_complex', name: 'Launch Complex', requires: 'orbital_mechanics', free: true, cost: { stone: 300, gold: 500 }, years: 8, effects: { research: 1 }, text: 'Launches to orbit and beyond. +1 research/yr. Takes no building slot.' },
  { id: 'fusion_reactor', name: 'Fusion Reactor', requires: 'fusion_power', replaces: 'nuclear_plant', cost: { stone: 300, gold: 600 }, years: 8, effects: { gold: 6, buildSpeed: 40 }, text: '+6 gold/yr; +40% build speed. Replaces a Nuclear Plant.' },
  { id: 'quantum_vault', name: 'Quantum Server Vault', requires: 'neural_networks', replaces: 'research_lab', standaloneUpgrade: true, cost: { stone: 200, gold: 500 }, years: 8, effects: { research: 4 }, text: '+4 research/yr.' },
  { id: 'gene_clinic', name: 'Gene Clinic', requires: 'genetic_engineering', cost: { stone: 150, gold: 400 }, years: 6, effects: { capacityPct: 20, stability: 3 }, text: '+20% population capacity; +3 stability.' },
  { id: 'arcology', name: 'Arcology', requires: 'arcologies', cost: { stone: 500, gold: 600 }, years: 12, effects: { capacityPct: 60, gold: 2 }, text: 'A city in one tower: +60% population capacity; +2 gold/yr.' },
  { id: 'shield_generator', name: 'Shield Generator', requires: 'planetary_shield', replaces: 'fortified_line', cost: { stone: 400, gold: 600 }, years: 8, effects: { walls: 8, airDefence: 100 }, text: 'Walls level 8 and an energy dome: fighters defending here intercept twice as hard. Needs a Fortified Line.' },
  { id: 'nanoforge', name: 'Nanoforge', requires: 'nanofabrication', replaces: 'factory', standaloneUpgrade: true, cost: { stone: 300, gold: 700 }, years: 8, effects: { buildSpeed: 60, stone: 3, wood: 3, gold: 1.2, research: 0.3 }, text: '+60% build speed; +3 stone and wood/yr; preserves industrial gold and research output.' },
  { id: 'antimatter_reactor', name: 'Antimatter Reactor', requires: 'antimatter_power', replaces: 'fusion_reactor', cost: { stone: 400, gold: 900 }, years: 10, effects: { gold: 12, buildSpeed: 50 }, text: '+12 gold/yr; +50% build speed. Needs a Fusion Reactor.' },
  { id: 'dropship_yard', name: 'Dropship Yard', requires: 'drop_doctrine', cost: { stone: 320, gold: 900, iron: 6 }, years: 7, effects: { buildSpeed: 15 }, text: 'Armies that drop from here pay half the fuel and are ready again a turn sooner. +15% build speed.' },
  { id: 'planetary_defense_net', name: 'Planetary Defense Net', requires: 'drop_denial', cost: { stone: 420, gold: 1000, iron: 6 }, years: 8, effects: { airDefence: 60 }, text: 'Guns and hunter satellites over this land and its neighbors: enemy landings lose many more troops.' },
  { id: 'orbital_tether_port', name: 'Orbital Tether Port', requires: 'orbital_logistics', cost: { stone: 450, gold: 1200 }, years: 9, effects: { gold: 9, tradeRoutes: 1 }, text: '+9 gold/yr and +1 trade route. Armies that land from the sky carry supplies for three more turns.' },
  { id: 'colony_ministry', name: 'Colony Ministry', requires: 'colony_charters', cost: { stone: 260, gold: 900 }, years: 7, effects: { influence: 1.5 }, text: '+1.5 influence/yr. Your first ministry raises every off-world yield by 15%.' },
  { id: 'containment_vault', name: 'Containment Vault', requires: 'containment_fields', cost: { stone: 500, gold: 1300, iron: 8 }, years: 9, effects: { stability: 4, research: 2 }, text: '+4 stability and +2 research/yr. Dangerous machines are kept under watch: the Doomsday Clock turns back a little each turn.' },
  { id: 'aqueduct', name: 'Aqueduct', requires: 'engineering', cost: { stone: 120, gold: 60 }, years: 30, effects: { capacityPct: 40 }, text: '+40% population capacity.' },
];
BUILDINGS.push(...EXTRACTION_BUILDINGS, ...NEW_BUILDINGS, ...BUILDINGS_11);
BUILDINGS.push(
 {id:'naval_dockyard',name:'Naval Dockyard',requires:'industrialization',coastal:true,free:true,cost:{gold:180,stone:100,iron:3},years:6,effects:{},text:'Specialized warship construction; +80% naval production capacity. Requires a harbor for ships.'},
 {id:'airfield',name:'Airfield',requires:'aviation',free:true,cost:{gold:130,stone:70},years:4,effects:{},text:'Aircraft production, basing and operations; +50% aircraft production capacity.'}
);
for (const b of BUILDINGS) { if (BUILDING_RES[b.id]) b.cost = { ...b.cost, ...BUILDING_RES[b.id] }; if (BUILDING_FUEL[b.id] && Object.keys(BUILDING_FUEL[b.id]).length) b.fuel = BUILDING_FUEL[b.id]; }
applyRunningMaterials(BUILDINGS, TECH_BY_ID);
/** Improvements cost a little more gold for what they give (CEO, 22 Dec 2026). Each effect is worth points; a point
 *  costs more gold in later ages, so a farmstead asks a few coins and a stock exchange a real sum. Wood, stone and
 *  building time are unchanged. */
const IMPROVEMENT_POINTS = { foodPct: 0.1, growth: 5, goldPct: 0.12, gold: 1.6, research: 2.4, influence: 3, stability: 0.2, walls: 0.7, capacityPct: 0.07, manpowerPct: 0.15, buildSpeed: 0.06, tradeRoutes: 2, unitStrength: 0.12, equipTier: 0.6, startRank: 0.8, recruitSpeed: 0.03, airDefence: 0.03, storeCap: 0.02, faith: 1, harbor: 1.5, wood: 0.8, stone: 0.8, produce: 2 };
const IMPROVEMENT_GOLD_PER_POINT = { ancient: 2, bronze: 3, iron: 4, medieval: 5, renaissance: 7, industrial: 9, modern: 13, future: 18 };
export function improvementValue(b) { let v = 0; for (const [k, x] of Object.entries(b.effects || {})) if (typeof x === 'number') v += x * (IMPROVEMENT_POINTS[k] || 0); return Math.max(1, v); }
for (const b of BUILDINGS) {
  const era = TECHS.find(t => t.id === b.requires)?.era ?? 'ancient';
  b.goldRise = 5 * Math.max(1, Math.round(improvementValue(b) * IMPROVEMENT_GOLD_PER_POINT[era] / 5));
  b.cost = { ...b.cost, gold: (b.cost.gold || 0) + b.goldRise };
}
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));
/** Shared building-chain rules for queues, completed construction and historical presets. */
const _ancestors = new Map(); // every form a building grew out of; the chains never change
export function buildingSupersedes(descendant, ancestor) {
  let line=_ancestors.get(descendant);
  if(!line){line=new Set();let id=BUILDING_BY_ID[descendant]?.replaces;while(id&&id!==descendant&&!line.has(id)){line.add(id);id=BUILDING_BY_ID[id]?.replaces;}_ancestors.set(descendant,line);}
  return line.has(ancestor);
}
export function completedBuildingList(buildings, id) {
  const list=[...new Set(buildings||[])];
  if(!BUILDING_BY_ID[id]||list.some(b=>buildingSupersedes(b,id)))return list;
  return [...list.filter(b=>b!==id&&!buildingSupersedes(id,b)),id];
}
export function buildingSlotCount(buildings) {
  return [...new Set(buildings||[])].filter(id=>BUILDING_BY_ID[id]&&!BUILDING_BY_ID[id].free&&!BUILDING_BY_ID[id].effects?.walls).length;
}

/** Units. One regiment = 500 men (0.5k manpower). Upkeep per year. */
export const UNITS = [
  { id: 'militia', name: 'Militia', requires: null, cost: { gold: 8 }, manpower: 0.5, years: 0, attack: 1, defense: 2, speed: 1, upkeep: { food: 0.05 }, upgradesTo: null, text: 'Raised instantly from the population. Weak.' },
  { id: 'warriors', name: 'Warriors', requires: null, cost: { gold: 15, wood: 5 }, manpower: 0.5, years: 10, attack: 3, defense: 2, speed: 1, upkeep: { gold: 0.2, food: 0.15 }, upgradesTo: 'spearmen' },
  { id: 'archers', name: 'Archers', requires: 'archery', ranged: true, cost: { gold: 20, wood: 15 }, manpower: 0.5, years: 10, attack: 3, defense: 4, speed: 1, upkeep: { gold: 0.25, food: 0.15 }, upgradesTo: 'crossbowmen', text: 'Strong defenders.' },
  { id: 'horsemen', name: 'Horsemen', requires: 'horseback_riding', cost: { gold: 35 }, manpower: 0.5, years: 10, attack: 5, defense: 2, speed: 2, mounted: true, upkeep: { gold: 0.4, food: 0.25 }, upgradesTo: 'chariots' },
  { id: 'spearmen', name: 'Spearmen', requires: 'bronze_working', cost: { gold: 24, wood: 10 }, manpower: 0.5, years: 10, attack: 4, defense: 5, speed: 1, antiMounted: true, upkeep: { gold: 0.3, food: 0.15 }, upgradesTo: 'swordsmen' },
  { id: 'chariots', name: 'Chariots', requires: 'chariotry', cost: { gold: 40, wood: 20 }, manpower: 0.5, years: 10, attack: 7, defense: 3, speed: 2, mounted: true, upkeep: { gold: 0.5, food: 0.25 }, upgradesTo: 'cavalry' },
  { id: 'swordsmen', name: 'Swordsmen', requires: 'iron_working', cost: { gold: 45, stone: 10 }, manpower: 0.5, years: 6, attack: 7, defense: 5, speed: 1, upkeep: { gold: 0.45, food: 0.15 }, upgradesTo: 'men_at_arms' },
  { id: 'catapult', name: 'Catapult', requires: 'siege_craft', cost: { gold: 60, wood: 40 }, manpower: 0.5, years: 6, attack: 5, defense: 2, speed: 1, siege: 4, upkeep: { gold: 0.5, food: 0.1 }, upgradesTo: 'trebuchet', text: 'Four times as effective in sieges.' },
  { id: 'galley', name: 'Galley', requires: 'sailing', naval: true, needsHarbor: true, cost: { gold: 35, wood: 40 }, manpower: 0.25, years: 10, attack: 3, defense: 3, speed: 3, upkeep: { gold: 0.3 }, upgradesTo: 'trireme', text: 'Warship. Raise a fleet from galleys to escort crossings, fight at sea and blockade ports. Needs a Harbor.' },
  { id: 'trireme', name: 'Trireme', requires: 'iron_working', naval: true, needsHarbor: true, cost: { gold: 55, wood: 50 }, manpower: 0.25, years: 8, attack: 5, defense: 4, speed: 3, upkeep: { gold: 0.45 }, upgradesTo: 'cog', text: 'Iron Age warship with a bronze ram. Needs a Harbor.' },
  { id: 'cavalry', name: 'Cavalry', requires: 'cavalry_tactics', cost: { gold: 70 }, manpower: 0.5, years: 6, attack: 9, defense: 4, speed: 2, mounted: true, upkeep: { gold: 0.6, food: 0.25 }, upgradesTo: 'knights' },
  { id: 'men_at_arms', name: 'Men-at-Arms', requires: 'feudalism', cost: { gold: 60, stone: 15 }, manpower: 0.5, years: 4, attack: 11, defense: 10, speed: 1, upkeep: { gold: 0.55, food: 0.15 }, upgradesTo: 'pike_and_shot', text: 'Armored foot soldiers.' },
  { id: 'crossbowmen', name: 'Crossbowmen', requires: 'crossbows', ranged: true, cost: { gold: 50, wood: 25 }, manpower: 0.5, years: 4, attack: 7, defense: 9, speed: 1, upkeep: { gold: 0.45, food: 0.15 }, upgradesTo: 'musketeers', text: 'Deadly defenders; good skirmishers.' },
  { id: 'knights', name: 'Knights', requires: 'chivalry', cost: { gold: 100, stone: 10 }, manpower: 0.5, years: 4, attack: 14, defense: 7, speed: 2, mounted: true, upkeep: { gold: 0.8, food: 0.3 }, upgradesTo: 'cuirassiers', text: 'Heavy cavalry; devastating in a charge.' },
  { id: 'trebuchet', name: 'Trebuchet', requires: 'siege_engines', cost: { gold: 90, wood: 60 }, manpower: 0.5, years: 4, attack: 6, defense: 2, speed: 1, siege: 7, upkeep: { gold: 0.6, food: 0.1 }, upgradesTo: 'cannon', text: 'Seven times as effective in sieges.' },
  { id: 'cog', name: 'Cog', requires: 'shipbuilding', naval: true, needsHarbor: true, transportCapacity: 4, cost: { gold: 70, wood: 60 }, manpower: 0.25, years: 4, attack: 7, defense: 7, speed: 3, upkeep: { gold: 0.5 }, upgradesTo: 'galleon', text: 'Medieval warship and transport. Carries up to 4 land unit stacks. Needs a Harbor.' },
  { id: 'pike_and_shot', name: 'Pike & Shot', requires: 'pike_and_shot', ranged: true, cost: { gold: 80, wood: 20 }, manpower: 0.5, years: 3, attack: 11, defense: 14, speed: 1, upkeep: { gold: 0.7, food: 0.15 }, upgradesTo: 'rifle_division', text: 'Pikes and muskets in one formation.' },
  { id: 'musketeers', name: 'Musketeers', requires: 'gunpowder', ranged: true, cost: { gold: 70, wood: 15 }, manpower: 0.5, years: 3, attack: 12, defense: 11, speed: 1, upkeep: { gold: 0.65, food: 0.15 }, upgradesTo: 'rifle_division', text: 'Firearms infantry.' },
  { id: 'cuirassiers', name: 'Cuirassiers', requires: 'cuirassiers', cost: { gold: 120, stone: 10 }, manpower: 0.5, years: 3, attack: 17, defense: 9, speed: 2, mounted: true, upkeep: { gold: 0.95, food: 0.3 }, upgradesTo: 'armored_division', text: 'Armored pistol cavalry.' },
  { id: 'cannon', name: 'Cannon', requires: 'gunpowder', cost: { gold: 110, stone: 30 }, manpower: 0.5, years: 3, attack: 9, defense: 2, speed: 1, siege: 10, upkeep: { gold: 1.3, food: 0.1 }, upgradesTo: 'artillery_corps', text: 'Ten times as effective in sieges.' },
  { id: 'galleon', name: 'Galleon', requires: 'ocean_navigation', naval: true, needsHarbor: true, transportCapacity: 8, cost: { gold: 110, wood: 90 }, manpower: 0.25, years: 3, attack: 11, defense: 11, speed: 4, upkeep: { gold: 0.7 }, upgradesTo: 'battleship', text: 'Ocean-going warship and troop transport. Carries up to 8 land unit stacks. Needs a Harbor.' },
  { id: 'rifle_division', name: 'Rifle Division', requires: 'rifling', ranged: true, men: 10000, cost: { gold: 140, stone: 20 }, manpower: 1, years: 2, attack: 20, defense: 24, speed: 1, upkeep: { gold: 1.1, food: 0.3 }, upgradesTo: 'mech_infantry', text: 'Ten thousand riflemen.' },
  { id: 'artillery_corps', name: 'Artillery Corps', requires: 'artillery', men: 10000, cost: { gold: 180, stone: 60 }, manpower: 1, years: 2, attack: 31, defense: 12, speed: 1, siege: 16, upkeep: { gold: 1.3, food: 0.2 }, upgradesTo: null, text: 'Guns that level fortresses.' },
  { id: 'armored_division', name: 'Armored Division', requires: 'mechanized_warfare', mounted: true, men: 10000, cost: { gold: 280, stone: 80 }, manpower: 1, years: 2, attack: 38, defense: 22, speed: 3, upkeep: { gold: 2.2, food: 0.3 }, upgradesTo: 'main_battle_tank', text: 'Tanks. Fast and hard-hitting.' },
  { id: 'fighter_wing', name: 'Fighter Wing', requires: 'aviation', air: true, radius: 50, men: 2000, cost: { gold: 240, stone: 40 }, manpower: 0.5, years: 2, attack: 26, defense: 26, speed: 3, upkeep: { gold: 1.8 }, upgradesTo: 'jet_fighter', text: 'Air cover for 50 map units around its base (a city or an army).' },
  { id: 'jet_fighter', name: 'Jet Fighter Wing', requires: 'jet_engines', air: true, radius: 90, men: 2000, cost: { gold: 380, stone: 60 }, manpower: 0.5, years: 2, attack: 45, defense: 45, speed: 4, upkeep: { gold: 2.6 }, upgradesTo: 'drone_swarm', text: 'Air superiority for 90 map units around its base.' },
  { id: 'strategic_bomber', name: 'Strategic Bomber Wing', requires: 'strategic_bombing', air: true, bomber: true, radius: 160, men: 2000, cost: { gold: 460, stone: 80 }, manpower: 0.5, years: 2, attack: 40, defense: 15, speed: 4, upkeep: { gold: 3 }, upgradesTo: null, text: 'Bombs enemy cities within 160 map units: damage, devastation, halted production.' },
  { id: 'mech_infantry', name: 'Mechanized Infantry', requires: 'combined_arms', ranged: true, men: 10000, cost: { gold: 260, stone: 50 }, manpower: 1, years: 2, attack: 36, defense: 42, speed: 2, upkeep: { gold: 2, food: 0.3 }, upgradesTo: 'powered_armour', text: 'Infantry in armored carriers.' },
  { id: 'main_battle_tank', name: 'Main Battle Tank Division', requires: 'combined_arms', mounted: true, men: 10000, cost: { gold: 420, stone: 120 }, manpower: 1, years: 2, attack: 62, defense: 40, speed: 3, upkeep: { gold: 3.2, food: 0.3 }, upgradesTo: 'hover_tank', text: 'Modern armor.' },
  { id: 'missile_cruiser', name: 'Missile Cruiser', requires: 'guided_missiles', naval: true, needsHarbor: true, men: 1000, cost: { gold: 480, stone: 140 }, manpower: 0.5, years: 2, attack: 52, defense: 46, speed: 5, upkeep: { gold: 3 }, upgradesTo: 'railgun_cruiser', text: 'Missile warship. Needs a Harbor.' },
  { id: 'powered_armour', name: 'Powered Armor Infantry', requires: 'powered_armour', ranged: true, men: 5000, cost: { gold: 420, stone: 80 }, manpower: 0.5, years: 2, attack: 70, defense: 80, speed: 2, upkeep: { gold: 2.8, food: 0.2 }, upgradesTo: null, text: 'Soldiers in exo-suits: five thousand worth a corps.' },
  { id: 'drone_swarm', name: 'Drone Swarm', requires: 'drone_warfare', air: true, radius: 120, men: 500, cost: { gold: 460, stone: 60 }, manpower: 0.2, years: 1, attack: 60, defense: 50, speed: 4, upkeep: { gold: 2.6 }, upgradesTo: 'starfighter_wing', text: 'Thousands of autonomous drones: air superiority for 120 map units.' },
  { id: 'starfighter_wing', name: 'Starfighter Wing', requires: 'starfighters', air: true, radius: 250, men: 1000, cost: { gold: 700, stone: 120 }, manpower: 0.3, years: 2, attack: 100, defense: 90, speed: 5, upkeep: { gold: 3.6 }, upgradesTo: null, text: 'Fighters that fly in orbit: air superiority for 250 map units.' },
  { id: 'hover_tank', name: 'Hover Tank Division', requires: 'hover_vehicles', mounted: true, men: 8000, cost: { gold: 620, stone: 160 }, manpower: 0.8, years: 2, attack: 100, defense: 70, speed: 4, upkeep: { gold: 7.3, food: 0.2 }, upgradesTo: 'assault_walker', text: 'Armor on repulsor fields: fast over any ground.' },
  { id: 'assault_walker', name: 'Assault Walker Division', requires: 'war_walkers', mounted: true, men: 6000, cost: { gold: 900, stone: 260 }, manpower: 0.6, years: 3, attack: 135, defense: 115, speed: 2, upkeep: { gold: 10.6, food: 0.2 }, upgradesTo: null, text: 'Striding war machines, slow and nearly unstoppable.' },
  { id: 'railgun_cruiser', name: 'Railgun Cruiser', requires: 'railguns', naval: true, needsHarbor: true, men: 800, cost: { gold: 700, stone: 200 }, manpower: 0.4, years: 2, attack: 80, defense: 70, speed: 5, upkeep: { gold: 3.8 }, upgradesTo: 'laser_frigate', text: 'Hypersonic slugs over the horizon. Needs a Harbor.' },
  { id: 'laser_frigate', name: 'Laser Frigate', requires: 'laser_weapons', naval: true, needsHarbor: true, men: 600, cost: { gold: 950, stone: 260 }, manpower: 0.3, years: 2, attack: 110, defense: 100, speed: 6, upkeep: { gold: 4.5 }, upgradesTo: 'void_dreadnought', text: 'Light-speed guns. Needs a Harbor.' },
  { id: 'void_dreadnought', name: 'Void Dreadnought', requires: 'void_dreadnoughts', naval: true, needsHarbor: true, men: 3000, cost: { gold: 2200, stone: 700 }, manpower: 1, years: 4, attack: 220, defense: 200, speed: 6, upkeep: { gold: 9 }, upgradesTo: null, text: 'A warship that sails sea and void alike. Needs a Harbor.' },
  { id: 'orbital_battlestation', name: 'Orbital Battlestation', requires: 'orbital_battlestations', air: true, radius: 400, men: 2000, cost: { gold: 1600, stone: 600 }, manpower: 0.5, years: 4, attack: 140, defense: 170, speed: 1, upkeep: { gold: 7 }, upgradesTo: null, text: 'A fortress in orbit: air superiority for 400 map units around its base.' },
  { id: 'battleship', name: 'Battleship', requires: 'dreadnoughts', naval: true, needsHarbor: true, men: 2000, cost: { gold: 400, stone: 140 }, manpower: 0.5, years: 3, attack: 44, defense: 44, speed: 4, upkeep: { gold: 2 }, upgradesTo: 'missile_cruiser', text: 'Steel giant of the seas. Needs a Harbor.' },
  // Core Build 0.36 — Era-Distinct Units (non-duplicate additions)
  { id: 'scouts', name: 'Scouts', requires: null, cost: { gold: 12, wood: 5 }, manpower: 0.25, years: 6, attack: 2, defense: 2, speed: 2, upkeep: { gold: 0.15, food: 0.1 }, upgradesTo: 'horsemen', text: 'Fast early recon and border skirmishers.' },
  { id: 'longship', name: 'Longship', requires: 'shipbuilding', naval: true, needsHarbor: true, cost: { gold: 55, wood: 45 }, manpower: 0.25, years: 4, attack: 7, defense: 5, speed: 4, upkeep: { gold: 0.45 }, upgradesTo: 'caravel', text: 'Fast shallow-draft raider for coastal strikes.' },
  { id: 'caravel', name: 'Caravel', requires: 'ocean_navigation', naval: true, needsHarbor: true, cost: { gold: 85, wood: 70 }, manpower: 0.25, years: 3, attack: 10, defense: 8, speed: 5, upkeep: { gold: 0.65 }, upgradesTo: 'battleship', text: 'Swift ocean explorer and commerce raider.' },
  { id: 'loitering_drones', name: 'Loitering Drone Unit', requires: 'computers', air: true, radius: 85, men: 400, cost: { gold: 290, stone: 35 }, manpower: 0.2, years: 1, attack: 42, defense: 26, speed: 4, upkeep: { gold: 1.5 }, upgradesTo: 'drone_swarm', text: 'Cheap modern strike drones; relentless attrition and recon.' },
  // Build 1.5: Era-Expanding Combined-Arms Support Units (Iron -> Future)
  { id: 'supply_train', name: 'Baggage & Supply Train', requires: 'iron_working', role: 'support', men: 400, cost: { gold: 40, wood: 25 }, manpower: 0.25, years: 5, attack: 1, defense: 3, speed: 1, upkeep: { gold: 0.25, food: 0.1 }, support: { defensePct: 8, casualtyPct: -10 }, upgradesTo: 'quartermaster_train', text: 'Iron Age logistics column: +8% army defense, −10% casualties.' },
  { id: 'bannermen', name: 'Heraldic Bannermen', requires: 'chivalry', role: 'support', men: 500, cost: { gold: 65, wood: 15 }, manpower: 0.25, years: 4, attack: 3, defense: 4, speed: 2, mounted: true, upkeep: { gold: 0.4, food: 0.15 }, support: { attackPct: 12, defensePct: 8 }, upgradesTo: 'signals_corps', text: 'Feudal standard-bearers rallying the line: +12% army attack, +8% defense.' },
  { id: 'sapper_corps', name: 'Sapper & Mining Corps', requires: 'gunpowder', role: 'support', men: 800, cost: { gold: 90, stone: 25 }, manpower: 0.5, years: 3, attack: 4, defense: 5, speed: 1, upkeep: { gold: 0.5, food: 0.15 }, support: { siegePct: 25, defensePct: 10 }, upgradesTo: 'engineer_battalion', text: 'Renaissance combat engineers undermining walls: +25% siege, +10% defense.' },
  { id: 'quartermaster_train', name: 'Quartermaster Train', requires: 'civil_service', role: 'support', men: 1000, cost: { gold: 95, wood: 30 }, manpower: 0.5, years: 3, attack: 2, defense: 5, speed: 1, upkeep: { gold: 0.5, food: 0.1 }, support: { defensePct: 10, casualtyPct: -15 }, upgradesTo: 'logistics_battalion', text: 'Organized Renaissance commissariat: +10% defense, −15% casualties.' },
  { id: 'signals_corps', name: 'Signals & Telegraph Corps', requires: 'steel', role: 'support', men: 2000, cost: { gold: 150, stone: 30 }, manpower: 0.5, years: 2, attack: 4, defense: 8, speed: 2, upkeep: { gold: 0.9, food: 0.15 }, support: { attackPct: 12, defensePct: 12 }, upgradesTo: 'ew_battalion', text: 'Field telegraph & command relay: +12% army attack and defense.' },
  { id: 'ew_battalion', name: 'Electronic Warfare Unit', requires: 'computers', role: 'support', men: 2000, cost: { gold: 280, stone: 50 }, manpower: 0.5, years: 2, attack: 8, defense: 14, speed: 2, upkeep: { gold: 1.8 }, support: { attackPct: 15, airDefPct: 18 }, upgradesTo: 'ai_command_node', text: 'Jams enemy radar and drones: +15% army attack, +18% air defense.' },
  { id: 'logistics_battalion', name: 'Combat Logistics Battalion', requires: 'combined_arms', role: 'support', men: 3000, cost: { gold: 240, stone: 40 }, manpower: 0.5, years: 2, attack: 5, defense: 12, speed: 2, upkeep: { gold: 1.4 }, support: { defensePct: 12, casualtyPct: -20 }, upgradesTo: null, text: 'Mechanized fuel and ammo supply: +12% defense, −20% casualties.' },
  { id: 'field_hospital', name: 'Field Hospital Brigade', requires: 'electronics', role: 'support', men: 2000, cost: { gold: 220, stone: 40 }, manpower: 0.5, years: 2, attack: 2, defense: 10, speed: 2, upkeep: { gold: 1.3 }, support: { defensePct: 8, casualtyPct: -25 }, upgradesTo: 'nanite_medics', text: 'Rapid trauma evacuation: −25% army casualties, +8% defense.' },
  { id: 'ai_command_node', name: 'AI Tactical Command Node', requires: 'neural_networks', role: 'support', men: 1000, cost: { gold: 460, stone: 90 }, manpower: 0.25, years: 2, attack: 14, defense: 24, speed: 3, upkeep: { gold: 2.8 }, support: { attackPct: 20, defensePct: 20 }, upgradesTo: null, text: 'Real-time neural battlefield coordination: +20% army attack and defense.' },
  { id: 'orbital_drop_support', name: 'Orbital Drop Support', requires: 'orbital_mechanics', role: 'support', men: 2000, cost: { gold: 520, stone: 100 }, manpower: 0.5, years: 2, attack: 22, defense: 18, speed: 3, upkeep: { gold: 3.2 }, support: { attackPct: 18, siegePct: 25 }, upgradesTo: null, text: 'Precision orbital fire & resupply pods: +18% army attack, +25% siege.' },
  { id: 'levy', name: 'Tribal Levy', requires: '__levy', levy: true, cost: {}, manpower: 0.5, years: 0, attack: 3, defense: 4, speed: 1, upkeep: { food: 0.2 }, upgradesTo: null, text: 'Raised by Call the Banners; returns home after a few turns.' },
];
UNITS.push(...NEW_UNITS, ...EXPANDED_UNITS, ...(IS_ISLES ? ISLES_UNITS : [])); // the tutorial map has regiments of its own
UNITS.push({id:'troopship_convoy',name:'Troop Transport Convoy',era:'industrial',requires:'industrialization',naval:true,needsHarbor:true,dedicatedTransport:true,transportCapacity:16,transportPersonnel:12000,men:800,manpower:.8,cost:{gold:240,stone:65,iron:3,coal:2},fuel:{coal:.12},years:3,attack:4,defense:12,speed:3,upkeep:{gold:1.2},specialty:true,upgradesTo:null,text:'A group of troopships and cargo vessels with capacity for 12,000 personnel and their equipment; requires a combat escort.'});
export { UNIT_BRANCHES, branchOfUnit, ARMY_TEMPLATES };
// combat roles (Core Build 0.10): every land unit has one; families upgrade along their role
for (const u of UNITS) { u.role ??= ROLE_OF[u.id] ?? (u.naval ? 'naval' : u.air ? 'air' : 'inf'); if (UPGRADES[u.id] !== undefined) u.upgradesTo = UPGRADES[u.id]; u.era ??= (u.requires && TECH_BY_ID[u.requires]?.era) || 'ancient'; u.branch = branchOfUnit(u); }
// strategic resources (Core Build 0.11): each age's troops cost its resource; engines burn fuel
for (const u of UNITS) { if (UNIT_RES[u.id]) u.cost = { ...u.cost, ...UNIT_RES[u.id] }; if (UNIT_FUEL[u.id]) u.fuel = UNIT_FUEL[u.id]; }
// Build 1.9: Keep fallback upgrades inside the same role as well as the same branch/domain.
// Explicit curated links in combat.js always take precedence; null marks a deliberate terminal unit.
const ERA_ORDER = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
for (const u of UNITS) {
  if (u.men >= 6000 && (u.manpower || 0) < 1 && !u.naval && !u.air && u.role !== 'support') u.manpower = 1;
  if (u.naval && !u.needsHarbor) u.coastal = true;
}
const FLAGSHIP_BY_ERA_BRANCH = {};
// Keep air and naval platforms in their own upgrade domains. A ground attack helicopter,
// for example, must never auto-retrain into an orbital fighter merely because both are
// displayed in the Air & Space recruitment branch.
const upgradeBranchKey = (unit, branch = unit.branch) =>
  `${unit.era}|${branch}|${unit.naval ? 'naval' : 'land'}|${unit.air ? 'air' : 'ground'}|${unit.role || 'inf'}`;
for (const u of UNITS) {
  if (u.levy || u.id === 'militia') continue;
  const k = upgradeBranchKey(u);
  const cur = FLAGSHIP_BY_ERA_BRANCH[k];
  if (!cur || (u.attack + u.defense) > (cur.attack + cur.defense)) FLAGSHIP_BY_ERA_BRANCH[k] = u;
}
for (const u of UNITS) {
  if (u.upgradesTo || UPGRADES[u.id] === null || u.levy || u.id === 'militia' || u.era === 'future') continue;
  const idx = ERA_ORDER.indexOf(u.era);
  if (idx < 0) continue;
  for (let next = idx + 1; next < ERA_ORDER.length; next++) {
    const tgt = FLAGSHIP_BY_ERA_BRANCH[upgradeBranchKey({ ...u, era: ERA_ORDER[next] })] ||
      (u.branch === 'special' ? FLAGSHIP_BY_ERA_BRANCH[upgradeBranchKey({ ...u, era: ERA_ORDER[next] }, 'infantry')] : null);
    // R10: never retrain into a weaker unit; look one era further instead.
    if (tgt && tgt.id !== u.id && tgt.attack + tgt.defense >= u.attack + u.defense) { u.upgradesTo = tgt.id; break; }
  }
}
// Beta 05: explicit foundational branches. Branches converge only as military technology changes roles.
const CORE_LINES = [
 ['clubmen','stone_axe_raiders','copper_axemen','bronze_axemen','swordsmen','legionaries','men_at_arms','grenadiers','rifle_division','motorised_infantry','mech_infantry','powered_armour'],
 ['bone_spears','fire_hardened_spears','spearmen','hoplites','pikemen','pike_and_shot','rifle_division','motorised_infantry','mech_infantry','powered_armour'],
 ['slingers','archers','composite_archers','crossbowmen','musketeers','rifle_division','motorised_infantry','mech_infantry','powered_armour'],
 ['horsemen','cavalry','knights','cuirassiers','cavalry_division','armored_division','main_battle_tank','hover_tank','assault_walker'],
 ['log_ram_crew','battering_ram','catapult','trebuchet','cannon','field_artillery','artillery_corps','sp_artillery','plasma_artillery'],
 ['dugout_raiders','galley','trireme','cog','galleon','battleship','missile_cruiser','railgun_cruiser','laser_frigate','void_dreadnought'],
 // aircraft and drones are two arms: neither is ever rebuilt into the other
 ['biplane_fighter','fighter_wing','jet_fighter','starfighter_wing'],['recon_biplane','multirole_jet','starfighter_wing'],['torpedo_bomber','multirole_jet'],['interceptor_jet','starfighter_wing'],['stealth_fighter','stealth_starfighter'],
 ['zeppelin_bomber','heavy_bomber_i','strategic_bomber','stealth_bomber','orbital_bomber'],['tactical_dive_bomber','cas_wing'],['dive_bomber','cas_wing','orbital_gunship'],['gunship_ac130','orbital_gunship'],
 ['loitering_drones','drone_swarm','hunter_drone_hives'],['combat_ucav','hunter_drone_hives'],
 ['tribal_healers','field_surgeons','medical_corps','field_hospital','nanite_medics'],
 ['ox_supply_train','supply_train','quartermaster_train','logistics_battalion'],
 ['bronze_sapper','siege_engineers','sapper_corps','engineer_battalion'],
 ['shaman_warband','bannermen','signals_corps','ew_battalion','ai_command_node']
];
const byUnit = Object.fromEntries(UNITS.map(u=>[u.id,u]));
for(const line of CORE_LINES)for(let i=0;i<line.length-1;i++){const a=byUnit[line[i]],b=byUnit[line[i+1]];if(!a||!b||!!a.air!==!!b.air||!!a.naval!==!!b.naval||ERA_ORDER.indexOf(a.era)>ERA_ORDER.indexOf(b.era))continue;let cursor=b;const seen=new Set([a.id]);while(cursor&&!seen.has(cursor.id)){seen.add(cursor.id);cursor=byUnit[cursor.upgradesTo];}if(!cursor)a.upgradesTo=b.id;}
if(byUnit.warriors)byUnit.warriors.upgradesTo='stone_axe_raiders';
const supportMen={ancient:80,bronze:100,iron:150,medieval:200,renaissance:250,industrial:500,modern:600,future:400};
const standardMen={ancient:500,bronze:600,iron:800,medieval:1000,renaissance:2000,industrial:10000,modern:12000,future:10000};
for(const u of UNITS){
  // A support detachment complements a formation; it is not a second infantry division.
  if(u.role==='support')u.men=Math.min(u.men||supportMen[u.era]||200,supportMen[u.era]||200);
  else if(!u.naval&&!u.air&&!u.levy)u.men=u.men||standardMen[u.era]||500;
  if(!u.naval&&!u.air&&!u.levy)u.manpower=u.men/1000;
  else if(u.naval&&u.men)u.manpower=u.men/1000;
  // Distinct elite/cultural and tactical specialties are not compulsory replacements.
  u.specialty=!!(u.specialty||u.dedicatedTransport||u.elite||u.rough||u.levy||u.id==='militia'||['scouts','war_hounds','camel_scouts','war_elephants','horse_archers','special_forces','attack_helicopter','longbowmen'].includes(u.id));
}
// Beta 9.75 review: every ship can lift troops. Warships carry a small detachment scaled by era
// (submarines a commando team, carriers a little more); dedicated transports keep the largest holds.
// Escort duty no longer depends on a zero-capacity fleet: any fleet with a combat ship can escort.
const SHIP_LIFT = { ancient: 1, bronze: 1, iron: 2, medieval: 2, renaissance: 3, industrial: 3, modern: 4, future: 5 };
for (const u of UNITS) {
  if (!u.naval) continue;
  if (u.transportCapacity > 0) u.primaryTransport = true; // purpose-built holds stay reserved for lift duty
  else {
    const sub = /sub|uboat/.test(u.id), carrier = !!u.carrierAir;
    u.transportCapacity = sub ? 1 : (SHIP_LIFT[u.era] || 1) + (carrier ? 2 : 0);
    if (u.text && !/carr(y|ies)|lift/i.test(u.text)) u.text += ` Lifts ${u.transportCapacity} land unit${u.transportCapacity === 1 ? '' : 's'}.`;
  }
}
// Personnel capacity, not division-stack capacity. Transport units represent multiple hulls where named convoys/flotillas.
const transportById={birlinn:1800,raft_transports:1000,cog:1200,galleon:2400,amphib_assault_ship:8000,troopship_convoy:12000};
const basicShipLift={ancient:250,bronze:400,iron:500,medieval:600,renaissance:800,industrial:1000,modern:1200,future:2000};
for(const u of UNITS){
 if(u.naval){u.transportPersonnel=transportById[u.id]??(/submarine|uboat|nuclear_sub|cloaked_sub/.test(u.id)?50:u.carrierAir?1600:basicShipLift[u.era]||300);u.text=(u.text||'').replace(/\s*Lifts \d+ land units?\./g,'').replace(/Carries up to \d+ land unit stacks\./g,'').replace(/carrying up to \d+ land units\./g,'').replace(/lift for up to \d+ land units\./g,'lift capacity.');u.text+=' Personnel lift: '+u.transportPersonnel.toLocaleString('en-US')+'.';}
 // Complete missing fuel/material coverage without replacing curated costs.
 if(!['industrial','modern','future'].includes(u.era))continue;
 const machine=u.air||u.naval||u.role==='armor'||u.role==='gunship'||/motor|mechan|ifv|armored_car|armoured_car|tank_destroyer|sp_howitzer|sp_artillery/.test(u.id);
 if(!machine)continue;
 const future=u.era==='future',steam=u.era==='industrial'&&u.naval&&/ironclad|cruiser|battleship|destroyer|troopship/.test(u.id)&&!u.carrierAir;
 const fuel=future?'helium3':steam?'coal':'oil';
 if(!Object.keys(u.fuel||{}).length)u.fuel={[fuel]:u.naval ? .12 : u.air ? .12 : .1};
 if(!Object.keys(u.cost).some(k=>['iron','coal','oil','helium3','uranium'].includes(k)))u.cost={...u.cost,iron:u.naval?4:2,[fuel]:u.naval?2:1};
}
// Advanced equipment and works are dear (data/spending.js): the deeper into its age a technology lies, the more its products cost.
for (const era of Object.keys(ADVANCED)) {
  const [from, to] = ADVANCED[era], order = TECHS.filter(t => t.era === era && t.cost).sort((a, b) => a.cost - b.cost).map(t => t.id);
  for (const x of [...UNITS, ...BUILDINGS]) if (order.includes(x.requires) && x.cost?.gold) x.cost = { ...x.cost, gold: Math.round(x.cost.gold * (from + (to - from) * order.indexOf(x.requires) / Math.max(1, order.length - 1)) / 5) * 5 };
}
export const UNIT_BY_ID = Object.fromEntries(UNITS.map(u => [u.id, u]));

/** Governments: modest advantages and disadvantages (charter section 13). */
/** Governments. Names, ids (bundle) and era windows follow the team's master bundle; ids stay stable for saves.
 *  `eras`: the eras in which a government may be ADOPTED (a government already in place is kept). */
export const GOVERNMENTS = [
  { id: 'tribal_council', bundle: 'GOV_BAND', name: 'Kinship Band / Clan Council', eras: ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial'], requires: null, effects: { influence: 0.3, stability: 5, upkeepPct: -10 }, text: 'Clan council of kin. +0.3 influence/yr, +5 stability, -10% army upkeep.' },
  { id: 'tribal_despotism', name: 'Warlord Rule', eras: ['ancient', 'bronze'], requires: 'spear_craft', effects: { goldPct: 15, stability: -5 }, text: '+15% gold, -5 stability.' },
  { id: 'tribal_horde', bundle: 'GOV_STEPPE_HORDE', name: 'Nomadic Khaganate / Confederacy', eras: ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'future'], requires: 'horseback_riding', effects: { manpowerPct: 20, attackPct: 10, growthPct: -10 }, text: '+20% manpower, +10% attack, -10% growth.' },
  { id: 'chiefdom', bundle: 'GOV_CHIEFDOM', name: 'Paramount Chiefdom', eras: ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial'], requires: 'masonry', effects: { goldPct: 10, stability: 5, influence: 0.2 }, text: '+10% gold, +5 stability, +0.2 influence/yr.' },
  { id: 'theocracy', bundle: 'GOV_THEOCRACY', name: 'Priest-King Theocracy', eras: ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'modern', 'future'], requires: 'mysticism', effects: { influence: 0.5, stability: 8, researchPct: -10 }, text: '+0.5 influence/yr, +8 stability, -10% research.' },
  { id: 'city_state', bundle: 'GOV_CITY_STATE', name: 'Oligarchic City-State', eras: ['bronze', 'iron', 'medieval', 'renaissance'], requires: 'currency', effects: { tradePct: 25, goldPct: 10, manpowerPct: -10 }, text: '+25% trade, +10% gold, -10% manpower.' },
  { id: 'despotic_empire', bundle: 'GOV_DESPOTIC_EMPIRE', name: 'Autocratic Empire', eras: ['bronze', 'iron', 'medieval', 'renaissance'], requires: 'code_of_laws', minTerritories: 10, effects: { goldPct: 10, integration: 1.5, stability: -5 }, text: 'Needs 10 territories. +10% gold, conquered land integrates +1.5/yr faster, -5 stability.' },
  { id: 'monarchy', name: 'Monarchy', eras: ['iron', 'medieval'], requires: 'statecraft', effects: { goldPct: 15, stability: 10, manpowerPct: 10 }, text: '+15% gold, +10 stability, +10% manpower.' },
  { id: 'republic', bundle: 'GOV_REPUBLIC', name: 'Classical / Merchant Republic', eras: ['iron', 'medieval', 'renaissance', 'industrial'], requires: 'statecraft', effects: { researchPct: 20, goldPct: 10, manpowerPct: -15 }, text: '+20% research, +10% gold, -15% manpower.' },
  { id: 'absolute_monarchy', bundle: 'GOV_ABSOLUTE', name: 'Absolutist Monarchy', eras: ['renaissance', 'industrial', 'modern'], requires: 'absolutism', effects: { goldPct: 15, stability: 10, manpowerPct: 10, influence: -0.3 }, text: '+15% gold, +10 stability, +10% manpower, -0.3 influence/yr.' },
  { id: 'constitutional_monarchy', bundle: 'GOV_CONST_MONARCHY', name: 'Constitutional Monarchy', eras: ['renaissance', 'industrial', 'modern', 'future'], requires: 'parliamentarism', effects: { researchPct: 15, goldPct: 15, stability: 5, manpowerPct: -10 }, text: '+15% research, +15% gold, +5 stability, -10% manpower.' },
  { id: 'democratic_republic', bundle: 'GOV_DEMO_REPUBLIC', name: 'Constitutional / Parliamentary Republic', eras: ['industrial', 'modern', 'future'], requires: 'democracy', effects: { researchPct: 20, goldPct: 15, stability: 5, manpowerPct: -15 }, text: '+20% research, +15% gold, +5 stability, -15% manpower.' },
  { id: 'vanguard_state', bundle: 'GOV_VANGUARD', name: 'One-Party Vanguard State', eras: ['industrial', 'modern', 'future'], requires: 'socialism', effects: { manpowerPct: 25, buildSpeed: 25, stability: 5, tradePct: -20 }, text: '+25% manpower, +25% build speed, +5 stability, -20% trade.' },
  { id: 'military_junta', bundle: 'GOV_JUNTA', name: 'Military Junta / Stratocracy', eras: ['medieval', 'industrial', 'modern', 'future'], requires: 'total_war', effects: { attackPct: 15, manpowerPct: 20, stability: -5, researchPct: -10 }, text: '+15% attack, +20% manpower, -5 stability, -10% research.' },
  { id: 'corporate_directorate', bundle: 'GOV_CORP_SYNDICATE', name: 'Corporate-Technocratic Directorate', eras: ['modern', 'future'], requires: 'computers', effects: { goldPct: 25, researchPct: 15, stability: -5, manpowerPct: -10 }, text: '+25% gold, +15% research, -5 stability, -10% manpower.' },
  { id: 'planetary_hegemony', bundle: 'GOV_HEGEMONY', name: 'Galactic / Planetary Hegemony', eras: ['future'], requires: 'planetary_governance', effects: { goldPct: 10, stability: 10, manpowerPct: 15, colonialPct: 25 }, text: '+10% gold, +10 stability, +15% manpower, +25% colonial goods.' },
  { id: 'synth_collective', bundle: 'GOV_SYNTH_COLLECTIVE', name: 'Neural / AI-Guided Consensus', eras: ['future'], requires: 'neural_networks', effects: { researchPct: 30, stability: 10, manpowerPct: -20 }, text: 'An AI-guided consensus: +30% research, +10 stability, -20% manpower.' },
  { id: 'feudal_monarchy', bundle: 'GOV_FEUDAL', name: 'Feudal Monarchy', eras: ['bronze', 'iron', 'medieval', 'renaissance'], requires: 'feudalism', effects: { manpowerPct: 20, stability: 10, goldPct: -10, leviesPct: 50 }, text: '+20% manpower, +10 stability, -10% gold; banners raise 50% more levies.' },
];
for (const g of GOVERNMENTS) { const w = GOVERNMENT_WE_11[g.id]; if (!w) continue; g.effects = { ...g.effects, warExhaustionPct: w }; if (g.text) g.text = `${g.text} War exhaustion builds ${Math.abs(w)}% ${w < 0 ? 'slower' : 'faster'}.`; }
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
  { id: 'mass_mobilisation', name: 'Mass Mobilization', requires: 'total_war', effects: { manpowerPct: 60, growthPct: -10, stability: -5 }, text: '+60% manpower, -10% growth, -5 stability.' },
  { id: 'harsh_rule', name: 'Harsh Rule', requires: 'code_of_laws', effects: { integration: 2, stability: -5 }, text: 'Conquered lands integrate faster; -5 stability.' },
];
LAWS.push(...EXTRA_TECH_LAWS);
LAWS.push(...LAWS_11);
for (const l of LAWS) Object.assign(l, { category: 'administration', ...EXISTING_LAW_META[l.id] }); // R04: categories and exclusive groups
LAWS.push(...LAWS_R04,...CORRUPTION_LAWS);
for (const l of LAWS) if (LAW_WE_11[l.id]) { l.effects = { ...l.effects, warExhaustionPct: LAW_WE_11[l.id] }; l.text = `${l.text} War exhaustion builds ${Math.abs(LAW_WE_11[l.id])}% slower.`; }
export const LAW_BY_ID = Object.fromEntries(LAWS.map(l => [l.id, l]));

/** The six starting peoples from Muse's menu. Each favours its home terrain. */
export const PEOPLES = {
  // ENG-017 core starting-culture identity bonuses. Cultural-pillar effects are additive.
  'Woodland People': { id:'woodland', bundle:'TERRAIN_WOODLAND', terrain:'woodland', terrains:['woodland','jungle'], effects:{ woodPct:20, buildSpeed:10, stability:4, goldPct:-5, defenseTerrain:{ woodland:15, jungle:15 }, enemySupplyPct:-20 }, text:'+20% timber; +10% build; +4 stability; −5% gold; +15% forest/jungle defense; enemies suffer −20% supply reach in your woods.' },
  'Mountain People': { id:'mountain', bundle:'TERRAIN_MOUNTAIN', terrain:'mountains', effects:{ stonePct:20, goldPct:10, buildSpeed:10, foodPct:-5, defenseTerrain:{ mountains:15 }, movementCostTerrain:{ mountains:0.85 } }, text:'+20% stone; +10% gold; +10% build; −5% food; +15% mountain defense; −15% mountain movement cost.' },
  'Plains People': { id:'plains', bundle:'TERRAIN_PLAINS', terrain:'plains', effects:{ foodPct:18, manpowerPct:8, mountedCostPct:-15, movementCostTerrain:{ plains:1 / 1.2 } }, text:'+18% food; +8% manpower; mounted units cost 15% less; +20% flatland movement.' },
  'Coastal People': { id:'coastal', bundle:'TERRAIN_COASTAL', terrain:'plains', terrains:['plains','woodland','jungle','mountains','desert'], coastal:true, effects:{ coastalFoodPct:18, tradePct:15, seafaring:true, amphibiousAttackPct:15 }, text:'+18% coastal food; +15% trade; early seafaring; +15% attack on the turn an army lands by sea.' },
  'Desert People': { id:'desert', bundle:'TERRAIN_DESERT', terrain:'desert', effects:{ desertFertility:0.55, goldPct:12, tradePct:12, foodPct:-5, attritionTerrain:{ desert:0.35 } }, text:'Deserts can be farmed at 55% of good land; +12% gold; +12% trade; −5% food; −35% desert attrition.' },
  'Arctic People': { id:'arctic', bundle:'TERRAIN_ARCTIC', terrain:'arctic', effects:{ arcticFertility:0.5, tradePct:12, manpowerPct:12, goldPct:-8, defenseTerrain:{ arctic:12 }, attritionTerrain:{ arctic:0.30 } }, text:'Frozen land can be farmed at 50% of good land; +12% trade; +12% manpower; −8% gold; +12% snow defense; −30% cold attrition.' },
};;

/** Difficulty is primarily behavioral; upper levels receive small CEO-approved combat modifiers only.
 * aiArmy adjusts desired paid recruitment; grace, aggression and rivalry govern strategic willingness.
 * Opening resources, research and economic yield remain equal across levels.
 */
export const DIFFICULTY = {
  Story:       { aiBonusPct: 0, playerBonusPct: 25, aiCombat: 1, playerCombat: 1, aiYieldPct: 0, playerYieldPct: 15, aiArmy: 0.8,  grace: 30, aggression: -0.12, rivalry: 0.4, wit: 0.5 },
  Classic:     { aiBonusPct: 0, playerBonusPct: 0, aiCombat: 1, playerCombat: 1, aiYieldPct: 0, playerYieldPct: 0, aiArmy: 1,    grace: 20, aggression: 0,     rivalry: 1, wit: 0.8 },
  Legendary:   { aiBonusPct: 0, playerBonusPct: 0, aiCombat: 1.03, playerCombat: 1, aiYieldPct: 0, playerYieldPct: 0, aiArmy: 1.25, grace: 12, aggression: 0.06,  rivalry: 1.3, wit: 1 },
  Grandmaster: { aiBonusPct: 0, playerBonusPct: 0, aiCombat: 1.06, playerCombat: 1, aiYieldPct: 0, playerYieldPct: 0, aiArmy: 1.45, grace: 8,  aggression: 0.12,  rivalry: 1.6, wit: 1 },
};
export const difficultyOf = (state) => DIFFICULTY[state?.meta?.settings?.difficulty ?? state?.settings?.difficulty] ?? DIFFICULTY.Classic;

/** Share of territories initially held by established AI nations. */
export const AI_DENSITY = { Low: 0.18, Medium: 0.5, Full: 0.92 };

/** Settling grows dearer as a realm grows, but every point of governing capacity (government, laws, tech, governors,
 *  faith, cities, councils) keeps new villages at the lighter rate. Only land beyond capacity costs the full rate. */
export const settleCost = (ownedCount, capacity = 0) => {
  const within = Math.min(ownedCount, Math.max(0, capacity)), beyond = Math.max(0, ownedCount - within);
  return { influence: Math.round(10 + 2 * within + 3 * beyond), gold: Math.round(30 + 4 * within + 6 * beyond), manpower: 0.5 };
};
export const ASSIMILATION = { share: 0.5, turns: 15 };
/** A better formation retires an older one, as soon as this army can fight that way (CEO, 27 Dec 2026). Expanded era-specific choices remain available; an army that used the old one goes over to the new one by itself (sim/tactics.js). */
export const TACTIC_REPLACES = {
  spear_wall: ['hold'], shield_wall: ['hold', 'spear_wall'], feigned_retreat: ['loose_formation'], breaking_barrage: ['engine_volley'], volley_fire: ['skirmish', 'feigned_retreat', 'shield_wall'], grand_battery: ['breaking_barrage', 'engine_volley'],
  creeping_barrage: ['grand_battery', 'breaking_barrage'], armored_breakthrough: ['charge', 'volley_fire'], defense_in_depth: ['hold'], precision_fires: ['creeping_barrage', 'grand_battery'], dispersed_cells: ['loose_formation'], rail_barrage: ['precision_fires'],
};
export const TACTICS = {
  charge: { name: 'Charge', beats: ['skirmish', 'volley_fire', 'loose_formation', 'engine_volley', 'breaking_barrage', 'grand_battery'], text: 'Ride them down. Beats Skirmish and Volley Fire; broken by Hold the Line and spears. Stronger with cavalry.' },
  hold: { name: 'Hold the Line', beats: ['charge', 'feigned_retreat','chariot_charge'], text: 'Shields locked. Beats Charge and Feigned Retreat; outflanked by Flank. 10% stronger when defending.' },
  flank: { name: 'Flank', beats: ['hold', 'spear_wall', 'shield_wall', 'grand_battery', 'rail_barrage', 'defense_in_depth','combined_line'], text: 'Strike the sides. Beats Hold the Line, Shield Wall and gun lines; picked apart by Skirmish.' },
  skirmish: { name: 'Skirmish', beats: ['flank', 'spear_wall', 'feigned_retreat'], text: 'Missiles at range. Beats Flank and Spear Wall; ridden down by Charge. Stronger with archers and other marksmen.' },
  loose_formation: { name: 'Loose Formation', era: 'ancient', lastEra: 'future', group: 'Defense', defPct: 12, beats: ['skirmish', 'volley_fire', 'engine_volley', 'breaking_barrage', 'grand_battery', 'creeping_barrage', 'precision_fires'], text: 'Spread out under fire. Beats Skirmish and every barrage. 12% stronger in defense.' },
  chariot_charge: { name:'Chariot Charge', era:'bronze', lastEra:'iron', requires:'chariotry', group:'Assault', composition:'chariots', compositionPct:18, beats:['skirmish','loose_formation'], text:'Chariots at full speed on open ground. Requires chariots.' },
  combined_line: { name:'Combined Line', era:'iron', lastEra:'medieval', requires:'iron_working', group:'Defense', composition:'combined', compositionPct:12, beats:['charge','chariot_charge'], text:'Infantry, missiles and support troops fight together. Requires all three roles.' },
  shield_screen: { name:'Shield Screen', era:'future', requires:'planetary_shield', group:'Defense', composition:'shield', compositionPct:16, beats:['skirmish','precision_fires','volley_fire'], text:'Shield projectors cover the whole formation. Rail barrages counter this screen.' },
  spear_wall: { name: 'Spear Wall', era: 'bronze', group: 'Defense', defPct: 16, beats: ['charge','chariot_charge'], text: 'A wall of spear points. Adds 16% defending strength.' },
  shield_wall: { name: 'Shield Wall', era: 'iron', group: 'Defense', defPct: 16, beats: ['charge', 'skirmish'], text: 'Overlapping shields. Adds 16% defending strength.' },
  feigned_retreat: { name: 'Feigned Retreat', era: 'medieval', requires: 'chivalry', group: 'Maneuver', atkPct: 8, beats: 'charge', text: 'Draw a charge out of formation. Adds 8% attacking strength.' },
  volley_fire: { name: 'Volley Fire', era: 'renaissance', requires: 'gunpowder', lastEra: 'industrial', group: 'Assault', rangedPct: 26, beats: ['hold', 'flank'], text: 'Every rank fires at once. Adds up to 26% strength according to the share of ranged troops.' },
  trench_defense: { name: 'Trench Defense', era: 'industrial', lastEra: 'future', requires: 'trench_warfare', group: 'Defense', defPct: 10, beats: ['charge', 'flank'], text: 'Requires an existing friendly trench line and a defending army. Adds 10% defending strength.' },
  armored_breakthrough: { name: 'Armored Breakthrough', era: 'modern', requires: 'combined_arms', group: 'Assault', armorPct: 28, beats: ['hold', 'trench_defense', 'skirmish', 'loose_formation'], text: 'Tanks break one point of the line. Beats Hold the Line and Trench Defense; stopped by Defense in Depth. Up to 28% stronger with tanks.' },
  defense_in_depth: { name: 'Defense in Depth', era: 'modern', requires: 'combined_arms', group: 'Defense', defPct: 14, beats: ['armored_breakthrough', 'creeping_barrage'], text: 'Several thin lines wear the attack down. 14% stronger in defense. Beats Armored Breakthrough and Creeping Barrage; outmaneuvered by Flank.' },
  // Assault tactics for an army with siege weapons (22 Dec 2026): the attacker's answer to a strong line. Each opens
  // with its own technology. `enginePct` is reached when a quarter of the army is siege weapons or artillery;
  // `breach` is the share of the enemy's defence bonus (technology, ground and works) they then break;
  // `ownAge` tactics are for the machines of their own age or older: cannon have better ones.
  engine_volley: { name: 'Engine Volley', era: 'iron', requires: 'siege_craft', group: 'Assault', enginePct: 20, breach: 10, ownAge: true, beats: 'shield_wall', text: 'Catapults and bolt-throwers open the line before the charge. With siege weapons: up to 20% more attacking strength, and up to 10% of the enemy’s defense bonus is lost. Counters Shield Wall.' },
  breaking_barrage: { name: 'Breaking Barrage', era: 'medieval', requires: 'siege_engines', group: 'Assault', enginePct: 24, breach: 60, ownAge: true, beats: ['hold', 'shield_wall'], text: 'Mangonels and trebuchets break the ranks at one point. With siege weapons: up to 24% more attacking strength, and up to 60% of the enemy’s defense bonus is lost. Counters Hold the Line.' },
  grand_battery: { name: 'Grand Battery', era: 'renaissance', requires: 'field_artillery', group: 'Assault', enginePct: 12, beats: 'hold', text: 'Guns are massed against one part of the line. Adds up to 12% attacking strength with artillery. Counters Hold the Line.' },
  creeping_barrage: { name: 'Creeping Barrage', era: 'industrial', requires: 'rifled_artillery', group: 'Assault', enginePct: 16, beats: ['trench_defense', 'hold'], text: 'Shellfire moves forward just ahead of the infantry. Adds up to 16% attacking strength with artillery. Counters Trench Defense.' },
  precision_fires: { name: 'Precision Fires', era: 'modern', requires: 'precision_munitions', group: 'Assault', enginePct: 16, beats: ['hold', 'trench_defense', 'defense_in_depth'], text: 'Guided shells and rockets take out strongpoints first. Adds up to 16% attacking strength with artillery. Counters Hold the Line.' },
  rail_barrage: { name: 'Rail Barrage', era: 'future', requires: 'railguns', group: 'Assault', enginePct: 16, beats: ['dispersed_cells', 'defense_in_depth','shield_screen'], text: 'Kinetic fire saturates the whole front. Adds up to 16% attacking strength with artillery. Counters Dispersed Cells.' },
  dispersed_cells: { name: 'Dispersed Cells', era: 'future', group: 'Maneuver', defPct: 14, beats: ['armored_breakthrough', 'skirmish', 'precision_fires'], text: 'Forces spread out against concentrated attacks. 14% stronger in defense. Beats Armored Breakthrough and Precision Fires; hunted down by Rail Barrage.' },
  ramming: { name: 'Ramming Attack', naval: true, through: 3, group: 'Maneuver', atkPct: 8, defPct: 4, beats: 'boarding', text: 'Row hard and strike their sides. Adds 6% strength.' },
  line_of_battle: { name: 'Line of Battle', naval: true, from: 4, through: 5, requires: 'gunpowder', group: 'Maneuver', atkPct: 12, defPct: 8, beats: ['boarding', 'asw_hunt'], text: 'Every ship in one line, broadsides to the enemy. Adds 10% strength.' },
  boarding: { name: 'Boarding Action', naval: true, through: 4, group: 'Assault', atkPct: 12, beats: 'escort_screen', text: 'Close to boarding range. Adds 12% strength and counters Escort Screen.' },
  escort_screen: { name: 'Escort Screen', naval: true, group: 'Defense', defPct: 14, beats: ['standoff_fire', 'ramming', 'line_of_battle'], text: 'Screen the fleet. Adds 14% strength and counters Stand-off Fire.' },
  standoff_fire: { name: 'Stand-off Fire', naval: true, from: 5, group: 'Assault', atkPct: 14, beats: ['boarding', 'asw_hunt'], text: 'Engage from long range. Adds 14% strength and counters Boarding Action.' },
  wolfpack: { name: 'Wolfpack', naval: true, from: 5, requires: 'submarines', group: 'Assault', subPct: 30, beats: ['carrier_strike', 'line_of_battle', 'escort_screen'], text: 'Submarines hunt in packs beneath the fleet. Adds up to 30% strength according to the share of submarines, and counters Carrier Strike.' },
  asw_hunt: { name: 'Hunter-Killer Screen', naval: true, from: 5, requires: 'submarines', group: 'Defense', defPct: 8, screenPct: 20, beats: 'wolfpack', text: 'Escorts sweep ahead with sonar and depth charges. Adds 8% strength, up to 20% more according to the share of escorts, and counters Wolfpack.' },
  carrier_strike: { name: 'Carrier Strike', naval: true, from: 5, requires: 'carrier_groups', group: 'Assault', carrierPct: 30, beats: 'escort_screen', text: 'Air wings strike the enemy fleet beyond gun range. Adds up to 30% strength according to the share of carriers, and saturates an Escort Screen.' },
  missile_salvo: { name: 'Missile Salvo', naval: true, from: 6, requires: 'guided_missiles', group: 'Assault', standoffPct: 24, beats: 'asw_hunt', text: 'Cruisers launch massed missiles over the horizon. Adds up to 24% strength according to the share of cruisers and battleships, and counters a Hunter-Killer Screen.' },
};
/** What a formation beats is never told (CEO, 2 January 2027): players learn it by trying, and the battle report says what
 *  decided the day. The help text keeps only what the formation is and what it needs. */
for (const x of Object.values(TACTICS)) x.text = x.text.replace(/,? and (?:counters|saturates) [^.]*(?=\.)/gi, '').split(/(?<=\.) /).filter(s => !/beats|counter|broken by|ridden down|outflanked|picked apart|stopped b|to break hold/i.test(s)).join(' ');
/** Does tactic `a` beat tactic `b`? */
export const tacticBeats = (a, b) => { const x = TACTICS[a]?.beats; return Array.isArray(x) ? x.includes(b) : x === b; };
export const TACTIC_RULES = { win: 25, lose: -15, mountedCharge: 20, rangedSkirmish: 20, holdDefending: 10 };
export const AIR = { superiorityMax: 25, bombDamage: 8, bombDevastation: 15, bomberLoss: 0.1, fighterLoss: 0.06, dogfightLuck: 0.3 };
export const IDEOLOGY = { changeCost: 80, changeCooldown: 30, opinionSame: 0.4, opinionOther: -0.3 };
export const ORG = { foundCost: { influence: 50 }, kinds: { defence: { name: 'Defense Pact', text: 'Members fight beside any member who is attacked.' }, trade: { name: 'Trade Bloc', text: 'Members: +1 trade route, +20% trade, and warmer relations.' }, world: { name: 'World Assembly', text: 'Open to all: +5 stability and +0.5 influence a year; declaring war on a member costs 30 influence and the goodwill of every member.' } } };
export const RAIL = { cost: { wood: 40, stone: 60, gold: 60 }, years: 6, stepCost: 0.2, gold: 0.3, integration: 1 };
/** advanceRatio: strength ÷ defence before ADVANCE attacks a territory (measured: at 2.2 attackers win almost always,
 *  at 1.6–2 about half the time, below that rarely). SPEARHEAD takes the bigger risk. */
export const FRONT = { trenchTech: 'trench_warfare', tech: 'mechanized_warfare', offensiveTech: 'total_war', maxFronts: 6, advanceRatio: 1.6, spearheadRatio: 1.3, gatherRadius: 3,
  // The staff plan: a front with an objective that is not yet attacking prepares its offensive, and spends that preparation as it attacks.
  plan: { perTurn: 4, officer: 2, max: 20, spend: 5 } };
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
  integrationYearsCap: 2.5,     // early eras run 5-10 years a turn; occupation still takes about a dozen turns there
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
export const SIEGE = { wallBonusPct: 40, wallDamageBase: 12, wallDamagePerEngine: 8,
  // The siege value a gun or engine needs to count as one full engine against each wall level (its own age's standard piece).
  engineRating: [3, 3, 4, 5, 7, 10, 16, 20, 28], engineWeight: [0.35, 2.5], minTurnWork: 1, wallRepairPerTurn: 12,
  foodStoreBase: 30, foodStorePerLevel: 15, granaryStore: 30, refillPerTurn: 10, seaSupplyMult: 0.4, blockadeMult: 1.5, stormPenalty: 0.75,
  // R10: disease and short rations in a besieging camp (share of men per siege turn at two years per turn);
  // tripled out of supply, cut by medical support, and avoided by ending the siege sooner.
  besiegerAttrition: 0.006, outOfSupplyAttrition: 3,
  // R10: a garrison below this share of its food stores fights weaker when stormed.
  hungryStores: 0.25,
  // Medieval siege warfare (Siege Engines): the besieger chooses between the walls and the granaries.
  planTech: 'siege_engines', plans: {
    walls: { name: 'Break the walls', wall: 1.75, eat: 0.7, camp: 1.4, text: 'Engines, miners and ladders go for the walls: they fall much faster, but the camp loses more men.' },
    starve: { name: 'Starve them out', wall: 0.6, eat: 1.4, camp: 0.8, text: 'A tight ring and patience: food runs out sooner and the camp is safer, but the walls stand longer.' } } };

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
  { id: 'war_council', name: 'War Council', requires: 'archery', cost: { influence: 30 }, turns: 5, cooldown: 12, effects: { attackPct: 15, defensePct: 10 }, text: '+15% attack and +10% defense for 5 turns.' },
  { id: 'missionaries', name: 'Send Missionaries', requires: 'polytheism', cost: { influence: 35 }, turns: 8, cooldown: 14, effects: { integration: 3, conversion: 0.04 }, text: 'Conquered lands integrate +3/yr faster and (once you have a state faith) convert faster, for 8 turns.' },
  { id: 'adopt_ways', name: 'Adopt the Ways of the Land', requires: 'kinship', cost: { influence: 40 }, cooldown: 15, adoptWays: true, text: 'Terrain Assimilation: when at least half of your fully integrated territories have lain in another people\'s lands for 15 turns, adopt their ways. The what-if nations of that people open to you. Nations of history still follow your own culture.' },
  { id: 'call_banners', until: 'industrial', name: 'Call the Banners', requires: 'feudalism', cost: { influence: 15 }, turns: 6, cooldown: 12, levies: true, effects: { growthPct: -10 }, text: 'Raise feudal levies at your capital (more with a larger realm, Feudal Monarchy and Serfdom). They serve 6 turns, eat food instead of gold, and slow growth meanwhile.' },
  { id: 'crusade_preaching', name: 'Preach the Faith', requires: 'theology', cost: { influence: 30 }, turns: 8, cooldown: 14, effects: { conversion: 0.06 }, text: 'Lands in and around your realm convert to your faith faster for 8 turns.' },
  { id: 'faith_upheaval', hidden: true, name: 'Religious Upheaval', cost: {}, cooldown: 0, effects: { stability: -15 }, text: 'The realm changed its faith.' },
  { id: 'trading_company', name: 'Charter a Trading Company', requires: 'mercantilism', cost: { influence: 30, gold: 100 }, turns: 10, cooldown: 20, effects: { tradePct: 30, colonialPct: 25 }, text: '+30% trade and +25% colonial goods for 10 turns.' },
  { id: 'nuclear_deterrent', name: 'Build a Nuclear Deterrent', requires: 'nuclear_fission', cost: { gold: 600, influence: 60, uranium: 20 }, cooldown: 9999, deterrent: true, text: 'Establish a nuclear deterrent and gain +5 stability. Conventional war remains possible; rival AI weighs the risk.' },
  { id: 'great_feast', name: 'Feast of Unity', requires: 'code_of_laws', cost: { influence: 40, food: 80 }, turns: 6, cooldown: 15, effects: { stability: 8, growthPct: 15 }, text: '+8 stability and +15% growth for 6 turns.' },
];
DECISIONS.push(...DECISIONS_11);
for (const d of DECISIONS) d.category ??= EXISTING_DECISION_CATEGORY[d.id] || 'administration';
DECISIONS.push(...DECISIONS_R04, ...DECISIONS_R06, ...DECISIONS_R06B, ...PROJECTS_R04B, ...GREAT_PROJECTS, ...CANAL_DECISIONS, ...CORRUPTION_DECISIONS);
export const DECISION_BY_ID = Object.fromEntries(DECISIONS.map(d => [d.id, d]));
// Tech pacing plan: requirement webs need the final building and law lists.
applyWebs(TECHS, BUILDINGS, LAWS);
