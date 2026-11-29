# Honor of Empires — Build 2.9 Changelog

## 10-Rank Commanders, 10-Rank Cultural/US Military Units & Rome: Total War Weapon/Armor Badges
- **10-Rank Commander Progression (`src/ui/rank_badges.js`, `src/sim/military_xp.js`, `src/sim/effects.js`, `src/sim/systems.js`)**: Generals advance from **1–5 Silver Stars** (Ranks 1–5) to **1–5 Gold Stars** (Ranks 6–10), granting `+3%` combat bonus per rank (up to `+30%`).
- **10-Rank Era & Culture Unit Ranks (`src/ui/rank_badges.js`, `src/ui/art.js`)**: 10 unit advancements with SVG chevrons & rockers — US Military Ranks starting from **Private** through **Command Sergeant Major** in Industrial/Modern/Future eras, plus 10-rank ladders for Roman, Greek, East Asian, Medieval, Renaissance, and Ancient/Bronze eras.
- **Rome: Total War Weapon & Armor Upgrade Badges**: Bronze, Silver, and Gold Sword & Shield SVG icons rendered on every upgraded unit card.

## Expanded Painted Art (Zero Shared Fallbacks)
- **58 Painted Unit Plates** (+16 new), **10 Painted Ship Plates**, **37 Painted Building Plates** (+16 new), **32 Painted Tech Plates**, **24/24 Painted Wonder Plates**, and **8/8 Dedicated Era Banners** (+4 new).

## +24 Expanded Ships, Planes, Artillery & Support Weapons (364 Global Units)
- Added 6 Ships, 6 Planes, 6 Artillery batteries, and 6 Support Weapons across Bronze through Future eras in `src/data/units_expanded.js`.

## Live Map Animations (`src/ui/map_view.js`)
- Added era-specific battle clash bursts (`clash`), live rising siege fire & smoke plumes on besieged cities, and golden chevron-rise upgrade pulses (`upgrade`).
