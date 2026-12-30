# Honor of Empires 1.1 — Great People for large nations (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`, on top of pull requests 248 to 252. Version stays 1.1; the build number rises with the build.

- Room: every city is a governor post (it stopped at 24), and the reserve grows by one for every five cities.
- Calling: several people a turn, as many as the influence pays for. The price stops rising after 20 people in service. The same rules hold for rivals.
- The player's candidates: 40 at the start or half of what the age allows (it was 20), up to 40 in the Ancient age and 240 in the Future, and one more for every city above ten. Rivals keep the old table.
- One long page (`ui/great_people_page.js`): people in service, empty posts and candidates, each with four ratings said in words (strong, moderate, weak) and sorting. Every empty post names its best free person, or the best candidate to call; all suggestions can be appointed at once. Choosing somebody for a post lists the best first.
- Our leader may choose governors (new order `set_governor_choice`, off unless switched on): free people go to cities without a governor, the best to the largest. Nobody is moved, and nothing is spent.
- A candidate now keeps the ratings shown before they were called.
- Tests: new `tests/great_people_large_nations.test.mjs` (8 pass); `great_people_r02` changed to the new numbers and page. 83 of the 84 related test files pass; `painted_people` fails without this change as well. The phone-sized browser acceptance passes, with the Great People list now among the pages that may scroll. Looked at in Chrome at 800×360 (Modern) and 360×640 (Ancient).
- Not tested: a physical phone.
