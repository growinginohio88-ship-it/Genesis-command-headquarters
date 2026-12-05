# Honor of Empires — Current Status

Last updated: 2026-12-05 — engineering consolidation

## Canonical source

Honor of Empires 1.1 is maintained on `main` under `honor-of-empires/`. Review and package this branch, not older work-order branches. The current web runtime, Capacitor Android project, build workflows, engineering records, art deliveries and acceptance materials are retained.

## Integrated today

- Opening and eight-era starts: polished title and nation selection, historical later-era territories, world density and nation size controls, distinct infrastructure and forces.
- Statecraft: Great People careers and growing pools, government-specific councils, 119 laws and expanded decisions, capacity, taxes, unrest, rebellions, separatists, treasury, projects, religion and culture events.
- #121: AI planning indexing, HUD, lifecycle, audio and landscape improvements.
- #124 (538414c824694835ef64a154115daa952a7d560c): victory pacing and Legacy-score optimization, era-specific nation identity, 364-unit catalogue correction, unified tactical phase engine, air/orbital/frontline effects, diagnostics and Android export, eleven WO-028 event illustrations.
- #127 (cc6d7f4214d04d3ede9b44e2e2e310e6f0910a57): reconciled diplomacy and espionage, claims, war goals, opinion and covert networks with dossier controls.
- #126 (4904739192504612a5fd0613e00f24954067e877): siege morale, readiness, supply attrition, starvation reports, garrison resistance to raids and diminishing plunder.
- Orbital acceptance fixtures aligned with research-legal units (fa7d5d65dc1e712570353ceacdd2789dbc15d647); reliability workflow updated to cover siege/raid regression and main pushes (3688e08b25c4e457922441a828534b76b81477c8).

## Repository housekeeping

Closed superseded PRs #118, #119, #120, #123, #122 and #76 in favor of #124; #116 and #117 in favor of #127. The old branches remain available as source history; #76 contains legacy media and #122 contains additional acceptance assertions, so do not blindly merge or delete those branches. The GitHub connector does not expose branch deletion. Future cleanup may delete only branches with verified reachable or fully reconciled content; retain unique art, source, releases, company records and approved masters.

## Remaining gates — not release certification

1. Unified engineering integration is merged as of the commits above. Review any new Claude work separately; do not assume a future or uncommitted change is present. Full CI, eight-era acceptance and complete gameplay/UI validation are not yet verified.
2. Produce a new Android/API 36 build from current main. The previous 1.1 manifest is historical; its AAB is unsigned and its APK debug-signed. Review build identity and actual device behavior before beta.
3. Final phone visual review: map zoom, layouts, all player controls and compact question-mark help, battle presentation, art reachability, representative eras and cultures.
4. Art: 144 WO-027 town sprites, all 16 expansion early/late quarry cutouts, 16 WO-025 named portraits, 10 WO-025 cinematics and posters, 11 WO-028 event illustrations integrated. Verify the separately reported 30 WO-026 cinematics against the actual delivery before commissioning duplicates. Additional uncovered historical scholars/clergy and opaque WO-004/005 illustration treatment remain review items. WO-022 remains on CEO hold. Retain atlas fallback until direct coverage and acceptance.
5. Master gap review, feature freeze, beta package and internal acceptance. No final release claim before these gates.

## Build and retention

Android workflow targets API 36, Node 20, JDK 21, Gradle 8.11.1. A prior build or a merged PR is not proof of current runtime reliability. Preserve approved assets and historical manifests; remove non-duplicate files only after their exact replacement/archive and checksums are verified. Do not rewrite history.
