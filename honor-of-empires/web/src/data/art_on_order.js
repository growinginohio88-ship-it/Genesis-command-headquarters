/**
 * Pictures that are painted right now (work order ART-WO-033). Until a file arrives the game shows a finished painting of
 * something close. To put a delivered picture in, add the file and delete its line here: every resolver in ui/art.js then
 * uses the thing's own name. The list must be empty before a release build (tests/art_on_order.test.mjs says what is left).
 */
const tech = name => `tech/icons/future/HOE_ICON_TECH_${name}_01.webp`;
export const ART_ON_ORDER = Object.freeze({
  buildings: Object.freeze({
    dropship_yard: 'buildings/airfield.webp', planetary_defense_net: 'buildings/radar_station.webp', orbital_tether_port: 'buildings/launch_pad.webp',
    colony_ministry: 'buildings/embassy.webp', containment_vault: 'buildings/breeder_reactor.webp',
  }),
  techs: Object.freeze({
    jump_packs: tech('POWERED_ARMOUR_2'), drop_doctrine: tech('ORBITAL_LOGISTICS_2'), drop_denial: tech('PLANETARY_SHIELD_2'), global_lift: tech('ORBITAL_LOGISTICS_3'),
    void_boarding: tech('VOID_DREADNOUGHTS_2'), shield_breaking: tech('ENERGY_SHIELDS_3'), colony_charters: tech('TERRAFORMING_2'), earth_accord: tech('PLANETARY_GOVERNANCE_2'),
  }),
  cards: Object.freeze({
    dropship_assault: 'cards/units/med_pod_dropship.webp', dropship_heavy: 'cards/units/orbital_gunship.webp', jump_troopers: 'cards/units/odst_troopers.webp',
    void_marines: 'cards/units/heavy_exo_guard.webp', desert_raiders: 'cards/units/exo_scouts.webp', oath_guard: 'cards/units/nano_shield_unit.webp',
    synth_hunters: 'cards/units/neural_commandos.webp', shield_breaker: 'cards/units/orbital_rail_bat.webp', colony_militia: 'cards/units/plasma_infantry.webp',
    boarding_frigate: 'cards/ships/plasma_corvette.webp',
    schiltron: 'cards/units/pikemen.webp', gallowglass: 'cards/units/huscarls.webp', hobelar: 'cards/units/sergeant_horse.webp', welsh_longbow: 'cards/units/longbowmen.webp',
    kern: 'cards/units/javelinmen.webp', knight_banneret: 'cards/units/gothic_knights.webp', war_wolf: 'cards/units/trebuchet.webp', birlinn: 'cards/ships/longship.webp',
  }),
  // the Frontier pages: delivered as space/<name>.webp
  space: Object.freeze(Object.fromEntries(Object.entries({
    frontier_overseas: 'events/tree_navigator_landfall', frontier_space_command: 'events/tree_neutral_station_meeting', frontier_destinations: 'events/rte_expedition_authorized', frontier_megaprojects: 'events/rte_force_mobilized',
    world_orbit: 'events/evt_orbital_dividend', world_mercury: 'events/tree_slab_found', world_venus: 'events/tree_warp_retaliation', world_outer_moons: 'events/tree_quarantine_sample', world_triton: 'events/rte_civilization_in_exile', world_proxima: 'events/tree_red_sands_storm',
    world_barnard: 'events/tree_silent_relay_relay', world_tau_ceti: 'events/tree_warp_visitors', world_trappist: 'events/tree_slab_signal', world_kepler: 'events/rte_homeland_restored',
    world_orbit_city: 'events/tree_neutral_station_dispute', world_moon_city: 'events/tree_h_moonrace_outcome', world_mars_city: 'events/tree_red_sands_compact', world_venus_city: 'events/tree_grid_online', world_belt_city: 'events/tree_belt_charter_routes', world_outer_city: 'events/tree_quarantine_archive',
    mega_generation_ark: 'cinematics/wo026/cin-019-generation-ark', mega_deep_space_relay: 'events/evt_future_quantum_mesh', mega_restoration_grid: 'events/rte_landing_site_chosen',
    colony_sail: 'events/tree_navigator_rival', colony_steam: 'events/tree_greatwar_neutral', colony_modern: 'events/rte_beachhead_secured',
  }).map(([id, file]) => [id, file + '.webp']))),
  // scenes of the War for the Isles: delivered as events/isles_<id>.webp
  scenes: Object.freeze(Object.fromEntries(Object.entries({
    falkirk: 'fr_rival_flags', guardians: 'tree_h_wintercouncil_outcome', roslin: 'fr_hunting_accident', robroyston: 'fr_runaway_queen', greyfriars: 'fr_killed_preacher', sands: 'tree_successor_death',
    bruce_ireland: 'tree_h_ash_start', arbroath: 'cf_bohemia_start', caerlaverock: 'evt_grand_tournament', prince: 'tree_h_tournament_outcome', warwolf: 'tree_h2_siege_engineer_outcome', prisoner: 'chain_spy_trial',
    sands_e: 'tree_successor_death', bannockburn: 'evt_wartime_hero', famine: 'tree_h2_winter_stores_start', isabella: 'fr_rival_flags', finlaggan: 'evt_nordic_thing', macdougall: 'tree_h_ash_start',
    fugitive: 'tree_h_ash_start', norway: 'cf_watch', ireland: 'cf_bohemia_turn', lordship: 'tree_h2_lost_ship_start', carnfree: 'evt_nordic_thing', macdermot: 'cf_watch',
    knife: 'fr_hunting_accident', bruce_c: 'tree_border_pact', athenry: 'cf_grievances_turn', tara: 'evt_nordic_thing',
    glen_wedding: 'evt_wandering_storyteller', village_rises: 'chain_unrest_defiance', stirling_bridge: 'cf_grievances_turn', before_the_line: 'cf_grievances_start', ring_of_spears: 'evt_border_peace_boom',
    york: 'cf_grievances_turn', princess_tent: 'fr_stolen_bride', loudoun: 'cf_bohemia_turn', black_douglas: 'fr_cattle_raid', spider_cave: 'cf_grievances_start', heart: 'evt_wartime_hero',
    ordinances: 'fr_answer', favorite: 'fr_exiled_prince', blacklow: 'fr_hunting_accident', boroughbridge: 'cf_grievances_turn', two_crowns: 'fr_empty_throne', realm_mended: 'tree_h_wintercouncil_outcome',
    beacons: 'evt_wartime_hero', caernarfon: 'evt_medieval_cathedral_masons', bards: 'evt_guild_charter', wales_one: 'evt_wartime_hero', great_oak: 'fr_border_stones', cattle_raid: 'fr_cattle_raid',
    gallowglass_hired: 'fr_pirate_haven', ireland_one: 'tree_border_pact', victory: 'evt_medieval_fair',
  }).map(([id, file]) => [id, `events/${file}.webp`]))),
  // battlefields of the War for the Isles: delivered as combat/backgrounds/field_<id>.webp
  fields: Object.freeze(Object.fromEntries(Object.entries({
    stirling_bridge: 'land_medieval', falkirk: 'land_medieval_woodland', bannockburn: 'land_medieval', boroughbridge: 'land_medieval', snowdon_pass: 'land_medieval_mountain', irish_bog: 'land_medieval_woodland',
  }).map(([id, file]) => [id, `combat/backgrounds/bg_${file}.webp`]))),
});
