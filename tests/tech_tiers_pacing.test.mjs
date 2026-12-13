// Tech pacing plan (Dec 2026): tiers, node targets, costs, neglect floor, diffusion, endgame wall and save migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TECHS, TECH_BY_ID, ERAS, BUILDINGS, UNITS, GOVERNMENTS, LAWS } from '../honor-of-empires/web/src/data/rules.js';
import { ERA_NODE_TARGET, ERA_REQUIRED_NODES, FUTURE_ENDGAME_NODES, withTierNodes } from '../honor-of-empires/web/src/data/tech_tiers.js';
import { breakthroughNeed, breakthroughShortfall } from '../honor-of-empires/web/src/sim/research.js';
import { neglectQualityFloor, NEGLECT_FLOOR_SHARE } from '../honor-of-empires/web/src/sim/research_pace.js';
import { ERA_TYPICAL_QUALITY } from '../honor-of-empires/web/src/data/tech_tiers.js';
import { techCost, diffusionDiscount, DIFFUSION_CAP } from '../honor-of-empires/web/src/sim/future.js';
import { migrateTechTiers } from '../honor-of-empires/web/src/sim/session.js';
import { futureTechCost } from '../honor-of-empires/web/src/data/future.js';

const nodesIn = (era) => TECHS.filter(t => t.era === era && !t.repeatable);

test('every era reaches its research-node target, growing era by era', () => {
  let prev = 0;
  for (const e of ERAS) {
    const n = nodesIn(e.id).length;
    assert.equal(n, ERA_NODE_TARGET[e.id], e.id);
    assert.ok(n >= prev, `${e.id} should not shrink`);
    prev = n;
  }
});

test('tiers share the original bonus and keep every unlock on Tier I', () => {
  for (const t of TECHS.filter(t => t.tierOf)) {
    const base = TECH_BY_ID[t.tierOf];
    assert.ok(base, t.id);
    assert.equal(base.tier, 1);
    assert.equal(t.era, base.era);
    assert.equal(t.requires.length, 1, 'a tier only needs the tier before it');
    assert.ok(!t.unlocks && !t.breakthrough && !t.gate && !t.doomsday && !t.counter && !t.endgame, `${t.id} must not carry unlocks or flags`);
  }
  const refs = [...BUILDINGS.map(b => b.requires), ...UNITS.map(u => u.requires), ...GOVERNMENTS.map(g => g.requires), ...LAWS.map(l => l.requires)].flat().filter(Boolean);
  for (const id of refs) assert.ok(!TECH_BY_ID[id]?.tierOf, `${id} unlocks content but is a Tier II/III node`);
});

test('an era breakthrough can be reached from Tier I and II nodes alone', () => {
  for (const e of ERAS) {
    const bt = TECHS.find(t => t.era === e.id && t.breakthrough && t.advancesTo);
    if (!bt) continue;
    const reachable = nodesIn(e.id).filter(t => !t.breakthrough && t.tier !== 3).length;
    assert.ok(reachable >= breakthroughNeed(e.id), `${e.id}: ${reachable} < ${breakthroughNeed(e.id)}`);
    assert.equal(breakthroughNeed(e.id), ERA_REQUIRED_NODES[e.id]);
  }
});

test('node costs are flat within an era: Tier III and deep columns cost at most ~1.5x a first node', () => {
  for (const e of ERAS) {
    const nodes = nodesIn(e.id).filter(t => !t.breakthrough && t.cost > 0);
    const min = Math.min(...nodes.map(t => t.cost)), max = Math.max(...nodes.map(t => t.cost));
    assert.ok(max / min <= 1.5 + 1e-9, `${e.id}: ${min}..${max}`);
  }
});

test('neglect never slows research below half the typical speed of its era (≤ ~5 turns a node)', () => {
  assert.equal(NEGLECT_FLOOR_SHARE, 0.5);
  for (const e of ERAS) assert.ok(Math.abs(neglectQualityFloor(e.id) - ERA_TYPICAL_QUALITY[e.id] / 2) < 1e-9, e.id);
});

test('knowledge diffusion: nodes known by contacts cost less, capped', () => {
  const tech = TECH_BY_ID.bronze_working;
  const civs = { a: { alive: true } };
  const research = { a: { known: [] } };
  const diplomacy = {};
  for (let i = 0; i < 10; i++) { civs['c' + i] = { alive: true }; research['c' + i] = { known: ['bronze_working'] }; diplomacy['a|c' + i] = { status: 'peace' }; }
  const s = { turn: 1, civilizations: civs, research, diplomacy };
  assert.equal(diffusionDiscount(s, 'a', tech.id), DIFFUSION_CAP);
  const lone = { turn: 1, civilizations: { a: { alive: true } }, research: { a: { known: [] } }, diplomacy: {} };
  assert.ok(techCost(s, 'a', tech) < techCost(lone, 'a', tech));
});

test('the Future endgame needs many Future nodes, and Future Tech grows 1.2x a level', () => {
  const endgame = TECHS.filter(t => t.endgame);
  assert.ok(endgame.some(t => t.id === 'hyperspace_navigation'));
  const s = { civilizations: { a: { alive: true, eraId: 'future' } }, research: { a: { known: [] } } };
  assert.equal(breakthroughShortfall(s, 'a', 'hyperspace_navigation'), FUTURE_ENDGAME_NODES);
  assert.ok(Math.abs(futureTechCost(2) / futureTechCost(1) - 1.2) < 0.01);
});

test('old saves keep every bonus: known techs gain their new tiers once', () => {
  const split = TECHS.find(t => t.tiers === 3);
  const env = { committedState: { research: { a: { known: [split.id] } } } };
  const out = migrateTechTiers(env).committedState;
  assert.deepEqual(new Set(out.research.a.known), new Set(withTierNodes([split.id], TECH_BY_ID)));
  assert.ok(out.research.a.known.includes(`${split.id}_3`));
  assert.ok(out.techTiers);
  // a new game is stamped and left alone
  const fresh = { committedState: { techTiers: 1, research: { a: { known: [split.id] } } } };
  assert.equal(migrateTechTiers(fresh), fresh);
});
