# CT-001 engineering handoff — v0.4
Branch: ct-001-functional-engine. v0.3 remains untouched. This is a functional prototype, not production alpha or the full California journey.

## Run
Open index.html with engine.js and adapter.js in the same directory. For a local server: python3 -m http.server 8080, then open /index.html. No runtime network dependencies. Run node test.cjs and node ui-smoke.cjs from this directory. The California Trail prototype Actions workflow builds the Android debug APK after those tests; it reuses the existing WebView wrapper.

## Evidence
Initial engine test executed in the authoring JS environment: 100/100 scripted seeded runs reached Fort Kearny, 68 event choices exercised, 13 prerequisite failures rejected, serialization/replay matched every turn. A separate explicit terminal failure and delayed kindness effect were exercised. These are automated policy runs, not independent human playtests or balance evidence; all arrivals suggest difficulty tuning needs human evaluation. See test-results.json. Additional defensive validation was committed afterward; CI must verify the final revision. The mock-DOM smoke test and Android packaging workflow are configured but not yet independently verified here. No device, airplane-mode test, performance measurement, APK installation, or CEO visual approval has occurred.

## Implemented
Separate state/command engine and browser adapter; 29 declarative events with skill and state requirements; seeded RNG; transactional cloned state; weather, health, fatigue, wagon and animal condition, capacity, resources, camp, trade, barter, persistent encounter flags, duties, memories, relationships, goals, succession, three save slots, local backups, legacy migration, import/export and archives. Existing v0.3 artwork, layout, map, animations, and synthesized audio are retained. Trade is abstracted around selected route nodes; the shortcut is a limited simulated detour rather than a full branching graph.

## Historical sources and limits
- NPS California National Historic Trail: https://www.nps.gov/places/california-national-historic-trail.htm — Independence departure context and historical trail.
- NPS Alcove Spring: https://www.nps.gov/places/000/alcove-spring.htm — campground near Independence Crossing of the Big Blue River.
- NPS Fort Kearny: https://home.nps.gov/places/000/fort-kearny-state-historical-park.htm — fort established in 1848 near eastern feeder trails.
- NPS Fort Kearny State Recreation Area: https://www.nps.gov/places/fort-kearny-state-recreation-area.htm — Independence-to-Platte corridor.
Existing mileposts are illustrative simulation values, not verified historical distances. Fictional people, incidents, prices, markets and the particular crossing choices are authored abstractions; folklore encounter is optional and labeled. No Indigenous nation-specific encounter has been authored or reviewed. Qualified review and additional geographic research remain required before broader content production.

## Open acceptance items
- Confirm final CI engine and UI test output; install generated APK and exercise on Android, including airplane mode, interrupt/resume and import/export. Browser mock test is not a visual/device test.
- CEO playtest for fun, balance, readable controls and layout. Adjust food, water, repair, weather and event frequency as needed; current automated runs are intentionally conservative and do not establish balanced difficulty.
- More extensive active/group transitions, additional profession actions, independent social story development, ironman, and broader regional simulation remain deferred/partial. Groups are reserved in state; recruitment/merger is not implemented. Route data is declarative but map drawing still assumes baseline nodes. Full route-data extensibility test and new-node UI behavior remain open.
- Content/license review, historical mileage verification and subject-matter review pending. No scope expansion until gate passes.
