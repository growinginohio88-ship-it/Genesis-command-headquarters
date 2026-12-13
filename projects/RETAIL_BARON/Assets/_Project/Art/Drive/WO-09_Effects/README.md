# Retail Baron – WO-09 Effects (VFX-01 to VFX-09)

This pack has nine original particle effects. Each one ships with a transparent sprite sheet, a parameter spec any engine can use, a pooled reference runtime, and previews rendered over a store scene. Every one-shot effect finishes in under 1.2 s. All sprites are 64 px cells, and the same spec JSON drives both the preview renders and the reference runtime, so the previews match the spec exactly.

## Contents

| Folder | What it holds |
|---|---|
| `sheets/` | `RB_VFX_<Name>_Sheet.png` per effect (8 columns × 64 px cells, transparent) + matching `.json` frame map (rects, tintable flag, pivot notes). `RB_VFX_Atlas.png/.json` = all 22 sprites in one atlas. |
| `spec/RB_VFX_Spec.json` | Full engine-neutral spec: every emitter's count, life, speed, angle, gravity, drag, size/alpha curves + easing, blend, tint, animation mode, pool sizes. Units and conventions are documented at the top of the file. |
| `previews/` | `RB_VFX_<Name>_Preview.gif` + `.mp4` (390×844, 30 fps) over the store render; `contact/` keyframe strips; the stand-in backdrop PNG. |
| `runtime/` | `rb_vfx.js` – reference runtime with preallocated typed-array pools; `test_runtime.js` + `test_output.txt` (duration, count, pool and allocation checks – all pass). |
| `src/` | Python sources: `sprites.py` (sprite art), `vfxspec.py` (the spec), `sim.py` (simulator/compositor), `backdrop.py` (preview store), `build.py` (rebuilds everything). |

## Effect table

Palette: Baron red #7F1D1D, gold #FACC15, UI navy #0B1120, cyan #38BDF8, plus lighter/darker tints of the same colours.

| ID | Name | Pri | Trigger | Anchor | Dur | Particles (scaling) | Colours | Easing | Blend | Pool |
|---|---|---|---|---|---|---|---|---|---|---|
| VFX-01 | RB_VFX_CoinBurst | P0 | Sale completed | Register of the lane (world) | 1.10 s | 1 flash + **4–14 coins** + 3–8 glints, linear in `sale_norm` 0–1 | Gold #FACC15, pale gold, white | Coins pop with gravity, then home to the HUD cash counter (easeInOutCubic) | coins alpha; flash/glints add | 23 |
| VFX-02 | RB_VFX_ComboFlare | P0 | Each scan that raises the combo | Scanner window (world) | 0.65 s | 1 glow + 1–2 **cyan rings** (size ×1.0→×1.55 with `combo` 1–6) + 6–16 sparks | Cyan #38BDF8, ice blue | Ring easeOutCubic expand; glow easeOutQuad fade | add | 19 |
| VFX-03 | RB_VFX_RestockSparkle | P0 | Restock complete | Front of gondola, top-shelf height | 1.05 s | 5 dust puffs + 7 sparkles | Warm dust, pale gold, white | Puffs drift and fade; sparkles play frames over their life | dust alpha; sparkles add | 12 |
| VFX-04 | RB_VFX_SoldOut | P1 | Stock reaches 0 | Empty shelf slot | 1.00 s | 4 smoke puffs + 1 red "X" | Grey smoke, Baron red X | X easeOutBack pop, hold, fade | alpha | 5 |
| VFX-05 | RB_VFX_WalkoutStorm | P1 | Patience hits 0 (Walkout) | Shopper head, attached (follows walk) | 1.15 s | 1 cloud + halo + 18 rain streaks + 1 lightning flash | Slate cloud, light halo, blue rain, pale yellow bolt | Cloud easeOutQuad pop | alpha; flash add | 22 |
| VFX-06 | RB_VFX_GoalConfetti | P0 | Goal complete | Screen: two cannons above the dock | 1.15 s | 2 × (28 chips + 6 ribbons) = 68 | Gold + blue (#FACC15, #38BDF8, #FEF08A, #0EA5E9) | Fast launch, heavy drag, flutter down | alpha | 68 |
| VFX-07 | RB_VFX_TierUpFireworks | P1 | Store tier up | Screen, upper third | 1.15 s | **3 bursts** staggered, each 1 flash + 26 trails + 26 sparks + 6 twinkles | Gold, cyan, red-gold | Radial even-angle bursts, drag + gravity droop | add | 177 |
| VFX-08 | RB_VFX_RushHour | P1 | Rush hour active (loop) | Screen: vignette full screen, beacon under the top bar | 1.0 s loop | Vignette + 2 rotating beams + spinning alarm light | Red #DC2626 vignette, red/amber beacon | Vignette pulse easeInOutSine | vignette/beacon alpha; beams add | 4 |
| VFX-09 | RB_VFX_BuyoutStamp | P1 | Buyout complete | Centre of the rival storefront card (clipped to card) | 1.15 s | 2 gold sweeps + crown stamp + impact ring + 6 dust + 8 glints | Gold, pale gold, white | Crown easeOutBack slam, impact easeOutCubic | sweeps/impact/glints add; crown/dust alpha | 18 |

The exact numbers for every emitter (life, speed, angle, gravity, drag, size and alpha keyframes) are in `spec/RB_VFX_Spec.json`.

## Acceptance checks

- **Under 1.2 s:** the runtime test triggers every effect and records the last visible frame. Results: 1.03, 0.60, 0.87, 0.97, 1.12, 1.12, 1.13, 1.12 s. VFX-08 is a deliberate loop that stops with a 0.3 s fade.
- **Counts scale:** coin burst gives 8 live particles at `sale_norm` 0 and 22 at 1, which is 4 to 14 coins. Combo flare gives 8 at combo 1 and 19 at combo 6. See `runtime/test_output.txt`.
- **Pooled, no per-frame allocation:** each effect's pool is sized once from `pool_size`. Triggering re-initialises pooled slots. `update()` writes into a preallocated output buffer. Over 10,000 updates, heap change stays at garbage-collector noise level and no buffers get reallocated. Suggested concurrent instances per effect are in `pooling.max_concurrent_instances`. Worst case, if every effect runs at its maximum at once, is 525 particles. When a pool is full, recycle the oldest instance.
- **Readable without obscuring gameplay:**
  - World effects stay within about 60 px of their anchor, so they don't cover neighbouring gondolas.
  - The combo-flare glow is capped so the register stays readable at combo 6.
  - Rush hour only tints the screen edges. The centre of the store stays clear.
  - Confetti and fireworks are brief, celebration-only moments.

## Integration notes

- **Coordinates:** positions are in px at a 390-wide reference; multiply by `screenWidth / 390`. Angles: 0 = right, −90 = up. Positive y and gravity point down. Drag uses `v *= exp(-drag*dt)`.
- **World effects** (01–05) use a world-to-screen anchor from the store camera, or a world-space billboard. **Screen effects** (06–09) use absolute screen offsets with anchor (0, 0). VFX-09 uses the card centre and clips to the card rect.
- **Tinting:** sprites flagged `tintable` are white or grey. Multiply by the tint chosen for each particle. Coins, the cloud, the alarm light and the crown are pre-coloured.
- **VFX-01 homing:** pass the HUD cash counter position as target `hud_cash`. Set `home` to null if coins should just fall and fade.
- **VFX-05:** call `setAnchor()` every frame with the shopper's head position.
- **VFX-08:** trigger it when rush hour starts. It loops every 1.0 s. When rush hour ends, fade alpha to 0 over 0.3 s, then `stop()`.
- **VFX-09:** when the effect ends, swap the storefront card to its Baron-owned crown-flag state (UI-08). The preview shows this.

### SFX pairings (WO-10)

| VFX | Fire with (WO-10 file) |
|---|---|
| VFX-01 Coin burst | `RB_SFX_RegisterDrawer_01` + random `RB_SFX_CoinDrop_A/B/C` |
| VFX-02 Combo flare | `RB_SFX_ScanBeep_Step1`…`Step6` (same index as combo) |
| VFX-03 Restock sparkle | `RB_SFX_RestockThud_01` |
| VFX-04 Sold out | `RB_SFX_UI_Error` (WO-10 has no dedicated sold-out sound) |
| VFX-05 Walkout storm | `RB_SFX_ShopperWalkout_Grumble` |
| VFX-06 Goal confetti | `RB_MUS_Sting_Goal` |
| VFX-07 Tier-up fireworks | `RB_MUS_Sting_TierUp` |
| VFX-08 Rush hour | Crossfade to `RB_MUS_RushHour_Loop` |
| VFX-09 Buyout stamp | `RB_MUS_Sting_Buyout` |

## Notes

- The store in the previews is a stand-in Tier 1 scene drawn for this work order. Re-render the previews over the real scene once WO-04 (environment art) exists. To do that, replace `src/backdrop.py` and its anchors, then run `python3 src/build.py`.
- All sprite art, effects and preview scenes are original and procedurally drawn. No third-party assets are used.
- To rebuild: `python3 src/build.py` (needs numpy, Pillow, ffmpeg). To re-run the runtime tests: `node --expose-gc runtime/test_runtime.js`.
