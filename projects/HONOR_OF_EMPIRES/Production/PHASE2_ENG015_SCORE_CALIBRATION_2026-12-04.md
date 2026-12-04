# ENG-015 Legacy score and victory-threshold calibration

**Date:** 2026-12-04  
**Seeds:** 20261204, 20261205, 20261206  
**Starting eras:** all eight (Ancient through Future)  
**Horizon:** 80 turns per seed/era  
**AI density:** Low  
**Checkpoints:** turns 0, 20, 40, 80  
**Automation:** `tests/legacy_score_calibration.test.mjs` (CI run #563, passed)

## Method

The calibration runner created reproducible campaigns for each seed and starting era. At every checkpoint it sampled the player and every living non-tribal AI civilization, recording the canonical Legacy score and all five victory-path progress values. It compared candidate Legacy thresholds of 750, 1,500, 2,000, 2,500, 3,000, 3,500 and 4,000.

The player issued no manual orders in this calibration fixture. Player scores therefore represent starting-state/passive progression, not a skilled human campaign. AI samples include active AI expansion, research, diplomacy and construction. The sample is intended to expose scale and threshold behavior, not to claim a full-balance victory-rate estimate.

## Turn-80 distribution

| Starting era | Civilization samples | AI/player score median | At least 2,500 | At least 3,000 | Player scores (3 seeds) |
|---|---:|---:|---:|---:|---|
| Ancient | 222 | 580.5 | 30 (13.5%) | 16 (7.2%) | 141, 151, 131 |
| Bronze | 94 | 778 | 18 (19.1%) | 14 (14.9%) | 525, 515, 535 |
| Iron | 27 | 2,199 | 11 (40.7%) | 6 (22.2%) | 661, 651, 651 |
| Medieval | 27 | 2,211 | 11 (40.7%) | 6 (22.2%) | 959, 812, 969 |
| Renaissance | 34 | 2,490.5 | 17 (50.0%) | 13 (38.2%) | 1,293, 1,283, 1,283 |
| Industrial | 40 | 3,734.5 | 27 (67.5%) | 22 (55.0%) | 1,662, 1,514, 1,494 |
| Modern | 33 | 3,761 | 21 (63.6%) | 20 (60.6%) | 1,991, 1,991, 1,784 |
| Future | 32 | 5,298 | 27 (84.4%) | 24 (75.0%) | 1,987, 1,987, 1,997 |

At turn 80 the sample contained 509 civilization observations across the eight starting eras (including 24 player observations). The population of AI samples varies by era because civilizations can be eliminated during the simulation.

## Victory-path observations

- The old 750 Legacy requirement was already met by every Medieval, Renaissance, Industrial, Modern and Future starting civilization at turn 0 in the sampled player fixtures. It was therefore not a meaningful second gate for those starts.
- By turn 80, no sampled civilization had completed five Wonders. The Wonder count is the primary cultural-victory bottleneck in this horizon; the old 750 score gate contributed little once a civilization reached the Medieval era.
- One Industrial-start AI achieved World Hegemony by turn 80. No domination, Galactic Hegemony, Wonder & Legacy, or Ascension wins occurred in this sample.
- Maximum progress observed by path was 90% for Wonder & Legacy, 87% for domination, 40% for Galactic Hegemony, and 100% for World Hegemony (one diplomatic victory). Ascension remained at 0% within this horizon.
- The Extinction Event had not occurred within this 80-turn window, so Ascension cannot be balanced from this short-horizon sample alone.

## Decision: 2,500 Legacy score

Set `LEGACY_SCORE_TARGET = 2500` for Wonder & Legacy.

Rationale:
1. 750 was effectively automatic for Medieval+ starts and often reached early by Bronze/Iron AI.
2. 2,500 creates a second meaningful gate across the era curve: only 13.5% of Ancient-start and 19.1% of Bronze-start observations reached it by turn 80, compared with 50% of Renaissance, 67.5% of Industrial and 84.4% of Future observations.
3. 3,000 was materially more restrictive (7.2% Ancient, 14.9% Bronze, 22.2% Iron/Medieval, 38.2% Renaissance, 55–75% Industrial+). It risks making the score requirement dominate the already substantial five-Wonder requirement.
4. The 2,500 threshold preserves the intended era progression while preventing a Medieval start from beginning with the score half of cultural victory already complete.

The threshold is now used consistently for cultural victory progress, its detail string, and the win check. The test suite explicitly proves that five Wonders alone no longer bypass the score target.

## Limits and next validation

- Three fixed seeds and Low AI density are reproducible evidence, not a full statistical balance study.
- ENG-016's low/medium/full density campaign suite must validate AI behavior across all eras. Revisit 2,500 only if those runs show a material difficulty or era imbalance.
- Longer campaign runs are still needed for Wonder completion, Galactic Hegemony and the Extinction Event / Ascension path.
