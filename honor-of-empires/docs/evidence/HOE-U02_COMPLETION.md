# HOE-U02 — Completion and additional source acceptance
Supersedes the preliminary status in HOE-U02_SHORT_LONG_BALANCE.md. CEO instruction: source implementation and focused source verification only; no APK/AAB build until U12.

## Scope and decisions
- Short is an explicitly selected, persisted game length, 25 turns/era target from each nation's entry. Long retains its original pace; legacy migration defaults to Long. Short does not stack with World Pace. No paid advantage, forced turn-25 advance, or invented ninth era.
- Calibrated research for both fresh and established realms. Iron/Medieval/Industrial established entries use a 0.92 rate correction to prevent successive eras from routinely completing in 22 turns; paid research, prerequisites, different historical opening workloads and investment effects remain.
- Preserve all 335 roster entries, 814 territories, and existing systems. Keep tactical phase advances independent of campaign time. Mode-specific work rates, population, logistics and resource flows use shared simulation rules for AI and player.
- Additional corrections: Short borrowing terms and credit restrictions scale without doubling available principal; company hiring and land sales use mode-aware clocks/amounts; decrees, levies, assimilation, religion missions, claim forging and spy network growth use consistent durations. Claim validity and peace opportunity windows stay fixed deliberately. Religion missions preserve total potential conversion while using the shorter clock.
- Shared pure production forecast for mixed queues, pending construction/training, cancellation, rush, facilities, roads/rail/expansion. UI labels use estimated End Turns, including research throughput and the actual per-turn node completion limit. Forecasts cannot guarantee future costs or changing capacity.

## Final opening calibration
All nine openings and all six peoples; 8 additional historical samples. Classic difficulty, ordinary starting resources, Low AI density, real world and legal paid research. Periodic save/reload. No tech or stock grants.
| Opening | Sandbox (turns) | Historical sample (turns) |
|---|---:|---:|
| Ancient | 23 Arctic | — |
| Bronze | 25 Desert | 24 Zhou |
| Iron | 24 Mountain | 25 Han |
| Medieval | 26 Plains | 26 Song |
| Renaissance | 26 Coastal | 24 Ming |
| Industrial | 26 Woodland | 24 French Third Republic |
| Modern 1930 | 26 Woodland | 24 Irish Free State |
| Modern 2026 | 25 Woodland | 24 French Republic |
| Future (new endgame technology, not a transition) | 24 Woodland | 22 Carolingian / Neo-Frankish Union |

15 eligible opening transitions: median 25, range 23–26; 418 actual turns across 17 sessions including the two terminal Future samples. All survived these samples without running out of food or gold.

## Representative active strategies
Four matched 28-turn queued campaigns, plus two 28-turn instant-order Short repeats, each with legal construction, recruitment, research, trade and loan actions. Military strategy includes movement, war declaration and peace proposal. Both Long/Short representative military sessions sustained 13 war turns. Six sessions total 168 turns. No rejected player orders, food/gold exhaustion, nonfinite/negative numeric resources or defeated players in these strategy sessions. All save/reload checkpoints succeeded.
| Mode/strategy | Buildings completed | Recruit batches completed | War turns | First transition |
|---|---:|---:|---:|---|
| Long builder | 9 | 34 | 0 | none within 28 |
| Short builder | 9 | 44 | 0 | 23 |
| Long military | 12 | 28 | 13 | none within 28 |
| Short military | 14 | 37 | 13 | 22 |
| Short builder (instant) | 9 | 44 | 0 | 23 |
| Short military (instant) | 14 | 37 | 13 | 22 |
The 22-turn developed Song military opening is an explained early outlier, not a failed unlock: a wealthy developed realm may invest and advance early; no artificial wait is inserted. Trade was active throughout builder samples; military trade/peace proposals were accepted as orders, not guaranteed agreements. Matched Long traces before/after the extra U02 adjustments are identical in measured outcomes (builder output adds placement metadata); the earlier paired 45-turn Long probe was identical before/after original U02.

## Continuous campaign stress results (not victory certification)
An earlier passive probe reached Future on turn 165 and lost on turn 170; its 22-turn Iron, Medieval and Industrial transitions motivated the established-realm correction. A second passive probe lost on turn 109. Two final actively managed Ancient-start probes used normal AI strategy to generate legal player orders on a separate planning copy, no modifications to live resources or technology; 25-turn spaced save/reload checkpoints. Results:
| People | Ancient | Bronze | Iron | Medieval | Renaissance | Industrial | Last turn |
|---|---:|---:|---:|---:|---:|---:|---:|
| Woodland | 26 | 24 | 24 | 25 | 25 | 24 | 153, defeated in Modern |
| Coastal | 26 | 24 | 25 | 25 | 24 | 24 | 170, defeated in Modern |
323 actual final managed turns; 754 legal management orders accepted, 202 candidate orders rejected by the normal validator. Woodland had no food/gold exhaustion; Coastal had four zero-stock turns late in the run. These are defeats, not successful endgame completions. The twelve measured successive transitions are all 24–26 turns. Combined 27 eligible opening/managed transitions: median 25. Including representative active strategy transitions (including instant repeats), median 24; range 22–26. All medians meet the 23–27 acceptance band. Final tested campaign turn count: 909 (418 opening + 168 strategy + 323 managed), excluding preliminary iterations and regression tests. A living Ancient-to-Future final-seed victory has not been demonstrated; do not claim it or presume cause of defeat. The full combat and economy review remains the separately authorized U05–U07 scope. The work-order source pacing acceptance is met; no guarantee every nation or every strategy wins.

## Source regression evidence
Seven passing suites/runs: focused 54/54, tactical clock Short 6/6, UI and religion/industry 42/42, new completion cases 5/5, broader systems 229/229, late-era systems 44/44, research/countdown follow-up 17/17. 397 passing test executions, some overlapping, not 397 distinct tests. Includes save migration, prerequisites, economy and loan terms, cooldowns, claims, mission labels, mixed queues, naval/late-era operations and battle zero-turn independence. Syntax checks on changed modules; no native build or physical device acceptance. Earlier source-only archive lacked a binary asset fixture; it is not certified as an asset test. The final runs reported here all exit 0.

## Reproduction
`node --experimental-default-type=module tests/u02_balance_probe.mjs ancient 'Woodland People' short '' 20270102 Sandbox managed`
`node --experimental-default-type=module tests/u02_balance_probe.mjs ancient 'Coastal People' short '' 20270109 Sandbox managed`
`node --experimental-default-type=module tests/u02_strategy_probe.mjs short military medieval 'Woodland People' 20270112 28 Realistic instant`
`node --experimental-default-type=module --test tests/u02_short_game.test.mjs tests/u02_completion.test.mjs tests/phase9_research_pace.test.mjs tests/research_era_gates.test.mjs`
Source changes integrated on hoe/master-improvement-integration. No U03 started; no main merge, version change, signing or APK/AAB build. U12 remains the single final native build and comprehensive device acceptance as directed.