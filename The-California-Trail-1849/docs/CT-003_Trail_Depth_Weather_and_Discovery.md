# CT-003 — Trail Depth, Weather and Discovery
Started 2026-12-16 from merged CT-002. Scope is a proposed work-package breakdown of approved Master Design v0.2 decisions 06, 09, 17–18, 21, 27–29, 34, 41–43 and 49. Remain within Independence–Fort Kearny until prototype approval. No new routes, post-arrival gameplay, screen relocation or new minigame. No APK build without CEO approval.

## First implementation (v0.6.0)
- Persistent bounded abstract game meters for mud, river level, hygiene, nutrition, exposure, food and water freshness. Daily changes, spoilage, travel delay, river risk and severe-condition illness pressure; routine upkeep stays automatic. Optional camp cleanup costs water and is once per day. These values are not real-world medical, hydrology or historical measurements.
- Six discoverable sites within the existing route, one-time actions cost a day; fictional scenes explicitly labeled and the two historical settings use existing project landmark references. No claims of specific undocumented encounters. Journal retains discovery identity, day and mileage. Scout reports expire after three days; recent reports affect crossing and hot-weather water collection. UI additions are contextual in Camp, Map and Journal; no tab relocation.
- Removed 3929 characters of duplicated obsolete HTML after the first closing document tag. Restored saves without trail detail state get defaults. Source validation rejects invalid meters and duplicate discoveries. New source and mock-DOM tests passed; 900 seeded balance runs, zero stalled. APK workflow remains manual-only.

## Remaining CT-003 work
- Broader period-grounded illness, injury, contagion, hygiene and inventory durability/quality interactions; avoid unnecessary repetitive tasks. Specialized historical review before production.
- Add regional seasonal weather patterns and hazard encounters, map/rumor reliability, further discoveries and branching content. Keep geography within current slice; no fictional history represented as fact.
- Add independently adjustable difficulty and improve meaningful challenge without forcing arbitrary deaths. Test with human players; current managed audits are not an engagement gate.
- Expand automated tests for varied conditions, UI and long saves. Device/CEO visual acceptance and historical specialist review remain separate gates. Future release route expansion stays deferred until slice approval.
