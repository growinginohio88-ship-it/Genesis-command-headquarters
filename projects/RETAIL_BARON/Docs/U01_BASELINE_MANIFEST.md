# RB-U01 — Canonical Baseline Manifest

**Established:** 2026-12-20 · **Work order:** RB-U01 (establish the single canonical repository and source baseline)
**Canonical tree:** `~/workspace/retail-baron/unity-build/RetailBaron` — M1's Unity project (Prototype 2.3 line).
**Repository:** this tree was not under version control before U01. It was initialized in place as a git
repository (branch `main`, existing Unity `.gitignore` respected — Library/Temp/Logs/UserSettings/APKs excluded)
and the untouched 2.3 tree was committed as the baseline. No source file was modified by the snapshot.

- **Baseline commit:** `6720416a381fafdcb65f5674872da68d1f469430` — "RB-U01: canonical baseline — Retail Baron Prototype 2.3 (v2.3, code 8, EditMode 92/92 at delivery)" — 3,504 files.
- **Engine:** Unity 6000.3.30f1 (6.3 LTS) + URP.

## Product identity

| Item | Value |
|---|---|
| Product | Retail Baron (Genesis Entertainment) — first Baron-franchise title, Baron Engine |
| Version | 2.3 (`bundleVersion: 2.3`, ProjectSettings) |
| Android version code | 8 (`AndroidBundleVersionCode: 8`) |
| Package | `com.genesisentertainment.retailbaron` |
| Orientation | Portrait only |
| Offline earnings cap | 8 hours (480 min @ 50%) |

## Reference build (Prototype 2.3 delivery, 2026-12-19)

| Item | Value |
|---|---|
| APK | `Retail_Baron_Prototype2_3.apk` (in `~/workspace/retail-baron/unity-build/`, outside this repo) |
| Size | 69.6 MiB |
| SHA-256 | `ebb8e99eea40fbae293b7d3960bc09f764ab759d13be450985f6444acd88e277` |
| Signing | Debug-signed (release keystore is a CEO decision — still open) |
| Shader scan | PASS at delivery (URP Lit/Unlit present; census identical to phone-verified 2.2) |

## Test baseline

| Suite | At 2.3 delivery | Notes |
|---|---|---|
| Unity EditMode | **92/92 passed** | Re-confirmed on this canonical tree by RB-U02 (see charter) |
| Unity PlayMode | **2/2 passed** | Capture/proof tests; require a graphics device (xvfb) in this VM |
| SimTests (`dotnet test`) | Not runnable in this VM | No .NET SDK installed; Unity's bundled dotnet is runtime-only. Unity EditMode is the test route here. |

## Source inventory (baseline commit)

63 C# files, all under `Assets/_Project/`:

| Folder | .cs files |
|---|---|
| Scripts/Store | 14 |
| Scripts/Simulation | 13 |
| Scripts/Editor | 11 |
| Tests/EditMode | 7 |
| Tests/PlayMode | 5 |
| Scripts/UI | 5 |
| Scripts/Feel | 4 |
| Scripts/Data | 2 |
| Scripts/Core | 2 |
| **Total** | **63** |

Save architecture at baseline: `SaveData.CurrentVersion = 3` (migrations exist for v2/v3 only).
Franchise model at baseline: `StoreSimulation.OpenFranchise` (single-store prestige reset) + rival buyouts.
Decor model at baseline: decor → Reputation (`DecorRating` ≤ 15) + queue calming. No collections logic,
no company/branch network, no operating ledger — those arrive via RB-U03–U06 per the consolidation charter.
