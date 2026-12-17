# ATB-UPDATE-001 — early-access maintenance
CEO authorization: 2026-12-16. Status: development started; not release-certified. No personnel assigned.

## Exact input
Drive backup: https://drive.google.com/file/d/1xRYEIUHjR76DjHbgPuxBjkI4uBrUwkDw/view
AAB label v1.1.1; application ID com.genesisentertainment.askthebible.
Extract base/assets/index.html from that bundle, not the older v10.0 archive. SHA-256 cad8445960ed2a2fa865a5e39060621db78eac0fe99d5d83906bed4912d52419. Release HTML labels itself v10.2. Bundle has two DEX files totaling 13,713,132 bytes, Google Ads application ID metadata, INTERNET and ACCESS_NETWORK_STATE, but lacks AD_ID and contains no BUNDLE-METADATA files. The AAB remains unchanged.

## Implemented first patch (unbuilt)
Run python3 apply_reader_patch.py /path/to/original.aab /path/to/new/index.html. This verifies the asset hash before extracting and adding the maintenance script and styles; it does not modify the AAB. The script replaces one-way chapter removal with a bounded five-chapter window (two on either side); restores preceding chapters, synchronizes the book/chapter selectors, caches chapter data keyed to the corpus array, and links search-result references and exact single-verse reader queries to the corresponding chapter/verse. Search ranking, scripture and dictionaries are not intentionally changed. JavaScript syntax parsed on readback; browser and Android runtime behavior are not yet verified.

## Remaining native recovery
- Recover or reconstruct Android wrapper without replacing app ID, signing lineage, original navigation, settings or monetization behavior. Recover source assets, app icons, original dependencies, ad-unit IDs and exact manifest version settings. Verify highest Play versionCode and signing certificate before building. Keep keys/passwords outside repository.
- Set merged manifest AD_ID permission for ad-supported release. Preserve INTERNET and ACCESS_NETWORK_STATE. Verify SDK init, correct production ad IDs, test ads, consent and no-fill/offline handling. Use appropriate privacy settings; never use Bible topics as personalized targeting signals.
- Restore visible status bar and navigation insets; remove unintended upper close-bar spacing. Inspect real device screenshot before changing approved UI organization. Verify results overlay, app header and ad container do not overlap system bars. Avoid fullscreen flags; handle Android edge-to-edge/insets explicitly.
- Enable R8 minification/optimization/obfuscation and resource shrinking on release, with narrow rules for required WebView bridge/SDK classes. Compare DEX size, check mapping, run minified APK tests, and confirm actual Play Console metrics. The 25% floor is the warning supplied by CEO; target comfortably above it, not a guaranteed score.
- Preserve all original Bible features, run search integrity QA against v10.2 and the patched build; profile cold startup, query latency, scroll frame pacing and peak memory. Do not claim improvement without before/after measurements.

## Acceptance
1. Genesis 1 boundary, Revelation 22 boundary, adjacent chapters and book transitions scroll in both directions; selectors track the chapter below the sticky controls; no missing or duplicate verses or scroll jumps; memory bounded over long scroll.
2. Tap references and verse cards in both question modes; exact chapter and verse in reader. Test keyboard activation, Psalms aliases, direct speech, long chapters, search-to-reader navigation and returning to earlier chapters.
3. Verify system clock/battery/notifications visible and no odd top gap on representative phones and font sizes; no clipping around display cutouts. Test ad-loaded, no-fill and airplane-mode layouts.
4. Test release R8 build, ads and consent, all search modes, offline reading and existing user settings after upgrade. Check data safety, target audience, Play optimization scores and manifest.
5. Preserve reproducible Gradle project and exact release record in Headquarters, back up verified artifact and release manifest in Drive, and obtain CEO approval before promotion.

See studio-wide standards/ANDROID_RELEASE_STANDARD.md.
