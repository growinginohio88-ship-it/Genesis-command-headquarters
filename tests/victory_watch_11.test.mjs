import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { applyVictoryCheck } from '../honor-of-empires/web/src/sim/victory.js';
import { victoryClockPressure, HOW_TO_STOP } from '../honor-of-empires/web/src/sim/victory_watch.js';
import { clockDrift } from '../honor-of-empires/web/src/sim/future.js';
import { DOOM } from '../honor-of-empires/web/src/data/future.js';

function state() {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Off', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'modern', selectedNationId: null, people: 'Woodland People', seed: 5 };
  const p = previewWorld(settings);
  return structuredClone(Session.newGame({ settings, people: settings.people, playerName: 'Test', homelandId: p.eligible[0], seed: p.seed, world: p.world }).state);
}

test('a rival marching toward victory is announced with how to stop it, and reported when halted', () => {
  const st = state();
  const rival = Object.values(st.civilizations).find(c => c.alive && !c.isTribe && !c.isPlayer);
  st.space = { [rival.id]: { colonies: ['moon', 'mars', 'asteroids','venus','outer_moons'].map(body => ({ body, arriveTurn: 0, level:3 })), done: [] } };
  const news = [];
  applyVictoryCheck(st, (n) => news.push(n));
  const march = news.find(n => /march/.test(n.text) && n.text.includes(rival.displayName) && /Galactic Hegemony/.test(n.text));
  assert.ok(march, 'march announced');
  assert.ok(march.text.includes(HOW_TO_STOP.exodus));
  applyVictoryCheck(st, (n) => news.push(n));
  assert.equal(news.filter(n => n === march || (n.text.includes(rival.displayName) && /Galactic Hegemony: /.test(n.text))).length, 1, 'each mark is announced once');
  st.space[rival.id].colonies = [];
  applyVictoryCheck(st, (n) => news.push(n));
  assert.ok(news.some(n => /halted/.test(n.text) && n.text.includes(rival.displayName)));
});

test('the nation closest to victory pushes the Doomsday Clock', () => {
  const st = state();
  const before = clockDrift(st).rise;
  const rival = Object.values(st.civilizations).find(c => c.alive && !c.isTribe && !c.isPlayer);
  st.space = { [rival.id]: { colonies: ['moon', 'mars','asteroids','venus','outer_moons'].map(body => ({ body, arriveTurn: 0, level:3 })), done: ['orbital_ring','space_elevator'] } }; // Mature colonies and two megaprojects raise pressure but cannot win without interstellar reach
  assert.ok(victoryClockPressure(st, DOOM.victoryMax) > 0);
  assert.ok(clockDrift(st).rise > before);
});
