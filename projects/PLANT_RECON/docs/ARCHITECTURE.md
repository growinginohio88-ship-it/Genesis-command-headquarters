# Plant Recon — Architecture (GF-001)

Plant Recon is a native Android app (Kotlin, Jetpack Compose) built on a separate, reusable
**Genesis Botanical Engine**. All botanical functionality runs on the device. The app uses network
access only for optional Google Mobile Ads and Google Play Billing; identification and the botanical
catalog do not depend on a connection.

## Layout

```
projects/PLANT_RECON/
  android/                 Gradle root (wrapper 8.14.3, AGP 8.13.0, Kotlin 2.0.21)
    engine/                Genesis Botanical Engine: pure Kotlin/JVM, no Android/UI/billing/ads deps
    app/                   Plant Recon Android app (package com.genesisentertainment.plantrecon)
      .../monetization/      validated network monitor, Google Mobile Ads, Play Billing and entitlement cache
  data/                    schema v1 SQL, source-attributed sample JSON, deterministic DB builder, tests
  design/branding/         approved master icon (source of truth), Play listing PNG, mask verification
  tools/                   icon derivation, size report, emulator smoke test, offline engine check
  docs/                    this documentation
```

The engine lives in its own Gradle module so it can move to a shared location later without code
changes. The only dependency direction is `app -> engine`.

## Layers

| Layer | Where | Responsibility |
|---|---|---|
| UI | `app/.../ui` | Compose screens, navigation, theme. No SQL and no inference code. |
| Platform | `app/.../platform`, `app/src/debug`, `app/src/release` | CameraX capture, Photo Picker import, permissions, photo storage |
| Data adapters | `app/.../data`, `app/.../recognition` | SQLite implementations of engine repositories; LiteRT runtime; asset model source |
| Monetization | `app/.../monetization` | Connectivity gate, consent-aware adaptive banners and interstitial ads, Play Billing and cached permanent entitlement |
| Engine | `engine/` | Typed recognition, evidence, taxonomy, safety, diagnosis contract, encyclopedia query, storage contracts |

Wiring is manual (`AppContainer`), created once in `PlantReconApplication`. No DI framework.

## Key decisions

| Decision | Choice | Why |
|---|---|---|
| Language/UI | Kotlin + Jetpack Compose (Material 3) | Recommended stack; one UI toolkit; light/dark built in |
| Camera | CameraX 1.4.1 (`ImageCapture` to memory) | No MediaStore writes; full-screen preview; runtime permission only when opened |
| Gallery | AndroidX Photo Picker (`PickVisualMedia`) | No storage permission on any API level |
| Database | Framework `android.database.sqlite`, FTS4 | Zero extra dependency (no Room/KSP); FTS4 is available on every supported Android version |
| Inference runtime | LiteRT 1.0.1 (single runtime) | On-device, no network; the only inference runtime in the APK |
| Engine format | Pure Kotlin JVM module | Testable without Android; reusable by future Genesis products |
| Min/target SDK | 24 / 36 | Matches Harvest Ready conventions in this repository |
| ABIs | arm64-v8a, armeabi-v7a, x86_64 | LiteRT native code; Play delivers one ABI per device from the AAB |

### Harvest Ready reuse

Harvest Ready (`projects/HARVEST_READY`) is a WebView shell whose camera runs through
`getUserMedia` plus a `FileProvider` fallback. That design does not fit a native app with an
on-device model, so no Harvest Ready code was reused. The repository conventions were reused:
the Gradle wrapper (byte-identical jar), the AGP version, `compileSdk`/`targetSdk` 36, `minSdk` 24,
the `com.genesisentertainment.*` package namespace and the per-product path-filtered CI.

### Branding and package ID

No Genesis Flora code, package or path existed in the repository, so nothing needed migrating. The
new project uses Plant Recon naming throughout:
- App label: `Plant Recon`
- Application ID: `com.genesisentertainment.plantrecon`
- Gradle project: `PlantRecon`

## Data flow: Identify

1. The user opens the camera (CAMERA permission is requested at that moment) or picks a gallery
   image (Photo Picker).
2. `PhotoStore` decodes the image, applies EXIF rotation and saves a re-encoded JPEG in app-private
   storage. Re-encoding drops all EXIF metadata, including GPS. It also builds a downscaled
   `RgbImage` for analysis.
3. `EngineRecognizer.quickScan` / `deepScan` runs these steps:
   - quality analysis;
   - (if a verified model is loaded) preprocessing and LiteRT inference;
   - the abstention policy;
   - region annotation.
4. `SafetyAdvisor.forOutcome` produces ordered notices for the primary candidate and every
   alternative. These include dangerous candidates, dangerous lookalikes, missing data, fungi and
   uncertainty.
5. The UI always shows the most likely species and the next two, each with its percentage (owner decision,
   2026-12-29). Danger notices are shown; general disclaimers are not (`forDisplay` in `Safety.kt`). Scans can be saved to the
   local Journal after the permanent Premium unlock.

In GF-001 no model is bundled. `ModelLoader` therefore returns `NO_MODEL_INSTALLED`, and every
scan returns `ModelUnavailable` together with the real photo-quality report. The app never shows a
species for a photo.

## Offline, privacy and monetization guarantees (enforced)

- The merged manifest includes `INTERNET` and `ACCESS_NETWORK_STATE` only for optional Google Mobile
  Ads and Google Play Billing. The pure-Kotlin engine has no network dependency.
- `NetworkMonitor` requires validated internet before ad initialization, loading or display. A
  loaded ad is discarded when connectivity is lost. No ads are requested or shown offline.
- Lite banners are anchored at the bottom of eligible pages. They are hidden during live camera use,
  identification processing and on scan results with a danger warning (`AdPlacement`). Their height is
  held from the moment a page opens, so ads never move content. Premium users never receive banners.
- Only successful `Identified` and `GroupLevel` outcomes count toward the every-other-identification
  rule, and only when online and consent permits ads. The interstitial appears after results, when
  the user chooses to start another scan. A danger warning suppresses the interstitial.
- A one-time first-launch choice presents Premium (Journal unlock and ad removal) or Lite (free,
  unlimited identification with ads). Premium remains accessible from the Journal and Settings.
- Offline identifications do not increment the counter. A pending interstitial is held only for the
  current result screen, is discarded on disconnect/navigation, and is never replayed later.
- UMP consent is refreshed before GMA Next-Gen initializes. If consent does not permit ads, no ad
  request is made. A privacy-options entry point appears in Settings when UMP requires one.
- The one-time Play Billing product `plant_recon_premium` unlocks the local Journal and removes all
  ads. A purchase must pass Play's RSA signature check using the Play Console public license key
  before it is granted or acknowledged. The verified entitlement is cached on-device so Premium
  remains usable offline; Play is queried again when online to restore or refresh ownership.
- Plant Recon does not attach plant photos, scan results, searches, journal entries or GPS
  coordinates to ad requests. Google may process technical/ad identifiers, IP address, approximate
  location (including IP-derived location), and ad interaction data for advertising and fraud
  prevention, as described in the in-app privacy policy.
- Backups and device transfer exclude all app data (`data_extraction_rules.xml`, `allowBackup=false`).
- The content DB is installed from APK assets into `noBackupFilesDir` and checked against its
  SHA-256 before use.

## Versioning and integrity

| Artifact | Version source | Check |
|---|---|---|
| Content DB | `meta.schema_version`, `meta.data_version`; `assets/db/db.properties` | SHA-256 on install; `Compatibility.checkDatabase` |
| Model | `assets/models/model.properties` | model SHA-256, label map SHA-256 and version, DB schema minimum, output size == label count |
| Journal DB | `SQLiteOpenHelper` version 1 | explicit forward-only migrations |

Any integrity mismatch is a typed `UnavailableReason`. The engine has no code path that loads a
different model or label map.
