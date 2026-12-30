# Honor of Empires 1.1 — new action buttons (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`. Version stays 1.1; the build number rises with the build.

- The 23 action icons on the map are redrawn as one solid set (`ui/map_buttons.js`). Build is a plain hammer and no longer looks like a missile.
- Each icon is centered and its left half mirrors its right, except March, which is an arrow. Measured in Chrome: at most 1.4% of an icon differs from its mirror image.
- The plates are imperial, as the CEO asked: a double gold ring with laurel below, beads above and a crown on top, gold icons, royal blue for orders and crimson for attacks. A button that cannot be used is grey.
- Names and what each button does are unchanged. The set is still the same in every age.
- Tests: new `tests/map_action_buttons.test.mjs` (2 pass). Checked on the map in Ancient and 1930 starts. Not tested: a physical phone.
