# Retail Baron 2.2 — Art work orders (revision 2: delta only)
Genesis Entertainment | 2026-12-19 | Supersedes revision 1; unassigned.
Baseline: M1 Prototype 2.1 (versionCode 6), latest delivered candidate; not yet source-integrated. Read https://drive.google.com/file/d/1mQw-QGOatnWColbAYVTUvDHQvfIh5L0s/view and its actual proof frames. The earlier broad work orders must not be interpreted as requests to remake completed assets.

## Preserve completed work
The CEO already chose flat 2D vector art with sprite stacking for apparent depth, not a realistic 3D redesign. Preserve the approved splash/menu boards, maroon/gold kit, Baron franchise master (young/middle/elder rank progression and shopkeeper variant), current eight fixture types, 23 products, seven departments, modular art, existing shadows/puppets, five-button dock placement and decoration/reward assets. M1 delivered 10 shoppers plus staff and four Baron rigs, knee articulation and rotation presentation. Reuse art and existing runtime assets unless a specific defect or new feature requires a change. Do not restart style exploration or demand a new concept approval cycle. CEO approval still required for UI relocation or material style changes.

Delivery: delta assets only, masters and transparent runtime exports, pivots/foot anchors, heading/stack metadata as applicable, 9-slice guides, asset IDs, provenance, asset size estimate and actual in-engine before/after evidence. Preserve existing IDs and Unity .meta files. Aim under 95 MB APK; no padding.

## RB-A01 — Visual direction (CLOSED: carry forward)
M1's approved boards and franchise master establish the style. No new generic mockups or art bible needed. Use the shipped visual identity as the benchmark. Only seek approval for a material change to that identity.

## RB-A02 — Interior polish (OPEN: targeted)
Proof frames show the very bright cream/yellow checker pattern dominates the floor; empty space and clipped frontage distract from the shop. Improve floor value contrast, warm contact shadows, coherent wall/floor edges and modest decorative dressing without filling the intentionally blank sandbox start with functional fixtures. Reuse existing floor/wall/trim/decoration kit where possible. Only supply replacement materials or props where existing assets cannot achieve the improvement. Show existing starter and one mature tier before/after at the same camera. C02 owns framing and clipping fixes.
Acceptance: readable products and grounded people, coherent flat-vector style, uncluttered starting space. No compulsory redesign of all five tiers.

## RB-A03 — Fixture and merchandise clarity (OPEN: small delta)
All eight fixtures and 23 products are delivered. Existing goods picker, placement and stock rules stay. Audit existing fixture/product artwork at normal phone zoom; fix indistinguishable silhouettes, label contrast and crowded card thumbnails only. Add actual product thumbnails where picker shows generic color dots, reusing existing product art. Supply missing stock-state layers only if runtime audit reveals a genuine gap. New product art follows C05's explicit new catalog IDs, not a speculative replacement batch.
Acceptance: visually distinguish fridge/freezer/shelf and goods; dynamic labels remain real text; no recreation of existing catalogs.

## RB-A04 — Directional and character animation finishing (OPEN)
Retain existing 4 Baron rigs, cashier, stocker, 10 shoppers, knee-split parts, front art, age mapping and motion engine. The actual missing art is true rear/side views (M1 currently compresses/mirrors front art at rear headings). Start with one representative shopper and Baron rig, validate actual scale/pivots and stack transitions, then extend only after C04 proves the pipeline. Distinct non-young hat-tip poses and true blink sprites are secondary refinements if needed. Check latest franchise master before adding visual anchors/outfits; no new age system or replacement character set.
Acceptance: true directional silhouettes and natural foot plant, no front face visible on back heading; preserve current animations and character identity.

## RB-A05 — Icon and card finishing (OPEN: high priority)
Existing top bar, menu, Play button, five-button dock, cards and 9-slice kit are delivered. First audit the existing imported 12-icon set. Map recognizable icons to Build/Restock/Upgrades/Expand/More; create only missing pictograms, not a second full kit. Improve picker thumbnail hierarchy and padding; refine Play treatment only if needed to match approved board and preserve visibility and placement. Add any new secondary category art only after C03 approval. Keep current UI locations.
Acceptance: no letter-only medallions, clear icons plus labels, readable card text and consistent states at phone size. C03 owns actual layout/implementation.

## RB-A06 — Exterior finishing and new empire visuals (OPEN)
Existing storefront, parking, cars and upgradeable named sign are delivered. Fix visible unbuilt void, oversized sign/framing and broad empty asphalt using existing assets first. Supply missing street edges, landscaping and neighbor silhouettes selectively. New location/construction/rival visuals depend on C06's actual data and agreed navigation; do not rebuild existing parking or sign tiers.
Acceptance: believable compact storefront and no distracting void; new asset IDs map to actual features.

## RB-A07 — Feedback and new collections (CONDITIONAL)
Existing 13 sound verbs, VFX, rank-up celebration, promotions, rewards and Baron quips are delivered. No blanket replacement. Test actual device audio/feedback, fix named defects only. Add art for newly approved collection/reward IDs under C07, and any missing visual effect for new gameplay. Preserve restrained effects and cooldowns.
Acceptance: every new asset has a use and event mapping; no duplicate sounds or speculative filler.

Execution: A02/A03/A05 first for small polish, A04 directional pilot next; A06 after camera scope and C06 interfaces; A07 only for measured defects or approved new content. All open packages are unassigned. No full asset regeneration, no new APK authorization.
