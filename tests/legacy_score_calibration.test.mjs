import test from 'node:test';
import assert from 'node:assert/strict';

import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { legacyScoreForCiv } from '../honor-of-empires/web/src/sim/legacy_score.js';

const SEEDS = [20261204, 20261205, 20261206];
const CHECKPOINTS = [0, 10, 20, 40];
const scores = [];

function settings(eraId, seed) {
  return {
    difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix',
    naturalDisasters: true, wondersEnabled: true, pace: 'Standard',
    eventsMode: 'Standard', startingResources: 'Standard',
    customCapitalName: '', customColorHex: '', customFlagMotif: '',
    customTraits: [], startEra: eraId, selectedNationId: null,
    people: 'Woodland People', seed,
  };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

test('seeded eight-era campaigns produce reproducible Legacy score distributions for threshold calibration', async () => {
  for (const era of ERAS) {
    for (const seed of SEEDS) {
      const opts = settings(era.id, seed);
      const preview = previewWorld(opts);
      assert.ok(preview.eligible.length > 0, `${era.id}/${seed} must have an eligible player start`);
      const session = Session.newGame({
        settings: opts, people: opts.people, playerName: 'Legacy Calibration Realm',
        homelandId: preview.eligible[0], seed: preview.seed, world: preview.world,
      });
      const pid = session.playerId;
      const take = (checkpoint) => {
        const result = legacyScoreForCiv(session.state, pid);
        scores.push({
          startEra: era.id, seed, turn: session.state.turn, checkpoint,
          score: result.score, military: result.scoreParts.military,
          economy: result.scoreParts.economy, influence: result.scoreParts.influence,
          wonders: result.builtWonders,
        });
      };
      take(0);
      for (let turn = 1; turn <= Math.max(...CHECKPOINTS); turn++) {
        const result = await session.endTurn();
        if (!result.advanced) break;
        if (CHECKPOINTS.includes(session.state.turn)) take(session.state.turn);
      }
    }
  }

  const report = {};
  for (const era of ERAS) {
    report[era.id] = {};
    for (const checkpoint of CHECKPOINTS) {
      const rows = scores.filter(x => x.startEra === era.id && x.checkpoint === checkpoint);
      if (!rows.length) continue;
      const values = rows.map(x => x.score);
      report[era.id][checkpoint] = {
        n: values.length, min: Math.min(...values), median: median(values),
        max: Math.max(...values), atOrAbove750: values.filter(x => x >= 750).length,
        withFiveWonders: rows.filter(x => x.wonders >= 5).length,
      };
    }
  }
  console.log('LEGACY_SCORE_CALIBRATION ' + JSON.stringify({ seeds: SEEDS, checkpoints: CHECKPOINTS, report }));
  assert.equal(scores.length, ERAS.length * SEEDS.length * CHECKPOINTS.length,
    'all era/seed/checkpoint combinations must be sampled; a stopped campaign needs an explicit fixture update');
  assert.ok(scores.every(x => Number.isFinite(x.score) && x.score >= 0));
});
