# Honor of Empires 0.1 — Architecture Baseline

**Status:** CEO APPROVED  
**Approval date:** 2026-11-24  
**Scope:** New vanilla 0.1 prototype architecture and interface direction. This approval does not approve any gameplay prototype for integration or promote an application build.

## 1. Project direction

Rebuild the main game as a clean, modular 0.1 prototype. Use prior requirements and approved game data as reference, but do not use the legacy code structure as the mandatory template. Keep the approved v0.850 baseline immutable. Team prototypes remain isolated until reviewed and explicitly approved for integration.

## 2. Core ownership

- Game Core owns canonical CampaignState and the turn lifecycle.
- One coordinator and one `advanceTurn()` entry point own turn advancement.
- No system may register its own unordered or self-firing turn hooks.
- UI and map receive read-only snapshots/view models and issue commands; they do not implement simulation rules.
- Systems operate through defined interfaces and the coordinator's ordered pipeline.
- Failed turns preserve the last committed state.

## 3. Approved turn model

**Order model:** simultaneous resolution. Player orders are queued during the player turn. AI plans from the pre-resolution turn snapshot. Player and AI orders are combined, revalidated, and resolved in deterministic order at End Turn. AI must not react to player orders already resolved during that same turn.

**Pipeline:**
1. Start single-flight coordinator and create working state from last committed state.
2. Revalidate queued player orders.
3. AI plans from pre-resolution snapshot and submits orders through the same validation path.
4. Combine player and AI orders; resolve in deterministic order.
5. Civilization and city updates.
6. Economy and upkeep.
7. Production and construction.
8. Research and era checks.
9. Military updates.
10. Diplomacy updates.
11. Calendar advances.
12. Validate resulting CampaignState.
13. Generate turn report from validated working state.
14. Commit CampaignState atomically.
15. Mark save dirty/autosave after commit; present next player turn.

A deterministic order tie-breaker must be documented in the implementation contract before order resolution is implemented. A failed validation aborts the working turn and preserves the prior committed snapshot. The single-flight guard is mandatory for autoplay, speed controls, and any other caller.

## 4. CampaignState contract (minimal approved shape)

```js
CampaignState = {
  meta: {
    schemaVersion: 1,
    lastCommittedTurn: 0,
    createdAt: null,
    lastSavedAt: null
  },
  campaignId: "campaign-id",
  turn: 0,
  calendar: {
    year: 4500,
    yearEra: "BC",
    eraId: "ancient_era"
  },
  rngState: "seed-or-state",
  playerCivilizationId: null,
  civilizations: {},
  territories: {},
  cities: {},
  armies: {},
  resources: {},
  research: {},
  production: {},
  diplomacy: {},
  lawsAndDecisions: {},
  nationTransformations: {},
  greatPeople: {},
  victoryStatus: { outcome: "undetermined" },
  lastTurnReport: null
};
```

All entity collections use stable IDs; display names are not identifiers. The player is a civilization record. UI selection, open panels, and camera state stay outside CampaignState. Rejected orders and diagnostics stay outside canonical state. `lastCommittedTurn` must match the committed turn. The exact calendar progression and all unconfirmed gameplay values remain TBD.

## 5. Orders and queue

- UI orders require `expectedTurn`.
- Player and AI use the same order schema and validation/resolution path.
- Core commands: `dispatchOrder(order)`, `cancelOrder(orderId)`, `advanceTurn()`, and `getSnapshot()`.
- Pending orders are visible in a read-only snapshot and held in the Game Core turn queue, separate from committed resources.
- Validation accounts for resource commitments already represented by pending orders.
- Orders are revalidated immediately before execution.
- Rejected orders are recorded in diagnostics, not CampaignState.
- The queue may be persisted separately in a save envelope if mid-turn saves are supported.

## 6. Systems and boundaries

- **Economy** owns resource definitions, costs, and affordability rules.
- **Production** owns construction queues, progress, and completion.
- **Civilization** contains Laws & Decisions, Nation Transformations, and Great People as separate interfaces/subsystems.
- **Shared Naming Service** supports editable display names; stable entity IDs never change.
- **Research and Eras:** technology completion and explicit prerequisites drive unlocks; the era label alone does not grant access.
- **World Map** owns geometry, borders, topology, camera/input, and selection; campaign state supplies ownership.
- **Save/Load** owns versioned envelopes and migration.
- **AI** produces orders; it does not mutate CampaignState directly.

## 7. Map contract and Stage 2

Stage 2 uses a placeholder/mock map until Claude's map is reviewed and approved. Territory IDs must be stable and unique. Map selection returns a territory ID, not a copied territory object. Geometry and border data are separate from ownership and simulation rules. Final geometry payload format is an implementation contract to be completed with Claude.

## 8. Save/load

Use a versioned save envelope containing committed CampaignState, and separately serialized pending orders if mid-turn save support is included. No save, invalid save, and unsupported schema are distinct states. Never save a partially resolved turn. Save/dirty marking occurs only after successful commit. Preserve RNG state and last turn report.

## 9. Explicit TBD / not approved by this architecture

Technology tree details, Bronze Working prerequisites/effects, technology costs/yields, unit stats, combat formulas, nation bonuses/transformation rules, unconfirmed construction costs, starting resource quantities, exact years-per-turn, victory/defeat conditions, detailed AI strategy, and final map geometry remain TBD unless supported by approved design data. v0.850 is not a verified source for Bronze Working rule details.

## 10. Prototype intake and approval

Every prototype remains isolated and is reviewed for requirements fit, interface compatibility, dependencies, tests, and documented assumptions. No automatic merge, forwarding, or integration. CEO approval is required before integration and before promotion of any candidate build.

## 11. Team review responsibilities

- Claude: map implementation against the territory contract; turn-engine work remains standalone until compatibility and integration review.
- Gemini: mobile UI kit as a Stage 2 deliverable, based on read-only view models and command dispatch.
- Muse: main menu/new-game flow outputs a standardized campaign configuration.
- Grok: lifecycle, dependency/validation, diagnostics, and save/load hardening against these contracts.
- ChatGPT: vanilla core, canonical interface/version records, coordination and integration review.
- CEO: final decisions and approvals.

This document freezes the architecture direction and interfaces above. It does not claim that the vanilla prototype has been built, tested, or integrated.