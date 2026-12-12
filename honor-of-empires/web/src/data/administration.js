/**
 * R06 — Governing capacity, stability consequences and taxes.
 *
 * Mark's rule: penalties should not punish, and there must always be several ways to counter one.
 * Territory size especially. So the old flat "−0.8 stability for every territory above 8" is replaced by
 * a governing capacity that grows with era, government, technology, laws, decisions, councils,
 * governors, cities and roads. Only land beyond that capacity costs stability, and the cost is capped.
 *
 * Low stability now has graduated consequences, each with several counters:
 *   below 40  Unrest: gold, research and influence fall by up to 20%.
 *   below 25  Rebels: a restless province may rise. Troops, garrisons, governors, an amnesty or martial
 *             law put it down, and every revolt ends by itself once stability is back to 40.
 *   below 10  Separatists: a province of another culture, or not yet integrated, that stays in revolt
 *             for 6 turns breaks away as a new nation. Core lands of your own culture never secede.
 *
 * Effect keys introduced here: adminCapacity (territories of capacity) and taxTolerance (points of tax
 * above 50% that cost no stability or growth).
 */

export const ADMIN = {
  base: 8,               // the old free threshold, so early games play as before
  perEra: 2,             // every era brings better record-keeping
  overloadPenalty: 0.8,  // stability per territory of load above capacity (the old per-territory rate)
  overloadCap: 15,       // the most a large realm can ever lose to its size
  governor: 1,           // each governor carries part of the load...
  governorTrait: { administrator: 1, unifier: 0.5 }, // ...and good administrators more
  governorCap: 12,
  perInstitution: 0.75, perClergy: 0.5, faithCap: 6, // faith institutions and clergy carry part of the load
  cityLevel: 3, perCity: 0.5, cityCap: 10, // towns of level 3+ act as regional seats
  load: { base: 1, colony: 0.5, road: 0.9, rail: 0.75 },
  unintegratedCap: 12,   // the most unintegrated lands can cost in total
  warEach: 4, warCap: 12,
};

/** Capacity by government: centralised states hold more land. */
export const ADMIN_GOVERNMENT = {
  tribal_council: 0, tribal_despotism: 1, tribal_horde: 2, chiefdom: 2, city_state: 1, theocracy: 3,
  feudal_monarchy: 4, monarchy: 4, republic: 4, despotic_empire: 6, absolute_monarchy: 6,
  constitutional_monarchy: 6, democratic_republic: 7, military_junta: 5, vanguard_state: 8,
  corporate_directorate: 7, planetary_hegemony: 12, synth_collective: 12,
};

/** Capacity by technology. */
export const ADMIN_TECHS = {
  writing: 1, census: 1, code_of_laws: 1, civil_service: 2, statecraft: 1, printing_press: 1, bureaucracy: 2,
  state_bureaus: 1, railways: 1, telegraph: 2, nationalism: 1, computers: 2, internet: 2, planetary_governance: 4,
};

/** Taxes: 50% is neutral. Higher taxes cost stability and growth, lower ones buy a little calm. */
export const TAX = {
  neutral: 50,
  stabilityPerPoint: 0.25, // −12.5 stability at 100% with no tolerance
  growthPerPoint: 0.2,     // −10% growth at 100% with no tolerance
  lowBonusPerPoint: 0.1,   // up to +5 stability at 0%
};
/** Tax tolerance (points of tax above 50% that cost nothing) by technology and government. */
export const TAX_TOLERANCE_TECHS = { currency: 2, tax_surveys: 4, accounting: 4, banking_houses: 3, economics: 3, welfare_state: 4 };
export const TAX_TOLERANCE_GOVERNMENT = { despotic_empire: 5, absolute_monarchy: 5, feudal_monarchy: 3, vanguard_state: 6, corporate_directorate: 8, planetary_hegemony: 5, synth_collective: 8 };

export const UNREST = {
  threshold: 40, lossPerPoint: 0.5, maxLoss: 20, // % of gold, research and influence
  martialLawRelief: 0.5,                          // martial law halves the loss
};
export const REBELS = {
  threshold: 25,      // below this, provinces may rise
  localThreshold: 50, // a restless province (unintegrated, foreign, ungoverned, ungarrisoned) may rise when stability minus its local pressure falls below this
  endAbove: 40,       // every revolt ends once stability is back here
  baseChance: 0.15, extraChance: 0.35, // per turn, rising as stability falls
  cooldown: 3,        // turns between new revolts in one nation
  maxShare: 0.15,     // at most 15% of a nation's provinces in revolt at once
  minScore: 2,        // a loyal, garrisoned province with a governor never rises
  suppressTurns: 3,   // points of suppression to put a revolt down (troops 1, troops at least as strong as the rebels +1, governor +1, martial law +1)
  minStrength: 2, maxStrength: 12, popPerUnit: 5, // rebel forces in units, from the province's population
  yieldFactor: 0.3,   // a province in revolt keeps 30% of its output
  devastationPerTurn: 3,
};
export const SEPARATISTS = {
  threshold: 10,      // below this, long revolts become secession
  revoltTurns: 6,     // a revolt this old (and not being put down) breaks away
  warnAt: 3,          // warn the ruler this many turns into a revolt
  cooldown: 12,       // turns between secessions from one nation
};
/** Timed stability modifiers (spies, battles, a change of government): replace the direct writes that
 *  the next turn's recalculation used to erase. */
export const STABILITY_MODS = { floor: -25, ceiling: 15 };

/** New decisions: put revolts down without an army. */
export const DECISIONS_R06 = [
  { id: 'martial_law', name: 'Martial Law', category: 'administration', requires: 'code_of_laws', cost: { influence: 20, gold: 40 }, scaleByEra: true, turns: 6, cooldown: 14, special: 'martial_law', effects: { researchPct: -5, tradePct: -5 }, text: 'For 6 turns no new revolt can start, every revolt is suppressed a turn faster and unrest costs half as much; −5% research and trade.' },
  { id: 'regional_autonomy', name: 'Grant Regional Autonomy', category: 'administration', requires: 'statecraft', cost: { influence: 35 }, scaleByEra: true, cooldown: 20, special: 'regional_autonomy', text: 'Provinces in revolt or with serious unrest accept self-rule: revolts end, new uprisings are prevented there and those provinces weigh half as much on governing capacity for 20 turns.' },
];
