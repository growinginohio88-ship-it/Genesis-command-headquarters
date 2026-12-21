# HOE-BATTLE-ART-001 • Honor of Empires

**Production art order · Ready for assignment · Unassigned**  
Genesis Entertainment · 21 December 2026 · Android first  
[47-file checklist](HOE-BATTLE-ART-001.csv) · [Battle source used for this order](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/commit/b27b22e9d2bda0b0a0d39aca84801a3c801d45eb)

## What the player should see

Use the approved Battle of Greyford direction. Imagine looking down into a sunlit clearing. You can pick out the blue riders sweeping around the top, the red line turning toward them and the shields meeting in the center. Each group reads clearly even before its name appears. Keep that clarity in a storm of cannon smoke or above a planet.

Paint the individual pieces for a live battle. The game supplies formations, people, flags, losses, orders and movement. A single painted battle would keep showing dead troops, the wrong side attacking or a wall after it falls.

**Your first delivery is production art.** Start with the six grounds, then the figures and craft, then the structures and effects. No extra concept screens are requested. All 47 filenames and directions are below. Keep the IDs in the checklist when sending batches.

| Deliverable | IDs | Files | Target per file |
| --- | --- | ---: | ---: |
| Empty battlefields | 01–06 | 6 | 200 KiB |
| Individual unit sheets | 07–28 | 22 | 22 KiB |
| Impact sheets | 29–35 | 7 | 44 KiB |
| Fortification and town pieces | 36–47 | 12 | 40 KiB |
| **Total** | | **47** | **2,472 KiB combined target** |

The target covers compressed game art. Keep layered originals and review sheets outside the app. Record any exception with the reason, actual bytes and a smaller alternative. Preserve fine silhouettes before adding tiny ornament.

## Composition and paint

- Use a high, nearly overhead view, about 65–75 degrees down from horizontal. Show enough of the side to read a horse, a tower or a hull. Use parallel perspective so both forces share the same scale. Keep the horizon outside the play area except for the planet.
- Light the ground from upper left. Give the units soft overhead light so they can mirror cleanly. Keep contact shadows subtle. Avoid a long baked shadow that flips when a unit turns.
- Anchor each figure or craft in the middle of its tile, facing **right**. The renderer mirrors the enemy. No lettering, readable insignia, asymmetric numbers or permanently colored teams on a unit. Keep a separate editable trim layer on the master.
- Keep the middle quieter than the outer edges. Use the darkest darks for silhouettes. Use the brightest highlights for steel edges, the shape of a sail or the first instant of an impact. Thin out trees, spray or smoke before it hides a unit.
- Preserve the game's blue attacker and red defender even when the player defends. For review use cobalt `#286ACF` with a triangle and crimson `#C3312C` with a diamond. Antique gold `#FFDA80`, ivory `#FFF1CB` and ink `#0B1119` belong to the interface. Keep team marks in the game layer.
- Leave out menus, commanders, text, arrows, strength bars, buttons, pressure, map labels, unit counts, flags on poles, target circles, watermarks and signatures. Existing portrait, icon and symbol libraries stay in use. Use original or properly licensed commercial game art and include the source record.

## Six different experiences

| Theater | Read in the first second | Keep separate so the game can change it |
| --- | --- | --- |
| **Land** | The line of shields, a rider on the flank and a gap between formations. Warm grass, worn earth and crisp metal. Make a spear longer than a sword and give the horse a clear neck. | Ranks, pennants, volleys, dust and cavalry paths. Ancient through Future share the formation system. The new medieval set sets the quality bar. |
| **Naval** | A long hull turning broadside to another across a clear stretch of water. Show the difference between oars, canvas, a steel turret and a low submarine. | Wakes, smoke and the white column from a shot in water. A muzzle flash originates on deck. A splash lands off the hull. Keep sea foam away from the silhouette. |
| **Air** | A fast crossing pass. Clear wings against blue sky and a bright but soft cloud edge. The broad bomber, straight-wing prop fighter, jet and drone must read differently in silhouette. | Curved contrails, missile traces, sparks and labels. Leave both approach lanes open. The report represents a side with an aircraft marker. Never bake a squadron into one tile. |
| **Orbital** | A fleet framed by the planet below. Long armored shapes, engine color and a thin atmospheric edge distinguish space from air. | Planet, craft, energy fire and debris. Use cooling fragments in vacuum. Avoid aircraft vapor, atmospheric flame clouds and familiar franchise designs. |
| **Trench** | A broken defensive line on the right, with open churned ground to its left. Mud, timber and worn sandbags should read at a glance. | One repeatable line, wire, lining and crater. The engine can show zero to three levels. Never paint a permanent trench or a tank into the ground. |
| **Siege** | A road arriving from the left meets the wall on the right. The opening through the center is the focal point. Make a closed, damaged and breached gate instantly different. | Houses, gate, rubble and hit effects. The garrison belongs behind the wall. An unwalled town uses only the town piece. Do not let art imply that a siege has already succeeded. |

## Export specifications

### Grounds • 01–06

Paint at 2560 × 1440 or larger. Deliver opaque **1280 × 720 sRGB WebP**. Keep the full image useful. Ground and sea are seen through a wide center crop of about 3.12 to 1. Check the middle band from y=155 through y=565. Keep the action corridor at x=160–1120, y=230–490 free of large scenery. A corner tree can be cropped. A cliff across the middle will bury the troops.

The air and orbit reports use a bottom-aligned 640 × 210 view. Check the bottom 420 pixels of the export. Keep the planet edge in the lower 90 pixels and avoid a bright sun behind either craft. At phone size, squint at the image. The units must catch the eye before the terrain does.

### Miniatures • 07–28

Supply transparent **384 × 96 WebP**, four equal 96 × 96 cells, left to right, no gutter or trimming. Use the center of each cell at (48,48) as the pivot. Leave at least four pixels of clearance on all sides in every pose. Keep the figure anchored within one pixel between frames.

| Frame | Purpose | What to paint |
| --- | --- | --- |
| 1 | Default and reduced motion | Complete, readable ready pose. Every asset must work by itself here. |
| 2 | Anticipation | Gather the horse, lift the weapon, bank slightly or start an engine pulse. |
| 3 | Action | Extend, fire, recoil or reach the strongest bank. Keep the object centered. |
| 4 | Recovery | Return toward frame 1 without a visible pop. |

Preview at 8 frames per second. Deliver the sheet as a still WebP. The current view shows frame 1 and moves formations in code. Additional poses are for playback support. Do not put a missile, rider trail, wake or detached shadow in another frame. Test foot troops at 14–18 pixels, cavalry and armor at 20–26, ships at 44–60 and aircraft or orbital markers at 64–96. Check facing in both directions.

### Impacts • 29–35

Supply transparent **384 × 256 WebP**, three columns and two rows of 128 × 128 cells. Read across row one, then row two. Center the strike at (64,64) in each cell. Hold eight clear pixels inside every edge. Frame 1 must show a readable hit, frame 2 expands, frame 3 peaks, frame 4 breaks apart, frame 5 fades, frame 6 nearly disappears. Check at 10 frames per second and as a single still. No screen flash, full-frame tint, black matte, looping fire or permanent damage. A burst should leave the figures visible on either side.

### Defenses • 36–47

Supply transparent **256 × 256 WebP** pieces. Keep matching states registered on the same canvas. The wall runs vertically. Attack comes from the left. A lane crosses horizontally at y=128.

- Trench ends meet at x=128 on the top and bottom pixel rows. Match direction, width and color across the join. Snap the lining to the same path. Separate wire can disappear independently. Check three copies stacked and three lines side by side.
- Align gate thresholds at (128,128). Reserve y=88–168 for the passage. Keep both towers in identical positions as damage changes. A damaged gate has cracks and a closed entrance. A breached gate has a passable light gap at least 64 pixels tall. Keep debris above and below the lane.
- Use wood for Ancient and Bronze, stone for Iron through Renaissance, reinforced material for Industrial through Future. Deliver the intermediate damaged state for stone only in this order. Use the same open town cluster behind each material.
- Keep an editable layer each for base, damage, trim and shadow. Put empty space around the crater so it can rotate. Avoid clipped shadows and a rectangular color fringe.

## Exact paint list

Use these relative paths under `exports/`. File names are case sensitive. **Refresh** identifies an existing art role. **New** needs a new runtime hookup. Send both in the handoff package without overwriting the live game.

### Battlefields

| ID | Export | Work | Direction |
| --- | --- | --- | --- |
| 01 | `grounds/bg_land_medieval.webp` | Refresh | Warm meadow at Greyford. Short grass and a worn path. Rocks and oaks at corners. The path must not resemble a trench. |
| 02 | `grounds/bg_naval_open_sea.webp` | Refresh | Deep teal sea. Wind at upper left. Broken glints on outer swells. No coastline or wakes. |
| 03 | `grounds/bg_air_modern.webp` | Refresh | High view through cumulus gaps toward distant farmland. Mid-value blue opening across the interception lanes. |
| 04 | `grounds/bg_orbital_earth.webp` | Refresh | Deep indigo space. Fine stars and a thin blue atmospheric rim along the bottom. No satellites. |
| 05 | `grounds/bg_trench_mud.webp` | New | Muted olive and wet clay with churned earth and scattered stones. Leave all breastworks and shell craters to overlays. |
| 06 | `grounds/bg_siege_approach.webp` | New | Dry tawny ground and a faint worn approach from left toward center right. No walls or houses. |

### Figures and craft

| ID | Export | Work | Direction |
| --- | --- | --- | --- |
| 07 | `miniatures/land/land_medieval_spear.webp` | Refresh | Kite shield and long ash spear. Brace with spear pointed right. |
| 08 | `miniatures/land/land_medieval_heavy_infantry.webp` | Refresh | Broad mail shoulders and shield. Raise sword on frame 3. |
| 09 | `miniatures/land/land_medieval_crossbow.webp` | Refresh | Wide bow limbs. Draw then loose. No arrow trail. |
| 10 | `miniatures/land/land_medieval_cavalry.webp` | Refresh | Horse and rider with distinct lance silhouette. Gather and extend legs. |
| 11 | `miniatures/naval/naval_galley.webp` | Refresh | Low hull and parallel oars. Shift blades together. |
| 12 | `miniatures/naval/naval_ship_of_line.webp` | Refresh | Broad wooden hull and three square sail groups. Reefed canvas and gun decks. |
| 13 | `miniatures/naval/naval_destroyer.webp` | Refresh | Long steel bow and one forward turret. Keep wake separate. |
| 14 | `miniatures/naval/naval_submarine.webp` | Refresh | Narrow cigar hull with one conning tower. No sail or surface spray. |
| 15 | `miniatures/air/air_prop_fighter.webp` | Refresh | Straight wings and small propeller disc. Vary prop blur. |
| 16 | `miniatures/air/air_modern_fighter.webp` | Refresh | Swept wings and twin tails. Small controlled roll. |
| 17 | `miniatures/air/air_ucav.webp` | Refresh | Uncrewed swept flying wing. No canopy. |
| 18 | `miniatures/air/air_strategic_bomber.webp` | Refresh | Long span and four nacelles. Slow bank. |
| 19 | `miniatures/orbital/orbital_escort.webp` | Refresh | Compact armored escort with two outboard thrusters. Bright core. |
| 20 | `miniatures/orbital/orbital_capital_ship.webp` | Refresh | Heavy segmented spine with docking bays. Slow power cycle. |
| 21 | `miniatures/orbital/orbital_interceptor.webp` | Refresh | Short dart with cutaway fins and a single engine. |
| 22 | `miniatures/land/land_industrial_rifle.webp` | Refresh | Steel helmet and long rifle. Low advancing stance. |
| 23 | `miniatures/land/land_industrial_trench_infantry.webp` | Refresh | Low firing crouch with a short pack. Recoil into cover. |
| 24 | `miniatures/land/land_industrial_armor.webp` | Refresh | Wide early tracked hull with side sponsons. Move track shoes. |
| 25 | `miniatures/land/land_industrial_artillery.webp` | Refresh | Split carriage and heavy barrel. Show short recoil. |
| 26 | `miniatures/land/land_ancient_siege.webp` | Refresh | Wooden wheeled siege frame with a swinging ram. |
| 27 | `miniatures/land/land_medieval_siege.webp` | Refresh | Timber throwing arm and counterweight. Wind up and release. |
| 28 | `miniatures/land/land_renaissance_cannon.webp` | Refresh | Bronze barrel and two large wooden wheels. Short recoil. |

### Hits and splashes

| ID | Export | Work | Direction |
| --- | --- | --- | --- |
| 29 | `effects/fx_arrow_impact.webp` | Refresh | Small dust flick with a few dry flecks. No fireball. |
| 30 | `effects/fx_naval_broadside.webp` | Refresh | Warm muzzle blink then wind-blown rolling smoke. |
| 31 | `effects/fx_water_column.webp` | New | Narrow white plume opens into foam and droplets. |
| 32 | `effects/fx_aircraft_hit.webp` | Refresh | Brief spark fan then thin brown vapor. |
| 33 | `effects/fx_orbital_hull_hit.webp` | Refresh | White-hot pinprick and cooling shards. No smoke in vacuum. |
| 34 | `effects/fx_trench_shellburst.webp` | Refresh | Amber core, asymmetric earth fan and settling clods. |
| 35 | `effects/fx_masonry_hit.webp` | New | Stone fragments fall outward. Keep the actual breach separate. |

### Trenches and siege pieces

| ID | Export | Work | Direction |
| --- | --- | --- | --- |
| 36 | `works/trench_zigzag.webp` | New | One vertical trench section with offset traverse and dark floor. Join at x128. |
| 37 | `works/trench_wire.webp` | New | Separate sparse wire and stakes. Join at x128. |
| 38 | `works/trench_revetment.webp` | New | Timber and sandbag lining matching the zigzag exactly. |
| 39 | `works/trench_crater.webp` | New | Single low rim crater. Transparent outside the rim. |
| 40 | `works/siege_wood_gate.webp` | New | Closed early timber gate with sharpened stakes. |
| 41 | `works/siege_wood_breach.webp` | New | Same timber gate with broken beams and a clear opening. |
| 42 | `works/siege_stone_gate.webp` | New | Twin square towers with closed portcullis. |
| 43 | `works/siege_stone_damaged.webp` | New | Matching towers with cracks and chipped masonry. Gate closed. |
| 44 | `works/siege_stone_breach.webp` | New | Matching towers framing an open, rubble lined gap. |
| 45 | `works/siege_concrete_gate.webp` | New | Low modern reinforced checkpoint with sealed barrier. |
| 46 | `works/siege_concrete_breach.webp` | New | Same reinforced checkpoint with barrier collapsed. |
| 47 | `works/siege_town.webp` | New | Three roof shapes for the defending town. No wall or gate. |

## Handoff and acceptance

Deliver **HOE-BATTLE-ART-001-v1.zip** with these folders.

- `exports/` contains exactly the 47 WebPs above. Keep the folder names. Use sRGB with straight alpha where required. Use lossless alpha for edges. No animated WebP files.
- `masters/` contains editable source files by ID, including separate damage and trim layers. Provide a source index if multiple assets share a master.
- `review/` contains a labeled contact sheet for each of the six theaters and a close-up of the gate states and trench seams. Include the real display sizes next to the larger images. No new interface designs are needed.
- Include the completed CSV with actual bytes and source credits. Include license records or a statement of original authorship. List any third-party tools or source material that affect commercial use.

**Artist check before delivery**

- [ ] All 47 names match, each cell has the correct dimensions, and no edge bleeds into its neighbor.
- [ ] The same figure faces both ways cleanly. No unit flickers, slides, shrinks or jumps when its four frames are stepped.
- [ ] On dark, light and checkerboard backgrounds there is no white fringe, black box, clipped smoke or isolated pixel.
- [ ] At phone size a viewer can distinguish rider from foot soldier, jet from drone, ship from submarine, and open from closed gate without labels.
- [ ] Ground remains usable with no walls, no trenches and no units. A single overlay changes the depicted state.
- [ ] All six sheets remain legible in grayscale. The two sides remain distinct through shape and placement.

**Integration check after delivery**

Engineering maps `grounds/` into `web/src/assets/combat/backgrounds/`, and existing miniatures and effects into the matching `web/src/assets/combat/bc06/` subfolders. Check the asset selector in [bc06_assets.js](../../web/src/lab/bc06_assets.js) before replacing any role. New terrain, works, splashes and masonry hits must be wired to state explicitly. Keep the current fallback until each mapping works. The current report view uses representative fighter, drone and escort art. A supplied bomber or capital ship must only be selected when the report supports that identification.

Check 780 × 360 and 360 × 780 in the game, then check an Android device in landscape. Confirm pressure, losses, troop selection, commands and replay remain readable. Verify the combat log and artwork agree on the winning side, losses and defenses. Compare the packaged size before and after integration against the game's 100 MB target. Keep masters out of the APK.
