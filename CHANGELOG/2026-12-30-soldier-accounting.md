# Honor of Empires 1.1 — honest soldier and population counts (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`. Version stays 1.1; the build number rises with the build.
Batch 1 of the fix plan made from the three tester reviews (B03 to B07, E01, E04, E05).

## Fixed

- Merging armies averages health and experience by numbers. 1,600 soldiers no longer become 1,200, nor 800 become 1,200.
- A garrison keeps its losses and its experience (`garrisonHp`, `garrisonXp` on the city). It is no longer a free hospital, it defends with the men it has, and it is brought back to strength with manpower as an army is.
- An army in battle cannot be merged, split, garrisoned or disbanded.
- Siege and raid losses reach garrisons of one to three units.
- A ceasefire or stalemate counts killed, wounded and captured. Only the dead leave the population.
- The dead are counted against the people who live in a land, also where the land is more or less crowded than its age.
- An empty treasury costs every army, garrison and colony force 15% of its men, not whole units, and nobody enlists that turn. Garrisons were spared before.
- Nuclear strikes also take a share of the men, not rounded-up whole units.
- A province that changes hands keeps its people when the two nations live in different ages. It then grows or thins by 2% a turn toward its new nation's age. Its yields do not jump.
- Laws draw on stored influence when the yearly income cannot pay for them. The store stops at zero.

## Saved games

Old saves load. A garrison without the new records is at full strength and untried.

## How it was tested

- New: `tests/soldier_accounting.test.mjs`, 14 tests.
- The whole suite, 182 files: 180 pass. `honor-of-empires/tests/painted_people.test.mjs` fails before this change too (portraits repeat). `tests/legacy_score_calibration.test.mjs` passed the 7-minute limit of that run and is reported in the pull request.
- Campaigns of 40 to 90 turns before and after, in ancient, iron, medieval, industrial, modern and future starts: nations, soldiers, people and influence stay close, and no nation's influence income fell below zero.
- In the browser, an Ancient start: a worn garrison raised an army with the same health, and recovered in three turns without errors.
- Not tested: a physical phone.
