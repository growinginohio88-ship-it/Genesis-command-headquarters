# Honor of Empires (ART-WO-025) — Gemini Research Notes

## 1. Inventory & Reconciliation Summary
- Total rows in `PORTRAIT_INVENTORY.csv`: 107 (96 active forge faces across 6 culture groups x 16 slots, 6 WO-002 generic samples at slot 17 per group, and 5 retained legacy portraits).
- Baseline audit arithmetic: 96 active forge faces + 5 retained legacy portraits = 101 files. The 6 WO-002 cultural portrait options are deterministic 17th-slot generic samples and must not be labeled as named historical likenesses.
- Runtime rules: 3:4 portrait aspect ratio rendered in 48x64 px and 34x45 px frames (`object-fit: cover`, ~34% center focus), with 8 presentation variants derived from `(hash >> 4) % 8`. No code, routing, manifests, or existing files were altered.

## 2. Candidate Roster & Historical Verification
- Total candidate entries analyzed in `GREAT_PERSON_CANDIDATE_ROSTER.csv`: 36 across 18 live roster entries.
- Excluded non-historical/mythic/toponymic entries from historical portrait claims: `Amirani` and `Kura` (`nat_ancient_006`), and `Alulim` and `Enki-Du` (`nat_ancient_019`).
- Flagged semi-historical, hagiographic, or roster-label nuances: `Karikala Chola`, `Thiruvalluvar`, `Lalibela`, `Yekuno Amlak`, `Mahmoud Hessabi`, and `Saladin` (Ayyubid sultan listed under `Arab Caliphate (Rashidun / Abbasid)` in the roster).

## 3. Assignment Matrix & Gender/Role Balance
- Total named historical proposals in `GREAT_PERSON_PORTRAIT_ASSIGNMENT_MATRIX.csv`: 16.
- Male proposals: 13/16 (81.25%), meeting the ~80% male target while including female historical figures (`Fu Hao`, `Marie Curie`, `Maryam Mirzakhani`) and both scholars and religious leaders/clerics.

## 4. D14 Late-Quarry Expansion Research
- Mapped all 8 expansion late-quarry gaps (`sub_saharan`, `south_asian`, `slavic`, `steppe`, `austronesian_pacific`, `first_nations`, `circumpolar`, `andean`) in `D14_LATE_QUARRY_REFERENCE_MATRIX.csv`, referencing `WO-019` improvements (276 images), `D14` staged assets, and the concept board's Andean quarry reference while preserving the atlas fallback.