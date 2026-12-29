# Interface map

One source of truth: `web/src/ui/ui_map.js` (sections, pages, moved addresses) and `web/src/ui/systems_map.js` (National Stability: causes and effects).

## Where things are

| Bottom bar | Pages on the side rail |
| --- | --- |
| REALM | Overview, Government, Stability, Council, Laws, People, Beliefs (religion and ideology), Frontier (colonies and space) |
| ECONOMY | Balance, Market, Taxes, Spending, Trade |
| MILITARY | Command, Army, Fleet, Air, Drones, Strategy (strength, missiles, fronts, doctrine, reports) |
| CITIES | List of cities; inside a city: Build, Garrison, Expand |
| TECH | One tab for each age |
| DIPLOMACY | Nations, Organisations, Offers, Doomsday |

Pages and tabs still open only with their technology.

## Moved

| Was | Is now |
| --- | --- |
| Market, taxes, loans, trade routes, piracy inside the Ledger | ECONOMY |
| Spending tab of the Ledger | ECONOMY, Spending |
| Laws, Government, Stability behind buttons of the overview | Pages of REALM |
| Ideology | REALM, Beliefs |
| Space | REALM, Frontier |
| Doomsday | DIPLOMACY, Doomsday |
| Forces, missiles, fronts, doctrine, battle reports on the Army page | MILITARY, Strategy |

The Ledger is now only for reading. Old addresses still work through `routePage()`.

## Rules for a new page

1. One subject, one page. Add it to `SECTIONS`, give it a guide in `page_help.js`.
2. Write plain blocks with `.sec` headings. `page_fit.js` cuts them into named parts and turns leaves; nothing scrolls down.
3. `data-strip` keeps a filter in sight; `data-part="NAME"` names a part by hand.
4. Large pictures and trees go into `SCROLL_PAGES` and keep their own layout.

## What affects what

Checked by `tests/ui_command.test.mjs`, which pushes the cause and reads the effect for the links it can isolate.

| Cause | Effect | Direction | Why | Rule in `sim/` |
| --- | --- | --- | --- | --- |
| Population | Gold | raises | More people pay more tax | `effects.territoryYield` |
| Population | Research | raises | More minds, more ideas | `effects.realmYield` |
| Population | Forces | raises | Manpower for new soldiers | `effects.territoryYield` |
| Population | Food | lowers | Every mouth eats | `effects.territoryYield` |
| Food | Population | raises | Well-fed people grow in number | `systems.population` |
| Land | Population | raises | More land, more people | `effects.peopleOf` |
| Land | Corruption | raises | A large realm is hard to watch | `corruption.corruptionPressure` |
| Land | Stability | lowers | Land beyond your governing capacity grows restless | `administration.stabilityBreakdown` |
| Taxes | Gold | raises | A higher rate brings more gold | `effects.territoryYield` |
| Taxes | Stability | lowers | Rates above 50% anger people | `administration.taxEffects` |
| Taxes | Population | lowers | High rates slow growth | `administration.taxEffects` |
| Taxes | Corruption | raises | Rates above 65% invite bribes | `corruption.corruptionPressure` |
| Trade | Gold | raises | Every open route earns | `effects.realmYield` |
| Trade | Influence | raises | Partners speak well of you | `effects.realmYield` |
| Gold | Prices | raises | Idle hoards and loans push prices up | `taxation.treasuryTurn` |
| Prices | Gold | lowers | High prices eat your income | `taxation.inflationLoss` |
| Prices | Corruption | raises | Dear bread, open palms | `corruption.corruptionPressure` |
| Stability | Influence | raises | A calm country is respected | `effects.realmYield` |
| Stability | Gold | raises | Below 40, unrest takes up to a fifth | `administration.unrestLoss` |
| Stability | Research | raises | Below 40, unrest slows learning | `administration.unrestLoss` |
| Stability | Corruption | lowers | Order keeps officials honest | `corruption.corruptionPressure` |
| Corruption | Gold | lowers | Officials keep a part | `corruption.corruptionEffects` |
| Corruption | Research | lowers | Funds go missing | `corruption.corruptionEffects` |
| Corruption | Influence | lowers | Your word counts for less | `corruption.corruptionEffects` |
| Corruption | Stability | lowers | People lose trust | `corruption.corruptionEffects` |
| Corruption | Forces | lowers | Forces cost more to keep | `corruption.corruptionEffects` |
| Laws | Influence | lowers | Each law after the first costs upkeep | `taxation.lawUpkeep` |
| Laws | Stability | raises | Good laws calm the country | `administration.stabilityBreakdown` |
| Laws | Corruption | lowers | Some laws bind officials | `corruption.corruptionPressure` |
| Faith | Stability | lowers | Provinces of another faith are restless | `effects.faithUnrest` |
| Faith | Gold | raises | The tithe | `taxation.titheGold` |
| Influence | Laws | raises | Pays for laws and decrees | `orders.orderCost` |
| Research | Gold | lowers | Development costs gold | `effects.realmYield` |
| Research | Corruption | lowers | Better administration | `corruption.corruptionPressure` |
| Forces | Gold | lowers | Pay and upkeep | `effects.realmYield` |
| Forces | Food | lowers | Rations | `effects.realmYield` |
| War | Stability | lowers | Every war weighs on the people | `administration.stabilityBreakdown` |
| War | Gold | lowers | Weariness from 25% cuts income | `effects.realmYield` |
| War | Corruption | raises | War profiteers | `corruption.corruptionPressure` |
| Research | Doomsday | raises | Dangerous technology moves the clock | `future.clockDrift` |
| Doomsday | Population | lowers | Midnight ends every nation left on Earth | `future.doomsday` |
