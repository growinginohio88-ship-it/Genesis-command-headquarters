# Releasing Honor of Empires 1.0 on Google Play

## The bundle
`HonorOfEmpires-1.0-release.aab` — package `com.honorofempires.game`, version 1.0 (code 1), target and compile SDK 36,
minimum SDK 24, about 93 MB (music is 40 kbps Opus in WebM). Signed with the upload key below.

## Upload key (keep it safe)
- File: `honor_of_empires_upload.jks` (PKCS12), alias `upload`, RSA 4096, valid until 2056.
- Password: in `UPLOAD_KEY_PASSWORD.txt` (store and key use the same password).
- Certificate SHA-256: `DD:B1:71:62:77:DB:27:3C:1A:A0:09:91:67:A9:43:97:EB:8C:0F:14:45:91:B1:33:74:8E:35:07:31:5F:19:4A`
- Back the file and password up in two places (a password manager plus an offline copy). Every future update must
  be signed with this key. Enrol in **Play App Signing** when you create the app (the default): Google then holds the
  app signing key, and if this upload key is ever lost, Play support can reset it.

## Building future versions yourself
```bash
HOE_KEYSTORE=/path/honor_of_empires_upload.jks HOE_KEYSTORE_PASS='…' HOE_KEY_ALIAS=upload \
HOE_VERSION_CODE=2 HOE_VERSION_NAME=1.0.1 ./build_android_release.sh
```
Raise `HOE_VERSION_CODE` by one for every upload. The script stops if Capacitor did not place the game where the
app loads it (the cause of the blank-screen bundle) or if the Capacitor plugins were not synced.

## Before you press Publish
1. **Test on a real phone first.** Play Console → Testing → Internal testing → upload the .aab → install from the
   opt-in link. Check: the menu appears, a campaign starts, music plays, saving and Continue work.
2. **Privacy policy:** replace `[YOUR-SUPPORT-EMAIL@YOURDOMAIN.COM]` in `store_assets/privacy-policy.html`, host it,
   and paste its URL into App content → Privacy policy.
3. **Store graphics:** icon `store_assets/play_store_icon_512.png`, feature graphic
   `store_assets/play_feature_graphic_1024x500.png`. Phone screenshots (1080×1920): `store_assets/screenshots/`.
4. **App content forms:** Data safety → "No data collected or shared"; content rating questionnaire (strategy game
   with non-graphic warfare); target audience 13+; no ads.
5. **New personal developer accounts:** 12+ testers opted in to a closed test for 14 days before production access.

## Known limitation of this 1.0 bundle
It was repacked from your uploaded build, whose native code did not include the Capacitor App, Splash Screen and
Status Bar plugins, and those can only be compiled in on a machine with the Android SDK. In 1.0 the Android **Back
button closes the app** rather than closing panels. Nothing is lost when it does: the game now saves itself the moment
the app is hidden or closed, including orders queued this turn, and Continue picks up exactly there. Music pauses
when the app is in the background. The next build made with `build_android_release.sh` (which runs `npm install` and
`cap sync`) includes the plugins — ship that as 1.0.1 (version code 2).
