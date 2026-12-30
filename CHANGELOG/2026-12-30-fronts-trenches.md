# Honor of Empires 1.1 — fronts and trenches (30 December 2026)

Batch 7 of the fix plan. Start commit: `94200e1bb93512e316566c1579d422a44ecd9123` (pull request 258). Version stays 1.1; the build number rises with the build.

- **Clear front lines.** The short, crooked border pieces are joined into one smooth line (`ui/front_lines.js`). Its teeth and trenches always face the right way; on winding borders some used to point backwards. The front's name keeps to our own side, clear of towns and armies, and steps aside while its orders are open.
- **Visible digging.** Every trench level is an unbroken zigzag line behind the front. New lines are drawn as they are dug. Enemy trenches show on their side wherever we can see that land.
- **Trenches are stormed one line at a time** (`fightForTrenches` in `sim/systems.js`). After the opening bombardment, the attacker takes a line in a phase that goes its way. In the lull at the end of a cycle, a defender with the upper hand takes one back. Only one line changes hands in a turn, however many phases are fought, so a deep system takes an offensive of several turns. A stormed line is wrecked and must be dug again. The same rule holds for computer nations.
- **Orders on the front itself.** With a front's orders open, a tap on that enemy's land makes it the objective. A battle on the front opens from the same bar, with the trench lines taken so far.
- Fixed: LOSSES on the battle screen counted fresh troops against the dead and could read 0 after a bloody round. It now adds up the losses of every round. "trenches L…" and OBJECTIVE no longer run out of their buttons.
- Tests: new `tests/front_trenches.test.mjs` (7 pass); 57 of 58 related test files pass (`battle_lab_browser` needs a separately built Battle Lab, and stops at the same place without this change); browser acceptance and the opening flow pass. Played in Chrome at 800×360 and 360×640.
- Not tested: a physical phone, and long campaigns with the new trench rule beyond those in CI.
