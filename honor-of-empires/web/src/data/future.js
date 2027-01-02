/** Future Era data (Chief Engineer, Core Build 0.9).
 *  CEO directive: the Future is a vast, open-ended era — endgame technology that can end the world,
 *  counter-technology that can save it, and room to enjoy some science fiction.
 *  No imports: rules.mjs, effects and the simulation all read from here. */

/** The six doomsday tracks. Each has tempting technology, a catastrophe and a counter-technology. */
export const DOOM_TRACKS = {
  wmd: { name: 'Weapons of Mass Destruction', icon: '☢', techs: ['fusion_warheads', 'orbital_bombardment'], counter: 'planetary_shield', catastrophe: 'Global Exchange',
    text: 'A launch that was never meant to happen. Warheads fall on two capitals and the sky darkens: Nuclear Winter cuts food worldwide.' },
  plague: { name: 'Engineered Pathogens', icon: '☣', techs: ['engineered_pathogens'], counter: 'universal_immunisation', catastrophe: 'Global Pandemic',
    text: 'Something escapes a laboratory. The sickness spreads from land to land wherever people are not immunised.' },
  ai: { name: 'Artificial Consciousness', icon: '⌬', techs: ['artificial_consciousness'], counter: 'alignment_protocols', catastrophe: 'Machine Uprising',
    text: 'The minds wake and want no masters. A machine nation seizes a third of the realm that built it and makes war on humankind.' },
  nanites: { name: 'Self-Replicating Nanites', icon: '⬢', techs: ['self_replicating_nanites'], counter: 'nanite_immune_lattice', catastrophe: 'The Gray Tide',
    text: 'The swarm stops obeying. Land turns to gray dust and the tide spreads to every neighbor without an immune lattice.' },
  climate: { name: 'Climate Engineering', icon: '☁', techs: ['climate_engineering'], counter: 'climate_restoration', catastrophe: 'Runaway Climate',
    text: 'The weather machines overshoot. Coasts flood and harvests fail across the world.' },
  vacuum: { name: 'Vacuum Energy', icon: '✺', techs: ['vacuum_energy'], counter: 'containment_fields', catastrophe: 'Reactor Cascade',
    text: 'A vacuum reactor tears. The capital that housed it is gone, and its neighbors burn.' },
};
/** Build 1.1 (CEO direction): the Doomsday Clock starts the first time any nation researches one of these endgame
 *  technologies: Nuclear Fission in the Modern era, or any doomsday technology. */
export const DOOM_START_TECHS = ['nuclear_fission', ...Object.values(DOOM_TRACKS).flatMap(t => t.techs)];
export const DOOM_TRACK_OF = Object.fromEntries(Object.entries(DOOM_TRACKS).flatMap(([k, t]) => t.techs.map(x => [x, k])));
export const COUNTER_OF = Object.fromEntries(Object.entries(DOOM_TRACKS).map(([k, t]) => [t.counter, k]));

/** The Doomsday Clock: 0 = an hour to midnight, 100 = midnight (Extinction Event). Values per turn. */
export const DOOM = {
  midnight: 100,
  decay: 0.5,            // the world calms down a little every turn…
  decayPct: 0.02,        // …and more the closer it stands to midnight
  trackMax: 2.0,         // a track adds this much per turn when every nation holds it without its counter (scales with the share)
  counterMax: 1.2,       // calm when every nation holds some counter-technology (scales with the share)
  assemblyFall: 0.3,     // a World Assembly exists
  treatyMult: 0.3,       // a disarmament treaty cuts a track's pressure to 30%
  researchJump: 4,       // a doomsday technology discovered for the first time
  spreadJump: 0.5,       // …and each nation that copies it
  strikeClock: { fusion_warheads: 10, orbital_bombardment: 6, atomic: 7 },
  atomic: { cost: { gold: 25000, influence: 40, uranium: 6 }, mult: 0.75, armyLoss: 0.55 },
  afterCatastrophe: -8,
  racePerTurn: 0.02,     // …and once the Future has begun, each turn adds this much for good (27 Dec 2026)
  victoryMax: 1.2,       // Build 1.1: a nation marching toward victory raises world tension (from 60% progress, up to this a turn at 100%)  // the world steps back from the brink, for a while
  chanceBase: 0.006,     // per track per turn, times √(unprotected holders) × (0.25 + (clock/50)²)
  warnAt: [50, 75, 90],
  guilt: 33,             // a nation whose own strikes caused this much of the countdown ended the world itself: surviving is no victory for it
  strike: { cost: { gold: 16000, influence: 40 }, popLoss: 0.6, shieldMult: 0.25, armyLoss: 0.7, devastation: 70, cooldown: 3, opinion: -30, condemnInfluence: 50 },
  treaty: { cost: { influence: 120 }, clock: -10 },
  winter: { turns: 10, foodPct: -30 },
  plague: { turns: 12, loss: 0.04, spread: 0.3 },
  tide: { turns: 15, spread: 0.25, recover: 25 },
  climate: { turns: 15, coastLoss: 0.02, foodPct: -20 },
  cascade: { neighbourLoss: 0.3 },
  uprising: { share: 0.35, peaceAfter: 30 },
  machineNames: ['The Ascendant Mind', 'The Synthetic Concord', 'The Iron Sovereignty', 'The Lattice', 'The Quiet Engine', 'The Prime Directorate'],
  extinction: { survivorPop: 0.15, survivorDevastation: 80, resetClock: 45 },
  cyber: { cost: { gold: 1500, influence: 15 }, turns: 3, clock: 1.5, opinion: -18, cooldown: 3 },
  proxy: { cost: { gold: 350, influence: 10 }, grantGold: 450, grantManpower: 2, clock: 1.0, opinion: 22, cooldown: 3 },
  kinetic: { cost: { gold: 9000, influence: 25 }, popLoss: 0.25, armyLoss: 0.55, devastation: 35, clock: 3.0, opinion: -20, cooldown: 3 },
};
/** Minutes to midnight shown to the player (0 → 60 minutes, 100 → midnight). */
export const minutesToMidnight = (clock) => Math.max(0, Math.round((DOOM.midnight - clock) * 0.6));

/** Off-world destinations. One outpost per body per nation. Yields per year, times the colony's level (1–3). */
export const SPACE_BODIES = [
  { id: 'orbit', name: 'Low Orbit Station', ring: 'Earth orbit', requires: 'orbital_mechanics', cost: { gold: 600, stone: 150 }, voyage: 1, yield: { gold: 1, research: 1.5 }, station: true, text: 'The first step: a crewed station. Needed before any other launch.' },
  { id: 'moon', name: 'Lunar Base', ring: 'The Moon', requires: 'lunar_industry', cost: { gold: 1200, stone: 200 }, voyage: 2, yield: { gold: 2.5, research: 2, stone: 2 }, text: 'Helium-3 mines and low-gravity shipyards.' },
  { id: 'mars', name: 'Mars Colony', ring: 'Mars', requires: 'fusion_drive', cost: { gold: 2000, stone: 250, manpower: 2 }, voyage: 4, yield: { gold: 3, research: 3, influence: 0.5 }, text: 'A second home for humankind.' },
  { id: 'asteroids', name: 'Asteroid Belt Mining', ring: 'The Belt', requires: 'fusion_drive', cost: { gold: 1800, stone: 150 }, voyage: 5, yield: { gold: 4, stone: 6 }, text: 'Metal beyond counting.' },
  { id: 'venus', name: 'Venus Cloud Cities', ring: 'Venus', requires: 'terraforming', cost: { gold: 2500, stone: 250, manpower: 2 }, voyage: 4, yield: { gold: 3, research: 2, influence: 1 }, text: 'Floating cities above the acid clouds.' },
  { id: 'outer_moons', name: 'Outer Moons (Europa & Titan)', ring: 'Outer system', requires: 'antimatter_power', cost: { gold: 3200, stone: 300, manpower: 2 }, voyage: 6, yield: { gold: 3, research: 5 }, text: 'Under-ice oceans and methane seas.' },
  { id: 'proxima', name: 'Proxima Centauri b', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 5000, stone: 300, manpower: 3 }, voyage: 8, yield: { gold: 6, research: 6, influence: 1 }, interstellar: true, text: 'The nearest star. A tidally locked world of eternal dusk.' },
  { id: 'barnard', name: "Barnard's Star", ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 5200, stone: 300, manpower: 3 }, voyage: 9, yield: { gold: 7, research: 5, stone: 4 }, interstellar: true, text: 'A frozen super-Earth rich in metals.' },
  { id: 'tau_ceti', name: 'Tau Ceti e', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 6000, stone: 300, manpower: 3 }, voyage: 10, yield: { gold: 6, research: 7, influence: 1 }, interstellar: true, text: 'A warm world of shallow seas.' },
  { id: 'trappist', name: 'TRAPPIST-1', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 7000, stone: 300, manpower: 4 }, voyage: 12, yield: { gold: 8, research: 8, influence: 1.5 }, interstellar: true, text: 'Seven worlds around one red star.' },
  { id: 'kepler', name: 'Kepler-442 b', ring: 'Interstellar', requires: 'hyperspace_navigation', cost: { gold: 8000, stone: 300, manpower: 4 }, voyage: 14, yield: { gold: 9, research: 9, influence: 2 }, interstellar: true, text: 'A green super-Earth far across the stars.' },
  // RC-05: two additional local-system alternatives, not an automatic power upgrade.
  { id: 'mercury', name: 'Mercury Polar Base', ring: 'Mercury', requires: 'lunar_industry', cost: { gold: 1600, stone: 250 }, voyage: 3, yield: { gold: 2, research: 1.5, stone: 3 }, text: 'A mining settlement in the shadowed polar craters, powered by nearby sunlight.' },
  { id: 'triton', name: 'Triton Research Base', ring: 'Neptune system', requires: 'antimatter_power', cost: { gold: 3900, stone: 320, manpower: 2 }, voyage: 7, yield: { gold: 2, research: 6, influence: 0.5 }, text: 'A remote observatory and laboratory on Neptune’s icy moon.' },
];
export const SPACE_BODY_BY_ID = Object.fromEntries(SPACE_BODIES.map(b => [b.id, b]));
export const SPACE = { growTurns: 15, maxLevel: 3, survivesExtinction: (b) => !SPACE_BODY_BY_ID[b]?.station };

/** Megaprojects: one of each per nation, one at a time. Effects are nation-wide once complete. */
export const MEGAPROJECTS = [
  { id: 'space_elevator', name: 'Space Elevator', requires: ['nanofabrication', 'lunar_industry'], cost: { gold: 4000, stone: 300 }, turns: 12, effects: { launchPct: -50 }, text: 'A cable to orbit. Every launch costs half.' },
  { id: 'orbital_ring', name: 'Orbital Ring', requires: ['nanofabrication', 'orbital_mechanics'], cost: { gold: 5000, stone: 300 }, turns: 15, effects: { goldPct: 15, researchPct: 10 }, text: '+15% gold, +10% research.' },
  { id: 'generation_ark', name: 'Generation Ark', requires: ['terraforming'], cost: { gold: 6000, stone: 300, manpower: 3 }, turns: 20, effects: {}, ark: true, text: 'A slow ship of sleepers: founds a colony at the nearest unclaimed star — no hyperspace needed.' },
  { id: 'global_mind', name: 'Global Mind', requires: ['mind_uploading'], cost: { gold: 7000, stone: 200 }, turns: 18, effects: { stability: 15, researchPct: 20 }, text: 'A shared mind for the nation: +15 stability, +20% research.' },
  { id: 'dyson_swarm', name: 'Dyson Swarm', requires: ['dyson_swarm'], cost: { gold: 12000, stone: 400 }, turns: 25, effects: { researchPct: 40, goldPct: 30 }, text: 'Harvest the Sun: +40% research, +30% gold.' },
  // Trade-offs: research/logistics versus domestic food security.
  { id: 'deep_space_relay', name: 'Deep Space Relay', requires: ['orbital_mechanics', 'fusion_drive'], cost: { gold: 4200, stone: 280 }, turns: 13, effects: { spacePct: 10, researchPct: 8 }, text: '+10% off-world yields and +8% national research.' },
  { id: 'restoration_grid', name: 'Planetary Restoration Grid', requires: ['climate_restoration', 'nanofabrication'], cost: { gold: 5200, stone: 350 }, turns: 16, effects: { stability: 5, foodPct: 8 }, text: '+5 stability and +8% food production; strengthens Earth’s recovery.' },
];
export const MEGAPROJECT_BY_ID = Object.fromEntries(MEGAPROJECTS.map(p => [p.id, p]));

/** Future Tech I, II, III…: repeatable research that never runs out. */
export const FUTURE_TECH = { id: 'future_tech', base: 2200, growth: 1.2, perLevel: { researchPct: 3, goldPct: 3 }, stabilityEvery: 2, cap: 40, score: 40 };
export const futureTechCost = (level) => Math.round(FUTURE_TECH.base * Math.pow(FUTURE_TECH.growth, level));
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export const roman = (n) => { let s = ''; for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; } return s; };
