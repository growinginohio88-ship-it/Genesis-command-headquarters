# Honor of Empires — Build 2.3 Changelog ("184 Cultural Uniques, Illustrated vs. Basic Map Counters & Rome: Total War Map Polish")

## 1. Full 23-Culture × 8-Era Cultural Unique Units (`src/data/cultural_uniques.js`, `src/sim/transform.js`)
- Added **184 distinct Cultural Unique Units** (all 23 cultures × all 8 eras, spanning infantry, cavalry, ranged, ships, planes, tanks, artillery, and Future sci-fi evolutions — e.g., Roman Imperial Legionaries → Centurion Exo-Legion, Samurai → Imperial Zero → Ronin Assault Mech, Royal Redcoats → Spitfire → SAS, Teutonic Knights → Panzer Tiger → Valkyrie Titan Walker, Mongol Keshigs → Katyusha → Khanate Grav-Horde, Mauryan Armoured Elephants → Gurkhas, Ming Treasure War-Junk → Celestial Dragon Dreadnought).
- Integrated seamlessly into `uniqueUnitFor()` so every nation unlocks a new **Cultural Unique Unit** in every single era, badged clearly in the Recruit drawer alongside Era Identity Mottos (*Age of Beginnings* → *Age of Orbit, Walkers & Beyond*).

## 2. Illustrated Unit Counters vs. Classic Basic Counters Toggle (`src/ui/map_view.js`, `src/ui/game_ui.js`)
- **Illustrated Map Counters (Default)**: Renders crisp miniature cultural & era unit silhouettes (Panzer, T-34, Samurai, Redcoat, Roman Scutum, Hover-Tank, AT-AT Walker, etc.) on dark-slate & burnished-gold map plaques.
- **Settings Toggles**: Added **Map Counters (`ILLUSTRATED` / `BASIC (FAST)`)**, **Cinematics (`ON` / `OFF`)**, and **Action SFX (`ON` / `OFF`)** in the Options menu for one-tap performance or classic NATO mode.

## 3. Polished Rome: Total War Cultural Architecture & World Wonder Silhouettes (`src/ui/map_view.js`)
- **Cultural City Architecture on the Map**: Zooming in reveals swept-eave crimson-gold **Pagodas** (East Asian/Sinitic), ivory-gold **Domes** (Nile/Levantine/Iranian/Anatolian/Indic), terracotta **Mediterranean Villas** (Roman/Aegean/Iberian), **Stepped Stone Pyramids** (Mesoamerican/Andean), **Timber & Stone Keeps** (Northern/Celtic/Germanic), and glowing **Arcology Spires** (Future).
- **Miniature World Wonder Silhouettes**: Upgraded Wonder map markers into recognizable burnished-gold silhouettes (Pyramids, Lighthouse with beam, Colosseum/Temples, Eiffel Spire, Grand Domes, Great Wall bastions).
