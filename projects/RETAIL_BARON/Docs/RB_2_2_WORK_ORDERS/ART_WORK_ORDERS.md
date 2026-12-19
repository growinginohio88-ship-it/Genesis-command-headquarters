# Retail Baron 2.2 — Art work orders
Genesis Entertainment | 2026-12-19 | Open, unassigned
Companion: CODE_WORK_ORDERS.md. Refines PROTOTYPE_2_1_INTAKE.md; does not authorize a release or a new APK build.

## Art direction and delivery contract
Premium illustrated 2.5D, warm and lively, maroon/gold/cream branding, believable stylized people, clear silhouettes, readable at phone scale. Match the quality and personality of the existing approved splash/menu in gameplay. Preserve sprite stacking, Baron identity and portrait orientation; no wholesale redesign. Do not move approved controls without CEO approval. Do not use competitor assets, generic placeholders, or baked text for dynamic labels. No new mechanics implied by art alone.
Deliver source masters, transparent PNG runtime exports (atlases with padding, consistent pivots/foot anchors, scale and slice metadata), UI 9-slice guides where needed, asset IDs and placement notes, original/licensed provenance, contact sheets, rejected/accepted asset log and size estimates. Coordinate exact dimensions, import settings, sprite ordering and animation contracts with code before mass production. Use POT textures/ASTC where compatible; verify in engine, not only on art sheets. Existing runtime assets remain until replacements pass acceptance. Whole APK ceiling 95 MB (use decimal MB as conservative planning limit); no padding or unused assets. New features and visual upgrades must have explicit visual feedback. Work may begin with mockups while C01 source recovery proceeds.

## RB-A01 — Gameplay visual benchmark and art bible (P0, first)
Objective: close the visual gap between the illustrated menu and the playable store.
Produce three portrait mockups using 2.1 screen organization: (1) compact starter shop during play, (2) Build mode with fixtures and clear valid-cell ghost, (3) exterior of a thriving supermarket with visible street life. Show same camera projection, scale, grounded characters, softer floor, soft contact shadows, deliberate shop dressing, restrained maroon/gold accents and strong text contrast. Include palette, material, light/shadow, scale, icon and asset naming guide; before/after references. No new screen placement approvals assumed.
Acceptance: CEO approves benchmark before full art production. Mockups are concepts, not claimed runtime screenshots.
Dependency: none; informs every other art order and C02/C03.

## RB-A02 — Store interiors and tier dressing (P1)
Create modular walls/corners, floor materials (soft cream tile, warm wood, neutral stone), trim, entrance/glass, light fixtures, shelving backdrop, service counter area, small prop clusters and contact-shadow sprites. Start with compact shop, then distinct visual upgrades through the existing five tiers. Use clear walkable aisles; avoid decorative visual noise and dominant checker patterns. Modular parts should align to current grid and stack heights, with shadows separate if required. Deliver layout examples for every tier and a consistent interior asset kit; specify which decor is purely visual and which requires an existing gameplay ID.
Acceptance: starter looks deliberately furnished after first placement, larger stores clearly improve, no clipped walls or obstructed labels; C02 validates camera/occlusion.
Dependency: A01, C01 baseline, C02 grid and rendering contract.

## RB-A03 — Fixtures, merchandise and store signs (P1)
Polish all eight existing fixture types (Produce Table, Open Shelf, Fridge Case, Freezer Case, Bakery Case, Electronics Rack, Auto Rack, Garden Bench) with differentiated silhouettes, coherent slice volumes and consistent scale. Cover the existing checkout and 23 products; provide empty, partially stocked and full visuals via composable stock layers; damaged/locked/selected states only where gameplay uses them. Make seven departments recognizable by shape, color and signs; dynamic prices/names remain text. Deliver game-ready stacked bands/pivots, clean inventory thumbnails, product-to-fixture map, and side-by-side sheets at normal gameplay zoom. Supply art for new products only after C05 defines IDs.
Acceptance: a new player identifies fixture purpose and stock state without opening a menu; no perspective seams, mirrored labels or overlapping bounds.
Dependency: A01, C02, C05.

## RB-A04 — People and animation art (P1)
Preserve the single Baron and his hat, signature moustache, gold/maroon anchors and approved age/outfit system. Improve all active Baron variants, cashier, stocker and ten shoppers; supply coherent front, side, back and useful three-quarter views with consistent scale, proportions, shadows and foot anchors. Produce articulated part layers (head, torso, arms, thighs, shins, hands/props as needed); prepare walk, idle, scan, stock, pick, carry, queue, impatience, celebrate, wave and distinct hat-tip pose support. Ensure age/outfit silhouettes remain recognizable; no extra active Baron instance. Use same body model language across ages, outfits, skin tones and body types. Animation code owns state timing.
Acceptance: rotation sheet in eight headings; gait strip with convincing knee bend, foot plant and no sliding; no rear-facing front illusion; no seams between parts; verified real engine captures. No requirement for new outfits beyond existing scope unless approved.
Dependency: A01, C02/C04 animation interface.

## RB-A05 — UI, icons and readable cards (P1)
Produce real pictograms for Build, Restock, Upgrades, Expand, More, and secondary Store/Business/Empire/Settings functions. Create maroon/gold panel and button states (normal/pressed/disabled/selected), badges, meters, currency/reputation, editable name pencil, question-mark help, notifications, category headers, and fixture/product cards. Keep five positions and existing navigation placement. Improve Play styling in its approved location without repainting menu concept. Provide clear hover/press/touch state art, scalable panel edges and icon-plus-label examples in portrait 16:9, 19.5:9, 20:9. Never bake dynamic amounts or names; do not make color sole status cue.
Acceptance: familiar actions are recognizable without letters, high contrast at actual phone size, no competing ornaments or cramped card art, 48dp touch targets supported by design. C03 implements/validates UI.
Dependency: A01, C03.

## RB-A06 — Living storefront, streets and empire visuals (P1)
Create modular storefront facades matching existing five tiers, entrance/sign upgrade variants with editable names, parking bays/vehicles, sidewalks, landscaping, street furniture, loading area and small commercial neighbors. Design believable boundaries and camera framing so no unbuilt void dominates. Provide town-map/store/rival silhouettes and construction-stage visuals for future persistent locations and competitor growth; do not invent a new map layout. Car states should align with arrival/park/leave events. Keep decorative objects modest so active shop stays prominent.
Acceptance: compact shop through megastore reads as a progression, named signage remains legible, exterior feels inhabited, all assets have a documented use.
Dependency: A01, C02, C06 location/traffic contracts.

## RB-A07 — Rewards, feedback, audio and collection art (P1)
Create restrained sale/coin, restock, placement success/refusal, promotion, goal, rank-up, opening and acquisition effects, each visibly different; design visual promotion props and upgrades so effects are not just numbers. Review existing 13 sound verbs, retain good licensed clips, replace only weak/mismatched sounds; supply short consistent cues with normalization and no harsh repeated sounds. Provide rank badges, cosmetic collection card templates and small set of milestone rewards after C07 defines reward IDs; no gambling imagery or paid-power pressure. Reduced-motion and muted-audio states must remain informative.
Acceptance: short, readable feedback does not block controls or obscure shop; reward identity is obvious; sounds/visuals map to event IDs; C04/C07 validates timing and toggles.
Dependency: A01, A05, C04, C07.

## Art closeout
All art work orders remain unassigned. A01 approval is first; A02/A03/A04/A05 can then proceed in parallel. A06/A07 require gameplay interfaces agreed. Each return includes sources + runtime exports + manifest + evidence + size delta + known flaws; art alone is not a completed gameplay feature.
