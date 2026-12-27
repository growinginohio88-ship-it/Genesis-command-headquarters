/**
 * R06b — Taxes, exemptions, loans, inflation and law upkeep.
 *
 * Three taxes instead of one rate:
 *   Land tax   (civ.taxRate, 0–100, 50 neutral): gold from the population. Above 50% costs stability and growth (R06).
 *   Tariffs    (civ.taxes.trade, 0–100, 50 neutral, needs Currency): scales gold from trade. Above 50% merchants
 *              trade less and grumble.
 *   Tithe      (civ.taxes.church, 0–100, starts at 0, needs a state faith): gold from the faithful. It costs a
 *              little stability from the first point, more past 40, unless the clergy are paid off.
 * Exemptions trade gold for calm, faith, trade or growth. Loans give gold now against interest. Inflation rises
 * with borrowing and hoarding and eats into gold income until it decays. Every cost has several counters.
 */

export const TAX_KINDS = {
  land: { name: 'Land tax', neutral: 50 },
  trade: { name: 'Tariffs', neutral: 50, requires: 'currency' },
  church: { name: 'Tithe', neutral: 0, needsFaith: true },
};
export const TARIFFS = {
  goldPerPoint: 1,         // trade gold +1% per point above 50, −1% per point below
  tradePctPerPoint: -0.2,  // merchants trade less: −0.2% route value per point above 50
  stabilityPerPoint: 0.1,  // −5 stability at 100%
};
export const TITHE = {
  goldPerPop: 0.01,        // gold per population a year at 100% (40% of the land tax at 50%)
  stabilityPerPoint: 0.05, // a little from the first point
  steepAbove: 40, steepPerPoint: 0.1, // and more above 40%
};

/** Exemptions: each costs gold and buys something else. */
export const EXEMPTIONS = [
  { id: 'nobility', name: 'Exempt the Nobility', effects: { stability: 4, goldPct: -6 }, text: 'The great families pay no land tax: +4 stability; −6% gold.' },
  { id: 'clergy', name: 'Exempt the Clergy', needsFaith: true, effects: { stability: 3, conversion: 0.02 }, noTithe: true, text: 'The church pays nothing and collects no tithe for the state: +3 stability and faster conversion; no tithe.' },
  { id: 'merchants', name: 'Exempt the Merchant Guilds', requires: 'currency', effects: { tradePct: 10, goldPct: -4 }, text: 'Guild charters waive tolls: +10% trade; −4% gold.' },
  { id: 'settlers', name: 'Exempt Frontier Settlers', effects: { integration: 1, growthPct: 3, goldPct: -4 }, text: 'New lands pay nothing for a generation: +1% new land settled/yr and +3% growth; −4% gold.' },
];

/** Loans: gold now, repaid with interest over a fixed term. */
export const LOANS = {
  term: 10,                  // turns
  maxTurnsOfIncome: 4,       // the most you can owe, in turns of gross gold income
  minLimit: 0,               // a realm without income cannot take new loans
  restructuringPenalty: 0.05, // one bounded charge per outstanding debt
  restructuringIncomeShare: 0.25, // at most a quarter of gross income each turn
  baseRate: 0.25,            // total interest over the term
  techRate: { banking: -0.06, banking_houses: -0.05, accounting: -0.03, economics: -0.03 },
  inflationPerTurnsOfIncome: 1.5, // inflation points per turn of income borrowed
  defaultStability: -10, defaultTurns: 8, // a missed payment
  creditBan: 15,             // turns without credit after a default
};

/** Inflation (0–40): eats gold income (0.5% per point) until it decays. */
export const INFLATION = {
  max: 40,
  decay: 1,                  // points a turn
  techDecay: { banking: 0.5, banking_houses: 0.5, economics: 0.5 },
  hoardTurns: 25,            // gold above this many turns of income is idle money...
  hoardWaste: 0.03,          // ...3% of the idle part is lost each turn to rising prices and grasping hands (never the rest)
  hoardRise: 1.5,            // ...and pushes prices up this much a turn (net +0.5 without banking)
  incomeLossPerPoint: 0.5,   // % of gold income lost per point
};

/** Law upkeep: every law in force costs influence. */
export const LAW_UPKEEP = {
  perLawPerYear: 0.12,       // influence a year per law, × (1 + 0.25 × era)
  free: 1,                   // the first law is free
  techRelief: { civil_service: 0.25, bureaucracy: 0.25 }, // share of upkeep removed
};

export const DECISIONS_R06B = [
  { id: 'currency_reform', name: 'Currency Reform', category: 'economy', requires: 'currency', cost: { influence: 30, gold: 60 }, scaleByEra: true, cooldown: 20, special: 'currency_reform', amount: 15, text: 'Recoin the money: −15 inflation.' },
  { id: 'debt_consolidation', name: 'Consolidate the Debt', category: 'economy', requires: 'banking', cost: { influence: 25 }, cooldown: 20, special: 'debt_consolidation', text: 'Refinance the state\'s loans at half the remaining interest.' },
];
