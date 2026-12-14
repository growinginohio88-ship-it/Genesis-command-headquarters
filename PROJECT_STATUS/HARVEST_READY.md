# Harvest Ready — Current Status

Last updated: 2026-12-14 — v3.7.3 release preparation

## Canonical source
`projects/HARVEST_READY/`: offline web app (`assets/`), Android WebView project (`android/`),
scoring tests (`tests/`), photo accuracy harness (`tools/`), docs. `source/` is a historical v1 extraction only.

## Gates
| Gate | State |
|---|---|
| Master review of v3.5 package | Done (`docs/REVIEW_v3.5.md`); all blockers fixed in source |
| Scoring guardrails | Passing: `node --test projects/HARVEST_READY/tests/scoring.test.mjs` (9/9), in CI |
| Android build | v3.7.0 pending CI; v3.6.0 passed in CI (`.github/workflows/harvest-ready.yml`): Gradle debug APK, target API 36, install-format check |
| Browser verification | v3.7.0 pending visual regression; v3.6.0 done at 390×844 (all screens fit, camera/gallery/multi-shot/zoom/back/journal) |
| Physical-device test | **Not done** — checklist in `android/README.md` |
| Photo accuracy on labelled photos | **Not done** — `docs/VALIDATION_PLAN.md` Stage 2 |
| Release signing (upload key, AAB) | **Not done** — keys stay outside GitHub |
| Reference photo licensing | Five replacement photos owner-confirmed and integrated; historical files and other art/font rights audit remains |
| Privacy policy, Data safety, cannabis listing/content rating | In-app disclosure and public policy draft prepared; hosting, declarations and review remain |

## Previous verified test build
- v3.6.0 (versionCode 360), debug-signed, built 2026-12-13 with `android/build-apk.sh`
  SHA-256 `56cf1fd0cf2e581d2b23b7ca7fac4c670e5b9539662233a2064f67d7c1eaef3c`.
  Stored in the project files (not in Git). CI also uploads a Gradle-built debug APK artifact per push.
- Not release-certified.

## v3.7.0 UI candidate
- Approved generic agricultural sunrise/checkmark icon; no cannabis leaves or buds in the launcher artwork.
- Explicit light botanical theme independent of OS dark mode, revised typography, cards and controls; full-width responsive content and light system-bar treatment with safe insets.
- Existing flow, scoring, camera, journal and offline architecture retained. No new payment SDK or advertisements.
- Paid-download launch price approved by CEO: USD 1.99; actual pricing and payment onboarding remain in Play Console.
- Requires new CI result, visual approval on real devices, release signing and remaining compliance gates before publishing. Reference photo rights remain open; no accuracy claim has been validated.

## v3.7.1 startup compatibility hotfix
CEO reported an issue on launch of v3.7.0; no device trace was supplied. Remove newly introduced native window/darkening API calls, restore v3.6-style insets, retain light theme and approved icon, and load start URL if WebView restoration returns null. Pending CI and physical-device confirmation; root cause not yet proven.

## v3.7.2 full-screen camera
- Camera preview occupies the entire available Android content viewport, with accessible overlay controls, measured control clearance, zoom, torch, gallery and phone camera retained. Prevent stale camera streams after leaving/backgrounding, and enable capture once the video has loaded. Scoring logic and native startup unchanged.
- v3.7.1 CI passed; v3.7.2 requires CI and phone verification.
- Reference photo rights remain OPEN. Current active sample credits identify Essential & Pure, Dutchie, Overgrow and Herbie's Head Shop. Earlier Muse package documents mention four sample images but no verified CEO-owned replacements; do not certify rights until original files and ownership are confirmed.

## v3.7.3 release preparation
- Full-screen camera v3.7.2 CI completed successfully (run 49321061623); device startup/camera testing remains outstanding.
- Five selected reference photographs supplied by the CEO, who confirmed ownership on 2026-12-14 and authorized app use. Current reference files and credits replaced. Metadata-stripped package retained privately in Drive. Hash manifest in docs/reference-photos.sha256. Captions are illustrative, not validated ground truth.
- Privacy disclosure added to the app disclaimer. Public policy draft and Play Console release checklist prepared; confirm public contact and host policy before submission.
- CI builds debug APK plus unsigned release AAB. Signing with the owner's upload key and Play App Signing enrollment remain required. Do not submit an unsigned bundle or a debug APK.
- New build, device verification, asset rights audit (other branding/fonts/historical content as applicable), and independent accuracy validation remain gates. No Play review outcome assumed.
