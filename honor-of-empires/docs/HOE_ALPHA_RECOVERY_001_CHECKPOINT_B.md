# HOE-ALPHA-RECOVERY-001 — checkpoint B

Second source slice, based on 36ba4a136382419829d0ffc0eff2902f20018d2f. Independent siege-round implementation uses the existing siege resolver. The production siege deck now uses its own round counter and immediate assault order, rather than calling End Turn. The legacy standalone lab keeps its isolated clock through an explicit adapter.

## Safeguards
- Validates player participation, war status, live besiegers, expected siege round, and contested ground. Refuses overlapping field battles and pending participating orders.
- Retains existing wall damage, starvation, assault, casualties, capture and reporting rules. Manually commanded sieges are skipped by the automatic siege stage while the player is a participant.
- Existing timing and balance calculations within the siege resolver are retained provisionally; their tactical-time interpretation must be reviewed across eras.
- No changes to campaign calendar, economy or research stages, map, or existing artwork.

## Tests and remaining work
New `tests/combat/independent_siege_rounds.test.mjs` regression cases are written but NOT executed. Runtime integration, actual browser interactions, save/reload, manual/delegated scheduling, and final battle duration semantics remain unverified. Air and orbital selected-round progression and Grok's complete interface integration are not included in this checkpoint.
No PR, merge, Android packaging or release. Revert this commit as a unit if acceptance fails.
