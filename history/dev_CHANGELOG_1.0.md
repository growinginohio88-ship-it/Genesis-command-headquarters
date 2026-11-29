# Honor of Empires — Final Draft (Build 1.0) Changelog

Builds on Core Build 0.36 (all 255-nation unique units, recalibrated Ancient-to-Future calendar pacing, 77 generated art assets, Landscape/Portrait layout controls, 1-tap rename across all 6 entities, and Late Modern/Future war ops) with four major player-facing systems:

## 1. World Wonders Across All 8 Eras (Civ VI-Inspired)
- **16 Iconic World Wonders (`src/data/wonders.js`, `src/sim/wonders.js`)**: Two buildable World Wonders per era from Ancient (`Great Pyramid`, `Great Megalith Circle`) through Future (`Equatorial Space Tether`, `Solar Aegis Array`).
- **World-Unique Race & 50% Salvage Refund**: Only one nation can complete each Wonder; AI nations compete in the race, and any rival beaten to completion automatically salvages 50% of its invested gold and stone.
- **Geography & Prerequisite Rules**: Enforces technology, terrain (`desert`, `plains`, `woodland`, `mountains`, `arctic`), coastal, and city-building requirements, plus the one-city-per-wonder rule.
- **Visible on the World Map (`src/ui/map_view.js`)**: Completed Wonders display a glowing golden monument medallion with their glyph directly beside their city on the map; in-progress Wonders show an amber construction badge. Conquering a Wonder's city transfers its empire bonuses; razing destroys it permanently.
- **City & Realm Wonder UI (`src/ui/game_ui.js`)**: Added `★ WONDERS` tab inside every City panel and a global `WONDERS` tracker tab in the Realm panel with 1-tap `VIEW` camera jump.

## 2. Dynamic Historical Events Engine
- **20 Branching Historical & Situational Events (`src/data/events.js`, `src/sim/events.js`)**: Triggered dynamically by current era, discovered technologies (e.g., `writing`, `feudalism`, `printing_press`, `astronomy`, `steam_power`, `computers`, `orbital_mechanics`), wartime/peacetime status, treasury prosperity, and active Wonder construction.
- **Meaningful Player Choices**: Every event presents 2 distinct decisions with clear immediate trade-offs and timed 8–12 turn empire modifiers, logged directly to the Chronicle (`newsLog`).

## 3. Art & In-Game Cinematic Moments
- **16 Custom Wonder Artworks (`src/assets/wonders/*.webp`)**: Dedicated architectural/heraldic artwork for every World Wonder.
- **3 Embedded MP4 Cinematic Clips (`src/assets/cinematics/*.mp4`)**: Compact (~85 KB each) H.264 looping cinematics (`era_advance.mp4`, `wonder_built.mp4`, `victory_exodus.mp4`) rendered inside a skippable, mobile-friendly cinematic modal with Ken Burns art animation, historical quotes, and a `CINEMATICS` (`ON / OFF`) toggle in the Game Menu.

## 4. "Make It Yours" Customization & Freedom Suite
- **Campaign Setup Dials (`index.html`, `src/ui/main.js`, `src/sim/world.js`)**: Toggle `WORLD WONDERS`, set `WORLD PACE` (`Fast` / `Standard` / `Epic`), set `HISTORICAL EVENTS` (`Off` / `Standard` / `Rich`), set `STARTING RESOURCES` (`Modest` / `Standard` / `Abundant`), and enter an optional `CUSTOM CAPITAL NAME` plus `BANNER COLOR & MOTIF` before Turn 1.
- **In-Game Banner Customizer (`src/ui/game_ui.js`, `src/sim/orders.js`)**: Change your nation's map/flag color and heraldic motif anytime from Realm Overview (`BANNER`), alongside 1-tap `RENAME` for Nation, Cities, Armies/Fleets, Great People, Fronts, and Organizations.
