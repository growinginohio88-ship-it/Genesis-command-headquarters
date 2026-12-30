# Honor of Empires 1.1 — armies that meet must fight (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`. Version stays 1.1; the build number rises with the build.

- Two armies at war that marched into each other's land traded places without a battle, because the second one left just as the first arrived. An army that shares its ground with an enemy army is now held there and the battle is fought that turn, whoever marched first (`sim/systems.js`).
- The same holds for fleets in the same waters.
- The marching order is kept: the army goes on once the way is clear. A retreat still leaves, and nations at peace pass each other as before.
- The rule is the same for the player and for computer nations.
- Tests: new `tests/armies_meet.test.mjs` (7 pass; 5 of them fail without the change). The 44 test files that march, fight or play turns pass.
- Computer-only campaigns, before and after: places traded 51 to 1 in 60 Ancient turns and 12 to 0 in 60 Medieval turns. The one left is an army that had fallen back.
- Not tested: a physical phone.
