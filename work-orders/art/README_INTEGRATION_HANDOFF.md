# Honor of Empires — art integration handoff

This package stages the supplied WO-002, WO-004, WO-005 and WO-006 art for integration. It deliberately does NOT claim that these files are live in the game.

## Contents
- `source_work_orders/`: original Muse work-order deliveries, preserved with their manifests and QA notes.
- `runtime_candidates/`: 512px WebP derivatives extracted for potential runtime use.
- `RUNTIME_CANDIDATES_INVENTORY.csv`: stable asset IDs, sizes and SHA-256 hashes.

## Integration guardrails
1. Preserve the existing 96-face Great People generic pool; WO-002 named people are additive.
2. Do not infer historical Great Person identities from the six people/culture sample portraits. Map named portraits only against the canonical in-game Great Person roster and character briefs.
3. WO-004 covers 24 later-era land/air archetypes. Naval archetypes belong to WO-005.
4. WO-005 contains eight naval progression cards, including the Ancient War Canoe opener.
5. WO-006 contains eight Ancient building illustrations; the Granary remains the already-produced sample. Existing later-era building cards remain in place.
6. Keep source masters and original work-order packages; runtime derivatives are not substitutes for archival masters.
7. Do not mark a work order build-integrated until resolver paths and actual UI callers point to the delivered assets.

## Important status
The existing PR #54 branch contains WO-019/020/021c and related D14 integration. This handoff package has not been committed to GitHub. It is a prepared local staging artifact only.
