# Town names: GeoNames (CC BY 4.0)

The satellite town sites in `town_sites.js` are named after real towns, using data from
[GeoNames](https://www.geonames.org) (`cities1000`), licensed under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
The data was read through the `geonamescache` package.

What was changed: the towns were projected onto the game map, and each one was moved onto the nearest
road path in its territory. At most four were kept per territory. Sites with no recorded town nearby were
given descriptive names instead. Regenerate the file with `honor-of-empires/tools/build_town_sites.mjs`.
