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
  { id: 'iron', name: 'Iron', icon: '⛓', era: 'iron', reveal: 'iron_working', extract: 'mine', odds: { mountains: 0.45, woodland: 0.2, jungle: 0.1, arctic: 0.12, desert: 0.12, plains: 0.12 }, text: 'Swords, armor, siege engines and every army after.' },
  { id: 'horses', name: 'Horses', icon: '🐎', era: 'medieval', reveal: 'feudalism', extract: 'stud_farm', odds: { plains: 0.24, desert: 0.12, woodland: 0.05, jungle: 0, mountains: 0.03, arctic: 0 }, text: 'Great warhorses bred for knights and, later, every cavalry regiment.' },
  { id: 'saltpetre', name: 'Saltpetre', icon: '❄', era: 'renaissance', reveal: 'gunpowder', extract: 'mine', odds: { desert: 0.32, mountains: 0.12, plains: 0.09, woodland: 0.05, jungle: 0.05, arctic: 0.02 }, text: 'The salt of gunpowder: muskets and cannon.' },
  { id: 'coal', name: 'Coal', icon: '⚫', era: 'industrial', reveal: 'steam_power', extract: 'mine', odds: { mountains: 0.3, woodland: 0.25, jungle: 0.1, plains: 0.09, arctic: 0.08, desert: 0.03 }, text: 'Fuel of the factories, the railways and the first steel navies.' },
  { id: 'oil', name: 'Oil', icon: '🛢', era: 'industrial', reveal: 'combustion', extract: 'refinery', odds: { desert: 0.35, arctic: 0.25, plains: 0.07, woodland: 0.05, jungle: 0.12, mountains: 0.03 }, text: 'Fuel for tanks, trucks, aircraft and modern fleets. Without it, machines stand still.' },
  { id: 'uranium', name: 'Uranium', icon: '☢', era: 'modern', reveal: 'nuclear_fission', extract: 'mine', odds: { mountains: 0.15, desert: 0.12, arctic: 0.1, woodland: 0.03, jungle: 0.03, plains: 0.02 }, text: 'Reactors and the bomb.' },
  { id: 'helium3', name: 'Helium-3', icon: '✦', era: 'future', reveal: 'fusion_power', space: true, odds: {}, text: 'Fusion fuel, mined on the Moon and the outer moons — the space program supplies it.' },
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
  nuclear_sub: { iron: 6, uranium: 3 }, supercarrier: { iron: 10, uranium: 5, oil: 3 }, titan_walker: { iron: 8, helium3: 5 }, carrier_dreadnought: { iron: 12, helium3: 7 }, antimatter_siege: { helium3: 4 },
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
  // The units added later need what the older ones of their kind need (CEO, 23 Dec 2026). Every age keeps some that need
  // nothing, so that a nation without iron, horses or oil can still defend itself: slingers, militia, mountain troops.
  // bronze
  heavy_chariots: { bronze: 2 }, scythed_chariots: { bronze: 2 }, royal_chariot_guard: { bronze: 2 }, chariot_archers: { bronze: 1 }, bronze_cavalry: { bronze: 1 }, bronze_axemen: { bronze: 2 },
  khopesh_swordsmen: { bronze: 2 }, bronze_shield_guard: { bronze: 2 }, sea_peoples_raiders: { bronze: 1 }, bronze_armoured_foot: { bronze: 2 }, royal_guard_b: { bronze: 2 }, medjay_archers: { bronze: 1 },
  assyrian_foot_archers: { bronze: 1 }, phalanx_pikemen: { bronze: 2 },
  // iron
  onager: { iron: 2 }, scorpion_ballista: { iron: 2 }, siege_tower: { iron: 1 }, companion_cav: { iron: 1 }, cataphracts: { iron: 2 }, sarmatian_lancers: { iron: 1 },
  camel_cataphracts: { iron: 2 }, hastati: { iron: 1 }, principes: { iron: 2 }, praetorian_guard: { iron: 2 }, falxmen: { iron: 1 }, immortals: { iron: 1 },
  iron_auxiliaries: { iron: 1 }, gladiator_legion: { iron: 1 }, triarii: { iron: 1 }, sacred_band: { iron: 1 }, ballista: { iron: 1 }, scorpion_crew: { iron: 1 },
  armoured_elephants: { iron: 2 }, pioneer_fortifiers: { iron: 1 },
  // medieval
  mangonel: { iron: 1 }, bombard: { iron: 3 }, genoese_crossbows: { iron: 1 }, handgonners: { iron: 1 }, sergeant_horse: { iron: 1, horses: 1 }, demi_lancers: { iron: 1, horses: 1 },
  teutonic_knights: { iron: 2, horses: 2 }, gothic_knights: { iron: 2, horses: 2 }, royal_bodyguard_m: { iron: 2, horses: 2 }, templar_knights: { iron: 2, horses: 2 }, mounted_crossbows: { horses: 1 }, mamluk_cav: { iron: 1, horses: 1 },
  steppe_heavy_ha: { horses: 1 }, carrack: { iron: 1 }, dromon: { iron: 1 }, war_junk: { iron: 1 }, galley_fuste: { iron: 1 }, fireship_dromon: { iron: 1 },
  billmen: { iron: 1 }, halberdiers: { iron: 1 }, huscarls: { iron: 1 }, varangian_guard: { iron: 2 }, zweihanders: { iron: 2 }, dismounted_knights: { iron: 2 },
  foot_men_at_arms: { iron: 2 }, war_wagons: { iron: 1 }, siege_miners_m: { iron: 1 },
  // renaissance
  tercio_pikemen: { iron: 1, saltpetre: 1 }, musket_square: { saltpetre: 1 }, arquebusiers: { saltpetre: 1 }, light_jaegers: { saltpetre: 1 }, voltigeurs: { saltpetre: 1 }, winged_hussars: { iron: 1, horses: 2 },
  heavy_lancers_r: { iron: 1, horses: 2 }, cuirassier_guard: { iron: 2, horses: 2 }, light_hussars: { horses: 2 }, carabiniers: { horses: 2, saltpetre: 1 }, demi_culverin: { iron: 2, saltpetre: 2 }, mortar_battery: { iron: 2, saltpetre: 2 },
  bombard_mortar: { iron: 3, saltpetre: 2 }, horse_artillery: { iron: 2, saltpetre: 2, horses: 1 }, flying_horse_artillery: { iron: 2, saltpetre: 2, horses: 1 }, congreve_rockets: { iron: 1, saltpetre: 3 }, flintlock_line: { saltpetre: 1 }, highland_regiment: { saltpetre: 1 },
  janissary_corps: { saltpetre: 1 }, streltsy: { saltpetre: 1 }, royal_grenadiers: { saltpetre: 2 }, royal_marines_r: { saltpetre: 1 }, sapper_corps: { saltpetre: 1 }, ship_of_the_line: { iron: 3, saltpetre: 2 },
  frigate: { iron: 2, saltpetre: 1 }, sloop_of_war: { iron: 1, saltpetre: 1 }, turtle_ship: { iron: 3, saltpetre: 1 }, bomb_ketch: { iron: 2, saltpetre: 2 }, siege_bomb_ketch: { iron: 2, saltpetre: 2 }, swivel_gun_boats: { iron: 1, saltpetre: 1 },
  // industrial
  breech_rifles: { iron: 1 }, trench_infantry: { iron: 2 }, stormtroopers: { iron: 2 }, alpine_jagers: { iron: 1 }, gurkha_rifles: { iron: 1 }, flamethrower_squad: { iron: 1, oil: 1 },
  paratroopers_i: { iron: 2, oil: 1 }, marine_division_i: { iron: 2 }, commando_unit: { iron: 1 }, trench_mortar_team: { iron: 2 }, heavy_howitzer: { iron: 4, coal: 1 }, rocket_artillery_i: { iron: 3 },
  chemical_artillery: { iron: 3, coal: 1 }, railway_gun: { iron: 6, coal: 2 }, railway_siege_gun: { iron: 6, coal: 2 }, armored_train: { iron: 4, coal: 2 }, flamethrower_team: { iron: 1, oil: 1 }, mortar_company: { iron: 2 },
  aa_halftrack: { iron: 2, oil: 1 },
  // modern
  special_forces: { iron: 1 }, air_assault_inf: { iron: 2, oil: 2 }, airborne_rangers: { iron: 2, oil: 1 }, marine_meu: { iron: 2, oil: 1 }, urban_warfare_sq: { iron: 2 }, sas_tier1: { iron: 1 },
  mlrs_battery: { iron: 4, oil: 2 }, cruise_missile_bat: { iron: 4 }, heavy_mortar_m: { iron: 2 }, spaag_unit: { iron: 3, oil: 1 }, long_range_sam: { iron: 4 }, manpads_team: { iron: 1 },
  manpads_ad_team: { iron: 1 }, light_recon_veh: { iron: 2, oil: 1 }, recon_battalion: { iron: 1, oil: 1 }, logistics_battalion: { iron: 1, oil: 1 }, awacs_wing: { iron: 2, oil: 3 }, counter_battery: { iron: 2 },
  combat_engineers_m: { iron: 2 },
  // future
  heavy_exo_guard: { iron: 3 }, cyber_shock_troops: { iron: 2 }, grav_infantry: { iron: 2, helium3: 1 }, plasma_infantry: { iron: 1, helium3: 1 }, auto_combat_mechs: { iron: 4 }, odst_troopers: { iron: 2 },
  kinetic_artillery: { iron: 5 }, orbital_rail_bat: { iron: 5, helium3: 1 }, point_defense: { iron: 3 }, swarm_flak: { iron: 2 }, exo_scouts: { iron: 1 }, rail_snipers: { iron: 1 },
  siege_mech: { iron: 6 }, orbital_mass_driver: { iron: 6, helium3: 2 }, grav_lancers: { iron: 2, helium3: 1 }, nano_shield_unit: { iron: 1, helium3: 1 }, tactical_laser_ciws: { iron: 3 }, med_pod_dropship: { iron: 2 },
  dropship_assault: { iron: 3, helium3: 1 }, dropship_heavy: { iron: 7, helium3: 3 }, jump_troopers: { iron: 2 }, void_marines: { iron: 2, helium3: 1 }, desert_raiders: { iron: 1 }, oath_guard: { iron: 3 }, synth_hunters: { iron: 2 }, shield_breaker: { iron: 5, helium3: 2 }, colony_militia: { iron: 1 }, boarding_frigate: { iron: 6, helium3: 2 },
  orbital_drop_support: { iron: 2 }, terra_engineers: { iron: 2 },
};
/** Fuel burned per unit per turn. */
export const UNIT_FUEL = {
  nuclear_sub: { uranium: 0.12 }, supercarrier: { uranium: 0.25, oil: 0.1 }, titan_walker: { helium3: 0.3 }, carrier_dreadnought: { helium3: 0.45 }, antimatter_siege: { helium3: 0.2 },
  motorised_infantry: { oil: 0.1 }, armored_division: { oil: 0.25 }, fighter_wing: { oil: 0.2 }, submarine: { oil: 0.15 }, battleship: { coal: 0.3 },
  mech_infantry: { oil: 0.15 }, main_battle_tank: { oil: 0.3 }, jet_fighter: { oil: 0.3 }, strategic_bomber: { oil: 0.4 }, missile_cruiser: { oil: 0.3 }, attack_helicopter: { oil: 0.25 }, sp_artillery: { oil: 0.15 }, drone_swarm: { oil: 0.1 },
  armored_train: { coal: 0.15 }, aa_halftrack: { oil: 0.1 }, air_assault_inf: { oil: 0.15 }, mlrs_battery: { oil: 0.15 }, spaag_unit: { oil: 0.15 }, light_recon_veh: { oil: 0.1 }, awacs_wing: { oil: 0.2 },
  hover_tank: { helium3: 0.15 }, assault_walker: { helium3: 0.2 }, starfighter_wing: { helium3: 0.2 }, void_dreadnought: { helium3: 0.5 }, orbital_battlestation: { helium3: 0.3 },
};
export const BUILDING_RES = {
  smithy: { bronze: 2 }, castle: { iron: 4 }, star_fort: { iron: 4, saltpetre: 2 }, factory: { iron: 6, coal: 4 }, fortified_line: { iron: 8 },
  nuclear_plant: { uranium: 6 }, fusion_reactor: { helium3: 4 }, antimatter_reactor: { helium3: 6 },
};
export const BUILDING_FUEL = { factory: { coal: 0.4 }, power_grid: { coal: 0.3 }, war_foundry: { coal: 0.15 }, refinery: {}, nuclear_plant: { uranium: 0.15 }, fusion_reactor: { helium3: 0.15 }, antimatter_reactor: { helium3: 0.2 } };
/** What a resource takes in the common materials of its age. The rarer and deeper it lies, the more:
 *  open  added to the price of the works (mine, stud farm, refinery) for every known deposit of the land;
 *  run   paid every turn for each deposit that has its works: wages, pit props, machines. A deposit without works is
 *        only gathered by hand, at half the yield and no cost. Always well under the import price of 4 gold a unit. */
export const EXTRACTION_COST = {
  iron: { open: { wood: 20, stone: 20, gold: 20 }, run: {} },
  saltpetre: { open: { wood: 20, stone: 20, gold: 60 }, run: { gold: 1 } },
  coal: { open: { wood: 40, stone: 60, gold: 120, iron: 2 }, run: { gold: 2, wood: 0.2 } },
  oil: { open: { iron: 6 }, run: { gold: 5, stone: 1 } },
  uranium: { open: { stone: 160, gold: 380, iron: 6 }, run: { gold: 10, stone: 2 } },
};
/** Extraction buildings (new in 0.11; the Refinery already exists). */
export const EXTRACTION_BUILDINGS = [
  { id: 'mine', name: 'Mine', requires: 'bronze_working', free: true, cost: { wood: 40, stone: 20, gold: 30 }, years: 10, effects: { stone: 0.2 }, text: 'Doubles the bronze, iron, saltpetre, coal or uranium of this land. Coal and uranium need far deeper works, and wages every turn. Takes no building slot.' },
  { id: 'stud_farm', name: 'Stud Farm', requires: 'feudalism', free: true, cost: { wood: 40, gold: 40 }, years: 4, effects: {}, text: 'Doubles the horses bred in this land. Takes no building slot.' },
];

/** Wood and stone the works of the later ages use up every year. */
const RUN = { industrial: { stone: 1.8, wood: 0.5 }, modern: { stone: 3.8, wood: 0.6 }, future: { stone: 9, wood: 1.4 } };
export function applyRunningMaterials(buildings, techById) {
  for (const b of buildings) { const era = techById[b.requires]?.era, e = b.effects || {}; if (!RUN[era] || b.free || e.wood > 0 || e.stone > 0 || e.walls) continue; b.run = { ...RUN[era] }; b.text = `${String(b.text || '').replace(/\.?$/, '.')} Uses ${RUN[era].stone} stone and ${RUN[era].wood} wood/yr.`; }
}
