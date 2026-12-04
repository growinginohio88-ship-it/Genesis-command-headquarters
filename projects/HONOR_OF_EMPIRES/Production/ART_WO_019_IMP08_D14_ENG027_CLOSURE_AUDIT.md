# ART-WO-019 follow-up closure audit — IMP-08, D14, ENG-027

**Branch:** `chatgpt/close-art-audit-gaps`  
**Base:** `7216d9f5444be536d3444fbf79c33e075fb16c4e`  
**Purpose:** reconcile the three outstanding art-integration notes without inventing missing source requirements or deleting unverified assets.

## 1. IMP-08 — dead-art inventory discrepancy

**Finding: the historical 40/64/288 figures compare different inventory populations and must not be treated as one count.**

Verified against the integrated branch:

- The WO-019 delivery is 276 runtime WebPs: six foundational peoples × 46 assets.
- The legacy culture sprite library contains 544 runtime WebPs: eight regional families × 68 assets.
- The combined culture sprite tree therefore contains 820 WebPs.
- The shared atlas set contains 17 WebP sheets, separate from the per-culture sprite files.
- The WO-019 handoff identifies seven excluded/dead-decision matrix rows: `drone`, `city_damaged_light`, `wonder_2`, `wonder_3`, `wonder_4`, `civic_center`, and `support_camp`. The six `wonder_1` entries were placeholders, while the 24 named wonder assets were delivered separately.

The old “40 dead files out of 288” statement refers to a source/master inventory that is not present in the repository as a complete 288-row manifest. The “64” figure in the master registry refers to a different runtime inventory and is not a valid denominator for that source package.

**Disposition:** the discrepancy is corrected in this audit; no runtime files are deleted. The seven excluded subjects remain excluded from the WO-019 runtime delivery until a complete source manifest and explicit usage mapping prove which individual files are truly dead. This avoids deleting valid legacy art or mistaking atlas-contained imagery for unused files.

## 2. D14 — atlas call

The accessible ENG-001–ENG-012 engineering work-order file and the forwarded WO-019/020/021c handoff do not contain the D14 specification itself. They identify only “D14 atlas call” as outstanding; they do not identify the expected call site, atlas key, trigger, rendering mode, or acceptance behavior.

**Safe work completed:** added a regression guard that checks every registered atlas sheet exists and every registered sprite rectangle is structurally valid. This protects the current atlas registry from missing sheets and malformed rectangles.

**Still not safely inferable:** the specific D14 call. The generic integrity guard is not represented as a substitute for the missing D14 product requirement. The exact D14 handoff/specification is still needed before a new renderer call can be added without inventing behavior.

## 3. ENG-027 — duplicate unit display names

The current integrated unit registry already has distinct names for both reported pairs:

| Unit ID | Current display name |
|---|---|
| `dromon` | Greek-Fire Dromon |
| `fireship_dromon` | Greek-Fire Fireship Dromon |
| `railway_gun` | Super-Heavy Railway Gun |
| `railway_siege_gun` | Super-Heavy Railway Siege Gun |

The names align with the distinct roles described in the unit definitions. No unit IDs, stats, costs, technologies, upgrade paths, or artwork were changed.

**Safe work completed:** added a regression test that asserts all four definitions exist, retain their current intended names, and remain unique. This closes the reported duplicate-name collision on the current branch and prevents regression.

## Verification

Run:

```bash
node --experimental-default-type=module --test tests/art_atlas_eng027_integrity.test.mjs
```

The test checks the current atlas registry and the four ENG-027 unit names. Full reliability and build workflows should also run on this branch before merge.

## Closure status

- **IMP-08:** inventory discrepancy reconciled; no destructive cleanup performed. Exact 288-file source/master manifest remains absent, so per-file deletion is intentionally not authorized.
- **D14:** atlas-integrity regression guard added; specific D14 call remains blocked by missing authoritative specification.
- **ENG-027:** duplicate names verified already corrected in current data; regression protection added.

This audit distinguishes verified fixes from missing source requirements. It does not claim the unprovided D14 call or the unprovided 288-file source inventory has been reconstructed.
