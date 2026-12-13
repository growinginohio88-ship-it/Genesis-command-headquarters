# Retail Baron - WO-07 Rival Stores (RIV-B01..B06, RIV-F01..F05)

Two rival storefronts built on the WO-04 fixture grid: **Page & Quill Books** (burnt orange #B45309, warm lamplight, wood, cozy clutter) and **Bloom & Stem Florist** (pink #F472B6, leaf green #166534, daylight, pale stone, greenery).

## Contents

| Path | What |
|---|---|
| `out/glb/pq/`, `out/glb/bs/` | LOD0 GLBs, one per asset |
| `out/glb/*/LOD1/` | LOD1 GLBs (`_LOD1` suffix) |
| `out/glb/scenes/` | Assembled stores; repeated fixtures and stems share one mesh, so engines can instance them |
| `out/textures/` | Spine atlases A/B (1024 px), 256 px palette, both sign faces |
| `out/renders/` | Assembled stores at the game camera: 1170x2532 (3x), 390x844 (1x), detail crop |
| `out/previews/` | Per-asset game-camera view (`_gamecam`) and 3/4 view (`_34`), plus contact sheets |
| `out/RB_RIV_Counts.csv` / `.md` | Counts sheet: tris LOD0/LOD1, ratio, welded verts, materials, textures, bbox, file size |
| `out/data/RB_RIV_BS_BucketFills.json` | Stem instancing spec for every bucket socket |
| `out/data/RB_RIV_PQ_SpineAtlas_UV.json` | Spine atlas cell UV rects |
| `out/data/RB_RIV_GLB_Validation.json` | Khronos glTF-Validator report: 36 files, 0 errors, 0 warnings |
| `src/` | Procedural sources (Python + numpy + Pillow). `python3 build.py` regenerates `out/` |
| `fonts/` | Playfair Display and Pacifico, both SIL OFL (licence files included) |

## Asset list

| ID | Asset | LOD0 / LOD1 tris | Notes |
|---|---|---|---|
| RIV-B01 | RB_RIV_PQ_WallBookcase | 1434 / 634 | 2.0x1.9 m with crown molding; atlas A |
| RIV-B02 | RB_RIV_PQ_DoubleBookcase | 1376 / 640 | Double-sided; `Socket_GenreHeader_Front/Back` for runtime genre text |
| RIV-B03 | RB_RIV_PQ_SpineAtlas_A / _B | texture | 1024 px, 32x4 cells; A = classic leather and gilt, B = bright paperbacks |
| RIV-B04 | RB_RIV_PQ_ReadingNook | 748 / 453 | 2 green velvet armchairs, red rug, brass lamp (point-light extras), side table with teacup |
| RIV-B05 | RB_RIV_PQ_DisplayTable | 530 / 334 | Face-out books plus easel; `Socket_EaselText` |
| RIV-B06 | RB_RIV_PQ_Counter | 408 / 262 | Wooden counter, brass bell, register; `CarvedSign` node "PAGE & QUILL" with quill |
| RIV-F01 | RB_RIV_BS_BucketBench | 794 / 392 | Two tiers, 3 galvanised buckets, `Socket_Stems_1..3` |
| RIV-F02 | RB_RIV_BS_Stem_{Rose,Tulip,Sunflower,Lily,Orchid,Lavender} | 60-101 / 18-44 | About 0.45 m, one material, built for instancing |
| RIV-F03 | RB_RIV_BS_Plant_{Palm,FiddleFig,HangingFern} | 210-244 | Fern pivot is the hanging hook |
| RIV-F04 | RB_RIV_BS_WrapCounter | 594 / 349 | Kraft roll and sheet, ribbon spools, wrapped bouquet, register |
| RIV-F05 | RB_RIV_BS_Sign | 260 / 94 | Painted "Bloom & Stem" board with tulip, on chains |

## Conventions

- Units are metres, +Y is up, the front faces +Z (toward the game camera), and the pivot is at base centre. Exception: the hanging fern pivots at its hook.
- Names follow `RB_<CAT>_<Name>_<Variant>`; sub-nodes keep readable names (Armchair_L, Bucket_2, ...).
- Store space: x 0..11, z 0 = back wall to 13 = front. Slot centres are x 2.05/5.5/8.95 and z 2.4/5.2/8.0. Fixtures stay within 1.5x0.8 m and 1.3 m tall.
- Game camera: eye (5.5, 10.5, 18) looking at (5.5, 0, 7.8), 390x844 portrait, the same camera as WO-04/WO-08.

## Materials (3 or fewer per asset)

`RB_MAT_palette` (256 px swatch texture, nearest sampling), `RB_MAT_foliage` (same palette, double-sided), `RB_MAT_metal` (brass, galvanised), `RB_MAT_glow` (emissive lamp shades, screens, windows), `RB_MAT_spinesA/B` (spine atlases), `RB_MAT_sign_pq/bs` (sign faces).

## Acceptance

- **Reads as its trade in under 1 second:** in the game-camera renders, Page & Quill is warm wood, wall-to-wall book spines, green armchairs and lamplight. Bloom & Stem is a bright stone floor, rows of galvanised buckets full of colour, palms and hanging ferns.
- **No baked genre text:** spine title plates are abstract marks with no letters. Genre headers and easel boards are blank with sockets for runtime text. The only baked text is the two store-name signs, which are store identity.
- **Flowers instanced within budget:** Bloom & Stem places 252 stem instances from 6 shared meshes, about 18.5k tris total (about 73 per stem). That is 6 draw calls with GPU instancing. Instance matrices are in `RB_RIV_BS_BucketFills.json`, and the assembled GLB shares one mesh per stem type.
- Whole stores: Page & Quill is about 23.3k tris and Bloom & Stem about 28.4k tris, both well inside the tier-5 scene budget.

## Notes and deviations

- **LOD1 ratios:** fixtures sit at 0.44-0.64 of LOD0. The small plants and stems go further (0.24-0.62), because at about 60-100 tris a 50% cut would barely save anything, so their LOD1 drops petal, leaf and segment counts harder. Exact ratios are in the counts sheet.
- **Under 300 tris:** the palm, fig, fern and sign are below the 0.3k fixture floor. They are decor props, not grid fixtures, so they were kept lean on purpose.
- **Flower scale in the assembled store:** stems are instanced at 1.5x scale so the blooms read at the top-down camera. The authored meshes stay at about 0.45 m. The scale is baked into the instancing matrices (`instance_scale`).
- **Counter bounding box:** B06 reports 2.68 m tall because it includes the `CarvedSign` node at 1.95 m. The counter itself is 0.98 m. In the assembled store the sign is moved onto the back wall.
- **Stand-ins:** the floor, walls, windows, door mat, sconces and pendants in the assembled scenes are stand-ins until the WO-04 walls kit is final (`Shell_StandIn` node).
- **Lights:** point lights are stored as node extras (`point_light`: offset_m, colour, range_m, k) on the nook lamp, sconces and pendants.
- **Originality:** all designs, signage and marks are original, with no real brands.
