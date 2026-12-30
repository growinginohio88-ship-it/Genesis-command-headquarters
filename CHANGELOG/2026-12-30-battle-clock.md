# Honor of Empires 1.1 — battle phases do not use campaign turns (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`. Version stays 1.1; the build number rises with the build.

- NEXT PHASE on the battle screen (it was ADVANCE) fights the next round at once, on land and at sea. The campaign turn, the date, income and every other nation stand still (`fightBattleRound` in `sim/systems.js`). A battle can be fought to its end within one turn.
- A battle already fought on this turn gets no extra round when the turn ends, and does not stop the player at END TURN. A battle left alone still fights one round each turn, as before.
- A retreat ordered from the army screen happens at once, by the same rules and losses.
- When a battle ends, its scene and report open right away.
- What belongs to the turn happens once a turn: anti-aircraft fire over the field and the years counted.
- Unchanged: battles between computer nations fight one round a turn. Air fights are one sortie a turn and have no phases. A siege still passes turn by turn, since it is waiting and hunger.
- Tests: new `tests/battle_clock.test.mjs` (6 pass). The 63 test files that touch battles, turns or these screens pass. Played in Chrome at 800×360: a land and a sea battle in Medieval from the first round to the report, with the turn standing still.
- Not tested: a physical phone.
