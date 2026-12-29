# Premium and reward ads

**Decided by the CEO, 27 and 28 December 2026.** A free part, one Premium purchase for $2.99, a reward ad when the player asks for one, and a small banner on the title page and under the pages of the free game.

| | Free | Premium, $2.99 once |
| --- | --- | --- |
| Tutorial (War for the Isles) | yes | yes |
| Starts of 4500 BC and 1200, played to the end | yes | yes |
| Starts of 1500 BC, 200 BC, 1600, 1871, 1930 (or 2026) and 2050 | look, not start | yes |
| Merchants' gift: half a turn of gold income, once every 10 turns | for watching an ad | without an ad |
| Volunteers: 6 warriors or spearmen, later 8 militia, once every 20 turns | for watching an ad | without an ad |
| Banner, 320 by 50, on the title page and under the pages | yes | none |
| Later story campaigns and art packs | some are free for everybody | some are premium packs, sold on their own |
| Saved campaigns | always open | always open |

The banner never stands over the map, a battle, an event, the tutorial, the campaign setup or a purchase. No ads between turns. Nothing else is for sale until the first premium pack is made; the game must then say so before anybody buys Premium. Rivals and victories are the same for everybody.

## How it is built

- `web/src/ui/store.js`: what is free, the Premium page. `web/src/sim/gift.js`, `web/src/ui/gift_card.js`: the gift, on the page that opens from the gold number.
- `native/android-templates/HoeStorePlugin.java`: Google Play Billing 9.2.1, Google Mobile Ads 25.4.0, consent (UMP) 4.0.0. The signed receipt is kept and checked at every start, so buyers play offline; a refund ends Premium.
- `native/android-templates/store.properties`: the values below. Prices are set in Play Console and shown as Google sends them.
- `web/src/ui/ad_banner.js`: when a banner may be seen, and the room it gets. Google's small fixed size, below everything that can be tapped.
- In a browser there is no store and everything is open.
- **Test APK:** a pretend purchase that charges nothing, and Google's demo ads. The Premium page has a link to become a free player again.
- **Until the license key is filled in**, the Play bundle has no store and is entirely free. Its file name says `STORE-NOT-SET-UP`. Do not publish that one.

## What only the owner can do

1. **Play Console, payments profile.** Needed once before anything can be sold.
2. **Play Console, a one-time product** of the app: product ID `honor_premium` (exactly so; it can never be changed), name "Premium", price $2.99, active. Play may ask for a first upload to a test track before it allows products.
3. **Play Console, license key**: on the monetization setup page of the app. It goes into `playLicenseKey`.
4. **AdMob, a new app** "Honor of Empires" with one **rewarded** and one **banner** ad unit. The app ID (with `~`) goes into `admobAppId`, the unit IDs (with `/`) into `rewardedAdUnitId` and `bannerAdUnitId`. **Received 28 December 2026.** An ID of the wrong kind shows no ad, so the first live test must see both kinds.
5. **AdMob, privacy messages**: publish the European consent message for this app, or players there will not be shown ads.
6. **Play Console, app content**: contains ads: yes. Advertising ID: yes, for ads. Data safety as in `PRIVACY.md`. Audience 13 and over. Privacy page: a public web address with the words of `PRIVACY.md`.
7. **License testers** in Play Console: add your own Google account, install from the test track, and buy Premium once. Testers are not charged.

These values are public in any published app and may stand in this repository. Passwords, signing keys and bank details may not.
