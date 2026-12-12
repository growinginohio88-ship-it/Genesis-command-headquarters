# Harvest Ready v1.0.1 — Review Package for Muse

**Prepared:** 2026-11-22  
**Package:** `com.genesisentertainment.harvestready`  
**Version:** 1.0.1  
**Type:** Android WebView hybrid (local HTML/JS core)

---

## 1. Executive Summary

Harvest Ready is a focused utility that answers one question for cannabis growers: **“Is this plant in the harvest window?”**

It combines:
- Optional phone photos (trichome close-up, whole plant, calyx)
- Simple self-report (flower week, pistil state, loupe trichome read)
- Transparent, weighted heuristic scoring
- Clear plain-language verdicts with confidence and next-step advice

**Core philosophy (correct):** The phone is decision support. A real loupe is still the gold standard. The app repeatedly surfaces this.

**Current state after this prep:**
- Core logic is solid and offline-first.
- Major size optimization completed (see §4).
- Ready for functional review, device testing, and store-prep decisions.
- Monetization model drafted (see §7) — free core + **$0.99 one-time unlock** + affiliates.

---

## 2. Architecture

```
┌─────────────────────────────────────┐
│  AgeGateActivity (native)           │  ← Hard 21+ gate, shared pref flag
│  “I am 21 or older — Continue”      │
└─────────────────┬───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│  MainActivity + WebView             │
│  loads file:///android_asset/       │
│         index.html                  │
│  + FileChooser / Camera bridge      │
│  + PhotoFileProvider                │
└─────────────────┬───────────────────┘
                  │
┌─────────────────▼───────────────────┐
│  Local HTML/JS app                  │
│  • PHOTO_STEPS (trich / plant /     │
│    calyx)                           │
│  • Canvas color analysis            │
│  • Weighted readiness score         │
│  • Verdict + confidence + advice    │
│  • localStorage journal             │
└─────────────────────────────────────┘
```

**Permissions used:** CAMERA, INTERNET, READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE  
**minSdk:** 24 (Android 7.0+)  
**No backend required** for scoring or journal.

---

## 3. How the Readiness Score Works

### Inputs
| Source              | Weight (when present) | Notes                                      |
|---------------------|-----------------------|--------------------------------------------|
| Loupe trichome read | Highest (0.35)        | clear=15, cloudy=55, mix=85, amber=100     |
| Photo trich estimate| 0.28                  | Only if no loupe; amber ratio from pixels  |
| Pistil state        | 0.30–0.40             | User + optional photo blend                |
| Flower week         | 0.20–0.30             | Centered on typical 8–10 week window       |
| Canopy fade         | 0.15                  | From whole-plant photo                     |

### Verdict bands (simplified)
- **< 30** → Not yet
- **30–49** → Getting close (+ rough days remaining)
- **50–69** → Check trichomes now
- **70–88** → In the harvest window
- **> 88** + strong late signals → Likely past peak

Special overrides exist (e.g. clear trichomes via loupe force “Not yet” even if other signals are high).

### Confidence
Derived from number of photos + presence of loupe or trich photo. Explicitly lowered when key signals are missing. The UI explains *why*.

### Photo analysis (client-side only)
Simple canvas downscale + pixel classification into orange / white / green / fade buckets. No ML model. Transparent and fast, but lighting- and camera-dependent. Correctly treated as secondary to a real loupe.

---

## 4. Changes Made in This Prep Pass

### Size optimization (critical)
Original `assets/index.html` was **~2.4 MB** because 8 sample images were inlined as base64 (with duplication).

**Actions taken:**
- Extracted and deduplicated samples → `assets/samples/` (4 files, ~860 KB total)
- Replaced data URLs with relative paths (`samples/sample_N.ext`)
- New `index.html` size: **~55 KB** (script ~29 KB)
- Original backed up as `index.html.original.bak`

**Impact:** Significantly smaller APK, faster WebView load, far easier code review.

**Note for rebuild:** When re-packaging the APK, ensure the `samples/` directory is included under `assets/`. Relative paths work with the existing WebView file-access settings.

### No logic changes
Scoring, verdicts, age gate, and UX flow are untouched. This pass is structural only.

---

## 5. Strengths

- Extremely clear product question and answer language.
- Honest hierarchy (loupe > photo > calendar).
- Confidence and “why” text reduce over-trust.
- Fully local / privacy-friendly.
- Age gate is present and hard.
- Journal is useful for tracking one plant over successive days.
- Dark/light theme support via CSS variables.

---

## 6. Known Limitations & Risks (for Muse)

| Area                    | Status / Risk                                                                 | Recommendation                          |
|-------------------------|-------------------------------------------------------------------------------|-----------------------------------------|
| Photo trichome accuracy | Phone cameras rarely resolve heads without macro. Estimate is secondary only. | Keep current messaging; later add macro tips or AR guide. |
| Lighting / white balance| Color buckets can shift under different grow lights or phone processing.     | Document; consider future simple calibration step. |
| Strain / autoflower     | Single typical 8–10 week model.                                               | Acceptable for v1; later pack or notes. |
| Google Fonts            | External request (Archivo + IBM Plex Mono). Falls back to system fonts.       | Optional: self-host or drop for pure offline. |
| WebView surface         | Standard file-chooser + camera bridge. Needs device testing.                  | Test on API 24–35, multiple OEMs.       |
| No analytics / crash    | None present.                                                                 | Add lightweight (Firebase or equivalent) before wider release. |
| APK rebuild             | This package contains optimized assets only. Original signing key required.   | Rebuild + re-sign with existing keystore. |

---

## 7. Suggested Monetization Model (keep it super cheap)

**Principle:** Free core forever. Never paywall the readiness score.  
**Decision locked:** One-time unlock at **$0.99**.

1. **Free**  
   Full scoring, photo analysis, basic single-plant journal, age gate.

2. **One-time unlock — $0.99**  
   - Multi-plant profiles / unlimited journal  
   - Export / share  
   - Ad-free  
   - Small set of pro tips or strain notes  

   Rationale: Impulse-buy price. Removes almost all friction while still signaling value and funding ongoing work. Most users who find the tool useful will convert at this level.

3. **Affiliate layer (highest long-term upside)**  
   Contextual, non-pushy placements:
   - After “Check trichomes now” or on the trichome step → quality 30–60× loupe / clip-on macro
   - On result / past-peak → drying racks, curing jars, humidity packs, trim scissors  
   High intent audience; conversion should be strong.

4. **Optional later micro-IAPs** (only if demand appears)  
   Strain window notes, curing checklist, advanced photo guidance — keep these at $0.99 as well.

**Avoid:** Subscriptions for this seasonal utility.

---

## 8. Testing Checklist for Muse / QA

**Functional**
- [ ] Age gate blocks under-21 and persists acceptance
- [ ] Camera capture and gallery picker both deliver images to the three photo steps
- [ ] Skipping any/all photos still produces a result with lowered confidence
- [ ] Loupe selection correctly overrides photo trich estimate
- [ ] All five verdict bands can be reached with reasonable inputs
- [ ] Journal saves, reloads, and clears correctly (localStorage)
- [ ] Sample images load and demonstrate the expected look

**Device / environment**
- [ ] Android 7 through current (especially WebView versions)
- [ ] Dark mode and light mode
- [ ] Low-end devices (image downscale performance)
- [ ] No network (fonts may fall back; core must still work)
- [ ] Different lighting (HPS, LED, natural) and purple/dark phenotypes

**Store / compliance**
- [ ] 21+ rating and age gate alignment
- [ ] Privacy policy (local processing, no account required)
- [ ] Camera / media permission rationale strings
- [ ] Disclaimer near results: decision support, not a guarantee

---

## 9. Recommended Next Actions

**Immediate (this review cycle)**
1. Rebuild APK with optimized `assets/` (index.html + samples/).
2. Device test the checklist above.
3. Implement $0.99 one-time unlock + first affiliate partners (loupes first).

**Short-term polish**
- Self-host or remove Google Fonts for perfect offline.
- Add a one-line permanent disclaimer under the verdict.
- Lightweight analytics (opt-in or basic) for drop-off and verdict distribution.
- Store listing copy + screenshots that lead with “In the harvest window”.

**Later**
- Multi-plant / paid journal.
- Better photo guidance (overlay, examples of good vs bad framing).
- Optional strain notes pack.

---

## 10. File Layout in This Package

```
artifacts/
├── MUSE_REVIEW_PACKAGE.md          ← this document
├── app_logic.js                    ← cleaned scoring + UI logic (~29 KB)
├── apk_extract/
│   ├── AndroidManifest.xml         (binary)
│   ├── classes.dex
│   ├── assets/
│   │   ├── index.html              ← optimized (55 KB)
│   │   ├── index.html.original.bak ← original 2.4 MB
│   │   └── samples/
│   │       ├── sample_1.webp
│   │       ├── sample_2.webp
│   │       ├── sample_3.jpg
│   │       └── sample_4.jpg
│   ├── res/ ...
│   └── META-INF/ ...
└── (original APK remains in attachments/)
```

---

## 11. Reviewer Notes

The product is already coherent and trustworthy in its current form. The main work done here was making it **reviewable and shippable** (size, structure, documentation).

Key questions for Muse:
1. Confirm $0.99 one-time unlock + free core + affiliates is locked.
2. Any required changes to verdict language or confidence thresholds before wider testing?
3. Priority of analytics vs. multi-plant vs. pure size/polish for the next build?

Ready for your review.
