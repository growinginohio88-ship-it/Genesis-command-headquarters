# Retail Baron - WO-08 UI Kit (UI-03, 04, 06, 07, 08, 10, 11)

All art is original vector work. Every asset ships as SVG plus PNG at 1x/2x/3x (`out/svg/...` and `out/png/{1x,2x,3x}/...`, same relative paths). Names follow `RB_<CAT>_<Name>_<Variant>`. Reference screen is 390x844 (3x = 1170x2532).

## Contents
| ID | What | Where |
|---|---|---|
| UI-11 (P0) | 9-slice buttons: Gold/Green/Blue/Orange/Purple x Normal/Pressed/Disabled, bottom sheet + grabber, modal card, chips (selected/unselected), progress track + 3 fills, badge, HUD capsule, round button | `kit/`, insets in `out/kit/nine_slice.json`, preview `out/previews/RB_UI_Kit_Preview_2x.png` |
| UI-04 (P0) | 10 HUD/dock icons: Cash, Served, Reputation, Combo, TownMap, Settings, RestockAll, AddShelf, Upgrades, ExpandFloor | `icons/hud/RB_UI_Icon_*` |
| UI-06 (P0) | 6 upgrade icons: HireCashier, HireStocker, CashierTraining, Marketing, PremiumStock, OpenNewFranchise | `icons/upgrades/RB_UI_Upgrade_*` |
| UI-03 | Splash portrait 1170x2532 + landscape 2532x1170, clean + safe-area overlay versions, SVG sources | `out/splash/`, `RB_UI_Splash_SafeArea.json` |
| UI-07 | 4 department crests + 5 tier badges (Bronze, Silver, Gold, Platinum, Imperial Gold) | `badges/` |
| UI-08 | Town map base (top-down street, player store + Voltage, Page & Quill, Bloom & Stem), 3 ownership pins, 12 storefront cards (4 stores x AIRun/BaronOwned/Locked) | `town/`, lot rects + pin anchors in `out/town/RB_UI_TownMap_Lots.json` |
| UI-10 | 5 event banners (GoalComplete, RushHour, DepartmentUnlocked, BuyoutComplete, FranchiseOpened), each as `_EN` (outlined text) and `_Blank` (for localisation) | `banners/`, `RB_UI_Banner_TextSpec.json` |
| Mockups | 4 phone screens at 1170x2532 (gameplay HUD, Upgrades sheet, Goal Complete, Town map + buy-out card) + combined sheet | `out/mockups/` |
| Extras | 8 shared glyphs (crown, padlocks, robot, crown flag, trophy, alarm, storefront), legibility proofs, `manifest.csv` | `icons/glyphs/`, `out/previews/` |

## Icon system
- 128 px grid, 4 px safe margin, 3 px navy (#0B1120) outline on every shape, corner radius 10 for rectangles, round joins and caps.
- Single top-left light: soft white shine shapes, no gradients inside icons, so they stay crisp at 28 px.
- Proof sheets show every icon at 44 px and 28 px on navy and on gold/blue buttons.

## 9-slice usage
`nine_slice.json` lists each source's size and insets (left, top, right, bottom) at 1x, plus 2x/3x values. In Unity, set Sprite Border to the insets for the scale you import. In Godot, use NinePatchRect patch margins. Buttons have an 8 px lip (3 px when pressed). Shift content down 5 px in the pressed state. Labels: Fredoka SemiBold 20, using the colours listed in the JSON.

## Ownership state legend (Town map + cards)
- AIRun: slate frame + robot chip, full colour storefront.
- BaronOwned: gold frame and glow, crown chip, Baron's crown flag on the facade.
- Locked: fog over the storefront, gold padlock in the centre.
Map pins `RB_UI_MapPin_*` anchor at their bottom point (32, 78). The map keeps the lots between y 112 and 744 so they stay clear of the HUD top bar and the dock.

## Banner text spec
Fredoka Bold 30 px at 1x, centred at x 212, baseline y 82, max width 196 (shrink to fit). Fill and stroke colours for each banner are in `RB_UI_Banner_TextSpec.json`. Suggested motion: scale 0.6 to 1.08 to 1.0 (easeOutBack, 0.35 s), hold 1.6 s, fade 0.25 s. Pair each banner with its WO-09 effect and WO-10 sting.

## Stand-ins and rules
- The "RETAIL BARON" wordmark on the splash is a stand-in until the WO-01 logo (UI-01) ships.
- The Baron, the shoppers and the storefront facades follow the WO-01/06/07 descriptions. Swap them for final art when those work orders land.
- The gameplay backdrop in the mockups is the WO-09 store render. It stands in for the WO-04 scene.
- No store names, prices or real-brand trade dress are baked into the shipped assets. Any names and numbers in the mockups are only there to show layout.

## Fonts
Fredoka and Nunito, from Google Fonts under the SIL Open Font License 1.1 (`fonts/OFL.txt`, `fonts/OFL_Nunito.txt`). All text in the SVGs is converted to outlines, so no font is needed at runtime.

## Rebuild
`cd src && python3 build.py` needs Python 3 with cairosvg, fontTools, Pillow and numpy.
