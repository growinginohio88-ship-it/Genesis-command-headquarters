// Tech pacing plan (Dec 2026): tiers, node targets, costs, neglect floor, diffusion, endgame wall and save migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TECHS, TECH_BY_ID, ERAS, BUILDINGS, UNITS, GOVERNMENTS, LAWS } from '../honor-of-empires/web/src/data/rules.js';
import { ERA_NODE_TARGET, ERA_REQUIRED_NODES, FUTURE_ENDGAME_NODES, withTierNodes } from '../honor-of-empires/web/src/data/tech_tiers.js';
import { breakthroughNeed, breakthroughShortfall } from '../honor-of-empires/web/src/sim/research.js';
import { neglectQualityFloor, NEGLECT_FLOOR_SHARE } from '../honor-of-empires/web/src/sim/research_pace.js';
import { ERA_TYPICAL_QUALITY } from '../honor-of-empires/web/src/data/tech_tiers.js';
import { techCost, diffusionDiscount, DIFFUSION_CAP, doctrineMult, infraDiscount } from '../honor-of-empires/web/src/sim/future.js';
import { DOCTRINE_GROUPS, DOCTRINE_EXTRA_MULT, INFRA_DISCOUNT, researchDoctrineEffects } from '../honor-of-empires/web/src/data/tech_tiers.js';
import { infrastructureShortfall, hasResearchInfrastructure, buildingCostFor, breakthroughShortfall as shortfall, validateResearchPlan, researchPath } from '../honor-of-empires/web/src/sim/research.js';
import { BUILDING_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { migrateTechTiers } from '../honor-of-empires/web/src/sim/session.js';
import { eraStartConfig } from '../honor-of-empires/web/src/sim/world.js';
import { futureTechCost } from '../honor-of-empires/web/src/data/future.js';

const nodesIn = (era) => TECHS.filter(t => t.era === era && !t.repeatable && !t.doctrine);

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
    assert.equal(t.requires[0], t.tier === 2 ? t.tierOf : `${t.tierOf}_${t.tier - 1}`, 'a tier needs the tier before it');
    assert.equal(t.requires.length, t.crossLink ? 2 : 1, 'plus at most one cross-lane link');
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

test('doctrine forks: every age of war offers 2–3 doctrines; the first sets your way, the rest cost more but stay open', () => {
  const eras = new Set(DOCTRINE_GROUPS.map(g => g.era));
  for (const e of ['bronze', 'iron', 'industrial', 'future']) assert.ok(eras.has(e), e);
  for (const g of DOCTRINE_GROUPS) {
    assert.ok(g.options.length >= 2 && g.options.length <= 3, g.id);
    for (const r of g.requires) assert.ok(TECH_BY_ID[r] && !TECH_BY_ID[r].tierOf, `${g.id} needs ${r}`);
    for (const o of g.options) { const t = TECH_BY_ID[o.id]; assert.ok(t?.doctrine === g.id && t.cost > 0 && !t.tiers, o.id); }
  }
  const g = DOCTRINE_GROUPS[0], [a, b] = g.options.map(o => TECH_BY_ID[o.id]);
  const s = { turn: 1, civilizations: { c: { alive: true, eraId: g.era } }, research: { c: { known: [] } }, diplomacy: {} };
  assert.equal(doctrineMult(s, 'c', b), 1);
  s.research.c.known = [a.id];
  assert.equal(doctrineMult(s, 'c', b), DOCTRINE_EXTRA_MULT);
  assert.equal(shortfall(s, 'c', b.id), 0, 'a second doctrine is never locked');
});

test('requirement webs: Tier II links across lanes, Tier III needs its building, and mastery makes it cheaper', () => {
  const linked = TECHS.filter(t => t.crossLink);
  assert.ok(linked.length > 50);
  for (const t of linked) {
    const base = TECH_BY_ID[t.tierOf], partner = TECH_BY_ID[t.crossLink];
    assert.equal(t.tier, 2); assert.equal(partner.era, base.era); assert.notEqual(partner.branch, base.branch);
    assert.ok(!partner.tierOf && !partner.breakthrough && !partner.doctrine);
  }
  const gated = TECHS.find(t => t.needsBuilding);
  assert.equal(gated.tier, 3);
  const s = { turn: 1, civilizations: { c: { alive: true, eraId: gated.era } }, research: { c: { known: [] } }, diplomacy: {}, cities: {}, territories: { x: { owner: 'c' } }, lawsAndDecisions: { c: { laws: [] } } };
  assert.equal(infrastructureShortfall(s, 'c', gated.id), gated.needsBuilding);
  assert.ok(shortfall(s, 'c', gated.id) > 0);
  const s2 = { ...s, turn: 2, cities: { x: { territoryId: 'x', buildings: [gated.needsBuilding] } } };
  assert.equal(infrastructureShortfall(s2, 'c', gated.id), null);
  const base = BUILDING_BY_ID[gated.masteryBuilding].cost;
  const k = Object.keys(base)[0];
  const s3 = { ...s2, turn: 3, research: { c: { known: [gated.id] } } };
  assert.ok(buildingCostFor(s3, 'c', gated.masteryBuilding)[k] < base[k]);
  const soft = TECHS.find(t => t.infraBuilding);
  const s4 = { ...s, turn: 4, cities: { x: { territoryId: 'x', buildings: [soft.infraBuilding] } } };
  assert.equal(infraDiscount(s4, 'c', soft), INFRA_DISCOUNT);
  assert.equal(infraDiscount(s, 'c', soft), 0);
});

test('historical starts inherit no more than one doctrine per previous group', () => {
  for (const era of ERAS) {
    const known = eraStartConfig(era.id).known;
    for (const group of DOCTRINE_GROUPS) assert.ok(group.options.filter(o => known.includes(o.id)).length <= 1, group.id);
  }
});
test('doctrines distinguish the first choice and avoid double-counting operational bonuses', () => {
  const a = 'doctrine_phalanx', b = 'doctrine_cavalry_masters';
  const first = researchDoctrineEffects([a,b]);
  assert.equal(first.role_spear,8); assert.equal(first.role_cav,2);
  const other = researchDoctrineEffects([b,a]);
  assert.equal(other.role_cav,8); assert.equal(other.role_spear,2);
  assert.equal(researchDoctrineEffects([a], {role_spear:12}).role_spear,0);
  assert.equal(researchDoctrineEffects([a], {role_spear:3}).role_spear,5);
});
test('infrastructure recognises upgrades and same-turn construction, conquest and ruin', () => {
  const upgrade = BUILDINGS.find(b => b.replaces);
  assert.ok(upgrade);
  const s = { turn:1,cities:{x:{territoryId:'x',buildings:[]}},territories:{x:{owner:'a'}} };
  assert.equal(hasResearchInfrastructure(s,'a',upgrade.replaces),false);
  s.cities.x.buildings.push(upgrade.replaces);
  assert.equal(hasResearchInfrastructure(s,'a',upgrade.replaces),true);
  s.cities.x.buildings = [upgrade.id];
  assert.equal(hasResearchInfrastructure(s,'a',upgrade.replaces),true);
  s.territories.x.owner = 'b';
  assert.equal(hasResearchInfrastructure(s,'a',upgrade.replaces),false);
  assert.equal(hasResearchInfrastructure(s,'b',upgrade.replaces),true);
  s.cities.x.ruins = true;
  assert.equal(hasResearchInfrastructure(s,'b',upgrade.replaces),false);
});
test('Future endgame has an actual prerequisite-valid 80-node route without infrastructure mastery', () => {
  const known=TECHS.filter(t=>t.era!=='future'&&!t.locked&&!t.repeatable).map(t=>t.id);
  const s={turn:1,civilizations:{a:{alive:true,eraId:'future'}},research:{a:{known}},cities:{},territories:{},diplomacy:{}};
  const path=researchPath(s,'a','hyperspace_navigation');
  assert.ok(validateResearchPlan(s,'a','hyperspace_navigation',path),'hyperspace needs a playable path');
  assert.ok(path.filter(id=>TECH_BY_ID[id]?.era==='future').length>=FUTURE_ENDGAME_NODES+1);
});
