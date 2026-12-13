# Phase 10.4 — QA Notes (Muse, 2026-12-13)

Work order: HoE Phase 10.4 Art Work Order Rev 2 (fixed commission, 62 images).
Status: **Ready for Art Review.** Nothing integrated, nothing pushed.

## Delivered
- **44 commander portraits** — 22 culture/era cells × masculine/feminine, exact filenames per work order. Runtime 512×683 WebP, every file ≤45 KiB (max 44.8 KiB, total 1,756 KiB). Masters 768×1024 PNG retained separately, raw generations archived.
- **4 Great People attribute icons** — transparent 128×128 WebP (statecraft seal+scroll, military shield+sword, education open book, faith flame on bronze lamp).
- **6 diplomacy category icons** — transparent 192×192 WebP (relations, trade, treaties, demands, espionage, war/peace).
- **8 diplomacy action icons** — transparent 128×128 WebP (gift, war, peace, maps, intel, denounce, fabricate claim, renounce claims).
- **Runtime total 1.87 MiB** against the ≤2.5 MiB target. Manifest lists ID, path, dimensions, size, alpha and SHA-256 for all 62.

## Method / decisions
- Portraits painted head-and-shoulders on the established deep-navy graded wash, warm upper-left light, no baked frame (work order specifies restrained background; UI framing stays in code), no text or rank lettering. Medal ribbons are abstract colour bars.
- Icons generated as standalone gold/bronze subjects on flat parchment, then cut to transparency programmatically (border flood-fill + enclosed-pocket clearing + speck removal), padded square. No medallion or frame baked in — era button frames and live text remain code-side per the work order.
- Future-era commanders use matte powered armour with culture-pattern sashes/motifs, no glow, per Art Bible direction.

## QA (Muse's own viewing)
- All 44 portraits viewed on the set sheet: correct culture/era dress and insignia, 44 distinct faces, no text/watermark. True 48px-wide strip on navy: every face unmistakable. **PASS.**
- All 18 icons viewed at 128px on navy: clean cutouts, no parchment halo, distinct silhouettes. True 24px and 32px strips: all identifiable; weakest at 24px are relations (two figures) and renounce claims (hand + scroll), still distinct shapes. **PASS.**

## Accepted minor notes
- `commander_sinitic_ancient_m`: dagger-axe blade reads slightly axe-like rather than classic ge profile.
- `commander_austronesian_industrial_m`: cap reads as folded tanjak rather than plain songkok.
- `attribute_statecraft`: seal handle is a blocky cube-topped stamp; subject still reads clearly.
- `attribute_education`: page marks are abstract ink columns, no letterforms.
- `diplomacy_action_renounce_claims`: releasing hand rendered in aged gold, slightly gauntlet-like; gesture clear.
- `diplomacy_category_espionage`: eye is a sculptural gold emblem-eye, bold and legible.

## Not done (per work order)
- Integration routing (bottom-nav emblems, resource icons, headers, council tree, exact-ID art routes) is engineering work, not commissioned art. No source changes made.
- Existing-asset visual acceptance and APK size measurement remain with engineering; this package adds 1.87 MiB runtime.
