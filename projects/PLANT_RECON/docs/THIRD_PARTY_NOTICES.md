# Plant Recon third-party notices register

Updated 2026-12-25 (PR-027). Direct dependencies resolved
from `android/gradle/libs.versions.toml` + module build files at
9604c50f. Transitive dependencies still require a resolved-graph dump
from the release build before shipping; no copyleft runtime dependency
is present in the direct set.

## Models and data

| Component | Version / revision | License | Notice |
|---|---|---|---|
| Meta DINOv2 ViT-S/14 code + weights | repo 7764ea0f, backbone sha256 b938bf1b | Apache 2.0 | Apache text in app legal assets; Genesis modifications stated (trained heads, format conversion, FP16) |
| Genesis heads (species/gate/guard/specialist) | per model.properties | Genesis Entertainment | Gate head PR-026H: trained on DINOv2 embedding, CC0/CC-BY rows only; no MobileNet/timm/ImageNet component |
| iNaturalist Open Data training photos (AWS) | base manifest + focused roster, hashes in each model's `photo_rights` record | CC0 1.0 / CC BY 4.0 per photo | All 7,950 photographers named in the app (`PHOTO_CONTRIBUTORS.txt`), license links and statement of changes; per-photo records retained; no photo distributed |
| Wikidata common names | `data/common_names_open.csv` | CC0 1.0 | Credited; no attribution required |
| WCVP v16 (Kew) | 4 June 2026 | CC BY 3.0 | Credit + license URL + changes statement |
| Flora of North America accepted-names (Sachs 2023) | DOI 10.15468/j4zygc | CC BY 4.0 | Credit + license URL; no treatments/images |
| Hazard registry sources (21) | na_hazards.json 2026.12.19-na1 | US Gov public domain / facts paraphrased with attribution | Per-profile source attribution |

## Runtime software (direct, all Apache License 2.0)

| Component | Version |
|---|---|
| Kotlin (stdlib, compose plugin) | 2.0.21 |
| AndroidX core-ktx | 1.15.0 |
| AndroidX activity-compose | 1.9.3 |
| AndroidX lifecycle-runtime-compose | 2.8.7 |
| AndroidX navigation-compose | 2.8.5 |
| AndroidX core-splashscreen | 1.0.1 |
| Jetpack Compose BOM (ui, material3, material-icons-core) | 2024.12.01 |
| CameraX (core, camera2, lifecycle, view) | 1.4.1 |
| LiteRT (com.google.ai.edge.litert) | 1.4.2 |
| AndroidX exifinterface | 1.4.2 |

Build-only: Android Gradle Plugin 8.13.0 (Apache 2.0, not shipped).
Test-only: JUnit 4.13.2 (EPL 1.0), AndroidX test runner 1.6.2 /
ext-junit 1.2.1 (Apache 2.0) — none shipped in release.

## Release check

- [ ] Resolved transitive graph dumped from release build; unknowns = 0.
- [ ] APK assets: no gate.tflite (MobileNet), no reference photos,
      credits + Apache 2.0 text present and rendered in-app.
- [ ] `production.license_reviewed` set only after gate replacement +
      base audit artifacts are archived. HOLD remains until accuracy /
      dangerous-taxa gates pass.
