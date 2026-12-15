# CT-001 — California Trail Engine & Functional Prototype
Genesis Entertainment | The California Trail: 1849 | 2026-12-15
Status: CEO-authorized direction; ready for CEO assignment. Implementation not started by this work order.
Baseline: [Master Design v0.2](California-Trail-1849_Master-Design_v0.2.md), approved 2026-12-14; prototype v0.3. Preserve previous designs and prototypes. This is a technical work order, not a replacement design.

## 1. Mission
Turn the existing UI prototype into a genuinely playable, offline, replayable journey from Independence to Fort Kearny in 1849. Establish a reusable trail engine: sophisticated consequences beneath simple controls. Do not expand the map until this slice passes the gate. Keep project significantly smaller than Honor of Empires.
Use the existing prototype's period visual identity and navigation as the baseline; do not relocate approved UI without CEO approval. All work must use original or properly licensed code and content.

## 2. Work packages (unassigned)
| ID | Package | Dependency |
|---|---|---|
| CT-001A | Source audit, architecture, deterministic state and tests | None |
| CT-001B | Route, time, travel, weather, survival, wagon and inventory | A |
| CT-001C | Party, professions, duties, relationships and goals | A; integrates B |
| CT-001D | Event engine, encounters, scouting and seed content | A–C |
| CT-001E | Camp, settlement trade, frontier state and recovery | B–D |
| CT-001F | UI integration, mentor, save/resume, journal and archive | A–E (save foundation begins in A) |
| CT-001G | End-to-end testing, Android validation and handoff | A–F |

## 3. Technical requirements
### A. Engine foundation
- Inspect v0.3 and document working features versus mockups; reuse functional work. Separate rules/state, content, UI and platform adapters; no duplication of simulation rules in UI.
- Stable IDs for expedition, characters, groups, items, routes, events, flags and transactions. Shared versioned data schemas for route graph, item definitions, professions, encounters and history records. Validate references and invalid conditions before runtime.
- Seeded random generator with persisted state; command/action dispatcher and deterministic day resolution. Each action validates prerequisites, applies consequences once, logs meaningful changes and updates UI. Prevent negative resources, duplicate event rewards, impossible dates and invalid actors.
- Save format includes schema version, game version, RNG state, date, location/progress, pending choices, party, inventory, wagon, money, world state, relationships, goals and journal. Provide migration tests, defensive load handling and atomic save writes or equivalent last-good-save protection.
- Maintain tests and a headless simulation harness from day one. No network requirement for rules, content or saves.

### B. Travel and survival
- Only Independence–Fort Kearny route in 1849; historical route nodes and distances must be researched and marked with sources/uncertainties. Limited branches and one representative river crossing; no other departure towns or destinations yet.
- Day advance, pause/play/speed and travel-to-destination; urgent decisions pause. Rest, scouting, repairs and other activities consume in-game time. No real-time timers.
- Four prominent meters: food, health, wagon condition and morale; urgent water, fatigue or other warnings surface when needed. Tap for transparent details and causes. Automated ordinary upkeep by default; clear player controls.
- Functional food/water use, fatigue, morale, weather/exposure, illness/injury, recovery, livestock and wagon wear. Model only the representative interactions needed for the slice; preserve extensible fields for future approved depth. Explain shortages and why travel speed changes.
- Item categories, quantity, weight/capacity, basic condition/spoilage where applicable, automatic consumption, buying/selling/barter, repair supplies. One customizable wagon with functional representative equipment/animal choices. No unnecessary chores.

### C. Party simulation
- Default test expedition: player plus four companions as specified in v0.2. Support up to approximately eight actively simulated characters; extra travelers use aggregate groups and retained important identities, not a separate simulation engine.
- Character fields: age, skills, profession, personality, health, fatigue, morale, duties, ambitions, relationships, significant history and availability. Store sparse relationship links and bounded significant memories; never run an unbounded per-day memory log.
- Skill-based actions and dialogue, character progression through experience, assignment of hunting, scouting, guarding, repair and caregiving, and contextual relationship changes. Start with a small representative set of professions and ambitions.
- Demonstrate friendship/disagreement, meaningful companion goals, skill effects, illness, death and recovery. Implement succession when enabled and total-party-loss termination. Preserve identity/history through recruitment, dismissal and active/group transitions where supported; no dangling references.
- Full marriage, pregnancy, large-group merging, profession catalogs and advanced social simulation remain later expansions of the approved base design, not slice blockers. Do not introduce implausible pregnancy timing.

### D. Encounters and content
- One shared declarative event format: stable ID, title, text, historical/fiction/folklore label, location/date/season filters, weather and party conditions, weight, cooldown/repeat limits, choices, requirements, effects, delayed follow-ups, journal entry and optional art/sound references.
- Resolve choices atomically; support resource/time costs, injuries, relationship/reputation changes, flags, discoveries and future consequences. Preview meaningful risks/costs without revealing all outcomes. Invalid choices have clear reasons.
- Deliver 20–30 reusable, playable seed events, per v0.2: departure decisions, weather, river crossing, illness, wagon breakdown, trade, supply pressure, companion disagreements, exploration, rumors, a rare optional mystery and recurring encounter chains. Prefer consequential variety over cosmetic variants. At least several profession/skill-gated choices, at least two linked event chains and one delayed consequence are proposed verification thresholds.
- Scouting is send-and-report; hunting/foraging and defensive encounters resolve through choices and skills. No tactical combat, shooting, separate scouting game or mandatory minigames.
- Maintain source notes and distinguish documented facts from authored fiction and folklore. Represent Indigenous nations and individuals with local/period specificity, agency, trade and diplomacy. Never use ethnicity as an enemy category. Mark content pending qualified review; do not claim consultation occurred. No playable gambling.

### E. Camp, settlements and living frontier
- Rest, delegated duties, repairs and care affect time, supplies and recovery. Menu-based trading with prices, cash, limited stocks, and basic scarcity/reputation effects.
- Implement a lightweight regional state and a small recurring traveler/group system: persistent IDs, rumors, trade offers, route progress flags and significant interactions. Demonstrate meeting a previously encountered traveler again and an earlier choice affecting a later encounter. No fully simulated independent frontier population.
- Make difficult situations recoverable through plausible trade, rest, repair, aid or route choices, while preserving genuine failure when resources/party are exhausted. Do not guarantee recovery.

### F. Player experience
- Integrate functional state into existing responsive interface: map, animated side-view travel, summary meters, portraits, travel controls, event choices and relevant camp/trade views. Avoid new navigation complexity. Use representative original/reusable art; full production art and extensive customization are later milestones.
- Mentor Off / Low Advice / Full Mentor, changeable anytime; concise contextual guidance, no forced tutorial. Keep text readable and simple enough for a young teenager. Show what changed and why.
- Include at least two independent campaign slots, manual save, autosave, interruption/resume, versioned export/import and completed/failed expedition archive. Support optional Ironman semantics or explicitly track it as a later feature if it is not required for the slice. Archive cannot overwrite active save; retain key identity, items, wealth, decisions, losses, goals and reputation for future expansion imports.
- Fort Kearny completion screen: label it a prototype milestone, not California arrival. Summarize actual expedition history, companion fates, resource/wealth state, discoveries and personal goals; archive failure as well as success. No post-arrival play.

## 4. Acceptance gates (all mandatory except expressly deferred features)
| Test | Pass condition |
|---|---|
| Full slice | New game at Independence to Fort Kearny without developer intervention or dead ends; all key controls operate on actual state. |
| Repeatability | Same seed and same actions reproduce results across save/reload; different seeds/decisions create materially different outcomes. |
| Consequences | Choices change supplies, time, health or relationships; skills matter; at least one earlier choice changes a later encounter. |
| Survival | Demonstrate resource shortage, river crossing, illness, breakdown, trade, recovery, death and terminal failure; no negative stock or impossible party state. |
| Events | All 20–30 events pass schema/reference checks; exercise each choice and failure prerequisite in tests; no repeated one-time rewards or stuck pending events. |
| Save | Resume from travel, pending choice, camp and settlement; preserve RNG/state and campaign isolation. Export/import round trip and invalid-save recovery tested. |
| Extensibility | Add a test event and route node through validated data without altering the simulation engine. |
| Stress | Proposed engineering gate: 100 seeded automated journeys with no uncaught exceptions, invalid state or infinite loops; log failures and replay seeds. |
| Offline | Complete a journey and resume in airplane mode on an Android test device; no remote assets/auth needed. |
| Usability | Readable phone layout, no unnecessary taps, no clipped critical controls; 5–20 minute sessions can be interrupted/resumed; CEO playtests and approves before large-scale expansion. |

## 5. Deliverables and integration
- Work on a dedicated branch with clear commits; audit and integrate existing prototype changes, preserving earlier versions. Do not replace with a disconnected demo. Submit a reviewable PR with engine/content/schema/test files, dependency/licensing notes and run instructions.
- Supply runnable prototype, test commands and results, representative playthrough records, test seeds, screenshot or screen recording evidence of functional UI, and a prioritized defect list. Provide an installable Android test APK if the build environment supports it; otherwise identify exact build blocker and reproducible packaging path. No claim of Android verification without device evidence.
- Report implemented vs deferred features against every gate. Fix blockers and repeat failed tests before submitting for CEO review. No scope expansion, production monetization, full content build, additional years, post-arrival life or separate game engines during CT-001.
- Source code/PR, not a design report, is the completion deliverable. A visual demo alone is not sufficient. CEO retains assignment and acceptance authority.

## 6. Roadmap following acceptance
CT-002 Living Characters & Frontier (deeper approved social/economic/ecological systems); CT-003 Complete 1849 Journey (routes, content, historical review, endings); CT-004 Production Art/Audio & UX; CT-005 Alpha/Beta and release preparation. Exact future work-order boundaries are provisional and may be refined with CEO approval. Reusable trail engine architecture enables future original historical journeys without adding them to this game's scope.
