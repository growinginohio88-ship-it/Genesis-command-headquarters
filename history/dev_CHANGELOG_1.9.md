# Honor of Empires — Build 1.9 Changelog ("Living Map & Cinematic Weight")

## 1. Living Zoomed-In Map (`src/ui/map_view.js`)
- **Expanding City Sprawl**: Zooming in closely (`z >= 3.2`) renders growing urban rooftop districts scaled by city level (Village → Metropolis → gleaming Arcology towers), plus octagonal Star Fort / Fortified Line bastions.
- **Visible On-Map Improvements**: Built city improvements now appear directly around cities on the terrain — golden wheat fields (Granary/Irrigation/Mill), Timberyards, Stone Quarries, Coastal Harbors, Barracks compounds, Sanctuary spires, Industrial Factories/Fusion Reactors, Radar Dishes, and Orbital Launch Pads.
- **Future Era Map Layers**: Active **Planetary Shield Generators** render a translucent glowing cyan-blue dome over the city (which drops when disabled by an Ion Cannon), and **Orbital Sector Blockades** render a pulsing crimson blockade ring.

## 2. Full Cinematics & Tiered Action Weight (`src/assets/cinematics/`, `src/ui/game_ui.js`, `src/ui/game.css`)
- **7 Cohesive H.264 Cinematics** (compact WebView-safe MP4s):
  - Newly synthesized & wired: `war_declared.mp4` (Declaring War), `heroic_victory.mp4` (Heroic/Legendary Battle Reports), `orbital_strike.mp4` (Future Era Orbital Theatre Ops), and `peace_treaty.mp4` (Peace Conference Treaties).
  - Wired existing `era_advance.mp4` into Era Transitions alongside `wonder_built.mp4` and `victory_exodus.mp4`.
- **Live On-Map Action VFX (`map.triggerEffect`)**: Descending emerald-gold **Turbolaser Beams**, electric cyan **Ion Cannon Bolts & EMP Shockwaves**, 5-streak **Orbital Drop Assaults**, crimson **War Shockwaves**, and burnished-gold **Peace/Build Pulses**, paired with subtle map screen-shake and tiered WebAudio tactile cues.
- **Tactile Button Feedback**: Added press-scale, glow, and screen-shake animations in `src/ui/game.css`.
