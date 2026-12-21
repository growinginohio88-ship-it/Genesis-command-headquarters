# HOE-ALPHA-RECOVERY-001 — implementation checkpoint A

Baseline 739e63583e3edb9adf4dfa6c124fda9be13226d0. Scope: first selected-engagement round API and existing land/naval/trench campaign Advance button. No merge, build or release authorized.

## Changed paths
- sim/systems.js: existing resolver manual option, selected-engagement validation, scoped current-turn news and RNG; no world turn pipeline.
- sim/session.js: transaction facade, pending participating-order safeguard, refresh intelligence.
- ui/game_ui.js: route field engagement Advance through the new facade, not reviewThenEnd; reopen or show actual report.
- lab/battle_lab_ui.js: explicit adapter for existing isolated test clock (not proof of new campaign behavior).
- tests/combat/independent_engagement_rounds.test.mjs: proposed regression tests for selected-round isolation and transaction.

## Boundaries and blockers
- This is a first implementation slice, not a completed work order. No runtime tests executed in this connector session. New tests are not certified.
- Independent siege, air and orbital progression, retreat/queued-order behavior, full Grok battle presentation integration, save/reload and live browser testing remain outstanding. Shared-army simultaneous engagements are explicitly blocked pending ownership rules; do not treat that as final gameplay.
- Existing world scheduling is preserved for AI/delegated/unselected battles. Once a player advances a selected engagement manually it is held from ordinary automatic field rounds while player command mode remains selected; delegation/observation scheduling requires final review. Existing world-driven initial contact still resolves as before.
- No balance changes intended. Existing elapsedYears uses campaign time for old automatic rounds; manual rounds add tactical duration. The single existing campaign RNG is intentionally preserved and advanced transactionally, rather than introducing a new random sequencing policy.
- Roll back this branch commit as a unit if tests fail. Do not merge until the full six-domain requirement and tests pass. No PR yet because current main-targeted PR workflows build APKs.
