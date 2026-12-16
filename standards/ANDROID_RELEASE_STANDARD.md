# Genesis Entertainment — Android release standard
CEO approved 2026-12-16. Applies to every Android product and release, including maintenance updates.

## Release gates
- Keep exact application ID, signing lineage, supported upgrade path and increment versionCode above the highest Play Console release. Never publish a debug build as production.
- Preserve reproducible full source, Gradle wrapper/build settings, dependency versions, licenses, assets, tests and build instructions in the canonical repository. Store current approved APK/AAB and SHA-256 manifest in Drive or approved release storage; verify backup. Keep upload keys and credentials outside public source.
- Enable release R8 code shrinking, optimization and obfuscation (minifyEnabled/isMinifyEnabled), and resource shrinking where supported. Use targeted keep rules for reflection, WebView JavaScript bridges, serialized models and SDKs; avoid blanket keep rules or disabling optimization. For Unity, configure the exported Android Gradle build and test IL2CPP/managed stripping separately.
- Inspect final release DEX sizes, R8 mapping and optimization artifacts. Preserve mapping privately for crash symbolication and upload to Play where applicable. Verify current Play Console optimization percentages; meet every applicable threshold (currently reported 25% minimum for Ask the Bible), aim comfortably above minimum without compromising functionality. Never treat a Gradle setting as proof of score.
- For ad-supported products, verify Google Mobile Ads dependency, correct production app/ad-unit IDs, merged manifest AD_ID permission if advertising ID is used, INTERNET/network permissions, consent/privacy controls, appropriate audience settings, Data safety and advertising declarations. Use test ads in QA. No personalized targeting based on sensitive content or religious beliefs. Do not click live ads. Ad failures must not interrupt core functionality.
- Respect Android system status/navigation bars, display cutouts and window insets; verify edge-to-edge layout on supported Android versions, portrait/landscape as applicable, font scaling and accessibility.
- Test release/minified builds on physical devices: fresh install, upgrade, cold launch, offline core functionality, memory/scroll responsiveness, navigation, ad consent/failure, and crash regression. Check actual signed AAB in Play Console before CEO approval and rollout.
- Every release record includes exact commit, version, artifact hash, build/test outcome, outstanding risks and approval status. No release-ready claim until all gates pass.

## Existing products
Apply on the next build for Ask the Bible, Harvest Ready, Honor of Empires, Retail Baron, Plant Recon, The California Trail and future Android products. Do not change approved UI placement or product scope without authorization.
