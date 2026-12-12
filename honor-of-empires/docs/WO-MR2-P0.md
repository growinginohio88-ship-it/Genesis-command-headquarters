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
