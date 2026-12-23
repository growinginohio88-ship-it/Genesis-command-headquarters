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
- Every nation of a historical start shows its real number of people: 65 million in Song China, 282 million in the United States of 2000, 280,000 in Iceland. The figure belongs to the land (`folk`) and is only what is shown. Yields and the number of soldiers are the same as before.
- Each historical start knows what was known in its year and opens with fitting faiths, first laws, governments, wonders and a fitting share of the world's strength (`data/historical_opening.js`). Wonders that stand at the start do not count towards victory.

### Canals
The Suez and Panama canals never open by themselves. Their technology opens a decision for the holder of the land, and another for a foreign power that wants to pay. The decision starts the work and its event; the finished work brings the second event and opens the sea route. Suez is open from the 1871 start, both from the 2000 start. The old wonder “Interoceanic Canal” is now the “Great Ship Canal” of one city, so it is not mistaken for them.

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

## Even battles, obsolescence and costs
- Sea: both fleets now fight with the mean of their attack and defence, tactics included. Before, the attacker won every even sea battle up to the Renaissance and the defender every one in the Industrial and Modern ages.
- Air: a radar station gives a small edge instead of deciding every even fight, and each fight has some luck.
- Walls and field works belong to an age. Firearms wear down older walls and tanks or heavy guns drive through them. Medieval and earlier weapons are not affected.
- A nation's own version of a unit stops being trained two ages later: no spearmen beside tanks.
- Seventeen unit prices follow what the unit is worth in battle.
- Cannon, Hover Tank and Assault Walker drew about half the yearly pay of units at their price. They now pay the common rate.
- The garrison screen and map name the higher walls (Star Fort, Fortified Line, Shield Generator) and say when walls are ageing.
- The battle lab's siege uses walls of its own age.
- Fronts now count siege weapons when they weigh an attack on a city, as the battle itself always did. Before, computer armies stood still beside cities they could take, and the player was shown odds that were too low.
- Siege screen: the names of the works on the map are light again instead of black on dark. The Battle Lab page loads the siege and front styles.

## Headers and ledgers
- Headers use two well-known, legible faces with a raised, metallic look: Cinzel from the Ancient age to the Renaissance, Archivo from the Industrial age on, with a cold glow in the Future. Battle screens use them too. Both fonts are free to use (Open Font License).
- Rising numbers are green and falling ones red in the top bar, the ledger, the resource pop-ups and the realm page, in shades that read on light and dark. The top bar now shows the change per turn under every resource.

## Artillery
Before, every gun from the Industrial age on did the same damage for the same price. Now there are four generations:

| Guns | Range | Best salvo | Trenches | Shells |
|---|---|---|---|---|
| Field Guns (Renaissance) | 1 | 14%, strong against walls | protect fully | cheap |
| Heavy Artillery (Industrial) | 1 | 20%, breaks morale | protect less | x1.6 |
| Guided Artillery (Modern) | 2 | 22% | protect little | x3.2 |
| Kinetic Batteries (Future) | 3 | 26%, breaks morale | hardly protect | x6 |

- The strength of the target, weapon grade, veteran crews, artillery upgrades and enemy guns all count.
- While aiming, every target shows its losses. Each generation has its own shells, explosions and sound. Enemy shelling can now be seen on the map.
- Computer nations choose the target where the salvo does the most.

## Fronts
- The front's bar compares both sides' strength and shows organisation, supply and the staff plan. Nothing has moved.
- Staff plan (Total War): +4% attack strength for each turn a front with an objective waits, +6% with an officer, up to 20%. Attacking spends 5% a turn. Computer nations use it as well.
- Battle bubbles on the map show our share of the fight as a number, green to red. Army group badges are no longer hidden under country names.

## Battlefields
- Arrows, musketry, tracers, shells, missiles and beams cross the field between the lines, by the weapons that are there. Figures are larger and there are more hits.

## Mines and people
- Works cost more the rarer their resource. Saltpetre, coal, oil and uranium works also cost gold and materials every turn, always less than importing.
- A game that starts in the Future opens with 9.5 billion people instead of 5 billion. The number of soldiers is the same.
- In the Ancient start the Arctic lands no longer hold the most people. Alaska opened with 240,000, now with 60,000.
- A city's map pop-up and the legacy page show real people instead of the internal number.

## Army pay, weak borders, unit resources (chosen by the CEO, 23 December)
- Army pay: each discount now applies to what the others left. -40% and -10% make -46%, not -50%. Before, discounts were added up and could pass 100%, so that an army earned its nation gold. No bonus was lowered.
- Wars: with Total War, a computer nation that is weaker as a whole still attacks where the enemy's border is badly held.
- 149 newer units need the resources of their age, as the older units of their kind do: bronze, iron, horses, saltpetre, coal, oil or helium-3. Seven of them also burn fuel. Every age keeps troops that need nothing.
- When a resource is missing because its technology is unknown, the game names that technology.

## Android package
- The packaging step left out all 336 city pictures because the map no longer uses them, but the siege screen does. Besieged cities would have been missing on Android. They are now kept.
- The Battle Lab package keeps the 12 map pictures its siege scene needs. The packaging asks the siege screen itself for the list.

## Known and not changed
- The length of a full game is as it was.
