# The California Trail: 1849 — project status
CT-001–003 merged (PRs #182, #183, #187). CT-004 v0.7.1 current source update: seven starting parties, optional profile, ambitions and delivery contracts. Current update tested including seven-mode audits; remaining prototype work organized in docs/PROTOTYPE_WORK_ORDERS_v1.md. Existing Independence–Fort Kearny slice retained. Android builds manual only; no build authorized. Human and device testing, visual and historical review remain open.

P-CODE-01 source complete v0.7.3. 1,600 full simulated journeys, no stalls; five ambitions verified; save recovery passed. P-CODE-02 now source complete; all other remaining work orders unassigned. Human/device balance and visual review remain open. No build authorized. See docs/P-CODE-01_Core_Integration.md.

P-CODE-02 source complete v0.7.5. See docs/P-CODE-02_Character_Activities.md. No build authorized.

## P-CODE-02 — v0.7.5 source closeout
Completed: five bounded background skill bonuses, deterministic quick generation with seed mixing (200 seeds cover all ten professions and five backgrounds), optional training and companion mentoring, five optional skilled job types under the existing per-stop employment cap, distinct choices in three defensive encounters (two new, one improved), Guard skill and assigned-duty risk effects, capped training, no double duty for trainee/teacher or worker on an activity day, Doctor goal progress, personalized endings with skills, memories, children, separated travelers and group histories. No tactical combat, new route, mandatory activities, or UI relocation. Retained save format; existing characters do not receive retroactive bonuses. All text and fictional encounters remain subject to content and visual review.

Evidence: 1600 full simulated journeys, 1583 arrivals, 0 stalls. 121 event choices and 23 blocked prerequisites; 25/25 deliberate neglect failures; all five ambitions demonstrated with 99/100 goal-directed successes; all 15 prepared Hard wagon-train runs arrived with 0 active character deaths. Normal wagon train remained challenging (23/25 arrivals in a separate random-policy test). Targeted progression, job cap, skill caps, deterministic defensive choice, legacy save, and mock DOM tests passed. Human calibration, real-device UI and Android build remain separate gates. No build authorized.

P-CONTENT-01 source/desk review complete v0.7.6; all 52 events, 11 discoveries and 9 route nodes reviewed, offline historical notes and fictional labels implemented. Independent specialist/tribal review and real-device approval remain open. See docs/P-CONTENT-01_Historical_Review.md. No build authorized.

P-INTEG-01 first candidate v0.8.0: scene-first travel, per-node art, contextual controls, camp saves, portraits, P-ART-05 encounters and supplies integrated in source; 71 selected art assets committed and verified. See docs/P-INTEG-01_Frontier_Art.md. No build.

P-INTEG-01 first integration source candidate verified v0.8.0. Remaining: visual/device checks, cinematic and scene-layer polish, asset rights review, QA and explicit build authorization.

P01–P04 presentation candidate: CEO authorized source work. Western polish, animated wheels/weather/camp, six skippable story scenes and procedural audio with volume implemented in branch; mock UI suite passes. Real Chromium check added, visual/audio/device acceptance and rights review pending. P05/P06 not authorized; no APK. See docs/P01-P04_PRESENTATION.md.

P01–P04 source merged via PR #195 at f8655a69d42e5775169b919f47a4846d4f63346f; exact head 8932e09 passed real Chromium plus engine, UI, balance and assets. P05 authorized. P05 corrects post-merge Chromium startup flake, native save-slot/Back/lifecycle, and native import/export. Candidate awaiting new source CI and actual Android build/device checks. See docs/P05_PROTOTYPE_QA.md. Artwork rights and human audiovisual acceptance remain open.
