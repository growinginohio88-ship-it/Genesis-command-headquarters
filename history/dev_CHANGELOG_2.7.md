# Honor of Empires — Build 2.7 Changelog

## Era-Specific Battle Audio & Full Tactile SFX (`src/ui/sfx.js`, `src/ui/game_ui.js`)
Zero-bloat procedural WebAudio soundscape — instant offline playback in browsers and Android WebView, controlled by the Settings SFX toggle:
- **Era-Specific Automated Battle Soundscapes (`playBattleSfx`)**:
  - **Ancient**: Wooden shield bashes, spear strikes, and war-horn blasts.
  - **Bronze**: Bronze sword/spear clashing and chariot rumble.
  - **Iron**: Steel sword-on-sword clashing, heavy shield slams, and legionary horns.
  - **Medieval**: Arrow volley whooshes and heavy steel broadsword clangs.
  - **Renaissance**: Black-powder musket crackle volleys and booming field cannons.
  - **Industrial**: Rapid machine-gun chatter, incoming shell whistle, and heavy artillery blasts.
  - **Modern**: Assault rifle bursts, jet fighter flyby, and precision missile impacts.
  - **Future**: Sci-fi laser/plasma bolt volleys and deep turbolaser/shield resonance.
- **Tactile UI & Action Sounds**:
  - **Button Clicks**: Crisp mechanical click on every button, tab, and map-mode tap.
  - **Troop Recruitment**: Marching soldier boots + era/branch weapon flourish (spear-on-shield, steel sword draw, rifle bolt-rack, plasma charge, naval ship bell, or aircraft turbine spool-up).
  - **Construction**: 3-beat hammer-on-stone / timber thuds (`build`, walls, roads, field works).
  - **Research**: Ascending crystalline scholar chime.
  - **Gold / Market / Trade**: Bright metallic double coin-clink.
  - **Laws / Governments / Decrees**: Deep wax-seal stamp thump.
  - **Army March / Orders**: Tactical double drumbeat.
  - **End Turn**: Resonant brass bell chime.
