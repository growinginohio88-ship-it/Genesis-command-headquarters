# Honor of Empires — Map Architecture Audit, Phase 1
**Independent engineering review:** Claude  
**Prepared:** November 17, 2026  
**Scope:** Static analysis of uploaded v0.840 Political Province Map build  
**Status:** External audit received; findings not independently reproduced by ChatGPT yet.

## Scope and limitations
Claude reports reviewing a single 42 MB HTML build statically. It did not run the build in a browser, profile it, or modify code. Findings are labeled Verified (read from code or measured in data) or Inferred (requires runtime profiling). This document preserves the supplied audit; it does not convert Claude's findings into independently verified facts.

## Core conclusion
Claude reports the canonical identity layer is internally consistent: 900 unique territory IDs from 1–900; four province identifiers and topology IDs agree; each path key maps to one topology record. Coordinate transform reported as Plate Carrée: x = 900 + 5·lon; y = 434 − 5·lat, on an 1800-wide canvas. The audit recommends preserving IDs and coordinate invariants while investigating rendering, interaction and layer ownership.

## Findings ranked by Claude
1. **SVG DOM used as game renderer.** Reported 900 province paths, 623,021 vertices, 12.2 MB path text, plus runtime geometry copies for terrain, relief clipping and east-west wrap. First-zoom stalls are an inference pending profiling.
2. **Camera uses whole-SVG CSS transform.** Reported frozen viewBox, scale up to ~21×, will-change: transform, and province strokes that scale with zoom; code disables strokes below a view-width threshold. Blur at deep zoom is an inference pending DevTools confirmation.
3. **Zoom-level inline style mutation overrides border styling.** Reported global inline !important mutations across 900 paths; contradictory border rule sets; nested national outline layer; missing #hoe-country-border-layer; built landform layer with no observed visibility activation; and a mismatch between v0.840 header claims and observed fill logic. On-screen behavior still needs runtime confirmation.
4. **East-west wrap is visual only.** Reported wrap copies ignore pointer events, selection highlight is not wrapped, copies are lazy-created on first pointerdown. A Chukchi path spans x=0..1800; bbox-based logic may fail around the seam. This is a high-priority interaction test.
5. **Geometry is not render-ready.** Reported shared vertices, duplicated internal borders, sliver rings, mixed winding, placeholder shared lengths, and a small number of adjacency/topology mismatches. These are derived-data concerns; canonical source geometry should not be altered without validation.
6. **Input handling gaps.** Reported no wheel/trackpad zoom handler, restricted zoom-out, vertical clamp mismatch, and per-frame layout reads in hit-testing.
7. **No single owner of map state.** Reported 143 script blocks, 138 style blocks, 33 MutationObserver references, multiple body observers, many code paths touching province styles, multiple DOCTYPE/head fragments, and historical version stamps. The degree of runtime conflict remains to be measured.

## $0-budget direction proposed by Claude
- Build a derived render dataset while keeping canonical IDs/GIS data unchanged.
- Generate shared-edge border topology.
- Precompute simplified level-of-detail geometry.
- Evaluate a color-ID picking buffer for hit-testing.
- Choose Canvas 2D vs WebGL only after profiling.
- Use static hosting where suitable.

## Required evidence for Phase 2
1. Repository contents, build scripts and source assets.
2. Original territories_900 GeoPackage and generator scripts.
3. Companion audit files referenced by the build header.
4. Chrome Performance recording of pan and zoom on target device, plus evidence of border/overlay/selection failures.
5. Explicit target platform scope: Android app/WebView, desktop browser, or both.
6. Save-state schema, given reported localStorage usage.

## ChatGPT coordination notes / next steps
- Treat all figures above as Claude-reported until independently reproduced.
- Preserve v0.840 and canonical 900 territory IDs as immutable audit inputs.
- Obtain the generator and original geometry before proposing geometry edits.
- Reproduce critical interaction failures with a controlled browser test harness.
- Measure cold load, first zoom, pan/zoom frame time, memory and hit-test latency on target hardware.
- Produce a dependency map of map state, rendering layers, input handlers and observers.
- Compare a derived Canvas/WebGL renderer against the existing SVG renderer only after establishing baseline measurements.
- Do not change production source, save schema, territory IDs or GIS transform during Phase 1.
- Keep all code changes on a review branch with tests and rollback instructions.

## Open questions for owner
No owner decision is required to continue source inventory and static/runtime testing. Platform priority and permission to use a separate private source repository can be resolved when needed. No paid tools or services are authorized.