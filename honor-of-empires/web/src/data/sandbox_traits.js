/**
 * Honor of Empires — Build 1.7 Custom Sandbox Traits & Operational Army Stances (No Seasons).
 */

/* `short` and `gain` label the small emblem on the new campaign page; `text` says everything the trait gives. */
export const SANDBOX_TRAITS = [
  { id: 'tacticians',    name: 'Master Tacticians',   icon: '⚔', effects: { attackPct: 12 },                  short: 'Tacticians', gain: '+12% attack', text: '+12% army attack in all battles.' },
  { id: 'iron_will',     name: 'Iron Discipline',     icon: '⛨', effects: { defensePct: 12, stability: 5 },   short: 'Discipline', gain: '+12% defence', text: '+12% army defence, +5 stability.' },
  { id: 'builders',      name: 'Master Builders',     icon: '🏛', effects: { buildSpeed: 25 },                 short: 'Builders', gain: '+25% build', text: '+25% city & wonder build speed.' },
  { id: 'merchants',     name: 'Merchant Princes',    icon: '💰', effects: { goldPct: 20, tradePct: 25 },      short: 'Merchants', gain: '+20% gold', text: '+20% gold, +25% trade income.' },
  { id: 'scholars',      name: 'Scholarly Tradition', icon: '📜', effects: { researchPct: 20 },                short: 'Scholars', gain: '+20% research', text: '+20% research speed.' },
  { id: 'diplomats',     name: 'Diplomatic Grace',    icon: '🕊', effects: { influence: 0.6, stability: 5 },   short: 'Diplomats', gain: '+0.6 influence', text: '+0.6 influence/yr, +5 stability.' },
  { id: 'expansionists', name: 'Manifest Ambition',   icon: '⚑', effects: { manpowerPct: 25, growthPct: 15 }, short: 'Ambition', gain: '+25% troops', text: '+25% manpower, +15% pop growth.' },
  { id: 'spymasters',    name: 'Shadow Network',      icon: '👁', effects: { goldPct: 10, influence: 0.3 }, covert: 0.08, short: 'Spies', gain: '+8% covert', text: '+10% gold, +0.3 influence/yr, covert operations succeed 8% more often and are caught less.' },
];

export const SANDBOX_TRAIT_BY_ID = Object.fromEntries(SANDBOX_TRAITS.map(t => [t.id, t]));

export const OP_STANCES = {
  normal:         { id: 'normal',         name: 'Standard',       icon: '⚔', text: 'Balanced march and readiness.' },
  ambush:         { id: 'ambush',         name: 'Ambush',         icon: '🌲', text: '+25% combat power in Woodland or Mountains; −1 movement speed.' },
  forced_march:   { id: 'forced_march',   name: 'Forced March',   icon: '⚡', text: '+1 movement speed for rapid strikes; −15% defence if caught fighting.' },
  scorched_earth: { id: 'scorched_earth', name: 'Scorched Earth', icon: '🔥', text: 'Devastates hostile territory each turn (+25 devastation) and drains enemy siege stores.' },
};
