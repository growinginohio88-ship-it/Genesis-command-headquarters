# GP-A — Woodland / Iron Era portrait pilot
Status: engine foundation; art pending. Do not enable the new manifest until the ten faces and all rendered outputs have been visually reviewed.
Scope: Honor of Empires only. Celtic/Germanic-inspired fictional adults in the Iron Era; do not use this pilot for unrelated cultural traditions. Historical named portraits remain untouched.

## 19 source assets
All files use the same 384 × 512 px (3:4) canvas, exact frontal/very slight three-quarter pose, eye line y=165, chin near y=275, neckline y=340, consistent shoulder alignment and upper-left soft light. Deliver individually named PNGs, not a flattened collage. The head layer contains hair, ears, facial hair, natural neck and simple neutral period-appropriate collar. All layers except background have transparency. Art must be original realistic painted semi-3D, no recognizable modern actors, cartoon faces, detached mustaches, airbrushed plastic skin or anachronistic armor. Keep facial hair integrated into each head. Do not depict one face with minor recolors as a new identity.

| Files | Count | Specification |
|---|---:|---|
| m01.png–m07.png | 7 | Distinct adult male heads, varied jaw, nose, eye spacing, cheekbones, age and integrated grooming |
| f01.png–f03.png | 3 | Distinct adult female heads, same framing and visual dignity |
| general.png | 1 | Period-appropriate military mantle/armor, below neckline |
| governor.png | 1 | Civil authority, wool cloak and simple period ornament |
| minister.png | 1 | Administrative/scholarly attire |
| diplomat.png | 1 | Distinguished formal attire, no modern tailoring |
| rank_1.png, rank_2.png | 2 | Subtle rank ornaments fitted to general garment |
| age.png | 1 | Optional transparent fine wrinkle/graying detail; reject if ill-fitted |
| scar.png | 1 | Optional healed scar detail; reject if ill-fitted |
| background.png | 1 | Quiet dark neutral painted background; no text, frame or insignia |
| Total | 19 | All individually delivered |

Neutral portraits must work without clothing overlays. Shared garments must fit all ten heads without intersecting faces/hair or exposing hard neck seams; otherwise author compatible garment versions and update the count rather than forcing a bad fit. Culture is a costume/context guide, not a fixed facial phenotype. Do not infer appearance from nationality alone.

## Runtime acceptance
Use tools/compose_gp_pilot.py for an initial offline art proof. Inspect each output at 48×64 and 96×128 and enlarged, especially seams and aging masks. The script does not enable the manifest. Commit accepted WebP assets and explicitly populate APPROVED_PORTRAITS in gp_portrait_dna.js only after review. Neutral/role variants must retain the same base head. Keep original masters out of runtime assets. Rank and scar layers are review samples only in this first compositor; rank/scar integration and per-face aging masks are a later visual validation step. No automatic hue/mirror variants. Keep current art for non-pilot characters and old saves; do not remove historical portraits.
Pilot output budget: 1.5 MB maximum as a provisional target, measure actual files. No full-game art order until visual proof. No claim that 10 faces are unlimited: the 8th active male or 4th active female in a nation may reuse a base identity. Prioritize real face uniqueness before cosmetics. Existing demographic spawn ratios are unchanged by this pilot.
