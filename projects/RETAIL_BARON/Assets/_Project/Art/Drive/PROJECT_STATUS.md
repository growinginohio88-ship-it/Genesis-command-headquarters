# Retail Baron — project status (2026-12-08)

| WO | Scope | Status |
|---|---|---|
| WO-01 | Foundation, Baron & brand | Done, v2 detailed/smooth |
| WO-02 | Shopper kit & props | Done, v2 |
| WO-03 | Staff, rival outfits & animation (16 clips) | Done, v2 |
| WO-04 | Player store environment ENV-01–12 | Done, Option D full detail |
| WO-05 | Products & icons PRD-01–12, UI-05 | Done, Option D |
| WO-06 | Voltage Electronics RIV-E01–E09 | Done |
| WO-07 | Page & Quill + Bloom & Stem RIV-B01–B06, RIV-F01–F05 | Done (uploaded package, validated: 36 GLBs parse clean, LOD0+LOD1, spine atlases 1024px) |
| WO-08 | UI kit/HUD/Town map UI-03,04,06,07,08,10,11 | Done (uploaded package, validated: 86 SVG + 258 PNG, manifest 89 rows, mockups 1170x2532) |
| WO-09 | Effects VFX-01–09 | Done (uploaded package, validated: 9 sprite sheets + spec, runtime tests re-run ALL PASS) |
| WO-10 | Audio & music SFX-01–06, MUS-01–04 | Done (uploaded Part 1 game-ready + Part 2 FLAC masters, validated: 35 sounds x OGG/M4A/FLAC, 48kHz, loudness/loop reports) |

**All 10 work orders complete.** AAA polish pass done: Gilded Toybox style bible, 35 outlined hero GLBs, product icons v2, splash v2, logo fix, master palette/manifest, integration matrix (see POLISH_AAA/).

## Open items
- Device perf test v2 FPS result (20 shoppers, 30s) — decides whether full v2
  detail ships as-is or needs baking/LOD1 on products/decor. Tier 5 rush scene
  measured ~221k tris vs 170–190k raised estimate.
- Stand-in swaps now that earlier work orders exist:
  - WO-08 splash wordmark is a stand-in for the WO-01 logo; WO-08 mockup backdrop
    stands in for the WO-04 scene; storefront facades follow WO-06/07 descriptions.
  - WO-07 assembled-scene shell (floor/walls/windows) is a stand-in for the WO-04 kit.
  - WO-09 previews use a stand-in store backdrop; re-render over WO-04 scene if wanted.
- Engine choice still open; deliveries are engine-agnostic GLB + source.
  Known pipeline gap: no UVs emitted (TV screen textures, spine atlases and sign
  faces are supplied for engine-side material assignment; WO-07 GLBs carry their
  own textured materials).
- LODs: WO-07 ships LOD1; WO-01–06 do not (Option D). Generate if device test misses.
