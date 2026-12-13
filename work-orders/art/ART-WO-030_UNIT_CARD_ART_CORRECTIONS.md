# ART-WO-030 — Unit card art: corrections, style consistency and phone readability

Requested by Mark, 2026-12-13. Scope: the recruitment/roster **unit card** art for all 365 land, naval and air units. Great People portraits are out of scope (ART-WO-029 covers them). Tactical-battle art is out of scope.

Reference images (same folder as this file):

- `contact-sheet-1.jpg` … `contact-sheet-8.jpg`: every unit card as the game resolves it today, sorted by era, labelled with unit id and in-game name.
- `phone-size-all-365.jpg`: every card cropped and scaled the way the phone UI shows it (about 38×30 to 54×54 CSS px). Rows run Ancient → Future.
- `plate-vs-painted-24-core-units.jpg`: 24 of the 27 core units that currently show a cream "catalogue plate" (left) next to the painted card that already exists in the repo for the same unit (right). The other three (`crossbowmen`, `artillery_corps`, `void_dreadnought`) were checked the same way.

## 1. Audit results in one paragraph

Every one of the 365 units resolves to its own image file. There are no missing files, no byte-identical copies and no near-duplicate images (perceptual hash check, threshold 40/256). The problems are elsewhere: 6 images are wrong for the unit (anachronism, wrong culture, wrong subject), 27 core units use a different art style from the other 338, about 15 images are too dark or too empty to read on a phone, and most Ancient-to-Medieval cards blur into the same brown crowd scene at phone size. Several pairs of units are near-identical as game units too, so their cards look alike; see section 5.

## 2. Must remake: wrong for the unit (priority 1)

| Unit id (in-game name) | Era | Current file | Problem | Brief for the new card |
|---|---|---|---|---|
| `med_pod_dropship` (Automated Med-Pod Wing) | Future | `cards/units/med_pod_dropship.webp` (256×256) | Flat clip-art on a pure white background with cartoon red crosses. Only card in the game in this style. | Painted, dark-sky battlefield scene matching the other Future cards: 2–3 sleek white-and-teal stasis pods with a soft medical glow descending on thrusters toward a smoking frontline, one pod open with a wounded soldier inside. Avoid the Red Cross emblem (protected symbol); use a green or teal caduceus-free medical glyph. |
| `shaman_warband` (Totem War-Chanters) | Ancient | `cards/units/shaman_warband.webp` | Plains-nation feathered war bonnet and carved totem pole. This is a generic unit every Ancient culture can raise (Celtic, Nile, Steppe, Jōmon…), so a single real culture's sacred regalia reads as a stereotype, and the war bonnet is far later than the Ancient era. | Culture-neutral prehistoric ritual band: 3–4 drummers and chanters with ochre body paint, hide cloaks, bone and shell charms, antler or animal-skull headdress, a tall pole hung with skulls, feathers and cloth strips (not a carved totem), torch smoke. Warm firelight so it separates from the brown crowd cards. |
| `spearmen` (Spearmen) | Ancient (needs Bronze Working) | `cards/units/spearmen.webp` | Greek Corinthian helmet, bronze aspis and linen cuirass: that is a Classical hoplite, and it duplicates `hoplites` (Bronze). | Early spear infantry: leather or hide caps, wicker or hide shields, simple bronze-tipped spears, no metal helmets or body armour. One front figure in a braced spear stance. |
| `royal_guard_b` (King's Shield-Bearers) | Bronze | `cards/units/royal_guard_b.webp` | Kite-ish shields with fleur-de-lis heraldry and medieval styling. | Bronze Age palace guard: tall rectangular or figure-eight ox-hide shields, burnished bronze scale armour, boar's-tusk or conical bronze helmets, palace columns behind. Mycenaean, Hittite or Egyptian-New-Kingdom flavour, not heraldic. |
| `men_at_arms` (Men-at-Arms) | Iron/Medieval (Feudalism) | `cards/units/hoe_medieval_man_at_arms.webp` (cream plate) | Morion helmet and slashed doublet: a 16th-century soldier, not a medieval man-at-arms. | Painted card already exists and is correct: `cards/units/men_at_arms.webp` (armoured knight on foot with poleaxe). **No new art needed if the route is switched** (section 3). |
| `swordsmen` (Swordsmen) | Bronze tag, needs Iron Working | `cards/units/hoe_iron_swordsman.webp` (cream plate) | Nasal helmet and round shield: early-medieval Norman look. | Painted card already exists and fits: `cards/units/swordsmen.webp` (Classical/Iron-Age swordsman). **No new art needed if the route is switched.** |

## 3. Style consistency: the 27 cream "catalogue plates" (priority 1)

These 27 units are the most-seen units in the game: every AI nation's starting army in every era is built from them. They currently show a single small figure on a cream parchment background, while the other 338 cards are full painted scenes. The mismatch is obvious in the roster, and they look the least finished.

Painted versions already exist in the repo for all 27. After a visual check:

**Reroute to the existing painted card (code change only, no new art), 25 units:** `swordsmen`, `galley`, `trireme`, `men_at_arms`, `crossbowmen`, `knights`, `trebuchet`, `cog`, `pike_and_shot`, `musketeers`, `cuirassiers`, `cannon`, `galleon`, `rifle_division`, `artillery_corps`, `mech_infantry`, `main_battle_tank`, `missile_cruiser`, `powered_armour`, `drone_swarm`, `hover_tank`, `assault_walker`, `battleship`, `void_dreadnought`, `orbital_drop_support`. (The painted files are `cards/units/<id>.webp` or `cards/ships/<id>.webp`.)

**Needs a new painted card, 2 units:**

| Unit | Why the existing painted card can't be used | Brief |
|---|---|---|
| `fighter_wing` (Industrial) | The painted file shows modern jet fighters. The unit is a WWI/interwar fighter wing. | Three biplanes or early monoplanes in a tight V over a cloud deck, roundels or neutral national markings, one banking toward the viewer. Must look different from `biplane_fighter` (single biplane, close-up) and `recon_biplane` (camera plane over trenches). |
| `armored_division` (Industrial) | Painted file is a long column of tiny tanks: unreadable at phone size. | One mid-war tank (riveted hull, small turret) breaking through barbed wire at 3/4 angle, filling 70% of the frame, two more behind in haze. Must differ from `landship_tank` (WWI rhomboid). |

The decision to switch routes was made under the earlier work orders that installed the plates (ART-WO-002/004/005/006). The CEO should confirm the switch before it is made. See Questions.

## 4. Phone readability (priority 2)

How the UI shows cards on a phone: `roster-unit` crops to the full width × 62/54/34 px high with `object-position: center 32%`; `roster-reserve` is 42×36; recruit rows are 38×30 to 54×54; all use `object-fit: cover`. So the top and bottom of every square card are cut off, and the subject must sit in the **middle 60% band**, slightly above centre.

Findings from `phone-size-all-365.jpg`:

1. **Ancient → Medieval cards (about 150) read as one brown-gold texture.** Almost all are 6–20 figures in the same warm earth palette with dust. At 40 px a player cannot tell clubmen from copper axemen from hill tribesmen. This is the biggest readability problem and the most work to fix.
2. **Dark or empty cards** that vanish at phone size: `interceptor_jet` (tiny plane in an empty pale sky), `stealth_starfighter`, `stealth_fighter`, `stealth_tank`, `stealth_hover_tank`, `neural_commandos`, `uboat_wolfpack`, `orbital_logistics_u`, `clan_guard`, `railgun_cruiser`, `siege_miners_m`, `commando_unit`, `gunship_ac130`, `ew_battalion`, `sat_uplink_corps`, `neural_command_hq`. (Measured: lowest luminance contrast and edge detail at 48 px.)
3. **Top-down formations** (`musket_square`, `tercio_pikemen`) read as patterns, not units.

Requested approach, pick one (see Questions):

- **Option A, thumbnail layer (recommended).** Keep every existing painted card for the large views. Add one small **thumbnail** per unit, 256×256 WebP: a single hero figure (or vehicle/ship) at 3/4 view, filling about 70% of the frame, subject centred in the middle 60% band, clean silhouette against a lighter, desaturated backdrop, one strong accent colour per role (see palette below). The game uses the thumbnail wherever an image is shown under 80 CSS px.
- **Option B, repaint the worst offenders only.** Repaint the 16 dark/empty cards in item 2 and the 2 top-down cards in item 3 with a closer camera and a brighter rim light. Leave the crowd scenes.

Role accent palette for thumbnails (so roles read by colour at a glance): infantry warm red, spear/pike amber, ranged green, cavalry/mounted gold, siege/artillery orange, armour steel blue, support/medical teal, naval deep blue, air sky blue, special forces violet. The accent goes into banners, cloth, glow or sky tint, never a flat frame.

## 5. Look-alike pairs (priority 3, after a design decision)

These pairs share era, role and unlocking tech and have near-identical images. Several are also near-duplicates as game units, so a design decision may merge some (see the main review). If both are kept, each needs a visibly different composition:

| Pair | Same tech | Make them differ by |
|---|---|---|
| `flamethrower_squad` / `flamethrower_team` | Applied Chemistry / Chemistry | Squad: assault through a trench with three operators. Team: two-man crew with a fuel cart torching a bunker. |
| `railway_gun` / `railway_siege_gun` | Railways (both) | Gun: long naval-gun barrel on a flatcar. Siege gun: squat super-heavy mortar on a turntable wagon. |
| `manpads_team` / `manpads_ad_team` | Guided Missiles (both) | One shoulder-launch close-up vs. a vehicle-mounted launcher on a light truck. |
| `sp_artillery` / `sp_howitzer` | Combined Arms (both) | Tracked vs. wheeled chassis, different camouflage. |
| `aegis_cruiser` / `aegis_destroyer` / `missile_cruiser` | Guided Missiles (all) | Cruiser: large hull and twin radar arrays, firing vertically. Destroyer: slimmer, at speed, wake heavy. Missile cruiser: canted box launchers. |
| `bomb_ketch` / `siege_bomb_ketch` | Naval Gunnery / Gunpowder | Ketch at sea vs. ketch shelling a harbour fort at night. |
| `biplane_fighter` / `fighter_wing` / `recon_biplane` | Aviation (all) | See section 3. |
| `jet_fighter` / `multirole_jet` / `interceptor_jet` | Jet Engines (all) | Interceptor: climbing vertically with afterburner. Multirole: loaded with bombs. Jet fighter: dogfight. |
| `militia` / `levy` | — | Militia: town folk with makeshift weapons behind a palisade. Levy: farmers with pitchforks marching in a column. |
| `field_hospital` / `field_ambulance` / `medical_corps` | Electronics / Sanitation / — | Tent hospital vs. motor ambulance vs. stretcher bearers under fire. |

## 6. Technical spec for every delivered card

- Format: WebP, quality 82–88, sRGB, square. Card master **512×512**; thumbnail (Option A) **256×256**.
- Current files are mixed sizes (297 at 280×280, 37 at 280×279 which are one pixel short, 26 at 512, 4 at 256, 1 at 1024). New deliveries should use the sizes above. The 37 files at 280×279 can be fixed by padding; no new art needed.
- Keep each card under 120 KB (thumbnails under 30 KB) so the main APK stays under the 100 MB target.
- Subject in the middle 60% vertical band, slightly above centre, so the UI crop never cuts heads or turrets.
- No text, numbers, logos or real-world protected emblems (Red Cross, real national insignia) in the art.
- Painted style matching the current majority set: oil/gouache rendering, dramatic side light, atmospheric depth.
- File names: `cards/units/<unit_id>.webp` or `cards/ships/<unit_id>.webp` for cards; `cards/thumbs/<unit_id>.webp` for thumbnails. Unit ids must match exactly (lower case, underscores).
- Deliver with a manifest CSV: `unit_id, file, width, height, bytes, sha256, notes`.

## 7. Acceptance checks

1. Every file in the manifest exists, matches its size, and is under the byte limit.
2. At 40×40 px, a viewer can tell the unit's role (infantry, ranged, cavalry, siege, armour, naval, air, support) without the label.
3. No two cards in the same era and role share the same composition.
4. Sections 2 and 3 items reviewed side by side with the old card and approved by the CEO.

## Delivery order

1. Section 2 remakes (4 new cards: `med_pod_dropship`, `shaman_warband`, `spearmen`, `royal_guard_b`) and section 3 new cards (2: `fighter_wing`, `armored_division`). **6 new cards total.**
2. Section 4: Option A thumbnails (365) or Option B repaints (18).
3. Section 5 pairs, after design confirms which units stay.
