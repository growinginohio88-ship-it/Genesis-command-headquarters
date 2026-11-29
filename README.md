# Honor of Empires — Version 1.0

Grand strategy from the Ancient World to the Galactic Future. Offline, no ads, no tracking.

Play in a browser by serving this folder (modules and audio do not load from file://):

    python3 -m http.server 8080   # then open http://localhost:8080

Release notes: `CHANGELOG.md`. Development history before 1.0: `history/`.

### Check the game

    npm run verify      # syntax, imports, simulation, saves; plus undefined-name and browser tests when available
    npm run pace        # turns per era at Standard World Pace

### Build for Google Play

See `store_assets/GOOGLE_PLAY_LISTING.md` and `RELEASE_1.0.md`. In short: `./build_android_release.sh` with your
upload key in `HOE_KEYSTORE` / `HOE_KEYSTORE_PASS` / `HOE_KEY_ALIAS` / `HOE_KEY_PASS`.

---

## History (earlier builds)


Open `index.html` through a web server (audio and modules do not load from file://):

    python3 -m http.server 8080   # then browse to http://localhost:8080

New in 0.30–0.31: fog of war and intelligence (src/sim/intelligence.js), map exchange and
intelligence-sharing diplomacy, title-menu music (Ride of the Valkyries), era peace/war playlists
(src/ui/music.js, src/audio/), a Credits panel, and map zoom up to 60x.

Music licences: see the Credits panel (index.html).

## Core Build 0.32–0.35 updates

This patch removes two missing key-art dependencies from the menu and defeat/siege
presentation, replacing them with self-contained dark heraldic treatments so the
interface does not display broken-image icons when optional art is absent.

### Verify the build

From this directory, run:

    node tools/verify_build.mjs

The verifier syntax-checks every JavaScript module and checks core files plus
literal local image/font references. It is a static and short-campaign smoke check, not a substitute
for visual QA and longer campaigns in a browser or Android WebView.

The verifier also imports the non-bootstrapping application modules, checks relative imports, and checks literal local asset paths embedded in JavaScript.


## Core Build 0.33 — Experimental Later-Era Starts

The new campaign setup includes starting dates for all eight eras: Ancient, Bronze,
Iron, Medieval, Renaissance, Industrial, Modern, and Future.

Later starts:
- Set the campaign calendar and era to the selected era's configured start year.
- Grant technologies from earlier eras, plus the selected era's core system and
  starter-unit technologies.
- Give every nation a starter force appropriate to the selected era.
- Scale initial resources and manpower modestly with the starting era.
- Preserve the selected start era in campaign settings and saves.

Important limitation: ownership and nations are still generated procedurally.
These are technology/era sandbox starts, not historically accurate scenario maps
with period-specific borders, leaders, or population distributions. This is an
experimental foundation to build upon.

## Core Build 0.34 — Historical nation starts

- Ancient campaigns retain the six founding peoples.
- Later-era starts show the roster nations belonging to the selected era (rather than the six Ancient peoples).
- The selected nation name carries into the campaign, and its approximate homeland is reserved for the player's start choice.
- AI nations use the selected-era roster and historical/cultural geographic anchors for capital placement. AI expansion avoids the player's reserved homeland region.
- Later-era borders remain procedural and are not yet exact historical political maps.


## Core Build 0.35 — Historical nation-start correction

- Homeland options now expand through bounded geographic radii (12°, 18°, 25°, 35°) around the selected nation's anchor. They no longer silently offer globally distant locations when local eligible land is sparse.
- AI seed selection and expansion preserve the player's reserved homeland zone, including fallback seed selection.
- Corrected several anchor false matches, including Hyksos, Chukchi-Bering Sea, and Hanseatic League; Iberia matching now uses a word boundary to avoid matching “Paleo-Siberian”.
- Player and AI civilizations preserve roster nation IDs, flag descriptions, unique-unit metadata, and nation color. Roster hex colors are converted from full RGB to HSL rather than treating the red channel as hue.
- Nation government IDs are mapped to supported game governments; available faith and ideology IDs are carried into the civilization state.
- The historical nation smoke test sweeps all 225 later-era roster entries and verifies bounded homeland options, plus representative player/AI identity and color behavior.

Remaining limitation: roster unique-unit data is retained as metadata, but each nation's unique unit is not yet a separate recruitable unit with implemented combat/economic effects. Nation availability is not yet filtered by exact historical formation dates, and later-era political borders remain procedural rather than period-accurate.
