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
