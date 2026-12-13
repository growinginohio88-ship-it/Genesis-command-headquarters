# Retail Baron — production readiness review (2026-12-10)

Base: 956a0424154fbf0b58bc413fcf942ebe8126fc52. Unity is the working source; v5.2 browser prototype and Drive art are references.

## Changes
- Offline receipts now show already-banked earnings; autosaves no longer discard unclaimed earnings and later inventory changes cannot affect the credited trip. Repeated resume notifications cannot reuse a pause timestamp.
- Save service validates JSON and keeps a previous-generation recovery copy; reset removes all save generations.
- Save restore tolerates missing arrays, bounds shelf count to tier capacity, clamps reputation/settings and known rival levels, ignores unknown rivals.
- Manual scan rejects customers outside the queue. Invalid offline durations are handled.
- Welcome Back displays rival-only income even without a cashier.
- Emergency restock offers one free supplier sample only when all shelves are empty, no customers remain, no rival income exists, and the player cannot afford one unit. Prevents an irreversible early-game softlock without providing spendable cash or bulk freebies. Offline automation cannot create earnings from completely unaffordable empty stock.
- Six simulation regression tests added. Existing pacing values, controls, approved art, and franchise progression retained.

## Release blockers (not verified or changed)
- Repository lacks ProjectSettings and a checked-in scene; README requires Unity project setup and editor scene generation. Establish a reproducible Android build and record project settings before release.
- Runtime art is incomplete: Git tree has no whole shopper models, rival GLBs, audio clips or dedicated VFX assets; current code explicitly uses greyboxes and synthesized sound. Drive art exists but isn't automatically wired by being stored there. Assemble/import the missing models and real audio, verify licenses, then auto-fill catalog.
- Handoff describes Capacitor/WebView while active source is Unity; use Unity device profiling and Android build pipeline, not the old web benchmark as release evidence.
- Profile on a midrange Android phone at Tier 5 rush, verify frame rate, memory, draw calls and touch layout. Verify backup recovery, force-stop after offline receipt, pause/resume, franchise and full pacing; run EditMode tests in Unity.
- No APK, Unity compile, device test, or full Drive asset audit was performed in this review. No claim of release readiness.

## Product direction
Keep the fast manual-to-automated loop, retain prototype pacing for now. Prioritize visible upgrade impact, clear next goals, fair recovery from low cash (single emergency sample added), and meaningful town progression. Validate actual player retention before monetization or new features. No unapproved economy rebalance.
