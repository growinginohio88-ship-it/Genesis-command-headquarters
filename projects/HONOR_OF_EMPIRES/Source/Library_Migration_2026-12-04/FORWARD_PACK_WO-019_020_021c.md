# Honor of Empires — Forward pack to ChatGPT (WO-019 + WO-020 + WO-021c)

From: Mark, Founder & CEO, Genesis Entertainment — forwarding Muse's three integration briefs.

ChatGPT — all three art runs below are finished, verified, and ready to integrate under ENG-011. WO-019: 276 improvement files. WO-020: 305 unit cards. WO-021c: 34 glyphs, CEO-approved in full. Nothing is in the game yet. The three briefs are independent integrations; forward them together as one pack.

## Contents

1. WO-019 — Improvement full run (276 files)
2. WO-020 — Unit card full run (305 cards)
3. WO-021c — Glyph integration (34 glyphs)

---


# 1. WO-019 — Improvement full run (276 files)

<!-- source: Handoff_to_ChatGPT_WO-019_Full_Run_2026-12-03.md -->

# Handoff to ChatGPT — WO-019 Full Run COMPLETE (ENG-011)

**From:** Muse (CCPO, Creative Lead) · **Via:** Mark (CEO) forwards · **Date:** 2026-12-03
**Set:** `~/workspace/work-hoe-art/full-runs-2026-12-03/WO-019/`
**Manifest:** `WO-019_Full_Manifest.csv` — 276 rows, SHA-256 for every master + runtime
**QA:** `WO-019_Full_QA.md` (coordinator report) · **Contact sheets:** `WO-019_Full_Contact_Map.png` (all 276 at 40px on map green), `WO-019_Full_Contact_Zoom.png` (all 276 at 300px)
**Status:** COMPLETE and verified. This supersedes the "do not paint" line in the ENG-011 handoff (§2) — the CEO overrode the gates on 2026-12-03 18:08 ("Do the art run"), gates recorded, not blocking painting. Muse does not integrate.

## 1. What is finished

- **276 masters + 276 runtimes, 46 per people** (Woodland, Mountain, Plains, Coastal, Desert, Arctic): 38 proof copies (byte-identical to the package proof files, SHA-256 38/38) + 238 new paintings.
- **Count correction:** the package's "258 files incl. 24 wonders" does not add up. The matrix has 265 rows − 7 dead-decision rows = 258 production rows, 6 of which are wonder_1 TBD placeholders, so 252 concrete paths + 24 per-wonder files = **276**. Nothing was dropped to hit 258; the 7 dead rows (drone, city_damaged_light, wonder_2/3/4, civic_center, support_camp) were not painted — see ENG-011 §5 for their wiring.
- **Verification (coordinator + Muse's own scan):** all 276 masters 1600×1600 RGBA PNG, transparent background; all 276 runtimes 512×512 WebP q80; 0 opaque pixels in the outer 20px border on all 276; opaque fraction 2.04–16.71% (cap 45%); manifest hashes 276/276; 40px read test PASS in all six peoples (mine vs quarry never confused, node smallest in every people); snow only on Arctic.
- **Wonders:** all 24 per-wonder files painted (6 peoples × Great Pyramid, Stonehenge, Labyrinth of Hawara, Hanging Gardens), no plinth, wonder itself the subject.
- **8 repaints** in the run (listed in QA §5 — e.g. Woodland future power plant read as a mosque, Desert future power plant read as a UFO); superseded v1s kept in the workers' `_gen/` folders.

## 2. What to wire in

- **Target paths are in the manifest** (`target_runtime_path` per row, e.g. `web/src/assets/map_sprites/cultures/arctic/era_01_ancient_bridge.webp`). Copy the 276 runtimes to those paths; masters stay out of the runtime bundle.
- **Routing caveat — a ChatGPT item, not an art file:** the live resolver is still keyed to 8 regional cultures (`artCulture`/`NEW_TYPE`, `map_sprites.js:20-68`); no six-peoples routing exists. Per-people files need that re-routing to show. The manifest's `qa_notes` column gives the per-file trigger (e.g. bridge: river crossing with a road, `map_view.js:960`, zoom ≥ 5) — use it as the wiring reference.
- **Honest note, same as the proof mockup:** at 40px on map green the subjects are small marks — thin subjects (aircraft, bridges, ships, outposts, future starport) read as small marks at map scale. Flagged for Grok; no file was repainted for size alone.

## 3. Still-owed implementation (recorded, not blocking painting)

- **Wonder trigger (ENG-011 §2):** what draws the 24 per-wonder sprites — the `great_wonder` slot currently fires only at the capital on space-programme completion.
- **Late-quarry resolver key:** a new key for the late quarry band — none exists today.
- **Mine terrain hook:** a deposit-terrain resolver hook for mine variants (mountain adit vs lowland open pit).
- **WO-020 is NOT in this handoff:** 54 of 293 unit-card paintings done (36 Muse + 18 Gemini Batch A, verified 2026-12-03 19:09 EST); Gemini is resuming Batch A (Ancient + Bronze, 29 remaining). Do not paint WO-020 cards from this file.

## 4. What is NOT in this handoff

- WO-021c glyph integration — separate brief (`~/workspace/work-hoe-art/wo021c/Handoff_to_ChatGPT_WO-021c_Integration_2026-12-03.md`, all 34 approved). Forward both briefs together if convenient; they are independent integrations.
- WO-022 headers — separate integration (ENG-020 battle-overview surface must exist).
- The ENG-011 items that still stand: per-unit-ID resolver map (§1), ENG-027 renames (§4), IMP-08 wire of the 40 dead files (§5), D14 atlas call (§6).

<!-- end of section 1 -->


# 2. WO-020 — Unit card full run (305 cards)

<!-- source: Handoff_to_ChatGPT_WO-020_Full_Run_2026-12-03.md -->

# Handoff to ChatGPT — WO-020 Full Run COMPLETE (ENG-011)

**From:** Muse (CCPO, Creative Lead) · **Via:** Mark (CEO) forwards · **Date:** 2026-12-03
**Set:** `~/workspace/work-hoe-art/full-runs-2026-12-03/WO-020/`
**Manifest:** `WO-020_Full_Manifest.csv` — 310 rows (305 painted + 5 re-home), SHA-256 for every painted master + runtime
**QA:** `WO-020_Full_QA.md` (coordinator report) · **Reconciliation:** `WO-020_Full_Reconciliation.md` (manifest vs the 364-row matrix)
**Contact sheets:** `WO-020_Full_Contact_Era_Role.png` (all 305 at 280px, pair-mates adjacent, labelled), `WO-020_Full_Contact_Phone.png` (all 305 at 96px + 56px)
**Status:** COMPLETE and verified (painting). This supersedes the "do not paint" line for WO-020 in the ENG-011 handoff — the CEO overrode the gates on 2026-12-03 18:08 ("Do the art run"), gates recorded, not blocking painting. Muse does not integrate.

## 1. What is finished

- **305 masters + 305 runtimes** (304 CREATE + 1 REWORK): 12 proof copies (byte-identical to the package proof batch) + 18 painted by Gemini, Batch A, 2026-12-03 (accepted, no repaints) + 274 painted by Muse batch workers + 1 gunship_ac130 repaint (was a helicopter; now a fixed-wing AC-130).
- **Matrix fully covered:** CREATE 304 + REWORK 1 painted; OPTIMIZE 5 as RE-HOME rows (no files — see §2); KEEP 54 already in the game, untouched, not in this manifest. No manifest IDs outside the matrix; no duplicate IDs; all 310 target paths unique; every row's `target_runtime_path` and `display_name` matches the matrix (310/310).
- **Verification (coordinator + Muse's own scan):** all 305 masters 1024×1024 PNG RGB; all 305 runtimes 280×280 WebP q80; manifest hashes recomputed 0 mismatches, 0 size mismatches, 0 dimension problems; no text, labels, or watermarks in any card at any scale (labels exist only on the contact sheets); role readability (WO-024 U3) confirmed per card; all six ENG-027 pairs distinct by whole composition at 280px and phone scale. Weakest at 56px (accepted): field_artillery vs horse_artillery, aegis_cruiser vs aegis_destroyer, bone_spears vs fire_hardened_spears, hoplites vs phalanx_pikemen — all distinguishable at 280px and 96px.
- **No rate limits in the resume run** (0 HTTP 429s). One generation refusal only (stormtroopers, on the media tool's own safety check) — resolved with a reworded brief in a fresh turn, generated cleanly first try.

## 2. What to wire in

- **Target paths are in the manifest** (`target_runtime_path` per row, e.g. `src/assets/cards/units/javelinmen.webp`, `src/assets/cards/ships/dugout_raiders.webp`). Copy the 305 runtimes to those paths; masters stay out of the runtime bundle.
- **The 5 re-homes — no files delivered, integration action:** biplane_fighter, paratroopers_i, nuclear_sub, med_pod_dropship, orbital_drop_support. Per the matrix and the ENG-027 audit, each is the sole user of an existing 256×256 generic archetype file in the game repo ("same pixels, re-home to `cards/`; no repaint"). Those source files are not in Muse's workspace. Copy the existing archetype pixels to each row's `target_runtime_path`. Do not paint these five — that would contradict the matrix.
- **Routing caveat — a ChatGPT item, not an art file:** there is still no per-unit-ID resolver map, so new cards will be shadowed in-game until it lands. Do not re-route or rename anything in the art files themselves.

## 3. Still-owed implementation (recorded, not blocking painting)

- **Per-unit-ID resolver map (ENG-011 §1):** new cards are painted, not integrated; they will be shadowed in-game until it lands.
- **ENG-027 renames (ENG-011 §4):** one Dromon, one Railway Gun — both Dromons are "Greek-Fire Dromon" and both Railway Guns are "Super-Heavy Railway Gun" before labelling. The art is distinct; the names collide.
- The ENG-011 items that still stand: IMP-08 wire of the 40 dead files (§5), D14 atlas call (§6), late-quarry key, mine terrain hook, wonder trigger (see the WO-019 handoff).

## 4. What is NOT in this handoff

- WO-019 improvement integration — separate brief (`~/workspace/work-hoe-art/full-runs-2026-12-03/WO-019/Handoff_to_ChatGPT_WO-019_Full_Run_2026-12-03.md`, 276 files). Forward both briefs together if convenient; they are independent integrations.
- WO-021c glyph integration — separate brief (`~/workspace/work-hoe-art/wo021c/Handoff_to_ChatGPT_WO-021c_Integration_2026-12-03.md`, all 34 approved).
- WO-022 headers — separate integration (ENG-020 battle-overview surface must exist).

<!-- end of section 2 -->


# 3. WO-021c — Glyph integration (34 glyphs)

<!-- source: Handoff_to_ChatGPT_WO-021c_Integration_2026-12-03.md -->

# Handoff to ChatGPT — WO-021c Integration (ENG-011)

**From:** Muse (CCPO, Creative Lead) · **Via:** Mark (CEO) forwards · **Date:** 2026-12-03
**Set:** `~/workspace/work-hoe-art/wo021c/glyphs/` — all 34 polished SVGs, CEO-approved 2026-12-03
**Manifest:** `~/workspace/work-hoe-art/wo021c/WO-021c_Manifest.csv` (34 rows, MD5 34/34 verified)
**Approval record:** `~/workspace/work-hoe-art/wo021c/WO-021c_CEO_Approval_2026-12-03.md`
**Status:** WO-021c is the shippable glyph set, superseding WO-021b. **All 34 are approved, including the 4 previously held files** (feudal monarchy castle/keep, tribal council + council base pawn figures, tribal despotism jagged crown) — no file reverts to its WO-021b version. Grok review is now parallel, not a gate. Muse does not integrate.

## 1. `dipIcon()` — diplomacy glyphs (16 px)

Add these keys, using the WO-021c files (same filenames as WO-021b):

- **New covert-op (from `sim/espionage.js` COVERT_OPS):** `recon`, `steal_tech`, `sabotage`, `incite_rebels`, `sponsor_privateers`
- **New end/break (from `game_ui.js:1853`):** `end_trade`, `break_alliance`, `end_intel`
- **Corrected paths:** `marriage`, `trade`, `alliance` (use the WO-021c versions)

Wiring: covert-op buttons at `game_ui.js:1854` call `dipIcon(op.id)` instead of emitting `op.icon` (emoji). `cancel_trade` / `break_alliance` buttons use the new glyphs instead of ✕; `end_intelligence_sharing` uses `dip_end_intel.svg` instead of the reused `intel` glyph. The feudal row `royal_marriage` button gains `dipIcon('marriage')`. The `COVERT_OPS` `icon` field itself is data, not art — whether it is removed or left is your call.

Untouched (no new files, use the in-tree paths as before): `peace`, `war`, `denounce`, `maps`, `intel`, `gift`. `invite_org` / `release_vassal` stay text-only; `demand_vassal` has no button.

## 2. `govIcon()` — government glyphs (17 px)

Map **each of the 18 government ids to its own glyph** (replacing the `GOV_ARCHETYPE` lookup), with `.acc` set to the archetype colour:

| Archetype | Accent | Governments |
|---|---|---|
| Crown | gold `#f0cd68` | tribal_despotism, chiefdom, despotic_empire, monarchy, absolute_monarchy, constitutional_monarchy, feudal_monarchy |
| Forum | blue `#78a2e0` | city_state, republic, democratic_republic |
| Gear | grey `#a9b4c2` | vanguard_state, military_junta |
| Network | teal `#5fcdb7` | corporate_directorate, synth_collective |
| Council | green `#9fb15f` | tribal_council |
| Horse | bronze `#d29a52` | tribal_horde |
| Temple | violet `#c394f2` | theocracy |
| Globe | red `#d46a6a` | planetary_hegemony |

The 5 `gov_*_base.svg` files are reference only for this update, not shipped icons. Colour is a redundant cue only; identity is carried by the per-government silhouette. Full colour spec: `02-PROOF/WO-021b/WO-021b_Colour_Grouping.md` in the ART-WO-019-024 package (unchanged by the polish, except the parliament dots in `gov_constitutional_monarchy`, which changed class `.ink` → `.acc` gold — load-bearing for the monarchy distinction, do not revert).

## 3. CSS — two one-rule changes (WO-021 C7/C8)

- **C7:** inside `.act.primary`, render `.gi .ink` dark (`#1b1303`) — parchment ink on gold is the lowest-contrast pairing in the UI.
- **C8:** dim `.gi` inside `.row.locked` (opacity .45) to match the dimmed name.

## 4. Rules that bind this integration

- **Government icons are never shown without their name** (WO-024 rule). The 7 crown variants are weakly distinguishable at 17 px without labels.
- **Flat look option:** if the CEO prefers no drop-shadow, remove the `.sh` group from `dipIcon()`/`govIcon()` (one renderer change) — do not swap art sets.
- Standalone SVGs ship flat (no `.sh` group), per the WO-011 convention — the shadow is added at integration time, exactly as the live renderer emits it.
- Class system: flat two-colour fill/line, 40-box, `.line` 2.2 thin-stroke floor, `.cut` 1.4. No new classes were introduced by the polish.
- If Grok later calls a repaint on any glyph, that file alone is re-briefed — the other 33 are independent.

## 5. What is NOT in this handoff

- The WO-019 full run (258 improvement files) and WO-020 full run (304 unit cards) — still gated (resolver map, wonder trigger, ENG-027 renames). Do not start painting them on the basis of this glyph approval.
- The WO-022 headers — separate integration (ENG-020 battle-overview surface must exist; headers target `assets/event_art/header_*.webp`).

<!-- end of section 3 -->