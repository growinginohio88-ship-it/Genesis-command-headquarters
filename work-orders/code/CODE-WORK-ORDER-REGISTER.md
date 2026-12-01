# Honor of Empires — Code Work Order Package Register

**Register ID:** CODE-REGISTER-001  
**Project:** Honor of Empires  
**Repository:** Genesis-command-headquarters  
**Purpose:** Master register of engineering packages so the CEO can delegate work independently across ChatGPT, Claude, Gemini, Grok, or other contributors.

## Engineering governance and project constraints

- Preserve the CEO-approved Vision Charter and current gameplay decisions. Do not redesign or silently reinterpret approved systems.
- The **807-territory map is the frozen official baseline** unless the CEO explicitly changes it. Preserve stable territory IDs and the approved geographic baseline.
- **Deterministic order sequencing is deferred pending a CEO vote.** Do not implement, assume approval, or make dependent architecture decisions before that vote.
- Gemini is the temporary engineering lead for work previously assigned to Claude while Claude's usage is unavailable. This is an assignment arrangement, not a change to the long-term leadership charter.
- Single-player and local/offline save behavior remain the current target unless the CEO approves a change.
- Work should be package-scoped, independently testable, documented, and integrated through reviewable changes.
- Do not modify frozen baselines, approved data, or unrelated systems as collateral cleanup.
- No major redesign, feature expansion, or breaking data migration without explicit CEO approval.

## Status vocabulary

**Not Started / Ready to Assign / Assigned / In Progress / Blocked / Ready for Review / Approved / Ready to Integrate / Integrated / Deferred by CEO**

Each work order should record: owner, scope, dependencies, files/modules affected, acceptance criteria, tests run, risks, delivery commit/PR, and rollback notes.

## Master package register

| WO ID | Package | Scope / deliverables | Initial status | Delegation |
|---|---|---|---|---|
| CODE-WO-001 | Repository & Build Baseline | Identify canonical build, repository structure, entry points, build scripts, dependencies, generated files, current release baseline, and reproducible build/test commands. Prevent work against stale prototypes. | Ready to Assign | Open |
| CODE-WO-002 | Architecture & Module Boundaries | Document runtime architecture, module ownership, data contracts, event flow, rendering/simulation separation, and dependency rules. Recommend changes only where evidence supports them. | Ready to Assign | Open |
| CODE-WO-003 | World Map & Territory Data | Protect and validate frozen 807-territory map baseline, stable IDs, geometry integrity, adjacency, wrapping, coordinate reference, and data provenance. No territory count or topology changes without CEO authorization. | In Progress / Baseline Frozen | Open |
| CODE-WO-004 | Map Rendering & LOD | Map renderer performance, zoom levels, pan/wrap behavior, border rendering, hit-testing, clipping, terrain/political display, and mobile rendering. Keep renderer geometry separate from canonical simulation data. | Ready to Assign | Open |
| CODE-WO-005 | Territory Ownership & Political Map | Dynamic owner colors, neutral/unclaimed styling, capital markers, selection outlines, ownership updates, border consistency, and map-to-state synchronization. | Ready to Assign | Open |
| CODE-WO-006 | Game State & Turn Engine | Turn lifecycle, pause/advance controls, turn resolution order, state transitions, notification timing, and deterministic simulation foundations. **Any change to deterministic order sequencing remains deferred until CEO vote.** | Partially Deferred | Open |
| CODE-WO-007 | Realm, Cities & Territory Management | Realm screens, city state, territory details, governors, population, buildings, civic management, and validated interactions with simulation state. | Ready to Assign | Open |
| CODE-WO-008 | Economy & Resource Simulation | Food, production, gold, upkeep, trade flows, resource balances, yields, costs, and economy validation. Maintain transparent formulas and testable balance rules. | Ready to Assign | Open |
| CODE-WO-009 | Military Simulation & Recruitment | Unit definitions, recruitment, upkeep, upgrades, movement, combat resolution, army composition, and military UI contracts. | Ready to Assign | Open |
| CODE-WO-010 | Fog of War & Intelligence | Visibility rules for armies/territories, allied vision, diplomatic map-information agreements, intelligence persistence, and future sensor/radar extension points. Prevent hidden data leaking through UI or APIs. | Ready to Assign | Open |
| CODE-WO-011 | Diplomacy & Trade Systems | Relations, treaties, offers, trade, agreements, diplomacy requests, notification lifecycle, and AI/player interaction contracts. | Ready to Assign | Open |
| CODE-WO-012 | Research & Technology Progression | Technology branches, prerequisites, era unlocks, research costs, technology effects, start-era constraints, and progression validation. | Ready to Assign | Open |
| CODE-WO-013 | Historical Eras & Scenario Starts | Ancient through Space era definitions, start-date configuration, era-specific nation rosters, historical nation placement, scenario setup, and validation of playable starts. | Ready to Assign | Open |
| CODE-WO-014 | Nation, Culture & AI Setup | Nation definitions, six starter cultures, later-era countries, flags/data mapping, historical locations, AI roster generation, and difficulty/AI count options. | Ready to Assign | Open |
| CODE-WO-015 | AI Nation Decision Systems | AI turn decisions for economy, research, military, diplomacy, expansion, and difficulty scaling. Keep decision logic modular, observable, and testable. | Ready to Assign | Open |
| CODE-WO-016 | User Interface & Navigation | Main menu, options, nation selection, Realm, Military, Research, Diplomacy/Trade, notifications, responsive layout, input handling, and consistent UI state. Preserve approved UI direction. | Ready to Assign | Open |
| CODE-WO-017 | Events, Newspaper & Notifications | Event generation, newspaper presentation, event history, notification queue, 12-turn diplomatic request persistence, and user actions from notifications. | Ready to Assign | Open |
| CODE-WO-018 | Victory, Defeat & Endgame Systems | Legacy score (military/economy/influence), score victory, alternate victory/defeat conditions, WMD risk, space research catastrophe and counter-technology rules, and endgame validation. | Ready to Assign | Open |
| CODE-WO-019 | Save/Load & Local Persistence | Versioned local saves, autosave/manual save, migration compatibility, corruption handling, deterministic state restoration, and offline operation. | Ready to Assign | Open |
| CODE-WO-020 | Android / WebView Runtime | Android packaging, WebView compatibility, touch controls, lifecycle handling, memory/performance constraints, offline assets, device testing, and crash diagnostics. | Ready to Assign | Open |
| CODE-WO-021 | Audio & Music Runtime | Era/peace/war music selection, audio asset manifests, playback transitions, volume controls, licensing metadata, Android playback behavior, and fallback handling. | Ready to Assign | Open |
| CODE-WO-022 | Performance & Optimization | Profiling, startup time, frame rate, memory, asset loading, map rendering cost, simulation cost, bundle size, and low-end Android resilience. Optimize measured bottlenecks only. | Ready to Assign | Open |
| CODE-WO-023 | Automated Testing & QA Harness | Unit, integration, regression, scenario, UI, map geometry, save/load, Android smoke, and repeatable test commands. Establish quality gates without fabricating test results. | Ready to Assign | Open |
| CODE-WO-024 | Accessibility & Usability Polish | Touch target sizing, readable typography, contrast, clear feedback, onboarding, error states, confirmation flows, and usability improvements within approved design. | Ready to Assign | Open |
| CODE-WO-025 | Data Validation & Content Integrity | Schemas, IDs, cross-references, missing assets, invalid values, era/nation consistency, broken references, and content linting. | Ready to Assign | Open |
| CODE-WO-026 | Security, Privacy & Store Readiness | Local data safety, permissions, privacy policy alignment, release configuration, Android target/API compliance, app metadata, and store submission checks. | Ready to Assign | Open |
| CODE-WO-027 | Integration & Release Management | Branch/PR standards, code review, merge gates, versioning, release notes, build artifacts, rollback plans, and integration coordination. | Ready to Assign | Open |
| CODE-WO-028 | Technical Debt & Defect Remediation | Verified bugs, duplicated logic, fragile dependencies, obsolete prototypes, and maintainability improvements. Every change must identify impact and regression tests; no broad refactor without approval. | Ready to Assign | Open |
| CODE-WO-029 | Documentation & Developer Handoff | System docs, data dictionaries, architecture diagrams, setup instructions, decision records, API contracts, known limitations, and contributor handoff packages. | Ready to Assign | Open |
| CODE-WO-030 | Final System Audit & Integration Readiness | Cross-system acceptance audit, feature completeness, test evidence, performance results, save compatibility, Android validation, known-defect register, and final CEO review package. | Not Started | Open |

## Current known priorities / protected decisions

1. Protect the 807-territory map baseline and stable IDs.
2. Keep deterministic order sequencing deferred until the CEO vote.
3. Validate current build and repository before assigning implementation against any assumed file/module layout.
4. Keep fog-of-war intelligence boundaries and save/load correctness in the architecture and test plans.
5. Ensure later-era starts use historically appropriate nation rosters and locations rather than the six Ancient starter cultures.
6. Maintain single-player, local-save, offline-first assumptions unless approved otherwise.

## Delegation protocol

The CEO may assign any CODE-WO ID independently, or split a package into smaller sub-orders. Example: `Assign CODE-WO-010 to Gemini; CODE-WO-023 to Grok for independent QA`.

Each delegate must:
- Read the current baseline and relevant decision records before changing code.
- State exact scope and files/modules to be changed.
- Avoid touching unrelated work.
- Add or update tests and report exact commands/results.
- Deliver a branch or PR and concise handoff with changed files, risks, limitations, and rollback.
- Never mark a package Integrated until the integration is actually completed and verified.

## Related registers

- Art production register: `work-orders/art/ART-WORK-ORDER-REGISTER.md`
- ART-001 production tracking issue: GitHub Issue #8
