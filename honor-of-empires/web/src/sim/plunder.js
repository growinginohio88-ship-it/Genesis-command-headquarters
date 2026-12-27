/**
 * Plunder (27 Dec 2026). Raids and sacked cities take real gold out of the victim's treasury, and whoever took it
 * decides where it goes: the nation's treasury, the soldiers, or half each.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { realmYield } from './effects.js';
import { deed, rulerDeed, deedLootMult } from './deeds.js';

export const SPOILS = {
  treasury: { id: 'treasury', name: 'Treasury', soldiers: 0, text: 'All plunder goes to the nation.' },
  share: { id: 'share', name: 'Half each', soldiers: .5, text: 'Half goes to the nation, half to the soldiers.' },
  soldiers: { id: 'soldiers', name: 'Soldiers', soldiers: 1, text: 'The soldiers keep it all: higher morale, rested troops and more experience.' },
};
const round = n => Math.round(n * 100) / 100;
/** What a raid or a sack of this land would bring: from the treasury of its owner, and from the townspeople. */
export function plunderValue(state, tid, kind, { share = 1 } = {}) {
  const t = state.territories?.[tid], victim = t?.owner, civ = state.civilizations?.[victim]; if (!civ) return { gold: 0, town: 0, food: 0 };
  let pop = 0; for (const x of Object.values(state.territories)) if (x.owner === victim) pop += x.pop || 0;
  const part = Math.min(1, (t.pop || 0) / Math.max(1, pop)), R = state.resources?.[victim] || {}, capital = civ.capitalId === tid, era = ERA_BY_ID[civ.eraId]?.index ?? 0;
  // a city holds its share of the nation's gold; the capital also holds the treasury itself
  const cut = { raid: Math.min(.25, .03 + part * .4), sack: Math.min(.8, .06 + part * .7 + (capital ? .3 : 0)), raze: Math.min(.6, .04 + part * .5 + (capital ? .25 : 0)), occupy: capital ? .2 : 0 }[kind] || 0;
  const town = kind === 'sack' ? (8 + (t.pop || 0)) * (1 + era * .4) : kind === 'raze' ? (4 + (t.pop || 0) * .5) * (1 + era * .4) : 0;
  return { gold: round(Math.max(0, R.gold || 0) * cut * share), town: round(town * share), food: kind === 'raid' ? round(Math.min(Math.max(0, R.food || 0) * .15, 5 + (t.pop || 0)) * share) : 0 };
}
/** Whom this nation gives its plunder to. A computer nation looks at the mood of the army. */
export function spoilsOf(state, civId, armies = []) {
  const c = state.civilizations?.[civId];
  if (c?.isPlayer) return SPOILS[c.spoils] || SPOILS.treasury;
  const mood = armies.length ? armies.reduce((n, a) => n + (a.morale ?? 70), 0) / armies.length : 70;
  return mood < 45 ? SPOILS.soldiers : mood < 62 || ['conqueror', 'warmonger'].includes(c?.temper) ? SPOILS.share : SPOILS.treasury;
}
/** Take the plunder and hand it out. Call before the land changes hands. Returns { taken, nation, soldiers }. */
export function plunder(state, { by, tid, kind, armies = [], share = 1 }, say) {
  const victim = state.territories?.[tid]?.owner, mine = state.resources?.[by], theirs = state.resources?.[victim];
  if (!mine || !theirs || victim === by) return { taken: 0, nation: 0, soldiers: 0, food: 0 };
  const v = plunderValue(state, tid, kind, { share }), loot = deedLootMult(state, armies);
  const gold = Math.min(theirs.gold || 0, v.gold * loot), total = round(gold + v.town * loot), s = spoilsOf(state, by, armies), men = round(total * s.soldiers);
  theirs.gold = round((theirs.gold || 0) - gold); mine.gold = round((mine.gold || 0) + total - men);
  if (v.food) { theirs.food = round((theirs.food || 0) - v.food); mine.food = round((mine.food || 0) + v.food); }
  if (men > 0 && armies.length) {
    // what counts is how much it is beside the soldiers' own pay
    const pay = Math.max(1, realmYield(state, by).upkeepGold || 1) * armies.length / Math.max(1, Object.values(state.armies || {}).filter(a => a.owner === by).length), worth = Math.min(1, men / (pay * 3));
    for (const a of armies) {
      a.morale = Math.min(100, Math.round((a.morale ?? 70) + 8 + 22 * worth)); a.fatigue = Math.max(0, Math.round((a.fatigue || 0) - 10 - 15 * worth));
      a.xp ??= {}; for (const u of Object.keys(a.units || {})) a.xp[u] = Math.min(9, round((a.xp[u] || 0) + .15 + .45 * worth));
      const gp = state.greatPeople?.[a.generalId]; if (gp) deed(state, gp, 'loot_shared', 1, say);
    }
  }
  if (kind !== 'occupy') { for (const a of armies) { const gp = state.greatPeople?.[a.generalId]; if (gp) deed(state, gp, kind === 'raze' ? 'razed' : 'plundered', 1, say); } if (kind !== 'raid') rulerDeed(state, by, 'cities_ruined', 1, say); }
  else for (const a of armies) { const gp = state.greatPeople?.[a.generalId]; if (gp) deed(state, gp, 'spared', 1, say); }
  return { taken: total, nation: round(total - men), soldiers: men, food: v.food || 0 };
}
export const plunderLine = p => p.taken < 1 ? '' : p.soldiers >= p.taken ? `, and the soldiers share ${Math.round(p.taken)} gold` : p.soldiers > 0 ? `, taking ${Math.round(p.taken)} gold, half of it for the soldiers` : `, taking ${Math.round(p.taken)} gold`;
