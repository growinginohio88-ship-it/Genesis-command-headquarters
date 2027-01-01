# HOE-U02 — Short/Long game pacing and turn-based consistency
Status: mode implementation and sampled opening calibration integrated. Full balance is not a universal guarantee; U05–U07 and U12 must exercise combined mechanics and physical-device acceptance. No APK/AAB build or release action.
Source commit: c4e8f131adffae00ed3fd07c32ef55a99397053a. Parent: U01 fb42630520fb208b7ecbfb2d549ba131ab9ed056.

## Design decisions
- Long is the default and legacy saves retain Long. Original Long research, economy, production, calendar and World Pace behavior retained; display estimates now use actual production work including modifiers.
- Short is persisted as gameLength=short; its own mode clock does not multiply the independent World Pace setting. A 25-turn era is a calibration target for active research, never a free unlock or fixed date gate. Each queued legal technology pays earned RP; prerequisites, breadth, buildings, discounts, poverty and player choices still matter. Both AI and player follow the same system. Historical advanced openings and 1930 need separate workload calibration. Future is terminal; measure progress toward endgame technologies, not a nonexistent ninth era.
- Base Short economic work/throughput doubled: net income and upkeep, construction, recruiting, strategic production and burn, and trade capacity. Population growth, recovery, integration, repairs, espionage networks and campaign movement accelerated more moderately (1.5x). Selected strategic durations (wonders, canals, religious actions, diplomatic offers, espionage missions, space and colonies) compressed approximately 2x with minimum durations and costs/gates retained. 1930–46 calendar window compressed 3x without skipping its two calendar segments.
- City production, recruitment and queues quote turns from actual shared work budget; research, canal, wonder and space estimates reflect mode. Four tactical phases still do not advance world time. No roster, map, art, signing, monetization or victory rule removed or revised.

## Actual source calibration
Headless production Session, Classic difficulty, Low AI density in sandbox, Standard starting resources and normal disasters. Queued a validated breakthrough path; the probe does not artificially grant technology. Sandbox Woodland seed 20270102, additional five peoples seeds 20270103–20270107. Historical Realistic starts use representative nations, not all 335. Turn-10 save/reload in later probe revision. Results from iterative calibration; final changes limited to specified developed historical opening and Future multipliers, preserving earlier unaffected runs.
| Era | Sandbox results (turns) | Historical opening results (turns) |
| --- | --- | --- |
| Ancient | Woodland 25; Arctic 23 | No historical nation opening |
| Bronze | Woodland 26; Desert 25 | Zhou 24 |
| Iron | Woodland 25; Mountain 24 | Han 24 (recalibrated from 21) |
| Medieval | Woodland 26; Plains 26 | Song 26 |
| Renaissance | Woodland 26; Coastal 26 | Ming 24 (recalibrated from 22) |
| Industrial | Woodland 26 | French Third Republic 24 (recalibrated from 18) |
| Modern 1930 | Woodland 26 (recalibrated from 29) | Irish Free State 24 |
| Modern 2026 | Woodland 25 | French Republic 24 (recalibrated from 8 and 20) |
| Future | First new endgame tech 24 | Carolingian / Neo-Frankish Union 22 |
20 transition-opening samples; median 25, range 23–26, 499 simulated turns. Two terminal Future runs: 46 more turns. All sampled players alive; no zero food or gold turn and no negative/nonfinite tracked resources. Per-opening AI transition medians 20–24 among AI that advanced during the observation window; this is not all AI. Future time is not a victory requirement. A paired 45-turn Medieval Long run before/after was byte-for-byte identical in probe JSON (era progress, research points, stocks and calendar). No claim of full all-nation balance or all strategies.
Reproduce with: node --experimental-default-type=module tests/u02_balance_probe.mjs modern 'Woodland People' short 1930 20270102 Realistic
The same probe accepts all era IDs, people, mode, year, seed, placement, and optional full argument for continuous Ancient-to-Future soak.

## Focused QA
25 changed JS/MJS source and test files passed Node syntax. Final focused suite: 58/58 top-level checks (including save repository's 28 internal checks); independent Short battle-clock run 6/6. In the initial broader 72-check run, 70 passed; the U02 frozen snapshot fixture failed and was fixed (new U02 3/3), and one canal visual asset existence assertion failed on both exact U01 and candidate source-only archive (canal_suez_dig, binary not included). No test removed or weakened; canal functional assertions passed before the asset check. Full assets, actual browser, Android, long-run wartime economy, extreme custom starts and every nation are not independently verified here. 
Retain this mode-aware pacing in U05–U07 and U08. U12 must build once and verify full campaigns, both modes, all representative systems and device performance. Rollback: revert the U02 commit on integration branch while preserving U00/U01.