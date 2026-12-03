# Honor of Empires 1.1 — CEO-approved work-order package

**Prepared:** 2026-12-03  
**Production baseline:** main at 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0  
**Status:** Work-order package prepared from 26 recorded CEO decisions and the consolidated systems/art review. Documentation only; no game code, binary art, map data, or save data changed in this package.

## Start here

1. [Master execution plan](MASTER_EXECUTION_PLAN.md) — sequence, dependencies, owners, and current integration status.
2. [CEO decision register](CEO_DECISIONS.md) — the 26 binding decisions and their implementation consequences.
3. [Engineering work orders](ENGINEERING_WORK_ORDERS.md) — new ENG-013 through ENG-028, plus the future tactical-combat epic.
4. [Art work orders](ART_WORK_ORDERS.md) — new ART-WO-019 through ART-WO-024 and existing-package reconciliation.
5. [Claude CTO handoff](HANDOFF_CLAUDE_CTO.md)
6. [Muse creative handoff](HANDOFF_MUSE_CCPO.md)
7. [Gemini research handoff](HANDOFF_GEMINI_CRIO.md)
8. [Grok QA handoff](HANDOFF_GROK_CQRO.md)
9. [Release gates](RELEASE_GATES.md)

## Authority and work-order rules

- CEO decisions in this package supersede conflicting provisional suggestions in the December 3 review registry.
- ENG-001 through ENG-011 are already recorded as integrated on main. Do not recreate or reopen them as new implementation orders. Assign only residual defects and newly approved scope.
- ENG-012 remains the independent final QA gate. Its extended multi-seed/long-campaign/physical-device run remains on hold until the CEO explicitly authorizes execution.
- The production integration baseline is main 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0. Work only on branches and PRs. No direct commits to main.
- ChatGPT is CSO/COO and Chief Architect/Development Lead; owns work-order control, central integration, compatibility, and release coordination.
- Claude is CTO/Chief Engineer; primary owner of new engineering implementation.
- Muse is CCPO/Creative Lead; owns visual direction and art production.
- Gemini is CRIO; supports research, data validation, technical analysis, test design, and explicitly assigned asset research.
- Grok is CQRO; independent read-only QA and visual review.
- One writer per exact file path. ChatGPT retains central integration ownership of orders.js, systems.js, and core/game_core_shell.js under ENG-011. Other agents must not edit those paths without a written scoped subtask.
- The 807-territory canonical map, territory IDs, political borders, geometry, and adjacency are frozen. Special strait passage must be represented in separate movement metadata; do not mutate canonical map topology.
- compareOrders and deterministic submitted-order resolution remain unchanged.
- Game remains offline and single-player for 1.1. Do not add server dependencies or commit signing secrets.
- Existing building-derived improvement decoration behavior remains the 1.1 implementation baseline. No independent placeable-improvement system is authorized by these decisions.
- No asset is deleted because it appears unused until source manifests, runtime references, and package contents are reconciled.

## Current open integration work

- PR #20 — ART-WO-009/010 technology and Ancient heraldry: 394 runtime images are prepared and verified, but binary staging is still outstanding. Its branch is behind current main and must be synchronized before final integration.
- PR #21 — ART-WO-012/014 event stills and RTK13 army sprites: 44 event stills and 48 army sprites are committed to the PR branch. Reliability, resolver, Android/WebView, and visual validation remain. Its branch is behind current main and must be synchronized before final integration.
- PR #23 — ART-WO-018 city routing and roads: 144/144 city WebPs have been received and verified (six parent cultures, eight eras, three tiers); the runtime payload still needs to be committed at manifest paths, then code and visual QA completed.
- PR #24 — 12 category/event illustrations handoff: CEO decision 22 places the 12 images on hold until direct comparison with the 44 event stills in PR #21. The handoff is not production authorization.
- PR #18 is an older documentation PR superseded by merged PR #22; do not merge it over the current baseline.

## Package boundary

This package creates work orders and agent handoffs. It does not claim that any new code, art, or testing has been completed. New implementation begins from the current main baseline after work-order documentation is accepted and exact file ownership is assigned.


## Current staging handoff

See [Runtime asset staging handoff](ASSET_STAGING_HANDOFF.md) for verified package checksums, exact destinations, current PR disposition, and the remaining binary staging steps.
