# Plant Recon launch monetization

## Approved launch rules

### Free version

- Plant identification, the North American catalog, safety information and offline operation remain free.
- No banner ads.
- Show one interstitial after every second successful online identification.
- A successful identification is an Identified or GroupLevel result. Failed, inconclusive, unsupported and unavailable results do not count.
- The result must already be visible. The interstitial is offered only when the user chooses New scan (or leaves the result through the equivalent back action).
- Never show an ad during scanning, processing, before results, or while a warning/critical safety notice is being shown.
- Ads require validated internet and UMP consent. If offline, no ad request is made and no ad is shown.
- Offline identifications do not count toward the ad frequency. Losing internet clears the current ad and resets the pair counter. No missed ad is saved or replayed after reconnecting.
- If an ad is not ready at the natural transition, skip it. Do not hold the user on the result screen and do not queue it.

### Premium

- One permanent Google Play in-app product: plant_recon_premium.
- US launch price: **$1.99**, one-time, non-consumable; no subscription.
- Unlock the personal Journal, including saving identifications, photos and notes.
- Remove every advertisement permanently.
- Identification, safety information and offline operation remain free.
- The price shown in the app comes from Google Play when available, so users see their local currency. The $1.99 fallback is display-only; Google Play controls the actual price.

## Implementation

- Google Mobile Ads Next-Gen SDK 1.7.0 for interstitials.
- Google User Messaging Platform 4.0.0; consent is refreshed before ad SDK initialization. Settings exposes the privacy-options form when UMP says it is required.
- Google Play Billing Library 9.2.1; the app queries the one-time product, launches purchase, acknowledges completed purchases, restores ownership, and caches the entitlement locally for offline use.
- NetworkMonitor requires NET_CAPABILITY_VALIDATED. Ads are not initialized, loaded or shown without validated internet.
- The ad frequency counter is stored locally, but resets when the device goes offline, Premium is active, or consent does not permit ads. The current-result pending state is in memory only.
- Plant Recon does not attach plant photos, scan results, searches, journal entries or GPS coordinates to ad requests. Google may process technical/ad identifiers, IP address, approximate location (including IP-derived location), ad interactions and diagnostics for ad delivery, measurement and fraud prevention.

## Configuration still required before public release

Debug builds use Google's official demo App ID and interstitial test unit ID. Release builds default to an empty interstitial unit, so they do not request or show ads until a unit ID is supplied. The AdMob App ID defaults to Google's demo ID. These are development/testing defaults and do not generate publisher revenue.

Set the publisher's real IDs and Play Console public license key in the release build environment:

- plantReconAdMobAppId
- plantReconInterstitialAdUnitId
- plantReconPlayLicenseKey (the Play Console RSA public license key used for client-side signature verification)

They can be passed as Gradle properties, for example:

./gradlew :app:bundleRelease -PplantReconAdMobAppId=... -PplantReconInterstitialAdUnitId=... -PplantReconPlayLicenseKey=...

Also create and activate the one-time Play Console product plant_recon_premium at US $1.99. Use a Play internal-testing track and license testers to verify purchase, acknowledgement, restore, pending purchase and refund/revocation behavior. Do not publish while the Google demo App ID is still configured, before the release ad unit and RSA public license key are supplied, or before the Play product exists.

Before release, publish a public privacy-policy URL, configure UMP messages and the privacy-options entry point in AdMob, and complete the Google Play Data safety and ads declarations for the Google SDKs. The in-app privacy policy has been updated, but the Play Console declarations and public URL still need to match it.

The app verifies the Play purchase signature on-device with the public RSA license key before granting or acknowledging the entitlement. This is a client-side check, not a substitute for a secure server. Before scaling sales, add server-side purchase-token verification and Real-time Developer Notifications.
