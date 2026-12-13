import test from 'node:test';
import assert from 'node:assert/strict';

const W = '../honor-of-empires/web/src';
const { TERRITORIES } = await import(`${W}/data/map_data.js`);
const { TOWN_SITES } = await import(`${W}/data/town_sites.js`);
const { Session, previewWorld } = await import(`${W}/sim/session.js`);
const { validateOrder } = await import(`${W}/sim/orders.js`);
const { territoryYield, tradeCapacity } = await import(`${W}/sim/effects.js`);
const { capture } = await import(`${W}/sim/systems.js`);
const T = await import(`${W}/sim/towns.js`);

function rings(d) { const out = []; let cur = null; for (const m of d.matchAll(/([MLZ])([^MLZ]*)/g)) { if (m[1] === 'Z') { if (cur) out.push(cur); cur = null; continue; } const [x, y] = m[2].split(',').map(Number); if (m[1] === 'M') { if (cur) out.push(cur); cur = [[x, y]]; } else cur.push([x, y]); } if (cur) out.push(cur); return out; }
function inside(R, x, y) { let c = false; for (const ring of R) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

function newGame(era = 'ancient', seed = 21) {
  const settings = { difficulty: 'Classic', aiDensity: 'Medium', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customTraits: [], startEra: era, selectedNationId: null, people: 'Woodland People', seed };
  const pv = previewWorld(settings);
  return Session.newGame({ settings, people: settings.people, playerName: 'Test', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
}
/** A mutable copy of a session's state with the player's land given a road, a grown city and plenty in store. */
function workingState(s, cityLevel = 3) {
  const st = structuredClone(s.state); const pid = st.playerCivilizationId;
  const tid = Object.keys(TOWN_SITES).find(id => st.territories[id]?.owner === pid && TOWN_SITES[id].length >= 2) ?? Object.values(st.territories).find(t => t.owner === pid).id;
  st.territories[tid].roads = 1; st.cities[tid].level = cityLevel;
  Object.assign(st.resources[pid], { gold: 5000, wood: 5000, stone: 5000, influence: 500, food: 5000 });
  return { st, pid, tid };
}
const order = (st, pid, o) => ({ orderId: `t-${Math.random()}`, expectedTurn: st.turn, civId: pid, ...o });

test('town sites: up to four per territory, each inside its own territory', () => {
  let total = 0, withSites = 0;
  for (const t of TERRITORIES) {
    const sites = TOWN_SITES[t.id] ?? []; total += sites.length; if (sites.length) withSites++;
    assert.ok(sites.length <= 4, `${t.name} has ${sites.length} sites`);
    const R = rings(t.d);
    for (const s of sites) assert.ok(inside(R, s.x, s.y), `${s.n} lies outside ${t.name}`);
  }
  assert.ok(withSites / TERRITORIES.length >= 0.9, `only ${withSites} territories have town sites`);
  assert.ok(total >= 2400, `only ${total} sites`);
  const named = Object.values(TOWN_SITES).flat().filter(s => s.h).length;
  assert.ok(named / total >= 0.8, 'most sites carry the name of a real town');
});

test('a town can be founded before a road, within the city\'s means, and raises yields', () => {
  const { st, pid, tid } = workingState(newGame());
  const before = territoryYield(st, tid);
  st.territories[tid].roads = 0;
  assert.equal(validateOrder(order(st, pid, { type: 'found_town', territoryId: tid, site: 0, focus: 'farming' }), st), true);
  st.territories[tid].roads = 1;
  assert.equal(validateOrder(order(st, pid, { type: 'found_town', territoryId: tid, site: 0, focus: 'farming' }), st), true);
  T.applyTownOrder(st, { type: 'found_town', civId: pid, territoryId: tid, site: 0, focus: 'farming' }, {});
  assert.equal(T.townsOf(st, tid).length, 1);
  const after = territoryYield(st, tid);
  assert.ok(after.food > before.food, 'a farming village grows more food');
  assert.ok(after.wood < before.wood, 'and needs a little timber');
  assert.match(validateOrder(order(st, pid, { type: 'found_town', territoryId: tid, site: 0, focus: 'trade' }), st), /already/i);
  st.cities[tid].level = 1;
  assert.match(validateOrder(order(st, pid, { type: 'found_town', territoryId: tid, site: 1, focus: 'trade' }), st), /grow the city/i);
});

test('towns grow no larger than their city, and unlock their bonuses as they grow', () => {
  const { st, pid, tid } = workingState(newGame(), 2);
  T.applyTownOrder(st, { type: 'found_town', civId: pid, territoryId: tid, site: 0, focus: 'trade' }, {});
  const routes0 = tradeCapacity(st, pid);
  assert.equal(validateOrder(order(st, pid, { type: 'upgrade_town', territoryId: tid, site: 0 }), st), true);
  T.applyTownOrder(st, { type: 'upgrade_town', civId: pid, territoryId: tid, site: 0 }, {});
  assert.equal(T.townAt(st, tid, 0).level, 2);
  assert.ok(T.townEffects(T.townAt(st, tid, 0)).tradeRoutes === 1, 'a market town at level 2 is a caravan stop');
  if (routes0 > 0) assert.equal(tradeCapacity(st, pid), routes0 + 1);
  assert.match(validateOrder(order(st, pid, { type: 'upgrade_town', territoryId: tid, site: 0 }), st), /grow/i);
  st.cities[tid].level = 3;
  assert.equal(validateOrder(order(st, pid, { type: 'upgrade_town', territoryId: tid, site: 0 }), st), true);
  // several resources per focus, each climbing with level
  for (const f of T.TOWN_FOCUS_IDS) {
    const e1 = T.townEffects({ focus: f, level: 1 }), e3 = T.townEffects({ focus: f, level: 3 });
    assert.ok(Object.keys(T.TOWN_FOCI[f].perLevel).length >= 2, `${f} yields more than one thing`);
    for (const k of Object.keys(T.TOWN_FOCI[f].perLevel)) assert.ok(e3[k] > e1[k], `${f}.${k} grows with the town`);
    assert.ok(T.TOWN_FOCI[f].bonus[2] && T.TOWN_FOCI[f].bonus[3], `${f} unlocks bonuses`);
  }
});

test('a town\'s focus can change, but not every turn; ports need a coast', () => {
  const { st, pid, tid } = workingState(newGame());
  T.applyTownOrder(st, { type: 'found_town', civId: pid, territoryId: tid, site: 0, focus: 'research' }, {});
  assert.match(validateOrder(order(st, pid, { type: 'set_town_focus', territoryId: tid, site: 0, focus: 'military' }), st), /recently/);
  st.turn += T.TOWN_FOCUS_COOLDOWN;
  assert.equal(validateOrder(order(st, pid, { type: 'set_town_focus', territoryId: tid, site: 0, focus: 'military' }), st), true);
  const inland = Object.keys(TOWN_SITES).find(id => !TERRITORIES.find(t => t.id === id).coastal && st.territories[id]?.owner === pid && !T.townAt(st, id, 0));
  if (inland) { st.territories[inland].roads = 1; st.cities[inland].level = 3; assert.match(validateOrder(order(st, pid, { type: 'found_town', territoryId: inland, site: 0, focus: 'naval' }), st), /coast/); }
});

test('war: sacking costs towns a level, razing burns them, raids burn the largest', () => {
  const { st, pid, tid } = workingState(newGame());
  T.applyTownOrder(st, { type: 'found_town', civId: pid, territoryId: tid, site: 0, focus: 'trade' }, {});
  T.applyTownOrder(st, { type: 'found_town', civId: pid, territoryId: tid, site: 1, focus: 'farming' }, {});
  T.townAt(st, tid, 0).level = 3;
  T.townsOnCapture(st, tid, 'sack');
  assert.equal(T.townAt(st, tid, 0).level, 2);
  assert.equal(T.townAt(st, tid, 1).level, 1, 'a village cannot lose a level to a sack');
  assert.ok(T.townsOnRaid(st, tid));
  assert.equal(T.townAt(st, tid, 0).level, 1);
  const enemy = Object.values(st.civilizations).find(c => c.alive && c.id !== pid && !c.isTribe);
  capture(st, st.territories[tid], enemy.id, 'raze', null);
  assert.equal(T.townsOf(st, tid).length, 0, 'razing burns the towns');
});

test('old saves without towns still play, and later starts open with towns', () => {
  const s = newGame();
  const st = structuredClone(s.state); delete st.towns;
  const tid = Object.values(st.territories).find(t => t.owner === st.playerCivilizationId).id;
  assert.ok(Number.isFinite(territoryYield(st, tid).food));
  assert.equal(T.townsOf(st, tid).length, 0);
  const med = newGame('medieval', 5).state;
  const n = Object.values(med.towns).flat().length;
  assert.ok(n > 50, `a medieval start opens with ${n} towns`);
});

test('the AI founds towns in a running game', async () => {
  const s = newGame('bronze', 9);
  const count = () => Object.values(s.state.towns ?? {}).flat().length;
  const n0 = count();
  for (let i = 0; i < 25; i++) { const r = await s.endTurn(); assert.ok(r.advanced, r.reason); }
  assert.ok(count() > n0, `towns ${n0} -> ${count()}`);
});

test('a governor founds and grows towns on the player\'s land, by its priorities', () => {
  const { st, pid, tid } = workingState(newGame());
  const t = st.territories[tid]; t.priorities = { food: 0, growth: 0, industry: 0, wealth: 5, military: 0 };
  // A real living, assigned governor is required for player automation.
  t.governorId='test-town-governor';
  st.greatPeople[t.governorId]={id:t.governorId,civId:pid,alive:true,role:'governor',assignment:tid,trait:'administrator',level:1};
  t.automation=false;
  T.governTowns(st, t, null);
  assert.equal(T.townsOf(st, tid).length, 0, 'paused governor cannot spend');
  t.automation=true;
  T.governTowns(st, t, null);
  assert.equal(T.townsOf(st, tid).length, 1);
  assert.equal(T.townsOf(st, tid)[0].focus, 'trade', 'a wealth-minded governor builds a market town');
  T.governTowns(st, t, null);
  assert.equal(T.townsOf(st, tid).length, 1, 'one action every few turns');
  st.turn += T.TOWN_FOCUS_COOLDOWN; T.governTowns(st, t, null);
  assert.equal(T.townsOf(st, tid).length, 2);
  st.resources[pid].gold = 10; st.turn += T.TOWN_FOCUS_COOLDOWN; T.governTowns(st, t, null);
  assert.equal(T.townsOf(st, tid).length, 2, 'no spending when the treasury is thin');
});
