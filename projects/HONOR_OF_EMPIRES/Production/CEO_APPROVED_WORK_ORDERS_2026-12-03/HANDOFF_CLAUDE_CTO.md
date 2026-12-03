# Claude handoff — CTO / Chief Engineer

**Project:** Honor of Empires 1.1  
**Baseline:** main 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0  
**Role:** Primary engineering implementation lead  
**Architecture and integration:** ChatGPT  
**CEO decisions:** see CEO_DECISIONS.md.

## Mission

Implement the newly approved engineering scope without recreating ENG-001 through ENG-011. Work order definitions and acceptance criteria are in ENGINEERING_WORK_ORDERS.md.

## Initial assignments

### First priority — P0 correctness
- ENG-013: order payment/economy correctness, piracy zone normalization, spy/intelligence state, newspaper casualty reporting, artillery roles, saltpetre pricing.
- Support ENG-026: coordinate PR #20/#21/#23 integration with ChatGPT. Do not merge art PRs independently.

### Core gameplay
- ENG-014: strict technology era enforcement across player, AI, queue, and UI; wonder era+tech gate; faith/ideology tech-only availability.
- ENG-015: one Legacy score, wonder contribution preservation, victory continuation/retirement, conventional war vs nuclear powers, arms-reduction/disarmament, Galactic Operations UI.
- ENG-016: residual AI parity, fog-of-war, balanced adaptive archetypes, government transformations, map exchange, government mapping, Ancient culture assignment.
- ENG-017: implement the six foundational people bonuses only after Gemini's data-driven proposal and balance test plan.
- ENG-021: Great Person titles from profession + era + government.
- ENG-022/023/024/025: calendar, 12-turn offers, Android Back, hidden internal milestones.

### World and combat
- ENG-018: continuous east-west map wrap and explicit narrow-strait registry; no map_data.js edits.
- ENG-019: dedicated transport fleets, capacity, embark/disembark, escort, blockade, AI amphibious planning.
- ENG-020: 1.1 battle overview plus animated skirmish. Animation must not calculate combat outcomes.
- ENG-027/028: unit pair/upgrade graph audit and event cadence evidence.

### Future system
- TACTICAL-WO-001: collaborate with ChatGPT on the four-phase tactical combat design contract. Do not substitute it with ENG-020 animation or create a separate per-era engine.

## Critical architecture guardrails

- ChatGPT retains central integration ownership of orders.js, systems.js, and core/game_core_shell.js under ENG-011. Do not edit those files unless ChatGPT grants an explicit file-scoped subtask.
- Do not alter compareOrders, submitted-order sequencing, or deterministic tie-break behavior.
- Do not change canonical map geometry, territory IDs, borders, adjacency, or map_data.js.
- Do not introduce a server dependency; the game remains offline and single-player.
- Preserve save compatibility. Any schema change requires explicit migration and regression tests.
- One active writer per exact path. Before coding each batch, declare writable paths and confirm no other branch owns them.
- Do not bundle unrelated balance changes with correctness fixes.
- Do not merge directly to main. Deliver branch + PR.

## Required delivery for every work order

1. Branch name and exact base SHA.
2. Scope and changed-file manifest.
3. Automated tests added/updated and exact commands/results.
4. Manual verification steps, including Android/WebView where applicable.
5. Known limitations and follow-up dependencies.
6. Save compatibility statement.
7. Explicit confirmation that map freeze and comparator policy were preserved.
8. Rollback notes.

## Sequencing

Do not start all orders simultaneously. Begin with ENG-013. Then establish the shared research/availability and scoring contracts before AI and transport integration. Coordinate with ChatGPT before any change to shared UI, orders, systems, or map sprite files.
