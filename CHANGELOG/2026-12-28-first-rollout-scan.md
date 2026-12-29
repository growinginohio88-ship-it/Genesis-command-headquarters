# Honor of Empires 1.1 — first rollout scan (28 December 2026)

Version stays 1.1.0; the build number rises with the build.

## Found and fixed

- The Command map broke whenever a fleet at sea had orders (sea zones were read from fields that do not exist), and fleets at sea were not drawn on it.
- RECRUIT in the quick list failed for a nation whose capital land has no city.
- A fallen nation stayed in pacts, trade blocs and the world assembly, and a defense pact could call it to war.
- A person's face could change after a save was loaded, or when somebody else died. A face is now for life. Officers promoted in the field get theirs at once.
- The price of a colony ended in a stray "k".
- Small phones and the free game's banner: the Government page cut its buttons, the capital's sign hid the city's name, notes on the stability page were cut.

## Asked for by the CEO

- A polished cross for faith. Large counts as 6.8M. One emblem size on picture buttons. The magnifying glass beside the pencil.
- Real quantities for every store, price and income, era by era (`data/real_units.js`). Presentation only: the balance and saved games are untouched. Opening stores of metal, fuel and horses follow the size of the nation.
- People of the American states by the census of 1880 and 1930; the German lands by their real weight.
- "What Affects What" is National Stability; "Holyman" is Clergy; from the railway age on a province is a Small City, not a Village; plainer words on the corruption, air and upgrade pages; "8t" is "8 turns".

## How it was tested

- The whole test suite, with nine new tests in `tests/first_rollout_scan.test.mjs`.
- Random play of the rules: some 40 campaigns over all nine starts, up to 65 turns, over 80,000 random orders; every choice of every event that can come in each start; invariants each turn; saves compared after loading.
- Random play of the screen: 22 campaigns over all eight ages, over 20,000 presses with turning, resizing and restarts. The last six, on the final code, had no errors.
- Every page at 390x844, 844x390, 360x640 and 800x360, with and without the banner.
- Not tested: a physical phone, a live ad, a real purchase.
