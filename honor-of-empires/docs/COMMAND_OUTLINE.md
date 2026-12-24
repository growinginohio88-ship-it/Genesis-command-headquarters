# Command outline (24 December 2026)

What the CEO asked for, where it lives, and what it is tied to.

| # | Request | How | Files | Ties into |
| --- | --- | --- | --- | --- |
| 1 | Bigger map, lower bottom tabs | One slim row below, two tight rows above | `ui/command_ui.css` | every age, touch size, safe corners |
| 2 | Professional emblems, matched to each age | Painted art of the age first, engraved metal emblem where none exists; every button is dressed in one place | `ui/emblems.js` | all pages, map commands |
| 3 | Army screens as a command center | One staff room per age: strength, arms, map room, orders | `ui/command_center.js` | war table, fronts, air, drones, sieges |
| 4 | Actions at once, and visible | Orders apply when given. Marches start now and arrive over turns. Sieges keep their time | `sim/instant_orders.js`, `ui/action_show.js` | turn order, AI replies, saves |
| 5 | Governments that differ | Leader chosen from the great people; crown, election, assembly, directorate; upheaval with sides | `sim/succession.js`, `data/succession.js`, `ui/government_hall.js` | great people, stability, revolts, laws, council |
| 6 | Less ledger, more sight | Gauges and cards, green up and red down, mirrored layouts, shorter words | `ui/command_ui.css`, page builders | all pages |
| 7 | Older ages exciting | Camp fires, smiths, sails, standards on map and in the staff room | `ui/age_life.js` | map effects, reduced motion |
| 8 | Tutorial and short map | Four stories of 1300 with branches, tasks tied to real orders, a finale that shows the whole game | `data/isles_story.js`, `sim/isles_story.js`, `ui/isles_guide.js` | events, advisor, victory |

Rules kept: the Council and the technology tree stay as they are; saves stay readable; the AI follows the same laws of war.
