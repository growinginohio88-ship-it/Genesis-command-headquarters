# RB-12 — Baron Engine: franchise architecture and reusable runtime

**Status:** Open — unassigned. CEO authorized franchise engine direction on 2026-12-14. **Priority:** P0 foundation. **Dependencies:** Coordinate immediately with RB-01 and RB-02/03/04/05 before committing new interfaces; preserve current playable code. **Target:** Unity 6.3 LTS / URP, Android portrait first. No new game engine from scratch: Baron Engine is Genesis's reusable tycoon framework on top of Unity, with Retail Baron as its first production client.

## Design principles
- Shared systems, title-specific content. Never hard-code grocery assumptions into reusable services.
- Simple gameplay first; abstraction must earn its cost. Refactor in small tested steps, not a rewrite. Avoid separate copies of shared source in each title.
- Data-driven and modular; optional features enable different business types without forcing every title to implement every mechanic. Prefer composition, clear APIs, and plain C# deterministic simulation where useful.
- Stable IDs, versioned save schemas, consistent naming, localization keys, asset manifests, dependency direction and test contracts. Title-specific content must not modify shared package internals.
- Shared UI components and visual quality standards; each title retains its own brand, artwork, layout approvals, difficulty and economic rules. Retail Baron's approved style is the quality benchmark, not a mandatory palette for all titles.

## Architecture and proposed package boundaries
Choose exact layout after source inventory; proposed internal Unity packages/assemblies:
1. Baron.Core: clock, seeded RNG, commands, events, IDs, configuration validation and simulation lifecycle; no Unity dependencies where practical.
2. Baron.Economy: currency-safe ledger, pricing/demand, transactions, wages, costs, credit and configurable production/inventory workflows.
3. Baron.World: plots, grid placement, pathing contracts, buildings, locations, expansion, logistics and time-stepped offscreen AI businesses.
4. Baron.People: customer/visitor agents, employees, roles, schedules, skills, morale, managers and automation policies.
5. Baron.Progression: goals, achievements, unlock conditions, events, challenges, ranking metrics, persistent company/ownership and configurable advancement.
6. Baron.Persistence: atomic saves/backups, versioned title and engine schema migrations, time reconciliation and configurable offline progression.
7. Baron.Presentation: shared Unity view adapters, camera/input, accessible UI components, localization, audio/VFX/haptics, asset catalogs, quality settings and pooling.
8. Baron.Tools: editor validation, content templates, test fixtures, diagnostics, reproducible build manifests and profiling helpers.

Keep interfaces appropriately small; module count is a proposed organization, not a requirement for eight independently published packages. Keep cross-title platform services (billing, ads, analytics) optional, policy-compliant and separately approved. No secrets or personal data in public source.

## Retail Baron integration
Retain existing C# simulation, Unity bindings, 24-test baseline, package ID, approved 8h/50% offline policy and save compatibility. Inventory current assemblies and extract shared primitives as the corresponding RB orders deliver actual features. Keep Retail-specific product catalog, department rules, store fixtures, rivals, events, economy tuning, art and screens in a title configuration/content layer. Model title IDs and save namespaces so games cannot overwrite each other's saves. Avoid speculative multiplayer/cloud services, bespoke engine editor or general scripting language until a real use case exists.

## Reuse proof
Create an internal second-title smoke-test fixture (e.g. a restaurant with ingredients, recipes, kitchen stations, service staff and configurable demand). It is not an announced product or full game. Use the same shared code with only new title-specific configuration and a thin adapter where domain mechanics legitimately differ. Verify purchase, stock consumption, service, revenue, employee assignment, expansion, events and save/load without modifying the shared engine for restaurant terminology. A third hypothetical title may be documented for API review only. Keep test fixture out of Retail Baron release assets.

## Deliverables and gates
- Architecture decision record and module dependency graph; baseline inventory, incremental migration plan, public API/extension contracts and example title configuration.
- Version-controlled engine runtime and test suite; documented package dependencies and version policy; title template and a short setup guide for a new Baron game. Establish a versioned engine release only once tests and integration prove it.
- G0 architecture contract: agreed IDs, event/command schema, ledger and save contracts before parallel feature expansion; no speculative big-bang refactor.
- G1 extraction: original Retail Baron tests plus new module contract tests pass; actual Unity compilation and Android install recorded against exact commit; no regression in first sale, stock, staffing, offline earnings or saves.
- G2 reuse: second-title fixture passes shared tests and scenario, independent save namespace, no copied shared implementation, no retailer-specific strings in core logic; module dependency check prevents title-to-core coupling; feature flags work; document reused modules and any title-specific additions.
- G3 production: profiling of Retail Baron meets RB-11 budgets or explicit exception; engine package changes have backward compatibility notes, migration tests and release notes; CEO approval before declaring franchise standard achieved.

## Coordination and exclusions
RB-01 verifies baseline; RB-02/03/04/05/06/07 build reusable domains; RB-08 defines asset quality; RB-09 supplies reusable UI/UX components; RB-10 optional customization/entitlements; RB-11 validates performance and release. Every related PR identifies engine vs game-specific changes and includes regression evidence. No assignment implied. No other game production, new monetization mechanics, orientation change or UI relocation is approved by this order.
