# Honor of Empires 1.1 — ART-WO-011 through ART-WO-017 Muse Handoff

**Prepared:** 2026-12-02  
**Creative owner:** Muse  
**Independent visual QA:** Grok  
**Integration owner:** ChatGPT  
**CEO / final approval:** Genesis Entertainment CEO  
**Baseline:** Honor of Empires 1.1, current integration branch `honor-of-empires/art-wo-011-integration`

## Mission and boundaries

Complete a verified art audit and produce only the artwork that is demonstrably missing. The game already has a large art library and procedural rendering systems. Do not create duplicate assets, replace approved art without a documented improvement, redesign frozen UI/map systems, or assume a category needs new images merely because a work order exists.

The CEO has conditionally approved submitted work that fits the established game direction. That approval does not automatically approve unseen artwork, unsubmitted batches, or an Art Bible revision. Muse owns creative production and visual review; ChatGPT owns runtime integration and manifests; Grok provides independent QA. No one should modify production code or integrate assets under these art work orders.

## Game context

Honor of Empires is a single-player, turn-based grand strategy game spanning eight eras from Ancient through Future. Core screens include Realm, Military, Research, Diplomacy/Trade, city management, Great People, the world map, and the era-evolving newspaper. The six starting peoples are Woodland, Mountain, Plains, Coastal, Desert, and Arctic.

## Governing visual direction

Follow the established Ancient Historical Realism direction and the actual approved samples already supplied. Preserve the existing historical, cinematic, painterly language:
- Believable historical materials, anatomy, clothing, architecture, equipment and silhouettes.
- Restrained palette: deep navy `#0F1E33`, storm blue `#2E4A6B`, aged gold `#C9A227`, bronze `#8C6A3F`, stone gray `#8A8D91`, parchment `#E8DCC3`, ivory `#F2EAD8`, earth brown `#6B4F2E`, natural green `#4A6741`, subdued red `#8E3B2F`.
- Warm upper-left lighting; detailed cool shadows, never pure black; painted texture rather than photographic noise.
- Premium historical presentation, legible at phone scale. No fantasy, cartoon/mobile-war-game styling, neon, glow, lens flare, anachronisms, text baked into artwork, or unsupported historical claims.

The canonical Art Bible v0.2 source is referenced by prior WO-009 QA but was not found in the current GitHub repository. Do not recreate it from summaries. Use the supplied Art Bible v0.1 and approved samples as working references where available; flag the missing canonical v0.2 file as a documentation dependency.

## Package requirements for every order

Each deliverable package must include:
- `masters/`: original editable/high-quality source masters, unchanged.
- `game/`: individually usable, optimized runtime derivatives in the agreed dimensions and format.
- `previews/`: contact sheet and, where useful, an in-context UI/map preview.
- `manifest.csv`: stable asset ID, filename, category, era, people/culture, dimensions, format, alpha status, source/master relation, intended use, and status.
- `QA_REPORT.md`: pass/fail per asset, exact defects and corrections, unresolved issues, and recommendation.
- `README.md`: order ID, scope, package contents, date/version, and dependencies.

A contact sheet alone is never a delivery. Preserve originals and approved masters. Never overwrite a runtime asset or alter a code contract. The 12 WO-012 illustrations are the only new production batch authorized in this handoff and may proceed within the exact scope and established visual direction. WO-013 through WO-017 begin as audits; any additional production they uncover must be tied to a verified gap and stay within the CEO's fit-to-plan approval.

---

## ART-WO-011 — Government, Diplomacy & Trade UI Assets

**Status:** In progress — engineering icon integration underway; Muse visual review required.  
**Production approach:** Audit and review first. Do not commission a raster icon pack unless a specific gap is demonstrated.

### Current implementation findings
- The game already has a reusable inline SVG icon system and shared icon styling.
- The ChatGPT integration branch adds distinct glyphs for peace, war, denounce, trade, map exchange, intelligence sharing, alliance, gold gifts, and royal marriage.
- Government archetype symbols are mapped across all 18 live government IDs and are wired into government choice rows and nation dossiers.
- Diplomacy/treaty status lines now use matching markers. Automated tests cover every live government ID and the diplomacy glyph registry.
- No new raster assets are needed for these verified UI symbols.

### Muse tasks
1. Review the new symbols in the actual mobile UI and compare stroke weight, contrast, legibility, and visual fit with the existing gold/navy interface.
2. Check all 18 government archetypes for semantic clarity and cultural neutrality; identify only symbols that are confusing or inappropriate.
3. Review relationship/status markers for peace, war, alliance, trade, map exchange, intelligence sharing, royal marriage, and gifts.
4. Return exact glyph key + screenshot + correction proposal for any defect. Do not redraw the complete icon set if only one or two items need adjustment.

### Acceptance
- All live government IDs have a recognizable symbol.
- Diplomacy actions and status markers remain readable at phone scale and do not crowd button labels.
- No emoji-only action remains where the approved SVG glyph is intended.
- Grok visual QA and CEO sign-off; ChatGPT completes integration/build QA.

---

## ART-WO-012 — Event, Newspaper & Notification Artwork

**Status:** In progress — real gap confirmed; event metadata support added on the integration branch.  
**Priority:** P1 art-production item.

### Verified gap
- Runtime contains seven cinematic videos and eight era banners.
- There is no dedicated `src/assets/events/` still-art library.
- The event modal and newspaper lead card currently reuse the current era banner instead of a category-specific illustration.
- The historical event catalog has 44 stable `evt_*` IDs. The integration branch now records event ID, title, subtitle and event stage in Chronicle entries so future artwork can be mapped reliably.

### Muse commission — 12 individual 16:9 illustrations
Create one cohesive illustration for each category:
1. Founding and settlement
2. Exploration and discovery
3. Trade and prosperity
4. Diplomacy and treaty
5. Rebellion and civil unrest
6. Plague and epidemic
7. Natural disaster
8. Siege and battlefield
9. Naval conflict
10. Great wonder completed
11. Religious/cultural milestone
12. Space-age breakthrough

### Visual/technical requirements
- 16:9 composition, 1024×576 or higher master.
- Optimized WebP runtime derivative, initially 768×432 or 640×360 as quality/size allow.
- One strong central narrative read; clear focal point and good crop safety for a newspaper card.
- Era-neutral enough to be reused across multiple relevant events unless the subject requires a specific era.
- No embedded text, UI, borders, labels, watermarks, or fake screenshots.
- Use the same painterly historical realism; the space-age category may use the established future-era visual language without introducing a separate art style.
- Proposed runtime names: `event_founding_settlement.webp`, `event_exploration_discovery.webp`, `event_trade_prosperity.webp`, `event_diplomacy_treaty.webp`, `event_rebellion_unrest.webp`, `event_plague_epidemic.webp`, `event_natural_disaster.webp`, `event_siege_battlefield.webp`, `event_naval_conflict.webp`, `event_great_wonder.webp`, `event_religious_cultural.webp`, `event_space_breakthrough.webp`.
- Destination: `honor-of-empires/web/src/assets/events/`.

### Muse deliverables
12 individual master files, 12 optimized WebP files, contact sheet, category manifest, QA report, and README. ChatGPT owns event-ID/category mapping and newspaper/modal integration after package acceptance. Until then, the current era-banner fallback must remain intact.

---

## ART-WO-013 — Great People, Advisors & Leaders UI

**Status:** Audit required; coordinate with WO-002/003 and the live Great Person data.  
**Production approach:** Audit first; no duplicate portrait batch.

### Existing system
The current runtime tree contains 101 WebP portrait files: 96 generic portraits across six culture groups (16 each) plus five one-off portrait files (desert queen, jarl, khan, pharaoh, samurai). Great People are rendered through the existing portrait resolver with generated variants. There is no separate named/ directory in the current runtime tree. This work order covers supporting UI treatments and actual portrait-coverage gaps only; it does not replace WO-002/003.

### Muse tasks
1. Inspect the Great Person roster, role assignments, portrait resolver, advisor/leader panels, and mobile crop behavior.
2. Identify repeated-looking generated portraits, poor crops, role/culture mismatches, and screens where character identity is unclear.
3. Cross-check all proposed portrait changes against the current WO-002/003 deliveries and the CEO's portrait direction: at least 16 faces for the scholar/religious-leader batch, approximately 80% male, distinct faces, mostly forward-facing with varied angles, and historically grounded references where applicable.
4. Do not create named historical faces unless the game data actually requires named-person art.
5. Recommend only the smallest high-impact missing set, with exact Great Person IDs/roles and current fallback paths.

### Deliverable
Portrait/UI audit matrix with KEEP / OPTIMIZE / REWORK / MISSING decisions, screenshots/contact sheet, exact ID-to-path crosswalk, and any narrowly scoped production proposal. No runtime integration.

---

## ART-WO-014 — Map Army, Fleet & Strategic Markers

**Status:** Audit required; coordinate with Claude/map engineering.  
**Production approach:** Renderer-first audit. No map geometry changes.

### Existing system
The current map renderer uses a dedicated sprite pipeline, shared atlases, eight culture-specific map-art groups, and 256 individual core city/army sprite files across those groups and eight eras (army stacks plus city tiers 1–3), alongside fleet sprites, improvements, strategic markers, ownership rings, selection indicators, and zoom-dependent LOD. Do not assume the older generic 12 army / 6 ship sprite inventory describes the current 1.1 runtime.

### Muse tasks
1. Inspect actual map screenshots at zoomed-out, mid-zoom, and close-zoom levels on a phone-sized viewport.
2. Review every culture/era army stack, fleet silhouette, supply/support sprite, air/orbital marker, city marker, selection ring, and relationship color.
3. Flag art-only defects separately from code/placement/LOD defects. Do not request new artwork for a renderer alignment issue.
4. Check silhouettes and contrast against terrain and political colors; identify any sprite that becomes illegible at actual map scale.
5. Coordinate any proposed changes with Claude before asset creation; do not touch frozen territory geometry, borders, or map coordinate contracts.

### Deliverable
Map sprite audit matrix with exact path, culture, era, zoom level, screenshot, defect severity, and KEEP / OPTIMIZE / REWORK / MISSING recommendation. New art only for verified gaps.

---

## ART-WO-015 — Era Artwork & Loading/Background Scenes

**Status:** Needs audit.  
**Production approach:** Verify actual usage before commissioning.

### Existing system
Eight era banner images and seven cinematic videos are present in the current runtime tree. The game uses era banners in era transitions, event/notification banners, and multiple modal/panel contexts; some cinematics are reserved for specific major events.

### Muse tasks
1. Review all eight era banners and seven cinematics in their actual screens and on mobile.
2. Check historical accuracy, era differentiation, crop safety, compression, video readability, and whether any banner is being stretched or used as a misleading substitute for a category-specific scene.
3. Confirm the menu, nation selection, era transitions, victory/defeat, war declaration, peace treaty, wonder completion, and exodus scenes use the intended assets.
4. Separate missing category-specific event art (WO-012) from genuine missing era art.

### Deliverable
Era/cinematic usage matrix, contact sheet, KEEP / OPTIMIZE / REWORK / MISSING decisions, and only a narrowly scoped proposal for missing or defective assets. No broad re-generation.

---

## ART-WO-016 — UI Frames, Buttons & Decorative Components

**Status:** Audit required.  
**Production approach:** Preserve the frozen UI and its existing CSS/SVG construction.

### Existing system
Much of the interface is rendered with CSS, HTML and inline SVG rather than standalone raster frames. WO-011 extends this same system. Do not create a second decorative UI language.

### Muse tasks
1. Review the main menu, nation selection, Realm, Military, Research, Diplomacy/Trade, Great Person, city, newspaper, modal, and mobile bottom-navigation screens.
2. Inspect borders, panel frames, title treatments, buttons, separators, tabs, badges, and empty/disabled/selected states.
3. Identify only visible inconsistencies or missing ornamental elements; report layout and CSS issues separately from art defects.
4. Ensure proposed decoration does not reduce mobile readability, touch-target size, or available gameplay area.

### Deliverable
UI component audit with screenshots, exact screen/component names, severity, and KEEP / OPTIMIZE / REWORK / MISSING recommendations. Any proposed new component must include an in-context mockup and must not be integrated before approval.

---

## ART-WO-017 — Terrain & Environment Illustrations

**Status:** Needs audit; coordinate with Claude/map engineering.  
**Production approach:** Audit renderer output before creating terrain art.

### Existing system
The map uses procedural terrain rendering, shaded relief, terrain textures/overlays, and culture/era map sprites. Do not duplicate procedural terrain, political borders, shaded relief, or frozen map rendering with a new raster layer.

### Muse tasks
1. Review woodland, mountains, plains, coastlands, desert, and arctic terrain at the actual zoom levels where terrain detail is shown.
2. Review forests, rivers, coastlines, mountain relief, resource deposits, city surroundings, and improvement/building sprites for visual coherence.
3. Distinguish missing art from incorrect map geometry, clipping, sprite placement, or renderer blending. Route technical defects to Claude/ChatGPT.
4. Identify only environment objects that cannot be represented well by the existing procedural renderer or current sprite library.

### Deliverable
Terrain/environment audit with map screenshots, exact zoom level, terrain type, renderer context, and KEEP / OPTIMIZE / REWORK / MISSING recommendation. No terrain texture or map asset production without an approved gap and coordination with map engineering.

---

## Priority and handoff sequence

1. Muse reviews WO-011 glyphs after the integration build is available.
2. Muse begins WO-012's 12 category illustrations; this is the clearest confirmed art gap.
3. Muse audits WO-013 portraits/advisor presentation without duplicating WO-002/003.
4. Muse and Claude coordinate WO-014 map sprite review.
5. Muse audits WO-015 era banners/cinematics.
6. Muse audits WO-016 UI components without redesigning frozen screens.
7. Muse and Claude coordinate WO-017 terrain/environment review.

For WO-013 through WO-017, the first deliverable is an audit, not an art batch. Any new production proposal must cite the exact missing/defective runtime use and receive approval before generation.

## Integration and QA contract

- Muse does not edit code, runtime paths, manifests owned by engineering, or the map.
- Grok independently checks visual consistency, historical plausibility, and technical delivery quality.
- ChatGPT maps accepted assets to runtime IDs/paths, updates resolvers and manifests, preserves fallbacks, runs tests/builds, and records rollback details under WO-018.
- Existing approved art is preserved unless a clearly superior replacement is submitted, reviewed, and approved.
- No package is marked Integrated until runtime mapping, tests, Android packaging, and rollback verification pass.
