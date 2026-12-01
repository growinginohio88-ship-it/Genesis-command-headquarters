# Honor of Empires — Reliability Regression Tests

Run from the repository root with a Node version that supports ES modules:

```bash
node --experimental-default-type=module tests/newspaper_intel.test.mjs
node --experimental-default-type=module tests/sequencing_compliance.test.mjs
node --experimental-default-type=module tests/map_integrity_full.test.mjs
node --experimental-default-type=module tests/saveload_acceptance.test.mjs
```

- **WO-017:** imports the production newspaper renderer and `GameUI`; tests all tabs, current visibility, historical exploration, missing intelligence, public and legacy diplomatic announcements, lead reports, the military chronicle, and the global battle-report entry point.
- **WO-019:** imports the local map and sea-zone modules. No HTTP fetches or regex scraping. The 807 territory IDs and geometry are pinned with SHA-256 digests; topology and SVG path geometry are checked.
- **WO-016:** exercises the production Session, save codec, migration functions, queued-order restoration, intelligence persistence, storage slots, five-turn save/load continuity, cumulative playtime persistence, and verifies quota failures preserve the prior valid save.
- **P0-B / WO-024:** exercises the production IndexedDB save repository, startup read/write and retained-marker verification, legacy localStorage migration and retry, three-slot autosave rotation, ten manual slots, overwrite protection, import/export compatibility, milestone isolation, corruption detection, meaningful crash-recovery selection, stale staging cleanup, quota-safe non-durable fallback behavior, durable-backend retention after a failed legacy-migration marker write, and preservation of committed manual/autosaves after IndexedDB staging quota failures, and cleanup of rejected manual-overwrite staging candidates.
- **WO-021:** imports the production comparator and GameCore. It verifies existing phase behavior, deterministic repeatability, and end-turn integration, and prints fairness measurements for 6/8/12/20 nations.
- **P0-C campaign lifecycle:** creates a real campaign for every supported starting era and verifies order dispatch, duplicate/stale rejection, cancellation, diagnostics isolation, and end-turn invariants.

## CEO sequencing decision remains required

The current comparator policy has not been changed. The CEO-approved Phase 1 kickoff explicitly holds deterministic sequencing changes pending a CEO vote. WO-021 therefore reports the existing comparator's fairness baseline but does not install a round-robin replacement or claim that the current policy passes fairness acceptance. No production sequencing change is included in this branch.

## Protected baseline

The 807-territory map is frozen. The map test pins both its canonical territory IDs and SVG geometry. Do not regenerate, merge, split, or edit map geometry under this work order.
