# Honor of Empires: final-testing rebalance (27 December 2026)

Branch `hoe/final-testing-rebalance`, from `main` 0c585274 (tested game build 4068612). Version name unchanged; the build run assigns the versionCode. QA candidate, not a release.

## Rules
- **Peace:** no ceiling and no limit on lands. Budget = war score lead x 3 (+10 from a lead of 10). Land is taken outward from the border, far shores and the capital last. A nation gives up 80% of what it could be made to give.
- **Victory:** opens when a nation and the median nation are Modern, or the nation is in the Future. Domination 40% of inhabited land (a later start: +35%); World Hegemony 50% of nations (60% for a later start) and 500 influence; Wonder & Legacy 8 wonders and 10,000 Legacy. Before that: 75% of the whole world, or the last nation standing.
- **Sieges** end sooner with real siege engines. **Conquerors** press on, attack with several armies, and weigh a target's allies.
- **Idle gold:** 3% of what lies above 25 turns of income is lost each turn. Food above the granaries spoils 25% a turn.
- **Story difficulty** gives the player 25% more in store and 15% more income.

## Openings
- 1500 BC, 200 BC, 1200, 1600, 1871, 2026, 2050. AD 2000 is gone; campaigns saved in it still load.
- Economy, people, armies, fleets, treasury and food follow each nation's real size (`data/opening_powers.js`, `data/real_powers.js`). The figures are rounded estimates from general knowledge, not a sourced dataset.
- Alliances, blocs and rivalries of each date (`data/opening_ties.js`): NATO, CSTO, EU, ASEAN, United Nations and others in 2026. No start opens in the middle of a war.
- Flags, governments and US state populations of 2026. A poor giant of 2026 can now catch up with the rich world.
- Established nations open with a ruler seated. Colonies no longer leave in the first months. Invented regional names replace modern ones in 4500 BC.
- About 27 technology dates that came before their own prerequisites are corrected.

## Interface
- One set of map buttons for armies, fleets and cities, the same in every era.
- DECLARE WAR on the Command map, on foreign land, on the nation page, and through Attack, Raid or Blockade at peace. One screen: strengths, who would join them, what it costs, why we fight.
- The briefing gives reasons, SAVE GAME NOW, true net food and influence, landscape cards keep their button in view.

## Checks
- Full test suite, with tests of the old rules rewritten and `tests/final_testing_rebalance.test.mjs` added.
- `npm run build:web` and `npm run verify`.
- Computer-only campaigns: 200 BC (120 turns), 1200 (150), 1871 (180), 2026 (80). No early victory.
- A save from the old AD 2000 opening loads and plays on.
- Screens in portrait and landscape in Chrome.

## Not checked
- No APK was built and nothing was run on a phone. No campaign was played by hand from start to victory.
