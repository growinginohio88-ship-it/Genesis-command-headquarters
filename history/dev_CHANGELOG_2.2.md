# Honor of Empires — Build 2.2 Changelog ("Living World, Era Fortifications, Cultural Counters & Eastern Front")

## 1. Living World & Cultural/Era-Unique Map Counters (`src/ui/unit_silhouettes.js`, `src/ui/map_view.js`)
- **Expansive Cultural & Era Map Silhouettes**: Map counters now draw miniature silhouettes tailored to unit makeup AND nation/culture identity — including German Panzer/Tiger tanks, Soviet sloped T-34s, Japanese Samurai Kabutos & Hinomaru Zeroes, British Redcoat shakos & Spitfires, Roman Scutum shields, Steppe cavalry, and Future AT-AT Walkers, Hover-Tanks, Exo-Troopers, and Delta Starfighters.
- **Animated Living Skies & Seas**: Cities with Air Wings launch smoothly orbiting miniature aircraft patrols, rival warplanes near active fronts exchange live **dogfight tracer bursts**, and fleets at sea trail animated **ocean V-wakes**.

## 2. Era-Evolving Field Fortifications, Bridge Fights & Distant Artillery (`src/sim/field_works.js`)
- **6 Era-Scaling Field Works** constructible directly on owned territories and visibly drawn on the map:
  - *Ancient*: **Border Watchtowers** (+12% def, +1 border sight ring).
  - *Iron/Medieval*: **Fortified Bridgehead** (funnels attackers into a −25% river/bridge crossing penalty without Engineers, +20% def).
  - *Renaissance*: **Bastion Redoubt** (+25% def).
  - *Industrial/WWII*: **Field Trench Line & Bunkers Lv 1–3** (visible zigzag trenches & pillboxes, +15% to +45% def) + **Flak & AA Emplacement** (+60% air defence).
  - *Future*: **Hardened Orbital Bunker** (+40% ground def, +80% air/orbital def).
- **1-Tile Distant Artillery Barrage**: Armies with Artillery or Siege units can shell adjacent wartime enemy territories from 1 tile away — damaging trenches, walls, and troops with an arcing shell & explosion VFX on the map.

## 3. Eastern Front Warfare Upgrade (`src/sim/systems.js`, `src/ui/map_view.js`, `src/ui/game_ui.js`)
- Added the **SPEARHEAD** (Blitzkrieg / Pincer) Front stance alongside `HOLD` and `ADVANCE`, concentrating fast Armour/Mechanized/Cavalry armies onto the weakest breakthrough hinge while Infantry holds the shoulders.
- Rendered WWII-style **Red/Blue Frontline Ribbons** along active Front borders and pulsing amber/red **Encircled Pocket** rings around cut-off armies on the map.
