# Plant Recon Lite and Premium monetization

## Product experience

### Lite — free
- Plant identification, the North American catalog, safety information and offline operation remain available.
- Users can identify plants at will; advertising does not impose a scan limit.
- An anchored adaptive banner appears at the bottom of eligible pages when online and consent permits ads: scan results, the Encyclopedia and search, plant details, the Journal/upgrade page, Settings and Credits (owner decision, 2026-12-28).
- Banners are hidden during live camera scanning, image processing and on a scan result that carries a danger warning. The general advice on every result ("do not eat this", "no safety information has been reviewed") is not a danger warning. `AdPlacement` holds these rules.
- The banner uses the standard anchored adaptive height (about 60 dp on a phone), not Google's newer large one (about 130 dp).
- The banner's full height is held from the moment a page opens and is kept if the ad is slow, fails or goes offline, so the page never moves. A page opened offline, or after consent was refused, holds no space. Buying Premium removes it at once.
- One interstitial may appear after every second successful online identification, only after the result is visible and the user chooses New scan.
- Every scan that names a likely plant counts. Since 0.3.2 that is nearly every plant photo, whatever its percentage. Photos without a plant, failed scans and unavailable results do not count.
- Ads require validated internet and UMP consent. Going offline removes the banner and loaded interstitial, resets the pair counter and never queues missed ads for later.
- If the second result carries a danger warning, its interstitial is skipped, not saved for later.
- If an interstitial is not ready at the natural transition, skip it. Never hold the user on a result screen.

### Premium — US $1.99 one-time purchase
- Google Play product ID: `plant_recon_premium`.
- Non-consumable, permanent purchase; no subscription.
- Unlocks the personal Journal, including saved identifications, photos and notes.
- Removes both banner and interstitial advertisements.
- Identification, safety information and offline use remain free.
- The app displays the price returned by Google Play when available; the $1.99 fallback is display-only and Google Play controls the actual price.
- Users can restore a previous purchase. A verified entitlement is cached for offline use.

### First launch
A single dismissible welcome dialog offers two clear choices:
- Explore Premium to remove ads and unlock the Journal.
- Continue with Lite to identify plants at will with bottom banners and occasional interstitials.

The choice is shown once and Premium remains accessible from the Journal tab, the Settings screen and the result's Journal action.

## AdMob production configuration

The three IDs are set in `android/gradle.properties`.

- `plantReconAdMobAppId`: `ca-app-pub-7877504044311288~7843603362`
- `plantReconBannerAdUnitId` (`ReconBanner`): `ca-app-pub-7877504044311288/8586315720`
- `plantReconInterstitialAdUnitId` (`ReconInterstitial`): `ca-app-pub-7877504044311288/9308728275`

Debug builds use Google's official demo App ID and test banner/interstitial units. Release builds—including the Google Play closed-testing build—use the owner's production App ID and ReconBanner/ReconInterstitial units by default. Set `-PplantReconProductionAds=false` for any copy installed by hand; the test-phone APK that CI builds uses it, so tapping its ads is harmless. Register developer devices as AdMob test devices before inspecting production-unit ads; never click live ads.

The developer website is `https://www.genesis-entertainment.com/`. The exact publisher declaration supplied by the owner must be served as plain text at the website root:

```text
https://www.genesis-entertainment.com/app-ads.txt
google.com, pub-7877504044311288, DIRECT, f08c47fec0942fa0
```

A copy inside the app or repository alone does not complete AdMob verification. Website files are staged in draft PR #241; this URL is not live until that site is deployed and independently checked.

## SDK and privacy

- Google Mobile Ads Next-Gen SDK 1.7.0.
- Google User Messaging Platform 4.0.0. Consent is refreshed before the ad SDK is initialized. Settings exposes the privacy-options form when UMP requires one.
- Google Play Billing Library 9.2.1.
- NetworkMonitor requires Android's validated-internet capability before ad initialization, loading or display.
- GMA Next-Gen's automatic coarse-location collection is explicitly disabled with `RequestConfiguration.setCoarseLocationCollectionEnabled(false)`. Plant Recon does not attach plant photos, scan results, searches, journal entries or GPS coordinates to ad requests. Google may still process technical/ad identifiers, IP address (and approximate location inferred from it), ad interactions and diagnostics for ad delivery, measurement and fraud prevention.
- Plant Recon's intended public privacy-policy URL is `https://www.genesis-entertainment.com/plant-recon-privacy.html`. It is staged in draft PR #241 and is not live until deployment is verified.
- UMP messages and Play Console Data safety/ads declarations must be completed before release.

## Purchase verification

Ads wait until Google Play has answered whether this account owns Premium. If Play is missing or answers with an error, free use goes ahead with ads; a verified purchase saved on the phone still keeps them off.

The app verifies the Play purchase signature on-device with the Play Console RSA public license key before granting or acknowledging the entitlement. The public key is `plantReconPlayLicenseKey` in `android/gradle.properties`; never commit private signing keys or passwords. The purchase button stays disabled until the product is active in Play Console.

This client-side signature check is not a substitute for a secure server. Before scaling sales, add server-side purchase-token verification and Real-time Developer Notifications.

## Remaining Play Console setup

1. Create and activate the one-time in-app product `plant_recon_premium` at US $1.99.
2. Add license testers and verify purchase, acknowledgement, restore, pending purchase, refund and revocation behavior through an internal testing track.
3. After website deployment is verified, add `https://www.genesis-entertainment.com/plant-recon-privacy.html` as the public privacy-policy URL.
4. Configure UMP consent messages and the privacy-options entry point in AdMob.
5. Complete the app's advertising and Data safety declarations.
6. Confirm `https://www.genesis-entertainment.com/app-ads.txt` serves the exact publisher declaration above.

## Build and release controls

- This monetization work is based on Claude's Plant Recon 0.3.0 source candidate at commit `242c54aaf8635d4f4e3bfc9d810f19662596afe8`.
- The implementation branch increments the Android version to 0.3.1 (version code 5).
- Claude's signed 0.3.0 baseline in the official Drive records a 103,329,882-byte AAB and a 111,698,147-byte test-phone APK. This is the pre-monetization baseline; the 100 MB raw APK target was already exceeded.
- The normal PR CI size report omits private `-PplayTestAssets` model/photo assets. It is useful for measuring SDK/code overhead only and is not a full-app size pass.
- With the full private assets, 0.3.1 is a 98.2 MB download on a typical phone (CI run 52190218620). 100 MB is the project's own ceiling; Google Play's limit for the base module is far higher. Do not modify or re-compress the recognition model/data as part of monetization work.
- No merge, signing or publishing is performed by this change.
- Final full-app size verification remains a release gate; any optimization that changes recognition assets or quality must be separately approved.
