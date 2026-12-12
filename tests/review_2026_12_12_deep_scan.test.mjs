import test from 'node:test';
import assert from 'node:assert/strict';
import { settleCost, BALANCE } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { capture } from '../honor-of-empires/web/src/sim/systems.js';
import { URGENT_NEWS } from '../honor-of-empires/web/src/ui/game_ui.js';

test('governing capacity counters the settle cost of a growing realm', () => {
  assert.deepEqual(settleCost(0), { influence: 10, gold: 30, manpower: 0.5 });
  assert.deepEqual(settleCost(12), settleCost(12, 0)); // no capacity: the old full rate
  const counted = settleCost(12, 10), bare = settleCost(12, 0);
  assert.ok(counted.influence < bare.influence && counted.gold < bare.gold);
  assert.ok(settleCost(13, 10).influence > counted.influence); // still grows with size
  assert.ok(settleCost(20, 30).gold < settleCost(20, 10).gold); // more capacity, cheaper expansion
});

test('auto-play urgency matches whole words only', () => {
  for (const t of ['war', 'warning', 'Rebels rise in Gaul', 'The siege of Tyre', 'Nuclear strike', 'Rome declares war']) assert.ok(URGENT_NEWS.test(t), t);
  for (const t of ['A new warship is launched', 'Reward for the general', 'Warsaw grows', 'Edward the Wise is born', 'Out of iron', 'Grain moves toward the coast']) assert.ok(!URGENT_NEWS.test(t), t);
});

test('an Ancient-era conquest stays restless for more than a few turns', async () => {
  const settings = { difficulty: 'Classic', aiDensity: 'Medium', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'ancient', selectedNationId: null, people: 'Woodland People', seed: 5 };
  const pv = previewWorld(settings);
  const s = Session.newGame({ settings, people: settings.people, playerName: 'Occupation check', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  const pid = s.playerId, home = s.state.territories[s.state.civilizations[pid].capitalId].cultureId;
  const prize = Object.values(s.state.territories).find(t => t.owner && t.owner !== pid && t.cultureId !== home);
  assert.ok(prize);
  s.commitImmediate(d => capture(d, d.territories[prize.id], pid, 'occupy', null));
  const start = s.state.territories[prize.id].integration;
  for (let i = 0; i < 4; i++) await s.endTurn();
  const t = s.state.territories[prize.id];
  assert.equal(t.owner, pid);
  assert.ok(t.integration < 100, 'integrated in four 10-year turns: ' + t.integration);
  assert.ok(t.integration > start, 'integration still progresses');
  assert.ok(BALANCE.integrationYearsCap > 0);
});
