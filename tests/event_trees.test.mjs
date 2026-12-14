// Branching "What if?" event trees: structure, flags across eras, locks and branches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_TREES, EVENT_TREE_INDEX } from '../honor-of-empires/web/src/data/event_trees.js';
import { EVENT_BY_ID } from '../honor-of-empires/web/src/data/events.js';
import { advanceHistoricalEvents, applyEventChoice, choiceLockReason, eventFlags, eventTreeChronicle, observeWorldConflicts, eventEffects } from '../honor-of-empires/web/src/sim/events.js';
import { ERAS, TECH_BY_ID, GOVERNMENT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { claimsTurn, claimOn, forgeCost } from '../honor-of-empires/web/src/sim/claims.js';
import { orderCost } from '../honor-of-empires/web/src/sim/orders.js';
import { listCandidates, recruitCost } from '../honor-of-empires/web/src/sim/great_people.js';

function state(eraId, turn = 30, res = {}) {
  return {
    turn, playerCivilizationId: 'p', settings: { eventsMode: 'Rich' },
    civilizations: { p: { id: 'p', alive: true, isPlayer: true, eraId, displayName: 'Realm', stability: 60 } },
    research: { p: { known: [] } }, resources: { p: { gold: 500, food: 200, stone: 200, influence: 200, ...res } },
    diplomacy: {}, wonders: { inProgress: {} }, histEvents: { pending: {}, seen: [], lastTurn: {}, activeMods: {} },
  };
}

/** Deliver a chosen root, then keep picking choice `pick(node)` until the tree ends. */
function play(s, rootId, pick) {
  s.histEvents.pending.p = { id: rootId, chainId: rootId, choices: EVENT_BY_ID[rootId].choices };
  const visited = [];
  for (let guard = 0; guard < 20; guard++) {
    const pend = s.histEvents.pending.p;
    if (!pend) {
      if (!s.histEvents.followUps.length) break;
      s.turn = s.histEvents.followUps[0].dueTurn;
      advanceHistoricalEvents(s, () => 0.99, null);
      continue;
    }
    visited.push(pend.id);
    assert.equal(applyEventChoice(s, 'p', pend.id, pick(EVENT_BY_ID[pend.id]), null), true, pend.id);
  }
  return visited;
}
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
const historical = ev => Math.max(0, ev.choices.findIndex(c => c.historical));

test('every playable era has at least one event tree', () => {
  const eras = new Set(Object.values(EVENT_TREE_INDEX).map(t => t.era));
  for (const e of ERAS) assert.ok(eras.has(e.id), `no tree for ${e.id}`);
});

test('every link points at a real node, every node has a free choice, every required flag can be set', () => {
  const ids = new Set(EVENT_TREES.map(n => n.id));
  const settable = new Set(EVENT_TREES.flatMap(n => n.choices.flatMap(c => c.setFlags || [])));
  for (const n of EVENT_TREES) {
    assert.equal(EVENT_BY_ID[n.id], n, `${n.id} is registered`);
    assert.ok(n.history && n.whatIf, `${n.id} has history and a what-if line`);
    assert.ok(n.choices.some(c => !c.requires), `${n.id} always has an open choice`);
    for (const c of n.choices) {
      for (const t of [c.next, ...(c.branches || []).map(b => b.next)].filter(Boolean)) assert.ok(ids.has(t), `${n.id} → ${t}`);
      for (const f of [...(c.requires?.flags || []), ...(c.requires?.anyFlags || [])]) assert.ok(settable.has(f), `${n.id} needs unsettable ${f}`);
    }
    for (const f of [...(n.requiresFlags || []), ...(n.requiresAnyFlags || []), ...(n.blockFlags || [])]) assert.ok(settable.has(f), `${n.id} root flag ${f}`);
  }
});

/** Every event that can open for the realm right now, found by sweeping the pick roll. */
function openable(s) {
  const out = new Set();
  for (let i = 0; i < 200; i++) {
    const t = structuredClone(s);
    t.histEvents.lastTurn = {};
    delete t.histEvents.pending.p;
    advanceHistoricalEvents(t, seq(0, i / 200), null);
    if (t.histEvents.pending.p) out.add(t.histEvents.pending.p.id);
  }
  return out;
}

test('the historical WW1 path leads into Munich; a generous peace leads to a world without the dictator', () => {
  const hist = state('industrial');
  play(hist, 'tree_greatwar_sarajevo', historical);
  assert.ok(eventFlags(hist, 'p').versailles_harsh != null);
  const histOpen = openable(hist);
  assert.ok(histOpen.has('tree_ww2_munich'), 'Munich can open after a harsh peace');
  assert.ok(!histOpen.has('tree_ww2_republic'), 'the republic path stays closed after a harsh peace');

  const alt = state('industrial');
  play(alt, 'tree_greatwar_sarajevo', ev => ev.id === 'tree_greatwar_peace' ? 1 : historical(ev));
  assert.ok(eventFlags(alt, 'p').versailles_lenient != null);
  const altOpen = openable(alt);
  assert.ok(altOpen.has('tree_ww2_republic'), 'a generous peace opens The Republic Endures');
  assert.ok(!altOpen.has('tree_ww2_munich'), 'and keeps the dictator from rising');
});

test('locked choices explain themselves and cannot be chosen', () => {
  const s = state('bronze', 30, { gold: 0 });
  const sea = EVENT_BY_ID.tree_kadesh_sea;
  assert.equal(choiceLockReason(s, 'p', sea.choices[0]), 'Needs the Eternal Treaty');
  s.histEvents.pending.p = { id: sea.id, chainId: 'x', choices: sea.choices };
  assert.equal(applyEventChoice(s, 'p', sea.id, 0, null), false);
  s.histEvents.flags = { p: { eternal_treaty: 1 } };
  assert.equal(choiceLockReason(s, 'p', sea.choices[0]), null);
  assert.equal(applyEventChoice(s, 'p', sea.id, 0, null), true);
});

test('the Industrial WW2 tree can run from Munich to the bomb and records divergences', () => {
  const s = state('industrial');
  const visited = play(s, 'tree_ww2_munich', historical);
  assert.deepEqual(visited, ['tree_ww2_munich', 'tree_ww2_sides', 'tree_ww2_uranium', 'tree_ww2_bomb']);
  const [chron] = eventTreeChronicle(s, 'p');
  assert.equal(chron.steps.length, 4);
  assert.equal(chron.divergences, 0);

  const coup = state('industrial');
  const path = play(coup, 'tree_ww2_munich', ev => ev.id === 'tree_ww2_munich' ? 1 : 0);
  assert.deepEqual(path, ['tree_ww2_munich', 'tree_ww2_plot', 'tree_ww2_coup']);
  assert.ok(eventFlags(coup, 'p').no_ww2 != null);
});

test('a tree opens only once per realm', () => {
  const s = state('industrial');
  play(s, 'tree_ww2_munich', historical);
  s.histEvents.lastTurn = {};
  s.histEvents.seen = s.histEvents.seen.filter(id => id !== 'tree_ww2_munich');
  for (let i = 0; i < 30; i++) {
    delete s.histEvents.pending.p; s.histEvents.lastTurn = {};
    advanceHistoricalEvents(s, () => (i % 10) / 10, null);
    assert.notEqual(s.histEvents.pending.p?.tree, 'tree_ww2');
  }
});

test('tree events fall back to their era banner until illustrated', async () => {
  const { eventStillSrc } = await import('../honor-of-empires/web/src/ui/event_art.js');
  const { eraBannerArt } = await import('../honor-of-empires/web/src/ui/art.js');
  for (const n of EVENT_TREES) assert.equal(eventStillSrc(n.id, 'ancient'), eraBannerArt(n.era));
});


test('tree purchases require full resources and cannot be repeated', () => {
  const s = state('ancient', 30, { food: 0 });
  const ev = EVENT_BY_ID.tree_horse_riders;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  assert.equal(s.resources.p.food, 0);
  assert.equal(eventFlags(s, 'p').horse_trade, undefined);
  s.resources.p.food = 30;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.resources.p.food, 0);
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
});

test('reserved turning point bypasses unlucky rolls but respects Off and pending events', () => {
  const s = state('bronze', 30);
  advanceHistoricalEvents(s, () => 0.99, null);
  assert.equal(s.histEvents.pending.p, undefined);
  s.turn = 38;
  s.settings.eventsMode = 'Off';
  advanceHistoricalEvents(s, () => 0.99, null);
  assert.equal(s.histEvents.pending.p, undefined);
  s.settings.eventsMode = 'Rich';
  s.histEvents.seen = Object.values(EVENT_BY_ID).filter(e=>e.id!=='tree_kadesh_battle').map(e=>e.id);
  s.histEvents.lastTurn.p = 37;
  advanceHistoricalEvents(s, () => 0.99, null);
  assert.equal(s.histEvents.pending.p.id, 'tree_kadesh_battle');
  assert.equal(applyEventChoice(s, 'p', 'tree_kadesh_battle', 0, null), true);
  assert.equal(s.histEvents.turningPoints.p.bronze, 38);
  s.turn = 39;
  advanceHistoricalEvents(s, () => 0.99, null);
  assert.equal(s.histEvents.pending.p, undefined);
});

test('every tree node has at least one affordable unconditional route at zero resources', () => {
  for (const ev of EVENT_TREES) {
    const s = state(ev.era, 30, { gold: 0, food: 0, stone: 0, influence: 0 });
    assert.ok(ev.choices.some(c => !c.requires && !choiceLockReason(s, 'p', c, true)), ev.id);
  }
});


test('writing tree grants real Writing only when normal requirements are met', () => {
  const s = state('ancient', 30, { gold: 45 });
  const ev = EVENT_BY_ID.tree_records_tablets;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  assert.equal(s.resources.p.gold, 45);
  s.research.p.known.push('mysticism');
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.ok(s.research.p.known.includes('writing'));
  assert.equal(s.resources.p.gold, 0);
  assert.equal(s.civilizations.p.eraId, 'ancient');
});

test('monument event speeds only the realm’s own active wonder projects', () => {
  const s = state('ancient', 30, { gold: 35, food: 25 });
  const ev = EVENT_BY_ID.tree_monuments_craft;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  s.wonders.inProgress = { monument: [{ civId: 'p', turnsLeft: 2 }, { civId: 'rival', turnsLeft: 6 }] };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.wonders.inProgress.monument[0].turnsLeft, 1);
  assert.equal(s.wonders.inProgress.monument[1].turnsLeft, 6);
  assert.equal(s.resources.p.gold, 0);
  assert.equal(s.resources.p.food, 0);
});


test('treaty event uses a persistent real partner and forms an eligible alliance', () => {
  const s = state('bronze', 30);
  s.civilizations.q = { id: 'q', alive: true, eraId: 'bronze', displayName: 'Partner' };
  s.diplomacy['p|q'] = { status: 'peace', trade: true, opinion: 25 };
  const ev = EVENT_BY_ID.tree_border_envoys;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, targetId: 'q', choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.diplomacy['p|q'].opinion, 45);
  s.turn = 35;
  advanceHistoricalEvents(s, () => 0.99, null);
  assert.equal(s.histEvents.pending.p.targetId, 'q');
  assert.match(s.histEvents.pending.p.text, /Partner/);
  assert.equal(applyEventChoice(s, 'p', 'tree_border_pact', 0, null), true);
  assert.equal(s.diplomacy['p|q'].status, 'alliance');
  assert.equal(s.resources.p.influence, 185);
});

test('event treaty cannot force an alliance with a human or hostile realm', () => {
  const s = state('bronze', 30);
  s.civilizations.q = { id: 'q', alive: true, isPlayer: true, eraId: 'bronze' };
  s.diplomacy['p|q'] = { status: 'peace', trade: true, opinion: 80 };
  s.histEvents.flags = { p: { border_treaty_goodwill: 20 } };
  const ev = EVENT_BY_ID.tree_border_pact;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, targetId: 'q', choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  s.civilizations.q.isPlayer = false;
  s.diplomacy['p|q'].status = 'war';
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  assert.equal(s.resources.p.influence, 200);
  assert.equal(applyEventChoice(s, 'p', ev.id, 2, null), true);
});

test('AI resolves local trees independently, without consuming the player event', () => {
  const s = state('ancient', 32);
  s.civilizations.q = { id: 'q', alive: true, eraId: 'ancient', displayName: 'Scholar Realm', aiArchetype: 'scientific' };
  s.resources.q = { gold: 200, food: 200, influence: 100 };
  s.research.q = { known: ['mysticism'] };
  s.histEvents.paths = { q: Object.fromEntries(EVENT_TREES.filter(e=>e.aiLocal && e.era==='ancient' && e.tree!=='tree_records').map(e=>[e.tree, [{eventId:e.id,turn:1}]])) };
  const news = [];
  advanceHistoricalEvents(s, () => 0.99, n => news.push(n));
  assert.equal(s.histEvents.pending.q.id, 'tree_records_tablets');
  s.turn = 33;
  advanceHistoricalEvents(s, () => 0.99, n => news.push(n));
  assert.ok(s.research.q.known.includes('writing'));
  assert.equal(s.histEvents.seen.includes('tree_records_tablets'), false);
  assert.equal(s.histEvents.paths.q.tree_records.length, 1);
  assert.ok(news.some(n => n.public && n.eventId === 'tree_records_tablets' && n.eventStage === 'resolved'));
  assert.equal(s.histEvents.paths.p, undefined);
});


test('Modern starts do not replay Munich; conditional postwar branches preserve alternate outcomes', () => {
  const s = state('modern');
  advanceHistoricalEvents(s, seq(0, 0.999), null);
  assert.equal(s.histEvents.pending.p.id, 'tree_modern_reconstruction');
  const historicalPath = play(s, 'tree_modern_reconstruction', historical);
  assert.deepEqual(historicalPath, ['tree_modern_reconstruction', 'tree_modern_rivalry', 'tree_ww2_cuba']);
  const alt = state('modern');
  alt.histEvents.flags = { p: { no_ww2: 22 } };
  advanceHistoricalEvents(alt, seq(0, 0.999), null);
  assert.equal(alt.histEvents.pending.p.id, 'tree_modern_peace');
  assert.deepEqual(play(alt, 'tree_modern_peace', historical), ['tree_modern_peace', 'tree_modern_rivalry']);
});

test('constitutional event uses normal government cost, technology and stability transition', () => {
  const s = state('iron', 30);
  s.civilizations.p.government = 'tribal_council';
  s.territories = {};
  const ev = EVENT_BY_ID.tree_charter_assembly;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  s.research.p.known.push('statecraft');
  const cost = orderCost(s, { type: 'set_government', civId: 'p', govId: 'republic' }).influence;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.civilizations.p.government, 'republic');
  assert.equal(s.resources.p.influence, 200 - cost);
  assert.equal(s.civilizations.p.stability, 50);
  assert.equal(s.civilizations.p.lastGovernmentChangeTurn, 30);
});

test('frontier event starts the normal claim process, with real cost and delay', () => {
  const s = state('iron', 30);
  const tid = MAP.ids.find(id => terr(id)?.adj?.length);
  const neighbor = terr(tid).adj[0];
  s.territories = { [tid]: { id: tid, owner: 'p' }, [neighbor]: { id: neighbor, owner: 'q' } };
  s.civilizations.q = { id: 'q', alive: true, displayName: 'Rival', eraId: 'iron' };
  s.diplomacy['p|q'] = { status: 'peace', opinion: 0 };
  s.research.p.known.push('code_of_laws');
  const ev = EVENT_BY_ID.tree_frontier_petition;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, targetId: neighbor, targetOwner: 'q', choices: ev.choices };
  const cost = forgeCost(s, 'p').influence;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.resources.p.influence, 200 - cost);
  assert.equal(s.claimForge.p.tid, neighbor);
  assert.equal(s.claims?.p?.[neighbor], undefined);
  s.turn = s.claimForge.p.done;
  claimsTurn(s, null);
  assert.equal(claimOn(s, 'p', neighbor)?.kind, 'forged');
});


test('multi-nation conflict record follows actual connected wars, survives saves and does not force war', () => {
  const s = state('industrial', 30);
  for (const id of ['q','r','s','t']) s.civilizations[id] = { id, alive: true, eraId: 'industrial' };
  s.diplomacy = { 'p|q': { status: 'war' }, 'q|r': { status: 'war' }, 'r|s': { status: 'war' }, 's|t': { status: 'peace' } };
  const news = [];
  const w = observeWorldConflicts(s, n => news.push(n));
  assert.equal(w.active.length, 1);
  assert.deepEqual(w.active[0].participants, ['p','q','r','s']);
  const id = w.active[0].id;
  const restored = JSON.parse(JSON.stringify(s));
  restored.turn++;
  assert.equal(observeWorldConflicts(restored, n => news.push(n)).active[0].id, id);
  assert.equal(news.length, 1);
  assert.equal(restored.diplomacy['s|t'].status, 'peace');
  restored.diplomacy['r|s'].status = 'peace';
  const ended = observeWorldConflicts(restored, n => news.push(n));
  assert.equal(ended.active.length, 0);
  assert.equal(ended.history[0].id, id);
  assert.equal(ended.history[0].ended, 31);
  assert.equal(news.length, 2);
});

test('scholar patronage recruits a real candidate with normal cost and no duplicate reward', () => {
  const s = state('medieval', 30, { influence: 5000 });
  s.meta = { seed: 41, nextIds: { gp: 1 } };
  s.greatPeople = {};
  s.territories = {};
  s.cities = {};
  s.armies = {};
  s.councils = {};
  s.talent = { p: { pool: Array.from({length: 120}, (_,i) => i+1), next: 121, acc: 0, legends: {} } };
  const candidates = listCandidates(s,'p').filter(c => c.track === 'scholar').sort((a,b) => b.tier-a.tier || a.serial-b.serial);
  assert.ok(candidates.length);
  const chosen = candidates[0];
  const cost = recruitCost(s, 'p', chosen.serial);
  const ev = EVENT_BY_ID.tree_scholars_patron;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  s.resources.p.influence = cost - 1;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  assert.equal(Object.keys(s.greatPeople).length, 0);
  s.resources.p.influence = cost;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.resources.p.influence, 0);
  assert.equal(Object.values(s.greatPeople)[0].track, 'scholar');
  assert.equal(s.talent.p.pool.includes(chosen.serial), false);
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  assert.equal(Object.keys(s.greatPeople).length, 1);
});


test('new future trees have real technology requirements and colony-gated roots', () => {
  const roots = EVENT_TREES.filter(n => !n.chainOnly && ['tree_solar_crown','tree_wandering_convoy','tree_red_sands','tree_belt_charter','tree_long_forecast','tree_silent_relay'].includes(n.tree));
  assert.equal(roots.length, 6);
  assert.ok(roots.every(n => n.era === 'future' && n.reqTech));
  const s = state('future', 60);
  s.research.p.known = ['fusion_drive'];
  s.histEvents.seen = EVENT_TREES.filter(n => n.id !== 'tree_red_sands_water').map(n => n.id);
  // Exclude legacy roots too, to isolate the colony gate.
  s.histEvents.seen.push(...Object.values(EVENT_BY_ID).filter(n => !n.tree).map(n => n.id));
  s.space = { p: { colonies: [{ body: 'mars', arriveTurn: 61, level: 2 }], done: [], project: null } };
  advanceHistoricalEvents(s, () => 0, null);
  assert.equal(s.histEvents.pending.p, undefined);
  s.turn = 61;
  advanceHistoricalEvents(s, () => 0, null);
  assert.equal(s.histEvents.pending.p.id, 'tree_red_sands_water');
});

test('Mars defense event starts the real paid shield project and cannot duplicate it', () => {
  const s = state('future', 60, { gold: 1000, stone: 500 });
  s.research.p.known = ['fusion_drive','orbital_mechanics','planetary_shield'];
  s.space = { p: { colonies: [{ body: 'mars', arriveTurn: 55, level: 2, defenseLevel: 0 }], done: [], project: null } };
  const ev = EVENT_BY_ID.tree_red_sands_storm;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  const cost = orderCost(s, { type: 'fortify_colony', civId: 'p', bodyId: 'mars', expectedDefense: 0 });
  s.resources.p.gold = cost.gold - 1;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  assert.equal(s.space.p.colonies[0].militaryProject, undefined);
  s.resources.p.gold = 1000;
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(s.resources.p.gold, 1000 - cost.gold);
  assert.equal(s.resources.p.stone, 500 - cost.stone);
  assert.equal(s.space.p.colonies[0].militaryProject.kind, 'defense');
  assert.equal(s.space.p.colonies[0].militaryProject.targetLevel, 1);
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
});

test('the red sands compact honors earlier choices and still has a free route', () => {
  const s = state('future', 60);
  const ev = EVENT_BY_ID.tree_red_sands_compact;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), false);
  s.histEvents.flags = { p: { sands_local: 55 } };
  assert.equal(applyEventChoice(s, 'p', ev.id, 0, null), true);
  assert.equal(eventFlags(s, 'p').sands_compact, 60);
});


test('Future stories do not count fictional choices as historical divergences', () => {
  const s = state('future', 60);
  const ev = EVENT_BY_ID.tree_digital_citizens_petition;
  s.histEvents.pending.p = { id: ev.id, chainId: ev.id, choices: ev.choices };
  assert.equal(applyEventChoice(s,'p',ev.id,0,null),true);
  assert.equal(eventTreeChronicle(s,'p').find(x=>x.treeId==='tree_digital_citizens').divergences,0);
});

test('new science fiction roots and legacy first contact require researched capability', () => {
  for (const id of ['tree_hollow_moon_survey','tree_quarantine_sample','tree_neutral_station_meeting','tree_training_academy_cadets','tree_digital_citizens_petition','tree_warp_test','tree_slab_found','tree_grid_online']) {
    assert.equal(EVENT_BY_ID[id].era,'future');
    assert.ok(EVENT_BY_ID[id].reqTech,id);
  }
});


test('historical variety expansion has five new trees in every historical era and no resource dead ends', () => {
  const roots = EVENT_TREES.filter(n=>n.id.startsWith('tree_h_') && !n.chainOnly);
  for(const era of ERAS.filter(e=>e.id!=='future')) assert.equal(roots.filter(n=>n.era===era.id).length,5,era.id);
  const newNodes=EVENT_TREES.filter(n=>n.id.startsWith('tree_h_'));
  assert.equal(newNodes.length,77);
  for(const n of newNodes) {
    const s=state(n.era,60,{gold:0,food:0,stone:0,influence:0});
    assert.ok(n.choices.length>=2 && n.choices.length<=3,n.id);
    assert.ok(n.choices.some(c=>!choiceLockReason(s,'p',c,true)),n.id+' no affordable path');
  }
});
test('Ancient trade tradition survives the era change and unlocks a Bronze choice', () => {
  const s=state('ancient',30);
  const path=play(s,'tree_h_obsidian_start',()=>0);
  assert.deepEqual(path,['tree_h_obsidian_start','tree_h_obsidian_special']);
  assert.ok(eventFlags(s,'p').ancient_trade_tradition!=null);
  const saved=JSON.parse(JSON.stringify(s));saved.civilizations.p.eraId='bronze';
  const node=EVENT_BY_ID.tree_h_tin_outcome;
  const i=node.choices.findIndex(c=>c.requires?.flags?.includes('ancient_trade_tradition'));
  assert.ok(i>=0);
  saved.histEvents.pending.p={id:node.id,chainId:'tree_h_tin_start',choices:node.choices};
  assert.equal(applyEventChoice(saved,'p',node.id,i,null),true);
  const fresh=state('bronze',60);fresh.histEvents.pending.p={id:node.id,chainId:'tree_h_tin_start',choices:node.choices};
  assert.equal(applyEventChoice(fresh,'p',node.id,i,null),false);
});


test('full event catalog has 10 trees per historical era, valid IDs, legal technology and government references', () => {
  for(const era of ERAS) assert.equal(Object.values(EVENT_TREE_INDEX).filter(t=>t.era===era.id).length,era.id==='future'?15:10,era.id);
  assert.equal(new Set(EVENT_TREES.map(n=>n.id)).size,EVENT_TREES.length);
  const reached=new Set();
  const visit=id=>{if(reached.has(id))return;reached.add(id);const n=EVENT_BY_ID[id];assert.ok(n,id);for(const ch of n.choices)for(const next of [ch.next,...(ch.branches||[]).map(b=>b.next)].filter(Boolean))visit(next);};
  for(const n of EVENT_TREES.filter(n=>!n.chainOnly))visit(n.id);
  assert.equal(reached.size,EVENT_TREES.length);
  for(const n of EVENT_TREES){
    assert.ok(n.choices.length>=2&&n.choices.length<=3,n.id);
    if(n.reqTech)assert.ok(TECH_BY_ID[n.reqTech],n.id);
    for(const ch of n.choices){
      if(ch.grantTech)assert.ok(TECH_BY_ID[ch.grantTech],n.id);
      if(ch.government)assert.ok(GOVERNMENT_BY_ID[ch.government]?.eras.includes(n.era),n.id);
      if(n.aiLocal)for(const id of [ch.next,...(ch.branches||[]).map(b=>b.next)].filter(Boolean))assert.ok(EVENT_BY_ID[id].aiLocal,n.id);
    }
  }
});
test('all event cards resolve a free route and cannot be resolved twice', () => {
  for(const n of EVENT_TREES){
    const s=state(n.era,60,{gold:0,food:0,stone:0,influence:0});
    s.histEvents.pending.p={id:n.id,chainId:n.id};
    const i=n.choices.findIndex(ch=>!ch.requires&&!choiceLockReason(s,'p',ch,true));
    assert.ok(i>=0,n.id);
    assert.equal(applyEventChoice(s,'p',n.id,i,null),true,n.id);
    assert.equal(applyEventChoice(s,'p',n.id,i,null),false,n.id);
    assert.equal(s.histEvents.pending.p,undefined,n.id);
  }
});


test('event bonus overlap stays bounded and expired effects disappear', () => {
  const s=state('industrial',60);
  s.histEvents.activeMods.p=[{until:80,effects:{researchPct:40}},{until:80,effects:{researchPct:35}},{until:60,effects:{goldPct:50}}];
  assert.equal(eventEffects(s,'p').researchPct,60);
  assert.equal(eventEffects(s,'p').goldPct,undefined);
  s.turn=80;
  assert.deepEqual(eventEffects(s,'p'),{});
});
test('invalid choice indexes cannot consume an event', () => {
  const s=state('ancient');const ev=EVENT_BY_ID.tree_h_obsidian_start;
  s.histEvents.pending.p={id:ev.id,chainId:ev.id};
  for(const idx of [-1,0.5,'0','__proto__',999])assert.equal(applyEventChoice(s,'p',ev.id,idx,null),false);
  assert.equal(s.histEvents.pending.p.id,ev.id);
});
test('missing and outdated pending events do not block new era scheduling', () => {
  const s=state('bronze',30);s.histEvents.pending.p={id:'tree_h_obsidian_start',chainId:'x'};
  advanceHistoricalEvents(s,()=>0.99,null);assert.equal(s.histEvents.pending.p,undefined);
  s.histEvents.pending.p={id:'removed-event',chainId:'x'};
  advanceHistoricalEvents(s,()=>0.99,null);assert.equal(s.histEvents.pending.p,undefined);
});
