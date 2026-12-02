# ART-WO-018 — Six Parent Culture City Art Integration

**Status:** Routing and road-renderer implementation prepared on branch `art/wo-018-cities-six-parent-cultures-roads`. Runtime WebP payload staging remains a separate integration step.

## Binding culture model

Honor of Empires has exactly six foundational culture groups: Woodland, Mountain, Plains, Coastal, Desert, and Arctic People. Named historical and regional cultures are subcultures/flavour identities and must resolve to one of these six parent groups for normal city architecture. They are not additional parent groups.

The city renderer resolves the owner's `people` field to one of the six art folders. Regional art routing remains available for damaged/ruined city treatment and for non-city sprite types; it does not create additional city parent groups.

## ART-WO-018 payload

- 144 runtime WebPs: 6 parent groups × 8 eras × 3 city sizes.
- 144 1600×1600 RGBA source masters retained outside runtime.
- Runtime destination: `web/src/assets/map_sprites/cultures/<culture>/`.
- Expected filenames: `era_XX_<era>_city_tierN.webp`.
- Manifest supplied by Muse: `manifest.csv`.

The six runtime folders are `woodland`, `mountain`, `plains`, `coastal`, `desert`, and `arctic`. No seventh/eighth culture folder is permitted for city art. Subcultures inherit their parent group.

## Road and railway implementation

- Dirt tracks: The Wheel / Bronze, continuous earth band with wheel ruts, no dashes.
- Stone roads: Engineering / Iron, through Renaissance.
- Paved roads: same road tier and speed, Industrial onward; dark asphalt and yellow centre dashes.
- Railways: tier 3, ballast, rails and ties; no gold/yellow centre line.
- Road rendering scale is capped to prevent roads becoming oversized at high zoom.
- Ferries retain a distinct dotted pale-blue-grey line.

## Protected boundaries

No changes to canonical map geometry, territory IDs, borders, adjacency, save format, or order sequencing. Existing regional art assets are not deleted or rewritten. This work changes normal city-art selection and road presentation only.

## Remaining integration gates

1. Stage all 144 runtime WebPs at the manifest paths.
2. Verify all 144 files exist and are valid alpha WebPs at 512px.
3. Run the map sprite and road rendering regression suite.
4. Inspect all six parent groups across eras and city tiers at tactical zoom, including non-parent named cultures resolving through their `people` parent.
5. Confirm bridge presentation remains legible and ferries remain visually distinct.
