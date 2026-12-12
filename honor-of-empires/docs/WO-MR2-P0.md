# Master Review 2 — P0 corrective work order
CEO authorized 11 December 2026. Baseline 4807eb2e4bec2e65856af3956266b289f0b990a5. P0 first; P1 separate and not started. No new features, major UI rearrangement, public release or backup replacement. Preserve 807 territories and all prior approvals.
| ID | Required work | Acceptance |
|---|---|---|
| MR-01 | Android packaging, prior phase and menu tests | Preserve A08 exact 25 tracks, real approved sliders, build/emulator/browser checks green |
| MR-02 | Combat art connected to real land/naval/air/orbital renderer | Actual era/terrain background, visible legal formations, true battle data, motion off, offline assets and screenshots |
| MR-03 | Fronts, logistics, reserves and combined arms | Fog-aware threat estimates, viable orders, no unauthorized actions, defense/supply/retreat and actual trench use scenarios |
| MR-04 | Strategic viability | Small-nation defense/trade and specialist paths, multiple seeds, record losses and counters; no immunity or stat cheats |
| MR-08 | Actual visual acceptance | All pages, eight eras, portrait/landscape, clipping, touch, coherent art; record remaining deficiencies, no layout change |
| MR-10 | Android performance and size | Measure APK/download bytes, memory, turn time, frame pacing on physical phone; retain offline capability |
| MR-11 | Requirement reconciliation | 60-item ledger plus B975 requirements, trace evidence to SHA; no pass without evidence |
| MR-12 | Final product validation | Installable test APK when authorized, offline campaigns, save/load, recovery, handoff for Claude review |
Initial changes: eliminate duplicate stale music-selection policy in native staging; update old test entry selectors to exercise approved discrete sliders and Advanced Options. Acceptance pending CI. No physical-device claims.
Claude master review target: midnight ET, 12 December 2026; review exact candidate SHA and open gates, not a certification by deadline.

## Implementation checkpoint — P0 in progress
- 992b0951: native media compaction validates rather than overwrites the approved 25-track staged library; browser tests use discrete era/difficulty sliders and Advanced Options.
- d7b95aa3: battle background selection wired into all four combat domains, with resolved trench and air-power cues; 20-file mapping and reduced-motion regression tests. Representative unit silhouettes remain; actual screen/device visual approval still open.
- ec8688cf: frontline threat estimates use visible forces, reachable defensive positions, strength-weighted distribution and supply/morale/fatigue readiness. Provisional threshold 25 morale and <75 fatigue; no claimed final calibration. Front pressure now excludes unseen armies. Campaign regression pending.
- This revision fixes G07's trench test: all 34 earlier orders were rejected as an unknown order type; the actual game uses paid buildFieldWork via Session.commitImmediate. Both economic policies now use the same modest paid security policy, and economy/military pairs gain a second seed. These test corrections do not prove gameplay balance. Report prior and revised results distinctly.
- Remaining: actual visual captures, representative foreground art quality, full regression, Android build/emulator, human device performance and size, campaign balance, all acceptance requirements, final review package. P1 remains queued. No production release.

## P0 checkpoint 2
- f451648d: menu, starting era, world-start, art and focused regression checks passed. Android build succeeded: test APK 112,466,584 bytes; unsigned AAB 109,980,916 bytes. Both exceed 100,000,000 target. Emulator and live visual checks were not yet complete. See run 48914511048.
- Prior phase live check reached the city page and stopped on the obsolete BUILDINGS popup expectation. The new test checks direct Build/Garrison/Expand navigation and captures Council, People and Faith without altering approved layouts.
- 60746dfb: reused original era/culture infantry atlas where appropriate; preserves representative vector roles where no suitable transparent asset exists; repaired legacy battle without tile metadata. Military comparisons on f451648d survived 100 turns in two seeds but no trenches because Trench Warfare had never been researched. Defense research now specifically prioritizes the necessary tech using normal game orders. Do not count this as demonstrated trench construction until new runs return.
- Android staging candidate further optimizes only phone-sized independent cards/icons/flags/emblems, campaign audio and cinematic bitrate. Title music, 25-track selection, source masters, timing, channels, terrain, atlases and phase8 packs preserved. Target size and quality must be measured, not assumed.

## P0 checkpoint 3 — evidence and remaining closure
- Economic seed 202612117 (f451648d): both survive turn 100; trade gold 801.8, production gold 224.1. Seed 202612218: trade defeated turn 88, production turn 86. Both were offered negotiated peace, which the test policy did not process. Record as mixed viability, not a balance pass.
- Eight-era visual audit captures real GameUI/Session starts at 780x360 and 360x780, all primary pages and city tabs, Council/People/Faith and controlled battle-modal fixtures, with SHA, missing art and overflow diagnostics. No human visual or physical-device certification implied. The Phase 1–6 evidence upload path now matches the actual screenshot folder.
- Full source suite on f451648d exposed legacy missing-tile TypeError, corrected in 60746dfb. Latest regression inventory remains required.
- P0 gates may not be marked closed by merging or by a deadline alone. Required: latest build/emulator and regression evidence, strategic viability across multiple starts, actual trench/return outcomes, visual and audio review, 100 MB measurement, final ledger and physical Android check. P1 untouched.

## P0 checkpoint 4 — 9130c2f4 evidence
- Full source checks passed 662 tests (run 48915420129), prior phase live acceptance, art, menu, world start and era checks passed. Android compiled; unsigned AAB 98,469,520 bytes, test APK 100,956,748 bytes. Previous optimized emulator passed; exact candidate emulator pending. Further staged video compression is a provisional quality/size tradeoff, preserving all clips and source masters; measure actual output and inspect visual quality.
- 60746dfb military paired tests: both defensive seeds survived 100 turns and constructed three paid trench levels, maintained 88 turns; field-force seeds also survived. Space test survived exile but lacked orbital_logistics; add it to normal research priority and re-run. Economy mixed results; test policy now responds to survivable real peace offers instead of ignoring them. No artificial guarantees.
- CEO authorized beginning P1 on Dec 11; P0 source fixes are carried forward but remaining verification gates stay open. Physical device performance, exhaustive aesthetic review, rights audit, final size and balance not waived.
