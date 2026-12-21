# Honor of Empires • Later-era battle art

**HOE-BATTLE-ART-002 · Ready for assignment · Unassigned**  
Genesis Entertainment · 21 December 2026 · Android landscape  
[46-file checklist](HOE-BATTLE-ART-002.csv) · [First order and shared art direction](HOE-BATTLE-ART-001.md)

Give each era its own silhouette at phone size. A player should recognize a tracked landship, a modern tank or a hovering gun platform before reading the unit name. Follow the approved Greyford composition, with large readable groups, clear open ground between them and a single point of action. Keep the interface, flags, counts, arrows and portraits out of the art.

Continue order 001 unchanged. Reuse its industrial riflemen, trench infantry, early armor, field guns, modern fighter, drone, bomber, destroyer, submarine, orbital escort, capital ship, interceptor, effects and concrete gates. This order adds specialist shapes and refreshes selected existing sheets. Use the existing sky, ocean, orbital and mud grounds where a replacement is not listed. No full-screen paintings or concept screens are needed.

## First priority • Show the cost of leaving cover

Use the industrial trench infantry from 001 as the pose reference. Send 002-01, 07–08 and 13–14 first with the corresponding 001 figure for scale. Show each soldier both facing right and mirrored in the review sheet. The export always faces right.

- **Holding.** The player sees helmets, shoulders and gun barrels above the parapet. Keep the torso centered, with the muzzle extending to the right. The firing pose stays in its bay. Keep sandbags, earth, wire, friendly markings and shadows off the soldier sheet.
- **Counterattacking.** Show the same helmet, pack and weapon in the open-ground pose. The game moves the figures forward. Leave the empty works behind. Do not put a protective glow, a shield, a wall or dirt around a moving figure.
- **Mixed line.** Show a review crop where one group stays in the bays and another crosses open ground. Guns and vehicles stand behind the works. Keep a clear gap between infantry and the nearest track. Check all three trench depths, then check the empty line with no permanent troops.
- **Fit.** The live view uses four firing bays on each vertical line, spaced 48 game units apart. The line shifts 7 units to each side of center on alternating bays. Use the [shared field geometry](../../web/src/ui/battle_scene.js) for alignment. Keep the front lip, dark floor and rear wall editable separately. Check the figure is visible after the front lip overlays it.

## Production files

| Batch | Deliverables | Files | Compressed target |
| --- | --- | ---: | ---: |
| A | Infantry, vehicles, guns, early naval and air specialists | 19 | 418 KiB |
| B | Modern and future aircraft, fleets and orbital units | 13 | 286 KiB |
| C | Six grounds, five defensive pieces and three impacts | 14 | 1,532 KiB |
| **Total** | | **46** | **2,236 KiB** |

Use sRGB still WebP. Paint from 65–75 degrees above horizontal in parallel perspective. Light the ground from the upper left, with soft overhead light on mirrored units. Industrial equipment uses worn steel, ochre and canvas. Modern equipment uses olive, basalt gray and glass. Future equipment uses graphite and pale ceramics with restrained light at the engines or weapons. Save saturated red and blue for the game. Avoid baked team colors, text, trademarks, recognizable franchise designs and long cast shadows.

- **Miniatures** use transparent 384 × 96 sheets with four 96 × 96 cells, each centered at (48,48). Leave four pixels clear inside every edge. Frame one must carry the whole identity in a still. The next three frames show anticipation, action and recovery. Keep pivots within one pixel. Preview at 8 fps and mirrored. No loose projectiles, wakes or detached trails.
- **Grounds** use opaque 1280 × 720 exports from masters at least twice as large. Inspect the wide crop from y=155–565. Keep x=160–1120, y=230–490 quiet. No baked combat, soldiers, gates or trenches.
- **Works** use transparent 256 × 256 pieces. Trenches join at x=128 on both horizontal edges. Stack three vertically and compare with 001. Gates face left and share a center at (128,128). Reserve y=88–168 for the lane. The breach opens at least 64 pixels vertically. Register all three states exactly.
- **Impacts** use transparent 384 × 256 sheets, three columns by two rows. Center each 128-square cell on (64,64) with eight pixels clear. Read across then down. Strike, expand, peak, break, fade, disappear. Check at 10 fps. No full-screen flash.

### Batch A • Ground forces and industrial specialists

| ID | Era | File | Reference | What must read |
| --- | --- | --- | --- | --- |
| 01 | Industrial | `miniatures/land/land_industrial_machinegun.webp` | machine_gun_company | Low tripod, two helmets and a short belt. Keep the barrel clear above the parapet. Brace, recoil, reset. |
| 02 | Industrial | `miniatures/land/land_industrial_landship.webp` | landship_tank | Long rhomboid tracks and side cannon. Show the upper track moving independently of the armored roof. |
| 03 | Industrial | `miniatures/land/land_industrial_rail_gun.webp` | railway_siege_gun | Heavy breech, twin bogies and a very long barrel. Recoil along its axis. Keep track scenery separate. |
| 04 | Industrial | `miniatures/air/air_zeppelin.webp` | zeppelin_bomber | Cigar envelope, tail fins and compact gondola. Light shifts along the ribs. No painted bombs. |
| 05 | Industrial | `miniatures/naval/naval_early_carrier.webp` | fleet_carrier_i | Straight open deck, small island and squared lift. Narrow wake-free hull with a turning deck prop. |
| 06 | Industrial | `miniatures/naval/naval_uboat.webp` | uboat_wolfpack | Narrow tapered hull, low conning tower and deck gun. Show the periscope rising. Keep submerged parts subdued. |
| 07 | Modern | `miniatures/land/land_modern_rifle.webp` | modern foot troops | Short carbine, helmet, webbing and a small pack. Distinct forward stride and tight rifle profile. |
| 08 | Modern | `miniatures/land/land_modern_dug_in.webp` | modern infantry holding cover | Match the previous soldier. Low shoulders, elbows planted, barrel pointing out. Rise slightly, fire, duck. |
| 09 | Modern | `miniatures/land/land_modern_special_infantry.webp` | marine_meu / sas_tier1 | Goggles, compact pack and short stock. Low two-step advance. No recognizable insignia. |
| 10 | Modern | `miniatures/land/land_modern_mechanized.webp` | mech_infantry | Boxy personnel carrier with rear ramp, raised hatch and small turret. Show wheel or track movement. |
| 11 | Modern | `miniatures/land/land_modern_armor.webp` | main_battle_tank | Wide low turret, long gun and clearly separated track skirts. Recoil and faint dust at the tracks. |
| 12 | Modern | `miniatures/land/land_modern_artillery.webp` | sp_artillery | Tall rear turret on tracks. Elevate a long barrel and recoil. Keep the silhouette distinct from a tank. |
| 13 | Future | `miniatures/land/land_future_infantry.webp` | plasma_infantry | Compact armored boots, paired shoulder plates and thick plasma rifle. Brief muzzle glow on frame three. |
| 14 | Future | `miniatures/land/land_future_dug_in.webp` | future infantry holding cover | Same helmet and rifle in a crouch. Lean forward, discharge, settle. Keep the silhouette clear with glow disabled. |
| 15 | Future | `miniatures/land/land_future_powered_infantry.webp` | grav_infantry | Oversized shoulder yoke and twin back thrusters. Brief lift. Keep the pelvis anchored over the same spot. |
| 16 | Future | `miniatures/land/land_future_hover_tank.webp` | hover_tank | Low disk turret, angular hull and four skirt vents. Alternate vent light. No wheels or long trails. |
| 17 | Future | `miniatures/land/land_future_mech.webp` | assault_walker / titan_walker | Broad cockpit between two weapon arms. Offset legs and show weight passing from foot to foot. |
| 18 | Future | `miniatures/land/land_future_drone.webp` | drone_swarm / hunter_drone_hives | Single small three-point craft. Tilt on attack. The game repeats these to form a swarm. |
| 19 | Future | `miniatures/land/land_future_energy_artillery.webp` | kinetic_artillery / antimatter_siege | Two long rails on a thick stabilizer base. Charge along the rails and cool to dark. |

### Batch B • Aircraft, ships and orbital units

| ID | Era | File | Reference | What must read |
| --- | --- | --- | --- | --- |
| 20 | Modern | `miniatures/air/air_stealth_fighter.webp` | stealth_fighter | Faceted pointed nose and swept diamond wings. Roll slightly to expose the opposite wing. |
| 21 | Modern | `miniatures/air/air_stealth_bomber.webp` | stealth_bomber | Broad tailless wing with a scalloped trailing edge and two inset exhausts. Slow shallow bank. |
| 22 | Modern | `miniatures/air/air_gunship.webp` | gunship_ac130 | Broad straight wings and four propellers. Show a controlled turn with the propellers blurred only during action. |
| 23 | Modern | `miniatures/naval/naval_supercarrier.webp` | supercarrier | Angled launch deck, twin lifts and compact island. Change radar angle. Leave the flight path clear. |
| 24 | Modern | `miniatures/naval/naval_missile_cruiser.webp` | missile_cruiser / aegis_destroyer | Square radar faces and long forward missile cells. Open a hatch for launch. Keep the missile separate. |
| 25 | Modern | `miniatures/naval/naval_attack_sub.webp` | nuclear_sub | Smooth dark teardrop hull with swept stern planes, sail and rounded bow. No deck cannon. |
| 26 | Future | `miniatures/air/air_future_fighter.webp` | future fighter fallback | Split nose and twin vector nozzles. Roll into a turn with a brief white core in the engines. |
| 27 | Future | `miniatures/naval/naval_railgun_cruiser.webp` | railgun_cruiser | Wave-piercing bow and twin long deck rails. Capacitors pulse once along the rails. |
| 28 | Future | `miniatures/naval/naval_laser_frigate.webp` | laser_frigate / plasma_corvette | Short trimaran with raised emitters. Rotate one emitter. Open water visible between hulls. |
| 29 | Future | `miniatures/naval/naval_cloaked_sub.webp` | cloaked_sub_cruiser | Wide manta hull with recessed sail and paired fins. A small ripple crosses the bow. Always readable. |
| 30 | Future | `miniatures/orbital/orbital_battlestation.webp` | orbital_battlestation | Broken ring around a fixed docking hub, gun ports facing right. Slow rotation of outer segments. |
| 31 | Future | `miniatures/orbital/orbital_strike_craft.webp` | orbital_bomber | Deep armored center pod and short triangular wings. Open the bomb bay on frame three. |
| 32 | Future | `miniatures/orbital/orbital_carrier.webp` | carrier_dreadnought | Two long hangar spines around a dark launch channel. Light travels to the bow. Omit docked fighters. |

### Batch C • Grounds, works and impacts

| ID | Era | File | Reference | What must read |
| --- | --- | --- | --- | --- |
| 33 | Industrial | `grounds/bg_land_industrial.webp` | industrial field | Muted ochre dirt, churned wagon tracks and a damaged rail spur at the edge. Keep the center open. |
| 34 | Modern | `grounds/bg_land_modern.webp` | modern field | Olive scrub, a broken service road, tire tracks and distant utility buildings along the margins. |
| 35 | Future | `grounds/bg_land_future.webp` | future field | Pale mineral flats, fractured composite paving and recessed conduits at the edges. Avoid bright neon. |
| 36 | Modern | `grounds/bg_trench_modern.webp` | modern trench | Disturbed earth, tire marks and worn service routes behind the line. No permanent trenches, wire or vehicles. |
| 37 | Future | `grounds/bg_trench_future.webp` | future trench | Excavated pale rock and slag scars. Dry hard light and cool shadows. Leave the center clear for the works. |
| 38 | Future | `grounds/bg_siege_future.webp` | future siege | Concrete apron with shallow expansion joints and an outer utility district. Leave the gate and breach corridor empty. |
| 39 | Modern | `works/trench_modern.webp` | modern trench lining | Precast revetments, sandbag parapet and dark recess. Match the 001 zigzag and firing bays. |
| 40 | Future | `works/trench_future.webp` | future trench lining | Segmented blast panels and a dark firing step. Match 001 joins. Small edge lights stay below helmet level. |
| 41 | Future | `works/siege_future_gate.webp` | future sealed gate | Twin blast doors, two armored pylons and heavy hinges. Dark closed seam across the full passage. |
| 42 | Future | `works/siege_future_damaged.webp` | future damaged gate | Same outline with buckled plates, chipped edges and two dark craters. Door remains visibly shut. |
| 43 | Future | `works/siege_future_breach.webp` | future breached gate | Door panels folded to the sides. Retain the pylons. A pale open lane runs through the entire gap. |
| 44 | Modern | `effects/fx_missile_hit.webp` | confirmed missile hit | Compact hot point expands into a short orange burst and cool gray vapor. No baked trail or target. |
| 45 | Future | `effects/fx_plasma_hit.webp` | confirmed energy hit | Small ivory spark, short violet corona, then thin fading fragments. Keep the center legible. |
| 46 | Future | `effects/fx_blast_panel_hit.webp` | future gate impact | A few angular metal fragments, brown-gray dust and sparks. Keep the gate out of the sheet. |

## Handoff and acceptance

For each batch send the runtime tree under `HOE-BATTLE-ART-002/runtime/`, layered masters under `masters/`, contact sheets under `review/` and a copy of the checklist with actual sizes, rights and source notes. Keep masters and proofs outside the APK. Flag any size exception and include a smaller alternate. Provide original or commercially licensed work.

- [ ] Check infantry at 14–18 pixels, armor at 20–26, ships at 44–60 and aircraft and orbital craft at 64–96. Include one actual 780 × 360 crop per batch. Verify in grayscale, on dark and light backgrounds and with motion disabled.
- [ ] Show the same industrial, modern and future formations on pale snow and dark earth. No white fringe or black box around any tile. No frame bleeds into the next.
- [ ] Show the closed, damaged and breached gate side by side. Show the submarine, carrier and cruiser silhouettes without their names. Include one orbital example with no water or aircraft trails.
- [ ] Engineering checks the [unit selector](../../web/src/lab/bc06_assets.js) and [battle renderer](../../web/src/lab/battle_overhead.js) against the current unit and position. Use the unit’s own era for a mixed army. Choose a dug-in pose only for infantry in a firing bay. Preserve existing fallbacks until each new mapping is verified. A generic report must never imply a particular weapon, hull or aircraft was present without supporting battle data.

These files are requested for production. They are not included in this order or already enabled in the game.
