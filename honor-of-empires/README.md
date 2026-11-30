# Honor of Empires 1.1 test build (merge)

- `web/` is the game: Release 1.0 (from `HonorOfEmpires-1_0-release.aab`) merged with Core Build 0.35 (the claude.ai artifact). What changed is listed below.
- `android-shell/` is the compiled Capacitor app from the Release 1.0 bundle, with the web game removed. It is not edited.
- `.github/workflows/build-honor-apk.yml` puts the two together on every push to an `honor-of-empires/**` branch, builds a universal APK with bundletool and attaches it to the private pre-release **honor-of-empires-test**.

## What the merge contains
- Base: Release 1.0 (all its systems: espionage, galactic war, council, religion, victory, Android back button, music 4.1…).
- From 0.35: jungle terrain and the 0.34 terrain rebalance, natural landmarks, national abilities and the 0.32 nation regrouping, peoples balance, map sprite renderer with status badges, map effects (with a Map Effects setting), era-framed event cards, Smithy/Radar/Shield Generator fixes.
- Kept from 1.0 on the map: historic battle markers, frontlines and encirclement rings, world wonder badges, basic counters option, battle taps.
- New: jungle is Woodland People land except island and sea coasts (no Coastal land inland); 36 boreal territories in Russia, Canada, Alaska and Scandinavia are now arctic; peoples: Coastal 163, Woodland 158, Mountain 154, Plains 154, Desert 108, Arctic 70.
- Fixed: national borders glowing along internal territory lines (unmatched shared edges).
- Art (Gemini round 3): 47 unit and 7 ship cards by exact unit id; map art for 8 more cultures (Sub-Saharan, South Asian, Slavic, Steppe, Pacific, First Nations, Circumpolar, Andean), with three city sizes.

## Install
Download `HonorOfEmpires-1.1-test.apk` from the **honor-of-empires-test** release. It is signed with a test key, so uninstall any Play Store copy of the game first. Android will ask you to allow installs from your browser or file manager.
