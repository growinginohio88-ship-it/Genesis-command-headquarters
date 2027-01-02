# Plant Recon — Beta Prototype Integration

**Status:** integrated source candidate; not a production release.  
**Integration branch:** `plant-recon/beta-prototype`

## What was combined

- **GF-003 research build:** current Android application, browse/identify/journal flows, Genesis research model preview, two-species-model fusion, organism gate, duplicate-aware Deep Scan, research assets, and supporting data workflows.
- **GF-001 hardening:** safer photo storage and EXIF orientation handling, anti-aliased model preprocessing, expanded safety inheritance for dangerous genera, the optional approximate-location prior, content-database builder and hazard records, and additional regression tests.
- **Integration work:** the model loader and recognizer now support both the GF-003 support model and the GF-001 location prior without replacing either branch's behavior. The debug research provider forwards the optional location input and keeps every research result unconfirmed.

## Model status and next candidate

### Current GF-003 baseline

The Beta APK bundles only the Genesis Botanical Engine research assets. Iris 9 and Kindwise are temporary CI comparison candidates and are never included in the app package.

The bundled debug APK also carries the full offline encyclopedia database (61,506 species records); the recognizer itself is much narrower at 268 output labels (264 mapped taxonomy labels plus 4 explicit unsupported outputs). Encyclopedia coverage must not be mistaken for recognition coverage.

The bundled debug preview uses three networks: an EfficientNetV2B0 species model, a MobileNetV3Large support model, and an independent MobileNetV3Large organism gate. These Genesis Botanical Engine assets are debug-only; the report explicitly marks them research-only and not shippable.

The current Genesis research species model has 268 output labels and reports 29,579 training photos, 4,197 calibration photos, and 4,319 test photos; 10 labels are below the minimum training-photo threshold. Its held-out report records top-1 accuracy of about 71.0%, top-3 accuracy of about 83.0%, and 90.4% precision among the 65.6% of test photos it answered.

The two-species-model ensemble improves coverage at a 90% calibration target: on the test set it answered about 70.6% of photos at 90.2% precision. At a 95% calibration target, the test result was about 61.4% answered at 94.1% precision, below the 95% release bar. The independent organism gate also remains below the required all-photo precision target, and mixed-scene rejection needs more work.

**Decision:** keep this model in the debug research preview. Do not promote it to confirmed identification or production.

### Additional 5,000-class DINOv2 candidate

The integrated GF-001 training pipeline adds a materially different candidate:
- Official Meta DINOv2-S/14 species features with a 5,000-class target roster (subject to eligible-photo availability); the ambiguous timm mirror is not used.
- The training geofence now includes Canada, the United States, Alaska, Mexico, Central America, Greenland, the Caribbean, Hawaii, and U.S. Caribbean territories. Region labels and counts are written into the manifest for audit. This is a scoped candidate roster, not proof that every North American taxon is covered.
- A separate MobileNetV3-S organism gate.
- An unsupported plant/fungus pool and a non-plant pool for open-set rejection.
- Observer-separated train/validation/test splits.
- Optional coarse, on-device location prior derived only from research-grade observations with at least one CC0/CC-BY photo.
- A LiteRT export and parity check.

This is a third species-model candidate, not an automatic third ensemble member. Its label map differs from the 268-species models, so it must be evaluated as an alternative recognizer first. It may only be fused with the existing models after label alignment and fresh ensemble calibration prove a measurable improvement.

The initial 1.0.0 experiment used the timm DINOv2 mirror and a narrower geofence; it is quarantined as research-only and must not be shipped. The new 1.0.1 candidate uses the pinned official Meta DINOv2 checkpoint, the expanded North America geofence, licensed-photo-only location counts, and results-only output. The first 1.0.1 full-North-America run (Actions run 50721460481) is still in the manifest/eligible-photo scan stage; no new model weights or accuracy result have been produced yet. The training workflow has a fail-closed commercial-rights gate: `LICENSE_REVIEWED=false` by default, the commit script refuses to install candidate weights into app assets until the model, backbone, dataset, and derived metadata rights are explicitly cleared, and the Android shipping model loader independently rejects any model without `production.license_reviewed=true`.

## Photo ID result, 2026-12-25

The chosen 5,013-species candidate passed its one-time final test. It warned on 5,082 of 5,091 everyday dangerous plant photos, and 99.2% of the names it gave were right. See [PR-027-PHOTO-ID-RESULTS.md](PR-027-PHOTO-ID-RESULTS.md). It supersedes the earlier candidates described above and remains research-only.

## Version 0.3.0, 2026-12-27

Photo ID now names 12,816 species and the offline catalog holds 77,221. In its one-time final test 98.5% of the names given to wild plants and 94.4% of those given to garden plants were right, and 1,696 of 1,703 seriously dangerous plants got a warning. See [PHOTO-ID-0.3.0-RESULTS.md](PHOTO-ID-0.3.0-RESULTS.md). It supersedes the result above. It is for Google Play testing and is not marked as approved.

## Monetization boundary — revised CEO decision, 2026-12-27

This supersedes the 2026-12-25 paid-app/no-ads decision.

- Google Play listing: free Lite download with a permanent $1.99 Premium in-app purchase.
- Lite: plant identification remains available at will. Small anchored adaptive banners appear at the bottom of eligible pages. An interstitial may appear after every second successful online identification, only when the user chooses New scan after seeing the result.
- No ads during live camera scanning, identification processing or safety warnings. No ads without validated internet and required UMP consent. Offline identifications never queue ads for later.
- Premium: one-time, non-consumable product `plant_recon_premium`; unlocks the personal Journal and removes both banner and interstitial ads. Restore purchases is supported.
- A one-time first-launch welcome offers Explore Premium or Continue with Lite. Upgrade remains accessible from the Journal and Settings.
- Implementation is under review in PR #240, based on the 0.3.0 candidate. It is not merged, signed or release-approved. Play Console product creation, RSA public license key, UMP messages, public privacy-policy URL and developer-site `app-ads.txt` hosting remain launch gates.

## Safety and privacy requirements

- Research outputs remain comparisons, not confirmed plant identifications.
- No result should be used to decide whether an unknown plant or mushroom is safe to eat, touch, or handle.
- Plant information, identification, catalog search and safety checks operate offline. Network use is limited to consent-gated advertising and Google Play purchase/restore checks; plant photos are never uploaded and no runtime model download occurs.
- Approximate location is optional, requested only after the user chooses it, coarse-grid only, never background-collected, and never stored or transmitted.
- Imported photos are re-encoded into app-private storage without retaining original EXIF metadata.
- Missing safety information means **not assessed**, never safe.

## Real-photo path evidence

Latest completed real-photo instrumentation run: 50 SHA-locked held-out photos through the installed debug research app in airplane mode on an API 34 emulator. Result: 4 correct supported-taxon results, 0 wrong accepted results, 46 abstentions; 12 non-plant photos and 28 unsupported-species photos were never accepted. The poor-quality sample was rejected. Mean processing time was 450.84 ms per photo. This is a small engineering test, not an accuracy claim; coverage is low and the model remains research-only.

Historical 0.3.0 CI run 50723049238 passed build-and-test, Genesis research-preview and real-photo-path checks. That version had no INTERNET permission. The 0.3.1 monetization candidate adds INTERNET and ACCESS_NETWORK_STATE only for optional ads and Play Billing; its offline-ad restrictions and new permissions are being checked separately in PR #240.

## Beta completion gates

1. CI passes for database, Kotlin engine, app, and Android packaging.
2. Debug research APK installs and launches on a physical Android device.
3. Camera capture, gallery import, EXIF rotation, photo cleanup, journal, browse/search, and safety notices pass device checks.
4. Research model checksums, label map, database compatibility, gate, and support model load together.
5. The 5,000-class candidate completes its independent test and release-gate report.
6. Dangerous-taxon holdouts, unsupported-species rejection, non-plant rejection, mixed scenes, and performance are reviewed before any production promotion.
7. APK size and real-device latency are measured before closed testing.

A successful prototype build is not the same as a production-ready recognizer. The model must earn promotion through the release gate and real-device evidence.
