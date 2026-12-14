/** Platform modernization: national upgrade tracks for machines (tanks, guns, aircraft, warships and
 *  orbital craft). Like the tank, ship and plane designers of grand strategy games, but simplified for a
 *  phone: each track is a short ladder of refits bought once for the whole nation, opened by research and
 *  paid for in gold and the strategic resource the machines run on. A refit helps every machine of its
 *  class, new or old, so it rewards a nation that keeps its arsenal current. No imports: rules.js
 *  consumers read this table directly.
 *
 *  Effects (all percentages):
 *  - atkPct / defPct: the class's attack or defence.
 *  - vsPct: { role: pct } extra strength against that share of the enemy force (by role).
 *  - roughIgnore: the class keeps its full strength on broken ground.
 *  - phasePct: { stage: pct } extra strength in that battle stage.
 *  - airCap: raises the ceiling of air superiority (percentage points).
 *  - casPct: extra close air support when your side owns the sky.
 *  - airDefIgnorePct: shrinks enemy air defence against your aircraft.
 *  - fleetAirDefPct: the fleet's own air defence (shrinks enemy air superiority at sea).
 *  - subPct / screenVsSubPct / carrierPct / standoffPct: fleet-role strength at sea.
 *  - shoreBombardPct: extra land attack from ships off the coast.
 *  - orbitalCap: raises the ceiling of orbital supremacy; orbitalPower: flat orbital presence;
 *    orbitalPowerPct: orbital presence of your craft.
 */
export const MODERNIZATION_CLASSES = {
  armor: { id: 'armor', name: 'Armour', icon: '⛟', branch: 'army', text: 'Tanks and armoured vehicles.' },
  artillery: { id: 'artillery', name: 'Artillery', icon: '✸', branch: 'army', text: 'Guns, howitzers and rocket batteries.' },
  air: { id: 'air', name: 'Air Power', icon: '✈', branch: 'air', text: 'Fighters, bombers, drones and attack helicopters.' },
  naval: { id: 'naval', name: 'Warships', icon: '⚓', branch: 'fleet', text: 'Surface ships, submarines and carriers.' },
  orbital: { id: 'orbital', name: 'Orbital', icon: '☄', branch: 'air', text: 'Satellites, orbital craft and the high ground above the battle.' },
};

const M = (cls, step, id, name, requires, cost, effects, text) => ({ id, cls, step, name, requires, cost, effects, text });

export const MODERNIZATIONS = [
  // Armour: from radio-equipped tank platoons to hover drives.
  M('armor', 1, 'armor_radio', 'Radio-Equipped Tanks', 'electronics', { gold: 220, iron: 4 }, { atkPct: 8, phasePct: { maneuver: 8 } }, 'Every tank carries a radio, so platoons move and strike together. +8% armour attack, +8% more in the maneuver and exploitation phases.'),
  M('armor', 2, 'armor_sloped', 'Sloped Welded Armour', 'mechanized_warfare', { gold: 320, iron: 6 }, { defPct: 12, vsPct: { at: 10 } }, 'Welded, sloped plates deflect shot. +12% armour defence, +10% against anti-tank troops.'),
  M('armor', 3, 'armor_composite', 'Composite Armour', 'composite_armour', { gold: 460, iron: 6, oil: 3 }, { defPct: 15, vsPct: { at: 20 } }, 'Layered ceramic armour defeats shaped charges. +15% armour defence, +20% against anti-tank troops.'),
  M('armor', 4, 'armor_aps', 'Active Protection Systems', 'smart_munitions', { gold: 560, oil: 4 }, { atkPct: 10, vsPct: { gunship: 25, at: 10 } }, 'Radar-guided interceptors shoot down incoming missiles. +10% armour attack, +25% against attack helicopters, +10% against anti-tank troops.'),
  M('armor', 5, 'armor_hover', 'Hover Drive Retrofit', 'hover_vehicles', { gold: 720, helium3: 2 }, { atkPct: 12, roughIgnore: true }, 'Repulsor drives carry tanks over forest, swamp and mountain. +12% armour attack and no penalty on broken ground.'),

  // Artillery: from rifled barrels to guided shells.
  M('artillery', 1, 'art_rifled', 'Rifled Barrels', 'rifled_artillery', { gold: 180, iron: 3 }, { atkPct: 10 }, 'Rifled, breech-loading guns reach further and hit harder. +10% artillery attack.'),
  M('artillery', 2, 'art_fdc', 'Fire Direction Centres', 'telegraph', { gold: 240, coal: 2 }, { phasePct: { opening: 15 } }, 'Telephone lines and plotting tables mass the fire of every battery. +15% artillery strength in the opening barrage.'),
  M('artillery', 3, 'art_selfpropelled', 'Self-Propelled Chassis', 'mobile_warfare', { gold: 380, oil: 3 }, { defPct: 12, roughIgnore: true }, 'Guns on tracks shoot and move before the enemy answers. +12% artillery defence and no penalty on broken ground.'),
  M('artillery', 4, 'art_counterbattery', 'Counter-Battery Radar', 'radar', { gold: 420, oil: 2 }, { vsPct: { art: 25, siege: 15 } }, 'Radar tracks incoming shells back to their guns. +25% against enemy artillery, +15% against siege guns.'),
  M('artillery', 5, 'art_guided', 'Guided Shells', 'precision_munitions', { gold: 520, oil: 3 }, { atkPct: 15 }, 'Satellite-guided rounds land within metres. +15% artillery attack.'),

  // Air power: Mark's ruling: air superiority may reach 40% with the right technology and improvements.
  M('air', 1, 'air_droptanks', 'Drop Tanks & Radios', 'aviation', { gold: 200, oil: 2 }, { atkPct: 10, defPct: 10 }, 'Longer patrols and squadron radios. +10% to every air wing.'),
  M('air', 2, 'air_gci', 'Ground-Controlled Interception', 'radar', { gold: 360, oil: 3 }, { airCap: 5 }, 'Radar stations steer fighters onto raiders. Air superiority ceiling +5%.'),
  M('air', 3, 'air_cas', 'Forward Air Controllers', 'precision_munitions', { gold: 420, oil: 3 }, { casPct: 8 }, 'Controllers on the ground call strikes onto the enemy line. +8% close air support when your side owns the sky.'),
  M('air', 4, 'air_awacs', 'AWACS & Datalinks', 'computers', { gold: 520, oil: 4 }, { airCap: 5 }, 'Airborne radar and datalinks share one picture of the sky. Air superiority ceiling +5%.'),
  M('air', 5, 'air_stealth', 'Stealth Coatings', 'stealth', { gold: 640, oil: 4 }, { airDefIgnorePct: 35, atkPct: 8 }, 'Radar-absorbent skins hide wings from air defence. Enemy air defence −35% against your aircraft, +8% to every air wing.'),

  // Warships: each era of naval warfare brings its own capability.
  M('naval', 1, 'naval_firecontrol', 'Director Fire Control', 'dreadnoughts', { gold: 260, coal: 3 }, { atkPct: 10, standoffPct: 8 }, 'Rangefinders and fire-control tables aim a whole broadside. +10% warship attack, +8% for battleships and cruisers.'),
  M('naval', 2, 'naval_sonar', 'Sonar & Depth Charges', 'submarines', { gold: 300, iron: 4 }, { screenVsSubPct: 25 }, 'Escorts hear and hunt submarines. Destroyers and frigates +25% against submarines.'),
  M('naval', 3, 'naval_radar', 'Radar Gunnery & Flak', 'radar', { gold: 380, oil: 3 }, { defPct: 10, fleetAirDefPct: 30 }, 'Radar-laid guns and proximity-fused flak. +10% warship defence; enemy air superiority over the fleet is cut by 30%.'),
  M('naval', 4, 'naval_airwing', 'Carrier Air Wings', 'carrier_groups', { gold: 460, oil: 4 }, { carrierPct: 20, casPct: 5 }, 'Integrated carrier air groups strike far beyond the gun line. Carriers +20%; +5% close air support from the sea.'),
  M('naval', 5, 'naval_vls', 'Vertical-Launch Missiles', 'guided_missiles', { gold: 520, oil: 4 }, { standoffPct: 15, shoreBombardPct: 10 }, 'Missile cells strike ships and shore targets over the horizon. Battleships and cruisers +15%; shore bombardment +10%.'),
  M('naval', 6, 'naval_nuclear', 'Nuclear Propulsion', 'nuclear_navy', { gold: 600, uranium: 2 }, { subPct: 20, carrierPct: 10 }, 'Reactors give submarines and carriers unlimited endurance. Submarines +20%, carriers +10%.'),
  M('naval', 7, 'naval_aegis', 'Aegis Combat System', 'smart_munitions', { gold: 640, oil: 4 }, { defPct: 12, fleetAirDefPct: 40 }, 'Phased-array radar defends the whole fleet. +12% warship defence; enemy air superiority over the fleet is cut by 40%.'),

  // Orbital: the high ground above the battle, a second sky above the air war.
  M('orbital', 1, 'orb_satellites', 'Reconnaissance Satellites', 'satellite_recon', { gold: 420, oil: 2 }, { orbitalPower: 40 }, 'Spy satellites watch every road and port. Adds orbital presence, so a modern nation can contest the high ground before it has warships in orbit.'),
  M('orbital', 2, 'orb_gps', 'Navigation & Targeting Constellation', 'precision_munitions', { gold: 480, oil: 2 }, { orbitalPower: 40, orbitalCap: 3 }, 'A satellite constellation guides every unit and shell. More orbital presence; orbital supremacy ceiling +3%.'),
  M('orbital', 3, 'orb_kinetic', 'Kinetic Strike Targeting', 'orbital_bombardment', { gold: 640, helium3: 2 }, { orbitalCap: 4 }, 'Orbital craft drop tungsten rods on command. Orbital supremacy ceiling +4%.'),
  M('orbital', 4, 'orb_shields', 'Shielded Orbital Hulls', 'energy_shields', { gold: 700, helium3: 2 }, { orbitalPowerPct: 20 }, 'Energy shields keep orbital craft fighting. Orbital presence +20%.'),
  M('orbital', 5, 'orb_logistics', 'Orbital Command Network', 'orbital_logistics', { gold: 760, helium3: 3 }, { orbitalCap: 3, orbitalPower: 60 }, 'A command network ties every orbital asset to the ground war. More orbital presence; orbital supremacy ceiling +3%.'),
];
export const MODERNIZATION_BY_ID = Object.fromEntries(MODERNIZATIONS.map(m => [m.id, m]));

/** Air superiority ceilings (percentage points). Base 25, up to 40 with radar interception, AWACS and
 *  an airfield network (an improvement: 3+ airfields or launch complexes). */
export const AIR_SUPERIORITY = { base: 25, max: 40, airfieldNetwork: { count: 3, cap: 5 } };
/** Orbital supremacy: a second sky above the air war. Base ceiling 10, up to 20. */
export const ORBITAL_SUPREMACY = { base: 10, max: 20 };
