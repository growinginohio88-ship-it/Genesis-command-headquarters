# Honor of Empires — Current Status

Last updated: 2026-12-05

## Current repository baseline

Honor of Empires 1.1 is maintained on `main` under `honor-of-empires/`. The current web runtime, Capacitor Android project, build workflow, engineering records, art deliveries, and acceptance materials are present in the repository.

Today’s merged work includes:

- statecraft refinement: Great People talent pool and careers, government-specific councils, law capacity, expanded laws and decisions, taxes that affect stability, governing capacity, unrest/rebels/separatists, national projects, treasury/economic systems, era tactics, religion depth, faith shares, clergy progression, missions, diplomacy/espionage/civil-war depth, and contextual culture event chains;
- opening and starting-era work: polished title/opening presentation, era-specific nation selection, historical later-era starts, world density/coverage controls, nation-size controls, and distinct starting infrastructure/forces/reserves;
- military and map work already merged: persistent combat foundation, battle theater integration, army/air/naval progression, map effects, roads, satellite towns, city tiers, direct art routing, and the current art deliveries.

Claude’s statecraft refinement is still an active workstream. Today’s merges are recorded as current implementation, but the game is not being declared feature-complete until Claude’s remaining pass and the later gap scan are finished.

## Confirmed remaining gates

1. Four-phase tactical combat was reconciled against current main in PR #122 (replaces the overlapping combat portion of #76); integration checks and eight-era review remain open. AI owner indexing, HUD cleanup, background audio and landscape configuration merged in #121.
2. A fresh Android/API 36 build must be produced from the current `main` head. The existing 1.1 manifest predates today’s merges; its AAB is unsigned and its test APK uses a debug certificate.
3. Final Android/device visual review remains open for map zoom, phone layouts, combat presentation, art reachability, and representative eras/cultures.
4. Remaining art decisions include additional named scholar/religious-leader portraits beyond the 16 integrated WO-025 identities, final treatment/sign-off for opaque WO-004/005 illustrations, and verification of the previously reported WO-026 cinematic delivery. All eight expansion-culture early and late quarry cutouts and all 144 WO-027 town sprites are present and routed. Dedicated cinematic coverage is not fully verified.
5. The existing atlas fallback remains intentionally retained for legacy culture groups until direct per-people coverage and acceptance are complete.
6. Historical art issues and holds must be reconciled with the current runtime before any new production package is treated as missing. ART-WO-022 remains on CEO hold.

## Build record

The repository contains the 1.1 Android build workflow targeting SDK/API 36, Node 20, JDK 21, and Gradle 8.11.1. The recorded 1.1 build manifest is historical for the earlier build and is not a release certification for today’s `main`.

## Retention rule

Do not delete or trash non-duplicate source packages, masters, integrated source, or historical approved versions until the exact copy is in the repository/archive, reopened or downloaded and verified, and its role as current, historical, or superseded is recorded.
