/**
 * Espionage refinement — spy networks that grow over time and operations unlocked by technology.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { COVERT_OPS, covertOpReady, covertOdds, executeCovertOp, espionageTurn, networkLevel, networkSlots, networkGrowth, activeSpyTargets } from '../honor-of-empires/web/src/sim/espionage.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { opinionOf } from '../honor-of-empires/web/src/sim/opinion.js';
import { NETWORK } from '../honor-of-empires/web/src/data/espionage.js';
import { espionagePanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

function world(known = ['envoys', 'statecraft', 'banking']) {
  const civ = (id, extra) => ({ id, alive: true, displayName: id.toUpperCase(), eraId: 'iron', government: 'monarchy', stability: 60, ...extra });
  return {
    turn: 30, meta: { seed: 5, nextIds: { news: 1 } }, playerCivilizationId: 'c',
    civilizations: { c: civ('c', { isPlayer: true }), d: civ('d') },
    research: { c: { known: [...known] }, d: { known: [] } },
    resources: { c: { gold: 5000, influence: 500 }, d: { gold: 1000, influence: 200 } },
    territories: {}, cities: {}, armies: {}, diplomacy: { 'c|d': { status: 'peace', opinion: 0, since: 1 } }, councils: {}, greatPeople: {},
  };
}
const run = (s, op, target = 'd') => executeCovertOp(s, 'c', target, op, () => {});

test('there are many more operations, each opened by a technology and most by a strong enough network', () => {
  assert.ok(COVERT_OPS.length >= 19, `operations: ${COVERT_OPS.length}`);
  assert.equal(new Set(COVERT_OPS.map(o => o.id)).size, COVERT_OPS.length, 'one operation per id');
  assert.ok(new Set(COVERT_OPS.map(o => o.requires)).size >= 14, 'spread over the eras by technology');
  assert.ok(COVERT_OPS.every(o => o.icon && o.text), 'every operation has an icon and a description');
  assert.match(String(covertOpReady(world(['envoys']), 'c', 'd', 'recon')), /Statecraft/);
  const s2 = world();
  assert.equal(covertOpReady(s2, 'c', 'd', 'recon'), true);
  assert.match(String(covertOpReady(s2, 'c', 'd', 'bribe_officials')), /Needs a network of 25. Yours is 0/);
  assert.match(String(validateOrder({ orderId: 'o', expectedTurn: s2.turn, civId: 'c', type: 'covert_op', targetCivId: 'd', opId: 'bribe_officials' }, s2, [])), /network/);
  s2.spyNetworks = { c: { d: { strength: 25, since: 1 } } };
  assert.equal(covertOpReady(s2, 'c', 'd', 'bribe_officials'), true);
});

test('an established network grows every turn, more slowly against counter-intelligence, and strong ones keep the target in view', () => {
  const s = world();
  const r = run(s, 'recon');
  if (r.success) assert.equal(networkLevel(s, 'c', 'd'), NETWORK.plant); else s.spyNetworks = { c: { d: { strength: NETWORK.plant, since: s.turn } } };
  const g = networkGrowth(s, 'c', 'd');
  espionageTurn(s, () => {});
  assert.equal(networkLevel(s, 'c', 'd'), NETWORK.plant + g, 'grew by its growth; new agents lie low and are not uncovered');
  const guarded = world(); guarded.research.d.known = ['code_of_laws', 'civil_service', 'bureaucracy', 'state_bureaus'];
  assert.ok(networkGrowth(guarded, 'c', 'd') < networkGrowth(world(), 'c', 'd'), 'counter-intelligence slows it');
  assert.ok(covertOdds(guarded, 'c', 'd', 'sabotage').detect > covertOdds(world(), 'c', 'd', 'sabotage').detect, '…and catches more agents');
  s.spyNetworks.c.d.strength = NETWORK.revealAt;
  assert.ok(activeSpyTargets(s, 'c').includes('d'), 'a strong network keeps their lands in view');
  assert.equal(networkSlots(world(['envoys']), 'c'), 1); assert.equal(networkSlots(world(), 'c'), 2);
});

test('counter-intelligence: rooting out their spies cuts their network; strong networks make operations likelier', () => {
  const s = world(); s.spyNetworks = { d: { c: { strength: 50, since: 1 } } };
  const r = run(s, 'root_out_spies');
  assert.ok(r.ok && r.success && !r.detected);
  assert.equal(networkLevel(s, 'd', 'c'), 50 - NETWORK.rootOut);
  assert.ok(opinionOf(s, 'c', 'd') < 0, 'we think less of them');
  const shallow = world(), deep = world(); deep.spyNetworks = { c: { d: { strength: 80, since: 1 } } };
  assert.ok(covertOdds(deep, 'c', 'd', 'steal_tech').success > covertOdds(shallow, 'c', 'd', 'steal_tech').success);
  // bribing officials moves gold and spends some of the network
  let done = null;
  for (let t = 0; t < 40 && !done; t++) { const x = world(); x.turn += t; x.spyNetworks = { c: { d: { strength: 40, since: 1 } } }; const res = run(x, 'bribe_officials'); if (res.success) done = x; }
  assert.ok(done, 'a bribe succeeds within 40 tries');
  assert.ok(done.resources.c.gold > 5000 - 90 && done.resources.d.gold < 1000);
  assert.ok(networkLevel(done, 'c', 'd') < 40);
  const h = espionagePanelHtml(world(), 'c', 'd');
  assert.ok(h.includes('data-spy="rival"') && h.includes('data-spy="mission"') && h.includes('ESTABLISH NETWORK') && h.includes('data-a="covert-op"'));
});
