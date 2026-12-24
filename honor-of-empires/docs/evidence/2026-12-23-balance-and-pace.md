# Balance, speed and size, 2026-12-23

## Balance: the computer against itself

Eighteen full campaigns. Every nation, the player's included, was run by the computer. Eight starts and the 2026 start, each with two different seeds, on version `cabc4be5`. The changes after that version touch pages, texts, names, and the bonuses of new Future nations that computer rivals do not choose.

| Start | Seed | Turns | Years | Nations, start → end | Wars | Peace treaties | of which with gains | Territories that changed hands | Largest nation | Its share of the map | Treasury, middle nation | Nations in debt |
| --- | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| Ancient | 5 | 160 | 4500 BC to 2542 BC | 408 → 398 | 286 | 237 | 57 | 146 | Perth Realm | 1% | 57 | 0 |
| Ancient | 9 | 160 | 4500 BC to 2566 BC | 408 → 393 | 210 | 180 | 25 | 51 | Azraq Realm | 2% | 58 | 0 |
| Bronze | 5 | 160 | 1500 BC to 85 | 50 → 62 | 63 | 62 | 47 | 187 | Kingdom of Kush | 7% | 710 | 0 |
| Bronze | 9 | 160 | 1500 BC to 25 | 50 → 64 | 54 | 54 | 49 | 238 | El Argar Empire | 6% | 642 | 0 |
| Iron | 5 | 160 | 200 BC to 1043 | 75 → 73 | 98 | 97 | 81 | 295 | Mauryan Empire | 6% | 223 | 0 |
| Iron | 9 | 160 | 200 BC to 1037 | 75 → 71 | 82 | 76 | 60 | 175 | Mauryan Empire | 6% | 258 | 0 |
| Medieval | 5 | 160 | 1200 to 1599 | 104 → 101 | 105 | 102 | 85 | 294 | Song Dynasty | 4% | 451 | 0 |
| Medieval | 9 | 160 | 1200 to 1589 | 104 → 102 | 158 | 149 | 123 | 408 | Cahokia Empire | 6% | 398 | 0 |
| Renaissance | 5 | 160 | 1600 to 1832 | 106 → 104 | 195 | 174 | 121 | 424 | Ottoman Empire | 9% | 294 | 0 |
| Renaissance | 9 | 160 | 1600 to 1835 | 106 → 94 | 171 | 157 | 107 | 338 | Ottoman Empire | 9% | 283 | 0 |
| Industrial | 5 | 160 | 1871 to 1969 | 81 → 77 | 170 | 147 | 80 | 262 | Qing Empire | 9% | 482 | 0 |
| Industrial | 9 | 160 | 1871 to 1967 | 81 → 77 | 128 | 110 | 66 | 234 | Russian Empire | 9% | 375 | 0 |
| Modern | 5 | 120 | 2000 to 2060 | 150 → 143 | 279 | 233 | 72 | 188 | People's Republic of China | 8% | 492 | 0 |
| Modern | 9 | 120 | 2000 to 2055 | 150 → 138 | 296 | 260 | 53 | 146 | People's Republic of China | 8% | 509 | 0 |
| 2026 | 5 | 120 | 2026 to 2080 | 150 → 143 | 228 | 189 | 58 | 124 | People's Republic of China | 9% | 572 | 0 |
| 2026 | 9 | 120 | 2026 to 2073 | 150 → 135 | 202 | 174 | 60 | 177 | People's Republic of China | 9% | 621 | 0 |
| Future | 5 | 120 | 2050 to 2135 | 37 → 36 | 48 | 41 | 19 | 86 | Sol Concordance | 10% | 2,969 | 0 |
| Future | 9 | 120 | 2050 to 2135 | 37 → 37 | 56 | 47 | 20 | 103 | Sol Concordance | 9% | 2,354 | 0 |


What it shows:

- **No runaway winner.** The largest nation held at most a tenth of the map at the end, and no campaign was won before it stopped.
- **Wars end.** Most wars finish with a treaty. From the Bronze Age to the Industrial age about half to nine tenths of the treaties bring gains; in Modern and Future wars it is a fifth to a half.
- **No nation was in debt at the end.**
- **New weapons are used.** Modern campaigns saw between 230 and 320 attacks by loitering drones and 15 to 28 intercontinental missiles.

What it does not show: how the game feels to a person, or how a whole campaign from the Ancient world to the Future plays out.

The raw records are not in the repository.

## Speed

`npm run pace -- --era=<era> --density=Medium --turns=12`, seed 20261201, on a Windows laptop with 8 GB of memory. One other program was running, so a quiet computer is a little faster. The first turns of a campaign were measured; turns get slower as nations grow.

| Era | Nations | Start-up | Typical turn | Slowest turn |
| --- | ---: | ---: | ---: | ---: |
| Ancient | 82 | 0.29 s | 0.35 s | 0.41 s |
| Bronze | 19 | 0.21 s | 0.21 s | 0.36 s |
| Iron | 19 | 0.23 s | 0.26 s | 0.45 s |
| Medieval | 19 | 0.25 s | 0.26 s | 0.47 s |
| Renaissance | 19 | 0.26 s | 0.32 s | 0.54 s |
| Industrial | 20 | 0.28 s | 0.47 s | 0.65 s |
| Modern | 19 | 0.34 s | 0.58 s | 0.78 s |
| Future | 19 | 0.61 s | 0.56 s | 0.81 s |

Not measured: a phone.

## Android package

[Build 51502053341](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/51502053341) of version `a3e5095e`: the package was built, passed the 100 MB limit and started on an emulator. The test APK download is 99.4 MB, so **there is almost no room left** for more pictures or music. The page-capture job failed because its list of menu entries did not know the new Encyclopedia; the list has been corrected.

## Laws

The audit asked whether the laws change play or only add a percentage. Counted from the rules: of 123 laws, 114 carry a cost, exclude other laws, or depend on the government, and two more are used by a rule of their own. Seven are plain bonuses: Religious Tolerance, Mercantile Charter, Free Trade, Granary Ledger, Meritocratic Bureaucracy, Pilgrim Roads and Regional Capitals. Almost all laws work through percentages; very few add a new action.

## Tests

All 169 test files pass on version `a3e5095e`: 1,132 tests, none failed. Two browser tests need Playwright and were not run here.
