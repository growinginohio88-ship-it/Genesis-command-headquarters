// Soldiers and people are counted before and after everything that moves them. Nothing may create or lose them unseen.
import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import * as SY from '../honor-of-empires/web/src/sim/systems.js';
import { applyOrder, validateOrder, attachTrainedRecruits } from '../honor-of-empires/web/src/sim/orders.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { folkScale, peopleOf, realmYield, changeRuler, settlePeopleUnderRuler, unitsStrength } from '../honor-of-empires/web/src/sim/effects.js';
import { countArmiesMen } from '../honor-of-empires/web/src/sim/battle_reports.js';
import { garrisonForce, garrisonCasualties, addToGarrison, reinforceArmiesFromManpower } from '../honor-of-empires/web/src/sim/military_xp.js';
import { casualtiesToPopulation } from '../honor-of-empires/web/src/sim/statecraft.js';
import { lawUpkeep } from '../honor-of-empires/web/src/sim/taxation.js';

const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', startEra: 'ancient', people: 'woodland', seed: 5 };
const preview = previewWorld(settings);
const session = Session.newGame({ settings, people: settings.people, playerName: 'Accounting', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
const pid = session.playerId, cap = session.state.civilizations[pid].capitalId;
const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a} against ${b}`);
const menIn = force => countArmiesMen([force]);
const soldiers = (id, owner, territoryId, units, hp = 1, xp = 0) => ({ id, owner, name: id, territoryId, units: { ...units }, hp: Object.fromEntries(Object.keys(units).map(u => [u, hp])), xp: Object.fromEntries(Object.keys(units).map(u => [u, xp])), morale: 100, fatigue: 0, organization: 100, generalId: null, order: null });

/** A fresh copy of the world with an enemy at war and an empty field next to it. */
function world() {
  const s = structuredClone(session.state); s.turn = Math.max(1, s.turn); s.armies = {};
  const foe = Object.keys(s.civilizations).find(id => id !== pid && s.civilizations[id].alive && !s.civilizations[id].isTribe);
  const field = MAP.ids.find(id => !s.cities[id] && !s.territories[id].owner && (terr(id).adj || []).some(n => !s.territories[n].owner));
  s.territories[field].owner = foe;
  const key = [pid, foe].sort().join('|'); (s.diplomacy[key] ??= {}).status = 'war';
  const order = o => applyOrder(s, { ...o, civId: pid }, SY.orderContext(s, () => {}));
  return { s, foe, field, order };
}

test('merging keeps the number of soldiers, and averages experience by numbers', () => {
  for (const [host, guest] of [[1, .2], [.2, 1], [.5, .5]]) {
    const { s, order } = world();
    s.armies.A = soldiers('A', pid, cap, { spearmen: 1, archers: 2 }, guest, 4);
    s.armies.B = soldiers('B', pid, cap, { spearmen: 3 }, host, 0);
    const before = menIn(s.armies.A) + menIn(s.armies.B);
    order({ type: 'merge_armies', armyId: 'A', intoArmyId: 'B' });
    near(menIn(s.armies.B), before, 1, 'men after the merge');
    near(s.armies.B.xp.spearmen, 1, 1e-9, 'experience of three new units and one veteran');
    near(s.armies.B.xp.archers, 4, 1e-9, 'experience of units that joined no others');
  }
});

test('splitting and joining again gives back the same army', () => {
  const { s, order } = world();
  s.armies.A = soldiers('A', pid, cap, { spearmen: 5 }, .63, 2.5);
  const before = menIn(s.armies.A);
  order({ type: 'split_army', armyId: 'A', units: { spearmen: 2 } });
  const child = Object.values(s.armies).find(a => a.id !== 'A');
  near(menIn(s.armies.A) + menIn(child), before, 1, 'men after the split');
  order({ type: 'merge_armies', armyId: child.id, intoArmyId: 'A' });
  near(menIn(s.armies.A), before, 1, 'men after joining again');
  near(s.armies.A.xp.spearmen, 2.5, 1e-9, 'experience');
});

test('a garrison is no hospital and no school: health and experience survive the city', () => {
  const { s, order } = world(), city = s.cities[cap]; city.garrison = {}; city.buildings = [];
  s.armies.A = soldiers('A', pid, cap, { spearmen: 4 }, .35, 3);
  const before = menIn(s.armies.A);
  order({ type: 'garrison_army', armyId: 'A' });
  near(menIn(garrisonForce(city)), before, 1, 'men in the garrison');
  order({ type: 'form_army', territoryId: cap, units: { spearmen: 3 } });
  const army = Object.values(s.armies)[0];
  near(menIn(army) + menIn(garrisonForce(city)), before, 1, 'men in the field and in the city');
  order({ type: 'reinforce_army', armyId: army.id, unitId: 'spearmen', count: 1 });
  near(menIn(army), before, 1, 'men after the last unit joined');
  near(army.xp.spearmen, 3, 1e-9, 'experience');
  assert.equal(city.garrisonHp, undefined); assert.equal(city.garrisonXp, undefined);
});

test('recruits who join tired units in a city do not heal them', () => {
  const { s } = world(), city = s.cities[cap]; city.garrison = {};
  addToGarrison(city, 'spearmen', 2, .5, 4); addToGarrison(city, 'spearmen', 2);
  near(city.garrisonHp.spearmen, .75, 1e-9, 'health'); near(city.garrisonXp.spearmen, 2, 1e-9, 'experience');
  s.armies.A = soldiers('A', pid, cap, { spearmen: 1 }, 1, 0);
  const before = menIn(s.armies.A) + menIn(garrisonForce(city));
  assert.equal(attachTrainedRecruits(s, pid, cap, 'A', 'spearmen', 2), true);
  near(menIn(s.armies.A) + menIn(garrisonForce(city)), before, 1, 'men');
});

test('a worn garrison defends less well, and is brought back to strength with manpower', () => {
  const { s } = world(), city = s.cities[cap]; city.garrison = { spearmen: 4 };
  const strength = () => unitsStrength(s, pid, city.garrison, { attacking: false, health: garrisonForce(city) }), fresh = strength();
  city.garrisonHp = { spearmen: .5 };
  near(strength(), fresh / 2, fresh * .01, 'strength at half its men');
  s.resources[pid].manpower = 50;
  const men = menIn(garrisonForce(city));
  reinforceArmiesFromManpower(s, () => 500);
  assert.ok(menIn(garrisonForce(city)) > men);
  near((50 - s.resources[pid].manpower) * 1000, 4 * 500 * (city.garrisonHp.spearmen - .5), 2, 'manpower paid for the men who joined');
});

test('an army in battle cannot be merged, split, garrisoned or disbanded', () => {
  const { s, foe } = world();
  for (const id of ['A', 'C', 'D']) s.armies[id] = soldiers(id, pid, cap, { spearmen: 2 });
  s.armies.B = soldiers('B', foe, cap, { spearmen: 4 });
  s.activeEngagements = { x: { key: 'x', attackerId: foe, defenderId: pid, attackerArmyIds: ['B'], defenderArmyIds: ['A'], territoryId: cap } };
  const orders = [{ type: 'merge_armies', armyId: 'A', intoArmyId: 'C' }, { type: 'merge_armies', armyId: 'C', intoArmyId: 'A' }, { type: 'split_army', armyId: 'A', units: { spearmen: 1 } }, { type: 'garrison_army', armyId: 'A' }, { type: 'disband', armyId: 'A' }];
  for (const o of orders) assert.match(String(validateOrder({ ...o, civId: pid }, s)), /in battle/, o.type);
  assert.equal(validateOrder({ type: 'merge_armies', armyId: 'C', intoArmyId: 'D', civId: pid }, s), true, 'armies that are not fighting are free');
  s.activeEngagements = {};
  for (const o of orders) assert.equal(validateOrder({ ...o, civId: pid }, s), true, `${o.type} after the battle`);
});

test('losses reach the smallest garrison', () => {
  for (const n of [1, 2, 3, 10]) {
    const city = { garrison: { spearmen: n } }, before = menIn(garrisonForce(city));
    garrisonCasualties(city, .15);
    near(menIn(garrisonForce(city)), before * .85, n, `${n} units after losing 15%`);
  }
});

test('the first missed payment warns; continued nonpayment costs each force the same share without vanishing units', () => {
  const { s, foe } = world(), city = s.cities[cap]; city.garrison = { spearmen: 1 };
  s.armies.A = soldiers('A', pid, cap, { spearmen: 1 }); s.armies.B = soldiers('B', pid, cap, { spearmen: 10 }); s.armies.C = soldiers('C', foe, cap, { spearmen: 1 });
  s.resources[pid].gold = -1e6; s.resources[foe].gold = 1e6;
  const before = Object.fromEntries(Object.entries(s.armies).map(([id, a]) => [id, menIn(a)])), guard = menIn(garrisonForce(city));
  SY.createSystems().economyAndUpkeep(s);
  // CEO RC-02 decision: first-payment warning, then losses for persistent nonpayment.
  for (const id of ['A', 'B']) near(menIn(s.armies[id]), before[id], 1, `army ${id} awaits first payment`);
  near(menIn(garrisonForce(city)), guard, 1, 'garrison awaits first payment');
  assert.equal(s.civilizations[pid].economyMissedTurns, 1);
  assert.ok(s.civilizations[pid].economyStatus.arrears > 0);
  s.turn++; s.resources[pid].gold = -1e6;
  SY.createSystems().economyAndUpkeep(s);
  assert.equal(s.civilizations[pid].economyMissedTurns, 2);
  for (const id of ['A', 'B']) near(menIn(s.armies[id]), before[id] * .85, 5, `army ${id}`);
  near(menIn(garrisonForce(city)), guard * .85, 5, 'garrison');
  assert.equal(menIn(s.armies.C), before.C);
  const left = menIn(s.armies.A); s.resources[pid].manpower = 50;
  reinforceArmiesFromManpower(s, () => 500);
  assert.equal(menIn(s.armies.A), left, 'nobody enlists in the turn the pay stops');
});

test('a battle that ends in a ceasefire counts wounded and captured men, not only dead', () => {
  const { s, foe, field } = world();
  s.armies.A = soldiers('A', pid, field, { spearmen: 10 }, .5); s.armies.B = soldiers('B', foe, field, { spearmen: 10 }, .7);
  s.activeEngagements = { x: { key: 'x', status: 'active', territoryId: field, attackerId: pid, defenderId: foe, attackerArmyIds: ['A'], defenderArmyIds: ['B'], deployedAttacker: menIn(s.armies.A) * 2, deployedDefender: Math.round(menIn(s.armies.B) / .7), rounds: 2 } };
  s.diplomacy[[pid, foe].sort().join('|')].status = 'peace';
  const people = peopleOf(s, pid);
  SY.createSystems().militaryUpdates(s);
  const entry = s.engagementHistory.at(-1); assert.equal(entry.status, 'ceasefire');
  for (const c of [entry.attackerCasualties, entry.defenderCasualties]) { assert.ok(c.lost > 0 && c.wounded > 0 && c.killed < c.lost); assert.equal(c.killed + c.wounded + c.captured, c.lost); }
  near((people - peopleOf(s, pid)) * 1000, entry.attackerCasualties.killed, 2, 'people lost at home are the dead');
});

test('the dead are counted against the people who live in a land, however crowded it is', () => {
  for (const folk of [undefined, .4, 6]) {
    const { s } = world(); s.civilizations[pid].eraId = 'industrial'; delete s.civilizations[pid].demographicTransition;
    for (const t of Object.values(s.territories)) if (t.owner === pid) { t.pop = 40; if (folk) t.folk = folk; }
    const before = peopleOf(s, pid); casualtiesToPopulation(s, pid, 5000);
    near(before - peopleOf(s, pid), 5, .001, `thousands lost with density ${folk}`);
  }
});

test('a conquered province keeps its people, whatever ages the two nations live in', () => {
  for (const [loser, winner] of [['iron', 'medieval'], ['modern', 'iron'], ['industrial', 'industrial']]) {
    const { s, foe, field } = world(), t = s.territories[field];
    s.civilizations[foe].eraId = loser; s.civilizations[pid].eraId = winner;
    for (const id of [foe, pid]) delete s.civilizations[id].demographicTransition;
    t.pop = 10; t.folk = 1.3;
    const people = () => folkScale(s, t) * t.pop, before = people(), world0 = peopleOf(s, foe) + peopleOf(s, pid);
    SY.capture(s, t, pid, 'occupy', null);
    assert.equal(t.owner, pid); assert.equal(t.pop, 10, 'the yield of the land does not jump');
    near(people(), before, 1e-6, `${loser} land under a ${winner} nation`);
    near(peopleOf(s, foe) + peopleOf(s, pid), world0, 1e-6, 'people of both nations');
    changeRuler(s, t, foe); near(people(), before, 1e-6, 'taken back'); assert.equal(t.newRule, undefined);
  }
});

test('a land under new rulers grows into their age a little each turn', () => {
  const { s, foe, field } = world(), t = s.territories[field];
  s.civilizations[foe].eraId = 'iron'; s.civilizations[pid].eraId = 'medieval';
  changeRuler(s, t, pid);
  let last = t.newRule, turns = 0;
  while (t.newRule != null && turns++ < 200) { settlePeopleUnderRuler(t); const now = t.newRule ?? 1; assert.ok(now > last && now / last < 1.021); last = now; }
  assert.ok(turns > 20 && turns < 40, `${turns} turns`);
});

test('laws draw on stored influence when the income cannot pay for them', () => {
  const { s } = world();
  s.lawsAndDecisions[pid].laws = Array.from({ length: 60 }, (_, i) => `law${i}`);
  const income = realmYield(s, pid).influence, upkeep = lawUpkeep(s, pid);
  assert.ok(upkeep > 0 && income < 0, `income ${income}, upkeep ${upkeep}`);
  s.resources[pid].influence = 500; SY.createSystems().economyAndUpkeep(s);
  assert.ok(s.resources[pid].influence < 500);
  s.resources[pid].influence = 0; SY.createSystems().economyAndUpkeep(s);
  assert.equal(s.resources[pid].influence, 0, 'the store never falls below nothing');
});

test('a save from before garrisons had health loads with fresh garrisons', () => {
  const { s, order } = world(), city = s.cities[cap]; city.garrison = { spearmen: 2 }; delete city.garrisonHp; delete city.garrisonXp;
  order({ type: 'form_army', territoryId: cap, units: { spearmen: 2 } });
  assert.equal(Object.values(s.armies)[0].hp.spearmen, 1);
});
