# Reconstructed Android wrapper — development only
Original application ID com.genesisentertainment.askthebible, min SDK 24, original versionCode 6 / versionName 1.1.1. Target SDK updated from 34 to 36 to meet current Play update requirements. Candidate code 7/name 1.1.2; confirm highest Play code before release.
Install JDK 17, Android SDK 36 and Gradle 8.13. From this directory run:
```
python3 prepare_release.py "/path/to/verified backup AAB"
gradle :app:assembleDebug :app:assembleRelease :app:bundleRelease
```
The preparation step verifies the exact backup hash and embeds the reader patch and original launcher art. Gradle defaults to Google's sample ad app and banner IDs for BOTH debug and release QA. Release is unsigned unless separately signed using the original upload key. Never distribute the test-ID bundle to production.
For an approved production candidate, supply -PatbProductionAds=true -PatbAdAppId=... -PatbAdUnitId=... -PatbVersionCode=... from the verified AdMob/Play records, then sign with the original upload key outside the repository. Verify AdMob privacy messages, age/audience configuration, app-ads.txt and Play declarations. Do not publish until actual Play score, merged manifest, upgrade path and device tests pass. Retain R8 mapping privately.
The old manifest and DEX confirm the original wrapper used file:///android_asset/index.html, DOM storage/database, a bottom AdView, normal activity lifecycle, and no custom JavaScript bridge. Original exact native sources were not found; this is a source reconstruction, not a byte-identical recovery. Original adaptive icon XML is not restored; the original density-specific PNGs are used pending device review. No SDK/Gradle compiler is available in the current container.
