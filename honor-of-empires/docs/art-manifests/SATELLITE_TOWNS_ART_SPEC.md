# Satellite road towns: art request

Up to four satellite towns can sit along the roads in each territory (`sim/towns.js`, `data/town_sites.js`).
For now the map draws them as plain markers, so they need art.

## Levels: three sprites
| Level | Name    | Look                                                                    |
|-------|---------|-------------------------------------------------------------------------|
| 1     | Village | A handful of houses and a field strip beside the road                   |
| 2     | Town    | A market cluster, a few larger buildings and a low wall or fence        |
| 3     | City    | A dense walled core with a landmark roof (temple, church, hall or tower) |

## Era bands: one set of three sprites per band
The towns should look like their age, the same way the cities do. That needs 5 bands × 3 levels = **15 base sprites**.
| Band | Eras |
|------|------|
| Ancient | Ancient, Bronze |
| Classical–Medieval | Iron, Medieval |
| Early modern | Renaissance |
| Industrial | Industrial |
| Modern / Future | Modern, Future |

## Focus: seven badges, not more sprites
The focus is shown by a small badge drawn on the base sprite. It is not a separate sprite set, which would need 105 sprites.
That is **7 badges**, ideally one style that fits every era:

- Farming 🌾
- Mining & timber ⛏
- Trade ⚖
- Learning 📜
- Faith & culture ⛪
- Military ⚔
- Port ⚓

The Port badge sits on a town by the water, so a small quay detail on Port towns is optional.

## Sizes and format
- Draw on a transparent background, about 96×96 px at source size. The map scales sprites with zoom: about 14–40 px on screen.
- Match the city sprites' viewing angle and palette, so a town reads as smaller and humbler than its own city.
- Optional extras:
  - a burned or ruined overlay, shown after a raid knocks a village away;
  - an under-construction frame for a village being founded.

Total: 15 base sprites + 7 badges (+ 2 optional overlays).
