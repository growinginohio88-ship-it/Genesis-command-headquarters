/**
 * R06b — Land tax, tariffs and tithe; exemptions; loans; inflation; law upkeep.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TECH_BY_ID, DECISION_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { EXEMPTIONS, LOANS, INFLATION, LAW_UPKEEP } from '../honor-of-empires/web/src/data/taxation.js';
import { tariffEffects, titheGold, titheStability, taxationMods, canSetTax, canTakeLoan, takeLoan, loanLimit, loanRate, treasuryTurn, lawUpkeep, applyTaxDecisionSpecial, aiTreasuryOrders } from '../honor-of-empires/web/src/sim/taxation.js';
import { stabilityBreakdown, addStabilityModifier } from '../honor-of-empires/web/src/sim/administration.js';
import { realmYield, civMods } from '../honor-of-empires/web/src/sim/effects.js';
import { validateOrder, applyOrder, grossGoldPerTurn } from '../honor-of-empires/web/src/sim/orders.js';
import { terr, MAP } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { treasuryPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

function world({ known = ['currency'], faith = 'hellenic_polytheism', era = 'medieval' } = {}) {
  const cap = MAP.ids[100]; const ids = [cap, ...terr(cap).adj.slice(0, 4)];
  const territories = {}; for (const id of ids) territories[id] = { id, owner: 'c', pop: 40, integration: 100, cultureId: terr(cap).cultureId, devastation: 0, roads: 0 };
  return {
    turn: 20, meta: { seed: 3, nextIds: { civ: 9 } }, playerCivilizationId: 'c',
    civilizations: { c: { id: 'c', alive: true, isPlayer: true, displayName: 'Taxland', eraId: era, government: 'monarchy', capitalId: cap, taxRate: 50, stability: 60, faith, color: { h: 1, s: 1, l: 1 } } },
    research: { c: { known: [...known] } }, resources: { c: { gold: 100, influence: 100, food: 100, wood: 100, stone: 100, manpower: 1 } },
    territories, cities: { [cap]: { territoryId: cap, name: 'Capital', level: 2, buildings: [], garrison: {} } }, armies: {}, diplomacy: {}, councils: {}, greatPeople: {},
    lawsAndDecisions: { c: { laws: [] } }, nationTransformations: {}, organisations: {}, wonders: { built: {} }, trade: { routes: {} },
  };
}
const order = (st, o) => ({ orderId: `t-${Math.random()}`, expectedTurn: st.turn, civId: 'c', ...o });

test('data references real techs and decisions', () => {
  for (const e of EXEMPTIONS) if (e.requires) assert.ok(TECH_BY_ID[e.requires], e.id);
  for (const t of [...Object.keys(LOANS.techRate), ...Object.keys(INFLATION.techDecay), ...Object.keys(LAW_UPKEEP.techRelief)]) assert.ok(TECH_BY_ID[t], t);
  assert.ok(DECISION_BY_ID.currency_reform && DECISION_BY_ID.debt_consolidation);
});

test('three taxes: tariffs scale trade gold at a cost, the tithe needs a faith and costs a little calm', () => {
  const st = world();
  assert.equal(tariffEffects(st.civilizations.c).goldMult, 1, '50% tariffs are neutral');
  st.civilizations.c.taxes = { trade: 80 };
  const t = tariffEffects(st.civilizations.c); assert.ok(t.goldMult > 1 && t.tradePct < 0 && t.stability < 0);
  assert.equal(titheGold(st.civilizations.c, 100), 0, 'no tithe by default');
  st.civilizations.c.taxes.church = 30;
  assert.ok(titheGold(st.civilizations.c, 100) > 0 && titheStability(st.civilizations.c) < 0);
  const rows = stabilityBreakdown(st, 'c').rows.filter(r => r.kind === 'tax').map(r => r.label);
  assert.ok(rows.some(l => /Tariffs/.test(l)) && rows.some(l => /Tithe/.test(l)));
  const noFaith = world({ faith: null });
  assert.match(String(canSetTax(noFaith, 'c', 'church', 20)), /faith/);
  assert.match(String(canSetTax(world({ known: [] }), 'c', 'trade', 60)), /Currency/);
  const y0 = realmYield(world(), 'c').gold; assert.ok(realmYield(st, 'c').gold > y0, 'the tithe adds gold');
});

test('orders set each tax and validate it', () => {
  const st = world();
  for (const [kind, rate] of [['land', 60], ['trade', 70], ['church', 20]]) {
    const o = order(st, { type: 'set_tax', kind, rate }); assert.equal(validateOrder(o, st, []), true, kind); applyOrder(st, o, {});
  }
  assert.equal(st.civilizations.c.taxRate, 60); assert.equal(st.civilizations.c.taxes.trade, 70); assert.equal(st.civilizations.c.taxes.church, 20);
  const legacy = order(st, { type: 'set_tax', rate: 40 }); assert.equal(validateOrder(legacy, st, []), true); applyOrder(st, legacy, {});
  assert.equal(st.civilizations.c.taxRate, 40, 'old saves and the old UI still set the land tax');
});

test('exemptions trade gold for calm, faith, trade or growth; the clergy exemption ends the tithe', () => {
  const st = world(); st.civilizations.c.taxes = { church: 30 };
  const o = order(st, { type: 'set_tax_exemption', exemptionId: 'clergy', on: true });
  assert.equal(validateOrder(o, st, []), true); applyOrder(st, o, {});
  assert.equal(st.civilizations.c.taxes.church, 0);
  assert.match(String(canSetTax(st, 'c', 'church', 20)), /exempt/);
  const m = taxationMods(st, 'c'); assert.ok(m.stability > 0 && m.conversion > 0);
  assert.ok(civMods(st, 'c').conversion > 0, 'exemptions reach civMods');
  assert.match(String(validateOrder(order(st, { type: 'set_tax_exemption', exemptionId: 'clergy', on: false }), st, [])), /turn/, 'a 5-turn cooldown');
});

test('loans: borrow within a limit, repay in instalments, or default with a recoverable penalty', () => {
  const st = world(); const gross = 50;
  assert.equal(loanLimit(st, 'c', gross), Math.floor(gross * LOANS.maxTurnsOfIncome / (1 + loanRate(st, 'c'))));
  assert.match(String(canTakeLoan(st, 'c', 99999, gross)), /at most/);
  const rich = world({ known: ['currency', 'banking'] }); assert.ok(loanRate(rich, 'c') < loanRate(st, 'c'), 'banking lowers interest');
  assert.equal(takeLoan(st, 'c', 160, gross), true);
  const d = st.civilizations.c.debt; assert.ok(d.owed > 160 && d.perTurn > 0); assert.equal(st.resources.c.gold, 260);
  assert.ok(st.civilizations.c.inflation > 0, 'borrowing raises inflation');
  const initialOwed=d.owed;
  treasuryTurn(st, 'c', gross, { addStabilityModifier }); assert.ok(st.civilizations.c.debt.owed < initialOwed && st.resources.c.gold < 260, 'an instalment is paid');
  const beforeDefault=d.owed;
  st.resources.c.gold = 0; treasuryTurn(st, 'c', gross, { addStabilityModifier });
  assert.ok(st.civilizations.c.debt.restructured && d.owed >= beforeDefault, 'default retains the debt');
  const afterDefault=d.owed;
  st.turn++; treasuryTurn(st,'c',0,{addStabilityModifier});
  assert.equal(d.owed,afterDefault,'zero-income repeated defaults do not compound');
  st.resources.c.gold=50; st.turn++; treasuryTurn(st,'c',gross,{});
  assert.ok(d.owed<afterDefault && st.resources.c.gold>=37,'repayment resumes within the income budget');
  const saved=JSON.parse(JSON.stringify(st));
  assert.equal(saved.civilizations.c.debt.owed,d.owed);
  assert.ok(st.civilizations.c.creditBanUntil > st.turn);
  assert.ok(stabilityBreakdown(st, 'c').rows.some(r => /Default/.test(r.label)), 'the default shows in the breakdown and fades');
  assert.match(String(canTakeLoan(st, 'c', 50, gross)), /No lender/);
});

test('inflation eats gold income and decays; currency reform cuts it', () => {
  const st = world(); const base = realmYield(st, 'c').gold;
  st.civilizations.c.inflation = 20;
  assert.ok(realmYield(world(), 'c').gold === base);
  const st2 = world(); st2.civilizations.c.inflation = 20; assert.ok(realmYield(st2, 'c').gold < base * 0.95);
  treasuryTurn(st2, 'c', 50, {}); assert.equal(st2.civilizations.c.inflation, 19);
  applyTaxDecisionSpecial(st2, 'c', { special: 'currency_reform', amount: 15 }, null); assert.equal(st2.civilizations.c.inflation, 4);
  const hoard = world(); hoard.resources.c.gold = 50 * INFLATION.hoardTurns + 100; hoard.civilizations.c.inflation = 2;
  treasuryTurn(hoard, 'c', 50, {}); assert.equal(hoard.civilizations.c.inflation, 2.5, 'idle hoards push prices up');
});

test('laws cost influence upkeep, the first is free, administration techs relieve it', () => {
  const st = world(); st.lawsAndDecisions.c.laws = ['a', 'b', 'c'];
  const up = lawUpkeep(st, 'c'); assert.ok(up > 0);
  st.research.c.known.push('civil_service', 'bureaucracy'); assert.ok(lawUpkeep(st, 'c') < up);
  st.lawsAndDecisions.c.laws = ['a']; assert.equal(lawUpkeep(st, 'c'), 0);
});

test('AI uses loans and the tithe through ordinary orders', () => {
  const st = world(); st.civilizations.c.isPlayer = false; st.resources.c.gold = 10; st.civilizations.c.stability = 70;
  for (const t of Object.values(st.territories)) t.pop = 400; // a realm with real income
  const orders = aiTreasuryOrders(st, 'c', grossGoldPerTurn(st, 'c'));
  assert.ok(orders.some(o => o.type === 'take_loan') && orders.some(o => o.type === 'set_tax' && o.kind === 'church'));
  for (const o of orders) assert.equal(validateOrder(order(st, o), st, []), true, o.type);
});

test('live campaign: treasury runs for 8 turns and the panel renders', async () => {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'renaissance', selectedNationId: null, people: 'Woodland People', seed: 77 };
  const pv = previewWorld(opts);
  const s = Session.newGame({ settings: opts, people: opts.people, playerName: 'R06b', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  const pid = s.playerId;
  s.commitImmediate(d => { d.civilizations[pid].taxes = { trade: 70 }; return { ok: true }; });
  for (let i = 0; i < 8; i++) await s.endTurn();
  const st = s.state;
  for (const c of Object.values(st.civilizations)) if (c.alive) { assert.ok(Number.isFinite(st.resources[c.id].gold) && st.resources[c.id].gold >= 0); if (c.inflation) assert.ok(c.inflation <= INFLATION.max); }
  const html = treasuryPanelHtml(st, pid, { probe: () => true });
  assert.match(html, /TARIFFS · (<output>)?70%/); assert.match(html, /LOANS/); assert.match(html, /INFLATION/); assert.match(html, /LAW UPKEEP/);
});
