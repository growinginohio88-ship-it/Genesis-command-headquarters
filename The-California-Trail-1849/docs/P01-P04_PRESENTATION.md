# P01–P04 — Prototype presentation candidate

CEO authorization: complete P01 (visual polish), P02 (living world), P03 (cinematics), P04 (audio) without intermediate approval. No route expansion, redesign of the approved screen arrangement, new game rules, P05/P06 acceptance, APK dispatch or publishing authorized.

## Implemented
- P01: unified Western wood/brass/parchment interface treatments, stronger focus outlines and contrast, clearer choice sizing, retained layout and contextual controls.
- P02: scene light/weather layers, river shimmer, moving dust, animated draft team, painted wheel-interior animation calibrated against all five source wagon states, weather/ecology-aware distant bird silhouettes, campsite light. Existing landscape drift and reduced-motion preference retained. The wheel masks and scene composition require rendered visual inspection.
- P03: six skippable illustrated scenes, triggered by actual departure, crossing, prairie storm, stranded family, wheel trouble, and successful Fort Kearny arrival. Modal focus and underlying decision preservation. Scenes do not alter the saved journey or consume a turn.
- P04: original procedural title/travel/camp melodies, plucked harmonics, ambient weather/river sounds, wagon/hoof-like cues, campfire crackle, action and event cues, saved volume, mute and visibility lifecycle. No new recording, licensed music, network dependency or binary asset.

## Evidence
The existing engine blob is unchanged. Engine regression rerun on the baseline during the presentation work: 100 journeys, 99 arrivals, one failure, 121 choice paths, 23 blocked prerequisites, deterministic replay and all 25 deliberate neglect failures; other targeted engine checks passed. The final mock-DOM source suite passed all prior cases plus wheel variants, motion pause, weather/camp layers, departure/crossing/arrival and storm decision gating, unsupported-audio fallback, mock WebAudio lifecycle, saved volume and resource cleanup. An actual Chromium smoke harness is included in the existing source-test entry point when Chromium is available; its result is not yet verified. Android compilation remains manually gated. No APK generated.

## Remaining acceptance
Actual browser render/animation geometry and art masking, mobile phone touch/crop and performance, subjective audiovisual quality/listening, original art rights verification, P05 integration and release acceptance, and explicit P06 APK authorization. This is a source candidate, not a finished visual sign-off. Audio is synthesized, not recorded folk instruments. No new artwork rights claim is made.
