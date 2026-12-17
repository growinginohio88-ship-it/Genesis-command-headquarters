# California Trail: 1849 — Fresh prototype work orders v1
2026-12-16 | Proposed for CEO approval and assignment. All orders unassigned. No build authorized.

## Scope
Independence–Fort Kearny, 1849; offline landscape Android prototype. Supersedes old uncompleted prototype orders once approved; preserves completed work and full-release design v0.2. No new routes, post-arrival gameplay, tactical minigames, unapproved UI movement or unnecessary asset duplication. Current CT-004 changes retained. Manual build only.

## P-CODE-01 — Core integration and party balance (P0)
Full journeys for all seven party starts; fix provisions, group/family consumption, solo dialogue, absent-character events, succession, cargo capacity, contract expiry/abandonment, save migration and mentor warnings. Verify each ambition achievable; tune difficulty without forced losses. Deliver source, per-mode test evidence, no stalls, duplicate rewards or blocked route. No build.

## P-CODE-02 — Character and activities (P1; after CODE-01)
Meaningful bounded background skill effects, quick-generated profiles, practice/mentoring, optional frontier jobs and decision-only defensive encounters, personalized endings. No wagering or tactical engine. No compulsory chores; teen-readable. Deliver code/data/tests demonstrating genuine tradeoffs and replay safety. Broader full-release features deferred, not cut.

## P-CONTENT-01 — Historical and story review (P0; parallel)
Review every event, discovery, landmark and character description. Distinguish history, fiction, folklore; verify map/geography against credible sources, flag uncertainty. Seek qualified Indigenous historical review where feasible; never claim consultation not performed. No ethnicity-based enemies. Deliver corrections, source ledger, unresolved review queue, teen-readable copy.

## P-ART-01 — Art inventory and style approval (P0; first art dependency)
Inspect existing ten WebPs: clean/map/p0–p3/river/title/travel/wagon. Deliver contact sheet, file role, usable/replace classification, crop and rights record. Use painted realistic frontier style, not copied Oregon Trail. CEO approves reference sheet before commissioning. Existing file presence is not visual approval.

## P-ART-02 — Scenery and events (P1; after ART-01)
Create nine distinct route-node landscape compositions with actual onward travel path framing, reusable layered scenery and camp/outfitter variants. Reuse good existing scenery; weather/day/night overlays instead of duplicates. Target 1280x720 WebP, no baked UI or text, safe margins, documented original/cleared rights. Deliver contact sheet and runtime names. Acceptance: coherent period style and legibility on phone.

## P-ART-03 — Portraits and wagon layers (P1; after ART-01)
Distinct Eli, Rose, Jack, Hank, Clara, Anna Porter and Thomas Reed portraits, child only if needed. Reuse accepted existing four, no duplicate faces for named companions. 512px square source, inspect 48px crop. Wagon/team variants and cover/wheel wear layers only if gaps; shared anchors and transparent cutouts. Limited prototype hats/clothing demonstration, not full-release catalog. Deliver rights manifest, character IDs, source and runtime assets, CEO appearance approval.

## P-ART-04 — Interface and visual effects (P1; after ART-01)
Implement CEO-authorized scene-first travel-screen redesign as specified in P-ART-01_Cinematic_Frontier.md; polish other screens without relocation. Reuse CSS/vector when possible; deliver transparent assets and phone-landscape previews, contrast, accessible text labels, no baked text. CEO approves visual changes.

## P-AUDIO-01 — Music and sound (P1; parallel)
Audit current audio; fill gaps with original/cleared travel/camp loops (20–45s), wagon/hoof, wind, rain, river, UI, event and arrival cues. OGG loops and rights/volume/loop manifest. Proposed runtime budget 2 MB; mute/lifecycle respected. No voice acting needed. CEO approves samples.

## P-INTEG-01 — Art/audio/code integration (P0; after approved inputs)
Wire stable IDs, distinct characters, scenery/condition selection, sound and mute; all local. Test title/setup/outfit/travel/camp/party/wagon/map/journal/supplies/encounter/summary/archive. Review phone-size touch, overflow, contrast; scan and remove unused duplicates only after proving unreferenced. Deliver visual evidence, asset manifest and size report, source revision. No APK build.

## P-QA-01 — Source release gate (P0; after INTEG-01)
Run full regression, per-party balance, saves, choices, families, cargo, asset/audio checks, offline dependencies and Android packaging configuration review; fix blockers; record evidence and revision. CEO approves prototype candidate. No APK compilation.

## P-BUILD-01 — Prototype build and physical testing (LOCKED)
Only after P-QA-01 and explicit CEO authorization: manual workflow, one versioned APK, verify Android installation, offline launch, landscape/touch, save/resume, audio, size and journey. CEO plays and approves visuals/engagement before route expansion. Document issues and archive source/asset/test/build manifest. No build initiated.

## Assignment and handoff
CEO assigns packages; none assigned here. CODE-01, CONTENT-01, ART-01 and AUDIO-01 parallel; ART-02/03/04 after style approval; CODE-02 after core; integrate then QA then authorized build. Each delivery includes ID, source revision, paths, changes, rights if relevant, test evidence and blockers. All proposed counts/budgets subject to approval. Existing artwork not replaced without review.

## Current revision evidence

## v0.7.1 — Current update closeout
Added group- and ration-aware food/water day estimates and outfit recommendations; the audit policy now uses actual daily party requirements. 100 managed regression journeys (99 arrivals), 1175 balance runs (1172 arrivals, 0 stalled), including 175 runs across all seven starting modes, plus 25 neglect cases. Mock UI passed. Party mode outcomes: friends: 25/25 arrivals; alone: 25/25 arrivals; pair: 25/25 arrivals; married: 25/25 arrivals; expecting: 25/25 arrivals; family: 25/25 arrivals; wagon-train: 25/25 arrivals. Remaining calibration, absent-character dialogue, background effects and further prototype content are in the fresh unassigned work orders; no build authorized.

P-CODE-01 now begins from this supply-aware implementation; do not repeat completed work. Remaining balance and contextual dialogue require review. The register is proposed, not a claim of completed work or approval.

## P-CODE-01 execution
CEO authorized and source complete v0.7.3; see P-CODE-01_Core_Integration.md. Other work orders remain unassigned.

P-CODE-01 completed (source only). Human/device balance and visual approval remain in P-QA-01/P-BUILD-01; next code package P-CODE-02 is not started.

## P-CODE-02 execution
CEO authorized; source complete v0.7.5. See P-CODE-02_Character_Activities.md. No other orders assigned.

P-CODE-02 completed (source only). Other remaining work orders are not assigned by this package. Human/device, art, historical and integration gates remain; P-BUILD-01 locked pending explicit CEO approval.

## P-CONTENT-01 execution
CEO authorized; desk/source review complete v0.7.6. See P-CONTENT-01_Historical_Review.md for full record-by-record ledger and outstanding specialist review queue. Direct Indigenous consultation, art review and full-route surveying remain open. No other order assigned; no build authorized.

## P-ART-01 execution
CEO authorized inventory and style definition. All ten actual images visually inspected. Cinematic Frontier style guide, contact sheet and inventory delivered; CEO reference-sheet acceptance pending. P-ART-02/03/04 remain unassigned and dependent on approval. No runtime art changes, no build.

### CEO art refinement — motion and cinematics
Cinematic Frontier guide updated with layered ambient motion on travel/camp/title/event screens, restrained UI transitions, and reusable skippable illustrated milestone cinematics. P-ART-02/03/04 deliver layers and motion; P-INTEG-01 connects actual state; P-QA-01 verifies real-device performance, reduced motion and skip. CEO subsequently authorized only the travel-screen changes detailed in the style guide; no new scope routes, no build. Approval of visual reference sheet remains the art production gate.

### Latest CEO art refinement
Distinct scenery at every existing stop, visible route directions, light 3D trim and tactile props, scene-first travel controls and camp save behavior are now mandatory design inputs. See updated P-ART-01 guide; this supersedes old five-scene minimum and old travel tab placement only. P-ART-02/03/04, P-INTEG-01 and P-QA-01 revised accordingly. No new work orders assigned or runtime changes. Visual approval still pending.
