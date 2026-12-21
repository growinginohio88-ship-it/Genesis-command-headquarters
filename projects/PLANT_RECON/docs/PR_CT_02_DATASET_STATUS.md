# PR-CT-02 — North American offline catalog and source-backed content

**Status:** PARTIAL — reproducible WCVP/FNA inventory produced and accepted WCVP synonym aliases indexed; full product roster and profile-content acceptance remain open.  
**Snapshot:** WCVP v16 (4 June 2026) and FNA checklist snapshot 2026-12-19; generated 2026-12-21.  
**Controlling scope:** `PR_NORTH_AMERICA_SCOPE_REV7.md`.

## Measured inventory

- **61,502** unique accepted vascular-plant species in the current WCVP working inventory (330 families, 5,206 genera).
- Region counts are **non-additive** because a species can occur in multiple regions: Hawaii 2,547; Subarctic America 2,054; Western Canada 3,743; Eastern Canada 3,427; Northwestern U.S.A. 6,684; North-Central U.S.A. 5,226; Northeastern U.S.A. 5,094; Southwestern U.S.A. 10,049; South-Central U.S.A. 7,224; Southeastern U.S.A. 7,808; Mexico 25,995; Central America 20,039; Caribbean 14,102.
- WCVP native flags: 57,177; introduced flags: 6,521; 2,196 records have both flags. These flags are not mutually exclusive.
- Flora of North America cross-check: 24,092 checklist records (18,493 species, 3,701 varieties, 1,889 subspecies and 9 nothovarieties). A literal genus + specific-epithet comparison finds 16,356 exact matches and 2,137 species binomials without an exact WCVP match. The unmatched names are a taxonomy-review queue, not automatically missing species.
- WCVP unresolved distribution export: 7,979 rows / 7,976 unique names. These are unresolved source-distribution records, not additional accepted species.
- WCVP synonym export: 338,135 rows / 328,026 unique alias strings. Synonyms are search/reconciliation evidence, not extra species in the denominator.
- The WCVP input records all remain `not_validated` for recognition and `production_approved=no`. **Recognition-ready taxa from this inventory: 0.** The alias builder now derives the accepted-species scope directly from `wcvp_distribution.csv`: WGSRPD regions 70–81 plus Hawaii's HAW area code, native and introduced records retained, extinct/doubtful records excluded. It verifies the sorted accepted `plant_name_id` set against the manifest SHA-256. This prevents global-only accepted names (including supplemental *Taraxacum officinale*) from receiving aliases in the North American index.

## Bundled database audit

The expanded WCVP-synonym database is approximately 124 MB in SQLite form. The locally regenerated snapshot reports `integrity_check=ok` and zero foreign-key violations; CI rebuilds it from the pinned Kew archive and verifies the embedded database checksum in the release APK.

The 61,506 app species count is now reconciled by scope: 61,502 exact WCVP vascular-species binomial matches plus four supplemental records outside that WCVP inventory:
- *Polytrichum commune* — moss/bryophyte; draft-unsourced.
- *Taraxacum officinale* — vascular plant; draft-unsourced and absent from this WCVP geofence snapshot.
- *Amanita phalloides* — mushroom/fungus; source-cited but unreviewed, with a documented-hazard row.
- *Flavoparmelia caperata* — lichen/fungus; draft-unsourced and safety not assessed.

Other current database facts:
- All 61,506 species are labelled `encyclopedia_only`; recognition-ready species remain zero.
- 61,499 species are `source_cited_unreviewed`; 7 are `draft_unsourced`.
- The app database now contains **304,622 synonym rows**: 304,619 new WCVP aliases plus the three curated aliases already present. The WCVP v16 index includes 305,836 source rows (305,142 Synonym and 694 Orthographic), deduplicated to 304,621 accepted-taxon/alias pairs. Two pairs already existed in the curated DB.
- Accepted subspecies and varieties roll up to their accepted species, so legacy names open the species-level profile. **853 alias strings map to more than one accepted taxon**; all candidates are retained rather than silently choosing one.
- Invalid (14,321), Illegitimate (17,492) and Misapplied (486) WCVP names are excluded from search to avoid false accepted-name matches. The WCVP index is search evidence, not extra species in the denominator.
- CI downloads the pinned official WCVP v16 archive from Kew and regenerates the index; the expanded database is generated in the build workspace rather than committed as a Git blob. The APK build uses normal asset compression and retains the 100 MB release ceiling.
- The database contains 61,511 profile-text rows; 7 have no source IDs. It has 14 source rows.
- There are 13 safety rows (5 documented hazards and 8 explicitly not assessed); absence of a safety row must also be treated as not assessed.
- There are **zero reference-image rows** in the bundled database. The app is currently a text/catalog preview, not a photo-rich field guide.

The four-record count difference was a scope difference, not four unexplained missing records. The four supplemental entries are still unreviewed/draft and do not establish complete bryophyte, fungal or lichen coverage.

## Reproducible artifacts

- `PR_CT_02_North_American_Coverage_Manifest_2026-12-19.json` — source hashes, region/group counts, denominator, licensing and explicit gaps.
- `tools/pr_ct02_build_coverage_manifest.py` — stdlib-only manifest and unresolved-queue builder.
- `tools/test_pr_ct02_coverage_manifest.py` — synthetic regression tests for denominator, non-additive region counts, crosswalk counts, duplicate-ID rejection and SQLite audit behavior.
- `tools/audit_content_db.py` — read-only SQLite integrity, foreign-key, profile, synonym, safety and image coverage audit; CI runs it against the regenerated debug database.
- `tools/build_wcvp_synonym_index.py` and `tools/test_wcvp_synonym_index.py` — deterministic WCVP v16 alias-index builder and regression tests; CI derives the regional accepted-species set from the official distribution table, checks its manifest hash, and excludes global-only taxa.
- `tools/test_wcvp_synonym_search.py` — offline exact, prefix and curated-synonym lookup smoke test against the full database.
- `tools/audit_release_apk.py` — extracts the release APK's DB, verifies the embedded SHA-256 against db.properties, compares audited counts to the manifest and rejects research-model assets.
- `docs/PR_CT_02_SOURCE_GAP_REGISTER.md` — source candidates and licensing caveats for VASCAN, USDA PLANTS, GRIN Taxonomy, bryophytes, lichens, fungi, Mexico/Central America and U.S. territories.
- `PR_CT_02_Unresolved_Crosswalk_Queue_2026-12-19.csv` — 10,116 row-level items (7,979 WCVP unresolved distribution rows + 2,137 FNA no-exact-match names), retained in the private `Plant Recon - Private Photo Store/inventory_wcvp` evidence folder. Size: 1,895,674 bytes. SHA-256: `121a65caba208cd372d1ffdf0bb9d86e74753e427a628625777a21603afc8bcd`.
- The versioned manifest also contains the bundled SQLite audit, exact WCVP overlap and four supplemental DB records.

Regeneration command (run from `projects/PLANT_RECON` after placing the private source exports in a local working folder):

```bash
python3 -I tools/pr_ct02_build_coverage_manifest.py \
  --wcvp /path/to/wcvp_vascular_inventory.csv \
  --fna /path/to/fna_reference_checklist.csv \
  --unresolved /path/to/wcvp_unresolved_distribution.csv \
  --synonyms /path/to/wcvp_synonyms.csv \
  --out docs/PR_CT_02_North_American_Coverage_Manifest_2026-12-19.json \
  --unresolved-out /path/to/private/PR_CT_02_Unresolved_Crosswalk_Queue_2026-12-19.csv \
  --database /path/to/plant_recon_content.db
```

## Licensing and data boundaries

- WCVP v16 checklist and synonym data: CC BY 3.0; attribution required. Citation: Govaerts (ed.), 2026, DOI 10.34885/egs6-cp24.
- Flora of North America checklist data: CC BY 4.0; attribution required.
- These checklist licenses do **not** grant rights to photographs, model pretraining data, model weights or independently derived metadata.
- No source photos, private review photos or frozen test images are committed to this public repository.

WGSRPD region mapping reference: https://raw.githubusercontent.com/tdwg/wgsrpd/master/109-488-1-ED/2nd%20Edition/TDWG_geo2.pdf

## Remaining acceptance blockers

1. VASCAN and other Canada-specific accepted-name/distribution reconciliation.
2. Mexico, Central America and Caribbean regional checklists and authority crosswalks beyond the current WCVP snapshot.
3. Separate versioned inventories for bryophytes, fungi/mushrooms and lichens.
4. Explicit cultivated/garden/crop inclusion and synonym policy.
5. A complete per-group/per-region denominator with every in-scope taxon represented by an accepted catalog entry or a documented unresolved record.
6. Obtain qualified review for the four supplemental entries. Their count and names are reconciled, but their source/review/safety status is not yet complete.
7. Verify every published profile fact and source; do not add unsupported safety or care assertions.
8. Add accepted-name alias crosswalks for non-WCVP supplemental groups (bryophytes, fungi and lichens); the WCVP vascular-species synonym index is now implemented.
9. Add source-backed reference imagery only after photo-rights review; current DB has zero reference-image rows.
10. Expand safety coverage and source-backed profile facts; the current database has only 13 safety rows and 7 source-less profile-text rows.
11. Run and pass database integrity, checksum, foreign-key, offline exact-name, synonym and descriptive-search regression tests on the current integration candidate.

**Conclusion:** This closes the reproducible WCVP/FNA snapshot accounting task, not PR-CT-02 product acceptance. The old 100-species tranche and the 61,506 app record count are not substitutes for the full North American scope.