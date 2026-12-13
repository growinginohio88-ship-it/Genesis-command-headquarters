import { ERA_BY_ID, TACTICS, TECH_BY_ID } from '../data/rules.js';
import { isFleet, knows } from './effects.js';

/** An era's signature tactic stays in the drill book for the following era too (or through `lastEra`),
 *  so each era offers its own tactic plus the one carried over from the age before. */
function eraTacticOpen(tactic, index) {
  if (!tactic.era) return true;
  const first = ERA_BY_ID[tactic.era]?.index ?? 0;
  const last = tactic.lastEra ? (ERA_BY_ID[tactic.lastEra]?.index ?? first) : first + 1;
  return index >= first && index <= last;
}
export function tacticsFor(state, army) {
  const era = state.civilizations[army.owner]?.eraId || 'ancient';
  const index = ERA_BY_ID[era]?.index ?? 0;
  return Object.entries(TACTICS).filter(([, tactic]) =>
    Boolean(tactic.naval) === isFleet(army)
    && eraTacticOpen(tactic, index)
    && index >= (tactic.from ?? 0)
    && index <= (tactic.through ?? Infinity));
}

export function tacticEligibility(state, army, id) {
  const tactic = tacticsFor(state, army).find(([key]) => key === id)?.[1];
  if (!tactic) return 'That tactic is unavailable for this force or era.';
  if (tactic.requires && !knows(state, army.owner, tactic.requires)) {
    return `Requires ${TECH_BY_ID[tactic.requires]?.name || tactic.requires}.`;
  }
  return true;
}
