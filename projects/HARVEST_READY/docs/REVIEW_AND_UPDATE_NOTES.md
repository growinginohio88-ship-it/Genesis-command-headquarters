# Harvest Ready — Independent Review & Update Notes
**Reviewed:** 2026-11-25  
**Scope:** Working ZIP, HTML app, extracted JavaScript, and review documentation.  
**Status:** Updated assets and documentation; APK not rebuilt or re-signed.

## Executive decision
**Do not publish this APK yet.** The package is a useful review candidate, but the documentation itself says physical-device ship-gate tests have not been completed. In addition, the extracted JavaScript had an age-gate persistence gap: tapping “I am 21 or older” only changed screens and did not persist acceptance. The web assets now save a local age-confirmation flag and bypass the gate on later launches. This does not replace legal age restrictions or device/store compliance review.

## Findings and changes
1. **Age gate persistence — fixed in web assets/source JS.** `hr_age_confirmed_v1` is stored locally after affirmative confirmation. If storage is unavailable, the gate remains session-only. Under-21 screen asks the user to close the page; browser scripts cannot reliably close a tab they did not open.
2. **Result language — softened in web assets/source JS.** Replaced absolute or overconfident statements about inevitable quality loss and readiness with provisional, decision-support language. Phone photos are not treated as proof of trichome maturity.
3. **Documentation — clarified.** The original review package is retained as supplied. This review note records the corrections and distinguishes code review from physical-device verification.
4. **APK — unchanged.** No complete Android build project or signing key was supplied in this archive. The modified HTML/JS assets are not automatically inside the APK. Rebuild and sign using the original release keystore before testing/publishing an updated APK.

## Release blockers / must verify
- Physical Android test for camera and gallery on all three photo slots.
- Confirm journal survives force-close/relaunch, including thumbnail persistence and storage-full fallback.
- Confirm rotation, background/foreground, lock/unlock, and WebView process recreation do not lose state or crash.
- Verify first-launch age gate, accepted-age persistence, under-21 exit behavior, and disclaimer accessibility in the rebuilt APK.
- Confirm all offline assets (fonts and sample photos) load with airplane mode enabled.
- Resolve Google Play target API requirement reported by the CEO: the previously submitted bundle targeted API 34 and Play Console required API 36. Rebuild against the currently required target SDK before release; confirm the current Play Console requirement at upload time.
- Confirm the privacy policy accurately describes local photo processing, local journal storage, any clipboard/share behavior, and the absence/presence of network traffic.
- Review cannabis-related store listing, age rating, and regional/legal availability with current Google Play policy before release.

## Important product/accuracy recommendations
- Keep the loupe as the decisive trichome input and prominently label photo-derived signals as rough visual estimates.
- Avoid exact “days remaining” predictions being presented as reliable; cultivar, environment, and grower goals vary. If retained, label them as broad estimates.
- Keep pest, mold, deficiency, and safety diagnosis explicitly out of scope unless separately validated.
- Consider requiring an explicit “I understand this is an estimate” acknowledgment before showing a result, or keep a persistent caveat directly on the result screen.
- Maintain a reproducible source-to-APK build record and hash the final release artifact.

## Files changed
- `assets/index.html`
- `source/app_logic.js`
- `docs/REVIEW_AND_UPDATE_NOTES.md` (this file)
- `README.txt` (adds a note identifying this review and the fact the APK remains unchanged)

## QA performed
- Source-level review of supplied HTML and JavaScript.
- Checked that the revised age-gate code is present in both editable asset copies.
- No Android install, emulator run, camera test, Play Console upload, or release signing was performed in this environment.
