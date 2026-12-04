# WO-023 / D14 / ENG-027 closure audit

**Branch:** `chatgpt/art-019-020-021c-integration`  
**Source basis:** Muse's D14 Atlas Route Dossier (2026-12-03), WO-023 Reconciliation Matrix (344 rows), current integrated source tree.  
**Scope:** resolve IMP-08 using the supplied manifest; record the actual D14 decision state and runtime recommendation; protect ENG-027 unit identity.

## 1. IMP-08 — resolved from the WO-023 reconciliation matrix

The supplied matrix contains **344 rows**:
- **288** per-culture improvement sprite files across eight legacy culture families (36 per culture).
- **19** atlas sheets.
- **37** culture-free building cards.

The 288 per-culture files divide into **232 active** and **56 dead**. The full matrix classifications are 113 KEEP, 41 OPTIMIZE, 134 REWORK, and 56 ARCHIVE.

The 56 ARCHIVE rows are exactly seven subjects across eight cultures:
- `drone` — 8
- `city_damaged_light` — 8
- `wonder_2` — 8
- `wonder_3` — 8
- `wonder_4` — 8
- `civic_center` — 8
- `support_camp` — 8

The matrix records these as dead, with no runtime resolver key/reference and zero repository references in the audited source commit. This resolves the earlier 40/64/288 ambiguity: the authoritative IMP-08 set is **56 ARCHIVE rows**, not a guessed 40-file set.

**Action taken:** all 56 exact Git blobs were moved from `web/src/assets/map_sprites/cultures/<culture>/` to `honor-of-empires/docs/art-archive/WO-023/cultures/<culture>/`. No bytes were changed and no assets were destroyed. The archived files are outside the web runtime tree. The remaining active art stays in place.

The CSV also flags active art requiring OPTIMIZE/REWORK. Those 175 rows are not part of IMP-08 dead-file cleanup and must remain available to the art/rework pipeline.

## 2. D14 — the decision was never made; this is not a missing specification

Muse's dossier confirms:
- WO-024 v1.0 Final §8.5 approves the default rule: **one master per subject per people; atlas rectangles are re-sliced from those same masters**.
- Appendix C D14 explicitly leaves the retire-vs-retain question OPEN.
- WHAT_NEEDS_DOING §3.6 assigns the decision to the CEO/ChatGPT.
- No D14 call-site specification exists because no route decision was made.

The two options are:
1. **RETIRE:** remove the atlas route in favour of per-people files for all nations.
2. **RETAIN:** keep the atlas route for old-culture nations, with atlas rectangles re-sliced from the same canonical masters.

### Runtime recommendation — RETIRE the atlas route

I recommend **RETIRE** as the target architecture. The game already has two resolver paths: per-culture file routing and atlas-rectangle routing. Keeping both permanently preserves branching, fallback complexity, and the risk that old-culture and new-culture art diverge. One per-people file route gives every nation the same resolver contract and makes future art QA, replacement, and asset validation simpler.

This is a recommendation, **not a CEO decision**. The implementation must be staged:
1. Confirm the CEO's RETIRE decision.
2. Establish/recover one canonical master for each subject × people. The dossier/Foundation Report says no source masters currently exist in the repository; do not pretend the current runtime crops are masters.
3. Generate old-culture per-people outputs from those canonical masters and validate them against the matrix.
4. Switch old-culture runtime resolution to the per-people files; retain atlas sheets as rollback/reference material during acceptance.
5. Only after visual/runtime acceptance, move obsolete atlas sheets out of the runtime tree.

Until the CEO decides, the current atlas route remains intact. No invented D14 renderer call or speculative atlas deletion has been made.

The atlas registry structural test remains useful as an integrity check for the current route, but it is **not** a D14 decision or implementation.

## 3. ENG-027 — distinct unit identities protected

The integrated unit registry has distinct display names for the reported pairs:

| Unit ID | Current display name |
|---|---|
| `dromon` | Greek-Fire Dromon |
| `fireship_dromon` | Greek-Fire Fireship Dromon |
| `railway_gun` | Super-Heavy Railway Gun |
| `railway_siege_gun` | Super-Heavy Railway Siege Gun |

Regression coverage asserts all four IDs exist, preserve these names, and remain unique. No stats, costs, technologies, upgrades, or art were changed.

## 4. Automated verification

Run:

```bash
node --experimental-default-type=module --test tests/art_atlas_eng027_integrity.test.mjs
```

The test validates registered atlas sheets/rectangles, verifies all 56 WO-023 ARCHIVE files are present in the documentation archive and absent from the runtime asset tree, and protects the ENG-027 names.

## Closure status

- **IMP-08:** resolved. 56 manifest-confirmed dead files archived outside the runtime tree; original blobs preserved.
- **D14:** source state corrected. Approved default rule recorded; retire-vs-retain remains a CEO decision. Runtime recommendation is RETIRE, staged as above.
- **ENG-027:** current unit names are distinct and regression-protected.
