/**
 * Espionage refinement: spy networks that grow over time, and operations that technology unlocks.
 * A network is planted in one foreign nation (Establish Network), then grows every turn: faster with better
 * tradecraft (techs, a Spymaster, the council, a trade agreement as cover), slower against a target's
 * counter-intelligence. A stronger network makes every operation there likelier to succeed and less likely to be
 * caught, opens the harder operations, and at 60 keeps the target's lands in view. Operations spend some of it.
 * Every operation needs Statecraft; most need a further technology and a network of some strength.
 * Design rule (Mark): every penalty has several counters; ESPIONAGE_COUNTERS lists them.
 */
export const NETWORK = {
  plant: 20,               // a newly planted network
  cap: 100,
  baseGrowth: 4,           // per turn, before tradecraft and counter-intelligence
  minGrowth: 1,
  revealAt: 60,            // a network this deep keeps the target's lands in view
  successPerLevel: 0.004,  // +40% success at a full network
  detectCutPerLevel: 0.002,// −20% detection at a full network
  counterSuccess: 0.01,    // each point of the target's counter-intelligence: −1% success…
  counterDetect: 0.015,    // …and +1.5% detection
  caughtLoss: 0.25,        // a detected operation costs this share of the network
  reconGain: 10,           // establishing a network again deepens it
  defaultBurn: 10,         // what an operation spends of the network, unless it says otherwise
  exposeBase: 0.01,        // each turn, chance a network is uncovered…
  exposePerPoint: 0.02,    // …plus this per point the target's counter-intelligence exceeds our tradecraft
  exposeMax: 0.3,
  exposedLoss: 0.5,        // an uncovered network loses half its strength
  safeTurns: 3,            // newly planted agents lie low: no exposure in the first turns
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

/** Operations added by this refinement (the Build 1.7 operations and the first network build's live in
 *  sim/espionage.js). network: the strength needed; burn: what a success spends (negative deepens). */
export const COVERT_OPS_R = [
  { id: 'root_out_spies', name: 'Root Out Their Spies', icon: '🔎', network: 0, burn: 0, defensive: true, cost: { gold: 25, influence: 5 }, baseSuccess: 1, detectRisk: 0, text: 'Counter-intelligence: cut this nation\'s spy network in your lands by 40.' },
  { id: 'buy_courtiers', name: 'Buy Their Courtiers', icon: '🤝', requires: 'civil_service', network: 20, burn: -10, cost: { gold: 70, influence: 6 }, baseSuccess: 0.75, detectRisk: 0.25, text: 'Cost them up to a quarter of their influence; the bought courtiers deepen your network (+10).' },
  { id: 'sow_discord', name: 'Sow Discord', icon: '🗝', requires: 'rhetoric', network: 25, burn: 10, cost: { gold: 50, influence: 14 }, baseSuccess: 0.65, detectRisk: 0.3, text: 'Forged letters and rumours turn them against their closest friend (−20 opinion; the friend −10).' },
  { id: 'propaganda', name: 'Propaganda Campaign', icon: '📣', requires: 'printing_press', network: 25, burn: 8, cost: { gold: 60, influence: 12 }, baseSuccess: 0.7, detectRisk: 0.2, text: 'At war with you: +12 war exhaustion for them. At peace: −4 stability, fading over 6 turns.' },
  { id: 'assassinate', name: 'Assassinate a Great Person', icon: '🗡', network: 60, burn: 30, cost: { gold: 150, influence: 25 }, baseSuccess: 0.55, detectRisk: 0.5, text: 'Kill one of their great people in office (never the ruler). Spends much of the network; if caught, −30 opinion.' },
  { id: 'sabotage_railways', name: 'Sabotage Railways', icon: '🛤', requires: 'railways', network: 30, burn: 10, cost: { gold: 90, influence: 12 }, baseSuccess: 0.7, detectRisk: 0.3, text: 'Tear up the railway in two of their provinces (the road stays).' },
  { id: 'arm_separatists', name: 'Arm Separatists', icon: '⚑', requires: 'nationalism', network: 45, burn: 15, cost: { gold: 120, influence: 20 }, baseSuccess: 0.6, detectRisk: 0.35, text: 'Their most restless province rises in revolt and takes the field (only below 50 stability).' },
  { id: 'double_agents', name: 'Turn Their Agents', icon: '🎭', requires: 'special_operations', network: 0, burn: 0, cost: { gold: 100, influence: 15 }, baseSuccess: 0.6, detectRisk: 0.2, text: 'Their network in your lands is turned: it is destroyed and yours in theirs grows by 25.' },
];

export const ESPIONAGE_COUNTERS = {
  foreign_spies: ['Root out their spies (−40 to their network)', 'Counter-intelligence techs: Code of Laws, Civil Service, Bureaucracy, State Bureaus, Telegraph, Radar, Computers, Internet', 'A Spymaster great person', 'Fill the diplomacy seat of your council', 'Networks against you are uncovered more often as your counter-intelligence grows', 'Turn their agents (Special Operations)'],
  caught_spying: ['A deeper network is caught less often', 'A Spymaster and better tradecraft', 'The opinion lost fades like any other', 'Gifts and treaties win them back'],
};
