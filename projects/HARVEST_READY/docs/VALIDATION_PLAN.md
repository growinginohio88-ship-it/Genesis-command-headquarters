# Harvest Ready — how we know it works (validation plan)

**Version:** 3.6.0 · **Date:** 2026-12-13

## Short answer
- **The logic does what it says.** It is proven by automated tests. Every combination of answers (week × pistils × trichome read × source) and every photo reading is checked against the app's rules. For example, clear trichomes always give "Not yet", there is never "Ready" without trichome evidence, and photo colour can never give "Past peak". These tests run on every change (`tests/scoring.test.mjs`, GitHub workflow `harvest-ready.yml`).
- **Photo accuracy is not proven yet.** Nobody can honestly claim a phone photo checker is "the best" without measuring it on labelled photos. This plan describes how to measure it, and the repository now includes the tool to do so (`tools/photo-eval.html`).

## What the research says a phone can and can't do
| Finding | Source | What Harvest Ready does with it |
|---|---|---|
| About 30× magnification is needed to tell clear from cloudy, and about 60× is comfortable. A clip-on macro lens (15–30×) plus phone zoom gets there. Trichome heads are about 40–110 µm. | GrowBotiq magnification guide | The trichome step asks for a macro lens or max zoom, side light and a braced phone. The app tells users that without magnification a photo can only show amber. |
| A 2026 study used iPhones with Moment macro lenses (20–30×) and over 14,000 images. Classifying trichomes after detection was 98.6% accurate, but **milky vs clear was the hard part on phones**. | Lorberboym et al., *Agriculture* 16(4):460, 2026 (MDPI) | Photo colour is only trusted for "amber-leaning or not". Clear vs cloudy comes from the grower's own eyes, either through a loupe or by **zooming into their own photo**. |
| **Pistil (stigma) colour was the best single predictor** in that study, and it is easier to capture on ordinary phones. | Same study | Pistils remain the main phone signal, and the bud step now takes up to 3 shots. |
| Blurry patches were filtered out before analysis. | Same study | Only in-focus tiles of each photo are read. The camera shows a live "In focus" cue. |
| Warm overall tones biased the colour readings. | Same study | A warm-cast gate means a grow-light photo can't move the trichome verdict. |
| 25–50 images per location gave more consistent results than 5–10. | Same study | Up to 3 shots of different buds are combined by median, and disagreement between shots lowers confidence. |
| Plant-ID apps (Pl@ntNet) use several views of the same plant, give confidence scores, and reject photos they can't classify. | Pl@ntNet API documentation | Multi-shot, a "Strong / Moderate / Limited" confidence level, and "couldn't read" readings that don't move the verdict. |

**Conclusion:** the closest thing to a reliable phone-only checker today is a **macro-lens photo read by trained eyes or a trained detector**, plus pistil colour. Harvest Ready 3.6 covers the first half: the grower reads their own zoomed photo with on-screen colour cues. The upgrade path is an on-device trichome detector (see Stage 4).

## Stage 1: Logic (done, automated)
- `node --test projects/HARVEST_READY/tests/scoring.test.mjs` runs 9 test groups. Each one is exhaustive over its answer grid plus 16 photo variants per answer.
- Pass criteria: zero rule violations. This is checked in CI on every push to `projects/HARVEST_READY/`.

## Stage 2: Photo accuracy on labelled photos (to do)
**Collect:**
- At least 300 trichome photos and 200 bud photos.
- At least 3 phones (one older budget Android, one recent Android, one iPhone).
- With and without a clip-on macro lens.
- In daylight, under a white LED, and under a grow light (the last should be rejected).
- At least 6 cultivars, sampled every 3–4 days from week 6 to harvest.

**Ground truth, same bud, same day:**
- Trichomes: a 60×+ USB microscope. Count about 50 heads and label the photo clear / cloudy / mix (some amber, under 50%) / amber.
- Pistils: an estimate of the share turned (white / half / mostly / almost), made by two people independently. Where they disagree, a third person decides.

**Run:** open `tools/photo-eval.html` in Chrome, choose the labelled folder, and download the CSV.

**Pass gates for release claims:**

| Metric | Gate |
|---|---|
| Trichome photo, readable rate with macro lens | ≥ 70% |
| Trichome photo, agreement when readable (pale / mix / amber) | ≥ 80% |
| Trichome photo, **reads riper than truth** | ≤ 5% (this is the costly error) |
| Bud photo, agreement within one pistil band | ≥ 85% |
| Grow-light photos accepted as readable | ≤ 5% |

If a gate fails, retune the thresholds in `assets/scoring.js` on 70% of the photos and confirm on the other 30%. Never tune on the photos you report.

**Warning sign from the 4 bundled reference photos:** the microscope image of "cloudy with some amber" currently reads as *pale* (0.11 amber against a 0.18 threshold). That is a single photo and proves nothing. It does show that the threshold is a guess until Stage 2 data exists.

## Stage 3: Verdict agreement with growers (to do)
- Ask 20–30 experienced growers to run a full check and then record when they actually harvested and why.
- Measure how often the verdict matches the grower's loupe-based decision within ±3 days.
- Pay special attention to how often the app says "Ready" when the grower says "not yet". Target: ≤ 5%.

## Stage 4: On-device trichome detector (optional, after Stage 2 data exists)
The study's approach (detect heads, then classify each one) is what would let photo colour stand on its own.

- I tried a hand-tuned "find round heads" detector in this pass and rejected it. It found specular glints, stalk segments and pistil crossings on a whole-plant photo, and it called 30–45% of heads "amber" on a clear-trichome microscope image.
- A real detector needs **training on the Stage 2 photos with head-level labels**. Options are a small YOLO-style model exported to TensorFlow Lite or ONNX and run on the device, so the no-internet promise holds.
- The model must pass the Stage 2 gates before it is allowed to change any verdict.

## Stage 5: Device and release checks (every build)
Run on Android 8/9, 12/13 and 15/16. Test:
- Install, age gate
- In-app camera allow/deny, focus cue, "phone camera app" button allow/deny, gallery
- Back on every screen, including the zoom viewer
- Rotation, and backgrounding mid-camera and returning
- Journal after force-close, airplane mode, keyboard on the plant-name field
- **No Harvest Ready photos in the Gallery**

Record the APK SHA-256 and device list in the release notes.
