# 2026-12-12 — Deep scan review fixes

Measured with seeded 300–450 turn AI campaigns (Story, Classic, Grandmaster; Ancient and Medieval starts, Medium density) and a direct occupation test.

## Systems and balance
- Occupation in early eras: Ancient and Bronze turns span 5–10 years, so a conquest integrated in 2–3 turns and never risked revolt. The occupation clock is capped at 2.5 years a turn (BALANCE.integrationYearsCap, scaled by World Pace). Ancient conquests now take about 13 turns, like Medieval ones. Counters are unchanged: governors, garrisons, roads, claims, integration orders, laws.
- Settling cost: new villages cost more as a realm grows, and nothing could lower that. Provinces within governing capacity (government, laws, tech, governors, faith, cities, councils) now add the lighter rate (+2 influence, +4 gold each); only provinces beyond capacity add the old full rate (+3, +6).
- Steward automation proposes one anti-corruption decision at a time instead of four urgent requests at once.
- A governor files at most one extraordinary spending request per province per turn and then continues with routine work only.

## Interface
- Auto-play urgency now matches whole words. News mentioning a warship, reward, award, Warsaw or Edward no longer stops auto-play; wars, sieges, revolts, rebels, disasters, invasions, nuclear events, defeats, crises and shortage warnings still do.
- The settle panel shows the cost of the next village, counting settle orders already queued this turn.

## Tests
- New tests/review_2026_12_12_deep_scan.test.mjs (3 tests), added to the Reliability workflow.
