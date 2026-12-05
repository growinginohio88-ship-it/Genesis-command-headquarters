# Honor of Empires — GIS Geography Master v1

This GeoPackage is the authoritative editable geography workspace for the campaign map. It is designed to open directly in QGIS or another OGC GeoPackage-capable GIS. No plugin is required.

## Layers
- `territories_900` — the 900 stable game territories. Geometry and IDs are preserved in the game's native map coordinate system.
- `land_10m` — Natural Earth 1:10m land polygons.
- `rivers_10m` — Natural Earth 1:10m river centerlines.
- `lakes_10m` — Natural Earth 1:10m lake polygons. One invalid reservoir source geometry was repaired.
- `elevation_points_10m` — named geographic elevation features (mountains, peaks, etc.).

## Shared coordinate system
All GeoPackage layers use the custom engineering CRS `Honor of Empires SVG Map Coordinates`.

The game map is equirectangular / Plate Carrée with: `x = 900 + 5 * longitude`; `y = 434 - 5 * latitude`. Its SVG viewBox is `0 27.5 1800 706`, covering longitude -180..180 and latitude -59.9..81.3.

The relief raster is a direct crop of the Natural Earth II shaded-relief GeoTIFF to that exact geographic extent, not an independently stretched screenshot. It is stored separately as a 4x-resolution JPEG asset.

## Critical rules
Do not independently reproject, scale, offset, or warp the river, lake, relief, coast, or territory layers. They must all use this single transform. Any territory consolidation must update stable IDs and all gameplay references.