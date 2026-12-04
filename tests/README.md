# Honor of Empires — Reliability Regression Tests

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
- **Runtime asset manifest (ENG-026):** verifies all declared map atlas sheets, retained legacy regional map-sprite files, 44 event stills, music playlist files, seven cinematic videos, local UI fonts, and 48 RTK13 army formations. A conditional 538-file manifest check activates after the combined technology/heraldry/city payload is staged and cross-checks every resolver path.
- **Six-people city art routing (ART-WO-018):** verifies all 6 foundational peoples × 8 eras × 3 city tiers route to their exact runtime file paths, with a shared atlas fallback until the 144-file payload is staged and a neutral shared atlas for siege/ruin states.
- **Technology and Ancient heraldry resolvers (ART-WO-009/010):** verifies all 334 live technology IDs map exactly once, all 30 Ancient roster nations have paired flag/emblem paths, legacy technology art remains the fallback, and Ancient flag/emblem selection uses the approved assets when staged.
- **Frozen map integrity (supports CODE-WO-003):** imports the local map and sea-zone modules. No HTTP fetches or regex scraping. The 807 territory IDs and geometry are pinned with SHA-256 digests; topology and SVG path geometry are checked.
- **Save/load acceptance (supports CODE-WO-019):** exercises the production Session, save codec, migration functions, queued-order restoration, intelligence persistence, storage slots, five-turn save/load continuity, cumulative playtime persistence, and verifies quota failures preserve the prior valid save.
- **P0-B / WO-024:** exercises the production IndexedDB save repository, startup read/write and retained-marker verification, legacy localStorage migration and retry, three-slot autosave rotation, ten manual slots, overwrite protection, import/export compatibility, milestone isolation, corruption detection, meaningful crash-recovery selection, stale staging cleanup, quota-safe non-durable fallback behavior, durable-backend retention after a failed legacy-migration marker write, and preservation of committed manual/autosaves after IndexedDB staging quota failures, and cleanup of rejected manual-overwrite staging candidates.
- **CEO-SEQ-001 regression:** imports the production comparator and GameCore. It verifies existing phase behavior, deterministic repeatability, and end-turn integration, and prints fairness measurements for 6/8/12/20 nations. This is not evidence for CODE-WO-021 (Audio & Music Runtime).
- **Historical start acceptance (CODE-WO-013):** checks all 335 roster IDs and historical anchors; exercises one representative player start for each of the eight eras; validates era-correct AI roster entries, player homeland proximity to its anchor, player/civilization capitals, cities and garrisons, starting units, positive resources, research state, era systems, and preservation of all 807 territories. It does not exercise every roster nation as a player-selected start or validate every AI capital against its own anchor. The separate campaign lifecycle test covers real campaign initialization and order lifecycle invariants.

## CEO sequencing decision — resolved 2026-12-03

CEO Decision 1 explicitly retains the existing deterministic `compareOrders` rule. The comparator and submitted-order policy must remain unchanged. The regression test verifies current phase precedence, repeatable ordering, and GameCore integration; its 6/8/12/20-nation fairness measurements are descriptive diagnostics, not a request to replace the approved policy. No round-robin redesign is authorized.

## Protected baseline

The 807-territory map is frozen. The map test pins both its canonical territory IDs and SVG geometry. Do not regenerate, merge, split, or edit map geometry under this work order.


## Work-order numbering clarification

The labels in this test suite are not a single universal numbering system. Use the explicit CODE-WO crosswalk above when updating `work-orders/code/CODE-WORK-ORDER-REGISTER.md`. In particular, the historical test labels must not be interpreted as CODE-WO IDs when the package descriptions differ.
