# HOE-MAP-BETA-01 — Map borders and geography: handoff

Branch: `map/hoe-map-beta-01-borders-geography` · Baseline: `main` @ `323f3d3905e38d3968048e11cbf0732dfbc4def0` (latest integration commit on 7 Dec 2026; re-checked before the PR)
Scope: map only. Files changed: `web/src/data/map_data.js`, `web/src/data/roads.js` (6 ferry flags), `web/src/data/town_sites.js` (6 sites nudged inside, 1 renamed), `web/src/ui/map_view.js` (borders), `tests/map_integrity_full.test.mjs` (digest re-pinned), plus the new tool, tests and this record. No other beta work touched.

## 1. Sources of truth found

| What | Where |
|---|---|
| Territory geometry, ids, names, adjacency (`adj`), area, label point | `web/src/data/map_data.js` (map v3, 807 territories; its generator `tools/build_map.py` is not in the repository, so the generated file is the source) |
| Projection | equirectangular, `x = (lon+180)*5`, `y = (90-lat)*5` (checked against Natural Earth 1:50m land: IoU 0.97) |
| Static map index, strait (sea) links | `web/src/sim/world.js` (`MAP`) |
| Sea zones, territory-to-zone links | `web/src/data/sea_zones.js` (198 zones, ids frozen) |
| Roads / ferries | `web/src/data/roads.js` (`f` = ferry) |
| Renderer, borders, hit testing | `web/src/ui/map_view.js` |
| Movement | `web/src/sim/orders.js` (`findPath`, `neighbors`), `web/src/sim/sea.js` |
| Saves | territory state by id only (no geometry), so outline changes need no save migration |

## 2. Root causes

1. **Borders.** Each territory drew its own non-shared edges with a dark 3.6px underlay and a 2.1px colour line. Every international border was therefore drawn twice, once per side; the second side's dark underlay painted over the first side's colour, so which nation's colour showed depended on draw order, and the stroke spilled 1.8px into the neighbour and the sea. Same-owner edges were only hidden when the two outlines matched vertex-for-vertex; **161 adjacent pairs did not**, so a tolerance hack (3 map units) paired edges by proximity. That hack also paired coastlines across narrow straits (Messina, Gibraltar, Bonifacio), drawing national borders across water or hiding coasts.
2. **Geometry.** 134 neighbour overlaps (274 > 0.01 unit²), hundreds of hairline gaps and notches, 8 self-intersecting outlines, holes written with the outer ring's winding (canvas filled them: Punta Arenas painted over the Argentine half of Tierra del Fuego), and land drawn across several straits.

## 3. Fixes

**Workstream A (borders).** `nationBorderModel()` walks every unique edge once: same-owner edges never become national borders; each dividing edge is listed once. The view caches one `Path2D` per realm, rebuilt only when known ownership changes (detected by one owner lookup per land per frame, so conquest, annexation, rebellion, peaceful transfer, scenario start, save load and the start preview all refresh with no hook). Each realm's colour band is stroked **inside its own land only** (clipped), then one 0.9px dark line is drawn once along every dividing line and owned coast. No doubling, no bleed into neighbours or sea. Province lines, selection, colours and the neutral-stone fill are unchanged.

**Workstream B (geometry), `tools/map_geometry_repair.py`.** Reads outlines with even-odd semantics, cuts water corridors (1.0–1.3 units) through closed straits, closes the false Suez channel, re-homes stray pieces, then rebuilds the map as one planar partition (all borders noded and snap-rounded to 0.01) so neighbours share exactly the same vertices. The `area` field (a balance input) is deliberately unchanged.

| Repair | Result |
|---|---|
| Gibraltar | Strait opened between Andalusia/Cordoba and Rabat; Spain and Morocco no longer touch |
| Sicily / Messina | Calabria's toe no longer lies on Sicily; 1.27 unit² of it re-homed to Palermo; Sicily is one island |
| Corsica / Sardinia | Bonifacio strait opened |
| Sumatra / Java | Sunda strait opened |
| New Zealand | Cook strait opened |
| Crimea / Taman | Kerch strait opened (never neighbours; visual bridge only) |
| Kunashir / Hokkaido | Russian-held island no longer fused to Hokkaido |
| Suez | Isthmus is land again; **Cairo–Sinai adjacency added** (Egypt reached Jerusalem only by a 30-step land detour; now 2) |
| Galloway | Detached piece of Newcastle (England) inside Scotland moved to Aberdeen |
| Orkney/Caithness | Piece of Aberdeen cut off by the Highlands moved to the Highlands |
| Tierra del Fuego | Double-claimed area resolved (holes written correctly) |
| Slivers | 6 self-intersection slivers dropped, 137 enclosed gaps filled, 233 hairline notches between neighbours closed, 0 overlaps left |
| Labels | 1243 "Gibraltar" → **Albacete**, 1258 "Navarre" → **Valencia**, 1259 "Basque Country" → **Cuenca** (each name pointed at a place the land does not hold; ids unchanged) |

Existing land links across the reopened straits (Spain–Morocco ×2, Sicily–Calabria, Corsica–Sardinia, Sumatra–Java, NZ islands) are kept as strait crossings and their roads are now drawn as ferries, like the existing Alaska, Labrador and Hokkaido–Sakhalin ferries. Whether they should instead need ships is a CEO decision (section 6).

**Workstream C (historical formation).** Scotland is three territories (Highlands, Aberdeen, Argyll); with Galloway returned and Orkney joined to the Highlands it forms with no English land. Italy (12 territories plus Sicily and Sardinia) needs no land across water other than its own islands; Sicily is now visibly separate but still linked to Calabria. No forced formation, claims or restrictions were added.

## 4. Topology report (before → after)

| Check | Before | After |
|---|---|---|
| Territories / ids | 807 | 807, id-set hash identical |
| Invalid (self-intersecting) outlines | 8 | 0 |
| Neighbour overlaps > 0.01 unit² | 274 | 0 |
| Adjacent pairs with no exactly shared border | 161 | 20 (11 strait crossings/ferries, 9 corner contacts) |
| Shared border edges (exact) | 26,510 | 29,851 |
| Lands sharing a border but not adjacent | 0 | 0 |
| Adjacency asymmetric / self / duplicate / unknown id | 0 | 0 |
| Adjacency added / removed | — | +1 (Cairo–Sinai) / 0 |
| `map_data.js` size | 1,099,696 B (315 KB gz) | 1,124,071 B (333 KB gz), +18 KB compressed |

Full machine report: `docs/map/geometry_repair_report.json` (every strait cut, re-homed piece, gap, notch and area delta).

## 5. Evidence

Real game, modern era, dated placement, Android landscape 915×412 @2x, same random seed on both builds: `docs/map/evidence/*.jpg` (before left, after right). Full-resolution PNGs: project files `honor-of-empires/map-beta-01/`. Script: `tests/map/map_beta01_screens_browser.mjs`.

Tests: `tests/map/map_topology_acceptance.test.mjs` (9 checks: id hash, shared-edge integrity, adjacency vs geometry, straits, Sicily/Spain–Africa, Suez routing, stray pieces, ownership-derived border model incl. conquest/breakaway, land vs sea routing). Full suite (87 files) run on baseline and branch: baseline 86/86 files pass; branch failed only `map_integrity_full` (its frozen geometry digest, re-pinned for this approved change) and `satellite_towns` (4 town sites left outside the new borders, moved just inside; Giarre, which now stands on Sicily, renamed Villa San Giovanni at the same index). Both pass after the fix, as do all map and town tests.

## 6. CEO decisions / residual issues

1. **Strait crossings** (asked in the project thread): keep the 6 crossings walkable as ferries (implemented, recommended) or require transport fleets.
2. **Oversized sea zones: resolved in phase 2** (Mark approved new sea zones, see §8).
3. **Label audit: resolved in phase 2** (81 names, see §8). Rome was already in the "Rome" territory; "Apennines" holds Ancona and L'Aquila.
6. **Owner (country) mismatches: resolved in phase 3** (§9).
7. **Capital cities just over the border: resolved in phase 3** (§9).
4. Corner contacts (e.g. Arizona–Colorado) remain adjacency by a single point, as before.
5. `tools/build_town_sites.mjs` places towns with `y = 441 - 4.8*lat`, while the map itself is `y = 450 - 5*lat`, so town sites drift a few units north of their real place in the far north and south. Not changed here.

## 7. QA checklist

Baseline commit: `323f3d3` · Final commit: see PR · Device/viewport: headless Chrome, Android landscape 915×412 @2x, SwiftShader GL · Territory count: 807 / 807 · Structural exceptions: none

| ID | Status | Evidence |
|---|---|---|
| B01 | PASS | Section 1; `geometry_repair_report.json` |
| B02 | PASS | Branched from `main` 323f3d3; diff is map files only |
| B03 | PASS | id-set hash test; no splits/merges |
| A01 | PASS | `nationBorderModel` test; `own-2-*`, `europe-political` |
| A02 | PASS | dividers listed once (test); clipped bands; `own-4-*` |
| A03 | PASS | islands/enclaves outlined by coast edges; Tierra del Fuego holes fixed; `sicily-close` |
| A04 | PASS | neutral Sicily after breakaway `own-3-*`; selection `select-sicily` |
| A05 | PASS | conquest of Sicily and Calabria through the live session, borders redrawn same frame `own-1/2-*` (state change via session commit, not the battle resolver) |
| A06 | PASS | breakaway to neutral `own-3-*`; transfer of Corsica `own-4-*` |
| A07 | PASS (scenario start) / NOT RUN (browser save→load) | border cache keys on ownership, not on an event, so a loaded state is redrawn; no browser save/load run was made |
| G01 | PASS | `gibraltar-*`; Spain–Africa shared-edge test |
| G02 | PASS | Spanish and Moroccan mainland outlines coherent; Majorca and the Azores kept as islands |
| G03 | PASS | `sicily-*`; Sicily single outline, 1.19-unit strait, crossing kept |
| G04 | PASS | phase 2: Z061 and 31 other oversized coastal zones split into named seas (§8) |
| G05 | PASS | 4 pieces re-homed, 6 slivers dropped, Galloway/Orkney test |
| G06 | PASS | sweep log below |
| G07 | PASS | 0 invalid, 0 overlaps, every edge used by ≤2 lands (test) |
| H01 | PASS | Scotland three lands, no English piece, Orkney with Highlands |
| H02 | PASS | Italy contiguous; Sicily distinct, linked by crossing |
| H03 | PASS | Suez, Tierra del Fuego, Kunashir; label issues escalated (decision 3) |
| H04 | PASS | historical and era start test files pass in the full suite |
| H05 | PASS | no formation, claim or conquest rules changed |
| M01 | PASS | adjacency test |
| M02 | PASS | routing test (Suez 30 → 2 steps; Ireland still needs ships) |
| M03 | PASS | all 7 crossings kept and ferried; sea zones untouched |
| M04 | PASS | `TERRITORY_ZONES`, ports and embark rules untouched; sailing route test |
| M05 | PASS | hit testing uses the same outlines; holes now cut correctly |
| M06 | PASS | far/mid/close screenshots; terrain painting clipped to the same outlines |
| M07 | PASS | label points all inside their land (report: none moved); markers unchanged |
| M08 | PASS (starts) / NOT RUN (old saves) | start tests in full suite; no representative save files in the repo to load |
| M09 | PASS | `evidence/frame_benchmark.json`: old code+old data, old code+new data and new code+new data are within run-to-run noise (median of 25 frames; world view 28→22–30 ms). The national-border pass alone is 3–7× cheaper (`evidence/screens_*.json`, e.g. world view 7.4→1.0 ms). Measured in headless Chrome with software GL, not on a phone |
| M10 | PASS | +18 KB compressed; no new assets |
| D01 | PASS | this file, report JSON, evidence, tests |
| D02 | PASS | phase 2 resolved G04; §8 |

### Regional sweep log

| Region | Finding | Changed ids | Land / naval result |
|---|---|---|---|
| Gibraltar / Spain / N. Africa | strait closed by thin land; 3 mislabels | 607, 1243, 1244, 1245, 1258, 1259 | crossing kept as ferry; sea zones unchanged |
| Sicily / mainland Italy | Calabria fused onto Sicily | 1446, 1455 | crossing kept as ferry |
| Corsica / Sardinia | fused | 723, 1458 | crossing kept as ferry |
| Scotland / British Isles / Channel | Galloway in England, Orkney stranded; Z061 oversize | 1459, 1462, 1472 | no adjacency change; Z061 escalated |
| Denmark / Baltic | Øresund and Great Belt open | none | unchanged |
| Bosporus / Dardanelles | open | none | unchanged |
| Greece / Aegean | islands fine | none | unchanged |
| Suez / Red Sea | false channel at Suez; Bab-el-Mandeb open | 1197, 1553 | Cairo–Sinai link added |
| Persian Gulf / Hormuz | open | none | unchanged |
| India / Sri Lanka | Palk Strait open | none | unchanged |
| SE Asia / Malacca | Malacca open; Sunda closed; mislabels | 1155, 1158 | crossing kept as ferry; labels escalated |
| Japan / Korea | Korea, Tsugaru, La Pérouse open; Kunashir fused to Hokkaido; Kanmon closed (historic 1 km strait, left) | 443, 1350 | existing Hokkaido–Sakhalin ferry kept |
| Bering Strait | open | none | unchanged |
| Indonesia / Australia | Torres and Bass open | none | unchanged |
| New Zealand | Cook strait closed | 1384, 1385 | crossing kept as ferry |
| Black Sea / Azov | Kerch closed | 416 | not neighbours before or after |
| Caribbean / Central America | Florida, Yucatán, Mona open; Panama land | none | unchanged |
| Worldwide | overlaps, gaps, notches, slivers | ~806 outlines re-noded | see report |

## 8. Phase 2: named sea zones and territory names (approved by Mark)

Request: "Feel free to create new sea zones to make it nice, realistic, and similar to other major grand strategies. For example, you shouldn't be able to invade Scotland from the English channel. Make sure the territories around the world make sense."

### Sea zones (`tools/sea_zone_repair.py`, report `docs/map/sea_zone_report.json`)

- 32 oversized coastal zones split into 97 named seas: 198 → 263 zones. Each split zone's water (outline minus land) is cut by a Voronoi split around named seeds; the first sea keeps the old id, new seas are Z209–Z273. Every old id still exists, so saves and fleets keep a valid zone without aliases.
- Europe: English Channel, Irish Sea, Celtic Sea, Bay of Biscay, Sea of the Hebrides, Atlantic off Ireland, Northern and Southern North Sea, Skagerrak, Kattegat, German Bight, Southern and Central Baltic, Gulfs of Bothnia and Finland, Alboran, Balearic, Algerian Coast, Ligurian, Sardinian, Tyrrhenian, Adriatic, Ionian, Strait of Sicily, Gulf of Sidra, Aegean, Libyan, Levantine, Western and Eastern Black Sea.
- Elsewhere: Red Sea, Arabian Sea, Bay of Bengal, Andaman, Malacca, South China Sea, Java/Banda/Flores seas, Sea of Japan, Bohai/Yellow/East China seas, Gulf of Mexico, Caribbean, US East Coast, Pacific Northwest, Brazil, Río de la Plata, Chile, West, South-West and East Africa, Mozambique Channel, Australia (full list in the report). 43 existing zones also got names.
- Coasts: a territory joins a new sea only if it touches it (1.5 units) and was on the old zone; no territory gained or lost sea access (the tool aborts if one would).
- Links: seas that touch, plus every route the old graph had (the closest pieces are linked when a split would cut one), plus the Levantine–Aegean passage past Rhodes. Adjacency is judged on water only, so the Balearic Sea no longer opens straight onto the Atlantic; Gibraltar runs Alboran ↔ Portuguese Coast.
- Scotland: the English Channel now borders only the Bay of Biscay, Celtic Sea and Southern North Sea, and touches no Scottish coast. A landing in Scotland from the Channel is a three-sea voyage (Channel → Southern North Sea → Northern North Sea, or round by the Celtic and Irish seas), which a blockade in either sea can stop. Base voyage range is 3 seas (more with tech), so a well-supplied fleet can still make it in one turn, as in other grand strategies; it is no longer a one-sea hop.
- Movement: Europe's seas are now smaller, so a 3-sea voyage covers less water than before. Shipbuilding, Trade Networks, Ocean Navigation, Cartography and the Seafaring people still add +1 each, so range keeps several counters.

### Territory names (`tools/territory_name_audit.py`, `tools/territory_name_repair.py`)

- Audit: every name compared with Natural Earth 1:10m populated places and admin-1 regions (public domain). 81 territories carried a name whose real place lies 8+ units (about 1.6°) outside the outline, often on another landmass. Each now takes the best-known real city inside its own outline (same country first). Ids, borders, owners and capitals are unchanged.
- Examples: Borneo's "Singapore", "Johor Bahru", "Malacca" → Kudat, Sandakan, Miri; the Malay peninsula's Indonesian "Pekanbaru" → Malacca; "Pyrénées-Atlantiques" (French Guiana) → Kourou; Australia's "Launceston" (Sydney, Melbourne, Canberra) → Sydney, "Sydney" (Brisbane) → Brisbane, "Perth"/"Kalgoorlie" → Karratha/Perth, "Katherine"/"Tennant Creek" → Darwin/Katherine; New Zealand's "Chatham Islands"/"Southland" → Invercargill/Christchurch; Congo basin names re-matched (Kisangani, Kananga, Mbuji-Mayi, Kinshasa area); India's "Madurai", "Allahabad", "Goa", "Gwalior" (all in the east) → Visakhapatnam, Cuttack, Chandrapur, Raipur; Alaska's "Juneau"/"Seward" (Bering Sea) → Nunivak/Unalaska; "Kashmir" (Bhutan) → Thimphu.
- Historical formations: Scotland's "Aberdeen" (Edinburgh, Glasgow) → Edinburgh; Italy's "Trento", "Aosta", "Udine" (holding Milan, Turin, Venice) → Milan, Turin, Venice.
- 57 town sites named after the old territory ("Singapore Landing") follow the new name.
- Full table in `tools/territory_name_repair.py`. Remaining audit hits are the same name used elsewhere (Lincoln, Petropavlovsk) or a region's centre point.

### Tests

`tests/map/map_topology_acceptance.test.mjs` now has 13 checks: old zone ids kept, symmetric sea links, coasts and zone index agree, the Channel does not touch Scotland and a Channel–Scotland voyage takes three seas, key passages linked (Gibraltar, Bosporus, Rhodes, Channel–North Sea, Skagerrak–Kattegat, Tyrrhenian–Strait of Sicily, Adriatic–Ionian) and Balearic–Atlantic not linked, and the renamed territories. `map_integrity_full` expects 263 zones. Full suite: 88 of 88 files pass.

## 9. Phase 3: countries and capitals (approved by Mark: "Fix both")

### Countries (`tools/territory_country_repair.py`)

- Every outline was compared with Natural Earth 1:10m admin-0 map units. 41 territories move to the country that holds at least half their land when the tagged country held a third or less, plus Conakry, Lagos, Zurich, Tbilisi, San José and Thimphu (mixed border cases where the tagged country held almost nothing).
- Examples: Kuala Lumpur's province (was Indonesia) → Malaysia; Lagos (was Liberia "Malabo") → Nigeria; Abidjan (was Liberia "Harper") → Ivory Coast; Kinshasa (was Angola) → DR Congo; Montevideo's province (was Brazil "Bagé") → Uruguay, and the old "Montevideo" (Rio Grande do Sul) → Brazil as Santa Maria; Zurich (was France) → Switzerland; Zagreb, Tirana, Skopje (were Bosnia) → Croatia, Albania, North Macedonia; Chisinau → Moldova; Kota Kinabalu → Malaysia; Haiphong → Vietnam.
- 29 of them also take a city of their new country as their name where the old name belonged to the old country.
- The `country` field is a label (art style, culture hints). Starting owners come from the dated crosswalk and roster homelands, which are unchanged, so no nation gains or loses starting land from this pass.

### Capitals (`tools/map_geometry_repair.py` step 4c, `tools/territory_name_repair.py`)

- 27 national capitals lay just over the border from the territory named after them (Tehran, Mexico City, Kuala Lumpur, Nairobi, Bogotá, Canberra, Accra, Tallinn and others). The named territory now takes a wedge of land from its border to the city, widening with distance (`CAPITALS` table). Evidence: `docs/map/evidence/capitals_before_after.jpg` (before left, after right; owner green, holder orange).
- One new land border (Guatemala City–San José) and two lost ones (Abidjan–Lagos, Tuxtla Gutiérrez–Tegucigalpa, with their roads) follow from the wedges; adjacency stays equal to the geometry.
- 26 territories that held a national capital no territory was named after now carry it: London (was Southampton), Paris (Amiens), Madrid (Toledo), Beijing (Chengde), Athens (Tripoli), Brussels (Liege), Taipei, Dakar, Jakarta, Kingston, Georgetown, Paramaribo, Ulaanbaatar, Abuja, Antananarivo, Quito, Suva, Sarajevo, Pyongyang, Brasília, Caracas, Muscat, Khartoum; Russia's "Helsinki" (St Petersburg) → Saint Petersburg and Finland's "Turku" (Helsinki) → Helsinki; Chiapas "San Salvador" → Tuxtla Gutiérrez. Historic names stay where the capital is a twin or later city (Samarkand, Carthage, Kilwa, Jerusalem, Lahore, Auckland, Yangon, Johannesburg).
- Not changed: micro-states and enclaves (Vatican, San Marino, Monaco, Andorra, Liechtenstein, Lesotho, eSwatini) and capitals inside another country's territory with no territory of their own (Gaborone, San Salvador, Freetown, Asunción, Phnom Penh, Vientiane, Yerevan, Juba).

### Rebuild order

`map_geometry_repair.py` (from the baseline map) → `territory_name_repair.py` → `territory_country_repair.py` → `sea_zone_repair.py` (from the baseline zones). Geometry digest re-pinned in `map_integrity_full`. Topology test: 14 checks, including capitals inside their own territory and the country fixes. Full suite: 88 of 88 files pass.
