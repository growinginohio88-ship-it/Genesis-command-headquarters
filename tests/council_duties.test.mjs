import test from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNMENTS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { COUNCIL_SEATS } from '../honor-of-empires/web/src/data/council.js';
import { DUTIES, OFFICE_TITLES, OFFICE_COVER, CLERGY_SEAT, NEXT_IN_LINE } from '../honor-of-empires/web/src/data/council_duties.js';
import { GOVERNMENT_COUNCILS } from '../honor-of-empires/web/src/data/government_councils.js';
import { councilSeatTitle, remapCouncilOnGovernmentChange } from '../honor-of-empires/web/src/sim/government_councils.js';
import { assignCouncilSeat, isSeatUnlocked } from '../honor-of-empires/web/src/sim/council.js';
import { dutyHolder, dutyActor, dutiesOf, setMode, setApproach, setDuty, setGovernmentMode, governmentMode, modeOf, commandOdds, lineFor } from '../honor-of-empires/web/src/sim/duties.js';
import { runCouncilAutomation } from '../honor-of-empires/web/src/sim/council_auto.js';
import { authorizeAutomationOrder, automationRequests } from '../honor-of-empires/web/src/sim/automation_approval.js';
import { applyPlayerAutomationPolicy } from '../honor-of-empires/web/src/sim/systems.js';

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
