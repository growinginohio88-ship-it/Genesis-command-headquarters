/**
 * When history made its discoveries (CEO, 22 Dec 2026: "Balance dates"). Negative years are BC.
 * A technology studied before its time costs more, up to AHEAD_OF_TIME.max; nothing is ever locked, and nothing
 * costs more once its year has come. Every technology without a year of its own counts from the start of its era.
 */
export const AHEAD_OF_TIME = { perEra: 0.8, max: 0.75 };
export const TECH_YEAR = {
  // Stone Age and Bronze Age
  copper_working: -4300, bronze_working: -3400, horseback_riding: -3700, writing: -3400, masonry: -3900, calendar: -4000,
  chariotry: -2000, currency: -1900, code_of_laws: -2100, mathematics: -2000, composite_bow: -1800, phalanx: -2050, phalanx_drill: -2000,
  naval_rams: -1400, celestial_navigation: -1700, census: -2050, market_squares: -2000, bronze_armour: -1500, caravans: -1880, polytheism: -2900,
  // Iron Age
  coinage: -600, coinage_reform: -480, philosophy: -550, logic: -350, rhetoric: -450, drama: -500, natural_inquiry: -400, civic_assembly: -508,
  legions: -350, horse_archery: -700, war_elephants: -500, military_engineering: -300, engineering: -400, siege_craft: -700, siege_towers: -400,
  professional_soldiers: -100, military_logistics: -330, mounted_shock: -350, cavalry_tactics: -800, naval_tactics: -480, civil_service: -200,
  feudalism: 300, trade_networks: -300, trade_leagues: -250, road_courts: -300, tax_surveys: -100, lighthouses: -280, historical_records: -390,
  herbalism: -400, crop_rotation: -300, salt_works: -240, camp_discipline: -100, war_galleys: -700,
  // Medieval
  stirrups: 600, castles: 950, chivalry: 1100, crossbows: 1000, plate_armour: 1350, plate_harness: 1380, longbow: 1250, longbow_drill: 1385, pike_drill: 1300,
  guilds: 1100, guild_charters: 1150, banking: 1300, trade_fairs: 1150, market_charters: 1150, theology: 1000, scholasticism: 1100, canon_law: 1140,
  gothic_architecture: 1140, universities_of_law: 1088, algebra: 1145, alchemy: 1144, magnetic_compass: 1180, compass_lore: 1245, cogs_and_carracks: 1200,
  harbour_cranes: 1240, pilgrimages: 1000, crusader_orders: 1118, heraldry: 1130, siege_engines: 1180, three_field_system: 800, water_power: 900,
  cathedral_schools: 900, manorialism: 700, shipbuilding: 900, field_medicine: 1250, masons_lodges: 1200, castle_garrisons: 1390, printing_press: 1440, iron_foundries: 1350,
  // Renaissance
  ocean_navigation: 1490, cartography: 1507, astronomy: 1543, pike_and_shot: 1500, cuirassiers: 1550, field_artillery: 1600, bayonets: 1690, dragoons: 1600,
  absolutism: 1550, parliamentarism: 1660, mercantilism: 1600, scientific_method: 1620, physics: 1687, joint_stock: 1602, chartered_companies: 1555,
  standing_armies: 1650, military_drill: 1600, empirical_method: 1620, learned_societies: 1660, banking_houses: 1560, naval_gunnery: 1550, ballistics: 1640,
  musket_squares: 1580, bastion_forts: 1585, ships_of_the_line: 1650, bureaucracy: 1550, enclosure: 1600, observatories_g: 1670, steam_power: 1712, foundry_guns: 1500,
  // Industrial Era and World Wars
  railways: 1825, telegraph: 1844, rifling: 1790, rifled_artillery: 1855, breech_loaders: 1850, ironclads: 1859, armoured_steamers: 1862, screw_steamers: 1863,
  steel: 1856, steel_mills: 1870, nationalism: 1800, conscription: 1793, democracy: 1789, socialism: 1848, public_education: 1840, public_schooling: 1870, sanitation: 1850,
  machine_guns: 1884, dreadnoughts: 1906, combustion: 1885, submarines: 1907, aviation: 1905, electronics: 1920, electrical_science: 1880, refrigeration: 1886,
  chemistry: 1800, applied_chemistry: 1865, fertiliser: 1910, mass_production: 1908, trench_warfare: 1914, motorisation: 1916, mechanized_warfare: 1917, anti_tank_weapons: 1918,
  total_war: 1917, combat_engineering: 1900, military_medicine: 1860, artillery: 1800, economics: 1776, joint_enterprise: 1800, stock_exchanges: 1801, machine_tools: 1800, free_press: 1871,
  doctrine_levee_en_masse: 1793, doctrine_defence_in_depth: 1916, doctrine_combined_offensive: 1918, doctrine_total_mobilisation: 1916, doctrine_blitzkrieg: 1939, doctrine_deep_battle: 1936, doctrine_air_sea_supremacy: 1940,
  // Modern
  mass_media: 1930, international_law: 1930, assembly_lines: 1932, research_universities: 1931, broadcast_media: 1934, welfare_state: 1935, radar: 1937, civil_defence: 1938, mobile_warfare: 1939, strategic_bombing: 1944, antibiotics: 1941, carrier_groups: 1941, jet_engines: 1944, nuclear_fission: 1945,
  television: 1950, space_flight: 2045, satellite_recon: 1960, helicopters: 1950, nuclear_navy: 1955, container_shipping: 1956, green_revolution: 1966, guided_missiles: 1955, computers: 1945,
  computing_labs: 1991, internet: 1983, digital_networks: 1990, composite_armour: 1976, precision_munitions: 1980, smart_munitions: 1990, stealth: 1981, globalisation: 1985, global_finance: 1986,
  automation: 1970, automation_g: 1975, special_operations: 1974, rapid_deployment: 1980, consumer_markets: 1955, modern_logistics: 1974, combined_arms: 1973,
};
