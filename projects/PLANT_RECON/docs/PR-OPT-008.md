# PR-OPT-008 — Encyclopedia, reference photos and database efficiency

**Work order:** PR-PROD-005 / PR-OPT-008  
**Status:** Catalog storage reduced. All 61,506 species retained. Reference photographs and unreviewed hazard-overlay rows were not promoted. Not release approved.  
**Branch:** `plant-recon/pr-opt-008-catalog`  
**Release eligibility:** Not eligible. `license_reviewed` remains false.

## Baseline

The complete encyclopedia is the debug catalog. The main assets database remains the 13-species sample.

| Measurement | Before |
|---|---:|
| Complete catalog bytes | 60,395,520 |
| Complete catalog SHA-256 | `76b93e18c0323edc33bb0963fa333bfa1c95eab8e834631d880e2d8c5989ce1b` |
| Species | 61,506 |
| Taxa | 67,049 |
| Name rows | 90,912 |
| Safety rows | 13 |
| Reference-image rows | 0 |
| zlib-9 bytes | 15,649,634 |

Species coverage is encyclopedia coverage. Every taxon is `encyclopedia_only`. That is not recognition coverage.

The catalog contains 2 fungal species: *Amanita phalloides* and *Flavoparmelia caperata*. Dangerous recognition taxa such as *Lepiota subincarnata* remain absent from the encyclopedia.

## Storage changes

The shipping catalog keeps schema v1 queries. Physical layout changed:

- FTS4 now uses external content over `taxon_name`, so names are not stored twice.
- `profile_text`, `trait`, `distribution` and `taxon_category` are `WITHOUT ROWID`.
- Page size is 8,192 bytes.

Logical rows, taxon ids, names, profile text, source citations and the existing 13 safety rows are unchanged. Search result sets for the measured queries matched the baseline.

| Measurement | Before | After |
|---|---:|---:|
| Bytes | 60,395,520 | 51,191,808 |
| Bytes saved | — | 9,203,712 |
| zlib-9 bytes | 15,649,634 | 12,255,206 |
| Species | 61,506 | 61,506 |
| Integrity check | ok | ok |
| Foreign-key violations | 0 | 0 |

Shipped debug catalog SHA-256: `21eedaeabd1079000304eca4ee447c2d06b5cf450a06d621e8f0622c1b306b7b`  
Data version: `2026.12.na-wcvp1-opt008`

Workstation SQLite timings, not Android measurements:

| Query | Before ms | After ms |
|---|---:|---:|
| Exact common name `red maple` | 32.87 | 19.306 |
| FTS `maple*` | 0.231 | 0.177 |
| Profile `acer_rubrum` | 0.078 | 0.160 |
| North America species count | 130.346 | 81.808 |

Page-size and layout experiments are in `docs/pr-opt-008-evidence/storage_comparison.json`. VACUUM alone did not produce a comparable saving.

## Alias storage investigation

The WCVP synonym CSV contains 338,135 rows and 20,875,483 bytes. Inserting 304,619 mapped synonyms into the optimized catalog increased the database from 51,191,808 bytes to 105,463,808 bytes. That synonym set was not shipped. The encyclopedia still contains the 3 synonym rows already present.

## Hazard overlay

The overlay was applied to a copy of the optimized catalog. The shipping catalog was not replaced with that copy.

| Measurement | Shipping catalog | Research overlay copy |
|---|---:|---:|
| Safety rows | 13 | 45 |
| Hazard taxa added | 0 | 32 |
| Expert approvals added | 0 | 0 |
| Species | 61,506 | 61,506 |
| `shipping_approved` | — | false |

Resolved through verified taxonomy: `Atropa belladonna` → `Atropa bella-donna`.

Still unmatched because the accepted taxon is absent from the encyclopedia:

- Toxicodendron rydbergii
- Galerina
- Lepiota
- Gyromitra
- Chlorophyllum molybdites
- Omphalotus

*Toxicodendron rydbergii* was not mapped onto another Toxicodendron species.

Release packaging now copies the complete shipping catalog into the release asset set and still excludes research model directories. Unreviewed overlay rows are not in that catalog.

## Taxonomic review

The private WCVP unresolved crosswalk contains 10,116 open rows. 7,979 have no resolved accepted nonhybrid species. 2,137 have no exact genus and specific-epithet match in this WCVP snapshot. None of those rows were auto-resolved or added to the encyclopedia. See `docs/pr-opt-008-evidence/taxonomy_review.json`.

## Reference photographs

The private photo store was audited in place. Photographs were not copied into the repository. Evidence: `docs/pr-opt-008-evidence/photo_coverage.json`.

| Measurement | Count |
|---|---:|
| Manifest files | 45 |
| Manifest rows | 30,719 |
| Duplicate SHA-256 rows skipped | 2,648 |
| Unique candidates with an original file | 28,071 |
| Checksum-verified candidates | 7,698 |
| Checksum mismatches | 20,373 |
| Taxa with verified candidates | 268 |
| Specialist-queue verified candidates | 268 |
| General-review pending | 7,430 |
| General-review approved | 0 |
| Review decisions file present | no |

All 20,373 mismatches were rehashed and remained mismatches. Each mismatched file still had a JPEG signature. Commons, commons2, commons4 and the first GBIF run matched their recorded checksums. Later GBIF shards accounted for the mismatches. No CC0 file passed checksum verification.

Verified-file licenses: CC-BY-4.0 5,517; CC-BY-2.0 1,947; public-domain 234. Verified file sizes ranged from 16,714 to 12,580,616 bytes, median 1,823,347 bytes.

No reference photographs were written into the repository or the shipping catalog. `reference_image` remains empty. No photograph was approved for production.

## Tests executed

- `tools/test_optimize_catalog_db.py`
- `tools/test_build_na_encyclopedia.py`
- `data/tests/test_apply_catalog_hazards.py`
- Optimized catalog integrity, species count, checksum and FTS lookup

Android packaging was not assembled on this workstation because the Android SDK and JDK are unavailable.

## Remaining defects and dependencies

- Unreviewed hazard-overlay rows remain research-only.
- Six hazard registry names remain absent from the encyclopedia.
- The unresolved WCVP crosswalk remains open.
- 20,373 private candidate photographs failed checksum verification and cannot be used.
- Reference photographs remain unapproved and unshipped.
- Full WCVP synonym coverage was not added because it more than doubled catalog size.
- Rights remain uncleared. `license_reviewed` remains false.
- GitHub pull request not opened: this workstation is not authenticated to GitHub.
- Physical Android search timing and installed footprint were not measured.

## Release eligibility

Not eligible for closed testing or publication. The optimized encyclopedia retains all 61,506 species and is smaller, but safety review, photograph approval, rights clearance and integrated Android testing remain open.
