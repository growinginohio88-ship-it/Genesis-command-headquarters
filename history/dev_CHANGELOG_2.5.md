# Honor of Empires — Build 2.5 Changelog

## Tech-Driven Progression Overhaul
Technology is now the explicit driver of unique units, support units, new game systems, field fortifications, laws, governments, and era transitions — rather than passive stat bonuses alone.

- **Unified Tech-System Unlock Registry (`src/data/tech_unlocks.js`)**:
  - Mapped 31 landmark technologies to the concrete gameplay systems, diplomatic tools, and fortifications they introduce (e.g., `currency` → Strategic Resource Market & Taxation; `masonry` → Border Watchtowers; `engineering` → Fortified Bridgeheads; `statecraft` → Espionage & Spy Networks; `bastion_forts` → Bastion Redoubts; `machine_guns` → Lv.1–3 Field Trenches & Pillboxes; `telegraph` → Fronts, Spearheads & Industrial Military Doctrines; `aviation` → Air Wing Mission Toggle & Flak/AA; `computers` → Electronic Warfare & Drone Recon; `orbital_mechanics` → Galactic Command & Orbital Bunkers).
- **31 New Tech-Driven Laws Across All 8 Eras (`src/data/tech_unlocks.js`, `src/data/rules.js`)**:
  - Converted previously passive economy, science, and statecraft technologies (`agriculture`, `counting`, `calendar`, `kinship`, `mining`, `scribes`, `mathematics`, `envoys`, `census`, `coinage`, `crop_rotation`, `logic`, `surveying`, `canon_law`, `banking`, `water_power`, `gothic_architecture`, `patronage`, `bureaucracy`, `accounting`, `enclosure`, `mass_production`, `economics`, `public_education`, `globalisation`, `automation`, `antibiotics`, `welfare_state`, `global_network`, `post_scarcity`, `vertical_farms`) into real policy unlocks with meaningful trade-offs.
- **Strict Tech-Gating of Systems & Fortifications (`src/sim/field_works.js`, `src/sim/warfare_24.js`)**:
  - Every Field Fortification now requires its driving technology (`masonry`, `engineering`, `bastion_forts`, `machine_guns`, `aviation`, `orbital_mechanics`).
  - Strategic Resource Market requires `currency`, Air Wing Missions require `aviation`, and Industrial/Modern Military Doctrines require `telegraph`.
- **Cultural Unique & Support Unit Research Tree Integration (`src/data/cultural_uniques.js`, `src/ui/game_ui.js`)**:
  - Research chips now display micro-badges (`👑` Cultural Unique, `⚙` System, `🛡` Support Unit, `⚖` Law/Government) so players can scan the tree at a glance.
  - Tapping any technology opens a categorized unlock breakdown prioritizing **Your Cultural Unique Unit**, **Systems & Options Introduced**, **Support Units Unlocked**, **Combat/Naval/Air Units**, **Laws, Governments & Decisions**, and **Buildings & Deposits** above passive modifiers.
- **Footer Updated**: `BUILD 2.5` (`index.html`).
