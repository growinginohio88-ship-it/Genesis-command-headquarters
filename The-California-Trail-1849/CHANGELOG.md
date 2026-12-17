# California Trail changelog
- v0.5.1 (2026-12-16 candidate): ten profession abilities, settlement work/rumors/credit, balance adjustments, seeded choice ordering, 900-run audit, standalone WebP art, content standards and review record.
- v0.5: CT-002 characters/frontier, regional ecology, recruitment, groups, companion goals, version 3 saves.
- v0.4: CT-001 deterministic engine, independent saves, 29 declarative events, route extension, verified debug build.
- v0.3 and earlier: original prototypes preserved.

## v0.5.3 — CT-002 source closeout (2026-12-16)
Named companion arcs now target their own character and require the character to be alive. Clara, Anna and Thomas have initial and delayed follow-up events. Traveler return events require nearby groups and the Miller gift reduces their stock. Local water collection depletes regional supply; NPC foraging affects nearby wildlife; local scarcity adjusts market prices. Normal travel water recovery reduced modestly. Autonomous adult family development respects at least 60 married days and 280 days of pregnancy, with bounded state. Save guards reject duplicate traveler/pregnancy identities and invalid settlement job counts. No new routes, art or UI relocation. Existing event, family and trade controls are reused. Source tests and 900 seeded balance runs passed in an isolated JavaScript runtime using strict assertion equivalents; 0 stalled. Device rendering, physical playtest, specialist historical review and full-campaign balancing remain separate acceptance gates. No Android build authorized; [skip ci] avoids the existing automatic APK workflow. This does not claim production readiness.

# CT-003 — Trail Depth, Weather and Discovery
Started 2026-12-16 from merged CT-002. Scope is a proposed work-package breakdown of approved Master Design v0.2 decisions 06, 09, 17–18, 21, 27–29, 34, 41–43 and 49. Remain within Independence–Fort Kearny until prototype approval. No new routes, post-arrival gameplay, screen relocation or new minigame. No APK build without CEO approval.

## First implementation (v0.6.0)
- Persistent bounded abstract game meters for mud, river level, hygiene, nutrition, exposure, food and water freshness. Daily changes, spoilage, travel delay, river risk and severe-condition illness pressure; routine upkeep stays automatic. Optional camp cleanup costs water and is once per day. These values are not real-world medical, hydrology or historical measurements.
- Six discoverable sites within the existing route, one-time actions cost a day; fictional scenes explicitly labeled and the two historical settings use existing project landmark references. No claims of specific undocumented encounters. Journal retains discovery identity, day and mileage. Scout reports expire after three days; recent reports affect crossing and hot-weather water collection. UI additions are contextual in Camp, Map and Journal; no tab relocation.
- Removed 3929 characters of duplicated obsolete HTML after the first closing document tag. Restored saves without trail detail state get defaults. Source validation rejects invalid meters and duplicate discoveries. New source and mock-DOM tests passed; 900 seeded balance runs, zero stalled. APK workflow remains manual-only.

