// CEO decisions of 22 December 2026: ways to spend gold, siege options through technology, corruption by size, peace
// terms from the losing side, historical openings and the two sea canals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { validateOrder, orderCost } from '../honor-of-empires/web/src/sim/orders.js';
import { fleetNeighbors, canalLinks, voyagePath, withCanals, pointOf } from '../honor-of-empires/web/src/sim/sea.js';
import { CANALS, CANAL_DECISIONS, CANAL_EVENTS, CANAL_RULES } from '../honor-of-empires/web/src/data/canals.js';
import { canalEffects, canalState, canalProgress, canalDecisionShown } from '../honor-of-empires/web/src/sim/canals.js';
import { PROGRAMMES, FUNDING, OVERTIME, COMPANIES, LAND_SALE, GREAT_PROJECTS } from '../honor-of-empires/web/src/data/spending.js';
import { programmeShare, overtimePrice, landPrice, canBuyLand, companyOffer } from '../honor-of-empires/web/src/sim/spending.js';
import { SIEGE_WORKS, SIEGE_ANSWERS } from '../honor-of-empires/web/src/data/siege_works.js';
import { formOf, canSiegeWork, canSiegeAnswer, siegeWorkEffects, siegeEffectText } from '../honor-of-empires/web/src/sim/siege_works.js';
import { corruptionPressure, corruptionFromSize } from '../honor-of-empires/web/src/sim/corruption.js';
import { evaluatePeaceDeal, executePeaceDeal, peaceBudget, dealValue, refusesWhitePeace } from '../honor-of-empires/web/src/sim/peace.js';
import { TECH_BY_ID, ERA_BY_ID, DECISIONS, TACTICS } from '../honor-of-empires/web/src/data/rules.js';
import { TECH_YEAR, AHEAD_OF_TIME } from '../honor-of-empires/web/src/data/tech_dates.js';
import { aheadOfTime, techYear } from '../honor-of-empires/web/src/sim/future.js';
import { realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { pairKey } from '../honor-of-empires/web/src/sim/util.js';
import { eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';
import { spendingPanelHtml, canalPanelHtml, landSaleHtml, overtimeRowHtml } from '../honor-of-empires/web/src/ui/option_panels.js';
import { existsSync } from 'node:fs';

console.warn = () => {};
function start(era, match, seed = 7) {
  const nat = historicalRealms(era).find(n => match.test(n.name)); assert.ok(nat, `${match} is playable`);
  const settings = { startEra: era, difficulty: 'normal', aiDensity: 'Low', placement: 'Realistic', selectedNationId: nat.id, eventsMode: 'Standard' };
  const { world, eligible, seed: s } = previewWorld({ ...settings, seed });
  return Session.newGame({ settings, people: world.selectedPeople, playerName: nat.name, homelandId: eligible[0], seed: s, world });
}
const order = (S, o) => ({ orderId: 'test', expectedTurn: S.state.turn, civId: S.state.playerCivilizationId, ...o });
const check = (S, o) => validateOrder(order(S, o), S.state, S.pending);
const learn = (S, ...techs) => S.commitImmediate(d => { const k = d.research[d.playerCivilizationId].known; for (const t of techs) if (!k.includes(t)) k.push(t); return { ok: true }; });
const pay = (S, r) => S.commitImmediate(d => { Object.assign(d.resources[d.playerCivilizationId], r); return { ok: true }; });
const idx = (tech) => ERA_BY_ID[TECH_BY_ID[tech].era].index;

test('the canals exist at a start only after their real opening', () => {
  const industrial = start('industrial', /British Empire/).state, modern = start('modern', /United States/).state, early = start('renaissance', /Ottoman/).state;
  assert.equal(canalState(industrial, 'suez'), 'open'); assert.equal(industrial.canals.open.suez.year, 1869);
  assert.equal(canalState(industrial, 'panama'), 'none');
  assert.equal(canalState(modern, 'suez'), 'open'); assert.equal(canalState(modern, 'panama'), 'open');
  assert.equal(canalState(early, 'suez'), 'none');
  for (const c of CANALS) {
    assert.ok(TECH_BY_ID[c.requires], c.requires);
    for (const s of [industrial, modern]) if (canalState(s, c.id) === 'open') assert.ok(fleetNeighbors(s, s.playerCivilizationId, c.a, () => false).includes(c.b), `${c.name} joins ${c.a} and ${c.b}`);
  }
  assert.ok(!canalLinks(early, early.playerCivilizationId).at, 'no canal, no short cut');
});

test('a canal is only ever started by a decision of the right nation', () => {
  assert.ok(CANAL_EVENTS.every(e => e.chainOnly), 'the cards never come up by chance');
  assert.equal(CANAL_DECISIONS.length, 4); for (const d of CANAL_DECISIONS) assert.ok(DECISIONS.some(x => x.id === d.id), d.id);
  const S = start('industrial', /Costa Rica/), me = S.state.playerCivilizationId, dig = { type: 'decision', decisionId: 'dig_panama_canal' };
  pay(S, { gold: 30000, stone: 3000 });
  assert.notEqual(check(S, dig), true, 'closed until the technology is known');
  learn(S, 'steel', 'combat_engineering');
  assert.equal(check(S, dig), true);
  assert.notEqual(check(S, { type: 'decision', decisionId: 'fund_panama_canal' }), true, 'the holder digs, it does not buy its own concession');
  const byId = Object.fromEntries(CANAL_DECISIONS.map(d => [d.id, d]));
  assert.ok(canalDecisionShown(S.state, me, byId.dig_panama_canal)); assert.ok(!canalDecisionShown(S.state, me, byId.fund_panama_canal));
});

test('digging brings the cards, takes years and opens the sea route', async () => {
  const S = start('industrial', /Costa Rica/), me = S.state.playerCivilizationId;
  learn(S, 'steel', 'combat_engineering', 'sailing', 'ocean_navigation'); pay(S, { gold: 30000, stone: 3000 });
  assert.ok(S.order({ type: 'decision', decisionId: 'dig_panama_canal' }).accepted);
  await S.endTurn();
  assert.equal(canalState(S.state, 'panama'), 'works'); assert.ok(S.state.resources[me].gold < 20000);
  assert.ok(!fleetNeighbors(S.state, me, 'Z121', () => false).includes('Z132'));
  let dug = false, opened = false, last = -1;
  for (let i = 0; i < 26 && !opened; i++) {
    const card = S.state.histEvents?.pending?.[me];
    if (card && !card.id.startsWith('canal_')) for (let k = 0; k < card.choices.length && !S.order({ type: 'resolve_event', eventId: card.id, choiceIdx: k }).accepted; k++);
    if (card?.id === 'canal_panama_dig') { dug = true; assert.ok(card.history); assert.ok(S.order({ type: 'resolve_event', eventId: card.id, choiceIdx: 0 }).accepted); }
    if (card?.id === 'canal_panama_open') { opened = true; S.order({ type: 'resolve_event', eventId: card.id, choiceIdx: 1 }); }
    const p = canalProgress(S.state, 'panama'); if (p) { assert.ok(p.share >= last - 1e-9, 'the work never goes backwards'); last = p.share; }
    await S.endTurn();
  }
  assert.ok(dug && opened, 'both cards came');
  const st = S.state, o = st.canals.open.panama;
  assert.ok(o.turn - 1 >= CANAL_RULES.minTurns); assert.equal(o.policy, 'friends');
  assert.ok(fleetNeighbors(st, me, 'Z121', () => false).includes('Z132'));
  assert.equal(canalEffects(st, me).tradePct, CANAL_RULES.tolls.tradePct * CANAL_RULES.friendsTolls);
});

test('who may pass: enemies and sieges close a canal, and the rule can be changed', () => {
  const S = start('industrial', /British Empire/), st = structuredClone(S.state), me = st.playerCivilizationId, land = CANALS[0].land, holder = st.territories[land].owner;
  const passes = (s, id) => !!canalLinks(s, id).at;
  assert.ok(passes(st, me));
  if (holder !== me) { st.diplomacy[pairKey(me, holder)] = { status: 'war', opinion: -50 }; assert.ok(!passes(st, me), 'an enemy of the holder is turned away'); st.diplomacy[pairKey(me, holder)] = { status: 'peace', opinion: 0 }; }
  st.canals.open.suez.policy = 'friends'; if (holder !== me) { assert.ok(!passes(st, me)); st.diplomacy[pairKey(me, holder)].trade = true; assert.ok(passes(st, me), 'a trade partner is a friend'); }
  st.canals.open.suez.policy = 'open'; const other = Object.keys(st.civilizations).find(id => id !== holder && id !== me);
  st.cities[land] ??= { territoryId: land, level: 1, buildings: [] }; st.cities[land].siege = { by: other, turns: 1 };
  assert.ok(!passes(st, me === holder ? other : me), 'nobody but the holder passes during a siege');
});

test('routes through a canal are drawn along it', () => {
  const c = CANALS[0], p = withCanals([c.a, c.b]);
  assert.deepEqual(p, [c.a, 'K:suez', c.b]); assert.deepEqual(withCanals([c.b, c.a]), [c.b, 'K:suez', c.a]);
  const at = pointOf('K:suez'), land = terr(c.land); assert.ok(Math.hypot(at.x - land.lx, at.y - land.ly) < 30);
  for (const e of CANAL_EVENTS) assert.ok(existsSync(new URL('../honor-of-empires/web/' + eventStillSrc(e.id, 'industrial').slice(2), import.meta.url)), e.id);
});

test('every way to spend gold opens with a real technology', () => {
  for (const p of PROGRAMMES) { assert.ok(TECH_BY_ID[p.requires], p.requires); assert.equal(p.levels.length, FUNDING.length); for (const l of p.levels.slice(1)) assert.ok(p.line(l)); assert.equal(new Set(Object.keys(p.names)).size, 8); }
  for (const r of [OVERTIME.requires, COMPANIES.requires, LAND_SALE.requires]) assert.ok(TECH_BY_ID[r], r);
  for (const g of GREAT_PROJECTS) { assert.ok(TECH_BY_ID[g.requires], g.requires); assert.ok(DECISIONS.some(d => d.id === g.id), g.id); assert.ok(g.cost.gold >= 800); }
});

test('programs cost a share of income, overtime finishes a work and a company needs no manpower', async () => {
  const S = start('renaissance', /France/), me = S.state.playerCivilizationId;
  const before = realmYield(S.state, me);
  assert.ok(S.order({ type: 'set_programme', programmeId: 'court', level: 2 }).accepted);
  assert.notEqual(check(S, { type: 'set_programme', programmeId: 'court', level: 3 }), true, 'one change a turn');
  assert.notEqual(check(S, { type: 'set_programme', programmeId: 'court', level: 9 }), true);
  await S.endTurn();
  const civ = S.state.civilizations[me], now = realmYield(S.state, me);
  assert.equal(civ.programmes.court, 2); assert.equal(programmeShare(civ), FUNDING[2]);
  assert.ok(Math.abs(now.programmeGold - now.gold * FUNDING[2]) < 0.01); assert.ok(!before.programmeGold);
  pay(S, { gold: 5000, wood: 900, stone: 900 });
  const offer = companyOffer(S.state, me); assert.ok(offer.count >= COMPANIES.minUnits); assert.deepEqual(orderCost(S.state, order(S, { type: 'hire_company' })), { gold: offer.price });
  const armies = Object.values(S.state.armies).filter(a => a.owner === me).length;
  assert.ok(S.order({ type: 'hire_company' }).accepted); await S.endTurn();
  assert.ok(Object.values(S.state.armies).filter(a => a.owner === me).length >= armies); assert.notEqual(check(S, { type: 'hire_company' }), true, 'no second company at once');
});

test('the price of overtime follows the work that is left', () => {
  const S = start('renaissance', /France/), st = structuredClone(S.state), tid = st.civilizations[st.playerCivilizationId].capitalId;
  st.production[tid] = { queue: [{ qid: 'q1', kind: 'building', id: 'market', yearsLeft: 6, totalYears: 6 }] };
  const full = overtimePrice(st, tid); st.production[tid].queue[0].yearsLeft = 3; const half = overtimePrice(st, tid);
  assert.ok(full > half && half > 0); st.production[tid].queue = []; assert.equal(overtimePrice(st, tid), null);
});

test('land is sold only by a willing neighbor and never a capital', () => {
  const S = start('renaissance', /France/), st = S.state, me = st.playerCivilizationId;
  const border = Object.values(st.territories).filter(t => t.owner && t.owner !== me && terr(t.id).adj.some(n => st.territories[n]?.owner === me));
  assert.ok(border.length); for (const t of border) { assert.ok(landPrice(st, me, t.id) > 0); if (st.civilizations[t.owner].capitalId === t.id) assert.notEqual(canBuyLand(st, me, t.id), true); }
});

test('siege options stay closed until their technology and come back in a new form in later ages', () => {
  for (const line of [...SIEGE_WORKS, ...SIEGE_ANSWERS]) {
    let last = -1; for (const a of line.ages) { assert.ok(TECH_BY_ID[a.tech], a.tech); assert.ok(idx(a.tech) >= last, `${line.id}: ${a.tech} is out of order`); last = idx(a.tech); assert.ok(siegeEffectText(a.effect).length > 5); }
    assert.equal(formOf({ research: { x: { known: [] } } }, 'x', line), null);
  }
  const city = { territoryId: 't', name: 'T', level: 3, walls: 2, wallHp: 100, garrison: { spear: 4 }, buildings: [], siege: { by: 'a', turns: 2 } };
  const s = { turn: 5, cities: { t: city }, territories: { t: { id: 't', owner: 'b' } }, research: { a: { known: ['siege_craft'] }, b: { known: ['fortification'] } } };
  assert.equal(canSiegeWork(s, 'a', 't', 'breach'), true); assert.notEqual(canSiegeWork(s, 'a', 't', 'storm'), true); assert.notEqual(canSiegeWork(s, 'b', 't', 'breach'), true);
  city.siege.works = { breach: 1 }; assert.notEqual(canSiegeWork(s, 'a', 't', 'breach'), true, 'bought once for a siege');
  assert.equal(siegeWorkEffects(city.siege).engines, SIEGE_WORKS[0].ages[0].effect.engines);
  s.research.a.known.push('siege_engines'); assert.equal(canSiegeWork(s, 'a', 't', 'breach'), true, 'a better form replaces it');
  city.wallHp = 60; assert.equal(canSiegeAnswer(s, 'b', 't', 'repair'), true); assert.notEqual(canSiegeAnswer(s, 'a', 't', 'repair'), true);
  for (const t of Object.values(TACTICS).filter(x => x.enginePct)) { assert.ok(TECH_BY_ID[t.requires], t.name); for (const x of [t.beats].flat()) assert.ok(TACTICS[x], x); }
});

test('corruption grows with size and unrest, and only technology, laws and decisions bring it down', () => {
  assert.equal(corruptionFromSize(8), 0); assert.ok(corruptionFromSize(16) > 10 && corruptionFromSize(60) > corruptionFromSize(30));
  const lands = (n) => Array.from({ length: n }, () => ({ integration: 100 })), world = (stability, known = []) => ({ civilizations: { a: { id: 'a', government: 'monarchy', stability } }, research: { a: { known } } });
  const at = (n, st, known, mods) => corruptionPressure(world(st, known), 'a', undefined, mods, lands(n)).target;
  assert.ok(at(60, 65) > at(20, 65) && at(20, 65) > at(5, 65)); assert.ok(at(20, 30) > at(20, 65));
  assert.ok(at(60, 65, ['civil_service', 'bureaucracy', 'accounting', 'printing_press', 'computers']) < at(60, 65)); assert.ok(at(60, 65, [], { corruptionResistance: 10 }) < at(60, 65));
});

test('a nation that is losing can buy peace, and a winner can refuse a white one', () => {
  const S = start('medieval', /England/), st = structuredClone(S.state), me = st.playerCivilizationId;
  const foe = Object.values(st.civilizations).find(c => c.alive && c.id !== me && !c.isTribe && Object.values(st.territories).filter(t => t.owner === c.id).length > 3).id;
  st.turn = 12; st.diplomacy[pairKey(me, foe)] = { status: 'war', since: 1, opinion: -60, warScore: { [foe]: 14, [me]: 0 } };
  assert.ok(peaceBudget(st, foe, me) >= 15);
  const white = evaluatePeaceDeal(st, me, foe, {}); if (refusesWhitePeace(st, foe, me)) assert.ok(!white.willAccept);
  const land = Object.values(st.territories).filter(t => t.owner === me && t.id !== st.civilizations[me].capitalId).slice(0, 4).map(t => t.id);
  const deal = { yield: true, reparations: true, annex: land };
  const value=dealValue(st,foe,me,deal); if(value>peaceBudget(st,foe,me))assert.equal(evaluatePeaceDeal(st,me,foe,deal).valid,false,"even voluntary terms cannot exceed earned score");
  st.diplomacy[pairKey(me,foe)].warScore[foe]=Math.max(10,Math.ceil((value-10)/3)); const ev = evaluatePeaceDeal(st, me, foe, deal);
  assert.ok(ev.yield); assert.equal(ev.totalCost, dealValue(st, foe, me, deal)); assert.ok(ev.willAccept);
  assert.ok(!evaluatePeaceDeal(st, me, foe, { yield: true, annex: [Object.values(st.territories).find(t => t.owner === foe).id] }).willAccept, 'nobody gives away the land of others');
  const taken = []; const r = executePeaceDeal(st, me, foe, deal, (s, a, b) => { s.diplomacy[pairKey(a, b)].status = 'peace'; }, () => {}, (s, t, to) => { taken.push([t?.id ?? t, to]); });
  assert.ok(r.ok, r.reason);
});

test('technologies carry their own dates and cost more long before their time', () => {
  for (const [t, y] of Object.entries(TECH_YEAR)) { assert.ok(TECH_BY_ID[t], t); assert.ok(Number.isFinite(y), t); }
  assert.ok(techYear(TECH_BY_ID.gunpowder) > 1000);
  const at = (year) => ({ calendar: { yearEra: year < 0 ? 'BC' : 'AD', year: Math.abs(year) } });
  const early = aheadOfTime(at(-500), TECH_BY_ID.gunpowder); assert.ok(early > 0 && early <= AHEAD_OF_TIME.max); assert.equal(aheadOfTime(at(1900), TECH_BY_ID.gunpowder), 0);
});

test('the panels show an option only once it is open', () => {
  const S = start('industrial', /British Empire/), st = S.state, me = st.playerCivilizationId, probe = (o) => check(S, o);
  assert.match(spendingPanelHtml(st, me, { probe, pending: [] }), /data-programme="works"/);
  assert.match(canalPanelHtml(st, me, CANALS[0].land, { probe, pending: [] }), /OPEN SINCE 1869/);
  assert.equal(canalPanelHtml(st, me, CANALS[1].land, { probe, pending: [] }), '', 'Panama is not spoken of before its technology');
  assert.equal(typeof landSaleHtml(st, me, Object.keys(st.civilizations).find(x => x !== me), { probe, pending: [] }), 'string');
  const bare = structuredClone(st); bare.research[me].known = []; assert.doesNotMatch(spendingPanelHtml(bare, me, { probe, pending: [] }), /data-programme=|HIRE/); assert.equal(overtimeRowHtml(bare, me, bare.civilizations[me].capitalId, {}), '');
});
