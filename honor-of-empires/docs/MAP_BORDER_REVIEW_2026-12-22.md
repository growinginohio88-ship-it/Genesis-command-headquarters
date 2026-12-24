# Map border review, 2026-12-22

All 807 territories were compared with 1136 real towns and cities and with the owners in every historical start.

**Status:** the CEO approved the 28 redraws and the seven US states on 2026-12-22, and both are done on branch `hoe/alpha-1.1-acceptance-fixes`. The map now has 814 territories. The eight spots that need other new territories and the smaller misfits below are still open and need CEO approval.

The map is a plain degree grid: `x = (longitude + 180) * 5`, `y = (90 - latitude) * 5`. The town positions and real borders used here come from general knowledge, so the shares are estimates (about 50 km either way). Take final cut lines from Natural Earth, as `tools/territory_country_repair.py` does.

Most of each listed territory lies in the country it is labelled with, except 2 Salta, 921 Sharjah and 1113 San Jose. The problems are outlines that cross a border.

## Redrawn (28) — done
The table keeps the state before the redraw. Names in it are the old ones.

- `tools/map_border_cuts.py` lists every cut as latitude and longitude, with the new names, city points and towns. `tools/map_border_redraw.py` applies them and works out neighbours, sea links, roads, towns, population and areas again. `tools/map_border_terrain.py` gives New Jersey its ground in the painted terrain. Run on the old map only.
- 81 old territories gained or lost land. 23 more only got extra points on a border they already had. The other 703 outlines are byte for byte the same. No id changed meaning. Population moves with the land; the world total grows only by New Jersey, which was open sea.
- Lines were drawn from general knowledge and checked against the town list, not taken from Natural Earth. Expect errors of about 50 km.
- Renamed, because the old name was a place outside the territory: 52 Santiago (was Puerto Montt), 592 Yerevan (Yeghegnadzor), 611 Vientiane (Phongsaly), 823 Banja Luka (Split), 870 Tete (Sofala), 883 Asunción (Concepcion), 921 Chabahar (Sharjah), 964 Libreville (Luanda), 1217 Pointe-Noire (Niari), 1222 Luanda (Malanje).
- Banja Luka, Sarajevo, Vientiane and Tabriz no longer reach the sea. Accra, Parakou, Luanda, Pointe-Noire, Karachi, Baluchistan, Angkor, Nairobi, Songea and Springbok now do.
- Start owners corrected to match: in 1600 Venice holds Dalmatia, the Ottomans Banja Luka and Spain's Peru Asunción; in 1871 Chile holds its own north. The dated scenarios of 1450, 1760 and 1945 were corrected for the reshaped lands too.

| Territory | Problem | Wrong share | Wrong in | Fix |
|---|---|---|---|---|
| 686 Nice | Nice holds the Italian Riviera | 16% | Savoy in 1600, France in 1871 and 2000 | Give the strip to Turin and Milan. |
| 688 Zurich | Zurich holds Savoy, the French Jura and southern Alsace | 35% | Switzerland in 1600, 1871 and 2000 | Give Savoy to Nice, the rest to Burgundy and Metz. |
| 921 Sharjah | “Sharjah” follows the coast from Iran to India | 69% | Persia in 1600 and 1871, Iran in 2000 | Give the coast to Baluchistan, Karachi and Gujarat. Rename the rest. |
| 611 Phongsaly | Laos holds the coast of central Vietnam | 29% | Khmer in 1200, Lan Xang in 1600, Siam in 1871, Laos in 2000 | Give the coast and the north-west to Hanoi and Saigon. |
| 837 Sukhothai, 843 Khon Kaen | Thailand holds the Lao bank of the Mekong | 33%, 30% | Ayutthaya in 1600, Thailand in 2000 | Give the far bank to Phongsaly. |
| 651 Lagos | Lagos holds the coast of Benin and all of Togo | 43% | Kingdom of Benin in 1200 and 1600, Britain in 1871, Nigeria in 2000 | Give the west to Parakou and Accra. Togo needs a new territory. |
| 823 Split, 825 Sarajevo | Bosnia holds Dalmatia and Slavonia | 42%, 9% | Bosnia in 1200 and 2000, Ottomans in 1871 | Give the coast to Pula and the north to Zagreb. |
| 426 Saint Petersburg | Russia holds Estonia’s north coast | 9% | Novgorod in 1200, Russia in 1600 and 2000 | Give the strip to Tallinn. |
| 415 Tbilisi, 596 Erzurum, 911 Tabriz | Armenia is split between Georgia, Turkey and Iran | 16%, 3%, 2% | Iberia in 200 BC, Kartli in 1600, Georgia in 2000 | Give the marked parts to Yeghegnadzor. |
| 560 Košice | Slovakia holds eastern Moravia | 30% | Hungary in 1200, Slovakia in 2000 | Give the west to Prague. |
| 1204 Shibam | Yemen holds Oman’s south coast | 26% | Saba in 200 BC, Hadhramaut in 1871, Yemen in 2000 | Give the coast to Dhofar. |
| 2 Salta, 26 Santa Fe, 260 Pelotas | Argentina and Brazil hold half of Paraguay and southern Bolivia | 76%, 28%, 27% | Argentina and Brazil in 1871 and 2000 | Give the marked parts to Concepción, Sucre and Santa Cruz. |
| 1128 Bogota | Colombia holds western Venezuela | 23% | Colombia in 1871 and 2000 | Give the marked part to Caracas. |
| 36 Kuala Lumpur | Malaysia holds southern Thailand | 32% | Johor in 1600 and 1871, Malaysia in 2000 | Give the north to Bangkok. |
| 841 Bangkok | Thailand holds Cambodia’s coast | 22% | Ayutthaya in 1600, Siam in 1871, Thailand in 2000 | Give the strip to Angkor. |
| 1142 Pontianak | Indonesia holds Sarawak | 48% | Netherlands in 1871, Indonesia in 2000 | Give the north to Miri. |
| 925 Sittwe | Myanmar holds the Chittagong coast | 28% | Pagan in 1200, Myanmar in 2000 | Give the strip to Chittagong. |
| 866 Nampula | Mozambique holds south-east Tanzania | 28% | Portugal in 1871, Mozambique in 2000 | Give the north to Songea. |
| 870 Sofala | Mozambique holds southern Malawi | 34% | Portugal in 1871, Mozambique in 2000 | Give the marked part to Lilongwe. |
| 964 Luanda | Gabon holds the coast of both Congos and Angola | 23% | Gabon in 2000 | Give the strip to the two Congos and Angola. |
| 395 Muscat | Oman holds the Emirates’ cities | 30% | Oman in 2000 | Give the coast to the United Arab Emirates. |
| 224 Dire Dawa | Ethiopia holds the Somaliland interior | 27% | Ethiopia in 2000 | Give the marked part to Horn of Africa. |
| 241 Kisumu | Kenya holds southern Ethiopia | 26% | Kenya in 2000 | Give the north to Addis Ababa. |
| 236 Kismayo | Somalia holds Kenya’s coast | 28% | Somalia in 2000 | Give the south to Nairobi. |
| 936 Gaborone | Botswana holds south-west Zambia | 22% | Botswana in 2000 | Give the north to Mongu. |
| 383 Maputo, 384 Walvis Bay | Mozambique and Namibia hold pieces of South Africa | 28%, 10% | Mozambique and Namibia in 2000 | Give them to Mthatha and Springbok. |
| 19 Santa Rosa | Argentina holds Santiago | 12% | Argentina in 2000 | Give the west to Antofagasta and Puerto Montt. |
| 1060 New York | New York holds the coast of Connecticut and Rhode Island | 8% | United States in every start that has it | Give the strip to New England. |

## Countries without a territory (8) — merged
By the CEO’s decision of 22 December 2026 no territory is added. Each country is joined whole to one neighbour instead of being split: Rwanda and Burundi to Kigali, Gambia and Guinea-Bissau to Dakar, El Salvador to Tegucigalpa, Belize to Guatemala City, Slovenia to Zagreb, Montenegro and Kosovo to Nis. Panama stays with San Jose, Sierra Leone with Monrovia and Haiti with Santo Domingo. Cut lines: `tools/map_border_cuts_2.py`. The table shows the state before.

| Territory | Problem | Wrong share | Wrong in | Fix |
|---|---|---|---|---|
| 1113 San Jose | Costa Rica runs from El Salvador to Colombia | 75% | Costa Rica in 1871 and 2000 | Give the middle to Managua. Panama and El Salvador need new territories. |
| 846 Santo Domingo | Haiti and the Dominican Republic are one territory | 37% | Haiti in 1871, Dominican Republic in 2000 | Needs a new territory. |
| 652 Monrovia | Liberia holds Sierra Leone | 39% | Liberia in 1871 and 2000 | Needs a new territory. |
| 1120 Campeche, 852 Tegucigalpa | Mexico and Honduras hold Belize | 11%, 15% | Mexico and Honduras in 1871 and 2000 | Needs a new territory. |
| 665 Vienna, 827 Zagreb, 824 Pula | Austria and Croatia hold Slovenia | 12%, 11%, 35% | Austria and Croatia in 2000 | Needs a new territory. |
| 828 Tirana, 826 Skopje | Albania holds Montenegro, North Macedonia holds Kosovo | 22%, 25% | Albania and North Macedonia in 2000 | Needs two new territories. |
| 352 Kigali, 245 Mwanza, 243 Mbeya | Rwanda and Burundi are split between Congo and Tanzania | 12%, 6%, 9% | DR Congo and Tanzania in 2000 | Needs two new territories. |
| 648 Conakry, 657 Kindia | Guinea holds Guinea-Bissau, Gambia and southern Senegal | 41%, 32% | Guinea in 2000 | Give the north to Dakar. Guinea-Bissau and Gambia need new territories. |

Also without a territory: Togo, Equatorial Guinea, Lesotho, Eswatini, Brunei, Singapore, East Timor (not drawn).

## Smaller misfits, around one town — done
The list shows the state before; all of them are back in their own country.

Ushuaia (Argentina, now in Chile), Leticia (Colombia, now in Brazil), Santa Elena (Venezuela, now in Brazil), Obo (Central African Republic, now in DR Congo), Franceville (Gabon, now in Republic of the Congo), Diffa (Niger, now in Nigeria), Loja (Ecuador, now in Peru), Nzérékoré (Guinea, now in Ivory Coast), Najran (Saudi Arabia, now in Yemen), Brownsville (United States, now in Mexico), Pasto (Colombia, now in Ecuador), Biratnagar (Nepal, now in India), Mandera (Kenya, now in Somalia), Kaédi (Mauritania, now in Senegal), Abu Simbel (Egypt, now in Sudan). El Paso and Laredo are also in Mexico.

## United States — done
All 50 states have their own territory. New: 1554 Maine, 1555 New Hampshire, 1556 Vermont, 1557 Connecticut, 1558 Rhode Island, 1559 New Jersey, 1560 Delaware. 1089 New England is now Massachusetts. New Jersey was open sea before. Alaska is five territories, and Puerto Rico and Guam are apart, so the United States of 2000 holds 56.

## Old saves
`migrateTerritories()` gives each new state to whoever holds the land it was cut from and shares out that land's people. A city that still carries an old name takes the new one; a name the player chose stays. A fleet in a port that is now inland puts to sea. Checked with saves made by the previous version in seven eras, each played on for six turns.
