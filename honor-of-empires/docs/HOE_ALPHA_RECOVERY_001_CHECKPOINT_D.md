# HOE-ALPHA-RECOVERY-001 — checkpoint D
Base: 70bb317f87a26b569c3fd0985655987f02e8c4f2.

The BC-06 command-screen prototype is hard-coded to isolated lab forces and reset/disengage behavior. Port its presentation into the existing shared live command deck rather than mounting the lab controller. Live field decks now have separate tactics, plan, command, log and advance buttons, original command icons, standing orders, unit readiness and last-round casualties. Naval excludes land plans. Existing genuine battle snapshots and state-based replays remain. Plan/tactic mutations verify current engagement membership inside the transaction. Browser acceptance script adapted to the distinct plan drawer.

This is a partial source-level port, not final visual approval. JavaScript parsing of transformed module bodies passed; no actual module import, browser, CI or gameplay run was executed. CSS rendering and clipping require real browser/device checks. Full Grok visual comparison, independent withdrawal, unified combat scheduling, overlapping operations, save compatibility and all-era controls remain open. No PR, merge, APK or release.
