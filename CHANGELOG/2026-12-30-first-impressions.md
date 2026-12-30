# Honor of Empires 1.1 — first impressions (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`, on top of pull request 255. Version stays 1.1; the build number rises with the build.

- Homeland (`sim/founding.js`): a named Ancient realm is recommended a land near its real home, and the first of those is the one that opens best. Before, the richest land on Earth was recommended: the Badarian Nile Folk were sent to Kazakhstan and the Cycladic clans to Alaska. A founding people, or a start with random placement, still has the whole map. Every matching land can still be chosen.
- Portraits (`data/portrait_library.js`): when every fitting face of an age is taken, a nation borrows faces of the same look and dress from the ages next door before it shows any face twice. Of 40 people in one nation, all have their own face in 413 of 448 combinations of people and age (231 before); the worst case rises from 8 different faces to 21. A face is still for life.
- Small text: nothing on the game's pages is under 10 pixels, except the bottom bar on phones up to 372 pixels wide (9.4, was 8.6). Long names on the resource bar, the command buttons and the page tabs have the room they need.
- Footer: the installed game says "Version 1.1 Final Alpha · build N", the web version says so. The problem report still carries the exact source revision.
- Tests: new `tests/first_impressions.test.mjs` (5 pass); all 91 related test files pass, among them `painted_people`, which failed before. Browser acceptance and the opening flow pass. All pages were measured at 800×360 and 360×640.
- Not tested: a physical phone.
