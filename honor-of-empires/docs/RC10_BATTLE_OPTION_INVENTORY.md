# RC-10 battle option inventory and verification
Baseline: integration commit 97fe6fc171289f1067162ae0adc76cb22e297b66.

| Domain | Prior option | RC10 route |
|---|---|---|
| Land / trench | Formation (era and force gated) | FORMATION popup; exact current/locked/effects, actual next-order field redraw |
| Land / trench | Tactical plan | TACTICS popup, tech/cost/effects; no phase advance |
| Land / naval / trench | Direct, delegate, observe, withdraw | COMMAND popup, safe route with forecast; successful order retracts |
| Land / naval / trench | Manage army dossier | COMMAND → MANAGE, battle-local officers/candidates, reinforcement/recruitment, upgrades/rearm and legal engagement reinforcement; no campaign sheet |
| Land / naval / trench | Force roster / log / replay / symbols | FORCES, LOG and existing field controls; recorded replay retains all forces |
| Naval | Fleet formations | FLEET FORMATION, real naval positions; no land plans |
| Air | Superiority, CAS, bombing | AIR MISSIONS; same report, next mission shown separately; historical sortie unchanged |
| Orbital | Three galactic doctrines | FLEET DOCTRINE; actual influence cost and lock reason; historical exchange unchanged |
| Siege | Walls/hunger plan, sites/works/answers, relief, storm, undo, diary | Existing siege card, auto-retract on accepted action, outside dismiss consumes first tap |
| Siege | Camp management, formation, tactical plan, withdrawal | CAMP → MANAGE inline; standing formation preview in scene, no separate army page |
| All | Next phase/turn and close | Existing explicit controls; outside press while options open dismisses only |

Design decisions: side-mounted small popovers, keep historical data distinct from planning, show selected force alone when multiple own armies are present (opponent full, full force totals remain in sidebars); a successful withdrawal that changes membership rebuilds the same combat screen or ends it when the actual battle ends. Existing rules disallow splitting/disbanding an active combat formation. Preserve explicit siege NEXT TURN as distinct from NEXT PHASE. No APK/AAB.

Verification: tests/rc10_same_screen_battle.test.mjs covers real engine across all supported era/domain combinations, manual order precedence, state invariants, phase advancement and actual save restore. tests/battle_lab_browser.mjs covers real production renderer, outside/cancel, same DOM identity, geometry, multiple changes, phase invariants and domain/recording evidence. RC09 media workflow runs these without Android packaging. Matched frame timing and screenshots are scripted against the exact pre-RC10 integration baseline (three repetitions across land, trench, naval, air and orbital). Full runtime results and actual device visual review still required before closeout.
