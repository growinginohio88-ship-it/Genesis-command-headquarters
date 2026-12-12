# Claude master review — systems unification and National Advisor
CEO-approved refinement, 11 December 2026. Review PR #146 against Beta 9.75 main (4807eb2e).
Do not treat this handoff as market approval, test results, or authority to rearrange the UI.

## Implemented in candidate
- Economy: nonnegative ordinary stocks, consistent town upkeep through devastation, simultaneous vassal tribute before default/upkeep.
- Population: fractional calendar growth, starvation sign handling, siege food dependency, blockade recovery restrictions and recorded siege KIA.
- Manpower: return half of surviving personnel on disband across land/naval/air.
- Expanded eight-era campaign diagnostics, 2,450 planned turns, regression workflow.
- National Advisor: full / advanced-only / off selection after the existing opening welcome for all eight eras; adjust in Options, reopen Tutorial via existing campaign menu.
- Nine founding steps, direct navigation to actual pages, valid order highlight, accepted-order recognition, optional Done / Skip / End guide; never spends or changes gameplay state on its own.
- Ten contextual milestones: war, battle, siege, fleet, revolt, shortage, front, aircraft, nuclear, space. Save envelope tracks step, completion and seen milestones.
- Current visuals use existing distinct feminine period-classified portrait assets, with era accents. Dedicated artwork is not delivered or visually approved. No new paid features, navigation tabs, geography, or map geometry.

## Art closeout — eight original advisor portraits
All are fictional adult women; naturally attractive, feminine and poised, with engaging expressions and flattering believable era attire. Appeal to the mostly male target audience while remaining tasteful and credible. No generic AI faces, exaggerated anatomy, plastic skin, excessive blur, identical faces, modern cosmetics in early eras or distracting sexualization. Hand-painted historical realism consistent with approved HoE artwork, individual faces and believable skin and fabric. Avoid asserting one real historical identity or using real historical-person likeness. One portrait per file, not a collage.

| Era / asset | Direction |
|---|---|
| ancient.webp | Sandstone and linen, early settlement or temple court, warm amber light, approachable, dignified. |
| bronze.webp | Bronze Age palace court, bronze jewelry, rich woven fabrics, lapis and copper, distinctive appearance. |
| iron.webp | Classical court adviser, draped fabric, restrained gold, imperial stonework, confident expression. |
| medieval.webp | Refined medieval noblewoman, historically plausible velvet and embroidery, heraldic background. |
| renaissance.webp | Elegant scholar or court diplomat, brocade, natural light, old-master composition. |
| industrial.webp | Poised stateswoman, period tailoring, brass and navy, restrained industrial-period study. |
| modern.webp | Contemporary professional national adviser, tailored formal wear, warm expression, understated cool palette. |
| future.webp | Refined future strategist, realistic face, sophisticated advanced uniform, subtle luminous accents, not a robot. |

Delivery: eight individual 512×683 WebP portraits, framed head/upper torso, clear at 47×65 and 64×86 mobile thumbnail sizes; target ≤80 KB each, ≤640 KB total if achievable without visible loss. Keep full-quality masters in Drive. Runtime paths `honor-of-empires/web/src/assets/advisors/{era}.webp`. Enable corresponding IDs in DEDICATED_ADVISOR_ART only after the files are present and verified. No missing-image requests. Retain existing fallback art. Review era-specific panel frames and welcome presentation on physical phone; no extra cinematic splash required unless approved.

## Required master review (not yet verified)
1. Run focused system_unification_balance and national_advisor tests; full module regression. Read CI results for exact candidate SHA, not an earlier revision. Verify current main has not diverged.
2. Eight eras × 300–350 turns; inspect economy deficits, population trends, deployed/reserve share, research pace, and save/load. Existing campaign proxy is not active full military/economy play. Compare small and large nations, cultures, strategy pairs and multiple seeds; avoid arbitrary caps without evidence.
3. Audit complete manpower budget including queues, garrisons, surviving crew, levies, space expeditions, migration/conquest and population-scale changes; prevent replenishment exploits. Siege stockpile conservation, unpaid garrison desertion, strategic resource shortages, ledger accuracy and AI sustainability remain review gates.
4. Guided setup with real starting states in all eight eras, including already-completed, locked, unaffordable or absent controls (no known diplomatic partner; no available commander). Check user can retain a choice or skip. Verify guidance remains nonblocking, focus targets accessible, no overlay occludes controls, order rejection does not mark completion, and all existing controls still work.
5. Test Full/Advanced/Off at opening, changing in Options, opening Tutorial again, save/load, Android Back, portrait/landscape, reduced motion, large text, existing reports and modal stacking. Check triggers fire once, never expose unresearched systems, and do not disrupt war/event decisions. Confirm advanced lessons demonstrate real controls, not only informational copy. Add remaining context-specific lessons as needed without expanding gameplay. Test art with exact runtime assets and CEO visual approval.
6. Review guidance text and recommendation scoring against actual nation needs; current advice is generic with legal-action highlighting, not a fully adaptive strategy planner.
7. No APK or release claim until exact integrated candidate passes source, Android launch, physical phone and CEO review. Keep existing Main and current Beta/Drive backups until accepted. 
