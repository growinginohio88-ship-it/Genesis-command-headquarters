# Retail Baron 2.2 — Code work orders
Genesis Entertainment | 2026-12-19 | Open, unassigned
Companion: ART_WORK_ORDERS.md. Refines PROTOTYPE_2_1_INTAKE.md; latest delivered APK is internal prototype 2.1, not beta.

## Engineering rules
Use Unity 6.3 / existing project, sprite stacking, plain C# simulation and data catalogs. Android portrait first; maintain approved UI positions, offline cap and existing save compatibility. Do not rewrite working systems or add forced ads, energy gates or pay-to-win. Advanced options must be optional, concise and understandable. No automatic APK build without CEO authorization; tests are permitted. Keep HQ unrelated projects and CI intact. Branch from verified base, add regression tests and explicit manifests; preserve .meta GUIDs. Deliver code, tests, migration notes, exact changed paths, proof captures where applicable, known gaps and commit ID. Whole APK planning ceiling 95 MB; do not fill space merely to meet a size target.

## RB-C01 — Exact baseline recovery and dual-repo synchronization (P0, first)
Recover missing WO4 or M1's full prepared 2.1 commit/bundle. Check for updated remote before importing; verify archive hashes, path safety, dependency order, deletes, .meta GUIDs, Unity settings, scenes, shaders, atlases and references. Reconcile with current main (retain CI and unrelated files); avoid partial overlays. Import same project content into retail-baron-unity and HQ projects/RETAIL_BARON using verified manifests; use normal fast-forward/PR integration, no force-push. Record exact commit IDs and source/APK provenance, run simulation tests and Unity compile/EditMode/PlayMode when environment supports them. Fix documented build entry point and obsolete licensing workflow; support repeatable build from clean checkout, no secrets in commits or logs.
Acceptance: both source trees agree on canonical project manifest; no missing WO4 scripts; tests/results recorded honestly; no new APK without authorization. Do not claim success before byte verification.
Dependency: missing WO4 or complete prepared commit; existing delivery untouched.

## RB-C02 — Rendering, camera and mobile scene integrity (P0/P1)
Audit world vs UI render sorting, safe areas, event/touch routing, and stacked sprite draw ordering. Correct UI occlusion, clipped front walls and exterior framing; tune initial camera to occupied floor and clamp pan/zoom; maintain reset gesture. Integrate A02/A03/A06 assets through existing catalogs, use shared placement geometry and anchors. Maintain grid validity, checkout standing cells, pathing and touch classification. Pool visual objects, profile renderer counts/draw calls, atlas usage and allocations; prefer material reuse. Add screenshot regressions at standard and tall phone aspect ratios.
Acceptance: HUD/picker never hidden by world sprites; valid touch gestures work; no pink materials or pathing regressions; existing proof scenes pass; no relocation without approval.
Dependency: C01, A01; coordinate asset dimensions with A02/A03/A06.

## RB-C03 — Simple UI and first-run onboarding (P1)
Keep Build / Restock / Upgrades / Expand / More in existing order and locations. Replace letter icons with A05 pictograms and retain labels. Organize More under Store, Business, Empire, Settings (proposal; no relocation of existing controls without CEO approval). Add optional ? help, pencil edit and confirmations for destructive actions. First-time checklist: place fixture → choose goods → restock → open → first sale. Suppress impossible goals and misleading advice before opening. Maintain sandbox choice, Quick Layout and migrated saves. Show cost, availability, reason and effect on cards; keep primary tasks within two taps where feasible and advanced details expandable.
Acceptance: first store opens without adult help in a supervised usability test; old saves skip setup correctly; no clipping at 16:9/19.5:9/20:9; readable status with color-independent cues and ~48dp touch targets. Record real user test outcomes rather than assuming ease.
Dependency: C01/C02, A05.

## RB-C04 — Living characters, animation and game feel (P1)
Integrate A04 heading sprites, articulated rigs, correct pivots and animation states; retain BaronRegistry exactly-one active character invariant. Add true rear/side transitions, foot-plant and prop attachment; match sim events to scan/carry/stock/pick/wait/celebrate and distinct wave/hat-tip. Correct scale and contact shadows; avoid allocation churn. Coordinate A07 sale, restock, placement, promotion and rank effects, sound toggles and reduced motion; animations never block inputs. Verify cars arrive, park and depart consistently with customer events and full-lot behavior, in coordination with C06.
Acceptance: eight-direction and walk-strip captures plus PlayMode state/registry tests; no duplicated Baron, floating feet, visible sliding or uncontrolled effects; profile on mid-range Android.
Dependency: C01/C02, A04/A07.

## RB-C05 — Retail management and economy depth (P1)
Preserve fixture-first loop and seven departments, eight fixture types, 23 products. Add clear simple/advanced pricing with cost, profit and demand signals; supplier options (cost, reliability/delivery tradeoff), stock ordering and auto-restock policies, inventory visibility, staff roles and sensible wage/automation rules, reputation drivers and category demand. Defaults should let a young player operate profitably without configuring advanced settings. Provide optional business dashboard: sales, costs, net profit, shortage and actionable reason. Use deterministic seeded simulation and currency-safe transactions; no double-charges or negative stock; explain every effect in plain language. Rebalance opening and existing 26-goal chain so new departments matter. Extend save schema/migrations and offline simulation without breaking existing 8-hour/50% rule.
Acceptance: tests show prices, supplier choices and staffing affect outcomes; no softlock, exploit, unbounded compounding or broken migrations; compare casual vs active pacing and document balance. No new art/content IDs without catalog coordination.
Dependency: C01/C03, A03/A05.

## RB-C06 — Multi-store empire, competitors and rankings (P1)
Separate individual store state from company state; keep persistent owned locations and allow switching/manage remotely. Add deterministic AI competitors with costs, sales, growth, decline and acquisitions; ranks should respond to real simulated outcomes rather than arbitrary numbers. Expansion choices: grow existing store or open another; show costs/benefits, construction progress and visible tier changes. Build an understandable company dashboard, store summaries and rankings; keep casual automation available. Define offscreen simulation budgets and save migration; retain old rival buyouts through compatibility layer. No online dependency for local AI ranking.
Acceptance: rival rank changes reproducibly, stores persist independently, acquisitions do not duplicate income, growth/decline possible, player can reach megastore through meaningful decisions; prove save roundtrip and offline reconciliation.
Dependency: C05, A06/A05; CEO approval of any new navigation layout.

## RB-C07 — Long-term enjoyment, rewards and pacing (P1)
Build optional goals/challenges, achievements, cosmetic collections with transparent unlock conditions, visible rank rewards and useful milestones; maintain freedom to sandbox. Avoid mandatory timers/energy, random paid power or nagging. Integrate Baron quips with cooldowns, reward panels and decoration/appearance customization without affecting core balance unless explicitly approved. Rework 26-goal chain for first session, midgame and long-term growth; test multiple economic strategies and recovery from bad choices. Expose what is next without cluttering HUD. Reward events consume A07 art and audio.
Acceptance: meaningful choices early, midgame and at franchise scale; no dead-end goals, duplicate payouts or endless repetitive tapping; document test sessions and pacing metrics; no new monetization commitments.
Dependency: C03/C05/C06, A07.

## RB-C08 — Baron Engine separation (P2)
Extract reusable contracts incrementally: clock/RNG, economy ledger and catalog, grid/pathing, personnel, progression, persistence, UI primitives and event feedback; avoid copying shared source between titles. Keep retail-specific queues, naming, content and visuals outside shared modules where practical. Define stable IDs, save migrations, optional feature switches and test contracts. Use a tiny second configuration as a proof of reuse, not a new game project. Refactor without changing proven balance.
Acceptance: existing tests preserved, separate content configuration runs core loop without retail-only hardcoding, migration works, no duplication or needless abstractions.
Dependency: C01; coordinate C05/C06 interfaces early, finalize after their integration.

## RB-C09 — Integrated QA and beta candidate gate (P0 final)
After integration: run full regression suites (2.1 reported 83 EditMode/4 PlayMode; rerun and record actual counts), clean Unity import/compile, migration from previous saves, fresh install and update path, force-close during offline receipt, setup, placement, touch, long session, high-tier rush and multi-store/offline stress. Verify 16:9, 19.5:9, 20:9 portrait, actual safe areas, legibility, accessibility, audio/haptics, performance target stable 30+ FPS on named mid-range device, memory/thermal use and size under 95 MB. Collect actual in-engine before/after proof and record defects. Authorized internal APK only after explicit build approval; release signing and Play publication are separate decisions.
Acceptance: no P0 defects, documented device verification and reproducible commit/manifest, CEO approves beta. Until then pre-beta/internal prototype only.
Dependency: C01–C08 as applicable and integrated A01–A07.

## Execution sequence
C01 first, with A01 mockup in parallel. After source recovery: C02/C03 and A02–A05; C04 integrates animation; C05 before C06/C07; A06/A07 follow agreed event/data contracts. C08 in small safe increments. C09 is the final gate. All packages are unassigned; CEO chooses who handles each. No build or merge of incomplete source authorized by this document.
