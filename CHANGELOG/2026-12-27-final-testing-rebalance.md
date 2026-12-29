# Honor of Empires: final-testing rebalance (27 December 2026)

Branch `hoe/final-testing-rebalance`, from `main` 0c585274 (tested game build 4068612). Version name unchanged; the build run assigns the versionCode. QA candidate, not a release.

## Rules
- **Peace:** no ceiling and no limit on lands. Budget = war score lead x 3 (+10 from a lead of 10). Land is taken outward from the border, far shores and the capital last. A nation gives up 80% of what it could be made to give.
- **Victory:** opens when a nation and the median nation are Modern, or the nation is in the Future. Domination 40% of inhabited land (a later start: +35%); World Hegemony 50% of nations (60% for a later start) and 500 influence; Wonder & Legacy 8 wonders and 10,000 Legacy. Before that: 75% of the whole world, or the last nation standing.
- **Sieges** end sooner with real siege engines. **Conquerors** press on, attack with several armies, and weigh a target's allies.
- **Idle gold:** 3% of what lies above 25 turns of income is lost each turn. Food above the granaries spoils 25% a turn.
- **Story difficulty** gives the player 25% more in store and 15% more income.

## Openings
- 1500 BC, 200 BC, 1200, 1600, 1871, 2026, 2050. AD 2000 is gone; campaigns saved in it still load.
- Economy, people, armies, fleets, treasury and food follow each nation's real size (`data/opening_powers.js`, `data/real_powers.js`). The figures are rounded estimates from general knowledge, not a sourced dataset.
- Alliances, blocs and rivalries of each date (`data/opening_ties.js`): NATO, CSTO, EU, ASEAN, United Nations and others in 2026. No start opens in the middle of a war.
- Flags, governments and US state populations of 2026. A poor giant of 2026 can now catch up with the rich world.
- Established nations open with a ruler seated. Colonies no longer leave in the first months. Invented regional names replace modern ones in 4500 BC.
- About 27 technology dates that came before their own prerequisites are corrected.

## Interface
- One set of map buttons for armies, fleets and cities, the same in every era.
- DECLARE WAR on the Command map, on foreign land, on the nation page, and through Attack, Raid or Blockade at peace. One screen: strengths, who would join them, what it costs, why we fight.
- The briefing gives reasons, SAVE GAME NOW, true net food and influence, landscape cards keep their button in view.

## Checks
- Full test suite, with tests of the old rules rewritten and `tests/final_testing_rebalance.test.mjs` added.
- `npm run build:web` and `npm run verify`.
- Computer-only campaigns: 200 BC (120 turns), 1200 (150), 1871 (180), 2026 (80). No early victory.
- A save from the old AD 2000 opening loads and plays on.
- Screens in portrait and landscape in Chrome.

## Not checked
- No APK was built and nothing was run on a phone. No campaign was played by hand from start to victory.


## Second pass, same day: polish, battles, map

**Battles.** `sim/battle_reports.js` names a battle from three things: the odds before the first blow, what the victory cost, and what it did to the enemy. New: easy victory, valiant defeat. Easy wins bring no influence. A battle is legendary only if it was one of the great ones of its age (6,000 men in the Ancient Age, 200,000 in the Modern) and its result was out of the ordinary. Losses in a storm follow the odds instead of a fixed share. The report shows the odds and explains the rank.

**Troops.** Every land unit was compared, for its price, with every other of its age. Gaps in the counter table are closed (guns against foot, tanks against horse and archers, gunships), and 17 over- or underpriced units are corrected. Destroyers no longer beat capital ships for their price. Rival nations now count the townspeople before they storm a town.

**Map.** One sign for each battle, over the city and clear of its flag. Monuments and clash pictures appear only close in, one to a place. Notes over a place no longer print on top of each other. Town names keep clear of the battle sign.

**Buildings.** The emblems are gone. Buildings, queue and wonders show the picture, in the same lines as recruitment. A city lists only wonders it could still build.

**Management list.** The + button lists wars, research, armies, navy, air force, drones, cities and training, idle ones first.

**Text.** Bold dark names, quieter descriptions, green gains and red losses, one American spelling. New handbook topics: how to win, which troops beat which, great and pyrrhic victories.

**Screens.** The guide card no longer covers dialogs and their buttons. Dialog buttons stay in sight. The technology tree gets the room it needs in landscape. Equal offers from many nations share one line of the turn report. The flag and the rank are separate buttons. The ending screens were played through in both orientations.

**World.** Wars in the Modern and Future ages become likelier with time. Established nations begin with a ruler. The chance of a caught spy is shown as it is.

**Known limits.** The world of 4500 BC grows into large empires only slowly.


## Third pass, same day: leaders, wars, victory, phone play

**Turns.** The computer nations plan their moves in the background while the player plays (`sim/thinking.js`, `sim/ai_worker.js`), and autosaves are packed there too. Tap to result with the United States of 2026, in Chrome on the test machine: 3.1 to 4.1 s before, about 1.8 s after. Not measured on a phone.

**First minutes.** An ancient start opens with a border quarrel and a choice (march, demand payment, rebuild). War leads to a first battle by about turn 3. The founding lessons wait until then.

**Three things need you.** One card at the bottom of the map: what needs a decision, a button for each, ASK COUNCIL for the everyday work, END TURN (`ui/needs.js`, `sim/council_help.js`).

**Battles.** Three-second battle scenes with sound and vibration, tap to skip, both can be switched off. The report shows night fighting, river crossings and commanders who fell.

**Leaders.** About 100 traits earned by what people do: Night Fighter, Bridge Defender, City Taker, Peacemaker and so on, in three grades, some of them flaws. They change real figures. Every rank adds to a commander's skills and his troops' strength (`data/deed_traits.js`, `sim/deeds.js`).

**Temperaments.** Every leader is cautious, steady, opportunist, bold, warmonger, proud or schemer. It decides wars, sieges, plunder, peace and nuclear weapons. Lower difficulties make more mistakes instead of getting less (`sim/temperament.js`).

**Computer armies.** Field armies fill their ranks from the garrison; before, 17 to 41 regiments sat at home while an army of 2 fought. Rich nations are rich by their own size, so small treasuries are spent too. On Classic a third nation does not declare war while two already fight the player.

**Barter.** Mining opens the purchase of wood and stone for gold (before: Industrialization). Early gold now builds towns.

**Unit pictures.** The army page shows soldiers from the helmet down, in both orientations.

**Quarrels.** 25 events that offer or force a war, most of them in the early ages (`data/friction_events.js`).

**Commands.** Posture, battle plan, tactic and plunder on one page, each with its effect. Every tactic has a counter.

**Plunder.** Raids and sacks take the gold from the victim's treasury. The player chooses treasury, share or soldiers.

**Victory.** Absolute: no rival may stand near the winner. World Hegemony needs 5,000 influence, and influence has no ceiling. In the Future era the race gets faster and harder every turn. A victory offers an ending; the campaign can go on, and a rival's victory does not stop the player from winning later.

**Technology.** Every technology has an effect or unlocks something, none needs a later one. Missiles cost 1,200 to 28,000 gold.

**Portraits.** Chosen by people, not by terrain. A people without a painted face in an age borrows its own from the next age.

**Fixed on the way.** Air-defense batteries were drawn without their pictures. Reports of battles before Christ were dated AD.

**Checks.** Full suite, with tests of the old rules rewritten and `tests/final_polish_deeds_friction.test.mjs` added. Computer-run campaigns in six ages. An automatic test player as France in 1200 grew from 8 lands to between 9 and 13 in 60 turns on Classic and Story (two seeds). Saves of the original build load and play on. 58 pages in both orientations without a script error. `npm run build:web` and `npm run verify`.

**Art still needed.** The 25 quarrels borrow existing paintings. East Asian portraits are few: 3 to 6 men and 1 or 2 women in each age after the first.

**Not checked.** No APK was built and nothing was run on a phone.


## Conflicts of the age (evening)

**Branched conflicts.** 24 named wars that may or may not happen (`data/conflict_events.js`, `sim/conflicts.js`). 2026: the Eastern Front, Taiwan, Korea, Kashmir, Israel and Iran, the Strait of Hormuz, the South China Sea, the Essequibo, the Nile dam. Any Modern campaign: the Weapons File (after the Iraq War of 2003) and Somebody Else's War. 1871: the Maine, Port Arthur, Fashoda, the nitrate desert. 1600: Prague, the Seven Grievances, the spice islands. 1200: Otrar, Constantinople, Normandy. 200 BC: Carthage, the Xiongnu. 1500 BC: Troy.
- The player can stand on either side. The aggressor chooses war, pressure or peace; war and pressure lead to a second card. The other side arms, talks or strikes first.
- Computer rulers decide by temperament and strength, so no two campaigns have the same wars. When a war begins elsewhere, the player may help one side, mediate, or trade with both.
- Each conflict has its turn inside a window set by the seed, at most one every four turns. Nobody real is named, and the 2026 cards say nothing about how things end.

**Text.** Nations take their article: "the ruler of the Kingdom of England".

**Work order.** `docs/ART-WO-032_CONFLICTS_AND_PORTRAITS.md`: 74 event paintings and 174 portraits.


## Formations you can see (evening)

**One choice.** Battle Plan and Tactic were two lists with the same names in them. Now there is one: the formation, on its own tab of the army page, in the army window and in the live battle. The plan (Flank & Encircle, Hold the Line, Shock Assault) comes with the formation as soon as its technology is known.
- One large picture of the chosen formation with the army's own soldiers, one plain sentence, what it beats and what beats it. Under it at most seven small buttons, all on one screen. In a running battle green and red arrows show which choices beat what the enemy did last.
- **Better formations retire older ones** (`TACTIC_REPLACES`): Spear Wall retires Hold the Line, Shield Wall retires Spear Wall, Feigned Retreat retires Loose Formation, Volley Fire retires Skirmish and Shield Wall, tanks retire the Charge, and so on. An army that used the old one goes over to the new one by itself. In every age each choice beats at least one other and loses to at least one other; the counters were completed for that.
- **Drill:** one existing military technology of each age adds 1.5% to every formation, and twice that when it beats theirs (`sim/drill.js`). Eight steps.

**Battle scenes** (`ui/battle_field.js`). Each block (warband, cohort, banner, regiment or division, as the age calls it) shows up to 66 men with their banner, drawn up in its formation (`ui/field_formation.js`): shield walls lock, spears come down, wings ride round, thin lines fire by volley, ships sail in line. The scene says why the battle went as it did ("Flank beats Hold the Line") and ends with the losses of both sides. The scene grows with the armies: up to 48 divisions a side stand as about 20 blocks, each for two or three divisions. A slow phone shows fewer men, not a slower battle.

**Its own look.** The large formation picture stands on the painted battlefield of the age and the land, under the nation's flag. The small buttons are sketches on a staff map. In battle every banner is the nation's real flag, and the painting of the age stands behind the words.

**Losses you can compare.** Men fall in proportion to the real losses, and both sides count down next to each other. Military tiles (`ui/military_tile.js`) crack as a regiment bleeds and shatter when it is destroyed.

**Battle view.** Soldiers or military tiles, for cards, scenes and the live field. Switch on the Formation tab, in a battle, or in Options.

**Package size.** See the next section.


## 150 MB, new art, a calmer top bar (night)

**Package limit.** 150 MB instead of 100 MB (CEO). `tools/compact_beta_media.py` now ships the 25 songs at the quality they were delivered in, city banners at 768 x 432 (was 576 x 324), event paintings at their full 800 x 450, larger building, wonder and battle pictures, sharper portraits, and cinematics 640 wide. The first build measured 149.2 MB, so banners, small portraits and video were set a step lower to keep room for later art. The Battle Lab keeps its own settings and limit.

**ART-WO-032 is in.** 74 event paintings: every conflict and quarrel now has its own. 174 portraits, each given only to the people it was painted for (`PAINTED_PEOPLES` and `DRESS` in `data/portrait_looks.js`): a Korean hat stays Korean, Mongol furs go to steppe peoples. Indian figures no longer borrow faces from the Pacific.

**Resource bar.** One number for each store, green while it grows, red while it shrinks. Tap it for the amounts. The list is dark in every age, so the colors stand out.

**Found by the browser checks and fixed.**
- In landscape the turn card covered three of the six buttons at the bottom.
- In a city, the first tap on RECRUIT jumped back to the garrison. RECRUIT from the map and the quick panel now opens on the troops.
- The page help of a city could describe the wrong city page.

**Tests.** `phase1_6_browser_acceptance.mjs` and `opening_flow_browser.mjs` follow the present pages; a test holds the new portraits to their peoples.


## Premium and reward ads (late evening)

- Free: the tutorial and the starts of 4500 BC and 1200. Premium ($2.99, once) opens the other six starts. Locked ages can be looked at, and say what they cost. A saved campaign always opens.
- The merchants' gift: half a turn of gold income every 10 turns, on the page behind the gold number. Free players watch an ad for it, Premium players do not. No other ads.
- Google Play Billing, Google Mobile Ads and the consent form (`HoeStorePlugin.java`). The test APK has a pretend purchase and demo ads. Real sales wait for the values listed in `docs/MONETIZATION.md`.
- Privacy page in Settings and `docs/PRIVACY.md`. `tests/monetization.test.mjs`.
- Not tested: a real purchase, a real ad, a physical phone.
