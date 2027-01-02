/**
 * Regiments of the War for the Isles, about 1300. They exist only while the tutorial map is played (data/rules.js), and
 * `realms` says whose villages raise them. Pictures: work order ART-WO-033; stand-ins in art_on_order.js.
 */
const own = name => 'realm_medieval_' + name;
const S = 'nat_medieval_094', E = 'nat_medieval_116', L = own('house_of_lancaster'), W = own('principality_of_wales'), M = own('marcher_lordships'), I = own('lordship_of_the_isles'), MAN = own('kingdom_of_man'), ORK = own('earldom_of_orkney'), IRE = own('lordship_of_ireland'), U = own('earldom_of_ulster');
const GAELS = [own('kingdom_of_connacht'), own('ti_r_eoghain'), own('ti_r_chonaill'), own('kingdom_of_thomond'), own('kingdom_of_desmond')];
const IU = (id, name, role, attack, defense, speed, cost, realms, text, extra = {}) => ({
  id, name, role, attack, defense, speed, cost, realms, text, era: 'medieval', requires: 'feudalism', isles: true, specialty: true, manpower: 0.5, years: extra.years ?? 3, upgradesTo: null,
  upkeep: { gold: Math.round((cost.gold || 0) / 110 * 100) / 100, food: 0.15 }, ...extra,
});
export const ISLES_UNITS = [
  IU('schiltron', 'Schiltron Spearmen', 'spear', 8, 15, 1, { gold: 50, wood: 15 }, [S], 'Farmers with twelve-foot spears who stand in a ring and do not move. Much harder to break than they look.'),
  IU('gallowglass', 'Gallowglass', 'inf', 15, 11, 1, { gold: 78, iron: 1 }, [I, ...GAELS], 'Tall men of the Isles in long mail. Each carries an axe, and a boy to carry his other axe.'),
  IU('hobelar', 'Hobelars', 'lightcav', 10, 8, 2, { gold: 58 }, [S, IRE, U, L, ...GAELS], 'Light riders on small quick horses. They arrive early, leave early, and take the cattle.', { mounted: true }),
  IU('welsh_longbow', 'Welsh Longbowmen', 'ranged', 13, 7, 1, { gold: 58, wood: 20 }, [W, M, E], 'A bow as tall as the archer. He began to pull it when he was seven.', { ranged: true }),
  IU('kern', 'Irish Kern', 'ranged', 8, 6, 1, { gold: 34 }, [...GAELS, IRE, U], 'Barefoot, fast and cheap, with three javelins and an opinion.', { ranged: true, years: 2, rough: true }),
  IU('knight_banneret', 'Knights Banneret', 'cav', 17, 10, 2, { gold: 125, iron: 2 }, [E, L, M], 'The great lords themselves, on horses that cost more than a village.', { mounted: true, upkeep: { gold: 1, food: 0.3 }, years: 4 }),
  IU('war_wolf', 'The War Wolf', 'siege', 7, 2, 1, { gold: 150, wood: 90 }, [E], 'The largest trebuchet ever built. Five master carpenters and fifty men made it in three months.', { siege: 10, years: 4 }),
  IU('birlinn', 'Birlinn', 'naval', 8, 7, 4, { gold: 55, wood: 45 }, [I, MAN, ORK, S], 'A Highland galley: one sail, twenty oars, and it can land on any beach.', { naval: true, needsHarbor: true, transportCapacity: 3, manpower: 0.25, upkeep: { gold: 0.4 } }),
];

/** What the smiths, shipwrights and sheriffs of Britain could really raise about 1300: no elephants, hoplites or fire ships. */
export const ISLES_ARMORY = new Set(['levy', 'militia', 'warriors', 'archers', 'horsemen', 'spearmen', 'scouts', 'javelinmen', 'swordsmen', 'battering_ram', 'siege_ladders', 'supply_train', 'city_watch_b', 'men_at_arms', 'siege_tower', 'quartermaster_train', 'pioneer_fortifiers', 'merchant_escort',
  'crossbowmen', 'knights', 'trebuchet', 'mangonel', 'cog', 'longship', 'bannermen', 'pikemen', 'longbowmen', 'field_surgeons', 'billmen', 'yeoman_archers', 'sergeant_horse', 'castle_garrison', 'mountain_clansmen', 'siege_miners_m', 'feudal_scouts', 'dismounted_knights', 'foot_men_at_arms', 'forest_rangers_m', 'royal_bodyguard_m', 'templar_knights', 'hospitaller_medics',
  ...ISLES_UNITS.map(u => u.id)]);
