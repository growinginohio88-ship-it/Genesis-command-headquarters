/** CODE-WO-017 — Newspaper fog-of-war regression tests against production renderer. */
import { strict as assert } from 'node:assert';
import { renderNewspaperHtml } from '../honor-of-empires/web/src/ui/newspaper.js';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { pushNews } from '../honor-of-empires/web/src/sim/world.js';

const state = () => ({
  turn: 5,
  calendar: { year: 4000, yearEra: 'BC', eraId: 'ancient' },
  civilizations: {
    P: { id: 'P', displayName: 'Player Realm', alive: true, isTribe: false, score: 10 },
    E: { id: 'E', displayName: 'Foreign Realm', alive: true, isTribe: false, score: 8 },
  },
  territories: {
    visible: { id: 'visible', owner: 'E' }, explored: { id: 'explored', owner: 'E' },
    hidden: { id: 'hidden', owner: 'E' }, owned: { id: 'owned', owner: 'P' },
    missingTurn: { id: 'missingTurn', owner: 'E' },
  },
  newsLog: [
    { id: 1, turn: 5, territoryId: 'hidden', civIds: ['E'], kind: 'war', importance: 3, text: 'SECRET_CURRENT_BATTLE_NEWS' },
    { id: 2, turn: 5, territoryId: 'explored', civIds: ['E'], kind: 'economy', importance: 2, text: 'SECRET_EXPLORED_ONLY_CURRENT' },
    { id: 3, turn: 4, territoryId: 'hidden', civIds: ['E'], kind: 'war', importance: 2, text: 'SECRET_UNEXPLORED_HISTORY' },
    { id: 4, turn: 4, territoryId: 'explored', civIds: ['E'], kind: 'economy', importance: 2, text: 'KNOWN_HISTORICAL_EVENT' },
    { id: 5, turn: 5, territoryId: 'visible', civIds: ['E'], kind: 'economy', importance: 2, text: 'VISIBLE_CURRENT_EVENT' },
    { id: 6, turn: 5, kind: 'diplomacy', public: true, civIds: ['E'], importance: 2, text: 'PUBLIC_TREATY_ANNOUNCEMENT' },
    { id: 7, turn: 5, kind: 'diplomacy', public: false, civIds: ['E'], importance: 2, text: 'PRIVATE_COVERT_ANNOUNCEMENT' },
    { id: 10, turn: 4, kind: 'diplomacy', civIds: ['E'], importance: 2, text: 'LEGACY_PUBLIC_TRADE_ANNOUNCEMENT' },
    { id: 11, turn: 4, kind: 'diplomacy', civIds: ['E'], importance: 2, text: 'Legacy covert proxy arms operation' },
    { id: 8, territoryId: 'missingTurn', civIds: ['E'], kind: 'war', importance: 3, text: 'SECRET_MISSING_TURN_EVENT' },
    { id: 9, turn: 5, territoryId: 'hidden', civIds: ['P'], kind: 'event', importance: 2, text: 'PLAYER_INVOLVED_EVENT' },
  ],
  battleReports: [
    { id: 'b-hidden', turn: 5, name: 'SECRET_HIDDEN_BATTLE', attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'hidden', attKia: 1000, defKia: 1000 },
    { id: 'b-explored-only', turn: 5, name: 'SECRET_EXPLORED_ONLY_BATTLE', attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'explored', attKia: 500, defKia: 500 },
    { id: 'b-no-territory', turn: 5, name: 'SECRET_LOCATIONLESS_BATTLE', attackerId: 'E', defenderId: 'X', winnerId: 'E', attKia: 200, defKia: 200 },
    { id: 'b-visible', turn: 5, name: 'VISIBLE_BATTLE', attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'visible', attKia: 100, defKia: 100 },
    { id: 'b-historical-hidden', turn: 4, name: 'SECRET_HISTORICAL_HIDDEN_BATTLE', attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'hidden', attKia: 100, defKia: 100 },
    { id: 'b-historical-explored', turn: 4, name: 'KNOWN_HISTORICAL_BATTLE', attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'explored', attKia: 100, defKia: 100 },
    { id: 'b-player', turn: 5, name: 'PLAYER_LEAD_BATTLE', attackerId: 'P', defenderId: 'E', winnerId: 'P', attKia: 30000, defKia: 1000 },
  ],
});
const fullIntel = { visible: ['visible', 'owned'], explored: ['visible', 'owned', 'explored'], lastKnownArmies: {} };
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log('  PASS  ' + name); passed++; }
  catch (e) { console.error('  FAIL  ' + name + '\n         ' + (e.stack || e.message)); failed++; }
}
console.log('=== CODE-WO-017 Newspaper Intelligence Regression ===\n');

test('All tabs hide current foreign events outside current visibility', () => {
  const st = state();
  for (const tab of ['front', 'battles', 'mine', 'world']) {
    const html = renderNewspaperHtml(st, 'P', tab, null, fullIntel);
    assert.equal(html.includes('SECRET_CURRENT_BATTLE_NEWS'), false, tab + ' leaked hidden current news');
    assert.equal(html.includes('SECRET_EXPLORED_ONLY_CURRENT'), false, tab + ' treated explored as visible');
    assert.equal(html.includes('SECRET_MISSING_TURN_EVENT'), false, tab + ' treated missing turn as historical');
  }
});
test('Historical territorial news requires exploration, while explored history remains available', () => {
  const html = renderNewspaperHtml(state(), 'P', 'world', null, fullIntel);
  assert.equal(html.includes('SECRET_UNEXPLORED_HISTORY'), false);
  assert.equal(html.includes('KNOWN_HISTORICAL_EVENT'), true);
});
test('Explicitly public diplomacy survives; unclassified location-free foreign news stays hidden', () => {
  const html = renderNewspaperHtml(state(), 'P', 'world', null, fullIntel);
  assert.equal(html.includes('PUBLIC_TREATY_ANNOUNCEMENT'), true);
  assert.equal(html.includes('PRIVATE_COVERT_ANNOUNCEMENT'), false);
  assert.equal(html.includes('LEGACY_PUBLIC_TRADE_ANNOUNCEMENT'), true);
  assert.equal(html.includes('Legacy covert proxy arms operation'), false);
});
test('Missing visible intelligence fails closed even when explored data exists', () => {
  const incomplete = { explored: ['explored', 'visible'], lastKnownArmies: {} };
  const html = renderNewspaperHtml(state(), 'P', 'world', null, incomplete);
  assert.equal(html.includes('SECRET_EXPLORED_ONLY_CURRENT'), false);
  assert.equal(html.includes('VISIBLE_CURRENT_EVENT'), false);
  assert.equal(html.includes('PUBLIC_TREATY_ANNOUNCEMENT'), true);
});
test('Battle tabs hide hidden and locationless foreign battles; player lead report works', () => {
  const battles = renderNewspaperHtml(state(), 'P', 'battles', null, fullIntel);
  assert.equal(battles.includes('SECRET_HIDDEN_BATTLE'), false);
  assert.equal(battles.includes('SECRET_EXPLORED_ONLY_BATTLE'), false);
  assert.equal(battles.includes('SECRET_LOCATIONLESS_BATTLE'), false);
  assert.equal(battles.includes('VISIBLE_BATTLE'), true);
  assert.equal(battles.includes('SECRET_HISTORICAL_HIDDEN_BATTLE'), false);
  assert.equal(battles.includes('KNOWN_HISTORICAL_BATTLE'), true);
  const front = renderNewspaperHtml(state(), 'P', 'front', null, fullIntel);
  assert.equal(front.includes('PLAYER_LEAD_BATTLE'), true);
  assert.equal(front.includes('data-id="b-player">FULL REPORT'), true);
});

test('battle newspaper reads canonical nested attacker and defender killed values', () => {
  const st = state();
  st.battleReports.push({
    id: 'b-nested-kia', turn: 5, name: 'NESTED_CASUALTY_TEST', year: '4000 BC',
    territoryId: 'visible', attackerId: 'P', defenderId: 'E', winnerId: 'P',
    winRankLabel: 'Victory', att: { killed: 22345 }, def: { killed: 11678 },
    captives: 90,
  });
  const battles = renderNewspaperHtml(st, 'P', 'battles', null, fullIntel);
  assert.equal(battles.includes('34,023 KIA'), true,
    'battle list must sum att.killed and def.killed when flat legacy fields are absent');
  const front = renderNewspaperHtml(st, 'P', 'front', null, fullIntel);
  assert.equal(front.includes('34,023 total casualties'), true,
    'front-page lead story must use the same canonical casualty totals');
});

test('Historical issue navigation cannot bypass exploration filtering', () => {
  const html = renderNewspaperHtml(state(), 'P', 'world', 4, fullIntel);
  assert.equal(html.includes('SECRET_UNEXPLORED_HISTORY'), false);
  assert.equal(html.includes('KNOWN_HISTORICAL_EVENT'), true);
});
test('Global battle-report entry point independently blocks hidden and locationless reports', () => {
  const ui = Object.create(GameUI.prototype);
  ui.s = { playerId: 'P', state: { turn: 5, territories: { owned: { owner: 'P' } } }, intelligence: { P: { visible: ['visible'], explored: ['visible', 'explored'] } } };
  assert.equal(ui.canViewBattleReport({ attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'hidden' }), false);
  assert.equal(ui.canViewBattleReport({ attackerId: 'E', defenderId: 'X', winnerId: 'E' }), false);
  assert.equal(ui.canViewBattleReport({ attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'visible', turn: 5 }), true);
  assert.equal(ui.canViewBattleReport({ attackerId: 'P', defenderId: 'E', winnerId: 'P' }), true);
  assert.equal(ui.canViewBattleReport({ attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'explored', turn: 4 }), true);
  assert.equal(ui.canViewBattleReport({ attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'hidden', turn: 4 }), false);
  ui.s.intelligence.P = { explored: ['visible'] };
  assert.equal(ui.canViewBattleReport({ attackerId: 'E', defenderId: 'X', winnerId: 'E', territoryId: 'visible', turn: 5 }), false);
});


test('New diplomacy and peace news default public while explicit private flags remain private', () => {
  const st = state();
  st.meta = { nextIds: { news: 100 } };
  pushNews(st, { kind: 'diplomacy', civIds: ['E'], importance: 2, text: 'NEW_PUBLIC_TREATY_FROM_PRODUCER' });
  pushNews(st, { kind: 'peace', civIds: ['E'], importance: 2, text: 'NEW_PUBLIC_PEACE_FROM_PRODUCER' });
  pushNews(st, { kind: 'diplomacy', civIds: ['E'], importance: 2, public: false, text: 'NEW_PRIVATE_COVERT_OPERATION' });
  const [treaty, peace, covert] = st.newsLog.slice(-3);
  assert.equal(treaty.public, true);
  assert.equal(peace.public, true);
  assert.equal(covert.public, false);
  const html = renderNewspaperHtml(st, 'P', 'world', null, fullIntel);
  assert.equal(html.includes('NEW_PUBLIC_TREATY_FROM_PRODUCER'), true);
  assert.equal(html.includes('NEW_PUBLIC_PEACE_FROM_PRODUCER'), true);
  assert.equal(html.includes('NEW_PRIVATE_COVERT_OPERATION'), false);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
