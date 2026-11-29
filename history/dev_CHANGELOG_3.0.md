# Honor of Empires — Build 3.0 Changelog

## 768+ Unique Cultural Great Person Faces (128 per Culture Group)
- **96 Brand-New Oil-Painted Cultural Portraits (`src/assets/portraits/{woodland,mountain,plains,coastal,desert,arctic}_{01..16}.webp`)**: 16 distinct painted base faces for each of the 6 culture groups (Woodland, Mountain, Plains, Coastal, Desert, Arctic) spanning men & women, ancient monarchs through futuristic orbital commanders (129 total painted portraits).
- **Cultural Portrait Forge (`src/ui/portrait_forge.js`)**: Combines each Great Person's cultural base portrait with 8 deterministic painterly lighting, framing, and mirror variants to guarantee **128 unique face presentations per culture group (768+ total)** with zero duplicate clones.
- **Unique Plate Compositor (`uniquePlateStyle`)**: Applies deterministic per-ID framing and subtle color-grading to every unit, tech, and building card so no two items render identically.

## Zoomed-In Tech & Resource Map Improvements + Animated Order Chevrons (`src/ui/map_view.js`)
- **Zoomed-In Map Improvements**: Owned territories with Mines, Quarries, Oil Derricks (animated bobbing pumpjacks), Irrigation Canals/Mills, Radar Stations (rotating sweep), and Flak/AA Nests now render directly on the live map.
- **Animated Red & Blue Order Arrows**: Glowing directional marching chevrons now slide continuously along every pending red (attack) and blue (move) army order arrow.
