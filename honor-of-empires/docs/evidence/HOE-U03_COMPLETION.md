# HOE-U03 — Phone navigation, accessibility and council
Source implementation and focused source acceptance complete. Parent: 87c028fb288ef041236454057846ce1d7bd9a205. No APK/AAB build, main merge, signing or publishing.

## Delivered
- Preserve all six map-first bottom tabs, order and low anchors, and the existing side rail. Military Command becomes Information (read-only overview); Operational Orders still reaches the original command room and preserves valid commands. Discoverable Great People, Laws & Decrees, National Path, Victory / Legacy, Trade Routes and Trade Deals.
- Direct Diplomacy > Espionage > known rival route, including legitimate tribal targets, with mission requirements and existing engine rules. No hidden intelligence granted.
- Officer hiring opens Great People candidate pool and returns to the original army organizer. Compact formation chooser offers legal tactics only; selecting a formation is explicit.
- Council briefing presents problem, why, next action and consequence; deduplicates issues, prioritizes urgent matters, filters engaged armies out of idle-army warnings. Review opens the correct page without executing duties. Authorized delegation duties require separate explicit action; existing override controls retained.
- Faith page shows state faith, unity, actual effects, policy, eligible actions and traditions. Existing era banner reused; inline symbols include Christian cross, Islamic crescent, Jewish star, Buddhist wheel and generic sun fallback. State-faith changes and holy war require confirmation.
- Safe outside/map dismissal consumes the first tap and never confirms irreversible orders; mandatory events and forms protected. No gameplay rule changes, roster removals, balance changes, or U04 recruitment changes.
- Accessibility: section and page controls use approximately 44 CSS-pixel targets. Crowded short landscape rails use an in-place native selector rather than lateral scrolling. Portrait wraps page labels and uses compact sans-serif labels at 360px width. PageFit pagination, keyboard focus reveal, filter wrapping, visible focus, larger high-frequency actions. Existing allowed lists/details/trees may scroll.

## Acceptance evidence
- 128/128 focused source regression checks passed across 14 suites: U03 navigation/accessibility, UI command, war table, council duties, religion, espionage, diplomacy navigation, government councils, Great People, war/peace turn box, bell notifications, final polish, U02 completion and U01 lifecycle.
- Nine dedicated U03 tests passed on final test fixture revision. The city, recruitment, research, war/peace and trade route test uses actual production renderers for eight eras in both Long and Short modes. Earlier mock-compatibility defects fixed; no existing tests removed.
- 132 isolated Chromium layout cases: 33 production renderer fixtures in Ancient, Medieval and Future at 915x412, 740x360, 412x915 and 360x740. Zero measured nav/rail hit-test failures and zero measured horizontal core sheet/rail overflow. Rounded minimum hit-height threshold 43px accommodates rounding of 44px CSS controls. Narrow portrait clipping found during review was corrected and retested.
- Browser harness renders real production page content, PageFit and stylesheet rules in isolated markup with simplified HUD/nav icons. Selected screenshots reuse existing art/fonts. These are not live end-to-end game sessions or physical Android tests. No measured human novice trial or universal tap-count certification. Full interaction, device hit targets, physical readability and any remaining edge cases belong to consolidated U12 acceptance per CEO instruction. No intermediate native build.
- Implementation decisions: native compact selector remains in the existing rail at insufficient heights; use existing art plus lightweight inline symbols instead of a new art pack. No relocation of established navigation anchors.

## Reproduction
From repo root: node --experimental-default-type=module --test tests/u03_navigation_accessibility.test.mjs
Fixture export: HOE_U03_FIXTURES=/tmp/u03-pages.json node --experimental-default-type=module --test tests/u03_navigation_accessibility.test.mjs
Detailed source test logs, isolated Chromium metrics and screenshots retained in the U03 evidence package. U03 committed on hoe/master-improvement-integration; next work order is U04, not started. Revert U03 commit if needed while preserving U00-U02.
