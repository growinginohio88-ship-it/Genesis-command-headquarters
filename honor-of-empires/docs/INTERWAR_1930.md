# The Modern Era opens in 1930

**Decided by the CEO, 27 December 2026.** "The modern era should begin around 1930 so they can begin with WW2." The 2026 start stays as a tick box, *Start in 2026 instead*.

## The world of 1930
- 74 nations share all 814 territories, each with its real borders, government, leaning, learning, faith, flag and forces. Data: `data/interwar.js`, `data/real_powers.js`, `ui/state_flags.js`.
- Germany starts with the small army the treaty of 1919 allowed: no aircraft, no submarines.
- Germany flies black, red and gold, and from 1933 the old black, white and red. **No party flag is ever drawn.**
- Until 1950 the Modern Era wears brick, propellers and gray ships (`ui/era_look.js`).

## The calendar
Four months a turn until September 1939, two months a turn until 1946. After that the years follow research, as everywhere else.

## The road to war
- 22 national decisions (`data/war_road.js`) and 14 dated wars (`data/conflict_events.js`, `opening: 'interwar'`), from the Crash of 1930 to the Kurile Islands and the North Atlantic pact.
- Computer nations mostly do what was done, but not always. If the German republic holds, the German wars never come.
- A player is asked whenever his nation is concerned, and may join any of these wars on the side of the victim.
- A player's nation is never handed over by an event. Whoever wants it must fight for it.
- Rules of tone: no real person is named, crimes are called crimes in the history line, and a crime is never a choice.

## Rules that hold only here
- Weapons cannot be built before the year they first served (`FIRST_SERVED`).
- From 1930 to 1946 elected governments do not attack each other, and the lasting neutrals are left alone, except by the wars above.
- The powers turn their gold into divisions (`runArsenals`) and pay for them.

## Rules that changed for every age
- Computer nations share their armies out over all their land borders. Before, only one front ever opened.
- No front is opened against an enemy without a shared border.
- Medieval holy orders can no longer be raised in the Modern Era, and old religions are no longer founded in late starts.

## Open
- The event cards borrow paintings from other events. Own paintings for 1930 to 1946 would be ART-WO-033.
