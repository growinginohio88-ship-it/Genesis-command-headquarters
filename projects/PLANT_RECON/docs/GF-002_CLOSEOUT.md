# GF-002 closeout — PARTIAL, not accepted
Date: 2026-12-15. Foundation base 73629d7aab9b754f262845db81a556fcbaaa197c; isolated branch plant-recon/gf-002-dataset. No merge or publishing. Work order Rev 1 requires actual approved data and direct GF-003 handoff; an engineering-only closeout is not completion.

| Gate | Verified outcome |
|---|---|
| T01 | Branch/source recovered; earlier GF-001 run 49560484862 passed including research APK; later run 49561818185 passed standard build and real-photo path, failed separate research-preview compile. GF-001 remains independently gated. |
| T02 | 952 real first-batch photos have traceable metadata, attribution, checksums; 824 retained after independent exclusion audit. Zero approved; actual rights signoff outstanding. |
| T03 | 98 exact proposed species, 302 hierarchy nodes, two unresolved conflicts; canonical and synonym review outstanding. |
| T04 | First actual bytes decoded and hashed; further visual label, organ and quality review outstanding; expanded intake 49572823109 in progress at verification. |
| T05 | Actual first-batch coverage matrix and 100-species gap plan produced. Global matrix waits for combined audit run 49573015956. 7,676 expanded botanical metadata records plus 400 negative metadata records are NOT downloaded/approved image counts. |
| T06 | Historical pilot's 101 fingerprints recovered, 128 observer overlaps quarantined; 824 pending clean first-batch photos. Final independent split and durable lock pending. |
| T07 | 400 negative metadata records; five actual object photos, insufficient; expanded object search 49577376544 active. Reviewed lookalike/poor-photo challenges outstanding. |
| T08 | Export and loader integration implemented, undercoverage fails closed. No approved tranche, no training-ready export. |
| T09 | PASS: run 49578004094, actual 1,566 species; 1,830,912-byte preview DB, SHA256 65de6323bdc323d3b72fe852e6a8dedefb9b2a37bc62dcc146b15319bc115542; 8 golden queries, 5 FTS checks, integrity, FK, preserved safety, deterministic rebuild. Zero new safety/recognition claims. |
| T10 | 23 regression tests and actual first-batch audit passed run 49573216441; review packet round-trip passed run 49577817610; latest export refinement requires regression. Release assets unchanged; raw corpus not shipped. |
| T11 | Dataset card, source registry, visual review packet, draft taxonomy and handoff delivered; durable private research storage and completed approved dataset still outstanding. |

## Real artifacts
- First actual photo archive: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49568854632/artifacts/16894302425
- Pilot exclusion audit: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49572081254/artifacts/16896605448
- Review packet (824 thumbnails, original-source links and decision CSV; verified pending round-trip): https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49577817610/artifacts/16899720405
- Taxonomy and DB evidence: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49578004094/artifacts/16897408409
- Expanded image intake: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49572823109
- Combined audit: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49573015956
- Additional object intake: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/49577376544
CI artifacts expire; durable research storage remains an explicit acceptance gate. No fabricated approvals.

## Acceptance blockers
Complete actual expanded image intake, repeat independent cross-batch audit, fill quantitative and organ/region/quality gaps, resolve canonical taxonomies, obtain actual rights and visual review decisions (qualified specialist for final test, hazardous and difficult cases), freeze durable final independent manifests, run export and GF-003 loader checks. See GF-003_HANDOFF.md. Do not declare GF-002 completed until these are satisfied.

## December 15 — expanded corpus verified, latest status
All six jobs in run 49572823109 passed. Combined audit run 49573015956 passed and retained **8,043 actual photographs** across 11 source batches, all 100 target taxa, 64 target taxa meeting provisional 50/10/10 numerical minima, 129 quarantined (128 pilot observer overlaps, 1 near duplicate). Actual composition: 6,183 plants, 1,507 fungi/lichens, 178 non-targets (126 train, 26 calibration, 26 test, including five objects), 175 unknown taxa (123/26/26). Zero approvals. Artifact 16901288221 contains the actual combined index, coverage and quarantine reports. The earlier expanded Commons object retry 49577376544 was cancelled; do not count nonexistent results. Latest export regression 49578234008 passed.

Targeted 36-species gap fill 49590066404, supplemental Met Open Access physical-object intake 49590294244 (studio-domain candidates, not real-world rejection proof), negative gap fill 49590465313 and full 8,043-photo review packet 49590341680 are running at last verification. The final evidence workflow at .github/workflows/plant-recon-gf002-final-evidence.yml consumes these pinned supplementary jobs, revalidates real bytes and generates updated coverage, quarantine, source registry and pending review packet. It does not auto-approve any rows. Original work-order review and durable storage gates remain mandatory. No claim of completed GF-002 or training readiness.

## December 16 — R01 acceptance checkpoint
Reconciled actual returned AI visual review, full source/pilot fingerprint and observer audit, and ordinary-research canonical evidence. All 9,107 frozen rows match the returned ledger on observation, photo, SHA-256, dHash, name, kind, split, source, observer, license, attribution and original paths. Rechecked 101 pilot exclusions and every pair of retained perceptual fingerprints; no exact/near duplicates or observer split overlap. 3,430 ordinary plant visual passes match exact accepted GBIF species metadata: 2,783 train, 647 calibration, 77 species; eight meet preliminary 50/10 train/calibration counts. Original 309 initial-batch photos (248 train, 61 calibration, 18 species) re-read, decoded, hash/dHash/dimension and original source-manifest verified; preserved with provenance in the CEO-delivered GF-002-R01_Verified_Research_Subset.zip. Other corpus original bytes were audited in prior CI, not freshly decoded locally here. All 309 and all 3,430 remain pending, not approved. Observer grouping is a conservative proxy; independent specimen review is not certified.

Latest regression run 49834930643 passed all 31 tests. Record-level source licensing run 49834307763 remains incomplete at this checkpoint. No new approvals, no final test signoffs. The original 100-species 50/10/10 acceptance gate, independent test and hazardous/difficult review, object coverage and durable storage remain unmet. Do not restart collection merely to report progress. CEO decision required if scope is to change to a limited preliminary research tranche, with full independent validation deferred to a later gate. No claim of finished GF-002 or authority to train pending data.
