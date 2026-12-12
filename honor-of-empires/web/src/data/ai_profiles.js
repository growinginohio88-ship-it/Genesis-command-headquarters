/**
 * Honor of Empires — Build 3.1 AI Strategic Archetypes & Campaign Distribution
 * Gives every AI nation a distinct strategic personality, tech focus, doctrine preference,
 * diplomacy posture, and target Victory Path so rivals evolve and compete differently.
 */

export const AI_ARCHETYPES = {
  militaristic: {
    id: 'militaristic',
    name: 'Conqueror',
    icon: '⚔',
    victoryGoal: 'domination',
    techBranches: ['military', 'industry'],
    indDoctrine: 'blitzkrieg',
    airMission: 'cas',
    galDoctrine: 'imperial_armada',
    warMult: 1.55,
    allyBias: -12,
    wonderBias: 0.7,
    spaceBias: 0.85,
    desc: 'Pursues Imperial Domination via military tech, Blitzkrieg spearheads, and aggressive expansion.',
  },
  economic: {
    id: 'economic',
    name: 'Mercantile',
    icon: '💰',
    victoryGoal: 'cultural',
    techBranches: ['economy', 'industry'],
    indDoctrine: 'trench_attrition',
    airMission: 'superiority',
    galDoctrine: 'grand_republic',
    warMult: 0.72,
    allyBias: 10,
    wonderBias: 1.55,
    spaceBias: 1.25,
    desc: 'Builds trade networks, World Wonders, and fortified wealthy cities toward Wonder & Legacy.',
  },
  diplomatic: {
    id: 'diplomatic',
    name: 'Federalist',
    icon: '🕊',
    victoryGoal: 'diplomatic',
    techBranches: ['culture', 'economy'],
    indDoctrine: 'trench_attrition',
    airMission: 'superiority',
    galDoctrine: 'rebel_alliance',
    warMult: 0.65,
    allyBias: 24,
    wonderBias: 1.15,
    spaceBias: 1.0,
    desc: 'Seeks World Hegemony through alliances, trade blocs, World Assembly leadership, and vassals.',
  },
  religious: {
    id: 'religious',
    name: 'Zealot',
    icon: '✦',
    victoryGoal: 'cultural',
    techBranches: ['culture', 'military'],
    indDoctrine: 'superior_firepower',
    airMission: 'bombing',
    galDoctrine: 'imperial_armada',
    warMult: 1.25,
    allyBias: 0,
    wonderBias: 1.45,
    spaceBias: 0.9,
    desc: 'Spreads state faith, raises Holy Orders, builds Grand Sanctuaries & Wonders, and crusades against rival faiths.',
  },
  scientific: {
    id: 'scientific',
    name: 'Technocrat',
    icon: '🔬',
    victoryGoal: 'exodus',
    techBranches: ['science', 'naval'],
    indDoctrine: 'superior_firepower',
    airMission: 'superiority',
    galDoctrine: 'grand_republic',
    warMult: 0.85,
    allyBias: 6,
    wonderBias: 1.1,
    spaceBias: 1.8,
    desc: 'Races ahead in Science, Orbital Ops, Off-World Colonies, and Megaprojects toward Galactic Hegemony.',
  },
  balanced: {
    id: 'balanced',
    name: 'Pragmatist',
    icon: '⚖',
    victoryGoal: 'balanced',
    techBranches: ['economy', 'military', 'science'],
    indDoctrine: 'superior_firepower',
    airMission: 'superiority',
    galDoctrine: 'rebel_alliance',
    warMult: 1.0,
    allyBias: 5,
    wonderBias: 1.0,
    spaceBias: 1.1,
    desc: 'Adapts dynamically to borders and rivals, pivoting toward whichever Victory Path is closest.',
  },
};

export const AI_ARCHETYPE_LIST = Object.values(AI_ARCHETYPES);

export const AI_MIX_MODES = {
  'Balanced Mix': {
    id: 'Balanced Mix',
    weights: { militaristic: 2, economic: 2, diplomatic: 2, religious: 1.5, scientific: 2, balanced: 2 },
  },
  'Conquerors': {
    id: 'Conquerors',
    weights: { militaristic: 5, religious: 2.5, balanced: 1.5, economic: 0.5, diplomatic: 0.5, scientific: 1 },
  },
  'Builders & Traders': {
    id: 'Builders & Traders',
    weights: { economic: 3.5, scientific: 3, diplomatic: 3, balanced: 1.5, religious: 1, militaristic: 0.5 },
  },
  'Random': {
    id: 'Random',
    weights: { militaristic: 1, economic: 1, diplomatic: 1, religious: 1, scientific: 1, balanced: 1 },
  },
};

/** Deterministically pick an AI archetype for a civilization based on campaign setup mix. */
export function pickAiArchetype(mixMode = 'Balanced Mix', rng = Math.random, identity = null) {
  const mode = AI_MIX_MODES[mixMode] || AI_MIX_MODES['Balanced Mix'];
  const weights = {...mode.weights};
  // Historical identity is a tendency, never a fixed personality; explicit mixes take precedence.
  if (mixMode === 'Balanced Mix' && identity?.name) {
    const name = identity.name.toLowerCase();
    const bias = /phoenici|carthage|venice|hanseatic/.test(name) ? 'economic' : /mongol|assyri|sparta/.test(name) ? 'militaristic' : /scotland|switzerland/.test(name) ? 'diplomatic' : /papal|vatican/.test(name) ? 'religious' : null;
    if (bias && weights[bias] > 0) weights[bias] *= 2.5;
  }
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = (typeof rng === 'function' ? rng() : Math.random()) * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r <= 0) return id;
  }
  return 'balanced';
}
