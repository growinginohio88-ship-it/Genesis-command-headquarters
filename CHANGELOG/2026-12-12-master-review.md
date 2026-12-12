# 2026-12-12 — Beta 9.75 master review fixes (PR 146)

Measured with seeded 120–300 turn AI soaks (Medium density, Story/Classic/Grandmaster) and a phone-viewport browser audit.

## Systems and balance
- Every ship lifts troops. Warships carry 1–5 land units by era (submarines 1, carriers +2); rafts, cogs, galleons and amphibious assault ships keep the largest holds and stay reserved for lift. Escort duty now needs a second fleet with a combat ship, not a zero-capacity fleet.
- Occupation matters again. Integration is a per-year rate and now uses simulated years, not the economy pace (later-era conquests had fully integrated in about three monthly turns, so revolts never appeared). Foreign conquests start near 60–65%; kindred land near 88%+. Paid integration scales with the era like decisions.
- Local revolt threshold is data (REBELS.localThreshold = 45). Counters: governor, garrison, claims, roads/rail, autonomy, martial law, shared culture, integration orders.
- Faith now counters realm size: faith institutions (+0.75) and clergy (+0.5) add governing capacity, up to +6.
- AI nations fortify threatened borders with researched field works (watchtowers through orbital bunkers), one per nation per turn from a healthy stockpile.

## Map
- Mississippi and Alabama touch the Gulf of Mexico; Ohio touches Lake Erie.
- Kentucky, West Virginia and Tennessee were flagged coastal with no sea zone (harbours with trapped fleets). Coastal now requires a real zone.
- The Queen Maud Gulf zone joins the Arctic seas; the three Great Lakes zones join each other (still inland).

## Interface
- Faith page: change-faith, unreachable faiths and world faiths fold into one-line sections (2,391 px of scrolling to 771 px in landscape).
- Great People: the talent pool folds into one line and remembers whether it is open.
- Short landscape phones: compact sheet title and tabs so content such as the tech tree has room.

## Tests
- New tests/beta975_master_review.test.mjs (6 tests). Full module regression: 671/671 pass locally on Node 22. Campaign and browser CI jobs still need to run on GitHub.
