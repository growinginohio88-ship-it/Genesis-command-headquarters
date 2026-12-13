# Retail Baron — WO-06 Voltage Electronics (RIV-E01–E09)

V2 detailed/smooth standard, Option D (full detail, no LODs).
Accent cyan #22D3EE / magenta #D946EF, dark glossy floor, white tables,
emissive screens. Fixtures fit the 1.5 x 0.8 m grid and 1.3 m height cap
(TV wall / neon sign are wall-mounted). 16 GLBs + 4 textures, all validated.

- RIV-E01 Laptop table — white table, cyan/magenta LED edge strips, 2 open laptops
  (keyboard grids, trackpads, emissive screens with UI/chart geometry), price cards,
  boxed stock on the lower shelf.
- RIV-E02 Phone island — 4 phones on clear acrylic stands, screens cyan/magenta/
  yellow/green, security cables, price cards.
- RIV-E03 Headphone rack — 3 pole stands, over-ear headphones in red/white/blue
  (band, cups, cushions, emissive accents), coiled cables.
- RIV-E04 Smart speaker plinth — 3 fabric cylinder speakers (charcoal/grey/blue)
  with glowing top rings, fabric banding, magenta/cyan plinth glow lines.
- RIV-E05 Console demo station — monitor with gameplay geometry (hero, HUD),
  console tower with LED strip, controller (sticks, buttons, d-pad) on a cable.
- RIV-E06 Drone display — acrylic pedestal, hovering quadcopter (gimbal camera,
  guard rings, nav LEDs, static blades) + separate `RB_RIV_VoltageDroneRotor.glb`
  (pivot at hub; instance x4 at the motors and spin around Y, swap out static blades).
- RIV-E07 TV wall — modular `RB_RIV_VoltageTVUnit.glb` plus assembled
  `RB_RIV_VoltageTVWall.glb` (12 TVs, 2 rows of 6, 8.0 m wide, rails, LED strip).
  Four 512x288 screen textures in `textures/` (Sunset, Ocean, 8K ULTRA promo,
  Equalizer), designed to tile horizontally for UV scrolling. GLB screens are
  emissive vertex colour; assign the textures to the screen material in-engine
  (our pipeline does not emit UVs yet — a quad UV on the screen face is the only
  engine-side step).
- RIV-E08 Brand and signage — VOLTAGE neon sign (modelled emissive tube letters +
  magenta lightning bolt on a dark panel), TECH HELP desk sign, LED floor-edge
  strips in cyan and magenta (2 m modules).
- RIV-E09 Checkout / Tech Help desk — glossy white counter, cyan under-glow,
  magenta accent line, 2 angled terminals with keyboards/mice, repair mat with
  phone + screwdriver, service bell, 2 stools.
- Bonus shell for the assembled interior: dark glossy floor tile (LED grout lines)
  and wall panel (cyan/magenta light lines).

Previews: fixtures sheet, TV wall, screen textures, signage/desk, shell, and the
assembled 11 m interior on the 3x3 fixture grid (landscape + 390x844), with the
WO-03 Voltage rival staff and shoppers for scale.

Scene budget (`WO-06_scene_budget.json`): interior as rendered ~43,854 tris
(fixtures grid 20,058; TV wall 1,728; desk 1,828; sign 1,220; floor/walls/LED
3,000; staff + 2 shoppers 16,020). A full 20-shopper crowd adds ~93k tris on top,
consistent with the WO-04/05 Option D accounting; instance repeated fixtures
(laptop/phone/headphone tables) to keep draw calls down.

Counts: `WO-06_counts.csv`. Source: generating Python in `source/`.
