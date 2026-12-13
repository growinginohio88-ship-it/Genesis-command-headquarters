# Retail Baron — AAA Polish Pass ("Gilded Toybox")

Goal: twice any competitor — better graphics, VFX, sound, integration, style.
This pass audited all 10 work orders against competitor research, defined one
unified style, and fixed the highest-impact mismatches. Full detail:
`docs/STYLE_BIBLE_GildedToybox_AAA.md`, `docs/research_game_styles.md`,
`docs/audit_consistency.md`.

## Headline audit finding
Two art pipelines didn't match: WO-01–06 smooth un-outlined vertex-colour 3D,
WO-07 outlined toon + textures, WO-08 navy-outline UI. At runtime: three styles.
Fix: shared navy ink + saturation hierarchy + one palette/font system.

## What this pass changed
1. **Outlined hero GLBs** (`outlined_glb/`, 35 files): Baron, all 20 shopper
   variants, cashiers, stockers, rival staff, baskets/bag/phone — inverted-hull
   navy ink shell (`RB_OutlineInk`, back-face material), same rig/clips/morphs.
   Outline doubles character triangles: use at hero distance, drop shell at LOD1.
2. **Shared animation library** (`RB_CHR_AnimationLibrary.glb`): rig + all 16
   clips in one file, so characters can ship clip-free in-engine (biggest
   file-size win; outlined shopper ~786KB with clips embedded).
3. **Product icons v2** (`icons_v2/`, 12 x 1x/2x/3x): redrawn into the WO-08
   icon system — navy outline, framed tile, top-left shine. Now sit beside
   HUD icons without style clash.
4. **Splash v2** (in WO-08 splash folder): final WO-01 logo + Baron portrait +
   tagline replace the stand-in wordmark, portrait 1170x2532 + landscape 2532x1170.
5. **Logo fix:** stacked-logo crown was colliding with "RETAIL"; now centred
   above the wordmark. Regenerated in WO-01.
6. **Master palette** (`RB_MasterPalette.json`) with colour law:
   gold=progress, red=brand/urgency, cyan=tech/info, green=go, magenta=Voltage.
7. **Integration matrix** (`RB_IntegrationMatrix.csv`): every trigger mapped to
   animation + VFX + SFX/music + UI. No orphan assets.
8. **Master manifest** (`RB_MasterManifest.csv`): every deliverable file.
9. **QA:** 277 GLBs parse as glTF 2.0, finite bounds, 35 outlined verified,
   splash/icon dimensions verified, animation library 16 clips.

## Style in one line
Premium toy/clay diorama (realism 2/10), selective navy ink, soft 3-band toon
shading with navy-tinted shadows, gold trim that grows per tier, awning-stripe
player identity vs rival pattern languages, department crest+colour+pattern.

## Remaining AAA roadmap (next passes, in order)
1. Device FPS result (perf test v2) — gates outline-shell + full-detail shipping.
2. UVs + painted atlases for WO-01–06 (currently vertex colour only).
3. LOD1 (~50%, no outline) for WO-01–06 characters/fixtures/products.
4. Engine toon shader + bloom/vignette post per style bible spec; re-render
   WO-07/WO-09 previews over final WO-04 scene; WO-07 origin/envelope reconcile.
5. Font migration: Fredoka surfaces -> Baloo 2 (one display face).
6. Juice pass: squash/stretch, anticipation, fixture idle animation, haptics map.
