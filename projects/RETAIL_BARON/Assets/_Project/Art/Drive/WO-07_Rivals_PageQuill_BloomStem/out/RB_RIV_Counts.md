# WO-07 rival stores - counts

Tris are triangles; verts are welded GLB vertices (flat-shaded, split by normal/UV).

| id | asset | tris_lod0 | tris_lod1 | lod1_ratio | verts_lod0 | materials | material_names | dim_x_m | dim_y_m | dim_z_m | kb_lod0 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| RIV-B01 | RB_RIV_PQ_WallBookcase | 1434 | 634 | 0.44 | 2868 | 3 | RB_MAT_metal RB_MAT_palette RB_MAT_spinesA | 2.12 | 1.9 | 0.48 | 291.8 |
| RIV-B02 | RB_RIV_PQ_DoubleBookcase | 1376 | 640 | 0.47 | 2752 | 3 | RB_MAT_metal RB_MAT_palette RB_MAT_spinesB | 1.54 | 1.36 | 0.84 | 198.2 |
| RIV-B03 | RB_RIV_PQ_SpineAtlas_A/B | 0 | 0 |  | 0 | 0 | spinesA spinesB |  |  |  | 288.2 |
| RIV-B04 | RB_RIV_PQ_ReadingNook | 748 | 453 | 0.61 | 1398 | 3 | RB_MAT_glow RB_MAT_metal RB_MAT_palette | 2.39 | 1.62 | 1.5 | 56.2 |
| RIV-B05 | RB_RIV_PQ_DisplayTable | 530 | 334 | 0.63 | 1060 | 2 | RB_MAT_metal RB_MAT_palette | 2.11 | 1.12 | 0.8 | 41.0 |
| RIV-B06 | RB_RIV_PQ_Counter | 408 | 262 | 0.64 | 794 | 3 | RB_MAT_metal RB_MAT_palette RB_MAT_sign_pq | 2.0 | 2.68 | 0.93 | 115.2 |
| RIV-F01 | RB_RIV_BS_BucketBench | 794 | 392 | 0.49 | 1564 | 2 | RB_MAT_metal RB_MAT_palette | 1.5 | 0.83 | 0.76 | 61.8 |
| RIV-F03 | RB_RIV_BS_Plant_Palm | 244 | 75 | 0.31 | 504 | 2 | RB_MAT_foliage RB_MAT_palette | 1.41 | 1.72 | 1.47 | 20.8 |
| RIV-F03 | RB_RIV_BS_Plant_FiddleFig | 210 | 85 | 0.4 | 438 | 2 | RB_MAT_foliage RB_MAT_palette | 0.75 | 1.63 | 0.52 | 18.6 |
| RIV-F03 | RB_RIV_BS_Plant_HangingFern | 238 | 102 | 0.43 | 494 | 3 | RB_MAT_foliage RB_MAT_metal RB_MAT_palette | 1.06 | 0.94 | 1.1 | 21.4 |
| RIV-F04 | RB_RIV_BS_WrapCounter | 594 | 349 | 0.59 | 1188 | 3 | RB_MAT_glow RB_MAT_metal RB_MAT_palette | 1.8 | 1.22 | 0.76 | 45.1 |
| RIV-F05 | RB_RIV_BS_Sign | 260 | 94 | 0.36 | 472 | 3 | RB_MAT_foliage RB_MAT_palette RB_MAT_sign_bs | 1.9 | 1.0 | 0.18 | 106.0 |
| RIV-F02 | RB_RIV_BS_Stem_Rose | 62 | 24 | 0.39 | 118 | 1 | RB_MAT_foliage | 0.1 | 0.44 | 0.08 | 6.8 |
| RIV-F02 | RB_RIV_BS_Stem_Tulip | 60 | 20 | 0.33 | 134 | 1 | RB_MAT_foliage | 0.11 | 0.42 | 0.06 | 7.3 |
| RIV-F02 | RB_RIV_BS_Stem_Sunflower | 82 | 44 | 0.54 | 158 | 1 | RB_MAT_foliage | 0.16 | 0.47 | 0.09 | 8.2 |
| RIV-F02 | RB_RIV_BS_Stem_Lily | 74 | 18 | 0.24 | 156 | 1 | RB_MAT_foliage | 0.14 | 0.44 | 0.14 | 8.1 |
| RIV-F02 | RB_RIV_BS_Stem_Orchid | 68 | 42 | 0.62 | 140 | 1 | RB_MAT_foliage | 0.28 | 0.48 | 0.06 | 7.5 |
| RIV-F02 | RB_RIV_BS_Stem_Lavender | 101 | 38 | 0.38 | 201 | 1 | RB_MAT_foliage | 0.05 | 0.45 | 0.02 | 9.6 |

## Assembled stores (game camera)

| scene | rendered_tris | unique_meshes | mesh_nodes | draw_calls_uninstanced | materials | point_lights | kb |
|---|---|---|---|---|---|---|---|
| RB_RIV_PQ_Store_Assembled | 23288 | 19 | 38 | 84 | 6 | 10 | 978.2 |
| RB_RIV_BS_Store_Assembled | 28375 | 42 | 294 | 337 | 5 | 0 | 821.6 |

Bloom & Stem stem instancing: 252 instances of 6 shared stem meshes = 18487 tris (6 draw calls with GPU instancing; ~73 tris per stem).
