# Faster opening (December 30, 2026)

Starting commit: 216640570f37970e52e82e358f75e2b463250b4a

The launch test of build 776 froze for 8 seconds on the simulated phone while the main menu was drawn for the first
time. Earlier builds froze there for 3 to 6 seconds. The whole wait was drawing, not game rules.

- The velvet behind the menu is now a ready-made picture. The phone used to work out its blur itself. The drawing it
  was made from stays in the project.
- The velvet starts to move after four seconds instead of during the opening.
- The seven menu buttons are drawn one after another instead of all in one frame.
- The 30 painted flags of the nation page load when that page opens, not with the menu (3 MB less at the start).
- Technology links are worked out about ten times faster at the start. The 702 technologies are unchanged.

Measured on a computer without a graphics card: time to draw the menu fell from about 0.81 to 0.45 seconds, and the
longest single step from about 0.32 to 0.13 seconds.

On the test emulator, with Android finished starting up, the longest pause of the opening fell from 0.64 to 0.47
seconds (one recording of each version). The pauses of 3 to 8 seconds only appeared when the game was launched seconds
after the emulator itself started, while Android was still busy; this change alone did not shorten those. The launch
test now waits 45 seconds before the first launch. It still fails on any freeze of 5 seconds. Not yet timed on a
physical phone.

Files: build-honor-apk.yml, index.html, main.js, menu_polish.css, campaign_setup.css, tech_tiers.js, menu_velvet.webp,
tests/fast_opening.test.mjs. No version, signing or release change.
