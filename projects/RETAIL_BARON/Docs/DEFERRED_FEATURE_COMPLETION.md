# Retail Baron deferred feature completion

CEO authorization: 2026-12-20, “Fix any unfinished features” and “Also build all deferred roadmap features”.
Baseline: Muse Unified 2.5, commit 18da559ea2914da19aa6351eeb86e4a2302547b8.

The supplied APK remains the unmodified 2.5 candidate. New work is isolated on
`codex/retail-unfinished-features`. No feature is accepted solely because its API exists.
Each needs a player control, persistence, relevant regression coverage, and a Unity check.

Implementation is now complete in source; see RETAIL_BARON_2_6_REVIEW.md for verification and release limits. Checkmarks describe implementation, not Unity acceptance.

## Scope

- [x] Timed acquisition auctions and regional company standings
- [x] Visit owned branches and edit their physical layouts
- [x] Full branch fixture and product selection
- [x] Multiple physical tills with saved, validated positions
- [x] Frozen Foods department and additional catalog goods with real art
- [x] Persisted company milestones, titles, and one-time rewards
- [x] Staff duty switches and dismissal, per-member presentation
- [x] Company-wide staff management and branch guards
- [x] Guard catch experience
- [x] Offline bills and staff-aware service estimate
- [x] Product price overrides with demand consequences
- [x] Rival ambience audio routed while visiting
- [x] Distinct floor tile art for ranks 6–8
- [x] Ceremonial and Winter Baron outfits

## Defects found during review

- Shift profit deducted both purchases and the cost of the same stock sold.
- Save/reload discarded unpaid customer baskets without restoring their goods.
- Catching a thief after a refill discarded recovered goods when the shelf was full.
- Warehouse ordering omitted goods stocked only at branches.
- The pacing bot never ticked the branches it opened.
- The plain .NET test project included tests referencing UnityEngine and StoreView.
- The final Unity XML reports, shader scan and proof frames named in the handoff
  were not included in the delivered bundle. Earlier one-test XML files are present.

## Verification

Baseline bundle verification passed. APK ZIP CRC passed; APK hash matches the
handoff exactly; ARM64 only, source version 2.5/code 10, min SDK 25, target SDK 36.
The engine-free simulation compiles using the local .NET compiler. Targeted actual
C# checks reproduced the first three defects and passed after the initial fixes.
Unity and Android tools are not installed in this workspace; no new APK or device
verification has been claimed.
