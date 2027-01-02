import { shortDuration, shortEconomyMultiplier } from './util.js';
/**
 * R06b — Land tax, tariffs and tithe; exemptions; loans; inflation; law upkeep. Data in data/taxation.js.
 * Stability from taxes is listed in the R06 breakdown (sim/administration.js); gold effects are applied in
 * realmYield (sim/effects.js); loans and inflation are settled each turn in economyAndUpkeep (sim/systems.js).
 */
import { TAX_KINDS, TARIFFS, TITHE, EXEMPTIONS, LOANS, INFLATION, LAW_UPKEEP } from '../data/taxation.js';
import { ERA_BY_ID, TECH_BY_ID } from '../data/rules.js';

const knows = (state, civId, id) => !!state.research?.[civId]?.known?.includes(id);
const round1 = (x) => Math.round(x * 10) / 10;
export const EXEMPTION_BY_ID = Object.fromEntries(EXEMPTIONS.map(e => [e.id, e]));

/* ---------- Rates ---------- */
export function taxesOf(civ) {
  return { land: civ?.taxRate ?? 50, trade: civ?.taxes?.trade ?? TAX_KINDS.trade.neutral, church: civ?.taxes?.church ?? TAX_KINDS.church.neutral };
}
export const exemptionsOf = (civ) => civ?.taxExemptions || [];
const titheBlocked = (civ) => exemptionsOf(civ).some(id => EXEMPTION_BY_ID[id]?.noTithe);

/** Can this tax be set to this rate? true or a reason. */
export function canSetTax(state, civId, kind = 'land', rate) {
  const civ = state.civilizations[civId];
  if (!TAX_KINDS[kind]) return 'Unknown tax';
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return 'Tax rate must be 0–100';
  if (kind === 'land') return true; // tribute and levies precede minted money
  if (kind === 'trade' && !knows(state, civId, 'currency')) return 'Tariffs require Currency';
  if (kind === 'church') { if (!civ.faith) return 'A tithe needs a state faith'; if (titheBlocked(civ) && rate > 0) return 'The clergy are exempt'; }
  return true;
}
export function setTax(state, civId, kind = 'land', rate) {
  const civ = state.civilizations[civId]; const r = Math.round(rate);
  if (kind === 'land') civ.taxRate = r; else { civ.taxes ??= {}; civ.taxes[kind] = r; }
}

/* ---------- Tariffs and tithe ---------- */
/** Tariffs: { goldMult on trade gold, tradePct on route value, stability } */
export function tariffEffects(civ) {
  const t = taxesOf(civ).trade, d = t - TAX_KINDS.trade.neutral;
  const effective = d > 25 ? 25 + (d - 25) * 0.35 : d;
  return { goldMult: 1 + effective * TARIFFS.goldPerPoint / 100, tradePct: d * TARIFFS.tradePctPerPoint, stability: d > 0 ? -round1(d * TARIFFS.stabilityPerPoint) : 0 };
}
/** Tithe gold a year from a population. */
export function titheGold(civ, pop) {
  if (!civ?.faith || titheBlocked(civ)) return 0;
  return pop * TITHE.goldPerPop * taxesOf(civ).church / 100;
}
export function titheStability(civ) {
  if (!civ?.faith || titheBlocked(civ)) return 0;
  const c = taxesOf(civ).church;
  return -round1(c * TITHE.stabilityPerPoint + Math.max(0, c - TITHE.steepAbove) * TITHE.steepPerPoint);
}

/* ---------- Exemptions ---------- */
export function canSetExemption(state, civId, id, on) {
  const civ = state.civilizations[civId]; const e = EXEMPTION_BY_ID[id];
  if (!e) return 'Unknown exemption';
  const has = exemptionsOf(civ).includes(id);
  if (on && has) return 'Already granted'; if (!on && !has) return 'Not granted';
  if (on && e.requires && !knows(state, civId, e.requires)) return `Requires ${TECH_BY_ID[e.requires]?.name ?? e.requires}`;
  if (on && e.needsFaith && !civ.faith) return 'Needs a state faith';
  const last = civ.exemptionChanged?.[id];
  if (last != null && (state.turn || 0) - last < 5) return `Can change again on turn ${last + 5}`;
  return true;
}
export function setExemption(state, civId, id, on) {
  const civ = state.civilizations[civId];
  const list = exemptionsOf(civ).filter(x => x !== id); if (on) list.push(id);
  civ.taxExemptions = list; civ.exemptionChanged ??= {}; civ.exemptionChanged[id] = state.turn || 0;
  if (on && EXEMPTION_BY_ID[id]?.noTithe && civ.taxes) civ.taxes.church = 0;
}
/** Nation-wide modifiers from exemptions and tariffs (added to civMods). */
export function taxationMods(state, civId) {
  const civ = state.civilizations[civId]; const m = {};
  const add = (e) => { for (const [k, v] of Object.entries(e || {})) if (typeof v === 'number') m[k] = (m[k] || 0) + v; };
  for (const id of exemptionsOf(civ)) add(EXEMPTION_BY_ID[id]?.effects);
  const tr = tariffEffects(civ); if (tr.tradePct) add({ tradePct: tr.tradePct });
  return m;
}

/* ---------- Inflation ---------- */
export const inflationOf = (civ) => civ?.inflation || 0;
/** Share of gold income lost to inflation (0..0.2). */
export const inflationLoss = (civ) => inflationOf(civ) * INFLATION.incomeLossPerPoint / 100;
function inflationDecay(state, civId) {
  let d = INFLATION.decay;
  for (const [t, v] of Object.entries(INFLATION.techDecay)) if (knows(state, civId, t)) d += v;
  return d;
}

/* ---------- Loans ---------- */
// One simple debt account; the financing institution evolves with the realm.
const FINANCE = Object.freeze({
 ancient:['Harvest advance',6,2,.36], bronze:['Merchant and temple credit',8,3,.30], iron:['Royal treasury loan',8,3.5,.28], medieval:['Merchant house loan',10,4,.25], renaissance:['Banking house loan',12,5,.22], industrial:['Government bonds',16,6,.18], modern:['Treasury bonds',20,8,.14], future:['Sovereign financing',24,10,.12],
});
export function debtProfile(state,civId){const [name,term,capacity,rate]=FINANCE[state.civilizations?.[civId]?.eraId]||FINANCE.medieval;return {name,term:shortDuration(state,term),baseTerm:term,capacity,rate};}
const normalIncome=(state,gross)=>Math.max(0,Number(gross)||0)/shortEconomyMultiplier(state);
export function debtPressure(state,civId,gross){const c=state.civilizations?.[civId]||{},p=debtProfile(state,civId),owed=Math.max(0,c.debt?.owed||0),arrears=Math.max(0,c.economyStatus?.arrears||0),income=normalIncome(state,gross),ratio=(owed+arrears)/Math.max(1,income*p.capacity),missed=Math.max(c.debt?.missed||0,c.economyMissedTurns||0);
 const stress=Math.min(30,Math.max(0,(ratio-.60)*18)+Math.min(18,missed*3));return {owed,arrears,ratio,missed,stress,stability:Math.round(stress*.65*10)/10,corruption:Math.round(stress*.55*10)/10};}
export function loanRate(state, civId) {
  let r = debtProfile(state,civId).rate + Math.min(.20,Math.max(0,(state.civilizations[civId]?.financialPressure?.ratio||0)-.6)*.10);
  for (const [t, v] of Object.entries(LOANS.techRate)) if (knows(state, civId, t)) r += v;
  return Math.max(0.05, round1(r * 100) / 100);
}
/** The most a nation can still borrow, from its gross gold income per turn. */
export function loanLimit(state, civId, grossPerTurn) {
  const civ = state.civilizations[civId];
  const owed = civ?.debt?.owed || 0;
  const income=normalIncome(state,grossPerTurn),p=debtProfile(state,civId),arrears=civ.economyStatus?.arrears||0;
  return Math.max(0,Math.floor((income*p.capacity-owed-arrears)/(1+loanRate(state,civId))));
}
export function canTakeLoan(state, civId, amount, grossPerTurn) {
  const civ = state.civilizations[civId];
  if (!civ || civ.isTribe) return 'A settled realm is needed for credit';
  if (civ.lastLoanTurn === state.turn) return 'One loan a turn';
  if ((civ.creditBanUntil || 0) > (state.turn || 0)) return `No lender will deal with you until turn ${civ.creditBanUntil}`;
  if (civ.debt?.restructured && civ.debt.owed > 0) return 'Repay or resolve the restructured debt before taking another loan';
  if (!Number.isSafeInteger(amount) || amount < 10) return 'Borrow at least 10 gold';
  const lim = loanLimit(state, civId, grossPerTurn);
  if (amount > lim) return `You can borrow at most ${lim} gold`;
  return true;
}
/** Borrow now; owed = amount × (1 + rate), repaid in equal instalments over the term (added to any debt). */
export function takeLoan(state, civId, amount, grossPerTurn) {
  if (canTakeLoan(state, civId, amount, grossPerTurn) !== true) return false;
  const civ = state.civilizations[civId]; const st = state.resources[civId];
  const owedNew = Math.round(amount * (1 + loanRate(state, civId)));
  const d = civ.debt || { owed: 0, turnsLeft: 0 };
  d.interestRemaining = Math.max(0, d.interestRemaining || 0) + owedNew - amount;
  d.owed = (d.owed || 0) + owedNew; d.turnsLeft = debtProfile(state,civId).term; d.perTurn = Math.ceil(d.owed / d.turnsLeft);
  civ.lastLoanTurn=state.turn; d.kind=debtProfile(state,civId).name; civ.debt = d; st.gold = (st.gold || 0) + amount;
  const turnsOfIncome = amount / Math.max(10, (grossPerTurn || 0) / shortEconomyMultiplier(state));
  civ.inflation = Math.min(INFLATION.max, inflationOf(civ) + turnsOfIncome * LOANS.inflationPerTurnsOfIncome);
  return true;
}
const liability=(civ,kind)=>Math.max(0,kind==='arrears'?civ?.economyStatus?.arrears||0:civ?.debt?.owed||0);
export function canRepay(civ,amount,kind='loan'){if(!['loan','arrears'].includes(kind))return 'Unknown liability';const owed=liability(civ,kind);if(!owed)return 'No debt to repay';return amount==null||Number.isFinite(amount)&&amount>0&&amount<=owed+1e-9?true:'Payment must be positive and no greater than the outstanding debt';}
export function repayCost(civ,amount=null,kind='loan'){return {gold:Math.min(liability(civ,kind),amount??liability(civ,kind))};}
export function applyRepayment(civ,amount,kind='loan'){
 if(kind==='arrears'){civ.economyStatus.arrears=Math.max(0,civ.economyStatus.arrears-amount);if(civ.economyStatus.arrears<1e-9)civ.economyStatus.arrears=0;return;}
 const d=civ.debt;if(!d)return;d.owed=Math.max(0,d.owed-amount);d.interestRemaining=Math.max(0,(d.interestRemaining||0)-amount);if(d.owed<1e-9)clearDebt(civ);else d.perTurn=Math.ceil(d.owed/Math.max(1,d.turnsLeft||1));
}
export function clearDebt(civ) { delete civ.debt; }
export function consolidateDebt(state, civId) {
  const civ = state.civilizations[civId]; const d = civ.debt; if (!d) return false;
  // Legacy saves have no trustworthy interest/principal split. Do not invent forgiveness.
  const discount = d.refinanced ? 0 : Math.floor(Math.min(d.owed, Math.max(0, d.interestRemaining || 0)) / 2);
  d.owed -= discount; d.interestRemaining = Math.max(0, (d.interestRemaining || 0) - discount);
  d.refinanced = true; d.turnsLeft = debtProfile(state,civId).term; d.perTurn = Math.ceil(d.owed / d.turnsLeft);
  return true;
}

/** Each turn, after income: pay the instalment (or default), then move inflation. */
export function treasuryTurn(state, civId, grossPerTurn, { say, addStabilityModifier } = {}) {
  const civ = state.civilizations[civId]; const st = state.resources[civId]; if (!civ || !st) return;
  const now = state.turn || 0;
  const d = civ.debt;
  if (d && d.owed > 0) {
    const normalDue = Math.min(d.owed, d.perTurn || Math.ceil(d.owed / Math.max(1, d.turnsLeft || 1)));
    const stock = Math.max(0, st.gold || 0);
    // Default restructures rather than deletes debt. Existing owed balance is preserved.
    const justDefaulted=!d.restructured && stock < normalDue;
    if (justDefaulted) {
      const penalty = Math.ceil(d.owed * LOANS.restructuringPenalty);
      d.owed += penalty; d.restructured = true;
      d.turnsLeft = shortDuration(state, debtProfile(state,civId).baseTerm * 2); d.perTurn = Math.ceil(d.owed / d.turnsLeft);
      civ.creditBanUntil = now + shortDuration(state, LOANS.creditBan);
      addStabilityModifier?.(state, civId, { id: 'loan_default', label: "Default on the state's loans", amount: LOANS.defaultStability, turns: shortDuration(state, LOANS.defaultTurns), fade: true });
      civ.inflation = Math.min(INFLATION.max, inflationOf(civ) + 5);
      say?.({ kind: 'economy', text: `${civ.displayName}: debt restructured; ${d.owed} gold remains owed. No new credit for ${shortDuration(state, LOANS.creditBan)} turns.`, civIds: [civId], importance: civ.isPlayer ? 3 : 0 });
    }
    const income = Math.max(0, Number(grossPerTurn) || 0);
    const budget = d.restructured ? Math.floor(income * LOANS.restructuringIncomeShare) : normalDue;
    const scheduledDue=Math.min(d.owed,d.restructured?Math.min(d.perTurn,budget):normalDue);
    const payment=Math.min(stock,scheduledDue);
    if(justDefaulted||payment+1e-9<scheduledDue||scheduledDue===0&&d.owed>0){d.missed=(d.missed||0)+1;civ.creditBanUntil=Math.max(civ.creditBanUntil||0,now+shortDuration(state,LOANS.creditBan));}else d.missed=Math.max(0,(d.missed||0)-1);
    if (payment > 0) {
      st.gold -= payment; d.owed -= payment;
      d.interestRemaining = Math.max(0, (d.interestRemaining || 0) - payment);
    }
    if (d.owed <= 0) {
      clearDebt(civ);
      if (civ.isPlayer) say?.({ kind: 'economy', text: "The state's loans are repaid in full.", civIds: [civId], importance: 1 });
    } else {
      d.turnsLeft = d.restructured ? Math.ceil(d.owed / Math.max(1, Math.min(d.perTurn, budget))) : Math.max(1, (d.turnsLeft || 1) - 1);
      if (d.restructured && payment < d.perTurn) civ.creditBanUntil = Math.max(civ.creditBanUntil || 0, now + 1);
    }
  }
  refreshFinancialPressure(state,civId,grossPerTurn,say);
  // inflation: idle hoards push prices up; it decays every turn, faster with banking
  let inf = inflationOf(civ);
  const hoard = (grossPerTurn || 0) > 0 && (st.gold || 0) > grossPerTurn * shortDuration(state, INFLATION.hoardTurns);
  if (hoard) inf += INFLATION.hoardRise; // purchasing power changes; actual treasury is not confiscated
  inf = Math.max(0, inf - inflationDecay(state, civId));
  civ.inflation = inf ? round1(Math.min(INFLATION.max, inf)) : undefined;
  if (!civ.inflation) delete civ.inflation;
}

/** A debt crisis is visible and reversible. No arbitrary bankruptcy game-over or compounding default fines. */
export function refreshFinancialPressure(state,id,gross,say){const c=state.civilizations[id],old=c.financialPressure||{},p=debtPressure(state,id,gross);c.financialPressure=p;if(p.stress>=8&&(old.stress||0)<8&&c.isPlayer)say?.({kind:'warning',text:'Debt crisis: unpaid bills and excessive borrowing are reducing stability and increasing corruption. Reduce expenses, arrange trade or repay debt.',civIds:[id],importance:3});return p;}

/* ---------- Law upkeep ---------- */
export function lawUpkeep(state, civId) {
  const civ = state.civilizations[civId];
  const n = Math.max(0, (state.lawsAndDecisions?.[civId]?.laws?.length || 0) - LAW_UPKEEP.free);
  if (!n) return 0;
  let relief = 0; for (const [t, v] of Object.entries(LAW_UPKEEP.techRelief)) if (knows(state, civId, t)) relief += v;
  const era = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  return round1(n * LAW_UPKEEP.perLawPerYear * (1 + 0.25 * era) * Math.max(0, 1 - relief) * 100) / 100;
}

/* ---------- Decision specials ---------- */
export function applyTaxDecisionSpecial(state, civId, d, say) {
  const civ = state.civilizations[civId];
  switch (d.special) {
    case 'currency_reform': civ.inflation = Math.max(0, inflationOf(civ) - (d.amount || 15)); if (!civ.inflation) delete civ.inflation; if (civ.isPlayer) say?.({ kind: 'economy', text: `The coinage is reformed: inflation falls to ${inflationOf(civ)}.`, civIds: [civId], importance: 1 }); return true;
    case 'debt_consolidation': { const ok = consolidateDebt(state, civId); if (civ.isPlayer) say?.({ kind: 'economy', text: ok ? `The debt is refinanced: ${civ.debt.owed} gold still owed.` : 'There is no debt to consolidate.', civIds: [civId], importance: 1 }); return true; }
    default: return false;
  }
}

/* ---------- AI ---------- */
/** What an AI nation does with its treasury this turn: orders to validate and queue. */
/** The land tax a careful treasurer aims at. Wartime and expansion need revenue; prosperous and unstable realms buy calm. */
export function landTaxWish({ stability, stress, atWar, perProvince, militaristic }) {
  return stability < 40 ? 30 : stability < 50 ? 40 : stress ? (stability >= 60 ? 75 : 60) : atWar && perProvince < 120 && stability >= 55 ? 70 : perProvince > 220 ? 40 : militaristic && stability >= 65 ? 60 : 50;
}
export function aiTreasuryOrders(state, civId, grossPerTurn, { official = false } = {}) {
  const civ = state.civilizations[civId]; const st = state.resources[civId] || {};
  if (!civ || (civ.isPlayer && !official) || civ.isTribe) return [];
  const out = [];
  if(civ.economyStatus?.unpaid>0 && (civ.stability??60)>=50 && taxesOf(civ).land<75)out.push({type:'set_tax',kind:'land',rate:Math.min(75,taxesOf(civ).land+10)});
  if (civ.debt && (st.gold || 0) > civ.debt.owed * 2) out.push({ type: 'repay_loan' });
  else if (!civ.debt && (st.gold || 0) < 40 && grossPerTurn > 20 && inflationOf(civ) < 10) {
    const amount = Math.floor(Math.min(loanLimit(state, civId, grossPerTurn), grossPerTurn * 3));
    if (canTakeLoan(state, civId, amount, grossPerTurn) === true) out.push({ type: 'take_loan', amount });
  }
  if (knows(state,civId,'currency') && Object.entries(state.diplomacy || {}).some(([key,r])=>key.split('|').includes(civId)&&r.trade)) {
    const desired=(civ.stability??60)<45?25:(st.gold||0)<Math.max(40,grossPerTurn*2)?65:50;
    if (Math.abs(taxesOf(civ).trade-desired)>=10) out.push({type:'set_tax',kind:'trade',rate:desired});
  }
  if (civ.faith && !titheBlocked(civ) && taxesOf(civ).church === 0 && (civ.stability ?? 60) >= 65) out.push({ type: 'set_tax', kind: 'church', rate: 20 });
  if (civ.faith && taxesOf(civ).church > 0 && (civ.stability ?? 60) < 40) out.push({ type: 'set_tax', kind: 'church', rate: 0 });
  return out;
}

/** Everything the treasury panel shows. */
export function treasurySummary(state, civId, ry) {
  const civ = state.civilizations[civId];
  return { taxes: taxesOf(civ), tariffs: tariffEffects(civ), titheStability: titheStability(civ), exemptions: exemptionsOf(civ), debt: civ.debt || null, rate: loanRate(state, civId), inflation: inflationOf(civ), inflationLoss: inflationLoss(civ), lawUpkeep: lawUpkeep(state, civId), creditBanUntil: civ.creditBanUntil || null, profile:debtProfile(state,civId),pressure:civ.financialPressure||debtPressure(state,civId,ry.gold||0), ry };
}
