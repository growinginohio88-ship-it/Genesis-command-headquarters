# Map border review, 2026-12-22

All 807 territories were compared with 956 real city positions, fitted to the map region by region, and with the owners in every historical start. The list needs CEO approval before any map shape changes. City positions are approximate (about 0.1°), and the fit is least certain in the far south.

## Redraw: part of the territory belongs to a neighbour (19)
Ids stay the same, so saves are not affected. Neighbours, sea links, roads, towns, population and label points have to be regenerated.

| Territory | Wrong part | Give to |
|---|---|---|
| 686 Nice | Italian Riviera to Tuscany | 1429, 1453 |
| 688 Zurich | Savoy; Mulhouse | 686; 769 |
| 921 Sharjah | Coast from Gwadar to Gujarat (the territory is in Iran; rename) | 1190, 1192, 84, 83 |
| 611 Phongsaly | Coast of central Vietnam | 574, 577 |
| 651 Lagos | Coast of Benin, Togo and Ghana | 785, 973 |
| 823 Split, 825 Sarajevo | Dalmatia, Slavonia | 824, 827 |
| 426 Saint Petersburg | North coast of Estonia | 1381 |
| 415 Tbilisi | Yerevan and western Armenia | 592 |
| 560 Košice | Moravia | 558 |
| 1204 Shibam | South coast of Oman | 394 |
| 138 Shannan | Bhutan | 66 |
| 1113 San Jose | El Salvador and western Nicaragua; Panama needs a new territory | 339, 854 |
| 964 Luanda | Coast of both Congos and northern Angola (the territory is in Gabon; rename) | 1219, 1217, 1222, 1218 |
| 236 Kismayo | Coast of Kenya | 240, 241 |
| 383 Maputo | Natal | 386 |
| 384 Walvis Bay | Coast of the Northern and Western Cape | 392 |
| 925 Sittwe | Coast below Chittagong | Chittagong |
| 1060 New York | Coast of Connecticut and Rhode Island | 1089 |

## Change owner and name: the whole territory is on the wrong side (12)
575 Bose (Vietnam) · 32 Santa Maria (Uruguay) · 58 Rio Branco, 59 Pontes e Lacerda (Bolivia) · 389 Bulawayo, 390 Mahalapye (South Africa) · 868 Songea, 865 Chipata (Mozambique) · 643 Sumbawanga, 642 Lubumbashi (Zambia) · 1220 Tshikapa (Angola) · 1375 Edéa (Equatorial Guinea)

## Needs a new territory (3)
665 Vienna holds Slovenia · 846 Santo Domingo holds Haiti · 352 Kigali holds Rwanda and Burundi

Also without a territory: Montenegro, Kosovo, Panama, El Salvador, Belize, Togo, Sierra Leone, Guinea-Bissau, Gambia, Lesotho, Eswatini, Brunei, Singapore, East Timor.

## United States
The 49 territories of the modern start are 42 states, one shared New England (1089), four Alaskan islands, Puerto Rico and Guam. Without their own territory: Maine, New Hampshire, Vermont, Massachusetts, Rhode Island and Connecticut (in 1089), Delaware (in 1083), New Jersey (not drawn; open sea). All 50 states need seven new territories, 814 in total.

New territories need a save conversion like `migrateTerritories()` for Core Build 0.17, and updates to the tests and texts that state 807.
