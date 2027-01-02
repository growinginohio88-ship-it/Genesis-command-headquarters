// The war and peace page, the trade page, and the short box of what a turn did.
import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { warFoes } from '../honor-of-empires/web/src/sim/war_table.js';
import { warPeaceHtml, tradePageHtml, strengthWords } from '../honor-of-empires/web/src/ui/war_peace.js';
import { turnLines } from '../honor-of-empires/web/src/ui/turn_box.js';
import { pageHelpFor } from '../honor-of-empires/web/src/ui/page_help.js';

const settings = { difficulty: 'Classic', aiDensity: 'High', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', startEra: 'medieval', people: 'woodland', seed: 5 };
const preview = previewWorld(settings);
const session = Session.newGame({ settings, people: settings.people, playerName: 'Pages', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
const pid = session.playerId, cap = session.state.civilizations[pid].capitalId;
const key = (a, b) => [a, b].sort().join('|');
const uiOf = st => ({ st, s: { playerId: pid, pending: [] }, map: { knownTerritory: id => st.territories[id] }, probe: o => validateOrder({ orderId: 'probe', expectedTurn: st.turn, civId: pid, ...o }, st, []) });
const copy = () => structuredClone(session.state);

test('the page lists every war with its score, the way to peace, and whom we could fight', () => {
  const st = copy(), others = Object.keys(st.civilizations).filter(id => id !== pid && st.civilizations[id].alive);
  const foe = others[0], quiet = warPeaceHtml(uiOf(st)); assert.match(quiet, /at war with nobody/);
  Object.assign(st.diplomacy[key(pid, foe)] ??= {}, { status: 'war', since: 0, warScore: { [pid]: 12, [foe]: 7 } });
  st.civilizations[pid].offers = [{ id: 'o1', fromCivId: foe, kind: 'peace', expiresTurn: 9 }];
  const html = warPeaceHtml(uiOf(st));
  assert.match(html, /War score 12 to 7/); assert.match(html, new RegExp(`data-a="peace-conf" data-c="${foe}"`));
  assert.match(html, /They offer peace/); assert.match(html, /"offerId":"o1"/); assert.match(html, /OTHER NATIONS/);
  for (const f of warFoes(st, pid)) if (!f.war) assert.match(html, new RegExp(`data-c="${f.id}"`), 'every neighbor is on the page');
});

test('the trade page offers only agreements the rules allow', () => {
  const st = copy(), ui = uiOf(st), html = tradePageHtml(ui, '<i>routes</i>'); assert.match(html, /<i>routes<\/i>/);
  for (const [, o] of html.matchAll(/data-o='([^']+)'/g)) assert.equal(ui.probe(JSON.parse(o)), true);
});

test('strength is told in words, and an army nobody saw is not guessed', () => {
  assert.equal(strengthWords({ us: { men: 10 }, them: { men: 0, armies: 0 } }), 'Army not seen');
  assert.equal(strengthWords({ us: { men: 30 }, them: { men: 10, armies: 1 } }), 'We look stronger');
  assert.equal(strengthWords({ us: { men: 5 }, them: { men: 10, armies: 1 } }), 'They look stronger');
});

test('the box tells what was built, trained, learned, moved, lost and refused, one line each', () => {
  const a = copy(), b = copy(), army = { id: 'X', owner: pid, name: 'First Army', units: { spearmen: 1 }, hp: {}, xp: {} }, away = Object.keys(b.territories).find(id => id !== cap && b.territories[id].owner !== pid);
  a.cities[cap].buildings = []; b.cities[cap].buildings = ['granary'];
  a.production[cap].queue = [{ qid: 1, kind: 'building', id: 'granary' }, { qid: 2, kind: 'unit', id: 'spearmen', count: 3 }, { qid: 3, kind: 'unit', id: 'archers', count: 1 }]; b.production[cap].queue = [{ qid: 3, kind: 'unit', id: 'archers', count: 1 }];
  a.armies = { X: { ...army, territoryId: cap } }; b.armies = { X: { ...army, territoryId: away } };
  a.research[pid].known = ['bronze_working']; b.research[pid].known = ['bronze_working', 'currency'];
  const lines = turnLines(a, b, pid, { rejected: [{ reason: 'Not enough gold' }] }), by = Object.fromEntries(lines.map(x => [x.kind, x]));
  assert.equal(new Set(lines.map(x => x.kind)).size, lines.length);
  assert.match(by.build.text, /Granary/i); assert.equal(by.build.tid, cap); assert.match(by.train.text, /^3 × .*Spearmen/); assert.doesNotMatch(by.train.text, /Archers/);
  assert.match(by.learn.text, /Currency/); assert.match(by.move.text, /First Army to/); assert.equal(by.move.tid, away);
  assert.equal(by.failed.text, 'Not enough gold'); assert.equal(by.failed.bad, true);
  assert.deepEqual(turnLines(a, a, pid, {}), [], 'a quiet turn shows no box');
});

test('both new pages have their own help', () => {
  assert.match(JSON.stringify(pageHelpFor('diplomacy', { diplomacy: 'war' })), /War & Peace/);
  assert.match(JSON.stringify(pageHelpFor('diplomacy', { diplomacy: 'trade' })), /trade routes/);
});
