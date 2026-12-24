# World generation and dated scenarios

## Real borders (all eras after Ancient)
The default for every later era, and the player begins directly inside the nation's own borders; no homeland is chosen. The world is the one of a single date: 1500 BC, 200 BC, 1200, 1600, 1871, 2000 and 2050. `data/historical_realms.js` lists the territories, capital, rank and overlord of each state, and `data/historical_governments.js` its form of government. A few roster nations belong to another century of the era; they appear only if the player chooses them. Map coverage and nation size are hidden, because the date decides both. Homelands and Random remain under Advanced options.

Ancient keeps the sandbox controls below and the choice of a homeland.

## Independent sandbox controls
- Spread out: approximately 18% of canonical land assigned to AI.
- Half: approximately 50%.
- Full: all land except the reserved player region assigned to AI; the reserved land becomes player-owned on confirmation.
- Single: every starting nation has exactly one territory, including the player. Full single creates one state per canonical province; dense modes can be expensive on Android. Local procedural identities supplement the finite era roster.
- Multiple: player receives up to four connected provinces; AI realms are seeded with two connected provinces wherever possible and expanded toward a mean of four. Isolated or blocked land may create smaller realms.
- Regional: uses era/flagship size weights and connected expansion, not historical boundaries.
- Random vs Homelands: independent seeded placement; 335 explicit editorial geographic anchors cover the full named roster. Coordinates are approximate geographic centers, not guaranteed historical capitals.
- Existing programmatic callers that omit the new controls retain the original world generator. New UI defaults to Half / Multiple / Homelands.

## Dated map (older scenarios)
No longer offered on the New Campaign page; kept for existing saves and callers. A distinct, fixed-coverage scenario: available recorded polity regions at the selected start year mapped onto the frozen province topology. Coverage/size controls are disabled because changing them would destroy the source assignment. Source names replace broad-era names; matching roster entries may supply existing game flavor. Unknown governments, banners, armies and capitals are game approximations. Unassigned provinces remain neutral. Does not claim perfectly accurate history.

| Year | Assigned province centers | Playable source polities |
|---|---:|---:|
| 3300 BC | 0 | 0 (disabled) |
| 1200 BC | 32 | 7 |
| 500 AD | 281 | 36 |
| 1450 AD | 393 | 89 |
| 1760 AD | 521 | 80 |
| 1945 AD | 797 | 62 |

Ancient and Future are outside the source coverage. The Bronze source has one recorded polity at 3300 BC but no canonical province center falls within it. No fabricated date data is substituted.

Source: Cliopatria v0.1.1, Seshat Global History Databank, Bennett et al. (2025), Scientific Data 12, 247, DOI: 10.1038/s41597-025-04516-9. https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.1.1 . CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes: point-in-polygon assignment using canonical map centers; smallest source polygon wins overlaps; no geometry is embedded. Reproducible tool: tools/build_dated_start_crosswalk.py and historical-crosswalk CI. Source uncertainty, coarse provinces, disputed borders and colonial/overlapping entities require historical review.

## Acceptance
144 sandbox combinations (8 eras × 3 coverage × 3 sizes × 2 placement), dated ownership, first-turn smoke, option behavior and browser tests. Physical device performance and long campaigns are separate acceptance gates.
