/**
 * R04 — Laws and decisions: counts, trade-offs, gating, capacity, exclusive groups, specials, AI use and UI.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LAWS, LAW_BY_ID, DECISIONS, TECH_BY_ID, GOVERNMENT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { LAW_CATEGORIES, LAWS_R04 } from '../honor-of-empires/web/src/data/laws_r04.js';
import { lawCapacity, canEnactLaw, applyLawToggle, lapseInvalidLaws, aiLawChoice, aiDecisionChoice, applyR04DecisionSpecial } from '../honor-of-empires/web/src/sim/laws.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { lawsPanelHtml, decisionsPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

const SIM = new URL('../honor-of-empires/web/src/sim/', import.meta.url);
const simSource = readdirSync(SIM).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(f, SIM), 'utf8')).join('\n');
const consumed = (k) => new RegExp(`\\.${k}\\b|\\['${k}'\\]`).test(simSource);

function state({ gov = 'monarchy', era = 'medieval', known = [], laws = [] } = {}) {
  return {
    turn: 20, meta: { seed: 3, nextIds: { gp: 1 } }, playerCivilizationId: 'p',
    civilizations: { c: { id: 'c', alive: true, eraId: era, government: gov, displayName: 'C', stability: 60, aiArchetype: 'economic' }, p: { id: 'p', alive: true, isPlayer: true, eraId: era, government: gov } },
    research: { c: { known: [...known] }, p: { known: [] } }, resources: { c: { influence: 500, gold: 2000, wood: 900, stone: 900, food: 500 } },
    territories: {}, cities: {}, armies: {}, diplomacy: {}, councils: {}, greatPeople: {},
    lawsAndDecisions: { c: { laws: [...laws] }, p: { laws: [] } },
  };
}

test('about 100 laws and 60 decisions, every category covered, every reference valid', () => {
  assert.ok(LAWS.length >= 100, `laws ${LAWS.length}`);
  assert.ok(DECISIONS.filter(d => !d.hidden).length >= 60);
  for (const c of LAW_CATEGORIES) {
    assert.ok(LAWS.some(l => l.category === c), `law category ${c}`);
    assert.ok(DECISIONS.some(d => d.category === c), `decision category ${c}`);
  }
  for (const l of LAWS) {
    if (l.requires) assert.ok(TECH_BY_ID[l.requires], `${l.id} requires ${l.requires}`);
    for (const g of l.govs || []) assert.ok(GOVERNMENT_BY_ID[g], `${l.id} gov ${g}`);
  }
  for (const d of DECISIONS) if (d.requires) assert.ok(TECH_BY_ID[d.requires], `${d.id} requires ${d.requires}`);
  const govSpecific = new Set(LAWS.flatMap(l => l.govs || []));
  assert.ok(govSpecific.size >= 12, 'most governments have laws of their own');
});

test('every new law has a trade-off and every new decision a real cost', () => {
  for (const l of LAWS_R04) {
    const vals = Object.values(l.effects).filter(v => typeof v === 'number');
    const goodWhenNegative = /disasterPct|upkeepPct|piracyPct|mountedCostPct|warExhaustionPct/;
    const signs = Object.entries(l.effects).map(([k, v]) => (goodWhenNegative.test(k) ? -v : v) > 0);
    if (vals.length >= 2) assert.ok(signs.includes(true) && signs.includes(false), `${l.id} has a downside`);
  }
  for (const d of DECISIONS.filter(x => !x.hidden)) assert.ok(Object.keys(d.cost || {}).length, `${d.id} costs something`);
});

test('every law and decision effect key is read by the simulation (adminCapacity is read by R06)', () => {
  const keys = new Set();
  for (const x of [...LAWS, ...DECISIONS]) for (const k of Object.keys(x.effects || {})) keys.add(k);
  const missing = [...keys].filter(k => k !== 'adminCapacity' && !consumed(k));
  assert.deepEqual(missing, []);
});

test('law capacity grows with era, government, techs and council, and blocks overflow', () => {
  const st = state({ era: 'ancient', gov: 'tribal_despotism', known: ['coinage', 'agriculture', 'fishing'] });
  assert.equal(lawCapacity(st, 'c').total, 2);
  applyLawToggle(st, 'c', 'coin_debasement', true);
  applyLawToggle(st, 'c', 'communal_granaries', true);
  st.turn += 10;
  assert.match(String(canEnactLaw(st, 'c', 'fishing_rights')), /No room/);
  st.civilizations.c.eraId = 'medieval'; st.civilizations.c.government = 'republic';
  st.research.c.known.push('code_of_laws', 'civil_service');
  assert.equal(lawCapacity(st, 'c').total, 2 + 3 + 1 + 2);
  assert.equal(canEnactLaw(st, 'c', 'fishing_rights'), true);
});

test('exclusive groups replace, governments gate, and laws lapse with the government', () => {
  const st = state({ gov: 'feudal_monarchy', known: ['code_of_laws', 'feudalism', 'manorialism', 'professional_soldiers'] });
  applyLawToggle(st, 'c', 'conscription', true);
  st.turn += 10;
  assert.equal(canEnactLaw(st, 'c', 'professional_army'), true);
  applyLawToggle(st, 'c', 'professional_army', true);
  assert.deepEqual(st.lawsAndDecisions.c.laws, ['professional_army']);
  assert.equal(canEnactLaw(st, 'c', 'vassal_levies'), true);
  applyLawToggle(st, 'c', 'vassal_levies', true);
  st.civilizations.c.government = 'monarchy';
  assert.deepEqual(lapseInvalidLaws(st, 'c'), ['vassal_levies']);
  assert.match(String(canEnactLaw(st, 'c', 'vassal_levies')), /Only under/);
});

test('orders validate laws through the same rules and respect queued enactments', () => {
  const st = state({ era: 'ancient', gov: 'tribal_despotism', known: ['coinage', 'agriculture', 'fishing'] });
  const a = { type: 'toggle_law', civId: 'c', lawId: 'coin_debasement', on: true, orderId: 'a', expectedTurn: 20 };
  const b = { type: 'toggle_law', civId: 'c', lawId: 'communal_granaries', on: true, orderId: 'b', expectedTurn: 20 };
  const c = { type: 'toggle_law', civId: 'c', lawId: 'fishing_rights', on: true, orderId: 'c2', expectedTurn: 20 };
  assert.equal(validateOrder(a, st, []), true);
  assert.equal(validateOrder(b, st, [a]), true);
  assert.match(String(validateOrder(c, st, [a, b])), /No room/);
});

test('decision specials turn surplus into value', () => {
  const st = state({ known: ['trade_networks'] });
  st.territories = { t1: { id: 't1', owner: 'c', devastation: 60, integration: 40 } };
  const gold = st.resources.c.gold;
  applyR04DecisionSpecial(st, 'c', { special: 'sell_surplus' }, null);
  assert.ok(st.resources.c.gold > gold && st.resources.c.wood < 900);
  applyR04DecisionSpecial(st, 'c', { special: 'rebuild_lands' }, null);
  assert.equal(st.territories.t1.devastation, 20);
  applyR04DecisionSpecial(st, 'c', { special: 'integration_drive', amount: 15 }, null);
  assert.equal(st.territories.t1.integration, 55);
  st.research.c.current = 'banking'; st.research.c.progress = 0;
  applyR04DecisionSpecial(st, 'c', { special: 'research_grant', cost: { gold: 150 } }, null);
  assert.ok(st.research.c.progress > 0);
});

test('AI hooks choose laws and decisions that fit the nation', () => {
  const st = state({ known: ['coinage', 'market_squares', 'banking', 'economics', 'code_of_laws'] });
  const law = aiLawChoice(st, 'c');
  assert.ok(law && law.on && LAW_BY_ID[law.lawId]);
  const dec = aiDecisionChoice(st, 'c', () => true);
  assert.ok(dec && dec.decisionId);
  assert.equal(aiLawChoice(st, 'p'), null, 'never plays for the human');
});

test('live campaign: AI nations enact laws and proclaim decisions; panels render', async () => {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'medieval', selectedNationId: null, people: 'Woodland People', seed: 404 };
  const pv = previewWorld(opts);
  const s = Session.newGame({ settings: opts, people: opts.people, playerName: 'R04', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  for (let i = 0; i < 12; i++) await s.endTurn();
  const st = s.state;
  const ai = Object.values(st.civilizations).filter(c => c.alive && !c.isPlayer && !c.isTribe);
  assert.ok(ai.some(c => st.lawsAndDecisions[c.id].laws.length > 0), 'some AI nation enacted a law');
  assert.ok(ai.some(c => Object.keys(st.lawsAndDecisions[c.id].lastUsed || {}).length > 0), 'some AI nation proclaimed a decision');
  for (const c of ai) assert.ok(st.lawsAndDecisions[c.id].laws.length <= lawCapacity(st, c.id).total, 'AI stays within capacity');
  const html = lawsPanelHtml(st, s.playerId, { probe: () => true }) + decisionsPanelHtml(st, s.playerId, { probe: () => true });
  assert.match(html, /toggle_law/); assert.match(html, /PROCLAIM/); assert.match(html, /IN FORCE/);
});
