import test from 'node:test';
import assert from 'node:assert/strict';
import { FRONT } from '../honor-of-empires/web/src/data/rules.js';
import { historicalRealms, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { sharedBorder, planFronts, frontOutlook, planChange } from '../honor-of-empires/web/src/sim/front_ops.js';
import { frontPlanMultiplier } from '../honor-of-empires/web/src/sim/command_structure.js';
import { armyGroupStrength } from '../honor-of-empires/web/src/sim/systems.js';
const WAR_TECHS = ['trench_warfare', 'mechanized_warfare', 'total_war'];
function campaign(era, nationName, enemyName, known = []) {
  const n = historicalRealms(era).find(x => x.name.includes(nationName));
  const settings = { seed: 7, aiDensity: 'Low', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
  const p = previewWorld(settings, n.people);
  const s = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
  const st = structuredClone(s.state), me = s.playerId, enemy = Object.values(st.civilizations).find(c => c.id !== me && c.displayName.includes(enemyName)).id;
  st.research[me].known = [...st.research[me].known.filter(t => !WAR_TECHS.includes(t)), ...known];
  st.fronts ??= {};
  Object.assign(st.resources[me], { gold: 5000, stone: 5000, wood: 5000 });
  const k = [me, enemy].sort().join('|'); st.diplomacy[k] = { ...st.diplomacy[k], status: 'war', opinion: -100 };
  const border = sharedBorder(st, me, enemy);
  for (const id of Object.keys(st.armies)) if ([me, enemy].includes(st.armies[id].owner)) delete st.armies[id];
  for (const id of border.enemyLine) if (st.cities[id]) st.cities[id].garrison = { militia: 1 };
  const add = (id, owner, territoryId, units) => { st.armies[id] = { id, owner, name: id, territoryId, units, hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])), xp: {}, generalId: null, juniorIds: [], order: null, morale: 80, fatigue: 0 }; return st.armies[id]; };
  return { s, st, me, enemy, border, add };
}

const field = () => {
  const c = campaign('modern', 'United States', 'Canada', ['trench_warfare', 'mechanized_warfare', 'total_war']);
  c.add('a0', c.me, c.border.line[0], { main_battle_tank: 12 });
  c.st.fronts.f = { id: 'f', owner: c.me, enemy: c.enemy, armies: ['a0'], stance: 'hold', name: 'Army Group North', objectiveId: c.border.enemyLine[0] };
  return { ...c, f: c.st.fronts.f };
};

test('a waiting front with an objective prepares its attack, up to a limit', () => {
  const { st, f } = field(); planFronts(st); assert.equal(f.plan, FRONT.plan.perTurn);
  for (let i = 0; i < 12; i++) planFronts(st); assert.equal(f.plan, FRONT.plan.max);
});
test('no objective, no plan; falling back and attacking spend it', () => {
  const { st, f } = field(); f.plan = 12; assert.equal(planChange(st, f, true), -FRONT.plan.spend);
  assert.ok(planChange(st, { ...f, stance: 'fallback' }, false) < 0);
  delete f.objectiveId; planFronts(st); assert.equal(f.plan, 12 - FRONT.plan.spend);
  for (let i = 0; i < 6; i++) planFronts(st); assert.equal(f.plan, 0);
});
test('the plan strengthens the attack only, and the odds the player sees include it', () => {
  const { st, me, f } = field(), a = st.armies.a0, atk = () => armyGroupStrength(st, me, [a], { attacking: true }), def = () => armyGroupStrength(st, me, [a], { attacking: false, defending: true });
  const a0 = atk(), d0 = def(), us = frontOutlook(st, f, [f]).us; f.plan = 20;
  assert.ok(Math.abs(atk() / a0 - 1.2) < 1e-9); assert.equal(def(), d0); assert.equal(frontPlanMultiplier(st, a), 1.2);
  assert.ok(Math.abs(frontOutlook(st, f, [f]).us / us - 1.2) < 0.02);
});
