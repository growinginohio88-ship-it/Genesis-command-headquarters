/**
 * Espionage refinement: spy networks that grow over time, and operations that technology unlocks.
 * A network is planted in one foreign nation, then grows a little every turn: faster with better tradecraft
 * (techs, a Spymaster, the council, a trade agreement as cover), slower against a target's counter-intelligence.
 * A deeper network makes every operation there likelier to succeed and less likely to be caught, opens the harder
 * operations, and at 60 keeps the target's lands in view. Operations spend some of the network.
 * Design rule (Mark): every penalty has several counters; ESPIONAGE_COUNTERS lists them.
 */
export const NETWORK = {
  plant: 15,               // a newly planted network, or what one more planting adds
  cap: 100,
  baseGrowth: 2,           // per turn, before tradecraft and counter-intelligence
  minGrowth: 0.5,
  revealAt: 60,            // a network this deep keeps the target's lands in view
  successPerLevel: 0.004,  // +40% success at a full network
  detectCutPerLevel: 0.002,// −20% detection at a full network
  counterSuccess: 0.01,    // each point of the target's counter-intelligence: −1% success…
  counterDetect: 0.015,    // …and +1.5% detection
  caughtLoss: 0.25,        // a detected operation costs this share of the network
  reconGain: 5,            // a successful reconnaissance deepens the network
  exposeBase: 0.01,        // each turn, chance a network is uncovered…
  exposePerPoint: 0.02,    // …plus this per point the target's counter-intelligence exceeds our tradecraft
  exposeMax: 0.3,
  exposedLoss: 0.5,        // an uncovered network loses half its depth
  exposeOpinion: -10,
  rootOut: 40,             // "Root out their spies" cuts a foreign network by this much
  rootOutOpinion: -8,      // and we think less of them
  baseSlots: 1,
  slotTechs: { statecraft: 1, printing_press: 1, embassies: 1, telegraph: 1, computers: 1 },
  tradecraftTechs: { envoys: 0.5, statecraft: 1, printing_press: 0.5, embassies: 1, telegraph: 1, mass_media: 0.5, computers: 1, internet: 1, special_operations: 1 },
  counterTechs: { code_of_laws: 1, civil_service: 1, bureaucracy: 1, state_bureaus: 1, telegraph: 1, radar: 1, computers: 1, internet: 1 },
  spymaster: 1.5,          // tradecraft and counter-intelligence from a living Spymaster
  council: 1,              // …and from a filled diplomacy seat
  tradeCover: 1,           // merchants make good cover: a trade agreement with the target
};

/** Operations added by this refinement. The five Build 1.7 operations keep their place (Statecraft, no minimum). */
export const COVERT_OPS_R = [
  { id: 'plant_network', name: 'Plant a Spy Network', icon: '🕸', requires: 'envoys', minNetwork: 0, cost: { gold: 30, influence: 6 }, baseSuccess: 0.9, detectRisk: 0.12, text: 'Start a spy network in this nation, or deepen one (+15). Networks grow every turn and open harder operations.' },
  { id: 'root_out_spies', name: 'Root Out Their Spies', icon: '🔎', requires: 'envoys', minNetwork: 0, defensive: true, cost: { gold: 25, influence: 5 }, baseSuccess: 1, detectRisk: 0, text: 'Counter-intelligence: cut this nation\'s spy network in your lands by 40.' },
  { id: 'embezzle', name: 'Embezzle From Their Treasury', icon: '💰', requires: 'coinage', minNetwork: 20, burn: 8, cost: { gold: 20, influence: 10 }, baseSuccess: 0.7, detectRisk: 0.3, text: 'Skim up to 12% of their gold into your treasury.' },
  { id: 'bribe_officials', name: 'Bribe Their Officials', icon: '🤝', requires: 'civil_service', minNetwork: 20, burn: -10, cost: { gold: 70, influence: 6 }, baseSuccess: 0.75, detectRisk: 0.25, text: 'Cost them up to a quarter of their influence; the bought officials deepen your network (+10).' },
  { id: 'sow_discord', name: 'Sow Discord', icon: '🗝', requires: 'rhetoric', minNetwork: 25, burn: 10, cost: { gold: 50, influence: 14 }, baseSuccess: 0.65, detectRisk: 0.3, text: 'Forged letters and rumours turn them against their closest friend (−20 opinion; the friend −10).' },
  { id: 'propaganda', name: 'Propaganda Campaign', icon: '📣', requires: 'printing_press', minNetwork: 25, burn: 8, cost: { gold: 60, influence: 12 }, baseSuccess: 0.7, detectRisk: 0.2, text: '−6 stability for them, fading over 6 turns; at war with you, +10 war exhaustion.' },
  { id: 'assassinate', name: 'Assassinate a Great Person', icon: '🗡', requires: 'statecraft', minNetwork: 60, burn: 30, cost: { gold: 150, influence: 25 }, baseSuccess: 0.55, detectRisk: 0.5, text: 'Kill one of their great people in office (never the ruler). Spends much of the network; if caught, −30 opinion.' },
  { id: 'sabotage_railways', name: 'Sabotage Railways', icon: '🛤', requires: 'railways', minNetwork: 30, burn: 10, cost: { gold: 90, influence: 12 }, baseSuccess: 0.7, detectRisk: 0.3, text: 'Tear up the railway in two of their provinces (the road stays).' },
  { id: 'arm_separatists', name: 'Arm Separatists', icon: '⚑', requires: 'nationalism', minNetwork: 45, burn: 15, cost: { gold: 120, influence: 20 }, baseSuccess: 0.6, detectRisk: 0.35, text: 'Their most restless province rises in revolt (only below 50 stability).' },
  { id: 'satellite_recon', name: 'Satellite Reconnaissance', icon: '🛰', requires: 'satellite_recon', minNetwork: 0, cost: { gold: 120, influence: 8 }, baseSuccess: 1, detectRisk: 0, text: 'See all their lands for 12 turns. Needs no network and cannot be caught.' },
  { id: 'double_agents', name: 'Turn Their Agents', icon: '🎭', requires: 'special_operations', minNetwork: 0, cost: { gold: 100, influence: 15 }, baseSuccess: 0.6, detectRisk: 0.2, text: 'Their network in your lands is turned: it is destroyed and yours in theirs grows by 25.' },
];

export const ESPIONAGE_COUNTERS = {
  foreign_spies: ['Root out their spies (−40 to their network)', 'Counter-intelligence techs: Code of Laws, Civil Service, Bureaucracy, State Bureaus, Telegraph, Radar, Computers, Internet', 'A Spymaster great person', 'Fill the diplomacy seat of your council', 'Networks against you are uncovered more often as your counter-intelligence grows', 'Turn their agents (Special Operations)'],
  caught_spying: ['A deeper network is caught less often', 'A Spymaster and better tradecraft', 'The opinion lost fades like any other', 'Gifts and treaties win them back'],
};
