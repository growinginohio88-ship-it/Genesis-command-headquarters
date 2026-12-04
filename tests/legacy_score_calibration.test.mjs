import test from 'node:test';
import assert from 'node:assert/strict';

import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { legacyScoreForCiv } from '../honor-of-empires/web/src/sim/legacy_score.js';
import { evaluateVictoryProgress } from '../honor-of-empires/web/src/sim/victory.js';

const SEEDS = [20261204, 20261205, 20261206];
const CHECKPOINTS = [0, 20, 40, 80];
const SCORE_THRESHOLDS = [750, 1500, 2000, 2500, 3000, 3500, 4000];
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
        const actors = Object.values(session.state.civilizations || {})
          .filter(c => c.isPlayer || (c.alive && !c.isTribe));
        for (const civ of actors) {
          const result = legacyScoreForCiv(session.state, civ.id);
          const victory = evaluateVictoryProgress(session.state, civ.id);
          scores.push({
            startEra: era.id, seed, turn: session.state.turn, checkpoint,
            civId: civ.id, isPlayer: !!civ.isPlayer, aiArchetype: civ.aiArchetype || null,
            score: result.score, military: result.scoreParts.military,
            economy: result.scoreParts.economy, influence: result.scoreParts.influence,
            wonders: result.builtWonders,
            paths: Object.fromEntries(victory.paths.map(p => [p.id, { pct: p.pct, won: p.won }])),
          });
        }
      };
      take(0);
      let stopResult = null;
      for (let turn = 1; turn <= Math.max(...CHECKPOINTS); turn++) {
        const result = await session.endTurn();
        if (!result.advanced) { stopResult = result; break; }
        if (CHECKPOINTS.includes(session.state.turn)) take(session.state.turn);
      }
      if (session.state.turn < Math.max(...CHECKPOINTS)) {
        const player = session.state.civilizations?.[pid] || null;
        const playerTerritories = Object.values(session.state.territories || {}).filter(t => t.owner === pid).length;
        const living = Object.values(session.state.civilizations || {}).filter(c => c.alive && !c.isTribe).length;
        console.log('LEGACY_CALIBRATION_EARLY_STOP ' + JSON.stringify({
          era: era.id, seed, turn: session.state.turn, stopResult,
          campaignRetired: session.state.campaignRetired,
          winner: session.state.winner || session.state.winnerCivId || null,
          player: player && { id: player.id, isPlayer: player.isPlayer, alive: player.alive, name: player.displayName, government: player.government },
          playerTerritories, livingCivilizations: living,
        }));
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
      const pathReport = {};
      for (const pathId of ['domination', 'exodus', 'cultural', 'diplomatic', 'ascension']) {
        const pct = rows.map(x => x.paths[pathId]?.pct || 0);
        pathReport[pathId] = {
          medianPct: median(pct), maxPct: Math.max(...pct),
          achieved: rows.filter(x => x.paths[pathId]?.won).length,
        };
      }
      const playerRows = rows.filter(x => x.isPlayer);
      report[era.id][checkpoint] = {
        n: values.length, min: Math.min(...values), median: median(values),
        max: Math.max(...values), atOrAbove750: values.filter(x => x >= 750).length,
        thresholdCounts: Object.fromEntries(SCORE_THRESHOLDS.map(t => [t, values.filter(x => x >= t).length])),
        playerScores: playerRows.map(x => x.score),
        withFiveWonders: rows.filter(x => x.wonders >= 5).length,
        pathProgress: pathReport,
      };
    }
  }
  console.log('LEGACY_SCORE_CALIBRATION ' + JSON.stringify({ seeds: SEEDS, checkpoints: CHECKPOINTS, report }));
  for (const era of ERAS) for (const seed of SEEDS) for (const checkpoint of CHECKPOINTS) {
    assert.ok(scores.some(x => x.startEra === era.id && x.seed === seed && x.checkpoint === checkpoint && x.isPlayer),
      `missing player sample: ${era.id}/${seed}/${checkpoint}`);
    assert.ok(scores.some(x => x.startEra === era.id && x.seed === seed && x.checkpoint === checkpoint && !x.isPlayer),
      `missing AI sample: ${era.id}/${seed}/${checkpoint}`);
  }
  assert.ok(scores.every(x => Number.isFinite(x.score) && x.score >= 0));
});
