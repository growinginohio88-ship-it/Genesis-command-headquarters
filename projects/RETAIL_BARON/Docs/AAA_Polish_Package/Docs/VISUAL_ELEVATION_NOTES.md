# Retail Baron — Visual Elevation Notes

Elevated “Gilded Toybox” for older kids / early teens. Charm stays. Candy and mascot energy go.

---

## 1. Palette bias (authoritative)

**Primary surfaces**
- Deep navy `#1e293b` – `#0f172a`
- Warm cream / parchment `#F3EAD8` – `#F8F1E3`
- Walnut / dark wood `#6B4632` – `#4a3b2f`

**Accent**
- Controlled gold / brass `#D4A017` – `#C9A227` (trim, highlights, owned-rival banners)
- Muted jewel (department identity only): forest, ink blue, terracotta, deep plum

**Avoid on UI chrome**
- Pure candy primaries at full saturation
- Pastel rainbow panels
- Heavy drop shadows that look like sticker books

---

## 2. Materials & lighting targets

**Store**
- Stage surfaces: matte, slightly desaturated cream plaster and walnut
- Characters & hero products: slightly higher specular rim so they pop
- 3-band toon/PBR ramp suggestion: 0.58 / 0.82 / 1.0

**Light**
- Warm directional key `#FFF6E5`, intensity ≈ 1.35
- Cool ink-navy shadow tint (RGB ≈ 0.25, 0.30, 0.45)
- Soft hemisphere fill (sky `#E0F2FE`, ground `#475569`)
- Selective bloom: threshold ≈ 0.85, only gold, LEDs, scanner pulses, VFX peaks

**Camera**
- Low-FOV three-quarter / soft isometric
- Pitch 35–42°
- HUD vertical share tuned so the playfield stays the hero (see phone checklist)

---

## 3. Typography

| Role | Font | Notes |
|------|------|-------|
| Display / titles / big cash | Baloo 2 | Titles only; do not use for dense body |
| Body / numbers / tooltips | Nunito | Clean, readable, confident |
| Avoid | Fredoka or ultra-rounded kid fonts | Already flagged for removal in prior handoff |

Letterspacing: normal to slightly tight on numbers. No playful wide tracking on HUD.

---

## 4. UI chrome rules

- Panels: soft rounded rectangles, subtle depth, thin gold or navy edge
- Primary actions (Shelf / Restock / Expand): large, high-contrast, glow when affordable
- Secondary sheets (Upgrades / Town): feel like command panels — clear hierarchy, not toy menus
- Goal card: always visible, progress bar clean, no decorative clutter
- Toasts: short, high legibility, quick fade

Safe-area aware. Portrait-first reference 1080×1920 remains valid; landscape support is secondary.

---

## 5. Character & prop direction

- Baron, cashiers, stockers: stylized, proportioned, competent
- Shoppers: modular kit is fine; final prefabs should read as people, not mascots
- Products: keep existing specialty identity; ensure shelf contact and scale feel real
- Department signs: locked state = serious “coming soon / restricted”, not cartoon padlock comedy
- Rival banners after buyout: Baron gold — clear ownership signal

---

## 6. VFX / juice visual bar

- Coin bursts, combo flares, restock pop, sold-out puffs, walkout storms, goal confetti, tier-up fireworks
- Prefer controlled, high-quality bursts over particle spam
- Reduced-motion path must still communicate success/failure without relying only on motion

---

## 7. Art integration rules (unchanged pipeline, raised bar)

- Naming remains `RB_PRD_*`, `RB_ENV_*`, `RB_CHR_*`, `RB_RIV_*`
- Auto-fill Art Catalog after any new GLB drop
- LOD1 and atlas work from prior polish passes stay in force
- Greybox is acceptable only as temporary; do not ship greybox characters or key props

---

## 8. Acceptance questions for any new visual

1. Does this look stylish to a 13-year-old, or “for little kids”?
2. Do gold and navy still dominate the premium read?
3. Is the playfield still the hero when the HUD is open?
4. Does the locked/owned/rush state read instantly at a glance?
