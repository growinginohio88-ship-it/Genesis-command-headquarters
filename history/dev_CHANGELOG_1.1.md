# Honor of Empires — Build 1.1 Changelog

## 1. Expanded World Wonders (24 Total: All 7 Ancient Wonders + Lost History-Buff Marvels)
- **All Seven Wonders of the Ancient World (`src/data/wonders.js`)**: Great Pyramid of Giza, Hanging Gardens of Babylon, Temple of Artemis at Ephesus, Statue of Zeus at Olympia, Mausoleum at Halicarnassus, Colossus of Rhodes, and Lighthouse of Alexandria.
- **Recorded-but-Never-Found / Lost Wonders**: Added **Labyrinth of Hawara** (Herodotus's 3,000-chamber Egyptian complex), **House of Wisdom (Baghdad)** (destroyed 1258, no physical remains found), **Porcelain Tower of Nanjing**, and **The Amber Room** (vanished in WWII), each with custom `.webp` artwork and map markers.

## 2. Expanded City Military Buildings (`src/data/rules.js`)
- **Rome: Total War-Style Weapon & Armour Forge Chain**: `Smithy` (Bronze Tier I) → `Master Armorer` (Silver Tier II, Iron Working) → `Heavy Foundry & Arsenal` (Gold Tier III, Steel), each with custom `.webp` building art.
- **Military Training Chain**: `Proving Grounds` (recruits start at Rank 2 / 2 Bronze Chevrons) → `Military Academy` (recruits start at Rank 4 / 1 Silver Chevron).

## 3. RTW Equipment Upgrades, 9-Rank Veterancy & Era Warfare Doctrines (`src/sim/military_xp.js`)
- **Visible Bronze / Silver / Gold Gear Badges**: Weapon (`⚔`) and Armour (`⛨`) upgrade badges (`+8%` / `+16%` / `+24%`) render directly on every unit card in the army strip and Army panel, with a 1-tap `EQUIP` upgrade button when stationed in a city with a higher-tier forge.
- **9-Rank Experience Chevrons**: Surviving battles earns experience from Rank 1–3 (**Bronze `›`**), Rank 4–6 (**Silver `»`**), to Rank 7–9 (**Gold `★`**), granting `+5%` attack and `+5%` defense per chevron (up to `+45%`).
- **Distinct Era Warfare Doctrines**: Renaissance **Musket Volley (+12% atk)**, Industrial **Trench Warfare (+28% def, breached by Tanks / reduced by Heavy Artillery)**, and Modern **Combined Arms (+15% synergy)**.

## 4. Realistic Era Headcounts, Soldier-Health & Manpower-Backed Healing
- **Full 8-Era Headcounts (`src/sim/effects.js`)**: Scales realistically from 500–800 soldiers per regiment (Ancient/Bronze/Iron) and 1,000–2,000 (Medieval/Renaissance) to 10,000–12,000 soldiers per division (Industrial/Modern/Future).
- **Living Soldiers = Unit Health**: Casualties reduce unit health proportionally (`army.hp`), so a 10,000-man division at 50% HP fields 5,000 living soldiers at 50% combat power, shown via exact headcount and color-coded HP bars on every unit card.
- **Manpower-Backed Healing**: Damaged regiments in friendly territory reinforce automatically by pulling exact recruits from national `manpower` (stopping if manpower hits 0) and blending rookie replacements into unit veterancy like *Rome: Total War* retraining.
