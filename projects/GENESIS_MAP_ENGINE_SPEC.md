# Genesis Map Engine — Initial Technical Specification

**Project:** Honor of Empires
**Priority:** First engineering workstream
**Target:** Android phones/tablets first; desktop secondary
**Budget:** $0/month
**Status:** Proposed architecture; implementation decisions require prototype measurements

## Mission
Create a reusable, deterministic map build pipeline that converts canonical geographic source data into optimized, versioned game-rendering assets. The engine must separate canonical geography and simulation identity from rendering representation.

## Non-negotiable invariants
- Preserve the 900 canonical territory IDs exactly (1–900).
- Preserve the current authoritative GIS coordinate transform: x = 900 + 5·longitude; y = 434 − 5·latitude, unless a separately reviewed migration proves a change is necessary.
- Never edit or simplify canonical source geometry in place.
- Derived data must retain stable territory IDs and provenance back to source features.
- Keep rendering, selection, ownership/simulation and save-state data separate.
- The existing v0.840 SVG build remains an immutable fallback during development.
- No paid services, APIs, libraries or hosted processing dependencies.

## Proposed pipeline
1. **Source ingest:** load original territory geometry and metadata; validate IDs, coordinate reference system, bounds, geometry validity and source checksums.
2. **Topology build:** identify shared boundaries; construct a canonical edge table and territory-to-edge references; record adjacency with measured shared-edge lengths rather than placeholder values.
3. **Geometry preparation:** normalize geometry for rendering without changing canonical source; detect slivers, invalid rings, seam-crossing geometries and outliers.
4. **Level of detail:** generate multiple derived geometry resolutions with documented tolerances and topology-aware simplification. Adjacent territories must share the same simplified edge to prevent cracks.
5. **Render asset export:** emit compact versioned assets for the candidate renderer, including territory ID mapping, geometry, edge data, spatial index and metadata.
6. **Validation:** compare source and derived geometry; verify every territory is present exactly once; check bounds, adjacency, area/edge deviations, seam behavior and deterministic output.
7. **Runtime integration:** consume generated assets through a renderer adapter, leaving game simulation and save IDs unchanged.

## Renderer evaluation
Do not choose Canvas 2D or WebGL by preference. Build a small representative benchmark using the same generated data and compare both against the current SVG baseline on target Android hardware. Record cold load, first interaction, pan/zoom frame time, memory, hit-test latency, visual fidelity and device compatibility. Choose the simplest renderer that meets measured acceptance thresholds.

## Selection and wrapping
- Selection must resolve to one canonical territory ID independent of visual layer copies.
- Use a spatial index or tested ID-picking technique; renderer copies must not create duplicate selectable territories.
- World wrapping must preserve hit-testing and selection highlights across the ±180° seam.
- Explicitly test Chukchi Autonomous Okrug and Alaska bounding-box cases.

## First prototype scope
Use a geographically varied sample of 20–30 territories, including ordinary adjacent polygons, islands, high-vertex polygons, a seam-crossing territory and high-latitude geometry. Produce one low- and one high-detail output, shared-edge topology, an ID picking test and a validation report. Do not modify the game build.

## Acceptance criteria for prototype
- Every sample territory maps to exactly one unchanged canonical ID.
- Shared borders are represented consistently and do not crack after simplification.
- Deterministic output: identical source and configuration produce identical assets/checksums.
- Selection returns the correct canonical ID, including at the wrap seam.
- Geometry deviation and topology changes are measured and reported.
- Android benchmark results are reproducible and include device/browser/WebView details.
- Generator can rebuild assets from source with documented commands and no paid dependencies.

## Required source inputs
- Authoritative 900-territory source geometry (prefer original GeoPackage if available).
- Metadata and stable-ID mapping.
- Existing generator/build scripts and GIS master README.
- v0.840 HTML only as a reference/fallback, not as the source of truth if original GIS data exists.
- Save-state schema and runtime map interface before integration.

## Required deliverables
1. Source inventory and provenance report.
2. Generator architecture and dependency list.
3. Small working prototype and sample outputs.
4. Automated validation tests and results.
5. Android benchmark comparison against SVG baseline.
6. Risks, unresolved assumptions and rollback/integration plan.

## Change control
All implementation occurs on a dedicated feature branch. No direct edits to the existing baseline, canonical source geometry, save schema or production deployment. Every proposed change includes tests, measured evidence and rollback instructions. The owner approves integration and release.