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

## World map
- 28 borders that ran through the wrong country are redrawn, and all 50 US states have their own territory: 814 territories instead of 807. Ten territories got the name of a place that is really on them.
- Older saves convert when they are opened.

## Balance (CEO decisions of 22 December 2026)
Bonuses are untouched. No bonus is capped or lowered.

### More to spend gold on
| What | Opens with |
|---|---|
| Six national programmes: a share of income each turn, at three levels, for steady effects | Construction, Code of Laws, Envoys, Phalanx Drill, Herbalism, Civil Service |
| Overtime: pay to finish a city's current work this turn | Currency |
| Hired companies: an army for gold, without manpower | Coinage |
| Buying a border territory from a willing neighbour, never its capital | Banking |
| Eighteen great projects, from the Grand Palace to the Citizens' Endowment | One technology for each project |

City improvements cost a little more than before. A Treasury tab lists every income and expense.

### Corruption
Large and unstable nations lose gold to corruption. Only technology, laws and decisions bring it down. Small, stable nations lose nothing.

### Wars and peace
- A nation that is losing can offer land or payment. A nation that is clearly winning can refuse a white peace.
- Computer nations start wars earlier and ask for what they have won.

### Dates and starts
- 196 technologies carry their real year; the rest count from the start of their age. Research far ahead of its time costs more.
- Before 1871 nations opened with a tenth to a quarter of their real people. One unit of population now stands for more of them, and a smaller share can be called up, so the number of soldiers is the same as before (`POP_SCALE` and `MOBILISABLE` in `data/expansion_11.js`). Battle deaths now thin such a nation less.
- Each historical start knows what was known in its year and opens with fitting faiths, first laws, governments, wonders and more fitting shares of the world's people (`data/historical_opening.js`). Wonders that stand at the start do not count towards victory.

### Canals
The Suez and Panama canals never open by themselves. Their technology opens a decision for the holder of the land, and another for a foreign power that wants to pay. The decision starts the work and its event; the finished work brings the second event and opens the sea route. Suez is open from the 1871 start, both from the 2000 start.

### Siege weapons
Medieval walls keep their strength. Armies with siege weapons get three assault tactics: Engine Volley (Siege Craft), Breaking Barrage (Siege Engines) and Grand Battery (Field Artillery).

## Sieges are their own war mode
- A siege opens on one painted scene: the city behind its walls, the besiegers' camp and every siege work standing where it does its job.
- Tap a place on the ground to see what a work would change in this siege, then build it. Being built, in place and enemy works look different.
- Five lines of siege work and two answers for the defender, each opened by technology and renamed and redrawn in every age, 40 forms in all: breach, storm, ring, bombardment, a friend at the gate; repair and sortie.
- The strip below shows what gives out first, the walls or the food. The besieger chooses which to go for at either end of it.
- Storm shows the real chance and the expected losses. The defender sees the same odds, and can call an army to break the siege.
- The screen stays with the siege from turn to turn and closes when the city's fate is decided.
- Code: `ui/siege_mode.js`, `ui/siege_field.js`, `ui/siege_mode.css`; rules in `sim/siege_works.js` and `sim/systems.js`.

## Leftover map spots
No territory is added. Countries without a territory of their own are joined whole to one neighbour instead of being split: Rwanda and Burundi, Gambia and Guinea-Bissau, El Salvador, Belize, Panama, Slovenia, Montenegro and Kosovo. Seventeen towns that stood across a border are back in their own country.

## Known and not changed
- Unit prices and strengths, sea and air battle odds, and the length of a full game are as they were. The balance report lists them.
- Populations at the historical starts are closer to the real ones, not equal to them.
