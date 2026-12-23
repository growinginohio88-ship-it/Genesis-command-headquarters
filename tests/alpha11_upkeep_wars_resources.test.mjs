import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, UNIT_BY_ID, TECH_BY_ID, ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { STRATEGIC_IDS, UNIT_RES, UNIT_FUEL } from '../honor-of-empires/web/src/data/resources.js';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { civMods, realmYield, stackUpkeep } from '../honor-of-empires/web/src/sim/effects.js';
import { sharedBorder } from '../honor-of-empires/web/src/sim/front_ops.js';
import { affordable } from '../honor-of-empires/web/src/sim/orders.js';
import { planAI } from '../honor-of-empires/web/src/sim/ai.js';

function modern() {
  const n = historicalRealms('modern').find(x => x.name.includes('United States'));
  const settings = { seed: 7, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: 'modern', selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
  const p = previewWorld(settings, n.people), s = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
  return { st: structuredClone(s.state), me: s.playerId };
}
const needs = u => STRATEGIC_IDS.some(k => u.cost?.[k]);

test('pay discounts apply to what is left, in any order, and never reach zero', () => {
  assert.ok(Math.abs(stackUpkeep(-40, -10) + 46) < 1e-9);
  assert.ok(Math.abs([-10, 5, -40, -12].reduce(stackUpkeep, 0) - [-12, -40, 5, -10].reduce(stackUpkeep, 0)) < 1e-9);
  assert.ok([-40, -40, -40, -120, -100].reduce(stackUpkeep, 0) > -100);
});
test('no army of the modern world earns its nation gold', () => {
  const { st } = modern();
  for (const c of Object.values(st.civilizations)) if (c.alive) { assert.ok((civMods(st, c.id).upkeepPct || 0) > -90, c.displayName); assert.ok(realmYield(st, c.id).upkeepGold >= 0, c.displayName); }
});
test('a computer nation weaker as a whole still attacks where the border is badly held', () => {
  const { st, me } = modern(), foe = Object.values(st.civilizations).find(c => c.displayName.includes('Canada')).id;
  st.research[foe].known = [...new Set([...st.research[foe].known, 'trench_warfare', 'mechanized_warfare', 'total_war'])]; st.fronts = {};
  const k = [me, foe].sort().join('|'); st.diplomacy[k] = { ...st.diplomacy[k], status: 'war', opinion: -100 };
  const border = sharedBorder(st, foe, me);
  // our army stands beside one part of the border, a great enemy army beside another
  const post = border.line.find(id => border.enemyLine.some(e => terr(id).adj.includes(e)) && border.enemyLine.some(e => !terr(id).adj.includes(e)));
  const far = border.enemyLine.find(e => !terr(post).adj.includes(e)); assert.ok(post && far);
  const stance = garrison => {
    const s = structuredClone(st); for (const id of Object.keys(s.armies)) if (s.armies[id].owner === foe || border.enemyLine.includes(s.armies[id].territoryId)) delete s.armies[id];
    for (const id of border.enemyLine) if (s.cities[id]) { s.cities[id].garrison = { ...garrison }; s.cities[id].walls = 0; }
    s.armies.a = { ...structuredClone(Object.values(st.armies).find(a => a.owner === foe)), id: 'a', territoryId: post, units: { main_battle_tank: 8 }, hp: { main_battle_tank: 1 }, order: null };
    s.armies.b = { ...structuredClone(s.armies.a), id: 'b', owner: me, territoryId: far, units: { main_battle_tank: 40 } };
    s.fronts.f = { id: 'f', owner: foe, enemy: me, armies: ['a'], stance: 'hold', name: 'Army Group North' };
    return planAI(s, s.turn).find(o => o.type === 'set_front' && o.frontId === 'f')?.stance ?? 'hold';
  };
  assert.equal(stance({ militia: 1 }), 'advance'); assert.equal(stance({ main_battle_tank: 20 }), 'hold');
});
test('newer units need the resources of their age, and every age keeps troops that need none', () => {
  for (const id of Object.keys({ ...UNIT_RES, ...UNIT_FUEL })) assert.ok(UNIT_BY_ID[id], id);
  for (const id of ['cataphracts', 'teutonic_knights', 'janissary_corps', 'heavy_howitzer', 'mlrs_battery', 'kinetic_artillery']) assert.ok(needs(UNIT_BY_ID[id]), id);
  for (const e of ERAS) assert.ok(UNITS.some(u => u.era === e.id && !u.naval && !u.air && u.role !== 'support' && !needs(u) && !u.fuel), e.id);
  for (const u of UNITS) if (u.fuel) assert.ok(Object.keys(u.fuel).some(k => u.cost[k]), u.id);
});
test('a missing resource names the technology that finds it', () => {
  const { st, me } = modern(); st.research[me].known = st.research[me].known.filter(t => t !== 'gunpowder'); st.resources[me].saltpetre = 0;
  assert.match(affordable(st, me, { saltpetre: 1 }), new RegExp(TECH_BY_ID.gunpowder.name));
});
