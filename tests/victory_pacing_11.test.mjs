import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { evaluateVictoryProgress, applyVictoryCheck, medianEraOf, WORLD_MIN_ERA, EXODUS_COUNTDOWN } from '../honor-of-empires/web/src/sim/victory.js';
import { ERA_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

function session(startEra = 'industrial') {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Off', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra, selectedNationId: null, people: 'Woodland People', seed: 11 };
  const p = previewWorld(settings);
  return Session.newGame({ settings, people: settings.people, playerName: 'Test', homelandId: p.eligible[0], seed: p.seed, world: p.world });
}

test('Wonder & Legacy and World Hegemony wait for the world to reach the Modern era', () => {
  const s = session('industrial');
  const st = structuredClone(s.state);
  assert.ok(medianEraOf(st) < WORLD_MIN_ERA);
  const pid = st.playerCivilizationId;
  for (const c of Object.values(st.civilizations)) if (c.id === pid) c.eraId = 'modern';
  st.wonders = { built: Object.fromEntries([1, 2, 3, 4, 5].map(i => [`w${i}`, { owner: pid }])) };
  const v = evaluateVictoryProgress(st, pid);
  assert.equal(v.paths.find(p => p.id === 'cultural').won, false);
  assert.match(v.paths.find(p => p.id === 'cultural').detail, /Modern era/);
});

test('Galactic Hegemony starts a public countdown and is won only when it runs out', () => {
  const s = session('industrial');
  const st = structuredClone(s.state);
  const pid = st.playerCivilizationId;
  st.space = { [pid]: { colonies: [1, 2, 3].map(i => ({ body: 'moon', level: 1, arriveTurn: 0 })), done: ['m1'] } };
  st.victoryStatus = { outcome: 'undetermined' };
  const news = [];
  applyVictoryCheck(st, (n) => news.push(n));
  assert.ok(st.exodusCountdown[pid], 'countdown started');
  assert.ok(!st.victoryRecord, 'not won on the first turn');
  assert.ok(news.some(n => /final launch/.test(n.text)));
  st.turn += EXODUS_COUNTDOWN;
  applyVictoryCheck(st, () => {});
  assert.equal(st.victoryRecord?.pathId, 'exodus');
});

test('era index lookup is consistent for the median', () => {
  assert.equal(ERA_BY_ID.modern.index, WORLD_MIN_ERA);
});
