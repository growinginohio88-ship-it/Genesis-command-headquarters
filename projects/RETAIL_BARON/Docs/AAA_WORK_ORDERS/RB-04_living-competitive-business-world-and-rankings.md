# RB-04 — Living competitive business world and rankings

**Status:** Open — unassigned. **Owner:** CEO to assign. **Platform:** Android first, portrait, Unity 6000.3.30f1 / URP unless a separately approved change is necessary.
**Delivery contract:** Pull current main; use a dedicated branch; include source and .meta pairs, tests, migration notes if applicable, screenshots/video for visible changes, asset/license manifest if applicable, exact commit and verification evidence. No placeholders in release, no unapproved UI relocation, no unrelated changes, no protected IP, no forced ads or pay-to-win. Do not mark verified without evidence. Reuse approved assets; ask before major scope changes.

**Priority:** P1
**Dependencies:** RB-02; interfaces with RB-03/05/06

## Scope
Implement deterministic time-stepped AI firms with distinct business models, prices, reputation, customer share, capital, debt, expansions, contraction, acquisitions and failure/recovery. Use abstracted offscreen simulation for scale. Local, regional, national, global tiers; rank company value, revenue, profit, owner wealth, market share, customer service, employer reputation, prestige, expansion and brand. Start near bottom; explain each metric. Offer company profiles, rivalry news, ethical competitive moves and fair acquisition offers. Beta target: at least 30 simulated firms with scalable roster; no requirement for online multiplayer.

## Acceptance criteria
Seeded campaigns reproduce results; rankings update and correctly handle ties and failures; AI firms genuinely rise/fall independent of player, cannot create money without defined funding; acquisitions transfer assets/liabilities once; background sim remains bounded; player can climb via different strategies; test 100 simulated business years or equivalent time steps without invalid balances or runaway growth.

## Handoff
Submit evidence and a dependency/status update. Any unimplemented acceptance criteria remain explicitly open; do not substitute a design or mockup for working gameplay.
