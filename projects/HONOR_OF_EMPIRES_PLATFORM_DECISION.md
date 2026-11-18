# Honor of Empires — Platform Decision

**Decision:** Android phones and tablets are the primary target. Desktop support is secondary.
**Date recorded:** November 17, 2026
**Authority:** Owner decision

## Engineering implications
- Optimize first for Android touch interaction, memory limits, thermal behavior, startup time and sustained frame rate.
- Treat desktop browser support as a compatibility target, not the design baseline.
- Profile on representative Android hardware and the actual intended WebView/container before selecting Canvas 2D or WebGL.
- Test pinch zoom, one-finger pan, selection accuracy, horizontal world wrap, scrolling, orientation changes and background/resume behavior.
- Preserve canonical 900 territory IDs, GIS coordinate transform and save compatibility while evaluating rendering changes.
- Keep the $0/month constraint; prefer build-time preprocessing and free/open-source tooling.
- Do not assume a browser performance result proves Android app performance.

## Release gates
- Android cold-start and memory measurements recorded.
- Pan/zoom remains responsive on target hardware.
- Province selection and highlights remain aligned at all zoom levels and across the date-line wrap.
- No map gaps, duplicate borders, ghost selections or ownership mismatches in regression tests.
- Save/load compatibility verified.
- Desktop compatibility checked after Android acceptance criteria pass.