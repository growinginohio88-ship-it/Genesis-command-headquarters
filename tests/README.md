# Honor of Empires — Reliability Regression Tests

Most tests of the game live here, at the root of the repository; a few more are in `honor-of-empires/tests/`. A full check runs both folders. They are to be brought together after the feature freeze.

Run from the repository root with a Node version that supports ES modules:

```bash
node --experimental-default-type=module tests/newspaper_intel.test.mjs
node --experimental-default-type=module tests/events_newspaper_art.test.mjs
node --experimental-default-type=module tests/sequencing_compliance.test.mjs
node --experimental-default-type=module tests/map_integrity_full.test.mjs
node --experimental-default-type=module tests/saveload_acceptance.test.mjs
```

- **Newspaper/intelligence regression (supports CODE-WO-017):** imports the production newspaper renderer and `GameUI`; tests all tabs, current visibility, historical exploration, missing intelligence, public and legacy diplomatic announcements, lead reports, the military chronicle, and the global battle-report entry point.
- **Event/art integration regression (ART-WO-011/012):** verifies historical event trigger and choice-resolution Chronicle metadata, stable event IDs, and complete SVG glyph coverage for every live government ID and diplomacy action.
- **Frozen map integrity (supports CODE-WO-003):** imports the local map and sea-zone modules. No HTTP fetches or regex scraping. The 814 territory IDs and geometry are pinned with SHA-256 digests; topology and SVG path geometry are checked.
- **Save/load acceptance (supports CODE-WO-019):** exercises the production Session, save codec, migration functions, queued-order restoration, intelligence persistence, storage slots, five-turn save/load continuity, cumulative playtime persistence, and verifies quota failures preserve the prior valid save.
- **P0-B / WO-024:** exercises the production IndexedDB save repository, startup read/write and retained-marker verification, legacy localStorage migration and retry, three-slot autosave rotation, ten manual slots, overwrite protection, import/export compatibility, milestone isolation, corruption detection, meaningful crash-recovery selection, stale staging cleanup, quota-safe non-durable fallback behavior, durable-backend retention after a failed legacy-migration marker write, and preservation of committed manual/autosaves after IndexedDB staging quota failures, and cleanup of rejected manual-overwrite staging candidates.
- **CEO-SEQ-001 regression:** imports the production comparator and GameCore. It verifies existing phase behavior, deterministic repeatability, and end-turn integration, and prints fairness measurements for 6/8/12/20 nations. This is not evidence for CODE-WO-021 (Audio & Music Runtime).
- **P0-C campaign lifecycle (partial evidence for CODE-WO-013; also supports CODE-WO-023 test harness):** creates a real campaign for every supported starting era and verifies eligible starts, selected-era identity, turn-zero initialization, player/capital/city references, order dispatch, duplicate/stale rejection, cancellation, diagnostics isolation, and end-turn invariants. It does not by itself complete historical placement, era-roster, or starting-force validation.

## CEO sequencing decision remains required

The current comparator policy has not been changed. The CEO-approved Phase 1 kickoff explicitly holds deterministic sequencing changes pending a CEO vote. WO-021 therefore reports the existing comparator's fairness baseline but does not install a round-robin replacement or claim that the current policy passes fairness acceptance. No production sequencing change is included in this branch.

## Protected baseline

The 814-territory map is frozen (807 until 2026-12-22, when the CEO approved 28 redrawn borders and seven new US states). The map test pins both its canonical territory IDs and SVG geometry. Do not regenerate, merge, split, or edit map geometry under this work order.


## Work-order numbering clarification

The labels in this test suite are not a single universal numbering system. Use the explicit CODE-WO crosswalk above when updating `work-orders/code/CODE-WORK-ORDER-REGISTER.md`. In particular, the historical test labels must not be interpreted as CODE-WO IDs when the package descriptions differ.
