# Honor of Empires 1.1 — war and peace on one page, and what happened this turn (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`. Version stays 1.1; the build number rises with the build.

- DIPLOMACY has a WAR & PEACE page (`ui/war_peace.js`): every war with its score, both armies and MAKE PEACE, peace offers with ACCEPT and DECLINE, neighbors with DECLARE WAR and who looks stronger, and the nations a truce or alliance protects.
- DIPLOMACY has a TRADE page: the routes that run, and the nations that would agree to trade now. The trade button on a nation's own page moved into its treaties. The Trade page in ECONOMY stays.
- After each turn a short box says what happened (`ui/turn_box.js`): orders not done, battles, land gained or lost, built, trained, learned, people who joined, armies that moved. One line each; a tap goes there. A quiet turn shows no box. It closes when a page or an order bar opens.
- Orders and rules are unchanged.
- Tests: new `tests/war_peace_and_turn_box.test.mjs` (5 pass). The 128 test files that touch the screens or diplomacy pass. Looked at in Chrome at 800×360 (Medieval) and 360×640 (Industrial).
- Not tested: a physical phone.
