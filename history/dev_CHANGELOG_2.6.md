# Honor of Empires — Build 2.6 Changelog

## Universal Research-Driven Progression (100% Tech-Gated)
Every Government, Building, Improvement, Defense, Wall Tier, City Tier, World Wonder, Law, Decision, and Gameplay System is now introduced and unlocked by Research.

- **100% Tech-Gated Governments (`src/data/rules.js`)**:
  - `tribal_despotism` (*Warlord Rule*) → requires **Spear Craft** (`spear_craft`).
  - `tribal_horde` (*Nomadic Khaganate / Confederacy*) → requires **Horseback Riding** (`horseback_riding`).
  - Every non-starting government across all 8 eras is now unlocked through research (only Turn-0 baseline `tribal_council` begins active).
- **100% Tech-Gated Buildings (`src/data/rules.js`)**:
  - `lumber_camp` (*Lumber Camp*) → requires **Fire Hardening** (`fire_hardening`).
  - `barracks` (*Barracks*) → requires **Spear Craft** (`spear_craft`).
  - All 54 buildings are now unlocked via research (`granary` via starting **Pottery**).
- **100% Tech-Gated Laws & Decisions (`src/data/rules.js`)**:
  - Laws: `warrior_code` → **Spear Craft**, `clan_assemblies` → **Elders' Council**, `harsh_rule` → **Code of Laws** (all 49 laws tech-gated).
  - Decisions: `festival` (*Great Festival*) → **Calendar**, `call_levies` (*Call the Levies*) → **Feudalism**, `adopt_ways` (*Adopt the Ways of the Land*) → **Kinship Ties**.
- **100% Tech-Gated Systems & Defenses (`src/sim/espionage.js`, `src/sim/council_auto.js`, `src/sim/galactic_war.js`, `src/sim/field_works.js`, `src/sim/warfare_24.js`)**:
  - Espionage & Covert Operations → requires **Statecraft** (`statecraft`).
  - State Council Automation (`AUTO`) → requires **Code of Laws** (`code_of_laws`).
  - Galactic Doctrines & Orbital Operations → requires **Orbital Mechanics** (`orbital_mechanics`).
  - All 6 Field Defenses (`watchtower`, `bridge_fort`, `star_redoubt`, `trenches`, `aa_nest`, `laser_bunker`), 4 City Wall tiers, Roads/Paved Roads/Railways, Strategic Resource Market (`currency`), Air Wing Missions (`aviation`), and Industrial Doctrines (`telegraph`) strictly require their driving technologies.
- **Complete Research Unlock Cards (`src/ui/game_ui.js`, `src/data/tech_unlocks.js`)**:
  - Research popups now display dedicated sections for **Cultural Unique Units**, **Systems & Options**, **Field Defenses & Fortifications**, **Support Units**, **Combat/Naval/Air Units**, **Laws, Governments & Decisions**, and **Buildings, City Tiers, Wonders & Resources**.
- **Footer Updated**: `BUILD 2.6` (`index.html`).
