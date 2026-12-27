/** Combat roles, counters and the expanded unit roster (Chief Engineer, Core Build 0.10).
 *  CEO directive: plenty of units after the first eras, each with strengths and weaknesses
 *  (cavalry beats archers, spears beat cavalry…), eventual support units, and room for technology,
 *  generals, terrain and tactics to overturn a bad matchup. No imports: rules.mjs merges this in. */

export const ROLES = {
  inf: { name: 'Infantry', icon: '⚔', text: 'Foot soldiers. Strong against spearmen and siege weapons; weak against archers.' },
  spear: { name: 'Spear & Pike', icon: '⟰', text: 'Stops mounted troops. Weaker against swordsmen and archers.' },
  ranged: { name: 'Ranged', icon: '➶', text: 'Attacks from a distance. Strong against foot soldiers; weak against cavalry.' },
  cav: { name: 'Cavalry', icon: '♞', text: 'Fast mounted troops. Strong against archers and siege weapons; weak against spears and rough ground.' },
  lightcav: { name: 'Horse Archers', icon: '🏹', text: 'Mounted archers. Strong against slow foot soldiers; weak against heavy cavalry.' },
  elephant: { name: 'Elephants', icon: '🐘', text: 'Strong against foot soldiers and horses; weak against archers and spearmen.' },
  siege: { name: 'Siege', icon: '⛫', text: 'Breaks city walls. Needs protection from other troops.' },
  art: { name: 'Artillery', icon: '✸', text: 'Heavy guns that attack from a distance. Vulnerable to fast troops.' },
  armor: { name: 'Armor', icon: '⛟', text: 'Tanks and armored vehicles. Strong against infantry and artillery; weak against anti-tank weapons.' },
  at: { name: 'Anti-Tank', icon: '⊥', text: 'Weapons designed to stop tanks. Weak against infantry.' },
  gunship: { name: 'Gunships', icon: '🚁', text: 'Armed helicopters or similar aircraft. Strong against tanks; weak against air defense.' },
  aa: { name: 'Air Defense', icon: '⌖', text: 'Protects troops from aircraft. Not designed for front-line fighting.' },
  support: { name: 'Support', icon: '✚', text: 'Helps other units fight, heal or defend. Needs front-line troops to work well.' },
};
/** COUNTER[mine][theirs]: bonus to my unit, scaled by the share of the enemy force in that role. */
export const COUNTER = {
  inf: { spear: 0.3, siege: 0.4, art: 0.2, at: 0.35, aa: 0.25, ranged: -0.15 },
  spear: { cav: 0.7, lightcav: 0.3, elephant: 0.4, inf: -0.25, ranged: -0.15 },
  ranged: { inf: 0.3, spear: 0.35, elephant: 0.5, cav: -0.4 },
  cav: { ranged: 0.55, siege: 0.6, art: 0.5, lightcav: 0.25, inf: 0.1, spear: -0.45, elephant: -0.3 },
  lightcav: { inf: 0.25, spear: 0.35, siege: 0.4, art: 0.3, at: 0.2, cav: -0.25, ranged: -0.1 },
  elephant: { inf: 0.45, cav: 0.4, lightcav: 0.2, ranged: -0.35, spear: -0.25 },
  siege: { inf: -0.3, cav: -0.4, ranged: -0.2 },
  art: { inf: 0.5, spear: 0.5, ranged: 0.35, elephant: 0.3, armor: 0.15, at: 0.3, aa: 0.3, cav: -0.4, lightcav: -0.25 },
  armor: { inf: 0.4, ranged: 0.45, spear: 0.5, cav: 0.5, lightcav: 0.35, art: 0.45, siege: 0.45, aa: 0.3, at: -0.55, gunship: -0.35 },
  at: { armor: 0.9, inf: -0.3 },
  gunship: { armor: 0.55, inf: 0.2, ranged: 0.3, cav: 0.3, lightcav: 0.3, art: 0.35, at: 0.2, siege: 0.3, aa: -0.6 },
  aa: { gunship: 0.8 },
};
/** Mounted and mechanised troops struggle in forests, mountains and snow. */
export const ROUGH = { woodland: 1, jungle: 1, mountains: 1, arctic: 0.6 };
export const ROUGH_PENALTY = { cav: 0.25, lightcav: 0.2, elephant: 0.2, armor: 0.2, art: 0.1 };
/** Technology overmatch: troops lose effectiveness against forces from later ages, one step per age
 *  behind (index = ages behind). Troops from before firearms can barely harm armour. Counters: research,
 *  unit upgrades, newer recruits, allies, walls and defensive ground, generals and support. */
export const OVERMATCH = { byGap: [1, 0.85, 0.65, 0.45, 0.3, 0.2, 0.14, 0.1], prefirearmEraIndex: 4, prefirearmVsArmor: 0.5 };
/** Fortifications age too (23 Dec 2026). `builtFor` is the age index each wall level was designed for (index = wall level);
 *  `byGap` is the share of its protection left against weapons that many ages later. Only firearms and later weapons
 *  outdate a wall: a medieval castle keeps its full strength against everything of its own time and before. Tanks,
 *  walkers and heavy siege guns from the Industrial Era on count as one age later still. Below `overrun` a wall no
 *  longer stops an army: there is no siege, only the garrison to beat. */
export const WALL_AGE = { builtFor: [0, 2, 2, 2, 3, 4, 5, 6, 7], byGap: [1, 0.8, 0.35, 0.1, 0], firearmsEraIndex: 4, heavyEraIndex: 5, heavySiege: 14, tankAsEngine: 0.5, overrun: 0.25 };
/** Radar gives warning, not victory: the share of a city's air-defence bonus that counts in a fighter battle between two
 *  bases, and the luck of the day for each side. Over its own city the full bonus still applies. */
export const AIR_DUEL = { radarShare: 0.3, luck: [0.8, 1.2] };
/** Support units fight at a fraction of their strength; their effects reach `cover` line units each. */
export const SUPPORT = { combatShare: 0.3 };

/** Technology that brings new troops (eras: bronze → modern). */
export const COMBAT_TECHS = [
  { id: 'composite_bow', name: 'Composite Bow', era: 'bronze', branch: 'military', cost: 200, requires: ['archery', 'the_wheel'], text: 'Composite Archers.' },
  { id: 'phalanx', name: 'Phalanx', era: 'bronze', branch: 'military', cost: 210, requires: ['bronze_working', 'code_of_laws'], text: 'Hoplites.' },
  { id: 'horse_archery', name: 'Horse Archery', era: 'iron', branch: 'military', cost: 440, requires: ['iron_working', 'chariotry'], text: 'Horse Archers.' },
  { id: 'war_elephants', name: 'War Elephants', era: 'iron', branch: 'military', cost: 450, requires: ['iron_working', 'animal_husbandry'], text: 'War Elephants.' },
  { id: 'legions', name: 'Legions', era: 'iron', branch: 'military', cost: 470, requires: ['iron_working', 'statecraft'], text: 'Legionaries.' },
  { id: 'military_engineering', name: 'Military Engineering', era: 'iron', branch: 'military', cost: 480, requires: ['engineering', 'siege_craft'], text: 'SUPPORT: Siege Engineers.' },
  { id: 'pike_drill', name: 'Pike Drill', era: 'medieval', branch: 'military', cost: 540, requires: ['feudalism'], text: 'Pikemen.' },
  { id: 'longbow', name: 'Longbow', era: 'medieval', branch: 'military', cost: 540, requires: ['feudalism'], text: 'Longbowmen.' },
  { id: 'field_medicine', name: 'Field Medicine', era: 'medieval', branch: 'cultural', cost: 600, requires: ['scholasticism'], text: 'SUPPORT: Field Surgeons.' },
  { id: 'dragoons', name: 'Dragoons', era: 'renaissance', branch: 'military', cost: 740, requires: ['gunpowder'], text: 'Dragoons.' },
  { id: 'field_artillery', name: 'Field Artillery', era: 'renaissance', branch: 'military', cost: 760, requires: ['gunpowder', 'astronomy'], text: 'Field Artillery.' },
  { id: 'military_drill', name: 'Military Drill', era: 'renaissance', branch: 'military', cost: 720, requires: ['absolutism'], text: 'Grenadiers.' },
  { id: 'machine_guns', name: 'Machine Guns', era: 'industrial', branch: 'military', cost: 860, requires: ['rifling'], text: 'SUPPORT: Machine-Gun Companies.' },
  { id: 'combat_engineering', name: 'Combat Engineering', era: 'industrial', branch: 'military', cost: 860, requires: ['railways', 'rifling'], text: 'SUPPORT: Engineer Battalions.' },
  { id: 'military_medicine', name: 'Military Medicine', era: 'industrial', branch: 'cultural', cost: 860, requires: ['industrialization'], text: 'SUPPORT: Medical Corps.' },
  { id: 'motorisation', name: 'Motorization', era: 'industrial', branch: 'military', cost: 900, requires: ['combustion'], text: 'Motorized Infantry.' },
  { id: 'anti_tank_weapons', name: 'Anti-Tank Weapons', era: 'industrial', branch: 'military', cost: 990, requires: ['mechanized_warfare'], text: 'Anti-Tank Battalions.' },
  { id: 'submarines', name: 'Submarines', era: 'industrial', branch: 'military', cost: 920, requires: ['combustion', 'dreadnoughts'], text: 'Submarines.' },
  { id: 'helicopters', name: 'Helicopters', era: 'modern', branch: 'military', cost: 960, requires: ['jet_engines'], text: 'Attack Helicopters.' },
  { id: 'special_operations', name: 'Special Operations', era: 'modern', branch: 'military', cost: 1000, requires: ['combined_arms'], text: 'Special Forces; SUPPORT: Recon Battalions.' },
];

/** Every unit's role. Units not listed (naval, air) keep their own rules. */
export const ROLE_OF = {
  militia: 'inf', warriors: 'inf', levy: 'inf', archers: 'ranged', horsemen: 'cav', spearmen: 'spear', chariots: 'cav', swordsmen: 'inf', catapult: 'siege',
  cavalry: 'cav', men_at_arms: 'inf', crossbowmen: 'ranged', knights: 'cav', trebuchet: 'siege', pike_and_shot: 'spear', musketeers: 'ranged', cuirassiers: 'cav',
  cannon: 'siege', rifle_division: 'inf', artillery_corps: 'art', flying_horse_artillery: 'art', sp_howitzer: 'art', armored_division: 'armor', mech_infantry: 'inf', main_battle_tank: 'armor',
  powered_armour: 'inf', hover_tank: 'armor', assault_walker: 'armor',
};
/** Revised upgrade lines: each family carries its role forward through the ages. */
export const UPGRADES = {
  warriors: 'swordsmen', swordsmen: 'legionaries', legionaries: 'men_at_arms', men_at_arms: 'grenadiers', grenadiers: 'rifle_division', rifle_division: 'motorised_infantry', motorised_infantry: 'mech_infantry',
  spearmen: 'hoplites', hoplites: 'pikemen', pikemen: 'pike_and_shot',
  archers: 'composite_archers', composite_archers: 'crossbowmen', crossbowmen: 'musketeers', longbowmen: 'musketeers',
  horsemen: 'cavalry', chariots: 'cavalry', cavalry: 'knights', knights: 'cuirassiers', cuirassiers: 'cavalry_division', cavalry_division: 'armored_division',
  horse_archers: 'dragoons', dragoons: 'cavalry_division', war_elephants: 'cuirassiers',
  catapult: 'trebuchet', trebuchet: 'cannon', cannon: 'field_artillery', field_artillery: 'artillery_corps', artillery_corps: 'sp_artillery', sp_artillery: 'plasma_artillery',
  anti_tank_battalion: 'atgm_team', atgm_team: 'railgun_at', aa_battery: 'sam_battery', sam_battery: 'point_defense',
  siege_engineers: 'engineer_battalion', field_surgeons: 'medical_corps', medical_corps: 'nanite_medics', recon_battalion: 'ai_command_node',
  // R10 catalog pass: no line ends before the future era unless it is marked null, and no step is weaker
  // (attack + defence) than the unit it replaces. Elite troops keep an elite heir where one exists.
  billmen: 'halberdiers', halberdiers: 'pike_and_shot', tercio_pikemen: 'trench_infantry', musket_square: 'trench_infantry',
  mamluk_cav: 'carabiniers', ghazi_riders: 'carabiniers', light_jaegers: 'alpine_jagers',
  armoured_elephants: 'cuirassier_guard', winged_hussars: 'heavy_tank_bn', cuirassier_guard: 'heavy_tank_bn',
  flying_horse_artillery: 'rocket_artillery_i', sp_howitzer: 'plasma_artillery', tank_destroyer: 'atgm_team',
  war_wagons: 'armored_train', bombard_mortar: 'railway_siege_gun',
  // Ground gunships have no ground successor and must never retrain into aircraft.
  attack_helicopter: null,
  // Carrier progression: carrier hulls keep their naval identity while their embarked air wings scale with technology.
  fleet_carrier_i: 'supercarrier', supercarrier: 'carrier_dreadnought', amphib_assault_ship: null,
  // Six reviewed near-neighbour pairs. They remain separate units: their prerequisites, roles,
  // costs, combat profiles or specialisations differ; each receives an intentional forward path.
  bireme: 'quinquereme', bireme_galley: 'heavy_quinquereme',
  quinquereme: 'dromon', heavy_quinquereme: 'fireship_dromon',
  dromon: 'bomb_ketch', fireship_dromon: 'siege_bomb_ketch',
  bomb_ketch: 'escort_destroyer', siege_bomb_ketch: 'escort_destroyer',
  railway_gun: 'cruise_missile_bat', railway_siege_gun: 'cruise_missile_bat',
  manpads_team: 'swarm_flak', manpads_ad_team: 'swarm_flak',
};

const U = (id, name, requires, role, attack, defense, speed, cost, extra = {}) => ({ id, name, requires, role, attack, defense, speed, cost, manpower: 0.5, years: extra.years ?? 4, upkeep: extra.upkeep ?? { gold: Math.round((cost.gold || 0) / 90 * 100) / 100, food: 0.15 }, upgradesTo: null, ...extra });
export const NEW_UNITS = [
  // Bronze
  U('composite_archers', 'Composite Archers', 'composite_bow', 'ranged', 5, 5, 1, { gold: 32, wood: 18 }, { ranged: true, years: 8, text: 'Recurved bows of horn and sinew: archers with real reach.' }),
  U('hoplites', 'Hoplites', 'phalanx', 'spear', 6, 8, 1, { gold: 42, stone: 6 }, { years: 8, text: 'Bronze-armored spearmen in a shield wall.' }),
  // Iron
  U('horse_archers', 'Horse Archers', 'horse_archery', 'lightcav', 8, 4, 2, { gold: 54 }, { mounted: true, ranged: true, years: 6, upkeep: { gold: 0.6, food: 0.25 }, text: 'Shoot and ride away. Bleed slow infantry dry.' }),
  U('war_elephants', 'War Elephants', 'war_elephants', 'elephant', 13, 10, 1, { gold: 120, food: 40 }, { mounted: true, years: 6, upkeep: { gold: 0.9, food: 0.6 }, text: 'Living siege towers. Terrify men and horses alike.' }),
  U('legionaries', 'Legionaries', 'legions', 'inf', 10, 9, 1, { gold: 62, stone: 12 }, { years: 5, text: 'Drilled professional heavy infantry.' }),
  U('siege_engineers', 'Siege Engineers', 'military_engineering', 'support', 1, 2, 1, { gold: 55, wood: 30 }, { years: 5, support: { siegePct: 40, defensePct: 5 }, cover: 6, text: 'Rams, ladders and mines: sieges go faster and storms succeed more often.' }),
  // Medieval
  U('pikemen', 'Pikemen', 'pike_drill', 'spear', 9, 13, 1, { gold: 55, wood: 15 }, { years: 4, text: 'Eighteen-foot pikes. Long spears are especially useful against mounted troops.' }),
  U('longbowmen', 'Longbowmen', 'longbow', 'ranged', 11, 7, 1, { gold: 55, wood: 25 }, { ranged: true, years: 4, text: 'Long range and a fast rate of fire.' }),
  U('field_surgeons', 'Field Surgeons', 'field_medicine', 'support', 0, 1, 1, { gold: 60 }, { years: 4, support: { casualtyPct: -25 }, cover: 8, text: 'Medical teams reduce losses for troops they support.' }),
  // Renaissance
  U('dragoons', 'Dragoons', 'dragoons', 'lightcav', 14, 11, 2, { gold: 95 }, { mounted: true, ranged: true, years: 3, upkeep: { gold: 0.8, food: 0.25 }, text: 'Mounted musketeers: ride to the fight, shoot on foot.' }),
  U('field_artillery', 'Field Artillery', 'field_artillery', 'art', 17, 7, 1, { gold: 115, stone: 25 }, { years: 3, siege: 4, support: { attackPct: 10 }, cover: 8, text: 'Light guns that move with the army.' }),
  U('grenadiers', 'Grenadiers', 'military_drill', 'inf', 16, 13, 1, { gold: 85, wood: 10 }, { years: 3, siege: 1.5, text: 'Elite assault infantry with hand grenades.' }),
  // Industrial
  U('machine_gun_company', 'Machine-Gun Company', 'machine_guns', 'support', 6, 16, 1, { gold: 120, stone: 20 }, { years: 2, support: { defensePct: 25 }, cover: 6, text: 'Supports defending troops. Up to +25% defense, depending on coverage.' }),
  U('engineer_battalion', 'Engineer Battalion', 'combat_engineering', 'support', 6, 12, 1, { gold: 140, stone: 30 }, { years: 2, support: { siegePct: 60, defensePct: 10 }, cover: 8, text: 'Bridges, trenches and demolitions.' }),
  U('medical_corps', 'Medical Corps', 'military_medicine', 'support', 0, 4, 1, { gold: 120 }, { years: 2, support: { casualtyPct: -35 }, cover: 10, text: 'Field hospitals and ambulances.' }),
  U('motorised_infantry', 'Motorized Infantry', 'motorisation', 'inf', 24, 26, 2, { gold: 190, stone: 30 }, { years: 2, men: 10000, text: 'Riflemen in trucks: as fast as the tanks on good roads.' }),
  U('anti_tank_battalion', 'Anti-Tank Battalion', 'anti_tank_weapons', 'at', 22, 24, 1, { gold: 170, stone: 30 }, { years: 2, men: 5000, text: 'Guns that punch through armor.' }),
  U('aa_battery', 'Anti-Air Battery', 'aviation', 'aa', 8, 18, 1, { gold: 150, stone: 25 }, { years: 2, men: 2000, support: { airDefPct: 50 }, cover: 10, text: 'Anti-air guns protect nearby troops; protection depends on coverage.' }),
  U('cavalry_division', 'Cavalry Division', 'rifling', 'cav', 18, 13, 2, { gold: 150 }, { mounted: true, years: 2, men: 10000, upkeep: { gold: 1.1, food: 0.4 }, text: 'The last horsemen: fast, but helpless against machine guns.' }),
  U('submarine', 'Submarine', 'submarines', 'naval', 34, 14, 4, { gold: 260, stone: 80 }, { naval: true, needsHarbor: true, manpower: 0.25, years: 2, men: 500, upkeep: { gold: 1.6 }, text: 'Hunts warships and merchantmen unseen. Needs a Harbor.' }),
  // Modern
  U('attack_helicopter', 'Attack Helicopters', 'helicopters', 'gunship', 58, 30, 4, { gold: 290, stone: 60 }, { years: 2, men: 1000, upkeep: { gold: 2.8 }, text: 'Tank-killers that hover over the battlefield.' }),
  U('sp_artillery', 'Self-Propelled Artillery', 'combined_arms', 'art', 55, 28, 2, { gold: 380, stone: 90 }, { years: 2, men: 3000, siege: 4, support: { attackPct: 15 }, cover: 8, text: 'Armored guns that keep pace with the tanks.' }),
  U('atgm_team', 'Missile Anti-Tank Battalion', 'guided_missiles', 'at', 50, 52, 2, { gold: 320, stone: 50 }, { years: 2, men: 3000, text: 'Guided missiles designed to defeat tanks.' }),
  U('sam_battery', 'SAM Battery', 'guided_missiles', 'aa', 18, 38, 2, { gold: 360, stone: 60 }, { years: 2, men: 1000, support: { airDefPct: 100 }, cover: 10, text: 'Missiles that protect nearby troops from enemy aircraft.' }),
  U('special_forces', 'Special Forces', 'special_operations', 'inf', 55, 42, 2, { gold: 480, stone: 30 }, { years: 2, men: 1000, text: 'Raiders and commandos; superb in forests and mountains.', rough: true }),
  U('recon_battalion', 'Recon Battalion', 'special_operations', 'support', 12, 20, 3, { gold: 260 }, { years: 2, men: 1000, support: { attackPct: 10, defensePct: 10 }, cover: 10, text: 'Eyes of the army: +10% attack and defense.' }),
  // Future
  U('plasma_artillery', 'Plasma Artillery', 'laser_weapons', 'art', 115, 55, 2, { gold: 800, stone: 160 }, { years: 2, men: 2000, siege: 5, support: { attackPct: 20 }, cover: 8, text: 'Superheated bolts over the horizon.' }),
  U('railgun_at', 'Railgun Anti-Armor', 'railguns', 'at', 100, 110, 2, { gold: 650, stone: 120 }, { years: 2, men: 2000, text: 'High-speed projectiles designed to defeat armored vehicles.' }),
  U('point_defense', 'Point-Defense Grid', 'laser_weapons', 'aa', 35, 85, 2, { gold: 700, stone: 120 }, { years: 2, men: 500, support: { airDefPct: 150 }, cover: 12, text: 'Lasers that swat aircraft and missiles from the sky.' }),
  U('shield_projector', 'Shield Projector', 'planetary_shield', 'support', 10, 60, 2, { gold: 750, stone: 100 }, { years: 2, men: 500, support: { defensePct: 30 }, cover: 10, text: 'Energy shields over the line: +30% defense.' }),
  U('nanite_medics', 'Nanite Medics', 'nanofabrication', 'support', 0, 30, 2, { gold: 700 }, { years: 2, men: 500, support: { casualtyPct: -45 }, cover: 12, text: 'Swarms that knit flesh: far fewer dead.' }),
];
