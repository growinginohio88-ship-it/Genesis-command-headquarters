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
    dropship_assault: 'cards/units/hoe_future_drop_pod.webp', dropship_heavy: 'cards/units/orbital_gunship.webp', jump_troopers: 'cards/units/odst_troopers.webp',
    void_marines: 'cards/units/heavy_exo_guard.webp', desert_raiders: 'cards/units/exo_scouts.webp', oath_guard: 'cards/units/nano_shield_unit.webp',
    synth_hunters: 'cards/units/neural_commandos.webp', shield_breaker: 'cards/units/orbital_rail_bat.webp', colony_militia: 'cards/units/plasma_infantry.webp',
    boarding_frigate: 'cards/ships/plasma_corvette.webp',
  }),
});
