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

## Google Play (version 1.1, versionCode 2)
The workflow also builds `HonorOfEmpires-1.1-play.aab`, the file Google Play takes. Play only accepts it signed with the
game's upload key (the key that signed Release 1.0: `CN=Honor of Empires, O=Genesis Entertainment`,
SHA-1 `D8:1D:18:26:2E:62:22:C1:01:80:03:D5:DD:49:FE:3B:C4:94:D1:D1`). Add these repository secrets
(Settings → Secrets and variables → Actions) and re-run the workflow:

| Secret | Value |
|---|---|
| `HOE_UPLOAD_KEYSTORE_B64` | the upload keystore (.jks) as base64 |
| `HOE_UPLOAD_STORE_PASS` | keystore password |
| `HOE_UPLOAD_KEY_ALIAS` | key alias |
| `HOE_UPLOAD_KEY_PASS` | key password (if different) |

Without them the bundle is published as `HonorOfEmpires-1.1-UNSIGNED.aab`, which Play rejects.
To bump the version for the next upload: `python3 tools/set_version.py android-shell/base/manifest/AndroidManifest.xml --code 3 --name 1.2`.
Music was re-encoded to ~32 kbps Opus to keep the app under 100 MB.
