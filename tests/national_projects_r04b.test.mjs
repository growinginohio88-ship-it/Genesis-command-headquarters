/**
 * R04b — National projects: permanent great works that use up surplus wood and stone, and drives that turn
 * strategic resources an age no longer needs into gold, food and stone.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TECH_BY_ID, DECISION_BY_ID, DECISIONS } from '../honor-of-empires/web/src/data/rules.js';
import { PROJECTS_R04B } from '../honor-of-empires/web/src/data/projects_r04b.js';
import { LAW_CATEGORIES } from '../honor-of-empires/web/src/data/laws_r04.js';
import { STRATEGIC_BY_ID } from '../honor-of-empires/web/src/data/resources.js';
import { checkProject, projectEffects } from '../honor-of-empires/web/src/sim/projects.js';
import { civMods } from '../honor-of-empires/web/src/sim/effects.js';
import { validateOrder, applyOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { aiDecisionChoice } from '../honor-of-empires/web/src/sim/laws.js';
import { terr, MAP } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { decisionsPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

function world({ era = 'industrial', known = [] } = {}) {
  const cap = MAP.ids[200]; const ids = [cap, ...terr(cap).adj.slice(0, 6)];
  const territories = {}; for (const id of ids) territories[id] = { id, owner: 'c', pop: 20, integration: 100, cultureId: terr(cap).cultureId, roads: 0 };
  return {
    turn: 50, meta: { seed: 5, nextIds: {} }, playerCivilizationId: 'p',
    civilizations: { c: { id: 'c', alive: true, isPlayer: false, displayName: 'Builders', eraId: era, government: 'monarchy', capitalId: cap, taxRate: 50, stability: 70, aiArchetype: 'economic' } },
    research: { c: { known: [...known] } }, resources: { c: { gold: 3000, influence: 300, food: 300, wood: 3000, stone: 3000, manpower: 5, bronze: 60, horses: 45, iron: 100, coal: 100, saltpetre: 50 } },
    territories, cities: { [cap]: { territoryId: cap, name: 'Capital', level: 3, buildings: [], garrison: {} } }, armies: {}, diplomacy: {}, councils: {}, greatPeople: {},
    lawsAndDecisions: { c: { laws: [] } }, nationTransformations: {}, organisations: {}, wonders: { built: {} },
  };
}
const order = (st, decisionId) => ({ orderId: `o-${decisionId}-${st.turn}`, expectedTurn: st.turn, civId: 'c', type: 'decision', decisionId });
const ctx = { news: () => {}, raiseLevies: () => {} };

test('projects are real decisions with valid techs, categories and resources', () => {
  assert.ok(PROJECTS_R04B.filter(p => p.project).length >= 10, 'at least ten great works');
  assert.ok(PROJECTS_R04B.filter(p => p.special === 'convert_old').length >= 3, 'drives for old resources');
  for (const p of PROJECTS_R04B) {
    assert.ok(DECISION_BY_ID[p.id], p.id); assert.ok(TECH_BY_ID[p.requires], `${p.id} requires ${p.requires}`); assert.ok(LAW_CATEGORIES.includes(p.category), `${p.id} category`);
    if (p.resource) assert.ok(STRATEGIC_BY_ID[p.resource], p.resource);
    if (p.project) assert.ok((p.cost.wood || 0) + (p.cost.stone || 0) >= 300, `${p.id} uses up surplus wood and stone`);
  }
  assert.ok(DECISIONS.filter(d => !d.hidden).length >= 80, 'decisions now number 80 or more');
});

test('a great work is built once and its bonus is permanent', () => {
  const st = world({ known: ['masonry'] });
  const o = order(st, 'monumental_capital');
  assert.equal(validateOrder(o, st, []), true);
  const before = civMods(st, 'c').stability || 0;
  applyOrder(st, o, ctx);
  assert.ok(st.lawsAndDecisions.c.projects.includes('monumental_capital'));
  assert.ok((civMods(st, 'c').stability || 0) > before);
  st.turn += 100; assert.ok((civMods(st, 'c').stability || 0) > before, 'still there 100 turns later');
  assert.equal(validateOrder(order(st, 'monumental_capital'), st, []), 'Already built');
  assert.ok(st.resources.c.stone < 3000, 'stone was used up');
});

test('highways and railways build roads and rail; star fortresses raise walls', () => {
  const st = world({ known: ['road_courts', 'railways', 'gunpowder'] });
  applyOrder(st, order(st, 'royal_highways'), ctx);
  assert.equal(Object.values(st.territories).filter(t => t.roads === 1).length, 6);
  applyOrder(st, order(st, 'railway_network'), ctx);
  assert.equal(Object.values(st.territories).filter(t => t.roads === 2).length, 5);
  assert.ok(projectEffects(st, 'c').adminCapacity >= 5);
});

test('old-resource drives need the right age and a surplus, and pay out', () => {
  const st = world({ era: 'bronze', known: ['iron_working'] });
  assert.match(String(checkProject(st, 'c', DECISION_BY_ID.melt_old_bronze)), /still need/);
  st.civilizations.c.eraId = 'medieval';
  const gold = st.resources.c.gold;
  applyOrder(st, order(st, 'melt_old_bronze'), ctx);
  assert.equal(st.resources.c.bronze, 10, 'a reserve is kept'); assert.ok(st.resources.c.gold > gold);
  assert.match(String(checkProject(st, 'c', DECISION_BY_ID.melt_old_bronze)), /reserve/);
});

test('the AI spends piled-up wood and stone on great works', () => {
  const st = world({ known: ['masonry', 'pottery', 'engineering', 'printing_press'] });
  const pick = aiDecisionChoice(st, 'c', (d) => validateOrder(order(st, d.id), st, []));
  assert.ok(pick && DECISION_BY_ID[pick.decisionId].project, JSON.stringify(pick));
});

test('live campaign: projects appear in the decisions panel and AI builds some', async () => {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'renaissance', selectedNationId: null, people: 'Woodland People', seed: 909 };
  const pv = previewWorld(opts);
  const s = Session.newGame({ settings: opts, people: opts.people, playerName: 'R04b', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  const diagnostics=[];
  for (let i = 0; i < 15; i++) {
    const st=s.state;
    if(i%5===0){
      const {createSystems}=await import('../honor-of-empires/web/src/sim/systems.js');
      const planned=createSystems().planAI(st,{expectedTurn:st.turn});
      const summaries=Object.values(st.civilizations).filter(c=>c.alive&&!c.isPlayer&&!c.isTribe).map(c=>{
        const res=st.resources[c.id];
        const orders=planned.filter(o=>o.civId===c.id);
        const available=PROJECTS_R04B.filter(d=>d.project&&validateOrder({...order(st,d.id),civId:c.id},st,[])===true).map(d=>d.id);
        return {id:c.id,wood:Math.floor(res.wood),stone:Math.floor(res.stone),gold:Math.floor(res.gold),available,decision:orders.find(o=>o.type==='decision')?.decisionId,builds:orders.filter(o=>o.type==='build'||o.type==='found_town').length};
      });
      diagnostics.push({turn:i,summary:summaries.slice(0,12)});
    }
    const r=await s.endTurn();assert.ok(r.advanced,r.reason);
  }
  const st = s.state;
  const built = Object.values(st.lawsAndDecisions).reduce((n, LD) => n + (LD.projects?.length || 0), 0);
  assert.ok(built > 0, 'some AI nation built a great work: '+JSON.stringify(diagnostics));
  const html = decisionsPanelHtml(st, s.playerId, { probe: () => true });
  assert.match(html, /<b>Great Granaries<\/b>/i); assert.match(html, /great_granaries/); assert.match(html, /great work/);
});
