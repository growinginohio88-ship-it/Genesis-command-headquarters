# Honor of Empires 1.1 — flags for the added nations (30 December 2026)

Mark's decision of 30 December 2026: the 80 added nations stay playable, as long as they add little. Built on pull request 257. Version stays 1.1; the build number rises with the build.

- 20 of them flew a plain crown, a bare geometric mark or a pyramid that did not fit. Each now has a flag of its own drawn in code (`ui/state_flags.js`): Svear, Toltec, Great Zimbabwe, Goryeo, Joseon, Durrani, Korean Empire, Cherokee, Etruscans, Zulu, Sikh, Gupta, Ghana, Kanem-Bornu, Chimú, Tonga, Ryukyu, Khmer, Pagan and Ashanti.
- The Korean Empire flies its real flag. The others are designs for the game, made from the emblem each nation was given; most of these realms left no flag on record.
- Size: about 9 KB of code, no picture files.
- Tests: new `tests/added_nation_flags.test.mjs` (2 pass): all 80 can be chosen, and none shares a flag with another nation of its age. All 80 were looked at side by side.
