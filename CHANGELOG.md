# Honor of Empires — Version 1.0.1

- **Android fix:** the 1.0 package lacked Capacitor's `native-bridge.js`, so the menu went dead on launch. The menu no
  longer depends on Android hooks, and the build refuses to produce a package without the bridge.
- **Orientation:** Portrait / Landscape / Auto now turns the phone screen in the Android app (Screen Orientation
  plugin) instead of squeezing the landscape layout into an upright screen. Pinch and pan on the map no longer move
  or zoom the page.
- **Slimmer toolbars** and one visual style on every screen: textured, era-tinted panels (bronze, stone, navy, steel,
  glass), metallic frames, bevelled buttons that press, one tab and sub-tab style.
- **Realm** in four pages: Overview · Government & Council · Laws & Policy · Demographics & Stability (new: cultures,
  faiths, unsettled regions). Taxation moved to Laws & Policy.
- **Economy & Works** replaces the Cities button and Realm → Projects: Treasury & Trade · Infrastructure (cities,
  roads, colonies) · Wonders & Works (every Wonder on an illustrated card, with BUILD IN for a city that can, beside
  the space programme).
- **Council mandates** replace Goals: your governing body (Elder Council, Senate, Privy Council, Parliament, Central
  Committee, High Command…) sets one task at a time from an era-scaled pool; meeting it pays a small reward, lapsing
  costs nothing. Its seal sits at the bottom-left of the map.
- Fixed: the News panel could fail to draw when a turn's news included an item without text.

# Honor of Empires — Version 1.0

First public release. Everything developed before 1.0 (internal builds 0.32–4.1) is recorded in `history/`.

- Grand strategy across eight eras, from 4500 BC to the Galactic Future; five ways to win.
- Every nation advances at the speed of its own era under one shared date; World Pace sets era length
  (Quick ≈ 50–100 turns, Standard ≈ 100–150, Slow ≈ 250).
- Four difficulty levels; rival nations pursue their own victories and unite against a nation close to winning.
- Compressed local saves with export, import and delete. Fully offline: no ads, accounts, analytics or network requests.
- Soundtrack: 69 tracks across eight eras (peace and war), 40 kbps Opus, credited in-game (Kevin MacLeod, CC BY 4.0, and others).
