# PR-OPT-010 — Licensing & attribution engineering
Status: NOT CLEARED. Research-only models remain excluded from release. No legal or specialist signoff inferred.

## Source register (checked 2026-12-23)
| Component | Evidence / license | Remaining decision |
|---|---|---|
| DINOv2 ViT-S/14 | https://github.com/facebookresearch/dinov2/tree/7764ea0f912e53c92e82eb78a2a1631e92725fc8 ; Apache-2.0 license at pinned commit; weights hash b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9 | Confirm LVD-142M upstream data rights and retain original applicable copyright/NOTICE. |
| MobileNetV3-Small | https://huggingface.co/timm/mobilenetv3_small_100.lamb_in1k ; Apache-2.0 model card; weights hash 46d2c063b18125884c48937afa4c49e18128869e52e8db96df48bf0a4d7ff697 | Review ImageNet terms and precise checkpoint provenance. |
| iNaturalist | https://registry.opendata.aws/inaturalist-open-data/ ; licenses vary by image. Manifest filters CC0/CC BY, not NC/ND/SA. https://github.com/inaturalist/inaturalist-open-data | Audit actual archived manifest; confirm exact license versions, attribution, underlying photo rights and use of derived data. Keep full attribution evidence private; no raw images in app. |
| WCVP v16 | https://kew.iro.bl.uk/entities/product/998399a0-4b87-4a93-8303-6abc8a2de281 ; CC BY 3.0 | Credit Kew, version, source, changes, and verify all imported fields. |
| FNA accepted-names checklist | https://doi.org/10.15468/j4zygc ; CC BY 4.0 | Credit dataset and changes, not a license for arbitrary Flora text or images. |
| Reference photos | OPT-008 audit: 7,698 verified candidates, 20,373 mismatches, zero general-review approvals | No promotion; validate exact version/creator/source/checksum for each intended photo. |
| Hazard content | docs/LICENSE_MANIFEST.md and cited hazard registry | Review facts vs copied expression and obtain qualified safety review; separate from licensing. |
| Android runtime | pinned libs.versions.toml: AndroidX, Compose, CameraX, Kotlin, LiteRT 1.4.2, ExifInterface 1.4.2 | Resolve release transitive dependencies, verify each license and notices against actual binary; do not assume all Apache. Test/build dependencies distinct. |
| Branding and internal heads | Genesis internal ownership asserted in prior manifest | Document ownership and trademark review. |

## Changes
- Offline Licenses & Credits dialog appended to existing About this build card. No navigation changes.
- Packaged preliminary source credits and exact Apache-2.0 text fetched from pinned upstream.
- Archived manifest metadata consistency audit and synthetic tests; CI publishes aggregate counts and hashes only. No private photo or contributor metadata in Git.
- No license flags changed. No legal opinion; metadata consistency does not prove commercial rights.
- Do not sign, publish, merge or promote models. The 100 MB and existing recognition/safety gates remain unchanged.

## Signoff evidence still required
Exact source snapshot, original upstream license and notices, actual dependency BOM, license/attribution completeness for the final shipped assets, excluded rights-uncertain items, model/data rights decision, qualified safety review and independent acceptance. Any decision must identify the approver, scope, dated evidence and artifact hashes. No assumed approval.


## Measured follow-up (2026-12-23)
- Run 51337794953, artifact 17663144816: archived metadata check passed; 711,648 image rows (711,617 unique photo IDs), 521,012 CC BY and 190,636 CC0, all matched to credit records. Zero missing/extra credits, zero numeric creator fallbacks, no detected conflicting licenses. This does not establish actual rights or exact license versions.
- Run 51337828929: Android build and emulator/real-photo checks passed with preliminary credits. Debug APK 70,944,462 bytes; unsigned release APK 28,104,342 bytes; unsigned AAB 22,783,994 bytes. Not the joint model APK.
- Separate OPT-013 research run 51333127410: integrated APK 96,504,593 bytes and offline instrumentation passed. No release approval; credits from this branch must still be tested in the joint build.
- Added releaseRuntimeClasspath dependency inventory with direct Maven POM declarations and explicit missing-license/inherited-license flags. Evidence collection only; not a rights decision. Exact native dependencies and original notices remain review items.

## Dependency inventory follow-up
- Run 51344757688, artifact 17666034291: 116 resolved runtime components; two lack direct POM license declarations. This is a metadata gap, not a finding of prohibited use.
- Follow-up resolves actual runtime artifacts, hashes them, inventories top-level license/notice and native library entries, and prints the missing coordinates for targeted review. Nested JAR contents and notice text remain separate checks.
- Joint research build now also runs on the licensing branch, verifies both credits assets byte-for-byte in debug and unsigned release APKs, and checks offline access from Android instrumentation. No production model activation. Final size and tests pending.

## Legal review and technical closeout, 2026-12-23
- CEO reported that the legal issues have been resolved by an expert. This is a CEO-reported external review outcome, not a legal opinion issued by engineering. Retain the dated expert decision privately with its scope, any conditions, and exact model/data and build revisions. No expert identity or scope document was supplied here; do not fabricate it.
- Run 51351008711, artifact 17670457534: both missing direct POM declarations resolved via inherited Apache-2.0 declarations. AutoValue annotations 1.6.3 -> auto-value-parent 1.6.3 -> auto-parent 7; Guava listenablefuture 1.0 -> guava-parent 26.0-android. All 91 resolved binary archives matched the audit; 16 notice entries and zero unavailable/invalid archives.
- Combined research build 51347011732 (revision c2bd76529fd705246b9e5d2215d90f1e60edaef0) measured 96,510,588 bytes; both offline instrumentation tests passed; archived research APK 17669925675 (ZIP SHA-256 8338b7f82393a04a54829c4416497a8337bba061526bbc19d8811d4174d3f698). The general navigation smoke check on the separate workflow did not pass; no release eligibility inferred.
- Follow-up workflow preserves original notice bytes, mapped to exact component and digest. Verify its output before using it in any final credits bundle. Existing license_reviewed/production/shipping flags remain unchanged pending the documented expert decision and separate specialist safety and technical acceptance. No purchase, main merge, signing or publication.
