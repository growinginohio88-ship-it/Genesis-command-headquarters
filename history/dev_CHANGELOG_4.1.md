# Honor of Empires — Build 4.1 (Android / Google Play Packaging Kit & Hardened Music Engine)

## Music Engine Overhaul & Long-Era Rotation (`src/ui/music.js`)
- **Fixed Mobile / Android WebView Audio Bugs:**
  - Armed `pointerdown`, `touchend`, `click`, and `keydown` unlock handlers that automatically re-arm if initial playback is blocked by browser autoplay policy.
  - Added explicit `AudioContext.resume()` before resuming playback on `visibilitychange`, `pageshow`, and Capacitor `appStateChange` so music never goes silent after unlocking a phone.
  - Added monotonic `playToken` guarding crossfades so rapid peace↔war or era switches never pause the wrong deck.
  - Added automatic `error` recovery on both audio decks so a decode hiccup skips cleanly to the next track instead of halting music.
- **Long-Era Variety:** Added historically compatible `ERA_NEIGHBORS` extended pools (~35% weight after an era's signature tracks play), a 3-track recent-history memory, and a 3.2-second natural quiet breath between tracks so 2-track eras never ping-pong rigidly during long campaigns.
- Added `src/audio/music/OPTIONAL_TRACKS.md` with verified CC-BY 4.0 drop-in tracks for optional expansion.

## Android & Google Play Packaging Kit (Target API 36 / Android 16)
- **100% Offline Build (`index.html`):** Removed external `fonts.googleapis.com` requests (using the bundled local `Cardo-Bold.woff` and `CrimsonText-*.woff` fonts) so the app makes zero third-party network calls.
- **Hardware Back Button & App Lifecycle (`src/ui/main.js`, `src/ui/game_ui.js`):** Added unified `handleAppBack()` wired to Capacitor's `App.backButton` and keyboard `Escape` (dismisses modals → targeting → drawers → opens in-game menu instead of killing the app) plus `App.appStateChange` audio pause/resume.
- **Capacitor & Store Assets:** Added `package.json`, `capacitor.config.json`, `manifest.json`, `tools/prepare_www.mjs`, `tools/apply_store_art.py`, `android-templates/variables.gradle` (API 36), `resources/` adaptive icon & splash PNGs, `src/assets/icons/`, `store_assets/privacy-policy.html`, and `store_assets/GOOGLE_PLAY_LISTING.md`.
