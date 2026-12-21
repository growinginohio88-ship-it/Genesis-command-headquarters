# GF-003 handoff — full corpus blocked; limited research authorized

Do not train on the full pending corpus. See Rev 2 below for the separately accepted research-only tranche.

## Reproducible pipeline
Use Python 3.12 and Pillow 11.3.0. All commands below are run from the project root. Restore source artifacts using their exact run/artifact IDs in GF-002_DATASET_CARD.md.
1. Recover original source photos and manifests, plus pilot exclusion artifact and tranche plan. Validate archive and individual file SHA-256s. Preserve original folder structure under corpus/initial, corpus/expanded, corpus/objects.
2. Run tools/gf002_combine_review.py --root corpus --pilot pilot_exclusions.csv --plan first_tranche_plan.csv --out combined. Review report.json, quarantine.csv and coverage.csv. Recover additional examples for deficits rather than padding with duplicates.
3. Run tools/gf002_taxonomy_draft.py crosswalk_review.csv --out taxonomy. Reconcile all species and aliases, hierarchy, authority identifiers and source records. Resolve the two pending synonym decisions without silently changing taxonomic concepts; review and freeze canonical IDs.
4. Run tools/gf002_review_packet.py --root corpus --index combined/combined_pending.csv --out packet. Qualified reviewers inspect original bytes and independently verify source/rights, canonical label and specimen/organ/quality metadata. Record actual decisions in packet/review_decisions.csv. No bulk approval from community ID or automated checks.
5. Run tools/gf002_apply_review.py --root corpus --index combined/combined_pending.csv --decisions packet/review_decisions.csv --out reviewed. This preserves source evidence and writes approved.csv only when explicit approvals actually exist.
6. Run tools/gf002_export_training.py --taxonomy taxonomy/taxa.csv --manifest reviewed/approved.csv --excluded pilot_exclusions.csv --exclusion-report pilot-audit-report.json --tranche reviewed-tranche.txt --out handoff. Require all gates and verify SHA256SUMS before training. Final independent test and negative cases must remain untouched by model fitting; lock their immutable manifests in approved storage.
7. Verify GF-003 loader on the actual handoff using train_botanical_models.read_manifest before any model fit. Train gate and species heads only under GF-003 authorization. Do not ship raw photos or experimental weights.

## Remaining decisions
- Actual image acquisition and independent cross-batch audit must complete; coverage must reach 50 train, 10 calibration, 10 test approved observations per first-tranche species, plus negative and everyday-object minima.
- Obtain real reviewer signoffs. Specialist required for hazardous/lookalike, final test and other difficult labels. Do not invent signoffs.
- Establish durable approved research storage and lock final evaluation manifests outside expiring CI artifacts.
- GF-004 can reuse pending catalog and proposed taxonomy as discovery leads only; original database safety content remains unchanged. No unsupported regional, care or safety facts.
- GF-007 can reuse existing sourced hazard records and priority lookalike collection plan; no new reviewed safety assertions from this order.
- GF-013 receives the historical pilot only as exploratory evidence, not final benchmark. See COMPETITIVE_BENCHMARK.md.

## Rev 2 — LIMITED RESEARCH HANDOFF AUTHORIZED (December 16)
The full corpus remains blocked. The CEO approved a distinct small research tranche; only `GF-002_Research_Tranche.zip` is accepted for limited closed-set experimentation. Verify SHA-256 `44b7d1b5a3d23364afb5a1a11ac981ca02ff1626cd26759ecb299e1d6ed6bbff` and internal SHA256SUMS. It contains 100 originals across five ordinary plant species (82 train/18 calibration), provenance, individual rights evidence, taxonomy, pilot exclusions, and `handoff.json`. No raw photo or research weight in release assets. No independent final test is available.

Load using `train_botanical_models.read_manifest(path, research_only=True)`; standard loader deliberately rejects these scoped rows. To re-export, use `gf002_export_training.py --research-only --taxonomy taxa.csv --manifest research_training.csv --excluded pilot_exclusions.csv --exclusion-report pilot-audit-report.json --tranche tranche.txt --out NEW_DIRECTORY` from the extracted archive with the tool path resolved to the project checkout. Keep original partitions. GF-003 must implement a separate closed-set exploratory model path; the standard gate/species trainer still correctly requires negatives and test data. Do not claim final accuracy, open-set performance, hazardous identification or readiness. Preserve all full-acceptance gates above for a later independent release validation.


## Rev 7 — controlling CEO scope correction, 2026-12-18
Full North American roster is the minimum product target, not the 100-priority or smaller research roster. See [PR_NORTH_AMERICA_SCOPE_REV7.md](PR_NORTH_AMERICA_SCOPE_REV7.md). Prior limited tranches are historical research only and may not satisfy prototype/product acceptance. The full continental taxonomic inventory, rights-cleared imagery, coverage evidence, encyclopedia, scalable offline recognition and specialist safety validation are open. No current species roster has been validated for production; preserve uncertainty, frozen test and safety gates. Existing 100-species data and review work remain reusable, not a substitute for continental completion. No APK, merge or publication authorization inferred.


## 2026-12-20 — application hardening continuation

The following code-level hardening was added on this research branch without changing model weights, thresholds, dataset scope, safety-review status, or production acceptance criteria:

- Gallery decoding now downsamples at the correct power-of-two boundary, applies EXIF rotation and mirroring, and frees temporary scaled bitmaps.
- Photo reads/deletes are restricted to app-owned JPEGs directly under the private `filesDir/photos` directory; path traversal and unrelated file deletion are rejected.
- Photo-session insertion cleans up failed/orphaned files and removes files trimmed from the five-photo session.
- Scan execution snapshots the selected photos, prevents overlapping/empty scans, clears stale results on failure, and always releases the busy state.
- Camera setup/capture errors are handled, late provider callbacks are ignored after disposal, and captured/rotated bitmaps are recycled.
- Unsupported plant/fungus results now show a general no-safety-data and do-not-consume warning without inventing a species-specific profile.
- The long bottom-tab label is shortened to “Browse”; tab order and screen positions are unchanged.
- Added JVM regression tests for image sampling boundaries and unsupported-subject safety warnings.

These are application reliability and safety-presentation improvements only. The PR-ENG-02 model remains a debug-only research comparison. Its latest combined-model holdout results remain below the 95% precision target, and the broader North American roster, independent specialist-reviewed evaluation, rights review, organism-gate targets, and physical-device acceptance remain open.

No Android build, CI rerun, APK/AAB generation, merge, or publication was initiated. The Plant Recon workflow remains manual and requires the explicit `CEO-APPROVED` input; these changes do not grant or infer that approval.
