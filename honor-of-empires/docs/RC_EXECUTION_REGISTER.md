# Honor of Empires — RC execution register

Authority: CEO final pre-publication orders, master issue #279.
Starting source: `hoe/master-improvement-integration` at `5ad252711ced396e0e81ad83164f62bc06cbdb0e` (PR #278).
Preserve the integrated U00–U11 changes. Work sequentially; no individual APK/AAB builds.

## Integration record, 2027-01-02

PR #278 was reviewed by running it. It did not do what its status said: 18 of 1,596 tests failed and the page layout code threw an error on almost every in-game page. The repairs are in `docs/PR278_REVIEW.md`. The corrected work is merged to `main`; the table below is kept as the original plan. Physical device frame rate, signing and Play release stay open.

## RC-00 controls

- Suppress canonical campaign and standalone Battle Lab Android jobs on automatic pull-request updates from this integration branch.
- Add source-only CI on this integration branch: exact source SHA, full existing test inventory, runtime JavaScript syntax, TAP test output and failure artifacts.
- No tests deleted, skipped or weakened. The known U12 result (204/213 files) is historical evidence, not a result of this cycle.
- Source checks do not establish physical Android FPS, gesture quality, thermal behavior, memory use, audio/visual acceptance, signing or closed-testing readiness.
- RC-11 remains blocked until RC-01–10 pass their required acceptance gates. A manual candidate build does not grant publication approval.

## Sequential register

| Order | Issue | State |
| --- | --- | --- |
| RC-00 | #279 | Canonical + Battle Lab automatic build holds verified; source baseline CI running |
| RC-01 | #280 | Active: opt-in capture tooling prepared; matched Android profiling outstanding |
| RC-02 | #281 | Pending |
| RC-03 | #282 | Pending |
| RC-04 | #283 | Pending |
| RC-05 | #284 | Pending |
| RC-06 | #285 | Pending |
| RC-07 | #286 | Pending |
| RC-08 | #287 | Pending |
| RC-09 | #288 | Pending |
| RC-10 | #289 | Pending |
| RC-11 | #290 | Blocked by RC-01–10 acceptance |

## Current execution limitations

The local command runner fails before executing commands with a CPU instruction-set startup error. No local shell tests or Android measurements were run. Seven deterministic profiler cases passed in the tool JavaScript runtime; Node CI is separate. GitHub source-only CI is intended to provide a reproducible source baseline while local execution is unavailable. Physical-device performance measurement remains outstanding.

Versions, version codes, game rules, saves, assets and signing material are unchanged by RC-00.

RC-00 verification: campaign jobs 53219282639 and 53219364464 skipped; standalone job 53219364357 skipped. Earlier standalone run 53219282651 cancelled during staging before compilation. Source baseline run 53219277694 passed syntax checks; full test result pending. No release issues closed.
