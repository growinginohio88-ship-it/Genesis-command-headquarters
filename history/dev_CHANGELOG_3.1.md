# Honor of Empires — Build 3.1 Changelog

## Competitive AI Archetypes, Active AI Evolution & Campaign Balance
- **6 Distinct AI Strategic Archetypes (`src/data/ai_profiles.js`, `src/sim/world.js`, `src/sim/ai.js`)**:
  - **⚔ Conqueror (`militaristic`)**, **💰 Mercantile (`economic`)**, **🕊 Federalist (`diplomatic`)**, **✦ Zealot (`religious`)**, **🔬 Technocrat (`scientific`)**, and **⚖ Pragmatist (`balanced`)**.
- **Active AI Evolution (`src/sim/systems.js`)**: AI nations actively adopt Industrial/Modern Military Doctrines (`Telegraph`), Air Wing Missions (`Aviation`), Galactic Doctrines (`Orbital Mechanics`), buy scarce strategic fuel on the global market (`Currency`), and construct border Field Fortifications.
- **Start-of-Game Setup & Difficulty (`index.html`, `src/ui/main.js`, `src/data/rules.js`)**:
  - Added **AI PERSONALITIES** campaign selector (`Balanced Mix`, `Conquerors`, `Builders & Traders`, `Random`).
  - Added **Grandmaster** difficulty tier (`+40%` AI bonus, `−10%` player bonus).
  - Displayed each rival's AI Strategy badge in the **Diplomacy** panel (`src/ui/game_ui.js`).
