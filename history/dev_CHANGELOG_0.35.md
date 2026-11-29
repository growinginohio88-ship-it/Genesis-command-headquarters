# Honor of Empires Core Build 0.35 — Historical Start Corrections

## Fixed
- Bounded player homeland choices to a progressive local radius around the selected nation anchor; no global-distance fallback.
- Expanded the player's AI-exclusion homeland zone and prevented fallback AI seeds from entering it.
- Corrected anchor false matches for Hyksos, Chukchi-Bering Sea Folk, and Hanseatic League; fixed the Iberia/Paleo-Siberian substring collision.
- Used wrapped longitude-aware distance for homeland and AI capital selection.

## Nation identity
- Preserved nation ID, roster ID, flag description, unique-unit metadata, and government identity on player and AI civilizations.
- Converted roster hex colors using the complete RGB value.
- Applied supported government mappings and recognized faith/ideology IDs.

## Tests
- Historical start smoke test covers all 225 later-era roster entries and asserts every available player homeland choice is within 35 degrees of its anchor.
- Verified representative Canada, United States, Japan, and Russia starts and player color/ideology/government/roster metadata.
- `node tools/verify_build.mjs` passed all included checks.

## Still planned
- Exact date-based nation availability and historical borders.
- Unique units as actual recruitable unit types with implemented effects.
- Android WebView visual QA and longer gameplay balancing.
