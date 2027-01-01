/**
 * Honor of Empires — Build 2.3 Full 23-Culture × 8-Era Cultural Unique Units (184 Uniques)
 * + Era Identity Mottos.
 * Every culture has a signature land, naval, air, or sci-fi unique unit in EVERY era,
 * giving every nation and playthrough a distinct Rome: Total War–style identity from 4500 BC to 2400 AD.
 */

export const ERA_MOTTOS = {
  ancient:     'Age of Beginnings',
  bronze:      'Age of Heroes & Chariots',
  iron:        'Age of Great Armies & Legions',
  medieval:    'Age of Faith, Castles & Crowns',
  renaissance: 'Age of Gunpowder & Line Armies',
  industrial:  'Age of Steel, Trenches & Dreadnoughts',
  modern:      'Age of Signals, Stealth & Missiles',
  future:      'Age of Orbit, Walkers & Beyond',
};

const CU = (replaces, name, attackPct = 14, defensePct = 10, extra = {}) => ({
  replaces,
  name,
  attackPct,
  defensePct,
  cultural: true,
  ...extra,
});

/**
 * 23 cultural identities, with era-specific and additional national equipment variants.
 * Keyed by cultureId -> array of era entries (Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern, Future).
 */
export const CULTURAL_UNIQUES = {
  nile: [
    CU('warriors', 'Nile Reed-Guard', 12, 14),
    CU('chariots', 'Pharaoh’s Solar Chariots', 18, 10),
    CU('medjay_archers', 'Medjay Royal Archers', 16, 14),
    CU('mamluk_cav', 'Cairo Royal Mamluks', 18, 12),
    CU('musketeers', 'Nile Nizami Foot', 14, 14),
    CU('rifle_division', 'Delta Camel-Rifle Corps', 14, 16),
    CU('main_battle_tank', 'Ramses Armored Division', 16, 14),
    CU('hover_tank', 'Heliopolis Solar-Hover Tank', 18, 16),
  ],
  mesopotamian: [
    CU('spearmen', 'Sumerian Phalanx-Spears', 10, 16),
    CU('heavy_chariots', 'Assyrian Iron-Rim Chariots', 18, 12),
    CU('battering_ram', 'Babylonian Siege-Engine Corps', 14, 10, { siegeBonusPct: 25 }),
    CU('cataphracts', 'Baghdad Heavy Cataphracts', 16, 16),
    CU('cannon', 'Euphrates Grand Bombards', 18, 8, { siegeBonusPct: 25 }),
    CU('artillery_corps', 'Mesopotamian Howitzer Corps', 18, 10),
    CU('sp_artillery', 'Tigris Rocket-Artillery Brigade', 18, 12),
    CU('plasma_artillery', 'Ziggurat Plasma Battery', 20, 12),
  ],
  levantine: [
    CU('slingers', 'Canaanite Hill Slingers', 14, 12),
    CU('bireme', 'Phoenician Bireme Fleet', 18, 14),
    CU('quinquereme', 'Carthaginian Quinqueremes', 18, 16),
    CU('crossbowmen', 'Levantine Citadel Crossbows', 12, 18),
    CU('frigate', 'Cedar-Hull Corsair Frigate', 18, 12),
    CU('submarine', 'Mediterranean Raider Sub', 18, 12),
    CU('stealth_fighter', 'Levant Mirage-Stealth Wing', 18, 14),
    CU('starfighter_wing', 'Phoenicia Void-Corsair Wing', 20, 14),
  ],
  anatolian: [
    CU('warriors', 'Anatolian Highland Axemen', 14, 12),
    CU('chariots', 'Hittite Three-Man Chariots', 18, 14),
    CU('cataphracts', 'Pontic Scythed Cataphracts', 18, 12),
    CU('knights', 'Byzantine Kataphraktoi', 16, 16),
    CU('janissary_corps', 'Imperial Janissary Guard', 20, 16),
    CU('trench_infantry', 'Gallipoli Fortress Division', 12, 22),
    CU('combat_ucav', 'Anatolian Bayraktar Drone Wing', 20, 14),
    CU('assault_walker', 'Bosphorus Titan Walker', 18, 18),
  ],
  aegean: [
    CU('spearmen', 'Mycenaean Bronze-Spears', 12, 16),
    CU('hoplites', 'Spartan & Athenian Hoplites', 14, 22),
    CU('companion_cav', 'Macedonian Companions', 20, 12),
    CU('dromon', 'Byzantine Greek-Fire Dromon', 22, 12),
    CU('light_jaegers', 'Aegean Klepht Sharpshooters', 16, 14),
    CU('alpine_jagers', 'Evzone Mountain Division', 14, 20),
    CU('aegis_destroyer', 'Aegean Guided Frigate', 16, 18),
    CU('powered_armour', 'Aegis Orbital Hoplites', 16, 22),
  ],
  italic: [
    CU('warriors', 'Latin Tribal Hastati', 14, 12),
    CU('spearmen', 'Samnite Shield-Spearmen', 12, 16),
    CU('legionaries', 'Roman Imperial Legionaries', 18, 18),
    CU('genoese_crossbows', 'Genoese Pavise Crossbows', 14, 20),
    CU('tercio_pikemen', 'Italian Condottieri Pike', 16, 16),
    CU('alpine_jagers', 'Bersaglieri & Alpini Corps', 16, 18),
    CU('main_battle_tank', 'Ariete Armored Brigade', 16, 14),
    CU('heavy_exo_guard', 'Centurion Exo-Legion', 18, 20),
  ],
  iberian: [
    CU('javelinmen', 'Iberian Caetrati Skirmishers', 16, 10),
    CU('swordsmen', 'Falcata Shock Swordsmen', 18, 10),
    CU('balearic_slingers', 'Balearic Veteran Slingers', 18, 12),
    CU('knights', 'Reconquista Order Knights', 18, 14),
    CU('tercio_pikemen', 'Spanish Imperial Tercios', 16, 22),
    CU('rifle_division', 'Iberian Cazadores', 14, 14),
    CU('amphib_assault_ship', 'Iberian Expeditionary Carrier', 16, 16),
    CU('void_dreadnought', 'Armada Void-Galleon', 18, 18),
  ],
  berber: [
    CU('camel_scouts', 'Sahara Camel Outriders', 14, 12),
    CU('camel_lancers_b', 'Garamantian Desert Lancers', 16, 12),
    CU('numidian_cav', 'Numidian Javelin Cavalry', 20, 12),
    CU('camel_archers_m', 'Almoravid Desert Riders', 18, 14),
    CU('privateer_sqn', 'Barbary Xebec Squadron', 20, 12),
    CU('colonial_tirailleurs', 'Atlas Desert Rifle Corps', 16, 16),
    CU('light_recon_veh', 'Sahara Fast-Strike Recon', 18, 14),
    CU('grav_lancers', 'Dune Grav-Lancers', 20, 14),
  ],
  celtic: [
    CU('stone_axe_raiders', 'Woad Ambush Raiders', 16, 10),
    CU('chariots', 'Briton War Chariots', 18, 12),
    CU('celtic_berserkers', 'Gallic Oathsworn Warriors', 20, 12),
    CU('longbowmen', 'Welsh & English Longbowmen', 20, 14),
    CU('flintlock_line', 'Royal Redcoat Line Infantry', 18, 18),
    CU('fighter_wing', 'Atlantic Interceptor Wing', 18, 14),
    CU('sas_tier1', 'SAS Special Air Service', 22, 16),
    CU('odst_troopers', 'Albion Orbital Drop Guard', 18, 18),
  ],
  germanic: [
    CU('warriors', 'Germanic Forest Warband', 16, 10),
    CU('bronze_shield_guard', 'Nordic Shield-Wall', 12, 18),
    CU('swordsmen', 'Teutonic Iron-Blades', 16, 14),
    CU('teutonic_knights', 'Teutonic Order Knights', 20, 16),
    CU('zweihanders', 'Imperial Landsknechts', 20, 14),
    CU('heavy_tank_bn', 'Central European Heavy Tank Formation', 18, 15),
    CU('stealth_tank', 'Leopard Composite MBT', 20, 18),
    CU('titan_walker', 'Valkyrie Heavy Titan Walker', 22, 18),
  ],
  balkan: [
    CU('hill_tribesmen', 'Thracian Highland Foot', 14, 14),
    CU('peltasts', 'Thracian Rhomphaia Peltasts', 16, 12),
    CU('falxmen', 'Dacian Falxmen', 22, 10),
    CU('huscarls', 'Varangian & Balkan Guard', 16, 16),
    CU('winged_hussars', 'Balkan & Polish Winged Hussars', 22, 14),
    CU('stormtroopers', 'Carpathian Shock Troops', 18, 14),
    CU('anti_tank_battalion', 'Balkan Mountain AT Brigade', 16, 20),
    CU('cyber_shock_troops', 'Danube Cyber-Shock Corps', 18, 16),
  ],
  steppe: [
    CU('steppe_outriders', 'Kurgan Steppe Outriders', 18, 10),
    CU('chariot_archers', 'Scythian Bow-Chariots', 18, 10),
    CU('horse_archers', 'Sarmatian & Hun Horse Archers', 20, 12),
    CU('steppe_heavy_ha', 'Mongol Keshig Imperial Guard', 22, 16),
    CU('light_hussars', 'Cossack Steppe Cavalry', 18, 14),
    CU('rocket_artillery_i', 'Steppe Guards Rocket Corps', 22, 10),
    CU('mech_infantry', 'Steppe Guards Mechanized', 16, 16),
    CU('grav_lancers', 'Khanate Grav-Horde Lancers', 22, 14),
  ],
  iranian: [
    CU('archers', 'Elamite Mountain Archers', 14, 12),
    CU('composite_archers', 'Median Composite Bowmen', 16, 12),
    CU('immortals', 'Achaemenid Ten Thousand Immortals', 18, 18),
    CU('cataphracts', 'Sassanid Savaran Cataphracts', 20, 16),
    CU('dragoons', 'Safavid Qizilbash Horse', 18, 14),
    CU('cavalry_division', 'Persian Royal Cossack Brigade', 16, 14),
    CU('cruise_missile_bat', 'Zagros Ballistic Missile Corps', 22, 12),
    CU('orbital_rail_bat', 'Persepolis Orbital Rail-Battery', 22, 14),
  ],
  indic: [
    CU('warriors', 'Indus River Spearmen', 12, 14),
    CU('heavy_chariots', 'Vedic Royal War Chariots', 16, 14),
    CU('armoured_elephants', 'Mauryan Armored War Elephants', 22, 18),
    CU('knights', 'Rajput Heavy Cavalry', 18, 14),
    CU('congreve_rockets', 'Mysorean Iron-Case Rockets', 22, 10),
    CU('gurkha_rifles', 'Gurkha Elite Rifle Brigade', 22, 18),
    CU('main_battle_tank', 'Arjun Heavy Armored Corps', 16, 18),
    CU('hover_tank', 'Vajra Repulsor Division', 18, 18),
  ],
  sinitic: [
    CU('archers', 'Yellow River Bamboo Archers', 12, 14),
    CU('chariots', 'Shang Bronze War Chariots', 16, 14),
    CU('crossbowmen', 'Han Repeating Crossbowmen', 18, 14),
    CU('war_junk', 'Song & Ming Treasure War-Junk', 18, 18),
    CU('fire_lancers', 'Ming Dragon Fire-Lancers', 18, 14),
    CU('trench_infantry', 'Great Wall Rifle Corps', 14, 20),
    CU('stealth_fighter', 'Dragon-Delta Stealth Wing', 20, 16),
    CU('carrier_dreadnought', 'Celestial Dragon Dreadnought', 20, 18),
  ],
  east_asian: [
    CU('hunter_trackers', 'Jomon Forest Bowmen', 14, 12),
    CU('bronze_axemen', 'Yayoi Bronze Halberdiers', 14, 14),
    CU('swordsmen', 'Kofun Lamellar Swordsmen', 16, 14),
    CU('dismounted_knights', 'Samurai Bushido Retainers', 22, 16),
    CU('turtle_ship', 'Geobukseon Iron Turtle Ship', 18, 22),
    CU('fighter_wing', 'East Asian Carrier Fighter Wing', 10, 8),
    CU('aegis_destroyer', 'Kongo Aegis Destroyer', 18, 18),
    CU('siege_mech', 'Ronin Assault Mech', 22, 16),
  ],
  austronesian: [
    CU('dugout_raiders', 'Outrigger War-Canoes', 16, 12),
    CU('sea_peoples_raiders', 'Archipelago Coastal Raiders', 16, 12),
    CU('liburnian', 'Srivijaya Fast War-Prahus', 18, 14),
    CU('war_junk', 'Majapahit Cetbang Jong', 18, 16),
    CU('royal_marines_r', 'Kris Naval Boarding Marines', 18, 14),
    CU('marine_division_i', 'Island-Hopping Marine Corps', 18, 16),
    CU('littoral_ship', 'Archipelago Stealth Frigate', 18, 16),
    CU('cloaked_sub_cruiser', 'Pacific Cloaked Sub-Cruiser', 20, 16),
  ],
  bantu: [
    CU('warriors', 'Savanna Shield-Warriors', 14, 14),
    CU('bronze_skirmishers', 'Nubian & Bantu Javelinmen', 16, 12),
    CU('iron_auxiliaries', 'Iron-Spear Impis', 18, 14),
    CU('sergeant_horse', 'Sahel Mandekalu Cavalry', 18, 14),
    CU('highland_regiment', 'Zulu Impi Shock Regiment', 22, 14),
    CU('colonial_tirailleurs', 'Askari Veteran Rifles', 16, 18),
    CU('air_assault_inf', 'Savanna Rapid-Strike Brigade', 18, 16),
    CU('exo_scouts', 'Kilimanjaro Exo-Striders', 20, 16),
  ],
  mesoamerican: [
    CU('obsidian_warriors', 'Obsidian Macuahuitl Guard', 18, 10),
    CU('blowgun_ambushers', 'Jungle Dart Skirmishers', 16, 12),
    CU('celtic_berserkers', 'Aztec Jaguar & Eagle Warriors', 22, 14),
    CU('mountain_clansmen', 'Highland Obsidian Veterans', 18, 14),
    CU('colonial_militia', 'Sierra Guerrilla Rangers', 18, 16),
    CU('alpine_jagers', 'Cordillera Shock Infantry', 16, 18),
    CU('special_forces', 'Jungle Tier-1 Commandos', 20, 16),
    CU('neural_commandos', 'Quetzal Neural Commandos', 20, 18),
  ],
  andean: [
    CU('slingers', 'Andean High-Pass Slingers', 14, 16),
    CU('mountain_slingers', 'Chavin Terrace Sling-Guard', 14, 18),
    CU('hastati', 'Incan Bolas & Bronze-Mace Foot', 16, 16),
    CU('castle_garrison', 'Machu Mountain Wardens', 14, 22),
    CU('light_jaegers', 'Andean Mountain Rifles', 16, 18),
    CU('alpine_jagers', 'Condor Alpine Division', 18, 22),
    CU('mountain_commando', 'Andes High-Altitude Brigade', 18, 22),
    CU('heavy_exo_guard', 'Inti Orbital Mountain Guard', 18, 22),
  ],
  american: [
    CU('hunter_trackers', 'Woodland Pathfinder Scouts', 16, 14),
    CU('composite_archers', 'Plains Sinew-Bow Archers', 16, 14),
    CU('horse_archers', 'Comanche & Plains Raiders', 20, 12),
    CU('forest_rangers_m', 'Mohawk Woodland Ambushers', 18, 16),
    CU('colonial_militia', 'Continental Minuteman Rifles', 16, 18),
    CU('fleet_carrier_i', 'Continental Fleet Carrier Group', 20, 18),
    CU('supercarrier', 'Nimitz Nuclear Supercarrier', 22, 20),
    CU('stealth_starfighter', 'Aegis Stealth Starfighter Wing', 22, 18),
  ],
  arctic: [
    CU('warriors', 'Tundra Bone-Spear Hunters', 14, 14),
    CU('dugout_raiders', 'Kayak Ice-Raiders', 16, 12),
    CU('longship', 'Nordic Dragon Longships', 20, 14),
    CU('huscarls', 'Boreal Axe-Huscarls', 18, 16),
    CU('light_jaegers', 'Arctic Ski-Jaegers', 18, 18),
    CU('sniper_detachment', 'White-Death Winter Snipers', 24, 18),
    CU('nuclear_sub', 'Arctic Ice-Breaker Sub', 20, 18),
    CU('nano_shield_unit', 'Aurora Phase-Shield Corps', 16, 24),
  ],
  oceanian: [
    CU('raft_transports', 'Polynesian Double-Hull Canoes', 16, 14),
    CU('celestial_navigators', 'Wayfinder Star-Vessels', 16, 16),
    CU('sea_peoples_raiders', 'Maori Taiaha Shock Warriors', 18, 14),
    CU('galley_fuste', 'Coral-Sea War Catamarans', 18, 14),
    CU('sloop_of_war', 'South-Seas Fast Corvette', 18, 14),
    CU('marine_division_i', 'ANZAC Assault Division', 20, 18),
    CU('amphib_assault_ship', 'Pacific Expeditionary Fleet', 18, 16),
    CU('plasma_corvette', 'Oceania Hydro-Plasma Corvette', 20, 18),
  ],
};

/** Resolve the canonical cultureId for a civilization (including player homeland/people fallback). */
export function resolveCultureId(state, civId) {
  const civ = state?.civilizations?.[civId];
  if (!civ) return 'italic';
  let cid = civ.cultureId;
  if (!cid || cid === 'player' || !CULTURAL_UNIQUES[cid]) {
    const cap = civ.capitalId ? state.territories?.[civ.capitalId] : null;
    cid = (cap?.cultureId && CULTURAL_UNIQUES[cap.cultureId]) ? cap.cultureId : null;
  }
  if (!cid || !CULTURAL_UNIQUES[cid]) {
    const pMap = {
      'Woodland People': 'celtic',
      'Mountain People': 'andean',
      'Plains People': 'steppe',
      'Coastal People': 'aegean',
      'Desert People': 'nile',
      'Arctic People': 'arctic',
    };
    cid = pMap[civ.people] || 'italic';
  }
  return cid;
}

/** Resolve the Cultural Unique Unit for a civilization and base unitId, if unlocked. */
export function culturalUniqueFor(state, civId, unitId) {
  const civ = state?.civilizations?.[civId];
  if (!civ) return null;
  // a real state of 1871 or 2026 fields its own army, not "Steppe Guards" of its founding culture
  if (civ.historicalRealmId && state.realEconomy?.year >= 1800) return null;
  const list = CULTURAL_UNIQUES[resolveCultureId(state, civId)];
  if (!list) return null;
  return list.find(u => u.replaces === unitId) || null;
}

/** Return Cultural Unique Unit(s) for a civ whose replaced base unit is unlocked by techId. */
export function culturalUniquesForTech(state, civId, techId, unitById) {
  if (!state || !civId || !techId || !unitById) return [];
  const list = CULTURAL_UNIQUES[resolveCultureId(state, civId)] || [];
  return list.filter(cu => unitById[cu.replaces]?.requires === techId);
}

/** Historical model identities use actual roster nation IDs, not ethnicity or broad geography.
 * Late-war models require their own base technology and the additional listed historical gate.
 * Cost premiums preserve a reason to use ordinary equipment from earlier generations. */
const N=(id,name,a,d,costPct=0,gate=null)=>CU(id,name,a,d,{costPct,gate,national:true});
export const NATIONAL_EQUIPMENT={
 nat_industrial_162:[N('armored_division','Panzer IV Armored Division',14,10,8,'mechanized_warfare'),N('heavy_tank_bn','Tiger Heavy Tank Formation',18,15,18,'total_war'),N('fighter_wing','Bf 109 Fighter Wing',14,12,7,'mechanized_warfare'),N('tactical_dive_bomber','Ju 87 Stuka Wing',18,4,6,'mechanized_warfare'),N('battleship','Bismarck-class Battleship',12,14,15,'total_war')],
 nat_industrial_151:[N('armored_division','T-34 Armored Division',12,14,6,'mechanized_warfare'),N('heavy_tank_bn','IS-2 Heavy Tank Formation',14,16,14,'total_war'),N('fighter_wing','Yak Fighter Wing',12,10,5,'mechanized_warfare'),N('rocket_artillery_i','Katyusha Guards Rocket Formation',20,8,10,'total_war')],
 nat_industrial_171:[N('fighter_wing','A6M Zero Fighter Wing',18,6,6,'mechanized_warfare'),N('battleship','Yamato-class Battleship',16,12,18,'total_war'),N('fleet_carrier_i','Akagi Carrier Group',12,14,12,'mechanized_warfare')],
 nat_industrial_161:[N('armored_division','M4 Sherman Armored Division',10,14,6,'mechanized_warfare'),N('fighter_wing','P-51 Mustang Fighter Wing',14,12,8,'total_war'),N('heavy_bomber_i','B-17 Flying Fortress Wing',16,10,12,'total_war'),N('battleship','Iowa-class Battleship',14,12,16,'total_war'),N('fleet_carrier_i','Essex Fleet Carrier Group',16,14,12,'total_war')],
 nat_industrial_152:[N('fighter_wing','Spitfire Interceptor Wing',18,14,9,'mechanized_warfare'),N('heavy_bomber_i','Lancaster Bomber Wing',16,8,12,'total_war'),N('heavy_tank_bn','Churchill Heavy Tank Formation',8,18,12,'total_war')],
 nat_industrial_176:[N('heavy_tank_bn','Char B1 Heavy Tank Formation',10,16,12,'total_war'),N('fighter_wing','Dewoitine Fighter Wing',12,10,6,'mechanized_warfare')],
 nat_industrial_156:[N('fighter_wing','Macchi Fighter Wing',12,10,5,'mechanized_warfare'),N('battleship','Littorio-class Battleship',12,12,12,'total_war')],
 nat_modern_181:[N('main_battle_tank','T-90 Armored Division',12,16,10),N('interceptor_jet','MiG Interceptor Wing',16,10,8),N('multirole_jet','Sukhoi Multirole Wing',14,12,10)],
 nat_modern_191:[N('main_battle_tank','M1 Abrams Armored Division',15,14,14),N('stealth_fighter','F-35 Multirole Wing',14,14,16),N('stealth_bomber','B-2 Strategic Bomber Wing',18,8,20),N('supercarrier','Nimitz Carrier Group',16,16,16)],
 nat_modern_192:[N('main_battle_tank','Leopard 2 Armored Division',14,16,14),N('multirole_jet','Eurofighter Typhoon Wing',14,12,10)],
 nat_modern_182:[N('main_battle_tank','Challenger Armored Division',10,18,12),N('aegis_destroyer','Type 45 Air-Defense Destroyer',8,18,12)],
 nat_modern_201:[N('aegis_destroyer','Kongo-class Guided Destroyer',12,16,12),N('main_battle_tank','Type 10 Armored Division',12,12,10)],
 nat_modern_193:[N('main_battle_tank','Type 99 Armored Division',12,14,9),N('stealth_fighter','J-20 Fighter Wing',14,12,12)],
 nat_modern_206:[N('main_battle_tank','Leclerc Armored Division',14,12,12),N('multirole_jet','Rafale Multirole Wing',14,14,10)]
};
export function nationalEquipmentFor(state,civId,unitId,form=null){
 const civ=state?.civilizations?.[civId],active=state?.nationTransformations?.[civId]?.current;
 const list=form?(NATIONAL_EQUIPMENT[form.id]||NATIONAL_EQUIPMENT[String(form.rosterId||'').toLowerCase()]||[]):active&&active!=='ai_empire'?(NATIONAL_EQUIPMENT[active]||[]):(NATIONAL_EQUIPMENT[civ?.nationId]||NATIONAL_EQUIPMENT[String(civ?.rosterId||'').toLowerCase()]||[]);
 return list.find(u=>u.replaces===unitId&&(!u.gate||state.research?.[civId]?.known?.includes(u.gate)))||null;
}
