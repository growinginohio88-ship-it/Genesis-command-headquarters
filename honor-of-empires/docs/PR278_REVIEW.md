# Review of PR #278 (U00 to U11, RC-00 to RC-10)

Reviewed 2027-01-02 from head `17b72b87` against main `d4fa2787`. Version stays 1.1.

## What was wrong

| Found | Repair |
| --- | --- |
| `page_fit.js` lost a `return`: nearly every page raised an error and drew without its layout | Rewritten collector, filter strips restored, old pager removed |
| National Path crashed for nations whose line has no culture list | Guarded lookup |
| Armies after the third were hidden by an old two-column rule | Armies wrap two to a row |
| Hiring an officer left a dead "return" route | Removed; the appointment picker is the one route |
| State of Israel (2050) shared an ability with another nation and had no culture line | Own ability, Hebrew line |
| Garrisons and Fronts had no page guide | Written |
| Trade agreements that exist on day one had no route and no income until the second turn | Routes are traced when the campaign starts |
| Page names cut off in the page chooser; title pushed to the corner; flags above names; key printed over the research title | Old conflicting style rules removed, sizes corrected |
| The emulator and live visual jobs asked for an APK name that no longer exists | They use the version name |
| Automatic Android builds were held for this branch | Holds removed; the full source test suite now runs on every pull request to main |

## Tests changed because an order changed the game

Roster 336 and 81 added nations (Israel, RC-03); battle reports are not drawn on the map (RC-09); officers are chosen in the picker (RC-04, RC-08); page titles. `real_powers`: opening income must be 1.35 times upkeep, was 1.4, because RC-06 charges war logistics and Russia opens 2026 at war (1.40). `final_testing_rebalance`: the test gave all remaining land to one rival, which made that rival a real contender.

## Not proven by this review

Frame rate on a physical phone, a Long campaign won by culture, signing, Play products.
