# GPT work order: install the art and sounds and finish the game

Dec 30, 2026

Install the new sounds, battle units and map armies in Honor of Empires, one pull request each, then close the last open items of the fix plan.

## Start here

- **Source:** [Genesis-command-headquarters](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters), branch `main`, folder `honor-of-empires/`. This order was checked against commit `7b2dce064a8bf93c4b558ec7232ef6d1f7c10f14` (build 779). Start from the newest `main` and record the commit you started from.
- **Read first:** `AGENTS.md`, then `CHANGELOG/2026-12-30-*.md`, then the [asset work order](WO-BATCH8-ASSET-LIST.md), which lists every file, its name, length and pose.
- **Already finished:** batches 1 to 7, 9 and 10 of the fix plan, in pull requests 248 to 261. Do not redo them.
- **Left to do:** batch 8 (sounds and sprites) and the short list under “Leftover work”.

### Rules that hold throughout

- Work on a branch and merge through a pull request. Never commit straight to `main`.
- Change art, sound and the code that shows them. Do not change game rules, saved games, screen layout or the map.
- Leave other projects in the repository alone. Check open pull requests for overlap; pull request 235 is an asset audit.
- Never lower a version number or Android version code.
- The repository is public. Keep out private Drive links, passwords, signing keys and private photos.
- Never skip, weaken or delete a test to make it pass. Change a test only where this order says its expected value changes.
- Report only tests you ran. If you cannot run something, say so.

## Order of work

1. **Receive and check** Mark’s files. Report what is missing or wrong before changing the game.
2. **Pull request A: sounds.** Smallest job, biggest effect.
3. **Pull request B: battle units.** Start with one unit from each row, look at them in the game, then do the rest.
4. **Pull request C: map armies.**
5. **Pull request D: leftover work** and the final report.

Partial deliveries are fine. Install what has arrived and keep today’s file for anything missing, so the game always works. If you make some of the pictures or sounds yourself, they must meet the same specification.

Mark said on December 30 to merge the fix plan’s work as it is completed. Merge each pull request once its checks pass (see “Tests”). Merging publishes a test APK only, never a store release.

## Step 1: receive and check the files

Write a small checking script and save its report as `honor-of-empires/docs/art-manifests/batch8-delivery.csv`: file name, size, length or dimensions, SHA-256, source, licence, accepted or rejected, and why.

**Expected:** 50 sounds in 101 files, 94 battle units in 376 pictures, 48 map armies.

Reject and list any file that:

- has a name not in the asset work order, or a missing version or pose number
- is a picture without real transparency, smaller than 512×512, or with a base, shadow, flag, text or health bar
- shows a battle unit facing left (flip it only if that does not mirror lettering or a weapon hand)
- is a sound that starts with silence, is clipped, contains music, speech or a watermark, or clicks when a loop repeats

### Licences

- Every file needs a licence that allows a paid commercial game with no fee per copy. Files made with AI need the tool and plan named.
- **If a licence forbids public download, stop.** Do not put that file in this repository, even in a compressed form. The build reads its files from here, so using that pack needs a private storage arrangement that does not exist yet. Ask Mark for a different file or a decision.
- Do not commit the large WAV and PNG masters. They stay in Mark’s private Drive. Commit only the game-ready files.
- Add each source to `honor-of-empires/web/src/assets/combat/bc06/LICENSES.md`. That file now says all of the set is original Muse work without samples, which will no longer be true.

## Step 2: sounds (pull request A)

**Prepare.** Convert to Ogg Vorbis, 44.1 or 48 kHz, mono (loops may be stereo), about 96 kbps. Match loudness between versions of one sound, with peaks no higher than -2 dB. Save as `honor-of-empires/web/src/assets/combat/bc06/sfx/sfx_<name>_<version>.ogg`, for example `sfx_melee_clash_1.ogg`. The whole set must stay under 4.5 MB.

### Where sounds are chosen today

| File in `honor-of-empires/web/src/` | What it does |
| --- | --- |
| `lab/bc06_assets.js` | `cues()` picks the sounds of a battle. `sfxUrl()` turns a name into a file. |
| `ui/bombard_fx.js` | `shotCues()` picks and times the sounds of guns, ships, aircraft, missiles and drones on the map. |
| `ui/sfx.js` | Plays both, and makes the rest by code. Names starting with `~` are made by code in `madeSound()`. |
| `ui/game_ui.js` | `playCue()` is the one door for all other sounds, and obeys the ACTION SFX setting. |
| `lab/battle_command_screen.js` | The separate Battle Lab also uses `cues()` and `sfxUrl()`. Keep it working. |

### Code to write

1. Add one table of sounds: name, number of versions, loop or not. `sfxUrl()` must accept a name and pick a version, never the same one twice running.
2. Load sounds once and keep them in memory with Web Audio, through the existing `_mix` limiter in `sfx.js`. Today each shot creates a new `Audio` element, which is slow in the busy later eras. Load a battle’s sounds when it opens, not at startup, and drop the least used ones above about 20 MB decoded.
3. Keep the limit of 14 map shots at once, the stop when a battle closes or the app goes to the background, and the ACTION SFX setting.
4. Loops must start and end with a short fade, and stop when their aircraft, battle or screen is gone.
5. If a file is missing or fails, play today’s sound. Never throw an error.
6. New recordings have their natural depth. Reset the speed values in `shotCues()` that slow old sounds down (0.55 to 0.85) to about 1, then adjust by ear. Keep the time at which each hit is heard.

### Which new sound replaces which

| Today | New |
| --- | --- |
| `air_missile` | `missile_launch` |
| `~roar` | `missile_roar` |
| `ground_impact`, `~boom` | `explosion_medium`, or `explosion_large` for medium missiles, ICBMs and heavy bombs |
| `~nuke` with `orbital_explosion` in the nuclear branch | `nuclear_blast` alone |
| `horse_artillery_1760` | `field_cannon` (also remove the special case for `_1760` in `playShotCues`) |
| `march` | `army_march` |
| `warning` | `air_raid_siren` |
| `hull_creak` | `sea_ambience` |
| `aircraft_breakaway` | `prop_flyby` or `jet_flyby`, by era |
| `orbital_hull_hit` | `shield_hit`, or `orbital_explosion` when a ship is lost |
| `~drones` | `drone_swarm` |
| `~turboprop` | `drone_armed` |
| `~hunters` | `drone_hunter` |
| `playRecruitSfx()` | `ui_recruit_early`, `ui_recruit_modern`, `ui_recruit_ship`, `ui_recruit_air` |
| `war` cue in `dispatchSfx()` | `war_horn` |
| `era` cue | `ui_new_age` |

These keep their names: `ship_explosion`, `aircraft_hit`, `water_impact`, `musket_volley`, `sail_cannon`, `rifle_burst`, `machinegun_burst`, `artillery_fire`, `trench_bombardment`, `naval_salvo`, `flak_burst`, `shell_whistle`, `melee_clash`, `arrow_volley`, `prop_flyby`, `jet_flyby`, `bomber_rumble`, `energy_beam`, `energy_salvo`, `orbital_engine`, `orbital_explosion`.

### Sounds that nothing plays yet

- `tank_cannon` and `tank_engine`: land battles where either side has armor.
- `cavalry_charge` and `war_cry`: early battles, when cavalry is present or an attack begins.
- `shield_impact`: early battles, mixed with `melee_clash`.
- `wall_breach`: the moment a siege opens a breach (`ui/siege_mode.js`).
- `battle_early` and `battle_modern`: a quiet loop under an open battle.
- `ui_victory` and `ui_defeat`: the player’s battle and campaign results only. The `triumph` cue also plays for small successes, so check each use and leave the small ones short.
- Seven stored button sounds in `sfx/ui/` (click, coin, build, decree, end turn, march, research) have never been played. Try them in place of the code-made ones, and keep whichever sounds better. The click must stay very quiet, because every button plays it.

### Finish

- Replaced sound files stay in the repository, but leave them out of the package in `honor-of-empires/native/tools/prepare_www.mjs`, the way retired map art is left out.
- `tests/bombardment.test.mjs` checks that every shot sound exists as `sfx_<name>.ogg`. Update it to check every version in the new table.
- Add `tests/batch8_sounds.test.mjs`: every name used by `cues()`, `shotCues()` and `dispatchSfx()` is in the table, every version exists, no version repeats twice running, a missing file falls back, and the setting silences everything.

## Step 3: battle units (pull request B)

Today each of the 94 units is one strip of four 96×96 pictures (384×96) in `honor-of-empires/web/src/assets/combat/bc06/miniatures/` under `land`, `naval`, `air` or `orbital`.

**Prepare.** Join each unit’s four poses, left to right, into one 1024×256 WebP strip with transparency, under the same file name and folder. Crop all four poses with one shared frame, so the figure does not jump or change size. For land units, put the feet or wheels at the same height in every picture, about 95% of the way down. The set must stay under 6 MB.

### Four traps

1. **The build would shrink the new art.** `compact_beta_media.py` limits everything in the `combat` folder to 768 pixels, which turns a 1024×256 strip into 768×192. Exempt `combat/bc06/miniatures` from the size limit but keep its compression. Then open a strip from the built APK and confirm it is 1024×256.
2. **Pose 4 of vehicles, ships and aircraft shows damage.** Today all four pictures play in a loop, so a healthy tank would flash damaged. Soldiers may loop 1, 2, 3, 4. Vehicles, ships and aircraft must use 1 and 2 when moving, 3 when firing, and 4 only once that group has taken losses.
3. **Feet heights are written into the code** for the old art: `STANDS` in `ui/siege_field.js`, `STAND` in `lab/battle_overhead.js`, and the `.66` in `ui/field_formation.js`. Reset them for each unit you replace, or figures will float or sink. Units still on old art keep their old values.
4. **A test holds the exact old files.** `tests/alpha11_art_audit.test.mjs` compares all 94 strips with `honor-of-empires/docs/art-manifests/alpha11-art-manifest.csv`. For each replaced file, update its width, height, bytes and SHA-256 there, and the total in the test. Leave the other rows alone. Update `bc06/manifest.csv` too.

### Places that draw the units

- `token()` in `lab/bc06_assets.js`: battle screen and Battle Lab
- `mini()` in `ui/siege_field.js`: sieges
- `formationPicture()` in `ui/field_formation.js`: formations
- `fieldPiece()` in `ui/tactical_visual.js`: battle reports
- `ui/battle_field.js` and `ui/command_room.js` also use the shared functions

All four drawing functions place the strip in a 384×96 space and show a 96×96 window of it. A 1024×256 strip fits that space without new numbers, so leave the `384`, `96` and `viewBox` values as they are.

Keep the reduced-motion setting: no looping when it is on.

### Check by eye

Take before and after screenshots at 800×360 and 360×640, sharp enough for a phone (scale 3), of a land battle in all eight eras, a trench battle, an early and a late siege, a naval battle in three eras, an air battle and an orbital battle. Look for floating feet, cut-off weapons, wrong direction, uneven sizes and pale edges.

## Step 4: map armies (pull request C)

Today all 48 squads are in one sheet, `honor-of-empires/web/src/assets/map_armies/hoe-army-culture-atlas.webp`, 896×672, in cells of 112×112.

**Prepare.** Build a new sheet of 2048×1536 from 256×256 cells, under the same file name, and under 2 MB.

- Columns, left to right: ancient, bronze, iron, medieval, renaissance, industrial, modern, future.
- Rows, top to bottom: woodland, mountain, plains, coastal, desert, arctic.
- Keep each squad inside its cell with a few clear pixels around it, at the same relative size and foot height as today.
- The sheet holds all 48 or nothing. For a missing squad, enlarge today’s picture into its cell and list it as still needed.

### Code: `honor-of-empires/web/src/ui/army_formations.js`

1. `CELL` is 112, and is used both to find a squad in the sheet and to check the sheet’s size. Set it to 256. If the size does not match, the game quietly shows plain markers instead of armies, so test for this.
2. The finished formation is only 116 to 196 pixels wide. Double the working size (width, height, squad and steps) or the new detail is lost. The size on the map comes from `ARMY_WIDTHS` and must not change.
3. The game keeps up to 144 finished formations in memory. At double size that could reach about 70 MB, so lower the limit to 48.
4. `tests/art_wo_012_014_map_render.test.mjs` pretends the sheet is 896×672. Change that to 2048×1536 and keep its other checks.

### Check by eye

Photograph small, medium and large armies, friendly and enemy, for all six peoples in an early, middle and late era, zoomed far out, at normal zoom and close in. Flags, strength numbers and ground shadows must sit where they do now. Dragging the map in the Modern and Future eras must be no slower than before.

Map ships, aircraft, missiles and the pictures on unit cards are not in this delivery. Leave them as they are.

## Step 5: leftover work (pull request D)

- [ ] Update `PROJECT_STATUS/HONOR_OF_EMPIRES.md` and the Honor of Empires rows of `PROJECT_STATUS/HQ_CURRENT_INDEX.md`. They stop before pull requests 248 to 261. Record the merged commit, build number, APK SHA-256 from the build manifest, and what is still open. The 80 extra nations are decided: they stay.
- [ ] Delete the temporary branch `claude/hoe-opening-probe`. It holds only a timing experiment and was never merged. Check that first.
- [ ] If Mark reports slow spots from the phone, fix those and nothing else.
- [ ] Write `CHANGELOG/<date>-sounds-and-sprites.md` in the style of the December 30 files.

**Do not build:** the combined command screen (Mark chose today’s screens), an evolution that crosses cultures, or the wider ideas on governments, laws, council and world history. Those wait for a new decision.

## Tests

Run from the top of the repository:

```
node --experimental-default-type=module --test tests/<name>.test.mjs
```

| Pull request | Tests to run, besides your new ones |
| --- | --- |
| A, sounds | `bombardment`, `battlefield_v2`, `campaign_battle_view`, `siege_mode`, `battle_lab`, `late_era_speed`, `fast_opening` |
| B, units | `alpha11_art_audit`, `battlefield_v2`, `campaign_battle_view`, `battle_visual_stacks`, `siege_mode`, `formation_scene`, `battle_balance_overmatch`, `military/tactical_visual_acceptance`, `phase101_art` |
| C, armies | `art_wo_012_014_map_render`, `art_wo_014_army_sprite_coverage`, `late_era_speed` |

Then run the two browser checks, `tests/map/phase1_6_browser_acceptance.mjs` and `tests/opening_flow_browser.mjs`. The first reads the packaged game in `honor-of-empires/native/www`, so make that folder with `npm run build:web` in `honor-of-empires/native`. Never commit `native/www` or `beta-acceptance-evidence`.

### Checks on GitHub

- These must pass before merging: `build`, `package-size-gate`, `emulator-test`, `live-visual-review`, and every other test check.
- `Workers Builds: genesis-command-headquarters` (Cloudflare) fails on every branch and has nothing to do with the game. `publish-current-test` is skipped on pull requests. Both are normal.
- If `emulator-test` fails, read its log. Re-run it once at most, and do not weaken its freeze check.
- After merging, confirm that the [test release](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/releases/tag/honor-of-empires-test) shows your commit.

### Limits

- The APK and the Play bundle must each stay under 150,000,000 bytes. Build 779 is 135,813,062 bytes, so there are about 14 MB left. This work may use up to 12.5 MB.
- The new art and sounds must not load at startup. The opening was just made lighter.
- Old saved games must still open.

## Only Mark can do these

- [ ] Supply the files and licences.
- [ ] Play the test APK on the Galaxy S21 FE: time the first opening, play the Modern and Future eras, and listen to a battle, a missile strike and a siege.
- [ ] Confirm the source of the older pictures (`honor-of-empires/docs/IMAGE_REGISTER.md`) and music (`honor-of-empires/docs/MR2-AUDIO-RIGHTS-REGISTER.md`).
- [ ] Signing, the Play Console settings in `honor-of-empires/docs/MONETIZATION.md`, and the store release. Do not sign or publish to a store without Mark’s word.

## Final report

Send Mark one short message with:

1. The link to the test APK, its build number and commit.
2. Sounds, units and armies installed out of 50, 94 and 48, and a list of any still missing or rejected.
3. Before and after pictures: one land battle, one naval battle, one siege and one map view.
4. Size of the APK before and after.
5. Tests run and their results, and anything not tested, including a real phone.
