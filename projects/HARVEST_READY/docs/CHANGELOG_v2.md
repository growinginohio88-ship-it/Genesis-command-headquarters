# Harvest Ready v2 — simple, beautiful, accurate-as-possible pass
**Date:** 2026-12-11 · Based on Genesis HQ main `4807eb2` deep review.

## Camera & gallery
- In-app camera (getUserMedia, rear camera): framing guide per step, big shutter,
  torch + zoom controls where the phone supports them, cancel/gallery/native-camera fallbacks.
- Gallery picker on every step; native capture fallback when in-app camera is unavailable/denied.
- Native shell requirements: see `docs/ANDROID_CAMERA.md` (WebViewAssetLoader secure
  context, permission request handling, file chooser, device checklist). **The APK must be
  rebuilt with that shell work before in-app camera works on a phone.**

## Accuracy guardrails (enforced in code, tested)
- No trichome evidence (loupe or readable trichome photo) → verdict caps at
  "Check trichomes now". "In window"/"Past peak" unreachable on pistils+calendar alone.
- "Past peak" requires a mostly-amber loupe read. Clear loupe always = "Not yet".
- Cloudy+amber / amber loupe = window, unless wildly discordant with week+pistils,
  which surfaces a conflict (check buds, not sugar leaves) instead of averaging.
- Trichome photo colour faces the strictest gate (quality, coverage, warm-cast,
  dark-share); unreadable photos say so and don't move the verdict. Sample photos are
  reference-only and no longer scored (the old "clear" sample read as amber).
- Centre-crop analysis, 2D sampling, blur/cast/coverage quality gates, white-light
  guidance on every step, photo-vs-grower disagreement surfaced (grower wins).
- Removed score/100 and days-remaining false precision; signal bands + evidence-based
  confidence instead. Week is now an explicit choice (no silent default).

## Interface & art
- Brand inside the app: trichome-in-loupe mark, wordmark, macro heroes, warm paper palette.
- "In the harvest window" is now solid amber with dark ink — unmistakable vs "Check trichomes".
- New launcher icon set (trichomes in loupe ring, no leaf, no inner frame) + `assets/icon.svg`.
- Photo order bud → whole plant → trichomes (most phone-reliable first), example image per step.
- Journal: plant names, verdict chips, single delete, confirm-to-clear, verified save,
  30-entry cap stated, year in dates. Draft check survives reload (resume/discard).
- Accessibility: focus management, modal trap/Escape, native radio pills, live region,
  contrast fixes, safe-area padding, reduced motion.

## Still open before store release
1. Rebuild/sign APK with the Android shell work in `docs/ANDROID_CAMERA.md`; device-test
   camera, gallery, denial paths, rotation/backgrounding, journal persistence, airplane mode.
2. Confirm current Play target SDK at upload (previously API 34).
3. Sample/reference photo licensing: credit line is not a licence — license or replace all
   four images and keep a rights record.
4. Adaptive icon background colour `#0f2416` must be supplied in the rebuilt Android project.
5. Privacy policy + cannabis listing/age-rating review against current Play policy.

## v2.1 polish (2026-12-12)
Last-check card on Home, share/copy result, specific retake guidance (dark/blurry/
cast/background), centre-read crop guide on previews, camera rule-of-thirds grid +
tap-to-focus ring + haptics, loupe colour dots + selected checkmarks, verdict pop +
animated meter, journal trend vs previous check of same plant, "when to check"
timeline in Learn, entrance motion (reduced-motion safe), small-screen verified.

## v3 visual-first (2026-12-12)
Professional, minimal-reading redesign: full-bleed heroes, 3-step visual strip on
Home, photo steps led by example imagery with one-line instructions, one question
per screen with tap-to-advance (week number grid, pistil colour bars, loupe colour
dots, reference image per question), verdict-first results with "Why?" collapsed,
trimmed copy throughout. Scoring/camera/journal unchanged from v2.1.

## v3.1 professional polish (2026-12-12)
SVG icon set replacing emoji, camera top bar + clean control row, photo-processing
spinner, toasts, confidence pill, signal icons, quality dots, stage chips overlaid
on field-guide imagery, journal count + empty-state mark, screen/image motion,
press states. Dark mode verified.

## v3.2 Genesis Cultivator brand (2026-12-12)
Channel emblem (stone ring, seedling, cross sunburst, roots over ammonite fossil,
mountains) extracted from @TheGenesisCultivator avatar, used as app logo, launcher
icon set, journal/result brand marks. Channel banner heads the field guide with a
matching symbol strip (seedling, roots, fossil, mountains, faith). Gold ring
accents; "by The Genesis Cultivator — Growing Faith · Exploring Creation".
Brand assets in assets/brand/ (emblem webp, banner jpg).

## v3.3 verdict + field guide (2026-12-12)
Removed confusing symbol tiles. Verdict gets Genesis emblem seal overlapping a
gold-framed badge; buttons renamed in plain words (Save to My checks / Share
result / Change answers). Field guide rebuilt as visual scales: trichome stage
dots (clear/cloudy/cloudy+amber/amber) over gradient track, pistil white-to-brown
scale, when-to-check progress bars, Check-my-plant CTA.

## v3.4 ripeness verdict badge (2026-12-12)
Verdict badge rebuilt as ripeness readout: "RIPENESS VERDICT" eyebrow, plain
title (Ready to harvest / Not ready yet / Getting close / Check trichomes /
Past peak — harvest now), evidence subline (e.g. Peak ripeness · cloudy with
some amber; photo-only window says loupe-confirm before cutting), Early-Peak-Late
scale with peak zone and marker. Ready state is deep green/gold, not orange.
Duplicate meter below badge removed.

## v3.5 one-screen layout (2026-12-12)
Every screen fits 390x844 with no scrolling (measured): age, home, photo,
camera, Q1-Q3, results (incl. saved state), field guide. Extra detail moved
into titled dropdowns: "Signals behind this verdict", "Why this verdict?",
"See trichome photos", "Pistils — the phone-friendly signal", "When to check,
week by week". Result hero is the user's own bud photo as a slim banner.

## Android shell + APK (2026-12-12)
Complete Android project in android/: dependency-free Java WebView shell,
secure local origin interception for getUserMedia, CAMERA-only permission
(no INTERNET), gallery/native-camera chooser, emblem launcher icons.
Harvest-Ready.apk built (1.5MB, v3.5.0, minSdk 24, targetSdk 35, debug-signed,
apksigner v2/v3 verified) via manual aapt2/javac/d8 pipeline (build-apk.sh)
after Gradle daemon OOM on this VM. Needs physical-device test before release.
