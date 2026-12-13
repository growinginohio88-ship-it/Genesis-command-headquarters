# Retail Baron — "Gilded Toybox" Style Bible (AAA bar)

**Ambition:** twice any competitor. Not "good for a mobile tycoon" — the reference
other tycoon games get compared to. Every asset must pass: *would this look at home
in a Supercell/Playrix/Two Point hero screenshot, and is it unmistakably Retail Baron?*

## Positioning (from competitor research)
- Realism **2/10**: premium toy/clay diorama. More modelled than idle low-poly
  (Idle Supermarket/My Perfect Hotel read "generic asset-store"), less painterly
  than Hay Day/Township, less grotesque than Two Point. No photorealism anywhere.
- The differentiator no competitor has: **gold trim literally grows per tier** —
  the store gilds itself as you succeed. Plus awning-stripe player identity vs
  rival pattern languages (Voltage LED lines, Page & Quill book spines,
  Bloom & Stem petals), and the Baron hat/monocle/crown mascot system repeated
  across logo, UI, VFX stamp, and audio chuckle.

## Visual pillars
1. **Silhouette first.** ~3 heads tall, head 32–36% of height, short limbs,
   oversized hands/feet. Role reads by silhouette + one colour block at 60px.
2. **Selective ink.** Navy-brown inverted-hull outline on characters and hero
   props only (Baron, shoppers, staff, baskets, markers). No outline on
   fixtures/products/floors (noise + perf). 2D UI/icons keep the 3px navy
   outline — that shared ink is the glue between 3D and 2D.
3. **Soft 3-band toon shading.** Smooth normals, warm key light, navy-tinted
   shadows (never grey/black), matte vinyl roughness ~0.8, gold metallic
   (metallic 0.85 / roughness 0.32), emissive ONLY on screens, signs, LEDs,
   markers. Contact shadows under every actor and fixture — readability, not decor.
4. **Saturation hierarchy.** Actors/products/UI most saturated; departments and
   rivals mid; floors/walls/fixtures ~30% calmer stage. Colour meaning is law:
   **gold = progress/reward, Baron red = player brand/urgency, cyan = tech/info,
   green = go/money-positive, magenta = Voltage only.**
5. **Department triple-coding.** Crest + colour + pattern, always together
   (Fresh green/apple, Pantry blue/bottle, Bakery amber/bread, Reserve purple/crown).
6. **Motion is readability.** Bouncy idle, squash on land/pickup, anticipation
   before celebrate/walkout. VFX under 1.2s, pooled, never obscuring the register.

## Palette (canonical)
| Role | Hex |
|---|---|
| UI navy (ink, panels) | #0B1120 |
| Baron red | #7F1D1D (bright accent #DC2626) |
| Gold | #FACC15 |
| Accent cyan | #38BDF8 (Voltage #22D3EE) |
| Voltage magenta | #D946EF |
| Page & Quill burnt orange | #B45309 |
| Bloom & Stem pink / leaf | #F472B6 / #166534 |
| Cream stage | #F3EAD8 |
| Walnut stage | #6B4632 |

## Typography roles (one system, no drift)
- **Baloo 2** — logo, numbers, big titles (chunky, ownable).
- **Nunito** — UI body/labels (WO-01/WO-08 agree; keep).
- **Fredoka** — buttons/banners only where WO-08 already uses it; do not add new
  Fredoka surfaces. Migrate to Baloo 2 at next UI revision for one display face.
- Playfair Display / Pacifico — Page & Quill / Bloom & Stem sign faces ONLY
  (rival identity, never player UI).

## Naming / pivots / scale (canonical, all packages)
- Names `RB_<CAT>_<Name>_<Variant>`, CAT in CHR/ENV/PRD/RIV/UI/VFX/SFX/MUS.
  Legacy WO-07 names (RB_RIV_PQ_*/BS_*) are grandfathered; manifest maps aliases.
- Metres, Y-up, faces +Z, pivot at floor/base centre. Exceptions documented:
  hanging fern (hook), drone rotor (hub), patience bubble (tail).
- Shopper ~1.2m, Baron 1.35m, fixture 1.5x0.8m ≤1.3m tall, floor tile 2m (WO-04)
  / rival footprint 11m, 3x3 fixture grid.

## AAA quality gates (every asset, no exceptions)
1. **60px / 28px test:** character readable at 60px, icon at 28px, on a busy
   background and in greyscale. One dominant feature per asset.
2. **Screenshot test:** assembled scene must read as its trade in <1 second and
   survive side-by-side with Township/Two Point hero shots.
3. **Perf is style:** 60fps mid-range 2022 phone at Tier 5 rush. Instancing and
   merging are art requirements, not engineering afterthoughts. LOD1 ~50% for
   anything repeated; outline shells drop at LOD1.
4. **Integration:** every VFX has an SFX pairing (WO-09 table), every banner a
   sting, every screen a music state, every trigger an animation + sound + effect
   triple. No orphan assets.
5. **Originality:** no comparator shapes, palettes, or trade dress. Synthesized/
   procedural sources documented; fonts OFL with licences shipped.
6. **No baked runtime text** (prices, store name, genres) except fixed rival
   identity signs and the specified "8K ULTRA" TV promo.

## Engine rendering spec (to hit the look in Unity/Godot/three.js)
- Toon ramp: 3 bands (0.58 / 0.82 / 1.0), warm key (1.0,0.96,0.88), shadow tint
  toward navy (0.25,0.30,0.45), rim light gold 0.15 on characters only.
- Post: subtle bloom on emissive only (threshold ~0.85), vignette reserved for
  Rush Hour VFX, saturation +8%, no film grain, no chromatic aberration.
- Shadows: one directional, soft, contact-darkening blob under actors if shadow
  map budget is tight. Never pure-black shadows.
- Materials ≤2 per character, ≤3 per fixture; vertex colour + palette/atlas
  textures; KTX2/Basis compression; mipmaps with alpha-to-coverage for foliage.
