# Retail Baron — AAA expansion master work orders

Date: 2026-12-14. Status: authorized to plan; all work orders unassigned and open. This package changes direction and scope only; it does not implement or certify gameplay. Canonical source: projects/RETAIL_BARON in Headquarters. Baseline: README, Docs/VERIFICATION_LOG.md and Docs/REVIEW_2026-12-12_MERGED.md. Existing Unity C# simulation, 12 products, 5 tiers, 5 upgrades, 3 rivals, 26 goals and verified .NET tests are starting assets, not a release-ready game. Current Unity/Android device verification is outstanding.

## Product pillars
Simple enough for young players, deep enough for adults, Android portrait first, original premium style (Gilded Toybox is not mandatory), meaningful business decisions, optional advanced controls, living competition, retained multi-store empire, collecting and creative freedom. Reuse good existing work; scale via data-driven systems rather than Honor of Empires-sized bespoke content.

## Baron franchise engine
Retail Baron is the reference implementation of the Baron Engine: shared modular Unity/C# tycoon systems with title-specific data, artwork and mechanics. See [RB-12 — Baron Engine](RB-12_baron-engine-franchise-architecture.md). The architecture contract is a foundation gate, not a late refactor. Future titles must demonstrate reuse rather than copy the game. No second commercial title is authorized by this plan.

## Execution sequence
1. Foundation: RB-01, RB-12 architecture contract and early RB-11. RB-08 visual direction is CEO-approved as of 2026-12-14; proceed with asset audit, art bible and a representative vertical slice before bulk production. See [approved visual direction](APPROVED_VISUAL_DIRECTION.md).
2. Vertical slice: RB-02/03/05 with a single store, then RB-09 first-run and core interface; validate on device before large content expansion.
3. Empire: RB-04/06/07, integrated staffing, logistics and world events; expand RB-08/09 only against stable schemas.
4. Polish and beta: RB-08/09/11; RB-10 collections and optional monetization after CEO approval. Final release gate requires device and player evidence.

## Work order index
- [RB-01 — Technical baseline and build recovery](RB-01_technical-baseline-and-build-recovery.md) — P0; unassigned
- [RB-02 — Retail economy, products and customer demand](RB-02_retail-economy-products-and-customer-demand.md) — P0; unassigned
- [RB-03 — Construction, store layouts and property](RB-03_construction-store-layouts-and-property.md) — P1; unassigned
- [RB-04 — Living competitive business world and rankings](RB-04_living-competitive-business-world-and-rankings.md) — P1; unassigned
- [RB-05 — Employees, management and automation](RB-05_employees-management-and-automation.md) — P1; unassigned
- [RB-06 — Career progression, multi-store empire and logistics](RB-06_career-progression-multi-store-empire-and-logistics.md) — P1; unassigned
- [RB-07 — World events, missions and replayability](RB-07_world-events-missions-and-replayability.md) — P1; unassigned
- [RB-08 — Original visual identity, environments and characters](RB-08_original-visual-identity-environments-and-characters.md) — P1; concept direction approved; production unassigned
- [RB-09 — Mobile interface, accessibility, tutorial and feel](RB-09_mobile-interface-accessibility-tutorial-and-feel.md) — P1; unassigned
- [RB-10 — Collections, customization and fair monetization](RB-10_collections-customization-and-fair-monetization.md) — P2; unassigned
- [RB-11 — Performance, saves, testing and release quality](RB-11_performance-saves-testing-and-release-quality.md) — P0 ongoing; final P1; unassigned

- [RB-12 — Baron Engine: franchise architecture and reusable runtime](RB-12_baron-engine-franchise-architecture.md) — P0; unassigned

## Shared integration rules
Use plain C# for rules where practical; UI reads simulation and issues commands. Agree stable catalog IDs, save schema, transaction ledger, event bus, simulation clock, pathing contract and art catalog before parallel implementation. Seed RNG, avoid duplicated ownership/accounting systems. No overwriting main, no deleting active assets, no hidden fallback graphics in release. All assignments and major art/UI changes require CEO direction. The proposed content counts and performance budgets are planning targets, subject to CEO and profiling approval. Preserve approved app ID and offline cap. Each PR includes exact verification and unresolved blockers.

## Gates
G0: RB-12 architecture contract plus actual Unity compile, real Android install, reliable save and regression tests. G1: playable polished single-store slice with pricing, staffing, layout and meaningful decisions. G2: persistent multi-store competition and scalable economy; no forced reset; Baron Engine reuse proof. G3: content, original art, UI, audio/VFX, accessibility and performance pass. G4: closed beta with real players, triaged defects, CEO approval. G5: signed AAB, policy/privacy checks and release approval. No gate may be declared passed by documentation alone.
