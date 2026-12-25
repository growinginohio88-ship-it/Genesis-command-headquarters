# Plant Recon — Rev 7 CEO scope correction (2026-12-18)
The CEO explicitly rejected a smaller initial species roster: "No well supported initial species roster. I want at least a full North American roster." This supersedes the reduced-scope prototype/release proposal. The earlier 100 taxa and any smaller research batches are engineering milestones only, not acceptance criteria for the first product roster.

## Geographic and organism baseline
Working interpretation of North America is Canada, United States (including Alaska), Mexico, Greenland, Central America and Caribbean. Include Hawaii and US island territories in the US-market coverage inventory separately; do not silently omit them or mislabel their biogeography. Native, introduced/naturalized, common cultivated/garden plants and crops are in scope. Include vascular plants (trees, shrubs, herbs, vines, grasses, sedges, aquatic plants, ferns and allies), bryophytes and the previously approved fungi/mushrooms and lichens. Fungi/lichens are distinct kingdoms/groups, not vascular plants. Infraspecific taxa/synonyms must be reconciled without inflating species counts.

## Data and recognition requirements
- Construct a versioned, deduplicated continental taxon inventory using source-backed accepted names, authority IDs, distribution and aliases. Maintain per-group and per-region counts, conflicts, source license and coverage denominator. Start with Kew WCVP (vascular names and distributions; CC BY 3.0 checklist data, not image license), Flora of North America accepted names (CC BY 4.0; north of Mexico), VASCAN, Mexican and Central American/Caribbean checklists, regional bryophyte/lichen inventories and mycological checklists. Verify terms before incorporating any source into distributed assets.
- Every in-scope species must have a catalog entry or a documented unresolved inventory record, and a recognition target status. Do not silently discard rare or difficult classes. Record missing imagery, diagnostic limitations and specialist gates. Full roster is a product acceptance goal, not a claim that all organisms can reliably be identified from a photograph alone.
- Do not call the product roster complete merely because names are indexed. DATA-01 must acquire representative rights-verified image data and independent evaluation; DATA-02 must extend factual profiles; GF-003 must demonstrate accuracy and calibrated uncertainty for the declared recognition coverage. For visually indistinguishable groups return genus/group/unknown with a reason; do not invent a species result. Hazardous and disputed classes remain gated, with qualified review, not waived.
- Preserve frozen test material and original pilot artifacts. Collect new extensions in separate, grouped train/calibration/independent test partitions. No test images used for training or threshold selection. Existing scoped metadata checks and 100-species reviews remain useful evidence only.
- Replace the fixed 100-species release assumption with a versioned full-roster coverage manifest before final export. Retain strict audit, rights, duplicate, negative, independent test and safety gates. Do not simply lower coverage gates or reuse the experimental exporter as the product exporter.
- Retain offline-first, 75 MB preferred and 100 MB hard compressed app target, existing navigation and simple language. Evaluate hierarchical compact models and indexed compact catalog, measuring size and recognition coverage; any conflict with hard constraints is escalated to CEO rather than hidden through downloads or removed species.
- ChatGPT owns ongoing DATA-01/02 and internal review. Muse M1-AO retains quality/risk oversight. No new APK/AAB, main merge or publication authorized by this scope correction.

## Work packages (CEO controls assignment)
PR-NA-01: build and reconcile continent-wide taxonomy inventory, regions, synonyms, licensing and denominator.
PR-NA-02: rights-verified recognition photo acquisition and coverage ledger at continental scale, including difficult classes and negatives.
PR-NA-03: compact full-roster encyclopedia and source-backed diagnostic features; no fabricated content.
PR-NA-04: scalable offline recognition architecture, hierarchical/uncertain results and independent coverage/accuracy evaluation.
PR-NA-05: specialist/safety and difficult taxa review plus performance and size gates.

No continental recognition completion is asserted by this document.
