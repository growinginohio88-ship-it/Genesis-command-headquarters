# Honor of Empires — Reliability and Domain Acceptance Tests

Run from the repository root with Node 22 (or a compatible ES-module-capable Node version). The integrated GitHub Actions workflow is `.github/workflows/reliability-tests.yml`.

## Focused acceptance commands

```bash
# Source syntax
find honor-of-empires/web/src -type f -name '*.js' -print0 | xargs -0 -r -n 1 node --experimental-default-type=module --check

# Foundation and historical starts
node --experimental-default-type=module tests/newspaper_intel.test.mjs
node --experimental-default-type=module tests/campaign_lifecycle.test.mjs
node --experimental-default-type=module tests/historical_start_acceptance.test.mjs

# Domain hardening
node --experimental-default-type=module tests/ai/ai_strategy_acceptance.test.mjs
node --experimental-default-type=module tests/military/military_supply_acceptance.test.mjs
node --experimental-default-type=module tests/intelligence/diplomacy_intelligence_acceptance.test.mjs
node --experimental-default-type=module tests/economy/economy_governance_acceptance.test.mjs
node --experimental-default-type=module tests/endgame/endgame_victory_acceptance.test.mjs
node --experimental-default-type=module tests/map/map_render_spatial_acceptance.test.mjs

# Core, sequencing, map and saves
node --experimental-default-type=module tests/core_integration.test.mjs
node --experimental-default-type=module tests/sequencing_compliance.test.mjs
node --experimental-default-type=module tests/map_integrity_full.test.mjs
node --experimental-default-type=module tests/saveload_acceptance.test.mjs
node --experimental-default-type=module tests/save_repository.test.mjs
```

## Coverage map

- **Newspaper/intelligence:** public/private visibility, historical exploration, intelligence reports, diplomacy news and battle-report access.
- **Campaign lifecycle:** real campaign creation for every supported start era, turn-zero invariants, order dispatch/cancel/duplicate/stale handling and turn progression.
- **ENG-003 historical starts:** all eight eras, selected nation/era consistency, 335-nation roster identity, homeland anchors, capital ownership, cities/garrisons, starting forces, resources, research and era systems. Ancient AI continues to use the six founding cultures.
- **ENG-004 AI:** legal unique orders, all-era behavior, archetype differentiation, fog-of-war threat estimates and fixed-seed multi-nation turns.
- **ENG-005 military:** casualty and reinforcement edge cases, land/coastal supply, neutral transit, enemy supply denial and valid fleet support.
- **ENG-006 diplomacy/intelligence:** covert-operation validation and effects, peace conference war-state checks, duplicate annex handling, six-turn spy reveals, 12-turn last-known army retention, hidden-army secrecy and active naval piracy pressure.
- **ENG-007 economy/governance:** technology prerequisite graph, cycle checks, era gates, future-era queue retention, political-system action checks, invalid-action no-cost behavior, religious safeguards, council seat unlocks and Great Person ID continuity.
- **ENG-008 endgame:** pending event choice integrity, one-time event resolution, WMD counter technologies and clock pressure, living target checks, galactic operation safeguards, 24 wonder IDs/prerequisites/art references, construction costs and all five victory paths.
- **ENG-009 map renderer:** frozen 807-territory geometry alignment, spatial-grid viewport equivalence and draw-order preservation, complete bounding-box indexing and static-map idle frame scheduling.
- **ENG-011 core:** immediate commit invariants, in-flight turn single-flight, recovery snapshot/queue continuity and player queue ownership.
- **Sequencing:** regression coverage for the existing comparator and fairness measurements. This does not approve a new tie-break policy.
- **Frozen map:** canonical 807 territory IDs, geometry and land/sea adjacency.
- **Save/load and IndexedDB repository:** migration, integrity, autosave rotation, ten manual slots, milestone protection, import/export, crash recovery, quota failures and preservation of prior valid saves.

## Evidence boundaries and remaining QA

Automated acceptance is not a substitute for:
- A 450-turn (or longest supported pace) campaign across multiple seeds.
- Physical Galaxy S21 FE / lower-end Android startup, background/foreground, rotation, touch, map pan/zoom/hit-testing, memory and save/load measurements.
- Full visual/pixel art review and Muse sign-off.
- Audio runtime acceptance (CODE-WO-021).
- CEO decision on CEO-SEQ-001.

Grok owns ENG-012 read-only release QA. Use `projects/HONOR_OF_EMPIRES/Production/ENG-012_READ_ONLY_QA_HANDOFF.md`; do not change code or comparator behavior during that review.

## Protected baseline and decisions

- The 807-territory map is frozen. Do not regenerate, merge, split or edit canonical map geometry.
- compareOrders and submitted-sequence tie-breaking remain unchanged pending the CEO vote.
- Single-player offline play and local saves remain the release target.
- The official Play upload key must never be committed or exposed.
