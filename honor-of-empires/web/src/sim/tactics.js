import { ERA_BY_ID, TACTICS, TECH_BY_ID } from '../data/rules.js';
import { isFleet, knows } from './effects.js';

export function tacticsFor(state, army) {
  const era = state.civilizations[army.owner]?.eraId || 'ancient';
  const index = ERA_BY_ID[era]?.index ?? 0;
  return Object.entries(TACTICS).filter(([, tactic]) =>
    Boolean(tactic.naval) === isFleet(army)
    && (!tactic.era || tactic.era === era)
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
