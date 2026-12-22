# Honor of Empires — Alpha 1.1 acceptance fixes

Branch `hoe/alpha-1.1-acceptance-fixes`, from revision `7946e920`. Approved by the CEO as a separate branch; not merged or published.

## Starts
- Every era after Ancient opens on real borders with real relative strength: Bronze 1500 BC, Iron 200 BC, Medieval 1200, Renaissance 1600, Industrial 1871, Modern 2000, Future 2050. Only Ancient still chooses a homeland on the map.
- Fleets sail the main warship of their day.
- States open with the form of government they had on that date (`data/historical_governments.js`).
- The New Campaign and nation pages are rebuilt (`ui/campaign_setup.css`). The nation page lists every nation of the era with its flag and a search.
- National traits take less room and have redrawn emblems. Shadow Network now also improves covert operations by 8%.

## Warfare by age, each opened by its own technology
| Age | What opens | Technology |
|---|---|---|
| Iron | Earthworks | Engineering |
| Medieval | Siege plans: break the walls or starve the city | Siege Engines |
| Renaissance | Bombardment of a neighbouring territory from the map | Gunpowder, and guns in the army |
| Industrial | Trench lines: defence only | Trench Warfare |
| Industrial | Fronts: hold and fall back | Mechanised Warfare |
| Industrial | Offensives with an objective | Total War |
| Future | Orbital warfare | Orbital Mechanics |

A front has no trenches until they are built and paid for. Computer nations follow the same rules.

## Battles and map
- Land, trench, siege, naval, air and orbital battles share one readable battlefield.
- Armies are smaller than cities, stand on the ground and carry their nation's flag. Cities fly the flag of whoever holds them.

## Victory
- In later starts, progress counts only what a nation gains after the opening date.
- One World Wonder at a time, two from the Industrial Era.
- A nation whose own weapons ended the world cannot win by surviving it.

## Known and not changed
- 36 trouble spots, covering 50 territories, put a national border clearly in the wrong place, and eight US states have no territory. See `honor-of-empires/docs/MAP_BORDER_REVIEW_2026-12-22.md`. No map shape was changed.
