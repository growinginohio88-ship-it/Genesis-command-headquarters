/**
 * R06 — Governing capacity, the stability breakdown, taxes, timed modifiers, unrest, rebels and separatists.
 * Mark's rule: penalties never just punish; every one has several counters. Territory size especially.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TECH_BY_ID, GOVERNMENT_BY_ID, DECISION_BY_ID, LAW_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { ADMIN, ADMIN_TECHS, ADMIN_GOVERNMENT, TAX_TOLERANCE_TECHS, TAX_TOLERANCE_GOVERNMENT, REBELS, SEPARATISTS } from '../honor-of-empires/web/src/data/administration.js';
import { adminCapacity, stabilityBreakdown, taxEffects, addStabilityModifier, unrestLoss, unrestTurn, restlessnessCauses, applyAdminDecisionSpecial, aiAdminDecisionValue } from '../honor-of-empires/web/src/sim/administration.js';
import { nationStability, realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { lawCapacity, aiDecisionChoice } from '../honor-of-empires/web/src/sim/laws.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { stabilityPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

const SRC = new URL('../honor-of-empires/web/src/', import.meta.url);
const simSource = readdirSync(new URL('sim/', SRC)).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL('sim/' + f, SRC), 'utf8')).join('\n');

// A small world on real map ids: a capital and its neighbours, so adjacency and cultures are real.
function world({ n = 12, era = 'medieval', gov = 'monarchy', known = [], laws = [], tax = 50, stability = 60, culture = null } = {}) {
  const ids = []; const seen = new Set(); const queue = [MAP.ids[100]];
  while (queue.length && ids.length < n) { const id = queue.shift(); if (seen.has(id)) continue; seen.add(id); ids.push(id); for (const a of terr(id)?.adj || []) if (!seen.has(a)) queue.push(a); }
  const cap = ids[0];
  const territories = {}; for (const id of ids) territories[id] = { id, owner: 'c', pop: 10, integration: 100, cultureId: culture ?? terr(cap).cultureId, faith: null, devastation: 0, roads: 0 };
  const cities = { [cap]: { territoryId: cap, name: 'Capital', level: 3, buildings: [], garrison: { militia: 2 } } };
  return {
    turn: 30, meta: { seed: 7, nextIds: { civ: 50, gp: 1, army: 1 } }, playerCivilizationId: 'c',
    civilizations: { c: { id: 'c', alive: true, isPlayer: true, displayName: 'Testland', eraId: era, government: gov, capitalId: cap, taxRate: tax, stability, color: { h: 10, s: 50, l: 50 }, people: null } },
    research: { c: { known: [...known] } }, resources: { c: { influence: 500, gold: 2000, wood: 500, stone: 500, food: 500, manpower: 5 } },
    territories, cities, armies: {}, diplomacy: {}, councils: {}, greatPeople: {}, lawsAndDecisions: { c: { laws: [...laws] } }, nationTransformations: {}, organisations: {}, wonders: { built: {} },
  };
}
const ids = (st) => Object.keys(st.territories);

test('every effect key in the game data is read by the simulation (adminCapacity and taxTolerance included)', async () => {
  const consumed = (k) => new RegExp(`\\.${k}\\b|\\['${k}'\\]`).test(simSource) || (/^role_/.test(k) && simSource.includes("cm['role_' +"));
  const keys = new Map(); const seen = new Set();
  const walk = (x, where, depth) => {
    if (!x || typeof x !== 'object' || seen.has(x) || depth > 6) return; seen.add(x);
    for (const [k, v] of Object.entries(x)) {
      if (/^(effects|baseEffects|governor|general|leader)$/.test(k) && v && typeof v === 'object' && !Array.isArray(v)) for (const [ek, ev] of Object.entries(v)) if (typeof ev === 'number') keys.set(ek, where);
      walk(v, where, depth + 1);
    }
  };
  for (const f of readdirSync(new URL('data/', SRC)).filter(f => f.endsWith('.js'))) {
    const mod = await import(new URL('data/' + f, SRC));
    for (const [name, v] of Object.entries(mod)) if (!(f === 'roster.js' && name === 'BUNDLE_GOVERNMENTS')) walk(v, `${f}:${name}`, 0); // the bundle's government table is reference data, not wired
  }
  const missing = [...keys].filter(([k]) => !consumed(k)).map(([k, w]) => `${k} (${w})`);
  assert.deepEqual(missing, []);
  assert.ok(keys.has('adminCapacity') && keys.has('taxTolerance'));
});

test('capacity data references real techs and governments', () => {
  for (const id of [...Object.keys(ADMIN_TECHS), ...Object.keys(TAX_TOLERANCE_TECHS)]) assert.ok(TECH_BY_ID[id], `tech ${id}`);
  for (const id of [...Object.keys(ADMIN_GOVERNMENT), ...Object.keys(TAX_TOLERANCE_GOVERNMENT)]) assert.ok(GOVERNMENT_BY_ID[id], `government ${id}`);
  for (const g of Object.keys(GOVERNMENT_BY_ID)) assert.ok(g in ADMIN_GOVERNMENT, `capacity for ${g}`);
  for (const id of ['martial_law', 'regional_autonomy', 'amnesty']) assert.ok(DECISION_BY_ID[id], id);
});

test('territory size: at least eight separate ways raise capacity or lighten the load', () => {
  const base = world({ n: 30, era: 'ancient', gov: 'tribal_council' });
  const cap0 = adminCapacity(base, 'c');
  const gains = {
    era: (s) => { s.civilizations.c.eraId = 'renaissance'; },
    government: (s) => { s.civilizations.c.government = 'absolute_monarchy'; },
    technology: (s) => { s.research.c.known.push('civil_service', 'bureaucracy'); },
    law: (s) => { s.lawsAndDecisions.c.laws.push('provincial_administration'); },
    decision: (s) => { s.lawsAndDecisions.c.active = [{ id: 'land_survey', until: 99 }]; },
    governors: (s) => { s.greatPeople.g1 = { id: 'g1', civId: 'c', alive: true, trait: 'administrator', role: 'governor' }; s.territories[ids(s)[3]].governorId = 'g1'; },
    cities: (s) => { for (const id of ids(s).slice(1, 5)) s.cities[id] = { territoryId: id, name: id, level: 3, buildings: [], garrison: {} }; },
  };
  for (const [name, fn] of Object.entries(gains)) { const s = structuredClone(base); fn(s); assert.ok(adminCapacity(s, 'c').capacity > cap0.capacity, `${name} raises capacity`); }
  const roads = structuredClone(base); for (const t of Object.values(roads.territories)) t.roads = 1;
  assert.ok(adminCapacity(roads, 'c').load < cap0.load, 'roads lighten the load');
  const colonies = structuredClone(base); for (const id of ids(colonies).slice(5)) colonies.territories[id].colony = true;
  assert.ok(adminCapacity(colonies, 'c').load < cap0.load, 'colonies weigh half');
});

test('size never costs more than 15, and a developed large realm holds its land', () => {
  const sprawl = world({ n: 80, era: 'ancient', gov: 'tribal_council' });
  assert.equal(adminCapacity(sprawl, 'c').penalty, ADMIN.overloadCap);
  const developed = world({ n: 45, era: 'industrial', gov: 'constitutional_monarchy', known: Object.keys(ADMIN_TECHS).filter(t => TECH_BY_ID[t].era !== 'modern' && TECH_BY_ID[t].era !== 'future') });
  for (const t of Object.values(developed.territories)) t.roads = 1;
  for (const id of ids(developed).slice(1, 7)) developed.cities[id] = { territoryId: id, name: id, level: 3, buildings: [], garrison: {} }; // a few regional cities
  assert.equal(adminCapacity(developed, 'c').penalty, 0, JSON.stringify(adminCapacity(developed, 'c')));
  // the old rule cost (45 − 8) × 0.8 = 29.6 stability
});

test('taxes: above 50% cost stability and growth, tolerance and lower rates counter it', () => {
  const s = world({ tax: 80 });
  const t80 = taxEffects(s, 'c');
  assert.ok(t80.stability < 0 && t80.growthPct < 0);
  s.research.c.known.push('tax_surveys', 'accounting');
  const tol = taxEffects(s, 'c'); assert.ok(tol.stability > t80.stability && tol.tolerance === 8);
  s.lawsAndDecisions.c.laws.push('progressive_tax');
  assert.ok(taxEffects(s, 'c').stability > tol.stability, 'the law adds tolerance');
  s.civilizations.c.taxRate = 30; assert.ok(taxEffects(s, 'c').stability > 0, 'light taxes buy calm');
  const st = world({ tax: 100 }); const row = stabilityBreakdown(st, 'c').rows.find(r => r.kind === 'tax');
  assert.ok(row && row.value <= -12, 'the breakdown shows the tax row');
});

test('unintegrated land and wars are capped; the breakdown adds up to the stability', () => {
  const s = world({ n: 20 });
  for (const id of ids(s).slice(1)) s.territories[id].integration = 0; // 19 × 4 = 76 under the old rule
  s.diplomacy = { 'a|c': { status: 'war' }, 'b|c': { status: 'war' }, 'c|d': { status: 'war' }, 'c|e': { status: 'war' }, 'c|f': { status: 'war' } };
  const b = stabilityBreakdown(s, 'c');
  assert.equal(b.rows.find(r => r.kind === 'integration').value, -ADMIN.unintegratedCap);
  assert.equal(b.rows.find(r => r.kind === 'war').value, -ADMIN.warCap);
  assert.equal(Math.max(0, Math.min(100, Math.round(b.rows.reduce((a, r) => a + r.value, 0)))), b.total);
  assert.equal(nationStability(s, 'c'), b.total);
});

test('spy, battle and government-change effects last instead of vanishing at the next recalculation', () => {
  const s = world();
  const before = nationStability(s, 'c');
  addStabilityModifier(s, 'c', { id: 'incite_rebels:x', label: 'Foreign-funded insurgents', amount: -12, turns: 6, fade: true });
  assert.equal(nationStability(s, 'c'), before - 12);
  s.turn += 3; assert.equal(nationStability(s, 'c'), before - 6, 'fades evenly');
  s.turn += 3; assert.equal(nationStability(s, 'c'), before, 'gone after 6 turns');
  for (const f of ['espionage.js', 'battle_reports.js', 'orders.js']) assert.match(readFileSync(new URL('sim/' + f, SRC), 'utf8'), /addStabilityModifier\(/, f);
});

test('the hidden AI gold-to-research grant and the hidden AI stability nudge are gone', () => {
  const sys = readFileSync(new URL('sim/systems.js', SRC), 'utf8');
  assert.doesNotMatch(sys, /grant \* 0\.025/);
  assert.doesNotMatch(sys, /civ\.stability = Math\.min\(95, civ\.stability \+ 1\)/);
  const s = world({ known: ['philosophy'] }); s.civilizations.c.isPlayer = false; s.resources.c.gold = 5000; s.research.c.current = 'banking';
  const d = aiDecisionChoice(s, 'c', () => true);
  assert.ok(d, 'a rich AI still spends gold on a visible decision');
});

test('unrest: below 40 stability output falls, martial law halves the loss', () => {
  const s = world({ stability: 20 });
  assert.equal(unrestLoss(s, 'c'), 0.1);
  const y = realmYield(s, 'c'); assert.equal(y.unrestLoss, 0.1);
  s.civilizations.c.martialLawUntil = s.turn + 3; assert.equal(unrestLoss(s, 'c'), 0.05);
  s.civilizations.c.stability = 45; assert.equal(unrestLoss(s, 'c'), 0);
});

test('rebels: the most restless province rises, with its causes; troops, a governor, amnesty and recovery end it', () => {
  const s = world({ n: 10, stability: 5 });
  const far = ids(s)[6]; s.territories[far].integration = 30; s.territories[far].cultureId = 'zz';
  let rose = null;
  for (let i = 0; i < 40 && !rose; i++) { s.turn++; s.civilizations.c.lastRevolt = -99; unrestTurn(s, {}); rose = Object.values(s.territories).find(t => t.revolt); }
  assert.ok(rose, 'a revolt starts at low stability');
  assert.ok(rose.revolt.armyId && s.armies[rose.revolt.armyId]?.rebelArmy, 'rebels take the field as a real army');
  assert.equal(s.diplomacy[[s.armies[rose.revolt.armyId].owner, 'c'].sort().join('|')].status, 'war', 'the uprising is a civil war');
  assert.equal(rose.id, far, 'the most restless province rises first');
  assert.ok(rose.revolt.causes.includes('Another culture than the capital'));
  assert.notEqual(rose.id, s.civilizations.c.capitalId);
  assert.ok(restlessnessCauses(s, s.territories[s.civilizations.c.capitalId], s.civilizations.c).length === 0, 'the capital never rises');
  // troops at least as strong as the rebels put it down within two turns
  const troops = structuredClone(s); troops.armies.a1 = { id: 'a1', owner: 'c', territoryId: far, units: { spearmen: 20 } };
  troops.turn++; unrestTurn(troops, {}); troops.turn++; unrestTurn(troops, {});
  assert.equal(troops.territories[far].revolt, undefined, 'troops suppress the revolt');
  const recovered = structuredClone(s); recovered.civilizations.c.stability = 45; recovered.turn++; unrestTurn(recovered, {});
  assert.equal(recovered.territories[far].revolt, undefined, 'stability 40 ends every revolt');
  const pardoned = structuredClone(s); applyAdminDecisionSpecial(pardoned, 'c', { special: 'amnesty' }, null);
  assert.equal(pardoned.territories[far].revolt, undefined, 'amnesty ends it');
  const autonomy = structuredClone(s); applyAdminDecisionSpecial(autonomy, 'c', { special: 'regional_autonomy' }, null);
  assert.ok(!autonomy.territories[far].revolt && autonomy.territories[far].autonomyUntil > autonomy.turn, 'autonomy ends it and lightens the load');
  assert.ok(aiAdminDecisionValue(s, 'c', DECISION_BY_ID.amnesty) > 0, 'the AI wants an amnesty while provinces are in revolt');
});

test('separatists: a long revolt in a foreign or unintegrated province breaks away; core land never does', () => {
  const s = world({ n: 10, stability: 5 });
  const far = ids(s)[6]; s.territories[far].integration = 30; s.territories[far].cultureId = 'zz';
  s.territories[far].revolt = { civId: 'c', since: s.turn, turns: 0, progress: 0, idle: 0, causes: [] };
  const news = [];
  for (let i = 0; i < SEPARATISTS.revoltTurns + 1; i++) { s.turn++; s.civilizations.c.lastRevolt = s.turn; unrestTurn(s, { say: (n) => news.push(n), relation: (st, a, b) => (st.diplomacy[[a, b].sort().join('|')] ??= { status: 'peace', opinion: 0 }) }); }
  const owner = s.territories[far].owner;
  assert.notEqual(owner, 'c', 'the province broke away');
  assert.equal(s.civilizations[owner].separatistOf, 'c');
  assert.ok(news.some(n => /will declare independence/.test(n.text)), 'the ruler was warned first');
  const core = world({ n: 10, stability: 5 });
  const home = ids(core)[6];
  core.territories[home].revolt = { civId: 'c', since: core.turn, turns: 0, progress: 0, idle: 0, causes: [] };
  for (let i = 0; i < SEPARATISTS.revoltTurns + 2; i++) { core.turn++; core.civilizations.c.lastRevolt = core.turn; unrestTurn(core, {}); }
  assert.equal(core.territories[home].owner, 'c', 'integrated land of the ruler\'s own culture never secedes');
});

test('a council Speaker really adds a law slot', () => {
  const s = world({ era: 'renaissance', gov: 'constitutional_monarchy' });
  const before = lawCapacity(s, 'c').total;
  s.greatPeople.sp = { id: 'sp', civId: 'c', alive: true, trait: 'diplomat', role: 'council', tier: 5, careerXp: 999 };
  s.councils.c = { 'g:speaker': 'sp' };
  assert.equal(lawCapacity(s, 'c').total, before + 1, 'exactly one slot, however senior the Speaker');
});

test('live campaign: stability, revolts and the panel work end to end', async () => {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'medieval', selectedNationId: null, people: 'Woodland People', seed: 606 };
  const pv = previewWorld(opts);
  const s = Session.newGame({ settings: opts, people: opts.people, playerName: 'R06', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  const victim = Object.values(s.state.civilizations).filter(c => c.alive && !c.isPlayer && !c.isTribe).sort((a, b) => (a.id < b.id ? -1 : 1))[0].id;
  const rebelTid = Object.values(s.state.territories).find(t => t.owner === victim && t.id !== s.state.civilizations[victim].capitalId).id;
  s.commitImmediate(d => {
    d.civilizations[victim].stabilityMods = [{ id: 'test', label: 'Test crisis', amount: -25, from: d.turn, until: d.turn + 40 }];
    d.territories[rebelTid].revolt = { civId: victim, since: d.turn, turns: 0, progress: 0, idle: 0, causes: ['Test'] };
    return { ok: true };
  });
  for (let i = 0; i < 10; i++) await s.endTurn();
  const st = s.state;
  for (const c of Object.values(st.civilizations)) if (c.alive) assert.ok(c.stability >= 0 && c.stability <= 100);
  const crisis = stabilityBreakdown(st, victim).rows.find(r => /Test crisis/.test(r.label));
  assert.ok(crisis && crisis.value === -25, 'the crisis is still counted ten turns later');
  const r = st.territories[rebelTid].revolt;
  assert.ok(!r || (r.turns >= 1 && r.strength >= REBELS.minStrength), 'the revolt is either over or tracked turn by turn');
  if (st.civilizations[victim].stability >= REBELS.endAbove) assert.equal(r, undefined, 'stability 40 or more ends it');
  const html = stabilityPanelHtml(st, s.playerId, { probe: () => true }) + stabilityPanelHtml(st, victim, { probe: () => true });
  assert.match(html, /GOVERNING CAPACITY/); assert.match(html, /TAXES/); assert.match(html, /SEPARATISTS/);
});


test('severe provincial grievances can cause a localized revolt despite national stability of 52', () => {
  const s = world({n:10, stability:52});
  const far = Object.keys(s.territories).find(id=>id!==s.civilizations.c.capitalId);
  s.territories[far].integration=10;
  s.territories[far].devastation=60;
  for(let i=0;i<50&&!s.territories[far].revolt;i++){s.turn++;unrestTurn(s,{});}
  assert.ok(s.territories[far].revolt?.local);
});
