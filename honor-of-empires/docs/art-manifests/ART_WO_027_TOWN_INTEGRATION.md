# ART-WO-027 — Satellite town art integration

Muse delivered 159 original runtime WebPs and 159 PNG masters. Runtime bytes match original Git blob hashes. The PNG masters remain in the delivery archive. All 159 WebPs are committed under `web/src/assets/map_sprites/towns/`.

## Integration decisions
- 144 exact era × foundational culture × level paths. `world_wars` uses Industrial; `space` aliases Future. Expansion cultures use the existing `peopleOfLand` classification of their capital if they have no matching six-people art. No new art created.
- Seven badge IDs are explicitly mapped to actual art filenames. Art lazily loads through the existing map image cache and invalidation callback. Existing fallback markers remain while loading or if loading fails. All map art stays under the current fog-of-war and zoom rules. Alpha bounding-box metadata trims empty padding at draw time without altering images. Width is limited to 50%, 61%, or 72% of parent-city width by tier, with a 40-pixel upper limit.
- Founding and upgrading orders use construction art while actually queued; canceling the order removes it. Destroyed villages and razed towns get a separate optional cosmetic `townArtRuins` record; rebuilding clears the record. Non-destroyed towns reduced by raids use their real lower tier. No new construction times, yields, costs, battle rules, limits, or AI changes. Old saves do not need a new field; persistence of the cosmetic record through the actual save loader remains a full-game test item.
- Town art and focus badges appear in city-panel rows and focus buttons. Map hits include base art for the existing map popup. Ruin and construction popups identify the status. Actual sites and hit positions are preserved.

Automated coverage: `tests/town_art_wo027.test.mjs`; included in the Satellite road towns reliability step. Full game and Android visual QA remain release gates.
