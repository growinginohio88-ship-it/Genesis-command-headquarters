/** Great People for large nations: room, price, several calls a turn, the best person for each post, the leader's choice of governors. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { postsOf, recruitCost, reserveSlots, appointGovernors, openGovernorships, postNeeds, postFit, listCandidates, recruitCandidate } from '../honor-of-empires/web/src/sim/great_people.js';
import { personAttributes } from '../honor-of-empires/web/src/sim/person_attributes.js';
import { emptyPosts, ratingOf } from '../honor-of-empires/web/src/ui/great_people_page.js';

function newSession(era = 'ancient', seed = 4242) {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: era, selectedNationId: null, people: 'Woodland People', seed };
  const pv = previewWorld(opts);
  return Session.newGame({ settings: opts, people: opts.people, playerName: 'R02 Realm', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
}
const mine = (st, pid) => Object.values(st.greatPeople).filter(g => g.civId === pid && g.alive);
/** Give the player n cities. */
function grow(st, pid, n) {
  const own = Object.values(st.territories).filter(t => t.owner === pid && st.cities[t.id]).length, model = Object.values(st.cities).find(c => st.territories[c.territoryId ?? c.id]?.owner === pid) || Object.values(st.cities)[0];
  for (const t of Object.values(st.territories).filter(t => !t.owner && !st.cities[t.id]).slice(0, n - own)) { t.owner = pid; st.cities[t.id] = { ...structuredClone(model), id: t.id, name: 'City ' + t.id, ruins: false, siege: null }; }
}

test('every city is a governor post and the reserve grows with the nation', () => {
  const st = structuredClone(newSession().state), pid = st.playerCivilizationId; grow(st, pid, 40);
  const rows = Object.fromEntries(postsOf(st, pid).rows.map(r => [r.id, r.value]));
  assert.equal(rows.governors, 40); assert.equal(rows.reserve, reserveSlots(st, pid)); assert.equal(rows.reserve, 11);
});

test('ordinary recruitment has no escalating headcount surcharge', () => {
  const st = structuredClone(newSession().state), pid = st.playerCivilizationId, one = mine(st, pid)[0];
  const at = n => { const c = structuredClone(st); for (let i = mine(c, pid).length; i < n; i++) c.greatPeople['x' + i] = { ...one, id: 'x' + i }; return recruitCost(c, pid, null, true); };
  assert.equal(at(12),0);assert.equal(at(20),0);assert.equal(at(60),0);
});

test('several people can be called in one turn, but nobody twice', () => {
  const s = newSession(), pid = s.playerId; s.instant = true; s.commitImmediate(d => { d.resources[pid].influence = 2000; return { ok: true }; });
  const before = mine(s.state, pid).length, [a, b] = s.state.talent[pid].pool;
  assert.ok(s.order({ type: 'seek_great_person', candidate: a }).accepted); const second = s.order({ type: 'seek_great_person', candidate: b });
  assert.ok(second.accepted, second.reason); assert.ok(!s.order({ type: 'seek_great_person', candidate: a }).accepted);
  assert.equal(mine(s.state, pid).length + s.pending.filter(p => p.type === 'seek_great_person').length, before + 2);
});

test('calls that wait for the end of the turn cannot exceed the room', () => {
  const s = newSession(), st = structuredClone(s.state), pid = s.playerId, order = (candidate, i) => ({ type: 'seek_great_person', candidate, civId: pid, orderId: 'o' + i, expectedTurn: st.turn });
  st.resources[pid].influence = 1e5; const pool = st.talent[pid].pool; let pending = [];
  for (let i = 0; i < 30; i++) { const o = order(pool[i], i); if (validateOrder(o, st, pending) === true) pending.push(o); }
  assert.equal(mine(st, pid).length + pending.length, Math.max(13, postsOf(st, pid).total));
});

test('a candidate keeps the ratings shown before they were called', () => {
  const st = structuredClone(newSession().state), pid = st.playerCivilizationId, c = listCandidates(st, pid).find(x => !x.historical);
  assert.deepEqual(personAttributes(recruitCandidate(st, pid, c.serial)), personAttributes(c));
});

test('each empty post names the best free person, and nobody twice', () => {
  const st = structuredClone(newSession().state), pid = st.playerCivilizationId, posts = emptyPosts(st, pid), named = posts.filter(p => p.person).map(p => p.person.id);
  assert.ok(posts.length); assert.equal(new Set(named).size, named.length);
  const first = posts[0], free = mine(st, pid).filter(g => !g.role || g.role === 'none');
  assert.equal(postFit(first.person, first.needs), Math.max(...free.map(g => postFit(g, first.needs))));
  assert.deepEqual([90, 70, 69, 45, 44].map(ratingOf), ['strong', 'strong', 'moderate', 'moderate', 'weak']);
});

test('the leader chooses governors only when asked, moves nobody and keeps doing it each turn', async () => {
  const s = newSession(), pid = s.playerId; s.instant = true;
  assert.equal(s.state.civilizations[pid].leaderPicksGovernors, undefined);
  s.commitImmediate(d => { grow(d, pid, 4); const g = mine(d, pid)[0]; g.role = 'leader'; g.assignment = pid; d.civilizations[pid].leaderGpId = g.id; const general = mine(d, pid)[1]; general.role = 'general'; general.assignment = 'kept'; return { ok: true }; });
  const kept = mine(s.state, pid).filter(g => g.role !== 'none').map(g => [g.id, g.role, g.assignment]), money = s.state.resources[pid].influence;
  assert.ok(openGovernorships(s.state, pid).length >= 3);
  const r = s.order({ type: 'set_governor_choice', enabled: true }); assert.ok(r.accepted, r.reason);
  assert.equal(openGovernorships(s.state, pid).length, 0); assert.equal(s.state.resources[pid].influence, money);
  for (const [id, role, at] of kept) assert.deepEqual([s.state.greatPeople[id].role, s.state.greatPeople[id].assignment], [role, at]);
  const largest = Object.values(s.state.territories).filter(t => t.owner === pid && s.state.cities[t.id]).sort((a, b) => b.pop - a.pop || String(a.id).localeCompare(String(b.id))), needs = postNeeds(s.state, pid, 'governor');
  const fits = largest.map(t => postFit(s.state.greatPeople[t.governorId], needs)); assert.deepEqual(fits, fits.slice().sort((a, b) => b - a));
  s.commitImmediate(d => { const t = d.territories[largest[0].id]; const g = d.greatPeople[t.governorId]; g.alive = false; t.governorId = null; return { ok: true }; });
  await s.endTurn(); assert.ok(s.state.greatPeople[s.state.territories[largest[0].id].governorId]?.alive);
});

test('without a leader the choice cannot be handed over', () => {
  const s = newSession(); s.commitImmediate(d => { d.civilizations[d.playerCivilizationId].leaderGpId = null; return { ok: true }; });
  assert.match(String(s.order({ type: 'set_governor_choice', enabled: true }).reason), /no leader/);
  assert.equal(appointGovernors({ ...structuredClone(s.state), greatPeople: {} }, s.playerId).length, 0);
});
