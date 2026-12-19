# P05 — Integration and QA / internal Android candidate

Authorized after P01–P04 source merge (PR #195, commit f8655a69d42e5775169b919f47a4846d4f63346f). No new route, engine rules, art replacement, screen relocation, publication, or commercial rights claim.

## Corrected defects
- Merged-main source CI run 50442133502 exposed a flaky Chromium debugging-port startup; the browser gate now requires Chromium on CI, captures diagnostics, allows a bounded startup window and retries a startup failure once without skipping or relaxing any assertion.
- Native pause and Back previously saved any existing S into the selected campaign slot. Centralized active-journey checkpoints and slot guard prevent inactive/other-slot saves. Hardware Back dismisses a cinematic before leaving the journey. Added mock-DOM coverage.
- Native WebView lacked a WebChromeClient and a real local-file import/export path. Added JavaScript confirmation support and Storage Access Framework picker with user-selected URI, size limit, slot validation, no broad storage permissions; native file bridge is restricted to the offline app. Web export/import remains available in a normal browser. New mock tests exercise bridge round-trip, wrong-slot rejection and lifecycle; actual Android Java compilation and picker behavior are not yet verified.
- Browser gate expanded to the actual camp, party, wagon, map, journal, supplies and travel screens, checkpoint, lifecycle, simulated native save bridge, local-only resource check. Real run pending at authoring.

## Packing manifest
Existing manual workflow stages index.html, engine.js, adapter.js and assets/ into the Android application; 10 base WebPs and 71 frontier WebPs, 10,961,736 image bytes per previous exact-head asset check. No external runtime resource required. Manifest has no INTERNET permission; WebView explicitly blocks network loads. Current workflow produces California-Trail-1849-v0.8.0-debug, versionCode 19; debug tester only, not a Play release. Source tests run before compilation. Do not mislabel or promise a v0.9.0 binary without revising the workflow. Build only from accepted exact source head, with explicit authorization.

## Acceptance boundary
Prior PR #195 exact-head source CI 50441785832 passed engine, actual Chromium, balance and assets; merge follow-up failed only at browser startup, not game assertions. The P05 branch must pass exact-head engine, UI including real Chromium, balance and asset steps before merging. Final APK size, installation, airplane-mode launch, landscape/touch, native picker save round trip, Back and background/resume, performance, visual masking and subjective audiovisual quality require a real build and device. All 71 frontier manifest entries have rights verification pending; no commercial distribution until cleared. Specialist historical review remains open. This is an internal prototype candidate, not a release sign-off.
