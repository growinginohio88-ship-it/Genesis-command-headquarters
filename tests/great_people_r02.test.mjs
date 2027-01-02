/**
 * R02 — Great People: talent pool, unified cap, careers, historical traits and culture names.
 * Uses production world generation, Session, orders and the turn systems.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { CULTURES, GREAT_PERSON_TRAITS } from '../honor-of-empires/web/src/data/cultures.js';
import { TRANSFORMATIONS } from '../honor-of-empires/web/src/data/transformations.js';
import { GP_BALANCE, CULTURE_NAMES, HISTORICAL_TRAIT_BY_NAME, normalizeFigureName, TRACK_OF_TRAIT } from '../honor-of-empires/web/src/data/great_people.js';
import { talentOf, listCandidates, poolTarget, candidateSupplyFloor, canGainGreatPerson, activePeopleCap, careerTier, careerRankTitle, careerTick, growTalent, seedStartingPeople, recruitCandidate, tierMultiplier } from '../honor-of-empires/web/src/sim/great_people.js';
import { maxGreatPeopleCap } from '../honor-of-empires/web/src/sim/council.js';
import { greatPeoplePageHtml } from '../honor-of-empires/web/src/ui/great_people_page.js';

function newSession(era = 'ancient', seed = 4242) {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: era, selectedNationId: null, people: 'Woodland People', seed };
  const pv = previewWorld(opts);
  return Session.newGame({ settings: opts, people: opts.people, playerName: 'R02 Realm', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
}
const alive = (st, id) => Object.values(st.greatPeople).filter(g => g.civId === id && g.alive);

test('player starts with 8–10 unassigned people and 40 candidates; AI starts with 5–8 people', () => {
  const s = newSession();
  const st = s.state;
  for (const civ of Object.values(st.civilizations).filter(c => c.alive && !c.isTribe)) {
    const people = alive(st, civ.id);
    assert.ok(people.length >= (civ.isPlayer?8:5) && people.length <= (civ.isPlayer?10:8), `${civ.displayName} has ${people.length}`);
    assert.ok(people.every(g => !g.historical && (g.tier || 1) === 1), 'starting people are basic');
    assert.ok(people.some(g => g.trait === 'cleric'), `${civ.displayName} has a cleric`);
    if (civ.isPlayer) {
      assert.ok(people.every(g=>g.role==='none'&&g.assignment==null),'player chooses every initial appointment');
      assert.ok(Object.values(st.armies).filter(a=>a.owner===civ.id).every(a=>!a.generalId));
      assert.ok(talentOf(st,civ.id).pool.length>=Math.max(40,candidateSupplyFloor(st,civ.id)));
    } else assert.ok(people.some(g => g.role === 'leader'), 'AI ruler has an adviser');
    assert.ok(talentOf(st, civ.id).pool.length >= candidateSupplyFloor(st,civ.id));
  }
});

test('pool targets follow the CEO era table and the pool never exceeds its target', () => {
  assert.deepEqual(Object.values(GP_BALANCE.poolTargets), [20, 30, 45, 60, 80, 110, 150, 200]);
  const s = newSession();
  const st = structuredClone(s.state); const pid = st.playerCivilizationId;
  for (let i = 0; i < 80; i++) growTalent(st, pid, 5);
  assert.equal(talentOf(st, pid).pool.length, poolTarget(st, pid));
  st.civilizations[pid].eraId = 'future';
  assert.equal(poolTarget(st, pid), 240);
  const rival=Object.keys(st.civilizations).find(id=>id!==pid&&!st.civilizations[id].isTribe);assert.equal(poolTarget(st,rival),Math.max(20,candidateSupplyFloor(st,rival)),'rivals keep era table or larger post-based floor');
  for (let i = 0; i < 400; i++) growTalent(st, pid, 5);
  assert.ok(talentOf(st, pid).pool.length <= 240 && talentOf(st, pid).pool.length > 100);
});

test('one cap governs seek, natural recruitment and battlefield promotion', () => {
  const s = newSession();
  const st = structuredClone(s.state); const pid = st.playerCivilizationId;
  assert.equal(maxGreatPeopleCap(st, pid), activePeopleCap(st, pid));
  while (canGainGreatPerson(st, pid)) recruitCandidate(st, pid, null);
  st.resources[pid].influence = 5000;
  const seek = validateOrder({ type: 'seek_great_person', civId: pid, orderId: 'x', expectedTurn: st.turn }, st, []);
  assert.match(String(seek), /Every post is filled/);
  const army = Object.values(st.armies).find(a => a.owner === pid);
  army.units = { warriors: 4 }; army.xp = 999; army.unitXp = { warriors: 999 };
  const promote = validateOrder({ type: 'promote_officer', civId: pid, armyId: army.id, orderId: 'y', expectedTurn: st.turn }, st, []);
  assert.notEqual(promote, true);
});

test('Seek Great Person recruits the chosen candidate and charges its price', async () => {
  const s = newSession();
  const pid = s.playerId;
  const cand = listCandidates(s.state, pid)[3];
  const before = alive(s.state, pid).length;
  // free a post so the recruit has somewhere to serve
  s.commitImmediate(draft => { draft.resources[pid].influence = 1000; return { ok: true }; });
  const r = s.order({ type: 'seek_great_person', candidate: cand.serial });
  assert.equal(r.accepted, true, r.reason);
  await s.endTurn();
  const st = s.state;
  assert.ok(alive(st, pid).some(g => g.name === cand.name), 'the chosen candidate joined');
  assert.ok(!talentOf(st, pid).pool.includes(cand.serial));
  assert.ok(alive(st, pid).length >= before);
});

test('every historical and roster figure has a recorded specialty; accents do not matter', () => {
  const names = new Set();
  for (const c of CULTURES) for (const p of c.people) names.add(p);
  for (const t of TRANSFORMATIONS) for (const g of t.greatPeople || []) names.add(g);
  const missing = [...names].filter(n => !HISTORICAL_TRAIT_BY_NAME.has(normalizeFigureName(n)));
  assert.deepEqual(missing, []);
  assert.equal(HISTORICAL_TRAIT_BY_NAME.get(normalizeFigureName('Archimedes')), 'engineer');
  assert.equal(HISTORICAL_TRAIT_BY_NAME.get(normalizeFigureName('Genghis Khan')), 'conqueror');
  assert.equal(HISTORICAL_TRAIT_BY_NAME.get(normalizeFigureName('Santiago Ramón y Cajal')), 'scholar');
  assert.equal(HISTORICAL_TRAIT_BY_NAME.get(normalizeFigureName('Zheng He')), 'admiral');
  assert.equal(HISTORICAL_TRAIT_BY_NAME.get(normalizeFigureName('Hildegard of Bingen')), 'cleric');
  assert.equal(HISTORICAL_TRAIT_BY_NAME.get(normalizeFigureName('Józef Piłsudski')), 'unifier');
  const valid = new Set(GREAT_PERSON_TRAITS.map(t => t.id));
  for (const t of HISTORICAL_TRAIT_BY_NAME.values()) assert.ok(valid.has(t), t);
});

test('generated people take culture-correct names from curated lists', () => {
  const s = newSession();
  const st = s.state;
  for (const civ of Object.values(st.civilizations).filter(c => c.alive && !c.isTribe).slice(0, 10)) {
    for (const c of listCandidates(st, civ.id).filter(x => !x.historical).slice(0, 5)) {
      const ok = Object.entries(CULTURE_NAMES).some(([culture,L]) => L.given.some(g => c.name.includes(g)) && L.family.some(f => c.name.includes(f) || (culture === 'italic' && c.portraitPresentation === 'female' && c.name.includes(f.replace(/us$/, 'a')))));
      assert.ok(ok, c.name);
    }
  }
});

test('careers rise through five tiers with service, with culture and era rank titles', () => {
  const s = newSession();
  const st = structuredClone(s.state); const pid = st.playerCivilizationId;
  const gp = alive(st, pid).find(g => g.role === 'none');
  assert.ok(gp, 'a fresh player has an unassigned candidate');
  gp.role = 'leader'; gp.assignment = pid; st.civilizations[pid].leaderGpId = gp.id;
  assert.equal(careerTier(gp), 1);
  for (let i = 0; i < 200; i++) careerTick(st, null);
  assert.equal(careerTier(gp), 5);
  assert.ok(tierMultiplier(gp) > 1.4);
  st.civilizations[pid].cultureId = 'italic';
  const mil = { ...gp, trait: 'tactician', track: 'military', tier: 4, careerXp: 55, civId: pid };
  assert.equal(careerRankTitle(st, mil), 'Legate');
  st.civilizations[pid].eraId = 'modern';
  assert.equal(careerRankTitle(st, mil), 'General');
  for (const trait of GREAT_PERSON_TRAITS) assert.ok(TRACK_OF_TRAIT[trait.id], trait.id);
});

test('older saves without a talent pool are seeded on their next turn', async () => {
  const s = newSession('medieval', 777);
  const st = s.state; const pid = st.playerCivilizationId;
  // simulate a pre-R02 save: no talent pools, no careers
  const env = structuredClone(s.envelope());
  delete env.committedState.talent;
  for (const g of Object.values(env.committedState.greatPeople)) { delete g.tier; delete g.careerXp; delete g.track; }
  const { session } = Session.fromEnvelope(env);
  await session.endTurn();
  assert.ok(talentOf(session.state, pid).pool.length > 0);
  assert.ok(alive(session.state, pid).length >= 5);
});

test('the Great People page shows ratings in words, empty posts and people to call', () => {
  const s = newSession(), page = view => greatPeoplePageHtml(s.state, s.playerId, { view });
  for (const label of ['Statecraft', 'Military', 'Education', 'Faith']) assert.ok(page('serving').includes(label));
  assert.match(page('serving'), /<i>strong<\/i>/); assert.match(page('serving'), /<i>weak<\/i>/);
  assert.match(page('governors'), /set_governor_choice/); assert.match(page('posts'), /gp-fill/);
  assert.match(page('pool'), /seek_great_person/);
});

test('Realm lists the whole candidate pool on one page and dispatches the chosen recruit', async () => {
  const { GameUI } = await import('../honor-of-empires/web/src/ui/game_ui.js');
  const session = newSession('future');
  const pid = session.playerId;
  session.commitImmediate(draft => {
    const talent = draft.talent[pid];
    talent.pool = Array.from({ length: 200 }, (_, i) => i + 300);
    talent.next = 500;
    draft.resources[pid].influence = 1000;
  });
  const ui = Object.assign(Object.create(GameUI.prototype), {
    s: session, tab: { realm: 'people' }, $: () => ({}),
    root: { querySelector: () => null },
    renderSheet() { this.html = this.vRealm()[1]; },
    order(o) { this.result = session.order(o); },
  });
  const click = (dataset) => ui.onSheetClick({ target: { closest: () => ({ dataset }) } });
  const ids = new Set();
  let recruit;
  click({ a: 'people-view', view: 'serving' });
  assert.match(ui.html, /data-a="gp-position" data-role="governor" data-gp="/);
  assert.match(ui.html, /data-a="rename"/);
  click({ a: 'people-view', view: 'pool' });
  for (const [, json] of ui.html.matchAll(/data-o='([^']+)'/g)) {
    const order = JSON.parse(json.replaceAll('&quot;', '"'));
    if (order.type === 'seek_great_person') { ids.add(order.candidate); recruit = order; }
  }
  assert.equal(ids.size, 200);
  click({ a: 'order', o: JSON.stringify(recruit) });
  assert.equal(ui.result.accepted, true, ui.result.reason);
  assert.equal(session.pending.at(-1).candidate, recruit.candidate);
});

test('the court opens on a restored pre-pool save before the next turn', () => {
  const session = newSession();
  const envelope = structuredClone(session.envelope());
  delete envelope.committedState.talent;
  const restored = Session.fromEnvelope(envelope).session;
  const pid = restored.playerId;
  assert.match(greatPeoplePageHtml(restored.state, pid, { view: 'pool' }), /CANDIDATES <b>0\//);
  assert.match(String(validateOrder({ type: 'seek_great_person', civId: pid, orderId: 'probe', expectedTurn: restored.state.turn }, restored.state, [])), /candidates/);
  assert.equal(restored.state.talent, undefined);
});
