# Honor of Empires — Google Play Packaging & Launch Guide (Android 16 / API 36)

## 1. Install Your Generated App Icon & Feature Graphic
1. Save the generated **App Icon** and **Feature Graphic** from chat into `store_assets/`.
2. Run:
   ```bash
   python3 tools/apply_store_art.py store_assets/app_icon.jpg store_assets/feature_graphic.jpg
   ```
   This updates `resources/` (for Android adaptive icons + splash), `src/assets/icons/`, `store_assets/play_store_icon_512.png`, and `store_assets/play_feature_graphic_1024x500.png`.

## 2. Build the Signed Android App Bundle (`.aab`)
Requires Node.js 20+ and Android Studio (with Android 16 / API 36 SDK installed):
```bash
npm install
npm run verify            # runs full JS + simulation + browser smoke suite
npm run android:init      # builds www/, creates android/, generates all mipmap & splash assets
cp android-templates/variables.gradle android/variables.gradle
npm run android:sync
npm run android:open
```
In **Android Studio**:
1. Check `android/app/build.gradle`: confirm `applicationId` matches your package name (default `com.honorofempires.game`), `versionCode 1`, `versionName "1.0"`.
2. In `AndroidManifest.xml`, add `android:appCategory="game"` on `<application>`.
3. Test on a real Android phone (hardware Back button, background/resume audio, vertical zoom rail, sliders, edge-to-edge safe areas).
4. Go to **Build → Generate Signed App Bundle / APK → Android App Bundle (`.aab`)**, create your upload keystore (back it up safely!), and build `app-release.aab`.

## 3. Website Privacy Policy
Upload `store_assets/privacy-policy.html` to your website (replace `[YOUR-SUPPORT-EMAIL@YOURDOMAIN.COM]` first), e.g., `https://yourdomain.com/honor-of-empires/privacy-policy.html`, and paste that URL into Play Console → App content → Privacy policy.

## 4. Google Play Console Store Copy (Ready to Paste)
- **App Name:** Honor of Empires
- **Short Description (79 chars):** Lead a nation from the Ancient Era to the Stars in deep offline grand strategy.
- **Full Description:**
  Forge a civilization across eight distinct eras of history — from Bronze Age warhosts and Classical legions to Renaissance empires, World War II armored fronts, and Galactic supremacy.

  Honor of Empires blends deep grand strategy, living world cartography, and approachable mobile controls into a complete offline campaign:
  • **Living Campaign Map:** Smooth zoom from a crisp political atlas down to era-evolving cities, roads, railways, trade caravans, ocean fleets, and dogfighting air wings.
  • **Eight Eras Driven by Discovery:** Every nation advances through breakthrough technologies, unlocking new governments, faiths, ideologies, World Wonders, and military doctrines.
  • **Command & Army Groups:** Evolve from tribal warbands to multi-corps frontlines with separate Support Attachments, Order of Battle cards, Junior Officers, and one-tap army splitting.
  • **Diplomacy & Rivalry:** Forge alliances, sign trade pacts, run covert ops, denounce rivals, and negotiate full peace conferences.
  • **100% Offline, No Ads, No Tracking:** Full campaigns save locally in compact storage with export/import support.

- **Data Safety Answers:**
  - Does your app collect or share any required user data types? **No.**
- **Google Play Release Requirements (2026):**
  - Target API level: **Android 16 (API 36)** (configured in `android-templates/variables.gradle`).
  - Personal Play Developer accounts require **12+ opted-in closed testers for 14 continuous days** before applying for Production access.
