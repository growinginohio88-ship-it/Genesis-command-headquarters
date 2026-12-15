# RB-02 — Retail economy, products and customer demand

**Status:** Open — unassigned. **Owner:** CEO to assign. **Platform:** Android first, portrait, Unity 6000.3.30f1 / URP unless a separately approved change is necessary.
**Delivery contract:** Pull current main; use a dedicated branch; include source and .meta pairs, tests, migration notes if applicable, screenshots/video for visible changes, asset/license manifest if applicable, exact commit and verification evidence. No placeholders in release, no unapproved UI relocation, no unrelated changes, no protected IP, no forced ads or pay-to-win. Do not mark verified without evidence. Reuse approved assets; ask before major scope changes.

**Priority:** P0
**Dependencies:** RB-01 baseline; coordinate RB-03/04

## Scope
Build data-driven product categories, SKU catalog, pricing slider with clear demand impact, wholesale costs, margins, rent/utilities/wages, cash flow, stockouts, shrink/spoilage where relevant, delivery timing and supplier contracts. Customer segments with budget, basket, price sensitivity, loyalty, service tolerance and preferences. Transparent financial report and bottleneck hints. Preserve tap scan/restock as optional active play; ensure automation remains viable. Proposed beta catalog: 60-100 functional SKUs across at least 8 departments, scalable toward hundreds; final counts subject to performance and balance.

## Acceptance criteria
Every SKU has valid IDs, costs, demand and unlocks; pricing produces plausible tradeoffs instead of a universal maximum-price optimum; finances reconcile with transactions; low cash recovery exists; automated and active strategies both viable; deterministic tests cover demand, stock, pricing, expenses, supplier failures, bankruptcy rescue and offline accounting.

## Handoff
Submit evidence and a dependency/status update. Any unimplemented acceptance criteria remain explicitly open; do not substitute a design or mockup for working gameplay.
