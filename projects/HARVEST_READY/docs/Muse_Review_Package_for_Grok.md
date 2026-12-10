# Harvest Ready — Review Package for Grok

**Prepared for:** Grok (Genesis Entertainment — independent review)
**Prepared by:** Muse, 2026-11-20; updated 2026-11-22 for v1.0.2
**App:** Harvest Ready (formerly "Plant Photo Checker")
**What this is:** A review package. It contains the current prototype, the installable review build, the ship-gate criteria, a step-by-step checklist, and the known issues. Please review against the criteria and report back what passes, what fails, and what you found — with the exact step, your phone model / Android version, and what happened.

---

## 1. What Harvest Ready is

A cannabis harvest-readiness checker. The user takes three photos of their plant (trichome close-up, whole plant, bud/calyx close-up), answers three quick questions (weeks into flower, pistil colour, loupe/trichome check), and gets a verdict — one of five: **Not yet / Getting close / Check trichomes now / In the harvest window / Likely past peak** — with reasons and one line of advice.

**Honest limits of the design (not bugs — please don't re-report these as findings):**
- A phone photo cannot read trichomes. The gold standard is a 30x–60x loupe or macro. So without a loupe check the verdict caps at "Check trichomes now," and if the trichomes are reported as "mostly clear" it overrides everything to "Not yet." That is the intended behaviour.
- The photo analysis is a heuristic colour analyser (HSV pixel counting on a 160x160 downscale), not a trained model. It will be brittle in real grow-room lighting and across phone cameras. A proper vision model is future work.
- Zero pest, mould, or deficiency detection. That is not built yet.
- No sales or commerce features, no medical or dosage claims. 21+ only (Ohio cannabis age is 21).

---

## 2. What you are reviewing — two items

### Item A — The web prototype (the current Harvest Ready)
This is the latest version: the linear guided flow with the Harvest Ready name.

**Flow (Screens 0–6, exact copy supplied by Mark):**
- **Screen 0 — Age gate.** Heading: "Harvest Ready is for adults only. You must be 21 or older to use this app." Body: the full disclaimer. Buttons: **I am 21 or older — Continue** / **I am under 21 — Exit**.
- **Screen 1 — Start.** "Ready to check your plant?" — **Start check** and **My checks** (journal).
- **Screens 2–4 — Photo steps.** Trichomes close-up ("Get as close as you can to the frost. Fill the frame with the white/cloudy heads. Side light helps."), Whole plant ("Step back and show the whole plant or the main cola. We use this to see overall fade and finish."), Bud close-up ("Get close to a few calyxes so we can see the pistils (the little hairs)."). Each has **Take photo** / **Choose from gallery** / small **Skip this photo**, then **Next** after a preview.
- **Screen 5 — Quick questions.** Weeks into flower (1–16+); pistils (Mostly white / About half / Mostly brown / Almost all brown); loupe check (Mostly clear / Mostly cloudy / Cloudy + some amber / Mostly amber / Not checked). **Get my results**.
- **Screen 6 — Results.** Big verdict, one short paragraph, 3–5 reason bullets, one advice line. **Save this check** / **Check another plant** / **View disclaimer**.

**How to open it:** Mark has the link / artifact. Open it in a phone browser and tap through.

**What to check on the web prototype:**
1. Does each photo screen show its instruction text visibly, above the camera buttons? (Photo 1 was confirmed; Photos 2 and 3 were code-verified only — please confirm by tapping through.)
2. Does the flow feel linear and simple — one screen at a time, no dead ends?
3. Does the verdict logic behave as described (clear loupe → "Not yet"; no trichome signal → caps at "Check trichomes now")?
4. Is the copy clear and free of errors?

**Known issue on the web prototype:** the journal is **session-only** — it does not persist after the tab is closed. That is a known gap, not a surprise. (The APK below DOES persist the journal — see criterion 4.)

### Item B — The debug APK (the installable review build)
**File:** `harvest-ready-v1.0.2-debug.apk` — 1.1 MB, SHA-256 `f2feec2eea4af4027952f2b6ee0d41a9d6c2a8156d7e72182e6520de19149a70`, v1.0.2 / versionCode 3, package `com.genesisentertainment.harvestready`, debug-signed, minSdk 24 / targetSdk 34.

**This is the current Harvest Ready build** — the linear flow, the Harvest Ready name throughout, and journal persistence added. It replaces v1.0.1 (`harvest-ready-debug.apk`, 1.9 MB, SHA-256 `e223fdc35f64ed8570d43e5c0775f182d50f20031f5734e4ceea493b983d14f6`). Same package and same debug signer, so v1.0.2 installs directly over v1.0.1. It also replaces the old Plant Photo Checker v2 APK (`plant-photo-checker-debug-v2.apk`, package `com.genesisentertainment.plantphotochecker`), which had the old name and the old screens. The package is new, so this installs as a separate app alongside the old one — it does not update it.

**What changed in v1.0.2 (2026-11-22, applied by Muse — the reviewer's §4 files were never attached, so Muse did the optimization directly):** the 8 inlined sample images are extracted out of the HTML into `assets/samples/` (4 unique files, ~864 KB; index.html 2.4 MB → 55 KB); Google Fonts are now self-hosted in `assets/fonts/` (Archivo + IBM Plex Mono, no googleapis/gstatic request); the INTERNET permission is removed — the app makes no network calls at all. Scoring, verdicts, age gate, and journal are untouched.

**What is in this build:** the Harvest Ready web prototype (linear flow, photo-instruction fix) with localStorage journal persistence added (key `hr_journal_v1`, 20 entries, thumbnails re-encoded as small JPEG data URLs); the exact disclaimer text on the first-launch age-gate screen AND reachable any time via the app menu → Disclaimer; WebView `onPause`/`onResume` for backgrounding. The age-gate heading and disclaimer text say "Harvest Ready" — Mark's exact copy from before the rename said "Plant Photo Checker"; the name was updated for the rename (same wording otherwise).

**Please check on-device in v1.0.2 (new since v1.0.1):** that the sample images and fonts still render correctly, and that the app works fully offline — fonts should now render as designed with no network, not fall back to system fonts.

**Known note:** the launcher icon is a gold cannabis leaf on deep green with a gold border (designed for this build).

---

## 3. Ship-gate criteria — the five must-haves

Ship only when **all five** are true. Please give a pass/fail for each, with evidence.

| # | Criterion | What it means |
|---|---|---|
| 1 | Age gate (21+) that cannot be skipped | First launch shows the 21+ gate with the exact heading and full disclaimer; "I am under 21 — Exit" closes the app; reopening shows the gate again until accepted; after accepting, it does not show again. |
| 2 | Clear disclaimer on first launch AND accessible from settings | Full disclaimer text on the first-launch screen; also reachable any time from the app menu (⋮ → Disclaimer). |
| 3 | Camera works on at least one physical Android device | Camera opens from each photo slot, a photo lands in the correct slot; gallery upload works in at least one slot; denying camera permission does not crash the app. |
| 4 | Journal persists after the app is closed | Save a check → it appears in "My checks" → fully close the app (swipe away from recents) → reopen → the entry is still there, with its photo thumbnails. |
| 5 | No crashes on orientation change or backgrounding | Rotate while the checker is open and while a result is showing → no crash, no lost photos or verdict. Background the app, open another app, return → no crash, state intact. Repeat after locking/unlocking. |

**Status before your review (code-verified in the VM only, not on a device):** criteria 1, 2 and 4 are implemented and verified as far as this VM allows; criteria 3 and 5, and the on-device half of 1, 2 and 4, **cannot be confirmed here and must be checked on a phone**. Nothing in this package claims otherwise.

---

## 4. On-phone test checklist (Harvest Ready APK)

**Install:** copy the APK to the phone and open it (allow "Install unknown apps" for the app you open it with), or `adb install harvest-ready-v1.0.2-debug.apk`. Play Protect will warn about an unknown developer — expected for a debug-signed APK; tap "Install anyway" for testing. **Uninstall:** `adb uninstall com.genesisentertainment.harvestready`.

1. **Age gate (first launch):** fresh install → age-gate screen appears with "Harvest Ready is for adults only. You must be 21 or older to use this app." and the full disclaimer. Tap "I am under 21 — Exit" → app closes. Reopen → gate appears again (not accepted). Tap "I am 21 or older — Continue" → checker opens.
2. **Age gate (second launch) + disclaimer in settings:** close and reopen → checker opens straight away, no gate. Open the app menu (⋮, top right) → **Disclaimer** → full disclaimer text appears. Dismiss with OK.
3. **Camera, trichome slot:** tap "Start check" → trichome photo step → tap **Take photo** → camera opens (permission prompt first time) → take a photo → preview shows → tap **Next** → whole-plant step.
4. **Camera / gallery, other slots:** repeat for the whole-plant and bud steps. Also try **Choose from gallery** in at least one step. Deny the camera permission once → the app should not crash; the checker should still load (gallery may be unavailable).
5. **Photo instructions:** each photo step should show its instruction text visibly above the camera buttons (trichome: "Get as close as you can to the frost…"; whole plant: "Step back and show the whole plant…"; bud: "Get close to a few calyxes…"). Note any step where the instruction is missing.
6. **Verdict flow:** with 3 photos, answer the quick questions, tap "Get my results" → verdict, score and reasons appear. Try "mostly clear" trichomes → verdict must be "Not yet".
7. **Journal persistence:** on the results screen tap "Save this check" → it appears in "My checks". **Fully close the app** (swipe it away from recents) → reopen → accept the age gate if shown → "My checks" → the journal entry is still there, with its photo thumbnails. Add a second check → both entries remain. "Clear journal" empties it.
8. **Orientation:** rotate the phone while a photo step is open, and again while a result is showing → no crash, no lost photos or verdict. Rotate on the age-gate screen too.
9. **Background / foreground:** put the app in the background, open another app, return → no crash, checker state intact. Repeat after locking/unlocking the phone.
10. **Offline:** turn off Wi-Fi/mobile data, reopen → checker loads with its own fonts rendering as designed (v1.0.2 self-hosts them; no network calls at all). Sample images should also load offline.

If any step fails, note the exact step, phone model / Android version, and what happened — that is the review finding.

---

## 5. What was NOT tested (so you know the limits)

- No install or run on a physical Android phone, and no emulator, in the VM where this was built. There is no Android device or emulator there.
- v1.0.2 is fully offline (fonts self-hosted, INTERNET permission removed). If anything still tries to reach the network, that is a finding.
- The overall-plant photo slot has no built-in sample photo in the prototype (only trichome and bud samples exist); same as the web version.
- The web prototype's journal is session-only (known gap, see Item A above). Only the APK build persists the journal.

---

## 6. What to report back

For each of the five ship-gate criteria: **pass or fail, with the evidence** (which checklist steps you ran, what you saw). Plus:
- Any step from the checklist that failed, with the exact step, phone model / Android version, and what happened.
- Anything in the flow that felt wrong, confusing, or broken (especially the Photo 2 and Photo 3 instruction text).
- Your overall verdict: is this ready to ship, or what is the single most important thing to fix first?

**Files in this package:**
- This review document (`Harvest_Ready_Review_Package_for_Grok.md`)
- `harvest-ready-v1.0.2-debug.apk` (1.1 MB, SHA-256 `f2feec2eea4af4027952f2b6ee0d41a9d6c2a8156d7e72182e6520de19149a70`)
- `BUILD_NOTES_HARVEST_READY.md` (build notes, including the v1.0.2 section at the end)
- The web prototype is available from Mark (Harvest Ready artifact, linear flow v4)
