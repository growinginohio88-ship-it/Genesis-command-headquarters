# Harvest Ready — Google Play testing handoff

Package: com.genesisentertainment.harvestready. Candidate: 3.7.3 (373). Approved US list price: USD 1.99, one-time paid download, no ads, subscriptions, or in-app purchases.

## Build and testing
- Verify CI passes and download harvest-ready-debug-apk for physical device smoke testing: cold launch, restart, permission allow/deny, full-screen camera, torch/zoom, gallery/native camera, rotation, background/return, airplane mode, saved checks, deletion, dark-mode display, older and newer Android.
- The CI artifact harvest-ready-unsigned-release-aab is not upload-ready. Sign the release AAB with the developer-controlled upload key, using Android Studio Generate Signed Bundle or jarsigner; enroll in Play App Signing. Never commit keystores or passwords. If an upload key already exists, use it.
- Internal testing is the first Play track. For personal accounts created after November 13, 2023, Google currently requires at least 12 continuously opted-in closed testers for at least 14 days before applying for production access.

## Play Console declarations
- Select Paid, USD 1.99; confirm payments profile, tax and bank verification, fee enrollment. Set app category and support contact.
- Privacy: publish the draft privacy policy at a stable public URL and include that URL in Play Console. In-app privacy text is present. Based on the current manifest (CAMERA, no INTERNET), offline WebView and local storage, proposed Data Safety answer is no data collected/shared; verify actual final artifact/SDKs before certifying. No ads. No user accounts.
- Disclose cannabis-related subject matter accurately, target adults only (app gate 21+), answer IARC questions truthfully, select territories consistent with applicable law. No cannabis sales or referrals. Policy review remains required; approval is not assured.
- Use approved store icon; capture real screenshots of the final UI. Do not imply validated accuracy or guaranteed outcomes. Obtain visual approval and verify other bundled asset licenses. Owner supplied reference photos are illustrative, not scientific validation.

Official guidance: https://support.google.com/googleplay/android-developer/answer/14151465 ; https://support.google.com/googleplay/android-developer/answer/9878810 ; https://support.google.com/googleplay/android-developer/answer/10144311 ; https://developer.android.com/studio/publish/app-signing
