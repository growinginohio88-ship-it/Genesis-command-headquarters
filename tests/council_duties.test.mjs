import test from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNMENTS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { COUNCIL_SEATS } from '../honor-of-empires/web/src/data/council.js';
import { DUTIES, OFFICE_TITLES, OFFICE_COVER, CLERGY_SEAT, NEXT_IN_LINE } from '../honor-of-empires/web/src/data/council_duties.js';
import { GOVERNMENT_COUNCILS } from '../honor-of-empires/web/src/data/government_councils.js';
import { councilSeatTitle, remapCouncilOnGovernmentChange } from '../honor-of-empires/web/src/sim/government_councils.js';
import { assignCouncilSeat, isSeatUnlocked } from '../honor-of-empires/web/src/sim/council.js';
import { dutyHolder, dutyActor, dutiesOf, setMode, setApproach, setDuty, setGovernmentMode, governmentMode, modeOf, commandOdds, lineFor, officeRunsCities } from '../honor-of-empires/web/src/sim/duties.js';
import { runCouncilAutomation } from '../honor-of-empires/web/src/sim/council_auto.js';
import { authorizeAutomationOrder, automationRequests } from '../honor-of-empires/web/src/sim/automation_approval.js';
import { applyPlayerAutomationPolicy } from '../honor-of-empires/web/src/sim/systems.js';
import { delegatedCommandActive, validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { planAI, musterOrders } from '../honor-of-empires/web/src/sim/ai.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { autoAppoint, bestCandidate, listCandidates, recruitCost } from '../honor-of-empires/web/src/sim/great_people.js';

const seat = id => COUNCIL_SEATS.find(x => x.id === id);
const person = (id, trait) => ({ id, civId: 'c', alive: true, name: id.toUpperCase(), trait, role: 'none' });
function state(gov = 'monarchy', known = []) {
  return { turn: 8, meta: { seed: 1, nextIds: { gp: 50 } }, playerCivilizationId: 'c', civilizations: { c: { id: 'c', alive: true, isPlayer: true, eraId: 'modern', government: gov, displayName: 'C', capitalId: 'home', leaderGpId: 'boss' }, e: { id: 'e', alive: true, eraId: 'modern', displayName: 'E' } },
    research: { c: { known } }, resources: { c: { gold: 9000, influence: 500, stone: 900, food: 900, wood: 900, manpower: 50 } }, territories: {}, cities: {}, armies: {}, diplomacy: {}, councils: {}, lawsAndDecisions: { c: { laws: [] } },
    greatPeople: { boss: { ...person('boss', 'administrator'), role: 'leader', assignment: 'c' }, a: person('a', 'admiral'), b: person('b', 'tactician'), m: person('m', 'merchant') } };
}

test('every new office has a title in all 18 governments, a real technology, and somebody to cover it', () => {
  for (const g of GOVERNMENTS) for (const k of ['navy', 'market', 'intelligence', 'air', 'strategic', 'orbital']) assert.ok(OFFICE_TITLES[g.id][k], `${g.id} ${k}`);
  const own = (gov, id) => id === 'leader' || !!seat(id) || GOVERNMENT_COUNCILS[gov].seats.some(s => 'g:' + s.id === id);
  for (const [gov, map] of [...Object.entries(OFFICE_COVER), ...Object.entries(CLERGY_SEAT).map(([g, id]) => [g, { faith: id }])]) for (const id of Object.values(map)) assert.ok(own(gov, id), `${gov}: ${id}`);
  for (const d of DUTIES) { assert.ok(!d.requires || TECH_BY_ID[d.requires], d.id); assert.ok(d.office === 'leader' || d.office === 'faith' || NEXT_IN_LINE[d.office], d.id); }
});
test('an office opens with its technology and is named by the government', () => {
  const s = state('monarchy'); assert.equal(isSeatUnlocked(s, 'c', seat('navy')), false);
  s.research.c.known = ['sailing']; assert.equal(isSeatUnlocked(s, 'c', seat('navy')), true); assert.equal(councilSeatTitle(s, 'c', 'navy'), 'Lord High Admiral');
  s.civilizations.c.government = 'military_junta'; assert.equal(councilSeatTitle(s, 'c', 'navy'), 'Grand Admiral');
  s.civilizations.c.government = 'tribal_council'; assert.equal(councilSeatTitle(s, 'c', 'navy'), 'Shipmaster');
});
test('governments without an office give the work to their own seat, another member or the ruler', () => {
  const s = state('city_state', ['sailing', 'guided_missiles', 'code_of_laws']);
  assert.equal(isSeatUnlocked(s, 'c', seat('navy')), false); assert.ok(assignCouncilSeat(s, 'c', 'g:harbor_master', 'a')); assert.equal(dutyHolder(s, 'c', 'fleets').seatId, 'g:harbor_master');
  s.councils = {}; s.civilizations.c.government = 'despotic_empire'; assert.equal(dutyHolder(s, 'c', 'arsenal').seatId, 'leader', 'the despot keeps the missiles'); assert.equal(dutyActor(s, 'c', 'arsenal'), null, 'and does nothing unasked');
  assert.equal(lineFor(s, 'c', 'arsenal')[0], 'leader');
});
test('a vacant office is covered by the next in line until somebody is appointed', () => {
  const s = state('monarchy', ['sailing']); assignCouncilSeat(s, 'c', 'war', 'b');
  assert.deepEqual([dutyHolder(s, 'c', 'refit').seatId, dutyHolder(s, 'c', 'refit').covering], ['war', true]);
  assignCouncilSeat(s, 'c', 'navy', 'a'); assert.deepEqual([dutyHolder(s, 'c', 'refit').seatId, dutyHolder(s, 'c', 'refit').covering], ['navy', false]);
  assert.ok(dutiesOf(s, 'c', 'navy').length >= 2); assert.ok(!dutiesOf(s, 'c', 'war').some(d => d.id === 'refit'));
});
test('modes: I decide, asks me first, decides alone', () => {
  const s = state('monarchy', ['code_of_laws', 'currency']); assignCouncilSeat(s, 'c', 'treasury', 'm');
  const o = { type: 'set_programme', programmeId: 'x', level: 1 };
  assert.equal(modeOf(s, 'c', 'treasury'), 'ask'); assert.equal(authorizeAutomationOrder(s, 'c', o, {}, 'treasury'), false); assert.equal(automationRequests(s, 'c').length, 1);
  assert.ok(setMode(s, 'c', 'treasury', 'alone').ok); assert.equal(authorizeAutomationOrder(s, 'c', { ...o, level: 2 }, {}, 'treasury'), true);
  assert.equal(authorizeAutomationOrder(s, 'c', { type: 'diplomacy', action: 'declare_war', targetCivId: 'e' }, {}, 'treasury'), false, 'war stays with the player');
  setMode(s, 'c', 'treasury', 'manual'); assert.equal(dutyActor(s, 'c', 'trade'), null); assert.equal(automationRequests(s, 'c').length, 0);
});
test('the navy and the air force have their own command switch and follow the army without one', () => {
  const s = state('monarchy', ['sailing']); assignCouncilSeat(s, 'c', 'war', 'b'); assignCouncilSeat(s, 'c', 'navy', 'a');
  s.greatPeople.g = { ...person('g', 'tactician'), role: 'general' }; s.armies = { land: { id: 'land', owner: 'c', units: { rifle_division: 2 }, generalId: 'g' }, sea: { id: 'sea', owner: 'c', units: { destroyer_flotilla: 2 }, generalId: 'g' } };
  setDuty(s, 'c', 'command', true); applyPlayerAutomationPolicy(s); assert.ok(s.armies.land.auto && s.armies.sea.auto);
  setDuty(s, 'c', 'fleets', false); applyPlayerAutomationPolicy(s); assert.ok(s.armies.land.auto); assert.ok(!s.armies.sea.auto);
});
test('a bold minister attacks at thinner odds and keeps a smaller reserve', () => {
  const s = state('monarchy'); assignCouncilSeat(s, 'c', 'war', 'b'); assert.equal(commandOdds(s, 'c', 'command'), 1);
  setApproach(s, 'c', 'war', 4); assert.ok(commandOdds(s, 'c', 'command') < 1); setApproach(s, 'c', 'war', 0); assert.ok(commandOdds(s, 'c', 'command') > 1); assert.equal(setApproach(s, 'c', 'war', 9).ok, false);
});
test('one setting for the whole government', () => {
  const s = state('monarchy', ['code_of_laws', 'currency', 'sailing']); assignCouncilSeat(s, 'c', 'war', 'b'); assignCouncilSeat(s, 'c', 'treasury', 'm');
  assert.equal(governmentMode(s, 'c'), 'ask'); setMode(s, 'c', 'war', 'alone'); assert.equal(governmentMode(s, 'c'), 'mixed');
  assert.ok(setGovernmentMode(s, 'c', 'alone').ok); assert.equal(governmentMode(s, 'c'), 'alone'); assert.equal(s.civilizations.c.automationPolicy.military, true); assert.equal(s.civilizations.c.gpAutomation, true);
  setGovernmentMode(s, 'c', 'manual'); assert.equal(governmentMode(s, 'c'), 'manual'); assert.equal(s.civilizations.c.automationPolicy.military, false);
});
test('the market office buys what runs short and the desk remembers it', () => {
  const s = state('monarchy', ['code_of_laws', 'currency', 'banking', 'iron_working', 'bronze_working']); assignCouncilSeat(s, 'c', 'market', 'm'); s.civilizations.c.shortages = { iron: 1 }; s.resources.c.iron = 0;
  runCouncilAutomation(s, () => {}); assert.ok(s.resources.c.iron > 0, 'bought iron'); assert.match(s.councilDesk.c.market.deeds[0].text, /Bought/);
  setDuty(s, 'c', 'buying', false); s.resources.c.iron = 0; runCouncilAutomation(s, () => {}); assert.equal(s.resources.c.iron, 0);
});
test('a new government without the office sends its holder to the seat that takes over', () => {
  const s = state('monarchy', ['sailing']); assignCouncilSeat(s, 'c', 'navy', 'a'); s.civilizations.c.government = 'city_state';
  remapCouncilOnGovernmentChange(s, 'c', 'monarchy', 'city_state'); assert.equal(s.councils.c.navy, undefined); assert.equal(s.councils.c['g:harbor_master'], 'a');
});
test('an office that decides alone also runs cities without a governor and armies without a general', () => {
  const s = state('monarchy', ['code_of_laws', 'sailing']); assignCouncilSeat(s, 'c', 'steward', 'm'); assignCouncilSeat(s, 'c', 'war', 'b');
  s.territories = { home: { id: 'home', owner: 'c' } }; s.armies = { land: { id: 'land', owner: 'c', units: { rifle_division: 2 } } };
  setGovernmentMode(s, 'c', 'ask'); applyPlayerAutomationPolicy(s); assert.ok(!s.territories.home.automation); assert.ok(!delegatedCommandActive(s, s.armies.land), 'asking first needs somebody on the spot');
  setGovernmentMode(s, 'c', 'alone'); applyPlayerAutomationPolicy(s); assert.ok(officeRunsCities(s, 'c') && s.territories.home.automation); assert.ok(delegatedCommandActive(s, s.armies.land));
  s.territories.home.automationOverride = false; applyPlayerAutomationPolicy(s); assert.equal(s.territories.home.automation, false, 'a city you took back stays yours');
  setMode(s, 'c', 'war', 'manual'); applyPlayerAutomationPolicy(s); assert.ok(!delegatedCommandActive(s, s.armies.land));
});
test('the setting for the whole government holds for officials appointed later', () => {
  const s = state('monarchy', ['code_of_laws', 'currency']); assignCouncilSeat(s, 'c', 'war', 'b'); setGovernmentMode(s, 'c', 'alone');
  assignCouncilSeat(s, 'c', 'treasury', 'm'); assert.equal(modeOf(s, 'c', 'treasury'), 'alone'); setMode(s, 'c', 'treasury', 'ask'); assert.equal(modeOf(s, 'c', 'treasury'), 'ask'); assert.equal(modeOf(s, 'c', 'war'), 'alone');
});
test('without a ruler the steward fills the posts', () => {
  const s = state('monarchy', ['code_of_laws']); s.civilizations.c.leaderGpId = null; delete s.greatPeople.boss; assignCouncilSeat(s, 'c', 'steward', 'm'); assert.equal(dutyHolder(s, 'c', 'court').seatId, 'steward');
});
test('officials left alone recruit, pass laws, set taxes and never borrow, hire companies or buy land', async () => {
  const n = historicalRealms('medieval')[0], set = { seed: 5, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: 'medieval', selectedNationId: n.id, people: n.people, difficulty: 'Classic', aiMix: 'Balanced Mix' }, p = previewWorld(set);
  const S = Session.newGame({ settings: set, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world }), me = S.playerId, done = [];
  const d = structuredClone(S.state), seats = COUNCIL_SEATS.filter(x => isSeatUnlocked(d, me, x));
  for (const x of seats) { const g = Object.values(d.greatPeople).find(g => g.alive && g.civId === me && (!g.role || g.role === 'none')); if (g) assignCouncilSeat(d, me, x.id, g.id); }
  Object.assign(d.resources[me], { influence: 2000, gold: 3000 }); d.civilizations[me].taxRate = 10; setGovernmentMode(d, me, 'alone');
  for (let i = 0; i < 6; i++) { d.turn++; autoAppoint(d, me); runCouncilAutomation(d, () => {}, { spawnGreatPerson: (id, serial) => done.push(serial), diplomacy: o => done.push(o.action) }); }
  assert.ok(done.some(x => typeof x !== 'string'), 'called new people'); assert.ok(d.civilizations[me].taxRate > 10); assert.ok(Object.keys(d.lawsAndDecisions[me].lastUsed || {}).length > 0, 'issued decrees');
  assert.ok(!d.civilizations[me].debt); assert.ok(!done.includes('buy_land'));
});
test('a computer nation hires the best candidate it can pay instead of waiting for a legend', () => {
  const n = historicalRealms('medieval')[0], set = { seed: 5, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: 'medieval', selectedNationId: n.id, people: n.people, difficulty: 'Classic', aiMix: 'Balanced Mix' }, p = previewWorld(set);
  const d = structuredClone(Session.newGame({ settings: set, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world }).state), id = d.playerCivilizationId;
  const dear = bestCandidate(d, id), price = recruitCost(d, id, dear.serial), rest = listCandidates(d, id).map(c => recruitCost(d, id, c.serial)), low = Math.min(...rest);
  assert.equal(bestCandidate(d, id, low - 1), null); const pick = bestCandidate(d, id, low); assert.equal(recruitCost(d, id, pick.serial), low); assert.ok(price >= low);
});
/** A medieval campaign at war with a neighbour, for the orders of the war office. */
function warGame() {
  const n = historicalRealms('medieval').find(x => /France/.test(x.name)), set = { seed: 5, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: 'medieval', selectedNationId: n.id, people: n.people, difficulty: 'Classic', aiMix: 'Balanced Mix' }, p = previewWorld(set);
  const d = structuredClone(Session.newGame({ settings: set, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world }).state), me = d.playerCivilizationId;
  const own = Object.values(d.territories).filter(t => t.owner === me), foe = own.flatMap(t => terr(t.id).adj).map(x => d.territories[x]?.owner).find(o => o && o !== me);
  d.diplomacy[[me, foe].sort().join('|')] = { status: 'war', since: 0, opinion: -50 };
  const g = Object.values(d.greatPeople).find(g => g.alive && g.civId === me && (!g.role || g.role === 'none')); assignCouncilSeat(d, me, 'war', g.id); setMode(d, me, 'war', 'alone');
  for (const a of Object.values(d.armies)) if ([me, foe].includes(a.owner)) delete d.armies[a.id];
  const army = (id, owner, at, units, order = null) => d.armies[id] = { id, name: id, owner, territoryId: at, units, morale: 100, order, auto: owner === me };
  applyPlayerAutomationPolicy(d); return { d, me, foe, own, army };
}
const mineOf = (orders, me) => orders.filter(o => o.civId === me);
test('a commanded army that lies before breached walls storms them', () => {
  const { d, me, foe, own, army } = warGame(), at = Object.values(d.territories).find(t => t.owner === foe && d.cities[t.id]).id;
  army('x', me, at, { knights: 12 }, { stance: 'attack', targetId: at, path: [] }); army('y', me, at, { knights: 12 }, { stance: 'attack', targetId: at, path: [] });
  Object.assign(d.cities[at], { garrison: { militia: 1 }, wallHp: 10, siege: { by: me, turns: 3, walled: true } });
  assert.ok(delegatedCommandActive(d, d.armies.x)); assert.equal(mineOf(planAI(d), me).filter(o => o.type === 'assault').length, 1, 'one order for all who lie there');
});
test('commanded armies march to raise the siege of their own city', () => {
  const { d, me, foe, own, army } = warGame(), home = own.find(t => d.cities[t.id] && terr(t.id).adj.some(x => own.some(o => o.id === x))), next = terr(home.id).adj.find(x => own.some(o => o.id === x));
  army('foe', foe, home.id, { militia: 1 }, { stance: 'attack', targetId: home.id, path: [] }); d.cities[home.id].siege = { by: foe, turns: 1, walled: true }; army('x', me, next, { knights: 12 });
  const o = mineOf(planAI(d), me).find(o => o.armyId === 'x'); assert.equal(o?.type, 'army_move'); assert.equal(o.targetId, home.id); assert.equal(o.stance, 'attack');
});
test('commanded armies spread over the towns instead of all marching on one', () => {
  const { d, me, foe, own, army } = warGame(); const towns = Object.values(d.territories).filter(t => t.owner === foe && d.cities[t.id]); assert.ok(towns.length > 1);
  for (const t of towns) d.cities[t.id].garrison = { militia: 1 }; const from = own.find(t => terr(t.id).adj.some(x => d.territories[x]?.owner === foe));
  for (const id of ['a', 'b', 'c']) army(id, me, from.id, { knights: 14 });
  const targets = mineOf(planAI(d), me).filter(o => o.type === 'army_move' && o.stance === 'attack').map(o => o.targetId); assert.ok(targets.length >= 2); assert.ok(new Set(targets).size > 1, targets.join());
});
test('a war minister raises troops in war, and in peace only what the country can pay', () => {
  const { d, me, foe } = warGame(); Object.assign(d.resources[me], { gold: 3000, manpower: 60, food: 900, iron: 500, wood: 500, stone: 500, horses: 500 });
  const war = musterOrders(d, me); assert.ok(war.some(o => o.type === 'recruit' && o.count > 0)); for (const o of war) assert.equal(validateOrder({ orderId: 'q', expectedTurn: d.turn, civId: me, ...o }, d, []), true);
  d.resources[me].gold = 60000; const rich = musterOrders(d, me).filter(o => o.type === 'recruit'); assert.ok(rich.length > 1 && new Set(rich.map(o => o.territoryId)).size === rich.length, 'a full war chest arms several cities');
  d.diplomacy[[me, foe].sort().join('|')].status = 'peace'; d.resources[me].gold = 60; assert.ok(!musterOrders(d, me).some(o => o.type === 'recruit'));
});
