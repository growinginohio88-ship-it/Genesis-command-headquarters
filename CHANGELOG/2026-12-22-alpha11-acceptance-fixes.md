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

## Fair battles, prices and pay
- Sea: equal fleets win about half the time on either side. Air: a radar station helps moderately instead of deciding every even fight.
- Nineteen unit prices moved towards what the unit is worth in battle.
- Stacked discounts can bring army pay close to nothing, never below it. The bonuses are unchanged.
- Computer nations with Total War send part of their garrisons to the front, join their weakest front, and no longer start wars in which they could not take any land.

## Guns that shoot upwards
- Anti-aircraft guns (Aviation) become missiles (Guided Missiles) and lasers (Laser Weapons). They shoot down aircraft of nations their owner is at war with, never their own or an ally's.
- Orbital cannon (Railguns), later an orbital lance (Laser Weapons), hit enemy craft in orbit and weaken orbital barrages.
- Both stand on the map, follow their target and fire. Rules in `sim/air_defence.js`, drawing in `ui/air_defence_fx.js`.

## Bombardment and missiles
- One way of aiming for guns, warships, aircraft and missiles: the range lies see-through over the map, enemy land in it is red, a tap shows the likely effect, FIRE sends it.
- Guns (Gunpowder): Renaissance cannon reach the land next door. Industrial artillery reaches further, railway guns furthest of their age; Modern and Future guns further still.
- Warships shell every coast on their own waters and, from the Industrial Era, some way inland. Bombers and attack aircraft strike within their flying range, and pay for it where there are fighters or anti-aircraft guns.
- A strike wears down troops and garrison, morale, walls, the city, field works and the countryside. A territory loses at most 26% of its troops to bombardment in a turn. Each source fires once a turn.
- Missiles are fired from a missile site (Total War), one a turn:

| Missile | Opens with | Range on the map | Chance to hit | Gold |
|---|---|---|---|---|
| Long-Range Rocket | Total War | 45 | 60% | 400 |
| Tactical Missile | Guided Missiles | 70 | 80% | 900 |
| Cruise Missile | Smart Munitions | 150 | 95% | 1,800 |
| Medium-Range Ballistic Missile | Satellite Reconnaissance | 280 | 85% | 4,000 |
| Intercontinental Missile (ICBM) | Satellite Reconnaissance III | everywhere | 90% | 9,000 |

  Neighbouring territories lie about 20 apart, 12 in Europe; every missile reaches the land next door. One that goes wide does a quarter of the harm.
- The last two can carry a nuclear warhead once the nation has its Nuclear Deterrent: 10,000 gold, 40 influence and 6 uranium more. It moves the Doomsday Clock and turns every nation against the user. The arsenal then needs three turns.
- Missile sites and lasers of the defender can shoot missiles down, at most 60% of the time.
- Computer nations use guns, ships, drones and missiles by the same rules, and a nuclear warhead only in answer to one.
- Code: `sim/bombardment.js`, `sim/field_works.js`, `ui/bombard_fx.js`; tests in `tests/bombardment.test.mjs`.

## Drones
- Any army or fleet can send drones once a turn, without a site. They are the cheap alternative to missiles: less harm, poorer aim, shorter reach.

| Drone | Opens with | Range on the map | Chance to hit | Gold |
|---|---|---|---|---|
| Loitering Drones | Computers | 30 | 55% | 90 |
| Armed Drones | Satellite Reconnaissance | 60 | 72% | 260 |
| Drone Swarm | Drone Warfare | 90 | 85% | 700 |
| Autonomous Hunter Swarm | Self-Replicating Nanites | 150 | 96% | 1,500 |

- Land the drones reach is marked until the turn ends: the nation's guns fire 20% harder there and its missiles aim better.
- All anti-aircraft guns hit drones. Newer drones slip past more of the fire, and a swarm is only thinned out.

## Sight and sound
- Bombardment is drawn with the painted explosion sheets over light, sparks and shock waves, and leaves fires and smoke. Each strike shows its result over the target.
- Every weapon has its own sounds, timed with the picture. They follow the Action SFX setting; Reduce Motion keeps the map still and shows the results only. Code: `ui/bombard_fx.js`, `ui/sfx.js`.

## Advanced technology is expensive
- Development: from the Industrial Era the nation pays a share of its gold income while it studies a technology: usually about 4%, in the Modern Era 8%, in the Future 13%, more for the deeper technologies. With an empty treasury research runs at 60%.
- Units and buildings of the Modern Era cost up to 35% more gold, those of the Future Era 40% to 110% more, rising with their technology.
- Orbital and fusion strikes and cyber attacks cost several times more than before.

## Real economies and real armed forces (Industrial, Modern and Future Eras)
- The Modern Era can open in 2000 or in 2026 ("Present Day"); New Campaign has a choice under the era pictures. 2000 stays the default.
- Dated openings of 1871, 2000 and 2026 give the listed nations an income in proportion to their real economy and about their real armed forces: soldiers, tanks, aircraft, carriers, escorts, submarines, missiles and warheads. Figures are rounded public estimates in `data/real_powers.js`; rules in `sim/real_powers.js`. A standing force never opens above half of income, so poorer nations of 2000 (Russia, China) field fewer tanks than on paper.
- Any nation can become a superpower. Every land has a prosperity that stays with the land. Land poorer than the leaders catches up a little each turn, faster in peace, in good order and with the Public Works programme.
- Economies of scale: nations with large incomes pay up to 35% less gold for units of these eras, and up to 21% less for missiles. Allies count for half of their income, up to three times a nation's own, so small nations gain most from coalitions.
- Missile store: missiles and warheads are kept in real numbers. A launch uses the store first. A series of four strikes costs what one rushed strike costs. Order: `build_missiles`; one series of a kind per launch site and turn.
- Intercontinental missiles now need Satellite Reconnaissance III instead of Space Flight, which opens the Future Era.
- A modern wing stands for 72 aircraft (was 36).
- Computer great powers keep great forces in peace, buy the iron, coal, oil and uranium they lack, and no longer raise troops more than one age old.
- Military page: real numbers, defence cost in gold, dollars and share of income, a comparison with the great powers, and the missile store.

## Fuel
- Synthetic Oil Refinery (Automation): +8 oil a turn for 3 coal and 5 gold a year. Air-to-Fuel Refinery (Fusion Power): +20 oil a turn for 0.3 helium-3 and 14 gold a year. One per city. Enough of them fuel an army of any size; without coal or helium-3 they stand idle.
- Fuel contracts (Ledger, Resources): when on, missing fuel is bought every turn at the market price. On from the start in the 2000 and 2026 openings.
- Materials market (Industrialization): wood and stone by the shipload, 3 and 4 gold a unit, dearer the more a nation buys within five turns. Computer nations with a full treasury use it to equip their forces.

## The Council chamber and its offices
- The Council page shows the chamber itself: the ruler at the head, one seat per office around a fire, a carpet, benches, a table or a globe, depending on the government and age. Click a seat to see the desk of that official: who holds it, the work they run, how bold they are, their last deeds, APPOINT or REPLACE.
- Six new offices open with their technology: Navy, Market, Intelligence, Air, Strategic Forces and Orbital. Each of the 18 governments has its own title for them (Shipmaster, Grand Admiral and so on).
- Every system that can run by itself belongs to an office. A government without that office gives the work to its closest member, or to the ruler. A vacant office is covered by the next in line, with less skill.
- Each official has one of three settings: I decide, Asks me first, Decides alone. One slider sets the whole government. Boldness (five steps) changes the odds they accept and the reserve they keep.
- The navy and the air force have their own command switch; without one they follow the army.
- Officials set to Decides alone run their whole department. The steward runs cities without a governor, passes laws and decrees, fills posts and calls new people. The treasurer sets taxes and programmes. The war minister commands armies without a general, raises troops and forms field armies. They never borrow, hire companies, buy land, choose the canals or start a war.
- Asks me first brings one question at a time per office, and none for a while after you say no.
- The setting for the whole government holds for officials appointed later. A city or army you take back stays yours.
- Fixed: automated armies never stormed a city, because an army in a siege already carries an order. They now storm together, spread over several towns, and march back to raise the siege of their own cities.
- Computer nations hire the best candidate they can pay instead of leaving posts empty while they save for a legend.
- A government kept into an age that has no painted hall of its own shows its closest one.
- Code: `data/council_duties.js`, `sim/duties.js`, `sim/council_auto.js`, `ui/council_chamber.js`.

## One war table for every age
- The Military page opens on COMMAND: all arms of the age on one screen, with sliders and dropdowns. The ARMY, FLEET and AIR tabs are unchanged behind it.
- It starts with one card for a war band and grows with technology: siege works, artillery, fleets, border defences, trenches and fronts, air force, missiles, drones, orbit.
- One slider sets who fights: you, your officials asking first, or your officials alone. One slider sets how bold. One dropdown sets what all guns, ships and aircraft aim at. Each army can still be ordered on its own.
- Nuclear warheads stay a deliberate order on the map.
- Code: `sim/war_table.js`, `ui/war_table.js`.

## Final balance check
- Fixed: a turn could not finish when the computer played the player's own nation at war and no war official was in office (replays only).
- Eight starts replayed with the computer in charge of every nation (120 to 160 turns), three of them twice. 9 of 755 nations ended without gold in the first runs, none of 277 in the second. No prices or bonuses needed another change.
- From 2026 the United States, China, India and Russia keep the four largest incomes; either of the first two can lead.
- 78% to 87% of the wars a nation starts win it something, about half from the 2000 and 2026 starts.

## Art
- Work order `work-orders/art/ART-WO-031_COPIED_ART_AND_NEW_SYSTEMS.md` lists copied pictures to replace and new art for these systems. No existing artwork was replaced.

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
- The length of a full game is as it was. The balance report lists it.

## UI and code check (23 December 2026)

**Question marks**
- Every question mark opens the same layout: one line on what it is, a few numbered steps, and one thing worth knowing.
- Every page has its own guide. The cards of the War page and many systems (taxes, loans, claims, spies, trade routes, pirates, towns, wonders, missile store and more) have a question mark right beside their name.
- Long descriptions and how-to texts moved from the pages to those question marks. What you need at that moment (numbers, warnings, reasons, results) stays on the page.
- One look in every age. The sign can be read on light and dark pages and no longer runs over buttons on a phone.

**Wording**
- Plainer words on all pages, for example "Gold lost" for "Gold leakage", "Size of the realm" for "Governing capacity", "Buy missing fuel" for "Fuel contracts".

**Fixes**
- `sim/ai.js` used the technology table without importing it: a unit without an age could have stopped a turn.
- An army wiped out by guns, aircraft or a nuclear strike left its junior officers tied to an army that no longer existed. They return to the reserve now.
- Prices of walls and of automation requests showed raw picture code instead of the pictures.
- Star Forts, Fortified Lines and Shield Generators showed "undefined" as the name of the walls.
- The War page called several missile launches free as soon as one of them was in store. It shows the real price now.
- Full stop shown twice after "Washington, D.C.", needed spy network shown twice, "1 turns" and "1 ships", empty box under Corruption, aircraft names cut off, text below 11 pixels on several pages.
- Unused code removed from the new modules.

**Tests:** `tests/help_and_wording.test.mjs` (new), `tests/map/ceo_ui_contract.test.mjs`.

## Artwork ART-WO-031 (23 December 2026)

All 323 delivered pictures are in the game: 302 new files and 21 that replace a file of the same name.

- **Stories:** all 217 event-tree and canal events have a picture of their own. The table of borrowed scenes in `ui/event_art.js` is gone.
- **War page:** a command scene for every age, painted emblems for the branches of war, a picture of the chosen missile or drone. The same pictures stand in the missile lists.
- **Council chamber:** painted fire, carpet, benches, tables and globe, five kinds of ruler's seat, emblems on the vacant offices.
- **Map:** painted launch sites, anti-aircraft and orbital guns that still turn towards their targets, missiles and drones in flight (`ui/weapon_art.js`). They are smaller than the city, stand beside it and no longer cover its name.
- **Renamed on import:** the ten weapon cards and twelve weapon map pictures carry the names used in the game (for example `cards/weapons/icbm.webp`).
- **Cleaned on import:** a faint box around the bench and the wooden table, and purple edges left from the cut-out. Chamber pictures are cropped to the object.
- **Not used from the brief:** later parliaments (from the Renaissance) keep their drawn curved benches, because the painted bench is rough timber.

**Fixes:** a launch site is shown on the map even when no gun stands next to it. The treasury test looked for headings that have new names.

**Tests:** `tests/art_wo_031.test.mjs` (new): every picture exists, is used, and none is stored twice.
- The length of a full game is as it was.

## Combined master Alpha (23 December 2026)

`hoe/alpha-1.1-master` joins `hoe/alpha-1.1-art-and-command` (b775e630) and `hoe/alpha-1.1-acceptance-fixes` (62b28967). Both had changed some of the same rules. Each such rule now applies once:

- **Artillery.** Aiming, range by type of gun, ships, aircraft, drones, missiles and the computer nations' fire come from the first; the four generations of guns, crews, weapon grade, artillery upgrades, morale loss and shell prices from the second. The label over each target, the aiming banner, the War page and the salvo itself use one estimate.
- **Army pay.** Discounts are taken one after another (second version). The first version's own limit is gone, so nothing is discounted twice.
- **Sea and air battles.** Fleets fight with equal strength whoever sailed in. In the air: one radar rule, one luck rule.
- **Unit prices.** Where both had repriced a unit, the first version's price stands, because its economy was tested with it. The yearly pay test compares a unit with others of its age, since late technology costs more to buy.
- **Computer nations.** They storm walls with all armies present (first) and attack a badly held border even when weaker as a nation (second).
- **Everything else** from both sides is kept: staff plans, wall ages, mine running costs, populations, header lettering, green and red ledgers, the new art, the War page and the council chamber.
