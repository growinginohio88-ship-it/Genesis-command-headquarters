/**
 * Siege works (CEO, 22 Dec 2026: strong defences are realistic, so give the attacker more ways to answer them,
 * "opened through tech of course"). Each line is one way into a walled city. It stays hidden until its first
 * technology is known, and later ages bring it back in a new form. Works are bought once for a siege and last as long
 * as it does. Nothing here changes the walls themselves.
 *
 *  engines  counts as this many siege engines battering the walls
 *  storm    share of the walls' protection and of the storming penalty that is overcome
 *  eat      the city's stores run out faster (share)      sea  share of supply by sea that is stopped
 *  camp     share of the camp's losses avoided            burn share of the garrison lost each turn
 *  daze     garrison fights this much weaker in a storm   gate chance each turn that a gate is opened
 */
const age = (tech, name, text, cost, effect) => ({ tech, name, text, cost, effect });
export const SIEGE_WORKS = [
  { id: 'breach', name: 'Break the walls', wallsOnly: true, ages: [
    age('siege_craft', 'Rams and Ramps', 'Covered rams, picks and an earth ramp go at the wall.', { gold: 60, wood: 60 }, { engines: 3 }),
    age('siege_engines', 'Mines under the Walls', 'Miners dig under a tower, prop it with timber and burn the props.', { gold: 110, wood: 70 }, { engines: 7 }),
    age('gunpowder', 'Breaching Batteries', 'Heavy guns dug in close, with powder mines under the bastion.', { gold: 180, stone: 50 }, { engines: 12 }),
    age('rifled_artillery', 'Howitzer Park', 'Registered heavy guns take the works apart one by one.', { gold: 320, stone: 60 }, { engines: 18 }),
    age('precision_munitions', 'Bunker Busters', 'Penetrating bombs guided on to each strongpoint.', { gold: 520 }, { engines: 24 }),
    age('railguns', 'Rail Bombardment', 'Kinetic rounds strip the defences from beyond the horizon.', { gold: 900 }, { engines: 34 }),
  ] },
  { id: 'storm', name: 'Prepare the storm', wallsOnly: true, ages: [
    age('siege_towers', 'Siege Towers', 'Towers and ladders put men on the wall together.', { gold: 70, wood: 80 }, { storm: 0.3 }),
    age('castles', 'Belfries and Bridges', 'Armoured belfries, filled ditches and drop bridges.', { gold: 120, wood: 90 }, { storm: 0.38 }),
    age('bastion_forts', 'Storming Parties', 'Grenadiers, fascines for the ditch and a rehearsed rush.', { gold: 190, wood: 60 }, { storm: 0.45 }),
    age('trench_warfare', 'Assault Pioneers', 'Pioneers with charges and flame clear the way in.', { gold: 330, stone: 40 }, { storm: 0.5 }),
    age('combined_arms', 'Armoured Breachers', 'Breaching vehicles lead infantry through the barriers.', { gold: 540 }, { storm: 0.55 }),
    age('war_walkers', 'Siege Walkers', 'Walkers step over what the garrison built.', { gold: 950 }, { storm: 0.6 }),
  ] },
  { id: 'ring', name: 'Close the ring', ages: [
    age('engineering', 'Ring of Works', 'A ditch and bank right round the city. Nobody gets in or out.', { gold: 50, wood: 60 }, { eat: 0.35, camp: 0.3, sea: 0.4 }),
    age('castle_garrisons', 'Counter-Castles', 'Timber forts at every gate, with a chain across the harbour.', { gold: 90, wood: 90 }, { eat: 0.4, camp: 0.35, sea: 0.5 }),
    age('ballistics', 'Siege Parallels', 'Zigzag trenches creep up to the wall under cover.', { gold: 150, wood: 60 }, { eat: 0.45, camp: 0.45, sea: 0.55, storm: 0.1 }),
    age('combat_engineering', 'Encircling Trenches', 'Wire, dugouts and clean water. The camp stays healthy.', { gold: 260, stone: 60 }, { eat: 0.5, camp: 0.55, sea: 0.6 }),
    age('modern_logistics', 'Full Blockade', 'Roads, power and landing strips are all cut.', { gold: 430 }, { eat: 0.6, camp: 0.6, sea: 0.7 }),
    age('drone_warfare', 'Drone Cordon', 'Nothing moves in or out without being seen.', { gold: 760 }, { eat: 0.7, camp: 0.65, sea: 0.8 }),
  ] },
  { id: 'fire', name: 'Wear down the garrison', ages: [
    age('military_engineering', 'Fire Pots', 'Burning pitch over the wall, day and night.', { gold: 60, wood: 40 }, { burn: 0.03, daze: 0.08 }),
    age('alchemy', 'Wildfire', 'Fire that water does not put out.', { gold: 110, wood: 40 }, { burn: 0.04, daze: 0.1 }),
    age('foundry_guns', 'Mortar Bombardment', 'Shells dropped behind the ramparts.', { gold: 170, stone: 40 }, { burn: 0.05, daze: 0.12 }),
    age('applied_chemistry', 'Smoke and Gas', 'Smoke screens the assault and gas clears the galleries.', { gold: 290 }, { burn: 0.06, daze: 0.15 }),
    age('smart_munitions', 'Guided Strikes', 'Command posts and barracks are hit one by one.', { gold: 480 }, { burn: 0.07, daze: 0.18 }),
    age('laser_weapons', 'Beam Suppression', 'Whoever shows on the rampart is hit at once.', { gold: 840 }, { burn: 0.08, daze: 0.2 }),
  ] },
  { id: 'gate', name: 'Open a gate from inside', wallsOnly: true, ages: [
    age('coinage', 'Bribed Gatekeeper', 'Silver for the man with the keys.', { gold: 140 }, { gate: 0.07 }),
    age('banking', 'Bought Castellan', 'A pension abroad for the commander of one tower.', { gold: 240 }, { gate: 0.08 }),
    age('mercantilism', 'Turned Garrison', 'Unpaid soldiers are paid, by you.', { gold: 380 }, { gate: 0.09 }),
    age('nationalism', 'Fifth Column', 'Friends in the city rise on the signal.', { gold: 620 }, { gate: 0.1 }),
    age('special_operations', 'Special Forces Raid', 'A small team takes the gate from behind.', { gold: 1000 }, { gate: 0.11 }),
    age('neural_networks', 'Systems Breach', 'The city’s own gates obey you.', { gold: 1700 }, { gate: 0.12 }),
  ] },
];
/** What the defender can do about it, opened the same way. `wall` restores walls; `sally` is the chance to destroy a work. */
export const SIEGE_ANSWERS = [
  { id: 'repair', name: 'Repair the walls', wallsOnly: true, wait: 3, ages: [
    age('fortification', 'Masons on the Walls', 'Gaps are filled at night with rubble and timber.', { stone: 60, gold: 20 }, { wall: 18 }),
    age('castles', 'Inner Wall', 'A second wall goes up behind the breach.', { stone: 100, gold: 40 }, { wall: 22 }),
    age('bastion_forts', 'Retrenchment', 'Earth swallows shot. A new bank closes the gap.', { stone: 130, gold: 80 }, { wall: 25 }),
    age('combat_engineering', 'Concrete Works', 'Engineers pour concrete behind the line.', { stone: 180, gold: 150 }, { wall: 28 }),
    age('planetary_shield', 'Shield Recharge', 'Reserve power goes to the shield.', { stone: 240, gold: 400 }, { wall: 34 }),
  ] },
  { id: 'sally', name: 'Strike at the siege works', wait: 3, ages: [
    age('military_engineering', 'Night Sally', 'Picked men burn the works and run for the gate.', { gold: 40 }, { sally: 0.4, loss: 0.08 }),
    age('siege_engines', 'Countermine', 'Diggers break into the enemy’s tunnel.', { gold: 80 }, { sally: 0.45, loss: 0.07 }),
    age('trench_warfare', 'Trench Raid', 'A raid across the line wrecks what the enemy built.', { gold: 200 }, { sally: 0.5, loss: 0.07 }),
    age('special_operations', 'Commando Raid', 'A night raid on the guns.', { gold: 420 }, { sally: 0.55, loss: 0.06 }),
    age('drone_warfare', 'Drone Raid', 'Swarms go for the siege park.', { gold: 700 }, { sally: 0.6, loss: 0.04 }),
  ] },
];
export const SIEGE_WORK_BY_ID = Object.fromEntries(SIEGE_WORKS.map(w => [w.id, w]));
export const SIEGE_ANSWER_BY_ID = Object.fromEntries(SIEGE_ANSWERS.map(w => [w.id, w]));
/** Fixed defences in the open give this much way to siege weapons and engineers, when they are half the army or more. */
export const BREACH_FIELD = { most: 0.65, siege: 3.5, heavy: 14 };
