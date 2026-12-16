# GSI-006 — separately installable internal research APK
This is an internal test package, not a production candidate. Application ID com.genesisentertainment.askthebible.gsiqa; label Ask the Bible GSI TEST; test advertising IDs only; debug signing. No production AAB, upload signing material, or live advertisements. The experimental asset cannot be built with the production configuration. The production app remains untouched.
## Device test gate
1. Install the research APK alongside the published app. Verify both launch and retain independent data.
2. With airplane mode enabled, search for "I have a grudge against somebody who wronged me", "I lost my job and cannot pay the rent", and "I feel lonely and cannot sleep at night". Inspect optional Related Scripture and open its references.
3. Check exact references, quotations, explicit speaker searches, invalid input and both reader scrolling directions. Compare GSI suggestions against the existing app; verify no text or speaker invention. Note the outstanding pre-GSI range UI regression if reproduced.
4. Check cold start, search latency, scrolling, rotation, resume, status bar, bottom banner area and test-ad behavior on at least two devices. Record Android version, device and measurements. Do not use live ads.
5. Independent paired review GSI-005, context/attribution approval, privacy and crisis/medical query review must pass before production integration. Do not use this APK for Play publishing.
