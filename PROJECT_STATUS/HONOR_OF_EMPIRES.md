# Honor of Empires — Current Status

Last updated: 2026-12-05 — WO-026 runtime installed and verified

## Canonical source

Honor of Empires 1.1 is maintained on `main` under `honor-of-empires/`. Review and package this branch, not older work-order branches. The current web runtime, Capacitor Android project, build workflows, engineering records, art deliveries and acceptance materials are retained.

## Integrated today

- Opening and eight-era starts: polished title and nation selection, historical later-era territories, world density and nation size controls, distinct infrastructure and forces.
- Statecraft: Great People careers and growing pools, government-specific councils, 119 laws and expanded decisions, capacity, taxes, unrest, rebellions, separatists, treasury, projects, religion and culture events.
- #121: AI planning indexing, HUD, lifecycle, audio and landscape improvements.
- #124 (538414c824694835ef64a154115daa952a7d560c): victory pacing and Legacy-score optimization, era-specific nation identity, 364-unit catalogue correction, unified tactical phase engine, air/orbital/frontline effects, diagnostics and Android export, eleven WO-028 event illustrations.
- #127 (cc6d7f4214d04d3ede9b44e2e2e310e6f0910a57): reconciled diplomacy and espionage, claims, war goals, opinion and covert networks with dossier controls.
- #126 (4904739192504612a5fd0613e00f24954067e877): siege morale, readiness, supply attrition, starvation reports, garrison resistance to raids and diminishing plunder.
- Orbital acceptance fixtures aligned with research-legal units (fa7d5d65dc1e712570353ceacdd2789dbc15d647); reliability workflow updated to cover siege/raid regression and main pushes (3688e08b25c4e457922441a828534b76b81477c8).

- Claude R10c follow-through: AI raids consider visible garrison strength, mounted defenders, supply, morale and previous devastation (c2cc34ce342905d115200c45c07231f883647884).
- Battle reports show the recorded phase losses, resolve, delegated command and the actual resolution reason, retaining old-report fallback (01722c9a140264235bc579f0e5d4f8cb1200eeed).
- Main now triggers Android API 36 artifact builds; automated prerelease publishing is limited to private repositories and dedicated release branches (f1f76c5e3a6ab5d8f9f3f05f7504452b15c5c7a4). No public prerelease publication is authorized by this change.

## Review checkpoint

The earlier combined baseline passed [reliability CI](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47579115376). The newer AI/UI changes and [fresh Android build](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47579628826) need their own results; do not infer a pass from earlier commits. The seven Claude packages R02/R03/R04/R06/R07/R08/R10 have integrated implementations; R04's original aspirational 160+/120+ catalog targets are not established by the 119-law/expanded-decision delivery. No filler content is authorized to meet a count. All 30 WO-026 source clips recovered from both CEO uploads and technically inspected; CIN-017–030 normalized to five seconds with reduced-motion posters. Binary runtime transfer and routing are complete; visual acceptance remains open; see honor-of-empires/docs/WO026_CINEMATIC_DELIVERY_STATUS.md. Master review can begin with this integrated baseline and CEO notes, but beta acceptance remains open. No long-campaign or physical-device testing under the existing ENG-012 hold.

## CEO-directed refinement (2026-12-05)

- Principle: needs create choices and opportunities, not arbitrary burdens. Successful infrastructure, laws, institutions, leadership and research make administration easier. Preserve the 807-territory map, eight eras, map-first compact controls, offline play and player authorization of consequential actions.
- Influence: eight optional national decisions (realm assembly, home-front relief, veterans/families, arts patronage, national renewal, industrial investment, scientific endowment and international congress); higher aggressive-war and denouncement costs; legitimate claims and ordinary diplomacy remain accessible. No new mandatory influence tax.
- Resources: advanced nuclear/helium-3 equipment costs and operational burn, reactor demand, reduced garrison standby burn, strategic-strike material costs and preserved fractional consumption. Existing trade, production and efficiency routes remain available.
- Automation: paid validated integration, training, trade and reconnaissance; ordinary missionary costs and cooldowns; reconstruction decision; manpower-backed logistics; no free healing or training bypass. Exact era-adjusted decision and claim costs visible. No autonomous declaration of war or nuclear launch added.
- Reliability: [economy/automation CI passed](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47583784710); [Android build and emulator workflow passed](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47583720062) for the preceding gameplay batch. Subsequent commits must establish their own acceptance.
- Sound: 9819389988b71cf8c8663b085f550332f2260b4d records participating equipment IDs for battle sound-era selection; naval and early siege cues; correct order types; compressor; no duplicate report sound; reduced-motion map shake. Procedural quality and physical-device listening remain unverified.
- Packaging: 2eed5ca4997f73661347a97b08dd577e28b2c621 adds optional compact offline Opus profile, retains original files and track durations, adopts only smaller encodes, logs each file and exact APK/AAB sizes with 100,000,000-byte target warning. Manual compact workflow not dispatched; no claim of achieved size. WO-026 runtime binaries are installed on main.

### Vision-sensitive choices (see implemented refinements below)

| Need | Preferred alternatives and limits |
|---|---|
| Large nations | Expand governing capacity through offices, infrastructure, government and law; bounded local pressure rather than escalating blanket penalties. |
| War exhaustion | Relief, veterans programs, faith, diplomacy and peace; avoid compulsory recovery actions. |
| Long battles | Retain continuing fronts and allow meaningful withdrawal, morale failure or collapse; examine contested final-phase renewal versus automatic conclusion. |
| Population | Gradual demographic scaling; preserve historical force-size identities and save compatibility. |
| Faith | Voluntary missionary, charitable and diplomatic approaches; optional delegated missions, protected resources and tolerance. |
| Nuclear economy | Material costs in equipment, power, and operations; avoid a second compulsory arsenal-accounting screen. |
| Replayability | Test distinct trade, research, faith, expansion and military paths; avoid one dominant policy package. |
| Mobile quality | Compact high-quality local assets, optional motion/performance settings, no mandatory online download; do not sacrifice approved visual/audio identity merely to pass size. |

Open gates: complete eight-era scenario and campaign balance validation, phone layouts and automation coverage, demographic and long-battle balance validation, remaining art coverage and cinematic visual acceptance, audio listening, actual compact-size measurement and beta acceptance. No new map geometry or unapproved feature redesign. 

## Final master-review refinement
- Contested land/naval engagements no longer declare an automatic winner at the last tactical phase. Opening happens once, then the era-dependent main/maneuver/resolution cycle repeats while both sides remain fit. Collapse, morale failure, withdrawal and peace remain valid exits. Existing reports with the former resolution reason remain readable.
- Combat resolve now weights surviving manpower; an entirely demoralized side breaks even when command or equipment bonuses inflate resolve. Retreat does not move contingents that already left the field; contested land is not sieged or captured while rival field forces remain. Civilian deaths and commander KIA/captive statistics use the report's actual casualty classification rather than all losses.
- Era breakthroughs interpolate population and mobilisation from their current scale into the target era; growth is capped at 25% per turn across at least four turns. Technology access is immediate, historical starts and existing saves without transitions retain their established scale. National economy, mobilization decisions, disaster/casualty accounting and population UI use the same calculation. Campaign balance remains to be evaluated.
- Battle regression revision 88c985ae58cabfc7f3cd66d687abfcd62386543b passed reliability, Android/emulator, opening and art Web QA. Merged gameplay revision 661e6f8ca7863b3d37f1f64a7fadede15454daf9 passed [reliability](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47587329375), [Android/emulator](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47587329401) and [source packaging](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47587329361).
- The approved WO-026 compact archive was recovered from the Library and verified again. A deterministic installer has been locally exercised against it: 63 exact entries, 30 videos and 30 posters. The repository workflow installs only this specific checksum-pinned archive when uploaded to asset-staging, then requests fresh internal source and Android artifacts. CEO uploaded the exact archive; the [installer completed successfully](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47589766016). Main commit ad8c33e92de250f7b148831d997800c122bba9b7 contains 30 MP4s, 30 WebP posters, manifest, README and populated registry. Repository tree and runtime routes checked. The [updated source archive](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47589792310) passed; [full-media Android build](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47589790159) was still in progress at record update.
- Source review packaging now refreshes on relevant main-source changes and includes project tests and top-level text records. No public release.

## Packaging checkpoint
- The gameplay and sound source at 9819389988b71cf8c8663b085f550332f2260b4d passed both [reliability](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47584131595) and [Android build/emulator](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/47584131505).
- The optional compact-media revision 2eed5ca4 failed a native build because Maven dependencies could not be resolved; reliability CI passed. Added bounded retry to the Gradle build rather than changing dependency versions without evidence.
- Pre-package changes e235e69d and a3b974c4: default war-goal costs match explicit goals; WO-026 routes use actual installed registry, keep WO-025/vector fallbacks, space event metadata and reduced-motion support; native verification checks 30 unique entries and per-file checksums. The intermediate e235e69d reliability run failed the future-art regression; a3b974c4 restores the existing ten-scene vector contract. Current revision's CI/Android acceptance must be checked independently.
- The complete WO-026 runtime add-on is assembled from both existing deliveries (22,437,662 bytes, SHA256 7c697c8d08ab4adf231c04615c5899badcdf4a7f9265c059c9999d269aeefea8). It includes 30 muted 5-second H.264 videos at 800x450/24fps, 30 WebP posters, manifest, and populated registry. File transfer and checksum-pinned installation completed in ad8c33e92de250f7b148831d997800c122bba9b7; do not upload again. No new art request required. See [Claude master handoff](../honor-of-empires/docs/CLAUDE_MASTER_REVIEW_HANDOFF.md).
- Packaging review is distinct from beta certification. No long campaign or physical phone acceptance claimed, no compact APK size guarantee, no public release.

## Repository housekeeping

Closed superseded PRs #118, #119, #120, #123, #122 and #76 in favor of #124; #116 and #117 in favor of #127. The old branches remain available as source history; #76 contains legacy media and #122 contains additional acceptance assertions, so do not blindly merge or delete those branches. The GitHub connector does not expose branch deletion. Future cleanup may delete only branches with verified reachable or fully reconciled content; retain unique art, source, releases, company records and approved masters.

## Remaining gates — not release certification

1. Unified engineering integration is merged as of the commits above. Review any new Claude work separately; do not assume a future or uncommitted change is present. Full CI, eight-era acceptance and complete gameplay/UI validation are not yet verified.
2. Produce a new Android/API 36 build from current main. The previous 1.1 manifest is historical; its AAB is unsigned and its APK debug-signed. Review build identity and actual device behavior before beta.
3. Final phone visual review: map zoom, layouts, all player controls and compact question-mark help, battle presentation, art reachability, representative eras and cultures.
4. Art: 144 WO-027 town sprites, all 16 expansion early/late quarry cutouts, 16 WO-025 named portraits, 10 WO-025 cinematics and posters, 11 WO-028 event illustrations integrated. WO-026: all 30 clips and posters integrated, registry and checksum verified; historical overlap and visual playback acceptance pending. No further source delivery required. Additional uncovered historical scholars/clergy and opaque WO-004/005 illustration treatment remain review items. WO-022 remains on CEO hold. Retain atlas fallback until direct coverage and acceptance.
5. Master gap review, feature freeze, beta package and internal acceptance. No final release claim before these gates.

## Build and retention

Android workflow targets API 36, Node 20, JDK 21, Gradle 8.11.1. A prior build or a merged PR is not proof of current runtime reliability. Preserve approved assets and historical manifests; remove non-duplicate files only after their exact replacement/archive and checksums are verified. Do not rewrite history.


## Production refinement (December 5–6, 2026; PR #130)
- Moved turn resolution to a persistent module Web Worker with authoritative single-flight commit, worker rollback and deterministic parity tests. Browser-worker opening acceptance and reliability passed.
- New dated snapshots: Bronze 1500 BC, Iron 200 BC, Industrial 1936, Modern 2000. Medieval/Renaissance retained. Historical GIS centroid assignment, no frozen-map geometry edits. Bronze has sparse source coverage (23 mapped territories). Dated placement default where available; era-inspired sandbox remains selectable.
- Compact Android build 47592042094 compiled and passed emulator launch. AAB total 155,006,966 bytes, compressed base module 104,507,038 bytes, APK 107,578,481 bytes. Music pack 53 tracks, 51,184,494 bytes deferred (16 base tracks cover every era/mood). These are not Play Store download measurements. First pass saved 3,830,242 bytes of visuals. Expanded transparent-art optimization now compares visible colors on two backgrounds, retaining exact resized alpha; final size still requires measurement. Full-offline variant preserved. No source art deleted.
- Original Oath of Ages theme rendered and integrated; 13 CC0 recorded audio/ambience files with pinned sources and unchanged blob identities. Sample-based cues, procedural fallback, optional map ambience, cinematics synchronized at playback start; audio mix and individual clip sync require listening/device review.
- Actual player movement shown on FX layer; optional haptics, guided onboarding, bounded local diagnostics, finite opening/finale reveal, accessibility settings honored. No enemy fog leak intentionally introduced. Device-level acceptance and full localization still outstanding.
- PR #130 is a production candidate, not a public release. Build, size, Play fast-follow delivery, visual/audio and campaign playthrough acceptance remain mandatory before calling AAA-ready.

### UI clarity pass
Player-facing queued-order review/undo is available from the HUD; costs are labeled, and queued changes are explicitly distinguished from completed changes. Resource chips are accessible buttons; strategic chips open the relevant market/stock section. City subviews provide an explicit Back action. Same-screen refresh preserves scroll and disclosure state; switching destination resets them. Disabled actions with tooltip-only requirements get a touch-accessible question mark. Realm pages identify their active subpage; diplomacy tabs reset nation selection correctly. Enemy warning only uses visible armies. Turn warnings have an optional setting (manual battle reminders remain). Automated phone flow acceptance expanded; physical-device UX and exhaustive action-level review not yet certified.

UI clarity pass follow-up: separated Army navigation into Forces, Battles, era-gated Command, and History; all existing actions retained. City/nation lists have name search. Fixed narrow-phone HUD order control overlap by pinning it in resource strip. Measured build before new UI changes: run 47593586803, 96,359,198-byte test APK, 93,383,005-byte compressed base module, total unsigned AAB 143,886,428 bytes including music pack. Emulator and all other workflows succeeded on that revision. Latest UI commit requires its own browser acceptance; no AAA certification claimed.
