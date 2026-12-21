import test from 'node:test';
import assert from 'node:assert/strict';

import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { createSystems } from '../honor-of-empires/web/src/sim/systems.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { overmatchProfile, overmatchMult } from '../honor-of-empires/web/src/sim/effects.js';
import { tacticsFor, tacticEligibility } from '../honor-of-empires/web/src/sim/tactics.js';
import { domainForceProfile } from '../honor-of-empires/web/src/sim/combat_operations.js';
import { authorizeAutomationOrder, automationKeepsReserve } from '../honor-of-empires/web/src/sim/automation_approval.js';
import { adminCapacity } from '../honor-of-empires/web/src/sim/administration.js';
import { renderTacticalVisual, renderDomainReportVisual } from '../honor-of-empires/web/src/ui/tactical_visual.js';

const U = id => UNIT_BY_ID[id];

test('technology overmatch: older troops lose effectiveness against later ages, never the reverse', () => {
  assert.equal(overmatchMult(U('rifle_division'), overmatchProfile({ rifle_division: 10 })), 1, 'same age fights at full strength');
  assert.equal(overmatchMult(U('main_battle_tank'), overmatchProfile({ spearmen: 50 })), 1, 'newer troops are not penalised against older ones');
  assert.ok(overmatchMult(U('spearmen'), overmatchProfile({ main_battle_tank: 2 })) < 0.1, 'spears against modern armour');
  assert.ok(overmatchMult(U('pikemen'), overmatchProfile({ armored_division: 2 })) < 0.35, 'pikes against the first tanks');
  assert.ok(overmatchMult(U('knights'), overmatchProfile({ musketeers: 5 })) >= 0.8, 'one age behind is a disadvantage, not a rout');
  const mixed = overmatchMult(U('spearmen'), overmatchProfile({ spearmen: 9, main_battle_tank: 1 }));
  assert.ok(mixed > 0.85 && mixed < 1, 'the penalty follows the enemy make-up');
  assert.equal(overmatchProfile({ machine_gun_company: 4 }), null, 'support troops do not set the age of a force');
});

// A real engagement between two AI realms, fought until it is decided.
function battle({ att, def, terrain = null, era = 'modern' }) {
  const opts = {
    difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard',
    eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '',
    customTraits: [], startEra: 'ancient', selectedNationId: null, people: 'Woodland People', seed: 20261213,
  };
  const preview = previewWorld(opts);
  const session = Session.newGame({ settings: opts, people: opts.people, playerName: 'Overmatch Test', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
  const s = structuredClone(session.state);
  const pid = s.playerCivilizationId;
  const eid = Object.keys(s.civilizations).find(id => id !== pid && s.civilizations[id]?.alive);
  s.civilizations[pid].isPlayer = false;
  s.armies = Object.fromEntries(Object.entries(s.armies).filter(([, a]) => a.owner !== pid && a.owner !== eid));
  let field = null;
  for (const id of MAP.ids) {
    if (s.cities?.[id] || (terrain && terr(id).terrain !== terrain)) continue;
    const adj = (terr(id).adj || []).find(a => !s.cities?.[a] && !Object.values(s.armies).some(x => x.territoryId === id || x.territoryId === a));
    if (adj) { field = { enemy: id, friendly: adj }; break; }
  }
  assert.ok(field);
  s.territories[field.friendly].owner = pid;
  s.territories[field.enemy].owner = eid;
  const key = [pid, eid].sort().join('|');
  s.diplomacy[key] ||= {};
  s.diplomacy[key].status = 'war';
  const techs = [...new Set(Object.values(UNIT_BY_ID).map(u => u.requires).filter(Boolean))];
  for (const id of [pid, eid]) { s.research[id].known = [...new Set([...s.research[id].known, ...techs])]; s.civilizations[id].eraId = era; }
  const army = (id, owner, units) => ({ id, owner, name: id, territoryId: field.enemy, units: { ...units }, hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])), xp: {}, morale: 80, fatigue: 0, organization: 100, lowSupply: false, generalId: null, order: null, auto: false, battlePlan: 'standard' });
  s.armies.A = army('A', pid, att);
  s.armies.D = army('D', eid, def);
  const systems = createSystems();
  for (let turn = 1; turn <= 30; turn++) {
    s.turn = turn;
    systems.militaryUpdates(s);
    const report = (s.battleReports || []).find(r => r.attackerId === pid && r.defenderId === eid);
    if (report) return report;
  }
  assert.fail('the battle was not decided');
}

test('equal spending: tanks beat spearmen, and spears and pikes cannot break armour, even in the mountains', () => {
  // 2 main battle tanks cost about as much as 28 spearmen; 9 armoured divisions about as much as 45 pikemen.
  assert.equal(battle({ att: { main_battle_tank: 6 }, def: { spearmen: 84 }, terrain: 'mountains' }).attackerWins, true);
  assert.equal(battle({ att: { spearmen: 84 }, def: { armored_division: 9 }, terrain: 'plains' }).attackerWins, false);
  assert.equal(battle({ att: { pikemen: 45 }, def: { armored_division: 9 }, terrain: 'plains' }).attackerWins, false);
  assert.equal(battle({ att: { knights: 25 }, def: { rifle_division: 14, machine_gun_company: 4 }, terrain: 'plains', era: 'industrial' }).attackerWins, false);
});

test('an era keeps its own signature tactic and the one carried over from the age before', () => {
  const ids = era => tacticsFor({ civilizations: { c: { eraId: era } } }, { owner: 'c', units: { rifle_division: 1 } }).map(([id]) => id);
  const industrial = ids('industrial');
  assert.ok(industrial.includes('trench_defense') && industrial.includes('volley_fire'));
  assert.ok(!industrial.includes('spear_wall') && !industrial.includes('armored_breakthrough'));
  assert.ok(ids('future').includes('armored_breakthrough') && ids('future').includes('dispersed_cells'));
  assert.ok(ids('ancient').includes('loose_formation') && !ids('ancient').includes('spear_wall'));
});

test('every submarine and carrier counts in the naval phases', () => {
  const state = { research: { c: { known: Object.values(UNIT_BY_ID).map(u => u.requires).filter(Boolean) } }, civilizations: { c: {} } };
  for (const id of ['submarine', 'uboat_wolfpack', 'nuclear_sub', 'cloaked_sub_cruiser']) assert.ok(domainForceProfile(state, 'c', { [id]: 2 }).subsurface > 0.99, id);
  for (const id of ['fleet_carrier_i', 'supercarrier', 'carrier_dreadnought']) assert.ok(domainForceProfile(state, 'c', { [id]: 2 }).carrier > 0.99, id);
  assert.equal(domainForceProfile(state, 'c', { tank_destroyer: 2 }).screen, 0, 'a tank destroyer is not a naval escort');
});

test('trench defense requires technology, constructed works and ownership', () => {
  const army = { id: 'A', owner: 'c', territoryId: 't', units: { rifle_division: 1 } };
  const state = { civilizations: { c: { eraId: 'industrial' } }, research: { c: { known: [] } }, territories: { t: { owner: 'c', fieldWorks: { trenches: 1 } } } };
  assert.notEqual(tacticEligibility(state, army, 'trench_defense'), true);
  state.research.c.known.push('trench_warfare');
  state.territories.t.fieldWorks.trenches = 0;
  assert.notEqual(tacticEligibility(state, army, 'trench_defense'), true);
  state.territories.t.fieldWorks.trenches = 1;
  assert.equal(tacticEligibility(state, army, 'trench_defense'), true);
  state.territories.t.owner = 'enemy';
  assert.notEqual(tacticEligibility(state, army, 'trench_defense'), true);
  state.territories.t.owner = 'c';
  state.territories.t.fieldWorks = {};
  assert.notEqual(tacticEligibility(state, army, 'trench_defense'), true);
});

test('battle visualization reflects constructed owned defenses even before round one', () => {
  const tid = MAP.ids[0];
  const state = { civilizations: { a: { eraId: 'industrial' }, d: { eraId: 'industrial' } }, territories: { [tid]: { owner: 'd', fieldWorks: { trenches: 2 } } }, research: {} };
  const engagement = { territoryId: tid, attackerId: 'a', defenderId: 'd' };
  const draw = () => renderTacticalVisual(state, engagement, [], [], false);
  assert.match(draw(), /bc06\/works\/trench_zigzag\.webp/);
  assert.match(draw(), /bc06\/works\/trench_revetment\.webp/);
  assert.doesNotMatch(draw(), /combat\/fieldworks\/fw_trench_(?:straight|reinforced)/);
  assert.doesNotMatch(draw(), /animateMotion|animateTransform/);
  state.civilizations.a.eraId=state.civilizations.d.eraId='modern';
  assert.match(draw(), /bc06\/works\/trench_modern\.webp/);
  state.civilizations.a.eraId=state.civilizations.d.eraId='future';
  assert.match(draw(), /bc06\/works\/trench_future\.webp/);
  state.civilizations.a.eraId=state.civilizations.d.eraId='industrial';
  state.territories[tid].fieldWorks.trenches = 0;
  engagement.visualCues = { trenches: 2 };
  assert.doesNotMatch(draw(), /bc06\/works\/trench_zigzag\.webp/);
  state.territories[tid].fieldWorks.trenches = 2;
  state.territories[tid].owner = 'a';
  assert.doesNotMatch(draw(), /bc06\/works\/trench_zigzag\.webp/);
  state.territories[tid].owner = 'd';
  engagement.naval = true;
  assert.doesNotMatch(draw(), /bc06\/works\/trench_zigzag\.webp/);
});

test('battle playback does not fire before a recorded round and respects reduced motion', () => {
  const id = 'rifle_division', tid = MAP.ids[0], tech = UNIT_BY_ID[id].requires;
  const state = { civilizations: { a: { eraId: 'industrial' }, d: { eraId: 'industrial' } }, territories: { [tid]: { owner: 'd' } }, research: { a: { known: [tech] }, d: { known: [tech] } } };
  const e = { territoryId: tid, attackerId: 'a', defenderId: 'd' };
  const attackers = [{ owner: 'a', units: { [id]: 1 } }];
  const defenders = [{ owner: 'd', units: { [id]: 1 } }];
  assert.doesNotMatch(renderTacticalVisual(state, e, attackers, defenders, true), /animateMotion|animateTransform/);
  e.lastRound = { phase: 'engagement', attackerLost: 5, defenderLost: 2 };
  const animated = renderTacticalVisual(state, e, attackers, defenders, true);
  assert.match(animated, /animateTransform/);
  assert.doesNotMatch(animated, /repeatCount="indefinite"/);
  const reduced = renderTacticalVisual(state, e, attackers, defenders, false);
  assert.doesNotMatch(reduced, /<animate|<set /);
  assert.match(reduced, /−5/);
  assert.match(reduced, /−2/);
  for (const domain of ['air','orbital']) {
    const report = { attackerPower: 10, defenderPower: 10 };
    assert.doesNotMatch(renderDomainReportVisual(report, domain, true), /repeatCount="indefinite"/);
    assert.doesNotMatch(renderDomainReportVisual(report, domain, false), /<animate|<set /);
  }
});

test('explicit automation spending limits constrain even remembered paid orders', () => {
  const s={turn:3,playerCivilizationId:'c',civilizations:{c:{automationPolicy:{spending:0}}},resources:{c:{gold:100}},automationApproval:{c:{requests:[],permissions:{'spending:build':true},declined:{}}}};
  assert.equal(automationKeepsReserve(s,'c',{gold:20}),true);
  assert.equal(automationKeepsReserve(s,'c',{gold:50}),false);
  assert.equal(authorizeAutomationOrder(s,'c',{type:'build',territoryId:'t',buildingId:'farm'},{gold:50}),false);
  assert.equal(s.automationApproval.c.requests.length,1);
  s.civilizations.c.automationPolicy.spending=5;
  assert.equal(authorizeAutomationOrder(s,'c',{type:'build',territoryId:'t',buildingId:'farm'},{gold:50}),true);
  assert.equal(authorizeAutomationOrder(s,'c',{type:'diplomacy',action:'declare_war'},{}),false);
});
test('administrative capacity counts each living domestic governor once', () => {
  const s={turn:1,civilizations:{c:{eraId:'ancient',government:'tribal_council'}},research:{c:{known:[]}},greatPeople:{g:{alive:true,civId:'c',trait:'administrator'},foreign:{alive:true,civId:'other',trait:'administrator'}},territories:{a:{id:'a',owner:'c',governorId:'g'},b:{id:'b',owner:'c',governorId:'g'},d:{id:'d',owner:'c',governorId:'foreign'}},cities:{}};
  const value=()=>adminCapacity(s,'c',{}).rows.find(r=>r.label==='Governors')?.value||0;
  assert.equal(value(),2);
  s.greatPeople.g.alive=false;
  assert.equal(value(),0);
});
