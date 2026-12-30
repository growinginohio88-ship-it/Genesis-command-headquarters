# Honor of Empires 1.1 — sieges do not use campaign turns (30 December 2026)

Mark's decision of 30 December 2026. Start commit: `4d96c561c71845ec819be0a19def1cad2cbb1536` with pull request 256. Version stays 1.1; the build number rises with the build.

- NEXT PHASE on the siege screen fights the next phase at once (`advanceSiege` in `sim/systems.js`). A phase does what a turn of siege did: the walls are battered, the city eats from its stores, the camp loses men to sickness, and an ordered or open assault goes in. The date, incomes and every other army stand still, so a city can be taken within one turn.
- Between phases a computer nation answers as it does between turns: it repairs its walls, strikes at the siege works or builds its own, and pays for them. An answer is ready again after three phases (it was three turns).
- NEXT TURN stays beside it. It is the choice of a defender who waits for an army: only a turn lets armies march. A relief army on the field stops the phases until it is beaten.
- A turn on which phases were fought adds none of its own. A siege left alone goes on by one phase each turn, as before, and so do sieges between computer nations.
- The siege screen counts in phases. The battle report gives the campaign time the siege took.
- Fixed: the plan buttons could show "Walls 200" for walls that fall in 2, because the words were read as an amount of food. On upright phones the last stage and the count no longer overlap.
- Tests: new `tests/siege_clock.test.mjs` (6 pass); all 96 related test files pass, and so do the browser acceptance and the opening flow. Played in Chrome at 800×360 and 360×640: a Medieval siege from phase 3 to the capture on one turn, and the screen of a besieged player.
- Not tested: a physical phone.
