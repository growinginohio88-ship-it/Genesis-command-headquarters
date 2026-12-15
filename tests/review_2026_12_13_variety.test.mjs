// 2026-12-13 balance and variety review: event chains, holy orders, elite obsolescence and AI variety.
import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceHistoricalEvents, applyEventChoice } from '../honor-of-empires/web/src/sim/events.js';
import { EVENT_CHAINS } from '../honor-of-empires/web/src/data/event_chains.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { availableUnits, holyOrderLockReason, obsoleteRecruitmentTarget, HOLY_ORDER_UNIT_IDS } from '../honor-of-empires/web/src/sim/effects.js';
import { holyOrderUnitFor } from '../honor-of-empires/web/src/sim/religion.js';
import { aiNationalTaste } from '../honor-of-empires/web/src/sim/laws.js';
import { aiGovernmentPriority } from '../honor-of-empires/web/src/sim/ai.js';
import { LAWS, UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { FAITHS } from '../honor-of-empires/web/src/data/faiths.js';

function eventState() {
  return {
    turn: 20, playerCivilizationId: 'p', settings: { eventsMode: 'Rich' },
    civilizations: { p: { id: 'p', alive: true, isPlayer: true, eraId: 'medieval', displayName: 'Realm', stability: 20 } },
    research: { p: { known: [] } }, resources: { p: { gold: 100, food: 20, stone: 10, influence: 100 } },
    diplomacy: {}, wonders: { inProgress: {} }, histEvents: { pending: {}, seen: [], lastTurn: {}, activeMods: {} },
  };
}

test('choosing an event-chain option with a follow-up schedules it instead of throwing', () => {
  const root = EVENT_CHAINS.find(e => !e.chainOnly && e.choices.some(c => c.next));
  const idx = root.choices.findIndex(c => c.next);
  const state = eventState();
  state.histEvents.pending.p = { id: root.id, chainId: root.id, choices: root.choices };
  assert.equal(applyEventChoice(state, 'p', root.id, idx, () => {}), true);
  assert.equal(state.histEvents.followUps.length, 1);
  assert.equal(state.histEvents.followUps[0].chainId, root.id);
  assert.equal(state.histEvents.pending.p, undefined);
});

test('due follow-ups wait while another event is pending, then arrive one at a time', () => {
  const state = eventState();
  state.histEvents.followUps = [
    { civId: 'p', eventId: 'chain_unrest_reform', dueTurn: 5, chainId: 'a' },
    { civId: 'p', eventId: 'chain_faith_council', dueTurn: 6, chainId: 'b' },
  ];
  const pending = EVENT_CHAINS.find(e => e.id === 'chain_unrest_petition');
  assert.ok(pending, 'pending fixture must be a real catalog event');
  state.histEvents.pending.p = { id: pending.id, choices: pending.choices };
  advanceHistoricalEvents(state, () => 1, null);
  assert.equal(state.histEvents.followUps.length, 2, 'nothing is discarded while an event is pending');
  delete state.histEvents.pending.p;
  advanceHistoricalEvents(state, () => 1, null);
  assert.equal(state.histEvents.pending.p.id, 'chain_unrest_reform');
  assert.equal(state.histEvents.followUps.length, 1, 'the second follow-up stays queued');
});

let medieval;
function medievalSession() {
  if (medieval) return medieval;
  const settings = { startEra: 'medieval', difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', nationSize: 'Multiple', placement: 'Historical', people: 'Woodland People', seed: 20261213, pace: 'Standard', startingResources: 'Standard', naturalDisasters: true, wondersEnabled: true, eventsMode: 'Standard' };
  const pv = previewWorld(settings);
  medieval = Session.newGame({ settings, people: settings.people, playerName: 'Review', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  return medieval;
}

test('each faith family raises only its own holy order', () => {
  const s = structuredClone(medievalSession().state), id = medievalSession().playerId, civ = s.civilizations[id];
  const christian = FAITHS.find(f => /catholic/i.test(f.id + f.name));
  const islamic = FAITHS.find(f => /sunni/i.test(f.id + f.name));
  assert.ok(christian && islamic);
  civ.faith = christian.id;
  assert.equal(holyOrderUnitFor(civ.faith).id, 'templar_knights');
  assert.equal(holyOrderLockReason(s, id, 'templar_knights'), null);
  assert.match(holyOrderLockReason(s, id, 'ghazi_riders'), /another faith/);
  civ.faith = islamic.id;
  assert.equal(holyOrderLockReason(s, id, 'ghazi_riders'), null);
  assert.match(holyOrderLockReason(s, id, 'templar_knights'), /another faith/);
  s.research[id].known.push('theology');
  const ids = new Set(availableUnits(s, id).map(u => u.id));
  for (const other of HOLY_ORDER_UNIT_IDS.filter(x => x !== 'ghazi_riders')) assert.ok(!ids.has(other), other + ' must not be offered');
});

test('elite and specialist regiments retire in a later era once their upgrade can be recruited', () => {
  const s = structuredClone(medievalSession().state), id = medievalSession().playerId;
  const templar = UNIT_BY_ID.templar_knights, next = UNIT_BY_ID[templar.upgradesTo];
  assert.ok(templar.elite && next);
  const known = s.research[id].known;
  if (!known.includes(next.requires)) known.push(next.requires);
  if (!known.includes(templar.requires)) known.push(templar.requires);
  s.civilizations[id].eraId = 'medieval';
  assert.equal(obsoleteRecruitmentTarget(s, id, 'templar_knights'), null, 'still recruitable in its own era');
  s.civilizations[id].eraId = 'renaissance';
  assert.equal(obsoleteRecruitmentTarget(s, id, 'templar_knights')?.id, next.id, 'retired once the realm has moved on');
});

test('AI national taste is stable for a nation and differs between nations', () => {
  const state = { civilizations: { a: { rosterId: 'NAT_A' }, b: { rosterId: 'NAT_B' } } };
  const law = LAWS[0];
  assert.equal(aiNationalTaste(state, 'a', law), aiNationalTaste(state, 'a', law));
  const spread = new Set(LAWS.slice(0, 30).map(l => aiNationalTaste(state, 'a', l).toFixed(3)));
  assert.ok(spread.size > 10, 'taste varies by law');
  for (const l of LAWS) { const v = aiNationalTaste(state, 'b', l); assert.ok(v > 0.55 && v < 1.45); }
});

test('medieval AI governments no longer collapse onto the republic', () => {
  const firsts = {};
  for (let i = 0; i < 40; i++) {
    const roll = i / 40;
    const civ = { aiArchetype: 'balanced', eraId: 'medieval', stability: 70 };
    const first = aiGovernmentPriority(civ, { stability: 70 }, false, roll)[0];
    firsts[first] = (firsts[first] || 0) + 1;
  }
  assert.ok(Object.keys(firsts).length >= 3, JSON.stringify(firsts));
  assert.ok((firsts.republic || 0) < 30, JSON.stringify(firsts));
});

test('due event follow-ups are chronological and publish a structured trigger',()=>{
 const s=eventState(),news=[];
 s.histEvents.followUps=[{civId:'p',eventId:'chain_faith_council',dueTurn:12,chainId:'later'},{civId:'p',eventId:'chain_unrest_reform',dueTurn:5,chainId:'earlier'}];
 advanceHistoricalEvents(s,()=>1,n=>news.push(n));
 assert.equal(s.histEvents.pending.p.chainId,'earlier');
 assert.equal(news[0].eventId,'chain_unrest_reform');
 assert.equal(news[0].eventStage,'triggered');
 assert.equal(s.histEvents.followUps.length,1);
});
