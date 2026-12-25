# P0/P1 prototype source review — 2026-12-16

- Branch: plant-recon/gf-003-research, not main. No build approval.
- Research: 309 metadata-reconciled images; 9 taxa, 152 train/38 calibration. Base 14/38 top-1; augmentation 15/38. Rejection trial failed one incorrect known acceptance and zero correct acceptance; all 13 unfamiliar plant examples rejected. Actual nonplant and independent validation absent. No live recognition.
- Catalog: 1,566 species already present; 98 enriched source-cited taxonomy notes, 100 previously missing parent links, 1,961,984-byte private preview DB. Existing safety data unchanged. Source package delivered separately, no raw images/weights in public repository.
- Search: exact common/scientific/synonym name precedence, including category/color/hazard words in names; safety clearance requests without an exact name do not search for safe species. Existing compound query parser untouched. UI shows reference notes. Android regression build pending approval.
- Review: main production assets remain unchanged; debug lab only accepts exact pinned private model digests, all identifications remain Unknown. No new CI run, APK/AAB, main merge or publication initiated.
- Open: rights-cleared expanded source dataset, qualified independent review, open-set benchmark, device validation, richer botanical content. No full P0/P1 completion claimed.

## Private reproducibility package and local verification
- Delivered in the CEO conversation: Plant_Recon_P0_P1_Private_Research.zip, SHA-256 7b1b94a348b3cc32d856d7e5b36858876173a5b094089cf692c5cb4adf099af1. Contains both private models, research and augmentation scripts/reports, the reconciled audit (no original photos), catalog enrichment tool and frozen taxonomy input, private preview DB and checksums. Not a release asset. Preserve privately with original GF-002 archives.
- Standalone JVM inference parity: 38/38 calibration samples for each new candidate, equivalent RGB pixel data, score tolerance 1e-9; checksum and tiny-image rejection passed. Android application build/device integration still NOT tested.
- SQLite exact-name query: 8/8 local checks passed on the enriched actual preview database: Christmas fern, Eastern white pine, Poison ivy, Queen Anne's lace, Marchantia polymorpha, Eastern hemlock, injection and absent name. Existing safety records unchanged, foreign-key and integrity checks passed. Android UI/device test pending.
- No APK/AAB requested or generated; no merge or publish. Do not close the P0 recognition gate or mark the full P0/P1 group complete.
